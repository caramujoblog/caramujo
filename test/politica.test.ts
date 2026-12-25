// Política de conteúdo do domínio principal: só os scripts do código rodam, cada um pelo seu hash.
import { describe, expect, it } from "vitest";
import { chamar, entrar, novaConta, PRINCIPAL } from "./ajuda";

async function hash(texto: string): Promise<string> {
  const resumo = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return `'sha256-${btoa(String.fromCharCode(...new Uint8Array(resumo)))}'`;
}

/** Confere que cada <script> embutido da página tem o hash na política, e que nada mais é permitido. */
async function conferir(url: string, cookie = ""): Promise<string> {
  const r = await chamar(url, cookie ? { headers: { cookie } } : {});
  const politica = r.headers.get("content-security-policy") ?? "";
  const html = await r.text();
  expect(politica, url).toContain("object-src 'none'");
  expect(politica, url).toContain("base-uri 'none'");
  expect(politica, url).toContain("frame-ancestors 'none'");
  expect(politica, url).not.toContain("unsafe-inline' 'unsafe-eval");
  const scriptSrc = politica.split(";").find((p) => p.trim().startsWith("script-src")) ?? "";
  expect(scriptSrc, url).not.toContain("'unsafe-inline'");
  for (const [, corpo] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    expect(scriptSrc, `${url}: script sem hash na política`).toContain(await hash(corpo ?? ""));
  }
  expect(html, url).not.toMatch(/\son(submit|click|change|load|input)=/i);
  return politica;
}

describe("política de conteúdo do domínio principal", () => {
  it("permite só os scripts do código, Turnstile só no cadastro e Stripe só no plano", async () => {
    const inicio = await conferir(`${PRINCIPAL}/`);
    expect(inicio).not.toContain("challenges.cloudflare.com");
    expect(inicio).toContain("form-action 'self'");
    expect(inicio).not.toContain("stripe");
    expect(await conferir(`${PRINCIPAL}/cadastro/`)).toContain("https://challenges.cloudflare.com");
    const conta = await novaConta("politica");
    const cookie = await entrar(conta.email, conta.senha);
    const b = `${PRINCIPAL}/escrivaninha/b/${conta.blog.id}`;
    for (const pagina of [`${b}/`, `${b}/textos/novo`, `${b}/imagens/`, `${b}/ajustes/`, `${PRINCIPAL}/escrivaninha/`]) {
      expect(await conferir(pagina, cookie)).not.toContain("stripe");
    }
    expect(await conferir(`${PRINCIPAL}/escrivaninha/plano/`, cookie)).toContain("https://checkout.stripe.com");
  });
});
