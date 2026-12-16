// Onde as imagens ficam guardadas. Usa o R2 quando ele está ligado (binding IMAGENS);
// senão, usa o Workers KV (binding IMAGENS_KV), que funciona no plano grátis sem cartão.

import type { Ambiente } from "../tipos";

export interface ArquivoGuardado {
  corpo: ReadableStream | ArrayBuffer;
  tipo: string;
}

export async function guardarArquivo(env: Ambiente, chave: string, dados: ArrayBuffer, tipo: string): Promise<void> {
  if (env.IMAGENS) {
    await env.IMAGENS.put(chave, dados, { httpMetadata: { contentType: tipo } });
    return;
  }
  if (!env.IMAGENS_KV) throw new Error("Nenhum armazenamento de imagens configurado.");
  await env.IMAGENS_KV.put(chave, dados, { metadata: { tipo } });
}

export async function lerArquivo(env: Ambiente, chave: string): Promise<ArquivoGuardado | null> {
  if (env.IMAGENS) {
    const objeto = await env.IMAGENS.get(chave);
    return objeto ? { corpo: objeto.body, tipo: objeto.httpMetadata?.contentType ?? "application/octet-stream" } : null;
  }
  if (!env.IMAGENS_KV) return null;
  const r = await env.IMAGENS_KV.getWithMetadata<{ tipo: string }>(chave, "arrayBuffer");
  return r.value ? { corpo: r.value, tipo: r.metadata?.tipo ?? "application/octet-stream" } : null;
}

export async function apagarArquivos(env: Ambiente, chaves: string[]): Promise<void> {
  if (!chaves.length) return;
  if (env.IMAGENS) {
    for (let i = 0; i < chaves.length; i += 500) await env.IMAGENS.delete(chaves.slice(i, i + 500));
    return;
  }
  if (env.IMAGENS_KV) for (const chave of chaves) await env.IMAGENS_KV.delete(chave);
}
