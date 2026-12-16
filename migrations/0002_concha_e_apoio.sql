-- Fase 6: plano Concha com Lote Fundador (vitalício), forma de pagamento e dados da Stripe;
-- campos para o escritor mostrar a própria chave Pix ou link de apoio.

ALTER TABLE blogs ADD COLUMN apoio_pix TEXT NOT NULL DEFAULT '';
ALTER TABLE blogs ADD COLUMN apoio_link TEXT NOT NULL DEFAULT '';

-- O SQLite não altera CHECK; a tabela é recriada com os mesmos dados.
CREATE TABLE assinaturas_nova (
  usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  plano TEXT NOT NULL DEFAULT 'gratis' CHECK (plano IN ('gratis', 'casa')),
  periodo TEXT CHECK (periodo IN ('mensal', 'anual', 'vitalicio')),
  forma TEXT CHECK (forma IN ('cartao', 'pix')),
  provedor TEXT,
  id_externo TEXT,
  id_cliente TEXT,
  id_pagamento TEXT,
  situacao TEXT NOT NULL DEFAULT 'ativa' CHECK (situacao IN ('ativa', 'cancelada', 'atrasada')),
  valido_ate TEXT,
  link_gestao TEXT,
  iniciada_em TEXT,
  lembrete_em TEXT,
  atualizado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
INSERT INTO assinaturas_nova (usuario_id, plano, periodo, provedor, id_externo, situacao, valido_ate, link_gestao, atualizado_em)
  SELECT usuario_id, plano, periodo, provedor, id_externo, situacao, valido_ate, link_gestao, atualizado_em FROM assinaturas;
DROP TABLE assinaturas;
ALTER TABLE assinaturas_nova RENAME TO assinaturas;
