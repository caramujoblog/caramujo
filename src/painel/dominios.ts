// Domínio próprio (plano Concha), com HTTPS automático pelo Cloudflare for SaaS.
// Em ambiente local nada sai para a internet: o domínio é dado como ativo na verificação.

import type { Ambiente, Blog } from "../tipos";
import { trocarVersaoDoBlog } from "./publicacao";

export interface Dominio {
  id: number;
  blog_id: number;
  hostname: string;
  situacao: "pendente" | "ativo" | "erro";
  id_externo: string | null;
  detalhe: string;
}

export function alvoCname(env: Ambiente): string {
  return `dominios.${env.DOMINIO_PRINCIPAL}`;
}

export function hostnameValido(env: Ambiente, entrada: string): string | null {
  const host = entrada.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!/^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)) return null;
  if (host === env.DOMINIO_PRINCIPAL || host.endsWith(`.${env.DOMINIO_PRINCIPAL}`)) return null;
  return host;
}

async function apiCloudflare(env: Ambiente, caminho: string, init: RequestInit = {}): Promise<{ success: boolean; result?: Record<string, unknown>; errors?: { message: string }[] }> {
  const r = await fetch(`https://api.cloudflare.com/client/v4/zones/${env.CLOUDFLARE_ZONA_ID}${caminho}`, {
    ...init,
    headers: { authorization: `Bearer ${env.CLOUDFLARE_TOKEN_DOMINIOS}`, "content-type": "application/json" },
  });
  return r.json();
}

function usaApiReal(env: Ambiente): boolean {
  return env.AMBIENTE === "producao" && Boolean(env.CLOUDFLARE_ZONA_ID && env.CLOUDFLARE_TOKEN_DOMINIOS);
}

/**
 * Domínios próprios funcionam de verdade? No local, sempre (tudo é simulado). Em produção, só com a zona e o token
 * do Cloudflare for SaaS configurados; sem eles, nada de fingir que o domínio está ativo.
 */
export function dominiosLigados(env: Ambiente): boolean {
  return env.AMBIENTE !== "producao" || usaApiReal(env);
}

export async function dominioDoBlog(env: Ambiente, blogId: number): Promise<Dominio | null> {
  return env.BANCO.prepare("SELECT * FROM dominios WHERE blog_id = ?").bind(blogId).first<Dominio>();
}

export async function adicionarDominio(env: Ambiente, blog: Blog, entrada: string): Promise<"ok" | "invalido" | "ocupado" | "desligado"> {
  if (!dominiosLigados(env)) return "desligado";
  const host = hostnameValido(env, entrada);
  if (!host) return "invalido";
  const dono = await env.BANCO.prepare("SELECT blog_id FROM dominios WHERE hostname = ?").bind(host).first<{ blog_id: number }>();
  if (dono && dono.blog_id !== blog.id) return "ocupado";
  await removerDominio(env, blog);
  let idExterno: string | null = "simulado";
  let detalhe = "";
  if (usaApiReal(env)) {
    const r = await apiCloudflare(env, "/custom_hostnames", {
      method: "POST",
      body: JSON.stringify({ hostname: host, ssl: { method: "http", type: "dv" } }),
    });
    idExterno = r.success ? String(r.result?.id ?? "") : null;
    detalhe = r.success ? "" : (r.errors?.[0]?.message ?? "erro");
  }
  await env.BANCO.prepare("INSERT INTO dominios (blog_id, hostname, situacao, id_externo, detalhe) VALUES (?, ?, ?, ?, ?)")
    .bind(blog.id, host, idExterno ? "pendente" : "erro", idExterno, detalhe)
    .run();
  return "ok";
}

/** Consulta o DNS público (DNS sobre HTTPS) para dizer ao autor se o CNAME já aponta para nós. */
export async function cnameAponta(env: Ambiente, host: string): Promise<boolean> {
  if (!usaApiReal(env)) return true;
  try {
    const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=CNAME`, {
      headers: { accept: "application/dns-json" },
    });
    const dados = (await r.json()) as { Answer?: { data: string }[] };
    return (dados.Answer ?? []).some((a) => a.data.replace(/\.$/, "") === alvoCname(env));
  } catch {
    return false;
  }
}

export async function verificarDominio(env: Ambiente, blog: Blog): Promise<Dominio | null> {
  const dominio = await dominioDoBlog(env, blog.id);
  if (!dominio) return null;
  let situacao: Dominio["situacao"] = dominio.situacao;
  let detalhe = "";
  if (!dominiosLigados(env)) {
    situacao = "pendente";
  } else if (!usaApiReal(env)) {
    situacao = "ativo";
  } else if (dominio.id_externo) {
    const r = await apiCloudflare(env, `/custom_hostnames/${dominio.id_externo}`);
    const status = String(r.result?.status ?? "");
    const ssl = String((r.result?.ssl as { status?: string } | undefined)?.status ?? "");
    if (status === "active" && ssl === "active") situacao = "ativo";
    else {
      situacao = "pendente";
      detalhe = (await cnameAponta(env, dominio.hostname)) ? "certificado" : "dns";
    }
  }
  await env.BANCO.prepare("UPDATE dominios SET situacao = ?, detalhe = ?, verificado_em = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?")
    .bind(situacao, detalhe, dominio.id)
    .run();
  if (situacao === "ativo" && dominio.situacao !== "ativo") await trocarVersaoDoBlog(env, blog.id);
  return { ...dominio, situacao, detalhe };
}

export async function removerDominio(env: Ambiente, blog: Blog): Promise<void> {
  const dominio = await dominioDoBlog(env, blog.id);
  if (!dominio) return;
  if (usaApiReal(env) && dominio.id_externo) {
    await apiCloudflare(env, `/custom_hostnames/${dominio.id_externo}`, { method: "DELETE" });
  }
  await env.BANCO.prepare("DELETE FROM dominios WHERE id = ?").bind(dominio.id).run();
  await trocarVersaoDoBlog(env, blog.id);
}
