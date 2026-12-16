// Cartas: leitores assinam um blog e recebem cada texto novo por e-mail.
// Assinatura com confirmação dupla e descadastro em um clique.

import { enviarEmail } from "./lib/correio";
import { tokenAleatorio } from "./lib/cripto";
import { origemDoBlog } from "./lib/enderecos";
import { emailValido } from "./lib/texto-util";
import { recursosDoUsuario } from "./lib/planos";
import type { Ambiente, Blog, MensagemCarta, Texto } from "./tipos";

export async function cartasAtivas(env: Ambiente, blog: Blog): Promise<boolean> {
  return (await recursosDoUsuario(env, blog.usuario_id)).assinantesCartas > 0;
}

export type ResultadoAssinatura = "pendente" | "invalido" | "lotado" | "indisponivel";

export async function assinar(env: Ambiente, blog: Blog, email: string): Promise<ResultadoAssinatura> {
  const limpo = email.trim().toLowerCase();
  if (!emailValido(limpo)) return "invalido";
  const recursos = await recursosDoUsuario(env, blog.usuario_id);
  if (recursos.assinantesCartas === 0) return "indisponivel";
  const ativos = await env.BANCO.prepare("SELECT COUNT(*) AS n FROM assinantes WHERE blog_id = ? AND situacao = 'ativo'")
    .bind(blog.id)
    .first<{ n: number }>();
  if ((ativos?.n ?? 0) >= recursos.assinantesCartas) return "lotado";

  const existente = await env.BANCO.prepare("SELECT situacao, token FROM assinantes WHERE blog_id = ? AND email = ?")
    .bind(blog.id, limpo)
    .first<{ situacao: string; token: string }>();
  // Quem já assina não recebe outro e-mail: a resposta é a mesma, para não revelar quem assina.
  if (existente?.situacao === "ativo") return "pendente";

  const token = tokenAleatorio(24);
  if (existente) {
    await env.BANCO.prepare("UPDATE assinantes SET situacao = 'pendente', token = ? WHERE blog_id = ? AND email = ?")
      .bind(token, blog.id, limpo)
      .run();
  } else {
    await env.BANCO.prepare("INSERT INTO assinantes (blog_id, email, token) VALUES (?, ?, ?)").bind(blog.id, limpo, token).run();
  }
  const base = await origemDoBlog(env, blog);
  const ingles = blog.idioma === "en";
  await enviarEmail(env, {
    para: limpo,
    assunto: ingles ? `Confirm your subscription to ${blog.titulo}` : `Confirme a assinatura de ${blog.titulo}`,
    texto: ingles
      ? `To receive new posts from ${blog.titulo} by email, open this link:\n\n${base}/cartas/confirmar?t=${token}\n\nIf you did not ask for this, ignore this message.`
      : `Para receber os textos novos de ${blog.titulo} por e-mail, abra este link:\n\n${base}/cartas/confirmar?t=${token}\n\nSe não foi você quem pediu, ignore esta mensagem.`,
  });
  return "pendente";
}

export async function confirmarAssinatura(env: Ambiente, blogId: number, token: string): Promise<boolean> {
  const r = await env.BANCO.prepare(
    "UPDATE assinantes SET situacao = 'ativo', confirmado_em = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE blog_id = ? AND token = ? AND situacao = 'pendente'",
  )
    .bind(blogId, token)
    .run();
  return r.meta.changes > 0;
}

export async function cancelarAssinatura(env: Ambiente, blogId: number, token: string): Promise<boolean> {
  const r = await env.BANCO.prepare("UPDATE assinantes SET situacao = 'cancelado' WHERE blog_id = ? AND token = ? AND situacao != 'cancelado'")
    .bind(blogId, token)
    .run();
  return r.meta.changes > 0;
}

/** Chamado ao publicar: põe o envio na fila, uma única vez por texto. */
export async function agendarCartas(env: Ambiente, blog: Blog, texto: Texto): Promise<boolean> {
  if (texto.tipo !== "texto" || texto.cartas_enviadas_em || blog.suspenso_em) return false;
  const recursos = await recursosDoUsuario(env, blog.usuario_id);
  if (recursos.cartasPorMes === 0) return false;
  // Teto de cartas por mês (o envio gratuito de e-mail tem limite diário e mensal).
  const inicioDoMes = `${new Date().toISOString().slice(0, 7)}-01T00:00:00Z`;
  const enviadas = await env.BANCO.prepare("SELECT COUNT(*) AS n FROM textos WHERE blog_id = ? AND cartas_enviadas_em >= ?")
    .bind(blog.id, inicioDoMes)
    .first<{ n: number }>();
  if ((enviadas?.n ?? 0) >= recursos.cartasPorMes) return false;
  const marcado = await env.BANCO.prepare(
    "UPDATE textos SET cartas_enviadas_em = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ? AND cartas_enviadas_em IS NULL",
  )
    .bind(texto.id)
    .run();
  if (marcado.meta.changes === 0) return false;
  await env.FILA_CARTAS.send({ textoId: texto.id });
  return true;
}

/** Consumidor da fila: manda o texto para cada assinante ativo. */
export async function enviarCartas(env: Ambiente, mensagem: MensagemCarta): Promise<number> {
  const texto = await env.BANCO.prepare("SELECT * FROM textos WHERE id = ? AND situacao = 'publicado'")
    .bind(mensagem.textoId)
    .first<Texto>();
  if (!texto) return 0;
  const blog = await env.BANCO.prepare("SELECT * FROM blogs WHERE id = ?").bind(texto.blog_id).first<Blog>();
  if (!blog) return 0;
  const recursos = await recursosDoUsuario(env, blog.usuario_id);
  const { results } = await env.BANCO.prepare(
    "SELECT email, token FROM assinantes WHERE blog_id = ? AND situacao = 'ativo' ORDER BY id LIMIT ?",
  )
    .bind(blog.id, recursos.assinantesCartas)
    .all<{ email: string; token: string }>();
  const base = await origemDoBlog(env, blog);
  const ingles = blog.idioma === "en";
  for (const a of results) {
    const sair = `${base}/cartas/sair?t=${a.token}`;
    await enviarEmail(env, {
      para: a.email,
      assunto: texto.titulo,
      texto: `${texto.titulo}\n\n${texto.corpo_md}\n\n${base}/${texto.slug}/\n\n--\n${blog.titulo}\n${ingles ? "Unsubscribe" : "Cancelar a assinatura"}: ${sair}`,
      cabecalhos: {
        "List-Unsubscribe": `<${sair}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        "X-Caramujo-Blog": blog.subdominio,
      },
    });
  }
  return results.length;
}
