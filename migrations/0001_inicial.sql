-- Caramujo: esquema inicial.
-- Datas em texto ISO 8601 (UTC). Booleanos como 0 ou 1.

CREATE TABLE usuarios (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  senha_hash TEXT NOT NULL,
  senha_sal TEXT NOT NULL,
  senha_iteracoes INTEGER NOT NULL,
  email_confirmado_em TEXT,
  idioma TEXT NOT NULL DEFAULT 'pt-BR',
  admin INTEGER NOT NULL DEFAULT 0,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- A sessão guarda só o hash do token; o token fica no cookie do autor.
CREATE TABLE sessoes (
  id TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  criada_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  expira_em TEXT NOT NULL
);
CREATE INDEX sessoes_usuario ON sessoes(usuario_id);

-- Links enviados por e-mail: confirmar endereço e trocar senha.
CREATE TABLE tokens_email (
  hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('confirmar', 'senha')),
  expira_em TEXT NOT NULL,
  usado_em TEXT
);

-- Limite de tentativas (login, cadastro, assinatura) por chave e janela.
CREATE TABLE tentativas (
  chave TEXT NOT NULL,
  momento TEXT NOT NULL
);
CREATE INDEX tentativas_chave ON tentativas(chave, momento);

CREATE TABLE blogs (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  subdominio TEXT NOT NULL UNIQUE,
  titulo TEXT NOT NULL,
  apresentacao TEXT NOT NULL DEFAULT '',
  idioma TEXT NOT NULL DEFAULT 'pt-BR',
  cidade TEXT NOT NULL DEFAULT '',
  tema TEXT NOT NULL DEFAULT 'datilografado',
  css_proprio TEXT NOT NULL DEFAULT '',
  bloquear_robos_ia INTEGER NOT NULL DEFAULT 1,
  pode_ir_ao_varal INTEGER NOT NULL DEFAULT 1,
  assinatura_visivel INTEGER NOT NULL DEFAULT 1,
  versao_cache INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX blogs_usuario ON blogs(usuario_id);

CREATE TABLE textos (
  id INTEGER PRIMARY KEY,
  blog_id INTEGER NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  titulo TEXT NOT NULL,
  corpo_md TEXT NOT NULL DEFAULT '',
  corpo_html TEXT NOT NULL DEFAULT '',
  resumo TEXT NOT NULL DEFAULT '',
  tipo TEXT NOT NULL DEFAULT 'texto' CHECK (tipo IN ('texto', 'pagina')),
  situacao TEXT NOT NULL DEFAULT 'rascunho' CHECK (situacao IN ('rascunho', 'publicado')),
  etiquetas TEXT NOT NULL DEFAULT '[]',
  idioma TEXT NOT NULL DEFAULT '',
  pode_ir_ao_varal INTEGER NOT NULL DEFAULT 1,
  publicado_em TEXT,
  atualizado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  cartas_enviadas_em TEXT,
  UNIQUE (blog_id, slug)
);
CREATE INDEX textos_publicados ON textos(blog_id, situacao, tipo, publicado_em);

CREATE TABLE estante (
  id INTEGER PRIMARY KEY,
  blog_id INTEGER NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  url TEXT NOT NULL,
  descricao TEXT NOT NULL DEFAULT '',
  ordem INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX estante_blog ON estante(blog_id, ordem);

-- Um sublinhado por leitor e por dia, identificado só por hash diário.
CREATE TABLE sublinhados (
  texto_id INTEGER NOT NULL REFERENCES textos(id) ON DELETE CASCADE,
  hash_dia TEXT NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  PRIMARY KEY (texto_id, hash_dia)
);

-- Seleção do Varal: cada texto entra numa semana (AAAA-Www).
CREATE TABLE varal (
  id INTEGER PRIMARY KEY,
  texto_id INTEGER NOT NULL UNIQUE REFERENCES textos(id) ON DELETE CASCADE,
  semana TEXT NOT NULL,
  nota TEXT NOT NULL DEFAULT '',
  escolhido_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX varal_semana ON varal(semana);

-- Estatísticas sem cookie: agregados por dia e um conjunto diário de hashes.
CREATE TABLE visitas_dia (
  blog_id INTEGER NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
  dia TEXT NOT NULL,
  caminho TEXT NOT NULL,
  origem TEXT NOT NULL DEFAULT '',
  pais TEXT NOT NULL DEFAULT '',
  aparelho TEXT NOT NULL DEFAULT '',
  visitas INTEGER NOT NULL DEFAULT 0,
  unicos INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (blog_id, dia, caminho, origem, pais, aparelho)
);
CREATE TABLE visitantes_dia (
  blog_id INTEGER NOT NULL,
  dia TEXT NOT NULL,
  hash TEXT NOT NULL,
  PRIMARY KEY (blog_id, dia, hash)
);

CREATE TABLE assinantes (
  id INTEGER PRIMARY KEY,
  blog_id INTEGER NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
  email TEXT NOT NULL COLLATE NOCASE,
  situacao TEXT NOT NULL DEFAULT 'pendente' CHECK (situacao IN ('pendente', 'ativo', 'cancelado')),
  token TEXT NOT NULL UNIQUE,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  confirmado_em TEXT,
  UNIQUE (blog_id, email)
);

CREATE TABLE imagens (
  id INTEGER PRIMARY KEY,
  blog_id INTEGER NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
  chave TEXT NOT NULL UNIQUE,
  tipo TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX imagens_blog ON imagens(blog_id);

CREATE TABLE dominios (
  id INTEGER PRIMARY KEY,
  blog_id INTEGER NOT NULL UNIQUE REFERENCES blogs(id) ON DELETE CASCADE,
  hostname TEXT NOT NULL UNIQUE COLLATE NOCASE,
  situacao TEXT NOT NULL DEFAULT 'pendente' CHECK (situacao IN ('pendente', 'ativo', 'erro')),
  id_externo TEXT,
  detalhe TEXT NOT NULL DEFAULT '',
  verificado_em TEXT
);

CREATE TABLE assinaturas (
  usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  plano TEXT NOT NULL DEFAULT 'gratis' CHECK (plano IN ('gratis', 'casa')),
  periodo TEXT CHECK (periodo IN ('mensal', 'anual')),
  provedor TEXT,
  id_externo TEXT,
  situacao TEXT NOT NULL DEFAULT 'ativa' CHECK (situacao IN ('ativa', 'cancelada', 'atrasada')),
  valido_ate TEXT,
  link_gestao TEXT,
  atualizado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- Cada evento de pagamento é processado uma única vez.
CREATE TABLE eventos_pagamento (
  id_evento TEXT PRIMARY KEY,
  provedor TEXT NOT NULL,
  tipo TEXT NOT NULL,
  recebido_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- Usada só quando CORREIO_MODO = 'simulado' (desenvolvimento e testes).
CREATE TABLE correio_simulado (
  id INTEGER PRIMARY KEY,
  para TEXT NOT NULL,
  assunto TEXT NOT NULL,
  texto TEXT NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
