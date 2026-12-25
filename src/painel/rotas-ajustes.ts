// Escrivaninha: ajustes do blog, Estante, Visitas, Cartas e domínio próprio.

import { origemDoBlog } from "../lib/enderecos";
import { apagarArquivos } from "../lib/armazem";
import { confiavel, html } from "../lib/html";
import { recursosDoUsuario } from "../lib/planos";
import { quantosMostrar } from "../lib/texto-util";
import { LIMITE_CSS, modeloCss, TEMAS } from "../temas/temas";
import { adicionarDominio, alvoCname, dominioDoBlog, dominiosLigados, removerDominio, verificarDominio } from "./dominios";
import { registrarSinaisDeCss, sinaisDeCss } from "./sinais-de-css";
import { trocarVersaoDoBlog } from "./publicacao";
import { cssIgnorado, rotasDaEscrivaninha, pagina, blogDoAutor, semBlog, menuDoBlog, POR_VEZ } from "./comum";

// Ajustes do blog

rotasDaEscrivaninha.get("/b/:id/ajustes", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const recursos = await recursosDoUsuario(c.env, blog.usuario_id);
  const marcado = (v: number) => (v ? confiavel(" checked") : "");
  return pagina(
    c,
    `Ajustes de ${blog.titulo}`,
    html`<h1>Ajustes</h1>
${menuDoBlog(blog, "ajustes/")}
${c.req.query("salvo") ? html`<p class="ok" role="status">Ajustes salvos.</p>` : ""}
<form class="form" method="post" action="/escrivaninha/b/${blog.id}/ajustes/">
<p><label for="titulo">Nome do blog</label><input id="titulo" name="titulo" required maxlength="120" value="${blog.titulo}"></p>
<p><label for="apresentacao">Apresentação (uma linha, embaixo do nome)</label><input id="apresentacao" name="apresentacao" maxlength="200" value="${blog.apresentacao}"></p>
<p><label for="cidade">Cidade (aparece na data dos textos, como numa carta)</label><input id="cidade" name="cidade" maxlength="60" value="${blog.cidade}"></p>
<p><label for="idioma">Idioma do blog</label><select id="idioma" name="idioma"><option value="pt-BR"${blog.idioma === "pt-BR" ? confiavel(" selected") : ""}>português</option><option value="en"${blog.idioma === "en" ? confiavel(" selected") : ""}>inglês</option></select></p>
<fieldset><legend>Tema</legend>
${TEMAS.map((t) => {
      const bloqueado = t.exclusivo && !recursos.temasExtras;
      return html`<label class="tema"><input type="radio" name="tema" value="${t.id}"${blog.tema === t.id ? confiavel(" checked") : ""}${bloqueado ? confiavel(" disabled") : ""}><span>${t.nome["pt-BR"]}${bloqueado ? html` <span class="situacao">(Concha)</span>` : ""}<small>${t.descricao["pt-BR"]}</small></span></label>`;
    })}</fieldset>
<fieldset><legend>Apoie quem escreve (opcional, em qualquer plano)</legend>
<p><label for="apoio_pix">Sua chave Pix</label><input id="apoio_pix" name="apoio_pix" maxlength="80" value="${blog.apoio_pix}" aria-describedby="apoio-ajuda"></p>
<p><label for="apoio_link">Ou um link de apoio (Apoia.se, Catarse, Ko-fi...)</label><input id="apoio_link" name="apoio_link" type="url" maxlength="300" value="${blog.apoio_link}" placeholder="https://"></p>
<p class="ajuda" id="apoio-ajuda">Aparece no rodapé do blog. O dinheiro vai direto para você; o Caramujo não toca nele. Use a <strong>chave aleatória</strong> do seu banco: chave de CPF ou telefone fica visível para qualquer leitor.</p>
</fieldset>
<p><label><input type="checkbox" name="bloquear_ia" value="1"${marcado(blog.bloquear_robos_ia)}> Pedir aos robôs de IA que não leiam o blog (robots.txt)</label></p>
<p><label><input type="checkbox" name="varal" value="1"${marcado(blog.pode_ir_ao_varal)}> Este blog pode aparecer na lista de blogs e no Varal</label></p>
${recursos.removerAssinatura
      ? html`<p><label><input type="checkbox" name="assinatura" value="1"${marcado(blog.assinatura_visivel)}> Mostrar "Escrito no Caramujo" no rodapé</label></p>`
      : html`<p class="nota">Tirar "Escrito no Caramujo" do rodapé faz parte da <a href="/escrivaninha/plano/">Concha</a>.</p>`}
${recursos.cssProprio
      ? html`<p><label for="css">CSS próprio</label><textarea id="css" name="css" maxlength="${LIMITE_CSS}" spellcheck="false" aria-describedby="css-ajuda">${blog.css_proprio}</textarea><span class="ajuda" id="css-ajuda">Entra depois do tema e muda qualquer parte da aparência. O texto e a ordem da página continuam os mesmos. Imagens só em data:image ou enviadas ao Caramujo (/i/...); endereços de outros sites e @import ficam de fora. O rodapé com "Escrito no Caramujo" e "Denunciar este blog" não muda com o CSS.</span></p>
${cssIgnorado(blog.css_proprio)}
<details><summary>Modelo para começar</summary><p class="nota">Copie para o campo acima e mude o que quiser. As cores são as do tema escolhido.</p><pre><code>${modeloCss(blog.tema)}</code></pre></details>`
      : ""}
<div class="salvar"><button class="botao" type="submit">Salvar ajustes</button><a class="situacao" href="${await origemDoBlog(c.env, blog)}/">Ver o blog</a></div>
</form>
<form class="form" method="post" action="/escrivaninha/b/${blog.id}/apagar" style="margin-top:3em">
<h2 class="menor">Apagar o blog</h2>
<p class="nota">Apagar o blog tira do ar todos os textos e imagens dele. Não dá para desfazer. Baixe uma cópia antes em <a href="/escrivaninha/conta/">Dados e exportação</a>.</p>
<p><label for="confirmar-blog">Para confirmar, digite o endereço do blog (${blog.subdominio})</label><input id="confirmar-blog" name="confirmar" required></p>
<button class="botao botao--claro" type="submit">Apagar este blog</button>
</form>`,
  );
});

rotasDaEscrivaninha.post("/b/:id/ajustes", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const recursos = await recursosDoUsuario(c.env, blog.usuario_id);
  const form = await c.req.formData();
  const escolhido = TEMAS.find((t) => t.id === form.get("tema"));
  const tema = escolhido && (!escolhido.exclusivo || recursos.temasExtras) ? escolhido.id : blog.tema;
  await c.env.BANCO.prepare(
    `UPDATE blogs SET titulo = ?, apresentacao = ?, cidade = ?, idioma = ?, tema = ?, bloquear_robos_ia = ?, pode_ir_ao_varal = ?,
       assinatura_visivel = ?, css_proprio = ?, apoio_pix = ?, apoio_link = ?, versao_cache = versao_cache + 1 WHERE id = ?`,
  )
    .bind(
      String(form.get("titulo") ?? blog.titulo).trim().slice(0, 120) || blog.titulo,
      String(form.get("apresentacao") ?? "").trim().slice(0, 200),
      String(form.get("cidade") ?? "").trim().slice(0, 60),
      form.get("idioma") === "en" ? "en" : "pt-BR",
      tema,
      form.get("bloquear_ia") === "1" ? 1 : 0,
      form.get("varal") === "1" ? 1 : 0,
      recursos.removerAssinatura ? (form.get("assinatura") === "1" ? 1 : 0) : 1,
      // Guarda o texto como o autor escreveu (com comentários e formatação); a limpeza roda ao montar a página.
      recursos.cssProprio ? String(form.get("css") ?? "").slice(0, LIMITE_CSS) : blog.css_proprio,
      String(form.get("apoio_pix") ?? "").trim().replace(/[<>"]/g, "").slice(0, 80),
      urlValida(String(form.get("apoio_link") ?? "")) ?? "",
      blog.id,
    )
    .run();
  const css = String(form.get("css") ?? "");
  if (recursos.cssProprio && css !== blog.css_proprio) await registrarSinaisDeCss(c.env, blog, sinaisDeCss(css));
  return c.redirect(`/escrivaninha/b/${blog.id}/ajustes/?salvo=1`, 303);
});

rotasDaEscrivaninha.post("/b/:id/apagar", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const form = await c.req.formData();
  if (String(form.get("confirmar") ?? "").trim() !== blog.subdominio) {
    return pagina(c, "Apagar blog", html`<h1>Nada foi apagado</h1><p>O endereço digitado não confere. <a href="/escrivaninha/b/${blog.id}/ajustes/">Voltar</a></p>`, undefined, 400);
  }
  await removerDominio(c.env, blog);
  const { results } = await c.env.BANCO.prepare("SELECT chave FROM imagens WHERE blog_id = ?").bind(blog.id).all<{ chave: string }>();
  await apagarArquivos(c.env, results.map((r) => r.chave));
  await c.env.BANCO.prepare("DELETE FROM blogs WHERE id = ?").bind(blog.id).run();
  return c.redirect("/escrivaninha/", 303);
});

// Estante

function urlValida(entrada: string): string | null {
  try {
    const url = new URL(entrada.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

rotasDaEscrivaninha.get("/b/:id/estante", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const total = (await c.env.BANCO.prepare("SELECT COUNT(*) AS n FROM estante WHERE blog_id = ?").bind(blog.id).first<{ n: number }>())?.n ?? 0;
  const mostrar = quantosMostrar(c.req.query("mostrar"), POR_VEZ, total);
  const { results } = await c.env.BANCO.prepare("SELECT * FROM estante WHERE blog_id = ? ORDER BY ordem, id LIMIT ?")
    .bind(blog.id, mostrar)
    .all<{ id: number; titulo: string; url: string; descricao: string }>();
  return pagina(
    c,
    "Estante",
    html`<h1>Estante</h1>
${menuDoBlog(blog, "estante/")}
<p>Blogs que você lê e recomenda. Aparecem no rodapé do seu blog e ajudam outras pessoas a achar quem escreve.</p>
${results.length
      ? html`<ul class="lista-simples">${results.map(
          (e, k) => html`<li id="mais-${k + 1}"><span class="quebra"><a href="${e.url}">${e.titulo}</a>${e.descricao ? html`, ${e.descricao}` : ""}</span>
<form method="post" action="/escrivaninha/b/${blog.id}/estante/${e.id}/apagar"><button class="botao botao--claro" type="submit">Tirar</button></form></li>`,
        )}</ul>
${total > results.length ? html`<p class="mais"><a href="?mostrar=${String(Math.min(mostrar + POR_VEZ, total))}#mais-${String(results.length + 1)}">Ver mais</a><span>${results.length} de ${total}</span></p>` : ""}`
      : ""}
<form class="form" method="post" action="/escrivaninha/b/${blog.id}/estante/">
<p><label for="titulo">Nome do blog</label><input id="titulo" name="titulo" required maxlength="80"></p>
<p><label for="url">Endereço</label><input id="url" name="url" type="url" required maxlength="300" placeholder="https://"></p>
<p><label for="descricao">Uma linha sobre ele (opcional)</label><input id="descricao" name="descricao" maxlength="120"></p>
<p><button class="botao" type="submit">Pôr na Estante</button></p>
</form>`,
  );
});

rotasDaEscrivaninha.post("/b/:id/estante", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const form = await c.req.formData();
  const url = urlValida(String(form.get("url") ?? ""));
  const titulo = String(form.get("titulo") ?? "").trim().slice(0, 80);
  const total = await c.env.BANCO.prepare("SELECT COUNT(*) AS n FROM estante WHERE blog_id = ?").bind(blog.id).first<{ n: number }>();
  if (url && titulo && (total?.n ?? 0) < 30) {
    await c.env.BANCO.prepare("INSERT INTO estante (blog_id, titulo, url, descricao, ordem) VALUES (?, ?, ?, ?, ?)")
      .bind(blog.id, titulo, url, String(form.get("descricao") ?? "").trim().slice(0, 120), (total?.n ?? 0) + 1)
      .run();
    await trocarVersaoDoBlog(c.env, blog.id);
  }
  return c.redirect(`/escrivaninha/b/${blog.id}/estante/`, 303);
});

rotasDaEscrivaninha.post("/b/:id/estante/:eid/apagar", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  await c.env.BANCO.prepare("DELETE FROM estante WHERE id = ? AND blog_id = ?").bind(Number(c.req.param("eid")), blog.id).run();
  await trocarVersaoDoBlog(c.env, blog.id);
  return c.redirect(`/escrivaninha/b/${blog.id}/estante/`, 303);
});

// Visitas

rotasDaEscrivaninha.get("/b/:id/visitas", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const recursos = await recursosDoUsuario(c.env, blog.usuario_id);
  const dias = Math.min(Number(c.req.query("dias") ?? 30) || 30, recursos.estatisticasDias ?? 3650);
  const desde = new Date(Date.now() - dias * 86400 * 1000).toISOString().slice(0, 10);
  const consulta = (coluna: string) =>
    c.env.BANCO.prepare(
      `SELECT ${coluna} AS chave, SUM(visitas) AS visitas, SUM(unicos) AS unicos FROM visitas_dia WHERE blog_id = ? AND dia >= ? GROUP BY ${coluna} ORDER BY visitas DESC LIMIT 15`,
    )
      .bind(blog.id, desde)
      .all<{ chave: string; visitas: number; unicos: number }>();
  const [porCaminho, porOrigem, porPais, porAparelho, total, sublinhados] = await Promise.all([
    consulta("caminho"),
    consulta("origem"),
    consulta("pais"),
    consulta("aparelho"),
    c.env.BANCO.prepare("SELECT COALESCE(SUM(visitas),0) AS visitas, COALESCE(SUM(unicos),0) AS unicos FROM visitas_dia WHERE blog_id = ? AND dia >= ?")
      .bind(blog.id, desde)
      .first<{ visitas: number; unicos: number }>(),
    c.env.BANCO.prepare(
      "SELECT t.titulo, COUNT(*) AS n FROM sublinhados s JOIN textos t ON t.id = s.texto_id WHERE t.blog_id = ? GROUP BY t.id ORDER BY n DESC LIMIT 10",
    )
      .bind(blog.id)
      .all<{ titulo: string; n: number }>(),
  ]);
  const tabela = (titulo: string, linhas: { chave: string; visitas: number; unicos: number }[], vazio: string) =>
    html`<h2>${titulo}</h2>${linhas.length
      ? html`<table class="numeros"><thead><tr><th scope="col">${titulo}</th><th scope="col">Visitas</th><th scope="col">Pessoas</th></tr></thead><tbody>${linhas.map(
          (l) => html`<tr><td>${l.chave || vazio}</td><td>${l.visitas}</td><td>${l.unicos}</td></tr>`,
        )}</tbody></table>`
      : html`<p>Sem dados.</p>`}`;
  return pagina(
    c,
    "Visitas",
    html`<h1>Visitas</h1>
${menuDoBlog(blog, "visitas/")}
<p>Últimos ${dias} dias: ${total?.visitas ?? 0} visitas de cerca de ${total?.unicos ?? 0} pessoas por dia somadas. Contadas sem cookies; robôs ficam de fora.</p>
${recursos.estatisticasDias === null ? html`<p><a href="?dias=7">7 dias</a> · <a href="?dias=30">30 dias</a> · <a href="?dias=365">1 ano</a></p>` : ""}
${tabela("Páginas", porCaminho.results, "/")}
${tabela("Origem", porOrigem.results, "direto ou desconhecida")}
${tabela("País", porPais.results, "desconhecido")}
${tabela("Aparelho", porAparelho.results, "desconhecido")}
<h2>Sublinhados</h2>
<p class="nota">Só você vê estes números.</p>
${sublinhados.results.length ? html`<ul>${sublinhados.results.map((s) => html`<li>${s.titulo}: ${s.n}</li>`)}</ul>` : html`<p>Nenhum ainda.</p>`}`,
  );
});


// Cartas (assinantes)

rotasDaEscrivaninha.get("/b/:id/cartas", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const recursos = await recursosDoUsuario(c.env, blog.usuario_id);
  const contagem = await c.env.BANCO.prepare(
    "SELECT SUM(situacao = 'ativo') AS ativos, SUM(situacao = 'pendente') AS pendentes FROM assinantes WHERE blog_id = ?",
  )
    .bind(blog.id)
    .first<{ ativos: number | null; pendentes: number | null }>();
  return pagina(
    c,
    "Cartas",
    html`<h1>Cartas</h1>
${menuDoBlog(blog, "cartas/")}
${recursos.assinantesCartas
      ? html`<p>Cada texto novo publicado segue por e-mail para quem assinou. Assinantes ativos: ${contagem?.ativos ?? 0} de até ${recursos.assinantesCartas}. Esperando confirmação: ${contagem?.pendentes ?? 0}.</p>
<p><a href="/escrivaninha/b/${blog.id}/cartas.csv">Baixar a lista (CSV)</a></p>`
      : html`<p>As Cartas mandam cada texto novo por e-mail para os leitores que assinarem. Fazem parte da <a href="/escrivaninha/plano/">Concha</a>.</p>`}`,
  );
});

rotasDaEscrivaninha.get("/b/:id/cartas.csv", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const { results } = await c.env.BANCO.prepare("SELECT email, situacao, criado_em FROM assinantes WHERE blog_id = ? ORDER BY id")
    .bind(blog.id)
    .all<{ email: string; situacao: string; criado_em: string }>();
  return new Response("email,situacao,criado_em\n" + results.map((a) => `${a.email},${a.situacao},${a.criado_em}`).join("\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="cartas-${blog.subdominio}.csv"` },
  });
});

// Domínio próprio

rotasDaEscrivaninha.get("/b/:id/dominio", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const recursos = await recursosDoUsuario(c.env, blog.usuario_id);
  const dominio = await dominioDoBlog(c.env, blog.id);
  const erro = c.req.query("erro");
  const detalhe: Record<string, string> = {
    dns: "O registro CNAME ainda não aponta para o Caramujo. Mudanças de DNS podem levar algumas horas.",
    certificado: "O DNS já está certo. O certificado HTTPS está sendo emitido; volte em alguns minutos.",
  };
  return pagina(
    c,
    "Domínio",
    html`<h1>Domínio próprio</h1>
${menuDoBlog(blog, "dominio/")}
${!recursos.dominioProprio
      ? html`<p>Use um endereço seu, como cadernodamarta.com.br, no lugar de ${blog.subdominio}.${c.env.DOMINIO_PRINCIPAL}. Faz parte da <a href="/escrivaninha/plano/">Concha</a>.</p>`
      : !dominiosLigados(c.env) && !dominio
        ? html`<p>A ligação de domínios próprios ainda está sendo preparada. Assim que estiver pronta, ela aparece aqui e avisamos por e-mail. Dúvidas: ajuda@${c.env.DOMINIO_PRINCIPAL}.</p>`
      : dominio
        ? html`<p>Domínio: <strong>${dominio.hostname}</strong>. Situação: ${dominio.situacao === "ativo" ? "funcionando, com HTTPS" : dominio.situacao === "erro" ? "com erro" : "esperando configuração"}.</p>
${dominio.situacao !== "ativo"
            ? html`<p>No site onde você comprou o domínio, crie este registro:</p>
<table><thead><tr><th scope="col">Tipo</th><th scope="col">Nome</th><th scope="col">Valor</th></tr></thead>
<tbody><tr><td>CNAME</td><td>${dominio.hostname}</td><td>${alvoCname(c.env)}</td></tr></tbody></table>
<p class="nota">Alguns registradores pedem só a primeira parte do nome (por exemplo, "www"). Para o domínio sem "www", procure a opção ALIAS ou ANAME.</p>
${dominio.detalhe && detalhe[dominio.detalhe] ? html`<p class="erro">${detalhe[dominio.detalhe]}</p>` : ""}
<form method="post" action="/escrivaninha/b/${blog.id}/dominio/verificar"><button class="botao" type="submit">Verificar</button></form>`
            : ""}
<form method="post" action="/escrivaninha/b/${blog.id}/dominio/remover" style="margin-top:2em"><button class="botao botao--claro" type="submit">Deixar de usar este domínio</button></form>`
        : html`${erro ? html`<p class="erro" role="alert">${erro === "ocupado" ? "Esse domínio já está ligado a outro blog." : erro === "desligado" ? "A ligação de domínios ainda está sendo preparada." : "Esse endereço não parece um domínio válido."}</p>` : ""}
<form class="form" method="post" action="/escrivaninha/b/${blog.id}/dominio/">
<p><label for="dominio">Seu domínio</label><input id="dominio" name="dominio" required maxlength="253" placeholder="cadernodamarta.com.br"></p>
<p><button class="botao" type="submit">Continuar</button></p>
</form>`}`,
  );
});

rotasDaEscrivaninha.post("/b/:id/dominio", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  if (!(await recursosDoUsuario(c.env, blog.usuario_id)).dominioProprio) return c.redirect("/escrivaninha/plano/", 303);
  const form = await c.req.formData();
  const r = await adicionarDominio(c.env, blog, String(form.get("dominio") ?? ""));
  return c.redirect(`/escrivaninha/b/${blog.id}/dominio/${r === "ok" ? "" : `?erro=${r}`}`, 303);
});

rotasDaEscrivaninha.post("/b/:id/dominio/verificar", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  await verificarDominio(c.env, blog);
  return c.redirect(`/escrivaninha/b/${blog.id}/dominio/`, 303);
});

rotasDaEscrivaninha.post("/b/:id/dominio/remover", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  await removerDominio(c.env, blog);
  return c.redirect(`/escrivaninha/b/${blog.id}/dominio/`, 303);
});
