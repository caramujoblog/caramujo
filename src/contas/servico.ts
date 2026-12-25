// Regras de conta, separadas das rotas para poderem ser testadas sem HTML.

import { enviarEmail } from "../lib/correio";
import { apagarArquivos } from "../lib/armazem";
import { gerarHashSenha, hmacSha256, iguaisSemVazar, iteracoesAlvo, sha256, tokenAleatorio } from "../lib/cripto";
import { origemPrincipal } from "../lib/enderecos";
import { emailNormalizado, emailValido, somarSegundos, subdominioValido } from "../lib/texto-util";
import type { Ambiente, Idioma } from "../tipos";

export const SENHA_MINIMA = 10;

export type ErroCadastro = "email" | "senha" | "endereco-formato" | "endereco-curto" | "endereco-reservado" | "endereco-ocupado" | "email-ocupado" | "email-barrado" | "titulo";

/**
 * O que entra no PBKDF2. Na versão 2, a senha passa antes por HMAC-SHA256 com a chave do servidor
 * (SEGREDO_SENHAS): sem ela, uma cópia do banco não basta para testar senhas.
 */
async function entradaDaSenha(env: Ambiente, senha: string, versao: number): Promise<string> {
  if (versao === 1) return senha;
  if (!env.SEGREDO_SENHAS) throw new Error("SEGREDO_SENHAS não configurado.");
  return hmacSha256(env.SEGREDO_SENHAS, senha);
}

/** Versão usada nas senhas novas: a 2 quando a chave do servidor existe. */
const versaoAlvo = (env: Ambiente) => (env.SEGREDO_SENHAS ? 2 : 1);

async function novoHashDeSenha(env: Ambiente, senha: string): Promise<{ hash: string; sal: string; iteracoes: number; versao: number }> {
  const versao = versaoAlvo(env);
  return { ...(await gerarHashSenha(await entradaDaSenha(env, senha, versao), undefined, iteracoesAlvo(env))), versao };
}

export interface DadosCadastro {
  email: string;
  senha: string;
  subdominio: string;
  titulo: string;
  idioma: Idioma;
}

export async function cadastrar(env: Ambiente, dados: DadosCadastro): Promise<{ ok: true; usuarioId: number; blogId: number } | { ok: false; erro: ErroCadastro }> {
  const email = dados.email.trim().toLowerCase();
  const subdominio = dados.subdominio.trim().toLowerCase();
  const titulo = dados.titulo.trim().slice(0, 120);
  if (!emailValido(email)) return { ok: false, erro: "email" };
  if (dados.senha.length < SENHA_MINIMA || dados.senha.length > 200) return { ok: false, erro: "senha" };
  const problema = subdominioValido(subdominio);
  if (problema) return { ok: false, erro: `endereco-${problema}` as ErroCadastro };
  if (!titulo) return { ok: false, erro: "titulo" };

  const [barrado, emailUsado, enderecoUsado] = await Promise.all([
    env.BANCO.prepare("SELECT 1 FROM emails_barrados WHERE email = ?").bind(emailNormalizado(email)).first(),
    env.BANCO.prepare("SELECT 1 FROM usuarios WHERE email = ?").bind(email).first(),
    env.BANCO.prepare("SELECT 1 FROM blogs WHERE subdominio = ?").bind(subdominio).first(),
  ]);
  if (barrado) return { ok: false, erro: "email-barrado" };
  if (emailUsado) return { ok: false, erro: "email-ocupado" };
  if (enderecoUsado) return { ok: false, erro: "endereco-ocupado" };

  const senha = await novoHashDeSenha(env, dados.senha);
  const usuario = await env.BANCO.prepare(
    "INSERT INTO usuarios (email, senha_hash, senha_sal, senha_iteracoes, senha_versao, idioma) VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
  )
    .bind(email, senha.hash, senha.sal, senha.iteracoes, senha.versao, dados.idioma)
    .first<{ id: number }>();
  if (!usuario) throw new Error("Falha ao criar usuário.");
  const blog = await env.BANCO.prepare("INSERT INTO blogs (usuario_id, subdominio, titulo, idioma, tema) VALUES (?, ?, ?, ?, 'folha') RETURNING id")
    .bind(usuario.id, subdominio, titulo, dados.idioma)
    .first<{ id: number }>();
  if (!blog) throw new Error("Falha ao criar blog.");
  await env.BANCO.prepare("INSERT INTO assinaturas (usuario_id, plano) VALUES (?, 'gratis')").bind(usuario.id).run();
  try {
    await enviarLinkDeConfirmacao(env, usuario.id, email, dados.idioma);
  } catch (erro) {
    // A conta não depende do e-mail: dá para pedir o link de novo pela Escrivaninha.
    console.error("Falha ao enviar confirmação de cadastro", erro);
  }
  return { ok: true, usuarioId: usuario.id, blogId: blog.id };
}

async function criarTokenEmail(env: Ambiente, usuarioId: number, tipo: "confirmar" | "senha", segundos: number): Promise<string> {
  const token = tokenAleatorio();
  await env.BANCO.prepare("INSERT INTO tokens_email (hash, usuario_id, tipo, expira_em) VALUES (?, ?, ?, ?)")
    .bind(await sha256(token), usuarioId, tipo, somarSegundos(segundos))
    .run();
  return token;
}

export async function enviarLinkDeConfirmacao(env: Ambiente, usuarioId: number, email: string, idioma: Idioma): Promise<void> {
  const token = await criarTokenEmail(env, usuarioId, "confirmar", 60 * 60 * 24 * 7);
  const link = `${origemPrincipal(env)}/confirmar/?t=${token}`;
  await enviarEmail(env, {
    para: email,
    assunto: idioma === "en" ? "Confirm your email on Caramujo" : "Confirme seu e-mail no Caramujo",
    texto:
      idioma === "en"
        ? `Welcome to Caramujo. To confirm this address, open:\n\n${link}\n\nThe link is valid for seven days.`
        : `Boas-vindas ao Caramujo. Para confirmar este endereço, abra:\n\n${link}\n\nO link vale por sete dias.`,
  });
}

async function usarToken(env: Ambiente, token: string, tipo: "confirmar" | "senha"): Promise<number | null> {
  const hash = await sha256(token);
  const agora = new Date().toISOString();
  const linha = await env.BANCO.prepare(
    "UPDATE tokens_email SET usado_em = ? WHERE hash = ? AND tipo = ? AND usado_em IS NULL AND expira_em > ? RETURNING usuario_id",
  )
    .bind(agora, hash, tipo, agora)
    .first<{ usuario_id: number }>();
  return linha?.usuario_id ?? null;
}

export async function confirmarEmail(env: Ambiente, token: string): Promise<number | null> {
  const usuarioId = await usarToken(env, token, "confirmar");
  if (usuarioId) {
    await env.BANCO.prepare("UPDATE usuarios SET email_confirmado_em = COALESCE(email_confirmado_em, strftime('%Y-%m-%dT%H:%M:%SZ','now')) WHERE id = ?")
      .bind(usuarioId)
      .run();
  }
  return usuarioId;
}

export async function autenticar(env: Ambiente, email: string, senha: string): Promise<number | null> {
  const u = await env.BANCO.prepare("SELECT id, senha_hash, senha_sal, senha_iteracoes, senha_versao FROM usuarios WHERE email = ?")
    .bind(email.trim().toLowerCase())
    .first<{ id: number; senha_hash: string; senha_sal: string; senha_iteracoes: number; senha_versao: number }>();
  if (!u) {
    // Mesmo custo de tempo quando o e-mail não existe, para não revelar quem tem conta.
    await novoHashDeSenha(env, senha);
    return null;
  }
  const calculado = await gerarHashSenha(await entradaDaSenha(env, senha, u.senha_versao), u.senha_sal, u.senha_iteracoes);
  if (!iguaisSemVazar(calculado.hash, u.senha_hash)) return null;
  if (u.senha_iteracoes !== iteracoesAlvo(env) || u.senha_versao !== versaoAlvo(env)) {
    // O jeito de guardar mudou (mais iterações, ou a chave do servidor): refaz o hash com a senha que acabou de conferir.
    const novo = await novoHashDeSenha(env, senha);
    await env.BANCO.prepare("UPDATE usuarios SET senha_hash = ?, senha_sal = ?, senha_iteracoes = ?, senha_versao = ? WHERE id = ?")
      .bind(novo.hash, novo.sal, novo.iteracoes, novo.versao, u.id)
      .run();
  }
  return u.id;
}

export async function pedirTrocaDeSenha(env: Ambiente, email: string): Promise<void> {
  const u = await env.BANCO.prepare("SELECT id, email, idioma FROM usuarios WHERE email = ?")
    .bind(email.trim().toLowerCase())
    .first<{ id: number; email: string; idioma: Idioma }>();
  if (!u) return; // a resposta na tela é a mesma, exista ou não a conta
  const token = await criarTokenEmail(env, u.id, "senha", 60 * 60);
  const link = `${origemPrincipal(env)}/senha/nova/?t=${token}`;
  await enviarEmail(env, {
    para: u.email,
    assunto: u.idioma === "en" ? "Change your Caramujo password" : "Troca de senha no Caramujo",
    texto:
      u.idioma === "en"
        ? `To choose a new password, open:\n\n${link}\n\nThe link is valid for one hour. If you did not ask for this, ignore this message.`
        : `Para escolher uma senha nova, abra:\n\n${link}\n\nO link vale por uma hora. Se não foi você quem pediu, ignore esta mensagem.`,
  });
}

export async function trocarSenha(env: Ambiente, token: string, novaSenha: string): Promise<"ok" | "senha" | "token"> {
  if (novaSenha.length < SENHA_MINIMA || novaSenha.length > 200) return "senha";
  const usuarioId = await usarToken(env, token, "senha");
  if (!usuarioId) return "token";
  const s = await novoHashDeSenha(env, novaSenha);
  await env.BANCO.batch([
    env.BANCO.prepare("UPDATE usuarios SET senha_hash = ?, senha_sal = ?, senha_iteracoes = ?, senha_versao = ?, email_confirmado_em = COALESCE(email_confirmado_em, strftime('%Y-%m-%dT%H:%M:%SZ','now')) WHERE id = ?")
      .bind(s.hash, s.sal, s.iteracoes, s.versao, usuarioId),
    env.BANCO.prepare("DELETE FROM sessoes WHERE usuario_id = ?").bind(usuarioId),
  ]);
  return "ok";
}

/** Apaga a conta, os blogs, os textos e as imagens. O backup do D1 expira sozinho em 30 dias. */
export async function apagarConta(env: Ambiente, usuarioId: number): Promise<void> {
  const { results } = await env.BANCO.prepare(
    "SELECT i.chave FROM imagens i JOIN blogs b ON b.id = i.blog_id WHERE b.usuario_id = ?",
  )
    .bind(usuarioId)
    .all<{ chave: string }>();
  await apagarArquivos(env, results.map((r) => r.chave));
  await env.BANCO.prepare("DELETE FROM usuarios WHERE id = ?").bind(usuarioId).run();
}
