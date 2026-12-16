-- Textos agendados: marca quando o texto ficou visível (ou foi liberado pela rotina).
-- Textos com data futura ficam com visivel_em NULL até a hora chegar.
ALTER TABLE textos ADD COLUMN visivel_em TEXT;
UPDATE textos SET visivel_em = publicado_em WHERE situacao = 'publicado' AND publicado_em IS NOT NULL;
