// Lista dos blogs abertos, para quem chega ao site navegar sem pressa. Sem ranking: a ordem é sorteada a cada
// semana (a mesma durante a semana inteira, para quem volta reencontrar o que viu), em grade e com páginas.
// Entram os blogs do próprio Caramujo e os de quem escreve aqui que já têm texto publicado, mais de uma semana
// de casa (a mesma espera do Varal), e-mail confirmado e a opção "pode aparecer" ligada nos ajustes.

import { origemDoSubdominio } from "../lib/enderecos";
import { html, type HtmlConfiavel } from "../lib/html";
import { dataPorExtenso, semanaIso, somarSegundos } from "../lib/texto-util";
import type { Ambiente, Idioma } from "../tipos";

interface BlogNaLista {
  subdominio: string;
  titulo: string;
  apresentacao: string;
  oficial: number;
  textos: number;
  ultimo: string;
}

export async function blogsDaLista(env: Ambiente): Promise<BlogNaLista[]> {
  const umaSemanaAtras = somarSegundos(-7 * 86400);
  const { results } = await env.BANCO.prepare(
    `SELECT b.subdominio, b.titulo, b.apresentacao, u.admin AS oficial, COUNT(t.id) AS textos, MAX(t.publicado_em) AS ultimo
       FROM blogs b
       JOIN usuarios u ON u.id = b.usuario_id
       JOIN textos t ON t.blog_id = b.id AND t.tipo = 'texto' AND t.situacao = 'publicado' AND t.visivel_em IS NOT NULL
      WHERE b.suspenso_em IS NULL AND (u.admin = 1
         OR (b.pode_ir_ao_varal = 1 AND b.criado_em <= ? AND u.email_confirmado_em IS NOT NULL))
      GROUP BY b.id`,
  )
    .bind(umaSemanaAtras)
    .all<BlogNaLista>();
  const semana = semanaIso();
  return results.sort((a, b) => sorteio(`${semana}:${a.subdominio}`) - sorteio(`${semana}:${b.subdominio}`));
}

/** Número estável para cada blog na semana (FNV-1a): a ordem muda de uma semana para outra, nunca por popularidade. */
function sorteio(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

export const BLOGS_POR_PAGINA = 24;

function item(env: Ambiente, b: BlogNaLista, en: boolean): HtmlConfiavel {
  const origem = origemDoSubdominio(env, b.subdominio);
  const endereco = origem.replace(/^https?:\/\//, "");
  const quantos = en ? `${b.textos} ${b.textos === 1 ? "post" : "posts"}` : `${b.textos} ${b.textos === 1 ? "texto" : "textos"}`;
  return html`<li><strong><a href="${origem}/">${b.titulo}</a></strong>
<span class="nota">${endereco}</span>
${b.apresentacao ? html`<span>${b.apresentacao}</span>` : ""}
<span class="nota">${quantos} · ${en ? "latest on" : "o último em"} ${dataPorExtenso(b.ultimo, en ? "en" : "pt-BR")}</span></li>`;
}

export function paginaBlogs(env: Ambiente, idioma: Idioma, lista: BlogNaLista[], pagina = 1): HtmlConfiavel {
  const en = idioma === "en";
  const oficiais = lista.filter((b) => b.oficial);
  const todos = lista.filter((b) => !b.oficial);
  const paginas = Math.max(1, Math.ceil(todos.length / BLOGS_POR_PAGINA));
  const atual = Math.min(Math.max(1, pagina), paginas);
  const outros = todos.slice((atual - 1) * BLOGS_POR_PAGINA, atual * BLOGS_POR_PAGINA);
  const base = en ? "/en/blogs/" : "/blogs/";
  const endereco = (n: number) => (n === 1 ? base : `${base}?pagina=${n}`);
  return html`<section class="abertura" aria-labelledby="titulo">
<h1 id="titulo">Blogs</h1>
<p class="abertura__apoio">${en
    ? "The open blogs on Caramujo, with no ranking: the order is shuffled every week. A blog shows up here once it has published something and has been around for a week. Writers who prefer to stay off the list can turn it off in their blog settings."
    : "Os blogs abertos do Caramujo, sem ranking: a ordem é sorteada de novo toda semana. Um blog aparece aqui depois de publicar o primeiro texto e de completar uma semana de casa. Quem preferir ficar fora da lista desliga a opção nos ajustes do blog."}</p>
</section>
<section class="secao" aria-labelledby="escritores">
<h2 id="escritores">${en ? "By the people who write here" : "De quem escreve aqui"}</h2>
${outros.length
    ? html`<ul class="grade-blogs">${outros.map((b) => item(env, b, en))}</ul>
${paginas > 1
        ? html`<nav class="paginas" aria-label="${en ? "Pages" : "Páginas"}">
${atual > 1 ? html`<a href="${endereco(atual - 1)}" rel="prev">${en ? "previous page" : "página anterior"}</a>` : html`<span></span>`}
<span class="nota">${en ? `page ${atual} of ${paginas}` : `página ${atual} de ${paginas}`}</span>
${atual < paginas ? html`<a href="${endereco(atual + 1)}" rel="next">${en ? "next page" : "próxima página"}</a>` : html`<span></span>`}
</nav>`
        : ""}`
    : html`<p>${en ? "No blogs here yet besides our own. Yours could be the first." : "Ainda não há blogs aqui além dos nossos. O seu pode ser o primeiro."} <a href="${en ? "/en/" : "/"}">${en ? "Start a blog" : "Criar um blog"}</a></p>`}
</section>
${oficiais.length && atual === 1
    ? html`<section class="secao" aria-labelledby="oficiais">
<h2 id="oficiais">${en ? "Kept by Caramujo" : "Do próprio Caramujo"}</h2>
<ul class="grade-blogs">${oficiais.map((b) => item(env, b, en))}</ul>
</section>`
    : ""}`;
}
