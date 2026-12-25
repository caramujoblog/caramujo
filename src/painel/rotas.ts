// Escrivaninha: o painel do autor. Tudo em /escrivaninha/, só com sessão aberta.

import { Hono, type Context } from "hono";
import { enviarLinkDeConfirmacao, apagarConta } from "../contas/servico";
import type { Variaveis } from "../contas/rotas";
import { origemDoBlog, origemDoSubdominio, origemPrincipal } from "../lib/enderecos";
import { apagarArquivos } from "../lib/armazem";
import { confiavel, html, respostaHtml, type HtmlConfiavel } from "../lib/html";
import { markdownParaHtml } from "../lib/markdown";
import { planoDoUsuario, RECURSOS, recursosDoUsuario, vagasFundador } from "../lib/planos";
import { vendedorResumido } from "../lib/vendedor";
import { MOTIVOS_DE_DENUNCIA } from "../blog/paginas";
import { fecharTodasAsSessoes } from "../lib/sessao";
import { agoraIso, dataCurta, dataPorExtenso, emailNormalizado, quantosMostrar, subdominioValido } from "../lib/texto-util";
import { CABECA_PEQUENA, CONCHA_PEQUENA } from "../lib/marca";
import { provedorAtual } from "../pagamentos/provedores";
import type { Periodo } from "../pagamentos/servico";
import { PRECOS } from "../site/paginas";
import { molduraDoSite } from "../site/moldura";
import { analisarCssProprio, LIMITE_CSS, modeloCss, TEMAS } from "../temas/temas";
import type { Ambiente, Blog, Texto, Usuario } from "../tipos";
import { adicionarDominio, alvoCname, dominioDoBlog, dominiosLigados, removerDominio, verificarDominio } from "./dominios";
import { exportarConta } from "./exportar";
import { apagarImagem, bytesUsados, guardarImagem, SCRIPT_LIMPAR_METADADOS } from "./imagens";
import { registrarSinaisDeCss, sinaisDeCss } from "./sinais-de-css";
import { apagarTexto, salvarTexto, trocarVersaoDoBlog, type DadosTexto, type ResultadoSalvar } from "./publicacao";

type C = Context<{ Bindings: Ambiente; Variables: Variaveis }>;

/** Lista o que o CSS próprio tem e não vale no blog, para o autor saber por que algo não aparece. */
function cssIgnorado(css: string): HtmlConfiavel {
  const { removidos } = analisarCssProprio(css);
  if (!removidos.length) return html``;
  return html`<div class="nota" role="status"><p>Estes trechos do CSS ficam de fora do blog:</p><ul>${removidos.slice(0, 10).map((r) => html`<li><code>${r}</code></li>`)}</ul>${removidos.length > 10 ? html`<p>E mais ${removidos.length - 10}.</p>` : ""}</div>`;
}
export const rotasDaEscrivaninha = new Hono<{ Bindings: Ambiente; Variables: Variaveis }>({ strict: false });

rotasDaEscrivaninha.use("*", async (c, next) => {
  if (!c.get("usuario")) return c.redirect("/entrar/");
  await next();
});

interface Assinatura {
  plano: string;
  periodo: string | null;
  forma: string | null;
  situacao: string;
  valido_ate: string | null;
  id_externo: string | null;
  id_cliente: string | null;
  id_pagamento: string | null;
  iniciada_em: string | null;
}

function dentroDos7Dias(iniciadaEm: string | null): boolean {
  return Boolean(iniciadaEm) && Date.now() - Date.parse(iniciadaEm as string) < 7 * 86400 * 1000;
}


function eu(c: C): Usuario {
  return c.get("usuario") as Usuario;
}

function pagina(c: C, titulo: string, conteudo: HtmlConfiavel, scripts?: string, status = 200): Response {
  return respostaHtml(
    molduraDoSite({ titulo: titulo === "Escrivaninha" ? "Escrivaninha | Caramujo" : `${titulo} | Escrivaninha`, origem: origemPrincipal(c.env), usuario: eu(c), atual: "/escrivaninha/", robos: "noindex", scripts }, conteudo),
    status,
    { "cache-control": "no-store" },
  );
}

async function blogDoAutor(c: C): Promise<Blog | null> {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return null;
  return c.env.BANCO.prepare("SELECT * FROM blogs WHERE id = ? AND usuario_id = ?").bind(id, eu(c).id).first<Blog>();
}

function semBlog(c: C): Response {
  return pagina(c, "Não encontrado", html`<h1>Blog não encontrado</h1><p><a href="/escrivaninha/">Voltar</a></p>`, undefined, 404);
}

function mb(bytes: number): string {
  return bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

function menuDoBlog(blog: Blog, atual: string): HtmlConfiavel {
  const itens: [string, string][] = [
    ["", "Textos"],
    ["ajustes/", "Ajustes"],
    ["estante/", "Estante"],
    ["visitas/", "Visitas"],
    ["imagens/", "Imagens"],
    ["cartas/", "Cartas"],
    ["dominio/", "Domínio"],
  ];
  // Fora da lista de textos (que já tem o nome do blog no título), lembra de qual blog é a tela.
  return html`${atual === "" ? "" : html`<p class="situacao" style="margin:-.8em 0 .6em">${blog.titulo} · ${blog.subdominio}</p>`}<nav class="nav nav--secao" aria-label="Seções do blog">${itens.map(
    ([caminho, rotulo]) => html`<a href="/escrivaninha/b/${blog.id}/${caminho}"${caminho === atual ? confiavel(' aria-current="page"') : ""}>${rotulo}</a>`,
  )}</nav>`;
}

// Início da Escrivaninha

rotasDaEscrivaninha.get("/", async (c) => {
  const u = eu(c);
  const { results: blogs } = await c.env.BANCO.prepare("SELECT * FROM blogs WHERE usuario_id = ? ORDER BY id").bind(u.id).all<Blog>();
  const plano = await planoDoUsuario(c.env, u.id);
  const enderecos = await Promise.all(blogs.map((b) => origemDoBlog(c.env, b)));
  return pagina(
    c,
    "Escrivaninha",
    html`<h1>Escrivaninha</h1>
${c.req.query("novo") ? html`<p class="ok" role="status">Seu blog está no ar. Escreva o primeiro texto quando quiser.</p>` : ""}
${!u.email_confirmado_em
      ? html`<form method="post" action="/escrivaninha/conta/reenviar"><p class="nota">Falta confirmar o e-mail ${u.email}. Sem isso, seus textos não podem ser publicados. <button class="botao botao--claro" type="submit">Mandar o link de novo</button></p></form>`
      : ""}
<h2>Seus blogs</h2>
<ul class="lista-simples">${blogs.map(
      (b, i) => html`<li><span><a href="/escrivaninha/b/${b.id}/">${b.titulo}</a> <span class="situacao">${enderecos[i]?.replace(/^https?:\/\//, "")}</span></span>
<span><a href="/escrivaninha/b/${b.id}/textos/novo">Escrever</a> · <a href="${enderecos[i]}/">Ver o blog</a></span></li>`,
    )}</ul>
${blogs.length < RECURSOS[plano].blogs ? html`<p><a href="/escrivaninha/novo-blog/">Criar outro blog</a></p>` : ""}
<h2>Conta</h2>
<p>Plano ${plano === "casa" ? "Concha" : "Grátis"}. <a href="/escrivaninha/plano/">${plano === "casa" ? "Ver o plano" : "Conhecer a Concha"}</a> · <a href="/escrivaninha/conta/">Dados e exportação</a>${u.admin ? html` · <a href="/varal/curadoria/">Curadoria do Varal</a> · <a href="/escrivaninha/contas/">Contas criadas</a>` : ""}</p>
<form method="post" action="/sair/"><button class="botao botao--claro" type="submit">Sair</button></form>`,
  );
});

rotasDaEscrivaninha.post("/conta/reenviar", async (c) => {
  const u = eu(c);
  if (!u.email_confirmado_em) await enviarLinkDeConfirmacao(c.env, u.id, u.email, u.idioma);
  return pagina(c, "Link enviado", html`<h1>Link enviado</h1><p>Confira a caixa de entrada de ${u.email}. <a href="/escrivaninha/">Voltar</a></p>`);
});

// Novo blog (plano pago permite mais de um)

rotasDaEscrivaninha.get("/novo-blog", (c) =>
  pagina(
    c,
    "Novo blog",
    html`<h1>Novo blog</h1>
<form class="form" method="post" action="/escrivaninha/novo-blog/">
<p><label for="endereco">Endereço</label><span class="campo-endereco"><input id="endereco" name="endereco" required maxlength="30" pattern="[a-z0-9-]{2,30}"><span class="sufixo">.${c.env.DOMINIO_PRINCIPAL}</span></span></p>
<p><label for="titulo">Nome do blog</label><input id="titulo" name="titulo" required maxlength="120"></p>
<p><button class="botao" type="submit">Criar</button></p>
</form>`,
  ),
);

rotasDaEscrivaninha.post("/novo-blog", async (c) => {
  const u = eu(c);
  const form = await c.req.formData();
  const sub = String(form.get("endereco") ?? "").trim().toLowerCase();
  const titulo = String(form.get("titulo") ?? "").trim().slice(0, 120);
  const recursos = await recursosDoUsuario(c.env, u.id);
  const total = await c.env.BANCO.prepare("SELECT COUNT(*) AS n FROM blogs WHERE usuario_id = ?").bind(u.id).first<{ n: number }>();
  let erro = "";
  if ((total?.n ?? 0) >= recursos.blogs) erro = "Seu plano já está no limite de blogs.";
  else if (subdominioValido(sub) || !titulo) erro = "Confira o endereço (letras minúsculas, números e hífen) e o nome.";
  else if (await c.env.BANCO.prepare("SELECT 1 FROM blogs WHERE subdominio = ?").bind(sub).first()) erro = "Esse endereço já tem dono.";
  if (erro) return pagina(c, "Novo blog", html`<h1>Novo blog</h1><p class="erro" role="alert">${erro}</p><p><a href="/escrivaninha/novo-blog/">Tentar de novo</a></p>`, undefined, 400);
  const novo = await c.env.BANCO.prepare("INSERT INTO blogs (usuario_id, subdominio, titulo, idioma, tema) VALUES (?, ?, ?, ?, 'folha') RETURNING id")
    .bind(u.id, sub, titulo, u.idioma)
    .first<{ id: number }>();
  return c.redirect(`/escrivaninha/b/${novo?.id}/`, 303);
});

// Textos de um blog

/** Listas da Escrivaninha (imagens, Estante, contas, denúncias): quantos itens por vez. */
const POR_VEZ = 30;

// Botão "Copiar" ao lado de cada código (só aparece com JavaScript); sem ele, o código se seleciona com um toque.
const SCRIPT_COPIAR = `(function(){document.querySelectorAll("[data-copiar]").forEach(function(b){var c=b.closest("li").querySelector(".codigo");if(!c||!navigator.clipboard)return;b.hidden=false;b.addEventListener("click",function(){navigator.clipboard.writeText(c.textContent).then(function(){b.textContent="Copiado";setTimeout(function(){b.textContent="Copiar"},1500)})})})})();`;

// Pergunta antes de apagar, nos formulários marcados com data-confirmar.
const SCRIPT_CONFIRMAR = `(function(){document.querySelectorAll("form[data-confirmar]").forEach(function(f){f.addEventListener("submit",function(ev){var pergunta=f.dataset.confirmar;if(window.confirm(pergunta)===false)ev.preventDefault()})})})();`;

/** Quantos textos cada grupo da lista mostra de uma vez; "Ver mais textos" traz a próxima leva. */
const TEXTOS_POR_VEZ = 15;

type ItemDaLista = Pick<Texto, "id" | "titulo" | "tipo" | "situacao" | "publicado_em" | "atualizado_em">;

rotasDaEscrivaninha.get("/b/:id", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const agora = agoraIso();
  const termo = (c.req.query("q") ?? "").trim().slice(0, 80);
  const padrao = `%${termo.replace(/[%_]/g, "")}%`;
  const busca = termo ? " AND (titulo LIKE ? OR corpo_md LIKE ? OR etiquetas LIKE ?)" : "";
  // Rascunhos, agendados, páginas fixas e publicados, nesta ordem. Cada grupo tem a sua conta e o seu "ver mais".
  const grupos = [
    { chave: "rascunhos", titulo: "Rascunhos", onde: "situacao = 'rascunho'", ordem: "atualizado_em DESC", data: (t: ItemDaLista) => `mexido em ${dataCurta(t.atualizado_em, "pt-BR")}` },
    { chave: "agendados", titulo: "Agendados", onde: "situacao = 'publicado' AND tipo = 'texto' AND publicado_em > ?", ordem: "publicado_em ASC", data: (t: ItemDaLista) => `sai em ${dataCurta(t.publicado_em ?? "", "pt-BR")}` },
    { chave: "paginas", titulo: "Páginas fixas", onde: "situacao = 'publicado' AND tipo = 'pagina'", ordem: "titulo", data: (t: ItemDaLista) => (t.publicado_em ? dataCurta(t.publicado_em, "pt-BR") : "") },
    { chave: "mostrar", titulo: "Publicados", onde: "situacao = 'publicado' AND tipo = 'texto' AND publicado_em <= ?", ordem: "publicado_em DESC", data: (t: ItemDaLista) => dataCurta(t.publicado_em ?? "", "pt-BR") },
  ];
  const valores = (g: (typeof grupos)[number]) => [blog.id, ...(g.onde.includes("?") ? [agora] : []), ...(termo ? [padrao, padrao, padrao] : [])];
  const contas = await c.env.BANCO.batch(
    grupos.map((g) => c.env.BANCO.prepare(`SELECT COUNT(*) AS n FROM textos WHERE blog_id = ? AND ${g.onde}${busca}`).bind(...valores(g))),
  );
  const totais = contas.map((r) => (r.results[0] as { n: number } | undefined)?.n ?? 0);
  const quantos = grupos.map((g, i) => quantosMostrar(c.req.query(g.chave), TEXTOS_POR_VEZ, totais[i] ?? 0));
  const listas = await c.env.BANCO.batch(
    grupos.map((g, i) =>
      c.env.BANCO.prepare(`SELECT id, titulo, tipo, situacao, publicado_em, atualizado_em FROM textos WHERE blog_id = ? AND ${g.onde}${busca} ORDER BY ${g.ordem} LIMIT ?`).bind(...valores(g), quantos[i] ?? TEXTOS_POR_VEZ),
    ),
  );
  const base = await origemDoBlog(c.env, blog);
  // O link "ver mais" mantém a busca e o que os outros grupos já mostram.
  const linkMais = (i: number) => {
    const p = new URLSearchParams();
    if (termo) p.set("q", termo);
    grupos.forEach((g, j) => {
      const n = j === i ? Math.min((quantos[j] ?? 0) + TEXTOS_POR_VEZ, totais[j] ?? 0) : quantos[j] ?? 0;
      if (n > TEXTOS_POR_VEZ) p.set(g.chave, String(n));
    });
    return `/escrivaninha/b/${blog.id}/?${p.toString()}#${ancora(grupos[i]?.chave ?? "")}-${(quantos[i] ?? 0) + 1}`;
  };
  const ancora = (chave: string) => (chave === "mostrar" ? "mais" : chave);
  const algum = totais.some((n) => n > 0);
  return pagina(
    c,
    blog.titulo,
    html`<h1 style="margin-bottom:.6rem">${blog.titulo}</h1>
${menuDoBlog(blog, "")}
<p class="acao"><a href="/escrivaninha/b/${blog.id}/textos/novo">Escrever um texto</a><a href="/escrivaninha/b/${blog.id}/textos/novo?tipo=pagina">Criar página fixa</a><a href="${base}/">Ver o blog</a></p>
<form class="busca" action="/escrivaninha/b/${blog.id}/" method="get" role="search">${confiavel(CONCHA_PEQUENA)}<input type="search" name="q" value="${termo}" maxlength="80" aria-label="Buscar nos meus textos" placeholder="buscar nos meus textos" enterkeyhint="search">${confiavel(CABECA_PEQUENA)}<button class="oculto" type="submit">Buscar</button></form>
${termo ? html`<p class="situacao" role="status">${algum ? `Textos com “${termo}”.` : `Nenhum texto com “${termo}”.`} <a href="/escrivaninha/b/${blog.id}/">Ver todos</a></p>` : ""}
${!termo && !algum ? html`<p>Nenhum texto ainda.</p>` : ""}
${grupos.map((g, i) => {
      const lista = (listas[i]?.results ?? []) as ItemDaLista[];
      if (!lista.length) return "";
      const total = totais[i] ?? 0;
      return html`<h2 class="menor">${g.titulo}</h2>
<ul class="itens">${lista.map(
        (t, k) => html`<li id="${ancora(g.chave)}-${k + 1}"><a href="/escrivaninha/b/${blog.id}/textos/${t.id}">${t.titulo}</a><span>${g.data(t)}</span></li>`,
      )}</ul>
${total > lista.length ? html`<p class="mais"><a href="${linkMais(i)}">Ver mais textos</a><span>${lista.length} de ${total}</span></p>` : ""}`;
    })}`,
  );
});

/** Data guardada em UTC mostrada no horário de Brasília (UTC-3) para o campo do editor. */
function dataLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(Date.parse(iso) - 180 * 60 * 1000).toISOString().slice(0, 16);
}

// Editor: fuso do navegador, pré-visualização ao vivo, botão para mostrar/esconder a prévia
// e cópia do que está sendo escrito no próprio navegador (localStorage), para não perder nada se a página fechar.
const SCRIPT_EDITOR = `(function(){
var z=document.getElementById("fuso");if(z)z.value=String(new Date().getTimezoneOffset());
var f=document.getElementById("form-texto"),e=document.getElementById("corpo"),ti=document.getElementById("titulo"),p=document.getElementById("previa"),g=document.querySelector(".escrivaninha"),b=document.getElementById("alternar-previa"),st=document.getElementById("estado-copia"),av=document.getElementById("aviso-rascunho");
if(!f||!e||!p)return;
var t=null,tc=null,n=0,chave="caramujo:escrita:"+f.getAttribute("action");
function previa(){var k=++n;fetch("/escrivaninha/previa",{method:"POST",headers:{"content-type":"text/plain;charset=utf-8"},body:e.value}).then(function(r){return r.text()}).then(function(h){if(k===n)p.innerHTML=h})}
function mostrar(sim,inicio){g.classList.toggle("escrivaninha--so-texto",!sim);b.textContent=sim?"Esconder pré-visualização":"Ver pré-visualização";b.setAttribute("aria-expanded",sim?"true":"false");if(sim&&!inicio)previa()}
if(b&&g){b.hidden=false;mostrar(!window.matchMedia("(max-width:48em)").matches,true);b.addEventListener("click",function(){mostrar(g.classList.contains("escrivaninha--so-texto"))})}
function hora(ms){var d=new Date(ms);return d.toLocaleDateString("pt-BR")+" às "+d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}
function guardar(){try{localStorage.setItem(chave,JSON.stringify({titulo:ti?ti.value:"",corpo:e.value,em:Date.now()}));if(st)st.textContent="Cópia guardada neste navegador às "+new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})+"."}catch(x){}}
function alterou(){e.dataset.alterado="1";clearTimeout(tc);tc=setTimeout(guardar,800)}
e.addEventListener("input",function(){alterou();if(!g||!g.classList.contains("escrivaninha--so-texto")){clearTimeout(t);t=setTimeout(previa,400)}});
if(ti)ti.addEventListener("input",alterou);
window.addEventListener("beforeunload",function(v){if(e.dataset.alterado){guardar();v.preventDefault()}});
f.addEventListener("submit",function(){delete e.dataset.alterado;try{sessionStorage.setItem("caramujo:enviado",chave)}catch(x){}});
try{if(/[?&]salvo=1/.test(location.search)){var ch=sessionStorage.getItem("caramujo:enviado");if(ch)localStorage.removeItem(ch);sessionStorage.removeItem("caramujo:enviado");localStorage.removeItem(chave)}}catch(x){}
var c=null;try{c=JSON.parse(localStorage.getItem(chave)||"null")}catch(x){}
if(c&&av&&(c.corpo!==e.value||(ti&&c.titulo!==ti.value))){
av.hidden=false;document.getElementById("hora-rascunho").textContent=hora(c.em);
document.getElementById("recuperar-rascunho").addEventListener("click",function(){e.value=c.corpo;if(ti&&c.titulo)ti.value=c.titulo;e.dataset.alterado="1";av.hidden=true;previa();e.focus()});
document.getElementById("descartar-rascunho").addEventListener("click",function(){try{localStorage.removeItem(chave)}catch(x){}av.hidden=true});
}
})();`;

function editor(c: C, blog: Blog, texto: Partial<Texto> & { tipo: Texto["tipo"] }, erro = ""): Response {
  const etiquetas = (JSON.parse(texto.etiquetas || "[]") as string[]).join(", ");
  const acao = texto.id ? `/escrivaninha/b/${blog.id}/textos/${texto.id}` : `/escrivaninha/b/${blog.id}/textos/novo`;
  const publicado = texto.situacao === "publicado";
  return pagina(
    c,
    texto.titulo || "Novo texto",
    html`<h1>${texto.id ? "Editar" : texto.tipo === "pagina" ? "Nova página fixa" : "Novo texto"}</h1>
${menuDoBlog(blog, "editor")}
${erro ? html`<p class="erro" role="alert">${erro}</p>` : ""}
<form class="form" id="form-texto" method="post" action="${acao}">
<input type="hidden" name="tipo" value="${texto.tipo}">
<p><label for="titulo">Título</label><input id="titulo" name="titulo" required maxlength="200" value="${texto.titulo ?? ""}"></p>
<details class="metadados">
<summary>Mais opções</summary>
<p><label for="slug">Endereço do texto</label><input id="slug" name="slug" maxlength="80" value="${texto.slug ?? ""}" aria-describedby="slug-ajuda"><span class="ajuda" id="slug-ajuda">Em branco, vem do título.</span></p>
${texto.tipo === "texto"
      ? html`<p><label for="etiquetas">Etiquetas</label><input id="etiquetas" name="etiquetas" maxlength="400" value="${etiquetas}" aria-describedby="etiquetas-ajuda"><span class="ajuda" id="etiquetas-ajuda">Separadas por vírgula. Aparecem no fim como "Arquivado em", com link para os outros textos da mesma etiqueta; a lista de todas fica na busca do blog.</span></p>
<p><label for="data">Data e hora de publicação</label><input id="data" name="data" type="datetime-local" value="${dataLocal(texto.publicado_em)}" aria-describedby="data-ajuda"><input type="hidden" name="fuso" id="fuso" value="180"><span class="ajuda" id="data-ajuda">Em branco, publica na hora. Com data futura, o texto fica agendado e aparece sozinho nesse horário; na Concha, a carta por e-mail sai junto.</span></p>
<p><label><input type="checkbox" name="varal" value="1"${texto.pode_ir_ao_varal === 0 ? "" : confiavel(" checked")}> Pode aparecer no Varal</label></p>`
      : ""}
<p><label for="idioma">Idioma deste texto</label><select id="idioma" name="idioma">
<option value="">o mesmo do blog</option>
<option value="pt-BR"${texto.idioma === "pt-BR" ? confiavel(" selected") : ""}>português</option>
<option value="en"${texto.idioma === "en" ? confiavel(" selected") : ""}>inglês</option>
</select></p>
</details>
<div class="aviso-rascunho" id="aviso-rascunho" role="status" hidden><p style="margin:0 0 .6em">Há uma versão deste texto que não foi salva, escrita neste navegador em <span id="hora-rascunho"></span>.</p><p class="botoes" style="margin:0"><button class="botao" type="button" id="recuperar-rascunho">Continuar de onde parei</button><button class="botao botao--claro" type="button" id="descartar-rascunho">Descartar</button></p></div>
<div class="editor-barra"><p class="situacao" id="estado-copia" aria-live="polite"></p><button class="botao botao--claro" type="button" id="alternar-previa" aria-controls="previa" hidden>Esconder pré-visualização</button></div>
<div class="escrivaninha">
<p><label for="corpo">Texto (Markdown)</label><textarea id="corpo" name="corpo" spellcheck="true">${texto.corpo_md ?? ""}</textarea></p>
<div class="escrivaninha__previa"><p class="rotulo" aria-hidden="true">Pré-visualização</p><div class="previa" id="previa" aria-live="off">${confiavel(markdownParaHtml(texto.corpo_md ?? ""))}</div></div>
</div>
<p class="nota">Para pôr uma imagem, envie em <a href="/escrivaninha/b/${blog.id}/imagens/">Imagens</a> e cole o código que aparece lá.</p>
<div class="salvar">
<button class="botao" type="submit" name="acao" value="publicar">${publicado ? "Salvar e manter publicado" : "Publicar"}</button>
<button class="botao botao--claro" type="submit" name="acao" value="${publicado ? "despublicar" : "rascunho"}">${publicado ? "Voltar para rascunho" : "Salvar rascunho"}</button>
</div>
</form>
${texto.id
      ? html`<form method="post" action="/escrivaninha/b/${blog.id}/textos/${texto.id}/apagar" style="margin-top:3em" data-confirmar="Apagar este texto? Não dá para desfazer."><button class="botao botao--claro" type="submit">Apagar este texto</button></form>`
      : ""}`,
    SCRIPT_EDITOR + SCRIPT_CONFIRMAR,
    erro ? 400 : 200,
  );
}

const ERROS_TEXTO = {
  titulo: "Dê um título ao texto.",
  slug: "Esse endereço não pode ser usado. Escolha outro.",
  "slug-ocupado": "Já existe um texto com esse endereço neste blog.",
  grande: "O texto passou do tamanho máximo (200 mil caracteres).",
  "email-nao-confirmado": "Para publicar, confirme antes o seu e-mail pelo link que enviamos. O texto pode ser salvo como rascunho enquanto isso. Se o e-mail não chegou, peça outro na página inicial da Escrivaninha.",
};

function mensagemDeErro(r: Exclude<ResultadoSalvar, { ok: true }>, dominioPrincipal: string): string {
  if (r.erro === "link-perigoso") {
    const lista = r.dominios.join(", ");
    return `O texto não foi publicado porque ${r.dominios.length > 1 ? "estes endereços aparecem" : "este endereço aparece"} numa lista de sites com vírus ou golpe: ${lista}. Tire ${r.dominios.length > 1 ? "os links" : "o link"} e publique de novo. O rascunho pode ser salvo normalmente. Se for engano, escreva para ajuda@${dominioPrincipal}.`;
  }
  return ERROS_TEXTO[r.erro];
}

function dadosDoFormulario(form: FormData): DadosTexto {
  const acao = String(form.get("acao") ?? "rascunho");
  return {
    titulo: String(form.get("titulo") ?? ""),
    corpo: String(form.get("corpo") ?? "").replace(/\r\n/g, "\n"),
    slug: String(form.get("slug") ?? ""),
    tipo: form.get("tipo") === "pagina" ? "pagina" : "texto",
    etiquetas: String(form.get("etiquetas") ?? ""),
    idioma: String(form.get("idioma") ?? ""),
    data: String(form.get("data") ?? ""),
    podeIrAoVaral: form.get("tipo") === "pagina" ? true : form.get("varal") === "1",
    fusoMinutos: Number(form.get("fuso") ?? 180),
    acao: acao === "publicar" || acao === "despublicar" ? acao : "rascunho",
  };
}

rotasDaEscrivaninha.get("/b/:id/textos/novo", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  return editor(c, blog, { tipo: c.req.query("tipo") === "pagina" ? "pagina" : "texto" });
});

rotasDaEscrivaninha.post("/b/:id/textos/novo", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const dados = dadosDoFormulario(await c.req.formData());
  const r = await salvarTexto(c.env, blog, dados);
  if (!r.ok) return editor(c, blog, { tipo: dados.tipo ?? "texto", titulo: dados.titulo, corpo_md: dados.corpo, slug: dados.slug }, mensagemDeErro(r, c.env.DOMINIO_PRINCIPAL));
  return c.redirect(`/escrivaninha/b/${blog.id}/textos/${r.texto.id}?salvo=1`, 303);
});

rotasDaEscrivaninha.get("/b/:id/textos/:tid", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const texto = await c.env.BANCO.prepare("SELECT * FROM textos WHERE id = ? AND blog_id = ?").bind(Number(c.req.param("tid")), blog.id).first<Texto>();
  if (!texto) return semBlog(c);
  return editor(c, blog, texto);
});

rotasDaEscrivaninha.post("/b/:id/textos/:tid", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const dados = dadosDoFormulario(await c.req.formData());
  const r = await salvarTexto(c.env, blog, dados, Number(c.req.param("tid")));
  if (!r.ok) return editor(c, blog, { id: Number(c.req.param("tid")), tipo: dados.tipo ?? "texto", titulo: dados.titulo, corpo_md: dados.corpo, slug: dados.slug }, mensagemDeErro(r, c.env.DOMINIO_PRINCIPAL));
  return c.redirect(`/escrivaninha/b/${blog.id}/textos/${r.texto.id}?salvo=1`, 303);
});

rotasDaEscrivaninha.post("/b/:id/textos/:tid/apagar", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  await apagarTexto(c.env, blog, Number(c.req.param("tid")));
  return c.redirect(`/escrivaninha/b/${blog.id}/`, 303);
});

rotasDaEscrivaninha.post("/previa", async (c) => {
  const corpo = (await c.req.text()).slice(0, 200_000);
  return c.html(markdownParaHtml(corpo));
});

// Ajustes do blog

rotasDaEscrivaninha.get("/b/:id/ajustes", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const recursos = await recursosDoUsuario(c.env, blog.usuario_id);
  const marcado = (v: number) => (v ? confiavel(" checked") : "");
  return pagina(
    c,
    `Ajustes de ${blog.titulo}`,
    html`<h1>Ajustes</h1>
${menuDoBlog(blog, "ajustes/")}
${c.req.query("salvo") ? html`<p class="ok" role="status">Ajustes salvos.</p>` : ""}
<form class="form" method="post" action="/escrivaninha/b/${blog.id}/ajustes/">
<p><label for="titulo">Nome do blog</label><input id="titulo" name="titulo" required maxlength="120" value="${blog.titulo}"></p>
<p><label for="apresentacao">Apresentação (uma linha, embaixo do nome)</label><input id="apresentacao" name="apresentacao" maxlength="200" value="${blog.apresentacao}"></p>
<p><label for="cidade">Cidade (aparece na data dos textos, como numa carta)</label><input id="cidade" name="cidade" maxlength="60" value="${blog.cidade}"></p>
<p><label for="idioma">Idioma do blog</label><select id="idioma" name="idioma"><option value="pt-BR"${blog.idioma === "pt-BR" ? confiavel(" selected") : ""}>português</option><option value="en"${blog.idioma === "en" ? confiavel(" selected") : ""}>inglês</option></select></p>
<fieldset><legend>Tema</legend>
${TEMAS.map((t) => {
      const bloqueado = t.exclusivo && !recursos.temasExtras;
      return html`<label class="tema"><input type="radio" name="tema" value="${t.id}"${blog.tema === t.id ? confiavel(" checked") : ""}${bloqueado ? confiavel(" disabled") : ""}><span>${t.nome["pt-BR"]}${bloqueado ? html` <span class="situacao">(Concha)</span>` : ""}<small>${t.descricao["pt-BR"]}</small></span></label>`;
    })}</fieldset>
<fieldset><legend>Apoie quem escreve (opcional, em qualquer plano)</legend>
<p><label for="apoio_pix">Sua chave Pix</label><input id="apoio_pix" name="apoio_pix" maxlength="80" value="${blog.apoio_pix}" aria-describedby="apoio-ajuda"></p>
<p><label for="apoio_link">Ou um link de apoio (Apoia.se, Catarse, Ko-fi...)</label><input id="apoio_link" name="apoio_link" type="url" maxlength="300" value="${blog.apoio_link}" placeholder="https://"></p>
<p class="ajuda" id="apoio-ajuda">Aparece no rodapé do blog. O dinheiro vai direto para você; o Caramujo não toca nele. Use a <strong>chave aleatória</strong> do seu banco: chave de CPF ou telefone fica visível para qualquer leitor.</p>
</fieldset>
<p><label><input type="checkbox" name="bloquear_ia" value="1"${marcado(blog.bloquear_robos_ia)}> Pedir aos robôs de IA que não leiam o blog (robots.txt)</label></p>
<p><label><input type="checkbox" name="varal" value="1"${marcado(blog.pode_ir_ao_varal)}> Este blog pode aparecer na lista de blogs e no Varal</label></p>
${recursos.removerAssinatura
      ? html`<p><label><input type="checkbox" name="assinatura" value="1"${marcado(blog.assinatura_visivel)}> Mostrar "Escrito no Caramujo" no rodapé</label></p>`
      : html`<p class="nota">Tirar "Escrito no Caramujo" do rodapé faz parte da <a href="/escrivaninha/plano/">Concha</a>.</p>`}
${recursos.cssProprio
      ? html`<p><label for="css">CSS próprio</label><textarea id="css" name="css" maxlength="${LIMITE_CSS}" spellcheck="false" aria-describedby="css-ajuda">${blog.css_proprio}</textarea><span class="ajuda" id="css-ajuda">Entra depois do tema e muda qualquer parte da aparência. O texto e a ordem da página continuam os mesmos. Imagens só em data:image ou enviadas ao Caramujo (/i/...); endereços de outros sites e @import ficam de fora. O rodapé com "Escrito no Caramujo" e "Denunciar este blog" não muda com o CSS.</span></p>
${cssIgnorado(blog.css_proprio)}
<details><summary>Modelo para começar</summary><p class="nota">Copie para o campo acima e mude o que quiser. As cores são as do tema escolhido.</p><pre><code>${modeloCss(blog.tema)}</code></pre></details>`
      : ""}
<div class="salvar"><button class="botao" type="submit">Salvar ajustes</button><a class="situacao" href="${await origemDoBlog(c.env, blog)}/">Ver o blog</a></div>
</form>
<form class="form" method="post" action="/escrivaninha/b/${blog.id}/apagar" style="margin-top:3em">
<h2 class="menor">Apagar o blog</h2>
<p class="nota">Apagar o blog tira do ar todos os textos e imagens dele. Não dá para desfazer. Baixe uma cópia antes em <a href="/escrivaninha/conta/">Dados e exportação</a>.</p>
<p><label for="confirmar-blog">Para confirmar, digite o endereço do blog (${blog.subdominio})</label><input id="confirmar-blog" name="confirmar" required></p>
<button class="botao botao--claro" type="submit">Apagar este blog</button>
</form>`,
  );
});

rotasDaEscrivaninha.post("/b/:id/ajustes", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const recursos = await recursosDoUsuario(c.env, blog.usuario_id);
  const form = await c.req.formData();
  const escolhido = TEMAS.find((t) => t.id === form.get("tema"));
  const tema = escolhido && (!escolhido.exclusivo || recursos.temasExtras) ? escolhido.id : blog.tema;
  await c.env.BANCO.prepare(
    `UPDATE blogs SET titulo = ?, apresentacao = ?, cidade = ?, idioma = ?, tema = ?, bloquear_robos_ia = ?, pode_ir_ao_varal = ?,
       assinatura_visivel = ?, css_proprio = ?, apoio_pix = ?, apoio_link = ?, versao_cache = versao_cache + 1 WHERE id = ?`,
  )
    .bind(
      String(form.get("titulo") ?? blog.titulo).trim().slice(0, 120) || blog.titulo,
      String(form.get("apresentacao") ?? "").trim().slice(0, 200),
      String(form.get("cidade") ?? "").trim().slice(0, 60),
      form.get("idioma") === "en" ? "en" : "pt-BR",
      tema,
      form.get("bloquear_ia") === "1" ? 1 : 0,
      form.get("varal") === "1" ? 1 : 0,
      recursos.removerAssinatura ? (form.get("assinatura") === "1" ? 1 : 0) : 1,
      // Guarda o texto como o autor escreveu (com comentários e formatação); a limpeza roda ao montar a página.
      recursos.cssProprio ? String(form.get("css") ?? "").slice(0, LIMITE_CSS) : blog.css_proprio,
      String(form.get("apoio_pix") ?? "").trim().replace(/[<>"]/g, "").slice(0, 80),
      urlValida(String(form.get("apoio_link") ?? "")) ?? "",
      blog.id,
    )
    .run();
  const css = String(form.get("css") ?? "");
  if (recursos.cssProprio && css !== blog.css_proprio) await registrarSinaisDeCss(c.env, blog, sinaisDeCss(css));
  return c.redirect(`/escrivaninha/b/${blog.id}/ajustes/?salvo=1`, 303);
});

rotasDaEscrivaninha.post("/b/:id/apagar", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const form = await c.req.formData();
  if (String(form.get("confirmar") ?? "").trim() !== blog.subdominio) {
    return pagina(c, "Apagar blog", html`<h1>Nada foi apagado</h1><p>O endereço digitado não confere. <a href="/escrivaninha/b/${blog.id}/ajustes/">Voltar</a></p>`, undefined, 400);
  }
  await removerDominio(c.env, blog);
  const { results } = await c.env.BANCO.prepare("SELECT chave FROM imagens WHERE blog_id = ?").bind(blog.id).all<{ chave: string }>();
  await apagarArquivos(c.env, results.map((r) => r.chave));
  await c.env.BANCO.prepare("DELETE FROM blogs WHERE id = ?").bind(blog.id).run();
  return c.redirect("/escrivaninha/", 303);
});

// Estante

function urlValida(entrada: string): string | null {
  try {
    const url = new URL(entrada.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

rotasDaEscrivaninha.get("/b/:id/estante", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const total = (await c.env.BANCO.prepare("SELECT COUNT(*) AS n FROM estante WHERE blog_id = ?").bind(blog.id).first<{ n: number }>())?.n ?? 0;
  const mostrar = quantosMostrar(c.req.query("mostrar"), POR_VEZ, total);
  const { results } = await c.env.BANCO.prepare("SELECT * FROM estante WHERE blog_id = ? ORDER BY ordem, id LIMIT ?")
    .bind(blog.id, mostrar)
    .all<{ id: number; titulo: string; url: string; descricao: string }>();
  return pagina(
    c,
    "Estante",
    html`<h1>Estante</h1>
${menuDoBlog(blog, "estante/")}
<p>Blogs que você lê e recomenda. Aparecem no rodapé do seu blog e ajudam outras pessoas a achar quem escreve.</p>
${results.length
      ? html`<ul class="lista-simples">${results.map(
          (e, k) => html`<li id="mais-${k + 1}"><span class="quebra"><a href="${e.url}">${e.titulo}</a>${e.descricao ? html`, ${e.descricao}` : ""}</span>
<form method="post" action="/escrivaninha/b/${blog.id}/estante/${e.id}/apagar"><button class="botao botao--claro" type="submit">Tirar</button></form></li>`,
        )}</ul>
${total > results.length ? html`<p class="mais"><a href="?mostrar=${String(Math.min(mostrar + POR_VEZ, total))}#mais-${String(results.length + 1)}">Ver mais</a><span>${results.length} de ${total}</span></p>` : ""}`
      : ""}
<form class="form" method="post" action="/escrivaninha/b/${blog.id}/estante/">
<p><label for="titulo">Nome do blog</label><input id="titulo" name="titulo" required maxlength="80"></p>
<p><label for="url">Endereço</label><input id="url" name="url" type="url" required maxlength="300" placeholder="https://"></p>
<p><label for="descricao">Uma linha sobre ele (opcional)</label><input id="descricao" name="descricao" maxlength="120"></p>
<p><button class="botao" type="submit">Pôr na Estante</button></p>
</form>`,
  );
});

rotasDaEscrivaninha.post("/b/:id/estante", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const form = await c.req.formData();
  const url = urlValida(String(form.get("url") ?? ""));
  const titulo = String(form.get("titulo") ?? "").trim().slice(0, 80);
  const total = await c.env.BANCO.prepare("SELECT COUNT(*) AS n FROM estante WHERE blog_id = ?").bind(blog.id).first<{ n: number }>();
  if (url && titulo && (total?.n ?? 0) < 30) {
    await c.env.BANCO.prepare("INSERT INTO estante (blog_id, titulo, url, descricao, ordem) VALUES (?, ?, ?, ?, ?)")
      .bind(blog.id, titulo, url, String(form.get("descricao") ?? "").trim().slice(0, 120), (total?.n ?? 0) + 1)
      .run();
    await trocarVersaoDoBlog(c.env, blog.id);
  }
  return c.redirect(`/escrivaninha/b/${blog.id}/estante/`, 303);
});

rotasDaEscrivaninha.post("/b/:id/estante/:eid/apagar", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  await c.env.BANCO.prepare("DELETE FROM estante WHERE id = ? AND blog_id = ?").bind(Number(c.req.param("eid")), blog.id).run();
  await trocarVersaoDoBlog(c.env, blog.id);
  return c.redirect(`/escrivaninha/b/${blog.id}/estante/`, 303);
});

// Visitas

rotasDaEscrivaninha.get("/b/:id/visitas", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const recursos = await recursosDoUsuario(c.env, blog.usuario_id);
  const dias = Math.min(Number(c.req.query("dias") ?? 30) || 30, recursos.estatisticasDias ?? 3650);
  const desde = new Date(Date.now() - dias * 86400 * 1000).toISOString().slice(0, 10);
  const consulta = (coluna: string) =>
    c.env.BANCO.prepare(
      `SELECT ${coluna} AS chave, SUM(visitas) AS visitas, SUM(unicos) AS unicos FROM visitas_dia WHERE blog_id = ? AND dia >= ? GROUP BY ${coluna} ORDER BY visitas DESC LIMIT 15`,
    )
      .bind(blog.id, desde)
      .all<{ chave: string; visitas: number; unicos: number }>();
  const [porCaminho, porOrigem, porPais, porAparelho, total, sublinhados] = await Promise.all([
    consulta("caminho"),
    consulta("origem"),
    consulta("pais"),
    consulta("aparelho"),
    c.env.BANCO.prepare("SELECT COALESCE(SUM(visitas),0) AS visitas, COALESCE(SUM(unicos),0) AS unicos FROM visitas_dia WHERE blog_id = ? AND dia >= ?")
      .bind(blog.id, desde)
      .first<{ visitas: number; unicos: number }>(),
    c.env.BANCO.prepare(
      "SELECT t.titulo, COUNT(*) AS n FROM sublinhados s JOIN textos t ON t.id = s.texto_id WHERE t.blog_id = ? GROUP BY t.id ORDER BY n DESC LIMIT 10",
    )
      .bind(blog.id)
      .all<{ titulo: string; n: number }>(),
  ]);
  const tabela = (titulo: string, linhas: { chave: string; visitas: number; unicos: number }[], vazio: string) =>
    html`<h2>${titulo}</h2>${linhas.length
      ? html`<table class="numeros"><thead><tr><th scope="col">${titulo}</th><th scope="col">Visitas</th><th scope="col">Pessoas</th></tr></thead><tbody>${linhas.map(
          (l) => html`<tr><td>${l.chave || vazio}</td><td>${l.visitas}</td><td>${l.unicos}</td></tr>`,
        )}</tbody></table>`
      : html`<p>Sem dados.</p>`}`;
  return pagina(
    c,
    "Visitas",
    html`<h1>Visitas</h1>
${menuDoBlog(blog, "visitas/")}
<p>Últimos ${dias} dias: ${total?.visitas ?? 0} visitas de cerca de ${total?.unicos ?? 0} pessoas por dia somadas. Contadas sem cookies; robôs ficam de fora.</p>
${recursos.estatisticasDias === null ? html`<p><a href="?dias=7">7 dias</a> · <a href="?dias=30">30 dias</a> · <a href="?dias=365">1 ano</a></p>` : ""}
${tabela("Páginas", porCaminho.results, "/")}
${tabela("Origem", porOrigem.results, "direto ou desconhecida")}
${tabela("País", porPais.results, "desconhecido")}
${tabela("Aparelho", porAparelho.results, "desconhecido")}
<h2>Sublinhados</h2>
<p class="nota">Só você vê estes números.</p>
${sublinhados.results.length ? html`<ul>${sublinhados.results.map((s) => html`<li>${s.titulo}: ${s.n}</li>`)}</ul>` : html`<p>Nenhum ainda.</p>`}`,
  );
});

// Imagens

rotasDaEscrivaninha.get("/b/:id/imagens", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const recursos = await recursosDoUsuario(c.env, blog.usuario_id);
  const usado = await bytesUsados(c.env, blog.usuario_id);
  const totalDeImagens = (await c.env.BANCO.prepare("SELECT COUNT(*) AS n FROM imagens WHERE blog_id = ?").bind(blog.id).first<{ n: number }>())?.n ?? 0;
  const mostrar = quantosMostrar(c.req.query("mostrar"), POR_VEZ, totalDeImagens);
  const { results } = await c.env.BANCO.prepare("SELECT id, chave, bytes, descricao FROM imagens WHERE blog_id = ? ORDER BY id DESC LIMIT ?")
    .bind(blog.id, mostrar)
    .all<{ id: number; chave: string; bytes: number; descricao: string }>();
  const origem = origemPrincipal(c.env);
  const erro = c.req.query("erro");
  const mensagensErro: Record<string, string> = {
    tipo: recursos.arquivos ? "Envie JPG, PNG, WEBP, GIF, PDF ou MP3." : "Envie JPG, PNG, WEBP ou GIF.",
    grande: "Cada imagem pode ter até 5 MB; cada PDF ou MP3, até 20 MB.",
    cota: "O espaço de imagens do seu plano acabou.",
    concha: "PDF e áudio MP3 fazem parte da Concha.",
  };
  const tiposAceitos = `image/jpeg,image/png,image/webp,image/gif${recursos.arquivos ? ",application/pdf,audio/mpeg" : ""}`;
  return pagina(
    c,
    "Imagens",
    html`<h1>Imagens</h1>
${menuDoBlog(blog, "imagens/")}
<p>Usado: ${mb(usado)} de ${mb(recursos.bytesImagens)}. Antes do envio, o navegador tira os dados escondidos das fotos, como o local onde foram tiradas.</p>
<p class="nota">${recursos.arquivos
      ? "Na Concha, também dá para enviar PDF (até 20 MB, o leitor baixa ao clicar) e áudio MP3 (até 20 MB, toca no próprio texto)."
      : html`PDF e áudio MP3 nos textos fazem parte da <a href="/escrivaninha/plano/">Concha</a>.`}</p>
${erro && mensagensErro[erro] ? html`<p class="erro" role="alert">${mensagensErro[erro]}</p>` : ""}
<form class="form" id="form-imagem" method="post" action="/escrivaninha/b/${blog.id}/imagens/" enctype="multipart/form-data">
<p><label for="arquivo">${recursos.arquivos ? "Escolher imagem, PDF ou MP3" : "Escolher imagem"}</label><input id="arquivo" name="arquivo" type="file" accept="${tiposAceitos}" required></p>
<p><label for="descricao">${recursos.arquivos ? "Descrição (para quem não enxerga ou não ouve; no PDF, vira o texto do link)" : "Descrição da imagem (para quem não enxerga)"}</label><input id="descricao" name="descricao" maxlength="200"></p>
<p><button class="botao" type="submit">Enviar</button></p>
</form>
${results.length
      ? html`<ul class="lista-simples">${results.map((i, k) => {
          const endereco = `${origem}/i/${i.chave}`;
          const codigo = i.chave.endsWith(".pdf")
            ? `[${i.descricao || "nome do arquivo"}](${endereco})`
            : `![${i.descricao || (i.chave.endsWith(".mp3") ? "descreva o áudio aqui" : "descreva a imagem aqui")}](${endereco})`;
          return html`<li style="display:block" id="mais-${k + 1}">${i.chave.endsWith(".pdf")
            ? html`<p>PDF: <a class="quebra" href="${endereco}">${i.descricao || i.chave}</a></p>`
            : i.chave.endsWith(".mp3")
              ? html`<audio controls preload="none" src="${endereco}" style="max-width:100%"></audio>`
              : html`<img src="${endereco}" alt="${i.descricao}" loading="lazy" style="max-height:8em;width:auto">`}
<p class="nota" style="margin:.3em 0 .1em">Código para colar no texto (um toque seleciona tudo):</p>
<code class="codigo" tabindex="0">${codigo}</code>
<div class="botoes"><span class="situacao">${mb(i.bytes)}</span><button class="botao botao--claro" type="button" data-copiar hidden>Copiar</button>
<form method="post" action="/escrivaninha/b/${blog.id}/imagens/${i.id}/apagar" data-confirmar="Apagar esta imagem? Os textos que usam ela ficam sem a imagem."><button class="botao botao--claro" type="submit">Apagar</button></form></div></li>`;
        })}</ul>
${totalDeImagens > results.length ? html`<p class="mais"><a href="?mostrar=${String(Math.min(mostrar + POR_VEZ, totalDeImagens))}#mais-${String(results.length + 1)}">Ver mais</a><span>${results.length} de ${totalDeImagens}</span></p>` : ""}`
      : ""}`,
    SCRIPT_LIMPAR_METADADOS + SCRIPT_COPIAR + SCRIPT_CONFIRMAR,
  );
});

rotasDaEscrivaninha.post("/b/:id/imagens", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const form = await c.req.formData();
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File)) return c.redirect(`/escrivaninha/b/${blog.id}/imagens/?erro=tipo`, 303);
  const r = await guardarImagem(c.env, blog, arquivo, String(form.get("descricao") ?? ""));
  return c.redirect(`/escrivaninha/b/${blog.id}/imagens/${r.ok ? "" : `?erro=${r.erro}`}`, 303);
});

rotasDaEscrivaninha.post("/b/:id/imagens/:img/apagar", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  await apagarImagem(c.env, blog, Number(c.req.param("img")));
  return c.redirect(`/escrivaninha/b/${blog.id}/imagens/`, 303);
});

// Cartas (assinantes)

rotasDaEscrivaninha.get("/b/:id/cartas", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const recursos = await recursosDoUsuario(c.env, blog.usuario_id);
  const contagem = await c.env.BANCO.prepare(
    "SELECT SUM(situacao = 'ativo') AS ativos, SUM(situacao = 'pendente') AS pendentes FROM assinantes WHERE blog_id = ?",
  )
    .bind(blog.id)
    .first<{ ativos: number | null; pendentes: number | null }>();
  return pagina(
    c,
    "Cartas",
    html`<h1>Cartas</h1>
${menuDoBlog(blog, "cartas/")}
${recursos.assinantesCartas
      ? html`<p>Cada texto novo publicado segue por e-mail para quem assinou. Assinantes ativos: ${contagem?.ativos ?? 0} de até ${recursos.assinantesCartas}. Esperando confirmação: ${contagem?.pendentes ?? 0}.</p>
<p><a href="/escrivaninha/b/${blog.id}/cartas.csv">Baixar a lista (CSV)</a></p>`
      : html`<p>As Cartas mandam cada texto novo por e-mail para os leitores que assinarem. Fazem parte da <a href="/escrivaninha/plano/">Concha</a>.</p>`}`,
  );
});

rotasDaEscrivaninha.get("/b/:id/cartas.csv", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const { results } = await c.env.BANCO.prepare("SELECT email, situacao, criado_em FROM assinantes WHERE blog_id = ? ORDER BY id")
    .bind(blog.id)
    .all<{ email: string; situacao: string; criado_em: string }>();
  return new Response("email,situacao,criado_em\n" + results.map((a) => `${a.email},${a.situacao},${a.criado_em}`).join("\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="cartas-${blog.subdominio}.csv"` },
  });
});

// Domínio próprio

rotasDaEscrivaninha.get("/b/:id/dominio", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  const recursos = await recursosDoUsuario(c.env, blog.usuario_id);
  const dominio = await dominioDoBlog(c.env, blog.id);
  const erro = c.req.query("erro");
  const detalhe: Record<string, string> = {
    dns: "O registro CNAME ainda não aponta para o Caramujo. Mudanças de DNS podem levar algumas horas.",
    certificado: "O DNS já está certo. O certificado HTTPS está sendo emitido; volte em alguns minutos.",
  };
  return pagina(
    c,
    "Domínio",
    html`<h1>Domínio próprio</h1>
${menuDoBlog(blog, "dominio/")}
${!recursos.dominioProprio
      ? html`<p>Use um endereço seu, como cadernodamarta.com.br, no lugar de ${blog.subdominio}.${c.env.DOMINIO_PRINCIPAL}. Faz parte da <a href="/escrivaninha/plano/">Concha</a>.</p>`
      : !dominiosLigados(c.env) && !dominio
        ? html`<p>A ligação de domínios próprios ainda está sendo preparada. Assim que estiver pronta, ela aparece aqui e avisamos por e-mail. Dúvidas: ajuda@${c.env.DOMINIO_PRINCIPAL}.</p>`
      : dominio
        ? html`<p>Domínio: <strong>${dominio.hostname}</strong>. Situação: ${dominio.situacao === "ativo" ? "funcionando, com HTTPS" : dominio.situacao === "erro" ? "com erro" : "esperando configuração"}.</p>
${dominio.situacao !== "ativo"
            ? html`<p>No site onde você comprou o domínio, crie este registro:</p>
<table><thead><tr><th scope="col">Tipo</th><th scope="col">Nome</th><th scope="col">Valor</th></tr></thead>
<tbody><tr><td>CNAME</td><td>${dominio.hostname}</td><td>${alvoCname(c.env)}</td></tr></tbody></table>
<p class="nota">Alguns registradores pedem só a primeira parte do nome (por exemplo, "www"). Para o domínio sem "www", procure a opção ALIAS ou ANAME.</p>
${dominio.detalhe && detalhe[dominio.detalhe] ? html`<p class="erro">${detalhe[dominio.detalhe]}</p>` : ""}
<form method="post" action="/escrivaninha/b/${blog.id}/dominio/verificar"><button class="botao" type="submit">Verificar</button></form>`
            : ""}
<form method="post" action="/escrivaninha/b/${blog.id}/dominio/remover" style="margin-top:2em"><button class="botao botao--claro" type="submit">Deixar de usar este domínio</button></form>`
        : html`${erro ? html`<p class="erro" role="alert">${erro === "ocupado" ? "Esse domínio já está ligado a outro blog." : erro === "desligado" ? "A ligação de domínios ainda está sendo preparada." : "Esse endereço não parece um domínio válido."}</p>` : ""}
<form class="form" method="post" action="/escrivaninha/b/${blog.id}/dominio/">
<p><label for="dominio">Seu domínio</label><input id="dominio" name="dominio" required maxlength="253" placeholder="cadernodamarta.com.br"></p>
<p><button class="botao" type="submit">Continuar</button></p>
</form>`}`,
  );
});

rotasDaEscrivaninha.post("/b/:id/dominio", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  if (!(await recursosDoUsuario(c.env, blog.usuario_id)).dominioProprio) return c.redirect("/escrivaninha/plano/", 303);
  const form = await c.req.formData();
  const r = await adicionarDominio(c.env, blog, String(form.get("dominio") ?? ""));
  return c.redirect(`/escrivaninha/b/${blog.id}/dominio/${r === "ok" ? "" : `?erro=${r}`}`, 303);
});

rotasDaEscrivaninha.post("/b/:id/dominio/verificar", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  await verificarDominio(c.env, blog);
  return c.redirect(`/escrivaninha/b/${blog.id}/dominio/`, 303);
});

rotasDaEscrivaninha.post("/b/:id/dominio/remover", async (c) => {
  const blog = await blogDoAutor(c);
  if (!blog) return semBlog(c);
  await removerDominio(c.env, blog);
  return c.redirect(`/escrivaninha/b/${blog.id}/dominio/`, 303);
});

// Plano

rotasDaEscrivaninha.get("/plano", async (c) => {
  const u = eu(c);
  const a = await c.env.BANCO.prepare("SELECT * FROM assinaturas WHERE usuario_id = ?").bind(u.id).first<Assinatura>();
  const plano = await planoDoUsuario(c.env, u.id);
  const vagas = await vagasFundador(c.env);
  // Assinatura paga valendo agora. A conta administradora tem a Concha sem ela (ver planoDoUsuario).
  const pagante = Boolean(a && a.plano === "casa" && (a.situacao !== "cancelada" || (a.valido_ate && Date.parse(a.valido_ate) > Date.now())));
  const reembolsavel = Boolean(a && pagante && a.situacao !== "cancelada" && dentroDos7Dias(a.iniciada_em) && (a.id_pagamento || a.id_externo?.startsWith("sub_")));
  const descricaoPeriodo: Record<string, string> = { mensal: "mensal", anual: "anual", vitalicio: "Lote Fundador, para sempre" };
  const vendedor = vendedorResumido(c.env);
  const opcao = (valor: string, rotulo: string, marcado = false) =>
    html`<p style="margin:.3em 0"><label style="font-weight:400"><input type="radio" name="opcao" value="${valor}"${marcado ? confiavel(" checked") : ""}> ${rotulo}</label></p>`;
  const formularioDeCompra = html`<form method="post" action="/escrivaninha/plano/assinar" class="form">
<fieldset style="border:0;padding:0"><legend style="font-weight:700">No Brasil, em reais</legend>
${opcao("brl-anual-cartao", `R$ ${PRECOS.brl.anual} por ano, no cartão (renova sozinho)`, true)}
${opcao("brl-anual-pix", `R$ ${PRECOS.brl.anual} por ano, no Pix (pagamento único)`)}
${opcao("brl-mensal-cartao", `R$ ${PRECOS.brl.mensal} por mês, no cartão`)}
${vagas > 0 ? opcao("brl-vitalicio-pix", `Lote Fundador: R$ ${PRECOS.brl.fundador} uma vez só, no Pix (restam ${vagas} vagas)`) : ""}
${vagas > 0 ? opcao("brl-vitalicio-cartao", `Lote Fundador: R$ ${PRECOS.brl.fundador} uma vez só, no cartão`) : ""}
</fieldset>
<details><summary>Fora do Brasil, em dólar</summary>
<fieldset style="border:0;padding:0"><legend class="oculto">Fora do Brasil, em dólar</legend>
${opcao("usd-anual-cartao", `US$ ${PRECOS.usd.anual} por ano`)}
${opcao("usd-mensal-cartao", `US$ ${PRECOS.usd.mensal} por mês`)}
${vagas > 0 ? opcao("usd-vitalicio-cartao", `Founding batch: US$ ${PRECOS.usd.fundador} once`) : ""}
</fieldset>
</details>
<p><button class="botao" type="submit">Ir para o pagamento</button></p>
${vendedor
          ? html`<p class="nota">O pagamento é feito na página segura da Stripe. Quem vende: ${vendedor.nome}, ${vendedor.documento}. Contato: ${vendedor.contato}. Os dados completos do vendedor vão no e-mail que confirma o pagamento.</p>`
          : html`<p class="nota">O pagamento é feito na página segura da Stripe.</p>`}
</form>`;
  return pagina(
    c,
    "Plano",
    html`<h1>Plano</h1>
${c.req.query("ok") ? html`<p class="ok" role="status">Pagamento recebido. A Concha começa a valer assim que a confirmação chegar, em geral em segundos. Com Pix pode levar alguns minutos.</p>` : ""}
${c.req.query("reembolso")
      ? html`<p class="ok" role="status">${plano === "casa" ? "Pronto. O valor foi devolvido. A conta administradora continua com a Concha." : "Pronto. O valor foi devolvido e o blog voltou para o plano grátis. Nada saiu do ar."}</p>`
      : ""}
${pagante && a
      ? html`<p>Você está na <strong>Concha</strong>${a.periodo ? `, ${descricaoPeriodo[a.periodo] ?? a.periodo}` : ""}${a.forma === "pix" ? ", paga com Pix" : ""}.
${a.valido_ate ? html` ${a.situacao === "cancelada" || a.forma === "pix" ? "Vale até" : "Próxima renovação em"} ${dataPorExtenso(a.valido_ate, "pt-BR")}.` : ""}</p>
${a.situacao === "atrasada" ? html`<p class="erro">O último pagamento não passou. Atualize o cartão para não perder o plano.</p>` : ""}
${a.forma === "pix" && a.periodo === "anual" ? html`<p class="nota">O Pix não renova sozinho. Uma semana antes do vencimento chega um e-mail com o link para pagar o próximo ano.</p>` : ""}
${a.id_cliente && a.forma !== "pix" ? html`<p><a href="/escrivaninha/plano/gerenciar">Trocar o cartão ou ver recibos</a></p>` : ""}
${reembolsavel
          ? html`<form method="post" action="/escrivaninha/plano/reembolso"><p class="nota">Você está nos primeiros 7 dias. Se desistir agora, devolvemos o valor inteiro e o blog volta para o plano grátis.</p><button class="botao botao--claro" type="submit">Desistir e receber o dinheiro de volta</button></form>`
          : a.situacao === "ativa" && a.forma === "cartao" && a.periodo !== "vitalicio"
            ? html`<form method="post" action="/escrivaninha/plano/cancelar"><p class="nota">Ao cancelar, o plano continua até o fim do período pago e depois volta ao grátis. Textos e imagens ficam.</p><button class="botao botao--claro" type="submit">Cancelar a renovação</button></form>`
            : ""}`
      : plano === "casa"
        ? html`<p>Conta administradora: a <strong>Concha</strong> está liberada sem pagamento, com ou sem assinatura. As opções abaixo servem só para testar o pagamento.</p>
${formularioDeCompra}`
        : html`<p>Você está no plano <strong>Grátis</strong>. A Concha acrescenta Cartas por e-mail e o blog num domínio seu, com HTTPS. Também: até dez blogs, 5 GB de imagens, PDF e áudio MP3 nos textos, estatísticas sem limite de tempo e a opção de tirar a assinatura do rodapé. Os sete temas e o CSS próprio valem nos dois planos. Até 7 dias depois da primeira cobrança, dá para desistir e receber tudo de volta.</p>
${formularioDeCompra}`}`,
  );
});

rotasDaEscrivaninha.post("/plano/assinar", async (c) => {
  const u = eu(c);
  const form = await c.req.formData();
  const [moeda, periodo, forma] = String(form.get("opcao") ?? "brl-anual-cartao").split("-");
  const per: Periodo = periodo === "mensal" ? "mensal" : periodo === "vitalicio" ? "vitalicio" : "anual";
  if (per === "vitalicio" && (await vagasFundador(c.env)) <= 0) return c.redirect("/escrivaninha/plano/", 303);
  const a = await c.env.BANCO.prepare("SELECT id_cliente FROM assinaturas WHERE usuario_id = ?").bind(u.id).first<{ id_cliente: string | null }>();
  try {
    const url = await provedorAtual(c.env).criarCheckout(c.env, {
      usuarioId: u.id,
      email: u.email,
      periodo: per,
      moeda: moeda === "usd" ? "usd" : "brl",
      forma: forma === "pix" ? "pix" : "cartao",
      idCliente: a?.id_cliente ?? null,
    });
    return c.redirect(url, 303);
  } catch (erro) {
    console.error("Falha ao abrir o pagamento", erro);
    // O motivo aparece no ambiente de teste e, em produção, só para a conta administradora; chaves nunca aparecem.
    const detalhe =
      c.env.MOSTRAR_ERROS === "1" || u.admin
        ? String((erro as Error).message ?? erro)
            .replace(/Bearer [^"\s]+(?: [^"\s]+)*/g, "Bearer <oculto>")
            .replace(/\b(sk|rk|pk)_(live|test)_[A-Za-z0-9*]+/g, "$1_$2_<oculto>")
            .replace(/raw bytes: "[^"]*"/g, 'raw bytes: "<oculto>"')
        : "";
    return pagina(
      c,
      "Plano",
      html`<h1>Não foi possível abrir o pagamento</h1>
<p>Nada foi cobrado. Tente de novo em alguns minutos; se continuar, escreva para ajuda@${c.env.DOMINIO_PRINCIPAL}.</p>
${detalhe ? html`<pre>${detalhe}</pre>` : ""}
<p><a href="/escrivaninha/plano/">Voltar</a></p>`,
      undefined,
      502,
    );
  }
});

rotasDaEscrivaninha.get("/plano/gerenciar", async (c) => {
  const u = eu(c);
  const a = await c.env.BANCO.prepare("SELECT id_cliente FROM assinaturas WHERE usuario_id = ?").bind(u.id).first<{ id_cliente: string | null }>();
  const url = a?.id_cliente ? await provedorAtual(c.env).portal(c.env, a.id_cliente, `${origemPrincipal(c.env)}/escrivaninha/plano/`) : null;
  return c.redirect(url ?? "/escrivaninha/plano/", 303);
});

rotasDaEscrivaninha.post("/plano/cancelar", async (c) => {
  const u = eu(c);
  const a = await c.env.BANCO.prepare("SELECT id_externo FROM assinaturas WHERE usuario_id = ? AND situacao = 'ativa'").bind(u.id).first<{ id_externo: string | null }>();
  if (a?.id_externo) await provedorAtual(c.env).cancelar(c.env, a.id_externo);
  await c.env.BANCO.prepare("UPDATE assinaturas SET situacao = 'cancelada', atualizado_em = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE usuario_id = ?").bind(u.id).run();
  return c.redirect("/escrivaninha/plano/", 303);
});

// Direito de arrependimento (CDC, art. 49): até 7 dias da primeira cobrança, devolução integral.
rotasDaEscrivaninha.post("/plano/reembolso", async (c) => {
  const u = eu(c);
  const a = await c.env.BANCO.prepare("SELECT * FROM assinaturas WHERE usuario_id = ?").bind(u.id).first<Assinatura>();
  const alvo = a?.id_pagamento ?? (a?.id_externo?.startsWith("sub_") ? a.id_externo : null);
  // Só reembolsa assinatura ainda não cancelada: evita devolver duas vezes o mesmo pagamento.
  if (!a || a.plano !== "casa" || a.situacao === "cancelada" || !dentroDos7Dias(a.iniciada_em) || !alvo) return c.redirect("/escrivaninha/plano/", 303);
  const provedor = provedorAtual(c.env);
  await provedor.reembolsar(c.env, alvo);
  if (a.id_externo) await provedor.encerrarAgora(c.env, a.id_externo);
  await c.env.BANCO.prepare(
    "UPDATE assinaturas SET situacao = 'cancelada', valido_ate = strftime('%Y-%m-%dT%H:%M:%SZ','now'), atualizado_em = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE usuario_id = ?",
  )
    .bind(u.id)
    .run();
  const { results } = await c.env.BANCO.prepare("SELECT id FROM blogs WHERE usuario_id = ?").bind(u.id).all<{ id: number }>();
  for (const b of results) await trocarVersaoDoBlog(c.env, b.id);
  return c.redirect("/escrivaninha/plano/?reembolso=1", 303);
});

// Contas criadas (só a conta administradora): quem se cadastrou, quando, plano e blogs.

rotasDaEscrivaninha.get("/contas", async (c) => {
  const u = eu(c);
  if (!u.admin) return pagina(c, "Sem acesso", html`<h1>Sem acesso</h1><p>Esta página é só da administração do Caramujo.</p>`, undefined, 403);
  const agora = agoraIso();
  const aba = c.req.query("aba") === "suspensas" ? "suspensas" : "ativas";
  // Conta suspensa: não é da administração, tem blog e todos os blogs dela estão suspensos. Fica numa aba à parte.
  const SUSPENSA = `u.admin = 0 AND EXISTS (SELECT 1 FROM blogs b WHERE b.usuario_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM blogs b WHERE b.usuario_id = u.id AND b.suspenso_em IS NULL)`;
  const NA_CONCHA = `a.plano = 'casa' AND (a.situacao <> 'cancelada' OR (a.valido_ate IS NOT NULL AND a.valido_ate > ?))`;
  const [resumo, abas, totalDenuncias] = await Promise.all([
    c.env.BANCO.prepare(
      `SELECT COUNT(*) AS contas, COUNT(u.email_confirmado_em) AS confirmadas,
              SUM(CASE WHEN u.admin = 0 AND ${NA_CONCHA} THEN 1 ELSE 0 END) AS concha,
              (SELECT COUNT(*) FROM blogs) AS blogs,
              (SELECT COUNT(*) FROM blogs b WHERE EXISTS (SELECT 1 FROM textos t WHERE t.blog_id = b.id AND t.tipo = 'texto' AND t.situacao = 'publicado' AND t.visivel_em IS NOT NULL)) AS com_texto
         FROM usuarios u LEFT JOIN assinaturas a ON a.usuario_id = u.id`,
    )
      .bind(agora)
      .first<{ contas: number; confirmadas: number; concha: number | null; blogs: number; com_texto: number }>(),
    c.env.BANCO.prepare(`SELECT SUM(CASE WHEN ${SUSPENSA} THEN 1 ELSE 0 END) AS suspensas, COUNT(*) AS todas FROM usuarios u`).first<{ suspensas: number | null; todas: number }>(),
    c.env.BANCO.prepare("SELECT COUNT(*) AS n FROM denuncias WHERE resolvida_em IS NULL").first<{ n: number }>(),
  ]);
  const suspensas = abas?.suspensas ?? 0;
  const ativas = (abas?.todas ?? 0) - suspensas;
  const totalNaAba = aba === "suspensas" ? suspensas : ativas;
  const mostrar = quantosMostrar(c.req.query("mostrar"), POR_VEZ, totalNaAba);
  const nDenuncias = totalDenuncias?.n ?? 0;
  const mostrarDenuncias = quantosMostrar(c.req.query("denuncias"), POR_VEZ, nDenuncias);
  const [{ results: contas }, { results: denuncias }] = await Promise.all([
    c.env.BANCO.prepare(
      `SELECT u.id, u.email, u.criado_em, u.email_confirmado_em, u.admin, a.periodo,
              CASE WHEN ${NA_CONCHA} THEN 1 ELSE 0 END AS concha,
              EXISTS (SELECT 1 FROM emails_barrados e WHERE e.usuario_id = u.id) AS barrado
         FROM usuarios u LEFT JOIN assinaturas a ON a.usuario_id = u.id
        WHERE ${aba === "suspensas" ? "" : "NOT "}(${SUSPENSA})
        ORDER BY u.criado_em DESC LIMIT ?`,
    )
      .bind(agora, mostrar)
      .all<{ id: number; email: string; criado_em: string; email_confirmado_em: string | null; admin: number; periodo: string | null; concha: number; barrado: number }>(),
    c.env.BANCO.prepare(
      `SELECT d.id, d.endereco, d.motivo, d.detalhe, d.contato, d.criado_em, b.id AS blog_id, b.subdominio, b.suspenso_em
         FROM denuncias d JOIN blogs b ON b.id = d.blog_id
        WHERE d.resolvida_em IS NULL ORDER BY d.criado_em DESC LIMIT ?`,
    )
      .bind(mostrarDenuncias)
      .all<{ id: number; endereco: string; motivo: string; detalhe: string; contato: string; criado_em: string; blog_id: number; subdominio: string; suspenso_em: string | null }>(),
  ]);
  const { results: blogs } = contas.length
    ? await c.env.BANCO.prepare(
        `SELECT b.id, b.usuario_id, b.subdominio, b.suspenso_em,
                (SELECT COUNT(*) FROM textos t WHERE t.blog_id = b.id AND t.tipo = 'texto' AND t.situacao = 'publicado' AND t.visivel_em IS NOT NULL) AS textos
           FROM blogs b WHERE b.usuario_id IN (${contas.map(() => "?").join(",")}) ORDER BY b.criado_em`,
      )
        .bind(...contas.map((k) => k.id))
        .all<{ id: number; usuario_id: number; subdominio: string; suspenso_em: string | null; textos: number }>()
    : { results: [] };
  const blogsDe = new Map<number, typeof blogs>();
  for (const b of blogs) blogsDe.set(b.usuario_id, [...(blogsDe.get(b.usuario_id) ?? []), b]);
  const botaoBlog = (id: number, suspenso: string | null) =>
    html`<form method="post" action="/escrivaninha/contas/blog/${String(id)}/${suspenso ? "reativar" : "suspender"}" style="display:inline"><input type="hidden" name="aba" value="${aba}"><button class="botao botao--claro" type="submit">${suspenso ? "reativar" : "suspender"}</button></form>`;
  const maisContas = Math.min(mostrar + POR_VEZ, totalNaAba);
  return pagina(
    c,
    "Contas criadas",
    html`<h1>Contas criadas</h1>
<p>${resumo?.contas ?? 0} contas, ${resumo?.confirmadas ?? 0} com e-mail confirmado e ${resumo?.concha ?? 0} na Concha. ${resumo?.blogs ?? 0} blogs, dos quais ${resumo?.com_texto ?? 0} já publicaram algum texto.</p>
<h2>Denúncias abertas</h2>
${denuncias.length
      ? html`<ul class="itens">${denuncias.map(
          (d, k) => html`<li id="denuncia-${k + 1}" class="quebra">${MOTIVOS_DE_DENUNCIA[d.motivo]?.[0] ?? d.motivo}: <a href="${origemDoSubdominio(c.env, d.subdominio)}/">${d.subdominio}</a>
<span class="situacao">${dataPorExtenso(d.criado_em, "pt-BR")}${d.suspenso_em ? " · blog já suspenso" : ""}</span>
${d.endereco ? html`${/^https?:\/\//i.test(d.endereco) ? html`<a href="${d.endereco}" rel="nofollow noopener">${d.endereco}</a>` : d.endereco}<br>` : ""}
${d.detalhe ? html`${d.detalhe}<br>` : ""}
${d.contato ? html`<span class="situacao">Contato: ${d.contato}</span>` : ""}
<span class="botoes">${botaoBlog(d.blog_id, d.suspenso_em)} <form method="post" action="/escrivaninha/contas/denuncia/${String(d.id)}/resolver" style="display:inline"><button class="botao botao--claro" type="submit">marcar como resolvida</button></form></span></li>`,
        )}</ul>
${nDenuncias > denuncias.length ? html`<p class="mais"><a href="?aba=${aba}&amp;denuncias=${String(Math.min(mostrarDenuncias + POR_VEZ, nDenuncias))}#denuncia-${String(denuncias.length + 1)}">Ver mais</a><span>${denuncias.length} de ${nDenuncias}</span></p>` : ""}`
      : html`<p>Nenhuma denúncia aberta.</p>`}
<h2 id="contas">Contas</h2>
<nav aria-label="Contas" class="nav nav--secao" style="margin-top:0"><a href="/escrivaninha/contas/?aba=ativas#contas"${aba === "ativas" ? confiavel(' aria-current="page"') : ""}>Ativas (${ativas})</a><a href="/escrivaninha/contas/?aba=suspensas#contas"${aba === "suspensas" ? confiavel(' aria-current="page"') : ""}>Suspensas (${suspensas})</a></nav>
${contas.length
      ? html`<table class="comparacao">
<thead><tr><th scope="col">Criada em</th><th scope="col">E-mail</th><th scope="col">Plano</th><th scope="col">Blogs</th></tr></thead>
<tbody>${contas.map(
      (k, i) => html`<tr id="conta-${i + 1}">
<td data-rotulo="Criada em">${dataPorExtenso(k.criado_em, "pt-BR")}</td>
<td data-rotulo="E-mail">${k.email}${k.email_confirmado_em ? "" : html` <span class="situacao">(não confirmado)</span>`}${k.barrado ? html` <span class="situacao">(e-mail barrado)</span>` : ""}${aba === "suspensas" ? html`<br><form method="post" action="/escrivaninha/contas/conta/${String(k.id)}/${k.barrado ? "liberar" : "barrar"}" style="display:inline"><button class="botao botao--claro" type="submit">${k.barrado ? "liberar o e-mail" : "barrar o e-mail"}</button></form>` : ""}</td>
<td data-rotulo="Plano">${k.admin ? "administração" : k.concha ? `Concha${k.periodo ? `, ${k.periodo}` : ""}` : "Grátis"}</td>
<td data-rotulo="Blogs">${(blogsDe.get(k.id) ?? []).map(
        (b) => html`<a href="${origemDoSubdominio(c.env, b.subdominio)}/">${b.subdominio}</a> <span class="situacao">(${b.textos} ${b.textos === 1 ? "texto" : "textos"}${b.suspenso_em ? ", suspenso" : ""})</span> ${k.admin ? "" : botaoBlog(b.id, b.suspenso_em)}<br>`,
      )}</td>
</tr>`,
    )}</tbody>
</table>
${totalNaAba > contas.length ? html`<p class="mais" style="margin-top:1rem"><a href="?aba=${aba}&amp;mostrar=${String(maisContas)}#conta-${String(contas.length + 1)}">Ver mais contas</a><span>${contas.length} de ${totalNaAba}</span></p>` : ""}`
      : html`<p>${aba === "suspensas" ? "Nenhuma conta suspensa." : "Nenhuma conta ativa."}</p>`}`,
  );
});

rotasDaEscrivaninha.post("/contas/blog/:id/:acao{suspender|reativar}", async (c) => {
  if (!eu(c).admin) return c.text("Sem acesso", 403);
  const id = Number(c.req.param("id"));
  const suspender = c.req.param("acao") === "suspender";
  await c.env.BANCO.prepare("UPDATE blogs SET suspenso_em = ?, versao_cache = versao_cache + 1 WHERE id = ?")
    .bind(suspender ? agoraIso() : null, id)
    .run();
  const aba = (await c.req.formData()).get("aba") === "suspensas" ? "suspensas" : "ativas";
  return c.redirect(`/escrivaninha/contas/?aba=${aba}#contas`, 303);
});

// Barrar o e-mail: a conta fica onde está, com os blogs suspensos, e o endereço não cria conta nova.
rotasDaEscrivaninha.post("/contas/conta/:id/:acao{barrar|liberar}", async (c) => {
  if (!eu(c).admin) return c.text("Sem acesso", 403);
  const id = Number(c.req.param("id"));
  const conta = await c.env.BANCO.prepare("SELECT email, admin FROM usuarios WHERE id = ?").bind(id).first<{ email: string; admin: number }>();
  if (conta && !conta.admin) {
    if (c.req.param("acao") === "barrar") {
      await c.env.BANCO.prepare("INSERT INTO emails_barrados (email, usuario_id) VALUES (?, ?) ON CONFLICT (email) DO UPDATE SET usuario_id = excluded.usuario_id")
        .bind(emailNormalizado(conta.email), id)
        .run();
    } else {
      await c.env.BANCO.prepare("DELETE FROM emails_barrados WHERE usuario_id = ? OR email = ?").bind(id, emailNormalizado(conta.email)).run();
    }
  }
  return c.redirect("/escrivaninha/contas/?aba=suspensas#contas", 303);
});

rotasDaEscrivaninha.post("/contas/denuncia/:id/resolver", async (c) => {
  if (!eu(c).admin) return c.text("Sem acesso", 403);
  await c.env.BANCO.prepare("UPDATE denuncias SET resolvida_em = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?")
    .bind(Number(c.req.param("id")))
    .run();
  return c.redirect("/escrivaninha/contas/", 303);
});

// Conta: exportar e apagar

rotasDaEscrivaninha.get("/conta", (c) => {
  const u = eu(c);
  return pagina(
    c,
    "Conta",
    html`<h1>Conta</h1>
<p>E-mail: ${u.email}${u.email_confirmado_em ? "" : " (não confirmado)"}. Conta criada em ${dataPorExtenso(u.criado_em, "pt-BR")}.</p>
<h2>Exportar</h2>
<p>Baixe um arquivo .zip com todos os textos em Markdown, as imagens, a Estante e a lista de assinantes das Cartas.</p>
<p><a class="botao" href="/escrivaninha/conta/exportar">Baixar tudo</a></p>
<h2>Senha</h2>
<p><a href="/senha/">Trocar a senha</a>. O link chega por e-mail.</p>
<h2>Apagar a conta</h2>
<form class="form" method="post" action="/escrivaninha/conta/apagar">
<p class="nota">Apaga a conta, todos os blogs, textos, imagens e assinantes. Não dá para desfazer. Se houver assinatura paga, cancele antes.</p>
<p><label for="confirmar">Para confirmar, digite seu e-mail</label><input id="confirmar" name="confirmar" type="email" required></p>
<p><button class="botao botao--claro" type="submit">Apagar minha conta</button></p>
</form>`,
  );
});

rotasDaEscrivaninha.get("/conta/exportar", async (c) => {
  const u = eu(c);
  const zip = await exportarConta(c.env, u.id);
  return new Response(zip, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="caramujo-${new Date().toISOString().slice(0, 10)}.zip"`,
      "cache-control": "no-store",
    },
  });
});

rotasDaEscrivaninha.post("/conta/apagar", async (c) => {
  const u = eu(c);
  const form = await c.req.formData();
  if (String(form.get("confirmar") ?? "").trim().toLowerCase() !== u.email.toLowerCase()) {
    return pagina(c, "Conta", html`<h1>Nada foi apagado</h1><p>O e-mail digitado não confere. <a href="/escrivaninha/conta/">Voltar</a></p>`, undefined, 400);
  }
  const { results } = await c.env.BANCO.prepare("SELECT * FROM blogs WHERE usuario_id = ?").bind(u.id).all<Blog>();
  for (const b of results) await removerDominio(c.env, b);
  await fecharTodasAsSessoes(c.env, u.id);
  await apagarConta(c.env, u.id);
  return c.redirect("/", 303);
});
