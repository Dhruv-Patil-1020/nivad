# Architecture

Project memory from the blueprint stack table, repository layout, data model, state machine, and audio sections (2026-11-28). The behaviour sections below were aligned to the shipped reducer on 2026-12-08. Where an older sentence disagreed with `src/`, the sentence was replaced. Dated decisions in `docs/DECISIONS.md` keep their original dates.

## Stack

Versions and licences were checked on npm on 28 Nov 2026 and re-checked in Stage 0 (see `docs/DECISIONS.md`). The UI stack from that day is still the UI stack. The on-device classifier was added later and is listed here.

| Concern | Choice | Why this, not the alternative |
|---|---|---|
| Framework | React 19.3.1 + react-dom 19.3.1 (MIT) | Mature, best agent familiarity |
| Build | Vite 8.4.0 + @vitejs/plugin-react 6.3.0 (MIT) | Fast dev server, static output. Requires Node ^20.19 or ≥22.12 |
| Language | TypeScript 5.9.3, pinned (Apache-2.0) | TypeScript 7.0.2 (the native compiler) shipped days ago. Avoid a compiler rewrite at a deadline |
| Accessible primitives | React Aria Components 1.22.1 (Apache-2.0) | Accessible Dialog, TextField, RadioGroup, ToggleButton, Meter (microphone level), FileTrigger with `defaultCamera="environment"`, and press handling that behaves the same on touch and mouse. One package, no code generator. Alternative considered: shadcn/ui 4.23 (Radix or Base UI), rejected because it generates many files and its value is mostly visual styling we replace |
| Styling | Tailwind CSS 4.3.5 + @tailwindcss/vite (MIT) + CSS variables for tokens | CSS-first configuration in v4, no config file needed |
| Icons | lucide-react 1.83.0 (ISC) | Consistent, tree-shakeable. No emoji as icons |
| Font | @fontsource/mukta 5.3.0 (reading face) and @fontsource-variable/noto-sans-devanagari 5.3.0 (fallback), both OFL-1.1 | Self-hosted. No request to Google Fonts |
| Storage | Dexie 4.4.7 + dexie-react-hooks 4.4.0 (Apache-2.0) | IndexedDB with typed tables, Blob storage for photos and recordings, live queries. Alternative: idb 8.0.4 (ISC, smaller, more code to write) |
| Flow logic | Pure TypeScript reducer (no library) | Fully unit-testable, no dependency. Alternative: XState 5.33 (MIT), rejected to keep the dependency count and learning surface small |
| Audio output | Web Audio API (`AudioContext`, `decodeAudioData`, `AudioBufferSourceNode.onended`) | Exact knowledge of when playback ends. This is critical for muting the microphone switch while the app speaks |
| Marathi clips | Indic Tiny TTS Marathi, male `mr_lim_M`, runtime 0.3.0, used offline to generate the committed mp3s. The model is not shipped. Licence layers are in `ATTRIBUTION.md` | Clips are committed, so Docker never runs Python |
| Family voice | MediaRecorder (`audio/webm;codecs=opus` in Chrome; `audio/mp4` in Safari) | Store MIME type with the Blob |
| Browser TTS fallback | `speechSynthesis` only for a voice whose `lang` starts with `mr` and whose `localService` is `true` | `en-US` and `hi-IN` are never selected. A remote or non-Marathi voice is not a fallback. No local Marathi voice means a tone and a caption |
| Microphone switch | `getUserMedia` + a level detector, then on-device YAMNet (`@mediapipe/tasks-audio` 1.3.0), then an optional personal MFCC check after five हा takes | The model file is served from this origin (`/models/yamnet/`). The app does not download it at runtime. If it fails to load, voice selection closes and the Marathi degraded-filter line is shown. Touch still works. Turning YAMNet off in settings returns to the level gate |
| Caregiver speech recognition | Not in the shipped build | Stage 7 (`webkitSpeechRecognition`, online, `mr-IN`) is still `todo` in `docs/TASKS.md`. `src/` does not call it. The disclosure string exists and is not rendered. Shipping it would send audio to Google, which this build does not do |
| Unit/integration tests | Vitest 5.1.2, jsdom 31.0.1, @testing-library/react 16.3.3 + @testing-library/dom 10.4.2 (required peer), @testing-library/user-event 14.6.13, @testing-library/jest-dom 8.0.0 (peers: vitest ≥5 <6, dom ≥10 <11; import `@testing-library/jest-dom/vitest`), fake-indexeddb 6.2.8, @types/node 24.19.4 | Peer ranges checked on npm 28 Nov 2026. Vitest 5 needs Node ^22.12, ^24 or ≥26 |
| Browser tests | @playwright/test 1.65.1 with installed Google Chrome (`channel: "chrome"`) and fake-microphone WAV fixtures | Chrome's headless shell may not support fake media devices |
| Accessibility tests | @axe-core/playwright 4.14.1 (MPL-2.0, dev only) | Automated WCAG checks on every screen |
| Container | Build: `node:24-alpine` (Node 24 LTS). Serve: `nginx:1.30-alpine` (stable) on port 3000 | Static files, no runtime secrets, nginx listens on all interfaces by default |
| Offline shell | `vite-plugin-pwa` 2.0.0 generates `sw.js` with Workbox (`workbox-build` 7.4.1, MIT, devDependency). `maximumFileSizeToCacheInBytes` is 30 MiB so the 23 MB wasm and the 4 MB `.tflite` are precached with the app shell and the Marathi mp3s. `globIgnores` excludes `son.jpg`, `daughter-in-law.jpg`, and `grandson.jpg`. `src/main.tsx` registers `${import.meta.env.BASE_URL}sw.js` in production. nginx serves `/sw.js` with `Cache-Control: no-cache` | A first visit still needs the network. After the precache, a reload can be served from Cache Storage. Playwright `offline-pwa` is the browser check. A phone airplane-mode matrix is not filled in |
| Live link (P2) | GitHub Pages. The published Pages commit is `c61e93a`, which deployed `main` `3bae6be`. This working tree is not that deploy | HTTPS, so the microphone works on Android. No account beyond GitHub |

Not used, on purpose: backend server, database server, authentication, router library, state-management library, LLMs, cloud speech APIs, `webkitSpeechRecognition`, VAD packages (@ricky0123/vad-web 0.0.31 is pre-1.0 and is not a dependency), in-browser Piper (@mintplex-labs/piper-tts-web 1.0.5 downloads a large model at runtime). YAMNet runs from local files. That is the runtime model. It is not a cloud API.

## Repository layout

```
nivad/
├─ docker-compose.yml        # one service, "${NIVAD_PORT:-3000}:3000"
├─ Dockerfile                # node:24-alpine build → nginx:1.30-alpine serve
├─ nginx.conf                # listen 3000; SPA fallback; correct MIME; gzip
├─ .dockerignore  .gitignore  .env.example  LICENSE (MIT)  ATTRIBUTION.md  README.md
├─ package.json  package-lock.json  tsconfig.json   # one TypeScript project (types: vite/client, node)
├─ vite.config.ts            # Vitest config, Workbox precache, portrait guard
├─ playwright.config.ts
├─ index.html                # <html lang="mr">
├─ public/
│  ├─ audio/mr/*.mp3         # Indic Tiny TTS male clips; see ATTRIBUTION.md
│  └─ demo/*.jpg             # object photos (EXIF stripped)
├─ src/
│  ├─ main.tsx  App.tsx
│  ├─ styles/tokens.css  styles/global.css
│  ├─ domain/                # pure logic, no React, no browser APIs
│  │  ├─ types.ts  categories.ts  seed.ts  strings.mr.ts
│  │  ├─ cycles.ts  resultLine.ts
│  │  ├─ ranking.ts  ranking.test.ts
│  │  ├─ labels.ts  labels.test.ts
│  │  └─ flow/ machine.ts  machine.test.ts  events.ts  selectors.ts  options.ts
│  ├─ audio/
│  │  ├─ output/player.ts    # Web Audio clip player, emits playing/ended
│  │  ├─ output/voiceChain.ts  output/browserTts.ts
│  │  ├─ input/micStream.ts  input/levelMeter.ts  input/detector.ts
│  │  ├─ input/yamnetClassifier.ts  input/cascadeGate.ts  input/acousticEmbed.ts
│  │  └─ input/calibration.ts
│  ├─ storage/ db.ts  items.ts  history.ts  settings.ts  backup.ts  traces.ts  images.ts  *.test.ts
│  ├─ hooks/ useFlowRunner.ts  useVocalSwitch.ts  useInventory.ts  useSettings.ts
│  ├─ ui/components/         # BigButton, OptionStage, ListeningIndicator, ProgressDots,
│  │                         # ConfirmBar, MicMeter, PhotoPicker, VoiceRecorder, ItemForm,
│  │                         # EmptyState, ErrorBanner, StopButton
│  └─ ui/screens/            # Home, Communicate, Inventory, ItemEditor, History,
│                            # Settings, Calibration, Enrollment, DirectGuess, Lab (`#/lab`)
├─ tests/
│  ├─ e2e/*.spec.ts
│  └─ fixtures/audio/*.wav   # generated by scripts/make-audio-fixtures.mjs
├─ scripts/
│  ├─ tts/phrases.json  tts/generate_clips.py  tts/README.md
│  ├─ make-audio-fixtures.mjs  count-lines.mjs
│  ├─ verify-compose.sh  fresh-clone-test.sh  check-secrets.sh
├─ docs/                     # persistent project memory (committed)
├─ deck/
├─ assets-incoming/          # gitignored drop folder for raw photos
└─ playbook/                 # gitignored reference
```

Separation rules:

- `domain/` never imports React or browser APIs.
- `audio/` and `storage/` never import UI.
- Screens stay small; any screen file over ~250 lines must be split.

## Data model

Dexie database `nivad`. Version 1 is the original items, selections, and settings tables. Version 2 adds `todayCards`, `answerBacks`, and `enrollment`, and rewrites stored `use` and `food` category ids to `needs`. Version 3 adds `traces` and does not rewrite the older tables.

```ts
type CategoryId = 'urgent' | 'today' | 'heard' | 'body' | 'needs' | 'person';
type LegacyCategoryId = 'use' | 'food'; // read path and the v2 upgrade both become 'needs'
type ResponseMode = 'voice' | 'voice-caregiver-confirm' | 'touch' | 'caregiver';

interface Item {
  id: string;
  categoryId: CategoryId;    // belongings live in body, needs, or person
  labelMr: string;            // "काठी"
  labelEn?: string;           // caregiver help only, never spoken
  photo?: Blob;               // resized JPEG ≤ 1024 px long edge
  seedPhotoUrl?: string;      // relative; always resolve with import.meta.env.BASE_URL
  icon?: string;
  recording?: Blob;
  recordingMime?: string;
  seedClipKey?: string;       // key into public/audio/mr/ when a clip exists
  defaultOrder: number;
  archived: boolean;
  createdAt: number; updatedAt: number;
}

interface Selection {
  id: string;
  itemId: string; categoryId: CategoryId;
  at: number;
  bucket: 'morning' | 'midday' | 'evening' | 'night';
  outcome: 'confirmed' | 'rejected' | 'unconfirmed-timeout' | 'unsure' | 'call-bell';
  method: 'voice' | 'touch' | 'caregiver';
}

interface Settings {          // single row, id = 'settings'
  id: 'settings';
  personName: string;         // default "आबा"
  resultLine: string;         // default "आबांनी हे निवडलं"
  resultLineCustomized?: boolean; // false while the sentence still follows personName
  responseMode: ResponseMode; // stored default 'voice-caregiver-confirm'
                              // A stored 'voice' is rewritten to 'voice-caregiver-confirm'
                              // on every read, including the test override `mode=voice`.
                              // The microphone is requested only in a voice mode, on the
                              // Start press, and released when leaving the run.
  listenMs: number;           // default 3500, range 2000–8000
  cycles: number;             // default 2, clamped to 1–5 by clampCycles; the reducer reads it
  itemsPerPage: number;       // default 4 (plus "मागे" and "दुसरं काही" on item pages)
  photosEnabled: boolean;     // default false
  photoSize: 'off' | 'medium' | 'large'; // default 'off'; pictures show only when both allow it
  yamnetEnabled: boolean;     // default true
  personalCheckEnabled: boolean; // default true, inert until five enrollment takes
  personalThresholdOffset: number;
  callBellVoiceHoldEnabled: boolean; // default false. Long हा rings तातडीचं only when true
  callBellLongPressOnly: boolean;    // kept for old rows. Voice holds do not read it
  badDayMode: boolean;        // default false. Four essentials, 4500 ms listen
  calibration?: { noiseFloorDb: number; haPeakDb: number; haMedianMs: number;
                  marginDb: number; thresholdDb: number; at: number; device: string };
  promptRecording?: Blob; promptRecordingMime?: string;
  voicePreference: 'family-first' | 'piper-first';
}
```

`resultLine` is edited in Settings (`src/domain/resultLine.ts`). The default for **आबा** stays **आबांनी हे निवडलं**, because Marathi ergative and gender forms are not generated from the name. Any other name starts as `<name> यांनी हे निवडलं`. Renaming the person updates a line that still matches the previous automatic sentence. A line with `resultLineCustomized: true` is left alone. Rows saved before the editor, which kept **आबांनी हे निवडलं** next to another name, are migrated to the automatic sentence unless they were already marked custom.

Indexes:

- `items: 'id, categoryId, archived, defaultOrder'`
- `selections: 'id, itemId, at, bucket, outcome'`
- `settings: 'id'`
- `todayCards: 'id, bucket, order, createdAt'`
- `answerBacks: 'id'`
- `enrollment: 'id'`
- `traces: 'id, endedAt, outcome'`

Only `confirmed` selections affect ranking. Other outcomes stay in History. "दुसरं काही" is a navigation option (`id: 'else'`). It is not a `CategoryId`.

A confirmed selection id is `${runId}:confirmed:${itemId}:${categoryId}` (`src/storage/history.ts`). The run id is created once when that bedside run starts or restarts (`crypto.randomUUID`, or a time-and-random fallback). A second insert of that id, from a second **हो** or from an audio error while the result is still showing, keeps the first row. A run after a reload gets a new id, so the same item can be confirmed again.

`src/storage/backup.ts` writes schema version 1 JSON (`app: 'nivad'`) for items, settings, today cards, answer-backs, and enrollment. Photos and recordings are base64 with an `image/*` or `audio/*` type (`image/svg+xml` is refused). Import checks the file before it opens an IndexedDB write. The checks are: size, schema version 1, `app: 'nivad'`, duplicate ids, and each present settings field's type. Item ids and today-card ids are trimmed (non-empty, at most 80 characters) and duplicate-checked after that trim. Answer-back ids are not trimmed: each must be exactly `ordered`, `coming`, `later`, or `check`, and a second copy of one of those ids is refused. `listenMs` must be a finite number from 2000 to 8000. `itemsPerPage` must be an integer from 1 to 8 (the screen stores 4 and does not edit it). `cycles` must be an integer from 1 to 5. Booleans must be booleans. Strings must be strings. `responseMode`, `voicePreference`, and `photoSize` must be on their lists. `personalThresholdOffset`, when present, must be a finite number. `seededAt`, when present, must be finite and from 0 through `Number.MAX_SAFE_INTEGER`. `calibration` must be absent, null, or a plain object. When it is an object, all six numeric keys (`noiseFloorDb`, `haPeakDb`, `haMedianMs`, `marginDb`, `thresholdDb`, and `at`) are required and must be finite, and a string `device` is required (stored trimmed, at most 180 characters). `at` must also be from 0 through `Number.MAX_SAFE_INTEGER`. Any other key on that calibration object is rejected. `promptRecordingMime` may be absent or `null`; `null` is accepted. A string must be an `audio/*` or `image/*` type other than `image/svg+xml`. Unknown keys on the settings object, outside `calibration`, are ignored. Enrollment is one record or null; an array is refused. Settings then pass through `mergeSettings()`, so a stored `voice` mode becomes `voice-caregiver-confirm`. If `callBellVoiceHoldEnabled` is not the boolean `true`, it is stored as `false`, including when an old file only sets `callBellLongPressOnly` to false. The replace of those five tables is one Dexie transaction. Selections and traces are not in the file and are not cleared by it. A refused file does not open that write.

`traces` keeps the latest 30 redacted runs (`src/storage/traces.ts`). A row has the run id, start, end, elapsed time, outcome, mode, filter status (`ready`, `disabled`, or `unavailable`), retry count, ignored confirm sounds, and cascade p50 when one was measured. No audio and no name. `src/domain/traceStats.ts` computes p50 and p95 only for `outcome === 'confirmed'`. Timed-out, paused, and stopped runs stay in the incomplete list.

## State machine

`src/domain/flow/machine.ts` exports `initialState`, `reduce(state, event): State` (pure and synchronous), and `effectsFor(state): Effect[]`. `useFlowRunner` plays a clip, starts a timer, arms or disarms the microphone switch, and records one redacted trace when the run ends (`src/domain/runTrace.ts`). `CONFIRM_YES` still changes state only when the state is `confirm` and `source === 'caregiver'`.

### States

| State | Meaning | Visible to the person | Microphone switch |
|---|---|---|---|
| `idle` | Nothing running | Caregiver home | off |
| `prompt` | Playing "काय हवंय?" (family recording first) | Big prompt text | off (gated) |
| `scan.speaking` | Speaking option *i* at level `category` or `item` | Option *i* large, progress dots | off (gated) |
| `scan.listening` | Listening window for option *i* (`listenMs`) | Same option + listening indicator ("ऐकतोय…", mic icon, ring) | armed (voice modes only) |
| `possible` | A sound or touch selected option *i*. Not confirmed | Option outlined + "हे?" | off |
| `readback.speaking` | Speaking "<item>… बरोबर?" | Item large + question | off (gated) |
| `confirm` | Waiting for the caregiver's **हो**, or for **नाही** / timeout | Item + **हो** / **नाही** + indicator. A second **हा** is counted and does not confirm | armed (voice modes only), and still ignored for confirmation |
| `result` | Confirmed item | Full-screen photo, label, `settings.resultLine` (default "आबांनी हे निवडलं") | off |
| `somethingElse` | "दुसरं काही" chosen at category level | Caregiver panel: add item, restart, stop | off |
| `paused` | All cycles exhausted without a selection | "पुन्हा सुरू करायचं?" + Restart / Stop | off |
| `stopped` | थांबा pressed. Audio stopped immediately | Caregiver home | off |
| `error` | Microphone denied, no device, audio failed | Explanation + switch to touch mode | off |

### Events

`START`, `CLIP_ENDED`, `LISTEN_TIMEOUT`, `SOUND(burst)`, `SUSTAINED_NOISE`, `TOUCH_SELECT(optionId)`, `CAREGIVER_GUESS(itemId)`, `CONFIRM_YES(source)`, `CONFIRM_NO(source)`, `CONFIRM_TIMEOUT`, `SOMETHING_ELSE`, `BACK`, `STOP`, `RESTART`, `MIC_ERROR(reason)`, `AUDIO_ERROR(reason)`.

### Transition rules

Each rule needs a unit test.

1. `idle + START → prompt`
2. `prompt + CLIP_ENDED → scan.speaking(level=category, i=0, cycle=1)`
3. `scan.speaking + CLIP_ENDED → scan.listening(i)`
4. `scan.listening + LISTEN_TIMEOUT → scan.speaking(i+1)`. After the last option ("दुसरं काही" is always last), a silent pass increments the silent-cycle streak. When that streak reaches `clampCycles(ctx.cycles)` (default 2, stored range 1–5), the scan goes to `paused`. A selection or sustained noise clears the streak. `ctx.cycles` is read here. It is not a display-only field.
5. `scan.listening + SOUND`:
   - Category level: enter that category, then `scan.speaking(level=item, i=0)`. Category choice is reversible navigation; a "मागे" option is spoken last on item pages.
   - Item level: go to `possible(i, source=voice)`.
6. `scan.* + TOUCH_SELECT(option)`: same as rule 5 with `source=touch`, allowed at any time, not only in the listening window.
7. `any active + CAREGIVER_GUESS(item) → possible(item, source=caregiver)`
8. `possible → readback.speaking`, immediately (`possible` lasts ≥600 ms so the highlight is visible).
9. `readback + CLIP_ENDED → confirm` (deadline = `listenMs + 1500`).
10. `confirm + SOUND` stays on `confirm`. `ignoredConfirmSounds` increments. The screen says **दुसरा हा: नाकारलं — खात्रीसाठी हो दाबा**. This is true for every response mode, including a stored `voice`, because that value is normalised to `voice-caregiver-confirm` before the reducer sees it. Silence still times out and is not a yes.
11. `confirm + CONFIRM_YES` reaches `result` only when `source === 'caregiver'`. `touch` and `voice` sources are ignored. The **हो** button dispatches `source: 'caregiver'`. A call-bell option then rings instead of showing the ordinary result.
12. `confirm + CONFIRM_NO(any) → scan.speaking(next item)`. Log `rejected`.
13. `confirm + CONFIRM_TIMEOUT → scan.speaking(next item)`. Log `unconfirmed-timeout`. Silence is never confirmation.
14. `scan.listening + SUSTAINED_NOISE`: no selection. Show "आजूबाजूला आवाज आहे" and keep scanning. Three sustained-noise events in one run: suggest touch mode.
15. Item level, choosing "दुसरं काही" (rule 5 or 6): next page of items. If no more pages, `somethingElse`.
16. Category level, choosing "दुसरं काही": `somethingElse`.
17. `BACK` at item level → `scan.speaking(level=category, i=0)`.
18. `any + STOP → stopped`. Must stop audio and disarm the microphone within 100 ms.
19. `any + MIC_ERROR → error`. Offer one tap to switch `responseMode='touch'` and restart.
20. `AUDIO_ERROR` during a clip: show the caption, wait the estimated duration, then continue as if `CLIP_ENDED`. Never block the flow on audio.
21. `result + RESTART → prompt`. `result` auto-plays the item clip and the category result clip once.

Test override (Stage 3, used by every Playwright flow spec): `?testTiming=1` caps clips at 300 ms and sets `listenMs` to 2500 ms; `&mode=<touch|voice|voice-caregiver-confirm|caregiver>` forces the response mode. `mode=voice` is stored as `voice-caregiver-confirm`. `mode` is ignored unless `testTiming=1` is present. Touch specs always use `mode=touch`, so they never request the microphone. `?cascade=1` keeps the shipped YAMNet gate on even when `testTiming=1` shortens clips.

Invariants:

- `result` is reachable only through `confirm` plus caregiver `CONFIRM_YES`. The call bell is a separate state and is not a stored item result.
- The microphone is never armed in a `*.speaking` state.
- "दुसरं काही" is always the last option on every page.
- `STOP` from every state leads to `stopped`.

## Audio

### Output

- One `AudioContext`, created or resumed inside the click handler of the Start button.
- `player.play(source)` returns a promise that resolves on `AudioBufferSourceNode.onended`. It emits `playing` and `ended` on a small event bus that the switch subscribes to.
- Sources: a URL for committed clips; a Blob for family recordings. Decode with `decodeAudioData` and cache by key.
- Voice chain, in order: (1) family recording; (2) a committed clip when the manifest lists that key; (3) `speechSynthesis` only if a local Marathi voice exists (`localService === true` and `lang` starts with `mr`), gated with `max(onend, estimate)`; (4) a short tone and the caption **या वस्तूचा आवाज नाही — रेकॉर्ड करा.** `piper-first` swaps the first two and still never selects English or Hindi.
- The microphone stays disarmed for the whole of clip playback and browser speech, and for `tailGuardMs` (400) after either one ends. Cancelling speech emits the same end, so the tail still applies.
- Never speak English or Hindi. A label with no clip is still shown.

### Input (vocal switch)

Acquisition constraints:

```js
getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, channelCount: 1 } })
```

`autoGainControl: false` keeps levels stable so silence is not amplified into a sound. `noiseSuppression` defaults to on and is a saved setting. The automated on/off comparison is in `docs/AUDIO_TEST_LOG.md`. The room comparison is still open.

Level meter:

- `MediaStreamAudioSourceNode → AnalyserNode` (`fftSize` 1024).
- Poll every 20 ms with `setInterval`, not `requestAnimationFrame`.
- RMS of `getFloatTimeDomainData`, then dBFS = `20·log10(rms + 1e-9)`.
- Emit `{t, db}` frames to the detector and to the `MicMeter` UI.

Detector parameters (pure class; input is frames plus armed/disarmed; output is `burst` and `sustained`):

| Parameter | Default | Meaning |
|---|---|---|
| `noiseFloorDb` | from calibration, else rolling 20th percentile of the last 2 s of armed, below-threshold frames | Adapts if the TV is turned on |
| `marginDb` | 15 | Threshold = max(floor + margin, `absMinDb`) |
| `absMinDb` | −55 dBFS | Ignore near-silence |
| `minBurstMs` | 120 | Shorter is a click or tap. A short Lekha हा is about 160 ms at the gate |
| `maxBurstMs` | 1500 | Longer is talking or TV, so emit `sustained`, not `burst` |
| `gapToleranceMs` | 60 | Brief dips inside one word |
| `releaseMs` | 120 | Below threshold this long ends the burst |
| `vowelMarginDb` / `vowelPeakDb` | 6 / 12 | After a vowel has risen 12 dB above the gate, frames in the bottom 6 dB can close it |
| `quietGapDb` | −36 dBFS | That vowel split runs only when the gate is still at or below this. A louder bed does not split |
| `attackRearmDb` | 8 | A new हा this far above the dip cancels the cooldown |
| `softReleaseMs` | 80 | How long the gap band must last before that vowel closes |
| `cooldownMs` | 800 | After a burst, ignore input, unless `attackRearmDb` fires |
| `tailGuardMs` | 400 | After any playback ends, stay disarmed |
| `quietAfterSustainedMs` | 500 | Re-arm only after quiet |
| `warmupMs` | 300 | Only when no calibrated floor exists: the first 300 ms of the first armed window seed the floor and can never trigger |
| TV-bed onset | rise 7 dB, 200–900 ms, roughness ≤ 1.55 dB/frame, crest 2.55–6, peak ≥ −18 dBFS | While `sustained`, the bed is the 40th percentile of the previous 1.48 s, lagged 120 ms. A smooth crested हा that rises at least 7 dB out of that bed and falls back is a `burst`. A flat hold and a rough or low-crest wiggle are not. These numbers were fit on one bedroom on 9 Dec 2026 and are frozen for the unseen multi-speaker eval. The long-hold clock is not restarted |

Calibration:

1. Three seconds of silence. Floor = median dB.
2. "हा म्हणा" three times; each must be detected as a burst within 6 s. Record peak dB and duration.
3. If median(peak) − floor < 10 dB, warn "आवाज पुरेसा वेगळा नाही". Recommend `voice-caregiver-confirm` or `touch`.
4. Otherwise set `marginDb = clamp((median(peak) − floor) / 2, 8, 18)`.
5. Save with a device description.

Layers (separate in code and in the UI):

| Layer | Definition | UI |
|---|---|---|
| Sound | Any frame above threshold | Meter moves |
| Possible response | A `burst` (120–1500 ms, or a 200–900 ms TV-bed onset) while armed | "ऐकलं" flash on the option |
| Selection | A possible response, or a touch, during an item's window → `possible` | Outline + "हे?" |
| Confirmed communication | Caregiver **हो** only (`CONFIRM_YES` with `source === 'caregiver'`). A second burst is counted and ignored. An 800 ms touch hold on **तातडीचं** rings the call bell without a second sound | `result`, or the call bell; history entry `confirmed` or `call-bell` |

Half-duplex: the detector is disarmed on clip playback and on browser speech, and re-armed only `tailGuardMs` (400 ms) after `ended`, including when speech is cancelled. `echoCancellation: true` is a second line of defence. The family recorder takes the microphone with `claimExclusive` before `getUserMedia`. Online speech recognition is not in this build, so it never runs beside the switch.

On-device gate, after the level burst (120–1500 ms, including a TV-bed onset):

| Layer | When it runs | Rejects |
|---|---|---|
| YAMNet | Default on. Local `.tflite` plus the MediaPipe Wasm copied by `npm run setup:yamnet` | Top class in cough, throat clearing, sneeze, snort, clapping, knock, tap, door, alarm, alarm clock, crowd, chatter, television, or music. Music is kept when the slice is one steady voiced tone, or when a vocal class (Speech, Singing, Humming, Vocal music, and the other names in `cascadeGate.ts`) scores at least 0.12 and at least 0.35× the Music score. Singing as the top class is not in the reject list |
| Degraded filter | The model file fails or is still loading | The burst is not a selection. The screen shows **आजूबाजूचा गोंगाट गाळता येत नाही. स्पर्शाने निवडा.** |
| Personal MFCC | `personalCheckEnabled` and at least five enrollment takes. Stored embeddings only, not the waveform | Score more than 0.03 under the leave-one-out threshold (plus `personalThresholdOffset`). A score inside that 0.03 band is kept |
| Level only | Caregiver turns YAMNet off | No class reject. The 8 Dec 2026 single-household WAV replay is why the default stays YAMNet-on. That replay is n = 1 bedroom, not a clinical result |

Call bell: a short **हा** on **तातडीचं** goes to read-back and still needs **हो**. An 800 ms touch hold rings immediately. A continuous hold of about 2 s (`longSound`) rings only when `callBellVoiceHoldEnabled` is true. The default is false, including for an old row whose `callBellLongPressOnly` was false. The hint on the switch says to leave it off when the television is on.

`docs/eval/real-room-20261208.md` is the offline WAV benchmark (8 Dec 2026). It is not the bedside table below. Those bedside rows are still empty in `docs/AUDIO_TEST_LOG.md`.

Measurement conditions for `docs/AUDIO_TEST_LOG.md`:

| Condition | Duration / trials | Report |
|---|---|---|
| Quiet room, true "हा" at 1 m | 20 trials | Detected / 20 |
| Quiet room, silence | 2 min armed | Possible responses |
| TV at normal volume, 2 m away | 2 min armed | Possible responses; sustained events |
| Caregiver talking nearby | 2 min armed | Possible responses |
| Ceiling fan on | 2 min armed | Possible responses |
| App speaking (self-trigger) | 20 prompts | Possible responses during the tail guard |
| Full flow with TV on | 10 runs, no intended response | False confirmed requests (target 0) |

### Family recording

- Pick the first supported type from `['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm']` via `isTypeSupported`.
- Hold-to-record or tap-start/tap-stop. Maximum 5 s. Show a live meter.
- Play back before saving. Re-record any time.
- Stop the switch's stream before recording, and restart it after.

### Caregiver speech recognition (planned, not shipped)

Stage 7 in `docs/TASKS.md` is still `todo`. The shipped build does not construct `SpeechRecognition` or `webkitSpeechRecognition`. No audio is sent to Google. The string **ही सुविधा Google ची ऑनलाइन सेवा वापरते** remains in `strings.mr.ts` and is not rendered. Direct guess is a typed filter (`थेट विचारा`), not a recogniser.
