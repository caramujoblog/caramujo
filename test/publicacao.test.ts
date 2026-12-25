import { describe, expect, it } from "vitest";
import { dominiosExternos } from "../src/lib/links-perigosos";
import { markdownParaHtml } from "../src/lib/markdown";
import { apagarTexto, salvarTexto } from "../src/painel/publicacao";
import type { Blog } from "../src/tipos";
import { ambiente, chamar, entrar, enviarFormulario, novaConta, PRINCIPAL, urlDoBlog } from "./ajuda";

async function blogAtual(id: number): Promise<Blog> {
  return (await ambiente.BANCO.prepare("SELECT * FROM blogs WHERE id = ?").bind(id).first<Blog>()) as Blog;
}

describe("Markdown", () => {
  it("não deixa passar HTML nem links javascript:", () => {
    const saida = markdownParaHtml('<script>alert(1)</script>\n\n[clique](javascript:alert(1))\n\n<img src=x onerror=alert(1)>');
    expect(saida).not.toContain("<script>");
    expect(saida).not.toContain("<img");
    expect(saida).not.toContain('href="javascript:');
  });

  it("gera notas de rodapé e marca links externos", () => {
    const saida = markdownParaHtml("Texto.[^1] Veja [aqui](https://exemplo.com).\n\n[^1]: A nota.");
    expect(saida).toContain("footnote");
    expect(saida).toContain('rel="ugc nofollow noopener"');
  });
});

describe("publicação", () => {
  it("rascunho não aparece; publicado aparece no blog, no feed e no sitemap", async () => {
    const { blog } = await novaConta("pub");
    const r = await salvarTexto(ambiente, blog, { titulo: "Primeiro texto", corpo: "Olá, *mundo*.", acao: "rascunho" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect((await chamar(urlDoBlog(blog.subdominio, "/primeiro-texto/"))).status).toBe(404);

    const p = await salvarTexto(ambiente, await blogAtual(blog.id), { titulo: "Primeiro texto", corpo: "Olá, *mundo*.", acao: "publicar" }, r.texto.id);
    expect(p.ok && p.texto.situacao).toBe("publicado");

    const pagina = await chamar(urlDoBlog(blog.subdominio, "/primeiro-texto/"));
    expect(pagina.status).toBe(200);
    const corpo = await pagina.text();
    expect(corpo).toContain("<em>mundo</em>");
    expect(corpo).not.toContain("<script");

    const inicio = await (await chamar(urlDoBlog(blog.subdominio))).text();
    expect(inicio).toContain("Primeiro texto");

    const feed = await chamar(urlDoBlog(blog.subdominio, "/feed/"));
    expect(feed.headers.get("content-type")).toContain("atom");
    const xml = await feed.text();
    expect(xml).toContain("<title>Primeiro texto</title>");
    expect(xml.startsWith("<?xml")).toBe(true);

    const rss = await (await chamar(urlDoBlog(blog.subdominio, "/rss/"))).text();
    expect(rss).toContain("<rss");
    const sitemap = await (await chamar(urlDoBlog(blog.subdominio, "/sitemap.xml"))).text();
    expect(sitemap).toContain("/primeiro-texto/");
  });

  it("publicar troca a versão do cache, e a página nova aparece na hora", async () => {
    const { blog } = await novaConta("cache");
    await salvarTexto(ambiente, blog, { titulo: "Um", corpo: "a", acao: "publicar" });
    const antes = await (await chamar(urlDoBlog(blog.subdominio))).text();
    expect(antes).toContain("Um");
    const versao1 = (await blogAtual(blog.id)).versao_cache;
    await salvarTexto(ambiente, await blogAtual(blog.id), { titulo: "Dois", corpo: "b", acao: "publicar" });
    expect((await blogAtual(blog.id)).versao_cache).toBeGreaterThan(versao1);
    const depois = await (await chamar(urlDoBlog(blog.subdominio))).text();
    expect(depois).toContain("Dois");
  });

  it("página fixa entra no menu e fica fora da lista e do feed", async () => {
    const { blog } = await novaConta("pagina");
    await salvarTexto(ambiente, blog, { titulo: "Sobre", corpo: "Quem escreve.", tipo: "pagina", acao: "publicar" });
    const inicio = await (await chamar(urlDoBlog(blog.subdominio))).text();
    expect(inicio).toContain('href="/sobre/"');
    expect(inicio).toContain("O primeiro texto está a caminho");
    const feed = await (await chamar(urlDoBlog(blog.subdominio, "/feed/"))).text();
    expect(feed).not.toContain("<entry>");
  });

  it("recusa endereço repetido ou do sistema", async () => {
    const { blog } = await novaConta("slug");
    await salvarTexto(ambiente, blog, { titulo: "Igual", corpo: "", acao: "publicar" });
    expect(await salvarTexto(ambiente, blog, { titulo: "Igual", corpo: "", acao: "rascunho" })).toEqual({ ok: false, erro: "slug-ocupado" });
    expect(await salvarTexto(ambiente, blog, { titulo: "x", slug: "feed", corpo: "", acao: "rascunho" })).toEqual({ ok: false, erro: "slug" });
  });

  it("mostra linha de carta com a cidade e o carimbo de etiquetas", async () => {
    const { blog } = await novaConta("carta");
    await ambiente.BANCO.prepare("UPDATE blogs SET cidade = 'Pelotas' WHERE id = ?").bind(blog.id).run();
    await salvarTexto(ambiente, await blogAtual(blog.id), { titulo: "Bilhete", corpo: "Texto.", etiquetas: "livros, bairro", data: "2026-12-08", acao: "publicar" });
    const html = await (await chamar(urlDoBlog(blog.subdominio, "/bilhete/"))).text();
    expect(html).toContain("Pelotas, 8 de dezembro de 2026.");
    expect(html).toContain(`Arquivado em: <a class="p-category" href="/etiqueta/livros/">livros</a>, <a class="p-category" href="/etiqueta/bairro/">bairro</a>`);
  });

  it("apagar um texto publicado tira o texto do ar", async () => {
    const { blog } = await novaConta("apaga");
    const r = await salvarTexto(ambiente, blog, { titulo: "Some", corpo: "x", acao: "publicar" });
    if (!r.ok) throw new Error("falhou");
    expect(await apagarTexto(ambiente, await blogAtual(blog.id), r.texto.id)).toBe(true);
    expect((await chamar(urlDoBlog(blog.subdominio, "/some/"))).status).toBe(404);
  });

  it("publica pelo formulário da Escrivaninha e outro autor não consegue editar", async () => {
    const a = await novaConta("dono");
    const b = await novaConta("intruso");
    const cookieA = await entrar(a.email, a.senha);
    const r = await enviarFormulario(`${PRINCIPAL}/escrivaninha/b/${a.blog.id}/textos/novo`, { titulo: "Pelo painel", corpo: "Oi", acao: "publicar", tipo: "texto", varal: "1" }, cookieA);
    expect(r.status).toBe(303);
    expect((await chamar(urlDoBlog(a.blog.subdominio, "/pelo-painel/"))).status).toBe(200);
    const cookieB = await entrar(b.email, b.senha);
    const invasao = await enviarFormulario(`${PRINCIPAL}/escrivaninha/b/${a.blog.id}/textos/novo`, { titulo: "Invasão", corpo: "x", acao: "publicar" }, cookieB);
    expect(invasao.status).toBe(404);
  });

  it("página pública não tem nenhum script e é leve", async () => {
    const { blog } = await novaConta("leve");
    await salvarTexto(ambiente, blog, { titulo: "Leve", corpo: "Um parágrafo curto.", acao: "publicar" });
    const html = await (await chamar(urlDoBlog(blog.subdominio, "/leve/"))).text();
    expect(html).not.toContain("<script");
    expect(new TextEncoder().encode(html).length).toBeLessThan(12_000);
  });

  it("robots.txt bloqueia robôs de IA por padrão", async () => {
    const { blog } = await novaConta("robos");
    const txt = await (await chamar(urlDoBlog(blog.subdominio, "/robots.txt"))).text();
    expect(txt).toContain("User-agent: GPTBot");
    expect(txt).toContain("Sitemap:");
  });
});

describe("links perigosos", () => {
  const consultaFalsa = async (d: string) => d === "golpe.exemplo";

  it("lista só domínios externos, sem repetir", () => {
    const h = markdownParaHtml(`[a](https://golpe.exemplo/x) [b](https://golpe.exemplo/y) [c](https://caramujo.blog/) [d](https://rastro.caramujo.blog/) ![i](https://fotos.exemplo/a.png)`);
    expect(dominiosExternos(h, "caramujo.blog")).toEqual(["golpe.exemplo", "fotos.exemplo"]);
  });

  it("barra a publicação, mas deixa salvar rascunho, e registra para a administração", async () => {
    const { blog } = await novaConta("perigo");
    const corpo = "Veja [isto](https://golpe.exemplo/premio) e [aquilo](https://bom.exemplo/).";
    const rascunho = await salvarTexto(ambiente, blog, { titulo: "Prêmio", corpo, acao: "rascunho" }, undefined, consultaFalsa);
    expect(rascunho.ok).toBe(true);
    const publicar = await salvarTexto(ambiente, blog, { titulo: "Prêmio", corpo, acao: "publicar" }, rascunho.ok ? rascunho.texto.id : 0, consultaFalsa);
    expect(publicar).toEqual({ ok: false, erro: "link-perigoso", dominios: ["golpe.exemplo"] });
    await salvarTexto(ambiente, blog, { titulo: "Prêmio", corpo, acao: "publicar" }, rascunho.ok ? rascunho.texto.id : 0, consultaFalsa);
    const abertas = await ambiente.BANCO.prepare("SELECT COUNT(*) AS n FROM denuncias WHERE blog_id = ?").bind(blog.id).first<{ n: number }>();
    expect(abertas?.n).toBe(1);
    const denuncia = await ambiente.BANCO.prepare("SELECT motivo, detalhe FROM denuncias WHERE blog_id = ?").bind(blog.id).first<{ motivo: string; detalhe: string }>();
    expect(denuncia?.motivo).toBe("golpe");
    expect(denuncia?.detalhe).toContain("golpe.exemplo");
    const limpo = await salvarTexto(ambiente, blog, { titulo: "Prêmio", corpo: "Só [aquilo](https://bom.exemplo/).", acao: "publicar" }, rascunho.ok ? rascunho.texto.id : 0, consultaFalsa);
    expect(limpo.ok && limpo.texto.situacao).toBe("publicado");
  });

  it("falha na consulta não impede publicar", async () => {
    const { blog } = await novaConta("perigo2");
    const r = await salvarTexto(ambiente, blog, { titulo: "Ok", corpo: "[x](https://golpe.exemplo/)", acao: "publicar" }, undefined, async () => false);
    expect(r.ok).toBe(true);
  });
});

describe("imagens", () => {
  it("guarda a descrição escrita no envio e a põe no código para colar", async () => {
    const { email, senha, blog } = await novaConta("imagem");
    const cookie = await entrar(email, senha);
    const form = new FormData();
    const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="), (ch) => ch.charCodeAt(0));
    form.append("arquivo", new File([png], "ponto.png", { type: "image/png" }));
    form.append("descricao", "Um ponto [branco]\nsobre fundo cinza");
    const envio = await chamar(`${PRINCIPAL}/escrivaninha/b/${blog.id}/imagens/`, { method: "POST", body: form, headers: { cookie, origin: PRINCIPAL } });
    expect(envio.status).toBe(303);
    const pagina = await (await chamar(`${PRINCIPAL}/escrivaninha/b/${blog.id}/imagens/`, { headers: { cookie } })).text();
    expect(pagina).toContain("![Um ponto branco sobre fundo cinza](");
  });

  it("recusa arquivo que diz ser imagem mas não é", async () => {
    const { email, senha, blog } = await novaConta("falsa");
    const cookie = await entrar(email, senha);
    const form = new FormData();
    form.append("arquivo", new File(["<html><script>alert(1)</script>"], "x.png", { type: "image/png" }));
    const envio = await chamar(`${PRINCIPAL}/escrivaninha/b/${blog.id}/imagens/`, { method: "POST", body: form, headers: { cookie, origin: PRINCIPAL } });
    expect(envio.headers.get("location")).toContain("erro=tipo");
  });

  it("PDF e MP3 só na Concha; o PDF é baixado e o MP3 vira tocador no texto", async () => {
    const { email, senha, usuarioId, blog } = await novaConta("arquivo");
    const cookie = await entrar(email, senha);
    const enviar = (conteudo: string, nome: string, tipo: string) => {
      const form = new FormData();
      form.append("arquivo", new File([conteudo], nome, { type: tipo }));
      form.append("descricao", "Leitura do poema");
      return chamar(`${PRINCIPAL}/escrivaninha/b/${blog.id}/imagens/`, { method: "POST", body: form, headers: { cookie, origin: PRINCIPAL } });
    };
    expect((await enviar("%PDF-1.4 teste", "a.pdf", "application/pdf")).headers.get("location")).toContain("erro=concha");

    await ambiente.BANCO.prepare("UPDATE usuarios SET admin = 1 WHERE id = ?").bind(usuarioId).run();
    expect((await enviar("ID3 audio", "a.mp3", "audio/mpeg")).headers.get("location")).not.toContain("erro");
    expect((await enviar("%PDF-1.4 teste", "a.pdf", "application/pdf")).headers.get("location")).not.toContain("erro");
    expect((await enviar("<html>", "b.pdf", "application/pdf")).headers.get("location")).toContain("erro=tipo");
    const { results } = await ambiente.BANCO.prepare("SELECT chave FROM imagens WHERE blog_id = ? ORDER BY id").bind(blog.id).all<{ chave: string }>();
    const [mp3, pdf] = results.map((r) => r.chave);
    const arquivoPdf = await chamar(`${PRINCIPAL}/i/${pdf}`);
    expect(arquivoPdf.headers.get("content-disposition")).toBe("attachment");
    expect(arquivoPdf.headers.get("content-security-policy")).toContain("sandbox");
    expect(markdownParaHtml(`![Leitura](${PRINCIPAL}/i/${mp3})`)).toContain(`<audio controls preload="none" src="${PRINCIPAL}/i/${mp3}">`);
  });
});

describe("etiquetas", () => {
  it("viram links, têm página própria e aparecem na busca, com os textos sem etiqueta", async () => {
    const { blog } = await novaConta("arquivos");
    await salvarTexto(ambiente, blog, { titulo: "Feira", corpo: "a", etiquetas: "Livros, Pelotas", acao: "publicar" });
    await salvarTexto(ambiente, await blogAtual(blog.id), { titulo: "Chuva", corpo: "b", etiquetas: "livros", acao: "publicar" });
    await salvarTexto(ambiente, await blogAtual(blog.id), { titulo: "Solto", corpo: "c", acao: "publicar" });

    const texto = await (await chamar(urlDoBlog(blog.subdominio, "/feira/"))).text();
    expect(texto).toContain('<a class="p-category" href="/etiqueta/livros/">Livros</a>');
    // microformatos para leitores e ferramentas da IndieWeb
    expect(texto).toContain('class="h-entry"');
    expect(texto).toContain('class="dt-published"');
    expect(texto).toContain('<div class="e-content">');
    const inicio = await (await chamar(urlDoBlog(blog.subdominio))).text();
    expect(inicio).toContain('class="livro h-feed"');
    expect(inicio).toContain('class="u-url p-name"');

    const livros = await chamar(urlDoBlog(blog.subdominio, "/etiqueta/livros/"));
    expect(livros.status).toBe(200);
    const corpo = await livros.text();
    expect(corpo).toContain("Feira");
    expect(corpo).toContain("Chuva");
    expect(corpo).not.toContain("Solto");

    const sem = await (await chamar(urlDoBlog(blog.subdominio, "/sem-etiqueta/"))).text();
    expect(sem).toContain("Solto");
    expect(sem).not.toContain("Feira");

    const busca = await (await chamar(urlDoBlog(blog.subdominio, "/busca/"))).text();
    expect(busca).toContain('href="/etiqueta/livros/"');
    expect(busca).toContain('href="/etiqueta/pelotas/"');
    expect(busca).toContain('href="/sem-etiqueta/"');
    const porEtiqueta = await (await chamar(urlDoBlog(blog.subdominio, "/busca/?q=pelotas"))).text();
    expect(porEtiqueta).toContain("Feira");

    expect((await chamar(urlDoBlog(blog.subdominio, "/etiqueta/nada/"))).status).toBe(404);
  });
});
