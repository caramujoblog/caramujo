// Escrivaninha: início, novo blog e a conta (dados, exportar e apagar).

import { enviarLinkDeConfirmacao, apagarConta } from "../contas/servico";
import { origemDoBlog } from "../lib/enderecos";
import { html } from "../lib/html";
import { planoDoUsuario, RECURSOS, recursosDoUsuario } from "../lib/planos";
import { fecharTodasAsSessoes } from "../lib/sessao";
import { dataPorExtenso, subdominioValido } from "../lib/texto-util";
import type { Blog } from "../tipos";
import { removerDominio } from "./dominios";
import { exportarConta } from "./exportar";
import { rotasDaEscrivaninha, eu, pagina } from "./comum";

// Início da Escrivaninha

rotasDaEscrivaninha.get("/", async (c) => {
  const u = eu(c);
  const { results: blogs } = await c.env.BANCO.prepare("SELECT * FROM blogs WHERE usuario_id = ? ORDER BY id").bind(u.id).all<Blog>();
  const plano = await planoDoUsuario(c.env, u.id);
  const enderecos = await Promise.all(blogs.map((b) => origemDoBlog(c.env, b)));
  return pagina(
    c,
    "Escrivaninha",
    html`<h1>Escrivaninha</h1>
${c.req.query("novo") ? html`<p class="ok" role="status">Seu blog está no ar. Escreva o primeiro texto quando quiser.</p>` : ""}
${!u.email_confirmado_em
      ? html`<form method="post" action="/escrivaninha/conta/reenviar"><p class="nota">Falta confirmar o e-mail ${u.email}. Sem isso, seus textos não podem ser publicados. <button class="botao botao--claro" type="submit">Mandar o link de novo</button></p></form>`
      : ""}
<h2>Seus blogs</h2>
<ul class="lista-simples">${blogs.map(
      (b, i) => html`<li><span><a href="/escrivaninha/b/${b.id}/">${b.titulo}</a> <span class="situacao">${enderecos[i]?.replace(/^https?:\/\//, "")}</span></span>
<span><a href="/escrivaninha/b/${b.id}/textos/novo">Escrever</a> · <a href="${enderecos[i]}/">Ver o blog</a></span></li>`,
    )}</ul>
${blogs.length < RECURSOS[plano].blogs ? html`<p><a href="/escrivaninha/novo-blog/">Criar outro blog</a></p>` : ""}
<h2>Conta</h2>
<p>Plano ${plano === "casa" ? "Concha" : "Grátis"}. <a href="/escrivaninha/plano/">${plano === "casa" ? "Ver o plano" : "Conhecer a Concha"}</a> · <a href="/escrivaninha/conta/">Dados e exportação</a>${u.admin ? html` · <a href="/varal/curadoria/">Curadoria do Varal</a> · <a href="/escrivaninha/contas/">Contas criadas</a>` : ""}</p>
<form method="post" action="/sair/"><button class="botao botao--claro" type="submit">Sair</button></form>`,
  );
});

rotasDaEscrivaninha.post("/conta/reenviar", async (c) => {
  const u = eu(c);
  if (!u.email_confirmado_em) await enviarLinkDeConfirmacao(c.env, u.id, u.email, u.idioma);
  return pagina(c, "Link enviado", html`<h1>Link enviado</h1><p>Confira a caixa de entrada de ${u.email}. <a href="/escrivaninha/">Voltar</a></p>`);
});

// Novo blog (plano pago permite mais de um)

rotasDaEscrivaninha.get("/novo-blog", (c) =>
  pagina(
    c,
    "Novo blog",
    html`<h1>Novo blog</h1>
<form class="form" method="post" action="/escrivaninha/novo-blog/">
<p><label for="endereco">Endereço</label><span class="campo-endereco"><input id="endereco" name="endereco" required maxlength="30" pattern="[a-z0-9-]{2,30}"><span class="sufixo">.${c.env.DOMINIO_PRINCIPAL}</span></span></p>
<p><label for="titulo">Nome do blog</label><input id="titulo" name="titulo" required maxlength="120"></p>
<p><button class="botao" type="submit">Criar</button></p>
</form>`,
  ),
);

rotasDaEscrivaninha.post("/novo-blog", async (c) => {
  const u = eu(c);
  const form = await c.req.formData();
  const sub = String(form.get("endereco") ?? "").trim().toLowerCase();
  const titulo = String(form.get("titulo") ?? "").trim().slice(0, 120);
  const recursos = await recursosDoUsuario(c.env, u.id);
  const total = await c.env.BANCO.prepare("SELECT COUNT(*) AS n FROM blogs WHERE usuario_id = ?").bind(u.id).first<{ n: number }>();
  let erro = "";
  if ((total?.n ?? 0) >= recursos.blogs) erro = "Seu plano já está no limite de blogs.";
  else if (subdominioValido(sub) || !titulo) erro = "Confira o endereço (letras minúsculas, números e hífen) e o nome.";
  else if (await c.env.BANCO.prepare("SELECT 1 FROM blogs WHERE subdominio = ?").bind(sub).first()) erro = "Esse endereço já tem dono.";
  if (erro) return pagina(c, "Novo blog", html`<h1>Novo blog</h1><p class="erro" role="alert">${erro}</p><p><a href="/escrivaninha/novo-blog/">Tentar de novo</a></p>`, undefined, 400);
  const novo = await c.env.BANCO.prepare("INSERT INTO blogs (usuario_id, subdominio, titulo, idioma, tema) VALUES (?, ?, ?, ?, 'folha') RETURNING id")
    .bind(u.id, sub, titulo, u.idioma)
    .first<{ id: number }>();
  return c.redirect(`/escrivaninha/b/${novo?.id}/`, 303);
});


// Conta: exportar e apagar

rotasDaEscrivaninha.get("/conta", (c) => {
  const u = eu(c);
  return pagina(
    c,
    "Conta",
    html`<h1>Conta</h1>
<p>E-mail: ${u.email}${u.email_confirmado_em ? "" : " (não confirmado)"}. Conta criada em ${dataPorExtenso(u.criado_em, "pt-BR")}.</p>
<h2>Exportar</h2>
<p>Baixe um arquivo .zip com todos os textos em Markdown, as imagens, a Estante e a lista de assinantes das Cartas.</p>
<p><a class="botao" href="/escrivaninha/conta/exportar">Baixar tudo</a></p>
<h2>Senha</h2>
<p><a href="/senha/">Trocar a senha</a>. O link chega por e-mail.</p>
<h2>Apagar a conta</h2>
<form class="form" method="post" action="/escrivaninha/conta/apagar">
<p class="nota">Apaga a conta, todos os blogs, textos, imagens e assinantes. Não dá para desfazer. Se houver assinatura paga, cancele antes.</p>
<p><label for="confirmar">Para confirmar, digite seu e-mail</label><input id="confirmar" name="confirmar" type="email" required></p>
<p><button class="botao botao--claro" type="submit">Apagar minha conta</button></p>
</form>`,
  );
});

rotasDaEscrivaninha.get("/conta/exportar", async (c) => {
  const u = eu(c);
  const zip = await exportarConta(c.env, u.id);
  return new Response(zip, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="caramujo-${new Date().toISOString().slice(0, 10)}.zip"`,
      "cache-control": "no-store",
    },
  });
});

rotasDaEscrivaninha.post("/conta/apagar", async (c) => {
  const u = eu(c);
  const form = await c.req.formData();
  if (String(form.get("confirmar") ?? "").trim().toLowerCase() !== u.email.toLowerCase()) {
    return pagina(c, "Conta", html`<h1>Nada foi apagado</h1><p>O e-mail digitado não confere. <a href="/escrivaninha/conta/">Voltar</a></p>`, undefined, 400);
  }
  const { results } = await c.env.BANCO.prepare("SELECT * FROM blogs WHERE usuario_id = ?").bind(u.id).all<Blog>();
  for (const b of results) await removerDominio(c.env, b);
  await fecharTodasAsSessoes(c.env, u.id);
  await apagarConta(c.env, u.id);
  return c.redirect("/", 303);
});
