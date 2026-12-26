import { describe, expect, it } from "vitest";
import { gerarHashSenha } from "../src/lib/cripto";
import { apagarConta, autenticar, cadastrar, confirmarEmail, pedirTrocaDeSenha, trocarSenha } from "../src/contas/servico";
import { ambiente, chamar, entrar, enviarFormulario, linkDoEmail, novaConta, PRINCIPAL, ultimoEmail } from "./ajuda";

describe("cadastro", () => {
  it("cria usuário, blog, plano grátis e manda e-mail de confirmação", async () => {
    const { email, usuarioId, blog } = await novaConta("cad");
    expect(blog.usuario_id).toBe(usuarioId);
    const plano = await ambiente.BANCO.prepare("SELECT plano FROM assinaturas WHERE usuario_id = ?").bind(usuarioId).first<{ plano: string }>();
    expect(plano?.plano).toBe("gratis");
    const mail = await ultimoEmail(email);
    expect(mail?.assunto).toContain("Confirme");
  });

  it("recusa e-mail repetido, endereço reservado, ocupado e senha curta", async () => {
    const { email, blog } = await novaConta("dup");
    const base = { senha: "uma frase bem comprida", titulo: "X", idioma: "pt-BR" as const };
    expect(await cadastrar(ambiente, { ...base, email, subdominio: "outro-nome-livre" })).toEqual({ ok: false, erro: "email-ocupado" });
    expect(await cadastrar(ambiente, { ...base, email: "a1@x.com", subdominio: blog.subdominio })).toEqual({ ok: false, erro: "endereco-ocupado" });
    expect(await cadastrar(ambiente, { ...base, email: "a2@x.com", subdominio: "varal" })).toEqual({ ok: false, erro: "endereco-reservado" });
    expect(await cadastrar(ambiente, { ...base, email: "a3@x.com", subdominio: "-ruim" })).toEqual({ ok: false, erro: "endereco-formato" });
    expect(await cadastrar(ambiente, { ...base, email: "a4@x.com", subdominio: "boa-ideia", senha: "curta" })).toEqual({ ok: false, erro: "senha" });
  });

  it("guarda a senha só como hash", async () => {
    const { email, senha } = await novaConta("hash");
    const u = await ambiente.BANCO.prepare("SELECT senha_hash FROM usuarios WHERE email = ?").bind(email).first<{ senha_hash: string }>();
    expect(u?.senha_hash).not.toContain(senha);
    expect(u?.senha_hash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("confirmação e login", () => {
  it("confirma o e-mail pelo link, que só vale uma vez", async () => {
    const { email, usuarioId } = await novaConta("conf");
    const link = linkDoEmail((await ultimoEmail(email))?.texto ?? "");
    const token = new URL(link).searchParams.get("t") ?? "";
    expect(await confirmarEmail(ambiente, token)).toBe(usuarioId);
    expect(await confirmarEmail(ambiente, token)).toBeNull();
    const u = await ambiente.BANCO.prepare("SELECT email_confirmado_em FROM usuarios WHERE id = ?").bind(usuarioId).first<{ email_confirmado_em: string }>();
    expect(u?.email_confirmado_em).toBeTruthy();
  });

  it("entra com a senha certa e recusa a errada", async () => {
    const { email, senha, usuarioId } = await novaConta("login");
    expect(await autenticar(ambiente, email.toUpperCase(), senha)).toBe(usuarioId);
    // Conta nova já nasce com a chave do servidor (versão 2).
    const v = await ambiente.BANCO.prepare("SELECT senha_versao FROM usuarios WHERE id = ?").bind(usuarioId).first<{ senha_versao: number }>();
    expect(v?.senha_versao).toBe(2);
    expect(await autenticar(ambiente, email, "senha errada qualquer")).toBeNull();
    expect(await autenticar(ambiente, "ninguem@exemplo.com", senha)).toBeNull();
  });

  it("refaz o hash no login quando o jeito de guardar muda (iterações e versão)", async () => {
    const { email, senha, usuarioId } = await novaConta("rehash");
    // Conta antiga: versão 1 (PBKDF2 da senha pura) e menos iterações.
    const fraco = await gerarHashSenha(senha, undefined, 10_000);
    await ambiente.BANCO.prepare("UPDATE usuarios SET senha_hash = ?, senha_sal = ?, senha_iteracoes = ?, senha_versao = 1 WHERE id = ?")
      .bind(fraco.hash, fraco.sal, fraco.iteracoes, usuarioId)
      .run();
    expect(await autenticar(ambiente, email, "senha errada de propósito")).toBeNull();
    expect(await autenticar(ambiente, email, senha)).toBe(usuarioId);
    const u = await ambiente.BANCO.prepare("SELECT senha_hash, senha_sal, senha_iteracoes, senha_versao FROM usuarios WHERE id = ?")
      .bind(usuarioId)
      .first<{ senha_hash: string; senha_sal: string; senha_iteracoes: number; senha_versao: number }>();
    expect(u?.senha_iteracoes).toBe(100_000);
    expect(u?.senha_versao).toBe(2);
    // Na versão 2, só o banco não basta: o PBKDF2 da senha pura, com o mesmo sal, não dá o hash guardado.
    expect((await gerarHashSenha(senha, u?.senha_sal, u?.senha_iteracoes)).hash).not.toBe(u?.senha_hash);
    expect(await autenticar(ambiente, email, senha)).toBe(usuarioId);
    // Sem a chave do servidor, a versão 2 não entra (falha fechada).
    await expect(autenticar({ ...ambiente, SEGREDO_SENHAS: undefined }, email, senha)).rejects.toThrow();
  });

  it("abre sessão pelo formulário e dá acesso à Escrivaninha", async () => {
    const { email, senha } = await novaConta("sessao");
    const cookie = await entrar(email, senha);
    const r = await chamar(`${PRINCIPAL}/escrivaninha/`, { headers: { cookie } });
    expect(r.status).toBe(200);
    expect(await r.text()).toContain("Seus blogs");
    const sem = await chamar(`${PRINCIPAL}/escrivaninha/`);
    expect(sem.status).toBe(302);
  });

  it("recusa formulário vindo de outra origem", async () => {
    const { email, senha } = await novaConta("csrf");
    const r = await chamar(`${PRINCIPAL}/entrar/`, {
      method: "POST",
      body: new URLSearchParams({ email, senha }),
      headers: { "content-type": "application/x-www-form-urlencoded", origin: "http://malicioso.exemplo" },
    });
    expect(r.status).toBe(403);
  });

  it("sair encerra a sessão", async () => {
    const { email, senha } = await novaConta("sair");
    const cookie = await entrar(email, senha);
    await enviarFormulario(`${PRINCIPAL}/sair/`, {}, cookie);
    const r = await chamar(`${PRINCIPAL}/escrivaninha/`, { headers: { cookie } });
    expect(r.status).toBe(302);
  });
});

describe("troca de senha", () => {
  it("troca pelo link do e-mail e derruba as sessões antigas", async () => {
    const { email, senha, usuarioId } = await novaConta("troca");
    const cookie = await entrar(email, senha);
    await pedirTrocaDeSenha(ambiente, email);
    const token = new URL(linkDoEmail((await ultimoEmail(email))?.texto ?? "")).searchParams.get("t") ?? "";
    expect(await trocarSenha(ambiente, token, "curta")).toBe("senha");
    expect(await trocarSenha(ambiente, token, "outra frase bem comprida")).toBe("ok");
    expect(await trocarSenha(ambiente, token, "mais uma frase comprida")).toBe("token");
    expect(await autenticar(ambiente, email, "outra frase bem comprida")).toBe(usuarioId);
    const r = await chamar(`${PRINCIPAL}/escrivaninha/`, { headers: { cookie } });
    expect(r.status).toBe(302);
  });

  it("não revela se o e-mail existe", async () => {
    const r = await enviarFormulario(`${PRINCIPAL}/senha/`, { email: "nao-existe@exemplo.com" });
    expect(r.status).toBe(200);
    expect(await r.text()).toContain("Se houver uma conta");
  });
});

describe("apagar conta", () => {
  it("apaga usuário, blogs e textos", async () => {
    const { usuarioId, blog } = await novaConta("apagar");
    await ambiente.BANCO.prepare("INSERT INTO textos (blog_id, slug, titulo) VALUES (?, 'x', 'X')").bind(blog.id).run();
    await apagarConta(ambiente, usuarioId);
    const sobrou = await ambiente.BANCO.prepare("SELECT COUNT(*) AS n FROM textos WHERE blog_id = ?").bind(blog.id).first<{ n: number }>();
    expect(sobrou?.n).toBe(0);
    expect(await ambiente.BANCO.prepare("SELECT 1 FROM blogs WHERE id = ?").bind(blog.id).first()).toBeNull();
  });
});
