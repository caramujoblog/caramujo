titulo: Temas e CSS próprio
slug: temas-e-css-proprio
tipo: texto
data: 2026-12-13T14:00:00Z
etiquetas: como usar
---
Todo blog escolhe entre sete temas: Folha, que é o padrão, Datilografado, Carbono, Mimeógrafo, Caderno, Livro e Máquina antiga. Caderno, Livro e Máquina antiga eram da [Concha](https://caramujo.blog/planos/) e passaram a valer para todos. A troca fica em Ajustes, na Escrivaninha.

Todo blog também tem, de graça, o campo de CSS próprio, que muda as cores, a letra e o desenho do blog. Só o rodapé com "Escrito no Caramujo" e "Denunciar este blog" continua igual. O campo está na mesma página de Ajustes. Embaixo dele, o "Modelo para começar" traz as cores do seu tema e o nome de cada parte da página. Um exemplo que troca as cores e a letra do blog:

```css
:root {
  --papel: #f4efe4;
  --tinta: #2b2a27;
  --fita: #8a3b12;
  --fonte: Georgia, serif;
}
.timbre { border-bottom: 1px solid var(--fita); }
```

Para proteger quem lê, o CSS não carrega nada de outros sites. Imagens de fundo só podem vir do próprio blog. Se alguma linha não valer, Ajustes mostra o que ficou de fora.

Para usar o modelo, copie o texto para o campo, troque os valores que quiser e salve. Para voltar atrás, apague o campo e salve de novo.

Para ver um blog inteiro com CSS próprio, visite a [Vitrine do Caramujo](https://vitrine.caramujo.blog/).
