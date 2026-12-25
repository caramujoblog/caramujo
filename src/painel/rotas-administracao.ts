// Escrivaninha: contas criadas, denúncias, suspensão e e-mails barrados (só a administração).

import { origemDoSubdominio } from "../lib/enderecos";
import { confiavel, html } from "../lib/html";
import { MOTIVOS_DE_DENUNCIA } from "../blog/paginas";
import { agoraIso, dataPorExtenso, emailNormalizado, quantosMostrar } from "../lib/texto-util";
import { rotasDaEscrivaninha, eu, pagina, POR_VEZ } from "./comum";

// Contas criadas (só a conta administradora): quem se cadastrou, quando, plano e blogs.

rotasDaEscrivaninha.get("/contas", async (c) => {
  const u = eu(c);
  if (!u.admin) return pagina(c, "Sem acesso", html`<h1>Sem acesso</h1><p>Esta página é só da administração do Caramujo.</p>`, undefined, 403);
  const agora = agoraIso();
  const aba = c.req.query("aba") === "suspensas" ? "suspensas" : "ativas";
  // Conta suspensa: não é da administração, tem blog e todos os blogs dela estão suspensos. Fica numa aba à parte.
  const SUSPENSA = `u.admin = 0 AND EXISTS (SELECT 1 FROM blogs b WHERE b.usuario_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM blogs b WHERE b.usuario_id = u.id AND b.suspenso_em IS NULL)`;
  const NA_CONCHA = `a.plano = 'casa' AND (a.situacao <> 'cancelada' OR (a.valido_ate IS NOT NULL AND a.valido_ate > ?))`;
  const [resumo, abas, totalDenuncias] = await Promise.all([
    c.env.BANCO.prepare(
      `SELECT COUNT(*) AS contas, COUNT(u.email_confirmado_em) AS confirmadas,
              SUM(CASE WHEN u.admin = 0 AND ${NA_CONCHA} THEN 1 ELSE 0 END) AS concha,
              (SELECT COUNT(*) FROM blogs) AS blogs,
              (SELECT COUNT(*) FROM blogs b WHERE EXISTS (SELECT 1 FROM textos t WHERE t.blog_id = b.id AND t.tipo = 'texto' AND t.situacao = 'publicado' AND t.visivel_em IS NOT NULL)) AS com_texto
         FROM usuarios u LEFT JOIN assinaturas a ON a.usuario_id = u.id`,
    )
      .bind(agora)
      .first<{ contas: number; confirmadas: number; concha: number | null; blogs: number; com_texto: number }>(),
    c.env.BANCO.prepare(`SELECT SUM(CASE WHEN ${SUSPENSA} THEN 1 ELSE 0 END) AS suspensas, COUNT(*) AS todas FROM usuarios u`).first<{ suspensas: number | null; todas: number }>(),
    c.env.BANCO.prepare("SELECT COUNT(*) AS n FROM denuncias WHERE resolvida_em IS NULL").first<{ n: number }>(),
  ]);
  const suspensas = abas?.suspensas ?? 0;
  const ativas = (abas?.todas ?? 0) - suspensas;
  const totalNaAba = aba === "suspensas" ? suspensas : ativas;
  const mostrar = quantosMostrar(c.req.query("mostrar"), POR_VEZ, totalNaAba);
  const nDenuncias = totalDenuncias?.n ?? 0;
  const mostrarDenuncias = quantosMostrar(c.req.query("denuncias"), POR_VEZ, nDenuncias);
  const [{ results: contas }, { results: denuncias }] = await Promise.all([
    c.env.BANCO.prepare(
      `SELECT u.id, u.email, u.criado_em, u.email_confirmado_em, u.admin, a.periodo,
              CASE WHEN ${NA_CONCHA} THEN 1 ELSE 0 END AS concha,
              EXISTS (SELECT 1 FROM emails_barrados e WHERE e.usuario_id = u.id) AS barrado
         FROM usuarios u LEFT JOIN assinaturas a ON a.usuario_id = u.id
        WHERE ${aba === "suspensas" ? "" : "NOT "}(${SUSPENSA})
        ORDER BY u.criado_em DESC LIMIT ?`,
    )
      .bind(agora, mostrar)
      .all<{ id: number; email: string; criado_em: string; email_confirmado_em: string | null; admin: number; periodo: string | null; concha: number; barrado: number }>(),
    c.env.BANCO.prepare(
      `SELECT d.id, d.endereco, d.motivo, d.detalhe, d.contato, d.criado_em, b.id AS blog_id, b.subdominio, b.suspenso_em
         FROM denuncias d JOIN blogs b ON b.id = d.blog_id
        WHERE d.resolvida_em IS NULL ORDER BY d.criado_em DESC LIMIT ?`,
    )
      .bind(mostrarDenuncias)
      .all<{ id: number; endereco: string; motivo: string; detalhe: string; contato: string; criado_em: string; blog_id: number; subdominio: string; suspenso_em: string | null }>(),
  ]);
  const { results: blogs } = contas.length
    ? await c.env.BANCO.prepare(
        `SELECT b.id, b.usuario_id, b.subdominio, b.suspenso_em,
                (SELECT COUNT(*) FROM textos t WHERE t.blog_id = b.id AND t.tipo = 'texto' AND t.situacao = 'publicado' AND t.visivel_em IS NOT NULL) AS textos
           FROM blogs b WHERE b.usuario_id IN (${contas.map(() => "?").join(",")}) ORDER BY b.criado_em`,
      )
        .bind(...contas.map((k) => k.id))
        .all<{ id: number; usuario_id: number; subdominio: string; suspenso_em: string | null; textos: number }>()
    : { results: [] };
  const blogsDe = new Map<number, typeof blogs>();
  for (const b of blogs) blogsDe.set(b.usuario_id, [...(blogsDe.get(b.usuario_id) ?? []), b]);
  const botaoBlog = (id: number, suspenso: string | null) =>
    html`<form method="post" action="/escrivaninha/contas/blog/${String(id)}/${suspenso ? "reativar" : "suspender"}" style="display:inline"><input type="hidden" name="aba" value="${aba}"><button class="botao botao--claro" type="submit">${suspenso ? "reativar" : "suspender"}</button></form>`;
  const maisContas = Math.min(mostrar + POR_VEZ, totalNaAba);
  return pagina(
    c,
    "Contas criadas",
    html`<h1>Contas criadas</h1>
<p>${resumo?.contas ?? 0} contas, ${resumo?.confirmadas ?? 0} com e-mail confirmado e ${resumo?.concha ?? 0} na Concha. ${resumo?.blogs ?? 0} blogs, dos quais ${resumo?.com_texto ?? 0} já publicaram algum texto.</p>
<h2>Denúncias abertas</h2>
${denuncias.length
      ? html`<ul class="itens">${denuncias.map(
          (d, k) => html`<li id="denuncia-${k + 1}" class="quebra">${MOTIVOS_DE_DENUNCIA[d.motivo]?.[0] ?? d.motivo}: <a href="${origemDoSubdominio(c.env, d.subdominio)}/">${d.subdominio}</a>
<span class="situacao">${dataPorExtenso(d.criado_em, "pt-BR")}${d.suspenso_em ? " · blog já suspenso" : ""}</span>
${d.endereco ? html`${/^https?:\/\//i.test(d.endereco) ? html`<a href="${d.endereco}" rel="nofollow noopener">${d.endereco}</a>` : d.endereco}<br>` : ""}
${d.detalhe ? html`${d.detalhe}<br>` : ""}
${d.contato ? html`<span class="situacao">Contato: ${d.contato}</span>` : ""}
<span class="botoes">${botaoBlog(d.blog_id, d.suspenso_em)} <form method="post" action="/escrivaninha/contas/denuncia/${String(d.id)}/resolver" style="display:inline"><button class="botao botao--claro" type="submit">marcar como resolvida</button></form></span></li>`,
        )}</ul>
${nDenuncias > denuncias.length ? html`<p class="mais"><a href="?aba=${aba}&amp;denuncias=${String(Math.min(mostrarDenuncias + POR_VEZ, nDenuncias))}#denuncia-${String(denuncias.length + 1)}">Ver mais</a><span>${denuncias.length} de ${nDenuncias}</span></p>` : ""}`
      : html`<p>Nenhuma denúncia aberta.</p>`}
<h2 id="contas">Contas</h2>
<nav aria-label="Contas" class="nav nav--secao" style="margin-top:0"><a href="/escrivaninha/contas/?aba=ativas#contas"${aba === "ativas" ? confiavel(' aria-current="page"') : ""}>Ativas (${ativas})</a><a href="/escrivaninha/contas/?aba=suspensas#contas"${aba === "suspensas" ? confiavel(' aria-current="page"') : ""}>Suspensas (${suspensas})</a></nav>
${contas.length
      ? html`<table class="comparacao">
<thead><tr><th scope="col">Criada em</th><th scope="col">E-mail</th><th scope="col">Plano</th><th scope="col">Blogs</th></tr></thead>
<tbody>${contas.map(
      (k, i) => html`<tr id="conta-${i + 1}">
<td data-rotulo="Criada em">${dataPorExtenso(k.criado_em, "pt-BR")}</td>
<td data-rotulo="E-mail">${k.email}${k.email_confirmado_em ? "" : html` <span class="situacao">(não confirmado)</span>`}${k.barrado ? html` <span class="situacao">(e-mail barrado)</span>` : ""}${aba === "suspensas" ? html`<br><form method="post" action="/escrivaninha/contas/conta/${String(k.id)}/${k.barrado ? "liberar" : "barrar"}" style="display:inline"><button class="botao botao--claro" type="submit">${k.barrado ? "liberar o e-mail" : "barrar o e-mail"}</button></form>` : ""}</td>
<td data-rotulo="Plano">${k.admin ? "administração" : k.concha ? `Concha${k.periodo ? `, ${k.periodo}` : ""}` : "Grátis"}</td>
<td data-rotulo="Blogs">${(blogsDe.get(k.id) ?? []).map(
        (b) => html`<a href="${origemDoSubdominio(c.env, b.subdominio)}/">${b.subdominio}</a> <span class="situacao">(${b.textos} ${b.textos === 1 ? "texto" : "textos"}${b.suspenso_em ? ", suspenso" : ""})</span> ${k.admin ? "" : botaoBlog(b.id, b.suspenso_em)}<br>`,
      )}</td>
</tr>`,
    )}</tbody>
</table>
${totalNaAba > contas.length ? html`<p class="mais" style="margin-top:1rem"><a href="?aba=${aba}&amp;mostrar=${String(maisContas)}#conta-${String(contas.length + 1)}">Ver mais contas</a><span>${contas.length} de ${totalNaAba}</span></p>` : ""}`
      : html`<p>${aba === "suspensas" ? "Nenhuma conta suspensa." : "Nenhuma conta ativa."}</p>`}`,
  );
});

rotasDaEscrivaninha.post("/contas/blog/:id/:acao{suspender|reativar}", async (c) => {
  if (!eu(c).admin) return c.text("Sem acesso", 403);
  const id = Number(c.req.param("id"));
  const suspender = c.req.param("acao") === "suspender";
  await c.env.BANCO.prepare("UPDATE blogs SET suspenso_em = ?, versao_cache = versao_cache + 1 WHERE id = ?")
    .bind(suspender ? agoraIso() : null, id)
    .run();
  const aba = (await c.req.formData()).get("aba") === "suspensas" ? "suspensas" : "ativas";
  return c.redirect(`/escrivaninha/contas/?aba=${aba}#contas`, 303);
});

// Barrar o e-mail: a conta fica onde está, com os blogs suspensos, e o endereço não cria conta nova.
rotasDaEscrivaninha.post("/contas/conta/:id/:acao{barrar|liberar}", async (c) => {
  if (!eu(c).admin) return c.text("Sem acesso", 403);
  const id = Number(c.req.param("id"));
  const conta = await c.env.BANCO.prepare("SELECT email, admin FROM usuarios WHERE id = ?").bind(id).first<{ email: string; admin: number }>();
  if (conta && !conta.admin) {
    if (c.req.param("acao") === "barrar") {
      await c.env.BANCO.prepare("INSERT INTO emails_barrados (email, usuario_id) VALUES (?, ?) ON CONFLICT (email) DO UPDATE SET usuario_id = excluded.usuario_id")
        .bind(emailNormalizado(conta.email), id)
        .run();
    } else {
      await c.env.BANCO.prepare("DELETE FROM emails_barrados WHERE usuario_id = ? OR email = ?").bind(id, emailNormalizado(conta.email)).run();
    }
  }
  return c.redirect("/escrivaninha/contas/?aba=suspensas#contas", 303);
});

rotasDaEscrivaninha.post("/contas/denuncia/:id/resolver", async (c) => {
  if (!eu(c).admin) return c.text("Sem acesso", 403);
  await c.env.BANCO.prepare("UPDATE denuncias SET resolvida_em = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?")
    .bind(Number(c.req.param("id")))
    .run();
  return c.redirect("/escrivaninha/contas/", 303);
});
