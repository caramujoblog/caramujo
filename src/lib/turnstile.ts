// Verificação do Turnstile, o anti-robô da Cloudflare que não rastreia o visitante.
// Sem chave de site configurada o formulário não mostra o desafio e a verificação passa
// (ambiente local, ou produção antes de o widget ser criado no painel da Cloudflare).

import type { Ambiente } from "../tipos";

export async function turnstileAprovado(env: Ambiente, form: FormData, ip: string): Promise<boolean> {
  if (!env.TURNSTILE_CHAVE_SITE) return true;
  const resposta = String(form.get("cf-turnstile-response") ?? "");
  if (!resposta) return false;
  const corpo = new FormData();
  corpo.append("secret", env.TURNSTILE_SEGREDO);
  corpo.append("response", resposta);
  corpo.append("remoteip", ip);
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: corpo });
  const dados = (await r.json()) as { success?: boolean };
  return dados.success === true;
}
