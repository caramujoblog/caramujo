titulo: O cabeçalho com fio duplo
slug: cabecalho-com-fio-duplo
tipo: texto
data: 2026-12-13T15:20:00Z
etiquetas: css
---
O nome do blog, a apresentação e o menu ficam em `.timbre`. Aqui essa parte virou a fachada de uma casa, com parede verde, telhado e uma placa de fio duplo em volta do nome:

```css
.timbre {
  position: relative;
  margin-top: 4rem;
  padding: 2.5rem 1rem;
  text-align: center;
  color: #f4ecdc;
  background: #2c6c4e;
  border: 4px solid #1c1916;
}
.timbre::before {   /* telhado */
  content: "";
  position: absolute;
  left: -1rem;
  right: -1rem;
  bottom: 100%;
  height: 4rem;
  background: #1c1916;
  clip-path: polygon(7% 0, 93% 0, 100% 100%, 0 100%);
}
.timbre__nome {     /* placa */
  padding: .5em .8em;
  color: #1c1916;
  background: #f4ecdc;
  border: 6px double #1c1916;
}
.timbre p, .timbre nav a[href] { color: #f4ecdc; }
```

As telhas, as janelas e o sol são desenhos em SVG escritos dentro do próprio CSS, com `data:image/svg+xml`. O Caramujo não deixa o CSS buscar imagens em outros sites, e assim nada precisa vir de fora.
