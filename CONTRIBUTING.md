# Como contribuir

Obrigado por olhar o código do Caramujo.

O projeto é mantido por uma pessoa só, que não é programadora e escreve o código com o Claude Code (veja "Como o Caramujo é feito" no [README](README.md)). Isso muda um pouco o jeito mais útil de ajudar.

## O que ajuda mais

- **Relatos de problema (issues).** Algo quebrado, confuso ou lento no site, uma página que não funciona num navegador, um texto mal escrito. Diga o que fez, o que esperava e o que aconteceu.
- **Crítica técnica.** Se você ler um trecho do código e achar que está frágil, inseguro ou complicado demais, abra uma issue explicando o porquê. É a ajuda mais valiosa, porque o código não é lido linha por linha por um humano.
- **Ideias.** Sugestões de recurso são bem-vindas, mas o Caramujo tem princípios que não mudam: páginas públicas sem JavaScript, nada de rastreador, nada de curtidas públicas nem algoritmo de feed, e exportação completa a qualquer hora.

## Pull requests

Pull requests são lidos, mas podem demorar. Antes de escrever código grande, abra uma issue para conversar. Para uma mudança ser aceita:

- `npm test` passa;
- `npx tsc --noEmit` passa;
- `node scripts/conferir-originalidade.mjs` passa (o projeto não aceita código copiado de outras plataformas de blog);
- textos da interface existem em português e inglês, escritos de forma direta.

Ao enviar um pull request, você concorda em licenciar sua contribuição sob a AGPL-3.0, a mesma licença do projeto.

## Falhas de segurança

Não abra issue pública. Siga o [SECURITY.md](SECURITY.md).
