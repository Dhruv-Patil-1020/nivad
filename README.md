<h1><img src="public/logo.png" alt="" width="63" height="56" align="absmiddle" /> निवड · Nivad</h1>

For an adult with preserved Marathi comprehension who cannot name what he wants, Nivad speaks his own list in Marathi. He marks a choice with one short sound, **हा**, or with a tap. A choice is stored only after the person beside him presses **हो**.

Nivad संवादासाठी मदत आहे; उपचार नाही.

| Send | Where it is |
|---|---|
| Code | https://github.com/Dhruv-Patil-1020/nivad |
| Live page | https://dhruv-patil-1020.github.io/nivad/ |
| Deck text | `docs/DECK_TEXT_FINAL.md`. `deck/Nivad-pitch.pdf` is the 30 Nov deck and has not been rebuilt from that text |
| Video | https://youtu.be/pQbZhefsIHA is the 30 Nov take and has not been re-recorded |

`origin/main` is `3bae6be`. GitHub Pages is `c61e93a` (`deploy: main@3bae6be`) at https://dhruv-patil-1020.github.io/nivad/. This working tree is not that Pages deploy. The live page is not a copy of the code described below.

## Try it

Open a local build in Chrome. No account. No API key. A first visit starts in **आवाजाने निवड — खात्री घरच्यांकडून**. Chrome asks for the microphone when you tap **सगळं विचारा — सुरू करा**.

```bash
git clone https://github.com/Dhruv-Patil-1020/nivad
cd nivad
docker compose up --build
```

Then open http://localhost:3000. That port shows this app. `.env` is not required. `.env.example` only has `NIVAD_PORT=3000`.

A clone of `origin/main` (`3bae6be`) is not this working tree. `docker compose` on that clone builds `3bae6be`, not this tree.

### Environment variables and API keys

None are required. The app has no backend, no API key and no `.env`. The only variable anywhere is the optional `NIVAD_PORT` (host port for Docker, default 3000), listed in `.env.example`. The build-time `VITE_BASE` is used only to publish a GitHub Pages copy under `/nivad/`. Nothing in the running app calls an external API. Marathi speech is a saved family recording or a committed clip. A missing, corrupt, or failed clip is not spoken by the operating system: `speechSynthesis` is not used. The screen explains the failure in Marathi and offers **पुन्हा प्रयत्न करा** and **स्पर्शाने निवडायला मदत करा**.

On this machine: `npm ci`, then `npm run dev`.

| Use it | What it does | Try it |
|---|---|---|
| Choose by sound | The default. A short sound marks the item on screen. Nivad reads it back. The person beside him taps **हो**. A second **हा** is ignored and counted. Silence never confirms. | Allow the microphone, tap start, say **हा** when **गरजा** is showing, say **हा** when **काठी** is showing, then tap **हो**. |
| Choose by touch | No microphone. Tap the spoken item, then **हो**. | **सेटिंग्ज**, then **स्पर्शाने निवड**. |
| Call bell | **तातडीचं** is the first spoken option. A short **हा** reaches read-back and still needs **हो**. An 800 ms touch hold rings it immediately. A long **हा** rings it only after **लांब हावर तातडीचं** is turned on. That switch is off. | Hold the **तातडीचं** button. Leave the voice-hold switch off unless the room is quiet. |
| Make the list his | Add a photo and a recording of the name in the family's voice. | Open **वस्तू**, then add an item under **गरजा**, **शरीर**, or **माणूस**. |

### One minute, by voice

1. Open http://localhost:3000 and tap **सगळं विचारा — सुरू करा**. Allow the microphone.
2. Nivad says **काय हवंय?** and then, in order, **तातडीचं**, **आज**, **काही ऐकलं का?**, **शरीर**, **गरजा**, **माणूस**, and **दुसरं काही**.
3. When **गरजा** is on screen, say **हा**. When **काठी** is on screen, say **हा**. The screen shows **हे?**, then Nivad says **काठी** and **बरोबर?**.
4. Tap **हो**. A second **हा** stays on that screen. It does not confirm, it does not show a scolding rejection line, and **थांबा** stays reachable. Waiting without **हो** does not store the choice.

The result line reads **आबांनी हे निवडलं** until someone edits **निकालाचं वाक्य** in **सेटिंग्ज**.

If the microphone is refused, the screen offers **स्पर्श वापरा**. That moves this browser tab to touch for the visit only; the saved mode stays voice. **आवाज पुन्हा वापरा** on the home screen switches back.

If the on-device noise model does not load, the screen says **आजूबाजूचा गोंगाट गाळता येत नाही. स्पर्शाने निवडा.** Voice selection stays closed until the model is ready or a caregiver turns the model off. Touch still works.

### One minute, no microphone

1. Tap **सेटिंग्ज**, then **स्पर्शाने निवड**, then **मागे**.
2. Tap **सगळं विचारा — सुरू करा**.
3. When **गरजा** is on screen, tap it.
4. When **काठी** is on screen, tap it.
5. When **हो** is shown, tap it.

Bedside pictures stay off until **सेटिंग्ज → फोटो दाखवा** is **मध्यम** or **मोठे**. The default is **बंद (डिफॉल्ट)**. On 30 Nov 2026 the published page showed the stick picture; that was the tree that was live that day, and pictures were on. This tree hides them until a caregiver turns them on.

![Result after a touch run chooses काठी. Playwright screenshot, not a photograph of a person.](docs/screenshots/stage3-result.png)

## Who it is for

An adult with preserved Marathi comprehension who cannot say the name of the thing he wants, and the family member sitting with him. The list is his: a stick, water, tea, someone to call. The family stops guessing one idea after another.

## How a run goes

The six live categories are **तातडीचं**, **आज**, **काही ऐकलं का?**, **शरीर**, **गरजा**, and **माणूस**. **दुसरं काही** is always last on a page. It is navigation, not a stored category. **आज** and **काही ऐकलं का?** offer today cards. **शरीर**, **गरजा**, and **माणूस** offer the 19 seed items plus anything the family adds. **कठीण दिवस** speaks three essentials at 4.5 seconds each: the call bell, water, and the bathroom. **घरच्यांना बोलवा** stays a touch button until a clip exists whose spoken words name the family. **यांना बोलवा** is not used in its place.

A sound or a tap shows **हे?**. Nivad then reads the label back and asks **बरोबर?**. **नाही**, or waiting too long, does not store a confirmed choice. **थांबा**, or Escape, returns home and disarms the microphone.

**हो** is the only confirmation. The reducer accepts `CONFIRM_YES` only when `source` is `caregiver`. The **हो** button sends that source. `SOUND` during confirm does not. Silence does not.

The microphone is disarmed while a clip is playing, and for 400 ms after that clip ends. The operating system voice is not played.

**तातडीचं** after **हो**, or after the 800 ms hold, is the call bell. The quiet-room voice hold (**लांब हावर तातडीचं**) is off unless a caregiver opts in. A stored older flag that allowed voice holds does not turn that opt-in on.

## What the phone hears

The default gate is a level detector plus on-device YAMNet (`@mediapipe/tasks-audio` 1.3.0, model file under `/models/yamnet/`). YAMNet drops a burst whose top class is cough, throat clearing, sneeze, clapping, or television. Non-vocal Music is dropped. A steady voiced tone that YAMNet calls Music is kept, and so is Music when Singing or another vocal class is competitive with it. After five saved **हा** takes, a personal MFCC check can also run. That check is off until a caregiver turns it on, and it does nothing until five takes exist. A caregiver can turn either layer off.

This is not speech recognition. It does not know that the sound was the word **हा**. The same one-bedroom offline WAV set is in `docs/eval/real-room-20261208.md` and re-scored in `docs/eval/real-room-20261209.md` (n = 1 beneficiary, n = 1 other household speaker). It is an engineering benchmark of those files. It is not a clinical result and it is not a multi-household efficacy result. On the 9 Dec replay, level, YAMNet, and personal recall are 18/21 on bench A and 16/17 on bench B. The personal recall drop against level is 0 percentage points on both. Bench C, television on, is 9/36 at the level gate, 4/36 after YAMNet, and 2/36 after the personal check. The replay marks bench C FAIL, because the higher layers dropped some bursts the level gate had accepted. A tap still selects while the television is on. TV-only `dist_tv_01` and `dist_tv_02` still emit 0/0/0 bursts. `dist_cough_02` is 6 bursts at the level gate, 1 after YAMNet, and 0 after the personal check. A Music label is dropped unless the slice is a steady voiced tone or a vocal class such as Singing is competitive with it. YAMNet does not separate the two speakers: both come back as Speech. The TV-bed onset parameters were fit on this one bedroom. They are not a claim about any other room. The live bedside rows in `docs/AUDIO_TEST_LOG.md` are still blank.

If YAMNet cannot load, voice selection is closed and the Marathi degraded-filter line is shown. Touch remains.

## Pictures, today, and voice

The demo list has neutral pictures for the belongings, the body rows, and **डॉक्टर**. **मुलगा**, **सून**, and **नातू** stay icons in a plain production build. Real family photos are added locally, on the family's own device, in **वस्तू**. A developer machine can also hold the gitignored files `public/demo/son.jpg`, `daughter-in-law.jpg`, and `grandson.jpg`. They are not in the repository. A plain `npm run build` leaves them out of `dist/` unless `NIVAD_INCLUDE_LOCAL_PORTRAITS=1`. The service-worker precache ignores those three names either way. They are also excluded from the Docker image (`.dockerignore`) and from a Pages build (`scripts/deploy-pages.sh`).

**आज** cards are typed by the caregiver for that day. Nivad stores that typed text on the phone. A third-party voice keyboard, including Wispr Flow, follows its own privacy and network policy. The drawer does not claim that keyboard audio stays on the phone. Four answer-backs can be recorded in the family's voice (**हो, ऑर्डर झाली आहे**, **मी लगेच येतो**, **थोड्या वेळाने करूया**, **बघून सांगतो**). This working tree also has four `mr_lim_M` mp3s for those lines (`ans_ordered`, `ans_coming`, `ans_later`, `ans_check`). A saved family recording still wins under the default preference. A restored `piper-first` preference plays the bundled clip first. The LIMMITS speaker-consent gap for `mr_lim_M` is still open. Those four lines were not part of the 30 Nov listen. They are in this local tree and are not in the published `origin/main` `3bae6be`.

The default voice order is a family recording if one was saved, then a Marathi clip in this tree. There is no operating-system voice and no tone standing in for a missing phrase. A restored `piper-first` preference plays the bundled clip before that family recording. The clips are synthetic, from Indic Tiny TTS Marathi, male voice `mr_lim_M`. All six live categories have a bundled clip in that voice. The working tree has 40 manifest mp3s. The LIMMITS 2024 speaker-consent gap is still open until human-recorded native Marathi clips replace `mr_lim_M`. Native replacement clips are not installed. The lines added on 8 Dec 2026, including the four answer-backs, were not part of the 30 Nov listen. Coverage is in `ATTRIBUTION.md`. The model is not in the app and not in the Docker image. There is no speech-service API key. `webkitSpeechRecognition` is not in this build.

Typing is not required for a choice. The result sentence can be edited in **सेटिंग्ज**. Renaming the person updates a sentence that was still the automatic one. A sentence the caregiver has edited stays.

**सेटिंग्ज** can save a JSON backup of the items, photos, family recordings, today cards, answer-backs, enrollment, and settings, and can read that file back. The file stays on the phone. The exported JSON is not encrypted, it contains the local recordings and photos, and the caregiver should keep that file private. Import checks the file before it opens an IndexedDB write: schema version, size, photo and audio types, duplicate ids, and the type of each settings field that is present. Item ids and today-card ids are trimmed before that duplicate check. Answer-back ids are not trimmed; each must be exactly `ordered`, `coming`, `later`, or `check`. `listenMs` must be a finite number from 2000 to 8000, `itemsPerPage` an integer from 1 to 8, and `cycles` an integer from 1 to 5. Booleans must be booleans. `calibration` must be missing, null, or a plain object. When it is an object, all six numeric keys (`noiseFloorDb`, `haPeakDb`, `haMedianMs`, `marginDb`, `thresholdDb`, and `at`) and a string `device` are required, and an unknown calibration key is rejected. `promptRecordingMime: null` is accepted, as is a valid `audio/*` type (and an `image/*` type other than `image/svg+xml`). Unknown settings keys outside `calibration` are ignored. A backup that asks for voice confirmation, or that only turns off the old long-press flag, is normalised: the caregiver's **हो** remains the only confirmation, and the voice call bell stays off unless that file sets the voice-hold switch to true. A file that fails these checks is refused, and every table stays as it was. The accepted file replaces those five tables in one IndexedDB transaction. Dexie is at version 3. Version 3 adds a `traces` table and does not rewrite the older tables.

A bedside run can store one redacted trace: when it ended, how long it took, the outcome, the mode, whether the filter was ready, how many rejects or unsure answers happened, ignored confirm sounds, and a cascade p50 when one was measured. There is no audio and no name in that row. The latest 30 are kept. The completed p50 and p95 use only runs that ended confirmed, and that elapsed time includes the retries inside the run. Timeouts, pauses, and stops are counted apart and are not given a completion time. The summary is in **सेटिंग्ज**, and also on the bedside screen when **आवाज तपासणी** is on. A second **हो** in the same run writes one confirmed row. A later run, including one after a reload, has its own id, so the same item can be confirmed again.

## What it does not do

- It does not recognise words. A sound is a burst that passed the level gate and, when YAMNet is loaded, was not in the reject list.
- It does not treat a cough as safe to ignore in every room. The single-household replay above is the measurement. The bedside protocol has not been filled in.
- Silence does not finish a choice. A second **हा** during **बरोबर?** does not finish it either.
- It does not send the list, the photos, the microphone audio, or the backup file to a server. They stay in this browser (IndexedDB, name `nivad`) unless a caregiver saves the JSON file themselves. There is no sync. Safari can still evict the store.
- The microphone needs HTTPS or localhost. A phone that opens the laptop over plain HTTP will not get it.
- There is no separate hardware switch.
- Planned online caregiver speech recognition is not implemented. The unused string **ही सुविधा Google ची ऑनलाइन सेवा वापरते** is not shown.

Nivad is not for a medical decision or for consent.

## Where the detail lives

`docs/ARCHITECTURE.md` is the shipped flow. `docs/AUDIO_TEST_LOG.md` separates the 29 Nov 2026 fake-microphone log from the 8 Dec 2026 offline WAV benchmark. Licences are `docs/LICENCES.md` and `ATTRIBUTION.md`. The source licence is MIT (`LICENSE`).

## Checks on this working tree (9 December 2026)

These numbers are this tree, not the 29 Nov counts (102 unit tests, 68 browser tests, 5,798 meaningful lines) and not a measure of human accuracy. The old "66" and "67" were not the same kind of number: 66 was a Playwright total on an earlier tree, and 67.0 was a weighted score out of 100 for commit `e775078`.

| Check | Result |
|---|---|
| Unit tests (`npm test`) | 249 passed, 59 files. Vitest printed `Start at 02:27:00` on 9 Dec 2026 |
| Meaningful lines (`node scripts/count-lines.mjs`) | 13,995. Tests are not included |
| `node scripts/verify-marathi-clips.mjs` | PASS, `files=40 orphans=0 categories=6 seeds=19 answerBacks=4` |
| Contrast (`node scripts/contrast-check.mjs`) | 30 pairs pass |
| `scripts/check-secrets.sh` | ok. The MediaPipe wasm export name `mediapipeLoggerGetEncodedApiKey` is excluded. That identifier is not a stored key |
| Docker | Not run on 9 Dec 2026. `docker info` exited 1 because the daemon socket was not there. Compose, `--project=docker`, and `scripts/fresh-clone-test.sh` were not run. That script clones committed history and then runs Compose |
| Plain `npm run build` | exit 0. `dist/` is 34,683,299 bytes. `scripts/check-dist-invariants.mjs` printed `portraits=0`, `precache_files=118`, `precache_entries=118`, `precache_duplicate_urls=0`, `precache_bytes=34659268`, `precache_mp3s=40`, and both `yamnet.tflite` and `audio_wasm_internal.wasm` precached. Workbox logged 118 entries (33,837.38 KiB) |
| Non-Docker Playwright | 9 Dec 2026: `npx playwright test --project=offline-pwa --project=filter-unavailable --project=mic-tv --project=mic-ha --project=mic-haha --project=mic-yamnet-reject --project=mic-personal --project=mic-personal-mismatch --project=a11y --reporter=line` passed 25 (58.8s). That command selects 25 tests. Docker was not run |

`dist/` from that plain build. Family portraits were on disk under `public/demo/` and were not copied into `dist/`.

| Piece | Bytes |
|---|---|
| `/models/yamnet/` | 27,521,941 |
| `audio_wasm_internal.wasm` | 23,062,221 |
| `yamnet.tflite` | 4,126,810 |
| `audio_wasm_internal.js` | 332,910 |
| Images outside `/models/` and `/audio/` | 4,757,338 |
| Fonts | 1,187,712 |
| JavaScript in `/assets/` (`index` 426,686, React runtime 218,235, `audio_bundle` 66,876, rolldown 590) | 712,387 |
| `/audio/mr/` (40 mp3s plus `manifest.json`) | 405,036 |
| CSS | 73,346 |
| `sw.js` | 8,919 |
| `workbox-9c191d2f.js` | 15,112 |
| `manifest.webmanifest` | 408 |
| `index.html` | 1,100 |

nginx serves `/models/` and `/audio/` with `Cache-Control: public, max-age=2592000`. The names are not hashed, so that cache can expire. `/assets/` stays `immutable` for one year. `index.html`, `/sw.js`, and `/manifest.webmanifest` stay `no-cache`. `.wasm` is `application/wasm`, the wasm `.js` is `application/javascript`, `.tflite` is `application/octet-stream`, `.mp3` is `audio/mpeg`, and the manifest is `application/manifest+json`.

A root preview registers `/sw.js`. A build with `VITE_BASE=/nivad/` registers `/nivad/sw.js`, and the manifest `scope` and `start_url` are `/nivad/`. The precache URLs stay relative to that scope.

Wispr Flow dictation is planned for the final sprint. Session evidence will be recorded in [the build log](docs/WISPR_FLOW_TRACES.md).
