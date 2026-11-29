#!/usr/bin/env bash
# Judge-style check: clone, refuse a tracked .env, then verify-compose with E2E=0.
# Only Docker and curl are required. Node is not.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
source="${1:-$root}"
dest="/tmp/nivad-fresh"

rm -rf "$dest"

if ! git clone "$source" "$dest"; then
  echo "FAIL"
  exit 1
fi

if [[ -e "$dest/.env" ]]; then
  echo "FAIL: .env is present in the fresh clone" >&2
  exit 1
fi

if ! (cd "$dest" && E2E=0 bash scripts/verify-compose.sh); then
  echo "FAIL"
  exit 1
fi

echo "PASS"
