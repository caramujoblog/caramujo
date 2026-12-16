-- Moderação: blog suspenso sai do ar (e das listas) até ser reativado; denúncias feitas por leitores.
ALTER TABLE blogs ADD COLUMN suspenso_em TEXT;

CREATE TABLE denuncias (
  id INTEGER PRIMARY KEY,
  blog_id INTEGER NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
  endereco TEXT NOT NULL DEFAULT '',
  motivo TEXT NOT NULL,
  detalhe TEXT NOT NULL DEFAULT '',
  contato TEXT NOT NULL DEFAULT '',
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  resolvida_em TEXT
);
CREATE INDEX denuncias_abertas ON denuncias(resolvida_em, criado_em);
