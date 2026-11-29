# Session handoff

Copied from `playbook/SESSION_HANDOFF.md` in Stage 0. A new session resumes from this file plus `git log`.

## Current state

- **Updated:** 2026-11-29 11:50 IST by session: build
- **Current stage:** 5. M2–M6 PASS. M1 is not done: every spoken row in `docs/MARATHI_STRINGS.md` is still Reviewed: no. Clips were generated anyway, on request, with temporary speaker 0.
- **Last passing gate:** G5 except M1. G4 is PASS except A6. G1–G3 remain PASS.
- **Last commit:** `feat: stage 5 Marathi clips, family voice prompt and strict voice chain`. This file is in that commit. Hash: `git log -1 --format=%H` on branch `main`.
- **Branch:** `main`
- **Remote:** none yet, visibility not published

## Evidence for the last gate

Commands were run on 2026-11-29 after clip generation.

| Criterion | Command / test | Result |
|---|---|---|
| typecheck | `npm run typecheck` | Exit 0. |
| Vitest | `npm test` | `Test Files  18 passed (18)` and `Tests  82 passed (82)`. Vitest `v5.1.2`. Duration `2.47s`. |
| Playwright | `npx playwright test --project=default` | `13 passed (19.4s)`, including `clips.spec.ts` (seed mp3 responses are `audio/mpeg`). |
| build | `npm run build` | Exit 0. `vite v8.4.0` `✓ built in 296ms`. |
| Docker | `bash scripts/verify-compose.sh` | Exit 0. `nivad-nivad-1` `Up 11 seconds (healthy)`, then `docker compose down`. `e2e smoke skipped`. |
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

## Next tasks (in order)

1. Stage 6 ranking (R1–R3).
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
