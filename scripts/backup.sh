#!/usr/bin/env bash
# Cópia de segurança do Caramujo para fora da Cloudflare.
# Baixa o banco D1 inteiro (SQL) e as imagens guardadas no KV para ~/Backups/caramujo/AAAA-MM-DD/.
# Usa o login do Wrangler que já existe neste computador. Nada é apagado: cada dia ganha uma pasta nova.
#
# Uso: bash scripts/backup.sh

set -euo pipefail
cd "$(dirname "$0")/.."

DESTINO="${HOME}/Backups/caramujo/$(date +%F)"
KV_ID="f78dee5090744ea38bcabd02b0606f4e"
mkdir -p "${DESTINO}/imagens"

echo "Banco de dados..."
npx wrangler d1 export BANCO --env producao --remote --output "${DESTINO}/banco.sql" >/dev/null
gzip -f "${DESTINO}/banco.sql"

echo "Imagens..."
npx wrangler kv key list --namespace-id "${KV_ID}" --remote 2>/dev/null \
  | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{for(const k of JSON.parse(d))console.log(k.name)})' \
  | while read -r chave; do
      arquivo="${DESTINO}/imagens/${chave//\//_}"
      npx wrangler kv key get "${chave}" --namespace-id "${KV_ID}" --remote > "${arquivo}" 2>/dev/null
    done

echo "Pronto: ${DESTINO}"
ls -la "${DESTINO}" | tail -n +2
