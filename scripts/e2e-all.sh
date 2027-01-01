#!/usr/bin/env bash
# Runs the browser tests two times: with the mock API, and with a separate copy of the real shop.
# The backend project must be next to this one, or set STOREE_DIR. Arguments select spec files.
set -euo pipefail
cd "$(dirname "$0")/.."

backend=${STOREE_DIR:-../storee}
if [[ ! -f $backend/scripts/dev/e2e.sh ]]; then
  echo "BLOCKED: no storee project at $backend. Set STOREE_DIR." >&2
  exit 2
fi
status=0

echo "==> browser tests with the mock API"
E2E_PORT=5198 npm run -s test:e2e:mock -- "$@" || status=1

echo "==> starting a separate copy of the shop, this takes a few minutes"
log=$(mktemp)
coproc SHOP { E2E_DISPOSABLE=1 WEB_CORS_ALLOWED_ORIGINS=http://localhost:5199 bash "$backend/scripts/dev/e2e.sh" serve >"$log" 2>&1; }
shop=$SHOP_PID
input=${SHOP[1]}
stop() {
  # The reason this closes the input of the shop is because the shop then removes its containers and data by itself.
  eval "exec $input>&-"
  wait "$shop" 2>/dev/null || true
  rm -f "$log"
}
trap stop EXIT
until grep -q "STACK READY" "$log"; do
  if ! kill -0 "$shop" 2>/dev/null; then
    echo "BLOCKED: the separate shop did not start:" >&2
    # The reason these lines are left out is because the cleanup writes many of them after the real cause.
    grep -vE '^ *(Container|Volume|Network|Image) |^$' "$log" | tail -n 15 >&2 || true
    exit 1
  fi
  sleep 2
done

echo "==> browser tests with the real shop"
VITE_APP_API_URL=http://localhost:13001 E2E_MAILPIT_URL=http://localhost:18025 E2E_PORT=5199 \
  npm run -s test:e2e:live -- "$@" || status=1

if [[ $status == 0 ]]; then echo "==> ALL PASSED"; else echo "==> FAILED, see above"; fi
exit "$status"
