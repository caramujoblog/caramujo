// Rotas do domínio principal: site, contas, Escrivaninha, Varal, imagens, fontes e pagamentos.

import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { rotasDeConta, type Variaveis } from "../contas/rotas";
import { origemDoSubdominio, origemPrincipal } from "../lib/enderecos";
import { lerArquivo } from "../lib/armazem";
import { html, respostaHtml } from "../lib/html";
import { usuarioDaSessao } from "../lib/sessao";
import { contatoDoVendedor } from "../lib/vendedor";
import { vagasFundador } from "../lib/planos";
import { rotasDePagamento } from "../pagamentos/rotas";
import { rotasDaEscrivaninha } from "../painel/rotas";
import type { Ambiente, Idioma } from "../tipos";
import { rotasDoVaral } from "../varal/rotas";
import { FAVICON_SVG, molduraDoSite, PARES } from "./moldura";
import { MARCA_SELO_SVG, marcaSeloSvg } from "../lib/marca";
import { TEMAS } from "../temas/temas";
import { ajuda, apresentacao, oQueE, planos, scriptEndereco } from "./paginas";
import { blogsDaLista, paginaBlogs } from "./blogs";

export const rotasPrincipais = new Hono<{ Bindings: Ambiente; Variables: Variaveis }>({ strict: false });

// Formulários só são aceitos se vierem do próprio domínio principal.
// O webhook de pagamento fica de fora: ele é autenticado por assinatura.
rotasPrincipais.use("*", async (c, next) => {
  if (c.req.path.startsWith("/pagamentos/webhook")) return next();
  return csrf({ origin: (origem) => origem === origemPrincipal(c.env) })(c, next);
});

rotasPrincipais.use("*", async (c, next) => {
  c.set("usuario", await usuarioDaSessao(c));
  await next();
});

// Fontes: servidas para todos os blogs, com cache de um ano e CORS aberto.
rotasPrincipais.get("/fontes/:arquivo", async (c) => {
  const resposta = await c.env.ARQUIVOS.fetch(c.req.raw);
  if (!resposta.ok) return resposta;
  const copia = new Response(resposta.body, resposta);
  copia.headers.set("access-control-allow-origin", "*");
  copia.headers.set("cache-control", "public, max-age=31536000, immutable");
  return copia;
});

rotasPrincipais.get("/favicon.svg", () =>
  new Response(FAVICON_SVG, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400" } }),
);
rotasPrincipais.get("/robots.txt", (c) =>
  c.text(`User-agent: *\nDisallow: /escrivaninha/\nDisallow: /entrar/\nDisallow: /varal/curadoria/\n\nSitemap: ${origemPrincipal(c.env)}/sitemap.xml\n`, 200, { "cache-control": "public, max-age=86400" }),
);
rotasPrincipais.get("/sitemap.xml", (c) => {
  const o = origemPrincipal(c.env);
  const enderecos = [...PARES.flat(), "/varal/", "/dados-do-vendedor/"];
  const corpo = `<?xml version="1.0" encoding="utf-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${enderecos.map((e) => `<url><loc>${o}${e}</loc></url>`).join("\n")}\n</urlset>\n`;
  return new Response(corpo, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
});
rotasPrincipais.get("/marca.svg", () =>
  new Response(MARCA_SELO_SVG, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=604800", "access-control-allow-origin": "*" } }),
);
// A marca do selo nas cores de cada tema (a fita no "@", a tinta no rastro), para seguir o blog em volta.
rotasPrincipais.get("/marca/:arquivo", (c) => {
  const tema = TEMAS.find((t) => `${t.id}.svg` === c.req.param("arquivo"));
  if (!tema) return c.notFound();
  return new Response(marcaSeloSvg(tema.claro, tema.escuro), {
    headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=604800", "access-control-allow-origin": "*" },
  });
});
rotasPrincipais.get("/favicon.ico", (c) => c.redirect("/favicon.svg", 301));

// Imagens dos blogs, guardadas no R2.
rotasPrincipais.get("/i/*", async (c) => {
  const chave = c.req.path.slice(3);
  if (!/^[a-z0-9]+\/[a-zA-Z0-9_-]+\.(?:jpg|png|webp|gif|pdf|mp3)$/.test(chave)) return c.notFound();
  const objeto = await lerArquivo(c.env, chave);
  if (!objeto) return c.notFound();
  const cabecalhos: Record<string, string> = {
    "content-type": objeto.tipo,
    "cache-control": "public, max-age=31536000, immutable",
    "access-control-allow-origin": "*",
    "x-content-type-options": "nosniff",
    // Aberto direto no navegador, o arquivo não roda nada nem lê nada do domínio principal.
    "content-security-policy": "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox",
  };
  // PDF é baixado, e não aberto no domínio principal: um PDF pode ter scripts e formulários.
  if (chave.endsWith(".pdf")) cabecalhos["content-disposition"] = "attachment";
  return new Response(objeto.corpo, { headers: cabecalhos });
});

function paginaDoSite(c: { env: Ambiente; get(chave: "usuario"): Variaveis["usuario"] }, idioma: Idioma, atual: string, titulo: string, descricao: string, conteudo: ReturnType<typeof html>, scripts?: string[], capa = false) {
  return respostaHtml(
    molduraDoSite({ titulo, descricao, idioma, atual, usuario: c.get("usuario"), origem: origemPrincipal(c.env), scripts, capa }, conteudo),
    200,
    { "cache-control": "public, max-age=300" },
  );
}

/** Endereço do blog de exemplo da página inicial, só se ele já tiver algum texto publicado. */
// Em inglês, o exemplo é o Caramujo Trail (blog oficial em inglês), se existir com textos.
async function blogDeExemplo(env: Ambiente, subdominio = env.BLOG_EXEMPLO): Promise<string | undefined> {
  if (!subdominio) return undefined;
  const b = await env.BANCO.prepare(
    `SELECT b.subdominio FROM blogs b WHERE b.subdominio = ? AND EXISTS (
       SELECT 1 FROM textos t WHERE t.blog_id = b.id AND t.tipo = 'texto' AND t.situacao = 'publicado' AND t.visivel_em IS NOT NULL)`,
  )
    .bind(subdominio)
    .first<{ subdominio: string }>();
  return b ? `${origemDoSubdominio(env, b.subdominio)}/` : undefined;
}

rotasPrincipais.get("/", (c) =>
  paginaDoSite(c, "pt-BR", "/", "Caramujo: blogs de texto, leves e sem rastreadores",
    "Crie um blog de texto em um minuto. Páginas leves, que abrem rápido, de graça e sem anúncios. O blog é seu.",
    apresentacao("pt-BR", c.env.DOMINIO_PRINCIPAL), [scriptEndereco()], true),
);
rotasPrincipais.get("/en", (c) =>
  paginaDoSite(c, "en", "/en/", "Caramujo: light text blogs with no trackers",
    "Start a text blog in a minute. Light pages that open fast, free and with no ads. The blog is yours.",
    apresentacao("en", c.env.DOMINIO_PRINCIPAL), [scriptEndereco()], true),
);
rotasPrincipais.get("/o-que-e", async (c) =>
  paginaDoSite(c, "pt-BR", "/o-que-e/", "O que é o Caramujo", "Blogs de texto com páginas leves, CSS próprio, RSS e exportação em Markdown.",
    oQueE("pt-BR", c.env.DOMINIO_PRINCIPAL, await blogDeExemplo(c.env))),
);
rotasPrincipais.get("/en/about", async (c) =>
  paginaDoSite(c, "en", "/en/about/", "What Caramujo is", "Text blogs with light pages, your own CSS, RSS and Markdown export.",
    oQueE("en", c.env.DOMINIO_PRINCIPAL, (await blogDeExemplo(c.env, "trail")) ?? (await blogDeExemplo(c.env)))),
);
rotasPrincipais.get("/planos", async (c) =>
  paginaDoSite(c, "pt-BR", "/planos/", "Planos | Caramujo", "O Caramujo é grátis. O plano Concha inclui domínio próprio e Cartas por e-mail.", planos("pt-BR", await vagasFundador(c.env), c.req.query("em-breve") === "1", `${origemDoSubdominio(c.env, "vitrine")}/`)),
);
rotasPrincipais.get("/en/pricing", async (c) =>
  paginaDoSite(c, "en", "/en/pricing/", "Pricing | Caramujo", "Caramujo is free. The Concha plan adds a custom domain and Letters by email.", planos("en", await vagasFundador(c.env), false, `${origemDoSubdominio(c.env, "vitrine")}/`)),
);
rotasPrincipais.get("/blogs", async (c) =>
  paginaDoSite(c, "pt-BR", "/blogs/", "Blogs | Caramujo", "Os blogs abertos do Caramujo, em ordem sorteada a cada semana.", paginaBlogs(c.env, "pt-BR", await blogsDaLista(c.env), Number(c.req.query("pagina")) || 1)),
);
rotasPrincipais.get("/en/blogs", async (c) =>
  paginaDoSite(c, "en", "/en/blogs/", "Blogs | Caramujo", "The open blogs on Caramujo, shuffled every week.", paginaBlogs(c.env, "en", await blogsDaLista(c.env), Number(c.req.query("pagina")) || 1)),
);
rotasPrincipais.get("/ajuda", (c) =>
  paginaDoSite(c, "pt-BR", "/ajuda/", "Ajuda | Caramujo", "Como criar, escrever, ligar um domínio e exportar.", ajuda("pt-BR", c.env.DOMINIO_PRINCIPAL)),
);
rotasPrincipais.get("/en/help", (c) =>
  paginaDoSite(c, "en", "/en/help/", "Help | Caramujo", "How to start, write, connect a domain and export.", ajuda("en", c.env.DOMINIO_PRINCIPAL)),
);

// A página Comparar saiu do site; os endereços antigos levam ao "O que é".
rotasPrincipais.get("/comparar", (c) => c.redirect("/o-que-e/", 301));
rotasPrincipais.get("/en/compare", (c) => c.redirect("/en/about/", 301));
rotasPrincipais.get("/termos", (c) =>
  paginaDoSite(c, "pt-BR", "/termos/", "Termos de uso | Caramujo", "Regras de uso do Caramujo.", html`<h1>Termos de uso</h1>
<p>Valem a partir de 16 de dezembro de 2026. Ao criar uma conta, você concorda com eles.</p>
<h2>O que você publica</h2>
<p>Você é responsável pelo que escreve e publica no seu blog, e precisa ter os direitos sobre os textos e as imagens que usa. O texto continua sendo seu: o Caramujo só o guarda e o mostra no endereço que você escolheu.</p>
<h2>O que não é permitido</h2>
<ul>
<li>links ou arquivos com vírus, golpes, páginas falsas para roubar senhas ou dados;</li>
<li>discurso de ódio, discriminação, ameaças e assédio a pessoas ou grupos;</li>
<li>imagens íntimas de alguém sem o consentimento dessa pessoa;</li>
<li>qualquer conteúdo sexual envolvendo menores de idade;</li>
<li>outros conteúdos ilegais pela lei brasileira;</li>
<li>textos ou imagens de outras pessoas publicados sem permissão;</li>
<li>se passar por outra pessoa ou instituição;</li>
<li>spam: blogs feitos só para divulgar produtos, links ou serviços, sem texto próprio;</li>
<li>usar o CSS próprio para esconder ou cobrir o link "Denunciar este blog" ou, fora da Concha, a assinatura "Escrito no Caramujo".</li>
</ul>
<h2>Contas novas</h2>
<p>Para publicar, é preciso confirmar o e-mail. Na primeira semana, o blog fica fora dos buscadores, e textos que parecem só divulgação são revistos pela equipe.</p>
<h2>Denúncias</h2>
<p>Todo blog tem, no rodapé, o link "Denunciar este blog". A denúncia chega à equipe do Caramujo, e quem escreve o blog não fica sabendo quem denunciou. Também é possível escrever para ajuda@${c.env.DOMINIO_PRINCIPAL}.</p>
<h2>Links</h2>
<p>Na hora de publicar, os endereços dos links do texto são conferidos numa lista pública de sites conhecidos por vírus e golpes. Se algum aparecer nela, o texto não é publicado até o link sair; o rascunho continua salvo. Links nos textos levam a marcação "ugc nofollow", que avisa aos buscadores que foram postos por quem escreve e não são recomendação do Caramujo.</p>
<h2>Suspensão</h2>
<p>Blogs que não seguem estes termos podem ser suspensos: saem do ar, da lista de blogs e do Varal, e no lugar aparece um aviso de suspensão. Nos casos graves, como golpe, vírus, imagem íntima sem consentimento ou conteúdo envolvendo menores, a suspensão é imediata. Nos demais, avisamos antes por e-mail sempre que possível. Quem discordar de uma suspensão pode escrever para ajuda@${c.env.DOMINIO_PRINCIPAL}; o blog volta ao ar se o problema for resolvido ou se a suspensão tiver sido um engano. Em todos os casos, você pode pedir a exportação dos seus textos.</p>
<h2>Seus dados</h2>
<p>Você pode exportar e apagar seus dados a qualquer momento, pela Escrivaninha. Como os dados são tratados está na <a href="/privacidade/">política de privacidade</a>.</p>`),
);
rotasPrincipais.get("/privacidade", (c) =>
  paginaDoSite(c, "pt-BR", "/privacidade/", "Privacidade | Caramujo", "Que dados o Caramujo guarda e por quê.", html`<h1>Política de privacidade</h1>
<p>Vale a partir de 16 de dezembro de 2026, conforme a Lei Geral de Proteção de Dados (LGPD).</p>
<h2>Autores</h2>
<p>Guardamos e-mail, senha (só em forma de hash), os blogs, textos e imagens que você publica e os dados da assinatura paga. O cookie de sessão serve apenas para manter você conectado.</p>
<h2>Leitores</h2>
<p>Não usamos cookies nem scripts de rastreamento. A página de cadastro carrega o Turnstile, verificador anti-robô da Cloudflare, para barrar contas automáticas. Para contar visitas guardamos país, tipo de aparelho e site de origem. O IP é transformado num código que muda todo dia e não pode ser revertido. Quem assina as Cartas tem o e-mail guardado até cancelar.</p>
<h2>Cópia do que você escreve</h2>
<p>Enquanto você escreve na Escrivaninha, o editor guarda uma cópia do título e do texto no próprio navegador, para nada se perder se a página fechar. Essa cópia não sai do seu aparelho e é apagada quando você salva, publica ou clica em "Descartar". Num computador compartilhado, salve ou descarte antes de sair.</p>
<h2>Denúncias</h2>
<p>Quem denuncia um blog informa o motivo e, se quiser, um e-mail para resposta. Guardamos a denúncia para analisar e decidir; quem escreve o blog denunciado não vê quem denunciou.</p>
<h2>Serviços que tratam dados</h2>
<p>O site roda na Cloudflare, que guarda o banco de dados e as imagens. Os e-mails (confirmação de conta e Cartas) saem pelo Resend. Os pagamentos passam pela Stripe, que recebe os dados do cartão ou do Pix; o Caramujo não vê nem guarda número de cartão.</p>
<h2>Seus direitos</h2>
<p>Você pode baixar ou apagar seus dados pela Escrivaninha, ou escrever para ajuda@${c.env.DOMINIO_PRINCIPAL}.</p>`),
);

rotasPrincipais.get("/en/terms", (c) =>
  paginaDoSite(c, "en", "/en/terms/", "Terms of use | Caramujo", "Rules for using Caramujo.", html`<h1>Terms of use</h1>
<p>In effect from December 16, 2026. By creating an account, you agree to them. This is a translation; if it differs from the <a href="/termos/">Portuguese version</a>, the Portuguese version prevails.</p>
<h2>What you publish</h2>
<p>You are responsible for what you write and publish on your blog, and you need the rights to the texts and images you use. Your writing remains yours: Caramujo only stores it and shows it at the address you chose.</p>
<h2>What is not allowed</h2>
<ul>
<li>links or files with malware, scams, or fake pages made to steal passwords or data;</li>
<li>hate speech, discrimination, threats and harassment of people or groups;</li>
<li>intimate images of someone without that person's consent;</li>
<li>any sexual content involving minors;</li>
<li>other content that is illegal under Brazilian law;</li>
<li>other people's texts or images published without permission;</li>
<li>impersonating another person or organization;</li>
<li>spam: blogs made only to promote products, links or services, with no writing of their own;</li>
<li>using custom CSS to hide or cover the "Report this blog" link or, outside Concha, the "Written on Caramujo" signature.</li>
</ul>
<h2>New accounts</h2>
<p>Publishing requires a confirmed email. During its first week a blog stays out of search engines, and posts that look like plain advertising are reviewed by the team.</p>
<h2>Reports</h2>
<p>Every blog has a "Report this blog" link in its footer. Reports go to the Caramujo team, and the writer of the blog does not learn who sent them. You can also write to ajuda@${c.env.DOMINIO_PRINCIPAL}.</p>
<h2>Links</h2>
<p>When a post is published, the addresses it links to are checked against a public list of sites known for malware and scams. If one is on the list, the post is not published until the link is removed; the draft stays saved. Links in posts carry the "ugc nofollow" mark, which tells search engines they were added by the writer and are not an endorsement by Caramujo.</p>
<h2>Suspension</h2>
<p>Blogs that break these terms may be suspended: they go offline, leave the blog list and the Varal, and a suspension notice appears in their place. In serious cases, such as scams, malware, intimate images without consent or content involving minors, suspension is immediate. In other cases we warn by email first whenever possible. If you disagree with a suspension, write to ajuda@${c.env.DOMINIO_PRINCIPAL}; the blog comes back if the problem is solved or the suspension was a mistake. In every case you can ask for an export of your writing.</p>
<h2>Your data</h2>
<p>You can export and delete your data at any time from the Desk. How data is handled is described in the <a href="/en/privacy/">privacy policy</a>.</p>`),
);
rotasPrincipais.get("/en/privacy", (c) =>
  paginaDoSite(c, "en", "/en/privacy/", "Privacy | Caramujo", "What data Caramujo keeps and why.", html`<h1>Privacy policy</h1>
<p>In effect from December 16, 2026, under Brazil's General Data Protection Law (LGPD). This is a translation; if it differs from the <a href="/privacidade/">Portuguese version</a>, the Portuguese version prevails.</p>
<h2>Writers</h2>
<p>We keep your email, your password (only as a hash), the blogs, posts and images you publish, and the details of a paid subscription. The session cookie only keeps you logged in.</p>
<h2>Readers</h2>
<p>We use no cookies and no tracking scripts. The sign-up page loads Turnstile, Cloudflare's anti-bot check, to stop automated accounts. To count visits we keep the country, device type and referring site. The IP address is turned into a code that changes every day and cannot be reversed. People who subscribe to Letters have their email kept until they unsubscribe.</p>
<h2>Copy of what you write</h2>
<p>While you write at the Desk, the editor keeps a copy of the title and text in your own browser, so nothing is lost if the page closes. That copy never leaves your device and is deleted when you save, publish or click "Discard". On a shared computer, save or discard before leaving.</p>
<h2>Reports</h2>
<p>People who report a blog give a reason and, if they want, an email for a reply. We keep the report to review and decide; the writer of the reported blog does not see who reported it.</p>
<h2>Services that handle data</h2>
<p>The site runs on Cloudflare, which stores the database and images. Emails (account confirmation and Letters) are sent through Resend. Payments go through Stripe, which receives the card or Pix details; Caramujo never sees or stores card numbers.</p>
<h2>Your rights</h2>
<p>You can download or delete your data from the Desk, or write to ajuda@${c.env.DOMINIO_PRINCIPAL}.</p>`),
);

rotasPrincipais.get("/dados-do-vendedor", (c) =>
  paginaDoSite(c, "pt-BR", "/dados-do-vendedor/", "Dados do vendedor | Caramujo", "Quem vende o plano Concha.", html`<h1>Dados do vendedor</h1>
<p>Informações exigidas pelo Decreto 7.962/2013 para vendas pela internet.</p>
<p>Quem vende a Concha é uma pessoa física. Os dados dela aparecem na tela de assinatura, dentro da Escrivaninha, e vão completos no e-mail que confirma o pagamento.</p>
<p>Contato: ${contatoDoVendedor(c.env)}</p>
<p>Pagamentos processados pela Stripe. Direito de arrependimento: até 7 dias depois da primeira cobrança, o cancelamento pela Escrivaninha devolve o valor inteiro.</p>`),
);

rotasPrincipais.route("/", rotasDeConta);
rotasPrincipais.route("/escrivaninha", rotasDaEscrivaninha);
rotasPrincipais.route("/varal", rotasDoVaral);
rotasPrincipais.route("/pagamentos", rotasDePagamento);

rotasPrincipais.notFound((c) =>
  respostaHtml(
    molduraDoSite({ titulo: "Página não encontrada | Caramujo", origem: origemPrincipal(c.env), usuario: c.get("usuario") },
      html`<h1>Página não encontrada</h1><p>Este endereço não existe. <a href="/">Voltar para o início</a></p>`),
    404,
  ),
);
