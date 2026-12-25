// Política de conteúdo (CSP) das páginas do domínio principal: site, Escrivaninha e Varal.
// Só rodam os scripts escritos aqui no código, conferidos pelo hash de cada um; um script que entrasse
// por outro caminho (num texto, num nome de blog) não tem hash na lista e não roda.

import { SCRIPT_TURNSTILE } from "../contas/rotas";
import { SCRIPT_CONFIRMAR, SCRIPT_COPIAR } from "../painel/comum";
import { SCRIPT_LIMPAR_METADADOS } from "../painel/imagens";
import { SCRIPT_EDITOR } from "../painel/rotas-textos";
import { scriptEndereco } from "./paginas";

/** Todos os scripts embutidos do domínio principal. Script novo precisa entrar nesta lista. */
export const SCRIPTS_DO_SITE = [scriptEndereco(), SCRIPT_EDITOR, SCRIPT_CONFIRMAR, SCRIPT_COPIAR, SCRIPT_LIMPAR_METADADOS, SCRIPT_TURNSTILE];

let hashes: Promise<string[]> | undefined;

async function hashDoScript(texto: string): Promise<string> {
  const resumo = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return `'sha256-${btoa(String.fromCharCode(...new Uint8Array(resumo)))}'`;
}

/** Cabeçalho content-security-policy para uma página do domínio principal. */
export async function politicaDoSite(caminho: string): Promise<string> {
  hashes ??= Promise.all(SCRIPTS_DO_SITE.map(hashDoScript));
  const cadastro = caminho === "/cadastro" || caminho === "/cadastro/";
  // A assinatura da Concha sai da Escrivaninha para a página de pagamento da Stripe (e o portal, para gerenciar).
  const plano = caminho.startsWith("/escrivaninha/plano");
  return [
    `script-src ${(await hashes).join(" ")}${cadastro ? " https://challenges.cloudflare.com" : ""}`,
    "object-src 'none'",
    "base-uri 'none'",
    `form-action 'self'${plano ? " https://checkout.stripe.com https://billing.stripe.com" : ""}`,
    "frame-ancestors 'none'",
  ].join("; ");
}
