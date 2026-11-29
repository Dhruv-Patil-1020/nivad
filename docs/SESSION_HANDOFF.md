# Session handoff

Copied from `playbook/SESSION_HANDOFF.md` in Stage 0. A new session resumes from this file plus `git log`.

## Current state

- **Updated:** 2026-11-29 13:53 IST by session: build
- **Current stage:** 9, PARTIAL. P2, P3, and P4 are met. P1 is not, because C1 is not public. C2–C8 pass. C12 is partial. Stage 10 is not open.
- **Last passing gate:** G8 (Q1–Q6). G9 is PARTIAL, not a pass. G6 remains PASS. G5 is PASS except M1. G4 is PASS except A6. G1–G3 remain PASS. G7 is not started.
- **Packaging commit that was cloned:** `08ec389f1f74b635627e19d3edfee7ddd01896f3`, message `docs: stage 9 packaging, README, licences, scripts`. This handoff update is a later docs commit and was not cloned again.
- **Branch:** `main`
- **Remote:** none. `git remote -v` printed nothing. `gh repo view --json visibility,url` printed `no git remotes found`. No repository was created. Nothing was pushed. Visibility was not changed.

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

## Stage 9 evidence so far

| Check | Command | Result |
|---|---|---|
| Secrets | `bash scripts/check-secrets.sh` | `check-secrets: ok`. No tracked `.env`. |
| Working tree before edits | `git status --porcelain=v1` | Empty. |
| `.env.example` | `cat .env.example` | Comment plus `NIVAD_PORT=3000`. |
| Large tracked files | `git ls-files \| xargs du -h \| sort -h \| tail -20` | Largest are `tests/fixtures/audio/silence.wav` and `tv-babble.wav` at 1.8M. |
| Lines | `node scripts/count-lines.mjs` | `meaningful lines: 5782` |
| Licences | `npm ls --omit=dev --all --json` | 22 production packages. No GPL or AGPL licence string. |
| Compose | `bash scripts/verify-compose.sh` | Exit 0 at 13:49 IST. Healthy. `e2e smoke skipped`. Then `docker compose down`. |
| Ports and HTML | `docker compose config`, curl | `published: "3000"`. `HTTP/1.1 200 OK`. `<html lang="mr">`. `id="root"`. |
| Bind | `docker compose exec nivad sh -c "netstat -tln \|\| ss -tln"` | `0.0.0.0:3000` LISTEN. |
| Home | `npx playwright test tests/e2e/home.spec.ts --project=docker` | `1 passed (1.5s)`. |
| Fresh clone | `bash scripts/fresh-clone-test.sh /Users/dhruvpatil/Projects/nivad` | 2026-11-29 13:52 IST. Printed `Cloning into '/tmp/nivad-fresh'...`, healthy `nivad-fresh-nivad-1` on `0.0.0.0:3000->3000/tcp`, `e2e smoke skipped`, `docker compose down`, then `PASS`. Clone HEAD `08ec389f1f74b635627e19d3edfee7ddd01896f3`. No `.env` in the clone. |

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
- Stage 9: no GitHub repository, no push, no visibility change. The build was done with AI coding agents in Cursor and prompts were dictated with Wispr Flow.

## Next tasks (in order)

1. Do not start Stage 10. G9 is PARTIAL. C1 is not public. C12 has no audit report. Fresh-clone of `08ec389` printed `PASS`.
2. After Dhruv says yes or no: create the GitHub repository or leave it local. A second yes is required before any public visibility change. Then push. None of that was done.
3. Wispr Flow is confirmed. The build was done with AI coding agents in Cursor and prompts were dictated with Wispr Flow.
4. Family review of `docs/MARATHI_STRINGS.md`. Speaker listen. A6 room log. Object photos.
5. Stage 7 stays closed. A6 and M1 are still open, so G4 and G5 are not fully PASS.

## Waiting on Dhruv

- GitHub: create the repository, yes or no. Not created.
- Public visibility: yes or no. Not changed.
- Wispr Flow is confirmed. The build was done with AI coding agents in Cursor and prompts were dictated with Wispr Flow.
- Object photos. `public/demo/` has no photos.
- Review of `docs/MARATHI_STRINGS.md`. Rows are still unreviewed.
- Listen to `spk0_readback.wav` through `spk8_readback.wav` and say whether speaker 0 stays.
- The manual audio checklist in `docs/AUDIO_TEST_LOG.md`. It is blank. No home-try note.

## Do not touch

- `playbook/` (read-only reference)
- Anything outside `~/Projects/nivad`
