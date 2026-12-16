import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import worker from "../src/index";
import { hmacSha256 } from "../src/lib/cripto";
import { planoDoUsuario } from "../src/lib/planos";
import { aplicarEvento } from "../src/pagamentos/servico";
import { assinaturaStripeValida, montarCheckout, paraFormulario, traduzirEvento } from "../src/pagamentos/stripe";
import { salvarTexto } from "../src/painel/publicacao";
import type { Blog } from "../src/tipos";
import { ambiente, chamar, entrar, enviarFormulario, novaConta, PRINCIPAL, urlDoBlog } from "./ajuda";

const SEGREDO = "whsec_teste";

async function cabecalhoStripe(corpo: string, segredo = SEGREDO, t = Math.floor(Date.now() / 1000)): Promise<string> {
  return `t=${t},v1=${await hmacSha256(segredo, `${t}.${corpo}`)}`;
}

describe("Stripe: assinatura do webhook", () => {
  it("aceita a assinatura certa e recusa segredo errado ou horário velho", async () => {
    const corpo = '{"id":"evt_1"}';
    expect(await assinaturaStripeValida(SEGREDO, corpo, await cabecalhoStripe(corpo))).toBe(true);
    expect(await assinaturaStripeValida(SEGREDO, corpo, await cabecalhoStripe(corpo, "outro"))).toBe(false);
    const velho = Math.floor(Date.now() / 1000) - 3600;
    expect(await assinaturaStripeValida(SEGREDO, corpo, await cabecalhoStripe(corpo, SEGREDO, velho))).toBe(false);
    expect(await assinaturaStripeValida(SEGREDO, corpo + " ", await cabecalhoStripe(corpo))).toBe(false);
  });
});

describe("Stripe: montagem do checkout", () => {
  it("Pix no anual vira pagamento único; mensal em Pix vira cartão; dólar é assinatura no cartão", () => {
    const pix = montarCheckout(ambiente, { usuarioId: 1, email: "a@b.com", periodo: "anual", moeda: "brl", forma: "pix" });
    expect(pix.mode).toBe("payment");
    expect(pix.allowed_payment_method_types).toEqual(["pix"]);
    const mensal = montarCheckout(ambiente, { usuarioId: 1, email: "a@b.com", periodo: "mensal", moeda: "brl", forma: "pix" });
    expect(mensal.mode).toBe("subscription");
    expect(mensal.allowed_payment_method_types).toEqual(["card"]);
    const usd = montarCheckout(ambiente, { usuarioId: 1, email: "a@b.com", periodo: "anual", moeda: "usd", forma: "cartao" });
    const form = paraFormulario(usd);
    expect(form.get("line_items[0][price_data][currency]")).toBe("usd");
    expect(form.get("line_items[0][price_data][unit_amount]")).toBe("4000");
    expect(form.get("line_items[0][price_data][recurring][interval]")).toBe("year");
    const fundador = paraFormulario(montarCheckout(ambiente, { usuarioId: 1, email: "a@b.com", periodo: "vitalicio", moeda: "brl", forma: "cartao" }));
    expect(fundador.get("mode")).toBe("payment");
    expect(fundador.get("line_items[0][price_data][unit_amount]")).toBe("36000");
  });
});

describe("Stripe: tradução dos eventos", () => {
  it("checkout de assinatura ativa a Concha; Pix ainda não pago é ignorado; Pix pago vale um ano", () => {
    const assinatura = traduzirEvento({
      id: "evt_a",
      type: "checkout.session.completed",
      data: { object: { mode: "subscription", subscription: "sub_1", customer: "cus_1", metadata: { usuario_id: "7", periodo: "mensal", forma: "cartao" } } },
    });
    expect(assinatura).toMatchObject({ tipo: "assinatura_ativada", usuarioId: 7, idExterno: "sub_1", idCliente: "cus_1" });

    const pendente = traduzirEvento({
      id: "evt_b",
      type: "checkout.session.completed",
      data: { object: { mode: "payment", payment_status: "unpaid", metadata: { usuario_id: "7", periodo: "anual", forma: "pix" } } },
    });
    expect(pendente).toBeNull();

    const pago = traduzirEvento({
      id: "evt_c",
      type: "checkout.session.async_payment_succeeded",
      data: { object: { mode: "payment", payment_status: "paid", payment_intent: "pi_1", metadata: { usuario_id: "7", periodo: "anual", forma: "pix" } } },
    });
    expect(pago?.forma).toBe("pix");
    expect(pago?.idPagamento).toBe("pi_1");
    expect(Date.parse(pago?.validoAte ?? "") - Date.now()).toBeGreaterThan(360 * 86400 * 1000);
  });

  it("fatura paga renova até o fim do período; assinatura apagada cancela", () => {
    const fim = Math.floor(Date.now() / 1000) + 30 * 86400;
    const renovada = traduzirEvento({
      id: "evt_d",
      type: "invoice.paid",
      data: { object: { parent: { subscription_details: { subscription: "sub_1", metadata: { usuario_id: "7", periodo: "mensal" } } }, lines: { data: [{ period: { end: fim } }] } } },
    });
    expect(renovada).toMatchObject({ tipo: "assinatura_renovada", usuarioId: 7, idExterno: "sub_1" });
    expect(Date.parse(renovada?.validoAte ?? "")).toBe(fim * 1000);
    const apagada = traduzirEvento({ id: "evt_e", type: "customer.subscription.deleted", data: { object: { id: "sub_1", metadata: { usuario_id: "7" }, ended_at: fim } } });
    expect(apagada?.tipo).toBe("assinatura_cancelada");
    expect(traduzirEvento({ id: "evt_f", type: "customer.created", data: { object: {} } })).toBeNull();
  });

  it("webhook com provedor Stripe: evento autêntico ativa; evento sem interesse responde 200", async () => {
    const { usuarioId } = await novaConta("stripewh");
    const amb = { ...ambiente, PAGAMENTO_PROVEDOR: "stripe", STRIPE_SEGREDO_WEBHOOK: SEGREDO };
    const enviar = async (evento: object) => {
      const corpo = JSON.stringify(evento);
      const ctx = createExecutionContext();
      const r = await worker.fetch(
        new Request(`${PRINCIPAL}/pagamentos/webhook`, { method: "POST", body: corpo, headers: { "stripe-signature": await cabecalhoStripe(corpo) } }),
        amb,
        ctx,
      );
      await waitOnExecutionContext(ctx);
      return r;
    };
    const ok = await enviar({
      id: `evt_${crypto.randomUUID()}`,
      type: "checkout.session.completed",
      data: { object: { mode: "payment", payment_status: "paid", payment_intent: "pi_9", metadata: { usuario_id: String(usuarioId), periodo: "vitalicio", forma: "pix" } } },
    });
    expect(ok.status).toBe(200);
    expect(await planoDoUsuario(ambiente, usuarioId)).toBe("casa");
    const a = await ambiente.BANCO.prepare("SELECT periodo, valido_ate FROM assinaturas WHERE usuario_id = ?").bind(usuarioId).first<{ periodo: string; valido_ate: string | null }>();
    expect(a).toEqual({ periodo: "vitalicio", valido_ate: null });
    expect((await enviar({ id: "evt_x", type: "customer.created", data: { object: {} } })).status).toBe(200);
  });
});

describe("reembolso em 7 dias, Cartas por mês e apoio do escritor", () => {
  it("dentro de 7 dias, desistir devolve e volta ao grátis", async () => {
    const { email, senha, usuarioId } = await novaConta("reembolso");
    const cookie = await entrar(email, senha);
    await enviarFormulario(`${PRINCIPAL}/pagamentos/falso/aprovar`, { p: "anual", f: "cartao" }, cookie);
    expect(await planoDoUsuario(ambiente, usuarioId)).toBe("casa");
    const pagina = await (await chamar(`${PRINCIPAL}/escrivaninha/plano/`, { headers: { cookie } })).text();
    expect(pagina).toContain("Desistir e receber o dinheiro de volta");
    const r = await enviarFormulario(`${PRINCIPAL}/escrivaninha/plano/reembolso`, {}, cookie);
    expect(r.headers.get("location")).toContain("reembolso=1");
    expect(await planoDoUsuario(ambiente, usuarioId)).toBe("gratis");
  });

  it("aviso atrasado de assinatura antiga não cancela a nova", async () => {
    const { usuarioId } = await novaConta("atraso");
    await aplicarEvento(ambiente, "falso", { id: crypto.randomUUID(), tipo: "assinatura_ativada", usuarioId, idExterno: "sub_antiga", periodo: "mensal" });
    await aplicarEvento(ambiente, "falso", { id: crypto.randomUUID(), tipo: "assinatura_ativada", usuarioId, idExterno: "pi_fundador", periodo: "vitalicio" });
    await aplicarEvento(ambiente, "falso", { id: crypto.randomUUID(), tipo: "assinatura_cancelada", usuarioId, idExterno: "sub_antiga", validoAte: new Date(Date.now() - 1000).toISOString() });
    expect(await planoDoUsuario(ambiente, usuarioId)).toBe("casa");
  });

  it("Cartas param depois de 4 envios no mês", async () => {
    const { usuarioId, blog } = await novaConta("teto");
    await aplicarEvento(ambiente, "falso", { id: crypto.randomUUID(), tipo: "assinatura_ativada", usuarioId, idExterno: "x" });
    const marcados: boolean[] = [];
    for (let i = 1; i <= 5; i++) {
      const atual = (await ambiente.BANCO.prepare("SELECT * FROM blogs WHERE id = ?").bind(blog.id).first<Blog>()) as Blog;
      await salvarTexto(ambiente, atual, { titulo: `Carta ${i}`, corpo: "x", acao: "publicar" });
      const t = await ambiente.BANCO.prepare("SELECT cartas_enviadas_em FROM textos WHERE blog_id = ? AND titulo = ?").bind(blog.id, `Carta ${i}`).first<{ cartas_enviadas_em: string | null }>();
      marcados.push(Boolean(t?.cartas_enviadas_em));
    }
    expect(marcados).toEqual([true, true, true, true, false]);
  });

  it("chave Pix do escritor aparece no rodapé, em qualquer plano", async () => {
    const { email, senha, blog } = await novaConta("apoio");
    const cookie = await entrar(email, senha);
    await enviarFormulario(`${PRINCIPAL}/escrivaninha/b/${blog.id}/ajustes`, {
      titulo: blog.titulo, tema: "datilografado", varal: "1", bloquear_ia: "1",
      apoio_pix: "123e4567-e89b-12d3-a456-426614174000", apoio_link: "javascript:alert(1)",
    }, cookie);
    const html = await (await chamar(urlDoBlog(blog.subdominio))).text();
    expect(html).toContain("Apoie quem escreve");
    expect(html).toContain("123e4567-e89b-12d3-a456-426614174000");
    expect(html).not.toContain("javascript:");
  });

  it("conta administradora tem a Concha sempre, e o reembolso não se repete", async () => {
    const { email, senha, usuarioId } = await novaConta("admconcha");
    await ambiente.BANCO.prepare("UPDATE usuarios SET admin = 1 WHERE id = ?").bind(usuarioId).run();
    expect(await planoDoUsuario(ambiente, usuarioId)).toBe("casa");
    const cookie = await entrar(email, senha);
    await enviarFormulario(`${PRINCIPAL}/pagamentos/falso/aprovar`, { p: "mensal", f: "cartao" }, cookie);
    const r = await enviarFormulario(`${PRINCIPAL}/escrivaninha/plano/reembolso`, {}, cookie);
    expect(r.headers.get("location")).toContain("reembolso=1");
    expect(await planoDoUsuario(ambiente, usuarioId)).toBe("casa");
    const pagina = await (await chamar(`${PRINCIPAL}/escrivaninha/plano/`, { headers: { cookie } })).text();
    expect(pagina).toContain("Conta administradora");
    expect(pagina).not.toContain("Desistir e receber o dinheiro de volta");
    const deNovo = await enviarFormulario(`${PRINCIPAL}/escrivaninha/plano/reembolso`, {}, cookie);
    expect(deNovo.headers.get("location")).not.toContain("reembolso=1");
  });

  it("página de dados do vendedor existe", async () => {
    const r = await chamar(`${PRINCIPAL}/dados-do-vendedor/`);
    expect(r.status).toBe(200);
    expect(await r.text()).toContain("Decreto 7.962/2013");
  });
});
