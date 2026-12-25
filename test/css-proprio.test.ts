import { describe, expect, it } from "vitest";
import { sinaisDeCss } from "../src/painel/sinais-de-css";
import { analisarCssProprio, enderecoPermitido, limparCssProprio, motivoDeBloqueio } from "../src/temas/css-proprio";
// O teste roda dentro do runtime dos Workers, sem acesso ao disco: o arquivo entra pelo empacotador.
import vitrineCss from "../conteudo/vitrine/estilo.css?raw";

const ORIGEM = "https://caramujo.blog";

/** O que importa no resultado: nada sai de <style>, nada carrega de outro site, nada de @import. */
function seguro(css: string): void {
  expect(css).not.toContain("<");
  expect(motivoDeBloqueio(css, ORIGEM)).toBeNull();
  expect(css.toLowerCase()).not.toContain("x.com");
}

describe("CSS próprio: o que não pode passar", () => {
  const ataques: [string, string][] = [
    ["fecha a tag style com sobra de </style", "p{color:red}<</style/style><script>alert(1)</script>"],
    ["fecha a tag style com sobra de javascript:", "p{color:red}<javascript:/style><script>alert(1)</script>"],
    ["fecha a tag style dentro de um texto", "p{content:'</style><script>alert(1)</script>'}"],
    ["fecha a tag style em maiúsculas", "p{color:red}</STYLE ><img src=x onerror=alert(1)>"],
    ["image-set com texto", 'p{background:image-set("https://x.com/a.png" 1x)}'],
    ["-webkit-image-set com url()", "p{background:-webkit-image-set(url(https://x.com/a.png) 1x)}"],
    ["url com escape no nome", "p{background:\\75rl(https://x.com/a.png)}"],
    ["url com escape no nome e aspas", 'p{background:\\75rl("https://x.com/a.png")}'],
    ["url com escape de letra comum", "p{background:u\\rl(https://x.com/a.png)}"],
    ["url em maiúsculas", "p{background:URL(https://x.com/a.png)}"],
    ["url com escape no endereço", "p{background:url(https\\3a //x.com/a.png)}"],
    ["@import com escape", '@\\69mport "https://x.com/a.css"; p{color:red}'],
    ["@import comum", "@import url(https://x.com/a.css); p{color:red}"],
    ["@import em maiúsculas", '@IMPORT "https://x.com/a.css";'],
    ["src() com texto", 'p{background:src("https://x.com/a.png")}'],
    ["image() com texto", 'p{background:image("https://x.com/a.png")}'],
    ["endereço sem protocolo", "p{background:url(//x.com/a.png)}"],
    ["variável com endereço externo", "p{--fundo:url(https://x.com/a.png)} q{background:var(--fundo)}"],
    ["fonte externa", "@font-face{font-family:x;src:url(https://x.com/f.woff2)}"],
    ["cursor externo", "p{cursor:url(https://x.com/c.cur),auto}"],
    ["comentário no meio do nome", "p{background:url/**/(https://x.com/a.png)}"],
    ["expression antigo", "p{width:expression(alert(1))}"],
  ];

  for (const [nome, css] of ataques) {
    it(nome, () => seguro(limparCssProprio(css, ORIGEM)));
  }

  it("barra os casos que o filtro antigo deixava passar", () => {
    // O filtro antigo trocava "</style" uma vez só e deixava image-set, \75rl e @\69mport passarem.
    expect(limparCssProprio("<</style/style>")).not.toMatch(/<\/style/i);
    expect(limparCssProprio('p{background:image-set("https://x.com/a.png" 1x)}')).not.toContain("x.com");
    expect(limparCssProprio("p{background:\\75rl(https://x.com/a.png)}")).not.toContain("x.com");
    expect(limparCssProprio('@\\69mport "https://x.com/a.css";')).not.toContain("x.com");
  });

  it("caminho de imagem que sobe de pasta não passa", () => {
    expect(enderecoPermitido("/i/../escrivaninha/")).toBe(false);
    expect(enderecoPermitido("/i/ab/c.jpg")).toBe(true);
    expect(enderecoPermitido("data:image/png;base64,AAA")).toBe(true);
    expect(enderecoPermitido("https://x.com/i/a.jpg", ORIGEM)).toBe(false);
  });
});

describe("CSS próprio: o que continua valendo", () => {
  it("mantém regras comuns, variáveis, @media e imagens permitidas", () => {
    const { css, removidos } = analisarCssProprio(
      ":root{--papel:#fff}@media (max-width:40em){.folha{padding:1rem}}p{background:url(/i/ab/foto.jpg)}q{background:url('data:image/png;base64,AAA')}",
      ORIGEM,
    );
    expect(removidos).toEqual([]);
    expect(css).toContain("--papel:#fff");
    expect(css).toContain("@media (max-width:40em)");
    expect(css).toContain(`url(${ORIGEM}/i/ab/foto.jpg)`);
    expect(css).toContain("data:image/png;base64,AAA");
  });

  it("tira só a declaração problemática, não a regra inteira", () => {
    const { css, removidos } = analisarCssProprio("p{color:red;background:url(https://x.com/a.png);margin:0}");
    expect(css).toBe("p{color:red;margin:0}");
    expect(removidos).toHaveLength(1);
  });

  it("o CSS da Vitrine passa inteiro, com as imagens SVG em data:", () => {
    const original = vitrineCss;
    const { css, removidos } = analisarCssProprio(original, ORIGEM);
    expect(removidos).toEqual([]);
    seguro(css);
    expect(css.match(/data:image\/svg\+xml/g)?.length).toBe(original.match(/data:image\/svg\+xml/g)?.length);
  });

  it("guarda o limite de tamanho", () => {
    expect(limparCssProprio(`p{color:red}${" ".repeat(30_000)}q{color:blue}`)).not.toContain("blue");
  });
});

describe("sinais de CSS que esconde o rodapé", () => {
  it("aponta regras que miram o rodapé ou cobrem a página", () => {
    expect(sinaisDeCss(".caramujo-selo{display:none}")).toHaveLength(1);
    expect(sinaisDeCss("body{height:100vh;overflow:hidden}")).toHaveLength(1);
    expect(sinaisDeCss("html{clip-path:inset(0 0 9em 0)}")).toHaveLength(1);
  });

  it("não aponta CSS comum", () => {
    expect(sinaisDeCss(":root{--papel:#fff}.timbre{position:sticky;top:0}pre{overflow:auto}body::after{content:'';position:fixed;bottom:0}")).toEqual([]);
    expect(sinaisDeCss(vitrineCss)).toEqual([]);
  });
});
