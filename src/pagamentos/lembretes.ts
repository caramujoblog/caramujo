// O Pix anual não renova sozinho: uma semana antes do vencimento, mandamos um e-mail com o link.

import { enviarEmail } from "../lib/correio";
import { origemPrincipal } from "../lib/enderecos";
import { dataPorExtenso } from "../lib/texto-util";
import type { Ambiente } from "../tipos";

export async function lembrarRenovacoesPix(env: Ambiente): Promise<number> {
  const agora = new Date();
  const daquiUmaSemana = new Date(agora.getTime() + 7 * 86400 * 1000).toISOString();
  const { results } = await env.BANCO.prepare(
    `SELECT a.usuario_id, a.valido_ate, u.email FROM assinaturas a JOIN usuarios u ON u.id = a.usuario_id
      WHERE a.plano = 'casa' AND a.forma = 'pix' AND a.periodo = 'anual' AND a.situacao = 'ativa'
        AND a.valido_ate IS NOT NULL AND a.valido_ate <= ? AND a.valido_ate > ? AND a.lembrete_em IS NULL`,
  )
    .bind(daquiUmaSemana, agora.toISOString())
    .all<{ usuario_id: number; valido_ate: string; email: string }>();
  for (const a of results) {
    await enviarEmail(env, {
      para: a.email,
      assunto: "Sua Concha vence em breve",
      texto: `O plano Concha, pago com Pix, vale até ${dataPorExtenso(a.valido_ate, "pt-BR")}.\n\nPara renovar por mais um ano, abra:\n\n${origemPrincipal(env)}/escrivaninha/plano/\n\nSe não renovar, o blog volta para o plano grátis e nada sai do ar.`,
    });
    await env.BANCO.prepare("UPDATE assinaturas SET lembrete_em = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE usuario_id = ?").bind(a.usuario_id).run();
  }
  return results.length;
}
