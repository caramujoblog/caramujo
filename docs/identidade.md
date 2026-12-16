# Identidade do Caramujo

Proposta da Fase 3, de 12 de dezembro de 2026. O protótipo navegável está em `prototipo/` e pode ser aberto com o servidor de pré-visualização `caramujo-prototipo` (porta 8740). Nada aqui foi copiado de outra plataforma.

## Nome e marca

- **Nome:** Caramujo. Domínio previsto: `caramujo.blog`.
- **Animal:** o caramujo, que anda devagar, carrega a casa nas costas e deixa rastro por onde passa. A plataforma promete o mesmo para quem escreve: ritmo próprio, um lugar que é seu e textos que ficam.
- **Marca:** `@_/`, escrita com caracteres comuns da máquina de escrever. O arroba é a concha e aparece no vermelho da fita; o sublinhado é o corpo; a barra é a cabeça erguida. Ao lado do nome, em minúsculas: `caramujo @_/`. Foi escolhida entre seis variantes testadas em `prototipo/marca.html`.
- **Assinatura nos blogs:** "Escrito no Caramujo @_/", discreta, no rodapé. Removível no plano pago.

## Tipografia

- **Fonte única:** Courier Prime (licença SIL Open Font License 1.1, cópia em `prototipo/fontes/OFL.txt`). Foi desenhada para parecer máquina de escrever e ler bem em tela, com itálico e negrito verdadeiros.
- **Subconjunto:** só os caracteres do português, do inglês e a pontuação comum. Cada arquivo WOFF2 tem cerca de 18 a 21 KB.
- **Tamanho do texto:** 17 px no celular, até 19 px em tela grande, entrelinha 1,62, linha com no máximo 64 caracteres.
- **Títulos:** negrito, no mesmo tamanho aproximado do texto (o título do post é 1,45 vez maior). Na máquina de escrever não existem tamanhos de letra, então a hierarquia vem do negrito e do espaço.
- **Ênfase:** itálico de verdade. Links sublinhados, na cor do texto, como o sublinhado feito com a tecla de traço.

## Cores

Três cores por modo. O modo escuro entra sozinho quando o sistema do leitor pede.

| Papel | Claro | Escuro | Uso |
|---|---|---|---|
| Papel | `#fbfbf9` | `#141413` | fundo |
| Papel 2 | `#efeeeb` | `#22211f` | blocos de código, faixas da tabela, caixa de endereço |
| Tinta | `#1b1a18` | `#e6e6e3` | todo o texto corrido e os links |
| Tinta 2 | `#5b5750` | `#a3a29e` | datas, notas, rodapé |
| Fita | `#b3261e` | `#f07a70` | a concha da marca, links ao passar o mouse, foco do teclado |

O vermelho e o preto lembram a fita bicolor das máquinas de escrever. O vermelho aparece pouco, de propósito.

## Composição do tema padrão ("Datilografado")

- Coluna única, centralizada, com margens iguais.
- **Timbre:** no alto, o nome do blog em negrito e, embaixo, os links de navegação em minúsculas, como o cabeçalho de uma carta.
- **Índice de textos:** data à esquerda e título à direita, alinhados como um livro-caixa. No celular a data fica em cima do título.
- **Quebra de seção:** três asteriscos centralizados (`*   *   *`), como nos manuscritos datilografados, no lugar de linhas finas.
- **Citações:** recuo de quatro caracteres e itálico, sem barra lateral.
- **Notas de rodapé, Estante, campo de Cartas e botão de sublinhar** fazem parte do tema.
- Nenhum script na página do blog. Datas formatadas no servidor.

## Vocabulário próprio

| Nome | O que é | No lugar de |
|---|---|---|
| **Varal** | Página de descoberta com textos escolhidos à mão toda semana, inspirada no cordel pendurado no barbante | "Discover" e "Trending" |
| **Estante** | Lista de blogs que cada autor recomenda, no rodapé do blog | sem equivalente |
| **Sublinhar** | Sinal de leitura; só o autor vê a contagem | curtidas e votos |
| **Cartas** | Envio automático de cada texto novo por e-mail aos assinantes | captura de e-mails sem envio |
| **Casa própria** | O plano pago (domínio próprio, Cartas, dez blogs, mais espaço) | "Upgraded" |

Em inglês: Varal fica como nome próprio, com a explicação "the line"; Estante vira "Shelf"; Sublinhar vira "Underline"; Cartas vira "Letters"; Casa própria vira "Own house" (a definir com quem revisar o inglês).

## Textos do site

Os textos da página inicial, dos planos, da ajuda e do Varal estão no protótipo. Foram escritos e revisados com a skill humanizer: sem travessões, sem frases do tipo "não é X, é Y", com poucos dois-pontos e sem jargão de marketing.

Também ficam proibidas as fórmulas de propaganda gerada por IA que já saturaram o mercado:

- **"Você faz X e Y acontece"**: duas orações coordenadas pelo "e", em que a segunda é a consequência da primeira, dirigidas ao leitor em segunda pessoa. Quando termina em "assim" ou "isto", ainda aponta para a demonstração que vem depois (catáfora). Exemplo retirado: "Você escreve em Markdown e o texto sai assim". Variantes: "Você escreve, a gente cuida do resto", "Quando você publica, o texto segue…".
- **Título com aposto explicativo poético**: "O Varal, onde os textos ficam pendurados". O título nomeia; a explicação vai no parágrafo.
- **Abertura em forma de máxima**: "Plataformas acabam, e quem escreve sabe disso."
- **Pergunta encenada seguida de resposta**: "Gostou? Sublinhe este texto."

Frases principais:

- Título da página inicial: "Um blog para escrever sem pressa".
- Apoio: "O Caramujo hospeda blogs de texto. As páginas abrem rápido até em conexão ruim, não mostram anúncios e ninguém fica rastreando quem lê. Criar o seu é grátis e leva um minuto."
- Compromisso de saída: exportação completa a qualquer momento, endereços estáveis e aviso de seis meses, com os blogs no ar só para leitura, se o serviço encerrar.

## Peso das páginas (protótipo)

| Arquivo | Tamanho | Comprimido (gzip) |
|---|---|---|
| Página inicial de um blog | 3,3 KB | 1,5 KB |
| Página de um texto | 3,4 KB | 1,7 KB |
| CSS do tema | 5,8 KB | 2,1 KB |
| Fonte regular (WOFF2) | 18 KB | já comprimida |

Na implementação, o CSS irá embutido no HTML. Sem contar a fonte, uma página de blog fica em torno de 3,5 KB transferidos. A fonte é o custo extra: na primeira visita, o leitor baixa a regular (18 KB) e, se o texto tiver itálico ou negrito, mais 19 a 21 KB por variação. Como as fontes saem de um único endereço do Caramujo, o navegador guarda e não baixa de novo em outros blogs. Proponho também uma opção "fonte do sistema" no painel, para quem quiser zero fonte baixada.

## Testes de leitura no celular

- Conferido no navegador em 375 px (perfil de celular), 768 px e 1440 px, modos claro e escuro.
- Nenhuma página rola para o lado; a tabela de planos cabe em 375 px.
- O título da página inicial ocupa duas linhas no celular e no tablet (corrigido depois da primeira medição, que deu três).
- O campo de endereço da página inicial funciona no celular: "Márta Lins" vira `marta-lins.caramujo.blog` enquanto se digita.
- Texto corrido com 17 px e entrelinha 1,62 no celular; contraste da tinta sobre o papel de 16,8:1 no modo claro e 14,7:1 no escuro; datas e notas (tinta 2) ficam em 6,9:1 e 7,2:1, acima do mínimo de 4,5:1 das normas de acessibilidade.

## Onde o protótipo se afasta da skill de design

A skill usada (design-taste-frontend) proíbe fonte monoespaçada fora de código e pede fotografias e animações em toda página. Seguimos o pedido do projeto, que exige letra de máquina de escrever, visual sóbrio e páginas leves. Das regras da skill ficaram: nenhum gradiente, nenhuma sombra, nenhum card, nenhum rótulo em caixa alta espaçada, margens iguais, títulos com no máximo duas linhas e conferência real em três larguras.

## Pendências para confirmar

- **Preços:** R$ 12 por mês ou R$ 96 por ano, e US$ 5 ou US$ 40 fora do Brasil, são proposta. A decisão é da Fase 6.
- **Limites dos planos:** 50 MB e 5 GB de imagens, 2.000 assinantes nas Cartas e até dez blogs são proposta, ligada ao custo de hospedagem e e-mail, a revisar na Fase 4.
- **Nota fiscal:** a página de planos promete nota em cada cobrança. Depende do provedor de pagamento e da forma jurídica (MEI ou empresa), a ver na Fase 6.
- **Prazo de seis meses** no compromisso de saída: proposta, ajustável.
- **Versão em inglês:** a estrutura está pronta (links `/en/`), os textos em inglês ainda não foram escritos.
- **Conteúdo de exemplo:** o "Caderno da Marta", a autora Marta Lins e os blogs do Varal e da Estante são fictícios, criados só para mostrar o tema cheio.
