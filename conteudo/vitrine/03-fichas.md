titulo: A lista de textos em fichas
slug: lista-em-fichas
tipo: texto
data: 2026-12-13T15:30:00Z
etiquetas: css
---
Na página inicial, a lista de textos fica em `.livro`. Cada item virou uma ficha, como um folheto de cordel no varal:

```css
.livro {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
  gap: 2rem;
}
.livro li {
  display: block;
  margin: 0;
  padding: 1.2rem;
  color: #1c1916;
  background: #f4ecdc;
  border: 3px solid #1c1916;
  transform: rotate(-1deg);
}
.livro li::before { display: none; } /* tira a linha fina entre título e data */
.livro li:nth-child(even) { transform: rotate(1deg); }
.livro li:hover { transform: none; }
.livro time { display: block; color: #5d5344; }
```

O CSS próprio muda só a aparência. O texto, a ordem e o jeito de ler continuam os do Caramujo.
