// Escrivaninha: a lista de textos de um blog, o editor e a pré-visualização.

import { origemDoBlog } from "../lib/enderecos";
import { confiavel, html } from "../lib/html";
import { markdownParaHtml } from "../lib/markdown";
import { agoraIso, dataCurta, quantosMostrar } from "../lib/texto-util";
import { CABECA_PEQUENA, CONCHA_PEQUENA } from "../lib/marca";
import type { Blog, Texto } from "../tipos";
import { apagarTexto, salvarTexto, type DadosTexto, type ResultadoSalvar } from "./publicacao";
import { rotasDaEscrivaninha, pagina, blogDoAutor, semBlog, menuDoBlog, SCRIPT_CONFIRMAR, type C } from "./comum";

// Textos de um blog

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
export const SCRIPT_EDITOR = `(function(){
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
    [SCRIPT_EDITOR, SCRIPT_CONFIRMAR],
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
