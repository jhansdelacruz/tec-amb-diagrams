#!/bin/sh
# Push doble:
#   1) origin   (github.com-vass, llave id_ed25519_vass) -> respeta .gitignore
#   2) diagrams (github.com, llave id_ed25519)           -> ademas incluye referencia/, .claude/ y CLAUDE.md
# Uso: git push-todo   (rama por defecto: main)
set -e
cd "$(git rev-parse --show-toplevel)"

RAMA="${1:-main}"
EXTRAS="referencia .claude CLAUDE.md"

echo "== Push a origin ($RAMA) =="
git push origin "$RAMA"

echo "== Push a diagrams ($RAMA + archivos privados) =="
git fetch -q diagrams 2>/dev/null || true
PADRE="$(git rev-parse -q --verify "refs/remotes/diagrams/$RAMA" || true)"
CABEZA="$(git rev-parse "$RAMA")"

# Indice temporal: arbol de la rama + extras ignorados (sin tocar el indice ni la carpeta de trabajo)
INDICE="$(git rev-parse --git-dir)/index-diagrams"
rm -f "$INDICE"
GIT_INDEX_FILE="$INDICE" git read-tree "$CABEZA"
# shellcheck disable=SC2086
git ls-files -o -i --exclude-standard -- $EXTRAS \
  | grep -v '__pycache__/' | grep -v '\.DS_Store$' | grep -v '^temp_pruebas/' \
  | GIT_INDEX_FILE="$INDICE" git update-index --add --stdin
ARBOL="$(GIT_INDEX_FILE="$INDICE" git write-tree)"
rm -f "$INDICE"

if [ -n "$PADRE" ] && [ "$(git rev-parse "$PADRE^{tree}")" = "$ARBOL" ]; then
  echo "diagrams ya esta al dia."
  exit 0
fi

MENSAJE="Sync: $(git log -1 --format=%s "$CABEZA")"
if [ -n "$PADRE" ]; then
  COMMIT="$(git commit-tree "$ARBOL" -p "$PADRE" -p "$CABEZA" -m "$MENSAJE")"
else
  COMMIT="$(git commit-tree "$ARBOL" -p "$CABEZA" -m "$MENSAJE")"
fi

git push diagrams "$COMMIT:refs/heads/$RAMA"
git update-ref "refs/remotes/diagrams/$RAMA" "$COMMIT"
echo "OK: diagrams/$RAMA -> $COMMIT"
