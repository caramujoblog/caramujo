-- E-mails que não podem criar conta de novo (contas de spam já suspensas). Guardado na forma normalizada
-- (minúsculas, sem o "+etiqueta" e, no Gmail, sem os pontos), para a mesma caixa não voltar com outra grafia.
CREATE TABLE emails_barrados (
  email TEXT PRIMARY KEY,
  usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
