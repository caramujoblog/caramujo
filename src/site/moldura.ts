// Moldura das páginas do domínio principal: site, painel (Escrivaninha) e Varal.

import { confiavel, html, type HtmlConfiavel } from "../lib/html";
import { FAVICON, marca } from "../lib/marca";
import { CSS_BUSCA, CSS_FORMULARIO, CSS_TEXTO, cssDoBlog } from "../temas/temas";
import type { Idioma, Usuario } from "../tipos";

const CSS_SITE = `
.site .folha{max-width:728px;padding:2.2rem 24px 3rem}
.site .folha:has(.escrivaninha){max-width:1248px}
.barra{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:.4rem 1.5rem;font-size:1.05em}
.barra a{text-decoration:none;padding:.15em 0}
.marca{display:inline-block;height:1em;width:auto;vertical-align:-.12em;overflow:visible}
.barra .marca{margin-left:.3em}
.nav{display:flex;flex-wrap:wrap;gap:0 1.25rem;margin:.5rem 0 clamp(2.2rem,6vw,3.6rem)}
.nav a{color:var(--fita);text-decoration:none;padding:.3em 0}
.nav a[aria-current]{color:var(--tinta-2)}
.nav a:hover,.pe a:hover{text-decoration:underline}
.nav--secao{margin:-.6rem 0 1.6rem}
.site h1{font-size:clamp(2.1rem,1.5rem + 2vw,2.8rem);margin:0 0 1.2rem}
.site main h2{font-size:1.6rem;margin:3.4rem 0 .8rem}
.site main h3{font-size:1.25em;margin:2em 0 .5em}
.site main a:not(.botao){color:var(--fita);text-decoration:none}
.site main a:not(.botao):hover{text-decoration:underline}
.site main p,.site main dl{margin:0 0 1.1em}
.pe{margin-top:5rem;color:var(--tinta-2);font-size:.9em}
.pe nav{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.3rem 2rem}
.pe span{display:flex;flex-wrap:wrap;gap:.3rem 1.35rem}
.pe a{text-decoration:none;padding:.2em 0;display:inline-block}
.pe .marca{height:1.15em;margin-bottom:1rem;display:block}
.capa{min-height:100vh;min-height:100svh;display:flex;flex-direction:column;overflow:hidden}
.coluna{width:min(780px,100% - 48px);margin-inline:auto}
.capa .barra{padding-top:2.2rem}
.meio{margin-block:auto;padding:2.5rem 0}
.meio h1{font-size:clamp(1.9rem,9.6vw,3.65rem);line-height:1.12;margin:0 0 1.4rem;max-width:19ch}
.meio>p{max-width:33em;margin:0 0 4.4rem}
.bicho{display:flex;align-items:flex-end;position:relative;height:60px}
.bicho::before{content:"";position:absolute;right:calc(100% + 4px);bottom:1px;width:100vw;height:1px;background:linear-gradient(90deg,transparent 40%,color-mix(in srgb,var(--fita) 35%,var(--papel)))}
.concha{flex:none;height:50px;width:auto;color:var(--fita);margin:0 5px 1px 0}
.corpo{flex:1;min-width:0;display:flex;align-items:last baseline;height:100%;border-bottom:1.5px solid var(--tinta);padding:calc(60px - 1.2em - 11px) 12px 9px;font-size:clamp(1.15rem,.9rem + 1vw,1.5rem);line-height:1.2;white-space:nowrap;cursor:text}
.corpo input{font:inherit;line-height:1.2;height:1.2em;min-height:0;color:inherit;background:none;border:0;border-radius:0;padding:0;margin:0;field-sizing:content;min-width:1ch;max-width:100%;caret-color:var(--fita)}
.corpo input::placeholder{color:var(--tinta-2);opacity:.9}
.corpo:focus-within{outline:2px solid var(--fita);outline-offset:4px}
.corpo input:focus-visible{outline:0}
.cabeca{flex:none;width:24px;height:59.3px;margin-left:-1px;overflow:visible}
.criar{font:inherit;font-size:1.1em;color:var(--fita);background:none;border:0;padding:.3em 0 .15em;margin-left:1.6rem;cursor:pointer;white-space:nowrap;min-height:40px}
.criar:hover{text-decoration:underline}
.regra{margin:.9rem 0 0;color:var(--tinta-2);font-size:.9em}
.regra[data-erro]{color:var(--fita)}
.fatos{margin:0 0 1.1rem}
.capa .pe{margin-top:0;padding-bottom:2rem}
.capa .pe .fatos a{text-decoration:underline;text-decoration-color:var(--linha)}
.par{display:grid;grid-template-columns:1fr 1fr;gap:1.5rem 2.6rem;margin:1.4rem 0}
.par pre{margin:0;font:inherit;white-space:pre-wrap;color:var(--tinta-2);background:none;padding:0}
.par h3{font-size:1.35em;line-height:1.25;margin:0 0 .6em}
.par ul{margin:0;padding-left:1.1em}
.ganha{margin:1.4rem 0;border-top:1px solid var(--linha)}
.ganha div{display:grid;grid-template-columns:11rem 1fr;gap:.2rem 1.5rem;padding:.75em 0;border-bottom:1px solid var(--linha)}
.ganha dt{color:var(--tinta)}
.ganha dd{margin:0;color:var(--tinta-2)}
.indice{list-style:none;padding:0;margin:0 0 1rem}
.indice li{margin:0}
.indice a{display:block;padding:.2em 0}
.compara{margin:0 0 1.6rem}
.compara section{padding:1.1rem 0;border-top:1px solid var(--linha)}
.site main .compara h2,.site main .compara h3{font-size:1.3rem;margin:0 0 .5rem}
.compara dl{margin:0;display:grid;grid-template-columns:repeat(var(--colunas,4),minmax(0,1fr));gap:.2rem 1.4rem}
.compara dt{color:var(--tinta-2);font-size:.88em}
.compara dd{margin:0}
.compara div{min-width:0}
.perguntas dt{color:var(--fita);margin-top:1.4em}
.perguntas dd{margin:.2em 0 0}
.ajuda pre,.site main pre{white-space:pre-wrap;overflow-wrap:anywhere}
.planos{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr));gap:1.6em 2.6rem}
.plano h3{margin:0 0 .2em}
.preco{font-size:1.6em;margin:0 0 .4em}
.preco small{font-size:.55em;color:var(--tinta-2)}
.grade-blogs{list-style:none;padding:0;margin:0;border-top:1px solid var(--linha)}
.grade-blogs li{display:flex;flex-direction:column;gap:.2rem;margin:0;padding:.8em 0;border-bottom:1px solid var(--linha)}
.paginas{display:flex;justify-content:space-between;align-items:baseline;gap:1rem;margin-top:1.5rem}
.comparacao{border-collapse:collapse;width:100%}
.comparacao th{font-weight:400}
.grade-blogs strong,.lista-simples strong,.itens strong{font-weight:400}
.campo-endereco{display:flex;align-items:baseline;border-bottom:1px solid var(--tinta)}
.form .campo-endereco input[type=text],.form .campo-endereco input:not([type]){flex:1 1 4ch;min-width:0;width:auto;border:0}
.sufixo{color:var(--tinta-2);white-space:nowrap}
.comparacao th,.comparacao td{border-bottom:1px solid var(--linha);padding:.5em 1em .5em 0;text-align:left;vertical-align:top}
.form p{margin-bottom:1.2em}
.form label{display:block;color:var(--tinta-2);font-size:.9em}
.form input:not([type]),.form input[type=email],.form input[type=password],.form input[type=text],.form input[type=url],.form input[type=search],.form input[type=datetime-local],.form select,.form textarea{width:100%;font:inherit;color:var(--tinta);background:transparent;border:0;border-bottom:1px solid var(--tinta);border-radius:0;padding:.25em 0}
.form input[type=file]{max-width:100%;font:inherit;font-size:.9em}
.form textarea{border:1px solid var(--tinta-2);padding:.6em .8em;min-height:8em;resize:vertical}
.form input[type=checkbox],.form input[type=radio]{width:1.15em;height:1.15em;accent-color:var(--fita);vertical-align:-.2em;margin-right:.4ch}
.form label:has(input[type=checkbox]),.form label:has(input[type=radio]){color:var(--tinta);font-size:1em}
.form fieldset{border:0;padding:0;margin:0 0 1.2em;min-width:0}
.form legend{color:var(--tinta-2);font-size:.9em;padding:0;margin-bottom:.2em}
.form label.tema{display:grid;grid-template-columns:1.6rem 1fr;gap:0 .3rem;padding:.35em 0;align-items:start;color:var(--tinta);font-size:1em}
.tema input{margin:.25em 0 0}
.tema small{display:block;color:var(--tinta-2);font-size:.86em}
html:has(.salvar){scroll-padding-bottom:5rem}
form:has(textarea:focus) .salvar{position:static}
.form .ajuda{color:var(--tinta-2);font-size:.9em;margin:.2em 0 0}
.erro{color:var(--fita)}
.ok{color:var(--tinta)}
.lista-simples{list-style:none;padding:0;margin:0 0 2.2rem}
.lista-simples li{display:flex;flex-wrap:wrap;gap:.1em 1.5em;justify-content:space-between;padding:.4em 0;margin:0}
.situacao{color:var(--tinta-2);font-size:.86em}
.escrivaninha{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:2em 2.6rem;align-items:start}
.escrivaninha>*{min-width:0}
.escrivaninha--so-texto{grid-template-columns:minmax(0,1fr)}
.escrivaninha--so-texto .escrivaninha__previa{display:none}
.escrivaninha textarea{min-height:60vh;font-size:.95em;line-height:1.55}
.previa{background:var(--papel-2);padding:1em 1.2em;min-height:60vh;overflow-wrap:anywhere}
.previa pre{white-space:pre-wrap;overflow-wrap:anywhere}
.previa img,.previa video{max-width:100%;height:auto}
.editor-barra{display:flex;flex-wrap:wrap;gap:.4em 1.5em;align-items:baseline;justify-content:space-between;margin:0 0 .6em}
.editor-barra .situacao{margin:0}
.aviso-rascunho{background:var(--papel-2);padding:.8em 1.2em;margin:0 0 1.2em}
.metadados{margin-bottom:1.2em}
summary{cursor:pointer;color:var(--fita);margin:.6em 0;padding:.2em 0}
.oculto{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.botoes{display:flex;flex-wrap:wrap;gap:.2em 1.6em;align-items:center}
.salvar{position:sticky;bottom:0;z-index:1;background:var(--papel);border-top:1px solid var(--linha);padding:.5rem 0;margin-top:1.6rem;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.2rem 1.6rem}
.salvar .botao{font-size:1.05em}
.acao{display:flex;flex-wrap:wrap;gap:.3rem 1.4rem;margin:0 0 1.8rem}
.site main .acao a{padding:.25em 0}
.site main .acao a:first-child{flex-basis:100%;font-size:1.2em}
.itens{list-style:none;margin:0 0 2.2rem;padding:0}
.itens li{padding:.35em 0;line-height:1.35;margin:0}
.itens>li>span{display:block;color:var(--tinta-2);font-size:.86em;margin-top:.1em}
.site main h2.menor{font-size:1.3rem;margin:0 0 .5rem}
.mais{display:flex;flex-wrap:wrap;gap:0 1rem;align-items:baseline;margin:-1.2rem 0 2.2rem}
.mais span{color:var(--tinta-2);font-size:.86em}
.mais a{display:inline-block;padding:.4em 0}
.codigo{display:block;font:.86em/1.45 ui-monospace,"Courier Prime",monospace;color:var(--tinta);background:var(--papel-2);padding:.5em .6em;overflow-wrap:anywhere;-webkit-user-select:all;user-select:all;cursor:text}
.site main table{display:table;table-layout:fixed;width:100%;overflow:visible}
.site main td,.site main th{overflow-wrap:anywhere}
.numeros{table-layout:auto!important}
.numeros td+td,.numeros th+th{white-space:nowrap;overflow-wrap:normal;text-align:right;padding-right:0;padding-left:.8em}
.quebra{overflow-wrap:anywhere}
@media (max-width:600px){.meio>p{margin-bottom:3rem}.capa .barra{padding-top:1.6rem}.meio form{padding-bottom:3.2rem;position:relative}.criar{position:absolute;right:0;bottom:0;margin:0}.bicho{position:static}.bicho::before{bottom:calc(3.2rem + 1px)}.concha{height:42px}.corpo{padding:calc(60px - 1.2em - 10px) 8px 8px}.capa .pe{padding-bottom:1.4rem}.par,.ganha div{grid-template-columns:1fr}.compara dl{grid-template-columns:1fr;gap:.55rem}.compara div{display:grid;grid-template-columns:6.2rem minmax(0,1fr);gap:.8rem}.comparacao thead{display:none}.comparacao tr,.comparacao td,.comparacao th{display:block}.comparacao tr{border-bottom:1px solid var(--linha);padding:.6em 0}.comparacao td,.comparacao th{border:0;padding:.1em 0}.comparacao td[data-rotulo]::before{content:attr(data-rotulo) ": ";color:var(--tinta-2)}}
@media (max-width:48em){.escrivaninha{grid-template-columns:minmax(0,1fr)}.previa{min-height:0}}
`.replace(/\n+/g, "");

// Mesma página no outro idioma, para o seletor de idioma não jogar a pessoa de volta na página inicial.
export const PARES: [string, string][] = [["/", "/en/"], ["/o-que-e/", "/en/about/"], ["/planos/", "/en/pricing/"], ["/blogs/", "/en/blogs/"], ["/ajuda/", "/en/help/"], ["/termos/", "/en/terms/"], ["/privacidade/", "/en/privacy/"], ["/comparar/", "/en/compare/"]];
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
  scripts?: string[]; // cada um vira uma <script> própria; todos precisam estar em src/site/politica.ts
  robos?: "noindex";
  capa?: boolean; // página inicial: cabe numa tela, com os links no rodapé
}

export function molduraDoSite(op: OpcoesMoldura, conteudo: HtmlConfiavel): HtmlConfiavel {
  const idioma = op.idioma ?? "pt-BR";
  const ingles = idioma === "en";
  const atual = (href: string) => (op.atual === href ? confiavel(' aria-current="page"') : "");
  const link = (href: string, rotulo: string) => html`<a href="${href}"${atual(href)}>${rotulo}</a>`;
  const inicio = ingles ? "/en/" : "/";
  const conta = op.usuario ? link("/escrivaninha/", ingles ? "Desk" : "Escrivaninha") : link("/entrar/", ingles ? "Log in" : "Entrar");
  const idiomaLink = ingles
    ? html`<a href="${outroIdioma(op.atual, true)}" lang="pt-BR" hreflang="pt-BR">Português</a>`
    : html`<a href="${outroIdioma(op.atual, false)}" lang="en" hreflang="en">English</a>`;
  const menu = html`${link(ingles ? "/en/about/" : "/o-que-e/", ingles ? "About" : "O que é")}
${link(ingles ? "/en/blogs/" : "/blogs/", "Blogs")}
${link("/varal/", "Varal")}
${link(ingles ? "/en/pricing/" : "/planos/", ingles ? "Pricing" : "Planos")}
${link(ingles ? "/en/help/" : "/ajuda/", ingles ? "Help" : "Ajuda")}`;
  const termos = html`${link(ingles ? "/en/terms/" : "/termos/", ingles ? "Terms" : "Termos")}
${link(ingles ? "/en/privacy/" : "/privacidade/", ingles ? "Privacy" : "Privacidade")}`;
  const codigo = "https://github.com/caramujoblog/caramujo";
  const corpo = op.capa
    ? html`<div class="capa">
<header class="coluna barra"><a href="${inicio}" aria-current="page">caramujo</a>${conta}</header>
<main class="coluna meio">
${conteudo}
</main>
<footer class="coluna pe">
<p class="fatos">${ingles ? "Light pages, CSS of your choosing and " : "Páginas leves, CSS à sua escolha e "}<a href="${codigo}">${ingles ? "open source" : "código aberto"}</a>.</p>
<nav aria-label="${ingles ? "Site" : "Site"}"><span>${menu}</span><span>${idiomaLink}
${termos}</span></nav>
</footer>
</div>`
    : html`<div class="folha">
<header>
<div class="barra"><a href="${inicio}">caramujo${confiavel(marca("fina"))}</a>${conta}</div>
<nav class="nav" aria-label="${ingles ? "Site" : "Site"}">${menu}</nav>
</header>
<main>
${conteudo}
</main>
<footer class="pe">
${confiavel(marca("media"))}
<nav aria-label="${ingles ? "Footer" : "Rodapé"}"><span>${link(ingles ? "/en/compare/" : "/comparar/", ingles ? "Compare" : "Comparar")}
<a href="${codigo}">${ingles ? "Open source" : "Código aberto"}</a>
${idiomaLink}</span><span>${termos}
${link("/dados-do-vendedor/", ingles ? "Seller details" : "Dados do vendedor")}</span></nav>
</footer>
</div>`;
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
<style>${confiavel(cssDoBlog("folha", op.origem) + CSS_TEXTO + CSS_BUSCA + CSS_FORMULARIO + CSS_SITE)}</style>
</head>
<body class="site">
${corpo}
${(op.scripts ?? []).map((s) => confiavel(`<script>${s}</script>`))}
</body>
</html>`;
}

export const FAVICON_SVG = FAVICON;
