// Funções de criptografia, todas com a WebCrypto nativa dos Workers.

const codificador = new TextEncoder();

export function bytesParaHex(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexParaBytes(hex: string): Uint8Array {
  const saida = new Uint8Array(hex.length / 2);
  for (let i = 0; i < saida.length; i++) saida[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return saida;
}

/** Texto aleatório seguro para URLs (tokens de sessão, links de e-mail). */
export function tokenAleatorio(bytes = 32): string {
  const arr = crypto.getRandomValues(new Uint8Array(bytes));
  let binario = "";
  arr.forEach((b) => (binario += String.fromCharCode(b)));
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function sha256(texto: string): Promise<string> {
  return bytesParaHex(await crypto.subtle.digest("SHA-256", codificador.encode(texto)));
}

export async function hmacSha256(segredo: string, mensagem: string): Promise<string> {
  const chave = await crypto.subtle.importKey(
    "raw",
    codificador.encode(segredo),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return bytesParaHex(await crypto.subtle.sign("HMAC", chave, codificador.encode(mensagem)));
}

/** Comparação em tempo constante, para assinaturas e hashes. */
export function iguaisSemVazar(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferenca === 0;
}

// Os Workers limitam o PBKDF2 a 100 mil iterações. No plano grátis (10 ms de CPU por
// requisição) usamos menos; a variável ITERACOES_SENHA define o alvo e o hash de cada
// pessoa é refeito no login seguinte quando o alvo sobe.
export const ITERACOES_SENHA = 100_000;

export function iteracoesAlvo(env: { ITERACOES_SENHA?: string }): number {
  const n = Number(env.ITERACOES_SENHA);
  return Number.isInteger(n) && n >= 5_000 && n <= ITERACOES_SENHA ? n : ITERACOES_SENHA;
}

export async function gerarHashSenha(
  senha: string,
  salHex?: string,
  iteracoes = ITERACOES_SENHA,
): Promise<{ hash: string; sal: string; iteracoes: number }> {
  const sal = salHex ? hexParaBytes(salHex) : crypto.getRandomValues(new Uint8Array(16));
  const material = await crypto.subtle.importKey("raw", codificador.encode(senha), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: iteracoes },
    material,
    256,
  );
  return { hash: bytesParaHex(bits), sal: bytesParaHex(sal), iteracoes };
}

export async function conferirSenha(senha: string, hash: string, sal: string, iteracoes: number): Promise<boolean> {
  const calculado = await gerarHashSenha(senha, sal, iteracoes);
  return iguaisSemVazar(calculado.hash, hash);
}

/**
 * Identificador de leitor que só vale por um dia: hash do IP com a data e um segredo.
 * Não permite recuperar o IP e muda à meia-noite (UTC).
 */
export async function hashDoDia(ip: string, segredo: string, data = new Date()): Promise<string> {
  const dia = data.toISOString().slice(0, 10);
  return (await sha256(`${ip}|${dia}|${segredo}`)).slice(0, 32);
}
