// Sessões dos autores. O cookie leva um token aleatório; o banco guarda só o hash dele.
// O cookie vale apenas no domínio principal, longe dos blogs nos subdomínios.

import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Ambiente, Usuario } from "../tipos";
import { sha256, tokenAleatorio } from "./cripto";
import { somarSegundos } from "./texto-util";

const DURACAO_SEGUNDOS = 60 * 60 * 24 * 60; // 60 dias

function nomeDoCookie(env: Ambiente): string {
  return env.AMBIENTE === "producao" ? "__Host-caramujo" : "caramujo_sessao";
}

export async function abrirSessao<E extends { Bindings: Ambiente }>(c: Context<E>, usuarioId: number): Promise<void> {
  const token = tokenAleatorio();
  await c.env.BANCO.prepare("INSERT INTO sessoes (id, usuario_id, expira_em) VALUES (?, ?, ?)")
    .bind(await sha256(token), usuarioId, somarSegundos(DURACAO_SEGUNDOS))
    .run();
  setCookie(c, nomeDoCookie(c.env), token, {
    path: "/",
    httpOnly: true,
    secure: c.env.AMBIENTE === "producao",
    sameSite: "Lax",
    maxAge: DURACAO_SEGUNDOS,
  });
}

export async function usuarioDaSessao<E extends { Bindings: Ambiente }>(c: Context<E>): Promise<Usuario | null> {
  const token = getCookie(c, nomeDoCookie(c.env));
  if (!token) return null;
  const usuario = await c.env.BANCO.prepare(
    `SELECT u.id, u.email, u.email_confirmado_em, u.idioma, u.admin, u.criado_em
       FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
      WHERE s.id = ? AND s.expira_em > ?`,
  )
    .bind(await sha256(token), new Date().toISOString())
    .first<Usuario>();
  return usuario ?? null;
}

export async function fecharSessao<E extends { Bindings: Ambiente }>(c: Context<E>): Promise<void> {
  const token = getCookie(c, nomeDoCookie(c.env));
  if (token) await c.env.BANCO.prepare("DELETE FROM sessoes WHERE id = ?").bind(await sha256(token)).run();
  deleteCookie(c, nomeDoCookie(c.env), { path: "/", secure: c.env.AMBIENTE === "producao" });
}

export async function fecharTodasAsSessoes(env: Ambiente, usuarioId: number): Promise<void> {
  await env.BANCO.prepare("DELETE FROM sessoes WHERE usuario_id = ?").bind(usuarioId).run();
}
