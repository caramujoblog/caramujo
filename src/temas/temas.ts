// Temas dos blogs. A estrutura é uma só; cada tema troca papel e tinta.
// O CSS vai embutido em cada página, então nenhum arquivo extra é baixado além da fonte.

import { limparCssProprio } from "./css-proprio";

export interface Paleta {
  papel: string;
  papel2: string;
  tinta: string;
  tinta2: string;
  fita: string;
  grifo: string;
}

export type Fonte = "courier" | "baskerville" | "elite";

export interface Tema {
  id: string;
  nome: { "pt-BR": string; en: string };
  descricao: { "pt-BR": string; en: string };
  claro: Paleta;
  escuro: Paleta;
  fonte: Fonte;
  exclusivo: boolean; // só no plano Concha
  extra?: string; // CSS próprio do tema
}

export const TEMAS: Tema[] = [
  {
    id: "datilografado",
    nome: { "pt-BR": "Datilografado", en: "Typewritten" },
    descricao: {
      "pt-BR": "Tinta preta e o vermelho da fita bicolor.",
      en: "Black ink and the red half of a two-colour ribbon.",
    },
    claro: { papel: "#fbfbf9", papel2: "#efeeeb", tinta: "#1b1a18", tinta2: "#5b5750", fita: "#b3261e", grifo: "#f6dcd8" },
    escuro: { papel: "#141413", papel2: "#22211f", tinta: "#e6e6e3", tinta2: "#a3a29e", fita: "#f07a70", grifo: "#4a2420" },
    fonte: "courier",
    exclusivo: false,
  },
  {
    id: "carbono",
    nome: { "pt-BR": "Carbono", en: "Carbon" },
    descricao: {
      "pt-BR": "O azul da segunda via, copiada pelo papel-carbono.",
      en: "The blue of a carbon copy.",
    },
    claro: { papel: "#f8f9fb", papel2: "#e8ebf2", tinta: "#1f2b5c", tinta2: "#56608a", fita: "#3550c0", grifo: "#d9e0f7" },
    escuro: { papel: "#10131c", papel2: "#1b2030", tinta: "#d8deef", tinta2: "#99a2c2", fita: "#91a6ff", grifo: "#26305a" },
    fonte: "courier",
    exclusivo: false,
  },
  {
    id: "mimeografo",
    nome: { "pt-BR": "Mimeógrafo", en: "Mimeograph" },
    descricao: {
      "pt-BR": "O roxo de álcool das provas rodadas na escola.",
      en: "The purple of school handouts run on a spirit duplicator.",
    },
    claro: { papel: "#fafafa", papel2: "#eeebf3", tinta: "#45266f", tinta2: "#715f8f", fita: "#7d3cbd", grifo: "#e7dcf5" },
    escuro: { papel: "#16121c", papel2: "#231d2d", tinta: "#e3d9f2", tinta2: "#aa9bc2", fita: "#c79df2", grifo: "#3a2952" },
    fonte: "courier",
    exclusivo: false,
  },
  {
    id: "caderno",
    nome: { "pt-BR": "Caderno", en: "Notebook" },
    descricao: {
      "pt-BR": "Folha de caderno escolar, com a margem vermelha à esquerda e tinta azul.",
      en: "A school notebook page, with the red margin on the left and blue ink.",
    },
    claro: { papel: "#fdfdfa", papel2: "#eef1f7", tinta: "#1d2433", tinta2: "#566079", fita: "#c2362b", grifo: "#f7dcd9" },
    escuro: { papel: "#13161c", papel2: "#1f2430", tinta: "#dfe4ee", tinta2: "#9aa3b8", fita: "#ef7b70", grifo: "#47231f" },
    fonte: "courier",
    exclusivo: true,
    extra: `:root{--linha-margem:#e39a93}@media (prefers-color-scheme:dark){:root{--linha-margem:#6a302b}}
.folha{border-left:.15em solid var(--linha-margem)}`,
  },
  {
    id: "livro",
    nome: { "pt-BR": "Livro", en: "Book" },
    descricao: {
      "pt-BR": "Letra serifada de livro impresso, para textos longos.",
      en: "A serif book face, for long reads.",
    },
    claro: { papel: "#faf8f4", papel2: "#efebe3", tinta: "#2a241e", tinta2: "#6a5f53", fita: "#8c3a1b", grifo: "#f1ddcf" },
    escuro: { papel: "#17140f", papel2: "#241f19", tinta: "#ece5da", tinta2: "#a99d8d", fita: "#e8936b", grifo: "#4a2a1a" },
    fonte: "baskerville",
    exclusivo: true,
    extra: `body{line-height:1.7}`,
  },
  {
    id: "maquina-antiga",
    nome: { "pt-BR": "Máquina antiga", en: "Old typewriter" },
    descricao: {
      "pt-BR": "Letra de fita gasta, como cópia batida numa máquina de décadas.",
      en: "Worn-ribbon type, like a copy from a decades-old machine.",
    },
    claro: { papel: "#f7f5ef", papel2: "#ebe7dd", tinta: "#26231e", tinta2: "#625b50", fita: "#9e2b22", grifo: "#efd8d3" },
    escuro: { papel: "#15140f", papel2: "#221f18", tinta: "#e9e4d8", tinta2: "#a59e8f", fita: "#ea7a6c", grifo: "#47231e" },
    fonte: "elite",
    exclusivo: true,
  },
];

export function temaPorId(id: string): Tema {
  return TEMAS.find((t) => t.id === id) ?? (TEMAS[0] as Tema);
}

function variaveis(p: Paleta): string {
  return `--papel:${p.papel};--papel-2:${p.papel2};--tinta:${p.tinta};--tinta-2:${p.tinta2};--fita:${p.fita};--grifo:${p.grifo};`;
}

const FAMILIAS: Record<Fonte, { nome: string; pilha: string; arquivos: [string, number, string][] }> = {
  courier: {
    nome: "Courier Prime",
    pilha: '"Courier Prime","Courier New",Courier,monospace',
    arquivos: [["courier-prime-regular.woff2", 400, "normal"], ["courier-prime-bold.woff2", 700, "normal"], ["courier-prime-italic.woff2", 400, "italic"]],
  },
  baskerville: {
    nome: "Libre Baskerville",
    pilha: '"Libre Baskerville",Georgia,"Times New Roman",serif',
    arquivos: [["libre-baskerville-regular.woff2", 400, "normal"], ["libre-baskerville-bold.woff2", 700, "normal"], ["libre-baskerville-italic.woff2", 400, "italic"]],
  },
  elite: {
    nome: "Special Elite",
    pilha: '"Special Elite","Courier Prime","Courier New",monospace',
    arquivos: [["special-elite-regular.woff2", 400, "normal"]],
  },
};

/** Fontes servidas pelo domínio principal, com cache longo e CORS aberto. Só as do tema escolhido. */
export function cssFontes(origemFontes: string, fonte: Fonte = "courier"): string {
  const familia = FAMILIAS[fonte];
  return familia.arquivos
    .map(([arquivo, peso, estilo]) => `@font-face{font-family:"${familia.nome}";src:url("${origemFontes}/fontes/${arquivo}") format("woff2");font-weight:${peso};font-style:${estilo};font-display:swap}`)
    .join("");
}

const ESTRUTURA = `
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{margin:0;background:var(--papel);color:var(--tinta);font-family:var(--fonte);font-size:clamp(1.0625rem,.98rem + .35vw,1.1875rem);line-height:1.62;font-kerning:none}
::selection{background:var(--grifo);color:var(--tinta)}
.folha{max-width:calc(64ch + 2 * var(--margem));padding:clamp(2rem,6vw,4.5rem) var(--margem) 3rem;margin:0 auto}
.timbre{margin-bottom:3em}
.timbre__nome{display:inline-block;font-size:1.15em;font-weight:700;text-decoration:none;letter-spacing:.02em}
.timbre__apresentacao{margin:.2em 0 0;color:var(--tinta-2)}
.timbre__nav{margin-top:.6em}
.timbre__nav a{margin-right:1.5ch}
.timbre__nav a[aria-current=page]{text-decoration:none;color:var(--tinta-2)}
a{color:inherit;text-decoration:underline;text-decoration-thickness:.08em;text-underline-offset:.18em}
a:hover{color:var(--fita)}
a:focus-visible,button:focus-visible,input:focus-visible{outline:.15em solid var(--fita);outline-offset:.15em}
h1,h2,h3,h4{font-weight:700;line-height:1.3;margin:2.2em 0 .7em}
h1{font-size:1.45em;margin-top:0}
h2{font-size:1.2em}
h3,h4{font-size:1em}
p,ul,ol,pre,blockquote,table,figure{margin:0 0 1.2em}
ul,ol{padding-left:3ch}
li+li{margin-top:.3em}
blockquote{margin-left:4ch;margin-right:0;padding:0;font-style:italic}
hr{border:0;margin:2.4em 0;text-align:center;height:auto}
hr::after{content:"*   *   *";white-space:pre;color:var(--tinta-2)}
code{font-family:inherit;background:var(--papel-2);padding:.05em .35ch}
pre{background:var(--papel-2);padding:1em 2ch;overflow-x:auto;line-height:1.45}
pre code{background:none;padding:0}
img,video{max-width:100%;height:auto;display:block}
.audio{margin:0 0 1.2em}.audio audio{width:100%;display:block}.audio figcaption{color:var(--tinta-2);font-size:.92em;margin-top:.3em}
table{border-collapse:collapse;width:100%}
th,td{text-align:left;padding:.35em 2ch .35em 0;vertical-align:top}
thead th{border-bottom:.1em solid var(--tinta)}
.livro{margin:0 0 2em}
.livro h2{font-size:1em;color:var(--tinta-2);margin:2em 0 .5em}
.livro ul{list-style:none;padding:0;margin:0}
.livro li{display:grid;grid-template-columns:8ch 1fr;gap:0 2ch}
.livro time{color:var(--tinta-2)}
.carta-linha{color:var(--tinta-2);margin:-.3em 0 2em}
.arquivado{color:var(--tinta-2);font-size:.92em;margin-top:2em}
.footnotes{font-size:.92em;color:var(--tinta-2)}
.footnotes-sep{display:none}
.footnotes{margin-top:2.4em}
.footnote-ref a,.footnote-backref{text-decoration:none}
.vizinhos{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.6em 3ch;margin:2.4em 0}
.sublinhar{margin-top:2.4em}
.sublinhar p,.nota{color:var(--tinta-2);font-size:.92em;margin-bottom:.5em}
.botao{font:inherit;font-weight:700;color:var(--papel);background:var(--tinta);border:0;padding:.45em 1.6ch;cursor:pointer;text-decoration:none;display:inline-block}
.botao:hover{background:var(--fita);color:var(--papel)}
.botao--claro{background:transparent;color:var(--tinta);text-decoration:underline;padding-left:0;padding-right:0;font-weight:400}
.botao--claro:hover{background:transparent;color:var(--fita)}
input[type=email],input[type=text],input[type=search],input[type=url],select,textarea{font:inherit;color:var(--tinta);background:transparent;border:0;border-bottom:.1em solid var(--tinta);padding:.25em 0;min-width:0;min-height:2em}
textarea{width:100%;border:.1em solid var(--tinta-2);padding:.4em 1ch}
select{background:var(--papel)}
.cartas form,.busca{display:flex;flex-wrap:wrap;gap:.6em 2ch;align-items:end}
.cartas input,.busca input{flex:1 1 20ch}
.formulario p{margin:0 0 1.1em}
.formulario input:not([type=hidden]),.formulario select,.formulario textarea{width:100%;max-width:48ch}
.estante ul{list-style:none;padding:0}
.rodape{margin-top:4.5em;color:var(--tinta-2);font-size:.92em}
.rodape h2{color:var(--tinta);font-size:1em}
.marca__concha{color:var(--fita)}
.oculto{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media (max-width:30em){.livro li{grid-template-columns:1fr}.livro li+li{margin-top:.7em}blockquote{margin-left:2ch}}
@media print{body{background:#fff;color:#000}.timbre__nav,.cartas,.sublinhar,.vizinhos{display:none}}
`;

function compactar(css: string): string {
  return css.replace(/\n+/g, "").replace(/\s{2,}/g, " ").trim();
}

const ESTRUTURA_COMPACTA = compactar(ESTRUTURA);

/** Tema que vale de fato: quem saiu da Concha volta ao Datilografado nos temas exclusivos. */
export function temaEfetivo(temaId: string, temTemasExtras: boolean): Tema {
  const tema = temaPorId(temaId);
  return tema.exclusivo && !temTemasExtras ? (TEMAS[0] as Tema) : tema;
}

/**
 * CSS completo do blog. O CSS próprio do autor é limpo aqui, ao montar a página, e não só ao salvar:
 * assim vale para o que já estava guardado, e as imagens /i/ passam a apontar para o domínio principal.
 */
export function cssDoBlog(temaId: string, origemFontes: string, cssProprio = ""): string {
  const tema = temaPorId(temaId);
  return (
    cssFontes(origemFontes, tema.fonte) +
    `:root{${variaveis(tema.claro)}--fonte:${FAMILIAS[tema.fonte].pilha};--margem:clamp(1.25rem,6vw,5.5rem);color-scheme:light dark}` +
    `@media (prefers-color-scheme:dark){:root{${variaveis(tema.escuro)}}}` +
    ESTRUTURA_COMPACTA +
    (tema.extra ? compactar(tema.extra) : "") +
    (cssProprio ? limparCssProprio(cssProprio, origemFontes) : "")
  );
}

/** Cores fixas do tema, para o que o CSS do autor não pode mudar (o selo do rodapé). */
export function coresFixas(temaId: string): { claro: Paleta; escuro: Paleta; fonte: string } {
  const tema = temaPorId(temaId);
  return { claro: tema.claro, escuro: tema.escuro, fonte: FAMILIAS[tema.fonte].pilha };
}

// O CSS do autor passa por um analisador de verdade; ver css-proprio.ts.
export { analisarCssProprio, limparCssProprio, LIMITE_CSS } from "./css-proprio";

/** Ponto de partida do CSS próprio: as variáveis do tema atual e as partes da página, comentadas. */
export function modeloCss(temaId: string): string {
  const t = temaPorId(temaId);
  const c = t.claro;
  const e = t.escuro;
  return `/* Cores e letra. Troque os valores; o resto do tema acompanha. */
:root {
  --papel: ${c.papel};    /* fundo */
  --papel-2: ${c.papel2};  /* caixas e citações */
  --tinta: ${c.tinta};    /* texto */
  --tinta-2: ${c.tinta2};  /* datas e notas */
  --fita: ${c.fita};     /* links e destaques */
  --grifo: ${c.grifo};    /* marca do sublinhado */
  --fonte: ${FAMILIAS[t.fonte].pilha}; /* fontes do sistema também servem, como Georgia, serif */
}
@media (prefers-color-scheme: dark) {
  :root { --papel: ${e.papel}; --tinta: ${e.tinta}; --fita: ${e.fita}; }
}

/* Partes da página */
.folha { }          /* a página inteira (largura, margens) */
.timbre { }         /* nome do blog, apresentação e menu */
.livro { }          /* lista de textos na página inicial */
article h1 { }      /* título de cada texto */
.carta-linha { }    /* linha da data */
.arquivado { }      /* etiquetas no fim do texto */
.sublinhar { }      /* botão Sublinhar */
.cartas { }         /* campo para receber por e-mail */
.rodape { }         /* rodapé, Estante e apoio */

/* Imagens de fundo: só data:image ou as do próprio blog, como url(/i/nome-da-imagem.jpg) */
`;
}
