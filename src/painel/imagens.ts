// Imagens no R2, com cota por plano. O navegador do autor já tira os metadados (como GPS) antes do envio.

import { tokenAleatorio } from "../lib/cripto";
import { apagarArquivos, guardarArquivo } from "../lib/armazem";
import { recursosDoUsuario } from "../lib/planos";
import type { Ambiente, Blog } from "../tipos";

const TIPOS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
// Na Concha: PDF (baixado ao clicar) e áudio MP3 (tocado no próprio texto, sem script).
const TIPOS_DA_CONCHA: Record<string, string> = {
  "application/pdf": "pdf",
  "audio/mpeg": "mp3",
};
export const LIMITE_POR_ARQUIVO = 5 * 1024 * 1024;
export const LIMITE_PDF_AUDIO = 20 * 1024 * 1024;

export type ResultadoImagem = { ok: true; chave: string } | { ok: false; erro: "tipo" | "grande" | "cota" | "concha" };

export async function bytesUsados(env: Ambiente, usuarioId: number): Promise<number> {
  const r = await env.BANCO.prepare(
    "SELECT COALESCE(SUM(i.bytes), 0) AS total FROM imagens i JOIN blogs b ON b.id = i.blog_id WHERE b.usuario_id = ?",
  )
    .bind(usuarioId)
    .first<{ total: number }>();
  return r?.total ?? 0;
}

/** Confere a assinatura do arquivo: o tipo informado pelo navegador sozinho não garante que é uma imagem. */
function pareceImagem(b: Uint8Array, extensao: string): boolean {
  const ascii = (ini: number, fim: number) => String.fromCharCode(...b.slice(ini, fim));
  if (extensao === "jpg") return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (extensao === "png") return b[0] === 0x89 && ascii(1, 4) === "PNG";
  if (extensao === "gif") return ascii(0, 4) === "GIF8";
  if (extensao === "pdf") return ascii(0, 5) === "%PDF-";
  if (extensao === "mp3") return ascii(0, 3) === "ID3" || (b[0] === 0xff && ((b[1] ?? 0) & 0xe0) === 0xe0);
  return ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
}

export async function guardarImagem(env: Ambiente, blog: Blog, arquivo: File, descricao = ""): Promise<ResultadoImagem> {
  const recursos = await recursosDoUsuario(env, blog.usuario_id);
  const daConcha = TIPOS_DA_CONCHA[arquivo.type];
  if (daConcha && !recursos.arquivos) return { ok: false, erro: "concha" };
  const extensao = TIPOS[arquivo.type] ?? daConcha;
  if (!extensao) return { ok: false, erro: "tipo" };
  if (arquivo.size > (daConcha ? LIMITE_PDF_AUDIO : LIMITE_POR_ARQUIVO)) return { ok: false, erro: "grande" };
  if ((await bytesUsados(env, blog.usuario_id)) + arquivo.size > recursos.bytesImagens) return { ok: false, erro: "cota" };

  const bytes = await arquivo.arrayBuffer();
  if (!pareceImagem(new Uint8Array(bytes, 0, Math.min(12, bytes.byteLength)), extensao)) return { ok: false, erro: "tipo" };

  const chave = `${blog.id}/${tokenAleatorio(12)}.${extensao}`;
  await guardarArquivo(env, chave, bytes, arquivo.type);
  await env.BANCO.prepare("INSERT INTO imagens (blog_id, chave, tipo, bytes, descricao) VALUES (?, ?, ?, ?, ?)")
    .bind(blog.id, chave, arquivo.type, arquivo.size, limparDescricao(descricao))
    .run();
  return { ok: true, chave };
}

/** Uma linha só, sem colchetes (que quebrariam o código Markdown da imagem). */
export function limparDescricao(texto: string): string {
  return texto.replace(/[\[\]\\\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
}

export async function apagarImagem(env: Ambiente, blog: Blog, imagemId: number): Promise<boolean> {
  const r = await env.BANCO.prepare("DELETE FROM imagens WHERE id = ? AND blog_id = ? RETURNING chave")
    .bind(imagemId, blog.id)
    .first<{ chave: string }>();
  if (!r) return false;
  await apagarArquivos(env, [r.chave]);
  return true;
}

/**
 * Script da Escrivaninha: antes de enviar, redesenha JPEG e PNG num canvas.
 * O arquivo novo sai sem EXIF (localização, modelo da câmera, data).
 */
export const SCRIPT_LIMPAR_METADADOS = `(function(){var f=document.getElementById("form-imagem"),c=document.getElementById("arquivo");if(!f||!c||!window.createImageBitmap)return;f.addEventListener("submit",function(e){var a=c.files&&c.files[0];if(!a||!/^image\\/(jpeg|png)$/.test(a.type)||f.dataset.limpo)return;e.preventDefault();createImageBitmap(a).then(function(b){var t=document.createElement("canvas");t.width=b.width;t.height=b.height;t.getContext("2d").drawImage(b,0,0);t.toBlob(function(x){var d=new DataTransfer();d.items.add(new File([x],a.name,{type:a.type}));c.files=d.files;f.dataset.limpo="1";f.submit();},a.type,0.9);}).catch(function(){f.dataset.limpo="1";f.submit();});});})();`;
