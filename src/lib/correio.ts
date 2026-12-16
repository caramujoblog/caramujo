// Envio de e-mail atrás de uma interface única.
// "simulado" grava na tabela correio_simulado (desenvolvimento e testes);
// "resend" usa a API do Resend (plano grátis: 3.000 por mês, 100 por dia);
// "cloudflare" usa o Email Service da Cloudflare (exige o plano pago dos Workers).
// Trocar de provedor é mexer só aqui.

import type { Ambiente } from "../tipos";

export interface Mensagem {
  para: string;
  assunto: string;
  texto: string;
  cabecalhos?: Record<string, string>;
}

export async function enviarEmail(env: Ambiente, mensagem: Mensagem): Promise<void> {
  if (env.CORREIO_MODO === "simulado") {
    await env.BANCO.prepare("INSERT INTO correio_simulado (para, assunto, texto) VALUES (?, ?, ?)")
      .bind(mensagem.para, mensagem.assunto, mensagem.texto)
      .run();
    return;
  }
  const remetente = env.CORREIO_REMETENTE ?? `Caramujo <naoresponda@${env.DOMINIO_PRINCIPAL}>`;
  if (env.CORREIO_MODO === "resend") {
    if (!env.RESEND_CHAVE) throw new Error("Envio de e-mail não configurado (segredo RESEND_CHAVE ausente).");
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_CHAVE}`, "content-type": "application/json" },
      body: JSON.stringify({ from: remetente, to: [mensagem.para], subject: mensagem.assunto, text: mensagem.texto, headers: mensagem.cabecalhos }),
    });
    if (!r.ok) throw new Error(`Resend recusou o envio: ${r.status} ${await r.text()}`);
    return;
  }
  if (!env.CORREIO) throw new Error("Envio de e-mail não configurado (binding CORREIO ausente).");
  await env.CORREIO.send({
    from: remetente,
    to: mensagem.para,
    subject: mensagem.assunto,
    text: mensagem.texto,
    headers: mensagem.cabecalhos,
  });
}
