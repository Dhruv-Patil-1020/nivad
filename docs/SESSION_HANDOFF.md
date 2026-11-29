# Session handoff

Copied from `playbook/SESSION_HANDOFF.md` in Stage 0. A new session resumes from this file plus `git log`.

## Current state

- **Updated:** 2026-11-29 13:31 IST by session: build
- **Current stage:** 8, PASS for Q1–Q6. Stage 5 M1 is still unreviewed. Speaker 0 is still temporary. A6 is still blank.
- **Last passing gate:** G8. G6 remains PASS. G5 is PASS except M1. G4 is PASS except A6. G1–G3 remain PASS. G7 is not started.
- **Last commit:** `test: stage 8 end-to-end, accessibility and layout verification`. This file is in that commit. Hash: `git log -1 --format=%H` on branch `main`.
- **Branch:** `main`
- **Remote:** none yet, visibility not published

## Evidence for the last gate

Commands for Stage 8 were re-run on 2026-11-29 13:29–13:31 IST after one test fix. The passing chain exited 0.

| Criterion | Command / test | Result |
|---|---|---|
| typecheck | `npm run typecheck` | Exit 0. `tsc --noEmit`. No error lines. |
| Vitest | `npm test` | `Test Files  24 passed (24)` and `Tests  97 passed (97)`. Vitest `v5.1.2`. Start at 13:29:30 IST. 0 failed. |
| Playwright | `npx playwright test` | `66 passed (46.9s)`. 0 failed. default 30, docker 30, and 1 each for mic-spike, mic-ha, mic-haha, mic-silence, mic-tv, mic-denied. |
| axe | `a11y.spec.ts` on default and docker | 0 serious or critical on Home, Communicate scanning, Communicate confirm, Result, Inventory, ItemEditor, Calibration, and Settings. |
| layout | `layout.spec.ts` | 320×640, 360×800, 412×915, 800×360, 768×1024, 1280×800. Screenshots `docs/screenshots/layout-<w>x<h>-communicate.png` and `layout-<w>x<h>-confirm.png`. No horizontal overflow. |
| keyboard | `keyboard.spec.ts` | Tab to start, Enter and Space through काठी, Enter on हो, Escape back to home. Passed on default and docker. |
| motion | `reduced-motion.spec.ts` | `animationName` `none`, static double ring. `docs/screenshots/reduced-motion-listening.png`. |
| console | shared fixture on every spec | The 66-test run failed on none, so no console error was reported. |
| contrast | `node scripts/contrast-check.mjs` | `25 pairs pass`. Lowest person-facing pair is confirm on confirm-soft at 7.02. Primary on primary-soft is 7.06. `--color-primary` is `#0b565a`. |
| build | `npm run build` | Exit 0. `vite v8.4.0` `✓ built in 261ms`. |
| compose | `bash scripts/verify-compose.sh` | Exit 0. Printed `e2e smoke skipped`, then `8. docker compose down`. |
| smoke | `npm run test:e2e:docker -- --grep @smoke` with compose up | `✓ 1 [docker] › tests/e2e/home.spec.ts:4:1 › home screen @smoke (527ms)` and `1 passed (1.2s)`. |

## Known defects (not fixed)

| ID | Description | Severity | Workaround | Planned fix |
|---|---|---|---|---|
| M1 | Spoken strings are not family-reviewed | — | Clips exist anyway | Dhruv marks the column, then regenerate if the text changes |
| Speaker | Speaker 0 was not listened to | — | Samples are in `assets-incoming/speakers/` | Dhruv picks another id and regenerates |
| A6 | Room microphone trials are blank | — | Default stays `voice-caregiver-confirm` | Fill `docs/AUDIO_TEST_LOG.md` |

## Decisions made this stage

- D17: speaker 0, temporary. D18: future demo photos are CC BY 4.0; none are in the repo; no faces.
- Voice chain: family recording, then manifest clip, then a Marathi browser voice, then a 150 ms tone. `piper-first` swaps the first two.
- Docker does not install Python or Piper.
- Ranking uses only confirmed selections. Order is fixed for a run at START.
- Stage 8: a saved clip plays without waiting for the speech-synthesis voice list. That list is checked only when there is no clip. `?testTiming=1` can then open the listen window while the fake-mic burst is still in the file.
- Person-facing primary is `#0b565a` so primary text on primary-soft stays at least 7:1.
- At 320 px the confirm choices stack the icon above the word so हो, नाही, and थांबा stay in one row.
- `?testTiming=1` caps read-back at 300 ms. `flow-touch.spec.ts` records `data-flow-state` in the page before it screenshots `possible`, so a slow screenshot cannot miss read-back and then let confirm time out.

## Next tasks (in order)

1. Stage 7 stays closed. Its prompt requires G0–G6 and G8 all PASS. G8 is PASS. A6 and M1 are still open, so G4 and G5 are not fully PASS.
2. Dhruv listens to the readback samples and replaces speaker 0 if he dislikes it.
3. Family review of `docs/MARATHI_STRINGS.md`.
4. A6 real-device log. Object photos into `assets-incoming/` (no faces), then a photo-map proposal.

## Waiting on Dhruv

- Listen to `spk0_readback.wav` through `spk8_readback.wav` and say whether speaker 0 stays.
- Review of `docs/MARATHI_STRINGS.md`. All rows are Reviewed: no.
- The manual audio checklist.
- 8–12 object photos. The directory exists and is empty of photos (speaker WAVs are there and gitignored).

## Do not touch

- `playbook/` (read-only reference)
- Anything outside `~/Projects/nivad`
