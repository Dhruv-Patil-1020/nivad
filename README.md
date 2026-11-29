# निवड · Nivad

When someone understands everything but can't name what they want, Nivad walks through their own things in Marathi, and they choose with one sound: 'हा'.

Nivad संवादासाठी मदत आहे; उपचार नाही.

## The problem

Someone can understand the question and still be unable to say the name of the thing he wants. The people with him then guess, one idea after another. Nivad speaks his own list in Marathi and waits for a short sound. That sound is only a possible choice until a second step confirms it.

## How it works

1. The caregiver taps **काय हवंय? — सुरू करा**. In a voice mode the browser asks for the microphone. Touch mode does not.
2. Nivad speaks **काय हवंय?**. A saved family recording of the prompt replaces that clip.
3. Categories are spoken one at a time. With no confirmed history the order is वापरायची वस्तू, खाणं-पिणं, शरीर-आराम, माणूस, then दुसरं काही.
4. The chosen category's items are spoken one at a time. काठी is first among things to use when nothing has been confirmed.
5. A tap, or a short sound while that option is listening, marks it as a possible choice and the screen shows **हे?**. A sound first flashes **ऐकलं** (heard); a tap goes straight to **हे?**.
6. Nivad reads it back, for example **काठी… बरोबर?**, and shows **हो** and **नाही**.
7. The saved default waits for the caregiver to tap **हो**. A second sound completes the request only in the mode **आवाजाने निवड**. The result line is **आबांनी हे निवडलं**.
8. **थांबा**, or Escape, stops the audio and returns home.

![Result after a touch run chooses काठी. Playwright screenshot, not a photograph of a person.](docs/screenshots/stage3-result.png)

## Main task by voice

- The person answers by speaking (any short sound like "हा" in the listening window); a second sound after read-back confirms.
- Nivad speaks every option in Marathi (family recordings or Piper-generated clips).
- Family members record item names in their own voice.
- Typing is never required.

The second bullet is the main path. If neither a family recording nor a clip is available, the app tries a Marathi browser voice and then a short tone. An English voice is not used. The default mode does not treat the second sound as confirmation; see Measured audio results.

## Run it (Docker)

```bash
git clone https://github.com/Dhruv-Patil-1020/nivad && cd nivad && docker compose up --build
```

Open http://localhost:3000 in Chrome. No .env, no API key.

The repository is public. Compose maps `${NIVAD_PORT:-3000}` to port 3000 inside the container. `.env.example` is a comment plus `NIVAD_PORT=3000`.

## Environment variables and API keys

- **API keys: none.** The app calls no AI model, no speech service and no paid API.
- **Required environment variables: none.** `docker compose up --build` works with no `.env` file.
- **Optional:** `NIVAD_PORT` changes the host port (default `3000`). See `.env.example`.
- **Build-time only:** `VITE_BASE` sets the sub-path for the GitHub Pages build (`/nivad/`). `scripts/deploy-pages.sh` sets it; Docker leaves it at `/`.

## Live link

https://dhruv-patil-1020.github.io/nivad/ is the static build of `main`. It holds no family data: photos, recordings and history stay in the visitor's own browser storage. The microphone works there because the page is HTTPS. Republish with `bash scripts/deploy-pages.sh`; check it with `node scripts/verify-live.mjs`.

## Run it (development)

```bash
npm ci
npm run dev
npm test
npm run test:e2e
```

`npm run dev` is `vite --host`. `npm test` is Vitest. `npm run test:e2e` is Playwright against a preview build, using installed Chrome.

`?testTiming=1` caps a spoken clip at 300 ms and sets the listen window to 2.5 seconds. It does nothing unless that parameter is present. `&mode=touch`, `voice`, `voice-caregiver-confirm`, or `caregiver` changes the response mode only when `testTiming=1` is also in the URL. A normal visit ignores both.

## Try the demo in 60 seconds

Touch mode, no microphone:

1. Open http://localhost:3000 in Chrome.
2. Tap **सेटिंग्ज**.
3. Tap the radio **स्पर्शाने निवड**.
4. Tap **मागे**.
5. Tap **काय हवंय? — सुरू करा**.
6. When **वापरायची वस्तू** is the option on screen, tap it.
7. When **काठी** is the option on screen, tap it.
8. When **हो** is shown, tap it.
9. The result line reads **आबांनी हे निवडलं**.

The committed clips play in full on this path. A first run can take longer than 60 seconds. `?testTiming=1` shortens clips for tests; leave it off for a demo.

The saved default is not touch mode. It asks for the microphone and still needs the **हो** tap. Four seed items have a photograph in this repository (stick, remote, spectacles, phone). `shawl.jpg` is in `public/demo/` for the add-an-item step and is not a seed item. Every other seed item shows an icon until a family adds a photo.

## What is real and what is not

| Feature | Status | How verified |
|---|---|---|
| Touch run: category, item, read-back, **हो**, result **आबांनी हे निवडलं** | works | `tests/e2e/flow-touch.spec.ts`. Release run, 2026-11-29 17:30 IST: `68 passed (52.4s)`, including this spec on the `default` and `docker` projects. The same touch flow passed against the live link (`node scripts/verify-live.mjs`). |
| Short sound marks a possible choice, then read-back | works | `mic-ha.spec.ts` with `ha-burst.wav` in that same run. Fake capture, not a room. |
| Second sound confirms, only in mode `voice` | works | `mic-haha.spec.ts` with `ha-ha.wav` in that run. The saved default is not this mode. |
| Default `voice-caregiver-confirm`: a sound does not confirm | works | `src/storage/settings.ts` sets `responseMode: 'voice-caregiver-confirm'`. In `src/domain/flow/machine.ts`, `SOUND` during confirm sets `heardHa` and calls the result only when the mode is `voice`. |
| **नाही** and a confirm timeout do not store a confirmed request | works | `flow-reject.spec.ts`. The reducer logs `rejected` or `unconfirmed-timeout`. |
| **थांबा** and Escape return home | works | `stop.spec.ts` and `keyboard.spec.ts` in the Stage 8 run. |
| Keyboard: Tab, Enter, Space, Escape | works | `keyboard.spec.ts` in the Stage 8 run. |
| Add, edit, delete an item with a photo and a family recording; data survives reload | works | `inventory.spec.ts`. Photos are re-encoded JPEG, long edge at most 1024 px (`src/storage/images.test.ts`). |
| Nineteen seed items, loaded once | works | `src/domain/seed.ts`. Settings has **डेमो डेटा पुन्हा भरा**. |
| Seed photographs | partly | `public/demo/` holds the five provided object photos: `stick.jpg`, `specs.jpg`, `remote.jpg`, `phone.jpg` and `shawl.jpg` (metadata stripped, no faces; `ATTRIBUTION.md`). `seedPhotoUrl` is set for काठी, चष्मा, रिमोट and फोन because those files exist. The shawl is not a seed item. Radio, water, tea, meal and fruit have no photo file, so they show icons. A browser that already has the old seed needs **डेमो डेटा पुन्हा भरा** in सेटिंग्ज to pick up the photos. |
| Piper clips for the seed phrases | works | 32 mp3 files and `manifest.json` in `public/audio/mr/`. Speaker 3 (`mrt_02624`) was selected on 2026-11-29; backup is speaker 0. The wording and the committed clips were reviewed by Dhruv Patil, a Marathi speaker, on 2026-11-29 (`docs/MARATHI_STRINGS.md`). |
| Voice chain: family recording, clip, Marathi browser voice, tone; never English | works | `src/audio/output/voiceChain.test.ts`. |
| Ranking from confirmed choices and time of day; **का पहिलं?** | works | `src/domain/ranking.test.ts` and `History.test.tsx`. Rejected rows do not change the order. |
| Calibration screen | works | `src/ui/screens/Calibration.tsx`. No room measurement is filled in. |
| Level meter, **ऐकलं**, **हे?**, confirmed result | works | `CommunicateView.test.tsx`. `mic-ha` and `mic-haha` in the Stage 8 run. |
| Microphone denied offers **स्पर्श वापरा** | works | `mic-denied.spec.ts` in the Stage 8 run. |
| Debug overlay **आवाज तपासणी** | works | Settings switch. `CommunicateView.tsx` renders it when `audioDebug` is on. It is off by default. |
| Docker Compose serves the app on port 3000 with no `.env` | works | 2026-11-29 14:09 IST: `bash scripts/fresh-clone-test.sh https://github.com/Dhruv-Patil-1020/nivad` printed `PASS`. Clone HEAD `9c560e1abaffbb1a489dfcbe5ff0782bf5956648`. No `.env`. `nivad-fresh-nivad-1` was healthy on `0.0.0.0:3000->3000/tcp`. |
| Hardware switch box | not built | No device driver under `src/`. Keyboard and the sound detector are the inputs that exist. |
| Caregiver speech recognition | not built | `speech.google` is a string in `src/domain/strings.mr.ts`. No speech-recognition call under `src/`. |
| Demo button that inserts sample history and sets a 4 s listen window | not built | **डेमो डेटा पुन्हा भरा** restores the seed. It does not insert history. Default `listenMs` is 3500. |
| English captions under person-facing labels | not built | Person-facing options show the Marathi label. English is an optional field on the item form. |
| Real-room microphone counts, including false confirmed requests with a TV | not built | The manual table in `docs/AUDIO_TEST_LOG.md` is blank. |
| Public GitHub repository | works | 2026-11-29 14:09 IST: `gh repo view --json visibility,url` returned `{"url":"https://github.com/Dhruv-Patil-1020/nivad","visibility":"PUBLIC"}`. Curl of that URL returned 200. |
| Live link | works | https://dhruv-patil-1020.github.io/nivad/ — static build of `main` on GitHub Pages. 2026-11-29 17:31 IST: `node scripts/verify-live.mjs` reached the result line, the manifest and three clips returned 200, no request failed, and the only host contacted was `dhruv-patil-1020.github.io`. |
| Pitch deck PDF | works | `deck/Nivad-pitch.pdf`, 12 pages, built from `deck/deck.html` by `node deck/build-pdf.mjs` (fails on overflow or placeholder text). Screenshots in `deck/img/` come from the live link (`node deck/capture.mjs`). |
| Demo video | not yet | Script: `docs/DEMO_SCRIPT_FINAL.md`. The YouTube link is added here after upload. |

## Measured audio results

The manual room rows in `docs/AUDIO_TEST_LOG.md` are blank. There is no bedside count, and no home-try note. Do not read the automated rows as a reliability rate.

Automated rows, 2026-11-29, this Mac, installed Chrome via Playwright 1.65.1 (`channel: 'chrome'`), fake WAV, 48 kHz mono:

| Condition | Trials | Result |
|---|---|---|
| `ha-burst.wav` levels, echo cancellation on, noise suppression on, auto gain off | 181 frames | Quiet window max −88.1 dBFS. Burst window max −18.2 dBFS. |
| `ha-burst.wav` in the item listen window | 1 run | Possible state, then read-back `काठी… बरोबर?`. `mic-ha` passed. |
| `ha-ha.wav`, select then confirm | 1 run | Result `आबांनी हे निवडलं` for काठी. `mic-haha` passed. |
| `silence.wav`, no tap | 1 run, 28.9 s | Paused. Possible count stayed 0. |
| `tv-babble.wav`, noise suppression on, quiet floor −60 dB | 147 frames, about 3 s | 23 frames above −45 dBFS. Max −30. Min −180. The noise line did not appear in 8 s. The log says the suppressor gates this file, and that an earlier noise-only file with suppression on reached a confirmed काठी. |
| `tv-babble.wav`, noise suppression off, quiet floor −60 dB | 146 frames, then the spec | 145 frames above −45 dBFS. Min −51. Max −29. Noise line shown. Result count 0. Confirm count 0. `mic-tv` passed. |
| Permission replaced with `NotAllowedError` | 1 run | Error text and **स्पर्श वापरा**, then a touch selection of काठी. |

False confirmed requests with a TV on, 10 runs, no intended response: **not measured**. That row is empty. The one automated `mic-tv` pass above is result count 0 for that file with suppression off. The same log records one earlier automated case, a noise-only file with suppression on, that did confirm काठी.

The saved default is `voice-caregiver-confirm` (`src/storage/settings.ts`). The real-device rows are blank, so a sound may select an item and the caregiver still taps **हो**. Noise suppression defaults to on. The passing TV spec turned it off for that file.

## Privacy

Items, photos, recordings, history, and settings are stored in IndexedDB in the browser, database name `nivad` (`src/storage/db.ts`). The app fetches its own manifest and clip files. It does not send the inventory to a server. This build does not call a speech-recognition API, so it does not send microphone audio to Google. After a successful write it calls `navigator.storage.persist()`. That call does not guarantee the browser will keep the data.

## Accessibility

The target is WCAG 2.2 AA, with person-facing text aimed at 7:1. Release run, 2026-11-29 17:30 IST: axe reported 0 serious or critical violations on Home, Communicate scanning, Communicate confirm, Result, Inventory, ItemEditor, Calibration, and Settings, on the `default` and `docker` projects, inside `68 passed (52.4s)`. The run screens are also checked for `landmark-one-main`, `page-has-heading-one`, and `region` at any impact; none were found. A real Tab press shows a 3 px solid focus ring on the start button (`keyboard.spec.ts`). `node scripts/contrast-check.mjs` printed `25 pairs pass`. The handoff records the lowest person-facing pair as confirm on confirm-soft at 7.02. Keyboard use is the `keyboard.spec.ts` run. `reduced-motion.spec.ts` saw a static listening ring (`animationName` `none`). A separate hardware switch is not built.

## Limits and safety

Nivad is not therapy and not for medical decisions or consent. Sound detection is not speech recognition: a burst above a level threshold is not a recognised word. The microphone needs HTTPS or localhost; a phone opening the laptop's LAN address over plain HTTP will not get the microphone. Safari may evict local data after 7 days without use. The app asks for persistent storage and cannot force that.

## Tech and licences

| Piece | Role |
|---|---|
| React 19.3.1 and React DOM 19.3.1 | UI. MIT |
| react-aria-components 1.22.1 | Buttons, dialogs, fields. Apache-2.0 |
| Dexie 4.4.7 | IndexedDB. Apache-2.0 |
| Noto Sans Devanagari (`@fontsource-variable/noto-sans-devanagari` 5.3.0) | Self-hosted font. OFL-1.1 |
| Vite 8.4.0 | Build. MIT. Dev dependency |
| nginx 1.30-alpine | Serves the static build on port 3000 |
| Node 24 | Image used to build the static files |

`node scripts/count-lines.mjs` on 2026-11-29 (release) reported `meaningful lines: 5798`. That count is non-blank, non-comment lines under `src/`, excluding `*.test.*` files and the `src/test` directory.

The production npm graph and the GPL/AGPL check are in `docs/LICENCES.md`. Voice credits are in `ATTRIBUTION.md`. The source licence is MIT (`LICENSE`).

## Built with

The build was done with AI coding agents in Cursor and prompts were dictated with Wispr Flow.
