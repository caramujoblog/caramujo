import { describe, expect, it } from "vitest";
import { aplicarEvento } from "../src/pagamentos/servico";
import { liberarAgendados, salvarTexto } from "../src/painel/publicacao";
import type { Blog, Texto } from "../src/tipos";
import { ambiente, chamar, entrar, enviarFormulario, novaConta, PRINCIPAL, urlDoBlog } from "./ajuda";

async function blogAtual(id: number): Promise<Blog> {
  return (await ambiente.BANCO.prepare("SELECT * FROM blogs WHERE id = ?").bind(id).first<Blog>()) as Blog;
}

describe("textos agendados", () => {
  it("texto com data futura só aparece depois, e a carta sai quando a rotina libera", async () => {
    const { usuarioId, blog } = await novaConta("agenda");
    await aplicarEvento(ambiente, "falso", { id: crypto.randomUUID(), tipo: "assinatura_ativada", usuarioId, idExterno: "x" });
    const futuro = new Date(Date.now() + 3 * 3600 * 1000);
    const local = new Date(futuro.getTime() - 180 * 60 * 1000).toISOString().slice(0, 16);
    const r = await salvarTexto(ambiente, await blogAtual(blog.id), { titulo: "Para depois", corpo: "x", data: local, fusoMinutos: 180, acao: "publicar" });
    if (!r.ok) throw new Error("falhou");
    expect(Math.abs(Date.parse(r.texto.publicado_em ?? "") - futuro.getTime())).toBeLessThan(60 * 1000);
    expect(r.texto.visivel_em).toBeNull();
    expect(r.texto.cartas_enviadas_em).toBeNull();
    expect((await chamar(urlDoBlog(blog.subdominio, "/para-depois/"))).status).toBe(404);

    // A hora chega: simulamos trazendo a data para o passado.
    await ambiente.BANCO.prepare("UPDATE textos SET publicado_em = ? WHERE id = ?").bind(new Date(Date.now() - 60 * 1000).toISOString().replace(/\.\d{3}Z$/, "Z"), r.texto.id).run();
    const versaoAntes = (await blogAtual(blog.id)).versao_cache;
    expect(await liberarAgendados(ambiente)).toBeGreaterThanOrEqual(1);
    const depois = await ambiente.BANCO.prepare("SELECT * FROM textos WHERE id = ?").bind(r.texto.id).first<Texto>();
    expect(depois?.visivel_em).toBeTruthy();
    expect(depois?.cartas_enviadas_em).toBeTruthy();
    expect((await blogAtual(blog.id)).versao_cache).toBeGreaterThan(versaoAntes);
    expect((await chamar(urlDoBlog(blog.subdominio, "/para-depois/"))).status).toBe(200);
    expect(await liberarAgendados(ambiente)).toBe(0);
  });

  it("publicar sem data deixa o texto visível na hora", async () => {
    const { blog } = await novaConta("nahora");
    const r = await salvarTexto(ambiente, blog, { titulo: "Agora", corpo: "x", acao: "publicar" });
    expect(r.ok && r.texto.visivel_em).toBeTruthy();
  });
});

describe("temas exclusivos da Concha", () => {
  it("grátis não consegue escolher; Concha consegue e a fonte do tema é carregada", async () => {
    const { email, senha, usuarioId, blog } = await novaConta("temas");
    const cookie = await entrar(email, senha);
    const campos = { titulo: blog.titulo, tema: "livro", varal: "1", bloquear_ia: "1" };
    await enviarFormulario(`${PRINCIPAL}/escrivaninha/b/${blog.id}/ajustes`, campos, cookie);
    expect((await blogAtual(blog.id)).tema).toBe("datilografado");

    await aplicarEvento(ambiente, "falso", { id: crypto.randomUUID(), tipo: "assinatura_ativada", usuarioId, idExterno: "x" });
    await enviarFormulario(`${PRINCIPAL}/escrivaninha/b/${blog.id}/ajustes`, campos, cookie);
    expect((await blogAtual(blog.id)).tema).toBe("livro");
    const html = await (await chamar(urlDoBlog(blog.subdominio))).text();
    expect(html).toContain("libre-baskerville-regular.woff2");
    expect(html).not.toContain("courier-prime-regular.woff2");
  });

  it("quem sai da Concha volta a ver o tema Datilografado", async () => {
    const { usuarioId, blog } = await novaConta("saiu");
    await ambiente.BANCO.prepare("UPDATE blogs SET tema = 'maquina-antiga' WHERE id = ?").bind(blog.id).run();
    await aplicarEvento(ambiente, "falso", { id: crypto.randomUUID(), tipo: "assinatura_ativada", usuarioId, idExterno: "x" });
    expect(await (await chamar(urlDoBlog(blog.subdominio))).text()).toContain("special-elite-regular.woff2");
    await aplicarEvento(ambiente, "falso", { id: crypto.randomUUID(), tipo: "assinatura_cancelada", usuarioId, idExterno: "x", validoAte: new Date(Date.now() - 1000).toISOString() });
    const html = await (await chamar(urlDoBlog(blog.subdominio))).text();
    expect(html).toContain("courier-prime-regular.woff2");
    expect(html).not.toContain("special-elite");
  });

  it("blog suspenso não manda Cartas", async () => {
    const { usuarioId, blog } = await novaConta("suspensocarta");
    await aplicarEvento(ambiente, "falso", { id: crypto.randomUUID(), tipo: "assinatura_ativada", usuarioId, idExterno: "y" });
    await ambiente.BANCO.prepare("UPDATE blogs SET suspenso_em = '2026-12-16T00:00:00Z' WHERE id = ?").bind(blog.id).run();
    const r = await salvarTexto(ambiente, await blogAtual(blog.id), { titulo: "Golpe", corpo: "x", acao: "publicar" });
    if (!r.ok) throw new Error("falhou");
    const t = await ambiente.BANCO.prepare("SELECT cartas_enviadas_em FROM textos WHERE id = ?").bind(r.texto.id).first<{ cartas_enviadas_em: string | null }>();
    expect(t?.cartas_enviadas_em).toBeNull();
  });
});
