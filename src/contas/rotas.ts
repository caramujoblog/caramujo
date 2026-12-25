// Páginas de conta: cadastro, entrar, sair, confirmar e-mail e trocar senha.

import { Hono, type Context } from "hono";
import { origemPrincipal } from "../lib/enderecos";
import { html, respostaHtml, type HtmlConfiavel } from "../lib/html";
import { abrirSessao, fecharSessao } from "../lib/sessao";
import { dentroDoLimite, ipDaRequisicao } from "../lib/tentativas";
import { turnstileAprovado } from "../lib/turnstile";
import { molduraDoSite } from "../site/moldura";
import type { Ambiente, Usuario } from "../tipos";
import { autenticar, cadastrar, confirmarEmail, pedirTrocaDeSenha, SENHA_MINIMA, trocarSenha, type ErroCadastro } from "./servico";

export type Variaveis = { usuario: Usuario | null };
type C = Context<{ Bindings: Ambiente; Variables: Variaveis }>;

export const rotasDeConta = new Hono<{ Bindings: Ambiente; Variables: Variaveis }>({ strict: false });

const ERROS: Record<ErroCadastro | "limite" | "robo" | "login", string> = {
  email: "Esse e-mail não parece válido.",
  senha: `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`,
  "endereco-formato": "O endereço aceita só letras minúsculas, números e hífen, sem hífen no começo ou no fim.",
  "endereco-curto": "O endereço precisa ter pelo menos 2 caracteres.",
  "endereco-reservado": "Esse endereço é reservado. Escolha outro.",
  "endereco-ocupado": "Esse endereço já tem dono. Escolha outro.",
  "email-ocupado": "Já existe uma conta com esse e-mail. Tente entrar ou trocar a senha.",
  "email-barrado": "Esse e-mail não pode criar conta no Caramujo. Se acha que é engano, escreva para ajuda@caramujo.blog.",
  titulo: "Dê um nome ao blog.",
  limite: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.",
  robo: "Não conseguimos confirmar que você não é um robô. Tente de novo.",
  login: "E-mail ou senha não conferem.",
};

function pagina(c: C, titulo: string, conteudo: HtmlConfiavel, status = 200): Response {
  return respostaHtml(
    molduraDoSite({ titulo: `${titulo} | Caramujo`, origem: origemPrincipal(c.env), usuario: c.get("usuario"), robos: "noindex" }, conteudo),
    status,
    { "cache-control": "no-store" },
  );
}

function desafio(c: C): HtmlConfiavel {
  if (!c.env.TURNSTILE_CHAVE_SITE) return html``;
  return html`<div class="cf-turnstile" data-sitekey="${c.env.TURNSTILE_CHAVE_SITE}"></div>`;
}

/** Carrega o desafio do Turnstile (só no cadastro, e só quando a chave do site existe). */
export const SCRIPT_TURNSTILE = `var s=document.createElement("script");s.src="https://challenges.cloudflare.com/turnstile/v0/api.js";s.async=true;document.head.appendChild(s);`;

function scriptDesafio(c: C): string[] | undefined {
  return c.env.TURNSTILE_CHAVE_SITE ? [SCRIPT_TURNSTILE] : undefined;
}

function formCadastro(c: C, valores: { email?: string; endereco?: string; titulo?: string }, erro?: string): Response {
  const dominio = c.env.DOMINIO_PRINCIPAL;
  const conteudo = html`<section class="abertura"><h1>Criar um blog</h1>
<p class="abertura__apoio">Grátis, sem cartão. Depois você confirma o e-mail pelo link que vamos mandar.</p></section>
${erro ? html`<p class="erro" role="alert">${erro}</p>` : ""}
<form class="form" method="post" action="/cadastro/">
<p><label for="endereco">Endereço do blog</label>
<span class="campo-endereco"><input id="endereco" name="endereco" type="text" required maxlength="30" pattern="[a-z0-9-]{2,30}" value="${valores.endereco ?? ""}" autocomplete="off" spellcheck="false"><span class="sufixo">.${dominio}</span></span></p>
<p><label for="titulo">Nome do blog</label><input id="titulo" name="titulo" type="text" required maxlength="120" value="${valores.titulo ?? ""}"></p>
<p><label for="email">E-mail</label><input id="email" name="email" type="email" required autocomplete="email" value="${valores.email ?? ""}"></p>
<p><label for="senha">Senha</label><input id="senha" name="senha" type="password" required minlength="${SENHA_MINIMA}" autocomplete="new-password" aria-describedby="senha-regra">
<span class="ajuda" id="senha-regra">Pelo menos ${SENHA_MINIMA} caracteres. Uma frase comprida é mais fácil de lembrar.</span></p>
${desafio(c)}
<p><button class="botao" type="submit">Criar meu blog</button></p>
<p class="nota">Ao criar a conta você aceita os <a href="/termos/">termos de uso</a> e a <a href="/privacidade/">política de privacidade</a>.</p>
</form>
<p>Já tem conta? <a href="/entrar/">Entrar</a></p>`;
  return respostaHtml(
    molduraDoSite({ titulo: "Criar um blog | Caramujo", origem: origemPrincipal(c.env), usuario: c.get("usuario"), robos: "noindex", scripts: scriptDesafio(c) }, conteudo),
    erro ? 400 : 200,
    { "cache-control": "no-store" },
  );
}

rotasDeConta.get("/cadastro", (c) => {
  if (c.get("usuario")) return c.redirect("/escrivaninha/");
  return formCadastro(c, { endereco: c.req.query("endereco") ?? "" });
});

rotasDeConta.post("/cadastro", async (c) => {
  const ip = ipDaRequisicao(c.req.raw);
  const form = await c.req.formData();
  const valores = {
    email: String(form.get("email") ?? ""),
    endereco: String(form.get("endereco") ?? ""),
    titulo: String(form.get("titulo") ?? ""),
  };
  if (!(await dentroDoLimite(c.env, `cadastro:${ip}`, 5, 3600))) return formCadastro(c, valores, ERROS.limite);
  if (!(await turnstileAprovado(c.env, form, ip))) return formCadastro(c, valores, ERROS.robo);
  const r = await cadastrar(c.env, {
    email: valores.email,
    senha: String(form.get("senha") ?? ""),
    subdominio: valores.endereco,
    titulo: valores.titulo,
    idioma: c.req.path.startsWith("/en/") ? "en" : "pt-BR",
  });
  if (!r.ok) return formCadastro(c, valores, ERROS[r.erro]);
  await abrirSessao(c, r.usuarioId);
  return c.redirect("/escrivaninha/?novo=1", 303);
});

function formEntrar(c: C, erro?: string, email = ""): Response {
  return pagina(
    c,
    "Entrar",
    html`<section class="abertura"><h1>Entrar</h1></section>
${erro ? html`<p class="erro" role="alert">${erro}</p>` : ""}
<form class="form" method="post" action="/entrar/">
<p><label for="email">E-mail</label><input id="email" name="email" type="email" required autocomplete="email" value="${email}"></p>
<p><label for="senha">Senha</label><input id="senha" name="senha" type="password" required autocomplete="current-password"></p>
<p><button class="botao" type="submit">Entrar</button></p>
</form>
<p><a href="/senha/">Esqueci a senha</a> · <a href="/cadastro/">Criar um blog</a></p>`,
    erro ? 400 : 200,
  );
}

rotasDeConta.get("/entrar", (c) => (c.get("usuario") ? c.redirect("/escrivaninha/") : formEntrar(c)));

rotasDeConta.post("/entrar", async (c) => {
  const ip = ipDaRequisicao(c.req.raw);
  const form = await c.req.formData();
  const email = String(form.get("email") ?? "");
  if (!(await dentroDoLimite(c.env, `entrar:${ip}`, 10, 900))) return formEntrar(c, ERROS.limite, email);
  if (!(await dentroDoLimite(c.env, `entrar:${email.toLowerCase()}`, 10, 900))) return formEntrar(c, ERROS.limite, email);
  const usuarioId = await autenticar(c.env, email, String(form.get("senha") ?? ""));
  if (!usuarioId) return formEntrar(c, ERROS.login, email);
  await abrirSessao(c, usuarioId);
  return c.redirect("/escrivaninha/", 303);
});

rotasDeConta.post("/sair", async (c) => {
  await fecharSessao(c);
  return c.redirect("/", 303);
});

rotasDeConta.get("/confirmar", async (c) => {
  const ok = await confirmarEmail(c.env, c.req.query("t") ?? "");
  return pagina(
    c,
    "Confirmação de e-mail",
    ok
      ? html`<h1>E-mail confirmado</h1><p>Tudo certo. <a href="/escrivaninha/">Ir para a Escrivaninha</a></p>`
      : html`<h1>Link vencido</h1><p>Esse link já foi usado ou passou do prazo. Na Escrivaninha dá para pedir outro.</p>`,
    ok ? 200 : 400,
  );
});

rotasDeConta.get("/senha", (c) =>
  pagina(
    c,
    "Trocar a senha",
    html`<h1>Trocar a senha</h1>
<p>Informe o e-mail da conta. Se ele estiver cadastrado, chega um link para escolher uma senha nova.</p>
<form class="form" method="post" action="/senha/">
<p><label for="email">E-mail</label><input id="email" name="email" type="email" required autocomplete="email"></p>
<p><button class="botao" type="submit">Mandar o link</button></p>
</form>`,
  ),
);

rotasDeConta.post("/senha", async (c) => {
  const ip = ipDaRequisicao(c.req.raw);
  const form = await c.req.formData();
  if (await dentroDoLimite(c.env, `senha:${ip}`, 5, 3600)) {
    await pedirTrocaDeSenha(c.env, String(form.get("email") ?? "")).catch((erro) => console.error("Falha ao enviar troca de senha", erro));
  }
  return pagina(c, "Trocar a senha", html`<h1>Confira seu e-mail</h1><p>Se houver uma conta com esse endereço, o link chega em alguns minutos. Ele vale por uma hora.</p>`);
});

function formNovaSenha(c: C, token: string, erro?: string): Response {
  return pagina(
    c,
    "Senha nova",
    html`<h1>Escolha uma senha nova</h1>
${erro ? html`<p class="erro" role="alert">${erro}</p>` : ""}
<form class="form" method="post" action="/senha/nova/">
<input type="hidden" name="t" value="${token}">
<p><label for="senha">Senha nova</label><input id="senha" name="senha" type="password" required minlength="${SENHA_MINIMA}" autocomplete="new-password"></p>
<p><button class="botao" type="submit">Salvar a senha</button></p>
</form>`,
    erro ? 400 : 200,
  );
}

rotasDeConta.get("/senha/nova", (c) => formNovaSenha(c, c.req.query("t") ?? ""));

rotasDeConta.post("/senha/nova", async (c) => {
  const form = await c.req.formData();
  const token = String(form.get("t") ?? "");
  const r = await trocarSenha(c.env, token, String(form.get("senha") ?? ""));
  if (r === "senha") return formNovaSenha(c, token, ERROS.senha);
  if (r === "token") return pagina(c, "Senha nova", html`<h1>Link vencido</h1><p>Esse link já foi usado ou passou do prazo. <a href="/senha/">Pedir outro</a></p>`, 400);
  return pagina(c, "Senha nova", html`<h1>Senha trocada</h1><p>Por segurança, todas as sessões foram encerradas. <a href="/entrar/">Entrar com a senha nova</a></p>`);
});
