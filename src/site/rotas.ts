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
import { ajuda, apresentacao, planos, scriptEndereco } from "./paginas";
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

function paginaDoSite(c: { env: Ambiente; get(chave: "usuario"): Variaveis["usuario"] }, idioma: Idioma, atual: string, titulo: string, descricao: string, conteudo: ReturnType<typeof html>, scripts?: string) {
  return respostaHtml(
    molduraDoSite({ titulo, descricao, idioma, atual, usuario: c.get("usuario"), origem: origemPrincipal(c.env), scripts }, conteudo),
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

rotasPrincipais.get("/", async (c) =>
  paginaDoSite(c, "pt-BR", "/", "Caramujo: blogs de texto, leves e sem rastreadores",
    "Crie um blog de texto em um minuto. Páginas leves, sem anúncios e sem rastreadores.",
    apresentacao("pt-BR", c.env.DOMINIO_PRINCIPAL, await blogDeExemplo(c.env)), scriptEndereco()),
);
rotasPrincipais.get("/en", async (c) =>
  paginaDoSite(c, "en", "/en/", "Caramujo: light text blogs with no trackers",
    "Start a text blog in a minute. Light pages, no ads, no trackers.",
    apresentacao("en", c.env.DOMINIO_PRINCIPAL, (await blogDeExemplo(c.env, "trail")) ?? (await blogDeExemplo(c.env))), scriptEndereco()),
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

rotasPrincipais.get("/comparar", (c) =>
  paginaDoSite(c, "pt-BR", "/comparar/", "Caramujo, Substack, Medium e Instagram | Caramujo", "O que muda para quem escreve: quem decide quem lê, quanto custa e como levar os textos embora.", html`<h1>Caramujo, Substack, Medium e Instagram</h1>
<p>Os quatro servem para publicar texto, mas cada um trata quem escreve de um jeito. A tabela compara só o que importa para quem escreve e lê. As informações dos outros serviços são de dezembro de 2026 e podem mudar; confira nos sites deles.</p>
<div class="tabela-larga" style="overflow-x:auto"><table class="comparacao">
<thead><tr><th scope="col"></th><th scope="col">Caramujo</th><th scope="col">Substack</th><th scope="col">Medium</th><th scope="col">Instagram</th></tr></thead>
<tbody>
<tr><th scope="row">Custo para escrever</th><td>grátis; a Concha custa R$ 12 por mês ou R$ 96 por ano</td><td>grátis; fica com 10% das assinaturas pagas</td><td>grátis</td><td>grátis</td></tr>
<tr><th scope="row">Quem decide quem lê</th><td>quem tem o endereço, o RSS ou assina as Cartas; não há algoritmo</td><td>e-mail para assinantes, mais as recomendações do app</td><td>o algoritmo e a curadoria da plataforma</td><td>o algoritmo do feed</td></tr>
<tr><th scope="row">Anúncios</th><td>não</td><td>não</td><td>não</td><td>sim</td></tr>
<tr><th scope="row">Curtidas e números públicos</th><td>não; só quem escreve vê quantas pessoas sublinharam</td><td>curtidas e comentários</td><td>aplausos e comentários</td><td>curtidas e comentários</td></tr>
<tr><th scope="row">Texto longo</th><td>sim</td><td>sim</td><td>sim</td><td>a legenda vai até 2.200 caracteres</td></tr>
<tr><th scope="row">Levar os textos embora</th><td>um clique, em Markdown, com imagens e assinantes</td><td>exporta textos e lista de assinantes</td><td>download dos dados em HTML</td><td>download dos dados, com fotos e legendas</td></tr>
</tbody>
</table></div>
<h2>Quando outro lugar faz mais sentido</h2>
<p>Se você quer cobrar assinatura dos leitores, o Substack faz isso e o Caramujo não. Se o seu trabalho é imagem, o Instagram mostra imagem melhor. Se você quer que a plataforma leve seus textos a desconhecidos, o algoritmo do Medium faz isso, com as regras dele. O Caramujo é para quem quer um endereço próprio, sem disputa por atenção, e a garantia de sair quando quiser.</p>
<h2>Como trazer seus textos</h2>
<p>Ainda não há importação automática. O caminho é baixar seus textos do serviço antigo e colar no editor do Caramujo, um por um:</p>
<ul>
<li><strong>Substack:</strong> nas configurações da publicação, use a opção de exportar; os textos chegam em arquivos HTML.</li>
<li><strong>Medium:</strong> nas configurações da conta, peça o download das suas informações; os textos vêm em HTML.</li>
<li><strong>Instagram:</strong> na Central de Contas, peça o download das suas informações; as legendas vêm junto com as fotos.</li>
</ul>
<p>Ao colar, refaça títulos, itálicos e links com os sinais do Markdown, explicados na <a href="/ajuda/">Ajuda</a>. Em "Mais opções", ponha a data original do texto: ele entra no lugar certo do índice, e textos antigos não disparam Cartas para os assinantes.</p>
<h2>Como sair do Caramujo</h2>
<p>Em "Dados e exportação", na Escrivaninha, um clique baixa um arquivo .zip com todos os textos em Markdown, as imagens, a Estante e a lista de assinantes das Cartas. Vale para qualquer plano, a qualquer hora.</p>
<p><a class="botao" href="/">Criar um blog</a></p>`),
);
rotasPrincipais.get("/en/compare", (c) =>
  paginaDoSite(c, "en", "/en/compare/", "Caramujo, Substack, Medium and Instagram | Caramujo", "What changes for writers: who decides who reads, what it costs, and how to take your writing with you.", html`<h1>Caramujo, Substack, Medium and Instagram</h1>
<p>All four let you publish writing, but each treats writers differently. The table compares only what matters to people who write and read. Details about the other services are from December 2026 and may change; check their sites.</p>
<div class="tabela-larga" style="overflow-x:auto"><table class="comparacao">
<thead><tr><th scope="col"></th><th scope="col">Caramujo</th><th scope="col">Substack</th><th scope="col">Medium</th><th scope="col">Instagram</th></tr></thead>
<tbody>
<tr><th scope="row">Cost to write</th><td>free; Concha costs R$ 12 a month or R$ 96 a year (about US$ 2 or 17)</td><td>free; keeps 10% of paid subscriptions</td><td>free</td><td>free</td></tr>
<tr><th scope="row">Who decides who reads</th><td>whoever has the address, the RSS feed or subscribes to Letters; no algorithm</td><td>email to subscribers, plus the app's recommendations</td><td>the platform's algorithm and curation</td><td>the feed algorithm</td></tr>
<tr><th scope="row">Ads</th><td>no</td><td>no</td><td>no</td><td>yes</td></tr>
<tr><th scope="row">Likes and public numbers</th><td>no; only the writer sees how many people underlined a post</td><td>likes and comments</td><td>claps and comments</td><td>likes and comments</td></tr>
<tr><th scope="row">Long-form writing</th><td>yes</td><td>yes</td><td>yes</td><td>captions up to 2,200 characters</td></tr>
<tr><th scope="row">Taking your writing with you</th><td>one click, in Markdown, with images and subscribers</td><td>exports posts and subscriber list</td><td>data download in HTML</td><td>data download, with photos and captions</td></tr>
</tbody>
</table></div>
<h2>When another place makes more sense</h2>
<p>If you want readers to pay for a subscription, Substack does that and Caramujo does not. If your work is visual, Instagram shows images better. If you want the platform to bring your writing to strangers, Medium's algorithm does that, on its own terms. Caramujo is for people who want an address of their own, no race for attention, and the freedom to leave whenever they like.</p>
<h2>Bringing your writing over</h2>
<p>There is no automatic import yet. The way to do it is to download your posts from the old service and paste them into the Caramujo editor, one at a time:</p>
<ul>
<li><strong>Substack:</strong> in your publication settings, use the export option; posts arrive as HTML files.</li>
<li><strong>Medium:</strong> in your account settings, request a download of your information; posts come as HTML.</li>
<li><strong>Instagram:</strong> in Accounts Center, request a download of your information; captions come with the photos.</li>
</ul>
<p>When you paste, redo headings, italics and links with Markdown, explained in <a href="/en/help/">Help</a>. Under "Mais opções" (more options), set the post's original date: it lands in the right place in the index, and older posts do not send Letters to subscribers.</p>
<h2>Leaving Caramujo</h2>
<p>From "Dados e exportação" (data and export) at the Desk, one click downloads a .zip with every post in Markdown, your images, your Estante (bookshelf) and your Letters subscriber list. The Desk is in Portuguese for now. Any plan, any time.</p>
<p><a class="botao" href="/en/">Start a blog</a></p>`),
);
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
