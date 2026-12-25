// Ponto de entrada do Worker. O endereço pedido decide quem responde:
// o domínio principal (site, painel, Varal), um subdomínio (blog) ou um domínio próprio (blog).

import { rotasDoBlog } from "./blog/rotas";
import { origemPrincipal } from "./lib/enderecos";
import { enviarCartas } from "./cartas";
import { limparTentativasAntigas } from "./lib/tentativas";
import { lembrarRenovacoesPix } from "./pagamentos/lembretes";
import { limparVisitantesAntigos } from "./lib/visitas";
import { liberarAgendados } from "./painel/publicacao";
import { politicaDoSite } from "./site/politica";
import { rotasPrincipais } from "./site/rotas";
import type { Ambiente, Blog, MensagemCarta } from "./tipos";

async function blogPorSubdominio(env: Ambiente, subdominio: string): Promise<Blog | null> {
  return env.BANCO.prepare("SELECT * FROM blogs WHERE subdominio = ?").bind(subdominio).first<Blog>();
}

async function blogPorDominio(env: Ambiente, host: string): Promise<Blog | null> {
  const limpo = host.replace(/^www\./, "");
  return env.BANCO.prepare(
    `SELECT b.* FROM blogs b JOIN dominios d ON d.blog_id = b.id
      WHERE d.situacao = 'ativo' AND (d.hostname = ? OR d.hostname = ?)`,
  )
    .bind(limpo, `www.${limpo}`)
    .first<Blog>();
}

export async function resolverBlog(env: Ambiente, host: string): Promise<Blog | null | "principal"> {
  const principal = env.DOMINIO_PRINCIPAL.toLowerCase();
  if (host === principal || host === `www.${principal}`) return "principal";
  if (host.endsWith(`.${principal}`)) {
    const sub = host.slice(0, -(principal.length + 1));
    if (sub.includes(".")) return null;
    return blogPorSubdominio(env, sub);
  }
  return blogPorDominio(env, host);
}

/** Blog suspenso pela moderação: um aviso neutro, sem dizer o motivo, até ser reativado. */
function paginaSuspensa(env: Ambiente, idioma: string): Response {
  const en = idioma === "en";
  const principal = origemPrincipal(env);
  return new Response(
    `<!doctype html><html lang="${en ? "en" : "pt-BR"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${en ? "Blog suspended" : "Blog suspenso"}</title><body style="font-family:monospace;max-width:60ch;margin:4rem auto;padding:0 1rem;line-height:1.6"><h1>${en ? "This blog is suspended" : "Este blog está suspenso"}</h1><p>${en ? "It was taken down for not following the Caramujo terms of use." : "Ele foi tirado do ar por não seguir os termos de uso do Caramujo."}</p><p><a href="${principal}/termos/">${en ? "Terms of use" : "Termos de uso"}</a> · <a href="${principal}/${en ? "en/" : ""}">${en ? "About Caramujo" : "Conhecer o Caramujo"}</a></p></body></html>`,
    { status: 410, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );
}

function paginaSemBlog(env: Ambiente): Response {
  const principal = env.AMBIENTE === "local" ? `http://${env.DOMINIO_PRINCIPAL}:8787` : `https://${env.DOMINIO_PRINCIPAL}`;
  return new Response(
    `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Endereço sem blog</title><body style="font-family:monospace;max-width:60ch;margin:4rem auto;padding:0 1rem;line-height:1.6"><h1>Nenhum blog mora neste endereço</h1><p>Talvez ele tenha mudado de nome ou ainda não exista.</p><p><a href="${principal}/">Conhecer o Caramujo</a></p></body></html>`,
    { status: 404, headers: { "content-type": "text/html; charset=utf-8" } },
  );
}

export default {
  async fetch(req: Request, env: Ambiente, ctx: ExecutionContext): Promise<Response> {
    // Em produção, todo acesso por http:// vai para https://.
    if (env.AMBIENTE === "producao" && req.url.startsWith("http://")) {
      return Response.redirect(req.url.replace(/^http:/, "https:"), 301);
    }
    return comCabecalhosDeSeguranca(await atender(req, env, ctx), env, new URL(req.url).hostname);
  },

  async queue(lote: MessageBatch<MensagemCarta>, env: Ambiente): Promise<void> {
    for (const mensagem of lote.messages) {
      await enviarCartas(env, mensagem.body);
      mensagem.ack();
    }
  },

  async scheduled(controle: ScheduledController, env: Ambiente): Promise<void> {
    if (controle.cron === "17 3 * * *") {
      await Promise.all([limparVisitantesAntigos(env), limparTentativasAntigas(env), lembrarRenovacoesPix(env)]);
      return;
    }
    await liberarAgendados(env);
  },
} satisfies ExportedHandler<Ambiente, MensagemCarta>;

/** Atende a requisição pelo endereço: domínio redirecionado, site principal ou blog. */
async function atender(req: Request, env: Ambiente, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(req.url);
  const host = url.hostname.toLowerCase();
  // Domínios de proteção da marca (por exemplo, caramujoblog.com.br) levam ao domínio principal.
  const redirecionados = (env.DOMINIOS_REDIRECIONADOS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
  if (redirecionados.includes(host.replace(/^www\./, ""))) {
    return Response.redirect(`https://${env.DOMINIO_PRINCIPAL}${url.pathname}${url.search}`, 301);
  }
  const destino = await resolverBlog(env, host);
  if (destino === "principal") return comPoliticaDoSite(await rotasPrincipais.fetch(req, env, ctx), url.pathname);
  if (!destino) return paginaSemBlog(env);
  if (destino.suspenso_em) return paginaSuspensa(env, destino.idioma);
  const resposta = comPoliticaDoBlog(await rotasDoBlog.fetch(req, { ...env, BLOG_ATUAL: destino }, ctx), env);
  // Blog com menos de uma semana fica fora dos buscadores: tira o atrativo de quem cria blogs só para aparecer no Google.
  // Vai no cabeçalho (e não no HTML guardado em cache) para valer sozinho quando a semana passa.
  // Os blogs da administração (Rastro, Acervo, Vitrine) não entram na espera. A consulta só roda na primeira semana.
  if (
    Date.now() - Date.parse(destino.criado_em) < 7 * 86400 * 1000 &&
    !(await env.BANCO.prepare("SELECT admin FROM usuarios WHERE id = ?").bind(destino.usuario_id).first<{ admin: number }>())?.admin
  ) {
    const nova = new Response(resposta.body, resposta);
    nova.headers.set("x-robots-tag", "noindex");
    return nova;
  }
  return resposta;
}

/**
 * Política de conteúdo das páginas dos blogs (segunda barreira, atrás da limpeza do CSS próprio).
 * Os blogs não têm JavaScript; o CSS vai embutido; as fontes vêm do domínio principal; as imagens podem vir
 * do Caramujo, de data: ou, nos textos em Markdown, de outros sites por https. Formulários (Cartas, Sublinhar,
 * busca e denúncia) só vão para o próprio blog.
 */
function comPoliticaDoBlog(resposta: Response, env: Ambiente): Response {
  const principal = origemPrincipal(env);
  const r = new Response(resposta.body, resposta);
  r.headers.set(
    "content-security-policy",
    [
      "default-src 'none'",
      "script-src 'none'",
      "style-src 'unsafe-inline'",
      `font-src ${principal}`,
      `img-src 'self' ${principal} data: https:`,
      `media-src ${principal}`,
      "form-action 'self'",
      "base-uri 'none'",
      "object-src 'none'",
      "frame-ancestors 'none'",
    ].join("; "),
  );
  return r;
}

/** Política de conteúdo das páginas HTML do domínio principal (ver src/site/politica.ts). */
async function comPoliticaDoSite(resposta: Response, caminho: string): Promise<Response> {
  if (!(resposta.headers.get("content-type") ?? "").startsWith("text/html") || resposta.headers.has("content-security-policy")) return resposta;
  const r = new Response(resposta.body, resposta);
  r.headers.set("content-security-policy", await politicaDoSite(caminho));
  return r;
}

/**
 * Cabeçalhos de segurança em todas as respostas: HTTPS lembrado pelo navegador (HSTS, só em produção)
 * e proibição de mostrar as páginas dentro de outro site (contra clickjacking).
 */
function comCabecalhosDeSeguranca(resposta: Response, env: Ambiente, host: string): Response {
  const r = new Response(resposta.body, resposta);
  if (env.AMBIENTE === "producao") {
    // includeSubDomains só no domínio do Caramujo: no domínio próprio de um cliente, afetaria os outros subdomínios dele.
    const nosso = host === env.DOMINIO_PRINCIPAL || host.endsWith(`.${env.DOMINIO_PRINCIPAL}`);
    r.headers.set("strict-transport-security", nosso ? "max-age=31536000; includeSubDomains" : "max-age=31536000");
  }
  r.headers.set("x-frame-options", "DENY");
  const csp = r.headers.get("content-security-policy");
  if (!csp?.includes("frame-ancestors")) r.headers.set("content-security-policy", csp ? `${csp}; frame-ancestors 'none'` : "frame-ancestors 'none'");
  r.headers.set("x-content-type-options", "nosniff");
  return r;
}
