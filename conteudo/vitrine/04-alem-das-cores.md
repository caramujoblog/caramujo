titulo: Além das cores: desenhos, molduras e movimento
slug: alem-das-cores
tipo: texto
data: 2026-12-26T13:18:00Z
etiquetas: css
---
Os outros textos daqui mostram o começo: trocar as cores, pintar o cabeçalho, pôr a lista em fichas. Este reúne os recursos mais elaborados que a casa usa, cada um com um trecho curto para copiar. Tudo funciona no campo de CSS próprio, em Ajustes, em qualquer plano.

Antes de mexer, guarde uma cópia do CSS que já está no campo. Se algo sair errado, cole a cópia de volta, ou apague o campo e salve para voltar ao tema.

## Variáveis suas

Além das variáveis do tema, como `--papel`, `--tinta` e `--fita`, você pode criar as suas. Uma variável guarda um valor que se repete, e uma regra pode trocar só ela:

```css
:root {
  --barro: #b62a1f;
  --verde: #2c6c4e;
}
.livro li {
  --capa: var(--barro);
  --giro: -1.2deg;
  rotate: var(--giro);
  transition: rotate .35s;
}
.livro li:nth-child(even) {
  --capa: var(--verde);
  --giro: 1deg;
}
.livro li:hover { --giro: 0deg; }
```

Cada ficha da lista lê `--capa` e `--giro`. As fichas pares só trocam esses dois valores, e quem passa o mouse por cima endireita a ficha.

## Desenhos dentro do próprio CSS

O CSS próprio não busca nada fora do Caramujo. Para ter um desenho, escreva o SVG dentro do CSS, como um endereço que começa com `data:image/svg+xml`:

```css
.folha { position: relative; }
.folha::before {
  content: "";
  position: absolute;
  top: .6rem;
  right: 1rem;
  width: 6rem;
  aspect-ratio: 1;
  background: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><circle cx='5' cy='5' r='4' fill='%23e3c98a'/></svg>") center / contain no-repeat;
}
```

Três cuidados. O endereço vai entre aspas duplas, e o SVG usa aspas simples por dentro. O `#` das cores vira `%23`. E o `<svg>` precisa do `xmlns`, senão o navegador não desenha nada.

As imagens que você enviou ao blog também servem, com o endereço delas: `url(/i/nome-da-imagem.jpg)`.

## Um desenho, várias cores

Com `mask`, o SVG vira só um molde, e a cor vem do fundo do elemento. Assim o mesmo desenho sai de uma cor em cada ficha:

```css
.livro a::before {
  content: "";
  display: block;
  height: 8rem;
  margin-bottom: 1rem;
  background: var(--capa, var(--fita));
  --desenho: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><path d='M1 9 5 1 9 9z'/></svg>");
  -webkit-mask: var(--desenho) center / contain no-repeat;
  mask: var(--desenho) center / contain no-repeat;
}
```

A cor escrita no SVG não importa aqui: o que aparece é `--capa`, que muda de ficha para ficha. A linha com `-webkit-mask` atende navegadores um pouco mais antigos. Os folhetos da página inicial desta casa são feitos assim, com três desenhos que se alternam.

## Moldura desenhada à mão

A borda torta das fichas e das citações vem de um SVG. A propriedade `border-image` corta o desenho em nove pedaços, deixa os cantos no lugar e estica os lados em volta da caixa:

```css
blockquote {
  padding: 1rem 1.3rem;
  border: .7rem solid;
  border-image: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 36'><path fill='%231c1916' fill-rule='evenodd' d='M1 1l17 .6 17-.6-.5 17 .5 17-17-.5-17 .5.4-17zM7 7v22h22V7z'/></svg>") 7 / .7rem / 0 stretch;
  background: #e3c98a padding-box;
}
```

O `7` diz quanto do desenho é borda, em unidades do SVG. O `.7rem` é a largura da borda na página. O `padding-box` faz o fundo parar onde a moldura começa.

## Uma regra só para quem abre um texto

O seletor `:has()` muda uma parte conforme o que existe na página. Só a página de um texto tem `article`, e é assim que a casa fica mais baixa quando alguém abre um:

```css
.folha:has(article) .timbre { padding: 2.9rem 1rem 2.7rem; }
.folha:has(article) .timbre__apresentacao { display: none; }
```

Do mesmo jeito dá para mudar a página de busca, as páginas fixas ou a lista de uma etiqueta, olhando o que cada uma tem de próprio.

## Modo escuro que troca o desenho

No modo escuro dá para trocar desenhos, além das cores. Aqui o sol some, e uma sombra interna deslocada para o lado desenha a lua:

```css
@media (prefers-color-scheme: dark) {
  .folha::before {
    width: 5rem;
    background: none;
    border-radius: 50%;
    box-shadow: inset -1.5rem .3rem 0 #f0e7d5;
  }
}
```

O blog segue o modo do aparelho de quem lê. Quem usa o celular no modo escuro vê a casa de noite.

## Movimento conforme a leitura, sem script

O caramujo do rodapé anda enquanto a página desce. A animação usa a rolagem como relógio, com `animation-timeline`:

```css
body::after {
  content: "";
  position: fixed;
  z-index: 2;
  left: 0;
  bottom: .2rem;
  width: 2.5rem;
  aspect-ratio: 1;
  pointer-events: none;
  background: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><circle cx='5' cy='5' r='5' fill='%23b62a1f'/></svg>") center / contain no-repeat;
}
@supports (animation-timeline: scroll()) {
  @media (prefers-reduced-motion: no-preference) {
    body::after {
      animation: passo linear both;
      animation-timeline: scroll(root);
    }
  }
}
@keyframes passo { to { left: calc(100% - 2.5rem); } }
```

Troque o círculo pelo seu desenho. O `@supports` liga a animação só nos navegadores que já têm o recurso; nos outros, o desenho fica parado no canto. O `prefers-reduced-motion` respeita quem pediu menos movimento ao sistema. E o `pointer-events: none` deixa clicar nos links que ficam por baixo. Mantenha o enfeite pequeno, para não cobrir o rodapé.

## Tamanhos que acompanham a tela

A função `clamp()` deixa um tamanho crescer com a tela, entre um mínimo e um máximo. O nome do blog, aqui, vai de 1,7 a 2,7 rem:

```css
.timbre__nome {
  font-size: clamp(1.7rem, 1.1rem + 2.6vw, 2.7rem);
  text-wrap: balance;
}
.livro {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
  gap: 3rem 1.8rem;
}
```

Na lista, cabem tantas colunas de 15 rem quanto a tela permitir. O `min(100%, 15rem)` impede que uma ficha passe da largura de um celular estreito. O `text-wrap: balance` divide o título em linhas de tamanho parecido.

## Celular e papel

Para o que a grade e o `clamp()` não resolvem, use consultas de tamanho. A de impressão tira os enfeites de quem imprime um texto:

```css
@media (max-width: 34rem) {
  .timbre { padding: 2.8rem .6rem 3.2rem; }
  body::after { width: 1.8rem; }
}
@media print {
  .timbre { color: #000; background: none; }
  .folha::before, body::after { display: none; }
}
```

## Letras

O CSS próprio usa as letras instaladas no aparelho de quem lê. Escreva uma lista, da preferida para a mais comum, e o navegador fica com a primeira que encontrar:

```css
:root {
  --fonte: Georgia, "Times New Roman", serif;
  --titulo: Rockwell, "Roboto Slab", "Bookman Old Style", Georgia, serif;
}
main h1, .timbre__nome { font-family: var(--titulo); font-weight: 800; }
```

Arquivos de fonte vindos de outros sites não entram, pela mesma regra que vale para as imagens.

## Quem lê com o teclado

Quando você troca as cores do menu, confira o contorno que aparece ao navegar com a tecla Tab. Sobre a parede verde, o contorno escuro do tema sumiria, e a casa usa a cor da cal:

```css
.timbre a:focus-visible { outline-color: #f4ecdc; }
```

Vale também conferir o contraste entre o texto e o fundo, nos dois modos.

## O que fica de fora

- Nada vem de outros sites. O `@import` não entra, e `url()` só aceita `data:image` ou imagens enviadas ao Caramujo.
- O campo guarda até 20 mil caracteres. O CSS desta casa inteira tem cerca de 17 mil, com todos os desenhos.
- O rodapé com "Escrito no Caramujo" e "Denunciar este blog" continua visível.
- Ao salvar, Ajustes mostra as linhas que ficaram de fora e o motivo.

O CSS completo desta casa fica no código-fonte de qualquer página daqui (no computador, Ctrl+U), dentro do bloco `<style>`, depois do tema.
