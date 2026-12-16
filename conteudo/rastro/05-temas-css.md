titulo: Temas e CSS próprio
slug: temas-e-css-proprio
tipo: texto
data: 2026-12-13T14:00:00Z
etiquetas: concha, como usar
---
Todo blog escolhe entre três temas: Datilografado, Carbono e Mimeógrafo. A Concha acrescenta Caderno, Livro e Máquina antiga. A troca fica em Ajustes, na Escrivaninha.

Com a Concha, o campo de CSS próprio muda qualquer parte da aparência. Embaixo dele, o "Modelo para começar" traz as cores do seu tema e o nome de cada parte da página. Um exemplo que troca as cores e a letra do blog:

```css
:root {
  --papel: #f4efe4;
  --tinta: #2b2a27;
  --fita: #8a3b12;
  --fonte: Georgia, serif;
}
.timbre { border-bottom: 1px solid var(--fita); }
```

Para proteger quem lê, o CSS não carrega nada de outros sites. Imagens de fundo só podem vir do próprio blog.

Para ver um blog inteiro com CSS próprio, visite a [Vitrine do Caramujo](https://vitrine.caramujo.blog/).
