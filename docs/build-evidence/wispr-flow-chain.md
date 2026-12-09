# Wispr Flow chain

Session #1 is the 9 Dec 2026 pre-sleep dictation on this working tree. The screenshot file is not in the tree. Session #2 stays empty until real fieldwork.

## Session #1 — Sprint 2 dictation

| Field | Value |
|---|---|
| session | 1 |
| purpose | Real Sprint 2 dictation on this working tree |
| date_ist | 2026-12-09 02:35 IST |
| commit_sha | [FILL AFTER LOCAL COMMIT] |
| screenshot_ref | `docs/build-evidence/flow-session-01.png` [ATTACH SCREENSHOT AFTER COMMIT] |
| operator | Dhruv Patil |
| what_was_dictated | Verbatim block below |
| what_landed_in_the_tree | TV-bed onset in `src/audio/input/detector.ts` and crest on `LevelFramer` frames. Workbox precache deduped in `vite.config.ts` (118 entries, 0 duplicate URLs). A3 and C8 in `docs/ACCEPTANCE_CRITERIA.md`. Detector parameters in `docs/ARCHITECTURE.md` and `docs/DECK_TEXT_FINAL.md`. README sizes and the published-ref sentence. Unencrypted JSON backup note in Settings, README, and `docs/RISK_REGISTER.md`. This session log. |
| notes | Bench C level 0/36 → 9/36, YAMNet 4/36, personal 2/36, script FAIL. Bench A 18/21 and Bench B 16/17 on all three modes, personal recall drop 0 percentage points. Bench D TV-only bursts 0/0/0. `dist_cough_02` 6 / 1 / 0. Synthetic level 4/4, YAMNet 4/4. Workbox duplicate URLs 3 → 0. `npm test` 249 passed (59 files). TV-bed parameters are frozen for the unseen multi-speaker eval. No `git push`. |

### Verbatim dictated prompt

````
ROLE & CONTEXT
You are the audio/systems engineer for Nivad (निवड) on local `main` (`d5c45d4`).
This is our **Final Pre-Sleep Engineering Sprint**. Close the last 4 small engineering/doc gaps flagged in our latest blind audit (`TA-E004`, `TA-E006`, `TA-E009`, `TA-E010`) without breaking ANY passing benchmark or safety invariant.

HARD SAFETY, PRIVACY & SCOPE INVARIANTS (NON-NEGOTIABLE)
1. Caregiver-only `CONFIRM_YES` (`source === 'caregiver'`), `ignoredConfirmSounds`, independent clip-player + browser-TTS playback gate with 400 ms tail, and pre-lookup TTS cancellation guard MUST remain 100% intact.
2. **NO BENCHMARK REGRESSIONS:** Bench A MUST stay >= `18/21`, Bench B MUST stay >= `16/17` across all 3 modes (`0 pp` Personal recall drop, cough `dist_cough_02` <= `1` YAMNet / `0` Personal), Bench D TV-only burst accepts MUST stay `0/0/0`, `callBellVoiceHoldEnabled: false` MUST stay default, and ALL `mic-*` + `offline-pwa` + `filter-unavailable` Playwright specs MUST pass.
3. **DO NOT run **`git push`** or **`scripts/deploy-pages.sh` (`origin/main` `3bae6be` & `origin/gh-pages` `c61e93a` remain untouched).
4. Restore all Playwright-rewritten tracked `.png`s before finishing. ZERO `/Users/` paths, ZERO portraits in `dist/`, ZERO fabricated data.

THE 4 EXACT FIXES

1. **Rescue Bench C TV-On Sustained-Floor Lockup (**`TA-E006`** — **`0/36`** -> rescue >= 8 dB SNR regions)**
   - Root cause already identified in audit: in Bench C (`local-eval-audio/real-room-20261208/bench-c`), the continuous TV audio bed holds the level detector in a sustained state (`0/36` `INSUFFICIENT_SIGNAL`) even though `11/19` and `6/17` intended regions exceed `>= 8 dB SNR` above the TV bed.
   - Inspect `src/audio/input/detector.ts` and `scripts/eval-cascade.mjs`:
     * Add a clean short-window delta / onset escape (or adaptive percentile/median noise floor + re-arm when audio stays continuously elevated without a foreground spike) so a foreground `"हा"` burst rising cleanly (`>= 7–8 dB`) above a continuous TV bed emits a candidate burst to YAMNet & Personal MFCC, instead of staying permanently locked in `sustained` state.
     * Keep continuous TV-only beds (`mic-tv` E2E + Bench D `dist_tv_01` / `dist_tv_02`) strictly at `0/0/0`** burst false-accepts**!
   - Re-run `eval-cascade.mjs` on synthetic fixtures AND `--room` on `bench-a`, `bench-b`, `bench-c`, plus `eval-long-sound.mjs`.
   - **Strict honesty rule:** Update `docs/eval/real-room-20261209.md` with exact before-vs-after Bench A/B/C/D counts and explicitly label this as single-bedroom tuning whose parameters are now **FROZEN** for tomorrow's unseen multi-speaker (`>= 4` speakers) held-out eval. If Bench C improves partially (e.g., `15/36` or `22/36`), report the exact measured number truthfully—never inflate or relax TV-only safety!

2. **Deduplicate 3 Duplicate Workbox Precache URLs (**`TA-E004`**)**
   - Inspect `vite.config.ts`: eliminate the 3 duplicate URLs in Workbox's generated precache manifest (`121` entries / `118` unique -> `118` entries / `118` unique, `0` duplicates), while keeping `yamnet.tflite`, `audio_wasm_internal.wasm`, and all `40` Marathi MP3s precached and `0` portraits in `dist/`.

3. **Close All 4 Leftover Doc Contradictions + Unencrypted JSON Backup Privacy Note (**`TA-E004`**, **`TA-E010`**)**
   - `docs/ACCEPTANCE_CRITERIA.md`:
     * Update **A3** to match current caregiver-only `CONFIRM_YES` (`source === 'caregiver'`) + `ignoredConfirmSounds` (removing legacy 2-burst confirmation requirement).
     * Update **C8** from stale `5,782 LOC` to exact current `node scripts/count-lines.mjs` output.
   - `docs/ARCHITECTURE.md` & `docs/DECK_TEXT_FINAL.md`:
     * Replace stale `150 ms` min burst and unconditional `Music`-reject wording with exact current detector parameters (including the Bench C TV-on onset escape and vocal `Music`/`Singing` exception).
     * `README.md`:
     * Update exact `dist/` bytes from fresh `npm run build` and remove the stale phrase claiming 4 local clips are uncommitted.
   - **JSON Backup Privacy Note:** Add a concise 1-line Marathi privacy note near the backup export control (and 1 line in `README.md` / `docs/RISK_REGISTER.md`) noting that exported JSON backups are unencrypted files containing local recordings/photos and should be stored privately by the caregiver (keep `axe` & `320×640` layout passing).

4. **Log Real Wispr Flow Build Session #1 (**`docs/build-evidence/wispr-flow-chain.md`**, **`TA-E009`**)**
   - Populate **Session #1** in `docs/build-evidence/wispr-flow-chain.md` with:
     * Exact current IST date/time (`2026-12-09`),
     * Verbatim dictated prompt from above,
     * Screenshot placeholder `docs/build-evidence/flow-session-01.png` (mark `[ATTACH SCREENSHOT AFTER COMMIT]`),
     * Before/After measured Bench C (`0/36` -> exact new count), Bench A/B/D counts, Workbox duplicate count (`3 -> 0`), and `npm test` count.
     * Leave `Commit SHA` marked `[FILL AFTER LOCAL COMMIT]` and keep Session #2 (`>= 20`-case real-field defect) honestly marked `PENDING FIELDWORK`.

VERIFICATION COMMANDS TO RUN
1. `npm run build && node scripts/check-dist-invariants.mjs` (verify `0` portraits and `0` duplicate Workbox URLs in `dist/sw.js`)
2. `npm test && npm run verify:clips && node scripts/count-lines.mjs && bash scripts/check-secrets.sh && node scripts/contrast-check.mjs`
3. `node scripts/eval-cascade.mjs` (synthetic + `--room` `bench-a`, `bench-b`, `bench-c`) & `node scripts/eval-long-sound.mjs`
4. `CI=1 npx playwright test --reporter=line --project=default --project=offline-pwa --project=filter-unavailable --project=a11y --project=layout --project=mic-spike --project=mic-ha --project=mic-ha-off --project=mic-haha --project=mic-silence --project=mic-tv --project=mic-yamnet --project=mic-yamnet-reject --project=mic-reject --project=mic-personal --project=mic-personal-mismatch`
5. `git restore --worktree -- '*.png' && git status -sb`

REQUIRED REPORT FORMAT (CONCISE)
1. Exact `file:line` diff summary for Bench C TV-on fix, Workbox dedupe, doc sync, JSON backup note, and Wispr Session #1.
2. Honest Before-vs-After Audio Table (Synthetic, Bench A, Bench B, Bench C TV-on, Bench D TV-only, `eval-long-sound`).
3. Verbatim pass/fail counts (build + `0` duplicate Workbox URLs + `0` portraits, Vitest, `verify:clips`, `count-lines`, secrets, contrast, Playwright).
4. Clean `.png` status and confirmation of zero remote pushes.
````

## Session #2 — real-defect regression chain

PENDING FIELDWORK. At least 20 real defects, filled only after they are observed. No case count, no pass, and no fail are recorded here.

| Field | Value |
|---|---|
| session | 2 |
| purpose | Real-defect regression chain |
| date_ist | |
| commit_sha | |
| case_count | |
| screenshot_ref | |
| notes | PENDING FIELDWORK |

### Cases

| case_id | defect | expected | observed | evidence_ref |
|---|---|---|---|---|
