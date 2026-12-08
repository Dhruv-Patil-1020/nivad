# Release evidence

STATUS: PENDING FIELDWORK / REAL-DEVICE RUNS — NO RESULTS YET

Fill a cell from a command or a device run. Leave it blank until that run exists. Do not copy a pass from an older audit.

## Known remote baseline

These are the published refs, not a claim that this working tree is deployed.

| Item | Value |
|---|---|
| `origin/main` | `3bae6be` |
| GitHub Pages (`gh-pages`) | `c61e93a` (`deploy: main@3bae6be`) |
| Pages URL | https://dhruv-patil-1020.github.io/nivad/ |
| This working tree | Sprint 1–2 changes are not that Pages deploy |

## Commands

| Command | When run (IST) | Exit | Result |
|---|---|---|---|
| `npm run build` | | | |
| `npm test` | | | |
| `npm run verify:clips` | | | |
| `npm run lines` | | | |
| `bash scripts/check-secrets.sh` | | | |
| `node scripts/contrast-check.mjs` | | | |
| Playwright, non-Docker projects | | | |
| `docker info` | | | |
| `docker compose up --build -d` | | | |
| Playwright `--project=docker` | | | |
| `bash scripts/fresh-clone-test.sh` | | | |

## Commit and Pages for the release itself

| Field | Value |
|---|---|
| release_commit_sha | |
| pages_commit_sha | |

## Records

| Record | Path |
|---|---|
| Device matrix | `docs/eval/finale-device-matrix.csv` |
| Fault injection | `docs/eval/finale-fault-injection.json` |
| Field day | `docs/field/2026-12-09/` |
| Operations | `docs/operations/` |
| Wispr chain | `docs/build-evidence/wispr-flow-chain.md` |

Deck PDF `deck/Nivad-pitch.pdf` and the 30 Nov YouTube video are `PENDING REBUILD FOR FINAL FREEZE`.
