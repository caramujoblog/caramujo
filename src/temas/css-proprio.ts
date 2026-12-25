// CSS próprio dos blogs. O texto do autor passa por um analisador de CSS (css-tree), que entende escapes
// e comentários do mesmo jeito que o navegador. O que poderia carregar algo de fora fica de fora.
//
// Regras:
// - endereços só podem ser data:image/... ou imagens do próprio Caramujo (/i/...), em qualquer função que
//   carregue recurso: url(), src(), image(), image-set() e parecidas, escritas com ou sem escapes;
// - @import não entra;
// - nenhum "<" do autor chega cru ao HTML (vira o escape \3c, que vale igual dentro de textos e endereços);
// - no fim, o CSS pronto é conferido de novo, símbolo por símbolo. Se algo escapou das regras, nada entra.
//
// A limpeza roda ao salvar (para mostrar ao autor o que ficou de fora) e de novo ao montar cada página,
// o que cobre também o CSS guardado antes desta versão.

import parse, { type NoCss } from "css-tree/parser";
import generate from "css-tree/generator";
import walk, { type ItemDaLista, type Lista } from "css-tree/walker";
import { tokenize } from "css-tree/tokenizer";
import { ident, string as textoCss, url as enderecoCss } from "css-tree/utils";

export const LIMITE_CSS = 20_000;

// Tipos de símbolo do CSS Syntax Level 3, na numeração do css-tree.
const NOME = 1;
const FUNCAO = 2;
const ARROBA = 3;
const TEXTO = 5;
const TEXTO_QUEBRADO = 6;
const ENDERECO = 7;
const ENDERECO_QUEBRADO = 8;
const ESPACO = 13;
const ABRE_COLCHETE = 19;
const FECHA_COLCHETE = 20;
const ABRE_PARENTESE = 21;
const FECHA_PARENTESE = 22;
const ABRE_CHAVE = 23;
const FECHA_CHAVE = 24;
const COMENTARIO = 25;

const FECHAMENTO: Record<number, number> = {
  [FUNCAO]: FECHA_PARENTESE,
  [ABRE_PARENTESE]: FECHA_PARENTESE,
  [ABRE_COLCHETE]: FECHA_COLCHETE,
  [ABRE_CHAVE]: FECHA_CHAVE,
};

/** Funções que buscam um arquivo pelo endereço escrito dentro delas. */
function carregaRecurso(nome: string): boolean {
  return ["url", "src", "image"].includes(nome) || nome.endsWith("image-set") || nome.endsWith("cross-fade");
}

const IMAGEM_DO_CARAMUJO = /^\/i\/[A-Za-z0-9_\-/.]+$/;

/** Endereço aceito: imagem em data:, ou imagem guardada no Caramujo (relativa ou já com a origem principal). */
export function enderecoPermitido(valor: string, origemImagens = ""): boolean {
  const v = valor.trim();
  if (/^data:image\//i.test(v)) return true;
  const caminho = origemImagens && v.startsWith(`${origemImagens}/i/`) ? v.slice(origemImagens.length) : v;
  return IMAGEM_DO_CARAMUJO.test(caminho) && !caminho.includes("..");
}

interface Bloco {
  fecha: number;
  nome: string;
  recurso: boolean;
  unico: boolean; // url() e src() só podem ter um endereço entre aspas
  enderecos: number;
}

/**
 * Lê o CSS símbolo por símbolo e diz por que ele não pode entrar (ou null quando pode).
 * É a conferência final: não depende da árvore, só da forma como o navegador vai ler o texto.
 */
export function motivoDeBloqueio(css: string, origemImagens = ""): string | null {
  const pilha: Bloco[] = [];
  let motivo: string | null = null;
  const fecharUnico = (b: Bloco) => {
    if (b.unico && b.enderecos !== 1 && !motivo) motivo = `${b.nome}() sem endereço permitido`;
  };
  let nomeAnterior = ""; // nome logo antes, separado só por comentário: "url/**/(" não é função, mas não arriscamos
  tokenize(css, (tipo, inicio, fim) => {
    if (motivo) return;
    const trecho = css.slice(inicio, fim);
    const topo = pilha[pilha.length - 1];
    if (tipo === COMENTARIO) return;
    const anterior = nomeAnterior;
    nomeAnterior = tipo === NOME ? ident.decode(trecho).toLowerCase() : "";
    if (tipo === ABRE_PARENTESE && carregaRecurso(anterior)) {
      motivo = `${anterior} separado do parêntese`;
      return;
    }
    if (tipo === ESPACO) return;
    if (topo && tipo === topo.fecha) {
      pilha.pop();
      fecharUnico(topo);
      return;
    }
    if (topo?.unico && tipo !== TEXTO) {
      motivo = `${topo.nome}() com endereço fora das aspas ou com mais de um valor`;
      return;
    }
    switch (tipo) {
      case FUNCAO: {
        const nome = ident.decode(trecho.slice(0, -1)).toLowerCase();
        if (nome === "expression") motivo = "expression()";
        const recurso = carregaRecurso(nome);
        pilha.push({ fecha: FECHA_PARENTESE, nome, recurso, unico: nome === "url" || nome === "src", enderecos: 0 });
        return;
      }
      case ABRE_PARENTESE:
      case ABRE_COLCHETE:
      case ABRE_CHAVE:
        pilha.push({ fecha: FECHAMENTO[tipo] as number, nome: "", recurso: false, unico: false, enderecos: 0 });
        return;
      case ENDERECO:
        if (!enderecoPermitido(enderecoCss.decode(trecho), origemImagens)) motivo = "url() com endereço de fora";
        return;
      case ENDERECO_QUEBRADO:
        motivo = "url() malformado";
        return;
      case TEXTO:
      case TEXTO_QUEBRADO:
        if (pilha.some((b) => b.recurso)) {
          if (tipo === TEXTO_QUEBRADO || !enderecoPermitido(textoCss.decode(trecho), origemImagens)) {
            motivo = "endereço de fora";
            return;
          }
          if (topo?.unico) topo.enderecos++;
        }
        return;
      case ARROBA:
        if (ident.decode(trecho.slice(1)).toLowerCase() === "import") motivo = "@import";
        return;
    }
  });
  for (const b of pilha.reverse()) fecharUnico(b);
  return motivo;
}

export interface CssAnalisado {
  css: string;
  removidos: string[]; // trechos que ficaram de fora, para mostrar ao autor
}

const nomeDecodificado = (no: NoCss) => ident.decode(String(no.name ?? "")).toLowerCase();

function resumo(no: NoCss): string {
  let texto: string;
  try {
    texto = no.type === "Raw" ? String(no.value) : generate(no);
  } catch {
    texto = no.type;
  }
  texto = texto.replace(/\s+/g, " ").trim();
  return texto.length > 90 ? `${texto.slice(0, 87)}...` : texto;
}

/**
 * Analisa o CSS do autor e devolve a versão segura, pronta para ir dentro de <style>.
 * Com `origemImagens`, as imagens escritas como /i/... passam a apontar para o domínio principal,
 * onde as imagens dos blogs são servidas.
 */
export function analisarCssProprio(css: string, origemImagens = ""): CssAnalisado {
  const removidos: string[] = [];
  const entrada = css.slice(0, LIMITE_CSS);
  if (!entrada.trim()) return { css: "", removidos };
  let arvore: NoCss;
  try {
    arvore = parse(entrada, {
      parseValue: true,
      parseCustomProperty: true,
      parseAtrulePrelude: true,
      parseRulePrelude: true,
      onParseError: () => {},
    });
  } catch {
    return { css: "", removidos: ["o CSS todo (não foi possível ler)"] };
  }

  const tirar = (no: NoCss, item: ItemDaLista | null, lista: Lista | null, porque: string) => {
    removidos.push(`${resumo(no)} (${porque})`);
    if (item && lista) lista.remove(item);
    else if (no.type === "Raw") no.value = "";
    return walk.skip;
  };

  walk(arvore, function (no, item, lista) {
    switch (no.type) {
      case "Atrule": {
        if (nomeDecodificado(no) === "import") return tirar(no, item, lista, "@import");
        const motivo = no.prelude ? motivoDeBloqueio(generate(no.prelude as NoCss)) : null;
        return motivo ? tirar(no, item, lista, motivo) : undefined;
      }
      case "Rule": {
        const motivo = motivoDeBloqueio(generate(no.prelude as NoCss));
        return motivo ? tirar(no, item, lista, motivo) : undefined;
      }
      case "Declaration": {
        const motivo = motivoDeBloqueio(generate(no));
        return motivo ? tirar(no, item, lista, motivo) : walk.skip;
      }
      case "Raw": {
        const motivo = motivoDeBloqueio(String(no.value));
        return motivo ? tirar(no, item, lista, motivo) : undefined;
      }
    }
    return undefined;
  });

  if (origemImagens) {
    const naOrigem = (no: NoCss) => {
      if (typeof no.value === "string" && IMAGEM_DO_CARAMUJO.test(no.value)) no.value = origemImagens + no.value;
    };
    walk(arvore, function (no) {
      if (no.type === "Url") naOrigem(no);
      else if (no.type === "Function" && carregaRecurso(nomeDecodificado(no))) {
        walk(no, function (dentro) {
          if (dentro.type === "String") naOrigem(dentro);
        });
      }
    });
  }

  // Nenhum "<" chega cru ao HTML. Como escape (\3c), ele continua valendo dentro de textos e endereços;
  // fora deles (por exemplo, "<" numa consulta @media de intervalo) a regra deixa de valer, e só ela.
  const pronto = generate(arvore).replace(/</g, "\\3c ");
  const motivoFinal = motivoDeBloqueio(pronto, origemImagens);
  if (motivoFinal) return { css: "", removidos: [...removidos, `o CSS todo (${motivoFinal})`] };
  return { css: pronto, removidos };
}

/** Só o CSS seguro, para ir à página. */
export function limparCssProprio(css: string, origemImagens = ""): string {
  return analisarCssProprio(css, origemImagens).css;
}
