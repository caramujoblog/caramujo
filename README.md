# Caramujo `@_/`

Plataforma de blogs de texto, leves e sem rastreadores. Qualquer pessoa cria uma conta e publica num endereço próprio, como `marta.caramujo.blog`. A página padrão é uma folha clara, com a lista de textos como o sumário de um livro.

## Visão do produto

- **Para quem:** gente que escreve e quer um lugar calmo, sem algoritmo e sem rede social. Interface em português e inglês, com lançamento e cobrança começando no Brasil.
- **O que tem:**
  - cadastro;
  - blog com subdomínio;
  - editor em Markdown com pré-visualização ao lado;
  - páginas fixas;
  - RSS e Atom;
  - estatísticas sem cookie;
  - **Varal** (descoberta com curadoria humana semanal);
  - **Estante** (blogs que o autor recomenda);
  - **Sublinhar** (sinal de leitura que só o autor vê);
  - sete temas e CSS próprio, que muda a aparência do blog sem tocar no rodapé com "Escrito no Caramujo" e "Denunciar este blog";
  - exportação completa em Markdown.
- **Plano Concha (pago):** domínio próprio com HTTPS, **Cartas** (cada texto novo vai por e-mail aos assinantes), até dez blogs, 5 GB de imagens, PDF e áudio MP3 nos textos, estatísticas sem limite de tempo e a opção de tirar a assinatura do rodapé.
- **Princípios:** páginas públicas sem nenhum JavaScript, no máximo duas fontes por página (a Aleo, no tema padrão), CSS embutido, nada de rastreador, exportação completa a qualquer momento.

O Caramujo foi inspirado no [Bear Blog](https://bearblog.dev), de Herman Martinus. O código daqui é próprio, escrito do zero.

A identidade visual e as regras de escrita estão em [docs/identidade.md](docs/identidade.md). Do que o Caramujo depende, e como mudar de hospedagem, em [docs/como-durar.md](docs/como-durar.md).

## Stack

| Peça | Serviço |
|---|---|
| Aplicação | Cloudflare Workers + [Hono](https://hono.dev) (TypeScript) |
| Banco | Cloudflare D1 (SQLite gerenciado; o Time Travel volta o banco a qualquer minuto dos últimos 7 dias no plano grátis, 30 no pago) |
| Imagens | Cloudflare Workers KV (o R2 entra no lugar quando estiver ligado) |
| Domínio próprio | Cloudflare for SaaS (certificados automáticos) |
| E-mail | Resend, atrás da interface `src/lib/correio.ts` |
| Fila das Cartas | Cloudflare Queues |
| Testes | Vitest dentro do runtime dos Workers (`@cloudflare/vitest-plugin`) |

Não há servidor para manter: o código roda na rede da Cloudflare.

## Custos

Hoje o Caramujo roda no plano gratuito da Cloudflare Workers (D1, KV, Queues e Cron), com e-mail pelo Resend e pagamentos pela Stripe (taxa por cobrança). O custo fixo é o domínio. Quando o uso passar dos limites gratuitos, o plano pago da Cloudflare custa US$ 5 por mês; domínios próprios dos autores saem grátis até 100 e depois US$ 0,10 por domínio por mês.

## Como rodar no seu computador

Os comandos abaixo são para o terminal do Linux Mint, dentro da pasta do projeto.

1. Instale as dependências (só na primeira vez):
   ```bash
   npm ci
   ```
2. Crie o arquivo de segredos locais a partir do exemplo (só na primeira vez):
   ```bash
   cp .dev.vars.example .dev.vars
   ```
3. Prepare o banco local:
   ```bash
   npm run db:local
   ```
4. Ligue o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
5. Abra no navegador `http://caramujo.localhost:8787`. Os blogs ficam em endereços como `http://seunome.caramujo.localhost:8787`.

Em ambiente local, os e-mails não são enviados: eles ficam gravados na tabela `correio_simulado`. O pagamento usa um provedor falso, que não cobra nada.

## Testes

```bash
npm test
```

Cobrem conta (cadastro, confirmação, login, troca de senha, apagar), publicação (rascunho, publicar, RSS, páginas fixas, cache, Markdown seguro), pagamento (webhook assinado, evento repetido, ativar e cancelar plano, recursos por plano), roteamento, visitas sem cookie, Cartas, Sublinhar, listas longas e o peso das páginas dos blogs.

No navegador, com a porta 8787 livre (pare o `npm run dev` antes):

```bash
npm run e2e
```

Abre todas as páginas, a Escrivaninha inclusive, em 320 e 390 px e reprova qualquer uma que role para o lado ou tenha script barrado pela política de conteúdo. Na primeira vez, instale o navegador do Playwright com `npx playwright install chromium`.

## Originalidade

O Caramujo foi escrito do zero, sem código de outras plataformas. Antes de cada commit, um gancho roda:

```bash
npm run conferir
```

O script procura marcas de identidade proibidas e trechos de código iguais aos de uma cópia de referência guardada fora do projeto. A configuração também fica fora do repositório (`~/.cache/caramujo/originalidade.json`); sem ela, a conferência é pulada.

## Se algo der errado em produção

- **Deploy com defeito:** `npx wrangler rollback --env producao` volta o site para a versão anterior. A lista de versões sai com `npx wrangler deployments list --env producao`.
- **Dados apagados ou estragados:** o D1 guarda o histórico do banco ("Time Travel"). Para achar o ponto certo, `npx wrangler d1 time-travel info caramujo --env producao --timestamp=2026-12-16T03:00:00Z`; para voltar, `npx wrangler d1 time-travel restore caramujo --env producao --timestamp=...`. A restauração troca o banco inteiro: tudo o que foi escrito depois daquele momento se perde.
- **Migração nova:** rode primeiro no ambiente de teste (`--env teste`), depois em produção, sempre antes do deploy que usa a coluna nova. As migrações só acrescentam colunas e tabelas; nenhuma apaga dados.
- **Site fora do ar:** o workflow `monitor` do GitHub testa a página inicial a cada 30 minutos e avisa por e-mail quando falha. Os erros do Worker aparecem com `npx wrangler tail --env producao`.

## Estrutura

```
src/index.ts          decide se a requisição é do site, de um subdomínio ou de um domínio próprio
src/blog/             páginas públicas dos blogs, feeds, robots e sitemap
src/site/             apresentação, planos, ajuda e a moldura do site
src/contas/           cadastro, entrar, senha
src/painel/           Escrivaninha, um arquivo rotas-*.ts por assunto: textos, ajustes, imagens, plano, administração
src/varal/            Varal e curadoria
src/pagamentos/       pagamentos independentes do provedor
src/cartas.ts         assinatura e envio das Cartas
src/temas/            os sete temas e a limpeza do CSS próprio
migrations/           esquema do banco
test/                 testes automatizados
e2e/                  testes no navegador (Playwright)
prototipo/            protótipo estático da Fase 3
docs/                 identidade visual, regras de escrita e como o projeto dura
```

## Como o Caramujo é feito

O Caramujo é um projeto de uma pessoa só, que não é programadora: um professor e pesquisador de filosofia que acompanha a conversa sobre descentralização das redes, Linux e software livre. As ideias, as decisões de produto e todos os textos do site são dele. O código foi escrito com o [Claude Code](https://claude.com/claude-code), a ferramenta de programação da Anthropic, a partir do que ele pedia e discutia com ela; os commits trazem a linha `Co-Authored-By` correspondente.

Ele não lê o código linha por linha. Lê e revisa os textos, as telas e o comportamento do site. O código se apoia em testes automáticos (`npm test`), na conferência de originalidade, na integração contínua do GitHub a cada mudança, numa varredura de senhas e chaves esquecidas com o [gitleaks](https://github.com/gitleaks/gitleaks), que percorre todo o histórico do Git a cada envio (`.github/workflows/segredos.yml`), e em revisões de segurança e de código feitas com a própria ferramenta. Por isso mesmo, crítica técnica de quem entende é muito bem-vinda: veja [CONTRIBUTING.md](CONTRIBUTING.md) e, para falhas de segurança, [SECURITY.md](SECURITY.md).

## Licença

O código está sob a [GNU Affero General Public License 3.0](LICENSE) (AGPL-3.0). Em resumo: dá para ler, estudar, modificar e rodar; quem oferecer uma versão modificada como serviço na internet precisa publicar o código dessa versão sob a mesma licença.

Ficam de fora da AGPL, com todos os direitos reservados: o nome e a marca Caramujo (o desenho `@_/` incluído), os textos de `conteudo/` (as obras originais do Acervo seguem em domínio público; as traduções são do Caramujo) e as peças de `marca/`. Uma cópia do código deve usar outro nome.

As fontes Aleo, Courier Prime e Libre Baskerville seguem a SIL Open Font License 1.1 (`public/fontes/OFL-aleo.txt`, `public/fontes/OFL.txt` e `public/fontes/OFL-libre-baskerville.txt`); a Special Elite segue a Apache License 2.0 (`public/fontes/LICENSE-special-elite.txt`).
