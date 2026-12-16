// Checagem de links perigosos na hora de publicar.
// Consulta cada domínio na DNS de segurança da Cloudflare (a mesma do 1.1.1.2), que responde 0.0.0.0
// para domínios conhecidos por vírus, golpe ou phishing. É gratuita, não precisa de chave e não manda
// nada além do nome do domínio. Se a consulta falhar ou demorar, o texto é publicado mesmo assim:
// a checagem nunca deve impedir quem escreve de boa-fé.

const ENDERECO_DNS = "https://security.cloudflare-dns.com/dns-query";
const LIMITE_DOMINIOS = 40;
const TEMPO_MAXIMO_MS = 2500;

export type ConsultaDominio = (dominio: string) => Promise<boolean>;

/** Domínios de links e imagens externos de um HTML já renderizado, sem repetir e sem os do próprio Caramujo. */
export function dominiosExternos(htmlRenderizado: string, dominioPrincipal: string): string[] {
  const vistos = new Set<string>();
  const proprio = dominioPrincipal.toLowerCase();
  for (const m of htmlRenderizado.matchAll(/(?:href|src)="(https?:\/\/[^"]+)"/gi)) {
    let host: string;
    try {
      host = new URL((m[1] ?? "").replace(/&amp;/g, "&")).hostname.toLowerCase().replace(/\.$/, "");
    } catch {
      continue;
    }
    if (!host || host === proprio || host.endsWith(`.${proprio}`)) continue;
    if (/^[\d.]+$/.test(host) || host.includes(":")) continue; // endereço IP: a DNS não tem o que dizer
    vistos.add(host);
    if (vistos.size >= LIMITE_DOMINIOS) break;
  }
  return [...vistos];
}

/** true quando a DNS de segurança bloqueia o domínio. Erro, demora ou resposta estranha contam como seguro. */
export const consultarDnsDeSeguranca: ConsultaDominio = async (dominio) => {
  try {
    const r = await fetch(`${ENDERECO_DNS}?name=${encodeURIComponent(dominio)}&type=A`, {
      headers: { accept: "application/dns-json" },
      signal: AbortSignal.timeout(TEMPO_MAXIMO_MS),
    });
    if (!r.ok) return false;
    const dados = (await r.json()) as { Answer?: { data?: string }[]; Comment?: string[] };
    const bloqueado = (dados.Answer ?? []).some((a) => a.data === "0.0.0.0");
    const censurado = (dados.Comment ?? []).some((c) => /EDE\(16\)|censored|blocked/i.test(c));
    return bloqueado || censurado;
  } catch {
    return false;
  }
};

/** Lista os domínios do texto que aparecem em listas de sites perigosos. */
export async function linksPerigosos(
  htmlRenderizado: string,
  dominioPrincipal: string,
  consultar: ConsultaDominio = consultarDnsDeSeguranca,
): Promise<string[]> {
  const dominios = dominiosExternos(htmlRenderizado, dominioPrincipal);
  if (dominios.length === 0) return [];
  const resultados = await Promise.all(dominios.map(async (d) => ((await consultar(d)) ? d : null)));
  return resultados.filter((d): d is string => d !== null);
}
