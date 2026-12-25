// Tipos compartilhados: os recursos (bindings) do Worker e as linhas do banco.

export interface Ambiente {
  BANCO: D1Database;
  IMAGENS?: R2Bucket;
  IMAGENS_KV?: KVNamespace;
  ARQUIVOS: Fetcher;
  FILA_CARTAS: Queue<MensagemCarta>;
  DOMINIO_PRINCIPAL: string;
  AMBIENTE: "local" | "producao";
  CORREIO_MODO: "simulado" | "resend" | "cloudflare";
  ITERACOES_SENHA?: string;
  DOMINIOS_REDIRECIONADOS?: string;
  STRIPE_CHAVE_SECRETA?: string;
  MOSTRAR_ERROS?: string;
  STRIPE_SEGREDO_WEBHOOK?: string;
  BLOG_EXEMPLO?: string; // subdomínio do blog mostrado na página inicial, quando ele tiver textos
  VENDEDOR_NOME?: string;
  VENDEDOR_DOCUMENTO?: string;
  VENDEDOR_ENDERECO?: string;
  RESEND_CHAVE?: string;
  PAGAMENTO_PROVEDOR: string;
  SEGREDO_HASH: string;
  SEGREDO_SENHAS?: string; // chave do servidor que entra no cálculo das senhas (versão 2)
  SEGREDO_WEBHOOK: string;
  TURNSTILE_SEGREDO: string;
  TURNSTILE_CHAVE_SITE?: string;
  CORREIO_REMETENTE?: string;
  CLOUDFLARE_ZONA_ID?: string;
  CLOUDFLARE_TOKEN_DOMINIOS?: string;
  MIGRACOES_TESTE?: unknown;
  // Envio de e-mail da Cloudflare (Email Service), presente só em produção.
  CORREIO?: { send(mensagem: unknown): Promise<unknown> };
}

export interface MensagemCarta {
  textoId: number;
}

export type Idioma = "pt-BR" | "en";

export interface Usuario {
  id: number;
  email: string;
  email_confirmado_em: string | null;
  idioma: Idioma;
  admin: number;
  criado_em: string;
}

export interface Blog {
  id: number;
  usuario_id: number;
  subdominio: string;
  titulo: string;
  apresentacao: string;
  idioma: Idioma;
  cidade: string;
  tema: string;
  css_proprio: string;
  suspenso_em: string | null;
  bloquear_robos_ia: number;
  pode_ir_ao_varal: number;
  assinatura_visivel: number;
  apoio_pix: string;
  apoio_link: string;
  versao_cache: number;
  criado_em: string;
}

export interface Texto {
  id: number;
  blog_id: number;
  slug: string;
  titulo: string;
  corpo_md: string;
  corpo_html: string;
  resumo: string;
  tipo: "texto" | "pagina";
  situacao: "rascunho" | "publicado";
  etiquetas: string;
  idioma: string;
  pode_ir_ao_varal: number;
  publicado_em: string | null;
  atualizado_em: string;
  cartas_enviadas_em: string | null;
  visivel_em: string | null;
}

export type Plano = "gratis" | "casa";
