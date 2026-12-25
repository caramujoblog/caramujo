-- Tema Folha passa a ser o padrão. Os blogs no tema Datilografado (o padrão antigo) mudam para Folha,
-- e todos os blogs sobem a versão do cache, porque a estrutura das páginas mudou para todos os temas.
-- Blog novo é criado com 'folha' escrito no INSERT; o padrão da coluna continua 'datilografado'
-- (SQLite não troca o DEFAULT de uma coluna sem refazer a tabela).
UPDATE blogs SET tema = 'folha' WHERE tema = 'datilografado';
UPDATE blogs SET versao_cache = versao_cache + 1;
