// Páginas públicas de um blog. HTML pronto, CSS embutido, nenhum script.

import { textos as t } from "../i18n";
import { confiavel, html, type HtmlConfiavel } from "../lib/html";
import { dataCurta, dataPorExtenso, linhaDeCarta, paraSlug } from "../lib/texto-util";
import { coresFixas, cssDoBlog } from "../temas/temas";
import type { Blog, Texto } from "../tipos";

export interface Contexto {
  blog: Blog;
  origemPrincipal: string; // https://caramujo.blog
  mostrarAssinatura: boolean;
  cartasAtivas: boolean;
  paginasFixas: Pick<Texto, "slug" | "titulo">[];
  estante: { titulo: string; url: string; descricao: string }[];
}

function moldura(ctx: Contexto, titulo: string, descricao: string, conteudo: HtmlConfiavel, atual: string, extras = html``): HtmlConfiavel {
  const { blog } = ctx;
  const d = t(blog.idioma).blog;
  const nomeCompleto = titulo === blog.titulo ? blog.titulo : `${titulo} | ${blog.titulo}`;
  return html`<html lang="${blog.idioma}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${nomeCompleto}</title>
<meta name="description" content="${descricao.length > 160 ? descricao.slice(0, descricao.lastIndexOf(" ", 157)) + "…" : descricao}">
<link rel="alternate" type="application/atom+xml" href="/feed/" title="${blog.titulo}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(iconeSvg(blog.titulo))}">
${extras}
<style>${confiavel(cssDoBlog(blog.tema, ctx.origemPrincipal, blog.css_proprio))}</style>
</head>
<body>
<div class="folha">
<header class="timbre h-card">
<a class="timbre__nome p-name u-url" href="/">${blog.titulo}</a>
${blog.apresentacao ? html`<p class="timbre__apresentacao">${blog.apresentacao}</p>` : ""}
<nav class="timbre__nav" aria-label="${d.navegacao}">
<a href="/"${atual === "/" ? confiavel(' aria-current="page"') : ""}>${d.inicio}</a>
${ctx.paginasFixas.map(
  (p) => html`<a href="/${p.slug}/"${atual === `/${p.slug}/` ? confiavel(' aria-current="page"') : ""}>${p.titulo.toLowerCase()}</a> `,
)}
<a href="/busca/">${d.buscar}</a>
<a href="/feed/">${d.rss}</a>
</nav>
</header>
<main>
${conteudo}
</main>
${rodape(ctx)}
</div>
${selo(ctx)}
</body>
</html>`;
}

function iconeSvg(titulo: string): string {
  const inicial = (titulo.trim()[0] ?? "c").toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#1b1a18"/><text x="16" y="23" font-family="Courier New,monospace" font-size="22" font-weight="700" text-anchor="middle" fill="#fbfbf9">${inicial.replace(/[<&>"]/g, "")}</text></svg>`;
}

function rodape(ctx: Contexto): HtmlConfiavel {
  const d = t(ctx.blog.idioma).blog;
  return html`<footer class="rodape">
${ctx.estante.length
  ? html`<section class="estante" aria-labelledby="estante-titulo">
<h2 id="estante-titulo">${d.estante}</h2>
<p>${d.estanteNota}</p>
<ul>${ctx.estante.map(
      (e) => html`<li><a href="${e.url}" rel="ugc nofollow noopener">${e.titulo}</a>${e.descricao ? html`, ${e.descricao}` : ""}</li>`,
    )}</ul>
</section>`
  : ""}
${ctx.blog.apoio_pix || ctx.blog.apoio_link
  ? html`<section aria-labelledby="apoio-titulo">
<h2 id="apoio-titulo">${d.apoio}</h2>
${ctx.blog.apoio_pix ? html`<p>${d.apoioPix}: <code>${ctx.blog.apoio_pix}</code></p>` : ""}
${ctx.blog.apoio_link ? html`<p><a href="${ctx.blog.apoio_link}" rel="ugc nofollow noopener">${d.apoioLink}</a></p>` : ""}
</section>`
  : ""}
</footer>`;
}

/** Declarações com !important para ir no atributo style. */
const blindar = (declaracoes: string) =>
  declaracoes
    .split(";")
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => `${d}!important`)
    .join(";");

/**
 * "Escrito no Caramujo" e "Denunciar este blog" ficam fora da .folha, com estilo no próprio elemento.
 * O `all:initial`/`all:revert` com !important no atributo style vence qualquer regra do CSS próprio,
 * então seletores do autor não conseguem esconder, encolher, mover nem apagar a cor deste bloco.
 * A cor do texto é a do tema, fixa, e não as variáveis (que o autor pode trocar); o fundo é transparente.
 * Ainda dá para cobrir o bloco mexendo na página inteira (html, body); ver interno/decisoes.md.
 */
function selo(ctx: Contexto): HtmlConfiavel {
  const en = ctx.blog.idioma === "en";
  const d = t(ctx.blog.idioma).blog;
  const { claro, escuro, fonte } = coresFixas(ctx.blog.tema);
  const margem = "clamp(20px,6vw,88px)";
  const fora = blindar(
    `all:initial;display:block;position:relative;z-index:2147483647;zoom:1;color-scheme:light dark;` +
      // Sem fundo próprio (o all:initial deixa transparente): aparece o fundo do blog, sem faixa de outra cor.
      `color:${claro.tinta2};color:light-dark(${claro.tinta2},${escuro.tinta2});` +
      `font-family:${fonte};font-size:clamp(17px,15.7px + .35vw,19px);line-height:1.62;text-align:left`,
  );
  const dentro = blindar(`all:revert;display:block;box-sizing:border-box;max-width:calc(64ch + 2 * ${margem});margin:0 auto;padding:0 ${margem} 48px`);
  const linha = blindar("all:revert;display:block;margin:0 0 .5em;font-size:.92em");
  const link = blindar("all:revert;color:inherit;text-decoration:underline");
  const marca = blindar(`all:revert;color:${claro.fita};color:light-dark(${claro.fita},${escuro.fita})`);
  return html`<div class="caramujo-selo" style="${fora}"><div style="${dentro}">
${ctx.mostrarAssinatura
  ? html`<p style="${linha}">${d.escritoNo} <a href="${ctx.origemPrincipal}/" style="${link}">Caramujo</a> <span aria-hidden="true" style="${blindar("all:revert")}"><span style="${marca}">@</span>_/</span></p>`
  : ""}
<p style="${linha}"><a href="/denunciar/" rel="nofollow" style="${link}">${en ? "Report this blog" : "Denunciar este blog"}</a></p>
</div></div>`;
}

function formularioCartas(ctx: Contexto): HtmlConfiavel {
  if (!ctx.cartasAtivas) return html``;
  const d = t(ctx.blog.idioma).blog;
  return html`<section class="cartas" aria-labelledby="cartas-titulo">
<h2 id="cartas-titulo">${d.cartasTitulo}</h2>
<p class="nota">${d.cartasNota}</p>
<form action="/cartas/assinar" method="post">
<label for="email-cartas" class="oculto">${d.seuEmail}</label>
<input id="email-cartas" type="email" name="email" required autocomplete="email" placeholder="${ctx.blog.idioma === "en" ? "you@example.com" : "voce@exemplo.com"}">
<button class="botao" type="submit">${d.assinar}</button>
</form>
</section>`;
}

/** Índice agrupado por ano, como um livro-caixa. */
function livro(textosDoBlog: Texto[], idioma: Blog["idioma"]): HtmlConfiavel {
  const porAno = new Map<string, Texto[]>();
  for (const texto of textosDoBlog) {
    const ano = (texto.publicado_em ?? "").slice(0, 4);
    porAno.set(ano, [...(porAno.get(ano) ?? []), texto]);
  }
  return html`<div class="livro h-feed">${[...porAno.entries()].map(
    ([ano, lista]) => html`<h2>${ano}</h2><ul>${lista.map(
      (x) => html`<li class="h-entry"><time class="dt-published" datetime="${x.publicado_em}">${dataCurta(x.publicado_em ?? "", idioma)}</time> <a class="u-url p-name" href="/${x.slug}/">${x.titulo}</a></li>`,
    )}</ul>`,
  )}</div>`;
}

export function paginaInicial(ctx: Contexto, lista: Texto[]): HtmlConfiavel {
  const d = t(ctx.blog.idioma).blog;
  const conteudo = html`<h1 class="oculto">${ctx.blog.titulo}</h1>
${lista.length ? livro(lista, ctx.blog.idioma) : html`<p>${d.semTextos}</p>`}
${formularioCartas(ctx)}`;
  return moldura(ctx, ctx.blog.titulo, ctx.blog.apresentacao || ctx.blog.titulo, conteudo, "/");
}

export function paginaTexto(
  ctx: Contexto,
  texto: Texto,
  vizinhos: { anterior?: Pick<Texto, "slug" | "titulo">; proximo?: Pick<Texto, "slug" | "titulo"> },
  aviso = "",
): HtmlConfiavel {
  const { blog } = ctx;
  const d = t(blog.idioma).blog;
  const etiquetas = JSON.parse(texto.etiquetas || "[]") as string[];
  const ehTexto = texto.tipo === "texto";
  const conteudo = html`<article class="h-entry"${texto.idioma ? confiavel(` lang="${texto.idioma.replace(/[^a-zA-Z-]/g, "")}"`) : ""}>
<h1 class="p-name">${texto.titulo}</h1>
${ehTexto && texto.publicado_em
  ? html`<p class="carta-linha"><time class="dt-published" datetime="${texto.publicado_em}">${linhaDeCarta(texto.publicado_em, blog.cidade, blog.idioma)}</time></p>`
  : ""}
<a class="u-url" href="/${texto.slug}/" hidden></a><a class="p-author h-card" href="/" hidden>${blog.titulo}</a>
<div class="e-content">${confiavel(texto.corpo_html)}</div>
${ehTexto && etiquetas.length ? html`<p class="arquivado">${d.arquivadoEm}: ${etiquetas.map((e, i) => html`${i ? ", " : ""}<a class="p-category" href="/etiqueta/${paraSlug(e)}/">${e}</a>`)}</p>` : ""}
</article>
${ehTexto
  ? html`<hr>
<form class="sublinhar" action="/${texto.slug}/sublinhar" method="post">
<p>${aviso || d.sublinharNota}</p>
${aviso ? "" : html`<button class="botao" type="submit">${d.sublinhar}</button>`}
</form>
<nav class="vizinhos" aria-label="${d.anterior} / ${d.proximo}">
${vizinhos.anterior ? html`<a href="/${vizinhos.anterior.slug}/" rel="prev">${d.anterior}: ${vizinhos.anterior.titulo}</a>` : html`<span></span>`}
${vizinhos.proximo ? html`<a href="/${vizinhos.proximo.slug}/" rel="next">${d.proximo}: ${vizinhos.proximo.titulo}</a>` : ""}
</nav>
${formularioCartas(ctx)}`
  : ""}`;
  const canonica = html`<link rel="canonical" href="/${texto.slug}/">
<meta property="og:title" content="${texto.titulo}">
<meta property="og:type" content="article">`;
  return moldura(ctx, texto.titulo, texto.resumo, conteudo, `/${texto.slug}/`, canonica);
}

/** Etiquetas do blog em ordem alfabética, cada uma com o nome como foi escrito da primeira vez. */
export function etiquetasDoBlog(lista: Texto[]): { nome: string; slug: string }[] {
  const porSlug = new Map<string, string>();
  for (const x of lista) for (const e of JSON.parse(x.etiquetas || "[]") as string[]) if (paraSlug(e) && !porSlug.has(paraSlug(e))) porSlug.set(paraSlug(e), e);
  return [...porSlug].map(([slug, nome]) => ({ nome, slug })).sort((a, b) => a.nome.localeCompare(b.nome));
}

/** Textos de uma etiqueta (ou os sem etiqueta), no mesmo livro-caixa da página inicial. */
export function paginaEtiqueta(ctx: Contexto, nome: string, lista: Texto[], caminho: string): HtmlConfiavel {
  const d = t(ctx.blog.idioma).blog;
  const conteudo = html`<h1>${nome}</h1>
${livro(lista, ctx.blog.idioma)}
<p class="nota"><a href="/busca/">${d.arquivos}</a></p>`;
  return moldura(ctx, nome, `${d.arquivadoEm}: ${nome}`, conteudo, caminho);
}

export function paginaBusca(ctx: Contexto, termo: string, resultados: Texto[], arquivos: { nome: string; slug: string }[] = [], temSemEtiqueta = false): HtmlConfiavel {
  const d = t(ctx.blog.idioma).blog;
  const conteudo = html`<h1>${d.buscarRotulo}</h1>
<form class="busca" action="/busca/" method="get" role="search">
<label for="termo" class="oculto">${d.buscarRotulo}</label>
<input id="termo" type="search" name="q" value="${termo}" maxlength="80">
<button class="botao" type="submit">${d.buscar}</button>
</form>
${termo
  ? html`<p class="nota">${d.resultadosPara} “${termo}”</p>
${resultados.length ? livro(resultados, ctx.blog.idioma) : html`<p>${d.nadaEncontrado}</p>`}`
  : ""}
${arquivos.length
  ? html`<section class="arquivos" aria-labelledby="arquivos"><h2 id="arquivos">${d.arquivos}</h2>
<p>${arquivos.map((e, i) => html`${i ? " · " : ""}<a href="/etiqueta/${e.slug}/">${e.nome}</a>`)}${temSemEtiqueta ? html` · <a href="/sem-etiqueta/">${d.semEtiqueta.toLowerCase()}</a>` : ""}</p></section>`
  : ""}`;
  return moldura(ctx, d.buscarRotulo, d.buscarRotulo, conteudo, "/busca/");
}

export function paginaAviso(ctx: Contexto, titulo: string, mensagem: string): HtmlConfiavel {
  const d = t(ctx.blog.idioma).blog;
  return moldura(ctx, titulo, mensagem, html`<h1>${titulo}</h1><p>${mensagem}</p><p><a href="/">${d.voltarInicio}</a></p>`, "");
}

export function dataDoTexto(texto: Texto, idioma: Blog["idioma"]): string {
  return texto.publicado_em ? dataPorExtenso(texto.publicado_em, idioma) : "";
}

export const MOTIVOS_DE_DENUNCIA: Record<string, [string, string]> = {
  golpe: ["Vírus, golpe ou link perigoso", "Malware, scam or dangerous link"],
  odio: ["Discurso de ódio, ameaça ou assédio", "Hate speech, threats or harassment"],
  intima: ["Imagem íntima sem consentimento", "Intimate image without consent"],
  ilegal: ["Outro conteúdo ilegal", "Other illegal content"],
  direitos: ["Texto ou imagem copiados sem permissão", "Copied text or image without permission"],
  spam: ["Spam ou propaganda", "Spam or advertising"],
  outro: ["Outro motivo", "Something else"],
};

/** Formulário de denúncia (sem script; um campo escondido serve de armadilha para robôs). */
export function paginaDenuncia(ctx: Contexto, endereco: string, enviado = false): HtmlConfiavel {
  const en = ctx.blog.idioma === "en";
  const titulo = en ? "Report this blog" : "Denunciar este blog";
  if (enviado) {
    return paginaAviso(ctx, titulo, en
      ? "Thank you. The report reached the Caramujo team, who will look at it."
      : "Obrigado. A denúncia chegou à equipe do Caramujo, que vai analisar.");
  }
  const conteudo = html`<h1>${titulo}</h1>
<p>${en
    ? "Tell the Caramujo team what is wrong. The writer of this blog does not see who reported it."
    : "Conte à equipe do Caramujo o que está errado. Quem escreve este blog não fica sabendo quem denunciou."}</p>
<form class="formulario" action="/denunciar" method="post">
<p><label for="motivo">${en ? "Reason" : "Motivo"}</label><br>
<select id="motivo" name="motivo" required>${Object.entries(MOTIVOS_DE_DENUNCIA).map(
    ([valor, [pt, ing]]) => html`<option value="${valor}">${en ? ing : pt}</option>`,
  )}</select></p>
<p><label for="endereco">${en ? "Address of the post (optional)" : "Endereço do texto (opcional)"}</label><br>
<input id="endereco" name="endereco" type="url" maxlength="300" value="${endereco}"></p>
<p><label for="detalhe">${en ? "What is wrong" : "O que está errado"}</label><br>
<textarea id="detalhe" name="detalhe" rows="5" maxlength="2000"></textarea></p>
<p><label for="contato">${en ? "Your email, if you want an answer (optional)" : "Seu e-mail, se quiser resposta (opcional)"}</label><br>
<input id="contato" name="contato" type="email" maxlength="200" autocomplete="email"></p>
<p class="oculto" aria-hidden="true"><label for="site">Site</label><input id="site" name="site" tabindex="-1" autocomplete="off"></p>
<p><button class="botao" type="submit">${en ? "Send report" : "Enviar denúncia"}</button></p>
</form>`;
  return moldura(ctx, titulo, titulo, conteudo, "", html`<meta name="robots" content="noindex">`);
}
