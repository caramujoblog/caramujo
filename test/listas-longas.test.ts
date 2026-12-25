// Listas longas: nada cresce sem limite, e quem lê sabe que existe mais.
import { describe, expect, it } from "vitest";
import { ambiente, chamar, entrar, novaConta, PRINCIPAL, urlDoBlog } from "./ajuda";

async function cemEVinte(): Promise<Awaited<ReturnType<typeof novaConta>>> {
  const conta = await novaConta("cento");
  const comandos = Array.from({ length: 120 }, (_, k) => {
    const data = new Date(Date.UTC(2026, 0, 1) + k * 86400_000).toISOString();
    return ambiente.BANCO.prepare(
      `INSERT INTO textos (blog_id, slug, titulo, corpo_md, corpo_html, tipo, situacao, publicado_em, atualizado_em, visivel_em)
       VALUES (?, ?, ?, 'x', '<p>x</p>', 'texto', 'publicado', ?, ?, ?)`,
    ).bind(conta.blog.id, `texto-${k + 1}`, `Texto ${k + 1}`, data, data, data);
  });
  await ambiente.BANCO.batch(comandos);
  await ambiente.BANCO.prepare("UPDATE blogs SET versao_cache = versao_cache + 1 WHERE id = ?").bind(conta.blog.id).run();
  return conta;
}

const contar = (html: string, padrao: RegExp) => (html.match(padrao) ?? []).length;

describe("busca do blog", () => {
  it("avisa quantos achou e oferece ver mais", async () => {
    const conta = await cemEVinte();
    const primeira = await (await chamar(urlDoBlog(conta.blog.subdominio, "/busca/?q=Texto"))).text();
    expect(contar(primeira, /<li class="h-entry"/g)).toBe(30);
    expect(primeira).toContain("Mostrando 30 de 120 textos encontrados.");
    expect(primeira).toContain("mostrar=60#mais-31");
    const segunda = await (await chamar(urlDoBlog(conta.blog.subdominio, "/busca/?q=Texto&mostrar=60"))).text();
    expect(contar(segunda, /<li class="h-entry"/g)).toBe(60);
  });
});

describe("blog de 120 textos", () => {
  it("Escrivaninha mostra 15, depois 30; o blog mostra 50 e /todos/ mostra os 120", async () => {
    const conta = await cemEVinte();
    const cookie = await entrar(conta.email, conta.senha);
    const lista = `${PRINCIPAL}/escrivaninha/b/${conta.blog.id}/`;
    const primeira = await (await chamar(lista, { headers: { cookie } })).text();
    expect(contar(primeira, /<li id="mais-\d+">/g)).toBe(15);
    expect(primeira).toContain("15 de 120");
    expect(primeira).toContain("mostrar=30#mais-16");

    const segunda = await (await chamar(`${lista}?mostrar=30`, { headers: { cookie } })).text();
    expect(contar(segunda, /<li id="mais-\d+">/g)).toBe(30);
    expect(segunda).toContain("30 de 120");
    // Só número inteiro positivo, e nunca mais que o total.
    for (const ruim of ["-5", "abc", "1e9", "30.5"]) {
      const r = await (await chamar(`${lista}?mostrar=${ruim}`, { headers: { cookie } })).text();
      expect(contar(r, /<li id="mais-\d+">/g)).toBe(15);
    }
    const tudo = await (await chamar(`${lista}?mostrar=999999`, { headers: { cookie } })).text();
    expect(contar(tudo, /<li id="mais-\d+">/g)).toBe(120);
    expect(tudo).not.toContain("Ver mais textos");
    // A busca procura em todos, inclusive nos que não estão na tela.
    const busca = await (await chamar(`${lista}?q=${encodeURIComponent("Texto 3")}`, { headers: { cookie } })).text();
    expect(busca).toContain(">Texto 3<");
    expect(busca).toContain(">Texto 30<");

    const inicio = await (await chamar(urlDoBlog(conta.blog.subdominio))).text();
    expect(contar(inicio, /<li class="h-entry"/g)).toBe(50);
    expect(inicio).toContain('href="/todos/">Ver todos os 120 textos</a>');
    const todos = await chamar(urlDoBlog(conta.blog.subdominio, "/todos/"));
    expect(todos.status).toBe(200);
    expect(contar(await todos.text(), /<li class="h-entry"/g)).toBe(120);
  });
});

describe("páginas de blog leves", () => {
  it("sem <script> e com até 15 KB de HTML sem compressão", async () => {
    const conta = await cemEVinte();
    // A página inicial com 50 textos, um texto aberto, a busca com uma leva cheia de resultados e um 404.
    for (const caminho of ["/", "/texto-1/", "/busca/?q=Texto", "/nao-existe/"]) {
      const html = await (await chamar(urlDoBlog(conta.blog.subdominio, caminho))).text();
      expect(html, caminho).not.toMatch(/<script/i);
      expect(new TextEncoder().encode(html).length, caminho).toBeLessThanOrEqual(15 * 1024);
    }
    // /todos/ cresce com o blog, de propósito; só não pode ter script.
    expect(await (await chamar(urlDoBlog(conta.blog.subdominio, "/todos/"))).text()).not.toMatch(/<script/i);
  });
});
