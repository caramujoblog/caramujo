// Crédito à inspiração do Caramujo. É o único arquivo do código que pode citar o outro projeto pelo nome
// (a conferência de originalidade aceita a menção só aqui); a outra menção é a do README.

export function creditoDaInspiracao(idioma: "pt-BR" | "en"): string {
  return idioma === "en"
    ? 'Caramujo was inspired by <a rel="external" href="https://bearblog.dev" hreflang="en">Bear Blog</a>, by Herman Martinus, which showed that a small place built to last still fits on the internet. Caramujo follows that inspiration with its own code, design and writing, starting from Portuguese.'
    : 'O <a rel="external" href="https://bearblog.dev" hreflang="en">Bear Blog</a>, de Herman Martinus, mostrou que um lugar pequeno e feito para durar ainda cabe na internet. O Caramujo segue essa inspiração com código, desenho e textos próprios, a partir do português.';
}
