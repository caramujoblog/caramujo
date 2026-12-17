// Moldura das páginas do domínio principal: site, painel (Escrivaninha) e Varal.

import { confiavel, html, type HtmlConfiavel } from "../lib/html";
import { cssDoBlog } from "../temas/temas";
import type { Idioma, Usuario } from "../tipos";

const CSS_SITE = `
.site .folha{max-width:calc(72ch + 2 * var(--margem))}
.site .folha:has(.escrivaninha){max-width:calc(150ch + 2 * var(--margem))}
.site .folha:has(.tabela-larga){max-width:calc(110ch + 2 * var(--margem))}
.barra{display:flex;flex-wrap:wrap;align-items:baseline;gap:.4em 2.2ch;margin-bottom:clamp(2.5rem,8vw,5.5rem)}
.barra__nome{font-weight:700;text-decoration:none;margin-right:auto;font-size:1.1em}
.barra a[aria-current=page]{text-decoration:none;color:var(--tinta-2)}
.abertura h1{font-size:clamp(1.7rem,.9rem + 3.6vw,3.6rem);line-height:1.08;letter-spacing:-.02em;max-width:21ch;margin-bottom:.45em}
.abertura__apoio{font-size:1.1em;max-width:52ch}
.caixa{margin-top:2em;background:var(--papel-2);padding:1.4em 2ch 1.6em}
.caixa label{display:block;font-weight:700;margin-bottom:.4em}
.linha-campo{display:flex;flex-wrap:wrap;align-items:baseline;gap:.6em 1ch}
.campo-endereco{display:inline-flex;align-items:baseline;flex:1 1 26ch;min-width:0}
.campo-endereco input{flex:1 1 8ch;width:8ch}
.sufixo{color:var(--tinta-2)}
.secao{margin-top:clamp(4rem,10vw,7.5rem)}
.secao>h2{font-size:clamp(1.35rem,1.1rem + 1.1vw,1.9rem);margin-top:0;line-height:1.2}
.lado-a-lado{display:grid;grid-template-columns:1fr 1fr;gap:2.5em 4ch;align-items:start}
.lado-a-lado pre{margin:0;white-space:pre-wrap}
.rotulo{color:var(--tinta-2);margin-bottom:.4em}
.itens{list-style:none;padding:0;columns:2 34ch;column-gap:5ch}
.itens li{break-inside:avoid;margin:0 0 1.1em}
.itens strong{display:block}
.grade-blogs{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(15rem,1fr));gap:1rem}
.grade-blogs li{background:var(--papel-2);padding:1rem 1.1rem;display:flex;flex-direction:column;gap:.4rem;margin:0}
.paginas{display:flex;justify-content:space-between;align-items:baseline;gap:1rem;margin-top:1.5rem}
.planos{display:grid;grid-template-columns:repeat(auto-fit,minmax(28ch,1fr));gap:2em 5ch}
.plano h3{margin:0 0 .2em;font-size:1.15em}
.preco{font-size:1.6em;font-weight:700;margin:0 0 .4em}
.preco small{font-size:.55em;font-weight:400;color:var(--tinta-2)}
.comparacao tbody tr:nth-child(odd){background:var(--papel-2)}
.comparacao td,.comparacao th{padding-left:1ch}
.perguntas dt{font-weight:700;margin-top:1.6em}
.perguntas dd{margin:.35em 0 0}
.fim{margin-top:clamp(5rem,12vw,9rem);padding-top:2.5em}
.fim .fim__nome{font-size:clamp(2.6rem,1rem + 8vw,7rem);font-weight:700;line-height:1;letter-spacing:-.03em;margin:0 0 .35em;white-space:nowrap}
.fim__links{display:flex;flex-wrap:wrap;gap:.4em 2.4ch;color:var(--tinta-2)}
.fim p{color:var(--tinta-2);font-size:.92em}
.form p{margin-bottom:1.1em}
.form label{display:block;font-weight:700}
.form input:not([type]),.form input[type=email],.form input[type=password],.form input[type=text],.form input[type=url],.form select,.form textarea{width:100%;font:inherit;color:var(--tinta);background:transparent;border:0;border-bottom:.1em solid var(--tinta);padding:.3em 0}
.form textarea{border:.1em solid var(--tinta-2);padding:.6em 1ch;min-height:8em;resize:vertical}
.form input[type=checkbox],.form input[type=radio]{width:1.25em;height:1.25em;accent-color:var(--tinta);vertical-align:-.2em;margin-right:.4ch}
.form .ajuda{color:var(--tinta-2);font-size:.9em;margin:.2em 0 0}
.erro{color:var(--fita);font-weight:700}
.ok{color:var(--tinta);font-weight:700}
.lista-simples{list-style:none;padding:0}
.lista-simples li{display:flex;flex-wrap:wrap;gap:.2em 2ch;justify-content:space-between;padding:.5em 0}
.lista-simples li+li{margin-top:0}
.situacao{color:var(--tinta-2);font-size:.9em}
.escrivaninha{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:2em 4ch;align-items:start}
.escrivaninha>*{min-width:0}
.escrivaninha--so-texto{grid-template-columns:minmax(0,1fr)}
.escrivaninha--so-texto .escrivaninha__previa{display:none}
.escrivaninha textarea{min-height:60vh;font-size:.95em;line-height:1.55}
.previa{background:var(--papel-2);padding:1em 2ch;min-height:60vh;overflow-wrap:anywhere}
.previa pre{white-space:pre-wrap;overflow-wrap:anywhere}
.previa img,.previa video{max-width:100%;height:auto}
.editor-barra{display:flex;flex-wrap:wrap;gap:.4em 2ch;align-items:baseline;justify-content:space-between;margin:0 0 .6em}
.editor-barra .situacao{margin:0}
.aviso-rascunho{background:var(--papel-2);padding:.8em 2ch;margin:0 0 1.2em}
.metadados{margin-bottom:1.2em}
.metadados summary{cursor:pointer;font-weight:700}
summary{cursor:pointer;font-weight:700;margin:.6em 0}
.oculto{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.botoes{display:flex;flex-wrap:wrap;gap:.6em 2ch;align-items:center}
@media (max-width:48em){.lado-a-lado,.escrivaninha{grid-template-columns:minmax(0,1fr)}.previa{min-height:0}}
@media (max-width:30em){.barra__nome{flex-basis:100%}.comparacao{font-size:.88em}}
`.replace(/\n+/g, "");

// Mesma página no outro idioma, para o seletor de idioma não jogar a pessoa de volta na página inicial.
export const PARES: [string, string][] = [["/", "/en/"], ["/planos/", "/en/pricing/"], ["/blogs/", "/en/blogs/"], ["/ajuda/", "/en/help/"], ["/termos/", "/en/terms/"], ["/privacidade/", "/en/privacy/"], ["/comparar/", "/en/compare/"]];
function outroIdioma(atual: string | undefined, ingles: boolean): string {
  const par = PARES.find(([pt, en]) => (ingles ? en : pt) === atual);
  return par ? (ingles ? par[0] : par[1]) : ingles ? "/" : "/en/";
}

export interface OpcoesMoldura {
  titulo: string;
  descricao?: string;
  idioma?: Idioma;
  atual?: string;
  usuario?: Usuario | null;
  origem: string;
  scripts?: string;
  robos?: "noindex";
}

export function molduraDoSite(op: OpcoesMoldura, conteudo: HtmlConfiavel): HtmlConfiavel {
  const idioma = op.idioma ?? "pt-BR";
  const ingles = idioma === "en";
  const link = (href: string, rotulo: string) =>
    html`<a href="${href}"${op.atual === href ? confiavel(' aria-current="page"') : ""}>${rotulo}</a>`;
  return html`<html lang="${idioma}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${op.titulo}</title>
<meta name="description" content="${op.descricao ?? ""}">
${op.robos ? html`<meta name="robots" content="noindex">` : ""}
${!op.robos && op.atual ? html`<link rel="canonical" href="${op.origem}${op.atual}">` : ""}
${!op.robos && op.atual && PARES.some(([pt, en]) => pt === op.atual || en === op.atual)
    ? PARES.filter(([pt, en]) => pt === op.atual || en === op.atual).map(([pt, en]) => html`<link rel="alternate" hreflang="pt-BR" href="${op.origem}${pt}"><link rel="alternate" hreflang="en" href="${op.origem}${en}"><link rel="alternate" hreflang="x-default" href="${op.origem}${pt}">`)
    : ""}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>${confiavel(cssDoBlog("datilografado", op.origem) + CSS_SITE)}</style>
</head>
<body class="site">
<div class="folha">
<header class="barra">
<a class="barra__nome" href="/">caramujo <span aria-hidden="true"><span class="marca__concha">@</span>_/</span></a>
${link(ingles ? "/en/blogs/" : "/blogs/", "Blogs")}
${link("/varal/", "Varal")}
${link(ingles ? "/en/pricing/" : "/planos/", ingles ? "Pricing" : "Planos")}
${link(ingles ? "/en/help/" : "/ajuda/", ingles ? "Help" : "Ajuda")}
${op.usuario ? link("/escrivaninha/", ingles ? "Desk" : "Escrivaninha") : link("/entrar/", ingles ? "Log in" : "Entrar")}
${ingles ? html`<a href="${outroIdioma(op.atual, true)}" lang="pt-BR" hreflang="pt-BR">Português</a>` : html`<a href="${outroIdioma(op.atual, false)}" lang="en" hreflang="en">English</a>`}
</header>
<main>
${conteudo}
</main>
<footer class="fim">
<p class="fim__nome" aria-hidden="true">caramujo <span class="marca__concha">@</span>_/</p>
<nav class="fim__links" aria-label="${ingles ? "Footer" : "Rodapé"}">
<a href="${ingles ? "/en/blogs/" : "/blogs/"}">Blogs</a>
<a href="/varal/">Varal</a>
<a href="${ingles ? "/en/pricing/" : "/planos/"}">${ingles ? "Pricing" : "Planos"}</a>
<a href="${ingles ? "/en/help/" : "/ajuda/"}">${ingles ? "Help" : "Ajuda"}</a>
<a href="${ingles ? "/en/compare/" : "/comparar/"}">${ingles ? "Compare" : "Comparar"}</a>
<a href="${ingles ? "/en/terms/" : "/termos/"}">${ingles ? "Terms" : "Termos"}</a>
<a href="${ingles ? "/en/privacy/" : "/privacidade/"}">${ingles ? "Privacy" : "Privacidade"}</a>
<a href="/dados-do-vendedor/">${ingles ? "Seller details" : "Dados do vendedor"}</a>
<a href="https://github.com/caramujoblog/caramujo">${ingles ? "Open source" : "Código aberto"}</a>
</nav>
<p>${ingles
    ? "Made in Brazil. No tracking cookies."
    : "Feito no Brasil. Sem cookies de rastreamento."}</p>
</footer>
</div>
${op.scripts ? confiavel(`<script>${op.scripts}</script>`) : ""}
</body>
</html>`;
}

export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#fbfbf9"/><text x="16" y="23" font-family="Courier New,monospace" font-size="24" font-weight="700" text-anchor="middle" fill="#b3261e">@</text></svg>`;
