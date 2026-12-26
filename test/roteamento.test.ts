import { modeloCss } from "../src/temas/temas";
import { vagasFundador } from "../src/lib/planos";
import { createMessageBatch, getQueueResult } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import worker from "../src/index";
import { aplicarEvento } from "../src/pagamentos/servico";
import { salvarTexto } from "../src/painel/publicacao";
import { cadastrar } from "../src/contas/servico";
import { emailNormalizado } from "../src/lib/texto-util";
import { sinaisDeSpam } from "../src/painel/sinais-de-spam";
import { adicionarDominio, dominiosLigados } from "../src/painel/dominios";
import { markdownParaHtml } from "../src/lib/markdown";
import type { Blog, MensagemCarta } from "../src/tipos";
import { ambiente, chamar, entrar, enviarFormulario, linkDoEmail, novaConta, PRINCIPAL, ultimoEmail, urlDoBlog } from "./ajuda";
import { createExecutionContext } from "cloudflare:test";

describe("roteamento por endereço", () => {
  it("domínio principal mostra o site", async () => {
    const r = await chamar(`${PRINCIPAL}/`);
    expect(r.status).toBe(200);
    expect(await r.text()).toContain("Páginas leves, que abrem rápido.");
    expect((await chamar(`${PRINCIPAL}/en/`)).status).toBe(200);
    expect((await chamar(`${PRINCIPAL}/planos/`)).status).toBe(200);
    expect((await chamar(`${PRINCIPAL}/ajuda/`)).status).toBe(200);
    expect((await chamar(`${PRINCIPAL}/varal/`)).status).toBe(200);
  });

  it("subdomínio mostra o blog; subdomínio sem blog dá 404", async () => {
    const { blog } = await novaConta("rota");
    const r = await chamar(urlDoBlog(blog.subdominio));
    expect(r.status).toBe(200);
    expect(await r.text()).toContain(blog.titulo);
    expect((await chamar(urlDoBlog("ninguem-mora-aqui"))).status).toBe(404);
  });

  it("domínio de proteção da marca redireciona para o principal", async () => {
    const amb = { ...ambiente, DOMINIOS_REDIRECIONADOS: "caramujoblog.com.br" };
    const ctx = createExecutionContext();
    const r = await worker.fetch(new Request("https://www.caramujoblog.com.br/planos/?x=1"), amb, ctx);
    expect(r.status).toBe(301);
    expect(r.headers.get("location")).toBe("https://caramujo.localhost/planos/?x=1");
  });

  it("a antiga página Comparar leva ao O que é", async () => {
    for (const [de, para] of [["/comparar/", "/o-que-e/"], ["/en/compare/", "/en/about/"], ["/comparar", "/o-que-e/"]]) {
      const r = await chamar(`${PRINCIPAL}${de}`);
      expect(r.status).toBe(301);
      expect(new URL(r.headers.get("location") ?? "", PRINCIPAL).pathname).toBe(para);
    }
    const sobre = await (await chamar(`${PRINCIPAL}/o-que-e/`)).text();
    expect(sobre).not.toContain("/comparar/");
    expect(sobre).not.toContain("seis meses");
    expect(await (await chamar(`${PRINCIPAL}/en/about/`)).text()).not.toContain("six months");
  });

  it("domínio desconhecido dá 404", async () => {
    expect((await chamar("https://desconhecido.exemplo/")).status).toBe(404);
  });

  it("serve as fontes com CORS aberto", async () => {
    const r = await chamar(`${PRINCIPAL}/fontes/courier-prime-regular.woff2`);
    expect(r.status).toBe(200);
    expect(r.headers.get("access-control-allow-origin")).toBe("*");
  });
});

describe("visitas sem cookie", () => {
  it("conta a visita no servidor e não grava cookie no leitor", async () => {
    const { blog } = await novaConta("visita");
    const r = await chamar(urlDoBlog(blog.subdominio), { headers: { "user-agent": "Mozilla/5.0 (Linux; Android 14) Mobile", "cf-connecting-ip": "203.0.113.9" } });
    expect(r.headers.get("set-cookie")).toBeNull();
    const linha = await ambiente.BANCO.prepare("SELECT SUM(visitas) AS v, SUM(unicos) AS u, MAX(aparelho) AS a FROM visitas_dia WHERE blog_id = ?")
      .bind(blog.id)
      .first<{ v: number; u: number; a: string }>();
    expect(linha?.v).toBe(1);
    expect(linha?.u).toBe(1);
    expect(linha?.a).toBe("celular");
    await chamar(urlDoBlog(blog.subdominio, "/robots.txt"), { headers: { "user-agent": "GPTBot" } });
    await chamar(urlDoBlog(blog.subdominio), { headers: { "user-agent": "Googlebot/2.1" } });
    const depois = await ambiente.BANCO.prepare("SELECT SUM(visitas) AS v FROM visitas_dia WHERE blog_id = ?").bind(blog.id).first<{ v: number }>();
    expect(depois?.v).toBe(1);
  });
});

describe("Cartas", () => {
  it("assina com confirmação dupla, recebe o texto publicado e sai com um clique", async () => {
    const { usuarioId, blog } = await novaConta("cartas");
    await aplicarEvento(ambiente, "falso", { id: crypto.randomUUID(), tipo: "assinatura_ativada", usuarioId, idExterno: "x" });
    const leitor = `leitor${Date.now()}@exemplo.com`;
    const r = await chamar(urlDoBlog(blog.subdominio, "/cartas/assinar"), {
      method: "POST",
      body: new URLSearchParams({ email: leitor }),
      headers: { "content-type": "application/x-www-form-urlencoded" },
    });
    expect(r.status).toBe(200);
    const confirmar = linkDoEmail((await ultimoEmail(leitor))?.texto ?? "");
    expect((await chamar(confirmar)).status).toBe(200);

    const atual = (await ambiente.BANCO.prepare("SELECT * FROM blogs WHERE id = ?").bind(blog.id).first<Blog>()) as Blog;
    const p = await salvarTexto(ambiente, atual, { titulo: "Carta nova", corpo: "Conteúdo da carta.", acao: "publicar" });
    if (!p.ok) throw new Error("falhou");

    const lote = createMessageBatch<MensagemCarta>("caramujo-cartas", [{ id: "1", timestamp: new Date(), attempts: 1, body: { textoId: p.texto.id } }]);
    const ctx = createExecutionContext();
    await worker.queue(lote, ambiente);
    await getQueueResult(lote, ctx);
    const carta = await ultimoEmail(leitor);
    expect(carta?.assunto).toBe("Carta nova");
    expect(carta?.texto).toContain("Conteúdo da carta.");

    const sair = carta?.texto.match(/https?:\/\/\S+\/cartas\/sair\?t=\S+/)?.[0] ?? "";
    expect((await chamar(sair, { method: "POST" })).status).toBe(200);
    const s = await ambiente.BANCO.prepare("SELECT situacao FROM assinantes WHERE email = ?").bind(leitor).first<{ situacao: string }>();
    expect(s?.situacao).toBe("cancelado");
  });

  it("blog no plano grátis não aceita assinatura", async () => {
    const { blog } = await novaConta("cartasgratis");
    const r = await chamar(urlDoBlog(blog.subdominio, "/cartas/assinar"), {
      method: "POST",
      body: new URLSearchParams({ email: "x@exemplo.com" }),
      headers: { "content-type": "application/x-www-form-urlencoded" },
    });
    expect(r.status).toBe(400);
  });
});

describe("Sublinhar e Varal", () => {
  it("sublinhado conta uma vez por leitor por dia e não aparece em público", async () => {
    const { blog } = await novaConta("sublinha");
    await salvarTexto(ambiente, blog, { titulo: "Bom texto", corpo: "x", acao: "publicar" });
    const h = { "user-agent": "Mozilla/5.0", "cf-connecting-ip": "198.51.100.7" };
    await chamar(urlDoBlog(blog.subdominio, "/bom-texto/sublinhar"), { method: "POST", headers: h });
    await chamar(urlDoBlog(blog.subdominio, "/bom-texto/sublinhar"), { method: "POST", headers: h });
    const n = await ambiente.BANCO.prepare("SELECT COUNT(*) AS n FROM sublinhados s JOIN textos t ON t.id = s.texto_id WHERE t.blog_id = ?")
      .bind(blog.id)
      .first<{ n: number }>();
    expect(n?.n).toBe(1);
    const html = await (await chamar(urlDoBlog(blog.subdominio, "/bom-texto/"))).text();
    expect(html).not.toMatch(/\d+ sublinhad/);
  });

  it("curadoria só para administradores", async () => {
    const { email, senha } = await novaConta("naoadmin");
    const cookie = (await enviarFormulario(`${PRINCIPAL}/entrar/`, { email, senha })).headers.get("set-cookie")?.split(";")[0] ?? "";
    expect((await chamar(`${PRINCIPAL}/varal/curadoria/`, { headers: { cookie } })).status).toBe(403);
  });
});

describe("segurança e vagas do Lote Fundador", () => {
  it("toda resposta proíbe ser mostrada dentro de outro site", async () => {
    const r = await chamar(`${PRINCIPAL}/planos/`);
    expect(r.headers.get("x-frame-options")).toBe("DENY");
    expect(r.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });

  it("cada compra do Lote Fundador ocupa uma vaga e o reembolso devolve", async () => {
    const antes = await vagasFundador(ambiente);
    const { usuarioId } = await novaConta("fundadorvaga");
    await aplicarEvento(ambiente, "falso", { id: crypto.randomUUID(), tipo: "assinatura_ativada", usuarioId, idExterno: "pi_f", periodo: "vitalicio" });
    expect(await vagasFundador(ambiente)).toBe(antes - 1);
    expect(await (await chamar(`${PRINCIPAL}/planos/`)).text()).toContain(`Restam ${antes - 1}`);
    await ambiente.BANCO.prepare("UPDATE assinaturas SET situacao = 'cancelada' WHERE usuario_id = ?").bind(usuarioId).run();
    expect(await vagasFundador(ambiente)).toBe(antes);
  });
});

describe("CSS próprio", () => {
  it("vale no plano grátis: guarda o texto do autor e serve só a parte segura", async () => {
    const { email, senha, blog } = await novaConta("cssgratis");
    const cookie = await entrar(email, senha);
    const css = "/* cores */\n.timbre{color:#123456}\nbody{background:url(https://x.com/a.png)}";
    await enviarFormulario(`${PRINCIPAL}/escrivaninha/b/${blog.id}/ajustes`, { titulo: blog.titulo, tema: "datilografado", varal: "1", css }, cookie);
    const guardado = await ambiente.BANCO.prepare("SELECT css_proprio FROM blogs WHERE id = ?").bind(blog.id).first<{ css_proprio: string }>();
    expect(guardado?.css_proprio).toBe(css);
    const pagina = await (await chamar(urlDoBlog(blog.subdominio))).text();
    expect(pagina).toContain(".timbre{color:#123456}");
    expect(pagina).not.toContain("x.com");
    const ajustes = await (await chamar(`${PRINCIPAL}/escrivaninha/b/${blog.id}/ajustes/`, { headers: { cookie } })).text();
    expect(ajustes).toContain("ficam de fora do blog");
    expect(ajustes).toContain("x.com/a.png");
  });

  it("CSS antigo já guardado no banco também é limpo ao montar a página", async () => {
    const { blog } = await novaConta("cssantigo");
    const malicioso = "p{color:red}<</style/style><script>alert(1)</script>";
    await ambiente.BANCO.prepare("UPDATE blogs SET css_proprio = ?, versao_cache = versao_cache + 1 WHERE id = ?").bind(malicioso, blog.id).run();
    const pagina = await (await chamar(urlDoBlog(blog.subdominio))).text();
    expect(pagina).not.toContain("<script");
    expect(pagina.match(/<\/style>/gi)?.length).toBe(1);
  });

  it("páginas dos blogs têm política de conteúdo sem scripts", async () => {
    const { blog } = await novaConta("cspblog");
    const r = await chamar(urlDoBlog(blog.subdominio));
    const csp = r.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("script-src 'none'");
    expect(csp).toContain(`font-src ${PRINCIPAL}`);
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it("assinatura e denúncia ficam fora da folha, com estilo que o CSS do autor não muda", async () => {
    const { usuarioId, blog } = await novaConta("selo");
    let pagina = await (await chamar(urlDoBlog(blog.subdominio))).text();
    const selo = pagina.slice(pagina.indexOf('<div class="caramujo-selo"'));
    expect(pagina.indexOf('<div class="caramujo-selo"')).toBeGreaterThan(pagina.lastIndexOf("</footer>"));
    expect(selo).toContain("all:initial!important");
    expect(selo).toContain("Escrito no");
    expect(selo).toContain('href="/denunciar/"');
    // Só a Concha tira a assinatura; a denúncia fica sempre.
    await aplicarEvento(ambiente, "falso", { id: crypto.randomUUID(), tipo: "assinatura_ativada", usuarioId, idExterno: "sub_selo" });
    await ambiente.BANCO.prepare("UPDATE blogs SET assinatura_visivel = 0, versao_cache = versao_cache + 1 WHERE id = ?").bind(blog.id).run();
    pagina = await (await chamar(urlDoBlog(blog.subdominio))).text();
    expect(pagina).not.toContain("Escrito no");
    expect(pagina).toContain('href="/denunciar/"');
  });

  it("a marca do selo vai embutida, com a fita e a tinta da página e as do tema como reserva", async () => {
    const { blog } = await novaConta("marca");
    await ambiente.BANCO.prepare("UPDATE blogs SET tema = 'livro', versao_cache = versao_cache + 1 WHERE id = ?").bind(blog.id).run();
    const pagina = await (await chamar(urlDoBlog(blog.subdominio))).text();
    const selo = pagina.slice(pagina.indexOf('<div class="caramujo-selo"'));
    // SVG dentro de <img> não segue o modo escuro no Safari; a marca não pode depender de arquivo de fora.
    expect(selo).not.toContain("<img");
    expect(selo).toContain("<svg");
    expect(selo).toContain("fill:var(--fita,light-dark(#8c3a1b,#e8936b))!important");
    expect(selo).toContain("stroke:var(--tinta,light-dark(#2a241e,#ece5da))!important");
    // O CSS do autor não troca as variáveis só dentro do selo.
    expect(selo).toContain("--fita:inherit!important;--tinta:inherit!important");
    expect(selo).toContain("gap:4px 24px!important;box-sizing:border-box!important;max-width:688px!important");
    // /marca.svg continua no ar (o monitor confere).
    expect((await chamar(`${PRINCIPAL}/marca.svg`)).status).toBe(200);
    // No site, o rastro da marca vai na cor do texto, e não na dos links.
    expect(await (await chamar(`${PRINCIPAL}/planos/`)).text()).toContain(".marca{display:inline-block;height:1em;width:auto;vertical-align:-.12em;overflow:visible;color:var(--tinta)}");
  });

  it("o modelo traz as variáveis do tema", () => {
    expect(modeloCss("datilografado")).toContain("--papel:");
    expect(modeloCss("datilografado")).toContain(".timbre { }");
  });
});

describe("cache do navegador nos blogs", () => {
  it("responde 304 com a mesma versão e página nova depois de trocar o tema", async () => {
    const { blog } = await novaConta("etiqueta");
    const url = urlDoBlog(blog.subdominio);
    const primeira = await chamar(url);
    const etag = primeira.headers.get("etag") ?? "";
    expect(primeira.headers.get("cache-control")).toBe("no-cache");
    expect((await chamar(url, { headers: { "if-none-match": etag } })).status).toBe(304);
    await ambiente.BANCO.prepare("UPDATE blogs SET tema = 'carbono', versao_cache = versao_cache + 1 WHERE id = ?").bind(blog.id).run();
    expect((await chamar(url, { headers: { "if-none-match": etag } })).status).toBe(200);
  });
});

describe("página de blogs", () => {
  it("lista só blogs com texto, com uma semana de casa, e-mail confirmado e a opção ligada", async () => {
    const { usuarioId, blog } = await novaConta("lista");
    await salvarTexto(ambiente, blog, { titulo: "Primeiro texto", corpo: "Olá.", acao: "publicar" });
    const pagina = async () => (await chamar(`${PRINCIPAL}/blogs/`)).text();
    expect(await pagina()).not.toContain(blog.titulo);
    await ambiente.BANCO.prepare("UPDATE blogs SET criado_em = '2026-01-01T00:00:00Z' WHERE id = ?").bind(blog.id).run();
    await ambiente.BANCO.prepare("UPDATE usuarios SET email_confirmado_em = '2026-01-01T00:00:00Z' WHERE id = ?").bind(usuarioId).run();
    const html = await pagina();
    expect(html).toContain(blog.titulo);
    expect(html).toContain("1 texto");
    await ambiente.BANCO.prepare("UPDATE blogs SET pode_ir_ao_varal = 0 WHERE id = ?").bind(blog.id).run();
    expect(await pagina()).not.toContain(blog.titulo);
  });
});

describe("grade de blogs com páginas", () => {
  it("passa de 24 blogs para uma segunda página, com a mesma ordem na semana", async () => {
    for (let i = 0; i < 25; i++) {
      const { usuarioId, blog } = await novaConta("grade");
      await salvarTexto(ambiente, blog, { titulo: "Um texto", corpo: "Olá.", acao: "publicar" });
      await ambiente.BANCO.prepare("UPDATE blogs SET criado_em = '2026-01-01T00:00:00Z' WHERE id = ?").bind(blog.id).run();
      await ambiente.BANCO.prepare("UPDATE usuarios SET email_confirmado_em = '2026-01-01T00:00:00Z' WHERE id = ?").bind(usuarioId).run();
    }
    const primeira = await (await chamar(`${PRINCIPAL}/blogs/`)).text();
    expect(primeira).toContain("próxima página");
    expect(primeira).toContain("página 1 de 2");
    expect(primeira).toBe(await (await chamar(`${PRINCIPAL}/blogs/`)).text());
    const segunda = await (await chamar(`${PRINCIPAL}/blogs/?pagina=2`)).text();
    expect(segunda).toContain("página anterior");
    expect(segunda).toContain("página 2 de 2");
  }, 60000);
});

describe("contas criadas", () => {
  it("só a conta administradora vê a lista de contas", async () => {
    const comum = await novaConta("comum");
    const cookieComum = await entrar(comum.email, comum.senha);
    expect((await chamar(`${PRINCIPAL}/escrivaninha/contas/`, { headers: { cookie: cookieComum } })).status).toBe(403);
    const adm = await novaConta("adm");
    await ambiente.BANCO.prepare("UPDATE usuarios SET admin = 1 WHERE id = ?").bind(adm.usuarioId).run();
    const cookieAdm = await entrar(adm.email, adm.senha);
    const r = await chamar(`${PRINCIPAL}/escrivaninha/contas/`, { headers: { cookie: cookieAdm } });
    expect(r.status).toBe(200);
    const html = await r.text();
    expect(html).toContain(comum.email);
    expect(html).toContain(comum.blog.subdominio);
  });
});

describe("e-mail normalizado para barrar", () => {
  it("junta as grafias que chegam à mesma caixa", () => {
    expect(emailNormalizado(" Fulano.Silva+2@Gmail.com ")).toBe("fulanosilva@gmail.com");
    expect(emailNormalizado("fulanosilva@googlemail.com")).toBe("fulanosilva@gmail.com");
    expect(emailNormalizado("f.silva+x@exemplo.com.br")).toBe("f.silva@exemplo.com.br");
  });
});

describe("denúncias e suspensão", () => {
  it("leitor denuncia, administração vê, suspende e reativa", async () => {
    const autor = await novaConta("denunciado");
    const blogUrl = urlDoBlog(autor.blog.subdominio);
    const form = await (await chamar(new URL("denunciar/", blogUrl).toString())).text();
    expect(form).toContain("Denunciar este blog");
    // armadilha para robôs: nada é guardado
    await enviarFormulario(new URL("denunciar", blogUrl).toString(), { motivo: "spam", site: "http://robo" });
    const r = await enviarFormulario(new URL("denunciar", blogUrl).toString(), { motivo: "golpe", detalhe: "link estranho", endereco: "javascript:alert(1)" });
    expect(r.status).toBe(200);
    const linhas = await ambiente.BANCO.prepare("SELECT motivo FROM denuncias WHERE blog_id = ?").bind(autor.blog.id).all<{ motivo: string }>();
    expect(linhas.results.map((l) => l.motivo)).toEqual(["golpe"]);

    const adm = await novaConta("moderador");
    await ambiente.BANCO.prepare("UPDATE usuarios SET admin = 1 WHERE id = ?").bind(adm.usuarioId).run();
    const cookie = await entrar(adm.email, adm.senha);
    const painel = await (await chamar(`${PRINCIPAL}/escrivaninha/contas/`, { headers: { cookie } })).text();
    expect(painel).toContain("link estranho");
    expect(painel).not.toContain("javascript:");

    const cookieAutor = await entrar(autor.email, autor.senha);
    const tentativa = await enviarFormulario(`${PRINCIPAL}/escrivaninha/contas/blog/${autor.blog.id}/suspender`, {}, cookieAutor);
    expect(tentativa.status).toBe(403);

    await enviarFormulario(`${PRINCIPAL}/escrivaninha/contas/blog/${autor.blog.id}/suspender`, {}, cookie);
    const fora = await chamar(blogUrl);
    expect(fora.status).toBe(410);
    expect(await fora.text()).toContain("Este blog está suspenso");
    // A conta com todos os blogs suspensos sai da aba das ativas e vai para a das suspensas.
    const ativas = await (await chamar(`${PRINCIPAL}/escrivaninha/contas/?aba=ativas`, { headers: { cookie } })).text();
    const suspensas = await (await chamar(`${PRINCIPAL}/escrivaninha/contas/?aba=suspensas`, { headers: { cookie } })).text();
    expect(ativas.split("<h2 id=\"contas\">")[1]).not.toContain(autor.email);
    expect(suspensas.split("<h2 id=\"contas\">")[1]).toContain(autor.email);

    // Barrar o e-mail: a conta segue na aba das suspensas e o endereço, em qualquer grafia, não cria conta nova.
    expect((await enviarFormulario(`${PRINCIPAL}/escrivaninha/contas/conta/${autor.usuarioId}/barrar`, {}, cookieAutor)).status).toBe(403);
    await enviarFormulario(`${PRINCIPAL}/escrivaninha/contas/conta/${autor.usuarioId}/barrar`, {}, cookie);
    const barrada = await (await chamar(`${PRINCIPAL}/escrivaninha/contas/?aba=suspensas`, { headers: { cookie } })).text();
    expect(barrada.split("<h2 id=\"contas\">")[1]).toContain("(e-mail barrado)");
    const [nome = "", dominio = ""] = autor.email.split("@");
    const outraGrafia = `${nome.toUpperCase()}+volta@${dominio}`;
    expect(await cadastrar(ambiente, { email: outraGrafia, senha: "uma senha comprida", subdominio: "volta-do-spam", titulo: "Volta", idioma: "pt-BR" })).toEqual({ ok: false, erro: "email-barrado" });
    await enviarFormulario(`${PRINCIPAL}/escrivaninha/contas/conta/${autor.usuarioId}/liberar`, {}, cookie);
    expect((await cadastrar(ambiente, { email: outraGrafia, senha: "uma senha comprida", subdominio: "volta-do-spam", titulo: "Volta", idioma: "pt-BR" })).ok).toBe(true);

    await enviarFormulario(`${PRINCIPAL}/escrivaninha/contas/blog/${autor.blog.id}/reativar`, {}, cookie);
    expect((await chamar(blogUrl)).status).toBe(200);
  });
});

describe("contas novas e divulgação", () => {
  it("sem e-mail confirmado não publica, mas salva rascunho", async () => {
    const { usuarioId, blog } = await novaConta("semconfirmar");
    await ambiente.BANCO.prepare("UPDATE usuarios SET email_confirmado_em = NULL WHERE id = ?").bind(usuarioId).run();
    const rascunho = await salvarTexto(ambiente, blog, { titulo: "Oi", corpo: "x", acao: "rascunho" });
    expect(rascunho.ok).toBe(true);
    const publicar = await salvarTexto(ambiente, blog, { titulo: "Oi", corpo: "x", acao: "publicar" }, rascunho.ok ? rascunho.texto.id : 0);
    expect(publicar).toEqual({ ok: false, erro: "email-nao-confirmado" });
  });

  it("blog com menos de uma semana sai com noindex; depois, não", async () => {
    const { blog } = await novaConta("novinho");
    expect((await chamar(urlDoBlog(blog.subdominio))).headers.get("x-robots-tag")).toBe("noindex");
    await ambiente.BANCO.prepare("UPDATE blogs SET criado_em = '2026-01-01T00:00:00Z' WHERE id = ?").bind(blog.id).run();
    expect((await chamar(urlDoBlog(blog.subdominio))).headers.get("x-robots-tag")).toBeNull();
    const adm = await novaConta("oficialnovo");
    await ambiente.BANCO.prepare("UPDATE usuarios SET admin = 1 WHERE id = ?").bind(adm.usuarioId).run();
    expect((await chamar(urlDoBlog(adm.blog.subdominio))).headers.get("x-robots-tag")).toBeNull();
  });

  it("sinais de divulgação viram denúncia automática, sem bloquear", async () => {
    const agora = Date.parse("2026-12-16T10:00:00Z");
    const blog = { subdominio: "lojaxyz", titulo: "Loja XYZ" } as Blog;
    const html = markdownParaHtml("Compre na [Loja XYZ](https://lojaxyz.com/oferta). A Loja XYZ entrega rápido.");
    const sinais = sinaisDeSpam(blog, { corpo_md: "Compre na Loja XYZ. A Loja XYZ entrega rápido.", corpo_html: html }, "2026-12-16T09:59:30Z", agora);
    expect(sinais.length).toBe(3);
    const normal = sinaisDeSpam({ subdominio: "marta", titulo: "Cadernos de Marta" } as Blog, { corpo_md: "Hoje choveu.", corpo_html: "<p>Hoje choveu.</p>" }, "2026-12-15T09:00:00Z", agora);
    expect(normal).toEqual([]);

    const { blog: real } = await novaConta("divulga");
    const r = await salvarTexto(ambiente, real, { titulo: "Oferta", corpo: "Texto qualquer.", acao: "publicar" });
    expect(r.ok).toBe(true);
    const d = await ambiente.BANCO.prepare("SELECT motivo, detalhe FROM denuncias WHERE blog_id = ?").bind(real.id).first<{ motivo: string; detalhe: string }>();
    expect(d?.motivo).toBe("spam");
    expect(d?.detalhe).toContain("depois de criar a conta");
  });
});

describe("domínio próprio sem o Cloudflare for SaaS configurado", () => {
  it("em produção, não finge que o domínio ficou ativo", async () => {
    const { blog } = await novaConta("semsaas");
    const producao = { ...ambiente, AMBIENTE: "producao", CLOUDFLARE_ZONA_ID: undefined, CLOUDFLARE_TOKEN_DOMINIOS: undefined } as typeof ambiente;
    expect(dominiosLigados(producao)).toBe(false);
    expect(await adicionarDominio(producao, blog, "cadernodamarta.com.br")).toBe("desligado");
    expect(dominiosLigados(ambiente)).toBe(true);
  });
});
