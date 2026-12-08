# Production dependency licences

Checked 2026-11-29 13:46 IST with `npm ls --omit=dev --all --json`, and checked again on 2026-12-08 after `@mediapipe/tasks-audio` was added. Each licence string is the `license` field of that package's `package.json` under `node_modules/`. DevDependencies are not in this graph. `@axe-core/playwright` 4.14.1 is a devDependency and its field is `MPL-2.0`; it is not shipped in the production graph and it is not GPL or AGPL.

**GPL/AGPL runtime dependencies: none.** No licence string in the 2026-12-08 production graph contains GPL or AGPL. Mukta is the reading face; Noto Sans Devanagari stays the fallback.

Piper (`piper-tts` 1.8.0, `GPL-3.0-or-later` in the installed package metadata) is an offline clip generator. It is not an npm dependency and it is not copied into the image. See `ATTRIBUTION.md` for the model repository, the ONNX file, the training data, and the generated clips.

## Direct dependencies

These are the `dependencies` in `package.json`.

| Package | Version | Licence |
|---|---|---|
| `@fontsource/mukta` | 5.3.0 | OFL-1.1 |
| `@fontsource-variable/noto-sans-devanagari` | 5.3.0 | OFL-1.1 |
| `@mediapipe/tasks-audio` | 1.3.0 | Apache-2.0 |
| `dexie` | 4.4.7 | Apache-2.0 |
| `dexie-react-hooks` | 4.4.0 | Apache-2.0 |
| `lucide-react` | 1.83.0 | ISC |
| `react` | 19.3.1 | MIT |
| `react-aria-components` | 1.22.1 | Apache-2.0 |
| `react-dom` | 19.3.1 | MIT |

## Transitive production packages

Same `npm ls` tree. A package that is also direct is listed once, above.

| Package | Version | Licence | Reached through |
|---|---|---|---|
| `@internationalized/date` | 3.12.4 | Apache-2.0 | `react-aria-components` |
| `@internationalized/number` | 3.6.9 | Apache-2.0 | `react-aria` |
| `@internationalized/string` | 3.2.10 | Apache-2.0 | `react-aria-components` |
| `@react-types/shared` | 3.37.0 | Apache-2.0 | `react-aria-components` |
| `@swc/helpers` | 0.5.24 | Apache-2.0 | `@internationalized/date` |
| `@types/react` | 19.3.3 | MIT | `lucide-react` |
| `aria-hidden` | 1.2.6 | MIT | `react-aria` |
| `client-only` | 0.0.1 | MIT | `react-aria-components` |
| `clsx` | 2.1.1 | MIT | `react-aria` |
| `csstype` | 3.2.4 | MIT | `@types/react` |
| `react-aria` | 3.53.1 | Apache-2.0 | `react-aria-components` |
| `react-stately` | 3.51.0 | Apache-2.0 | `react-aria` |
| `scheduler` | 0.28.0 | MIT | `react-dom` |
| `tslib` | 2.9.1 | 0BSD | `aria-hidden` |
| `use-sync-external-store` | 1.7.0 | MIT | `react-aria` |

`dexie` 4.4.7 is also required by `dexie-react-hooks`. `react` 19.3.1 is also required by `dexie-react-hooks` and `react-aria`. `react-dom` 19.3.1 is also required by `react-aria`. Those are the same versions as the direct pins.

`vite-plugin-pwa` 2.0.0 is a devDependency. Its own `package.json` `license` field is `MIT`. It depends on `workbox-build` 7.4.1 and `workbox-window` 7.4.1, also MIT. They are not production `dependencies`. The production build writes `dist/sw.js` and `dist/workbox-*.js`, which include the Workbox runtime. That shipped script is MIT. It is not GPL or AGPL.

## Outside this npm graph

| Piece | Where it sits | Licence note |
|---|---|---|
| Nivad source | `LICENSE` | MIT |
| `@mediapipe/tasks-audio` JS and Wasm | npm `1.3.0`, copied to `public/models/yamnet/wasm/` by `scripts/setup-yamnet-assets.mjs` | The package `license` field is `Apache-2.0`. That field covers the wrapper and the shipped Wasm, not the `.tflite` weights |
| YAMNet `.tflite` | `public/models/yamnet/yamnet.tflite`, downloaded only by `scripts/setup-yamnet-assets.mjs` from `https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite` | Apache-2.0 model weights, published by Google as the MediaPipe audio-classifier YAMNet float32 asset (the same family as the TensorFlow Hub / LiteRT YAMNet graph). This is a separate artefact from the npm package above, even though both are Apache-2.0. The network was trained on AudioSet. AudioSet's corpus terms are not the model licence, and this tree does not ship the AudioSet recordings. The running app loads the file from its own origin. It does not fetch that URL |
| Generated Marathi clips | `public/audio/mr/` | 40 clips. Indic Tiny TTS Marathi, male voice `mr_lim_M`. The 30 Nov 2026 set, the 8 Dec category lines, and the four caregiver answer-backs. Acoustic weights CC BY 4.0. Vocos MIT. Code MIT. LIMMITS male-speaker release consent is not documented and is not resolved. See `ATTRIBUTION.md` |
| Indic Tiny TTS and Piper | used to generate clips, not in the image | Tiny runtime 0.3.0 is not an npm dependency. Piper (`GPL-3.0-or-later` in the package metadata) generated the previous set, backed up outside the repo. Neither runs in the image |
| Container build | `node:24-alpine`, then `nginx:1.30-alpine` | Base images, not npm packages in the list above |
