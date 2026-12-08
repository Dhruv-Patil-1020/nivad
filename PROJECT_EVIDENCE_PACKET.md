# Nivad (निवड) — project evidence packet

Prepared for an independent jury. This packet records what the repository, its documents, and commands run on **7 December 2026** show. It does not score the project.

**Team:** Team A. Personal names, account names, and college affiliation are omitted. The MIT `LICENSE` copyright line names one person; that name is not repeated here.

**Tree inspected:** local `main` at `8fc9c659b6c8a65dc6e2ee130989bb5536a0bc20`, plus one uncommitted documentation edit in `docs/MARATHI_STRINGS.md` (an English gloss marked pending review). `git status -sb` reported `main...origin/main [ahead 8]`. `origin/main` is `b093e704a5030cff64a9c8ae242e532de1fb31b9` (30 November 2026, “docs: publish the demo video and the updated pitch deck”). The eight local commits are not on that remote.

**Not done in this pass:** the live page was not opened; the demo video was not played; Docker Compose and the Playwright `docker` project were not run; the offline YAMNet evaluation script was not run; cited population papers and competitor pages were not re-opened.

**Status words used below**

| Word | Meaning |
|---|---|
| Observed | A command in this session, or a behaviour read in the current source |
| Recorded | Written in a committed document or JSON file, with its date |
| Unknown | No measurement or source was found |

---

## 1. Problem statement and target users

### What the product documents say

`docs/PROJECT_BRIEF.md` describes Nivad as a Marathi-first communication aid. The person it is for understands speech and cannot say the name of the thing they want. They can answer with “हा” or another short sound, or signal that they want something. A family member starts a spoken list. The list is meant to be that person’s own things. A sound is treated as a possible selection. The brief says a second sound, a touch on हो, or a caregiver check confirms, and that silence is never a confirmation. The current reducer no longer treats a second sound as confirmation; see section 4.

The same brief says Nivad is a communication aid, not therapy, not for a medical decision, and that a confirmed choice is “निवडलं” (chose), not consent. “आबा” is described as the default Marathi form of address. The brief records no age, no diagnosis, and no medical history.

The home screen and the spoken prompt use that default. The stored result sentence is “आबांनी हे निवडलं”. The person-name field in Settings can be changed. The result sentence is stored on the settings row and is not given an editor in `src/ui/screens/Settings.tsx`.

The pitch text in `docs/DECK_TEXT_FINAL.md` states the problem as a family member who wanted a walking stick, understood what was said, and could not say the word, while the people beside them guessed other items. It names two groups: adults who understand speech but cannot name what they want, and the family member or hired attendant beside them. It names a first segment as Marathi-speaking families in Maharashtra, reached through speech-language therapists and stroke-support groups, and says that segment is not yet sized.

The footer string in the product is “संवादासाठी मदत · उपचार नाही” (a communication aid, not treatment), from `docs/PROJECT_BRIEF.md` and the README.

### Users the software actually addresses

The interface has two roles in one browser:

- The person being asked, who hears one option at a time and can make a short sound or, in touch mode, tap the option on screen.
- The caregiver, who starts the run, confirms with हो, rejects with नाही, marks माहित नाही, stops with थांबा, edits the inventory, records voices, and changes settings.

There is no account, no second device, and no separate caregiver login. Both people share one browser profile on one device.

### Population figures in the deck

Slide text in `docs/DECK_TEXT_FINAL.md` copies figures from named sources and labels a derived range as the author’s model, not a published count. This packet did not open those sources. The figures are therefore **recorded claims, not re-verified measurements**:

- 9.38 million people living after stroke in India, described as context, not a user count.
- Aphasia in 27.9% (Delhi) and 40.4% (Kolkata) of acute-stroke patients in the cited hospital series, of whom 42–48% were described as expressive-type.
- 770,800 people with Parkinson’s in India.
- 15,311 registered audiologists and speech therapists, one combined category (RCI 2023-24).
- A model of about 0.2–1.1 million Indian adults, central guess about 0.5 million, with the method written on the slide. Dementia (about 8.8 million) is explicitly excluded. The slide calls the chronic-aphasia share the weakest input.

No field count of Nivad users is in the repository. User count of the deployed page: **unknown**.

---

## 2. Product features and the user journey

The journey below is the behaviour of the local tree on 7 December 2026. Several public documents still describe an older journey (categories वापरायची वस्तू / खाणं-पिणं, and a second “हा” that finishes the choice). Those documents are listed in section 4.

### First visit defaults

From `src/storage/settings.ts`:

- Response mode `voice-caregiver-confirm`.
- Listening window 3500 ms (slider range in Settings: 2000–8000 ms, step 500).
- Noise suppression on. Audio debug off.
- Photos off (`photosEnabled: false`, `photoSize: 'off'`).
- YAMNet layer on. Personal-voice check on. Personal threshold offset 0.
- Bad-day mode off. Call-bell “long press only” off.
- `cycles: 2` and `itemsPerPage: 4` are stored. The settings screen does not edit them. The reducer does not read `cycles` (section 9).
- If a stored mode is `voice`, `normalizeSettings` rewrites it to `voice-caregiver-confirm`. The settings radios offer `voice-caregiver-confirm`, `touch`, and `caregiver` only.

A query `?testTiming=1` is a test hook. It caps clips at 300 ms, sets the listen window to 2500 ms, and turns the YAMNet cascade off. `mode=voice` in that query is remapped to `voice-caregiver-confirm`. Ordinary visits ignore both parameters (`src/domain/flow/testOverride.ts`, `src/ui/screens/Communicate.tsx`).

### Screens

| Screen | How it is opened | Role |
|---|---|---|
| Home | App load | Start a run, open a category, today cards, bad-day toggle, links |
| Communicate | Start, a category card, or a direct guess | The spoken scan, read-back, confirm, result, call bell |
| Inventory and item editor | वस्तू | Add, edit, delete items; photo; family recording |
| Direct guess | थेट विचारा | Caregiver picks an item and jumps to read-back |
| History | इतिहास | Today’s confirmed rows, “का पहिलं?”, other outcomes |
| Settings | सेटिंग्ज | Name, mode, listen time, switches, answer-back recordings, prompt recording, calibration, enrollment, demo reset |
| Enrollment | Home pill or Settings | Save हा takes for the personal check |
| Calibration | Settings | Three seconds of room noise, then हा attempts |
| Lab | `#/lab` or `?lab=1` | Microphone recorder for offline clip collection. Not linked from Home |

There is no router library. Navigation is a reducer in `src/ui/navigation.ts`.

### Journey A — spoken scan (default mode)

1. Home shows “नमस्कार” plus the person name, the start button **सगळं विचारा — सुरू करा**, a today-card count, a bad-day toggle, and six category cards: **तातडीचं**, **आज**, **काही ऐकलं का?**, **शरीर**, **गरजा**, **माणूस**. Quieter buttons open inventory, direct guess, settings, and history. An enrollment pill shows “५ हा नोंदवा” until five takes exist, then a count.
2. Start unlocks the Web Audio context and, in a voice mode, primes the microphone. The browser permission prompt happens on that gesture.
3. The run speaks **काय हवंय?** (a saved family prompt recording replaces the committed clip when one exists). The microphone is disarmed while audio plays, plus a 400 ms tail.
4. Categories are then offered one at a time, in the fixed order above, then **दुसरं काही**. Category order is not reshuffled by history. `rankCategories` exists and is unit-tested; the scan does not call it.
5. A short sound (150–1500 ms above the level threshold) or a tap selects the category on screen and opens its items. A sound shorter than 150 ms is ignored. A sound longer than 1500 ms is sustained noise, not a selection, except the separate 2000 ms “long sound” path used only for the call bell.
6. Item order inside **शरीर**, **गरजा**, and **माणूस** is fixed at the start of the run. Confirmed history changes that order (section 3). Pages hold up to four items, then **मागे**, then **दुसरं काही**.
7. **आज** speaks caregiver-written cards. If there are none, the page says **इथे काही नाही**. **काही ऐकलं का?** uses saved “heard” cards, or two starter lines if none are saved: **सकाळचं सामान** and **कोणी आलं होतं का?**.
8. A sound or tap on an item enters **possible** for at least 600 ms (**हे?**). Nivad then reads the label back and **बरोबर?**.
9. On confirm, **हो**, **नाही**, **माहित नाही**, **मागे**, and **थांबा** are available. Only a caregiver press of **हो** writes a `confirmed` selection and opens the result. A further “हा” stays on confirm, sets a heard flag, increments `ignoredConfirmSounds`, and shows **दुसरा हा: नाकारलं — खात्रीसाठी हो दाबा**. **नाही** logs `rejected` and moves on. **माहित नाही** logs `unsure`. Waiting out `listenMs + 1500` logs `unconfirmed-timeout`. None of those three write `confirmed`.
10. The result shows the label, **आबांनी हे निवडलं** (or the stored result line), **घरच्यांना कळवलं**, four answer-back buttons, **पुन्हा विचारा**, and **झालं**. The microphone is disarmed on the result.
11. Two full cycles with no selection end in **paused** (“पुन्हा सुरू करायचं?”). **थांबा** or Escape returns home and stops audio. The reducer test measures the `STOP` transition itself as under 100 ms; that measurement is the reducer call, not a full browser audio stop.

### Journey B — call bell

**तातडीचं** is not an inventory category. A short “हा” or a short tap while it is on screen does not select it and does not open the bell. The bell opens when:

- the option on screen is the call bell and a sound stays above threshold for 2000 ms, unless Settings has “long press only” on; or
- the caregiver holds the call-bell card for 800 ms.

The bell screen shows **तातडीचं — कोणीतरी लगेच या** and a stop control. Stopping returns to the scan. A selection row with outcome `call-bell` is logged. The bell does not go through read-back or हो.

### Journey C — touch, caregiver, and direct guess

- **Touch mode** does not request the microphone. The person or caregiver taps the spoken option, then हो.
- **Caregiver mode** is the same touch path, labelled as the caregiver pressing the buttons.
- If microphone permission is denied, missing, or busy, the run shows a Marathi error and **स्पर्श वापरा**. That touch fallback is for the visit. The saved mode stays a voice mode until Settings changes it. Home can offer **आवाज पुन्हा वापरा**.
- **Direct guess** lists items. Choosing one opens read-back for that item, then the same confirm step.
- **दुसरं काही** at category level opens a panel (add an item, restart, stop). At item level it opens the next page, then that panel when the pages end. Bad-day mode hides the something-else control.

### Journey D — bad-day mode

The home toggle and Settings switch `badDayMode`. The scan then offers four options only: the call bell, water (**पाणी**), bathroom (**बाथरूम**), and **घरच्यांना बोलवा**. The listen window becomes 4500 ms. The home note says “४ गरजेच्या गोष्टी · ४.५ सेकंद”. Starting “today” from Home is hidden while bad-day mode is on.

### Journey E — making the list personal

Inventory (**वस्तू**): photograph from camera (`capture="environment"`) or gallery, Marathi label, category among the categories that hold items, optional family-voice recording. Photos are resized to a long edge of at most 1024 px, JPEG quality 0.85, and re-encoded so the source comment bytes used in the test are absent. Delete asks for confirmation. Rows survive reload in IndexedDB. A family recording is what the voice chain prefers for that item.

Nineteen seed rows load once. A later visit does not insert them again. **डेमो डेटा पुन्हा भरा** restores the seed and does not write selection history. Seed labels:

- Needs: काठी, चष्मा, रिमोट, फोन, रेडिओ, पाणी, चहा, जेवण, फळं.
- Body: दुखतंय, कूस बदलायची, बाथरूम, थंडी वाजते, गरम होतंय, झोपायचंय.
- Person: मुलगा, सून, नातू, डॉक्टर.

Sixteen of those have committed demonstration photographs. मुलगा, सून, and नातू have no photograph in the repository. `shawl.jpg` is committed and is not a seed row. `doctor.jpg` is described in `ATTRIBUTION.md` as a generated picture, not a photograph of a real person. Three further portrait files are gitignored, excluded from the Docker image, and deleted by `scripts/deploy-pages.sh` if a Pages build picks them up. Photos stay hidden on the bedside layout until a caregiver sets photo size to medium or large.

### Journey F — today cards and answer-backs

The Today drawer is a textarea, one line per card, with tabs for आज and काही ऐकलं का?. Each card can store a recording of up to about 2 seconds. Closing the drawer releases the recorder before the scan microphone is taken again. The drawer shows the label “Wispr Flow Ready” and an English privacy line that dictation uses the device or Wispr Flow and that saved cards play offline on the phone. The component does not call a Wispr API. Text is whatever is typed or dictated into the browser field.

After a confirmed result, four answer-back buttons are always shown: **हो, ऑर्डर झाली आहे**, **मी लगेच येतो**, **थोड्या वेळाने करूया**, **बघून सांगतो**. A caregiver can replace each with a recording in Settings. Without a recording, the button still exists; playback then follows the normal voice chain for that phrase where a clip exists.

### Journey G — enrollment, calibration, history, lab

- **Enrollment** asks for quiet, then हा takes. Five takes are required before the personal check has a threshold. The cap is 20 takes. The last take can be deleted. Stored data is an embedding, a peak level, and a time, not the waveform.
- **Calibration** collects about 3 seconds of silence and three हा bursts. If median peak minus floor is under 10 dB, the screen warns and recommends caregiver-confirm or touch. Otherwise it stores a margin clamped between 8 and 18 dB.
- **History** lists today’s confirmed rows, the top items with “का पहिलं?” (`सकाळी` / `दुपारी` / `संध्याकाळी` / `रात्री` plus counts), and non-confirmed rows behind a disclosure.
- **Lab** (`#/lab`) records WAVs into labelled buckets (हा, cough, throat clear, TV dialogue, other voices, fan) and can download a zip. It is a data-collection screen. No exported set is committed. `docs/eval/` does not exist.

### Spoken output order

`src/audio/output/voiceChain.ts`: family recording, then the committed Marathi clip, then `speechSynthesis` only if a voice language starts with `mr`, then a short tone and a caption. The preference `piper-first` swaps the first two. Unit tests reject `en-US` and `hi-IN`. Some caregiver-facing labels on screen are bilingual or English (the Today drawer privacy line, the bad-day toggle, an English string passed into an error banner). Those are not spoken by the voice chain.

### Seed speech

`public/audio/mr/` contains 32 mp3 files plus `manifest.json`. `ATTRIBUTION.md` records them as synthetic, generated 30 November 2026 with Indic Tiny TTS Marathi, male voice `mr_lim_M`, runtime 0.3.0, snapshot `8f1bdbbd139fa69f2acf112992144ddb773c646d`. The model is not in the app image. The same file says a listener approved the set that day, including **जेवण**, and accepted a licence gap: the LIMMITS 2024 male speaker’s consent for a voice-model release is not documented. It also says the generator speaks **खाणं-पिणं** as **खाणं पिणं** and **शरीर-आराम** as **शरीर आराम**. Those two hyphenated labels are no longer the live category names. Whether the 32 clips were regenerated for **तातडीचं**, **आज**, **काही ऐकलं का?**, **शरीर**, and **गरजा** was not separately re-listened for this packet. The files are present and `clips.spec.ts` passed on 7 December 2026 (“seed item clips are served from /audio/mr”).

---

## 3. Technical architecture and tech stack

### Shape

A static site. The browser is the application. IndexedDB (Dexie, database name `nivad`) holds items, selections, settings, today cards, answer-back clips, and enrollment. There is no application server, no account, and no API key. Docker builds with `node:24-alpine` and serves `dist/` with `nginx:1.30-alpine` on port 3000, bound for all interfaces (`listen 3000`). `docker-compose.yml` publishes `${NIVAD_PORT:-3000}:3000`. `.env.example` contains only `NIVAD_PORT=3000`.

Runtime network use in the app code is same-origin `fetch` for clips and the clip manifest. YAMNet paths are rejected if they are absolute `http` or `https` URLs. The setup script `scripts/setup-yamnet-assets.mjs` is the piece that downloads the model, from `storage.googleapis.com`, at install time. That download is not part of a family session.

`navigator.storage.persist()` is requested once after a successful write. Whether a given browser grants it: **unknown**.

### Stack as pinned in `package.json`

Checked against the files, not re-queried from the npm registry on 7 December 2026.

| Piece | Pin | Licence recorded in `docs/LICENCES.md` or the package |
|---|---|---|
| React, react-dom | 19.3.1 | MIT |
| Vite | 8.4.0 | MIT |
| TypeScript | 5.9.3 | Apache-2.0 |
| React Aria Components | 1.22.1 | Apache-2.0 |
| Tailwind CSS | 4.3.5 | MIT |
| lucide-react | 1.83.0 | ISC |
| Dexie, dexie-react-hooks | 4.4.7, 4.4.0 | Apache-2.0 |
| Noto Sans Devanagari, Mukta | 5.3.0 | OFL-1.1, self-hosted |
| `@mediapipe/tasks-audio` | 1.3.0 | Apache-2.0 (read from the installed `package.json` this session) |
| Vitest | 5.1.2 | MIT, dev |
| Playwright | 1.65.1 | Apache-2.0, dev |
| axe-core Playwright | 4.14.1 | MPL-2.0, dev, not shipped |

`docs/LICENCES.md` (29 November 2026) lists the production graph before MediaPipe was added. It says no GPL or AGPL string was in that graph. Piper is described as an offline generator used for an earlier clip set, not an npm dependency and not copied into the image. The MediaPipe package and the YAMNet file are **not** in that 29 November licence table. The YAMNet `.tflite` licence is **unknown** in this repository. The setup script does not record one.

`docs/DECISIONS.md` records why React, Vite, a hand-written reducer (XState was the rejected alternative), Dexie, Web Audio, and a level detector were chosen. Several of those rows still say the microphone switch uses no model. The local tree now also loads YAMNet.

### Layers

- `src/domain/` — types, categories, seed, Marathi strings, ranking, and the flow reducer. It does not import React.
- `src/audio/` — playback, the level detector, PCM capture, the cascade, YAMNet, enrollment embeddings.
- `src/storage/` — Dexie. Version 1 is items, selections, settings. Version 2 adds today cards, answer-backs, and enrollment, and rewrites legacy category ids `use` and `food` to `needs`.
- `src/ui/` — screens. The bedside run is `BedsideFlow.tsx`.

### Flow reducer

`reduce` in `src/domain/flow/machine.ts` is pure. States include idle, prompt, scan (speaking or listening, category or item), possible, readback, confirm, result, somethingElse, paused, stopped, error, and callBell. `effectsFor` arms the microphone only in a voice mode during scan-listening or confirm. Speaking, prompt, read-back, possible, result, and the bell disarm it.

### Level detector

`VocalDetector` (`src/audio/input/detector.ts`) takes `{t, db}` frames. Defaults: margin 15 dB, absolute minimum −55 dBFS, burst 150–1500 ms, gap tolerance 60 ms, release 120 ms, cooldown 800 ms, tail guard 400 ms after playback, quiet-after-sustained 500 ms, warmup 300 ms when no calibrated floor exists. Floor is the calibration value or a rolling 20th percentile. A separate clock emits `longSound` at 2000 ms. The meter uses an `AnalyserNode` (`fftSize` 1024), RMS to dBFS, polled on a timer. Capture constraints in the architecture document: echo cancellation on, noise suppression from the setting (default on), auto gain off, mono.

### Three-layer switch (local commits, on unless turned off)

After the level detector emits a burst, and only when `?testTiming=1` is absent:

1. **Level.** The burst already happened.
2. **YAMNet.** A 15600-sample, 16 kHz slice centred on the peak is classified on the CPU delegate. If the top class is Cough, Throat clearing, Sneeze, Clapping, Television, or Music, the burst is rejected. Speech is not in that set. If the model fails to load or classify, the reading is `unavailable` and this layer does not reject.
3. **Personal check.** Runs only when enabled, at least five takes are stored, and layer 2 did not reject. The slice becomes a log-mel plus MFCC vector (26 mels, 13 MFCCs, mean and standard deviation, 78 dimensions, L2-normalised). The score is the mean of the top-3 cosine similarities to the stored takes. The threshold is the 10th percentile of leave-one-out scores, minus 0.05, plus a caregiver offset. A score under the threshold is rejected as “another हा”. With fewer than five takes, this layer does not run, and a burst that survived layer 2 is accepted.

Files: `cascadeGate.ts`, `yamnetClassifier.ts`, `acousticEmbed.ts`, `useVocalSwitch.ts`, `enrollment.ts`. The debug panel `JudgeInspector` shows top classes, the personal score, the threshold, and rolling p50/p95 of cascade time. It is off unless **आवाज तपासणी** is on. No p50 or p95 from a real session is stored in the repository.

On-disk model assets, present and tracked: `yamnet.tflite` 3.9 MB, `audio_wasm_internal.wasm` 22 MB, `audio_wasm_internal.js` 325 KB (directory listing, 7 December 2026).

### Ranking

Only `outcome === 'confirmed'` affects order. Score = `3 × (confirmed count in the current time bucket) + (all confirmed) + (1 if any confirmed row is within 24 hours)`. Tie-break: `defaultOrder`, then Marathi collation. Buckets by local hour: morning 05:00–10:59, midday 11:00–15:59, evening 16:00–20:59, night 21:00–04:59. “का पहिलं?” prints the bucket count and the total. Rejections, timeouts, and unsure rows are kept and do not change rank.

### Meaningful line count

`node scripts/count-lines.mjs` on 7 December 2026 printed `meaningful lines: 12199` (non-blank, non-comment lines under `src/`, excluding tests). The 30 November deck text says 5,798. The 29 November audit recorded 5,782. Those older numbers describe earlier trees.

---

## 4. What is implemented versus what is planned or only documented

### Implemented in the local tree

The journeys in section 2, the reducer, IndexedDB inventory, family recordings, 32 committed clips, ranking, calibration, the level detector, the YAMNet cascade, five-take enrollment, the lab recorder, bad-day mode, today cards, answer-backs, the call bell, Docker and nginx files, and the test suites in section 6.

Dexie upgrade from the older `use` / `food` categories to `needs` is implemented.

### Documented as planned, and not found in `src/`

| Item | Where it is still open | What the code shows |
|---|---|---|
| Caregiver speech recognition (`webkitSpeechRecognition`, `mr-IN`, Google online) | `docs/TASKS.md` Stage 7, all three criteria `todo`. `docs/ARCHITECTURE.md` marks it P2 | No `SpeechRecognition` or `webkitSpeech` usage under `src/`. A Marathi disclosure string exists |
| Real-room bedside protocol (20 हा at 1 m, 2 min silence, TV, talking, fan, self-trigger, 10 runs with TV and no intended response) | `docs/AUDIO_TEST_LOG.md` manual table is empty. Acceptance criterion A6 is `todo` | Not filled |
| Test with a person who cannot speak; clinical validation | Deck slide “what is not done” | No results file |
| 3–5 known households, then a 10-family pilot, therapist review | Deck launch plan, December 2026 through February 2027. “None have been contacted yet.” “No partnership, endorsement or pilot is claimed.” | No contact log, no time-to-item sheets |
| Hindi and other language packs; printable yes-card; agency distribution | Deck, “Later” | Not in the app |
| Hardware switch | README | No `navigator.serial`, WebHID, or `serialport` under `src/` (re-checked by absence in the audio and UI layers read for this packet) |
| Stage 10 independent audit of the current tree | `docs/TASKS.md` still says Stage 10 `todo` | `docs/AUDIT_REPORT.md` exists and audits commit `e775078` on 29 November 2026, an earlier tree |
| Backup, sync, accounts | Deck limits | Not implemented |

`docs/TASKS.md` also still says Stage 9 is in progress, GitHub Pages is `todo`, the demo video is `todo`, and the deck is `todo`. Later files contradict that status for the **remote** tree: the README and `docs/DECK_TEXT_FINAL.md` record a public repository, a Pages URL, a deck PDF, and a video URL. This session did not re-check that those URLs still serve, or that they serve the local 7 December tree. Given `origin/main` is the 30 November commit, a Pages site built from the remote default branch would not include the eight local commits. Whether Pages was updated another way: **unknown**.

### Documents that disagree with the local code

These are conflicts, not a judgement about which should win.

| Topic | Older document | Local code on 7 December 2026 |
|---|---|---|
| Confirmation | README and `docs/DEMO_SCRIPT_FINAL.md`: a second short sound at **बरोबर?** finishes the choice. `docs/ARCHITECTURE.md` rule 10: in voice modes a confirm-window sound goes to `result` | `SOUND` during confirm increments an ignore count and stays on confirm. `CONFIRM_YES` returns the result only when `source` is `caregiver`. Unit test name: “rule 10: a sound during confirm never confirms”. Settings copy: “खात्री फक्त घरचे हो दाबतात.” |
| Categories | README try-it steps and the demo script use **वापरायची वस्तू** then **काठी** | Scan order is तातडीचं, आज, काही ऐकलं का?, शरीर, गरजा, माणूस. काठी is a needs item, not the first spoken category |
| Runtime model | README: “It can't yet tell हा from a cough.” Deck: “No AI model and no API key are used at runtime.” | YAMNet is loaded in the browser when the cascade is on. A top class in a six-name reject list is discarded. Accuracy of that reject list is **unknown**. If YAMNet does not load, coughs are not rejected by class |
| Test counts | Deck: 102/102 unit tests, 68/68 browser tests, 5,798 lines | This session: 174/174 unit tests; 37 passed and 1 failed in the non-Docker browser projects; 12,199 meaningful lines |
| Voice-only mode | Architecture: `responseMode: 'voice'` confirms on a second sound | The settings normaliser rewrites `voice` to `voice-caregiver-confirm`. The test override does the same. The reducer ignores a confirm-window sound in every mode |
| `cycles` | Architecture: after `cycles` (default 2), go to paused | Pause is a constant `SILENT_PAUSE_AFTER = 2`. `ctx.cycles` is stored and not read by the reducer |
| Result sentence | Architecture: editable because Marathi agreement cannot be generated from the name | Stored and displayed. No editor in Settings |
| Licence appendix | `docs/LICENCES.md` production table | Does not list `@mediapipe/tasks-audio` 1.3.0 |

The README line that a second sound finishes the choice, and the README line that a cough cannot be told from हा, were not edited in the eight local commits’ public README. Both are still in `README.md` as inspected.

### Local commits not on `origin/main`

1. `7ededb5` — caregiver-only confirm, 16 kHz PCM capture, `#/lab`, F0 eval script.
2. `226dcaf` — resampler, capture cleanup, lab back navigation.
3. `256b0dd` — Dexie v2, six topics, Today drawer, answer-backs, bad-day mode, call bell, photos off by default.
4. `4169044` — long-sound gap, chime stop, empty categories, mic reacquire, read-back exits, silent-cycle streak.
5. `dad2c89`, `2f2ff46` — Today drawer microphone shutdown.
6. `7c788c8` — bedside visual pass.
7. `8fc9c65` — YAMNet cascade, enrollment, judge inspector.

---

## 5. Technical differentiation, as implemented and as claimed

This section describes mechanisms and recorded comparisons. It is not a ranking.

### Mechanisms present in the local code

- Partner-style scanning: one option is spoken at a time; “something else” and stop stay available; a choice is read back; silence and “no” do not confirm.
- The person’s switch is a sound-energy burst, not a word recogniser. Marathi wording is spoken to them; they do not have to type.
- Confirmation is a separate caregiver button after read-back. Extra sounds at that step are counted and discarded.
- A second, optional classifier (YAMNet) can drop a burst whose top class is one of six non-speech labels, on device.
- A third, optional check compares a new burst with five or more enrolled हा embeddings from this browser.
- Inventory, photos, and family recordings stay in IndexedDB. The spoken clip order prefers the family’s recording.
- Time-of-day ranking uses only confirmed rows and can print the counts that put an item first.
- The call bell is isolated from ordinary selection: a short हा does not ring it.
- Bad-day mode shortens the list to four options and lengthens the window.
- Missing audio does not block the reducer: a caption and an estimated duration stand in, and an English browser voice is not used.

### Comparison table in the deck

`docs/DECK_TEXT_FINAL.md` says products were checked on 27–28 November 2026 against each product’s own page or store listing. This packet did not repeat that check. The deck names Avaz, Jellow Care, Ace Centre Echo, Voxetu, Ryan’s Voice, Vocable, and iOS Switch Control, and states what each was found to lack for this job. It says: “We do not claim to be first.” It says the combination it looked for was a caregiver-started spoken walk-through in Marathi, the person’s own photographed things, a sound as the switch, and a read-back confirmation.

That combination, as the deck defined it, is not a description of the local tree without qualification:

- The walk-through and the Marathi clips exist.
- Own photographs exist, and they are off until a caregiver turns photos on.
- A sound can mark a possible item. It cannot finish the choice. The deck’s own safety list still says confirmed “only after हो, or after a second sound in voice-only mode.” The second-sound path is not in the current reducer.
- The deck says no AI model at runtime. The local tree includes YAMNet.

---

## 6. Testing and user validation

### Observed this session (7 December 2026, local tree)

**Unit and component tests.** `npm test` (Vitest 5.1.2): `Test Files  46 passed (46)`, `Tests  174 passed (174)`, duration 7.04 s, start 23:25:56 local time. Failed: 0.

**Browser tests.** `npx playwright test` for projects `default`, `mic-spike`, `mic-ha`, `mic-haha`, `mic-silence`, `mic-tv`, and `mic-denied`. Installed Chrome via Playwright’s `channel: "chrome"`. Fake microphone files where those projects set them. The `docker` project was not run.

Result: **37 passed, 1 failed**, about 2.3 minutes. The web server command is `npm run build` (`tsc --noEmit` and Vite). The server started and the tests ran, so that command completed. A separate typecheck transcript was not kept.

Passed, among others:

- Home smoke; first visit starts in voice mode.
- Touch flow reaches **आबांनी हे निवडलं** without the microphone.
- **नाही** returns to the next item and logs a rejection.
- **दुसरं काही** at item level opens the next page; at category level opens the panel.
- Direct guess opens read-back.
- थांबा during speaking, listening, and confirm returns home.
- Keyboard: Tab, Enter, Space, Escape.
- Inventory: add, reload, edit, delete, photo; JPEG long edge and dropped source comment; family recording plays after reload in Chrome.
- Layout viewports 320×640, 360×800, 412×915, 800×360, 768×1024, 1280×800: the option **तातडीचं** is visible, and horizontal `scrollWidth` is asserted `<= innerWidth`. The spec also writes PNGs under `docs/screenshots/`. Those regenerated files were not kept. This packet does not treat the committed PNGs as a new visual review.
- Reduced motion: listening bars stay still.
- axe: no serious violations asserted on home, communicate scanning, communicate confirm, result, inventory, item editor, calibration, and settings. History, enrollment, and lab are not in that passing list. Whether they were axe-checked: **unknown**.
- Seed clips are served from `/audio/mr`.
- `mic-ha`: a fake burst during the item window reaches read-back.
- `mic-haha`: two bursts stay on confirm until caregiver हो, then the result line is **आबांनी हे निवडलं** and the label is **काठी**.
- `mic-silence`: about 52.7 s, reaches paused, possible-state count stayed 0.
- `mic-denied`: denied permission offers a tap into touch mode, then a selection.
- `mic-spike` stdout from this run: `count: 174`, `maxQuiet: -89.314`, `maxLoud: -18.143`. The 29 November log recorded 181 frames, quiet max −88.1 dBFS, burst max −18.2 dBFS. Same fixture name, different run, different figures.

**Failed.** `tests/e2e/mic-tv.spec.ts`: “continuous babble shows noise and never confirms”. After seeding a quiet floor and turning noise suppression off, the test clicks start and expects the text **आजूबाजूला आवाज आहे** within 10 seconds. The element was not found. The later assertions (result count 0, confirm count 0) did not run. This session therefore does not show whether that babble file reached confirm. The file is `tests/fixtures/audio/tv-babble.wav`. The test comment says Chrome’s noise suppressor gates the file, which is why the test turns suppression off.

### Recorded earlier (29–30 November 2026)

These runs are on older commits. They are not a result for the local tree.

`docs/SESSION_HANDOFF.md` (updated 30 November 2026) records: typecheck exit 0; Vitest 102/102; Playwright 68/68 in 52.4 s. An earlier same-day table records Vitest 97/97 and Playwright 66/66. `docs/AUDIT_REPORT.md` (29 November, commit `e775078`) records Vitest 97/97, Playwright 66 passed in 48.6 s, a browser touch walk-through on `localhost:3000`, and a network log whose hosts were localhost only. The audit’s product checks (second sound confirms only in `voice` mode; default mode does not confirm on a sound) describe the reducer **before** caregiver-only confirm. The audit also says seed photographs were not built yet; they were added later the same night. It says the live site, demo video, and pitch PDF were not built yet; the README now names all three.

`docs/AUDIO_TEST_LOG.md` (29 November, Playwright, fake WAV, not a bedside trial):

| Condition | Recorded result |
|---|---|
| `ha-burst.wav` levels | 181 frames. Quiet-window max −88.1 dBFS. Burst-window max −18.2 dBFS. A rerun the same day: quiet max −87.88, burst max −18.24 |
| One burst in the item window | Possible, then read-back of काठी |
| Two bursts in `voice` mode | Result **आबांनी हे निवडलं** for काठी. This matched the old reducer. The 7 December `mic-haha` test expects the opposite until हो is tapped |
| `silence.wav` | 28.9 s, paused, possible count 0 |
| `tv-babble.wav`, suppression on, 3 s | 147 frames, 23 above −45 dBFS, max −30, min −180. Noise line did not appear in 8 s. The log says an earlier noise-only file with suppression on reached a confirmed काठी |
| `tv-babble.wav`, suppression off | 146 frames, 145 above −45 dBFS, min −51, max −29. Noise line shown. Result count 0. Confirm count 0 |
| Permission `NotAllowedError` | Error text and स्पर्श वापरा, then a touch selection |

The manual room rows in that file are empty.

`docs/room-test/detector.json` (timestamp `2026-11-29T13:18:17.670Z`). `scripts/room-test.mjs` says the built-in microphone and speakers were used, sounds came from the speakers, and “ha”, TV, and talking were synthetic voices, not people. The detector was armed for the whole recording. YAMNet is not in that script.

| Condition | Recorded detector counts |
|---|---|
| Quiet room, nothing played, 120 s, suppression on | Level median −44.1 dB, p95 −30.1, max −20.1. Uncalibrated: 39 bursts, 10 sustained. Calibrated: 37 bursts, 5 sustained |
| Synthetic “हा” × 20, suppression on, 100 s | Uncalibrated: detected 8 of 20, 17 bursts outside the trials. Calibrated: detected 8 of 20, 21 bursts outside the trials |
| Synthetic “हा” × 20, suppression off, 100 s | Uncalibrated: detected 5 of 20, 15 bursts outside the trials. No calibrated block is in the file |

The audit’s written decision rule was: voice-only confirmation only if false confirmed requests with the TV are 0 and quiet-room detection is at least 16 of 20. The room file does not meet 16 of 20. The manual TV-run cell is empty.

`docs/ACCEPTANCE_CRITERIA.md` records, on 29 November, a fresh clone script printing `PASS`, `check-secrets.sh` printing `check-secrets: ok`, contrast script `25 pairs pass` with the lowest person-facing pair at 7.02, and axe 0 serious or critical on the screens listed at that time. Those commands were not re-run on 7 December 2026.

### User validation

| Question | Evidence |
|---|---|
| Session with a person who cannot name what they want | None in the repository. The deck says this has not been done |
| Clinical or therapist review | None recorded. The deck says a therapist review is planned and that nobody had been contacted |
| Household pilot, time-to-item versus guessing | None recorded. The deck lists those metrics as future metrics |
| Demo video | README records `https://youtu.be/pQbZhefsIHA`. `docs/DEMO_SCRIPT_FINAL.md` is a script for a role-played adult, captioned as not a patient, hard limit 3:00. This session did not play the video. Duration, whether it is public, and whether it shows the 30 November UI or the local UI: **unknown**. Acceptance criterion C10 was still `todo` in the criteria file |
| Lab clips from a real room | The lab screen can record them. No clip set or `docs/eval/` output is committed. YAMNet precision and recall: **unknown** |
| Caregiver dictation with Wispr Flow into Today cards | The label is on screen. No session log shows that a person used it |

---

## 7. Cost and scalability

### What is implemented

- No API key, no paid speech endpoint, and no usage meter in the app.
- Family data is per browser. A second phone does not see the first phone’s list unless someone rebuilds it there.
- Static files can be served by nginx in Docker or, as the README records, by GitHub Pages. The server does not receive the inventory. The Pages deploy script’s comment says the live site holds no family data.
- YAMNet and its Wasm run on the device CPU when the cascade is on. There is no per-classification fee in the code.
- First load of the tracked model assets is about 3.9 MB (tflite) plus 22 MB (wasm) plus 325 KB (js), plus the app bundle, fonts, 32 mp3 clips, and demonstration photographs. Exact production bundle size and cold-load time on a phone: **unknown**.
- nginx sets `index.html` to `Cache-Control: no-cache` and `/assets/` to one year, immutable. Gzip is on for css, javascript, json, svg, and woff2. The model path is not given a separate cache rule in `nginx.conf`.
- The deck states cost per family as ₹0 on a phone the family already owns, and static hosting on a free tier. That statement matches “no billed API in the app.” It does not include a measured phone, data, or battery cost. Phone ownership and free-tier limits were not re-checked.

### What was not measured

- Concurrent users, Pages bandwidth, error rate, or a load test: **unknown**.
- Battery and cascade latency on a phone: **unknown**. The debug panel can show a session p50 and p95; none is saved.
- IndexedDB size after months of photos: **unknown**. Photos are resized. `docs/RISK_REGISTER.md` leaves Safari eviction open.
- Multi-device backup: not implemented. A cleared site, a new browser, or an evicted store drops the list, the recordings, the history, and the enrollment.
- Horizontal scaling: one nginx container, no replica or queue configuration.
- The YAMNet file’s licence and any non-code cost of shipping it: **unknown** in-repo.

The design scales by adding browsers, not by adding rows on a server. That also means there is no central update of a family’s vocabulary and no shared history across caregivers’ phones.

---

## 8. Wispr Flow during development

### Recorded statements

- `README.md`: “The build was done with AI coding agents in Cursor. Prompts were dictated with Wispr Flow.”
- `docs/DECK_TEXT_FINAL.md` closing slide: the same sentence.
- `docs/DEMO_SCRIPT_FINAL.md`: the project is for the Scaler × Wispr Flow “India Runs on Voice” hackathon, Round 2, and “Prompts dictated with Wispr Flow.” The script’s YouTube description repeats that sentence.
- `docs/SESSION_HANDOFF.md` (30 November 2026): “Wispr Flow is confirmed.” An older acceptance row had said the README was still waiting for confirmation. The README as inspected does state that Wispr Flow was used.

### What is not in the repository

No prompt transcripts, dictation logs, session counts, hours, word counts, or a list of Wispr product features used (dictionary, snippets, or otherwise). Those quantities are **unknown**.

The eight local commits and the earlier history show work done in this repository with AI coding agents. Which sentences were dictated, and which were typed, is **unknown** beyond the statements above.

### Wispr Flow inside the product

Separate from development dictation. The Today drawer sets `data-dictation="wispr"` on a textarea and shows “Wispr Flow Ready” plus the privacy sentence. There is no Wispr client, key, or network call under `src/`. Saved card text and optional recordings stay in IndexedDB and play back through the local voice chain.

---

## 9. Known limitations and failure cases

### Safety limits the project states, which the code still supports

- A sound is not a sentence and is not treated as consent. The result verb is “chose.”
- Silence does not confirm. The 7 December silence browser test reached paused with no possible selection.
- **नाही**, **माहित नाही**, and confirm timeout do not write `confirmed`.
- The microphone is not armed while the app is speaking, plus 400 ms after playback ends, in the reducer and the detector tail.
- An English or Hindi browser voice is not selected for speech.
- Microphone permission failure offers touch for that visit.
- The app is not a medical device in its own copy. No diagnosis is stored.

### Failures and gaps with evidence

1. **A second हा does not confirm.** It is counted and the screen asks for हो. Anyone following the README or the demo script will do something the reducer ignores. `mic-haha` on 7 December passed under the new rule.
2. **Short हा on तातडीचं does not ring the bell.** Only a 2000 ms sound while that card is current, or an 800 ms press. A person who answers every card with the same short हा will skip the bell and reset the silent-cycle counter (`choose` returns the same scan for `call-bell` and `notice`).
3. **YAMNet reject is a top-class name check, and it fails open.** Classes outside the six names, including Speech, are not rejected. If the wasm or the tflite file fails, `ensureYamnet` returns `unavailable` and layer 2 does not reject. No committed evaluation gives a false-accept or false-reject rate. `?testTiming=1`, which all of the microphone browser tests use, sets `cascade: false`, so those tests do not exercise YAMNet.
4. **The personal check does not run below five takes.** Until then, a burst that passes the level detector and the YAMNet top-class check is accepted as a possible selection. Enrollment quality on a real voice: **unknown**.
5. **Room playback on 29 November, before YAMNet.** In a “quiet room, nothing played” for 120 seconds the level detector emitted 37–39 bursts. Synthetic हा from the speakers was detected 8 of 20 with suppression on and 5 of 20 with suppression off (uncalibrated). The script says these were not people. The bedside protocol that would replace this file is blank.
6. **TV babble, this session.** The browser test that expects the noise sentence did not find it within 10 seconds, with suppression off. Whether that file confirmed a choice was not reached. Historically, one noise file with suppression on did reach a confirmed काठी (`docs/AUDIO_TEST_LOG.md`). Product default suppression remains on (`docs/DECISIONS.md` D16).
7. **Sustained noise.** Three sustained events in one run set `suggestTouch`. The scan continues. A cough inside the 150–1500 ms burst window is a burst unless YAMNet’s top class is in the reject list. That last condition is unmeasured here.
8. **Self-trigger.** The tail guard is unit-tested at 400 ms. The 20-prompt room check in the risk register is not done.
9. **`cycles` does not change the pause.** Two silent cycles pause the run even if the stored number were different. The settings screen does not expose the number.
10. **Photos off by default.** The demonstration photographs are in the build and are not shown on the bedside cards until a caregiver enables them. A first visit is icons and words.
11. **One browser is the system of record.** No export of the inventory except the lab’s wav zip, which is a manual download of new recordings, not a backup of items. Clearing site data deletes the list, enrollment, and history.
12. **Microphone needs a secure context.** The README states that a phone opening the laptop over plain HTTP will not get the microphone. Not re-tested on a phone this session.
13. **Marathi browser speech is often absent.** The voice chain then uses a clip or a tone. Chrome on macOS having no Marathi voice is recorded as checked on 27 November 2026. Not re-checked this session.
14. **Clip pronunciation.** Approval is recorded for the 30 November `mr_lim_M` set. The LIMMITS speaker-release consent gap is recorded as accepted by the author of `ATTRIBUTION.md`. Two hyphenated phrases were spoken without the hyphen. The live category names have since changed; a new listen of every current label is not recorded.
15. **String review.** `docs/MARATHI_STRINGS.md` marks many rows reviewed on 29 November 2026. The uncommitted edit marks the English gloss of the start button as pending. Newer strings (enrollment, YAMNet verdicts, bad-day, today) are in `src/domain/strings.mr.ts`. A full family re-review of those newer strings is not recorded in the decisions file.
16. **Stage 7 speech recognition is absent.** The architecture still describes it, including that it would send audio to Google. Shipping that later would change the privacy claim. It is not in the current bundle.
17. **Documentation drift.** A jury using only the README, the demo script, or the deck will be told that a second sound confirms, that no model runs, and that the first category is वापरायची वस्तू. The local program does otherwise.
18. **Remote versus local.** The eight commits that contain caregiver-only confirm, the six categories, and YAMNet are not on `origin/main`. A submission or live site built from the remote on 30 November 2026 does not contain them. This packet did not fetch the live site to see what it is running.
19. **Test gap opened this session.** `mic-tv` failed. Treating the older “0 confirms” TV row as the current result would be wrong.
20. **Not a word recogniser, and not a detector of intent.** The project copy says this. The cascade does not change it into speech-to-text.

`docs/RISK_REGISTER.md` still lists most risks as open, including false triggers (R2), missed soft speech (R4), English TTS (R9), plain-HTTP microphone (R10), and IndexedDB loss (R14). R7 (pronunciation) is marked mitigated by the 30 November listen. R5 (fake-mic tests not receiving audio) is marked mitigated on 29 November. Those statuses were not rewritten after the 7 December `mic-tv` failure.

---

## 10. Supporting evidence and code references

### Primary files

| Topic | Path |
|---|---|
| Public pitch and try-it steps, including statements that disagree with the local reducer | `README.md` |
| Problem bounds | `docs/PROJECT_BRIEF.md` |
| Stack and the older state machine | `docs/ARCHITECTURE.md` |
| Decisions, including clip voice D20 and noise-suppression D16 | `docs/DECISIONS.md` |
| Dated test gates | `docs/ACCEPTANCE_CRITERIA.md`, `docs/TASKS.md` |
| 29 November audit of an earlier commit | `docs/AUDIT_REPORT.md` |
| Fake-mic log and blank bedside table | `docs/AUDIO_TEST_LOG.md` |
| Speaker-playback room JSON | `docs/room-test/detector.json`, `scripts/room-test.mjs` |
| Deck claims, cost table, launch plan, competitor table | `docs/DECK_TEXT_FINAL.md` |
| Demo script and hackathon line | `docs/DEMO_SCRIPT_FINAL.md` |
| Clip and photo attribution | `ATTRIBUTION.md` |
| Production licences as of 29 November | `docs/LICENCES.md` |
| Risks | `docs/RISK_REGISTER.md` |

### Code that fixes the facts in this packet

Defaults:

```5:23:src/storage/settings.ts
export const defaultSettings: Settings = {
  id: 'settings',
  personName: mr['person.default'],
  resultLine: mr['result.line'],
  responseMode: 'voice-caregiver-confirm',
  listenMs: 3500,
  cycles: 2,
  itemsPerPage: 4,
  noiseSuppression: true,
  audioDebug: false,
  voicePreference: 'family-first',
  badDayMode: false,
  photosEnabled: false,
  photoSize: 'off',
  callBellLongPressOnly: false,
  yamnetEnabled: true,
  personalCheckEnabled: true,
  personalThresholdOffset: 0,
};
```

A stored mode of `voice` is rewritten to caregiver-confirm:

```37:38:src/storage/settings.ts
  if (next.responseMode !== 'voice') return next;
  return { ...next, responseMode: 'voice-caregiver-confirm' };
```

A confirm-window sound does not confirm. Only caregiver हो does:

```422:431:src/domain/flow/machine.ts
  if (event.type === 'SOUND') {
    if (state.kind === 'scan' && state.phase === 'listening') {
      const option = pageOptions(ctx, state.level, state.categoryIndex, state.page)[state.index];
      if (!option) return state;
      return choose(state, option, 'voice', ctx);
    }
    if (state.kind === 'confirm') {
      return { ...state, heardHa: true, ignoredConfirmSounds: state.ignoredConfirmSounds + 1 };
    }
    return state;
  }
```

```495:497:src/domain/flow/machine.ts
  if (event.type === 'CONFIRM_YES') {
    if (state.kind !== 'confirm' || event.source !== 'caregiver') return state;
    return toResult(state, 'caregiver');
  }
```

Test timing turns the cascade off, and `mode=voice` is stored as caregiver-confirm:

```16:26:src/domain/flow/testOverride.ts
export function readRunOverride(search: string): RunOverride {
  const params = new URLSearchParams(search.replace(/^\?/, ''));
  if (params.get('testTiming') !== '1') return { testTiming: false };
  const requested = params.get('mode');
  const mode = requested === 'voice' ? 'voice-caregiver-confirm' : requested;
  // ...
}
```

Cascade accept and reject. A ready YAMNet top class of cough, television/music, or the other reject class returns `accepted: false` and does not run layer 3. Layer 3 runs only when the personal check is enabled, at least five takes are enrolled, and both the score and the threshold are finite. Otherwise the function accepts the burst:

```53:80:src/audio/input/cascadeGate.ts
export function decideCascade(input: CascadeInput): CascadeDecision {
  if (input.yamnetStatus === 'ready') {
    const kind = rejectKind(input.topClass);
    if (kind === 'cough') {
      return { accepted: false, verdict: CASCADE_VERDICTS.cough, ranLayer3: false, shortCircuited: true };
    }
    if (kind === 'tv') {
      return { accepted: false, verdict: CASCADE_VERDICTS.tv, ranLayer3: false, shortCircuited: true };
    }
    if (kind === 'other') {
      return { accepted: false, verdict: CASCADE_VERDICTS.other, ranLayer3: false, shortCircuited: true };
    }
  }
  const layer3 =
    input.personalEnabled &&
    input.enrolled >= 5 &&
    input.score !== null &&
    input.threshold !== null &&
    Number.isFinite(input.score) &&
    Number.isFinite(input.threshold);
  if (!layer3 || input.score === null || input.threshold === null) {
    return { accepted: true, verdict: CASCADE_VERDICTS.accept, ranLayer3: false, shortCircuited: false };
  }
  if (input.score < input.threshold) {
    return { accepted: false, verdict: CASCADE_VERDICTS.otherHa, ranLayer3: true, shortCircuited: false };
  }
  return { accepted: true, verdict: CASCADE_VERDICTS.accept, ranLayer3: true, shortCircuited: false };
}
```

YAMNet load failure becomes `unavailable` rather than a thrown error to the scan (`src/audio/input/yamnetClassifier.ts`, `loadYamnet` catch). Same-origin path check is in that file.

Call bell forwarding only while that option is current, and not when long-press-only is on: `shouldForwardLongHa` in `src/hooks/useFlowRunner.ts`. An 800 ms hold is in `BedsideFlow.tsx`. A short sound on the bell does not enter `possible`: `choose` in `machine.ts`.

Ranking formula: `scoreItem` in `src/domain/ranking.ts`. Scan category order: `categories` in `src/domain/categories.ts` and `rootOptions` in `src/domain/flow/options.ts`. Bad-day list and 4500 ms: `badDayOptions` and `BAD_DAY_LISTEN_MS` in `options.ts`.

Voice order and the Marathi-only browser voice: `resolveVoice` in `src/audio/output/voiceChain.ts`.

Enrollment minimum of five and leave-one-out threshold: `MIN_ENROLLMENT_TAKES`, `computeLeaveOneOutThreshold` in `src/audio/input/acousticEmbed.ts`; persistence in `src/storage/enrollment.ts`.

Today drawer dictation label with no Wispr client: `src/ui/components/TodayDrawer.tsx`.

### Commands this session

| Command | Result |
|---|---|
| `node scripts/count-lines.mjs` | `meaningful lines: 12199` |
| `npm test` | 46 files, 174 tests, 0 failed, 7.04 s |
| Playwright projects listed in section 6, Docker project omitted | 37 passed, 1 failed (`mic-tv`) |
| `git status -sb` | `main...origin/main [ahead 8]`, plus the uncommitted Marathi-strings gloss |
| `git rev-parse origin/main` | `b093e704a5030cff64a9c8ae242e532de1fb31b9` |
| Listing `public/models/yamnet/` | tflite 3.9 MB, wasm 22 MB, js 325 KB |
| `public/audio/mr/*.mp3` | 32 files |
| Installed `@mediapipe/tasks-audio` | 1.3.0, Apache-2.0 |

### Evidence that remains unknown

Live-site contents and whether they match either commit. Video duration and content. Docker Compose health on this date. Playwright `docker` project. YAMNet accuracy, latency, and battery cost. Any session with the intended user. Any household pilot. Wispr dictation volume during development. The YAMNet model file’s licence. Current GitHub Pages or npm registry re-check. Phone-on-LAN microphone behaviour.
