# Architecture

Project memory from the blueprint stack table, repository layout, data model, state machine, and audio sections (2026-11-28). Parameters and transition rules are kept. Container, ranking, privacy, and out-of-scope text stay in the local playbook.

## Stack

Versions and licences were checked on npm on 28 Nov 2026 and re-checked in Stage 0 (see `docs/DECISIONS.md`). The stack is unchanged.

| Concern | Choice | Why this, not the alternative |
|---|---|---|
| Framework | React 19.3.1 + react-dom 19.3.1 (MIT) | Mature, best agent familiarity |
| Build | Vite 8.4.0 + @vitejs/plugin-react 6.3.0 (MIT) | Fast dev server, static output. Requires Node ^20.19 or ≥22.12 |
| Language | TypeScript 5.9.3, pinned (Apache-2.0) | TypeScript 7.0.2 (the native compiler) shipped days ago. Avoid a compiler rewrite at a deadline |
| Accessible primitives | React Aria Components 1.22.1 (Apache-2.0) | Accessible Dialog, TextField, RadioGroup, ToggleButton, Meter (microphone level), FileTrigger with `defaultCamera="environment"`, and press handling that behaves the same on touch and mouse. One package, no code generator. Alternative considered: shadcn/ui 4.23 (Radix or Base UI), rejected because it generates many files and its value is mostly visual styling we replace |
| Styling | Tailwind CSS 4.3.5 + @tailwindcss/vite (MIT) + CSS variables for tokens | CSS-first configuration in v4, no config file needed |
| Icons | lucide-react 1.83.0 (ISC) | Consistent, tree-shakeable. No emoji as icons |
| Font | @fontsource-variable/noto-sans-devanagari 5.3.0 (OFL-1.1) | Self-hosted, works offline, clear Devanagari matras. Alternative: @fontsource/mukta (OFL-1.1) |
| Storage | Dexie 4.4.7 + dexie-react-hooks 4.4.0 (Apache-2.0) | IndexedDB with typed tables, Blob storage for photos and recordings, live queries. Alternative: idb 8.0.4 (ISC, smaller, more code to write) |
| Flow logic | Pure TypeScript reducer (no library) | Fully unit-testable, no dependency. Alternative: XState 5.33 (MIT), rejected to keep the dependency count and learning surface small |
| Audio output | Web Audio API (`AudioContext`, `decodeAudioData`, `AudioBufferSourceNode.onended`) | Exact knowledge of when playback ends. This is critical for muting the microphone switch while the app speaks |
| Marathi clips | Piper 1.8.0 (`GPL-3.0-or-later` in the installed package metadata) as an offline generation tool only; voice `mr_IN-google-medium` speaker 3 (9 speakers, 22,050 Hz). Licence layers are in `ATTRIBUTION.md` | Blueprint record, 27 Nov 2026 on this Mac: loads in 0.12 s, 40–70 ms per phrase. Clips are committed, so Docker never runs Python |
| Family voice | MediaRecorder (`audio/webm;codecs=opus` in Chrome; `audio/mp4` in Safari) | Store MIME type with the Blob |
| Browser TTS fallback | `speechSynthesis` only with a voice whose `lang` starts with `mr` | Chrome desktop on macOS has no Marathi voice (verified 27 Nov 2026). Never fall back to English |
| Microphone switch | `getUserMedia` + `AnalyserNode` + a pure detector module | No model, works offline, any language |
| Caregiver speech recognition (P2) | Web Speech API `webkitSpeechRecognition`, `lang="mr-IN"` | Chrome/Edge only, sends audio to Google, needs internet. Disclosed in UI and README |
| Unit/integration tests | Vitest 5.1.2, jsdom 31.0.1, @testing-library/react 16.3.3 + @testing-library/dom 10.4.2 (required peer), @testing-library/user-event 14.6.13, @testing-library/jest-dom 8.0.0 (peers: vitest ≥5 <6, dom ≥10 <11; import `@testing-library/jest-dom/vitest`), fake-indexeddb 6.2.8, @types/node 24.19.4 | Peer ranges checked on npm 28 Nov 2026. Vitest 5 needs Node ^22.12, ^24 or ≥26 |
| Browser tests | @playwright/test 1.65.1 with installed Google Chrome (`channel: "chrome"`) and fake-microphone WAV fixtures | Chrome's headless shell may not support fake media devices |
| Accessibility tests | @axe-core/playwright 4.14.1 (MPL-2.0, dev only) | Automated WCAG checks on every screen |
| Container | Build: `node:24-alpine` (Node 24 LTS). Serve: `nginx:1.30-alpine` (stable) on port 3000 | Static files, no runtime secrets, nginx listens on all interfaces by default |
| Live link (P2) | GitHub Pages via GitHub Actions | HTTPS, so the microphone works on Android. No account beyond GitHub |

Not used, on purpose: backend server, database server, authentication, router library, state-management library, LLMs, cloud APIs in the core, VAD models (@ricky0123/vad-web 0.0.31 is pre-1.0; allowed only as a documented P2 experiment), in-browser Piper (@mintplex-labs/piper-tts-web 1.0.5 downloads a large model at runtime).

## Repository layout

```
nivad/
├─ docker-compose.yml        # one service, "${NIVAD_PORT:-3000}:3000"
├─ Dockerfile                # node:24-alpine build → nginx:1.30-alpine serve
├─ nginx.conf                # listen 3000; SPA fallback; correct MIME; gzip
├─ .dockerignore  .gitignore  .env.example  LICENSE (MIT)  ATTRIBUTION.md  README.md
├─ package.json  package-lock.json  tsconfig.json   # one TypeScript project (types: vite/client, node)
├─ vite.config.ts            # includes Vitest config
├─ playwright.config.ts
├─ index.html                # <html lang="mr">
├─ public/
│  ├─ audio/mr/*.mp3         # Piper speaker 3 clips; see ATTRIBUTION.md
│  └─ demo/*.jpg             # object photos (EXIF stripped)
├─ src/
│  ├─ main.tsx  App.tsx
│  ├─ styles/tokens.css  styles/global.css
│  ├─ domain/                # pure logic, no React, no browser APIs
│  │  ├─ types.ts  categories.ts  seed.ts  strings.mr.ts
│  │  ├─ ranking.ts  ranking.test.ts
│  │  ├─ labels.ts  labels.test.ts
│  │  └─ flow/ machine.ts  machine.test.ts  events.ts  selectors.ts
│  ├─ audio/
│  │  ├─ output/player.ts    # Web Audio clip player, emits playing/ended
│  │  ├─ output/voiceChain.ts  output/browserTts.ts
│  │  ├─ input/micStream.ts  input/levelMeter.ts
│  │  ├─ input/detector.ts  input/detector.test.ts
│  │  ├─ input/calibration.ts  input/calibration.test.ts
│  │  └─ recorder.ts
│  ├─ storage/ db.ts  items.ts  history.ts  settings.ts  images.ts  *.test.ts
│  ├─ hooks/ useFlowRunner.ts  useVocalSwitch.ts  useInventory.ts  useSettings.ts
│  ├─ ui/components/         # BigButton, OptionStage, ListeningIndicator, ProgressDots,
│  │                         # ConfirmBar, MicMeter, PhotoPicker, VoiceRecorder, ItemForm,
│  │                         # EmptyState, ErrorBanner, StopButton
│  └─ ui/screens/            # Home, Communicate, Result, Inventory, ItemEditor,
│                            # History, Settings, Calibration, DirectGuess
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

Dexie database `nivad`, version 1.

```ts
type CategoryId = 'use' | 'food' | 'person' | 'body';      // 'else' is a navigation option, not stored
type ResponseMode = 'voice' | 'voice-caregiver-confirm' | 'touch' | 'caregiver';

interface Item {
  id: string;                 // crypto.randomUUID()
  categoryId: CategoryId;
  labelMr: string;            // "काठी"
  labelEn?: string;           // caregiver help only, never spoken
  photo?: Blob;               // resized JPEG ≤ 1024 px long edge
  seedPhotoUrl?: string;      // relative; always resolve with import.meta.env.BASE_URL
  icon?: string;              // lucide icon name fallback when no photo
  recording?: Blob;           // family voice
  recordingMime?: string;
  seedClipKey?: string;       // key into public/audio/mr/ for seed items
  defaultOrder: number;
  archived: boolean;
  createdAt: number; updatedAt: number;
}

interface Selection {
  id: string;
  itemId: string; categoryId: CategoryId;
  at: number;                 // epoch ms
  bucket: 'morning' | 'midday' | 'evening' | 'night';
  outcome: 'confirmed' | 'rejected' | 'unconfirmed-timeout';
  method: 'voice' | 'touch' | 'caregiver';
}

interface Settings {          // single row, id = 'settings'
  id: 'settings';
  personName: string;         // default "आबा"
  resultLine: string;         // default "आबांनी हे निवडलं"; editable text, because Marathi
                              // ergative/gender forms cannot be generated safely from personName
  responseMode: ResponseMode; // default 'voice-caregiver-confirm'; calibration may set 'voice'
                              // (Stage 4 decision rule). The microphone is requested only in voice
                              // modes, on the Start press (a user gesture), kept for the run, and
                              // released when leaving Communicate/Calibration.
                              // 'touch' and 'caregiver' modes never request the microphone.
  listenMs: number;           // default 3500, range 2000–8000
  cycles: number;             // default 2
  itemsPerPage: number;       // default 4 (plus "दुसरं काही")
  calibration?: { noiseFloorDb: number; haPeakDb: number; haMedianMs: number;
                  marginDb: number; thresholdDb: number; at: number; device: string };
  promptRecording?: Blob; promptRecordingMime?: string;   // family "काय हवंय आबा?"
  voicePreference: 'family-first' | 'piper-first';
}
```

Indexes:

- `items: 'id, categoryId, archived, defaultOrder'`
- `selections: 'id, itemId, at, bucket, outcome'`
- `settings: 'id'`

Only `confirmed` selections affect ranking. Rejections are kept for the honesty log and the audio test log.

## State machine

`src/domain/flow/machine.ts` exports `initialState`, `reduce(state, event): State` (pure and synchronous), and `effectsFor(state): Effect[]`. `useFlowRunner` plays a clip, starts a timer, and arms or disarms the microphone switch.

### States

| State | Meaning | Visible to the person | Microphone switch |
|---|---|---|---|
| `idle` | Nothing running | Caregiver home | off |
| `prompt` | Playing "काय हवंय?" (family recording first) | Big prompt text | off (gated) |
| `scan.speaking` | Speaking option *i* at level `category` or `item` | Option *i* large, progress dots | off (gated) |
| `scan.listening` | Listening window for option *i* (`listenMs`) | Same option + listening indicator ("ऐकतोय…", mic icon, ring) | armed (voice modes only) |
| `possible` | A sound or touch selected option *i*. Not confirmed | Option outlined + "हे?" | off |
| `readback.speaking` | Speaking "<item>… बरोबर?" | Item large + question | off (gated) |
| `confirm.listening` | Waiting for a second sound, a touch on हो/नाही, or a caregiver ✓/✗ | Item + big हो / नाही + indicator | armed (voice modes only) |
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
4. `scan.listening + LISTEN_TIMEOUT → scan.speaking(i+1)`. After the last option ("दुसरं काही" is always last), `cycle+1`; after `cycles`, go to `paused`.
5. `scan.listening + SOUND`:
   - Category level: enter that category, then `scan.speaking(level=item, i=0)`. Category choice is reversible navigation; a "मागे" option is spoken last on item pages.
   - Item level: go to `possible(i, source=voice)`.
6. `scan.* + TOUCH_SELECT(option)`: same as rule 5 with `source=touch`, allowed at any time, not only in the listening window.
7. `any active + CAREGIVER_GUESS(item) → possible(item, source=caregiver)`
8. `possible → readback.speaking`, immediately (`possible` lasts ≥600 ms so the highlight is visible).
9. `readback.speaking + CLIP_ENDED → confirm.listening` (deadline = `listenMs + 1500`).
10. `confirm.listening + SOUND`:
    - If `responseMode === 'voice'`: `result` (two independent sounds plus read-back).
    - If `responseMode === 'voice-caregiver-confirm'`: stay, showing "‘हा’ ऐकलं — खात्री करा". Only `CONFIRM_YES(caregiver)` leads to `result`.
11. `confirm.listening + CONFIRM_YES(touch|caregiver) → result`
12. `confirm.listening + CONFIRM_NO(any) → scan.speaking(next item)`. Log `rejected`.
13. `confirm.listening + CONFIRM_TIMEOUT → scan.speaking(next item)`. Log `unconfirmed-timeout`. Silence is never confirmation.
14. `scan.listening + SUSTAINED_NOISE`: no selection. Show "आजूबाजूला आवाज आहे" and keep scanning. Three sustained-noise events in one run: suggest touch mode.
15. Item level, choosing "दुसरं काही" (rule 5 or 6): next page of items. If no more pages, `somethingElse`.
16. Category level, choosing "दुसरं काही": `somethingElse`.
17. `BACK` at item level → `scan.speaking(level=category, i=0)`.
18. `any + STOP → stopped`. Must stop audio and disarm the microphone within 100 ms.
19. `any + MIC_ERROR → error`. Offer one tap to switch `responseMode='touch'` and restart.
20. `AUDIO_ERROR` during a clip: show the caption, wait the estimated duration, then continue as if `CLIP_ENDED`. Never block the flow on audio.
21. `result + RESTART → prompt`. `result` auto-plays the item clip and the category result clip once.

Test override (Stage 3, used by every Playwright flow spec): `?testTiming=1` caps clips at 300 ms and sets `listenMs` to 2500 ms; `&mode=<touch|voice|voice-caregiver-confirm|caregiver>` forces the response mode. `mode` is ignored unless `testTiming=1` is present. Touch specs always use `mode=touch`, so they never request the microphone.

Invariants:

- `result` is reachable only through `confirm.listening`.
- The microphone is never armed in a `*.speaking` state.
- "दुसरं काही" is always the last option on every page.
- `STOP` from every state leads to `stopped`.

## Audio

### Output

- One `AudioContext`, created or resumed inside the click handler of the Start button.
- `player.play(source)` returns a promise that resolves on `AudioBufferSourceNode.onended`. It emits `playing` and `ended` on a small event bus that the switch subscribes to.
- Sources: a URL for committed clips; a Blob for family recordings. Decode with `decodeAudioData` and cache by key.
- Voice chain, in order: (1) family recording; (2) committed Piper clip; (3) `speechSynthesis` only if a voice with `lang` starting `mr` exists, gated with `max(onend, estimate)` where estimate = 600 ms + 90 ms × characters, because Chrome's `onend` can fail to fire; (4) visual-only. Show "या वस्तूचा आवाज नाही — रेकॉर्ड करा" in caregiver areas, and play a short neutral tone so timing stays predictable.
- Never speak English. If the label has no Marathi audio, the item is still shown, and the caregiver gets a prompt to record it.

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
| `minBurstMs` | 150 | Shorter is a click or tap |
| `maxBurstMs` | 1500 | Longer is talking or TV, so emit `sustained`, not `burst` |
| `gapToleranceMs` | 60 | Brief dips inside one word |
| `releaseMs` | 120 | Below threshold this long ends the burst |
| `cooldownMs` | 800 | After a burst, ignore input |
| `tailGuardMs` | 400 | After any playback ends, stay disarmed |
| `quietAfterSustainedMs` | 500 | Re-arm only after quiet |
| `warmupMs` | 300 | Only when no calibrated floor exists: the first 300 ms of the first armed window seed the floor and can never trigger |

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
| Possible response | A `burst` (150–1500 ms) while armed | "ऐकलं" flash on the option |
| Selection | A possible response, or a touch, during an item's window → `possible` | Outline + "हे?" |
| Confirmed communication | A second burst after read-back (`voice` mode), or a touch on हो, or a caregiver ✓ | `result` screen; history entry `confirmed` |

Half-duplex: the detector is disarmed on `playing` and re-armed only `tailGuardMs` (400 ms) after `ended`. `echoCancellation: true` is a second line of defence. Recordings and speech recognition never run while the switch is armed.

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

### Caregiver speech recognition (P2)

- Feature-detect `window.SpeechRecognition || window.webkitSpeechRecognition`.
- Settings: `lang='mr-IN'`, `interimResults=true`, `maxAlternatives=5`, `continuous=false`.
- Uses: a spoken label fills the text field for the caregiver to edit; a spoken direct guess maps through `labels.ts` to `CAREGIVER_GUESS(item)`.
- The UI says "ही सुविधा Google ची ऑनलाइन सेवा वापरते". Hidden if unsupported.
