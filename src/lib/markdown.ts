// Markdown para HTML, no servidor.
// HTML livre fica desligado: tudo o que o autor escreve como tag vira texto.
// Assim não há como injetar script, e não precisamos de um sanitizador separado.

import MarkdownIt from "markdown-it";
import notasDeRodape from "markdown-it-footnote";

const md = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: false,
  breaks: false,
});
md.use(notasDeRodape);

// Só aceitamos links e imagens com esquemas conhecidos.
const ESQUEMAS_PERMITIDOS = /^(https?:|mailto:|#|\/|\.\/|\.\.\/)/i;
md.validateLink = (url: string) => {
  const limpo = url.trim();
  if (!/^[a-z][a-z0-9+.-]*:/i.test(limpo)) return true; // relativo
  return ESQUEMAS_PERMITIDOS.test(limpo);
};

const linkPadrao =
  md.renderer.rules.link_open ?? ((tokens, idx, opcoes, _env, self) => self.renderToken(tokens, idx, opcoes));
md.renderer.rules.link_open = (tokens, idx, opcoes, env, self) => {
  const token = tokens[idx];
  const href = String(token?.attrGet("href") ?? "");
  if (token && /^https?:/i.test(href)) token.attrSet("rel", "ugc nofollow noopener");
  return linkPadrao(tokens, idx, opcoes, env, self);
};

const imagemPadrao = md.renderer.rules.image;
md.renderer.rules.image = (tokens, idx, opcoes, env, self) => {
  const token = tokens[idx];
  // ![descrição](arquivo.mp3) vira um tocador do próprio navegador, sem script. Quem não tem tocador vê o link.
  const src = String(token?.attrGet("src") ?? "");
  if (/\.mp3(?:[?#]|$)/i.test(src)) {
    const descricao = md.utils.escapeHtml(token?.content || "Áudio");
    const endereco = md.utils.escapeHtml(src);
    return `<figure class="audio"><audio controls preload="none" src="${endereco}"><a href="${endereco}">${descricao}</a></audio><figcaption>${descricao}</figcaption></figure>`;
  }
  token?.attrSet("loading", "lazy");
  token?.attrSet("decoding", "async");
  return imagemPadrao ? imagemPadrao(tokens, idx, opcoes, env, self) : self.renderToken(tokens, idx, opcoes);
};

export function markdownParaHtml(texto: string): string {
  return md.render(texto);
}

/** Texto corrido sem marcação, para resumos, RSS e Varal. */
export function textoSimples(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[\^[^\]]*\]:?/g, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    // Barra no fim da linha é quebra de linha do Markdown (versos), não texto.
    .replace(/\\(?=[ \t]*(\n|$))/g, "")
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function resumir(markdown: string, limite = 220): string {
  // A legenda em itálico logo abaixo de uma imagem (o crédito da obra) não entra no resumo.
  const semLegendas = markdown.replace(/(!\[[^\]]*\]\([^)]*\))[ \t]*\n(?:[ \t]*\n)?[ \t]*([*_])[^\n]+\2[ \t]*(?=\n|$)/g, "$1");
  const simples = textoSimples(semLegendas);
  if (simples.length <= limite) return simples;
  const corte = simples.slice(0, limite);
  const ultimoEspaco = corte.lastIndexOf(" ");
  return (ultimoEspaco > limite * 0.6 ? corte.slice(0, ultimoEspaco) : corte) + "…";
}
