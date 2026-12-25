// Prepara o banco do teste: uma conta da administração (criada pelo próprio cadastro), um blog com 36 textos,
// rascunho, agendado e página fixa, e outro com 120 textos. A senha é sorteada a cada execução.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

export const PRINCIPAL = "http://caramujo.localhost:8787";
export const ARQUIVO_CONTA = "test-results/conta-e2e.json";

function sql(comandos: string): void {
  mkdirSync("test-results", { recursive: true });
  writeFileSync("test-results/preparar.sql", comandos);
  execFileSync("npx", ["wrangler", "d1", "execute", "BANCO", "--local", "--persist-to", ".wrangler/e2e", "--file", "test-results/preparar.sql"], { stdio: "ignore" });
}

export default async function preparar(): Promise<void> {
  const email = `e2e-${Date.now()}@caramujo.localhost`;
  const senha = randomBytes(15).toString("base64url");
  const corpo = new URLSearchParams({ email, senha, endereco: "miudezas", titulo: "Miudezas" });
  const r = await fetch(`${PRINCIPAL}/cadastro`, { method: "POST", body: corpo, headers: { origin: PRINCIPAL }, redirect: "manual" });
  if (r.status !== 303) throw new Error(`Cadastro do teste falhou: ${r.status}`);
  const textos = (blog: string, n: number) =>
    Array.from({ length: n }, (_, k) => {
      const data = new Date(Date.UTC(2026, 11, 21) - k * 5 * 86400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
      const titulo = k % 7 === 0 ? `Um título bem comprido para ver se a lista quebra a linha direito no celular ${k + 1}` : `Texto número ${k + 1}`;
      return `INSERT INTO textos (blog_id, slug, titulo, corpo_md, corpo_html, tipo, situacao, publicado_em, atualizado_em, visivel_em, cartas_enviadas_em)
VALUES ((SELECT id FROM blogs WHERE subdominio = '${blog}'), 'texto-${k + 1}', '${titulo}', 'Corpo.', '<p>Corpo.</p>', 'texto', 'publicado', '${data}', '${data}', '${data}', '${data}');`;
    }).join("\n");
  sql(`UPDATE usuarios SET admin = 1, email_confirmado_em = '2026-12-01T00:00:00Z' WHERE email = '${email}';
INSERT INTO blogs (usuario_id, subdominio, titulo, tema) SELECT id, 'cento', 'Cento e vinte', 'folha' FROM usuarios WHERE email = '${email}';
INSERT INTO blogs (usuario_id, subdominio, titulo, tema) SELECT id, 'vazio', 'Blog novo', 'folha' FROM usuarios WHERE email = '${email}';
${textos("miudezas", 36)}
${textos("cento", 120)}
INSERT INTO textos (blog_id, slug, titulo, corpo_md, corpo_html, tipo, situacao, atualizado_em) VALUES ((SELECT id FROM blogs WHERE subdominio = 'miudezas'), 'rascunho', 'Um rascunho', 'x', '<p>x</p>', 'texto', 'rascunho', '2026-12-24T00:00:00Z');
INSERT INTO textos (blog_id, slug, titulo, corpo_md, corpo_html, tipo, situacao, publicado_em, atualizado_em) VALUES ((SELECT id FROM blogs WHERE subdominio = 'miudezas'), 'agendado', 'Um agendado', 'x', '<p>x</p>', 'texto', 'publicado', '2099-01-01T12:00:00Z', '2026-12-24T00:00:00Z');
INSERT INTO textos (blog_id, slug, titulo, corpo_md, corpo_html, tipo, situacao, publicado_em, atualizado_em, visivel_em) VALUES ((SELECT id FROM blogs WHERE subdominio = 'miudezas'), 'sobre', 'Sobre', 'x', '<p>x</p>', 'pagina', 'publicado', '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z');
INSERT INTO estante (blog_id, titulo, url, descricao) VALUES ((SELECT id FROM blogs WHERE subdominio = 'miudezas'), 'Um blog com endereço muito comprido', 'https://um-endereco-de-blog-muito-comprido-que-nao-cabe-na-tela.exemplo.com.br/textos/', 'para ver se quebra');
INSERT INTO visitas_dia (blog_id, dia, caminho, origem, pais, aparelho, visitas, unicos) VALUES ((SELECT id FROM blogs WHERE subdominio = 'miudezas'), '2026-12-20', '/um-endereco-de-texto-muito-comprido-que-passa-da-largura-da-tela-do-celular/', 'https://um-site-de-origem-com-nome-enorme.exemplo.com.br/pagina/que/mandou/gente', 'BR', 'celular', 3, 2);`);
  writeFileSync(ARQUIVO_CONTA, JSON.stringify({ email, senha }));
}
