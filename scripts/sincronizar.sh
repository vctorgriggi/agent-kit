#!/usr/bin/env bash
# Cada skill carrega cópia real dos scripts que usa, para funcionar quando
# alguém copia só a pasta dela (instalador por cópia, upload avulso, Windows
# sem symlink). A fonte é scripts/; este script copia, e --check falha se
# alguma cópia divergir. O CI roda --check.
#
#   scripts/sincronizar.sh          copia
#   scripts/sincronizar.sh --check  só confere; exit 1 se divergir
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/.." && pwd -P)"
MODO="${1:-copiar}"

# skill:script, uma linha por cópia.
COPIAS="contrato:checar-contrato.mjs
contrato:checar-citacoes.mjs
revisar:checar-citacoes.mjs
seguranca:checar-citacoes.mjs"

divergentes=0
while IFS=: read -r skill script; do
  fonte="$RAIZ/scripts/$script"
  destino="$RAIZ/skills/$skill/scripts/$script"
  if [ "$MODO" = "--check" ]; then
    if ! cmp -s "$fonte" "$destino"; then
      echo "diverge   skills/$skill/scripts/$script (rode scripts/sincronizar.sh)" >&2
      divergentes=$((divergentes + 1))
    fi
  else
    mkdir -p "$(dirname "$destino")"
    cp "$fonte" "$destino"
    chmod +x "$destino"
  fi
done <<< "$COPIAS"

if [ "$MODO" = "--check" ]; then
  [ "$divergentes" -eq 0 ] && echo "cópias em dia" || exit 1
else
  echo "cópias atualizadas"
fi
