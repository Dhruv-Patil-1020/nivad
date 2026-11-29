# Session handoff

Copied from `playbook/SESSION_HANDOFF.md` in Stage 0. A new session resumes from this file plus `git log`.

## Current state

- **Updated:** 2026-11-29 17:50 IST by session: release (assistant in Cursor)
- **Current stage:** release. Audit fixes committed (`da4de63`, `4d63e25`, `f740979`, `01675c5`). Live link on GitHub Pages from the `gh-pages` branch (`scripts/deploy-pages.sh`, `scripts/verify-live.mjs`). Deck PDF `deck/Nivad-pitch.pdf` (12 pages) from `deck/deck.html`.
- **Open:** demo video (Dhruv), real-room microphone rows, family string review (`docs/MARATHI_STRINGS.md`), optional object photos.
- **Regression at release:** typecheck 0; Vitest 102/102; Playwright 68/68 (52.4 s).
- **Branch:** `main`. **Remote:** https://github.com/Dhruv-Patil-1020/nivad, PUBLIC. Push as Dhruv-Patil-1020 through `gh auth git-credential` (plain `git push` authenticates as another account and is refused).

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
| Fresh clone | `bash scripts/fresh-clone-test.sh https://github.com/Dhruv-Patil-1020/nivad` | 2026-11-29 14:09 IST. Printed `Cloning into '/tmp/nivad-fresh'...`, healthy `nivad-fresh-nivad-1` `Up 10 seconds (healthy)` on `0.0.0.0:3000->3000/tcp`, `e2e smoke skipped`, `docker compose down`, then `PASS`. Clone HEAD `9c560e1abaffbb1a489dfcbe5ff0782bf5956648`. No `.env` in the clone. |

## Known defects (not fixed)

| ID | Description | Severity | Workaround | Planned fix |
|---|---|---|---|---|
| M1 | Spoken strings are not family-reviewed | — | Clips exist anyway | Dhruv marks the column, then regenerate if the text changes |
| Speaker | — | — | Speaker 3 (`mrt_02624`) is committed; clip pronunciation approved by a fluent Marathi speaker 2026-11-29. Backup speaker 0 clips are in `/tmp/nivad-mr-backup-speaker0-20261129` outside the repo | Switch to speaker 0 only if Dhruv requests it |
| A6 | Room microphone trials are blank | — | Default stays `voice-caregiver-confirm` | Fill `docs/AUDIO_TEST_LOG.md` |

## Decisions made this stage

- D17: speaker 0, temporary. D19: speaker 3 (`mrt_02624`) selected 2026-11-29, backup speaker 0. D18: future demo photos are CC BY 4.0; none are in the repo; no faces.
- Voice chain: family recording, then manifest clip, then a Marathi browser voice, then a 150 ms tone. `piper-first` swaps the first two.
- Docker does not install Python or Piper.
- Ranking uses only confirmed selections. Order is fixed for a run at START.
- Stage 8: a saved clip plays without waiting for the speech-synthesis voice list. That list is checked only when there is no clip. `?testTiming=1` can then open the listen window while the fake-mic burst is still in the file.
- Person-facing primary is `#0b565a` so primary text on primary-soft stays at least 7:1.
- At 320 px the confirm choices stack the icon above the word so हो, नाही, and थांबा stay in one row.
- `?testTiming=1` caps read-back at 300 ms. `flow-touch.spec.ts` records `data-flow-state` in the page before it screenshots `possible`, so a slow screenshot cannot miss read-back and then let confirm time out.
- Stage 9: the repository is public at `https://github.com/Dhruv-Patil-1020/nivad`. The build was done with AI coding agents in Cursor and prompts were dictated with Wispr Flow.

## Next tasks (in order)

1. Do not start Stage 10 from this session. C12 has no audit report. The public fresh-clone of `9c560e1` printed `PASS`.
2. The repository is public: `https://github.com/Dhruv-Patil-1020/nivad`. Visibility was changed only after Dhruv's second yes.
3. Wispr Flow is confirmed. The build was done with AI coding agents in Cursor and prompts were dictated with Wispr Flow.
4. Family review of `docs/MARATHI_STRINGS.md`. A6 room log. Object photos.
5. Stage 7 stays closed. A6 and M1 are still open, so G4 and G5 are not fully PASS.

## Waiting on Dhruv

- GitHub and public visibility are done. `https://github.com/Dhruv-Patil-1020/nivad` is `PUBLIC`.
- Wispr Flow is confirmed. The build was done with AI coding agents in Cursor and prompts were dictated with Wispr Flow.
- Object photos. `public/demo/` has no photos.
- Review of `docs/MARATHI_STRINGS.md`. Rows are still unreviewed.
- The manual audio checklist in `docs/AUDIO_TEST_LOG.md`. It is blank. No home-try note.

## Do not touch

- `playbook/` (read-only reference)
- Anything outside `~/Projects/nivad`
