// O que cada plano libera. Um lugar só, para o painel, os testes e a página de planos.

import type { Ambiente, Plano } from "../tipos";

/** Campanha de apoio recorrente no Catarse, para quem quer ajudar o Caramujo sem assinar a Concha. */
export const CAMPANHA_CATARSE = "https://www.catarse.com.br/caramujoblog/plans";

export interface Recursos {
  blogs: number;
  bytesImagens: number;
  assinantesCartas: number;
  cartasPorMes: number;
  dominioProprio: boolean;
  cssProprio: boolean;
  temasExtras: boolean;
  arquivos: boolean; // PDF e áudio MP3 nos textos
  removerAssinatura: boolean;
  estatisticasDias: number | null; // null = histórico completo
}

export const RECURSOS: Record<Plano, Recursos> = {
  gratis: {
    blogs: 1,
    bytesImagens: 50 * 1024 * 1024,
    assinantesCartas: 0,
    cartasPorMes: 0,
    dominioProprio: false,
    cssProprio: true, // grátis desde 2027-01 (ver interno/decisoes.md)
    temasExtras: true, // todos os temas valem para todos desde 2027-01
    arquivos: false,
    removerAssinatura: false,
    estatisticasDias: 30,
  },
  casa: {
    blogs: 10,
    bytesImagens: 5 * 1024 * 1024 * 1024,
    assinantesCartas: 1000,
    cartasPorMes: 4,
    dominioProprio: true,
    cssProprio: true,
    temasExtras: true,
    arquivos: true,
    removerAssinatura: true,
    estatisticasDias: null,
  },
};

/** Plano em vigor: "casa" só enquanto a assinatura estiver ativa (ou paga até uma data futura). */
export async function planoDoUsuario(env: Ambiente, usuarioId: number): Promise<Plano> {
  const a = await env.BANCO.prepare(
    "SELECT u.admin, a.plano, a.situacao, a.valido_ate FROM usuarios u LEFT JOIN assinaturas a ON a.usuario_id = u.id WHERE u.id = ?",
  )
    .bind(usuarioId)
    .first<{ admin: number; plano: Plano | null; situacao: string | null; valido_ate: string | null }>();
  // A conta administradora (a do responsável pelo projeto) tem a Concha sempre, sem pagar.
  if (a?.admin) return "casa";
  if (!a || a.plano !== "casa") return "gratis";
  if (a.situacao === "ativa") return "casa";
  if (a.valido_ate && Date.parse(a.valido_ate) > Date.now()) return "casa";
  return "gratis";
}

export async function recursosDoUsuario(env: Ambiente, usuarioId: number): Promise<Recursos> {
  return RECURSOS[await planoDoUsuario(env, usuarioId)];
}

/** Total de vagas do Lote Fundador (decisão da Fase 6). */
export const VAGAS_FUNDADOR = 100;

/** Vagas que restam: cada compra do Lote Fundador ocupa uma; reembolsada, a vaga volta. */
export async function vagasFundador(env: Ambiente): Promise<number> {
  const r = await env.BANCO.prepare(
    "SELECT COUNT(*) AS n FROM assinaturas WHERE periodo = 'vitalicio' AND plano = 'casa' AND situacao <> 'cancelada'",
  ).first<{ n: number }>();
  return Math.max(0, VAGAS_FUNDADOR - (r?.n ?? 0));
}
