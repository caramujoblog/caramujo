// Pagamentos, independentes do provedor.
// Cada provedor (Stripe, ou o falso dos testes) traduz os próprios webhooks para EventoPagamento;
// daqui para dentro o sistema só conhece estes eventos.

import { trocarVersaoDoBlog } from "../painel/publicacao";
import { hmacSha256, iguaisSemVazar } from "../lib/cripto";
import { enviarEmail } from "../lib/correio";
import { origemPrincipal } from "../lib/enderecos";
import { vendedorCompleto } from "../lib/vendedor";
import type { Ambiente } from "../tipos";

export type Periodo = "mensal" | "anual" | "vitalicio";
export type Moeda = "brl" | "usd";
export type Forma = "cartao" | "pix";

export interface PedidoCheckout {
  usuarioId: number;
  email: string;
  periodo: Periodo;
  moeda: Moeda;
  forma: Forma;
  idCliente?: string | null;
}

export interface EventoPagamento {
  id: string; // identificador do evento no provedor, para não processar duas vezes
  tipo: "assinatura_ativada" | "assinatura_renovada" | "assinatura_cancelada" | "pagamento_falhou";
  usuarioId: number;
  idExterno: string;
  periodo?: Periodo;
  forma?: Forma;
  validoAte?: string;
  linkGestao?: string;
  idCliente?: string;
  idPagamento?: string;
}

export interface ProvedorPagamento {
  id: string;
  /** Endereço para onde mandar o autor pagar. */
  criarCheckout(env: Ambiente, pedido: PedidoCheckout): Promise<string>;
  /** Confere a assinatura do webhook e traduz o evento; devolve null se a assinatura não bater ou o evento não interessar. */
  lerWebhook(env: Ambiente, req: Request): Promise<EventoPagamento | null | "ignorado">;
  /** Cancela a renovação no provedor; o plano vale até o fim do período pago. */
  cancelar(env: Ambiente, idExterno: string): Promise<void>;
  /** Encerra a assinatura na hora (usado no reembolso dos 7 dias). */
  encerrarAgora(env: Ambiente, idExterno: string): Promise<void>;
  /** Devolve integralmente um pagamento. */
  reembolsar(env: Ambiente, idPagamento: string): Promise<void>;
  /** Página do provedor para trocar o cartão e ver recibos (se houver). */
  portal(env: Ambiente, idCliente: string, retorno: string): Promise<string | null>;
}

/** Aplica um evento uma única vez. Devolve false se o evento já tinha sido processado. */
export async function aplicarEvento(env: Ambiente, provedor: string, evento: EventoPagamento): Promise<boolean> {
  const novo = await env.BANCO.prepare("INSERT OR IGNORE INTO eventos_pagamento (id_evento, provedor, tipo) VALUES (?, ?, ?)")
    .bind(`${provedor}:${evento.id}`, provedor, evento.tipo)
    .run();
  if (novo.meta.changes === 0) return false;

  const usuario = await env.BANCO.prepare("SELECT id FROM usuarios WHERE id = ?").bind(evento.usuarioId).first();
  if (!usuario) return true; // conta apagada: o evento fica registrado e é ignorado

  switch (evento.tipo) {
    case "assinatura_ativada":
    case "assinatura_renovada":
      await env.BANCO.prepare(
        `INSERT INTO assinaturas (usuario_id, plano, periodo, forma, provedor, id_externo, id_cliente, id_pagamento, situacao, valido_ate, link_gestao, iniciada_em, lembrete_em, atualizado_em)
         VALUES (?, 'casa', ?, ?, ?, ?, ?, ?, 'ativa', ?, ?, strftime('%Y-%m-%dT%H:%M:%SZ','now'), NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now'))
         ON CONFLICT (usuario_id) DO UPDATE SET plano = 'casa', periodo = COALESCE(excluded.periodo, periodo), forma = COALESCE(excluded.forma, forma),
           provedor = excluded.provedor, id_externo = COALESCE(excluded.id_externo, id_externo), id_cliente = COALESCE(excluded.id_cliente, id_cliente),
           id_pagamento = COALESCE(excluded.id_pagamento, id_pagamento), situacao = 'ativa',
           valido_ate = CASE WHEN COALESCE(excluded.periodo, periodo) = 'vitalicio' THEN NULL ELSE COALESCE(excluded.valido_ate, valido_ate) END,
           link_gestao = COALESCE(excluded.link_gestao, link_gestao),
           iniciada_em = CASE WHEN plano = 'casa' AND situacao = 'ativa' THEN COALESCE(iniciada_em, excluded.iniciada_em) ELSE excluded.iniciada_em END,
           lembrete_em = NULL, atualizado_em = excluded.atualizado_em`,
      )
        .bind(
          evento.usuarioId,
          evento.periodo ?? null,
          evento.forma ?? null,
          provedor,
          evento.idExterno || null,
          evento.idCliente ?? null,
          evento.idPagamento ?? null,
          evento.periodo === "vitalicio" ? null : (evento.validoAte ?? null),
          evento.linkGestao ?? null,
        )
        .run();
      break;
    case "assinatura_cancelada":
      await env.BANCO.prepare(
        // Só cancela a assinatura a que o evento se refere: um aviso atrasado de uma assinatura
        // antiga não derruba uma nova (por exemplo, quem desistiu e depois comprou o Lote Fundador).
        `UPDATE assinaturas SET situacao = 'cancelada', valido_ate = COALESCE(?, valido_ate), atualizado_em = strftime('%Y-%m-%dT%H:%M:%SZ','now')
          WHERE usuario_id = ? AND (? = '' OR id_externo IS NULL OR id_externo = ?)`,
      )
        .bind(evento.validoAte ?? null, evento.usuarioId, evento.idExterno ?? "", evento.idExterno ?? "")
        .run();
      break;
    case "pagamento_falhou":
      await env.BANCO.prepare(
        `UPDATE assinaturas SET situacao = 'atrasada', atualizado_em = strftime('%Y-%m-%dT%H:%M:%SZ','now')
          WHERE usuario_id = ? AND (? = '' OR id_externo IS NULL OR id_externo = ?)`,
      )
        .bind(evento.usuarioId, evento.idExterno ?? "", evento.idExterno ?? "")
        .run();
      break;
  }
  // O plano muda o que os blogs mostram (assinatura no rodapé, campo das Cartas).
  const { results } = await env.BANCO.prepare("SELECT id FROM blogs WHERE usuario_id = ?").bind(evento.usuarioId).all<{ id: number }>();
  for (const b of results) await trocarVersaoDoBlog(env, b.id);
  if (evento.tipo === "assinatura_ativada") await confirmarPagamento(env, evento);
  return true;
}

const NOMES_DO_PERIODO: Record<Periodo, string> = { mensal: "mensal", anual: "anual", vitalicio: "Lote Fundador, para sempre" };

/**
 * E-mail que confirma a assinatura. É o único lugar com os dados completos do vendedor:
 * o site mostra só a versão abreviada (ver src/lib/vendedor.ts). Falha no envio não desfaz o pagamento.
 */
async function confirmarPagamento(env: Ambiente, evento: EventoPagamento): Promise<void> {
  try {
    const u = await env.BANCO.prepare("SELECT email FROM usuarios WHERE id = ?").bind(evento.usuarioId).first<{ email: string }>();
    if (!u) return;
    const periodo = evento.periodo ? `, ${NOMES_DO_PERIODO[evento.periodo]}` : "";
    const linhas = [
      `Recebemos o seu pagamento. A Concha${periodo} já está valendo na sua conta do Caramujo.`,
      "",
      `Até 7 dias depois da primeira cobrança, dá para desistir e receber o valor inteiro de volta em ${origemPrincipal(env)}/escrivaninha/plano/.`,
      "O recibo do pagamento chega em outro e-mail, mandado pela Stripe.",
    ];
    const vendedor = vendedorCompleto(env);
    if (vendedor) linhas.push("", vendedor);
    await enviarEmail(env, { para: u.email, assunto: "Concha ativada no Caramujo", texto: linhas.join("\n") });
  } catch (erro) {
    console.error("Falha ao mandar a confirmação do pagamento", erro);
  }
}

/** Assinatura usada pelo provedor falso (e útil para provedores que assinam o corpo com HMAC-SHA256). */
export async function assinaturaValida(segredo: string, corpo: string, recebida: string): Promise<boolean> {
  if (!segredo || !recebida) return false;
  return iguaisSemVazar(await hmacSha256(segredo, corpo), recebida);
}
