titulo: O cabeçalho com fio duplo
slug: cabecalho-com-fio-duplo
tipo: texto
data: 2026-12-13T15:20:00Z
etiquetas: css
---
O nome do blog, a apresentação e o menu ficam em `.timbre`. Aqui eles foram centralizados entre dois fios:

```css
.timbre {
  text-align: center;
  border-top: 3px double var(--fita);
  border-bottom: 3px double var(--fita);
  padding: 1.2em 0;
}
.timbre__nome { font-size: 2rem; }
```

Usar `var(--fita)` no lugar de uma cor fixa faz o fio acompanhar o modo claro e o escuro.
