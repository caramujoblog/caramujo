// Funções de apoio aos testes: chamar o Worker, criar contas e abrir sessão.

import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { cadastrar } from "../src/contas/servico";
import worker from "../src/index";
import type { Ambiente, Blog } from "../src/tipos";

export const ambiente = env as unknown as Ambiente;
export const PRINCIPAL = "http://caramujo.localhost:8787";

export function urlDoBlog(sub: string, caminho = "/"): string {
  return `http://${sub}.caramujo.localhost:8787${caminho}`;
}

export async function chamar(url: string, init: RequestInit = {}): Promise<Response> {
  const ctx = createExecutionContext();
  const resposta = await worker.fetch(new Request(url, { redirect: "manual", ...init }), ambiente, ctx);
  await waitOnExecutionContext(ctx);
  return resposta;
}

/** POST de formulário vindo do domínio principal (passa na checagem de origem). */
export async function enviarFormulario(url: string, campos: Record<string, string>, cookie = ""): Promise<Response> {
  return chamar(url, {
    method: "POST",
    body: new URLSearchParams(campos),
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      origin: PRINCIPAL,
      ...(cookie ? { cookie } : {}),
    },
  });
}

let contador = 0;

export async function novaConta(prefixo = "autor"): Promise<{ email: string; senha: string; usuarioId: number; blog: Blog }> {
  contador += 1;
  const sufixo = `${prefixo}${contador}${Math.floor(Math.random() * 1e6)}`;
  const email = `${sufixo}@exemplo.com`;
  const senha = "uma frase bem comprida";
  const r = await cadastrar(ambiente, { email, senha, subdominio: sufixo, titulo: `Blog ${sufixo}`, idioma: "pt-BR" });
  if (!r.ok) throw new Error(`cadastro falhou: ${r.erro}`);
  // A maioria dos testes publica; quem testa conta sem confirmação desfaz isto.
  await ambiente.BANCO.prepare("UPDATE usuarios SET email_confirmado_em = '2026-01-01T00:00:00Z' WHERE id = ?").bind(r.usuarioId).run();
  const blog = await ambiente.BANCO.prepare("SELECT * FROM blogs WHERE id = ?").bind(r.blogId).first<Blog>();
  return { email, senha, usuarioId: r.usuarioId, blog: blog as Blog };
}

export async function entrar(email: string, senha: string): Promise<string> {
  const r = await enviarFormulario(`${PRINCIPAL}/entrar/`, { email, senha });
  const cookie = r.headers.get("set-cookie") ?? "";
  const valor = cookie.split(";")[0] ?? "";
  if (!valor.includes("=")) throw new Error(`login falhou: status ${r.status}`);
  return valor;
}

export async function ultimoEmail(para: string): Promise<{ assunto: string; texto: string } | null> {
  return ambiente.BANCO.prepare("SELECT assunto, texto FROM correio_simulado WHERE para = ? ORDER BY id DESC LIMIT 1")
    .bind(para)
    .first<{ assunto: string; texto: string }>();
}

export function linkDoEmail(texto: string): string {
  const achado = texto.match(/https?:\/\/\S+/);
  if (!achado) throw new Error("e-mail sem link");
  return achado[0];
}
