-- Versão do jeito de guardar a senha de cada conta. 1: PBKDF2 da senha. 2: PBKDF2 da senha já passada
-- por HMAC-SHA256 com uma chave do servidor. Quem entra com a versão antiga passa para a nova no login.
ALTER TABLE usuarios ADD COLUMN senha_versao INTEGER NOT NULL DEFAULT 1;
