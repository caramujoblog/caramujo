// Escrivaninha: o painel do autor. Tudo em /escrivaninha/, só com sessão aberta.
// Aqui ficam o roteador e as peças que as páginas dividem; cada assunto tem o seu arquivo rotas-*.ts.

import { Hono, type Context } from "hono";
import type { Variaveis } from "../contas/rotas";
import { origemPrincipal } from "../lib/enderecos";
import { confiavel, html, respostaHtml, type HtmlConfiavel } from "../lib/html";
import { molduraDoSite } from "../site/moldura";
import { analisarCssProprio } from "../temas/temas";
import type { Ambiente, Blog, Usuario } from "../tipos";

export type C = Context<{ Bindings: Ambiente; Variables: Variaveis }>;

/** Lista o que o CSS próprio tem e não vale no blog, para o autor saber por que algo não aparece. */
export function cssIgnorado(css: string): HtmlConfiavel {
  const { removidos } = analisarCssProprio(css);
  if (!removidos.length) return html``;
  return html`<div class="nota" role="status"><p>Estes trechos do CSS ficam de fora do blog:</p><ul>${removidos.slice(0, 10).map((r) => html`<li><code>${r}</code></li>`)}</ul>${removidos.length > 10 ? html`<p>E mais ${removidos.length - 10}.</p>` : ""}</div>`;
}
export const rotasDaEscrivaninha = new Hono<{ Bindings: Ambiente; Variables: Variaveis }>({ strict: false });

rotasDaEscrivaninha.use("*", async (c, next) => {
  if (!c.get("usuario")) return c.redirect("/entrar/");
  await next();
});

export interface Assinatura {
  plano: string;
  periodo: string | null;
  forma: string | null;
  situacao: string;
  valido_ate: string | null;
  id_externo: string | null;
  id_cliente: string | null;
  id_pagamento: string | null;
  iniciada_em: string | null;
}

export function dentroDos7Dias(iniciadaEm: string | null): boolean {
  return Boolean(iniciadaEm) && Date.now() - Date.parse(iniciadaEm as string) < 7 * 86400 * 1000;
}


export function eu(c: C): Usuario {
  return c.get("usuario") as Usuario;
}

export function pagina(c: C, titulo: string, conteudo: HtmlConfiavel, scripts?: string[], status = 200): Response {
  return respostaHtml(
    molduraDoSite({ titulo: titulo === "Escrivaninha" ? "Escrivaninha | Caramujo" : `${titulo} | Escrivaninha`, origem: origemPrincipal(c.env), usuario: eu(c), atual: "/escrivaninha/", robos: "noindex", scripts }, conteudo),
    status,
    { "cache-control": "no-store" },
  );
}

export async function blogDoAutor(c: C): Promise<Blog | null> {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return null;
  return c.env.BANCO.prepare("SELECT * FROM blogs WHERE id = ? AND usuario_id = ?").bind(id, eu(c).id).first<Blog>();
}

export function semBlog(c: C): Response {
  return pagina(c, "Não encontrado", html`<h1>Blog não encontrado</h1><p><a href="/escrivaninha/">Voltar</a></p>`, undefined, 404);
}

export function mb(bytes: number): string {
  return bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

export function menuDoBlog(blog: Blog, atual: string): HtmlConfiavel {
  const itens: [string, string][] = [
    ["", "Textos"],
    ["ajustes/", "Ajustes"],
    ["estante/", "Estante"],
    ["visitas/", "Visitas"],
    ["imagens/", "Imagens"],
    ["cartas/", "Cartas"],
    ["dominio/", "Domínio"],
  ];
  // Fora da lista de textos (que já tem o nome do blog no título), lembra de qual blog é a tela.
  return html`${atual === "" ? "" : html`<p class="situacao" style="margin:-.8em 0 .6em">${blog.titulo} · ${blog.subdominio}</p>`}<nav class="nav nav--secao" aria-label="Seções do blog">${itens.map(
    ([caminho, rotulo]) => html`<a href="/escrivaninha/b/${blog.id}/${caminho}"${caminho === atual ? confiavel(' aria-current="page"') : ""}>${rotulo}</a>`,
  )}</nav>`;
}


/** Listas da Escrivaninha (imagens, Estante, contas, denúncias): quantos itens por vez. */
export const POR_VEZ = 30;

// Botão "Copiar" ao lado de cada código (só aparece com JavaScript); sem ele, o código se seleciona com um toque.
export const SCRIPT_COPIAR = `(function(){document.querySelectorAll("[data-copiar]").forEach(function(b){var c=b.closest("li").querySelector(".codigo");if(!c||!navigator.clipboard)return;b.hidden=false;b.addEventListener("click",function(){navigator.clipboard.writeText(c.textContent).then(function(){b.textContent="Copiado";setTimeout(function(){b.textContent="Copiar"},1500)})})})})();`;

// Pergunta antes de apagar, nos formulários marcados com data-confirmar.
export const SCRIPT_CONFIRMAR = `(function(){document.querySelectorAll("form[data-confirmar]").forEach(function(f){f.addEventListener("submit",function(ev){var pergunta=f.dataset.confirmar;if(window.confirm(pergunta)===false)ev.preventDefault()})})})();`;
