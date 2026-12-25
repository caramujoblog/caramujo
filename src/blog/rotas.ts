// Rotas dos blogs (subdomínios e domínios próprios).

import { Hono, type Context } from "hono";
import { assinar, cancelarAssinatura, confirmarAssinatura } from "../cartas";
import { textos as t } from "../i18n";
import { hashDoDia } from "../lib/cripto";
import { agoraIso, paraSlug, quantosMostrar } from "../lib/texto-util";
import { origemDoBlog, origemPrincipal } from "../lib/enderecos";
import { respostaHtml } from "../lib/html";
import { recursosDoUsuario } from "../lib/planos";
import { dentroDoLimite, ipDaRequisicao } from "../lib/tentativas";
import { registrarVisita } from "../lib/visitas";
import type { Ambiente, Blog, Texto } from "../tipos";
import { temaEfetivo } from "../temas/temas";
import { atom, robots, rss, sitemap } from "./feed";
import { etiquetasDoBlog, MOTIVOS_DE_DENUNCIA, paginaAviso, paginaBusca, paginaDenuncia, paginaEtiqueta, paginaInicial, paginaTexto, paginaTodos, TEXTOS_NA_INICIAL, type Contexto } from "./paginas";
import { enviarEmail } from "../lib/correio";

export type AmbienteDoBlog = Ambiente & { BLOG_ATUAL: Blog };
type C = Context<{ Bindings: AmbienteDoBlog }>;

export const rotasDoBlog = new Hono<{ Bindings: AmbienteDoBlog }>();

// O navegador sempre pergunta ao servidor; com a etiqueta (ETag) da versão do blog, a resposta é um 304 rápido
// quando nada mudou, e a página nova chega na hora depois de publicar ou trocar o tema.
const CABECALHO_CACHE_NAVEGADOR = "no-cache";
const SEGUNDOS_NA_BORDA = 60 * 60 * 24; // a versão do blog muda a cada publicação

async function montarContexto(env: AmbienteDoBlog): Promise<Contexto> {
  const blog = env.BLOG_ATUAL;
  const [paginas, estante, recursos] = await Promise.all([
    env.BANCO.prepare(
      "SELECT slug, titulo FROM textos WHERE blog_id = ? AND tipo = 'pagina' AND situacao = 'publicado' ORDER BY titulo",
    )
      .bind(blog.id)
      .all<Pick<Texto, "slug" | "titulo">>(),
    env.BANCO.prepare("SELECT titulo, url, descricao FROM estante WHERE blog_id = ? ORDER BY ordem, id LIMIT 30")
      .bind(blog.id)
      .all<{ titulo: string; url: string; descricao: string }>(),
    recursosDoUsuario(env, blog.usuario_id),
  ]);
  return {
    blog: { ...blog, tema: temaEfetivo(blog.tema, recursos.temasExtras).id, css_proprio: recursos.cssProprio ? blog.css_proprio : "" },
    origemPrincipal: origemPrincipal(env),
    mostrarAssinatura: blog.assinatura_visivel === 1 || !recursos.removerAssinatura,
    cartasAtivas: recursos.assinantesCartas > 0,
    paginasFixas: paginas.results,
    estante: estante.results,
  };
}

/** Guarda a resposta na borda com a versão atual do blog na chave. Publicar troca a versão e "limpa" o cache. */
async function comCache(c: C, gerar: () => Promise<Response>): Promise<Response> {
  const blog = c.env.BLOG_ATUAL;
  const url = new URL(c.req.url);
  const chave = new Request(`https://cache.caramujo.interno/${blog.id}/v${blog.versao_cache}${url.pathname}${url.search}`);
  const cache = (caches as unknown as { default: Cache }).default;
  const etiqueta = `W/"${blog.id}-${blog.versao_cache}"`;
  if (c.req.header("if-none-match") === etiqueta) {
    return new Response(null, { status: 304, headers: { etag: etiqueta, "cache-control": CABECALHO_CACHE_NAVEGADOR } });
  }
  const guardada = await cache.match(chave);
  if (guardada) {
    // A cópia da borda leva s-maxage; sem trocar o cabeçalho, a Cloudflare manda o navegador guardar a página por horas
    // e o leitor não vê textos novos. O navegador só pode guardar por um minuto, como na resposta recém-gerada.
    const r = new Response(guardada.body, guardada);
    r.headers.set("cache-control", CABECALHO_CACHE_NAVEGADOR);
    r.headers.set("etag", etiqueta);
    return r;
  }
  const resposta = await gerar();
  if (resposta.status === 200) {
    const paraGuardar = resposta.clone();
    const copia = new Response(paraGuardar.body, paraGuardar);
    copia.headers.set("cache-control", `public, s-maxage=${SEGUNDOS_NA_BORDA}`);
    c.executionCtx.waitUntil(cache.put(chave, copia));
    resposta.headers.set("cache-control", CABECALHO_CACHE_NAVEGADOR);
    resposta.headers.set("etag", etiqueta);
  }
  return resposta;
}

function contarVisita(c: C): void {
  const caminho = new URL(c.req.url).pathname;
  c.executionCtx.waitUntil(registrarVisita(c.env, c.env.BLOG_ATUAL, c.req.raw, caminho).catch(() => undefined));
}

async function textosPublicados(env: AmbienteDoBlog, limite = -1): Promise<Texto[]> {
  const { results } = await env.BANCO.prepare(
    "SELECT * FROM textos WHERE blog_id = ? AND tipo = 'texto' AND situacao = 'publicado' AND publicado_em <= ? ORDER BY publicado_em DESC LIMIT ?",
  )
    .bind(env.BLOG_ATUAL.id, agoraIso(), limite)
    .all<Texto>();
  return results;
}

async function contarPublicados(env: AmbienteDoBlog): Promise<number> {
  const r = await env.BANCO.prepare("SELECT COUNT(*) AS n FROM textos WHERE blog_id = ? AND tipo = 'texto' AND situacao = 'publicado' AND publicado_em <= ?")
    .bind(env.BLOG_ATUAL.id, agoraIso())
    .first<{ n: number }>();
  return r?.n ?? 0;
}

rotasDoBlog.get("/", async (c) => {
  contarVisita(c);
  const resposta = await comCache(c, async () => {
    const ctx = await montarContexto(c.env);
    const [lista, total] = await Promise.all([textosPublicados(c.env, TEXTOS_NA_INICIAL), contarPublicados(c.env)]);
    return respostaHtml(paginaInicial(ctx, lista, total), 200, { "cache-control": CABECALHO_CACHE_NAVEGADOR });
  });
  return resposta;
});

// Lista inteira, numa página só. Este endereço fica reservado em todo blog (não vira texto).
rotasDoBlog.get("/todos/", async (c) => {
  contarVisita(c);
  return comCache(c, async () => {
    const ctx = await montarContexto(c.env);
    return respostaHtml(paginaTodos(ctx, await textosPublicados(c.env)), 200, { "cache-control": CABECALHO_CACHE_NAVEGADOR });
  });
});

const FEEDS_ATOM = ["/feed/", "/atom/", "/feed/atom/", "/feed.xml", "/atom.xml", "/index.xml"];
const FEEDS_RSS = ["/rss/", "/feed/rss/", "/rss.xml"];
for (const caminho of [...FEEDS_ATOM, ...FEEDS_RSS]) {
  rotasDoBlog.get(caminho, (c) =>
    comCache(c, async () => {
      const blog = c.env.BLOG_ATUAL;
      const base = await origemDoBlog(c.env, blog);
      const lista = await textosPublicados(c.env, 30);
      const ehRss = FEEDS_RSS.includes(caminho) || c.req.query("tipo") === "rss";
      const corpo = ehRss ? rss(blog, base, lista) : atom(blog, base, lista);
      return new Response(corpo, {
        headers: {
          "content-type": ehRss ? "application/rss+xml; charset=utf-8" : "application/atom+xml; charset=utf-8",
          "cache-control": CABECALHO_CACHE_NAVEGADOR,
        },
      });
    }),
  );
}

rotasDoBlog.get("/robots.txt", async (c) => {
  const base = await origemDoBlog(c.env, c.env.BLOG_ATUAL);
  return c.text(robots(c.env.BLOG_ATUAL, base));
});

rotasDoBlog.get("/sitemap.xml", (c) =>
  comCache(c, async () => {
    const base = await origemDoBlog(c.env, c.env.BLOG_ATUAL);
    const { results } = await c.env.BANCO.prepare(
      "SELECT slug, atualizado_em FROM textos WHERE blog_id = ? AND situacao = 'publicado' AND publicado_em <= ?",
    )
      .bind(c.env.BLOG_ATUAL.id, agoraIso())
      .all<Pick<Texto, "slug" | "atualizado_em">>();
    return new Response(sitemap(base, results), { headers: { "content-type": "application/xml; charset=utf-8" } });
  }),
);

const RESULTADOS_POR_VEZ = 30;

rotasDoBlog.get("/busca/", async (c) => {
  const termo = (c.req.query("q") ?? "").trim().slice(0, 80);
  const ctx = await montarContexto(c.env);
  let resultados: Texto[] = [];
  let total = 0;
  let mostrar = RESULTADOS_POR_VEZ;
  if (termo) {
    const padrao = `%${termo.replace(/[%_]/g, "")}%`;
    const filtro = `FROM textos WHERE blog_id = ? AND tipo = 'texto' AND situacao = 'publicado' AND publicado_em <= ?
         AND (titulo LIKE ? OR corpo_md LIKE ? OR etiquetas LIKE ?)`;
    const conta = await c.env.BANCO.prepare(`SELECT COUNT(*) AS n ${filtro}`)
      .bind(c.env.BLOG_ATUAL.id, agoraIso(), padrao, padrao, padrao)
      .first<{ n: number }>();
    total = conta?.n ?? 0;
    mostrar = quantosMostrar(c.req.query("mostrar"), RESULTADOS_POR_VEZ, total);
    const r = await c.env.BANCO.prepare(`SELECT * ${filtro} ORDER BY publicado_em DESC LIMIT ?`)
      .bind(c.env.BLOG_ATUAL.id, agoraIso(), padrao, padrao, padrao, mostrar)
      .all<Texto>();
    resultados = r.results;
  }
  const { results: comEtiquetas } = await c.env.BANCO.prepare(
    "SELECT etiquetas FROM textos WHERE blog_id = ? AND tipo = 'texto' AND situacao = 'publicado' AND publicado_em <= ?",
  )
    .bind(c.env.BLOG_ATUAL.id, agoraIso())
    .all<Texto>();
  const semEtiqueta = comEtiquetas.some((x) => !(JSON.parse(x.etiquetas || "[]") as string[]).length);
  const proximo = Math.min(mostrar + RESULTADOS_POR_VEZ, total);
  return respostaHtml(paginaBusca(ctx, termo, resultados, etiquetasDoBlog(comEtiquetas), semEtiqueta, total, proximo), 200, { "x-robots-tag": "noindex" });
});

// Arquivos: textos de uma etiqueta e textos sem etiqueta (a lista das etiquetas fica na busca).
rotasDoBlog.get("/etiqueta/:etiqueta/", (c) =>
  comCache(c, async () => {
    const alvo = paraSlug(c.req.param("etiqueta"));
    const lista = (await textosPublicados(c.env)).filter((x) => (JSON.parse(x.etiquetas || "[]") as string[]).some((e) => paraSlug(e) === alvo));
    const nome = etiquetasDoBlog(lista).find((e) => e.slug === alvo)?.nome;
    if (!nome) return naoEncontrado(c);
    return respostaHtml(paginaEtiqueta(await montarContexto(c.env), nome, lista, `/etiqueta/${alvo}/`), 200, { "cache-control": CABECALHO_CACHE_NAVEGADOR });
  }),
);
rotasDoBlog.get("/sem-etiqueta/", (c) =>
  comCache(c, async () => {
    const lista = (await textosPublicados(c.env)).filter((x) => !(JSON.parse(x.etiquetas || "[]") as string[]).length);
    if (!lista.length) return naoEncontrado(c);
    const ctx = await montarContexto(c.env);
    return respostaHtml(paginaEtiqueta(ctx, t(ctx.blog.idioma).blog.semEtiqueta, lista, "/sem-etiqueta/"), 200, { "cache-control": CABECALHO_CACHE_NAVEGADOR });
  }),
);

// Cartas: assinar, confirmar e sair.
rotasDoBlog.post("/cartas/assinar", async (c) => {
  const blog = c.env.BLOG_ATUAL;
  const d = t(blog.idioma).blog;
  const ctx = await montarContexto(c.env);
  const ip = ipDaRequisicao(c.req.raw);
  if (!(await dentroDoLimite(c.env, `cartas:${ip}`, 10, 3600))) {
    return respostaHtml(paginaAviso(ctx, d.cartasTitulo, d.cartasInvalido), 429);
  }
  const form = await c.req.formData();
  const resultado = await assinar(c.env, blog, String(form.get("email") ?? ""));
  const mensagem = resultado === "pendente" ? d.cartasPendente : d.cartasInvalido;
  return respostaHtml(paginaAviso(ctx, d.cartasTitulo, mensagem), resultado === "pendente" ? 200 : 400);
});

rotasDoBlog.get("/cartas/confirmar", async (c) => {
  const blog = c.env.BLOG_ATUAL;
  const d = t(blog.idioma).blog;
  const ok = await confirmarAssinatura(c.env, blog.id, c.req.query("t") ?? "");
  const ctx = await montarContexto(c.env);
  return respostaHtml(paginaAviso(ctx, d.cartasTitulo, ok ? d.cartasConfirmada : d.cartasInvalido), ok ? 200 : 400);
});

async function sair(c: C): Promise<Response> {
  const blog = c.env.BLOG_ATUAL;
  const d = t(blog.idioma).blog;
  await cancelarAssinatura(c.env, blog.id, c.req.query("t") ?? "");
  const ctx = await montarContexto(c.env);
  return respostaHtml(paginaAviso(ctx, d.cartasTitulo, d.cartasCancelada));
}
rotasDoBlog.get("/cartas/sair", sair);
rotasDoBlog.post("/cartas/sair", sair); // descadastro em um clique (RFC 8058)

async function buscarTexto(env: AmbienteDoBlog, slug: string): Promise<Texto | null> {
  return env.BANCO.prepare("SELECT * FROM textos WHERE blog_id = ? AND slug = ? AND situacao = 'publicado' AND publicado_em <= ?")
    .bind(env.BLOG_ATUAL.id, slug, agoraIso())
    .first<Texto>();
}

async function vizinhos(env: AmbienteDoBlog, texto: Texto) {
  const agora = agoraIso();
  const [anterior, proximo] = await Promise.all([
    env.BANCO.prepare(
      "SELECT slug, titulo FROM textos WHERE blog_id = ? AND tipo = 'texto' AND situacao = 'publicado' AND publicado_em < ? ORDER BY publicado_em DESC LIMIT 1",
    )
      .bind(env.BLOG_ATUAL.id, texto.publicado_em)
      .first<Pick<Texto, "slug" | "titulo">>(),
    env.BANCO.prepare(
      "SELECT slug, titulo FROM textos WHERE blog_id = ? AND tipo = 'texto' AND situacao = 'publicado' AND publicado_em > ? AND publicado_em <= ? ORDER BY publicado_em ASC LIMIT 1",
    )
      .bind(env.BLOG_ATUAL.id, texto.publicado_em, agora)
      .first<Pick<Texto, "slug" | "titulo">>(),
  ]);
  return { anterior: anterior ?? undefined, proximo: proximo ?? undefined };
}

// Denúncias de leitores: ficam na fila da administração e chegam por e-mail.
rotasDoBlog.get("/denunciar/", async (c) => {
  const ctx = await montarContexto(c.env);
  const de = c.req.query("de") ?? "";
  return respostaHtml(paginaDenuncia(ctx, /^https?:\/\//.test(de) ? de.slice(0, 300) : ""), 200, { "cache-control": "no-store" });
});

rotasDoBlog.post("/denunciar", async (c) => {
  const blog = c.env.BLOG_ATUAL;
  const ctx = await montarContexto(c.env);
  const form = await c.req.formData();
  // Robôs preenchem o campo escondido: fingimos que deu certo e não guardamos nada.
  if (String(form.get("site") ?? "")) return respostaHtml(paginaDenuncia(ctx, "", true));
  const ip = ipDaRequisicao(c.req.raw);
  if (!(await dentroDoLimite(c.env, `denuncia:${ip}`, 5, 3600))) {
    return respostaHtml(paginaAviso(ctx, "Denunciar", "Muitas denúncias seguidas. Tente de novo mais tarde."), 429);
  }
  const motivo = String(form.get("motivo") ?? "");
  if (!(motivo in MOTIVOS_DE_DENUNCIA)) return respostaHtml(paginaDenuncia(ctx, ""), 400);
  const bruto = String(form.get("endereco") ?? "").trim().slice(0, 300);
  const endereco = /^https?:\/\//i.test(bruto) ? bruto : "";
  const detalhe = String(form.get("detalhe") ?? "").trim().slice(0, 2000);
  const contato = String(form.get("contato") ?? "").trim().slice(0, 200);
  await c.env.BANCO.prepare("INSERT INTO denuncias (blog_id, endereco, motivo, detalhe, contato) VALUES (?, ?, ?, ?, ?)")
    .bind(blog.id, endereco, motivo, detalhe, contato)
    .run();
  c.executionCtx.waitUntil(
    enviarEmail(c.env, {
      para: `ajuda@${c.env.DOMINIO_PRINCIPAL}`,
      assunto: `Denúncia: ${blog.subdominio} (${MOTIVOS_DE_DENUNCIA[motivo]?.[0] ?? motivo})`,
      texto: [
        `Blog: ${await origemDoBlog(c.env, blog)}/`,
        `Motivo: ${MOTIVOS_DE_DENUNCIA[motivo]?.[0] ?? motivo}`,
        endereco ? `Endereço: ${endereco}` : "",
        detalhe ? `\n${detalhe}\n` : "",
        contato ? `Contato de quem denunciou: ${contato}` : "Sem contato de quem denunciou.",
        `\nPara suspender ou resolver: ${origemPrincipal(c.env)}/escrivaninha/contas/`,
      ].filter(Boolean).join("\n"),
    }).catch((e) => console.error("Falha ao avisar sobre denúncia", e)),
  );
  return respostaHtml(paginaDenuncia(ctx, "", true));
});

rotasDoBlog.post("/:slug/sublinhar", async (c) => {
  const texto = await buscarTexto(c.env, c.req.param("slug"));
  if (!texto || texto.tipo !== "texto") return naoEncontrado(c);
  const hash = await hashDoDia(ipDaRequisicao(c.req.raw) + "|" + (c.req.header("user-agent") ?? ""), c.env.SEGREDO_HASH);
  await c.env.BANCO.prepare("INSERT OR IGNORE INTO sublinhados (texto_id, hash_dia) VALUES (?, ?)").bind(texto.id, hash).run();
  const ctx = await montarContexto(c.env);
  const d = t(c.env.BLOG_ATUAL.idioma).blog;
  return respostaHtml(paginaTexto(ctx, texto, await vizinhos(c.env, texto), d.sublinhado), 200, { "cache-control": "no-store" });
});

rotasDoBlog.get("/:slug{[a-z0-9-]+}", (c) => c.redirect(`/${c.req.param("slug")}/`, 301));

rotasDoBlog.get("/:slug/", async (c) => {
  const slug = c.req.param("slug");
  const texto = await buscarTexto(c.env, slug);
  if (!texto) return naoEncontrado(c);
  contarVisita(c);
  return comCache(c, async () => {
    const ctx = await montarContexto(c.env);
    return respostaHtml(paginaTexto(ctx, texto, await vizinhos(c.env, texto)), 200, { "cache-control": CABECALHO_CACHE_NAVEGADOR });
  });
});

async function naoEncontrado(c: C): Promise<Response> {
  const d = t(c.env.BLOG_ATUAL.idioma).blog;
  const ctx = await montarContexto(c.env);
  return respostaHtml(paginaAviso(ctx, d.naoEncontrado, d.naoEncontradoTexto), 404);
}

rotasDoBlog.notFound(naoEncontrado);
