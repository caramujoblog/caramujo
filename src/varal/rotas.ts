// Varal: textos escolhidos à mão toda semana, mais os blogs indicados nas Estantes.
// Nada de votos nem números públicos. A curadoria fica em /varal/curadoria/ (só administradores).

import { Hono, type Context } from "hono";
import type { Variaveis } from "../contas/rotas";
import { escapar, html, respostaHtml, type HtmlConfiavel } from "../lib/html";
import { origemDoSubdominio, origemPrincipal } from "../lib/enderecos";
import { agoraIso, quantosMostrar, rotuloDaSemana, semanaIso } from "../lib/texto-util";
import { molduraDoSite } from "../site/moldura";
import type { Ambiente } from "../tipos";

type C = Context<{ Bindings: Ambiente; Variables: Variaveis }>;
export const rotasDoVaral = new Hono<{ Bindings: Ambiente; Variables: Variaveis }>({ strict: false });

interface ItemVaral {
  texto_id: number;
  titulo: string;
  slug: string;
  resumo: string;
  idioma_texto: string;
  blog_titulo: string;
  subdominio: string;
  cidade: string;
  idioma_blog: string;
  publicado_em: string;
  nota: string;
}

const CONSULTA_ITENS = `SELECT v.texto_id, t.titulo, t.slug, t.resumo, t.idioma AS idioma_texto, t.publicado_em, v.nota,
    b.titulo AS blog_titulo, b.subdominio, b.cidade, b.idioma AS idioma_blog
  FROM varal v JOIN textos t ON t.id = v.texto_id JOIN blogs b ON b.id = t.blog_id
  WHERE t.situacao = 'publicado' AND t.pode_ir_ao_varal = 1 AND b.pode_ir_ao_varal = 1 AND b.suspenso_em IS NULL`;

function pagina(c: C, titulo: string, conteudo: HtmlConfiavel, status = 200, privado = false): Response {
  return respostaHtml(
    molduraDoSite({ titulo, origem: origemPrincipal(c.env), usuario: c.get("usuario"), atual: "/varal/", robos: privado ? "noindex" : undefined }, conteudo),
    status,
    { "cache-control": privado ? "no-store" : "public, max-age=300" },
  );
}

function listaDeItens(env: Ambiente, itens: ItemVaral[]): HtmlConfiavel {
  return html`<ul class="lista-simples">${itens.map((i) => {
    const idioma = i.idioma_texto || i.idioma_blog;
    return html`<li lang="${idioma}" style="display:block;margin-bottom:1.6em">
<h2 style="font-size:1.08em;margin:0 0 .15em"><a href="${origemDoSubdominio(env, i.subdominio)}/${i.slug}/">${i.titulo}</a></h2>
<p style="margin:0 0 .3em">${i.nota || i.resumo}</p>
<p class="situacao" style="margin:0">${i.blog_titulo}${i.cidade ? html`, ${i.cidade}` : ""}</p>
</li>`;
  })}</ul>`;
}

rotasDoVaral.get("/", async (c) => {
  const idioma = c.req.query("idioma");
  let semana = c.req.query("semana") ?? "";
  if (!/^\d{4}-W\d{2}$/.test(semana)) {
    const ultima = await c.env.BANCO.prepare("SELECT semana FROM varal ORDER BY semana DESC LIMIT 1").first<{ semana: string }>();
    semana = ultima?.semana ?? semanaIso();
  }
  const filtroIdioma = idioma === "en" || idioma === "pt-BR" ? " AND COALESCE(NULLIF(t.idioma, ''), b.idioma) = ?" : "";
  const consulta = c.env.BANCO.prepare(`${CONSULTA_ITENS} AND v.semana = ?${filtroIdioma} ORDER BY v.escolhido_em DESC`);
  const { results: itens } = await (filtroIdioma ? consulta.bind(semana, idioma) : consulta.bind(semana)).all<ItemVaral>();
  // Semanas anteriores: 12 por vez; "Ver semanas mais antigas" traz mais 12.
  const totalSemanas = (await c.env.BANCO.prepare("SELECT COUNT(DISTINCT semana) AS n FROM varal").first<{ n: number }>())?.n ?? 0;
  const quantasSemanas = quantosMostrar(c.req.query("semanas"), 12, totalSemanas);
  const { results: semanas } = await c.env.BANCO.prepare("SELECT DISTINCT semana FROM varal ORDER BY semana DESC LIMIT ?").bind(quantasSemanas).all<{ semana: string }>();
  const { results: indicados } = await c.env.BANCO.prepare(
    `SELECT e.url, MIN(e.titulo) AS titulo, COUNT(DISTINCT e.blog_id) AS n FROM estante e
      WHERE e.url LIKE ? GROUP BY e.url ORDER BY n DESC, MIN(e.id) DESC LIMIT 10`,
  )
    .bind(`%.${c.env.DOMINIO_PRINCIPAL}%`)
    .all<{ url: string; titulo: string }>();

  const conteudo = html`<h1>Varal</h1>
<p>Textos escolhidos à mão nos blogs do Caramujo. Seleção da semana de ${rotuloDaSemana(semana)}. Também dá para acompanhar pelo <a href="/varal/feed/">RSS do Varal</a>.</p>
<nav class="nav nav--secao" style="margin-top:0" aria-label="Partes do Varal">
<a href="/varal/"${!idioma ? html` aria-current="page"` : ""}>Todos</a>
<a href="/varal/?idioma=pt-BR"${idioma === "pt-BR" ? html` aria-current="page"` : ""}>Em português</a>
<a href="/varal/?idioma=en"${idioma === "en" ? html` aria-current="page"` : ""} lang="en">In English</a>
<a href="/varal/acaso/">Um texto ao acaso</a>
</nav>
${itens.length ? listaDeItens(c.env, itens) : html`<p>Nada pendurado nesta semana ainda.</p>`}
${indicados.length
    ? html`<section aria-labelledby="estantes"><h2 id="estantes">Indicados nas Estantes</h2>
<p>Blogs que os autores daqui recomendam nas próprias Estantes.</p>
<ul>${indicados.map((i) => html`<li><a href="${i.url}">${i.titulo}</a></li>`)}</ul></section>`
    : ""}
${semanas.length > 1
    ? html`<section aria-labelledby="arquivo"><h2 id="arquivo">Semanas anteriores</h2>
<p>${semanas.map((s) => html`<a href="/varal/?semana=${s.semana}">${rotuloDaSemana(s.semana)}</a><br>`)}</p>
${totalSemanas > semanas.length ? html`<p class="mais" style="margin-top:0"><a href="/varal/?semanas=${String(Math.min(quantasSemanas + 12, totalSemanas))}#arquivo">Ver semanas mais antigas</a></p>` : ""}</section>`
    : ""}`;
  return pagina(c, "Varal | Caramujo", conteudo);
});

rotasDoVaral.get("/acaso", async (c) => {
  const item = await c.env.BANCO.prepare(`${CONSULTA_ITENS} ORDER BY random() LIMIT 1`).first<ItemVaral>();
  if (!item) return c.redirect("/varal/");
  return c.redirect(`${origemDoSubdominio(c.env, item.subdominio)}/${item.slug}/`, 302);
});

rotasDoVaral.get("/feed", async (c) => {
  const { results } = await c.env.BANCO.prepare(`${CONSULTA_ITENS} ORDER BY v.escolhido_em DESC LIMIT 40`).all<ItemVaral & { escolhido_em?: string }>();
  const base = origemPrincipal(c.env);
  const entradas = results
    .map((i) => {
      const url = `${origemDoSubdominio(c.env, i.subdominio)}/${i.slug}/`;
      return `<entry><title>${escapar(i.titulo)}</title><link href="${escapar(url)}"/><id>${escapar(url)}</id><updated>${i.publicado_em}</updated><author><name>${escapar(i.blog_titulo)}</name></author><summary>${escapar(i.nota || i.resumo)}</summary></entry>`;
    })
    .join("\n");
  const corpo = `<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom"><title>Varal do Caramujo</title><link href="${base}/varal/"/><link rel="self" href="${base}/varal/feed/"/><id>${base}/varal/</id><updated>${results[0]?.publicado_em ?? new Date().toISOString()}</updated>\n${entradas}\n</feed>`;
  return new Response(corpo, { headers: { "content-type": "application/atom+xml; charset=utf-8", "cache-control": "public, max-age=600" } });
});

// Curadoria (administradores)

function exigirAdmin(c: C): Response | null {
  const u = c.get("usuario");
  if (!u) return c.redirect("/entrar/");
  if (!u.admin) return pagina(c, "Sem acesso", html`<h1>Sem acesso</h1><p>Esta página é só da equipe.</p>`, 403, true);
  return null;
}

rotasDoVaral.get("/curadoria", async (c) => {
  const bloqueio = exigirAdmin(c);
  if (bloqueio) return bloqueio;
  const semana = semanaIso();
  const umaSemanaAtras = new Date(Date.now() - 7 * 86400 * 1000).toISOString();
  const umMesAtras = new Date(Date.now() - 30 * 86400 * 1000).toISOString();
  const { results: candidatos } = await c.env.BANCO.prepare(
    `SELECT t.id, t.titulo, t.slug, t.resumo, t.publicado_em, b.titulo AS blog_titulo, b.subdominio
       FROM textos t JOIN blogs b ON b.id = t.blog_id JOIN usuarios u ON u.id = b.usuario_id
      WHERE t.situacao = 'publicado' AND t.tipo = 'texto' AND t.pode_ir_ao_varal = 1 AND b.pode_ir_ao_varal = 1 AND b.suspenso_em IS NULL
        AND u.email_confirmado_em IS NOT NULL AND b.criado_em <= ? AND t.publicado_em >= ? AND t.publicado_em <= ?
        AND length(t.corpo_md) >= 400 AND t.id NOT IN (SELECT texto_id FROM varal)
      ORDER BY t.publicado_em DESC LIMIT 100`,
  )
    .bind(umaSemanaAtras, umMesAtras, agoraIso())
    .all<{ id: number; titulo: string; slug: string; resumo: string; publicado_em: string; blog_titulo: string; subdominio: string }>();
  const { results: pendurados } = await c.env.BANCO.prepare(`${CONSULTA_ITENS} AND v.semana = ? ORDER BY v.escolhido_em DESC`)
    .bind(semana)
    .all<ItemVaral>();
  return pagina(
    c,
    "Curadoria do Varal | Caramujo",
    html`<h1>Curadoria do Varal</h1>
<p>Semana de ${rotuloDaSemana(semana)}. Candidatos: textos publicados no último mês, de blogs com mais de uma semana e e-mail confirmado, com pelo menos 400 caracteres.</p>
<h2>Pendurados nesta semana</h2>
${pendurados.length
      ? html`<ul class="lista-simples">${pendurados.map(
          (p) => html`<li><span><a href="${origemDoSubdominio(c.env, p.subdominio)}/${p.slug}/">${p.titulo}</a> <span class="situacao">${p.blog_titulo}</span></span>
<form method="post" action="/varal/curadoria/retirar"><input type="hidden" name="texto" value="${p.texto_id}"><button class="botao botao--claro" type="submit">Retirar</button></form></li>`,
        )}</ul>`
      : html`<p>Nenhum ainda.</p>`}
<h2>Candidatos</h2>
${candidatos.length
      ? html`<ul class="lista-simples">${candidatos.map(
          (t) => html`<li style="display:block"><p style="margin:0"><a href="${origemDoSubdominio(c.env, t.subdominio)}/${t.slug}/">${t.titulo}</a> <span class="situacao">${t.blog_titulo}</span></p>
<p class="situacao" style="margin:.2em 0">${t.resumo}</p>
<form class="form" method="post" action="/varal/curadoria/pendurar"><input type="hidden" name="texto" value="${t.id}">
<label for="nota-${t.id}" class="oculto">Nota opcional</label><input id="nota-${t.id}" type="text" name="nota" maxlength="240" placeholder="Nota opcional (aparece no lugar do resumo)">
<button class="botao" type="submit">Pendurar</button></form></li>`,
        )}</ul>`
      : html`<p>Sem candidatos agora.</p>`}`,
    200,
    true,
  );
});

rotasDoVaral.post("/curadoria/pendurar", async (c) => {
  const bloqueio = exigirAdmin(c);
  if (bloqueio) return bloqueio;
  const form = await c.req.formData();
  await c.env.BANCO.prepare("INSERT OR IGNORE INTO varal (texto_id, semana, nota) VALUES (?, ?, ?)")
    .bind(Number(form.get("texto")), semanaIso(), String(form.get("nota") ?? "").slice(0, 240))
    .run();
  return c.redirect("/varal/curadoria/", 303);
});

rotasDoVaral.post("/curadoria/retirar", async (c) => {
  const bloqueio = exigirAdmin(c);
  if (bloqueio) return bloqueio;
  const form = await c.req.formData();
  await c.env.BANCO.prepare("DELETE FROM varal WHERE texto_id = ?").bind(Number(form.get("texto"))).run();
  return c.redirect("/varal/curadoria/", 303);
});
