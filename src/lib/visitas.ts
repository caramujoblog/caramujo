// Estatísticas sem cookie e sem JavaScript: a visita é contada no servidor, quando a página é pedida.
// Do leitor guardamos o país, o tipo de aparelho e o site de origem. O IP vira um hash que muda todo dia.

import type { Ambiente, Blog } from "../tipos";
import { hashDoDia } from "./cripto";
import { ipDaRequisicao } from "./tentativas";

const ROBOS = /bot|crawl|spider|slurp|fetch|preview|monitor|curl|wget|python|httpclient|headless|lighthouse|feed|rss/i;

export function ehRobo(agente: string): boolean {
  return !agente || ROBOS.test(agente);
}

export function tipoDeAparelho(agente: string): string {
  if (/ipad|tablet/i.test(agente)) return "tablet";
  if (/mobi|android|iphone/i.test(agente)) return "celular";
  return "computador";
}

export function origemDaVisita(referencia: string | null, hostAtual: string): string {
  if (!referencia) return "";
  try {
    const host = new URL(referencia).hostname.replace(/^www\./, "");
    return host === hostAtual.replace(/^www\./, "") ? "" : host.slice(0, 100);
  } catch {
    return "";
  }
}

export async function registrarVisita(env: Ambiente, blog: Blog, req: Request, caminho: string): Promise<void> {
  const agente = req.headers.get("user-agent") ?? "";
  if (ehRobo(agente)) return;
  const url = new URL(req.url);
  const dia = new Date().toISOString().slice(0, 10);
  const pais = String((req as Request & { cf?: { country?: string } }).cf?.country ?? "").slice(0, 2);
  const origem = origemDaVisita(req.headers.get("referer"), url.hostname);
  const aparelho = tipoDeAparelho(agente);
  const hash = await hashDoDia(ipDaRequisicao(req) + "|" + agente, env.SEGREDO_HASH);

  const novo = await env.BANCO.prepare("INSERT OR IGNORE INTO visitantes_dia (blog_id, dia, hash) VALUES (?, ?, ?)")
    .bind(blog.id, dia, hash)
    .run();
  const unico = novo.meta.changes > 0 ? 1 : 0;
  await env.BANCO.prepare(
    `INSERT INTO visitas_dia (blog_id, dia, caminho, origem, pais, aparelho, visitas, unicos)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?)
     ON CONFLICT (blog_id, dia, caminho, origem, pais, aparelho)
     DO UPDATE SET visitas = visitas + 1, unicos = unicos + excluded.unicos`,
  )
    .bind(blog.id, dia, caminho.slice(0, 200), origem, pais, aparelho, unico)
    .run();
}

/** Apaga os hashes de dias anteriores: depois do dia, eles não servem para nada. */
export async function limparVisitantesAntigos(env: Ambiente): Promise<void> {
  const hoje = new Date().toISOString().slice(0, 10);
  await env.BANCO.prepare("DELETE FROM visitantes_dia WHERE dia < ?").bind(hoje).run();
}
