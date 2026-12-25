// Páginas fixas do site principal: apresentação, planos e ajuda, em português e inglês.
// Textos revisados com a humanizer; ver as regras em docs/identidade.md.

import { confiavel, html, type HtmlConfiavel } from "../lib/html";
import { CABECA_GRANDE, CONCHA_GRANDE } from "../lib/marca";
import { creditoDaInspiracao } from "./credito";
import { RECURSOS, VAGAS_FUNDADOR } from "../lib/planos";
import type { Idioma } from "../tipos";

// Preços aprovados na Fase 6.
export const PRECOS = {
  brl: { mensal: 12, anual: 96, fundador: 360 },
  usd: { mensal: 5, anual: 40, fundador: 150 },
};

// Campo do endereço: deixa o texto no formato aceito, ajusta a largura onde field-sizing não existe
// e mostra a regra quando o navegador recusa o que foi digitado. Sem script, o formulário funciona igual.
const JS_ENDERECO = `(function(){var c=document.getElementById("endereco"),r=document.getElementById("regra-endereco");if(!c)return;var cabe=window.CSS&&CSS.supports&&CSS.supports("field-sizing","content");function ajustar(){if(!cabe)c.size=Math.max((c.value||c.placeholder).length,1)}c.addEventListener("input",function(){var l=c.value.toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/\\s+/g,"-").replace(/[^a-z0-9-]/g,"").replace(/-{2,}/g,"-").slice(0,30);if(l!==c.value)c.value=l;ajustar();if(r&&c.validity.valid){r.classList.add("oculto");r.removeAttribute("data-erro")}});c.addEventListener("invalid",function(){if(r){r.classList.remove("oculto");r.setAttribute("data-erro","")}});ajustar()})();`;

export function scriptEndereco(): string {
  return JS_ENDERECO;
}

/** Página inicial: cabe numa tela. O campo do endereço tem a forma do caramujo: concha, corpo e cabeça. */
export function apresentacao(idioma: Idioma, dominio: string): HtmlConfiavel {
  const en = idioma === "en";
  const regra = en ? "Lowercase letters, numbers and hyphens, from 2 to 30 characters." : "Letras minúsculas, números e hífen, de 2 a 30 caracteres.";
  return html`<h1>${en ? "A blog for unhurried writing" : "Um blog para escrever sem pressa"}</h1>
<p>${en
    ? "Caramujo hosts text blogs. It is free, has no ads, and nobody tracks who reads."
    : "O Caramujo hospeda blogs de texto. É de graça, não tem anúncio e ninguém rastreia quem lê."}</p>
<form action="/cadastro/" method="get"><div class="bicho">${confiavel(CONCHA_GRANDE)}<label class="corpo"><input id="endereco" name="endereco" size="7" placeholder="${en ? "yourname" : "seunome"}" aria-label="${en ? "Your blog's address" : "Endereço do seu blog"}" aria-describedby="regra-endereco" autocomplete="off" autocapitalize="none" spellcheck="false" inputmode="url" pattern="[a-z0-9\\-]{2,30}" maxlength="30" title="${regra}" required>.${dominio}</label>${confiavel(CABECA_GRANDE)}<button class="criar" type="submit">${en ? "Create my blog" : "Criar meu blog"}</button></div>
<p class="regra oculto" id="regra-endereco" role="alert">${regra}</p></form>`;
}

/** "O que é": o que a página inicial dizia antes, com o crédito à inspiração. */
export function oQueE(idioma: Idioma, dominio: string, exemplo?: string): HtmlConfiavel {
  const en = idioma === "en";
  const ganha: [string, string][] = en
    ? [
        ["An address of your own", `Something like marta.${dominio}.`],
        ["Unlimited posts", "And pages, such as an about page or a reading list."],
        ["Your own CSS", "Change colours, type and layout, or pick a ready-made theme."],
        ["Images", "50 MB stored right here."],
        ["RSS", "People who use a feed reader can follow you without a social network."],
        ["Visits", "Counted without cookies and without following anyone."],
        ["Export", "One click downloads everything in Markdown, with the images."],
      ]
    : [
        ["Um endereço seu", `Algo como marta.${dominio}.`],
        ["Textos sem limite", "E páginas fixas, como “sobre” ou uma lista de livros."],
        ["CSS próprio", "Mude cores, letra e desenho, ou escolha um tema pronto."],
        ["Imagens", "50 MB guardados aqui mesmo."],
        ["RSS", "Quem usa leitor de feeds acompanha sem rede social."],
        ["Visitas", "Contadas sem cookies e sem seguir ninguém."],
        ["Exportação", "Um clique baixa tudo em Markdown, com as imagens."],
      ];
  return html`<h1>${en ? "What Caramujo is" : "O que é o Caramujo"}</h1>
<p>${en
    ? "A place to keep a text blog. You choose an address, write and publish. Pages arrive ready from the server, with no scripts, so they open fast even on a poor connection."
    : "Um lugar para ter um blog de texto. Você escolhe um endereço, escreve e publica. As páginas chegam prontas do servidor, sem scripts, e por isso abrem rápido até em conexão ruim."}</p>
${exemplo ? html`<p><a href="${exemplo}">${en ? "See a real blog" : "Veja um blog de verdade"}</a></p>` : ""}
<h2>${en ? "How you write" : "Como se escreve"}</h2>
<p>${en ? "Posts use Markdown, a simple markup typed with the keyboard itself." : "Os textos usam Markdown, uma marcação simples feita com o próprio teclado."}</p>
<div class="par"><pre>${en
    ? "# Rubber stamps nobody makes anymore\n\nWhat is left is a *date stamp* that runs until 2030.\n\n- purple ink\n- blue ink"
    : "# Carimbos que ninguém fabrica mais\n\nSobrou um *carimbo de datas* que vai até 2030.\n\n- tinta roxa\n- tinta azul"}</pre><div><h3>${en ? "Rubber stamps nobody makes anymore" : "Carimbos que ninguém fabrica mais"}</h3><p>${en ? "What is left is a " : "Sobrou um "}<em>${en ? "date stamp" : "carimbo de datas"}</em>${en ? " that runs until 2030." : " que vai até 2030."}</p><ul><li>${en ? "purple ink" : "tinta roxa"}</li><li>${en ? "blue ink" : "tinta azul"}</li></ul></div></div>
<h2>${en ? "What comes free" : "O que vem de graça"}</h2>
<dl class="ganha">${ganha.map(([t, d]) => html`<div><dt>${t}</dt><dd>${d}</dd></div>`)}</dl>
<p>${en ? "Letters by email, your own domain and more space are part of " : "Cartas por e-mail, domínio próprio e mais espaço estão na "}<a href="${en ? "/en/pricing/" : "/planos/"}">Concha</a>.</p>
<h2>${en ? "The Varal" : "O Varal"}</h2>
<p>${en
    ? "In Brazilian cordel, booklets hang from a string so passers-by can read them. The Varal (Portuguese for clothesline) works the same way: every week someone on the team reads blogs here and hangs a few posts on one page, next to the blogs writers recommend on their Shelf. There are no likes, rankings or visit counts, and paying does not buy a place."
    : "No cordel, os folhetos ficam presos num barbante para quem passa poder ler. O Varal segue essa ideia: toda semana, uma pessoa da equipe lê os blogs daqui e pendura alguns textos numa página, junto com os blogs que os autores indicam na Estante. Não há curtidas, ranking nem número de visitas, e pagar não compra lugar."} <a href="/varal/">${en ? "See this week's Varal" : "Ver o Varal desta semana"}</a></p>
<h2>${en ? "The code is open" : "O código é aberto"}</h2>
<p>${en ? "Anyone can " : "Qualquer pessoa pode "}<a href="https://github.com/caramujoblog/caramujo">${en ? "read the code" : "ler o código"}</a>${en ? " and check how Caramujo works." : " e conferir como o Caramujo funciona."}</p>
<h2>${en ? "Where the idea came from" : "De onde veio a ideia"}</h2>
<p>${confiavel(creditoDaInspiracao(idioma))}</p>
<h2>${en ? "If Caramujo ever closes" : "Se um dia o Caramujo fechar"}</h2>
<p>${en
    ? "We will give six months' notice, keeping blogs online for reading during that period. Full export works at any time, on any plan, and the addresses of your posts do not change while the blog exists."
    : "Avisamos com seis meses de antecedência, com os blogs no ar para leitura durante esse prazo. A exportação completa funciona a qualquer momento, em qualquer plano, e os endereços dos seus textos não mudam enquanto o blog existir."}</p>`;
}

function resumoPlanos(idioma: Idioma): HtmlConfiavel {
  const en = idioma === "en";
  return html`<div class="planos">
<div class="plano"><h3>${en ? "Free" : "Grátis"}</h3><p class="preco">${en ? "US$ 0" : "R$ 0"}</p>
<p>${en ? "A complete blog on a caramujo.blog address, with seven themes, your own CSS and no end date." : "Um blog completo no endereço caramujo.blog, com sete temas, CSS próprio e sem prazo para acabar."}</p></div>
<div class="plano"><h3>${en ? "Concha" : "Concha"}</h3>
<p class="preco">${en ? `US$ ${PRECOS.usd.mensal}` : `R$ ${PRECOS.brl.mensal}`} <small>${en ? `a month, or US$ ${PRECOS.usd.anual} a year` : `por mês, ou R$ ${PRECOS.brl.anual} por ano`}</small></p>
<p>${en
    ? "Letters by email for your readers and your blog on a domain of your own, with HTTPS. Also up to ten blogs, 5 GB of images, PDF and MP3 audio in your posts, full statistics and no Caramujo credit in the footer."
    : "Cartas por e-mail para os seus leitores e o blog num domínio seu, com HTTPS. Também: até dez blogs, 5 GB de imagens, PDF e áudio MP3 nos textos, estatísticas completas e rodapé sem a assinatura do Caramujo."}</p></div>
</div>`;
}

function mb(bytes: number): string {
  return bytes >= 1024 ** 3 ? `${bytes / 1024 ** 3} GB` : `${bytes / 1024 ** 2} MB`;
}

export function planos(idioma: Idioma, vagas: number = VAGAS_FUNDADOR, emBreve = false, vitrine?: string): HtmlConfiavel {
  const en = idioma === "en";
  const g = RECURSOS.gratis;
  const c = RECURSOS.casa;
  const sim = en ? "yes" : "sim";
  const nao = en ? "no" : "não";
  const linhas: [string, string, string][] = en
    ? [
        ["Connect a domain you already have (HTTPS included)", nao, sim],
        ["Blogs per account", String(g.blogs), `up to ${c.blogs}`],
        ["Image storage", mb(g.bytesImagens), mb(c.bytesImagens)],
        ["Letters by email", nao, `up to ${c.assinantesCartas.toLocaleString("en")} subscribers, ${c.cartasPorMes} letters a month`],
        ["Cookie-free statistics", `last ${g.estatisticasDias} days`, "full history"],
        ["PDF and MP3 audio in posts", nao, "yes, up to 20 MB each"],
        ["Schedule posts", sim, "yes, and the letter goes out on time"],
        ["Custom CSS", sim, sim],
        ["Caramujo credit in the footer", "shown", "can be removed"],
      ]
    : [
        ["Conectar um domínio que você já tem (com HTTPS)", nao, sim],
        ["Blogs por conta", String(g.blogs), `até ${c.blogs}`],
        ["Espaço para imagens", mb(g.bytesImagens), mb(c.bytesImagens)],
        ["Cartas por e-mail", nao, `até ${c.assinantesCartas.toLocaleString("pt-BR")} assinantes, ${c.cartasPorMes} cartas por mês`],
        ["Estatísticas sem cookies", `últimos ${g.estatisticasDias} dias`, "histórico completo"],
        ["PDF e áudio MP3 nos textos", nao, "sim, até 20 MB cada"],
        ["Agendar textos", sim, "sim, e a carta sai na hora marcada"],
        ["CSS próprio", sim, sim],
        ["Assinatura do Caramujo no rodapé", "aparece", "pode tirar"],
      ];
  return html`<h1>${en ? "Pricing" : "Planos"}</h1>
<p>${en
    ? "Every blog starts free and can stay that way. Concha covers what costs money to run, such as sending email and storing images, and keeps Caramujo free of ads. A concha is the shell a snail carries."
    : "Todo blog começa grátis e pode continuar assim. A Concha paga o que custa dinheiro para manter, como o envio de e-mails e o espaço das imagens, e ajuda o Caramujo a seguir sem anúncios."}</p>
<p><a href="/dados-do-vendedor/">${en ? "Seller details" : "Dados do vendedor"}</a></p>
<section aria-labelledby="precos">
<h2 id="precos">${en ? "What it costs" : "Quanto custa"}</h2>
${emBreve ? html`<p class="erro" role="status">${en ? "Paid plans open soon. Until then, every blog uses the free plan." : "As assinaturas abrem em breve. Até lá, todos os blogs usam o plano grátis."}</p>` : ""}
${resumoPlanos(idioma)}
<p><a class="botao" href="/escrivaninha/plano/">${en ? "Subscribe to Concha" : "Assinar a Concha"}</a></p>
${vitrine ? html`<p><a href="${vitrine}">${en ? "See what custom CSS can do, on any plan" : "Veja o que dá para fazer com CSS próprio, em qualquer plano"}</a></p>` : ""}
</section>
<section aria-labelledby="fundador">
<h2 id="fundador">${en ? "Founding batch" : "Lote Fundador"}</h2>
<p>${vagas <= 0
    ? (en ? "The founding batch places are gone." : "As vagas do Lote Fundador acabaram.")
    : en
      ? `${VAGAS_FUNDADOR} places in Concha for life, paid once: US$ ${PRECOS.usd.fundador}. ${vagas} left. They help Caramujo get on its feet. When they run out, they do not come back.`
      : `São ${VAGAS_FUNDADOR} vagas da Concha para sempre, pagas uma vez só: R$ ${PRECOS.brl.fundador}. Restam ${vagas}. Elas ajudam a pôr o Caramujo de pé no começo. Quando acabarem, não voltam.`}</p>
</section>
<section aria-labelledby="comparar">
<h2 id="comparar">${en ? "What changes between the plans" : "O que muda de um plano para o outro"}</h2>
<p>${en
    ? "Both plans include a caramujo.blog address, unlimited posts and pages, scheduled posts, all seven themes, your own CSS, a Pix key or support link, a place on the Varal and Markdown export."
    : "Nos dois planos: endereço em caramujo.blog, textos e páginas sem limite, agendamento, os sete temas, CSS próprio, chave Pix ou link de apoio, entrada no Varal e exportação em Markdown."}</p>
<table class="comparacao">
<thead><tr><th scope="col">${en ? "Feature" : "Recurso"}</th><th scope="col">${en ? "Free" : "Grátis"}</th><th scope="col">${en ? "Concha" : "Concha"}</th></tr></thead>
<tbody>${linhas.map(([a, b, d]) => html`<tr><th scope="row">${a}</th><td data-rotulo="${en ? "Free" : "Grátis"}">${b}</td><td data-rotulo="Concha">${d}</td></tr>`)}</tbody>
</table>
</section>
<section aria-labelledby="pagamento">
<h2 id="pagamento">${en ? "About payment" : "Sobre o pagamento"}</h2>
<dl class="perguntas">
${(en
    ? [
        ["How can I pay?", "By card, in US dollars, monthly or yearly with automatic renewal. In Brazil you can pay in reais by card, or by Pix for the yearly plan and the founding batch."],
        ["Can I get my money back?", "Yes. Within 7 days of the first payment, cancelling refunds the full amount, no questions asked."],
        ["Can I cancel any time?", "Yes, from your desk, without talking to anyone. After the first 7 days, the plan stays active until the end of the period you paid for."],
        ["What happens to my blog if I stop paying?", "It goes back to the free plan. Posts and images stay. Your own domain stops pointing to the blog and Letters stop going out until you subscribe again."],
        ["Does paying get me onto the Varal?", "No. People choose by reading the posts, so payment cannot buy a place there."],
      ]
    : [
        ["Como posso pagar?", "Com cartão de crédito, no mensal ou no anual, com renovação automática. O Pix vale para o plano anual e para o Lote Fundador, em pagamento único; perto do vencimento do anual, a gente avisa por e-mail. Fora do Brasil, com cartão, em dólar."],
        ["Posso pedir o dinheiro de volta?", "Pode. Até 7 dias depois da primeira cobrança, cancelar devolve o valor inteiro, sem perguntas."],
        ["Posso cancelar quando quiser?", "Pode, pela Escrivaninha, sem falar com ninguém. Depois dos 7 primeiros dias, o plano continua valendo até o fim do período pago."],
        ["O que acontece com o blog se eu parar de pagar?", "Ele volta para o plano grátis. Os textos e as imagens continuam lá. O domínio próprio deixa de apontar para o blog, e as Cartas param de sair até você assinar de novo."],
        ["Pagar ajuda a entrar no Varal?", "Não. A escolha é feita por gente lendo os textos, e pagamento não compra lugar no Varal."],
      ]
  ).map(([p, r]) => html`<dt>${p}</dt><dd>${r}</dd>`)}
</dl>
<p>${en ? "Who sells Concha, and how to reach them: " : "Quem vende a Concha e como falar com essa pessoa: "}<a href="/dados-do-vendedor/">${en ? "seller details" : "dados do vendedor"}</a>.</p>
</section>`;
}

export function ajuda(idioma: Idioma, dominio: string): HtmlConfiavel {
  const en = idioma === "en";
  const blocos: [string, [string, string][]][] = en
    ? [
        ["Getting started", [
          ["How do I create a blog?", "On the home page, choose an address, enter your email and a password. The blog goes online right away; to publish posts, confirm your email first. During its first week a blog stays out of search engines."],
          ["Do I need to know how to code?", "No. The editor is an ordinary text box, a bit like writing an email, with the preview beside it. Markdown is only needed if you want formatting."],
          ["What is the difference between a post and a page?", "Posts have a date and appear in the blog's list and feed. Pages, such as about or contact, sit in the menu and do not age."],
        ]],
        ["Your own domain", [
          ["How do I use my own domain?", `It is part of the Concha plan, and you only need it if you want one: every blog already has a caramujo.blog address. If you have a domain, open Domain in your desk and type the address. The desk shows the record to create at the registrar (a CNAME pointing to dominios.${dominio}). Press Check: the page says what is already right and what is missing. HTTPS turns on by itself, usually within an hour.`],
        ]],
        ["Readers, Varal and Shelf", [
          ["How can someone follow my blog?", "Through RSS, which every blog has, or through Letters on the Concha plan. Readers leave their email at the bottom of the blog and get each new post."],
          ["How does a post get onto the Varal?", "The team reads blogs and chooses. Writers can also recommend other blogs on their Shelf. To take part, keep the option \"may appear on the Varal\" switched on; it is on by default. Blogs younger than a week are not eligible yet."],
          ["What does underline do?", "At the end of each post a reader can underline it. Only the writer sees how many times a post was underlined. There is no public counter."],
        ]],
        ["Your data and your readers' data", [
          ["What do you record about readers?", "To count visits we keep the country, the kind of device and the site the reader came from. The IP address becomes a code that changes every day and cannot be turned back into the IP. We use no tracking cookies."],
          ["How do I download everything I wrote?", "In Account, press Export. You get a .zip file with one Markdown file per post, your images and your Letters subscriber list."],
          ["How do I delete my account?", "In Account, press Delete account and confirm. Your blogs go offline at once and the data is erased within thirty days, backups included."],
        ]],
      ]
    : [
        ["Começar", [
          ["Como crio um blog?", "Na página inicial, escolha o endereço e informe e-mail e senha. O blog já nasce no ar; para publicar textos, confirme antes o e-mail. Na primeira semana, o blog fica fora dos buscadores."],
          ["Preciso saber programar?", "Não. O editor é um campo de texto comum, parecido com o de um e-mail, com a pré-visualização ao lado. O Markdown só entra se você quiser formatar alguma coisa."],
          ["Qual a diferença entre texto e página fixa?", "Textos têm data e aparecem na lista do blog e no RSS. Páginas fixas, como \"sobre\" ou \"contato\", ficam no menu e não envelhecem."],
        ]],
        ["Domínio próprio", [
          ["Como uso um domínio próprio?", `Faz parte do plano Concha e é opcional: todo blog já tem um endereço caramujo.blog. Se você tem um domínio (no Registro.br, um .com.br custa cerca de R$ 40 por ano), abra "Domínio" na Escrivaninha e digite o endereço. A página mostra o registro que você precisa criar no registrador (um CNAME apontando para dominios.${dominio}). Clique em "Verificar": a página diz o que já está certo e o que falta. O HTTPS liga sozinho, em geral em menos de uma hora.`],
        ]],
        ["Leitores, Varal e Estante", [
          ["Como alguém acompanha o meu blog?", "Pelo RSS, que todo blog tem, ou pelas Cartas, no plano Concha. O leitor deixa o e-mail no fim do blog e recebe cada texto novo."],
          ["Como um texto meu vai para o Varal?", "A equipe lê os blogs e escolhe. Autores também indicam outros blogs pela Estante. Para participar, basta deixar ligada a opção \"pode aparecer no Varal\", que já vem marcada. Blogs com menos de uma semana ainda não entram."],
          ["O que é sublinhar?", "No fim de cada texto, o leitor pode sublinhar o que gostou. Só quem escreveu vê quantas vezes o texto foi sublinhado. Não existe contador público."],
        ]],
        ["Seus dados e os dos seus leitores", [
          ["O que vocês registram sobre quem lê?", "Para contar visitas, guardamos o país, o tipo de aparelho e o site de onde a pessoa veio. O endereço IP vira um código que muda todo dia e não permite voltar ao IP. Não usamos cookies de rastreamento."],
          ["Como baixo tudo o que escrevi?", "Em \"Conta\", clique em \"Exportar\". Você recebe um arquivo .zip com um arquivo Markdown por texto, as imagens e a lista de assinantes das Cartas."],
          ["Como apago minha conta?", "Em \"Conta\", clique em \"Apagar conta\" e confirme. Os blogs saem do ar na hora e os dados são apagados em até trinta dias, inclusive das cópias de segurança."],
        ]],
      ];
  const markdown = en ? "Formatting with Markdown" : "Formatar com Markdown";
  return html`<h1>${en ? "Help" : "Ajuda"}</h1>
<p>${en
    ? `Short answers to common questions. If yours is not here, write to ajuda@${dominio}.`
    : `Respostas curtas para as dúvidas mais comuns. Se a sua não estiver aqui, escreva para ajuda@${dominio}.`}</p>
<nav aria-label="${en ? "Topics" : "Assuntos"}"><ul class="indice">${[...blocos.slice(0, 1).map(([t]) => [t, "bloco-0"]), [markdown, "markdown-ajuda"], ...blocos.slice(1).map(([t], i) => [t, `bloco-${i + 1}`])].map(
    ([t, id]) => html`<li><a href="#${id}">${t}</a></li>`,
  )}</ul></nav>
${blocos.slice(0, 1).map(
    ([titulo, perguntas]) => html`<section aria-labelledby="bloco-0">
<h2 id="bloco-0">${titulo}</h2>
<dl class="perguntas">${perguntas.map(([p, r]) => html`<dt>${p}</dt><dd>${r}</dd>`)}</dl>
</section>`,
  )}
<section aria-labelledby="markdown-ajuda">
<h2 id="markdown-ajuda">${en ? "Formatting with Markdown" : "Formatar com Markdown"}</h2>
<pre><code>${en
    ? "# Large heading\n## Smaller heading\n\n*italic*   **bold**\n\n[link text](https://address.com)\n\n- list item\n1. numbered item\n\n> quotation\n\n![image description](image.jpg)\n\nA footnote.[^1]\n[^1]: The note text."
    : "# Título grande\n## Título menor\n\n*itálico*   **negrito**\n\n[texto do link](https://endereco.com)\n\n- item de lista\n1. item numerado\n\n> citação\n\n![descrição da imagem](imagem.jpg)\n\nUma nota de rodapé.[^1]\n[^1]: O texto da nota."}</code></pre>
</section>
${blocos.slice(1).map(
    ([titulo, perguntas], i) => html`<section aria-labelledby="bloco-${i + 1}">
<h2 id="bloco-${i + 1}">${titulo}</h2>
<dl class="perguntas">${perguntas.map(([p, r]) => html`<dt>${p}</dt><dd>${r}</dd>`)}</dl>
</section>`,
  )}`;
}

/** Comparar: um bloco por assunto, com os quatro serviços lado a lado (um embaixo do outro no celular). */
export function comparar(idioma: Idioma): HtmlConfiavel {
  const en = idioma === "en";
  const servicos = ["Caramujo", "Substack", "Medium", "Instagram"];
  const assuntos: [string, string[]][] = en
    ? [
        ["Cost to write", ["free; Concha costs R$ 12 a month or R$ 96 a year (about US$ 2 or 17)", "free; keeps 10% of paid subscriptions", "free", "free"]],
        ["Who decides who reads", ["whoever has the address, the RSS feed or subscribes to Letters; no algorithm", "email to subscribers, plus the app's recommendations", "the platform's algorithm and curation", "the feed algorithm"]],
        ["Ads", ["no", "no", "no", "yes"]],
        ["Likes and public numbers", ["no; only the writer sees how many people underlined a post", "likes and comments", "claps and comments", "likes and comments"]],
        ["Long-form writing", ["yes", "yes", "yes", "captions up to 2,200 characters"]],
        ["Taking your writing with you", ["one click, in Markdown, with images and subscribers", "exports posts and subscriber list", "data download in HTML", "data download, with photos and captions"]],
      ]
    : [
        ["Custo para escrever", ["grátis; a Concha custa R$ 12 por mês ou R$ 96 por ano", "grátis; fica com 10% das assinaturas pagas", "grátis", "grátis"]],
        ["Quem decide quem lê", ["quem tem o endereço, o RSS ou assina as Cartas; não há algoritmo", "e-mail para assinantes, mais as recomendações do app", "o algoritmo e a curadoria da plataforma", "o algoritmo do feed"]],
        ["Anúncios", ["não", "não", "não", "sim"]],
        ["Curtidas e números públicos", ["não; só quem escreve vê quantas pessoas sublinharam", "curtidas e comentários", "aplausos e comentários", "curtidas e comentários"]],
        ["Texto longo", ["sim", "sim", "sim", "a legenda vai até 2.200 caracteres"]],
        ["Levar os textos embora", ["um clique, em Markdown, com imagens e assinantes", "exporta textos e lista de assinantes", "download dos dados em HTML", "download dos dados, com fotos e legendas"]],
      ];
  const blocos = html`<div class="compara">${assuntos.map(
    ([assunto, valores]) => html`<section><h2>${assunto}</h2><dl>${valores.map((v, i) => html`<div><dt>${servicos[i]}</dt><dd>${v}</dd></div>`)}</dl></section>`,
  )}</div>`;
  if (en) {
    return html`<h1>Caramujo, Substack, Medium and Instagram</h1>
<p>All four let you publish writing, but each treats writers differently. This page compares only what matters to people who write and read. Details about the other services are from December 2026 and may change; check their sites.</p>
${blocos}
<h2>When another place makes more sense</h2>
<p>If you want readers to pay for a subscription, Substack does that and Caramujo does not. If your work is visual, Instagram shows images better. If you want the platform to bring your writing to strangers, Medium's algorithm does that, on its own terms. Caramujo is for people who want an address of their own, no race for attention, and the freedom to leave whenever they like.</p>
<h2>Bringing your writing over</h2>
<p>There is no automatic import yet. The way to do it is to download your posts from the old service and paste them into the Caramujo editor, one at a time:</p>
<ul>
<li>Substack: in your publication settings, use the export option; posts arrive as HTML files.</li>
<li>Medium: in your account settings, request a download of your information; posts come as HTML.</li>
<li>Instagram: in Accounts Center, request a download of your information; captions come with the photos.</li>
</ul>
<p>When you paste, redo headings, italics and links with Markdown, explained in <a href="/en/help/">Help</a>. Under "Mais opções" (more options), set the post's original date: it lands in the right place in the list, and older posts do not send Letters to subscribers.</p>
<h2>Leaving Caramujo</h2>
<p>From "Dados e exportação" (data and export) at the Desk, one click downloads a .zip with every post in Markdown, your images, your Estante (bookshelf) and your Letters subscriber list. The Desk is in Portuguese for now. Any plan, any time.</p>
<p><a href="/en/">Start a blog</a></p>`;
  }
  return html`<h1>Caramujo, Substack, Medium e Instagram</h1>
<p>Os quatro servem para publicar texto, mas cada um trata quem escreve de um jeito. A comparação trata só do que importa para quem escreve e lê. As informações dos outros serviços são de dezembro de 2026 e podem mudar; confira nos sites deles.</p>
${blocos}
<h2>Quando outro lugar faz mais sentido</h2>
<p>Se você quer cobrar assinatura dos leitores, o Substack faz isso e o Caramujo não. Se o seu trabalho é imagem, o Instagram mostra imagem melhor. Se você quer que a plataforma leve seus textos a desconhecidos, o algoritmo do Medium faz isso, com as regras dele. O Caramujo é para quem quer um endereço próprio, sem disputa por atenção, e a garantia de sair quando quiser.</p>
<h2>Como trazer seus textos</h2>
<p>Ainda não há importação automática. O caminho é baixar seus textos do serviço antigo e colar no editor do Caramujo, um por um:</p>
<ul>
<li>Substack: nas configurações da publicação, use a opção de exportar; os textos chegam em arquivos HTML.</li>
<li>Medium: nas configurações da conta, peça o download das suas informações; os textos vêm em HTML.</li>
<li>Instagram: na Central de Contas, peça o download das suas informações; as legendas vêm junto com as fotos.</li>
</ul>
<p>Ao colar, refaça títulos, itálicos e links com os sinais do Markdown, explicados na <a href="/ajuda/">Ajuda</a>. Em "Mais opções", ponha a data original do texto: ele entra no lugar certo da lista, e textos antigos não disparam Cartas para os assinantes.</p>
<h2>Como sair do Caramujo</h2>
<p>Em "Dados e exportação", na Escrivaninha, um clique baixa um arquivo .zip com todos os textos em Markdown, as imagens, a Estante e a lista de assinantes das Cartas. Vale para qualquer plano, a qualquer hora.</p>
<p><a href="/">Criar um blog</a></p>`;
}
