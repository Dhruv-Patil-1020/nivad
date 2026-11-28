# Session handoff

Copied from `playbook/SESSION_HANDOFF.md` in Stage 0. A new session resumes from this file plus `git log`.

## Current state

- **Updated:** 2026-11-29 01:45 IST by session: build
- **Current stage:** 3, status PASS for S1–S9 and the Docker touch flow
- **Last passing gate:** G3 (S1–S9). G1 and G2 remain PASS. C2–C6 re-checked. C9 Playwright in Docker passed. The public video in that row is not recorded.
- **Last commit:** `feat: stage 3 scanning state machine and touch flow`. This file is in that commit. Hash: `git log -1 --format=%H` on branch `main`.
- **Branch:** `main`
- **Remote:** none yet, visibility not published

## Evidence for the last gate

Commands were run on 2026-11-29 from 01:42 to 01:45 IST, after the last source edit. Quotes are the command output.

| Criterion | Command / test | Result |
|---|---|---|
| typecheck | `npm run typecheck` | Exit 0. `tsc --noEmit` printed no error lines. |
| Vitest | `npm test` | `Test Files  14 passed (14)` and `Tests  59 passed (59)`. Vitest `v5.1.2`. Duration `1.43s`. |
| Playwright | `npx playwright test --project=default` | `12 passed (11.2s)`. Home, inventory, flow-touch, flow-reject, flow-else, flow-guess, stop. |
| build | `npm run build` | `vite v8.4.0` `✓ built in 216ms`. |
| Docker | `bash scripts/verify-compose.sh` | Exit 0. `nivad-nivad-1` `Up 11 seconds (healthy)`, curl saw `lang="mr"` and `id="root"`, then `docker compose down`. `e2e smoke skipped`. |
| C9 touch | `npx playwright test tests/e2e/flow-touch.spec.ts --project=docker` | `✓ 2 [docker] › tests/e2e/flow-touch.spec.ts:4:1 › touch flow reaches a confirmed result without the microphone (3.0s)`. |

Playwright default lines from the last full run:

```
✓  5 [default] › tests/e2e/home.spec.ts:3:1 › home screen @smoke (1.0s)
✓  3 [default] › tests/e2e/flow-else.spec.ts:4:1 › दुसरं काही at item level opens the next page (2.3s)
✓  2 [default] › tests/e2e/flow-guess.spec.ts:4:1 › direct guess opens read-back for the chosen item (2.4s)
✓  8 [default] › tests/e2e/stop.spec.ts:10:1 › थांबा during speaking returns home (446ms)
✓  6 [default] › tests/e2e/inventory.spec.ts:47:1 › add, reload, edit, and delete an item with a photo (2.2s)
✓  4 [default] › tests/e2e/flow-reject.spec.ts:4:1 › नाही returns to the next item and logs a rejection (3.7s)
✓  1 [default] › tests/e2e/flow-touch.spec.ts:4:1 › touch flow reaches a confirmed result without the microphone (3.8s)
✓ 10 [default] › tests/e2e/inventory.spec.ts:110:1 › a wide photo is stored as a jpeg no wider than 1024 and without the source comment (612ms)
✓  9 [default] › tests/e2e/stop.spec.ts:16:1 › थांबा during listening returns home (1.1s)
✓ 11 [default] › tests/e2e/inventory.spec.ts:130:1 › a family recording plays after reload in Chrome (1.9s)
✓ 12 [default] › tests/e2e/stop.spec.ts:22:1 › थांबा during confirm returns home (2.5s)
✓  7 [default] › tests/e2e/flow-else.spec.ts:14:1 › दुसरं काही at category level opens the panel, and a known category is preselected (4.7s)
12 passed (11.2s)
```

Screenshots, Playwright Chrome (no browser MCP), default viewport: `docs/screenshots/stage3-scanning.png`, `docs/screenshots/stage3-possible.png`, `docs/screenshots/stage3-readback.png`, `docs/screenshots/stage3-confirm.png`, `docs/screenshots/stage3-result.png`.

## Tests actually run this stage

- Vitest: 59/59 passed (14 files), Vitest 5.1.2
- Playwright `--project=default`: 12/12 passed
- typecheck: exit 0
- `npm run build`: exit 0, `✓ built in 216ms`
- `bash scripts/verify-compose.sh`: exit 0, healthy, then down
- Docker Playwright: home smoke and `flow-touch.spec.ts` passed (`2 passed (3.9s)`)
- Copy of the tree at `/tmp/nivad-stage3` with no `.env`: `verify-compose.sh` exit 0

## Known defects (not fixed)

| ID | Description | Severity | Workaround | Planned fix |
|---|---|---|---|---|
| — | none that fail S1–S9 | — | — | — |

Notes, not gate failures:

- `public/audio/mr/` has no clips. The manifest is empty. Missing audio shows `या वस्तूचा आवाज नाही — रेकॉर्ड करा.` and waits `600 + 90 × characters`, capped at 300 ms when `?testTiming=1`.
- lucide-react 1.83.0 has `CircleQuestionMark`, not `CircleHelp`. The possible badge uses `CircleQuestionMark`.
- Item order is `defaultOrder` then Marathi collation. Score ranking is Stage 6.
- Browser speech is not wired. Stage 5 adds it.
- The microphone port does nothing. Voice modes still follow the touch path. The saved default stays `voice-caregiver-confirm`.
- "मागे" is the option before "दुसरं काही" on item pages, so "दुसरं काही" stays last.
- C9's public video is not recorded.

## Decisions made this stage

- The reducer is pure. `useFlowRunner` owns timers, audio, and the no-op mic port.
- `?testTiming=1` and `&mode=` are documented in the README. `mode` is ignored without `testTiming=1`.
- New Marathi keys for history and the guess filter are in `docs/MARATHI_STRINGS.md` with Reviewed: no.
- Stage 3 commit is on `main`.

## Next tasks (in order)

1. Stage 4 microphone switch (A1–A7). G3 touch flow is PASS. Do not start it until this handoff is the latest commit.
2. Family review of `docs/MARATHI_STRINGS.md` (every row is still "no").
3. Object photos into `assets-incoming/` (no faces). Then a photo-map proposal before any import.
4. Record the C9 / C10 video. The Docker touch flow already passes; the video does not exist.

## Waiting on Dhruv

- 8–12 object photos in `assets-incoming/`. The directory exists and is empty. Photo import is not waiting on a map, because there is nothing to map.
- Review of `docs/MARATHI_STRINGS.md`. All rows are Reviewed: no.
- A real-device microphone session for Stage 4. Not required to use the touch flow.

## Do not touch

- `playbook/` (read-only reference)
- Anything outside `~/Projects/nivad`
