// Sinais de CSS próprio que pode estar escondendo o rodapé protegido ("Escrito no Caramujo" e "Denunciar este blog").
// O bloco do rodapé já resiste a regras sobre ele mesmo; o que sobra é mexer na página inteira (html, body),
// cobrir o fim da página com um elemento fixo ou mirar o bloco pelo nome. Nada é bloqueado: vira uma denúncia
// automática e um e-mail, como em sinais-de-spam.ts, para a administração olhar o blog.

import parse, { type NoCss } from "css-tree/parser";
import generate from "css-tree/generator";
import walk from "css-tree/walker";
import { enviarEmail } from "../lib/correio";
import { origemPrincipal } from "../lib/enderecos";
import type { Ambiente, Blog } from "../tipos";

const PAGINA_INTEIRA = /(^|,)\s*(html|body|:root)\s*(::?(before|after))?\s*(?=,|$)/;
const PSEUDO_DA_PAGINA = /(html|body|:root|\.folha)\s*::?(before|after)/;

/** Lista os sinais encontrados no CSS (vazia quando nada chama atenção). */
export function sinaisDeCss(css: string): string[] {
  const sinais = new Set<string>();
  let arvore: NoCss;
  try {
    arvore = parse(css.slice(0, 20_000), { parseValue: false, onParseError: () => {} });
  } catch {
    return [];
  }
  walk(arvore, function (no) {
    if (no.type !== "Rule") return;
    const seletor = generate(no.prelude as NoCss).toLowerCase();
    const bloco = generate(no.block as NoCss).toLowerCase().replace(/\s+/g, "");
    if (seletor.includes("caramujo-selo") || seletor.includes("denunciar")) sinais.add(`regra que mira o rodapé protegido: ${seletor}`);
    if (PAGINA_INTEIRA.test(seletor)) {
      if (/overflow(-y)?:(hidden|clip)/.test(bloco)) sinais.add(`${seletor} com overflow escondido`);
      if (/(clip-path|mask(-image)?):(?!none)/.test(bloco)) sinais.add(`${seletor} com recorte (clip-path ou mask)`);
    }
    if (PSEUDO_DA_PAGINA.test(seletor) && /position:fixed/.test(bloco)) sinais.add(`${seletor} fixo sobre a página`);
  });
  return [...sinais];
}

/** Registra os sinais como denúncia aberta (uma por conjunto de sinais) e avisa a administração. */
export async function registrarSinaisDeCss(env: Ambiente, blog: Blog, sinais: string[]): Promise<void> {
  if (!sinais.length) return;
  const detalhe = `Sinal automático de CSS próprio que pode esconder o rodapé protegido: ${sinais.join("; ")}.`;
  const nova = await env.BANCO.prepare(
    `INSERT INTO denuncias (blog_id, endereco, motivo, detalhe) SELECT ?, '', 'outro', ?
      WHERE NOT EXISTS (SELECT 1 FROM denuncias WHERE blog_id = ? AND detalhe = ? AND resolvida_em IS NULL)`,
  )
    .bind(blog.id, detalhe, blog.id, detalhe)
    .run();
  if (!nova.meta.changes) return;
  await enviarEmail(env, {
    para: `ajuda@${env.DOMINIO_PRINCIPAL}`,
    assunto: `CSS para conferir: ${blog.subdominio}`,
    texto: `${detalhe}\n\nO blog: https://${blog.subdominio}.${env.DOMINIO_PRINCIPAL}/\nPara suspender ou marcar como resolvida: ${origemPrincipal(env)}/escrivaninha/contas/`,
  }).catch((e) => console.error("Falha ao avisar sobre sinal de CSS", e));
}
