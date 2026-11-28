#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

tracked_env="$(git ls-files | grep -E '(^|/)\.env$' || true)"
if [[ -n "$tracked_env" ]]; then
  printf '%s\n' "$tracked_env"
  echo "FAIL: a .env file is tracked" >&2
  exit 1
fi

# POSIX form of the test-plan pattern. git grep -E does not treat \s as whitespace.
pattern='(api[_-]?key|secret|token|password|bearer)[[:space:]]*[:=]'

hits="$(git grep -nEi "$pattern" || true)"
if [[ -n "$hits" ]]; then
  printf '%s\n' "$hits"
  echo "FAIL: tracked file looks like a credential assignment" >&2
  exit 1
fi

echo "check-secrets: ok"
