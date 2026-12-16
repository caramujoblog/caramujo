// Provedores de pagamento disponíveis. Por enquanto só o falso, para desenvolvimento e testes.
// O provedor real (Fase 6) entra aqui, implementando ProvedorPagamento.

import { origemPrincipal } from "../lib/enderecos";
import type { Ambiente } from "../tipos";
import { assinaturaValida, type EventoPagamento, type ProvedorPagamento } from "./servico";
import { provedorStripe } from "./stripe";

export const CABECALHO_ASSINATURA_FALSO = "x-caramujo-assinatura";

/**
 * Provedor falso: o "checkout" é uma página local com um botão que simula a aprovação.
 * O webhook usa o mesmo formato de EventoPagamento, assinado com HMAC-SHA256 (SEGREDO_WEBHOOK).
 */
export const provedorFalso: ProvedorPagamento = {
  id: "falso",
  async criarCheckout(env, pedido) {
    return `${origemPrincipal(env)}/pagamentos/falso/checkout?u=${pedido.usuarioId}&p=${pedido.periodo}&m=${pedido.moeda}&f=${pedido.forma}`;
  },
  async lerWebhook(env, req) {
    const corpo = await req.text();
    if (!(await assinaturaValida(env.SEGREDO_WEBHOOK, corpo, req.headers.get(CABECALHO_ASSINATURA_FALSO) ?? ""))) return null;
    try {
      const evento = JSON.parse(corpo) as EventoPagamento;
      if (!evento.id || !evento.tipo || !Number.isInteger(evento.usuarioId)) return null;
      return evento;
    } catch {
      return null;
    }
  },
  async cancelar() {
    // Nada a fazer fora do sistema: o cancelamento é aplicado pelo evento.
  },
  async encerrarAgora() {},
  async reembolsar() {},
  async portal() {
    return null;
  },
};

/** Enquanto o provedor real não entra (Fase 6), o checkout leva a um aviso e nenhum webhook é aceito. */
export const provedorIndisponivel: ProvedorPagamento = {
  id: "nenhum",
  async criarCheckout(env) {
    return `${origemPrincipal(env)}/planos/?em-breve=1`;
  },
  async lerWebhook() {
    return null;
  },
  async cancelar() {},
  async encerrarAgora() {},
  async reembolsar() {},
  async portal() {
    return null;
  },
};

export function provedorAtual(env: Ambiente): ProvedorPagamento {
  if (env.PAGAMENTO_PROVEDOR === "nenhum") return provedorIndisponivel;
  if (env.PAGAMENTO_PROVEDOR === "stripe") return provedorStripe;
  if (env.PAGAMENTO_PROVEDOR === "falso") {
    if (env.AMBIENTE === "producao") throw new Error("O provedor falso não pode ser usado em produção.");
    return provedorFalso;
  }
  throw new Error(`Provedor de pagamento desconhecido: ${env.PAGAMENTO_PROVEDOR}`);
}
