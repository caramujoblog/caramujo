titulo: Cores e letra em seis linhas
slug: cores-e-letra
tipo: texto
data: 2026-12-13T15:10:00Z
etiquetas: css
---
O tema do Caramujo guarda as cores e a letra em variáveis. Trocar os valores muda o blog inteiro de uma vez:

```css
:root {
  --papel: #f3ecdf;  /* fundo */
  --tinta: #2d2a24;  /* texto */
  --fita: #2f6b4f;   /* links e destaques */
  --fonte: Georgia, "Times New Roman", serif;
}
```

Para o modo escuro, o mesmo bloco vai dentro de `@media (prefers-color-scheme: dark)`, com cores escuras.

> O "Modelo para começar", embaixo do campo de CSS, já traz essas variáveis com as cores do seu tema.
