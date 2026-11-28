#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

echo "1. docker compose config"
docker compose config >/dev/null

echo "2. docker compose up --build -d"
docker compose up --build -d

port="${NIVAD_PORT:-3000}"
url="http://localhost:${port}/"
html="$(mktemp)"
cleanup() {
  rm -f "$html"
}
trap cleanup EXIT

echo "3. wait for ${url}"
ready=0
for _ in $(seq 1 60); do
  if curl -fsS "$url" -o "$html"; then
    ready=1
    break
  fi
  sleep 1
done
if [[ "$ready" -ne 1 ]]; then
  echo "FAIL: ${url} did not respond within 60s" >&2
  docker compose logs --no-color | tail -50 >&2 || true
  exit 1
fi

echo "4. HTML contains lang=mr and id=root"
if ! grep -q 'lang="mr"' "$html"; then
  echo 'FAIL: HTML is missing lang="mr"' >&2
  exit 1
fi
if ! grep -q 'id="root"' "$html"; then
  echo 'FAIL: HTML is missing id="root"' >&2
  exit 1
fi

echo "5. wait until healthy, then docker compose ps"
healthy=0
status=""
for _ in $(seq 1 60); do
  status="$(docker compose ps --format '{{.Status}}')"
  if grep -q '(healthy)' <<<"$status"; then
    healthy=1
    break
  fi
  if grep -q '(unhealthy)' <<<"$status"; then
    echo "FAIL: container unhealthy" >&2
    printf '%s\n' "$status" >&2
    docker compose logs --no-color | tail -50 >&2 || true
    exit 1
  fi
  sleep 1
done
if [[ "$healthy" -ne 1 ]]; then
  echo "FAIL: container not healthy after 60s: ${status}" >&2
  exit 1
fi
docker compose ps

echo "6. logs"
docker compose logs --no-color | tail -50

if [[ "${E2E:-0}" == "1" && -d node_modules ]]; then
  echo "7. e2e smoke"
  npm run test:e2e:docker -- --grep @smoke
else
  echo "e2e smoke skipped"
fi

echo "8. docker compose down"
docker compose down
