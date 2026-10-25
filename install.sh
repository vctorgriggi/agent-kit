#!/usr/bin/env bash
# agent-kit: instala para o Claude Code e para o Codex sem sobrescrever nada
# que não seja do kit. Idempotente: rode de novo depois de um git pull.
#
#   ./install.sh                      instala ou atualiza, nos dois agentes
#   ./install.sh --agente claude      só no Claude Code (ou: --agente codex)
#   ./install.sh --check              só diagnostica; exit 1 se faltar ou divergir algo
#   ./install.sh --remove             remove o que o kit instalou
set -uo pipefail

RAIZ="$(cd "$(dirname "$0")" && pwd -P)"
MODO="install"
AGENTE="ambos"
while [ "$#" -gt 0 ]; do
  case "$1" in
    --check|--remove) MODO="$1"; shift ;;
    --agente)
      case "${2:-}" in claude|codex|ambos) AGENTE="$2"; shift 2 ;;
        *) echo "uso: --agente claude|codex|ambos" >&2; exit 2 ;; esac ;;
    *) echo "uso: ./install.sh [--check|--remove] [--agente claude|codex|ambos]" >&2; exit 2 ;;
  esac
done
quer() { [ "$AGENTE" = "ambos" ] || [ "$AGENTE" = "$1" ]; }

PRINCIPIOS="$RAIZ/PRINCIPIOS.md"
MARCA="<!-- agent-kit: cópia gerada por install.sh; edite PRINCIPIOS.md no kit e rode ./install.sh de novo -->"

# Claude Code: cópia em ~/.claude/rules/ (escopo de usuário). Sessões Cowork
# pulam import e symlink que apontem para fora do diretório de trabalho; a
# cópia carrega em todas.
REGRA_CLAUDE="$HOME/.claude/rules/agent-kit.md"
# Codex: sem sintaxe de import; o AGENTS.md global vira link para a fonte.
CODEX_MD="${CODEX_HOME:-$HOME/.codex}/AGENTS.md"

problemas=0
# Link do kit: aponta para este checkout, ou para um checkout que não existe
# mais (a pasta foi movida ou renomeada) no mesmo caminho relativo. Link vivo
# para outro lugar é de outra pessoa ou de um fork, e não se toca.
nosso_link() {
  [ -L "$1" ] || return 1
  local alvo; alvo="$(readlink "$1")"
  [[ "$alvo" == "$RAIZ"/* ]] && return 0
  [ -e "$alvo" ] && return 1
  [[ "$alvo" == */skills/"$(basename "$1")" ]] || [[ "$alvo" == */PRINCIPIOS.md ]]
}
nossa_copia() { [ -f "$1" ] && [ "$(head -n1 "$1")" = "$MARCA" ]; }

link() { # link <origem> <destino>
  local origem="$1" destino="$2"
  if [ -L "$destino" ] && [ "$(readlink "$destino")" = "$origem" ]; then
    echo "ok        $destino"; return
  fi
  if { [ -e "$destino" ] || [ -L "$destino" ]; } && ! nosso_link "$destino"; then
    echo "conflito  $destino existe e não é do kit; mova-o antes" >&2
    problemas=$((problemas + 1)); return
  fi
  if [ "$MODO" = "--check" ]; then
    if [ -L "$destino" ]; then echo "desatualizado $destino (aponta para um checkout que não existe mais)"; else echo "faltando  $destino"; fi
    problemas=$((problemas + 1)); return
  fi
  mkdir -p "$(dirname "$destino")"
  [ -L "$destino" ] && rm "$destino"
  ln -s "$origem" "$destino" && echo "instalado $destino"
}

copia() { # copia <origem> <destino>
  local origem="$1" destino="$2"
  if { [ -e "$destino" ] || [ -L "$destino" ]; } && ! nossa_copia "$destino"; then
    echo "conflito  $destino existe e não é do kit; mova-o antes" >&2
    problemas=$((problemas + 1)); return
  fi
  if nossa_copia "$destino" && [ "$(tail -n +2 "$destino")" = "$(cat "$origem")" ]; then
    echo "ok        $destino"; return
  fi
  if [ "$MODO" = "--check" ]; then
    if [ -e "$destino" ]; then echo "desatualizado $destino (rode ./install.sh)"; else echo "faltando  $destino"; fi
    problemas=$((problemas + 1)); return
  fi
  mkdir -p "$(dirname "$destino")"
  { printf '%s\n' "$MARCA"; cat "$origem"; } > "$destino" && echo "instalado $destino"
}

remover() {
  local destino="$1"
  if nosso_link "$destino" || nossa_copia "$destino"; then
    rm "$destino" && echo "removido  $destino"
  elif [ -e "$destino" ] || [ -L "$destino" ]; then
    echo "mantido   $destino não é do kit" >&2
  fi
}

case "$MODO" in
  install|--check)
    for skill in "$RAIZ"/skills/*/; do
      nome="$(basename "$skill")"
      quer claude && link "${skill%/}" "$HOME/.claude/skills/$nome"
      quer codex && link "${skill%/}" "$HOME/.agents/skills/$nome"
    done
    quer claude && copia "$PRINCIPIOS" "$REGRA_CLAUDE"
    if quer codex; then
      link "$PRINCIPIOS" "$CODEX_MD"
      if [ -e "$(dirname "$CODEX_MD")/AGENTS.override.md" ]; then
        echo "aviso     $(dirname "$CODEX_MD")/AGENTS.override.md existe e o Codex lê só ele; o link em AGENTS.md fica ignorado" >&2
      fi
    fi
    if [ "$problemas" -gt 0 ]; then
      echo "$problemas problema(s)." >&2; exit 1
    fi
    if [ "$MODO" = "install" ]; then
      echo "Pronto. Abra uma sessão nova."
      quer claude && echo "  Claude Code: /contrato, /revisar, /seguranca"
      quer codex && echo "  Codex: \$contrato, \$revisar, \$seguranca"
    fi
    ;;
  --remove)
    for skill in "$RAIZ"/skills/*/; do
      nome="$(basename "$skill")"
      quer claude && remover "$HOME/.claude/skills/$nome"
      quer codex && remover "$HOME/.agents/skills/$nome"
    done
    quer claude && remover "$REGRA_CLAUDE"
    quer codex && remover "$CODEX_MD"
    ;;
esac
exit 0
