#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# Load .env for local OpenClaw runs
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
LOG_FILE="openclaw-test-runs/e2e-${TS}.log"
META_FILE="openclaw-test-runs/e2e-${TS}.meta"

send_tg_message() {
  local text="$1"
  if [[ -z "${TELEGRAM_BOT_TOKEN:-}" || -z "${TELEGRAM_CHAT_ID:-}" ]]; then
    return 0
  fi
  curl -sS -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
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
  curl -sS -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendDocument" \
    -F "chat_id=${TELEGRAM_CHAT_ID}" \
    -F "caption=${caption}" \
    -F "document=@${file_path}" >/dev/null || true
}

{
  echo "timestamp=${TS}"
  echo "environment=${ENVIRONMENT:-unknown}"
  echo "pwd=$(pwd)"
} > "$META_FILE"

START_MSG="🧪 OpenClaw E2E started%0Aenv=${ENVIRONMENT:-unknown}%0Atimestamp=${TS}"
send_tg_message "$START_MSG"

echo "[openclaw-e2e] starting run ${TS} (ENVIRONMENT=${ENVIRONMENT:-unknown})"
echo "[openclaw-e2e] log: $LOG_FILE"

DB_USER="${DB_USER:-${DB_MYSQL_USER:-}}"
DB_PASS="${DB_PASS:-${DB_MYSQL_PASSWORD:-}}"
STAGE_ENV="${STAGE_ENV:-${ENVIRONMENT:-}}"

RUN_ARGS=( -f docker-compose.ci.yml run --build --rm )
if [[ -n "${SSH_PRIVATE_KEY_PATH:-}" && -f "${SSH_PRIVATE_KEY_PATH}" ]]; then
  RUN_ARGS+=( -v "${SSH_PRIVATE_KEY_PATH}:/run/secrets/ssh_key:ro" -e "SSH_PRIVATE_KEY_PATH=/run/secrets/ssh_key" )
fi
RUN_ARGS+=( -e "DB_USER=${DB_USER}" -e "DB_PASS=${DB_PASS}" -e "STAGE_ENV=${STAGE_ENV}" -e "ENVIRONMENT=${ENVIRONMENT:-}" e2e-tests )

set +e
docker compose "${RUN_ARGS[@]}" 2>&1 | tee "$LOG_FILE"
EXIT_CODE=${PIPESTATUS[0]}
set -e

echo "exit_code=${EXIT_CODE}" >> "$META_FILE"

if [[ -d test-results ]]; then
  tar -czf "openclaw-test-runs/test-results-${TS}.tar.gz" test-results >/dev/null 2>&1 || true
fi
if [[ -d playwright-report ]]; then
  tar -czf "openclaw-test-runs/playwright-report-${TS}.tar.gz" playwright-report >/dev/null 2>&1 || true
fi

TAIL="$(tail -n 120 "$LOG_FILE" | sed 's/\x1b\[[0-9;]*m//g' | tail -c 3200)"
STATUS="✅ SUCCESS"
if [[ ${EXIT_CODE} -ne 0 ]]; then STATUS="❌ FAILED"; fi

END_MSG="${STATUS}%0AOpenClaw E2E finished%0Aenv=${ENVIRONMENT:-unknown}%0Aexit=${EXIT_CODE}%0Atimestamp=${TS}%0A%0ALog tail:%0A${TAIL}"
send_tg_message "$END_MSG"
send_tg_file "$LOG_FILE" "e2e log ${TS}"

[[ -f "openclaw-test-runs/test-results-${TS}.tar.gz" ]] && send_tg_file "openclaw-test-runs/test-results-${TS}.tar.gz" "test-results ${TS}"


echo "[openclaw-e2e] finished with code ${EXIT_CODE}"
echo "[openclaw-e2e] artifacts: openclaw-test-runs/*${TS}*"
exit ${EXIT_CODE}
