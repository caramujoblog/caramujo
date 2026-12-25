// Tipos mínimos das partes do css-tree que o Caramujo usa (análise, percurso e geração de CSS).
// Importamos os submódulos, e não o pacote inteiro, para não trazer os dados de sintaxe que o Worker não precisa.

declare module "css-tree/parser" {
  export interface NoCss {
    type: string;
    [chave: string]: unknown;
  }
  export interface OpcoesDeAnalise {
    context?: string;
    parseValue?: boolean;
    parseCustomProperty?: boolean;
    parseAtrulePrelude?: boolean;
    parseRulePrelude?: boolean;
    onParseError?: (erro: unknown) => void;
  }
  const parse: (css: string, opcoes?: OpcoesDeAnalise) => NoCss;
  export default parse;
}

declare module "css-tree/generator" {
  import type { NoCss } from "css-tree/parser";
  const generate: (no: NoCss) => string;
  export default generate;
}

declare module "css-tree/walker" {
  import type { NoCss } from "css-tree/parser";
  export interface ItemDaLista {
    data: NoCss;
  }
  export interface Lista {
    remove(item: ItemDaLista): void;
  }
  type Visitante = (this: unknown, no: NoCss, item: ItemDaLista | null, lista: Lista | null) => void | symbol;
  const walk: ((arvore: NoCss, opcoes: Visitante | { visit?: string; enter?: Visitante; leave?: Visitante }) => void) & { skip: symbol };
  export default walk;
}

declare module "css-tree/tokenizer" {
  export function tokenize(css: string, aoAchar: (tipo: number, inicio: number, fim: number) => void): void;
}

declare module "css-tree/utils" {
  export const ident: { decode(texto: string): string };
  export const string: { decode(texto: string): string };
  export const url: { decode(texto: string): string };
}
