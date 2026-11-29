# Session handoff

Copied from `playbook/SESSION_HANDOFF.md` in Stage 0. A new session resumes from this file plus `git log`.

## Current state

- **Updated:** 2026-11-29 11:54 IST by session: build
- **Current stage:** 6, PASS for R1–R3. Stage 5 M1 is still unreviewed. Speaker 0 is still temporary. A6 is still blank.
- **Last passing gate:** G6. G5 is PASS except M1. G4 is PASS except A6. G1–G3 remain PASS.
- **Last commit:** `feat: stage 6 deterministic time-of-day ranking and history`. This file is in that commit. Hash: `git log -1 --format=%H` on branch `main`.
- **Branch:** `main`
- **Remote:** none yet, visibility not published

## Evidence for the last gate

Commands for Stage 6 were run on 2026-11-29 after the ranking edit. Stage 5's clip run is the row below them.

| Criterion | Command / test | Result |
|---|---|---|
| typecheck | `npm run typecheck` | Exit 0. |
| Vitest | `npm test` | `Test Files  21 passed (21)` and `Tests  91 passed (91)`. Vitest `v5.1.2`. |
| Playwright | `npx playwright test --project=default` | `13 passed (18.2s)`. |
| build | `npm run build` | Exit 0. `vite v8.4.0` `✓ built in 166ms`. |
| clips | `generate_clips.py --mode clips --speaker 0` | `wrote 32 clips` to `public/audio/mr/`. `item_stick` manifest `ms` 964; ffprobe duration `0.963628`. |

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

## Next tasks (in order)

1. Stage 8 end-to-end quality, or Stage 7 only if G0–G6 and G8 are already PASS. G8 is not PASS yet, so Stage 7 stays closed.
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
