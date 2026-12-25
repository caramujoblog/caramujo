// Páginas fixas do site principal: apresentação, planos e ajuda, em português e inglês.
// Textos revisados com a humanizer; ver as regras em docs/identidade.md.

import { html, type HtmlConfiavel } from "../lib/html";
import { RECURSOS, VAGAS_FUNDADOR } from "../lib/planos";
import type { Idioma } from "../tipos";

// Preços aprovados na Fase 6.
export const PRECOS = {
  brl: { mensal: 12, anual: 96, fundador: 360 },
  usd: { mensal: 5, anual: 40, fundador: 150 },
};

const JS_ENDERECO = `(function(){var c=document.getElementById("endereco"),p=document.getElementById("previa"),s=p&&p.dataset.sufixo;if(!c||!p)return;c.addEventListener("input",function(){var l=c.value.toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/\\s+/g,"-").replace(/[^a-z0-9-]/g,"").replace(/-{2,}/g,"-").slice(0,30);if(l!==c.value)c.value=l;p.textContent=(l||c.placeholder)+s;});})();`;

export function scriptEndereco(): string {
  return JS_ENDERECO;
}

export function apresentacao(idioma: Idioma, dominio: string, exemplo?: string): HtmlConfiavel {
  const en = idioma === "en";
  const sufixo = `.${dominio}`;
  return html`<section class="abertura" aria-labelledby="titulo">
<h1 id="titulo">${en ? "A blog for unhurried writing" : "Um blog para escrever sem pressa"}</h1>
<p class="abertura__apoio">${en
    ? "Caramujo hosts text blogs. Pages load fast even on a poor connection, show no ads, and nobody tracks who reads them. Starting yours is free and takes a minute."
    : "O Caramujo hospeda blogs de texto. As páginas abrem rápido até em conexão ruim, não mostram anúncios e ninguém fica rastreando quem lê. Criar o seu é grátis e leva um minuto."}</p>
<form class="caixa" action="/cadastro/" method="get" aria-describedby="regra-endereco">
<label for="endereco">${en ? "Choose your blog's address" : "Escolha o endereço do seu blog"}</label>
<div class="linha-campo">
<span class="campo-endereco"><input id="endereco" name="endereco" type="text" inputmode="url" autocomplete="off" spellcheck="false" placeholder="${en ? "yourname" : "seunome"}" pattern="[a-z0-9-]{2,30}" maxlength="30"><span class="sufixo">${sufixo}</span></span>
<button class="botao" type="submit">${en ? "Create my blog" : "Criar meu blog"}</button>
</div>
<p class="nota" id="regra-endereco" aria-live="polite">${en ? "Lowercase letters, numbers and hyphens. Your blog will live at" : "Letras minúsculas, números e hífen. Seu blog vai morar em"} <strong id="previa" data-sufixo="${sufixo}">${en ? "yourname" : "seunome"}${sufixo}</strong></p>
</form>
${exemplo ? html`<p><a href="${exemplo}">${en ? "See a real blog" : "Veja um blog de verdade"}</a></p>` : ""}
</section>

<section class="secao" aria-labelledby="markdown">
<h2 id="markdown">${en ? "Markdown with a live preview" : "Markdown com pré-visualização"}</h2>
<p>${en
    ? "An asterisk on each side of a word makes it italic. A hash at the start of a line makes a heading."
    : "Um asterisco de cada lado deixa a palavra em itálico. Uma cerquilha no começo da linha vira título."}</p>
<div class="lado-a-lado">
<div><p class="rotulo">${en ? "What you type" : "O que você digita"}</p>
<pre><code>${en
    ? "# Rubber stamps nobody makes anymore\n\nThe stamp factory on Main Street closed in 2019. What is left is a *date stamp* that runs until 2030.\n\n- purple ink\n- blue ink\n- a dry ink pad"
    : "# Carimbos que ninguém fabrica mais\n\nA fábrica de carimbos da rua XV fechou em 2019. Sobrou um *carimbo de datas* que vai até 2030.\n\n- tinta roxa\n- tinta azul\n- uma almofada seca"}</code></pre></div>
<div><p class="rotulo">${en ? "What appears on the blog" : "O que aparece no blog"}</p>
<h3>${en ? "Rubber stamps nobody makes anymore" : "Carimbos que ninguém fabrica mais"}</h3>
<p>${en ? "The stamp factory on Main Street closed in 2019. What is left is a " : "A fábrica de carimbos da rua XV fechou em 2019. Sobrou um "}<em>${en ? "date stamp" : "carimbo de datas"}</em>${en ? " that runs until 2030." : " que vai até 2030."}</p>
<ul><li>${en ? "purple ink" : "tinta roxa"}</li><li>${en ? "blue ink" : "tinta azul"}</li><li>${en ? "a dry ink pad" : "uma almofada seca"}</li></ul></div>
</div>
</section>

<section class="secao" aria-labelledby="gratis">
<h2 id="gratis">${en ? "What every blog gets for free" : "O que todo blog recebe, de graça"}</h2>
<ul class="itens">
<li><strong>${en ? "An address of your own" : "Um endereço seu"}</strong> ${en ? `Something like marta${sufixo}, ready to share.` : `Algo como marta${sufixo}, pronto para mandar para quem quiser.`}</li>
<li><strong>${en ? "Posts and pages" : "Textos e páginas fixas"}</strong> ${en ? "As many as you like. An about page, a reading list, a contact page." : "Quantos quiser. Uma página \"sobre\", uma lista de livros, um contato."}</li>
<li><strong>RSS ${en ? "and" : "e"} Atom</strong> ${en ? "Readers who use a feed reader can follow you without any social network." : "Quem usa leitor de feeds acompanha o seu blog sem depender de rede social."}</li>
<li><strong>${en ? "Visits counted without cookies" : "Visitas contadas sem cookies"}</strong> ${en ? "The desk shows where readers come from, without following them to other sites." : "O painel mostra de onde vêm os leitores, sem acompanhá-los por outros sites."}</li>
<li><strong>${en ? "Images" : "Imagens"}</strong> ${en ? "Up to 50 MB of photos stored here, with no outside service." : "Até 50 MB de fotos guardadas aqui mesmo, sem serviço externo."}</li>
<li><strong>${en ? "Your own CSS" : "CSS próprio"}</strong> ${en ? "Change colours, type and spacing with CSS. Settings has a starting template with the theme's colours." : "Mude cores, letras e espaços com CSS. Em Ajustes há um modelo para começar, com as cores do tema."}</li>
<li><strong>${en ? "Everything exportable" : "Tudo exportável"}</strong> ${en ? "One click downloads all your posts as Markdown, with the images." : "Um clique baixa todos os seus textos em Markdown, com as imagens."}</li>
</ul>
<p>${en ? "Letters by email, your own domain, PDF and audio files and more space come with the Concha plan." : "Cartas por e-mail, domínio próprio, PDF e áudio nos textos e mais espaço estão na Concha."} <a href="${en ? "/en/pricing/" : "/planos/"}">${en ? "See the plans" : "Ver os planos"}</a></p>
</section>

<section class="secao" aria-labelledby="varal">
<h2 id="varal">${en ? "The Varal" : "O Varal"}</h2>
<p>${en
    ? "In Brazilian cordel, booklets hang from a string so passers-by can read them. The Caramujo Varal (Portuguese for clothesline) works the same way. Every week someone on the team picks posts from blogs here and hangs them on the page, together with the blogs that writers recommend on their own Shelf."
    : "No cordel, os folhetos ficam presos num barbante para quem passa poder ler. O Varal do Caramujo segue a mesma ideia. Toda semana, uma pessoa da equipe escolhe textos dos blogs daqui e pendura na página, junto com as indicações que os autores fazem na Estante de cada blog."}</p>
<p>${en
    ? "There are no likes, rankings or visit counts on it. New blogs wait a week before they can appear, which keeps away people who only came to promote something."
    : "Lá não aparecem curtidas, ranking ou números de visita. Blogs recém-criados esperam uma semana antes de poder entrar, o que afasta quem chega só para divulgar produto."} <a href="/varal/">${en ? "See this week's Varal" : "Ver o Varal desta semana"}</a></p>
</section>

<section class="secao" aria-labelledby="saida">
<h2 id="saida">${en ? "If Caramujo ever closes" : "Se um dia o Caramujo fechar"}</h2>
<p>${en
    ? "We have put three commitments in writing. Full export works at any time, on any plan. The addresses of your posts do not change while the blog exists. And if the service shuts down, we will give six months' notice and keep blogs online, read-only, during that period. Caramujo's code is open: anyone can check how it works."
    : "Deixamos três compromissos por escrito. A exportação completa funciona a qualquer momento, em qualquer plano. Os endereços dos seus textos não mudam enquanto o blog existir. E, se o serviço encerrar, avisaremos com seis meses de antecedência, mantendo os blogs no ar só para leitura durante esse prazo. O código do Caramujo é aberto: qualquer pessoa pode conferir como ele funciona."}</p>
</section>`;
}

function resumoPlanos(idioma: Idioma): HtmlConfiavel {
  const en = idioma === "en";
  return html`<div class="planos">
<div class="plano"><h3>${en ? "Free" : "Grátis"}</h3><p class="preco">${en ? "US$ 0" : "R$ 0"}</p>
<p>${en ? "A complete blog on a caramujo.blog address, with six themes, your own CSS and no end date." : "Um blog completo no endereço caramujo.blog, com seis temas, CSS próprio e sem prazo para acabar."}</p></div>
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
  return html`<section class="abertura" aria-labelledby="titulo">
<h1 id="titulo">${en ? "Pricing" : "Planos"}</h1>
<p class="abertura__apoio">${en
    ? "Every blog starts free and can stay that way. Concha covers what costs money to run, such as sending email and storing images, and keeps Caramujo free of ads. A concha is the shell a snail carries."
    : "Todo blog começa grátis e pode continuar assim. A Concha paga o que custa dinheiro para manter, como o envio de e-mails e o espaço das imagens, e ajuda o Caramujo a seguir sem anúncios."}</p>
</section>
<section class="secao" aria-labelledby="precos">
<h2 id="precos">${en ? "What it costs" : "Quanto custa"}</h2>
${emBreve ? html`<p class="erro" role="status">${en ? "Paid plans open soon. Until then, every blog uses the free plan." : "As assinaturas abrem em breve. Até lá, todos os blogs usam o plano grátis."}</p>` : ""}
${resumoPlanos(idioma)}
<p><a class="botao" href="/escrivaninha/plano/">${en ? "Subscribe to Concha" : "Assinar a Concha"}</a></p>
${vitrine ? html`<p><a href="${vitrine}">${en ? "See what custom CSS can do, on any plan" : "Veja o que dá para fazer com CSS próprio, em qualquer plano"}</a></p>` : ""}
</section>
<section class="secao" aria-labelledby="fundador">
<h2 id="fundador">${en ? "Founding batch" : "Lote Fundador"}</h2>
<p>${vagas <= 0
    ? (en ? "The founding batch places are gone." : "As vagas do Lote Fundador acabaram.")
    : en
      ? `${VAGAS_FUNDADOR} places in Concha for life, paid once: US$ ${PRECOS.usd.fundador}. ${vagas} left. They help Caramujo get on its feet. When they run out, they do not come back.`
      : `São ${VAGAS_FUNDADOR} vagas da Concha para sempre, pagas uma vez só: R$ ${PRECOS.brl.fundador}. Restam ${vagas}. Elas ajudam a pôr o Caramujo de pé no começo. Quando acabarem, não voltam.`}</p>
</section>
<section class="secao" aria-labelledby="comparar">
<h2 id="comparar">${en ? "What changes between the plans" : "O que muda de um plano para o outro"}</h2>
<p>${en
    ? "Both plans include a caramujo.blog address, unlimited posts and pages, scheduled posts, all six themes, your own CSS, a Pix key or support link, a place on the Varal and Markdown export."
    : "Nos dois planos: endereço em caramujo.blog, textos e páginas sem limite, agendamento, os seis temas, CSS próprio, chave Pix ou link de apoio, entrada no Varal e exportação em Markdown."}</p>
<table class="comparacao">
<thead><tr><th scope="col">${en ? "Feature" : "Recurso"}</th><th scope="col">${en ? "Free" : "Grátis"}</th><th scope="col">${en ? "Concha" : "Concha"}</th></tr></thead>
<tbody>${linhas.map(([a, b, d]) => html`<tr><td>${a}</td><td>${b}</td><td>${d}</td></tr>`)}</tbody>
</table>
</section>
<section class="secao" aria-labelledby="pagamento">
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
  return html`<section class="abertura" aria-labelledby="titulo">
<h1 id="titulo">${en ? "Help" : "Ajuda"}</h1>
<p class="abertura__apoio">${en
    ? `Short answers to common questions. If yours is not here, write to ajuda@${dominio}.`
    : `Respostas curtas para as dúvidas mais comuns. Se a sua não estiver aqui, escreva para ajuda@${dominio}.`}</p>
</section>
<section class="secao" aria-labelledby="markdown-ajuda">
<h2 id="markdown-ajuda">${en ? "Formatting with Markdown" : "Formatar com Markdown"}</h2>
<pre><code>${en
    ? "# Large heading\n## Smaller heading\n\n*italic*   **bold**\n\n[link text](https://address.com)\n\n- list item\n1. numbered item\n\n> quotation\n\n![image description](image.jpg)\n\nA footnote.[^1]\n[^1]: The note text."
    : "# Título grande\n## Título menor\n\n*itálico*   **negrito**\n\n[texto do link](https://endereco.com)\n\n- item de lista\n1. item numerado\n\n> citação\n\n![descrição da imagem](imagem.jpg)\n\nUma nota de rodapé.[^1]\n[^1]: O texto da nota."}</code></pre>
</section>
${blocos.map(
    ([titulo, perguntas], i) => html`<section class="secao" aria-labelledby="bloco-${i}">
<h2 id="bloco-${i}">${titulo}</h2>
<dl class="perguntas">${perguntas.map(([p, r]) => html`<dt>${p}</dt><dd>${r}</dd>`)}</dl>
</section>`,
  )}`;
}
