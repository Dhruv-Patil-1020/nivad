# Acceptance criteria

Stage 0 copy of `playbook/ACCEPTANCE_CRITERIA.md`. The playbook file is unchanged. Every table has a Status column and an Evidence column for what this repository has actually shown. Where the playbook already had an Evidence column, that text is kept as "Required evidence". A criterion passes only with evidence: a command and its output, a test name and result, or a screenshot path. "Should work" is a fail.

Status values used here: `pass`, `todo`.

## Competition gates (G-COMP). Must all pass before submission

| ID | Criterion | Required evidence | Status | Evidence |
|---|---|---|---|---|
| C1 | Repository is public on GitHub | `gh repo view --json visibility` shows `PUBLIC`; URL opens in a logged-out browser | todo | — |
| C2 | `docker-compose.yml` at repo root | `ls docker-compose.yml` | pass | `ls -l docker-compose.yml` → `-rw-r--r-- 106 Nov 28 23:37 docker-compose.yml` (repo root). |
| C3 | Compose exposes the app port that reaches the app (`3000:3000` by default) | `docker compose config` shows ports; `curl -fsS http://localhost:3000` returns HTML containing `<html lang="mr"` and the app root | pass | `docker compose config` ports: `target: 3000`, `published: "3000"`, protocol tcp. `curl -fsS http://localhost:3000/` returned HTML starting `<!doctype html>` / `<html lang="mr">` and containing `<div id="root"></div>` (HTTP 200; nginx log `GET / HTTP/1.1" 200`). |
| C4 | Server binds to all interfaces in the container | nginx `listen 3000;` (no `127.0.0.1`); `docker compose exec nivad sh -c "netstat -tln \|\| ss -tln"` shows `0.0.0.0:3000` or `:::3000` | pass | `nginx.conf` has `listen 3000;` and no `127.0.0.1`. `docker compose exec nivad sh -c "netstat -tln || ss -tln"` printed `tcp 0 0 0.0.0.0:3000 0.0.0.0:* LISTEN`. `docker compose ps` ports: `0.0.0.0:3000->3000/tcp, [::]:3000->3000/tcp`. |
| C5 | Main screen loads (not a default nginx page or a blank page) | Playwright test `home.spec.ts` against `http://localhost:3000` finds the heading "निवड" and the start button | pass | `npx playwright test --project=docker` → `✓ 1 [docker] › tests/e2e/home.spec.ts:3:1 › home screen @smoke (566ms)` and `1 passed (2.0s)`. The test requires the heading "निवड" and the button "काय हवंय? — सुरू करा", and fails on console `error`. Screenshot `docs/screenshots/stage1-home-docker.png`. |
| C6 | Starts without secrets and without `.env` | Fresh clone in `/tmp`, no `.env` present, `docker compose up --build -d` succeeds; `.env.example` exists and contains only safe placeholders | pass | `git clone /Users/dhruvpatil/Projects/nivad /tmp/nivad-fresh` (2026-11-28 23:49 IST). No `.env` in the clone (`NO_ENV_OK`). `.env.example` is only the comment "Nothing is required. Optional: change the host port." and `NIVAD_PORT=3000`. In that clone, `E2E=0 bash scripts/verify-compose.sh` exit 0: `nivad-fresh-nivad-1` `Up 10 seconds (healthy)`, ports `0.0.0.0:3000->3000/tcp`, curl 200, then `docker compose down`. |
| C7 | No credentials committed | `scripts/check-secrets.sh` (git grep for key/token/secret/password patterns and `.env`) prints nothing suspicious | todo | — |
| C8 | 300+ meaningful original lines | `node scripts/count-lines.mjs` reports non-blank, non-comment lines in `src/` excluding tests and generated files; number written in README | todo | — |
| C9 | Core interaction works end to end | Playwright `flow-touch.spec.ts` passes in Docker build; video shows it live | todo | — |
| C10 | Video ≤ 3:00, public or unlisted, shows the product working | Dhruv checks duration and opens the link logged out | todo | — |
| C11 | Deck PDF readable with the four required sections | `deck/Nivad-pitch.pdf` opens; slide titles: "Problem and solution", "Who it is for", "Dependencies, costs, risks and fallbacks", "Launch plan" | todo | — |
| C12 | README instructions verified by following them literally | Final audit log in `docs/AUDIT_REPORT.md` | todo | — |

## Stage gates

### G0: Environment (Stage 0)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| E1 | Report lists versions of Node, npm, Docker, Compose, gh, ffmpeg, Chrome, and whether the Docker daemon runs. | pass | `node -v` → `v26.8.2`. `npm -v` → `12.1.0`. `docker --version` → `Docker version 29.8.1, build 4a63305`. `docker compose version` → `Docker Compose version v5.5.1`. `docker info` → Server Version `29.8.1` (daemon running; Containers: 3, Running: 0). Re-check `docker info --format '{{.ServerVersion}}'` → `ServerVersion=29.8.1`. `gh --version` → `gh version 2.103.2 (2026-10-23)`. `gh auth status` → active account `Dhruv-Patil-1020` on github.com. `ffmpeg -version \| head -1` → `ffmpeg version 9.0.2 Copyright (c) 2000-2026 the FFmpeg developers`. `ls "/Applications/Google Chrome.app"` → `Contents`. Chrome `--version` → `Google Chrome 158.0.8127.37`. |
| E2 | npm registry versions re-checked; differences from `TOOL_AND_LICENCE_AUDIT.md` recorded in `docs/DECISIONS.md`. | pass | `curl -sI https://registry.npmjs.org \| head -1` → `HTTP/2 200`. `npm view` version and licence for every listed package match the audit (see `docs/DECISIONS.md` D15). No version or licence difference. Peer ranges at those versions accept Vite 8.4.0, React 19.3.1, and Vitest 5.1.2. |
| E3 | Git repository initialised; `.gitignore` contains `node_modules`, `dist`, `.env`, `playbook/`, `assets-incoming/`, `test-results/`, `playwright-report/`. | pass | Was not a repository (`git status` → `fatal: not a git repository`). `git init -b main`. `.gitignore` is those entries plus `.env.*`, `!.env.example`, `blob-report/`, `coverage/`, `.DS_Store`, `*.log`. `git check-ignore -v playbook/00_START_HERE.md assets-incoming docs/PROJECT_BRIEF.md` printed `.gitignore:6:playbook/` and `.gitignore:7:assets-incoming/` and no line for `docs/PROJECT_BRIEF.md` (exit 0). `git check-ignore -q -- .env.example` exit 1 (not ignored). `git check-ignore -v -- docs/screenshots/foo.png docs/PROJECT_BRIEF.md` exit 1 (neither ignored). |
| E4 | `docs/` skeleton created with the eight memory files. | pass | `ls -1 docs` includes `PROJECT_BRIEF.md`, `ARCHITECTURE.md`, `TASKS.md`, `ACCEPTANCE_CRITERIA.md`, `TEST_PLAN.md`, `RISK_REGISTER.md`, `DECISIONS.md`, `SESSION_HANDOFF.md`, and also `AUDIO_TEST_LOG.md` and `MARATHI_STRINGS.md`. |
| E5 | Nothing outside `~/Projects/nivad` modified. | pass | `pwd` → `/Users/dhruvpatil/Projects/nivad`. Created paths are `.git/`, `.gitignore`, `docs/`, and empty `assets-incoming/`. `git status --porcelain --ignored=matching` shows only `?? .gitignore`, `?? docs/`, `!! assets-incoming/`, `!! playbook/`. `playbook/` was not edited. |

### G1: Foundation (Stage 1)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| F1 | `npm run dev` serves the Home screen; `npm run build` succeeds with zero TypeScript errors (`npm run typecheck`). | pass | `npm run typecheck` exit 0 (`tsc --noEmit`, no error lines). `npm run build` exit 0: `vite v8.4.0` `✓ built in 282ms`. `npm run dev` (`vite --host`) printed `Local: http://localhost:5173/`. Playwright `npx playwright test --project=default` → `✓ 1 [default] › tests/e2e/home.spec.ts:3:1 › home screen @smoke (346ms)`, `1 passed (4.3s)`. Screenshot `docs/screenshots/stage1-home-dev.png`. |
| F2 | Tokens from `DESIGN_SYSTEM.md` exist in `src/styles/tokens.css` and are used via Tailwind `@theme`. | pass | `src/styles/tokens.css` defines the section 2–4 variables (`--color-bg` through `--color-focus`, type, radius, motion, focus). `src/styles/global.css` maps them in `@theme inline`. Built `dist/assets/index-DBKQsJ8X.css` contains `:root{--color-bg:#fbf7f0;...}` and utilities such as `.bg-bg{background-color:var(--color-bg)}`. Computed body background `rgb(251, 247, 240)`. |
| F3 | Noto Sans Devanagari is self-hosted (no request to Google Fonts in the network log). | pass | Dev requests: `http://localhost:5173/node_modules/@fontsource-variable/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-wght-normal.woff2` and the latin subset. Docker requests: `http://localhost:3000/assets/noto-sans-devanagari-devanagari-wght-normal-DWI_L5Cu.woff2` and the latin file. No request URL contained `fonts.googleapis.com` or `fonts.gstatic.com`. `document.fonts` reported family `Noto Sans Devanagari Variable` status `loaded`. Computed `font-family` on `body` and the heading: `"Noto Sans Devanagari Variable", system-ui, sans-serif`. |
| F4 | Home screen shows the wordmark, person name, start button, navigation, footer disclaimer; empty and error states exist as components. | pass | Home renders heading "निवड", pill "आबा", button "काय हवंय? — सुरू करा" (72px tall, full content column), buttons वस्तू / इतिहास / सेटिंग्ज / थेट विचारा, status "आवाजाने निवड — खात्री घरच्यांकडून", footer "संवादासाठी मदत · उपचार नाही". Those four nav targets and the start button open an `EmptyState` with "मागे". `ErrorBanner` is `role="alert"` (Vitest). `LiveRegion` is `aria-live`. Vitest `8 passed`. Screenshots under `docs/screenshots/`. |
| F5 | C2–C6 pass already (Docker builds and serves Home on 3000). | pass | C2, C3, C4, C5, and C6 all pass (see those rows). `bash scripts/verify-compose.sh` in the repo exit 0: image built, `Up 10 seconds (healthy)`, curl saw `lang="mr"` and `id="root"`, then `docker compose down`. `e2e smoke skipped` because `E2E` was unset; the docker Playwright run is the C5 evidence. |
| F6 | README v0 with run instructions; first commit `chore: foundation`. | pass | `README.md` has the one-line pitch, "Run with Docker" (`docker compose up --build`, http://localhost:3000), "Run for development" (`npm ci`, `npm run dev`), and "Status: work in progress", plus the disclaimer "Nivad संवादासाठी मदत आहे; उपचार नाही." The stage prompt required the commit message `feat: stage 1 foundation, tokens, home, docker`. That is the message on this commit. The playbook wording `chore: foundation` was not used. Hash: `git log -1 --format=%H` (this file is inside that commit). |

### G2: Inventory (Stage 2)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| I1 | Add item: photo via camera/gallery (`FileTrigger`, `defaultCamera="environment"`), label, category, optional recording; save persists in IndexedDB. | pass | `npx playwright test --project=default` (2026-11-29 00:40 IST): `✓ 2 [default] › tests/e2e/inventory.spec.ts:47:1 › add, reload, edit, and delete an item with a photo (1.1s)`. The test requires `input[type="file"][capture="environment"]` with `accept="image/*"`, sets `tests/fixtures/images/test-object.jpg` on the gallery input (no `capture`), fills "छत्री", chooses वापरायची वस्तू, and saves. The recording test in the same run saves a family clip. |
| I2 | Edit and delete (with confirm dialog) work; deleting removes Blobs. | pass | Same Playwright run: the photo test renames छत्री to मोठी छत्री, opens काढून टाका, confirms inside the dialog, then `मोठी छत्री` count is 0 and काठी is still listed. Vitest `src/storage/items.test.ts` adds a photo blob and a recording blob, deletes the row, and expects `db.items.toArray()` to be `[]`. |
| I3 | Data survives reload (Playwright `inventory.spec.ts`: add → reload → item still listed with photo). | pass | Same photo test: after save it reloads, opens वस्तू again, and polls the छत्री `<img>` until `naturalWidth > 0`. That test passed in the 4-passed run. |
| I4 | Photos resized to ≤ 1024 px long edge, JPEG ~0.85, EXIF dropped by re-encoding. | pass | Vitest `src/storage/images.test.ts`: `fitWithin(2000, 1200, 1024)` is 1024×614; the canvas mock records `type: 'image/jpeg'` and `quality: 0.85`. Playwright `a wide photo is stored as a jpeg no wider than 1024 and without the source comment` passed (395ms). The fixture contains the bytes `NIVAD_EXIF_SHOULD_DROP`; the stored blob is asserted as jpeg, 1024 by 614, and those bytes are absent. |
| I5 | Seed inventory loads on first run only (not duplicated on reload); "reset demo data" exists in Settings. | pass | Vitest `items.test.ts`: `ensureSeed` twice, then twice in parallel, length stays `seedSpecs.length` (19). Deleting काठी and calling `ensureSeed` again does not bring it back. `resetDemoData` restores काठी, drops the added भाकरी, and keeps personName `आई`. App test opens सेटिंग्ज and finds the button डेमो डेटा पुन्हा भरा. |
| I6 | Unit tests for `storage/items.ts` with fake-indexeddb pass. | pass | `npm test` (Vitest 5.1.2, 2026-11-29 00:38 IST): `Test Files  10 passed (10)`, `Tests  25 passed (25)`. `src/test/setup.ts` imports `fake-indexeddb/auto`. `src/storage/items.test.ts` is in that run. |
| I7 | Recording works in Chrome (webm/opus) and records MIME; playback works after reload. | pass | Playwright default project uses installed Chrome (`channel: 'chrome'`) with `--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream`, and microphone permission. `✓ 4 [default] › tests/e2e/inventory.spec.ts:130:1 › a family recording plays after reload in Chrome (1.5s)`. The test records, requires the caregiver detail to match `/audio\/webm/i`, reloads, opens वस्तू, and asserts the stored `recordingMime` contains `audio/webm` and `opus`, `recordingBytes > 0`, then a `playing` event on a `blob:` URL. |

### G3: Scanning state machine and touch flow (Stage 3)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| S1 | `machine.test.ts` covers all 21 transition rules and the four invariants in `TECHNICAL_BLUEPRINT.md` §6; all pass. | todo | — |
| S2 | Communicate screen runs prompt → categories → items → read-back → confirm → result using touch only, with timers (Playwright `flow-touch.spec.ts`). | todo | — |
| S3 | "दुसरं काही" is last on every page and leads to next page or the something-else panel; "मागे" returns to categories. | todo | — |
| S4 | Rejection (नाही) and confirm timeout both return to scanning and log `rejected` / `unconfirmed-timeout`; neither creates a `confirmed` entry. | todo | — |
| S5 | थांबा from any state stops audio and returns home within 100 ms (unit test on reducer + Playwright click test). | todo | — |
| S6 | Direct guess (touch quick-list) jumps to read-back for the chosen item. | todo | — |
| S7 | If audio files are missing, the flow still advances (captions + estimated timing). | todo | — |
| S8 | The visible controls in every flow state match the DESIGN_SYSTEM §6.2 control matrix; थांबा is present in every run state (component test over all states). | todo | — |
| S9 | Touch flow specs run with `mode=touch` and never request the microphone. | todo | — |

### G4: Microphone switch (Stage 4)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| A1 | `detector.test.ts` covers: short burst → `burst`; < 150 ms → ignored; > 1500 ms → `sustained`; gap tolerance; cooldown; disarmed while playing + tail guard; adaptive floor. | todo | — |
| A2 | `calibration.test.ts` covers floor estimation, margin computation, low-separation warning. | todo | — |
| A3 | Playwright fake-mic tests (installed Chrome, `channel: "chrome"`): `ha-burst.wav` selects the option during the listening window; `silence.wav` never selects; `tv-babble.wav` produces no confirmed result; `ha-ha.wav` (two bursts) completes selection + confirmation in `voice` mode. | todo | — |
| A4 | Microphone denied → error state with one-tap switch to touch mode (Playwright with permission denied). | todo | — |
| A5 | No input device / `NotFoundError` handled the same way. | todo | — |
| A6 | `docs/AUDIO_TEST_LOG.md` has real-device results for every condition in `TECHNICAL_BLUEPRINT.md` §7.2, including false confirmed requests with TV on (target 0). If results are weak, the default mode is `voice-caregiver-confirm` and the README says so. | todo | — |
| A7 | UI shows the four layers distinctly: meter (sound), "ऐकलं" (possible response), "हे?" (selection), result (confirmed). | todo | — |

### G5: Marathi audio (Stage 5)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| M1 | `docs/MARATHI_STRINGS.md` marked reviewed by Dhruv before final generation. | todo | — |
| M2 | `scripts/tts/generate_clips.py` regenerates every clip in `public/audio/mr/` from `scripts/tts/phrases.json`; the voice file revision and sha256 are recorded in `scripts/tts/README.md`. | todo | — |
| M3 | Dhruv's chosen speaker ID recorded in `docs/DECISIONS.md`. | todo | — |
| M4 | Voice chain order works: family recording → Piper clip → Marathi `speechSynthesis` → visual-only; never an English voice (unit test on voice selection with a fake voice list). | todo | — |
| M5 | Family prompt recording ("काय हवंय आबा?") replaces the generic prompt when present. | todo | — |
| M6 | `ATTRIBUTION.md` credits Piper and the voice dataset (CC BY-SA 4.0). | todo | — |

### G6: Ranking (Stage 6)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| R1 | `ranking.test.ts`: bucket boundaries, score formula, ties, categories, pagination with "दुसरं काही" last. | todo | — |
| R2 | Only `confirmed` selections affect order (test). | todo | — |
| R3 | History screen shows "का पहिलं?" explanation for the top item. | todo | — |

### G7: Caregiver speech (Stage 7, P2)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| V1 | Hidden when unsupported; label "Google ऑनलाइन सेवा" visible when shown. | todo | — |
| V2 | Spoken label fills the text field (editable); spoken guess maps to an inventory item via `labels.ts` (unit-tested with Marathi variants), else shows "सापडलं नाही" (not found). | todo | — |
| V3 | Never runs while the switch is armed (test or code-level guard + manual check). | todo | — |

### G8: End-to-end quality (Stage 8)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| Q1 | `npm test` (Vitest) all green; `npx playwright test` all green; counts recorded. | todo | — |
| Q2 | axe: 0 serious/critical violations on the seven main screens. | todo | — |
| Q3 | Layout checked at 320×640, 360×800, 412×915, 800×360 (phone landscape), 768×1024 and 1280×800 via Playwright screenshots in `docs/screenshots/`. Each matches its row in DESIGN_SYSTEM §6.2; no horizontal overflow. | todo | — |
| Q4 | Keyboard-only run of the touch flow possible. | todo | — |
| Q5 | `prefers-reduced-motion` respected (Playwright `reducedMotion: 'reduce'` screenshot shows static ring). | todo | — |
| Q6 | No console errors during the flow (Playwright listens to `console` and fails on `error`). | todo | — |

### G9: Packaging (Stage 9)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| P1 | C1–C8 pass. `scripts/verify-compose.sh` and `scripts/fresh-clone-test.sh` exist and pass. | todo | — |
| P2 | README final: problem, one-line pitch, run steps, demo steps, what is real / not real, measured audio results, privacy, limits, licences, built-with-Wispr-Flow note (only if true), line count. | todo | — |
| P3 | Dependency licence summary in `docs/LICENCES.md`; no GPL/AGPL runtime dependencies. | todo | — |
| P4 | `docs/DEMO_SCRIPT.md` and deck text drafted. | todo | — |

### G10: Independent audit

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| G10 | All C-gates pass in a fresh clone run by a new session; `docs/AUDIT_REPORT.md` lists every check with its command output summary and any fixes made. | todo | — |
