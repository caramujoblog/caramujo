// Textos da interface em português e inglês.
// Regra de escrita: frases diretas, sem fórmulas de propaganda (ver docs/identidade.md).

import type { Idioma } from "./tipos";

const pt = {
  blog: {
    inicio: "início",
    rss: "rss",
    buscar: "buscar",
    buscarRotulo: "Buscar neste blog",
    resultadosPara: "Textos com",
    nadaEncontrado: "Nenhum texto encontrado.",
    semTextos: "O primeiro texto está a caminho.",
    receber: "receber",
    verTodos: (n: number) => `Ver todos os ${n} textos`,
    todosTitulo: "Todos os textos",
    verMaisResultados: "Ver mais",
    resultadosLimite: (n: number, total: number) => `Mostrando ${n} de ${total} textos encontrados.`,
    arquivadoEm: "Arquivado em",
    arquivos: "Arquivos",
    semEtiqueta: "Sem etiqueta",
    anterior: "texto anterior",
    proximo: "próximo texto",
    sublinharNota: "Sublinhe este texto se ele valeu a leitura. Só quem escreveu vê quantas pessoas sublinharam.",
    sublinhar: "Sublinhar",
    sublinhado: "Sublinhado. Obrigado pela leitura.",
    cartasTitulo: "Receber por e-mail",
    cartasNota: "Cada texto novo chega na sua caixa de entrada. Dá para cancelar com um clique.",
    seuEmail: "Seu e-mail",
    assinar: "Assinar",
    cartasPendente: "Quase lá. Enviamos um e-mail para confirmar a assinatura.",
    cartasConfirmada: "Assinatura confirmada. Os próximos textos chegam por e-mail.",
    cartasCancelada: "Assinatura cancelada. Você não vai mais receber e-mails deste blog.",
    cartasInvalido: "Esse link não vale mais.",
    estante: "Estante",
    estanteNota: "Blogs que leio e recomendo.",
    apoio: "Apoie quem escreve",
    apoioPix: "Chave Pix",
    apoioLink: "Outras formas de apoiar",
    escritoNo: "Escrito no",
    naoEncontrado: "Página não encontrada",
    naoEncontradoTexto: "Este endereço não existe neste blog.",
    voltarInicio: "Voltar para o início",
    navegacao: "Seções do blog",
  },
};

type Dicionario = typeof pt;

const en: Dicionario = {
  blog: {
    inicio: "home",
    rss: "rss",
    buscar: "search",
    buscarRotulo: "Search this blog",
    resultadosPara: "Posts containing",
    nadaEncontrado: "No posts found.",
    semTextos: "The first post is on its way.",
    receber: "subscribe",
    verTodos: (n: number) => `See all ${n} posts`,
    todosTitulo: "All posts",
    verMaisResultados: "See more",
    resultadosLimite: (n: number, total: number) => `Showing ${n} of ${total} posts found.`,
    arquivadoEm: "Filed under",
    arquivos: "Archives",
    semEtiqueta: "Untagged",
    anterior: "previous post",
    proximo: "next post",
    sublinharNota: "Underline this post if it was worth reading. Only the writer sees how many people underlined it.",
    sublinhar: "Underline",
    sublinhado: "Underlined. Thanks for reading.",
    cartasTitulo: "Get new posts by email",
    cartasNota: "Each new post arrives in your inbox. Unsubscribe with one click.",
    seuEmail: "Your email",
    assinar: "Subscribe",
    cartasPendente: "Almost there. We sent you an email to confirm.",
    cartasConfirmada: "Subscription confirmed. New posts will arrive by email.",
    cartasCancelada: "Unsubscribed. You will no longer receive emails from this blog.",
    cartasInvalido: "This link is no longer valid.",
    estante: "Shelf",
    estanteNota: "Blogs I read and recommend.",
    apoio: "Support the writer",
    apoioPix: "Pix key",
    apoioLink: "Other ways to support",
    escritoNo: "Written on",
    naoEncontrado: "Page not found",
    naoEncontradoTexto: "This address does not exist on this blog.",
    voltarInicio: "Back to the home page",
    navegacao: "Blog sections",
  },
};

const DICIONARIOS: Record<Idioma, Dicionario> = { "pt-BR": pt, en };

export function textos(idioma: Idioma): Dicionario {
  return DICIONARIOS[idioma] ?? pt;
}

export function idiomaValido(valor: string | null | undefined): Idioma {
  return valor === "en" ? "en" : "pt-BR";
}
