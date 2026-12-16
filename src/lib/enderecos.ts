// Endereços públicos do site principal e de cada blog.

import type { Ambiente, Blog } from "../tipos";

function esquemaEPorta(env: Ambiente): { esquema: string; porta: string } {
  return env.AMBIENTE === "local" ? { esquema: "http", porta: ":8787" } : { esquema: "https", porta: "" };
}

export function origemPrincipal(env: Ambiente): string {
  const { esquema, porta } = esquemaEPorta(env);
  return `${esquema}://${env.DOMINIO_PRINCIPAL}${porta}`;
}

export function origemDoSubdominio(env: Ambiente, subdominio: string): string {
  const { esquema, porta } = esquemaEPorta(env);
  return `${esquema}://${subdominio}.${env.DOMINIO_PRINCIPAL}${porta}`;
}

/** Endereço canônico do blog: o domínio próprio, se estiver ativo; senão, o subdomínio. */
export async function origemDoBlog(env: Ambiente, blog: Pick<Blog, "id" | "subdominio">): Promise<string> {
  const dominio = await env.BANCO.prepare("SELECT hostname FROM dominios WHERE blog_id = ? AND situacao = 'ativo'")
    .bind(blog.id)
    .first<{ hostname: string }>();
  return dominio ? `https://${dominio.hostname}` : origemDoSubdominio(env, blog.subdominio);
}
