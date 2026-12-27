// Pequenas funções de texto e data usadas em todo o projeto.

import type { Idioma } from "../tipos";

const MESES_PT = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MESES_PT_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MESES_EN_CURTO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function partes(iso: string): { dia: number; mes: number; ano: number } {
  const d = new Date(iso);
  return { dia: d.getUTCDate(), mes: d.getUTCMonth(), ano: d.getUTCFullYear() };
}

/** "8 de dezembro de 2026" ou "December 8, 2026". */
export function dataPorExtenso(iso: string, idioma: Idioma): string {
  const { dia, mes, ano } = partes(iso);
  return idioma === "en" ? `${MESES_EN[mes]} ${dia}, ${ano}` : `${dia} de ${MESES_PT[mes]} de ${ano}`;
}

/** "21 dez 2026" ou "Dec 21, 2026", usada nas listas de textos. */
export function dataCurta(iso: string, idioma: Idioma): string {
  const { dia, mes, ano } = partes(iso);
  return idioma === "en" ? `${MESES_EN_CURTO[mes]} ${dia}, ${ano}` : `${dia} ${MESES_PT_CURTO[mes]} ${ano}`;
}

/** Linha de carta: "Pelotas, 8 de dezembro de 2026." */
export function linhaDeCarta(iso: string, cidade: string, idioma: Idioma): string {
  const data = dataPorExtenso(iso, idioma);
  return cidade.trim() ? `${cidade.trim()}, ${data}.` : `${data[0]?.toUpperCase()}${data.slice(1)}.`;
}

export function agoraIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}

export function somarSegundos(segundos: number, base = new Date()): string {
  return new Date(base.getTime() + segundos * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
}

/** Semana ISO no formato AAAA-Www, usada para organizar o Varal. */
export function semanaIso(data = new Date()): string {
  const d = new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth(), data.getUTCDate()));
  const diaSemana = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - diaSemana);
  const inicioAno = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const semana = Math.ceil(((d.getTime() - inicioAno.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(semana).padStart(2, "0")}`;
}

/** "2026-W52" vira "21 a 27 de dezembro de 2026" (ou "28 de dezembro de 2026 a 3 de janeiro de 2027"). */
export function rotuloDaSemana(semana: string): string {
  const m = /^(\d{4})-W(\d{2})$/.exec(semana);
  if (!m) return semana;
  // A semana 1 é a que contém o dia 4 de janeiro; as semanas começam na segunda.
  const quatro = new Date(Date.UTC(Number(m[1]), 0, 4));
  const segunda = new Date(quatro.getTime() - ((quatro.getUTCDay() || 7) - 1) * 86400000 + (Number(m[2]) - 1) * 7 * 86400000);
  const domingo = new Date(segunda.getTime() + 6 * 86400000);
  const [a1, m1, d1] = [segunda.getUTCFullYear(), segunda.getUTCMonth(), segunda.getUTCDate()];
  const [a2, m2, d2] = [domingo.getUTCFullYear(), domingo.getUTCMonth(), domingo.getUTCDate()];
  if (a1 !== a2) return `${d1} de ${MESES_PT[m1]} de ${a1} a ${d2} de ${MESES_PT[m2]} de ${a2}`;
  if (m1 !== m2) return `${d1} de ${MESES_PT[m1]} a ${d2} de ${MESES_PT[m2]} de ${a2}`;
  return `${d1} a ${d2} de ${MESES_PT[m2]} de ${a2}`;
}

/** "Márta Lins!" vira "marta-lins". */
export function paraSlug(texto: string, limite = 80): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, limite)
    .replace(/-+$/g, "");
}

// Endereços que não podem virar blog, para não confundir leitores nem roubar nomes do sistema.
const RESERVADOS = new Set([
  "www", "api", "app", "admin", "ajuda", "help", "blog", "blogs", "varal", "cartas", "mail", "email",
  "correio", "painel", "escrivaninha", "entrar", "login", "cadastro", "conta", "suporte", "status",
  "dominios", "imagens", "img", "fontes", "static", "cdn", "pagamento", "pagamentos", "planos",
  "caramujo", "en", "pt", "docs", "dev", "teste", "test", "staging",
]);

export function subdominioValido(sub: string): string | null {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,28}[a-z0-9])?$/.test(sub)) return "formato";
  if (sub.length < 2) return "curto";
  if (sub.includes("--")) return "formato";
  if (RESERVADOS.has(sub)) return "reservado";
  return null;
}

export function emailValido(email: string): boolean {
  return /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

/**
 * Forma do e-mail usada na lista de barrados: minúsculas, sem o "+etiqueta" e, no Gmail, sem os pontos,
 * porque fulano.silva+2@gmail.com e fulanosilva@googlemail.com chegam à mesma caixa.
 */
export function emailNormalizado(email: string): string {
  const limpo = email.trim().toLowerCase();
  const arroba = limpo.lastIndexOf("@");
  if (arroba < 1) return limpo;
  let usuario = limpo.slice(0, arroba).split("+")[0] || limpo.slice(0, arroba);
  let dominio = limpo.slice(arroba + 1);
  if (dominio === "googlemail.com") dominio = "gmail.com";
  if (dominio === "gmail.com") usuario = usuario.replace(/\./g, "");
  return `${usuario}@${dominio}`;
}

export function etiquetasDeTexto(entrada: string): string[] {
  const vistas = new Set<string>();
  for (const parte of entrada.split(",")) {
    const etiqueta = parte.trim().replace(/\s+/g, " ").slice(0, 40);
    if (etiqueta) vistas.add(etiqueta);
    if (vistas.size >= 10) break;
  }
  return [...vistas];
}

/**
 * Quantos itens de uma lista longa mostrar, a partir do ?mostrar= do link "Ver mais".
 * Só número inteiro positivo; nunca menos que uma leva, nunca mais que o total.
 */
export function quantosMostrar(pedido: string | undefined, porVez: number, total: number): number {
  const n = /^\d{1,6}$/.test(pedido ?? "") ? Number(pedido) : porVez;
  return Math.max(porVez, Math.min(n, Math.max(total, porVez)));
}
