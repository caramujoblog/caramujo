// Escrivaninha: imagens, PDF e áudio do blog.

import { origemPrincipal } from "../lib/enderecos";
import { html } from "../lib/html";
import { recursosDoUsuario } from "../lib/planos";
import { quantosMostrar } from "../lib/texto-util";
import { apagarImagem, bytesUsados, guardarImagem, SCRIPT_LIMPAR_METADADOS } from "./imagens";
import { rotasDaEscrivaninha, pagina, blogDoAutor, semBlog, mb, menuDoBlog, POR_VEZ, SCRIPT_COPIAR, SCRIPT_CONFIRMAR } from "./comum";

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
