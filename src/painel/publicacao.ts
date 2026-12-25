// Salvar, publicar e despublicar textos. Toda mudança visível troca a versão de cache do blog.

import { agendarCartas } from "../cartas";
import { origemDoBlog } from "../lib/enderecos";
import { linksPerigosos, type ConsultaDominio } from "../lib/links-perigosos";
import { markdownParaHtml, resumir } from "../lib/markdown";
import { registrarSinais, sinaisDeSpam } from "./sinais-de-spam";
import { agoraIso, etiquetasDeTexto, paraSlug } from "../lib/texto-util";
import type { Ambiente, Blog, Texto } from "../tipos";

export interface DadosTexto {
  titulo: string;
  corpo: string;
  slug?: string;
  tipo?: "texto" | "pagina";
  etiquetas?: string;
  idioma?: string;
  data?: string; // AAAA-MM-DD ou AAAA-MM-DDTHH:MM, no horário de quem escreve (opcional)
  fusoMinutos?: number; // diferença do navegador para UTC, como em Date.getTimezoneOffset()
  podeIrAoVaral?: boolean;
  acao: "rascunho" | "publicar" | "despublicar";
}

export type ResultadoSalvar =
  | { ok: true; texto: Texto }
  | { ok: false; erro: "titulo" | "slug" | "slug-ocupado" | "grande" | "email-nao-confirmado" }
  | { ok: false; erro: "link-perigoso"; dominios: string[] };

const LIMITE_CORPO = 200_000;
const SLUGS_DO_SISTEMA = new Set(["feed", "rss", "atom", "busca", "cartas", "robots.txt", "sitemap.xml", "i", "fontes", "denunciar", "etiqueta", "sem-etiqueta", "todos"]);

export async function trocarVersaoDoBlog(env: Ambiente, blogId: number): Promise<void> {
  await env.BANCO.prepare("UPDATE blogs SET versao_cache = versao_cache + 1 WHERE id = ?").bind(blogId).run();
}

function dataDePublicacao(entrada: string | undefined, atual: string | null, fusoMinutos = 180): string {
  if (entrada && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(entrada)) {
    const local = Date.parse(entrada.length === 10 ? `${entrada}T12:00:00Z` : `${entrada}:00Z`);
    if (!Number.isNaN(local)) {
      // A hora digitada é a do autor; somando o fuso (em minutos) chegamos ao UTC.
      const fuso = Number.isFinite(fusoMinutos) && Math.abs(fusoMinutos) <= 840 ? fusoMinutos : 180;
      return new Date(local + (entrada.length === 10 ? 0 : fuso * 60 * 1000)).toISOString().replace(/\.\d{3}Z$/, "Z");
    }
  }
  return atual ?? agoraIso();
}

export async function salvarTexto(
  env: Ambiente,
  blog: Blog,
  dados: DadosTexto,
  textoId?: number,
  consultarLink?: ConsultaDominio, // só os testes passam; sem ele, a checagem roda fora do ambiente local
): Promise<ResultadoSalvar> {
  const titulo = dados.titulo.trim().slice(0, 200);
  if (!titulo) return { ok: false, erro: "titulo" };
  if (dados.corpo.length > LIMITE_CORPO) return { ok: false, erro: "grande" };

  const atual = textoId
    ? await env.BANCO.prepare("SELECT * FROM textos WHERE id = ? AND blog_id = ?").bind(textoId, blog.id).first<Texto>()
    : null;
  if (textoId && !atual) return { ok: false, erro: "titulo" };

  const slug = paraSlug(dados.slug?.trim() || titulo);
  if (!slug || SLUGS_DO_SISTEMA.has(slug)) return { ok: false, erro: "slug" };
  const ocupado = await env.BANCO.prepare("SELECT id FROM textos WHERE blog_id = ? AND slug = ? AND id != ?")
    .bind(blog.id, slug, atual?.id ?? 0)
    .first();
  if (ocupado) return { ok: false, erro: "slug-ocupado" };

  const situacao =
    dados.acao === "publicar" ? "publicado" : dados.acao === "despublicar" ? "rascunho" : (atual?.situacao ?? "rascunho");
  const publicadoEm = situacao === "publicado" ? dataDePublicacao(dados.data, atual?.publicado_em ?? null, dados.fusoMinutos) : atual?.publicado_em ?? null;
  // Publicar pede e-mail confirmado: barra contas descartáveis. Rascunho salva sempre.
  let contaCriadaEm: string | null = null;
  if (situacao === "publicado" && atual?.situacao !== "publicado") {
    const dono = await env.BANCO.prepare("SELECT email_confirmado_em, criado_em FROM usuarios WHERE id = ?")
      .bind(blog.usuario_id)
      .first<{ email_confirmado_em: string | null; criado_em: string }>();
    if (!dono?.email_confirmado_em) return { ok: false, erro: "email-nao-confirmado" };
    contaCriadaEm = dono.criado_em;
  }

  const corpoHtml = markdownParaHtml(dados.corpo);

  // Antes de publicar, os links passam pela DNS de segurança. Rascunho salva sempre.
  if (situacao === "publicado" && (consultarLink || env.AMBIENTE !== "local")) {
    const dominios = await linksPerigosos(corpoHtml, env.DOMINIO_PRINCIPAL, consultarLink);
    if (dominios.length > 0) {
      const detalhe = `Publicação barrada automaticamente. Domínios: ${dominios.join(", ")}`;
      await env.BANCO.prepare(
        `INSERT INTO denuncias (blog_id, endereco, motivo, detalhe) SELECT ?, ?, 'golpe', ?
          WHERE NOT EXISTS (SELECT 1 FROM denuncias WHERE blog_id = ? AND detalhe = ? AND resolvida_em IS NULL)`,
      )
        .bind(blog.id, atual ? `${await origemDoBlog(env, blog)}/${atual.slug}/` : "", detalhe, blog.id, detalhe)
        .run();
      return { ok: false, erro: "link-perigoso", dominios };
    }
  }

  const agora = agoraIso();
  // Data futura: o texto fica agendado (visivel_em vazio) e a rotina libera na hora certa.
  const visivelEm = situacao === "publicado" && publicadoEm && Date.parse(publicadoEm) <= Date.now() ? (atual?.visivel_em ?? agora) : null;
  const campos = {
    slug,
    titulo,
    corpo_md: dados.corpo,
    corpo_html: corpoHtml,
    resumo: resumir(dados.corpo),
    tipo: dados.tipo === "pagina" ? "pagina" : "texto",
    situacao,
    etiquetas: JSON.stringify(etiquetasDeTexto(dados.etiquetas ?? "")),
    idioma: (dados.idioma ?? "").replace(/[^a-zA-Z-]/g, "").slice(0, 10),
    pode_ir_ao_varal: dados.podeIrAoVaral === false ? 0 : 1,
    publicado_em: publicadoEm,
    atualizado_em: agora,
    visivel_em: visivelEm,
  };

  let texto: Texto | null;
  if (atual) {
    texto = await env.BANCO.prepare(
      `UPDATE textos SET slug = ?, titulo = ?, corpo_md = ?, corpo_html = ?, resumo = ?, tipo = ?, situacao = ?, etiquetas = ?,
         idioma = ?, pode_ir_ao_varal = ?, publicado_em = ?, atualizado_em = ?, visivel_em = ? WHERE id = ? RETURNING *`,
    )
      .bind(...Object.values(campos), atual.id)
      .first<Texto>();
  } else {
    texto = await env.BANCO.prepare(
      `INSERT INTO textos (slug, titulo, corpo_md, corpo_html, resumo, tipo, situacao, etiquetas, idioma, pode_ir_ao_varal, publicado_em, atualizado_em, visivel_em, blog_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
    )
      .bind(...Object.values(campos), blog.id)
      .first<Texto>();
  }
  if (!texto) throw new Error("Falha ao salvar o texto.");

  const mudouAlgoPublico = situacao === "publicado" || atual?.situacao === "publicado";
  if (mudouAlgoPublico) await trocarVersaoDoBlog(env, blog.id);

  // Primeira publicação de conta nova: sinais de blog de divulgação vão para a administração (não bloqueiam).
  if (contaCriadaEm) {
    const sinais = sinaisDeSpam(blog, texto, contaCriadaEm);
    if (sinais.length) await registrarSinais(env, blog, texto, `${await origemDoBlog(env, blog)}/${texto.slug}/`, sinais);
  }

  // Cartas saem só na primeira publicação e só para textos com data de hoje (não para textos antigos importados).
  const primeiraPublicacao = situacao === "publicado" && atual?.situacao !== "publicado";
  const recente = publicadoEm !== null && Date.now() - Date.parse(publicadoEm) < 2 * 86400 * 1000;
  if (primeiraPublicacao && recente && Date.parse(publicadoEm) <= Date.now()) await agendarCartas(env, blog, texto);

  return { ok: true, texto };
}

/**
 * Rotina (a cada 10 minutos): libera os textos agendados cuja hora chegou.
 * Troca a versão de cache do blog para o texto aparecer e, na Concha, manda as Cartas.
 */
export async function liberarAgendados(env: Ambiente): Promise<number> {
  const agora = agoraIso();
  const { results } = await env.BANCO.prepare(
    "SELECT * FROM textos WHERE situacao = 'publicado' AND visivel_em IS NULL AND publicado_em IS NOT NULL AND publicado_em <= ? LIMIT 200",
  )
    .bind(agora)
    .all<Texto>();
  for (const texto of results) {
    const marcado = await env.BANCO.prepare("UPDATE textos SET visivel_em = ? WHERE id = ? AND visivel_em IS NULL").bind(agora, texto.id).run();
    if (marcado.meta.changes === 0) continue;
    const blog = await env.BANCO.prepare("SELECT * FROM blogs WHERE id = ?").bind(texto.blog_id).first<Blog>();
    if (!blog) continue;
    await trocarVersaoDoBlog(env, blog.id);
    if (texto.tipo === "texto" && Date.now() - Date.parse(texto.publicado_em ?? agora) < 2 * 86400 * 1000) await agendarCartas(env, blog, texto);
  }
  return results.length;
}

export async function apagarTexto(env: Ambiente, blog: Blog, textoId: number): Promise<boolean> {
  const r = await env.BANCO.prepare("DELETE FROM textos WHERE id = ? AND blog_id = ? RETURNING situacao")
    .bind(textoId, blog.id)
    .first<{ situacao: string }>();
  if (r?.situacao === "publicado") await trocarVersaoDoBlog(env, blog.id);
  return Boolean(r);
}
