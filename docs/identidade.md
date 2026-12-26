# Identidade do Caramujo

Proposta da Fase 3, de 12 de dezembro de 2026, revista com o visual novo de dezembro de 2026 (modelo em `prototipo/novo-visual/`). Nada aqui foi copiado de outra plataforma.

## Nome e marca

- **Nome:** Caramujo. Domínio previsto: `caramujo.blog`.
- **Animal:** o caramujo, que anda devagar, carrega a casa nas costas e deixa rastro por onde passa. A plataforma promete o mesmo para quem escreve: ritmo próprio, um lugar que é seu e textos que ficam.
- **Marca:** `@_/`. O arroba é a concha, no vermelho da fita; o traço é o corpo; a barra é a cabeça erguida. Ao lado do nome, em minúsculas: `caramujo @_/`. Desde dezembro de 2026 a marca é desenhada em SVG (`prototipo/novo-visual/`): `marca-fina.svg` no alto das páginas, `marca-media.svg` nos rodapés e no selo dos blogs, `favicon.svg` na aba. Vai embutida no HTML, com `aria-hidden`, sempre do mesmo tamanho; no selo dos blogs também vai embutida, para seguir o claro e o escuro da página em qualquer navegador.
- **Cores da marca:** o `@` vai sempre na cor da fita e o traço `_/` na cor do texto daquele fundo (tinta escura no papel claro, tinta clara no papel escuro), em qualquer página: cabeçalho e rodapé do site, Escrivaninha e o selo dos blogs. No selo, a marca vai embutida no HTML e usa a fita e a tinta da própria página, no claro e no escuro (SVG dentro de `<img>` não segue o modo escuro no Safari); se um dia a marca for sobre um fundo na cor da fita, o `@` e o traço vão em branco.
- **Assinatura nos blogs:** "Escrito no Caramujo" seguido da marca, discreta, no rodapé, com "Denunciar este blog" do outro lado. Removível no plano pago.

## Tipografia

- **Letra do tema padrão:** Aleo (SIL Open Font License 1.1, cópia em `public/fontes/OFL-aleo.txt`), uma serifa quadrada de traço leve. Quatro arquivos: 300 para títulos, 400 para o texto, 400 itálico e 700, que só serve para o negrito escrito nos textos. Na lista de textos o navegador baixa no máximo duas fontes.
- **Peso dos títulos:** 300 na Aleo. Nos temas em Courier, que não têm peso leve, 400. A variável `--peso-titulo` decide. Nada de negrito em menu, rótulo, título ou botão.
- **Tamanho do texto:** 17 px no celular, até 19 px em tela grande, entrelinha 1,65, coluna de 640 px de texto.
- **Ênfase:** itálico de verdade. Links na cor da fita, sem sublinhado; o sublinhado aparece ao passar o mouse.
- **Outros temas:** Datilografado, Carbono, Mimeógrafo e Caderno seguem em Courier Prime; Livro em Libre Baskerville; Máquina antiga em Special Elite.

## Cores do tema padrão (Folha)

O modo escuro entra sozinho quando o sistema do leitor pede.

| Papel | Claro | Escuro | Uso |
|---|---|---|---|
| Papel | `#fcfcfb` | `#151413` | fundo |
| Papel 2 | `#f1f0ec` | `#22211f` | blocos de código, pré-visualização |
| Tinta | `#25231f` | `#e8e6e1` | texto corrido |
| Tinta 2 | `#6a665f` | `#a5a199` | datas, notas, rodapé, página atual no menu |
| Fita | `#b3261e` | `#f07a70` | links, menu, botões, a concha da marca, foco do teclado |
| Lido | `#7c5752` | `#c39f99` | título de texto já lido na lista |
| Linha | `#d9d6cf` | `#3b3936` | fios finos: o rastro da lista, divisões |

Todos os pares de texto e fundo passam de 4,5 para 1.

## Composição dos blogs

- Coluna única, centralizada, com margens iguais.
- **Timbre:** o nome do blog em traço leve, a apresentação embaixo e o menu (início, páginas fixas, buscar, receber quando há Cartas, rss) no alto, no computador e no celular. Página atual em cinza; as outras na cor da fita.
- **Lista de textos:** uma lista só, sem agrupar por ano, como o sumário de um livro: título à esquerda, uma linha fina no meio (o rastro) e a data completa à direita (`21 dez 2026`). No celular, sem linha, com a data embaixo do título. Sem data à esquerda e sem busca entre o menu e a lista. Até 50 textos na página inicial; o resto em `/todos/`.
- **Busca:** só na página `/busca/`, num campo em forma de caramujo (concha, corpo e cabeça), com os resultados na mesma lista.
- **Sublinhar, textos vizinhos, Cartas, Estante e apoio:** discretos, com botões em texto simples na cor da fita.
- Nenhum script na página do blog. Datas formatadas no servidor.

## Composição do site

- **Página inicial:** cabe numa tela. O título, uma frase e o campo do endereço em forma de caramujo; os links ficam no rodapé.
- **Outras páginas:** o menu (O que é, Blogs, Varal, Planos, Ajuda) no alto, com Entrar ou Escrivaninha à direita, e o rodapé com Código aberto, o outro idioma, Termos, Privacidade e Dados do vendedor.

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
- Compromisso com quem escreve: exportação completa a qualquer momento, em qualquer plano, e endereços estáveis.

## Peso das páginas (protótipo)

| Arquivo | Tamanho | Comprimido (gzip) |
|---|---|---|
| Página inicial de um blog | 3,3 KB | 1,5 KB |
| Página de um texto | 3,4 KB | 1,7 KB |
| CSS do tema | 5,8 KB | 2,1 KB |
| Fonte regular (WOFF2) | 18 KB | já comprimida |

Na implementação, o CSS irá embutido no HTML. Sem contar a fonte, uma página de blog fica em torno de 3,5 KB transferidos. A fonte é o custo extra: na primeira visita, o leitor baixa a regular (18 KB) e, se o texto tiver itálico ou negrito, mais 19 a 21 KB por variação. Como as fontes saem de um único endereço do Caramujo, o navegador guarda e não baixa de novo em outros blogs. Proponho também uma opção "fonte do sistema" no painel, para quem quiser zero fonte baixada.

## Testes de leitura no celular

- O teste `npm run e2e` abre todas as páginas, a Escrivaninha inclusive, em 320 e 390 px e reprova qualquer uma que role para o lado.
- Capturas em 390 e 1280 px, claro e escuro, a cada mudança de visual.
- Texto corrido com 17 px e entrelinha 1,65 no celular. Contraste da tinta sobre o papel: 15,3:1 no claro e 14,8:1 no escuro; datas e notas (tinta 2) ficam em 5,6:1 e 7,1:1; links (fita) em 6,4:1 e 6,8:1, todos acima do mínimo de 4,5:1.
- A página de um blog pesa menos de 4 KB comprimida, fora as fontes, e não passa de 15 KB sem compressão.

## Onde o visual se afasta da skill de design

A skill usada (design-taste-frontend) pede fotografias e animações em toda página. Seguimos o pedido do projeto: visual sóbrio, páginas leves e nenhum script nos blogs. Das regras da skill ficaram: nenhum gradiente, nenhuma sombra, nenhum card, nenhum rótulo em caixa alta espaçada, margens iguais, títulos com no máximo duas linhas e conferência real em várias larguras. A letra de máquina de escrever continua nos temas Datilografado, Carbono, Mimeógrafo, Caderno e Máquina antiga.

## Pendências para confirmar

- **Preços:** R$ 12 por mês ou R$ 96 por ano, e US$ 5 ou US$ 40 fora do Brasil, são proposta. A decisão é da Fase 6.
- **Limites dos planos:** 50 MB e 5 GB de imagens, 2.000 assinantes nas Cartas e até dez blogs são proposta, ligada ao custo de hospedagem e e-mail, a revisar na Fase 4.
- **Nota fiscal:** a página de planos promete nota em cada cobrança. Depende do provedor de pagamento e da forma jurídica (MEI ou empresa), a ver na Fase 6.
- **Versão em inglês:** a estrutura está pronta (links `/en/`), os textos em inglês ainda não foram escritos.
- **Conteúdo de exemplo:** o "Caderno da Marta", a autora Marta Lins e os blogs do Varal e da Estante são fictícios, criados só para mostrar o tema cheio.
