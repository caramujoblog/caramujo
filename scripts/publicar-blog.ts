// Publica textos escritos em arquivos (conteudo/<subdominio>/*.md) num blog do Caramujo.
// Usa o mesmo conversor de Markdown do site e gera um SQL para o wrangler aplicar no D1.
// Uso: npx esbuild scripts/publicar-blog.ts --bundle --platform=node --format=esm --outfile=/tmp/pb.mjs
//      node /tmp/pb.mjs rastro "Apresentação do blog" > saida.sql
//      npx wrangler d1 execute BANCO --env producao --remote --file saida.sql
// Cada arquivo: linhas "campo: valor" (titulo, slug, tipo, data, etiquetas), depois "---" e o texto.
// Um arquivo estilo.css na pasta vira o CSS próprio do blog (com o mesmo filtro do site).
// Textos publicados assim não disparam Cartas.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { markdownParaHtml, resumir } from "../src/lib/markdown";
import { etiquetasDeTexto } from "../src/lib/texto-util";
import { analisarCssProprio, LIMITE_CSS } from "../src/temas/temas";

const [subdominio, apresentacao] = process.argv.slice(2);
if (!subdominio) throw new Error("Informe o subdomínio do blog.");
const pasta = join("conteudo", subdominio);
const q = (v: string) => `'${v.replace(/'/g, "''")}'`;
const agora = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
const blog = `(SELECT id FROM blogs WHERE subdominio = ${q(subdominio)})`;
const sql: string[] = [];

for (const arquivo of readdirSync(pasta).filter((f) => f.endsWith(".md")).sort()) {
  const bruto = readFileSync(join(pasta, arquivo), "utf8");
  const corte = bruto.indexOf("\n---\n");
  const campos: Record<string, string> = Object.fromEntries(
    bruto.slice(0, corte).split("\n").map((l) => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()]),
  );
  const corpo = bruto.slice(corte + 5).trim();
  const tipo = campos.tipo === "pagina" ? "pagina" : "texto";
  const etiquetas = JSON.stringify(etiquetasDeTexto(campos.etiquetas ?? ""));
  // Data futura: o texto entra agendado (visivel_em vazio) e a rotina do site o libera na hora, trocando o cache.
  const publicadoEm = campos.data ?? agora;
  sql.push(`INSERT INTO textos (blog_id, slug, titulo, corpo_md, corpo_html, resumo, tipo, situacao, etiquetas, idioma, pode_ir_ao_varal, publicado_em, atualizado_em, visivel_em, cartas_enviadas_em)
VALUES (${blog}, ${q(campos.slug ?? "")}, ${q(campos.titulo ?? "")}, ${q(corpo)}, ${q(markdownParaHtml(corpo))}, ${q(resumir(corpo))}, '${tipo}', 'publicado', ${q(etiquetas)}, '', 0, ${q(publicadoEm)}, ${q(agora)}, ${publicadoEm <= agora ? q(publicadoEm) : "NULL"}, ${q(agora)})
ON CONFLICT (blog_id, slug) DO UPDATE SET titulo = excluded.titulo, corpo_md = excluded.corpo_md, corpo_html = excluded.corpo_html, resumo = excluded.resumo,
  tipo = excluded.tipo, situacao = 'publicado', etiquetas = excluded.etiquetas, atualizado_em = excluded.atualizado_em;`);
}
const estilo = join(pasta, "estilo.css");
// O CSS vai como está no arquivo; a limpeza roda ao montar a página (e a conferência abaixo avisa o que ficaria de fora).
if (existsSync(estilo)) {
  const css = readFileSync(estilo, "utf8");
  const { removidos } = analisarCssProprio(css);
  if (removidos.length) console.error(`Aviso: trechos de ${estilo} que ficam de fora:\n- ${removidos.join("\n- ")}`);
  sql.push(`UPDATE blogs SET css_proprio = ${q(css.slice(0, LIMITE_CSS))} WHERE subdominio = ${q(subdominio)};`);
}
if (apresentacao) sql.push(`UPDATE blogs SET apresentacao = ${q(apresentacao)} WHERE subdominio = ${q(subdominio)};`);
sql.push(`UPDATE blogs SET versao_cache = versao_cache + 1 WHERE subdominio = ${q(subdominio)};`);
process.stdout.write(sql.join("\n") + "\n");
