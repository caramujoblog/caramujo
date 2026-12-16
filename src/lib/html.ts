// Montagem de HTML com escape automático.
// Todo valor interpolado em `html` é escapado, a não ser que venha marcado com `confiavel`.

export class HtmlConfiavel {
  constructor(readonly valor: string) {}
  toString(): string {
    return this.valor;
  }
}

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapar(texto: unknown): string {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

function converter(valor: unknown): string {
  if (valor === null || valor === undefined || valor === false) return "";
  if (valor instanceof HtmlConfiavel) return valor.valor;
  if (Array.isArray(valor)) return valor.map(converter).join("");
  return escapar(valor);
}

export function html(partes: TemplateStringsArray, ...valores: unknown[]): HtmlConfiavel {
  let saida = partes[0] ?? "";
  valores.forEach((valor, i) => {
    saida += converter(valor) + (partes[i + 1] ?? "");
  });
  return new HtmlConfiavel(saida);
}

/** Marca um trecho já seguro (por exemplo, HTML gerado pelo nosso Markdown). */
export function confiavel(trecho: string): HtmlConfiavel {
  return new HtmlConfiavel(trecho);
}

export function respostaHtml(corpo: HtmlConfiavel, status = 200, cabecalhos: HeadersInit = {}): Response {
  return new Response("<!doctype html>\n" + corpo.valor, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      ...cabecalhos,
    },
  });
}
