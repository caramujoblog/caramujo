// Provedor Stripe (conta Individual no CPF), falando direto com a API REST, sem biblioteca.
// Cartão: assinatura mensal ou anual com renovação automática (Brasil em reais, exterior em dólar).
// Pix: pagamento único, só no anual e no Lote Fundador (o Pix Automático exige CNPJ).
// Segredos: STRIPE_CHAVE_SECRETA (sk_test_... no ambiente de teste) e STRIPE_SEGREDO_WEBHOOK (whsec_...).

import { hmacSha256, iguaisSemVazar } from "../lib/cripto";
import { origemPrincipal } from "../lib/enderecos";
import type { Ambiente } from "../tipos";
import type { EventoPagamento, Forma, Periodo, PedidoCheckout, ProvedorPagamento } from "./servico";
import { PRECOS } from "../site/paginas";

type Campos = Record<string, unknown>;

/** Converte um objeto no formato de formulário que a API da Stripe espera (a[b][0]=c). */
export function paraFormulario(obj: Campos, prefixo = "", saida = new URLSearchParams()): URLSearchParams {
  for (const [chave, valor] of Object.entries(obj)) {
    if (valor === undefined || valor === null) continue;
    const nome = prefixo ? `${prefixo}[${chave}]` : chave;
    if (Array.isArray(valor)) {
      valor.forEach((item, i) => {
        if (typeof item === "object" && item !== null) paraFormulario(item as Campos, `${nome}[${i}]`, saida);
        else saida.append(`${nome}[${i}]`, String(item));
      });
    } else if (typeof valor === "object") {
      paraFormulario(valor as Campos, nome, saida);
    } else {
      saida.append(nome, String(valor));
    }
  }
  return saida;
}

async function api<T = Record<string, unknown>>(env: Ambiente, metodo: string, caminho: string, campos?: Campos): Promise<T> {
  if (!env.STRIPE_CHAVE_SECRETA) throw new Error("Stripe não configurada (segredo STRIPE_CHAVE_SECRETA ausente).");
  const r = await fetch(`https://api.stripe.com/v1${caminho}`, {
    method: metodo,
    headers: {
      authorization: `Bearer ${env.STRIPE_CHAVE_SECRETA}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: campos ? paraFormulario(campos).toString() : undefined,
  });
  const dados = (await r.json()) as T & { error?: { message?: string } };
  if (!r.ok) throw new Error(`Stripe recusou ${metodo} ${caminho}: ${dados.error?.message ?? r.status}`);
  return dados;
}

function valorEmCentavos(periodo: Periodo, moeda: "brl" | "usd"): number {
  const tabela = PRECOS[moeda];
  const valor = periodo === "mensal" ? tabela.mensal : periodo === "anual" ? tabela.anual : tabela.fundador;
  return Math.round(valor * 100);
}

function nomeDoProduto(periodo: Periodo): string {
  return periodo === "mensal" ? "Caramujo Concha (mensal)" : periodo === "anual" ? "Caramujo Concha (anual)" : "Caramujo Concha (Lote Fundador)";
}

export function montarCheckout(env: Ambiente, pedido: PedidoCheckout): Campos {
  const origem = origemPrincipal(env);
  const forma: Forma = pedido.moeda === "brl" && pedido.forma === "pix" && pedido.periodo !== "mensal" ? "pix" : "cartao";
  const metadados = { usuario_id: String(pedido.usuarioId), periodo: pedido.periodo, forma };
  const assinatura = forma === "cartao" && pedido.periodo !== "vitalicio";
  const preco: Campos = {
    currency: pedido.moeda,
    unit_amount: valorEmCentavos(pedido.periodo, pedido.moeda),
    product_data: { name: nomeDoProduto(pedido.periodo) },
  };
  if (assinatura) preco.recurring = { interval: pedido.periodo === "mensal" ? "month" : "year" };
  return {
    mode: assinatura ? "subscription" : "payment",
    client_reference_id: String(pedido.usuarioId),
    ...(pedido.idCliente ? { customer: pedido.idCliente } : { customer_email: pedido.email }),
    ...(assinatura || pedido.idCliente ? {} : { customer_creation: "always" }),
    line_items: [{ price_data: preco, quantity: 1 }],
    allowed_payment_method_types: [forma === "pix" ? "pix" : "card"],
    metadata: metadados,
    ...(assinatura ? { subscription_data: { metadata: metadados } } : { payment_intent_data: { metadata: metadados } }),
    locale: pedido.moeda === "brl" ? "pt-BR" : "en",
    success_url: `${origem}/escrivaninha/plano/?ok=1`,
    cancel_url: `${origem}/escrivaninha/plano/`,
  };
}

/** Confere o cabeçalho Stripe-Signature (HMAC-SHA256 de "t.corpo"), com tolerância de 5 minutos. */
export async function assinaturaStripeValida(segredo: string, corpo: string, cabecalho: string, agora = Date.now()): Promise<boolean> {
  if (!segredo || !cabecalho) return false;
  const partes = cabecalho.split(",").map((p) => p.trim().split("="));
  const t = partes.find(([k]) => k === "t")?.[1];
  const assinaturas = partes.filter(([k]) => k === "v1").map(([, v]) => v ?? "");
  if (!t || !assinaturas.length) return false;
  if (Math.abs(agora / 1000 - Number(t)) > 300) return false;
  const esperada = await hmacSha256(segredo, `${t}.${corpo}`);
  return assinaturas.some((a) => iguaisSemVazar(a, esperada));
}

function isoDeUnix(segundos: unknown): string | undefined {
  return typeof segundos === "number" ? new Date(segundos * 1000).toISOString().replace(/\.\d{3}Z$/, "Z") : undefined;
}

function umAnoDepois(): string {
  return new Date(Date.now() + 366 * 86400 * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
}

type Objeto = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Traduz um evento da Stripe (já com assinatura conferida) para o formato interno. */
export function traduzirEvento(evento: Objeto): EventoPagamento | null {
  const obj = (evento.data?.object ?? {}) as Objeto;
  const id = String(evento.id ?? "");
  switch (evento.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const usuarioId = Number(obj.metadata?.usuario_id ?? obj.client_reference_id);
      const periodo = obj.metadata?.periodo as Periodo | undefined;
      const forma = obj.metadata?.forma as Forma | undefined;
      if (!Number.isInteger(usuarioId) || !periodo) return null;
      if (obj.mode === "subscription") {
        return { id, tipo: "assinatura_ativada", usuarioId, idExterno: String(obj.subscription ?? ""), periodo, forma: "cartao", idCliente: obj.customer ?? undefined };
      }
      if (obj.payment_status !== "paid") return null; // Pix gerado, ainda sem pagamento
      return {
        id,
        tipo: "assinatura_ativada",
        usuarioId,
        idExterno: String(obj.payment_intent ?? obj.id),
        idPagamento: obj.payment_intent ?? undefined,
        idCliente: obj.customer ?? undefined,
        periodo,
        forma: forma ?? "cartao",
        validoAte: periodo === "vitalicio" ? undefined : umAnoDepois(),
      };
    }
    case "invoice.paid": {
      const detalhes = obj.parent?.subscription_details ?? obj.subscription_details ?? {};
      const usuarioId = Number(detalhes.metadata?.usuario_id);
      if (!Number.isInteger(usuarioId)) return null;
      const linha = obj.lines?.data?.[0];
      const pagamento = obj.payment_intent ?? obj.payments?.data?.[0]?.payment?.payment_intent;
      return {
        id,
        tipo: "assinatura_renovada",
        usuarioId,
        idExterno: String(detalhes.subscription ?? obj.subscription ?? ""),
        idCliente: obj.customer ?? undefined,
        idPagamento: pagamento ?? undefined,
        periodo: detalhes.metadata?.periodo,
        forma: "cartao",
        validoAte: isoDeUnix(linha?.period?.end),
      };
    }
    case "invoice.payment_failed": {
      const detalhes = obj.parent?.subscription_details ?? obj.subscription_details ?? {};
      const usuarioId = Number(detalhes.metadata?.usuario_id);
      if (!Number.isInteger(usuarioId)) return null;
      return { id, tipo: "pagamento_falhou", usuarioId, idExterno: String(detalhes.subscription ?? obj.subscription ?? "") };
    }
    case "customer.subscription.deleted":
    case "customer.subscription.updated": {
      const usuarioId = Number(obj.metadata?.usuario_id);
      if (!Number.isInteger(usuarioId)) return null;
      if (evento.type === "customer.subscription.updated" && !obj.cancel_at_period_end && !obj.cancel_at) return null;
      const fim = evento.type === "customer.subscription.deleted" ? (obj.ended_at ?? Math.floor(Date.now() / 1000)) : (obj.cancel_at ?? obj.items?.data?.[0]?.current_period_end);
      return { id, tipo: "assinatura_cancelada", usuarioId, idExterno: String(obj.id ?? ""), validoAte: isoDeUnix(fim) };
    }
    default:
      return null;
  }
}

export const provedorStripe: ProvedorPagamento = {
  id: "stripe",
  async criarCheckout(env, pedido) {
    const sessao = await api<{ url: string }>(env, "POST", "/checkout/sessions", montarCheckout(env, pedido));
    return sessao.url;
  },
  async lerWebhook(env, req) {
    const corpo = await req.text();
    if (!(await assinaturaStripeValida(env.STRIPE_SEGREDO_WEBHOOK ?? "", corpo, req.headers.get("stripe-signature") ?? ""))) return null;
    try {
      // Evento autêntico que não interessa: responde 200 para a Stripe não reenviar.
      return traduzirEvento(JSON.parse(corpo)) ?? "ignorado";
    } catch {
      return null;
    }
  },
  async cancelar(env, idExterno) {
    if (idExterno.startsWith("sub_")) await api(env, "POST", `/subscriptions/${idExterno}`, { cancel_at_period_end: "true" });
  },
  async encerrarAgora(env, idExterno) {
    if (idExterno.startsWith("sub_")) await api(env, "DELETE", `/subscriptions/${idExterno}`);
  },
  async reembolsar(env, idPagamento) {
    let pagamento = idPagamento;
    // Assinatura no cartão: nas versões novas da API a fatura não traz o pagamento; buscamos o da última fatura.
    if (idPagamento.startsWith("sub_")) {
      const faturas = await api<{ data: { id: string }[] }>(env, "GET", `/invoices?subscription=${idPagamento}&limit=1`);
      const fatura = faturas.data[0]?.id;
      if (!fatura) return;
      const pagamentos = await api<{ data: { payment?: { payment_intent?: string } }[] }>(env, "GET", `/invoice_payments?invoice=${fatura}&limit=1`);
      pagamento = pagamentos.data[0]?.payment?.payment_intent ?? "";
      if (!pagamento) return;
    }
    await api(env, "POST", "/refunds", { payment_intent: pagamento });
  },
  async portal(env, idCliente, retorno) {
    const sessao = await api<{ url: string }>(env, "POST", "/billing_portal/sessions", { customer: idCliente, return_url: retorno });
    return sessao.url;
  },
};
