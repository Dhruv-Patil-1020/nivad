# Production dependency licences

Checked 2026-11-29 13:46 IST with `npm ls --omit=dev --all --json`. Each licence string is the `license` field of that package's `package.json` under `node_modules/`. DevDependencies are not in this graph. `@axe-core/playwright` 4.14.1 is a devDependency and its field is `MPL-2.0`; it is not shipped in the production graph and it is not GPL or AGPL.

**GPL/AGPL runtime dependencies: none.** No licence string in the 22 packages below contains GPL or AGPL.

Piper (`piper-tts` 1.8.0, `GPL-3.0-or-later` in the installed package metadata) is an offline clip generator. It is not an npm dependency and it is not copied into the image. See `ATTRIBUTION.md` for the model repository, the ONNX file, the training data, and the generated clips.

## Direct dependencies

These are the `dependencies` in `package.json`.

| Package | Version | Licence |
|---|---|---|
| `@fontsource-variable/noto-sans-devanagari` | 5.3.0 | OFL-1.1 |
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

## Outside this npm graph

| Piece | Where it sits | Licence note |
|---|---|---|
| Nivad source | `LICENSE` | MIT |
| Generated Marathi clips | `public/audio/mr/` | Speaker 3 (`mrt_02624`), regenerated 2026-11-29; pronunciation approved by a fluent Marathi speaker the same day. See `ATTRIBUTION.md`. No separate output licence was found. |
| Piper and the voice file | used to generate clips, not in the image | Package metadata `GPL-3.0-or-later`. Repository card `mit`. Marathi training set OpenSLR-64 is CC BY-SA 4.0. Not a runtime npm dependency |
| Container build | `node:24-alpine`, then `nginx:1.30-alpine` | Base images, not npm packages in the list above |
