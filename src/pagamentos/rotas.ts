// Rotas de pagamento: webhook do provedor e o checkout simulado do provedor falso.

import { Hono } from "hono";
import type { Variaveis } from "../contas/rotas";
import { hmacSha256 } from "../lib/cripto";
import { origemPrincipal } from "../lib/enderecos";
import { html, respostaHtml } from "../lib/html";
import { molduraDoSite } from "../site/moldura";
import type { Ambiente } from "../tipos";
import { CABECALHO_ASSINATURA_FALSO, provedorAtual } from "./provedores";
import { aplicarEvento, type EventoPagamento, type Periodo } from "./servico";

export const rotasDePagamento = new Hono<{ Bindings: Ambiente; Variables: Variaveis }>({ strict: false });

rotasDePagamento.post("/webhook", async (c) => {
  const provedor = provedorAtual(c.env);
  const evento = await provedor.lerWebhook(c.env, c.req.raw);
  if (!evento) return c.text("assinatura inválida", 401);
  if (evento === "ignorado") return c.json({ recebido: true, aplicado: false });
  const aplicado = await aplicarEvento(c.env, provedor.id, evento);
  return c.json({ recebido: true, aplicado });
});

// Checkout simulado: só existe com o provedor falso e fora de produção.
rotasDePagamento.get("/falso/checkout", (c) => {
  if (c.env.PAGAMENTO_PROVEDOR !== "falso" || c.env.AMBIENTE === "producao") return c.notFound();
  const usuario = c.get("usuario");
  if (!usuario || String(usuario.id) !== c.req.query("u")) return c.redirect("/entrar/");
  const periodo = c.req.query("p") === "anual" ? "anual" : c.req.query("p") === "vitalicio" ? "vitalicio" : "mensal";
  const forma = c.req.query("f") === "pix" ? "pix" : "cartao";
  return respostaHtml(
    molduraDoSite(
      { titulo: "Pagamento de teste | Caramujo", origem: origemPrincipal(c.env), usuario, robos: "noindex" },
      html`<h1>Pagamento de teste</h1>
<p>Este é o provedor falso, usado só no desenvolvimento. Nenhum dinheiro é cobrado.</p>
<form method="post" action="/pagamentos/falso/aprovar">
<input type="hidden" name="p" value="${periodo}">
<input type="hidden" name="f" value="${forma}">
<p><button class="botao" type="submit">Simular pagamento aprovado (${periodo})</button></p>
</form>`,
    ),
  );
});

rotasDePagamento.post("/falso/aprovar", async (c) => {
  if (c.env.PAGAMENTO_PROVEDOR !== "falso" || c.env.AMBIENTE === "producao") return c.notFound();
  const usuario = c.get("usuario");
  if (!usuario) return c.redirect("/entrar/");
  const form = await c.req.formData();
  const periodo: Periodo = form.get("p") === "anual" ? "anual" : form.get("p") === "vitalicio" ? "vitalicio" : "mensal";
  const dias = periodo === "anual" ? 365 : 31;
  const evento: EventoPagamento = {
    id: crypto.randomUUID(),
    tipo: "assinatura_ativada",
    usuarioId: usuario.id,
    idExterno: `falso-${usuario.id}`,
    periodo,
    forma: form.get("f") === "pix" ? "pix" : "cartao",
    idPagamento: `falso-pagamento-${usuario.id}`,
    validoAte: periodo === "vitalicio" ? undefined : new Date(Date.now() + dias * 86400 * 1000).toISOString(),
  };
  // Passa pelo mesmo caminho do webhook real, com assinatura.
  const corpo = JSON.stringify(evento);
  const req = new Request("https://interno/pagamentos/webhook", {
    method: "POST",
    body: corpo,
    headers: { [CABECALHO_ASSINATURA_FALSO]: await hmacSha256(c.env.SEGREDO_WEBHOOK, corpo) },
  });
  const lido = await provedorAtual(c.env).lerWebhook(c.env, req);
  if (lido && lido !== "ignorado") await aplicarEvento(c.env, "falso", lido);
  return c.redirect("/escrivaninha/plano/?ok=1", 303);
});
