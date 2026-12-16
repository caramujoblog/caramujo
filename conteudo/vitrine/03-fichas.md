titulo: A lista de textos em fichas
slug: lista-em-fichas
tipo: texto
data: 2026-12-13T15:30:00Z
etiquetas: css
---
Na página inicial, a lista de textos fica em `.livro`. Cada item virou uma ficha com uma borda colorida:

```css
.livro li {
  list-style: none;
  background: var(--papel-2);
  border-left: 4px solid var(--fita);
  border-radius: 0 6px 6px 0;
  padding: .6em .9em;
}
```

O CSS próprio muda só a aparência. O texto, a ordem e a leveza da página continuam os do Caramujo.
