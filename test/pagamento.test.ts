import { describe, expect, it } from "vitest";
import { hmacSha256 } from "../src/lib/cripto";
import { planoDoUsuario, recursosDoUsuario } from "../src/lib/planos";
import { CABECALHO_ASSINATURA_FALSO } from "../src/pagamentos/provedores";
import { aplicarEvento, type EventoPagamento } from "../src/pagamentos/servico";
import { ambiente, chamar, entrar, enviarFormulario, novaConta, PRINCIPAL, urlDoBlog } from "./ajuda";

async function webhook(evento: EventoPagamento, segredo = "webhook-de-teste"): Promise<Response> {
  const corpo = JSON.stringify(evento);
  return chamar(`${PRINCIPAL}/pagamentos/webhook`, {
    method: "POST",
    body: corpo,
    headers: { "content-type": "application/json", [CABECALHO_ASSINATURA_FALSO]: await hmacSha256(segredo, corpo) },
  });
}

function evento(usuarioId: number, tipo: EventoPagamento["tipo"], extra: Partial<EventoPagamento> = {}): EventoPagamento {
  return { id: crypto.randomUUID(), tipo, usuarioId, idExterno: `sub-${usuarioId}`, periodo: "anual", ...extra };
}

describe("webhook de pagamento", () => {
  it("recusa assinatura inválida", async () => {
    const { usuarioId } = await novaConta("assinat");
    const r = await webhook(evento(usuarioId, "assinatura_ativada"), "segredo-errado");
    expect(r.status).toBe(401);
    expect(await planoDoUsuario(ambiente, usuarioId)).toBe("gratis");
  });

  it("ativa a Casa própria e libera os recursos", async () => {
    const { usuarioId } = await novaConta("ativa");
    const r = await webhook(evento(usuarioId, "assinatura_ativada"));
    expect(r.status).toBe(200);
    expect(await planoDoUsuario(ambiente, usuarioId)).toBe("casa");
    const recursos = await recursosDoUsuario(ambiente, usuarioId);
    expect(recursos.dominioProprio).toBe(true);
    expect(recursos.assinantesCartas).toBeGreaterThan(0);
  });

  it("processa cada evento uma única vez", async () => {
    const { usuarioId } = await novaConta("idem");
    const e = evento(usuarioId, "assinatura_ativada");
    expect(await aplicarEvento(ambiente, "falso", e)).toBe(true);
    expect(await aplicarEvento(ambiente, "falso", e)).toBe(false);
    const n = await ambiente.BANCO.prepare("SELECT COUNT(*) AS n FROM eventos_pagamento WHERE id_evento = ?").bind(`falso:${e.id}`).first<{ n: number }>();
    expect(n?.n).toBe(1);
  });

  it("cancelamento mantém o plano até o fim do período pago", async () => {
    const { usuarioId } = await novaConta("cancela");
    await aplicarEvento(ambiente, "falso", evento(usuarioId, "assinatura_ativada"));
    const futuro = new Date(Date.now() + 10 * 86400 * 1000).toISOString();
    await aplicarEvento(ambiente, "falso", evento(usuarioId, "assinatura_cancelada", { validoAte: futuro }));
    expect(await planoDoUsuario(ambiente, usuarioId)).toBe("casa");
    const passado = new Date(Date.now() - 86400 * 1000).toISOString();
    await aplicarEvento(ambiente, "falso", evento(usuarioId, "assinatura_cancelada", { validoAte: passado }));
    expect(await planoDoUsuario(ambiente, usuarioId)).toBe("gratis");
  });

  it("pagamento recusado sem validade futura volta ao grátis", async () => {
    const { usuarioId } = await novaConta("falha");
    await aplicarEvento(ambiente, "falso", evento(usuarioId, "assinatura_ativada", { validoAte: new Date(Date.now() - 1000).toISOString() }));
    await aplicarEvento(ambiente, "falso", evento(usuarioId, "pagamento_falhou"));
    expect(await planoDoUsuario(ambiente, usuarioId)).toBe("gratis");
  });
});

describe("recursos por plano", () => {
  it("grátis mostra a assinatura no rodapé e não tem Cartas; Casa própria tem", async () => {
    const { usuarioId, blog } = await novaConta("recurso");
    const antes = await (await chamar(urlDoBlog(blog.subdominio))).text();
    expect(antes).toContain("Escrito no");
    expect(antes).not.toContain("cartas/assinar");
    await aplicarEvento(ambiente, "falso", evento(usuarioId, "assinatura_ativada"));
    const depois = await (await chamar(urlDoBlog(blog.subdominio))).text();
    expect(depois).toContain("cartas/assinar");
  });

  it("domínio próprio exige a Casa própria", async () => {
    const { email, senha, usuarioId, blog } = await novaConta("dom");
    const cookie = await entrar(email, senha);
    const recusado = await enviarFormulario(`${PRINCIPAL}/escrivaninha/b/${blog.id}/dominio/`, { dominio: "meublog.com.br" }, cookie);
    expect(recusado.headers.get("location")).toContain("/escrivaninha/plano/");
    await aplicarEvento(ambiente, "falso", evento(usuarioId, "assinatura_ativada"));
    await enviarFormulario(`${PRINCIPAL}/escrivaninha/b/${blog.id}/dominio/`, { dominio: "meublog.com.br" }, cookie);
    await enviarFormulario(`${PRINCIPAL}/escrivaninha/b/${blog.id}/dominio/verificar`, {}, cookie);
    const pagina = await chamar("https://meublog.com.br/");
    expect(pagina.status).toBe(200);
    expect(await pagina.text()).toContain(blog.titulo);
  });

  it("checkout do provedor falso ativa o plano pelo mesmo caminho do webhook", async () => {
    const { email, senha, usuarioId } = await novaConta("checkout");
    const cookie = await entrar(email, senha);
    const ida = await enviarFormulario(`${PRINCIPAL}/escrivaninha/plano/assinar`, { opcao: "brl-mensal" }, cookie);
    expect(ida.headers.get("location")).toContain("/pagamentos/falso/checkout");
    const volta = await enviarFormulario(`${PRINCIPAL}/pagamentos/falso/aprovar`, { p: "mensal" }, cookie);
    expect(volta.status).toBe(303);
    expect(await planoDoUsuario(ambiente, usuarioId)).toBe("casa");
  });
});
