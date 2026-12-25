# Como o Caramujo dura

O Caramujo depende de três empresas. Esta página diz o que vem de cada uma, o que já é padrão aberto e como mudar de casa se uma delas acabar ou ficar cara demais.

## O que depende de quem

**Cloudflare.** O programa roda nos Workers, que recebem cada visita e montam a página. O banco é o D1, um SQLite guardado por eles. As imagens, os PDFs e os áudios ficam no Workers KV (o R2 entra no lugar quando estiver ligado). A fila de Cartas usa as Queues, as tarefas agendadas usam os Cron Triggers e os domínios próprios dos autores passam pelo Cloudflare for SaaS. O cadastro usa o Turnstile para barrar robôs.

**Resend.** Envia os e-mails: confirmação de conta, troca de senha, avisos e as Cartas. O código chama uma única função, `enviarEmail`, em `src/lib/correio.ts`.

**Stripe.** Recebe os pagamentos da Concha. O código fala com ela em `src/pagamentos/stripe.ts`; o resto do sistema só conhece o "provedor de pagamento" de `src/pagamentos/provedores.ts`.

## O que é padrão aberto

- O banco é SQL do SQLite. A cópia de segurança (`scripts/backup.sh`) é um arquivo `.sql` que qualquer SQLite lê.
- Os textos são guardados em Markdown, e a exportação entrega um arquivo `.md` por texto.
- As páginas são HTML e CSS, montadas no servidor, sem framework e sem etapa de compilação.
- Os blogs têm RSS e Atom; quem lê não depende do Caramujo para acompanhar.
- As imagens são arquivos comuns (JPG, PNG, WEBP, GIF, PDF, MP3).
- O código é aberto (AGPL) e usa poucas bibliotecas: Hono, markdown-it, css-tree e fflate.

## Se um deles acabar

**Se a Cloudflare acabar ou mudar as regras.** O Hono roda também em Node, Deno e Bun. O caminho é:

1. restaurar o último `banco.sql` num SQLite comum (ou no Turso, que fala o mesmo SQL);
2. copiar as imagens da cópia de segurança para um disco ou para qualquer serviço compatível com S3;
3. trocar, em `src/lib/armazem.ts`, as chamadas do KV e do R2 pelas do novo lugar;
4. trocar a fila de Cartas por uma tarefa agendada que lê os envios pendentes no banco;
5. pôr o programa num servidor com Node e um proxy com HTTPS (o Caddy faz os certificados sozinho, inclusive os dos domínios dos autores);
6. apontar o DNS de `caramujo.blog` e de `*.caramujo.blog` para o servidor novo.

O Turnstile pode sair sem troca; o cadastro continua com o limite de tentativas por IP.

**Se o Resend acabar.** Trocar a função `enviarEmail` por outro serviço de envio (Postmark, Amazon SES, Brevo) ou por SMTP. Nada mais muda.

**Se a Stripe acabar.** Escrever outro provedor em `src/pagamentos/` com as mesmas funções (criar o pagamento, receber o aviso, cancelar). As assinaturas existentes precisam ser refeitas pelas pessoas no provedor novo; o plano de cada conta fica guardado no nosso banco, então ninguém perde a Concha durante a troca.

## O que fazer sempre

- Rodar a cópia de segurança toda semana e guardar fora da Cloudflare.
- De vez em quando, restaurar uma cópia num banco local para ter certeza de que ela presta.
- Guardar fora da Cloudflare, em lugar seguro, os segredos do Worker que não dá para refazer, como a chave usada nas senhas. Sem eles, ninguém entra depois de uma mudança.
