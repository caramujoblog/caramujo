// Nenhuma página pode rolar para o lado no celular (320 e 390 px), na Escrivaninha inclusive,
// nem ter script barrado pela política de conteúdo.
import { readFileSync } from "node:fs";
import { expect, test, type BrowserContext } from "@playwright/test";

const PRINCIPAL = "http://caramujo.localhost:8787";
const blog = (sub: string) => `http://${sub}.caramujo.localhost:8787`;

const SITE = ["/", "/en/", "/o-que-e/", "/en/about/", "/planos/", "/en/pricing/", "/comparar/", "/en/compare/", "/ajuda/", "/en/help/",
  "/blogs/", "/en/blogs/", "/varal/", "/entrar/", "/cadastro/", "/termos/", "/privacidade/", "/en/terms/", "/en/privacy/", "/dados-do-vendedor/"];
const BLOGS = [`${blog("miudezas")}/`, `${blog("miudezas")}/texto-1/`, `${blog("miudezas")}/busca/?q=Texto`, `${blog("miudezas")}/sobre/`,
  `${blog("cento")}/`, `${blog("cento")}/todos/`, `${blog("vazio")}/`, `${blog("miudezas")}/denunciar/`];

async function entrar(contexto: BrowserContext): Promise<void> {
  const { email, senha } = JSON.parse(readFileSync("test-results/conta-e2e.json", "utf8"));
  const r = await contexto.request.post(`${PRINCIPAL}/entrar`, { form: { email, senha }, headers: { origin: PRINCIPAL }, maxRedirects: 0 });
  expect(r.status()).toBe(303);
}

async function paginasDaEscrivaninha(contexto: BrowserContext): Promise<string[]> {
  const html = await (await contexto.request.get(`${PRINCIPAL}/escrivaninha/`)).text();
  const id = html.match(/\/escrivaninha\/b\/(\d+)\//)?.[1];
  expect(id).toBeTruthy();
  const b = `/escrivaninha/b/${id}`;
  return ["/escrivaninha/", `${b}/`, `${b}/?mostrar=30`, `${b}/?q=Texto`, `${b}/ajustes/`, `${b}/estante/`, `${b}/visitas/`, `${b}/imagens/`,
    `${b}/cartas/`, `${b}/dominio/`, `${b}/textos/novo`, `${b}/textos/novo?tipo=pagina`, "/escrivaninha/plano/", "/escrivaninha/conta/",
    "/escrivaninha/contas/", "/escrivaninha/contas/?aba=suspensas", "/escrivaninha/novo-blog/", "/varal/curadoria/"].map((p) => PRINCIPAL + p);
}

for (const largura of [320, 390]) {
  test(`nada rola para o lado em ${largura} px`, async ({ browser }) => {
    const contexto = await browser.newContext({ viewport: { width: largura, height: 740 } });
    await entrar(contexto);
    const enderecos = [...SITE.map((p) => PRINCIPAL + p), ...BLOGS, ...(await paginasDaEscrivaninha(contexto))];
    const pagina = await contexto.newPage();
    const problemas: string[] = [];
    // Script nosso barrado pela política de conteúdo também é problema.
    pagina.on("console", (m) => {
      if (m.type() === "error" && /Content Security Policy/i.test(m.text()) && !/cloudflareinsights/.test(m.text())) problemas.push(`${pagina.url()}: ${m.text().slice(0, 140)}`);
    });
    for (const endereco of enderecos) {
      const resposta = await pagina.goto(endereco);
      expect(resposta?.status(), endereco).toBeLessThan(500);
      const sobra = await pagina.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (sobra > 0) problemas.push(`${endereco}: ${sobra} px`);
    }
    expect(problemas, "páginas que rolam para o lado").toEqual([]);
    await contexto.close();
  });
}
