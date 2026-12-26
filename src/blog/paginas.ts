// Páginas públicas de um blog. HTML pronto, CSS embutido, nenhum script.

import { textos as t } from "../i18n";
import { confiavel, html, type HtmlConfiavel } from "../lib/html";
import { dataCurta, dataPorExtenso, linhaDeCarta, paraSlug } from "../lib/texto-util";
import { CABECA_PEQUENA, CONCHA_PEQUENA, MARCA_MEDIA_CAIXA, MARCA_MEDIA_DESENHO } from "../lib/marca";
import { coresFixas, CSS_BUSCA, CSS_FORMULARIO, CSS_TEXTO, cssDoBlog } from "../temas/temas";
import type { Blog, Texto } from "../tipos";

/** Quantos textos a página inicial mostra; acima disso, o resto fica em /todos/. */
export const TEXTOS_NA_INICIAL = 50;

export interface Contexto {
  blog: Blog;
  origemPrincipal: string; // https://caramujo.blog
  mostrarAssinatura: boolean;
  cartasAtivas: boolean;
  paginasFixas: Pick<Texto, "slug" | "titulo">[];
  estante: { titulo: string; url: string; descricao: string }[];
}

function moldura(ctx: Contexto, titulo: string, descricao: string, conteudo: HtmlConfiavel, atual: string, extras = html``, cartasAqui = false): HtmlConfiavel {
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
<link rel="icon" href="data:image/svg+xml,${iconeSvg(blog.titulo)}">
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
<a href="/busca/"${atual === "/busca/" ? confiavel(' aria-current="page"') : ""}>${d.buscar}</a>
${ctx.cartasAtivas ? html`<a href="${cartasAqui ? "#receber" : "/#receber"}">${d.receber}</a>` : ""}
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
  return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' fill='%2325231f'/><text x='16' y='23' font-family='Georgia,serif' font-size='22' text-anchor='middle' fill='%23fcfcfb'>${inicial.replace(/[<&>"'%#]/g, "")}</text></svg>`;
}

function rodape(ctx: Contexto): HtmlConfiavel {
  const d = t(ctx.blog.idioma).blog;
  if (!ctx.estante.length && !ctx.blog.apoio_pix && !ctx.blog.apoio_link) return html``;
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
 * A marca vai embutida (SVG dentro de <img> não segue o modo escuro no Safari) e usa a fita e a tinta da página,
 * como no resto do blog; cada elemento do selo herda as duas variáveis com !important, então o CSS do autor
 * só muda a cor da marca se mudar a do blog inteiro.
 * Ainda dá para cobrir o bloco mexendo na página inteira (html, body); ver interno/decisoes.md.
 */
function selo(ctx: Contexto): HtmlConfiavel {
  const en = ctx.blog.idioma === "en";
  const d = t(ctx.blog.idioma).blog;
  const { claro, escuro, fonte } = coresFixas(ctx.blog.tema);
  const cor = (a: string, b: string) => `${a};color:light-dark(${a},${b})`;
  // Cada parte do selo herda --fita e --tinta de quem está em volta, sem aceitar outro valor do CSS do autor.
  const herdar = "--fita:inherit;--tinta:inherit;";
  const fora = blindar(
    `all:initial;${herdar}display:block;position:relative;z-index:2147483647;zoom:1;color-scheme:light dark;` +
      // Sem fundo próprio (o all:initial deixa transparente): aparece o fundo do blog, sem faixa de outra cor.
      `color:${cor(claro.tinta2, escuro.tinta2)};` +
      `font-family:${fonte};font-size:clamp(14.5px,13.6px + .25vw,16px);line-height:1.62;text-align:left`,
  );
  const dentro = blindar(
    `all:revert;${herdar}display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:4px 24px;` +
      "box-sizing:border-box;max-width:688px;margin:0 auto;padding:16px 24px 42px",
  );
  const link = blindar(`all:revert;${herdar}color:inherit;text-decoration:none;padding:3px 0`);
  // A marca tem sempre o mesmo tamanho: altura e largura fixas, em relação à letra do selo.
  const [x0, y0, largura, altura] = MARCA_MEDIA_CAIXA.split(" ").map(Number) as [number, number, number, number];
  const estiloMarca = blindar(
    `all:revert;${herdar}display:inline-block;visibility:visible;opacity:1;width:${((1.05 * largura) / altura).toFixed(2)}em;height:1.05em;` +
      "margin:0 0 0 .35em;padding:0;border:0;vertical-align:-.14em;overflow:visible;transform:none;filter:none;clip-path:none;mask:none",
  );
  // O "@" na fita e o rastro "_/" na tinta da página, no claro e no escuro; sem as variáveis, as cores fixas do tema.
  const arroba = MARCA_MEDIA_DESENHO.match(/<path fill="[^"]*" d="([^"]+)"/)?.[1] ?? "";
  const rastro = MARCA_MEDIA_DESENHO.match(/<path d="([^"]+)" style="[^"]*stroke-width:([\d.]+)/);
  const pintar = (propriedade: string, variavel: string, a: string, b: string) =>
    `${herdar}visibility:visible;opacity:1;transform:none;${propriedade}:${a};${propriedade}:var(${variavel},light-dark(${a},${b}))`;
  const marca = confiavel(
    `<svg viewBox="${x0} ${y0} ${largura} ${altura}" aria-hidden="true" focusable="false" style="${estiloMarca}">` +
      `<path d="${arroba}" style="${blindar(pintar("fill", "--fita", claro.fita, escuro.fita))}"/>` +
      (rastro
        ? `<path d="${rastro[1]}" style="${blindar(`${pintar("stroke", "--tinta", claro.tinta, escuro.tinta)};fill:none;stroke-width:${rastro[2]};stroke-linecap:round`)}"/>`
        : "") +
      "</svg>",
  );
  return html`<div class="caramujo-selo" style="${fora}"><div style="${dentro}">
${ctx.mostrarAssinatura ? html`<a href="${ctx.origemPrincipal}/" style="${link}">${d.escritoNo} Caramujo${marca}</a>` : html`<span></span>`}
<a href="/denunciar/" rel="nofollow" style="${link}">${en ? "Report this blog" : "Denunciar este blog"}</a>
</div></div>`;
}

function formularioCartas(ctx: Contexto): HtmlConfiavel {
  if (!ctx.cartasAtivas) return html``;
  const d = t(ctx.blog.idioma).blog;
  return html`<section class="cartas" id="receber" aria-labelledby="cartas-titulo">
<h2 id="cartas-titulo">${d.cartasTitulo}</h2>
<p class="nota">${d.cartasNota}</p>
<form action="/cartas/assinar" method="post">
<label for="email-cartas" class="oculto">${d.seuEmail}</label>
<input id="email-cartas" type="email" name="email" required autocomplete="email" placeholder="${ctx.blog.idioma === "en" ? "you@example.com" : "voce@exemplo.com"}">
<button class="botao" type="submit">${d.assinar}</button>
</form>
</section>`;
}

/** Lista de textos como o sumário de um livro: título, o rastro de uma linha fina e a data. */
function livro(textosDoBlog: Texto[], idioma: Blog["idioma"], ancoras = false): HtmlConfiavel {
  return html`<ul class="livro h-feed">${textosDoBlog.map(
    (x, i) => html`<li class="h-entry"${ancoras ? confiavel(` id="mais-${i + 1}"`) : ""}><a class="u-url p-name" href="/${x.slug}/">${x.titulo}</a><time datetime="${(x.publicado_em ?? "").slice(0, 10)}">${dataCurta(x.publicado_em ?? "", idioma)}</time></li>`,
  )}</ul>`;
}

/** Página inicial: até TEXTOS_NA_INICIAL textos; acima disso, um link com o total leva a /todos/. */
export function paginaInicial(ctx: Contexto, lista: Texto[], total = lista.length): HtmlConfiavel {
  const d = t(ctx.blog.idioma).blog;
  const conteudo = html`<h1 class="oculto">${ctx.blog.titulo}</h1>
${lista.length ? livro(lista.slice(0, TEXTOS_NA_INICIAL), ctx.blog.idioma) : html`<p class="vazio">${d.semTextos}</p>`}
${total > TEXTOS_NA_INICIAL ? html`<p class="mais"><a href="/todos/">${d.verTodos(total)}</a></p>` : ""}
${formularioCartas(ctx)}`;
  return moldura(ctx, ctx.blog.titulo, ctx.blog.apresentacao || ctx.blog.titulo, conteudo, "/", html``, true);
}

/** Todos os textos publicados, numa página só. */
export function paginaTodos(ctx: Contexto, lista: Texto[]): HtmlConfiavel {
  const d = t(ctx.blog.idioma).blog;
  const conteudo = html`<h1>${d.todosTitulo}</h1>
${livro(lista, ctx.blog.idioma)}`;
  return moldura(ctx, d.todosTitulo, `${d.todosTitulo}: ${ctx.blog.titulo}`, conteudo, "/todos/");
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
  const canonica = html`<style>${confiavel(CSS_TEXTO)}</style>
<link rel="canonical" href="/${texto.slug}/">
<meta property="og:title" content="${texto.titulo}">
<meta property="og:type" content="article">`;
  return moldura(ctx, texto.titulo, texto.resumo, conteudo, `/${texto.slug}/`, canonica, ehTexto);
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

export function paginaBusca(
  ctx: Contexto,
  termo: string,
  resultados: Texto[],
  arquivos: { nome: string; slug: string }[] = [],
  temSemEtiqueta = false,
  total = resultados.length,
  proximo = 0,
): HtmlConfiavel {
  const d = t(ctx.blog.idioma).blog;
  // O campo em forma de caramujo: a concha, o corpo (a linha embaixo do campo) e a cabeça.
  const conteudo = html`<h1 class="oculto">${d.buscarRotulo}</h1>
<form class="busca" action="/busca/" method="get" role="search">${confiavel(CONCHA_PEQUENA)}<input id="termo" type="search" name="q" value="${termo}" maxlength="80" aria-label="${d.buscarRotulo}" placeholder="${d.buscar}" enterkeyhint="search">${confiavel(CABECA_PEQUENA)}<button class="oculto" type="submit">${d.buscar}</button></form>
${termo
  ? html`<p class="oculto" role="status">${d.resultadosPara} “${termo}”: ${String(total)}</p>
${resultados.length ? livro(resultados, ctx.blog.idioma, true) : html`<p>${d.nadaEncontrado}</p>`}
${total > resultados.length ? html`<p class="mais"><span class="nota">${d.resultadosLimite(resultados.length, total)}</span> <a href="/busca/?q=${encodeURIComponent(termo)}&amp;mostrar=${String(proximo)}#mais-${String(resultados.length + 1)}">${d.verMaisResultados}</a></p>` : ""}`
  : ""}
${arquivos.length
  ? html`<section class="arquivos" aria-labelledby="arquivos"><h2 id="arquivos">${d.arquivos}</h2>
<p>${arquivos.map((e, i) => html`${i ? " · " : ""}<a href="/etiqueta/${e.slug}/">${e.nome}</a>`)}${temSemEtiqueta ? html` · <a href="/sem-etiqueta/">${d.semEtiqueta.toLowerCase()}</a>` : ""}</p></section>`
  : ""}`;
  return moldura(ctx, d.buscarRotulo, d.buscarRotulo, conteudo, "/busca/", html`<style>${confiavel(CSS_BUSCA)}</style>`);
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
  return moldura(ctx, titulo, titulo, conteudo, "", html`<meta name="robots" content="noindex"><style>${confiavel(CSS_FORMULARIO)}</style>`);
}
