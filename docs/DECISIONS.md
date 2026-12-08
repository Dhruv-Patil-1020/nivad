# Decisions

Dated 2026-11-28. D1–D14 are the first fourteen rows of the blueprint stack table. The stack is unchanged.

- **D1.** Decision: React 19.3.1 and react-dom 19.3.1 (MIT). Reason: mature, and the build agent knows it well. Alternative: none named in that row.
- **D2.** Decision: Vite 8.4.0 and @vitejs/plugin-react 6.3.0 (MIT). Reason: fast dev server and static output. Requires Node ^20.19 or ≥22.12. Alternative: none named in that row (audit fallback is Vite 7.x with plugin-react 5.x).
- **D3.** Decision: TypeScript 5.9.3, pinned (Apache-2.0). Reason: TypeScript 7.0.2, the native compiler, shipped days before this decision; avoid a compiler rewrite at a deadline. Alternative: TypeScript 7.0.2.
- **D4.** Decision: React Aria Components 1.22.1 (Apache-2.0). Reason: accessible Dialog, TextField, RadioGroup, ToggleButton, Meter, and FileTrigger with `defaultCamera="environment"`, one package, no code generator. Alternative: shadcn/ui 4.23 (Radix or Base UI).
- **D5.** Decision: Tailwind CSS 4.3.5 and @tailwindcss/vite (MIT), with CSS variables for tokens. Reason: CSS-first configuration in v4, no config file. Alternative: none named in that row (audit fallback is plain CSS with tokens).
- **D6.** Decision: lucide-react 1.83.0 (ISC). Reason: consistent, tree-shakeable icons; no emoji as icons. Alternative: none named in that row (audit fallback is inline SVG).
- **D7.** Decision: @fontsource-variable/noto-sans-devanagari 5.3.0 (OFL-1.1). Reason: self-hosted, works offline, clear Devanagari matras. Alternative: @fontsource/mukta (OFL-1.1).
- **D8.** Decision: Dexie 4.4.7 and dexie-react-hooks 4.4.0 (Apache-2.0). Reason: IndexedDB with typed tables, Blob storage for photos and recordings, and live queries. Alternative: idb 8.0.4 (ISC).
- **D9.** Decision: a pure TypeScript reducer, no flow library. Reason: fully unit-testable, no dependency. Alternative: XState 5.33 (MIT).
- **D10.** Decision: Web Audio API (`AudioContext`, `decodeAudioData`, `AudioBufferSourceNode.onended`) for output. Reason: the app must know exactly when playback ends, so the microphone switch stays muted while Nivad speaks. Alternative: none named in that row.
- **D11.** Decision: Piper 1.8.0 (GPL-3.0) as an offline generation tool only, voice `mr_IN-google-medium` (9 speakers, 22,050 Hz, OpenSLR-64, CC BY-SA 4.0, Piper ≥1.5). Reason: clips are committed, so Docker never runs Python. Alternative: a runtime Python TTS server.
- **D12.** Decision: MediaRecorder for family voice (`audio/webm;codecs=opus` in Chrome, `audio/mp4` in Safari), storing the MIME type with the Blob. Reason: the family records item names and the prompt on the device. Alternative: none named in that row.
- **D13.** Decision: `speechSynthesis` only with a voice whose `lang` starts with `mr`. Reason: Chrome desktop on macOS has no Marathi voice (checked in the blueprint on 27 Nov 2026). Never fall back to English. Alternative: an English voice (rejected).
- **D14.** Decision: `getUserMedia` plus `AnalyserNode` plus a pure detector module for the microphone switch. Reason: no model, works offline, any language. Alternative: a VAD model (rejected for the core; @ricky0123/vad-web is pre-1.0 and allowed only as a documented P2 experiment).

Follow-up (2026-12-08): the level detector from this decision is still the first gate. D21 adds on-device YAMNet after it. The rejected VAD package is still not a dependency.
- **D15.** Decision: keep every audited package version. Reason: the Stage 0 registry re-check found no version or licence difference against `playbook/TOOL_AND_LICENCE_AUDIT.md`. Alternative: none; the stack is not changed. `npm view typescript dist-tags` on 2026-11-28 still has `latest` 7.0.2 (Apache-2.0), which D3 already refuses. Unpinned `npm view @types/node version` returned 26.6.11; that is not the audited package. `npm view @types/node@24` still tops out at 24.19.4 (MIT), which is the pin. Peer ranges checked at those versions are compatible with Vite 8.4.0, React 19.3.1, and Vitest 5.1.2: @vitejs/plugin-react@6.3.0 requires `vite` ^8.0.0 (other peers optional); @tailwindcss/vite@4.3.5 peers `vite` ^5.2.0 || ^6 || ^7 || ^8 and has no `peerDependenciesMeta`; vitest@5.1.2 requires `vite` ^6.4.0 || ^7.0.0 || ^8.0.0 and optionally `@types/node` ^22.0.0 || >=24.0.0; @testing-library/react@16.3.3 peers `react` and `react-dom` ^18.0.0 || ^19.0.0 and `@testing-library/dom` ^10.0.0; @testing-library/jest-dom@8.0.0 peers `vitest` >=5 <6 (optional) and `@testing-library/dom` >=10 <11.

## Registry re-check (2026-11-28)

Command: `npm view "$p" version license engines.node --json` for each package below. `HTTP/2 200` from `curl -sI https://registry.npmjs.org`.

| Package query | Version | Licence | engines.node | Versus audit |
|---|---|---|---|---|
| react | 19.3.1 | MIT | >=0.10.0 | match |
| react-dom | 19.3.1 | MIT | field absent | match (19.3.1 MIT) |
| vite | 8.4.0 | MIT | ^20.19.0 \|\| >=22.12.0 | match |
| @vitejs/plugin-react | 6.3.0 | MIT | ^20.19.0 \|\| >=22.12.0 | match |
| typescript@5.9.3 | 5.9.3 | Apache-2.0 | >=14.17 | match |
| tailwindcss | 4.3.5 | MIT | field absent | match |
| @tailwindcss/vite | 4.3.5 | MIT | field absent | match |
| react-aria-components | 1.22.1 | Apache-2.0 | field absent | match |
| lucide-react | 1.83.0 | ISC | field absent | match |
| dexie | 4.4.7 | Apache-2.0 | field absent | match |
| dexie-react-hooks | 4.4.0 | Apache-2.0 | field absent | match |
| @fontsource-variable/noto-sans-devanagari | 5.3.0 | OFL-1.1 | field absent | match |
| vitest | 5.1.2 | MIT | ^22.12.0 \|\| ^24.0.0 \|\| >=26.0.0 | match |
| jsdom | 31.0.1 | MIT | ^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0 | match |
| @testing-library/react | 16.3.3 | MIT | >=18 | match |
| @testing-library/dom | 10.4.2 | MIT | >=18 | match |
| @testing-library/user-event | 14.6.13 | MIT | >=12 | match |
| @testing-library/jest-dom | 8.0.0 | MIT | >=22 | match |
| fake-indexeddb | 6.2.8 | Apache-2.0 | >=18 | match |
| @types/node@24 | 24.19.4 (newest in the 24 range) | MIT | field absent | match |
| @playwright/test | 1.65.1 | Apache-2.0 | >=20 | match |
| @axe-core/playwright | 4.14.1 | MPL-2.0 | >=22.12.0 | match |

## D16 (2026-11-29)

Decision: keep `noiseSuppression` defaulting to on, and store it on the settings row with `audioDebug`. The recorder calls `claimExclusive` before `getUserMedia`, which stops the switch stream first. Reason: blueprint §7.2 asks for the constraint and for one microphone owner. The automated Chrome run showed the suppressor gates `tv-babble.wav` (mostly digital silence). With suppression off, the same file stayed above a −45 dBFS gate and did not confirm. The product default is unchanged until a room trial says otherwise. Alternative: default the suppressor off on the basis of the fake-file run alone. Not taken.

## D17 (2026-11-29)

Decision: generate the committed Marathi clips with Piper speaker id **0** of `mr_IN-google-medium`, `length_scale` 1.1. Reason: a temporary choice so Stage 5 can ship clips. An assistant picked speaker 0 without listening. No row in `docs/MARATHI_STRINGS.md` was marked reviewed. Alternative: wait for a listened choice. Not taken, because the maintainer asked for speaker 0 now and a later replacement.

Backlog: The maintainer will listen to the readback samples in `assets-incoming/speakers/spk0_readback.wav` through `spk8_readback.wav` and replace speaker 0 if it sounds wrong. Regenerating is `scripts/tts/.venv/bin/python scripts/tts/generate_clips.py --mode clips --speaker <id>`.

Superseded for the committed clips by D19. The temporary speaker 0 files were backed up outside the repository before replacement.

## D19 (2026-11-29)

Decision: regenerate the committed Marathi clips with Piper speaker id **3** (`mrt_02624`) of `mr_IN-google-medium`, `length_scale` 1.1. Backup speaker id is **0** (`mrt_01523`). Reason: The maintainer listened to speakers 0–8 speaking the same four existing phrases and selected 3. A fluent Marathi speaker approved the committed clip pronunciation on 2026-11-29. No row in `docs/MARATHI_STRINGS.md` was marked reviewed. Alternative: keep speaker 0. Not taken. Licence layers for the tool, the model repository, the ONNX file, the training data, and the generated clips are separated in `ATTRIBUTION.md`.

Superseded for the committed clips by D20. The speaker 3 files were backed up outside the repository before replacement.

## D20 (2026-11-30)

Decision: replace the committed Marathi clips with Indic Tiny TTS Marathi, male voice `mr_lim_M`, runtime 0.3.0, ONNX, seed 0, snapshot `8f1bdbbd139fa69f2acf112992144ddb773c646d`. Loudnorm and the mp3 settings stay as in `scripts/tts/generate_clips.py`. Reason: the 2026-11-30 listen approved this voice, including **जेवण** and the rest of the audition. Piper speaker 3 is backed up at `/tmp/nivad-mr-backup-speaker3-20261130`. Speaker 0 stays at `/tmp/nivad-mr-backup-speaker0-20261129`. The model’s licence says the LIMMITS 2024 male speaker’s consent for a voice-model release is not documented. That gap was accepted the same day. The weights are CC BY 4.0. Alternative: keep speaker 3. Not taken.

Follow-up (2026-12-08): accepting the gap did not resolve consent. Native human replacement clips are not installed. The 32 committed files are still `mr_lim_M`. Live-category coverage is in `ATTRIBUTION.md`. `node scripts/verify-marathi-clips.mjs` checks that each manifest row is a non-empty mp3.

## D18 (2026-11-29)

Decision: demo object photos, when the maintainer adds them, are CC BY 4.0. No photos of faces. There are no demo photos yet. Reason: the maintainer set the licence on 2026-11-29. Alternative: leave the photo licence unset. Not taken.

Follow-up (2026-11-30): the five provided object photos are in `public/demo/` (`stick.jpg`, `specs.jpg`, `remote.jpg`, `phone.jpg`, `shawl.jpg`). `shawl.jpg` is not a seed item.

Follow-up (2026-11-30, later): pictures were added for रेडिओ, पाणी, चहा, जेवण, फळं, the six comfort rows, and डॉक्टर. `seedPhotoUrl` is set only where the file exists. मुलगा, सून and नातू still have no photo. `doctor.jpg` is a generated doctor symbol, not a photograph of a real person.

Follow-up (2026-12-08): bedside pictures stay hidden until a caregiver sets **फोटो दाखवा** to **मध्यम** or **मोठे**. `photosEnabled` defaults to false and `photoSize` defaults to `off`.

## D21 (2026-12-08)

Decision: ship caregiver-only confirmation, six spoken categories, an on-device Level + YAMNet gate, an optional personal MFCC check, and a TV-safe call bell. Reason: a second sound at **बरोबर?** was confirming choices, including sounds that were not a caregiver's yes. The stored mode `voice` is normalised to `voice-caregiver-confirm` in `mergeSettings` and in `readRunOverride`. `CONFIRM_YES` changes state only when `source === 'caregiver'`. `SOUND` on confirm increments `ignoredConfirmSounds` and stays there. Silence still times out.

The spoken categories are **तातडीचं**, **आज**, **काही ऐकलं का?**, **शरीर**, **गरजा**, **माणूस**. Dexie v2 maps old `use` and `food` rows to `needs`. `ctx.cycles` (default 2, clamped 1–5) is the number of consecutive silent passes before pause. The result sentence is editable; `settledResultLine` migrates an automatic sentence when the name changes and keeps a customised one.

YAMNet is `@mediapipe/tasks-audio` 1.3.0 plus the local float32 `.tflite` from the URL in `scripts/setup-yamnet-assets.mjs`. It is on by default. The personal check runs only after five enrollment takes. If the model file does not load, voice selection closes and the Marathi degraded-filter line is shown. Touch remains. Stage 7 online `webkitSpeechRecognition` is not implemented.

The call bell rings from caregiver **हो** on **तातडीचं**, or from an 800 ms touch hold. A long **हा** rings only when `callBellVoiceHoldEnabled` is true. The default is false. An older `callBellLongPressOnly: false` row does not opt in.

The 8 Dec 2026 file `docs/eval/real-room-20261208.md` is one bedroom's offline WAV replay. It is why Level + YAMNet stays the default gate. It is not clinical validation and not a multi-household result.

Alternative: keep second-sound confirm and ship no classifier. Not taken. Alternative: turn the personal check on as the only gate before five takes exist. Not taken. Alternative: enable the voice-hold call bell by default. Not taken, because the same replay shows television speech can look like a long **हा**.
