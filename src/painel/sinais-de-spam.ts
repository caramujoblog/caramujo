// Sinais de blog feito só para divulgação, olhados na primeira semana da conta.
// Não bloqueiam nada: viram uma denúncia automática na página Contas e um e-mail para a administração decidir.
// Vieram de casos reais: texto pronto colado segundos depois do cadastro, link para um site com o nome do próprio
// blog e o nome do blog repetido no texto como marca.

import { enviarEmail } from "../lib/correio";
import { origemPrincipal } from "../lib/enderecos";
import { dominiosExternos } from "../lib/links-perigosos";
import type { Ambiente, Blog, Texto } from "../tipos";

const SEMANA_MS = 7 * 86400 * 1000;
const PUBLICACAO_RAPIDA_MS = 2 * 60 * 1000;

const soLetras = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");

/** Lista os sinais encontrados (vazia quando nada chama atenção). */
export function sinaisDeSpam(blog: Blog, texto: Pick<Texto, "corpo_md" | "corpo_html">, contaCriadaEm: string, agora = Date.now()): string[] {
  const idadeDaConta = agora - Date.parse(contaCriadaEm);
  if (!(idadeDaConta < SEMANA_MS)) return [];
  const sinais: string[] = [];
  if (idadeDaConta < PUBLICACAO_RAPIDA_MS) sinais.push(`publicou ${Math.round(idadeDaConta / 1000)} s depois de criar a conta`);

  const nome = soLetras(blog.subdominio);
  if (nome.length >= 4) {
    const proprios = dominiosExternos(texto.corpo_html, "").filter((d) => soLetras(d).includes(nome));
    if (proprios.length) sinais.push(`link para site com o nome do blog: ${proprios.join(", ")}`);
  }

  const marca = soLetras(blog.titulo);
  if (marca.length >= 4) {
    const vezes = soLetras(texto.corpo_md).split(marca).length - 1;
    if (vezes >= 2) sinais.push(`o nome do blog ("${blog.titulo}") aparece ${vezes} vezes no texto`);
  }
  return sinais;
}

/** Registra os sinais como denúncia aberta (uma por texto) e avisa a administração por e-mail. */
export async function registrarSinais(env: Ambiente, blog: Blog, texto: Texto, endereco: string, sinais: string[]): Promise<void> {
  if (!sinais.length) return;
  const detalhe = `Sinal automático de divulgação em "${texto.titulo}": ${sinais.join("; ")}.`;
  const nova = await env.BANCO.prepare(
    `INSERT INTO denuncias (blog_id, endereco, motivo, detalhe) SELECT ?, ?, 'spam', ?
      WHERE NOT EXISTS (SELECT 1 FROM denuncias WHERE blog_id = ? AND detalhe = ? AND resolvida_em IS NULL)`,
  )
    .bind(blog.id, endereco, detalhe, blog.id, detalhe)
    .run();
  if (!nova.meta.changes) return;
  await enviarEmail(env, {
    para: `ajuda@${env.DOMINIO_PRINCIPAL}`,
    assunto: `Possível blog de divulgação: ${blog.subdominio}`,
    texto: `${detalhe}\n\nTexto: ${endereco}\nPara suspender ou marcar como resolvida: ${origemPrincipal(env)}/escrivaninha/contas/`,
  }).catch((e) => console.error("Falha ao avisar sobre sinal de spam", e));
}
