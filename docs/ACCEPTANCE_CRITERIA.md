# Acceptance criteria

Stage 0 copy of `playbook/ACCEPTANCE_CRITERIA.md`. The playbook file is unchanged. Every table has a Status column and an Evidence column for what this repository has actually shown. Where the playbook already had an Evidence column, that text is kept as "Required evidence". A criterion passes only with evidence: a command and its output, a test name and result, or a screenshot path. "Should work" is a fail.

Status values used here: `pass`, `todo`.

## Competition gates (G-COMP). Must all pass before submission

| ID | Criterion | Required evidence | Status | Evidence |
|---|---|---|---|---|
| C1 | Repository is public on GitHub | `gh repo view --json visibility` shows `PUBLIC`; URL opens in a logged-out browser | todo | — |
| C2 | `docker-compose.yml` at repo root | `ls docker-compose.yml` | pass | `ls -l docker-compose.yml` → `-rw-r--r--@ 1 dhruvpatil staff 106 Nov 28 23:37 docker-compose.yml` (repo root). Re-checked 2026-11-29 01:43 IST. |
| C3 | Compose exposes the app port that reaches the app (`3000:3000` by default) | `docker compose config` shows ports; `curl -fsS http://localhost:3000` returns HTML containing `<html lang="mr"` and the app root | pass | 2026-11-29 01:43 IST: `docker compose config` ports `target: 3000`, `published: "3000"`. `curl -fsS -D - http://localhost:3000/` → `HTTP/1.1 200 OK`, body starts `<!doctype html>` / `<html lang="mr">`. `bash scripts/verify-compose.sh` checked `lang="mr"` and `id="root"`. |
| C4 | Server binds to all interfaces in the container | nginx `listen 3000;` (no `127.0.0.1`); `docker compose exec nivad sh -c "netstat -tln \|\| ss -tln"` shows `0.0.0.0:3000` or `:::3000` | pass | 2026-11-29 01:43 IST: `docker compose exec nivad sh -c "netstat -tln || ss -tln"` printed `tcp 0 0 0.0.0.0:3000 0.0.0.0:* LISTEN`. `docker compose ps` ports: `0.0.0.0:3000->3000/tcp, [::]:3000->3000/tcp`. |
| C5 | Main screen loads (not a default nginx page or a blank page) | Playwright test `home.spec.ts` against `http://localhost:3000` finds the heading "निवड" and the start button | pass | 2026-11-29 01:43 IST, container up: `npx playwright test tests/e2e/home.spec.ts tests/e2e/flow-touch.spec.ts --project=docker` → `✓ 1 [docker] › tests/e2e/home.spec.ts:3:1 › home screen @smoke (459ms)`. |
| C6 | Starts without secrets and without `.env` | Fresh clone in `/tmp`, no `.env` present, `docker compose up --build -d` succeeds; `.env.example` exists and contains only safe placeholders | pass | 2026-11-29 01:45 IST: tar copy of the tree to `/tmp/nivad-stage3` (no `.git`, no `node_modules`). `test ! -e .env` printed `NO_ENV_OK`. `E2E=0 bash scripts/verify-compose.sh` exit 0: `nivad-stage3-nivad-1` `Up 10 seconds (healthy)`, ports `0.0.0.0:3000->3000/tcp`, curl 200 with `lang="mr"`, then `docker compose down`. `.env.example` is still only the comment and `NIVAD_PORT=3000`. This was a file copy, not `git clone`. |
| C7 | No credentials committed | `scripts/check-secrets.sh` (git grep for key/token/secret/password patterns and `.env`) prints nothing suspicious | todo | — |
| C8 | 300+ meaningful original lines | `node scripts/count-lines.mjs` reports non-blank, non-comment lines in `src/` excluding tests and generated files; number written in README | todo | — |
| C9 | Core interaction works end to end | Playwright `flow-touch.spec.ts` passes in Docker build; video shows it live | pass | 2026-11-29 01:43 IST, against the container: `✓ 2 [docker] › tests/e2e/flow-touch.spec.ts:4:1 › touch flow reaches a confirmed result without the microphone (3.0s)` and `2 passed (3.9s)`. The public video is not recorded. |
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
| S1 | `machine.test.ts` covers all 21 transition rules and the four invariants in `TECHNICAL_BLUEPRINT.md` §6; all pass. | pass | `npm test` 2026-11-29 01:42 IST: `Test Files  14 passed (14)`, `Tests  59 passed (59)`. `src/domain/flow/machine.test.ts` is in that run: rules 1–21, else-last on every page, result only from confirm, no `armMic` while speaking, STOP from every state. A verbose run the same night listed each rule test as passed. |
| S2 | Communicate screen runs prompt → categories → items → read-back → confirm → result using touch only, with timers (Playwright `flow-touch.spec.ts`). | pass | `npx playwright test --project=default` 2026-11-29: `✓ 1 [default] › tests/e2e/flow-touch.spec.ts:4:1 › touch flow reaches a confirmed result without the microphone (3.8s)`. URL `/?testTiming=1&mode=touch`. History then shows one confirmed काठी. |
| S3 | "दुसरं काही" is last on every page and leads to next page or the something-else panel; "मागे" returns to categories. | pass | Same Playwright run: `flow-else.spec.ts` item level opens रेडिओ (next page); category level opens नवीन वस्तू जोडा / पुन्हा सुरू करा; food preselects the खाणं-पिणं radio. Reducer rules 15–17 pass inside the 59 Vitest tests. |
| S4 | Rejection (नाही) and confirm timeout both return to scanning and log `rejected` / `unconfirmed-timeout`; neither creates a `confirmed` entry. | pass | Playwright `flow-reject.spec.ts` (3.7s): नाही shows चष्मा; history has 1 rejected काठी and 0 confirmed. Reducer rule 13: `CONFIRM_TIMEOUT` logs `unconfirmed-timeout` and does not enter `result`. `LISTEN_TIMEOUT` during confirm does not confirm. |
| S5 | थांबा from any state stops audio and returns home within 100 ms (unit test on reducer + Playwright click test). | pass | Reducer rule 18: STOP from confirm returns `{ kind: 'stopped' }` and the measured call was under 100 ms. `useFlowRunner.test.tsx`: STOP calls `audio.stop()`, sets audio idle, and a 30 s timer advance stays `stopped`. Playwright `stop.spec.ts`: थांबा during speaking (446ms), listening (1.1s), and confirm (2.5s) each returns the home button and finds no `[data-audio-state="playing"]`. |
| S6 | Direct guess (touch quick-list) jumps to read-back for the chosen item. | pass | Playwright `✓ 2 [default] › tests/e2e/flow-guess.spec.ts:4:1 › direct guess opens read-back for the chosen item (2.4s)`. Choosing काठी shows `काठी… बरोबर?` and reaches confirm. |
| S7 | If audio files are missing, the flow still advances (captions + estimated timing). | pass | `src/audio/output/clipManifest.ts` lists no keys. `voiceChain.test.ts` expects `none` and `600 + 90 × characters`. The touch flow above completed with no mp3 files. The scanning screenshot shows the caption `या वस्तूचा आवाज नाही — रेकॉर्ड करा.` |
| S8 | The visible controls in every flow state match the DESIGN_SYSTEM §6.2 control matrix; थांबा is present in every run state (component test over all states). | pass | `src/ui/screens/CommunicateView.test.tsx`: थांबा on prompt, both scan phases, possible, readback, confirm, result, something-else, paused, and error. Scan shows दुसरं काही; confirm shows हो and नाही; paused shows पुन्हा सुरू करा; error shows स्पर्श वापरा. Enter does not call हो until that button is clicked. |
| S9 | Touch flow specs run with `mode=touch` and never request the microphone. | pass | `tests/e2e/touch.ts` loads `/?testTiming=1&mode=touch` and wraps `getUserMedia`. `flow-touch`, `flow-reject`, `flow-else`, and `flow-guess` assert the wrap was not called. Those tests passed in the 12-test Playwright run. |

### G4: Microphone switch (Stage 4)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| A1 | `detector.test.ts` covers: short burst → `burst`; < 150 ms → ignored; > 1500 ms → `sustained`; gap tolerance; cooldown; disarmed while playing + tail guard; adaptive floor. | pass | 2026-11-29: `npm test` includes `src/audio/input/detector.test.ts`. The cases above passed inside `Tests  77 passed (77)`. |
| A2 | `calibration.test.ts` covers floor estimation, margin computation, low-separation warning. | pass | Same Vitest run. Median floor, margin clamped to 8–18, separation under 10 dB warns and recommends `voice-caregiver-confirm` or `touch`. |
| A3 | Playwright fake-mic tests (installed Chrome, `channel: "chrome"`): `ha-burst.wav` selects the option during the listening window; `silence.wav` never selects; `tv-babble.wav` produces no confirmed result; `ha-ha.wav` (two bursts) completes selection + confirmation in `voice` mode. | pass | 2026-11-29 `npx playwright test`: mic-ha, mic-haha, mic-silence, and mic-tv passed inside `30 passed (42.7s)`. The TV spec seeds a −60 dB floor and turns noise suppression off; see `docs/AUDIO_TEST_LOG.md`. |
| A4 | Microphone denied → error state with one-tap switch to touch mode (Playwright with permission denied). | pass | Same run: `mic-denied` passed. The page replaces `navigator.mediaDevices` with a `NotAllowedError`. स्पर्श वापरा then selects काठी. |
| A5 | No input device / `NotFoundError` handled the same way. | pass | `micStream.test.ts` maps `NotFoundError` and `OverconstrainedError` to the missing-mic sentence and स्पर्श वापरा. The error screen is the same control row as A4. |
| A6 | `docs/AUDIO_TEST_LOG.md` has real-device results for every condition in `TECHNICAL_BLUEPRINT.md` §7.2, including false confirmed requests with TV on (target 0). If results are weak, the default mode is `voice-caregiver-confirm` and the README says so. | todo | Automated rows are filled. The desktop and Android checklist has no Dhruv results yet. Default stays `voice-caregiver-confirm`. |
| A7 | UI shows the four layers distinctly: meter (sound), "ऐकलं" (possible response), "हे?" (selection), result (confirmed). | pass | `CommunicateView.test.tsx` finds the meter, ऐकलं, `[data-layer="selection"]`, and the caregiver line ‘हा’ ऐकलं — खात्री करा with हो/नाही. mic-ha shows the meter and the read-back line. mic-haha reaches `[data-layer="confirmed"]`. |

### G5: Marathi audio (Stage 5)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| M1 | `docs/MARATHI_STRINGS.md` marked reviewed by Dhruv before final generation. | todo | 2026-11-29: every spoken row is still Reviewed: no. Dhruv explicitly asked to generate with speaker 0 anyway and not mark the rows reviewed. |
| M2 | `scripts/tts/generate_clips.py` regenerates every clip in `public/audio/mr/` from `scripts/tts/phrases.json`; the voice file revision and sha256 are recorded in `scripts/tts/README.md`. | pass | `generate_clips.py --mode clips --speaker 0` wrote 32 mp3s and `manifest.json`. Voice commit `7d1912925c997866f80a3948d2122926c87a6058`. onnx sha256 `c6a6e32a2e0791e0651a2df6758c46d06f1edf7c7041a0c2671657836343ccf0`. json sha256 `69f67397abae6715d0f44366437817d7cbf8b3d72fe293be07d712f5979b05cc`. |
| M3 | Dhruv's chosen speaker ID recorded in `docs/DECISIONS.md`. | pass | D17: speaker 0, temporary, not listened to. Backlog is to replace it after Dhruv hears the readback samples. |
| M4 | Voice chain order works: family recording → Piper clip → Marathi `speechSynthesis` → visual-only; never an English voice (unit test on voice selection with a fake voice list). | pass | `voiceChain.test.ts`: family before clip; piper-first swaps them; `mr-IN` speaks; `en-US`, `hi-IN`, and an empty list fall through to the tone. |
| M5 | Family prompt recording ("काय हवंय आबा?") replaces the generic prompt when present. | pass | `buildFlowContext` with `promptRecording` keeps that blob and omits `seedClipKey`. |
| M6 | `ATTRIBUTION.md` credits Piper and the voice dataset (CC BY-SA 4.0). | pass | `ATTRIBUTION.md` names Piper GPL-3.0 as an offline tool, the voice commit, OpenSLR-64 CC BY-SA 4.0, and the clips as CC BY-SA 4.0. |

### G6: Ranking (Stage 6)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| R1 | `ranking.test.ts`: bucket boundaries, score formula, ties, categories, pagination with "दुसरं काही" last. | pass | 2026-11-29 `npm test`: `ranking.test.ts` covers 04:59/05:00, 10:59/11:00, 15:59/16:00, 20:59/21:00, the score formula, defaultOrder then Marathi collation, category sums, and pages that end मागे then दुसरं काही. Vitest `21` files, `91` tests. |
| R2 | Only `confirmed` selections affect order (test). | pass | Same file: rejected and unconfirmed-timeout rows score 0 and do not outrank a confirmed item. |
| R3 | History screen shows "का पहिलं?" explanation for the top item. | pass | `History.test.tsx` renders the heading का पहिलं? and `चहा: … वेळा निवडलं · एकूण 1`. |

### G7: Caregiver speech (Stage 7, P2)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| V1 | Hidden when unsupported; label "Google ऑनलाइन सेवा" visible when shown. | todo | — |
| V2 | Spoken label fills the text field (editable); spoken guess maps to an inventory item via `labels.ts` (unit-tested with Marathi variants), else shows "सापडलं नाही" (not found). | todo | — |
| V3 | Never runs while the switch is armed (test or code-level guard + manual check). | todo | — |

### G8: End-to-end quality (Stage 8)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| Q1 | `npm test` (Vitest) all green; `npx playwright test` all green; counts recorded. | pass | 2026-11-29 13:29 IST. `npm test`: `Test Files  24 passed (24)`, `Tests  97 passed (97)`, 0 failed. `npx playwright test`: `66 passed (46.9s)`, 0 failed. default 30, docker 30, mic-spike 1, mic-ha 1, mic-haha 1, mic-silence 1, mic-tv 1, mic-denied 1. The run before the read-back log fix had failed `flow-touch.spec.ts` on default only (1 failed, 65 passed). |
| Q2 | axe: 0 serious/critical violations on the seven main screens. | pass | `a11y.spec.ts` passed on default and docker inside the `66 passed (46.9s)` run. It fails on any serious or critical axe result. Screens: Home, Communicate scanning, Communicate confirm, Result, Inventory, ItemEditor, Calibration, Settings. 0 serious or critical. |
| Q3 | Layout checked at 320×640, 360×800, 412×915, 800×360 (phone landscape), 768×1024 and 1280×800 via Playwright screenshots in `docs/screenshots/`. Each matches its row in DESIGN_SYSTEM §6.2; no horizontal overflow. | pass | `layout.spec.ts` passed for all six sizes on default and docker in the `66 passed (46.9s)` run. Screenshots: `docs/screenshots/layout-<w>x<h>-communicate.png` and `layout-<w>x<h>-confirm.png`. Phone and tablet portrait use the 42vh and 48vh frames. Phone landscape and desktop use the two-column rows. Person buttons are at least 96 px, and at least 72 px at 800×360. `scrollWidth` stays within `innerWidth`. |
| Q4 | Keyboard-only run of the touch flow possible. | pass | `keyboard.spec.ts` passed on default and docker in the `66 passed (46.9s)` run. Tab reaches काय हवंय? — सुरू करा. Enter selects वापरायची वस्तू. Space selects काठी. Enter on हो reaches the result line आबांनी हे निवडलं. Escape during a run returns home. |
| Q5 | `prefers-reduced-motion` respected (Playwright `reducedMotion: 'reduce'` screenshot shows static ring). | pass | `reduced-motion.spec.ts` passed on default and docker in the `66 passed (46.9s)` run. The listening ring's computed `animationName` is `none`, and the `::after` ring has a border. Screenshot `docs/screenshots/reduced-motion-listening.png`. |
| Q6 | No console errors during the flow (Playwright listens to `console` and fails on `error`). | pass | `tests/e2e/fixture.ts` records console errors and page errors for every spec. The `66 passed (46.9s)` run includes the touch flow, the voice projects, and the docker project, and it failed on none. |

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
