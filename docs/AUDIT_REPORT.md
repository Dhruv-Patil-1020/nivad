# Nivad release audit

Date: 29 Nov 2026 (session, IST evening).  
Commit audited: `e775078948bfd3473fa5192a08464aa03bcb9b20` on `main`.  
Remote: `https://github.com/Dhruv-Patil-1020/nivad.git`.  
Local `main` matched `origin/main` and the working tree was clean before this audit.  
The fresh clone was `/tmp/nivad-audit` at the same hash.

This session did not build the app. Findings below come from commands run here, files read here, or the browser session on `http://localhost:3000`. No code was changed. No commit was made. Playwright rewrote some committed screenshots while it ran; those files were restored with `git checkout --` so the only new files are this report and `docs/screenshots/audit-*.png`.

Fixes made: none.

Later the same day, after this audit, the committed clips were regenerated with speaker 3 and `ATTRIBUTION.md` was revised. The findings below still describe commit `e775078`.

## Part A — Competition gates

### A1. Visibility

```text
git remote get-url origin
https://github.com/Dhruv-Patil-1020/nivad.git

gh repo view --json visibility,url,defaultBranchRef,name,isPrivate
{"defaultBranchRef":{"name":"main"},"isPrivate":false,"name":"nivad","url":"https://github.com/Dhruv-Patil-1020/nivad","visibility":"PUBLIC"}
```

Logged-out fetch (no `gh` token, Python `urllib`): HTTP 200. The HTML title was the public nivad repository page. The word "private" in that HTML is GitHub's `api.github.com/_private/browser/stats` meta tag, not a private-repository banner.

### A2–A4. Fresh clone, no `.env`, Compose

`rm -rf /tmp/nivad-audit && git clone https://github.com/Dhruv-Patil-1020/nivad.git /tmp/nivad-audit`  
HEAD `e775078948bfd3473fa5192a08464aa03bcb9b20`.

`test ! -f .env` printed `no .env (good)`. `.env.example` is a comment plus `NIVAD_PORT=3000`.

`docker-compose.yml` is at the clone root. `docker compose config` publishes `"3000"` to container port 3000. Docker 29.8.1, Compose v5.5.1.

### A5–A7. Container, HTML, bind

`docker compose up --build -d` exit 0 (about 6 s; `npm run build` inside the image ran `tsc --noEmit` and Vite 8.4.0).

`curl -fsS http://localhost:3000/` succeeded on the first attempt. `docker compose ps`: `nivad-audit-nivad-1` healthy, `0.0.0.0:3000->3000/tcp`.

HTML starts with `<html lang="mr">` and contains `<div id="root"></div>`. Title `निवड — Nivad`. Not the nginx welcome page.

Inside the container, `netstat -tln` showed `0.0.0.0:3000`. `grep listen /etc/nginx/conf.d/default.conf` showed `listen 3000;` with no `127.0.0.1`. IPv6 listen was not shown inside the container. Docker still published `[::]:3000` on the host.

### A8. Docker smoke

Chrome present: `Google Chrome 158.0.8127.37` at `/Applications/Google Chrome.app`. No browser was installed.

In the clone: `npm ci` (133 packages, 0 vulnerabilities) then `npm run test:e2e:docker -- --grep @smoke`.

```text
✓  1 [docker] › tests/e2e/home.spec.ts:4:1 › home screen @smoke (1.1s)
1 passed (2.2s)
```

### A9. Browser touch flow

Browser tab on `http://localhost:3000` (viewport 1920×1080, `scrollWidth` 1920, no horizontal overflow). Saved settings were switched to **स्पर्शाने निवड**. IndexedDB `nivad` / `settings.responseMode` became `"touch"`. Clips were held only so each state could be photographed; the first unheld run advanced from **वापरायची वस्तू** to **माणूस** on its own, so the real clips do play.

| Step | What was on screen | Shot |
|---|---|---|
| Home | Heading निवड, start **काय हवंय? — सुरू करा**, mode line **स्पर्शाने निवड** after the setting saved | `docs/screenshots/audit-home.png`, `audit-stop.png` |
| Settings | Default radio **आवाजाने निवड — खात्री घरच्यांकडून** checked; listen slider value 3500, label **4 सेकंद** | `audit-settings.png` |
| Prompt | **काय हवंय?** and **थांबा**. **दुसरं काही** is not on this state | `audit-prompt-held.png` |
| Category | **वापरायची वस्तू**, **दुसरं काही**, **थांबा** | `audit-category.png` |
| Item | **काठी**, **दुसरं काही**, **थांबा** | `audit-item.png` |
| Possible | **हे?** and **काठी**. **थांबा**. The word **ऐकलं** was not on this touch selection | `audit-possible.png` |
| Read-back | **काठी… बरोबर?** and **थांबा** | `audit-readback.png` |
| Confirm | **नाही**, **हो**, **थांबा**, hint **निवडा** | `audit-confirm.png` |
| Result | Accessible name and `.result-line` text **आबांनी हे निवडलं** | `audit-result.png` |
| Something else | Heading **दुसरं काही**, **नवीन वस्तू जोडा**, **पुन्हा सुरू करा**, **थांबा** | `audit-something-else.png` |
| नाही | Next item **चष्मा**, text **ठीक आहे, पुढे पाहू**, not the result line | `audit-no.png` |
| थांबा | Returned to home. Stored mode stayed `touch` | `audit-stop.png` |

IndexedDB `selections` after हो and नाही: one `confirmed` / `touch` and one `rejected` / `touch`.

**दुसरं काही** is on scan states and as the something-else heading. It is absent on prompt, possible, read-back, confirm, and result. That matches `controlsFor` in `src/domain/flow/selectors.ts` and the control matrix in `playbook/DESIGN_SYSTEM.md` §6.2. **थांबा** was visible in every run state photographed. `controlsFor` also sets `stop: true` for paused and error; those two states were not opened in the browser.

### A10. Compose down

`docker compose down` in `/tmp/nivad-audit` removed `nivad-audit-nivad-1`. A later full Playwright run started the main-repo project `nivad-nivad-1` and left it up; that container was stopped the same way. Port 3000 was free at the end.

### A11. Secrets

In the clone:

- `bash scripts/check-secrets.sh` → `check-secrets: ok` (no tracked `.env`, no `git grep` hit for key/secret/token/password/bearer assignments).
- `git log -p --all -S "API_KEY"` produced no output.
- `git ls-files | grep -E '\.env$'` produced no output.

### A12. Line count and spot check

`node scripts/count-lines.mjs` in the clone printed `meaningful lines: 5782`. README states the same number and the same rule (non-blank, non-comment lines under `src/`, excluding `*.test.*` and `src/test`). `scripts/count-lines.mjs` implements that rule.

Spot checks, read in full or in substantial part:

- `src/audio/input/detector.ts` — `VocalDetector` with arm/disarm, 400 ms tail, burst versus sustained. Not padding.
- `src/domain/ranking.ts` — score `3 × bucket + total + recent`, Marathi collation. Not padding.
- `src/domain/seed.ts` — 19 seed rows, photos only if a jpg exists under `public/demo/`. Not padding.
- `src/domain/flow/machine.ts` — the reducer used by the flow above. Not generated boilerplate.

### A13. Main repo typecheck, unit tests, Playwright, skip/only

`npm ci && npm run typecheck && npm test` exit 0.

```text
Test Files  24 passed (24)
Tests  97 passed (97)
Duration  3.24s
```

`tsc --noEmit` printed no errors.

`npx playwright test --reporter=line` exit 0: **66 passed (48.6s)**, 0 failed. Per project, from the `[n/66] [project]` lines:

| Project | Passed | Failed |
|---|---|---|
| default | 30 | 0 |
| docker | 30 | 0 |
| mic-spike | 1 | 0 |
| mic-ha | 1 | 0 |
| mic-haha | 1 | 0 |
| mic-silence | 1 | 0 |
| mic-tv | 1 | 0 |
| mic-denied | 1 | 0 |

`rg` for `it.skip`, `test.skip`, `describe.skip`, `it.only`, `test.only`, `describe.only` under the clone: no matches. A broader search hits `mr['cal.skip']`, which is the Marathi label **आता नको — स्पर्श वापरा**, not a skipped test.

`npm run dev` (`vite --host`) came up at `http://localhost:5173/` in 223 ms. The response was the app document (`lang="mr"`, title **निवड — Nivad**). `index.html` contains `<div id="root"></div>`. The dev server was then stopped.

## Part B — Product truth

### B1. README "What is real and what is not"

| README row | Mark | Evidence this session |
|---|---|---|
| Touch run to **आबांनी हे निवडलं** | verified | Browser result line. `flow-touch.spec.ts` passed on `default` and `docker` inside the 66. |
| Short sound, then read-back | verified | `mic-ha` passed. README already says the capture is a fake WAV. |
| Second sound confirms only in `voice` | verified | `mic-haha` passed. `machine.ts` `SOUND` during confirm calls `toResult` only when `responseMode === 'voice'`. `machine.test.ts` rule 10 passed inside the 97. |
| Default `voice-caregiver-confirm` does not confirm on a sound | verified | `src/storage/settings.ts` default. Rule 10: a confirm `SOUND` sets `heardHa` and stays on confirm; a voice `CONFIRM_YES` stays on confirm. |
| **नाही** and confirm timeout do not store `confirmed` | verified | `flow-reject.spec.ts` passed on both projects. Browser **नाही** moved to **चष्मा** and wrote `rejected`. `leaveConfirm` logs `rejected` or `unconfirmed-timeout`. |
| **थांबा** and Escape return home | verified | `stop.spec.ts` and `keyboard.spec.ts` passed on both projects. Browser **थांबा** returned home. |
| Keyboard Tab, Enter, Space, Escape | verified | Both keyboard specs passed on `default` and `docker`. See B7 for the manual Tab attempt. |
| Add, edit, delete, photo, family recording, reload | verified | Three `inventory.spec.ts` tests passed on both projects, including the JPEG size/EXIF test and "a family recording plays after reload". |
| Nineteen seed items, loaded once | verified | 19 objects in `seedSpecs`. `items.test.ts` expects `listItems()` length `seedSpecs.length` after two `ensureSeed()` calls. That file is in the 97. |
| Seed photographs not built | verified | `public/demo/` contains `.gitkeep` only. |
| Piper clips for seed phrases | verified | 32 `.mp3` files plus `manifest.json`. `clips.spec.ts` passed on both projects ("seed item clips are served from /audio/mr"). |
| Voice chain, never English | verified | `resolveVoice` returns a tone when the only voices are `en-US`, `hi-IN`, or none (`voiceChain.test.ts`). `pickMarathiVoice` keeps a language only when it starts with `mr`. |
| Ranking and **का पहिलं?** | verified | `ranking.ts` formula matches the blueprint. `ranking.test.ts` is in the 97. History screen was not opened in the browser. |
| Calibration screen | verified | Axe spec reached heading **३ सेकंद शांत राहा**. Stored settings row had no `calibration` field. |
| Level meter, **ऐकलं**, **हे?**, result | partially | **हे?** and the result line were on screen. `CommunicateView.test.tsx` shows **ऐकलं** when the `heard` prop is set. A touch selection in the browser showed **हे?** and did not show the word **ऐकलं**. README step 5 says a tap shows **ऐकलं**, then **हे?**. The tap path shows **हे?**. **ऐकलं** is the vocal-switch flash. |
| Microphone denied offers **स्पर्श वापरा** | verified | `mic-denied` passed. Not repeated by hand in the browser. |
| Debug overlay **आवाज तपासणी** | partially | The settings switch is present and was off (`audioDebug: false` in IndexedDB). `CommunicateView.tsx` renders the overlay when `audioDebug` is on. The overlay itself was not turned on. |
| Docker on 3000 with no `.env` | verified | A5–A7. |
| Hardware switch box not built | verified | No `navigator.serial`, WebHID, or `serialport` under `src/`. |
| Caregiver speech recognition not built | verified | `rg SpeechRecognition` / `webkitSpeech` under `src/`: no matches. `mr['speech.google']` is only a string. |
| Demo button does not insert sample history | verified | `resetDemoData` clears and rewrites `items` and touches `settings` only. It does not write `selections`. |
| English captions under person-facing labels not built | verified | Person-facing run showed Marathi labels only. |
| Real-room microphone counts not built | verified | Manual table in `docs/AUDIO_TEST_LOG.md` is empty. |
| Public GitHub repository | verified | A1. |
| Live site, demo video, pitch PDF not built | verified | No `deck/` directory. README and `docs/DECK_TEXT.md` name no video URL and no live URL. `deck/Nivad-pitch.pdf` is absent. |

### B2. Measured audio and the default mode

README automated rows match `docs/AUDIO_TEST_LOG.md` on conditions, trial counts, and the written results, including: 181 frames, quiet max −88.1 dBFS, burst max −18.2 dBFS; one `ha-burst` run; one `ha-ha` run; silence 28.9 s with possible count 0; TV suppression on, 147 frames, 23 above −45 dBFS, max −30, min −180; TV suppression off, 146 frames, 145 above −45, min −51, max −29, result count 0, confirm count 0; one denied-permission run. The manual room rows are blank in both files. README says false confirmed requests with a TV, 10 runs, are not measured. That matches the empty log row.

This session's `mic-spike` stdout was `count: 181`, `maxQuiet: -87.8809`, `maxLoud: -18.2438`. The loud max rounds to the logged −18.2. The quiet max rounds to −87.9, not the logged −88.1. README and the log agree with each other. A fresh run on this machine did not reproduce the quiet figure to one decimal.

Decision rule used here: voice-only confirmation only if false confirmed requests with the TV are 0 and quiet detection is at least 16/20. Both room cells are empty, so they do not meet that rule. The stored default is `voice-caregiver-confirm` (`src/storage/settings.ts`). That matches the rule. The browser settings screen showed that radio selected before it was changed for the touch run.

### B3. Safety

- Result only after confirm: `CONFIRM_YES` returns early unless `state.kind === 'confirm'`. `toResult` is only reached from that branch (or from `SOUND` / voice `CONFIRM_YES` when the mode is `voice`). `machine.test.ts` "reaches result only from confirm…" is in the 97. The browser result appeared only after **हो**.
- Silence does not confirm: `SOUND` is ignored unless the state is item-listening or confirm-in-voice-mode. `mic-silence` passed (paused, no possible selection). A frame under the detector threshold does not emit `burst` (`detector.test.ts`, in the 97).
- Mic is not armed while speaking: `effectsFor` pushes `armMic` only for scan-listening or confirm, and only in a voice mode. Speaking, prompt, read-back, and possible push `disarmMic`. The same test asserts that. `VocalDetector.notifyPlaybackEnd` keeps a 400 ms tail (`tailGuardMs: 400`).
- No English voice for Marathi: `voiceChain.test.ts` "speaks with a Marathi voice and refuses English and Hindi", in the 97. `browserTts.ts` rejects `speak` unless the chosen voice language starts with `mr`.
- **दुसरं काही** and **थांबा**: see A9. **थांबा** was on every photographed run state. **दुसरं काही** is the scan control, not a control on confirm or result.

### B4. Privacy / network

Playwright request listener (`/tmp/nivad-audit/audit-net.mjs`, installed Chrome, `?testTiming=1&mode=touch`, start → **वापरायची वस्तू** → **काठी** → **हो**). Result text **आबांनी हे निवडलं**. No console error and no page error printed.

Hosts contacted: **localhost:3000 only**. URLs were the document, the JS and CSS bundles, the Noto woff2 files, `manifest.json`, and mp3 clips. No external host. Speech recognition was not used.

### B5. Claims scan

Scanned `README.md`, `docs/DECK_TEXT.md`. `deck/deck.html` does not exist.

| Flag | What is in the files |
|---|---|
| first / only | README uses them for "first among things", "first run", and "only in the mode आवाजाने निवड". Deck slide 9 says no "first" and no "only" for Nivad. "First users" is one family, and the try is not written up. Competitor rows say "iOS only" and "Vendor claims only" about other products. |
| clinically / therapy / treatment / diagnos / recover | README: "not therapy" and "not for medical decisions or consent". Deck: "Do not treat the app as a clinical judgement." No "diagnos" or "recover" in these two files. |
| offline | Deck: Piper clips "generated offline, committed as files", and Piper is not inside the container. `ATTRIBUTION.md` says the same. The word is qualified. |
| consent | README limits sentence only. |
| 9.38M / 8.8M as users | Deck slide 4 uses 9.38 million as a stroke input and says it is not the user count. 8.8 million appears in the claims table as a dementia figure and is marked "do not use as users". The user estimate on the slide is "about 0.2–1.1 million", labelled an estimate from `~/Documents/wispr-round2/Nivad-v2-guessing-game.md`. This session did not open that note or the cited PDFs. |
| Grandfather, faces | Default person name **आबा** and result line **आबांनी हे निवडलं**. No age, no diagnosis, no medical history in README or the deck text. Seed photos are absent. The run shows icons. |
| False statements | `docs/DECK_TEXT.md` line 3: "The repository has no remote." Origin exists and is public. Slide 8: "Not built: … public repository …". Slide 1 and the claims table say the repository is public. Those two slide-8 / opening lines are false. |

### B6. Licences

`docs/LICENCES.md` exists. Production graph from `npm ls --omit=dev --all` plus each package's `package.json` `license` field: 22 packages. None is GPL or AGPL. Direct pins match the licences file (React 19.3.1 MIT, react-aria-components 1.22.1 Apache-2.0, Dexie 4.4.7 Apache-2.0, lucide-react 1.83.0 ISC, Noto font OFL-1.1, and the transitive set listed in that file).

`ATTRIBUTION.md` credits Piper (`piper-tts` 1.8.0, GPL-3.0, not shipped) and voice `mr_IN-google-medium` trained on OpenSLR-64, CC BY-SA 4.0. It labels `public/audio/mr/` as CC BY-SA 4.0. A byte search of those 33 files found no `CC BY` or `BY-SA` string inside the files. The label is the attribution document, not ID3 metadata.

### B7. Accessibility

`npx playwright test tests/e2e/a11y.spec.ts --project=docker`: **8 passed (11.3s)**. The helper fails the test only for impact `serious` or `critical`.

A second pass with `@axe-core/playwright` printed every violation:

| Screen | Violations |
|---|---|
| Home | none |
| Communicate scanning | moderate `landmark-one-main` (1), `page-has-heading-one` (1), `region` (2) |
| Communicate confirm | moderate `landmark-one-main` (1), `page-has-heading-one` (1), `region` (1) |
| Result | moderate `landmark-one-main` (1), `page-has-heading-one` (1), `region` (2) |
| Inventory | none |
| Item editor | none |
| Settings | none |
| Calibration | none |

`node scripts/contrast-check.mjs`: `25 pairs pass`. Lowest person-facing pair in that printout is confirm on confirm-soft at 7.02.

Keyboard: `keyboard.spec.ts` passed on `default` and `docker` (Tab to start, Enter, Space, Enter on **हो**, Escape home). In the browser tool, `Tab` did not move `document.activeElement` off `body`. That tool sends a DOM key event, which does not perform the browser's Tab action. `element.focus({ focusVisible: true })` on the start button did not match `:focus-visible` (`outline-style: none`). The ring rule is in `src/styles/global.css` (`:focus-visible`,  the focus color token). The passing Playwright keyboard specs are the evidence that Tab, Enter, Space, and Escape run the flow. The ring was not seen in this browser tab.

Buttons on the run are large (person-size controls in the design system; the photographed **हो** / **नाही** / **थांबा** fill the action column). Footer disclaimer **संवादासाठी मदत · उपचार नाही** is in the accessibility tree and at y 1041–1064 in a 1080px-tall viewport.

## Part C — Estimated judge-readiness

Weights are this audit's estimate. They are not an organiser rubric. Points = score / 10 × weight.

| Metric (weight) | Score /10 | Points | What a judge can verify | Gap | Fix |
|---|---|---|---|---|---|
| Voice-first main task (15) | 7 | 10.5 | `mic-ha` and `mic-haha` passed. Marathi clips play. Family recording e2e passed. Default still needs **हो**. | No room recording of a person saying हा. Seed voice is Piper speaker 0. | Keep the default until the room counts exist. Show voice mode in the demo only as a labelled mode. |
| Working core flow (15) | 9 | 13.5 | Fresh clone, Compose, browser flow to **आबांनी हे निवडलं**, 66 e2e passed. | Listen label shows 4 seconds for 3500 ms. | Round the label to one decimal, or store 4000 if 4 seconds is the intended copy. |
| Problem and India relevance (10) | 6 | 6.0 | Marathi, one family, estimates labelled as estimates in `docs/DECK_TEXT.md`. | Cited PDFs were not in the repo and were not re-opened here. No home-try note. | Put the four section titles in a PDF and keep every number next to its source line. |
| Original engineering (10) | 8 | 8.0 | Detector, reducer, ranking, 5782 meaningful lines, 97 unit tests. | The switch is a level detector, which the README already says. | None required for honesty. |
| Reliability (10) | 6 | 6.0 | 66 e2e and 97 unit tests passed. Default mode matches the empty room log. | Quiet-room 20 and TV-on 10 are blank. This session's quiet max was −87.9 dBFS, not the logged −88.1. | Write the room rows. Do not switch the default to `voice` unless TV false confirms are 0 and quiet detection is at least 16/20. |
| Competitive distinction (8) | 6 | 4.8 | Deck slide 9 refuses "first" and "only" and lists what each product lacks. | Competitor cells cite a local note. This session did not open those product pages. | Re-check each row against the linked page before the PDF is exported. |
| UI quality (8) | 7 | 5.6 | Calm cream field, one option, large Marathi type, icons instead of photos. Shots under `docs/screenshots/audit-*.png`. | Seed photos are absent, which the README says. | Add object photos with no faces, or leave the icons and keep that sentence. |
| Accessibility (7) | 7 | 4.9 | 0 serious/critical on eight screens. 25 contrast pairs pass. Keyboard specs passed. | Moderate landmark, h1, and region violations on the run screens. Focus ring not seen in the browser tool. | Wrap the run in `main` and give it one h1. |
| Technical correctness (5) | 8 | 4.0 | `tsc --noEmit` clean. Boundaries in `machine.ts`, `detector.ts`, `ranking.ts` are real. Network script printed no console error. | Home can paint the default mode line for one frame before IndexedDB returns (`useSettings` returns `defaultSettings` while `row` is undefined). | Return the last known row, or render nothing until the query resolves. |
| Demo quality (5) | 0 | 0 | `docs/DEMO_SCRIPT.md` exists. No video URL in the repo. | A judge cannot press play. | Record one continuous take, ≤ 3:00, public or unlisted, with captions. |
| Pitch completeness (4) | 4 | 1.6 | The four headings are in `docs/DECK_TEXT.md`. | No PDF. Two sentences in that file are false (no remote; public repo not built). | Export `deck/Nivad-pitch.pdf` and correct those sentences. |
| Safety and honesty (3) | 7 | 2.1 | Confirm-before-result is in the reducer and on screen. Overclaims in the README table are mostly marked "not built". | Deck text still contradicts the public repo. | Edit those two sentences before anyone exports the PDF. |

**Weighted total: 67.0 / 100.**

Top 5 fixes by estimated weighted points per hour:

1. Record the ≤ 3:00 video and put the URL in the README. About +4.0 points (demo 0 → 8) in about 1.5 hours, and it closes C10. About 2.7 points/hour.
2. Export the PDF and delete the false "no remote" / "public repository not built" lines. About +2.0 points (pitch 4 → 9) in about 1 hour, and it closes C11. About 2.0 points/hour.
3. Fill the quiet-room 20 and the TV-on 10 in `docs/AUDIO_TEST_LOG.md`. If both clear the decision rule, voice-first and reliability together are about +5 points. If they do not, the log still gains about +1 and the default stays `voice-caregiver-confirm`. About 1.5 hours. Do this only with a willing person, and do not write age or medical history.
4. Add one `main` and one h1 on the run screen. About +0.7 points in half an hour.
5. Add object photos with no faces, or leave the icons. About +0.8 points in about an hour.

## Part D — Automatic-failure checklist

| Check | Result | Evidence |
|---|---|---|
| Public GitHub repository | pass | `gh repo view` `visibility: PUBLIC`. Logged-out HTTP 200 and the public repo title. |
| Root `docker-compose.yml` | pass | Present in the clone. `docker compose config` succeeded. |
| Port 3000 | pass | Config publishes 3000. `NIVAD_PORT` defaults to 3000. README says so. |
| Binds to 0.0.0.0 inside the container | pass | `netstat` `0.0.0.0:3000`. nginx `listen 3000;`. |
| Main screen renders | pass | `lang="mr"`, `#root`, heading **निवड**, start button. Smoke test passed. |
| Starts without secrets | pass | No API key in the repo or in `git log -S API_KEY`. |
| Starts without `.env` | pass | Fresh clone had no `.env`. Compose came up. |
| `.env.example` present | pass | Comment plus `NIVAD_PORT=3000`. |
| No credentials committed | pass | `scripts/check-secrets.sh` → `check-secrets: ok`. No tracked `.env`. |
| 300+ meaningful original lines | pass | `meaningful lines: 5782`. Spot checks are real logic. |
| Working core interaction | pass | Browser flow and `flow-touch.spec.ts` on the docker project. |
| Video ≤ 3:00, public or unlisted | fail | No URL in the repo. Duration was not checked. Ask the maintainer for the link. |
| Readable PDF with the four sections | fail | `deck/Nivad-pitch.pdf` does not exist. The four titles exist only in `docs/DECK_TEXT.md`. |
| Fresh-clone Docker test passed in this session | pass | A5–A8. |
| README instructions followed | pass | Clone, Compose, port 3000, `npm ci`, `npm run dev`, `npm test`, `npx playwright test`. Compose was started with `-d` so the shell could continue; the README one-liner omits `-d`. The server that came up is the same service. |

## Remaining risks

- C10 and C11 are open. A judge who follows the automatic-failure list stops on the missing video and the missing PDF.
- Room microphone counts are blank, so a voice-only default would violate the decision rule. The code does not do that.
- `docs/DECK_TEXT.md` still says the repository has no remote and that a public repository is not built.
- Run screens have moderate axe violations (landmark, h1, region).
- Home can flash the default mode line before IndexedDB loads.
- The listen control prints **4 सेकंद** for 3500 ms.
- This session's `mic-spike` quiet max was −87.88 dBFS, not the −88.1 written in the log.
- Generated mp3 files are labelled CC BY-SA 4.0 in `ATTRIBUTION.md` and not inside the files.
- Speaker 0 and `docs/MARATHI_STRINGS.md` are still not family-reviewed (`ATTRIBUTION.md`).

## C1–C12

| Gate | Result |
|---|---|
| C1 Public repository | pass |
| C2 Root Compose file | pass |
| C3 Port 3000 and app HTML | pass |
| C4 Bind 0.0.0.0 | pass |
| C5 Main screen | pass |
| C6 No secrets, no `.env`, example file | pass |
| C7 No credentials in git | pass |
| C8 300+ lines | pass |
| C9 Core interaction | pass |
| C10 Video ≤ 3:00 | fail |
| C11 PDF deck | fail |
| C12 README followed | pass |
