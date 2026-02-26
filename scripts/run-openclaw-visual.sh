#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ -f .env ]]; then
  set +u
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
  set -u
fi

mkdir -p openclaw-test-runs
TS="$(date +%Y%m%d-%H%M%S)"
LOG_FILE="openclaw-test-runs/visual-${TS}.log"

CURL_OPTS=(-sS)
if curl --help all 2>/dev/null | grep -q -- '--ssl-no-revoke'; then
  CURL_OPTS+=(--ssl-no-revoke)
fi

send_tg_message() {
  local text="$1"
  if [[ -z "${TELEGRAM_BOT_TOKEN:-}" || -z "${TELEGRAM_CHAT_ID:-}" ]]; then
    return 0
  fi
  curl "${CURL_OPTS[@]}" -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
    --data-urlencode "chat_id=${TELEGRAM_CHAT_ID}" \
    --data-urlencode "text=${text}" \
    --data-urlencode "disable_web_page_preview=true" >/dev/null || true
}

send_tg_file() {
  local file_path="$1"
  local caption="$2"
  if [[ -z "${TELEGRAM_BOT_TOKEN:-}" || -z "${TELEGRAM_CHAT_ID:-}" ]]; then
    return 0
  fi
  [[ -f "$file_path" ]] || return 0
  curl "${CURL_OPTS[@]}" -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendDocument" \
    -F "chat_id=${TELEGRAM_CHAT_ID}" \
    -F "caption=${caption}" \
    -F "document=@${file_path}" >/dev/null || true
}

CONFIGS_INPUT="${VISUAL_CONFIGS_INPUT:-}"

if [[ -n "$CONFIGS_INPUT" ]]; then
  export VISUAL_CONFIGS="$CONFIGS_INPUT"
fi

send_tg_message "🖼️ Visual tests started%0Aenv=${ENVIRONMENT:-unknown}%0Aconfigs=${VISUAL_CONFIGS:-matrix-default}%0Atimestamp=${TS}"

set +e
npm run test:visual -- "$@" 2>&1 | tee "$LOG_FILE"
EXIT_CODE=${PIPESTATUS[0]}
set -e

SUMMARY_FILE=""
if [[ -f test-results/visual-results.json ]]; then
  SUMMARY_FILE="$(node scripts/visual-summary.mjs || true)"
fi

if [[ -d test-results ]]; then
  tar -czf "openclaw-test-runs/visual-test-results-${TS}.tar.gz" test-results >/dev/null 2>&1 || true
fi
if [[ -d playwright-report-visual ]]; then
  tar -czf "openclaw-test-runs/visual-report-${TS}.tar.gz" playwright-report-visual >/dev/null 2>&1 || true
fi

TAIL="$(tail -n 120 "$LOG_FILE" | sed 's/\x1b\[[0-9;]*m//g' | tail -c 3200)"
STATUS="✅ SUCCESS"
if [[ ${EXIT_CODE} -ne 0 ]]; then STATUS="❌ FAILED"; fi

send_tg_message "${STATUS}%0AVisual tests finished%0Aenv=${ENVIRONMENT:-unknown}%0Aexit=${EXIT_CODE}%0Aconfigs=${VISUAL_CONFIGS:-matrix-default}%0A%0ALog tail:%0A${TAIL}"

send_tg_file "$LOG_FILE" "visual log ${TS}"
[[ -n "$SUMMARY_FILE" && -f "$SUMMARY_FILE" ]] && send_tg_file "$SUMMARY_FILE" "visual summary ${TS}"
[[ -f "openclaw-test-runs/visual-test-results-${TS}.tar.gz" ]] && send_tg_file "openclaw-test-runs/visual-test-results-${TS}.tar.gz" "visual test-results ${TS}"

exit ${EXIT_CODE}
