# Session handoff

Copied from `playbook/SESSION_HANDOFF.md` in Stage 0. A new session resumes from this file plus `git log`.

## Current state

- **Updated:** 2026-11-29 02:47 IST by session: build
- **Current stage:** 4. A1–A5 and A7 PASS. A6 is not done. The real-device rows in `docs/AUDIO_TEST_LOG.md` are blank.
- **Last passing gate:** G4 except A6. G1–G3 remain PASS. Touch specs still use `mode=touch`.
- **Last commit:** `feat: stage 4 vocal switch with calibration, gating and tests`. This file is in that commit. Hash: `git log -1 --format=%H` on branch `main`.
- **Branch:** `main`
- **Remote:** none yet, visibility not published

## Evidence for the last gate

Commands were run on 2026-11-29 after the last source edit. Quotes are the command output.

| Criterion | Command / test | Result |
|---|---|---|
| typecheck | `npm run typecheck` | Exit 0. `tsc --noEmit` printed no error lines. |
| Vitest | `npm test` | `Test Files  17 passed (17)` and `Tests  77 passed (77)`. Vitest `v5.1.2`. Duration `1.72s`. |
| Playwright | `npx playwright test` | `30 passed (42.7s)`. Default touch and inventory specs, mic-spike, mic-ha, mic-haha, mic-silence, mic-tv, mic-denied, and the docker project. |
| build | `npm run build` | Exit 0. `vite v8.4.0` wrote `dist/`. |
| Docker | `bash scripts/verify-compose.sh` | Exit 0. Health wait completed, curl ran, `e2e smoke skipped`, then `docker compose down`. |

Spike before integration, same Chrome flags, `ha-burst.wav`: quiet-window max −88.1 dBFS, burst-window max −18.2 dBFS. Recovery R7 was not needed.

## Tests actually run this stage

- Vitest: 77/77 passed (17 files), Vitest 5.1.2
- Playwright, all projects: 30/30 passed
- typecheck: exit 0
- `npm run build`: exit 0
- `bash scripts/verify-compose.sh`: exit 0, then down

## Known defects (not fixed)

| ID | Description | Severity | Workaround | Planned fix |
|---|---|---|---|---|
| — | A6 room trials are not done | — | Default stays `voice-caregiver-confirm` | Fill `docs/AUDIO_TEST_LOG.md` from the checklist, then apply the decision rule |

Notes, not gate failures:

- With noise suppression on, Chrome gates `tv-babble.wav` (mostly −180 dBFS, a few frames near −30). An earlier noise-only file with suppression on confirmed काठी. The passing TV spec stores suppression off and a −60 dB floor. The product default stays on until a room trial.
- `public/audio/mr/` still has no clips. Missing audio shows the caption and the estimated wait.
- Browser speech is not wired. Stage 5 adds it.
- C9's public video is not recorded.

## Decisions made this stage

- The detector is pure. `useVocalSwitch` owns the stream, the meter, and playback gating.
- Warm-up (300 ms) runs only when no calibrated floor is saved.
- One microphone owner. The recorder releases the switch before it captures.
- Factory default response mode stays `voice-caregiver-confirm`.
- New Marathi keys are in `docs/MARATHI_STRINGS.md` with Reviewed: no.

## Next tasks (in order)

1. Stage 5 Marathi audio (M1–M6). A6 can be filled in parallel and must be done before Stage 9.
2. Family review of `docs/MARATHI_STRINGS.md` (every row is still "no").
3. Object photos into `assets-incoming/` (no faces). Then a photo-map proposal before any import.
4. Record the C9 / C10 video.

## Waiting on Dhruv

- The manual checklist in `docs/AUDIO_TEST_LOG.md` (desktop Chrome and Android). Do not declare A6 before those rows are filled verbatim.
- 8–12 object photos in `assets-incoming/`. The directory exists and is empty.
- Review of `docs/MARATHI_STRINGS.md`. All rows are Reviewed: no.

## Do not touch

- `playbook/` (read-only reference)
- Anything outside `~/Projects/nivad`
