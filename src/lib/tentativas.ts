// Limite simples de tentativas por chave (por exemplo, "login:IP") numa janela de tempo.

import type { Ambiente } from "../tipos";

export async function dentroDoLimite(
  env: Ambiente,
  chave: string,
  maximo: number,
  janelaSegundos: number,
): Promise<boolean> {
  const desde = new Date(Date.now() - janelaSegundos * 1000).toISOString();
  const linha = await env.BANCO.prepare("SELECT COUNT(*) AS n FROM tentativas WHERE chave = ? AND momento > ?")
    .bind(chave, desde)
    .first<{ n: number }>();
  if ((linha?.n ?? 0) >= maximo) return false;
  await env.BANCO.prepare("INSERT INTO tentativas (chave, momento) VALUES (?, ?)")
    .bind(chave, new Date().toISOString())
    .run();
  return true;
}

export async function limparTentativasAntigas(env: Ambiente): Promise<void> {
  const limite = new Date(Date.now() - 2 * 86400 * 1000).toISOString();
  await env.BANCO.prepare("DELETE FROM tentativas WHERE momento < ?").bind(limite).run();
}

export function ipDaRequisicao(req: Request): string {
  return req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "0.0.0.0";
}
