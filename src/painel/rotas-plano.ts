// Escrivaninha: o plano (Concha), assinatura, cancelamento e reembolso.

import { origemPrincipal } from "../lib/enderecos";
import { confiavel, html } from "../lib/html";
import { CAMPANHA_CATARSE, planoDoUsuario, vagasFundador } from "../lib/planos";
import { vendedorResumido } from "../lib/vendedor";
import { dataPorExtenso } from "../lib/texto-util";
import { provedorAtual } from "../pagamentos/provedores";
import type { Periodo } from "../pagamentos/servico";
import { PRECOS } from "../site/paginas";
import { trocarVersaoDoBlog } from "./publicacao";
import { rotasDaEscrivaninha, dentroDos7Dias, eu, pagina, type Assinatura } from "./comum";

// Plano

rotasDaEscrivaninha.get("/plano", async (c) => {
  const u = eu(c);
  const a = await c.env.BANCO.prepare("SELECT * FROM assinaturas WHERE usuario_id = ?").bind(u.id).first<Assinatura>();
  const plano = await planoDoUsuario(c.env, u.id);
  const vagas = await vagasFundador(c.env);
  // Assinatura paga valendo agora. A conta administradora tem a Concha sem ela (ver planoDoUsuario).
  const pagante = Boolean(a && a.plano === "casa" && (a.situacao !== "cancelada" || (a.valido_ate && Date.parse(a.valido_ate) > Date.now())));
  const reembolsavel = Boolean(a && pagante && a.situacao !== "cancelada" && dentroDos7Dias(a.iniciada_em) && (a.id_pagamento || a.id_externo?.startsWith("sub_")));
  const descricaoPeriodo: Record<string, string> = { mensal: "mensal", anual: "anual", vitalicio: "Lote Fundador, para sempre" };
  const vendedor = vendedorResumido(c.env);
  const opcao = (valor: string, rotulo: string, marcado = false) =>
    html`<p style="margin:.3em 0"><label style="font-weight:400"><input type="radio" name="opcao" value="${valor}"${marcado ? confiavel(" checked") : ""}> ${rotulo}</label></p>`;
  const formularioDeCompra = html`<form method="post" action="/escrivaninha/plano/assinar" class="form">
<fieldset style="border:0;padding:0"><legend style="font-weight:700">No Brasil, em reais</legend>
${opcao("brl-anual-cartao", `R$ ${PRECOS.brl.anual} por ano, no cartão (renova sozinho)`, true)}
${opcao("brl-anual-pix", `R$ ${PRECOS.brl.anual} por ano, no Pix (pagamento único)`)}
${opcao("brl-mensal-cartao", `R$ ${PRECOS.brl.mensal} por mês, no cartão`)}
${vagas > 0 ? opcao("brl-vitalicio-pix", `Lote Fundador: R$ ${PRECOS.brl.fundador} uma vez só, no Pix (restam ${vagas} vagas)`) : ""}
${vagas > 0 ? opcao("brl-vitalicio-cartao", `Lote Fundador: R$ ${PRECOS.brl.fundador} uma vez só, no cartão`) : ""}
</fieldset>
<details><summary>Fora do Brasil, em dólar</summary>
<fieldset style="border:0;padding:0"><legend class="oculto">Fora do Brasil, em dólar</legend>
${opcao("usd-anual-cartao", `US$ ${PRECOS.usd.anual} por ano`)}
${opcao("usd-mensal-cartao", `US$ ${PRECOS.usd.mensal} por mês`)}
${vagas > 0 ? opcao("usd-vitalicio-cartao", `Founding batch: US$ ${PRECOS.usd.fundador} once`) : ""}
</fieldset>
</details>
<p><button class="botao" type="submit">Ir para o pagamento</button></p>
${vendedor
          ? html`<p class="nota">O pagamento é feito na página segura da Stripe. Quem vende: ${vendedor.nome}, ${vendedor.documento}. Contato: ${vendedor.contato}. Os dados completos do vendedor vão no e-mail que confirma o pagamento.</p>`
          : html`<p class="nota">O pagamento é feito na página segura da Stripe.</p>`}
</form>`;
  return pagina(
    c,
    "Plano",
    html`<h1>Plano</h1>
${c.req.query("ok") ? html`<p class="ok" role="status">Pagamento recebido. A Concha começa a valer assim que a confirmação chegar, em geral em segundos. Com Pix pode levar alguns minutos.</p>` : ""}
${c.req.query("reembolso")
      ? html`<p class="ok" role="status">${plano === "casa" ? "Pronto. O valor foi devolvido. A conta administradora continua com a Concha." : "Pronto. O valor foi devolvido e o blog voltou para o plano grátis. Nada saiu do ar."}</p>`
      : ""}
${pagante && a
      ? html`<p>Você está na <strong>Concha</strong>${a.periodo ? `, ${descricaoPeriodo[a.periodo] ?? a.periodo}` : ""}${a.forma === "pix" ? ", paga com Pix" : ""}.
${a.valido_ate ? html` ${a.situacao === "cancelada" || a.forma === "pix" ? "Vale até" : "Próxima renovação em"} ${dataPorExtenso(a.valido_ate, "pt-BR")}.` : ""}</p>
${a.situacao === "atrasada" ? html`<p class="erro">O último pagamento não passou. Atualize o cartão para não perder o plano.</p>` : ""}
${a.forma === "pix" && a.periodo === "anual" ? html`<p class="nota">O Pix não renova sozinho. Uma semana antes do vencimento chega um e-mail com o link para pagar o próximo ano.</p>` : ""}
${a.id_cliente && a.forma !== "pix" ? html`<p><a href="/escrivaninha/plano/gerenciar">Trocar o cartão ou ver recibos</a></p>` : ""}
${reembolsavel
          ? html`<form method="post" action="/escrivaninha/plano/reembolso"><p class="nota">Você está nos primeiros 7 dias. Se desistir agora, devolvemos o valor inteiro e o blog volta para o plano grátis.</p><button class="botao botao--claro" type="submit">Desistir e receber o dinheiro de volta</button></form>`
          : a.situacao === "ativa" && a.forma === "cartao" && a.periodo !== "vitalicio"
            ? html`<form method="post" action="/escrivaninha/plano/cancelar"><p class="nota">Ao cancelar, o plano continua até o fim do período pago e depois volta ao grátis. Textos e imagens ficam.</p><button class="botao botao--claro" type="submit">Cancelar a renovação</button></form>`
            : ""}`
      : plano === "casa"
        ? html`<p>Conta administradora: a <strong>Concha</strong> está liberada sem pagamento, com ou sem assinatura. As opções abaixo servem só para testar o pagamento.</p>
${formularioDeCompra}`
        : html`<p>Você está no plano <strong>Grátis</strong>. A Concha acrescenta Cartas por e-mail e o blog num domínio seu, com HTTPS. Também: até dez blogs, 5 GB de imagens, PDF e áudio MP3 nos textos, estatísticas sem limite de tempo e a opção de tirar a assinatura do rodapé. Os sete temas e o CSS próprio valem nos dois planos. Até 7 dias depois da primeira cobrança, dá para desistir e receber tudo de volta.</p>
${formularioDeCompra}
<p class="nota">Para ajudar sem assinar, também dá para apoiar o Caramujo pelo <a href="${CAMPANHA_CATARSE}">Catarse</a>.</p>`}`,
  );
});

rotasDaEscrivaninha.post("/plano/assinar", async (c) => {
  const u = eu(c);
  const form = await c.req.formData();
  const [moeda, periodo, forma] = String(form.get("opcao") ?? "brl-anual-cartao").split("-");
  const per: Periodo = periodo === "mensal" ? "mensal" : periodo === "vitalicio" ? "vitalicio" : "anual";
  if (per === "vitalicio" && (await vagasFundador(c.env)) <= 0) return c.redirect("/escrivaninha/plano/", 303);
  const a = await c.env.BANCO.prepare("SELECT id_cliente FROM assinaturas WHERE usuario_id = ?").bind(u.id).first<{ id_cliente: string | null }>();
  try {
    const url = await provedorAtual(c.env).criarCheckout(c.env, {
      usuarioId: u.id,
      email: u.email,
      periodo: per,
      moeda: moeda === "usd" ? "usd" : "brl",
      forma: forma === "pix" ? "pix" : "cartao",
      idCliente: a?.id_cliente ?? null,
    });
    return c.redirect(url, 303);
  } catch (erro) {
    console.error("Falha ao abrir o pagamento", erro);
    // O motivo aparece no ambiente de teste e, em produção, só para a conta administradora; chaves nunca aparecem.
    const detalhe =
      c.env.MOSTRAR_ERROS === "1" || u.admin
        ? String((erro as Error).message ?? erro)
            .replace(/Bearer [^"\s]+(?: [^"\s]+)*/g, "Bearer <oculto>")
            .replace(/\b(sk|rk|pk)_(live|test)_[A-Za-z0-9*]+/g, "$1_$2_<oculto>")
            .replace(/raw bytes: "[^"]*"/g, 'raw bytes: "<oculto>"')
        : "";
    return pagina(
      c,
      "Plano",
      html`<h1>Não foi possível abrir o pagamento</h1>
<p>Nada foi cobrado. Tente de novo em alguns minutos; se continuar, escreva para ajuda@${c.env.DOMINIO_PRINCIPAL}.</p>
${detalhe ? html`<pre>${detalhe}</pre>` : ""}
<p><a href="/escrivaninha/plano/">Voltar</a></p>`,
      undefined,
      502,
    );
  }
});

rotasDaEscrivaninha.get("/plano/gerenciar", async (c) => {
  const u = eu(c);
  const a = await c.env.BANCO.prepare("SELECT id_cliente FROM assinaturas WHERE usuario_id = ?").bind(u.id).first<{ id_cliente: string | null }>();
  const url = a?.id_cliente ? await provedorAtual(c.env).portal(c.env, a.id_cliente, `${origemPrincipal(c.env)}/escrivaninha/plano/`) : null;
  return c.redirect(url ?? "/escrivaninha/plano/", 303);
});

rotasDaEscrivaninha.post("/plano/cancelar", async (c) => {
  const u = eu(c);
  const a = await c.env.BANCO.prepare("SELECT id_externo FROM assinaturas WHERE usuario_id = ? AND situacao = 'ativa'").bind(u.id).first<{ id_externo: string | null }>();
  if (a?.id_externo) await provedorAtual(c.env).cancelar(c.env, a.id_externo);
  await c.env.BANCO.prepare("UPDATE assinaturas SET situacao = 'cancelada', atualizado_em = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE usuario_id = ?").bind(u.id).run();
  return c.redirect("/escrivaninha/plano/", 303);
});

// Direito de arrependimento (CDC, art. 49): até 7 dias da primeira cobrança, devolução integral.
rotasDaEscrivaninha.post("/plano/reembolso", async (c) => {
  const u = eu(c);
  const a = await c.env.BANCO.prepare("SELECT * FROM assinaturas WHERE usuario_id = ?").bind(u.id).first<Assinatura>();
  const alvo = a?.id_pagamento ?? (a?.id_externo?.startsWith("sub_") ? a.id_externo : null);
  // Só reembolsa assinatura ainda não cancelada: evita devolver duas vezes o mesmo pagamento.
  if (!a || a.plano !== "casa" || a.situacao === "cancelada" || !dentroDos7Dias(a.iniciada_em) || !alvo) return c.redirect("/escrivaninha/plano/", 303);
  const provedor = provedorAtual(c.env);
  await provedor.reembolsar(c.env, alvo);
  if (a.id_externo) await provedor.encerrarAgora(c.env, a.id_externo);
  await c.env.BANCO.prepare(
    "UPDATE assinaturas SET situacao = 'cancelada', valido_ate = strftime('%Y-%m-%dT%H:%M:%SZ','now'), atualizado_em = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE usuario_id = ?",
  )
    .bind(u.id)
    .run();
  const { results } = await c.env.BANCO.prepare("SELECT id FROM blogs WHERE usuario_id = ?").bind(u.id).all<{ id: number }>();
  for (const b of results) await trocarVersaoDoBlog(c.env, b.id);
  return c.redirect("/escrivaninha/plano/?reembolso=1", 303);
});
