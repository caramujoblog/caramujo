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
  linha: string; // fios finos: o rastro da lista, divisões
  lido: string; // título de texto já lido na lista
}

export type Fonte = "aleo" | "courier" | "baskerville" | "elite";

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
    id: "folha",
    nome: { "pt-BR": "Folha", en: "Leaf" },
    descricao: {
      "pt-BR": "Letra fina, papel claro e o vermelho da concha.",
      en: "A light slab serif, pale paper and the red of the shell.",
    },
    claro: { papel: "#fcfcfb", papel2: "#f1f0ec", tinta: "#25231f", tinta2: "#6a665f", fita: "#b3261e", grifo: "#f6dcd8", linha: "#d9d6cf", lido: "#7c5752" },
    escuro: { papel: "#151413", papel2: "#22211f", tinta: "#e8e6e1", tinta2: "#a5a199", fita: "#f07a70", grifo: "#4a2420", linha: "#3b3936", lido: "#c39f99" },
    fonte: "aleo",
    exclusivo: false,
  },
  {
    id: "datilografado",
    nome: { "pt-BR": "Datilografado", en: "Typewritten" },
    descricao: {
      "pt-BR": "Tinta preta e o vermelho da fita bicolor.",
      en: "Black ink and the red half of a two-colour ribbon.",
    },
    claro: { papel: "#fbfbf9", papel2: "#efeeeb", tinta: "#1b1a18", tinta2: "#5b5750", fita: "#b3261e", grifo: "#f6dcd8" , linha: "#d3d2cf", lido: "#7a463f" },
    escuro: { papel: "#141413", papel2: "#22211f", tinta: "#e6e6e3", tinta2: "#a3a29e", fita: "#f07a70", grifo: "#4a2420" , linha: "#383836", lido: "#be948e" },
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
    claro: { papel: "#f8f9fb", papel2: "#e8ebf2", tinta: "#1f2b5c", tinta2: "#56608a", fita: "#3550c0", grifo: "#d9e0f7" , linha: "#d0d3df", lido: "#4a5a9d" },
    escuro: { papel: "#10131c", papel2: "#1b2030", tinta: "#d8deef", tinta2: "#99a2c2", fita: "#91a6ff", grifo: "#26305a" , linha: "#323746", lido: "#96a3d7" },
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
    claro: { papel: "#fafafa", papel2: "#eeebf3", tinta: "#45266f", tinta2: "#715f8f", fita: "#7d3cbd", grifo: "#e7dcf5" , linha: "#d8d3df", lido: "#75539f" },
    escuro: { papel: "#16121c", papel2: "#231d2d", tinta: "#e3d9f2", tinta2: "#aa9bc2", fita: "#c79df2", grifo: "#3a2952" , linha: "#3b3446", lido: "#b49cd3" },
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
    claro: { papel: "#fdfdfa", papel2: "#eef1f7", tinta: "#1d2433", tinta2: "#566079", fita: "#c2362b", grifo: "#f7dcd9" , linha: "#d3d6da", lido: "#7c515e" },
    escuro: { papel: "#13161c", papel2: "#1f2430", tinta: "#dfe4ee", tinta2: "#9aa3b8", fita: "#ef7b70", grifo: "#47231f" , linha: "#353943", lido: "#b8959f" },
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
    claro: { papel: "#faf8f4", papel2: "#efebe3", tinta: "#2a241e", tinta2: "#6a5f53", fita: "#8c3a1b", grifo: "#f1ddcf" , linha: "#d6d2cc", lido: "#76523f" },
    escuro: { papel: "#17140f", papel2: "#241f19", tinta: "#ece5da", tinta2: "#a99d8d", fita: "#e8936b", grifo: "#4a2a1a" , linha: "#3c362f", lido: "#bf9a81" },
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
    claro: { papel: "#f7f5ef", papel2: "#ebe7dd", tinta: "#26231e", tinta2: "#625b50", fita: "#9e2b22", grifo: "#efd8d3" , linha: "#d2cfc7", lido: "#774a40" },
    escuro: { papel: "#15140f", papel2: "#221f18", tinta: "#e9e4d8", tinta2: "#a59e8f", fita: "#ea7a6c", grifo: "#47231e" , linha: "#39372f", lido: "#bd9183" },
    fonte: "elite",
    exclusivo: true,
  },
];

export function temaPorId(id: string): Tema {
  return TEMAS.find((t) => t.id === id) ?? (TEMAS[0] as Tema);
}

function variaveis(p: Paleta): string {
  return `--papel:${p.papel};--papel-2:${p.papel2};--tinta:${p.tinta};--tinta-2:${p.tinta2};--fita:${p.fita};--grifo:${p.grifo};--linha:${p.linha};--lido:${p.lido};`;
}

// peso: o dos títulos. A Aleo tem um traço leve (300); as outras, só o normal (400). Negrito fica para o texto.
const FAMILIAS: Record<Fonte, { nome: string; pilha: string; peso: number; arquivos: [string, number, string][] }> = {
  aleo: {
    nome: "Aleo",
    pilha: "Aleo,Rockwell,Georgia,serif",
    peso: 300,
    arquivos: [["aleo-latin-300-normal.woff2", 300, "normal"], ["aleo-latin-400-normal.woff2", 400, "normal"], ["aleo-latin-400-italic.woff2", 400, "italic"], ["aleo-latin-700-normal.woff2", 700, "normal"]],
  },
  courier: {
    nome: "Courier Prime",
    pilha: '"Courier Prime","Courier New",Courier,monospace',
    peso: 400,
    arquivos: [["courier-prime-regular.woff2", 400, "normal"], ["courier-prime-bold.woff2", 700, "normal"], ["courier-prime-italic.woff2", 400, "italic"]],
  },
  baskerville: {
    nome: "Libre Baskerville",
    pilha: '"Libre Baskerville",Georgia,"Times New Roman",serif',
    peso: 400,
    arquivos: [["libre-baskerville-regular.woff2", 400, "normal"], ["libre-baskerville-bold.woff2", 700, "normal"], ["libre-baskerville-italic.woff2", 400, "italic"]],
  },
  elite: {
    nome: "Special Elite",
    pilha: '"Special Elite","Courier Prime","Courier New",monospace',
    peso: 400,
    arquivos: [["special-elite-regular.woff2", 400, "normal"]],
  },
};

/** Fontes servidas pelo domínio principal, com cache longo e CORS aberto. Só as do tema escolhido. */
export function cssFontes(origemFontes: string, fonte: Fonte = "aleo"): string {
  const familia = FAMILIAS[fonte];
  return familia.arquivos
    .map(([arquivo, peso, estilo]) => `@font-face{font-family:${familia.nome.includes(" ") ? `"${familia.nome}"` : familia.nome};src:url(${origemFontes}/fontes/${arquivo});font-weight:${peso};font-style:${estilo};font-display:swap}`)
    .join("");
}

const ESTRUTURA = `
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{margin:0;background:var(--papel);color:var(--tinta);font-family:var(--fonte);font-size:clamp(1.0625rem,1rem + .3vw,1.1875rem);line-height:1.65;overflow-wrap:break-word}
::selection{background:var(--grifo);color:var(--tinta)}
a{color:var(--fita);text-decoration:none;text-underline-offset:.2em}
a:hover{text-decoration:underline}
:focus-visible{outline:2px solid var(--fita);outline-offset:3px}
.folha{max-width:688px;margin:0 auto;padding:clamp(1.9rem,6vw,3.8rem) 24px 2.6rem}
.timbre{margin-bottom:clamp(1.8rem,5vw,2.8rem)}
.timbre__nome{display:inline-block;font-weight:var(--peso-titulo);font-size:clamp(1.8rem,1.55rem + .9vw,2.15rem);line-height:1.2;letter-spacing:-.01em;color:var(--tinta)}
.timbre__nome:hover{text-decoration:none}
.timbre__apresentacao{margin:.15rem 0 0;color:var(--tinta-2)}
.timbre__nav{display:flex;flex-wrap:wrap;gap:0 1.15rem;margin-top:.45rem}
.timbre__nav a{padding:.15em 0}
.timbre__nav a[aria-current=page]{color:var(--tinta-2)}
h1,h2,h3,h4{font-weight:var(--peso-titulo);line-height:1.2;letter-spacing:-.012em;text-wrap:balance;margin:2em 0 .6em}
h1{font-size:clamp(1.9rem,1.5rem + 1.6vw,2.5rem);margin-top:0}
h2{font-size:1.45em}
h3{font-size:1.2em}
h4{font-size:1em}
p,ul,ol,pre,blockquote,table,figure{margin:0 0 1.1em}
strong,b{font-weight:700}
ul,ol{padding-left:1.4em}
li+li{margin-top:.3em}
img,video{max-width:100%;height:auto;display:block}
.livro{list-style:none;margin:0;padding:0}
.livro li{display:flex;align-items:last baseline;gap:.7em;margin:0;padding:.1em 0;line-height:1.5}
.livro li::before{content:"";order:1;flex:1 1 1.2em;min-width:1.2em;border-bottom:1px solid var(--linha);transform:translateY(-.22em)}
.livro a{flex:0 1 auto;min-width:0}
.livro a:visited{color:var(--lido)}
.livro time{order:2;flex:none;color:var(--tinta-2);font-variant-numeric:tabular-nums;font-size:.9em}
.mais{margin:1.4em 0 0}
.mais a{display:inline-block;padding:.3em 0}
.vazio{margin:0}
.nota{color:var(--tinta-2);font-size:.92em;margin-bottom:.3em}
.botao{font:inherit;color:var(--fita);background:none;border:0;padding:.5em 0;min-height:40px;cursor:pointer;text-decoration:none;display:inline-block}
.botao--claro{color:var(--tinta-2)}
input{font:inherit;color:var(--tinta);background:transparent;border:0;border-bottom:1px solid var(--tinta);border-radius:0;padding:.25em 0;min-width:0;min-height:2em}
.cartas{margin-top:2.6em}
.cartas h2{font-size:1.2em;margin:0 0 .3em}
.cartas form{display:flex;flex-wrap:wrap;gap:0 1.2em;align-items:end}
.cartas input{flex:1 1 16em}
.arquivos{margin-top:2.6em}
.arquivos h2{font-size:1.2em;margin:0 0 .4em}
.estante ul{list-style:none;padding:0}
.rodape{margin-top:3.4em;color:var(--tinta-2);font-size:.92em}
.rodape h2{color:var(--tinta);font-size:1.1em;margin:1.6em 0 .4em}
.marca__concha{color:var(--fita)}
.oculto{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media (max-width:600px){.livro li{display:block;padding:.36em 0;line-height:1.35}.livro li::before{display:none}.livro a{display:block;font-size:1.04em}.livro time{display:block;font-size:.84em;margin-top:.12em}}
`;

// Partes que só algumas páginas usam: vão no <head> delas, antes do CSS do blog (o CSS próprio continua por último).
/** O que só a página de um texto usa: citação, código, tabela, notas, Sublinhar e os textos vizinhos. */
export const CSS_TEXTO = `
blockquote{margin-left:1.4em;margin-right:0;padding:0;color:var(--tinta-2);font-style:italic}
hr{height:1px;border:none;background:var(--linha);margin:2.4em 0}
code{font-family:ui-monospace,"Courier Prime","Courier New",monospace;font-size:.9em;background:var(--papel-2);padding:.05em .3em}
pre{background:var(--papel-2);padding:1em 1.2em;overflow-x:auto;line-height:1.45}
pre code{background:none;padding:0}
.audio{margin:0 0 1.1em}.audio audio{width:100%;display:block}.audio figcaption{color:var(--tinta-2);font-size:.92em;margin-top:.3em}
table{border-collapse:collapse;width:100%;display:block;overflow-x:auto}
th,td{text-align:left;padding:.35em 1.2em .35em 0;vertical-align:top}
thead th{font-weight:400;border-bottom:1px solid var(--tinta-2)}
article time,.carta-linha{display:block;color:var(--tinta-2);font-size:.92em}
.carta-linha{margin:-.1em 0 1.8em}
.arquivado{color:var(--tinta-2);font-size:.92em;margin-top:2em}
.footnotes{font-size:.92em;color:var(--tinta-2);margin-top:2.4em}
.footnotes-sep{display:none}
.vizinhos{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.4em 2em;margin:2.2em 0;font-size:.92em}
.vizinhos a{padding:.2em 0}
.sublinhar{margin-top:2.4em}
.sublinhar p{color:var(--tinta-2);font-size:.92em;margin-bottom:.3em}
`.replace(/\n+/g, "");

/** Campo de busca em forma de caramujo (busca do blog e textos da Escrivaninha). */
export const CSS_BUSCA = `
.busca{display:flex;align-items:flex-end;width:100%;max-width:24rem;height:30px;margin:0 0 1.8rem}
.busca svg{flex:none;overflow:visible}
.busca input{flex:1;min-width:0;height:100%;min-height:0;font-size:.95em;border-bottom:1.2px solid var(--tinta);padding:0 6px 3px;margin-left:3px;appearance:none;-webkit-appearance:none}
.busca input::placeholder{color:var(--tinta-2);opacity:1}
.busca input::-webkit-search-decoration{-webkit-appearance:none}
@media (max-width:600px){.busca{max-width:none}}
`.replace(/\n+/g, "");

/** Formulário de denúncia. */
export const CSS_FORMULARIO = `
.formulario p{margin:0 0 1.1em}
.formulario input:not([type=hidden]),.formulario select,.formulario textarea{width:100%;max-width:48ch}
select,textarea{font:inherit;color:var(--tinta);background:var(--papel);border:0;border-bottom:1px solid var(--tinta);border-radius:0;padding:.25em 0}
textarea{width:100%;border:1px solid var(--tinta-2);padding:.4em .6em}
`.replace(/\n+/g, "");

function compactar(css: string): string {
  return css.replace(/\n+/g, "").replace(/\s{2,}/g, " ").trim();
}

const ESTRUTURA_COMPACTA = compactar(ESTRUTURA);

/** Tema que vale de fato: quem saiu da Concha volta ao tema padrão (Folha) nos temas exclusivos. */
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
    `:root{${variaveis(tema.claro)}--fonte:${FAMILIAS[tema.fonte].pilha};--peso-titulo:${FAMILIAS[tema.fonte].peso};color-scheme:light dark}` +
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
  --fita: ${c.fita};     /* links, menu e botões */
  --lido: ${c.lido};     /* título já lido na lista */
  --linha: ${c.linha};    /* fios finos, como o rastro da lista */
  --grifo: ${c.grifo};    /* fundo do texto selecionado */
  --fonte: ${FAMILIAS[t.fonte].pilha}; /* fontes do sistema também servem, como Georgia, serif */
  --peso-titulo: ${FAMILIAS[t.fonte].peso}; /* peso da letra dos títulos */
}
@media (prefers-color-scheme: dark) {
  :root { --papel: ${e.papel}; --tinta: ${e.tinta}; --tinta-2: ${e.tinta2}; --fita: ${e.fita}; --lido: ${e.lido}; --linha: ${e.linha}; }
}

/* Partes da página */
.folha { }          /* a página inteira (largura, margens) */
.timbre { }         /* nome do blog, apresentação e menu */
.timbre__nav { }    /* menu: início, páginas fixas, buscar, rss */
.livro { }          /* lista de textos, como o sumário de um livro */
.livro li::before { } /* a linha fina entre o título e a data */
.livro time { }     /* data de cada texto na lista */
article h1 { }      /* título de cada texto */
.carta-linha { }    /* linha da data, embaixo do título */
.arquivado { }      /* etiquetas no fim do texto */
.sublinhar { }      /* botão Sublinhar */
.vizinhos { }       /* texto anterior e próximo */
.cartas { }         /* campo para receber por e-mail */
.busca { }          /* campo de busca, em forma de caramujo */
.rodape { }         /* Estante e apoio */

/* Imagens de fundo: só data:image ou as do próprio blog, como url(/i/nome-da-imagem.jpg) */
`;
}
