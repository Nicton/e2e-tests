#!/usr/bin/env bash
set -euo pipefail

# Guard local .env from accidental commits.
# Usage:
#   scripts/local-env-guard.sh lock
#   scripts/local-env-guard.sh unlock
#   scripts/local-env-guard.sh status

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

FILE=".env"
CMD="${1:-status}"

if [[ ! -f "$FILE" ]]; then
  echo "[env-guard] $FILE not found in $ROOT_DIR"
  exit 1
fi

case "$CMD" in
  lock)
    git update-index --skip-worktree "$FILE"
    echo "[env-guard] locked: local changes to $FILE will not be shown/committed"
    ;;
  unlock)
    git update-index --no-skip-worktree "$FILE"
    echo "[env-guard] unlocked: $FILE changes are visible to git again"
    ;;
  status)
    git ls-files -v "$FILE"
    echo "[env-guard] legend: 'S' means skip-worktree (locked)"
    ;;
  *)
    echo "Usage: $0 {lock|unlock|status}"
    exit 2
    ;;
esac
