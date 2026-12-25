// Feeds Atom e RSS 2.0 de um blog, escritos à mão (sem dependência).

import { escapar } from "../lib/html";
import type { Blog, Texto } from "../tipos";

function dataRfc822(iso: string): string {
  return new Date(iso).toUTCString();
}

function limparXml(texto: string): string {
  // Remove caracteres de controle que o XML não aceita.
  return texto.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "");
}

export function atom(blog: Blog, base: string, lista: Texto[]): string {
  const atualizado = lista[0]?.publicado_em ?? blog.criado_em;
  const entradas = lista
    .map((x) => {
      const url = `${base}/${x.slug}/`;
      return `<entry>
<title>${escapar(x.titulo)}</title>
<link href="${escapar(url)}"/>
<id>${escapar(url)}</id>
<published>${x.publicado_em}</published>
<updated>${x.atualizado_em > (x.publicado_em ?? "") ? x.atualizado_em : x.publicado_em}</updated>
<summary>${escapar(x.resumo)}</summary>
<content type="html">${escapar(limparXml(x.corpo_html))}</content>
</entry>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${blog.idioma}">
<title>${escapar(blog.titulo)}</title>
<subtitle>${escapar(blog.apresentacao)}</subtitle>
<link href="${escapar(base)}/"/>
<link rel="self" href="${escapar(base)}/feed/"/>
<id>${escapar(base)}/</id>
<updated>${atualizado}</updated>
<author><name>${escapar(blog.titulo)}</name></author>
<generator>Caramujo</generator>
${entradas}
</feed>`;
}

export function rss(blog: Blog, base: string, lista: Texto[]): string {
  const itens = lista
    .map((x) => {
      const url = `${base}/${x.slug}/`;
      return `<item>
<title>${escapar(x.titulo)}</title>
<link>${escapar(url)}</link>
<guid isPermaLink="true">${escapar(url)}</guid>
<pubDate>${dataRfc822(x.publicado_em ?? x.atualizado_em)}</pubDate>
<description>${escapar(limparXml(x.corpo_html))}</description>
</item>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${escapar(blog.titulo)}</title>
<link>${escapar(base)}/</link>
<description>${escapar(blog.apresentacao || blog.titulo)}</description>
<language>${blog.idioma}</language>
<atom:link href="${escapar(base)}/feed/rss/" rel="self" type="application/rss+xml"/>
<generator>Caramujo</generator>
${itens}
</channel>
</rss>`;
}

// Robôs de IA conhecidos, bloqueados por padrão (o autor pode liberar no painel).
const ROBOS_IA = [
  "GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-Web", "anthropic-ai", "CCBot",
  "Google-Extended", "Applebot-Extended", "PerplexityBot", "Bytespider", "Amazonbot", "meta-externalagent",
  "Diffbot", "cohere-ai", "Omgilibot",
];

export function robots(blog: Blog, base: string): string {
  const bloqueio = blog.bloquear_robos_ia
    ? ROBOS_IA.map((r) => `User-agent: ${r}\nDisallow: /\n`).join("\n") + "\n"
    : "";
  return `${bloqueio}User-agent: *\nDisallow: /busca/\n\nSitemap: ${base}/sitemap.xml\n`;
}

export function sitemap(base: string, lista: Pick<Texto, "slug" | "atualizado_em">[]): string {
  const urls = [`<url><loc>${escapar(base)}/</loc></url>`, `<url><loc>${escapar(base)}/todos/</loc></url>`]
    .concat(lista.map((x) => `<url><loc>${escapar(`${base}/${x.slug}/`)}</loc><lastmod>${x.atualizado_em.slice(0, 10)}</lastmod></url>`))
    .join("\n");
  return `<?xml version="1.0" encoding="utf-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
