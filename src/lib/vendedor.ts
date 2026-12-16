// Dados de quem vende a Concha (Decreto 7.962/2013), lidos de segredos do ambiente.
// Regra do responsável pelo projeto: nada pessoal fica público no site.
// Na tela de assinatura (só para quem tem conta) aparecem o nome abreviado e o CPF com asteriscos;
// os dados completos vão apenas no e-mail que confirma o pagamento.

import type { Ambiente } from "../tipos";

const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e"]);

/** "Maria Clara de Souza Lima" vira "Maria C. S. Lima". */
/** Aceita o nome gravado com espaços, sublinhados ou pontos entre as partes. */
export function nomeLimpo(nome: string): string {
  return nome.replace(/[_.]+/g, " ").replace(/\s+/g, " ").trim();
}

export function nomeAbreviado(nome: string): string {
  const partes = nomeLimpo(nome).split(" ").filter(Boolean);
  if (partes.length <= 2) return partes.join(" ");
  const primeiro = partes[0];
  const ultimo = partes[partes.length - 1];
  const meio = partes
    .slice(1, -1)
    .filter((p) => !PARTICULAS.has(p.toLowerCase()))
    .map((p) => `${p.charAt(0).toUpperCase()}.`);
  return [primeiro, ...meio, ultimo].join(" ");
}

/** CPF com os três primeiros e os dois últimos dígitos cobertos: ***.456.789-**. CNPJ aparece inteiro. */
export function documentoMascarado(documento: string): string {
  const d = documento.replace(/\D/g, "");
  if (d.length === 11) return `CPF ***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
  if (d.length === 14) return `CNPJ ${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  return "";
}

export function contatoDoVendedor(env: Ambiente): string {
  return `ajuda@${env.DOMINIO_PRINCIPAL}`;
}

/** Versão curta, para a tela de assinatura. Devolve null se os segredos não foram gravados. */
export function vendedorResumido(env: Ambiente): { nome: string; documento: string; contato: string } | null {
  if (!env.VENDEDOR_NOME || !env.VENDEDOR_DOCUMENTO) return null;
  return { nome: nomeAbreviado(env.VENDEDOR_NOME), documento: documentoMascarado(env.VENDEDOR_DOCUMENTO), contato: contatoDoVendedor(env) };
}

/** Bloco completo, só para o e-mail de confirmação do pagamento. */
export function vendedorCompleto(env: Ambiente): string | null {
  if (!env.VENDEDOR_NOME || !env.VENDEDOR_DOCUMENTO || !env.VENDEDOR_ENDERECO) return null;
  const d = env.VENDEDOR_DOCUMENTO.replace(/\D/g, "");
  const rotulo = d.length === 14 ? "CNPJ" : "CPF";
  return [
    "Dados do vendedor (Decreto 7.962/2013):",
    `Nome: ${nomeLimpo(env.VENDEDOR_NOME)}`,
    `${rotulo}: ${env.VENDEDOR_DOCUMENTO.trim()}`,
    `Endereço: ${env.VENDEDOR_ENDERECO.trim()}`,
    `Contato: ${contatoDoVendedor(env)}`,
  ].join("\n");
}
