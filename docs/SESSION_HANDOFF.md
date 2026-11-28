# Session handoff

Copied from `playbook/SESSION_HANDOFF.md` in Stage 0. A new session resumes from this file plus `git log`.

## Current state

- **Updated:** 2026-11-28 23:49 IST by session: build
- **Current stage:** 1, status PASS
- **Last passing gate:** G1 (F1, F2, F3, F4, F5, F6) and C2–C6
- **Last commit:** `feat: stage 1 foundation, tokens, home, docker` once that commit exists. This file is in it. Hash from `git log -1 --format=%H`.
- **Branch:** `main`
- **Remote:** none yet, visibility not published

## Evidence for the last gate

Stage 1 commands were run on 2026-11-28 about 23:35–23:47 IST. Quotes are the command output.

| Criterion | Command / test | Result (exact numbers) |
|---|---|---|
| F1 | `npm run typecheck`; `npm test`; `npm run build`; `npm run dev`; `npx playwright test --project=default` | typecheck exit 0. Vitest `Test Files 4 passed (4)`, `Tests 8 passed (8)`. Build `vite v8.4.0` `✓ built in 282ms`. Dev `Local: http://localhost:5173/`. Playwright `✓ 1 [default] › tests/e2e/home.spec.ts:3:1 › home screen @smoke (346ms)`, `1 passed (4.3s)`. |
| F2 | `src/styles/tokens.css`; built CSS; computed style | Tokens are in `tokens.css`. `@theme inline` is in `src/styles/global.css`. Built CSS has `--color-bg:#fbf7f0`. Body background `rgb(251, 247, 240)`. |
| F3 | Request log on dev and on port 3000 | Fonts loaded from this origin only (`@fontsource-variable/noto-sans-devanagari` woff2). No `fonts.googleapis.com` or `fonts.gstatic.com`. Computed family `"Noto Sans Devanagari Variable", system-ui, sans-serif`. `document.fonts` status `loaded`. |
| F4 | Vitest Home and App tests; screenshots | Heading "निवड", start button, four nav buttons, footer disclaimer. Other views use `EmptyState`. `ErrorBanner` test checks `role="alert"`. Screenshots: `docs/screenshots/stage1-home-dev.png`, `docs/screenshots/stage1-home-docker.png`. |
| F5 / C2–C5 | `ls docker-compose.yml`; `docker compose config`; `curl`; `docker compose exec` netstat; Playwright `--project=docker`; `bash scripts/verify-compose.sh` | Compose file is at the repo root. Config publishes `3000` to target `3000`. Curl HTML has `lang="mr"` and `id="root"`. netstat: `0.0.0.0:3000` LISTEN. Playwright docker: `✓ 1 [docker] › tests/e2e/home.spec.ts:3:1 › home screen @smoke (566ms)`, `1 passed (2.0s)`. verify-compose exit 0, container `Up 10 seconds (healthy)`, then down. `e2e smoke skipped` (E2E unset). |
| C6 | `git clone /Users/dhruvpatil/Projects/nivad /tmp/nivad-fresh`; `E2E=0 bash scripts/verify-compose.sh` | No `.env` (`NO_ENV_OK`). `.env.example` is the comment plus `NIVAD_PORT=3000`. verify-compose exit 0. `nivad-fresh-nivad-1` `Up 10 seconds (healthy)`, `0.0.0.0:3000->3000/tcp`, then down. |
| lines | `node scripts/count-lines.mjs` | `meaningful lines: 605`. C8 stays todo: the README does not yet record that number. |
| secrets | `bash scripts/check-secrets.sh` | `check-secrets: ok` |

## Tests actually run this stage

- Vitest: 8/8 passed (4 files), Vitest 5.1.2
- Playwright `--project=default`: 1/1 passed (`home screen @smoke`)
- Playwright `--project=docker`: 1/1 passed (`home screen @smoke`)
- typecheck: exit 0
- `npm install`: added 133 packages, 0 vulnerabilities, no peer-conflict failure. No `--force` or `--legacy-peer-deps`.
- Docker: daemon up, Server Version `29.8.1`. `bash scripts/verify-compose.sh` exit 0. Fresh clone `/tmp/nivad-fresh` had no `.env`; `E2E=0 bash scripts/verify-compose.sh` there also exit 0 (`Up 10 seconds (healthy)`).
- `bash scripts/check-secrets.sh` after the first commit: `check-secrets: ok`. `node scripts/count-lines.mjs`: `meaningful lines: 605`.
- Visual, installed Chrome via Playwright, 2026-11-28 23:42 IST: both screenshots. Body `rgb(251, 247, 240)`, start button 72px by 656px, background `rgb(11, 93, 90)`, white label. After Tab the active element was that button. Center-column pixels show a dark 3px ring (about `rgb(97, 96, 95)`) on the cream ground just outside the button, in both PNGs. At 320 CSS px, `scrollWidth` equals `innerWidth` (320). Console errors: none.
- Manual checks done by Dhruv: none this stage

## Known defects (not fixed)

| ID | Description | Severity | Workaround | Planned fix |
|---|---|---|---|---|
| — | none known in the Stage 1 UI | — | — | — |

Chrome’s `getComputedStyle` outline color on the focused button did not match the painted pixels (it reported a near-white value while the PNG center column is a dark ring). The screenshots are the evidence for the ring. Not treated as an app defect.

## Decisions made this stage

- No package version or licence change. Installed versions match D15.
- Vite config uses `defineConfig` from `vite` plus `/// <reference types="vitest/config" />`, which is what the Vitest 5 config page says for an existing Vite config.
- Commit message follows the stage prompt (`feat: stage 1 foundation, tokens, home, docker`), not the acceptance line `chore: foundation`.
- Home status line is the static string for `voice-caregiver-confirm`. Start and the four nav buttons open an empty screen.

## Next tasks (in order)

1. Stage 2 inventory (I1–I7). G1 is PASS.
2. Family review of `docs/MARATHI_STRINGS.md` (parallel; every row is still "no").
3. Object photos into `assets-incoming/` (parallel).

## Waiting on Dhruv

- 8–12 object photos in `assets-incoming/`. The directory exists and is empty.
- Review of `docs/MARATHI_STRINGS.md`. All rows are Reviewed: no.

## Do not touch

- `playbook/` (read-only reference)
- Anything outside `~/Projects/nivad`
