# Session handoff

Copied from `playbook/SESSION_HANDOFF.md` in Stage 0. A new session resumes from this file plus `git log`.

## Current state

- **Updated:** 2026-11-30 04:10 IST by session: public README (assistant in Cursor)
- **Current stage:** release. Audit fixes committed (`da4de63`, `4d63e25`, `f740979`, `01675c5`). Live link on GitHub Pages from the `gh-pages` branch (`scripts/deploy-pages.sh`, `scripts/verify-live.mjs`), deployed as `main@99c51c6`. `deploy-pages.sh` keeps the three gitignored family portraits out of that build. Deck PDF `deck/Nivad-pitch.pdf` (12 pages) from `deck/deck.html`. `README.md` is the short public page. The long check log stays in this file.
- **Open:** demo video (maintainer), real-room microphone rows. Object photos for the five provided items are in `public/demo/`.
- **Regression at release:** typecheck 0; Vitest 102/102; Playwright 68/68 (52.4 s).
- **Branch:** `main`. **Remote:** https://github.com/Dhruv-Patil-1020/nivad, PUBLIC. Push as the maintainer account through `gh auth git-credential` (plain `git push` authenticates as another account and is refused).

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
| M1 | Spoken strings reviewed by the maintainer, 2026-11-29 | — | Done | Re-review and regenerate if a string changes |
| Speaker | — | — | D20: Indic Tiny TTS male `mr_lim_M` is committed, approved by the maintainer 2026-11-30. Piper speaker 3 is in `/tmp/nivad-mr-backup-speaker3-20261130`. Speaker 0 remains in `/tmp/nivad-mr-backup-speaker0-20261129` | Do not regenerate with Piper unless the maintainer asks |
| A6 | Room microphone trials are blank | — | Default stays `voice-caregiver-confirm` | Fill `docs/AUDIO_TEST_LOG.md` |

## Decisions made this stage

- D17: speaker 0, temporary. D19: speaker 3 (`mrt_02624`) selected 2026-11-29, backup speaker 0. D20 (2026-11-30): those clips were replaced with Indic Tiny TTS male `mr_lim_M` after the maintainer listened. D18: demo object photos are CC BY 4.0 and have no faces. The five provided object photos are now in `public/demo/`.
- Voice chain: family recording, then manifest clip, then a Marathi browser voice, then a 150 ms tone. `piper-first` swaps the first two.
- Docker does not install Python or Piper.
- Ranking uses only confirmed selections. Order is fixed for a run at START.
- Stage 8: a saved clip plays without waiting for the speech-synthesis voice list. That list is checked only when there is no clip. `?testTiming=1` can then open the listen window while the fake-mic burst is still in the file.
- Person-facing primary is `#0b565a` so primary text on primary-soft stays at least 7:1.
- At 320 px the confirm choices stack the icon above the word so हो, नाही, and थांबा stay in one row.
- `?testTiming=1` caps read-back at 300 ms. `flow-touch.spec.ts` records `data-flow-state` in the page before it screenshots `possible`, so a slow screenshot cannot miss read-back and then let confirm time out.
- Stage 9: the repository is public at `https://github.com/Dhruv-Patil-1020/nivad`. The build was done with AI coding agents in Cursor and prompts were dictated with Wispr Flow.

## Speaker 3 check (2026-11-30)

This check found speaker 3 still committed. D20, later the same day, replaced `public/audio/mr/` with Indic Tiny TTS male `mr_lim_M`. The table below is the state before that replacement.

| What | File | Value |
|---|---|---|
| Stage 5 command | `scripts/tts/README.md` | `generate_clips.py --mode clips --speaker 3` |
| Synthesis | `scripts/tts/generate_clips.py` | `SynthesisConfig(speaker_id=speaker, length_scale=1.1)`; the module says the committed clips use speaker 3 |
| Decision | `docs/DECISIONS.md` D19 | speaker id **3** (`mrt_02624`); backup speaker 0 |
| Clips | commit `80a2ffc` | `public/audio/mr/*.mp3` replaced in that commit |
| Manifest | `public/audio/mr/manifest.json` | clip file, text, and `ms` only. No speaker field |
| App settings | `src/storage/settings.ts` | `voicePreference: 'family-first'` chooses the family recording before the Piper clip. It is not the Piper speaker id |

The local Piper config maps `"mrt_02624": 3`. Its `default_speaker_id` is 0. That command is not how the current clips were made. D20 is the current set.

## Object photos (2026-11-30)

Imported only the five provided files. Each was re-encoded with the long edge at most 1024 px (`scale` uses `min(1024, …)` on that edge), `sidedata=mode=delete`, `-map_metadata -1`, and JPEG `-q:v 3`. Checked bytes contain no `Exif`, `ICC_PROFILE`, or `XMP`.

| Provided file | Repo file | Seed | `seedPhotoUrl` |
|---|---|---|---|
| `cane.jpg` | `public/demo/stick.jpg` 1024×1024 | काठी | `demo/stick.jpg` |
| `glasses.jpg` | `public/demo/specs.jpg` 1024×1018 | चष्मा | `demo/specs.jpg` |
| `remote.jpg` | `public/demo/remote.jpg` 300×1024 | रिमोट | `demo/remote.jpg` |
| `phone.jpg` | `public/demo/phone.jpg` 428×1024 | फोन | `demo/phone.jpg` |
| `shawl.webp` | `public/demo/shawl.jpg` 768×1024 | not a seed item | none |

`src/domain/seed.ts` sets `seedPhotoUrl` only when the jpg is in `public/demo/`. At this import, no seed code was changed and typecheck was not re-run. Radio, water, tea, meal and fruit had a `photoFile` name and no file yet; those pictures were added in the next section, and the body rows and डॉक्टर gained a `photoFile`. Previous `phone.jpg`, `remote.jpg` and `specs.jpg` bytes were replaced. `.gitkeep` stays.

`npx vitest run src/domain/seed.test.ts` on 2026-11-30 02:03 IST: `Test Files  1 passed (1)` and `Tests  3 passed (3)`. A `vite-node` print of `buildSeedItems` set `demo/stick.jpg`, `demo/specs.jpg`, `demo/remote.jpg` and `demo/phone.jpg`, and left the other fifteen rows without `seedPhotoUrl`. `node deck/build-pdf.mjs` printed `wrote` `deck/Nivad-pitch.pdf` (12 pages). Slide 10 states the four seed photos and that the shawl is not a seed item.

## Familiar pictures (2026-11-30, later)

Pictures for the rows that still had only an icon. Each is a square JPEG, long edge 1024, metadata stripped. They are not photographs of the family's own things. `doctor.jpg` is a generated doctor in a white coat, not a real person. The family photographs are on this machine only, as gitignored `public/demo/son.jpg`, `daughter-in-law.jpg` and `grandson.jpg`. They are not in the commit. **डॉक्टर** stays the generated picture that is in the repository. A browser that already stored the seed needs **डेमो डेटा पुन्हा भरा**.

| Picture | Row |
|---|---|
| `radio.jpg` | रेडिओ |
| `water.jpg` | पाणी, steel tumbler |
| `tea.jpg` | चहा, milky chai |
| `meal.jpg` | जेवण, thali with bhakri, rice, dal, potato |
| `fruit.jpg` | फळं, banana, apple, orange |
| `hurts.jpg` | दुखतंय, a hand on a knee |
| `turn.jpg` | कूस बदलायची, someone turned in bed, face not shown |
| `bathroom.jpg` | बाथरूम, commode, tap and mug |
| `cold.jpg` | थंडी वाजते, a person from behind in a blanket |
| `hot.jpg` | गरम होतंय, a pedestal fan |
| `sleep.jpg` | झोपायचंय, a bed and pillow |
| `doctor.jpg` | डॉक्टर |

Checked 2026-11-30 02:33 IST. `npm run typecheck` exited 0. `npx vitest run src/domain/seed.test.ts` printed `Test Files  1 passed (1)` and `Tests  3 passed (3)`. A `vite-node` print listed 16 rows with a `seedPhotoUrl` and left मुलगा, सून and नातू as `-`. On the dev server at `http://127.0.0.1:3000/`, the वस्तू list loaded each new picture at `naturalWidth` 1024, and those three people had no `img`. `node deck/build-pdf.mjs` printed `wrote` `deck/Nivad-pitch.pdf`.

Checked again at 02:42 IST after the local family files were added. `npm run typecheck` exited 0. The same seed test printed `Tests  3 passed (3)`. `vite-node` printed `मुलगा demo/son.jpg`, `सून demo/daughter-in-law.jpg`, `नातू demo/grandson.jpg`, and `डॉक्टर demo/doctor.jpg`. A fresh page on `http://127.0.0.1:5174/` showed those four pictures. `git check-ignore` matched the three family files, and `git status` did not list them.

## Next tasks (in order)

1. Do not start Stage 10 from this session. C12 has no audit report. The public fresh-clone of `9c560e1` printed `PASS`.
2. The repository is public: `https://github.com/Dhruv-Patil-1020/nivad`. Visibility was changed only after the maintainer's second yes.
3. Wispr Flow is confirmed. The build was done with AI coding agents in Cursor and prompts were dictated with Wispr Flow.
4. A6 room log (run on this Mac 2026-11-29; see `docs/AUDIO_TEST_LOG.md`).
5. Stage 7 stays closed.

## Waiting on the maintainer

- GitHub and public visibility are done. `https://github.com/Dhruv-Patil-1020/nivad` is `PUBLIC`.
- Wispr Flow is confirmed. The build was done with AI coding agents in Cursor and prompts were dictated with Wispr Flow.
- Object photos are in, including the later household pictures. **मुलगा**, **सून** and **नातू** show gitignored local files on this machine (`son.jpg`, `daughter-in-law.jpg`, `grandson.jpg`). Those three files are not in the repository. `shawl.jpg` is not a seed item. A browser that already loaded the seed needs **डेमो डेटा पुन्हा भरा**.
- Nothing for the string review: the maintainer reviewed the rows on 2026-11-29.
- The manual audio checklist in `docs/AUDIO_TEST_LOG.md`. It is blank. No home-try note.

## Do not touch

- `playbook/` (read-only reference)
- Anything outside `~/Projects/nivad`
