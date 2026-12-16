// Exportação completa da conta em .zip: um Markdown por texto, imagens, assinantes e dados do blog.

import { strToU8, zipSync, type Zippable } from "fflate";
import { lerArquivo } from "../lib/armazem";
import type { Ambiente, Blog, Texto } from "../tipos";

function cabecalhoYaml(texto: Texto): string {
  const etiquetas = JSON.parse(texto.etiquetas || "[]") as string[];
  const aspas = (v: string) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  return [
    "---",
    `titulo: ${aspas(texto.titulo)}`,
    `endereco: ${aspas(texto.slug)}`,
    `tipo: ${texto.tipo}`,
    `situacao: ${texto.situacao}`,
    texto.publicado_em ? `data: ${texto.publicado_em}` : null,
    etiquetas.length ? `etiquetas: [${etiquetas.map(aspas).join(", ")}]` : null,
    texto.idioma ? `idioma: ${texto.idioma}` : null,
    "---",
    "",
  ]
    .filter((linha) => linha !== null)
    .join("\n");
}

export async function exportarConta(env: Ambiente, usuarioId: number): Promise<Uint8Array> {
  const arquivos: Zippable = {};
  const { results: blogs } = await env.BANCO.prepare("SELECT * FROM blogs WHERE usuario_id = ?").bind(usuarioId).all<Blog>();
  for (const blog of blogs) {
    const pasta: Zippable = {};
    pasta["blog.json"] = strToU8(
      JSON.stringify(
        { titulo: blog.titulo, endereco: blog.subdominio, apresentacao: blog.apresentacao, idioma: blog.idioma, cidade: blog.cidade, tema: blog.tema, css_proprio: blog.css_proprio },
        null,
        2,
      ),
    );
    const { results: textos } = await env.BANCO.prepare("SELECT * FROM textos WHERE blog_id = ? ORDER BY publicado_em").bind(blog.id).all<Texto>();
    const pastaTextos: Zippable = {};
    for (const texto of textos) pastaTextos[`${texto.slug}.md`] = strToU8(cabecalhoYaml(texto) + texto.corpo_md + "\n");
    pasta["textos"] = pastaTextos;

    const { results: imagens } = await env.BANCO.prepare("SELECT chave FROM imagens WHERE blog_id = ?").bind(blog.id).all<{ chave: string }>();
    const pastaImagens: Zippable = {};
    for (const imagem of imagens) {
      const objeto = await lerArquivo(env, imagem.chave);
      if (objeto) pastaImagens[imagem.chave.split("/")[1] ?? imagem.chave] = new Uint8Array(await new Response(objeto.corpo).arrayBuffer());
    }
    pasta["imagens"] = pastaImagens;

    const { results: assinantes } = await env.BANCO.prepare(
      "SELECT email, situacao, criado_em, confirmado_em FROM assinantes WHERE blog_id = ? ORDER BY id",
    )
      .bind(blog.id)
      .all<{ email: string; situacao: string; criado_em: string; confirmado_em: string | null }>();
    pasta["cartas-assinantes.csv"] = strToU8(
      "email,situacao,criado_em,confirmado_em\n" +
        assinantes.map((a) => `${a.email},${a.situacao},${a.criado_em},${a.confirmado_em ?? ""}`).join("\n"),
    );

    const { results: estante } = await env.BANCO.prepare("SELECT titulo, url, descricao FROM estante WHERE blog_id = ? ORDER BY ordem, id")
      .bind(blog.id)
      .all();
    pasta["estante.json"] = strToU8(JSON.stringify(estante, null, 2));
    arquivos[blog.subdominio] = pasta;
  }
  arquivos["LEIA-ME.txt"] = strToU8(
    "Exportação do Caramujo.\n\nCada pasta é um blog. Em textos/ há um arquivo Markdown por texto, com os dados (título, data, etiquetas) no começo do arquivo.\nAs imagens estão em imagens/. Nos textos, troque o endereço /i/... pelo nome do arquivo correspondente.\n",
  );
  return zipSync(arquivos, { level: 6 });
}
