#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

mkdir -p openclaw-test-runs
TS="$(date +%Y%m%d-%H%M%S)"
LOG_FILE="openclaw-test-runs/e2e-${TS}.log"
META_FILE="openclaw-test-runs/e2e-${TS}.meta"

{
  echo "timestamp=${TS}"
  echo "environment=${ENVIRONMENT:-unknown}"
  echo "pwd=$(pwd)"
} > "$META_FILE"

echo "[openclaw-e2e] starting run ${TS} (ENVIRONMENT=${ENVIRONMENT:-unknown})"
echo "[openclaw-e2e] log: $LOG_FILE"

set +e
docker compose -f docker-compose.ci.yml run --build --rm e2e-tests 2>&1 | tee "$LOG_FILE"
EXIT_CODE=${PIPESTATUS[0]}
set -e

echo "exit_code=${EXIT_CODE}" >> "$META_FILE"

if [[ -d test-results ]]; then
  tar -czf "openclaw-test-runs/test-results-${TS}.tar.gz" test-results >/dev/null 2>&1 || true
fi
if [[ -d playwright-report ]]; then
  tar -czf "openclaw-test-runs/playwright-report-${TS}.tar.gz" playwright-report >/dev/null 2>&1 || true
fi

echo "[openclaw-e2e] finished with code ${EXIT_CODE}"
echo "[openclaw-e2e] artifacts: openclaw-test-runs/*${TS}*"
exit ${EXIT_CODE}
