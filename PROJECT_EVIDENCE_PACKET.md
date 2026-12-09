# Nivad (निवड) — Project Evidence Packet

**Team A · Track 05, Everyday Access · JURY_OS_8_SEATS V2.1 · 9 December 2026 (IST)**

This packet distinguishes command results from source inspection and dated records. Counts of field activity refer to the repository’s evidence. The engineering snapshot refers to the local candidate identified below.

## 1. Submission Snapshot & Deployment Reconciliation

| Item | Observation |
|---|---|
| Local candidate | `d5c45d4c05fe4c5329b1a52f6e25955842826833`, branch `main`, 58 commits reachable from HEAD |
| Starting working tree | Clean. `git status -sb` reported `main...origin/main [ahead 1]`. This packet is a working-tree update after that snapshot. |
| Published `origin/main` | `3bae6bebc3ecce18764585299d88502e4514ccbf`, from `git ls-remote` |
| Published `origin/gh-pages` | `c61e93a125625678649cd2bda995f3c1aee91332`, from `git ls-remote`. The locally available object identifies the deployment source as `main@3bae6be`. |
| Public repository | [Repository listed in README](https://github.com/Dhruv-Patil-1020/nivad). The audit reconciled refs. The served Pages response and deployed build bytes were not measured. |
| Project license | MIT, per `LICENSE`. Runtime and asset terms are recorded separately in `docs/LICENCES.md` and `ATTRIBUTION.md`. |
| Mandatory API keys | 0. README, `.env.example`, and the build define no mandatory API credential. |
| Meaningful lines | 13,862 non-test source lines from `node scripts/count-lines.mjs`. Applying the same line filter to tracked test code gives 5,956 unit/test-file lines, 7 unit setup lines, and 1,942 Playwright spec and helper lines, totaling 7,905 test and test-support lines. |

Plain production `dist/` measurement from file sizes after `npm run build`:

| Scope | Bytes |
|---|---:|
| All files, 121 total | 34,680,427 |
| All JavaScript, including Workbox and model loader | 1,066,456 |
| App assets JavaScript, 4 files | 709,320 |
| All CSS | 73,346 |
| `models/yamnet/` | 27,521,941 |
| Model `yamnet.tflite` | 4,126,810 |
| `audio_wasm_internal.wasm` | 23,062,221 |
| `audio/mr/`, including manifest | 405,036 |
| Marathi MP3s, 40 files | 400,855 |

Directory totals include the listed components. The JavaScript total also includes the model loader. The artifact scan found 0 copies each of `son.jpg`, `daughter-in-law.jpg`, and `grandson.jpg` in plain `dist/`.

## 2. Product Architecture & Deterministic Safety Boundaries

- The Marathi bedside flow speaks one option at a time. A short sound in an armed listening window can mark a possible choice. The app reads the choice back and presents confirmation. `src/domain/flow/machine.ts` accepts `CONFIRM_YES` only in `confirm` with `source === 'caregiver'`. A `SOUND` in `confirm` increments `ignoredConfirmSounds` without creating a confirmed result. Silence, rejection, and timeout cannot create a confirmed result. The source tag is an event boundary in the shared interface.
- The clip player and browser TTS report playback independently. The microphone gate covers either source and the 400 ms playback tail, including cancellation. The TTS generation is captured before the asynchronous Marathi voice lookup so cancellation can invalidate a lookup that has yet to return. Browser speech requires a local Marathi voice.
- Bad-day mode presents four essentials at a 4,500 ms listen window per item: call bell, water, bathroom, and calling household members. Defaults are `callBellLongPressOnly: true` and `callBellVoiceHoldEnabled: false`. An 800 ms touch hold rings the bell. A short touch or short sound on the bell option goes through read-back and caregiver confirmation. The long-press setting is retained for old rows. The separate sustained voice hold setting requires explicit opt-in.
- `photosEnabled: false` is the default. The shared `FallbackImage` component switches to an icon on image error in eight consumers: CategoryArt, OptionStage, PhotoPicker, BedsideFlow, DirectGuess, History, Inventory, and Result.
- `useWakeLock` requests a screen wake lock while the bedside flow is active, subject to browser support. The Marathi YAMNet loading pill reads “आवाज गाळणी तयार होत आहे… तोपर्यंत स्पर्शाने निवडता येईल”. Touch remains available during loading. The loading spec delays the model fetch at a 320×640 viewport. Physical 4G timing is unmeasured.
- The footer reads “संवादासाठी मदत · उपचार नाही”.

The case-insensitive tracked-text scan counted exact literal matches. Phrase labels below use separated tokens to keep the scan reproducible without embedding the literals in the packet.

| Scan phrase tokens | Starting tracked tree | Working tree with this packet |
|---|---:|---:|
| medical / device | 1, in the superseded packet | 0 |
| zero / false | 0 | 0 |
| everything / runs / offline | 0 | 0 |
| all / audio / stays / on / the / phone | 0 | 0 |
| intact / comprehension | 0 | 0 |

## 3. Executed Automated Verification & Test Matrix

| Command | Result on local candidate |
|---|---|
| `npm run build` | Passed. Vite emitted production assets, service worker and manifest. `check-dist: ok`. |
| `npx tsc --noEmit` | Exit 0, no diagnostics. |
| `npm test` | 59/59 files and 248/248 tests passed, 0 failed. Vitest reported 8.81 s. |
| `npm run verify:clips` | `verify-marathi-clips: PASS files=40 orphans=0 categories=6 seeds=19 answerBacks=4`. All 40 manifest MP3s resolved. |
| `node scripts/count-lines.mjs` | `meaningful lines: 13862`. |
| `bash scripts/check-secrets.sh` | `check-secrets: ok`. |
| `node scripts/contrast-check.mjs` | `30 pairs pass`. Lowest thresholded person-text pair at the 7.0 minimum was 7.05. The danger-button pair uses the 4.5 minimum and measured 6.47. |
| `npx playwright test --list`, non-Docker project selection | 70 tests in 29 files. |
| `npx playwright test --list --project=docker` | 50 tests in 17 files. These repeat UI specs against the container. |
| `docker info` | Exit 1, Docker client available, daemon socket missing. **[NOT VERIFIED — DAEMON STOPPED]** for Docker execution. |
| `bash scripts/fresh-clone-test.sh` | Current candidate **[NOT VERIFIED — DAEMON STOPPED]**. The script clones to a temporary location and depends on Compose. Acceptance criterion C6 records `PASS` on 29 November 2026 at `9c560e1abaffbb1a489dfcbe5ff0782bf5956648`. |

The completed headless Chrome run on 9 December 2026 IST used an independently started Vite preview of the production build. **70/70 passed**, 0 failed, 0 skipped, in 241.459 s with two workers. Two earlier attempts lost the preview connection. The first ended with 7 passed, 1 failed, 1 interrupted, and 61 unrun. The second ended with 9 passed and 61 connection-related failures. The completed run used a preview process that stayed up through all tests. Tracked screenshots regenerated by Playwright were restored.

| Playwright project | Listed | Current session |
|---|---:|---|
| `default` | 28 | 28/28 passed |
| `a11y` | 12 | 12/12 passed |
| `layout` | 10 | 10/10 passed |
| `offline-pwa` | 1 | 1/1 passed |
| `mic-spike` | 1 | 1/1 passed |
| `mic-ha` | 1 | 1/1 passed |
| `mic-ha-off` | 1 | 1/1 passed |
| `mic-haha` | 1 | 1/1 passed |
| `mic-silence` | 1 | 1/1 passed |
| `mic-tv` | 4 | 4/4 passed |
| `mic-yamnet` | 2 | 2/2 passed |
| `mic-yamnet-reject` | 1 | 1/1 passed |
| `mic-reject` | 1 | 1/1 passed |
| `mic-personal` | 1 | 1/1 passed |
| `mic-personal-mismatch` | 1 | 1/1 passed |
| `filter-unavailable` | 3 | 3/3 passed |
| `mic-denied` | 1 | 1/1 passed |
| `docker` | 50 | [NOT VERIFIED — DAEMON STOPPED] |

## 4. Offline PWA, Durability & Device-Readiness Ledger

- `dist/sw.js` and `dist/manifest.webmanifest` exist. The Workbox manifest has 121 entries and 118 unique URLs. The invariant check reported 118 precache files and 34,656,201 precache bytes. `logo.png`, `logo.svg`, and `manifest.webmanifest` occur twice in the emitted array. Both `yamnet.tflite` and `audio_wasm_internal.wasm` are listed. All 40 Marathi MP3s are listed. The three named portraits have 0 entries.
- `tests/e2e/offline-pwa.spec.ts` passed 1/1 in headless Chrome in this session. The test primes the service worker in a headless Chrome context, then switches offline, reloads and exercises touch selection through a caregiver-confirmed result.
- Dexie v3 stores local inventory, selections, settings, Today cards, answer-backs, enrollment, and traces. The JSON backup validates schema and payload before opening a single restore transaction for the backup-managed tables. It can include user-provided recordings and photos, so exported backups contain user data.
- Trace storage retains the latest 30 redacted runs. Rows omit names and audio. Completed p50 and p95 are calculated from confirmed runs, including retries within a run. Timeouts and other non-completions are counted separately, with their elapsed time excluded from completion percentiles. This is the trace capacity and calculation implemented in source. The physical-device ledger is empty.

| Physical-device check | Evidence status |
|---|---|
| 4G cold load and YAMNet ready time | [NOT MEASURED IN REPO] |
| Budget Android airplane-mode reload matrix, ≥ 20 cases | [NOT MEASURED IN REPO] |
| Battery drain | [NOT MEASURED IN REPO] |
| Screen Wake Lock on a physical device | [NOT MEASURED IN REPO] |
| Live Chrome bedside `CascadeLatency` traces | [NOT MEASURED IN REPO] |
| Safari IndexedDB eviction | [NOT MEASURED IN REPO] |

## 5. Audio Cascade Pipeline & Empirical Evaluation Ledger

The cascade is Level → YAMNet → Personal 78-dimensional MFCC-derived embedding. Level segments sound. YAMNet can reject supported background classes. The optional personal cosine gate requires at least five enrollment takes before activation. The live detector defaults to a 120–1,500 ms burst window. Current code can keep a Music-classified burst if a competing vocal class or a steady voiced tone passes its rule. The Personal gate keeps scores within 0.03 below its enrollment threshold, subject to the configured offset. The harness runs offline WAV replay in a browser. Its per-clip clocks measure harness execution and cannot be used as live Chrome bedside latency.

### SYNTHETIC FIXTURES — NOT REAL-ROOM HUMAN EVIDENCE

Standalone `node scripts/eval-cascade.mjs` reported `Harness execution: PASS` and `Empirical acoustic performance: INSUFFICIENT REAL-ROOM DATA`.

| mode | TP | FN | FP | TN | recall | distractor FA | missed | p50 ms | p95 ms | completed | failed |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| level | 4 | 0 | 0 | 2 | 1.00 | 0.00 | 0 | 2.6 | 4.4 | 5 | 0 |
| yamnet | 4 | 0 | 0 | 2 | 1.00 | 0.00 | 0 | 11.7 | 33.4 | 5 | 0 |

Level and Level+YAMNet each covered 4/4 intended regions. Personal was inactive with one enrollment vector. The following exact top-class scores are recorded in the inspected `docs/eval/real-room-20261209.md`.

| Fixture slice | Top class | Score |
|---|---|---:|
| `ha-burst.wav` | Music | 0.73828125 |
| `ha-ha.wav`, first half | Music | 0.73828125 |
| `ha-ha.wav`, second half | Music | 0.66796875 |

### Single-bedroom household replay, `real-room-20261209`

The recorded rescore uses n = 1 intended speaker, n = 1 other household speaker, and n = 1 bedroom. Raw household WAVs **[NOT IN REPO]**. This session ran `node scripts/eval-cascade.mjs --room` on the local labeled Bench A, B, and C folders from the same bedroom set. The source ledger defines recall by one-to-one annotated regions and distractor false-accept rate by clip. [9 December replay ledger](docs/eval/real-room-20261209.md) The counts below are scoped to their individual bench and must not be pooled as independent observations.

| bench | mode | before | after |
| --- | --- | --- | --- |
| A, 21 regions, enroll `ben01_ha_01` | level | 6/21 (0.29) | 18/21 (0.86) |
| A | yamnet | 6/21 (0.29) | 18/21 (0.86) |
| A | personal | 6/21 (0.29), clip FA 0.14 | 18/21 (0.86), clip FA 0.14 |
| B, 17 regions, enroll `ben01_ha_04` | level | 8/17 (0.47) | 16/17 (0.94) |
| B | yamnet | 8/17 (0.47) | 16/17 (0.94) |
| B | personal | 6/17 (0.35), clip FA 0.00, script FAIL | 16/17 (0.94), clip FA 0.14, script PASS |
| C, 36 TV-on excursions | level, yamnet, personal | 0/36 | 0/36, script `INSUFFICIENT_SIGNAL` |
| D, TV+fan only | burst accepts | 0 | 0 |
| Synthetic intended regions | level | 4/4 | 4/4 |
| Synthetic intended regions | yamnet | 1/4 | 4/4 |

The initial invocation against the parent `local-eval-audio/` directory returned `INVALID_RUN` because that directory has no `labels.json`. The subsequent invocations targeted the labeled child folders. All three exited 0, reported `Harness execution: PASS`, and had 0 failed clips. The empirical verdict was `PASS` for A and B and `INSUFFICIENT_SIGNAL` for C. The change in intended recall from Level+YAMNet to Personal was 0 percentage points in A and B.

| Bench | Replay measure | Level | Level+YAMNet | Personal |
|---|---|---:|---:|---:|
| A | Intended regions covered | 18/21 | 18/21 | 18/21 |
| A | Distractor bursts accepted | 16 | 11 | 10 |
| A | Distractor clips with an accept | 2/7 | 2/7 | 1/7 |
| A | Quiet other-speaker bursts accepted | 10 | 10 | 10 |
| B | Intended regions covered | 16/17 | 16/17 | 16/17 |
| B | Distractor bursts accepted | 16 | 11 | 5 |
| B | Distractor clips with an accept | 2/7 | 2/7 | 1/7 |
| B | Quiet other-speaker bursts accepted | 10 | 10 | 5 |
| C | TV-on regions covered | 0/36 | 0/36 | 0/36 |
| C | Distractor clips with an accept | 1/4 | 1/4 | 0/4 |
| A / B / C | `dist_cough_02.wav` accepts | 6 | 1 | 0 |
| A / B / C | `dist_cough_01.wav` accepts | 0 | 0 | 0 |

The recorded quiet other-speaker baseline in A is **4/9 candidate bursts accepted** after Personal. The 8 December ledger also gives **4/10 labeled vocalizations** on that file. Those denominators count different events. The recorded B baseline is **0/9 bursts** after Personal. In the current replay, the surviving YAMNet output on `dist_cough_02.wav` was Speech. The other five Level bursts in that clip were classified as Cough. The one-bedroom result records residual other-speaker accepts.

Bench C and Bench D measured levels, transcribed from the 9 December replay ledger. Values use 20 ms RMS. Region SNR is peak minus file median.

| file | p20 dBFS | p50 dBFS | max dBFS | regions | median region SNR vs p50 | regions with SNR ≥ 8 dB |
| --- | --- | --- | --- | --- | --- | --- |
| `hh01_ha_tvon_01.wav` | −27.3 | −20.1 | −6.4 | 19 | 8.3 dB | 11/19 |
| `hh01_ha_tvon_02.wav` | −27.9 | −19.0 | −6.9 | 17 | 5.7 dB | 6/17 |
| `dist_tv_01.wav` | −31.3 | −21.0 | −5.6 | none (distractor) | — | — |
| `dist_tv_02.wav` | −31.7 | −22.3 | −6.1 | none (distractor) | — | — |

The TV bed kept the level detector in its sustained state. With no emitted burst, YAMNet received no Bench C burst to classify.

| Bench D input | Burst accepts, Level / YAMNet / Personal | Adaptive-floor raw / eligible long events |
|---|---:|---:|
| Intended hold `ben01_long_01.wav` | 0 / 0 / 0, recorded | 1 / 1 |
| TV+fan only `dist_tv_01.wav` | 0 / 0 / 0, replayed | 5 / 3 |
| TV+fan only `dist_tv_02.wav` | 0 / 0 / 0, replayed | 1 / 1 |

`node scripts/eval-long-sound.mjs` exited 0 and reported `yamnet ready`. Eligibility is a harness output. The app defaults to `callBellVoiceHoldEnabled: false`, so those eligible events do not ring by default. Zero held-out multi-speaker evaluations at the proposed ≥ 3 speakers and 60 intended plus 60 distractor clips were found in the repository.

## 6. Fieldwork, Beneficiary Outcomes, Clinical Review & Economics Status

The field records show **0 sessions** with an elder at the bedside, 0 outside households, 0 uncoached caregivers, 0 clinician or SLP reviews, 0 institutional pilot commitments, and 0 consented live home videos. The 30 November YouTube demo is documented as a role-played adult volunteer take and is **[PENDING REBUILD]**. The audit used the dated demo records for that classification.

| Pending templates | Evidence state |
|---|---|
| `docs/field/2026-12-09/`: `caregiver-effort.csv`, `consent-status.md`, `failure-register.md`, `limitations.md`, `matched-task-results.csv`, `observer-notes.md`, `participants-anonymized.json`, `protocol.md` | 0 results rows / pending fieldwork. Protocol is a scaffold. |
| `docs/eval/finale-device-matrix.csv`, `docs/eval/finale-fault-injection.json` | 0 results rows / pending fieldwork and real-device runs. |
| `docs/operations/channel-funnel.csv`, `household-cost-model.csv`, `kill-switch-4wk.md`, `operator-setup.md` | 0 observed results rows / pending fieldwork. Setup contains blank placeholders. |

The documented software terms are **₹0 billed API cost** and **₹0 family price**. These describe the static app’s API and pricing model. Caregiver onboarding minutes, household labor cost, and the channel funnel are **[NOT MEASURED IN REPO]**.

## 7. Wispr Flow Build-Workflow & In-Product Privacy Disclosure

The `TodayDrawer.tsx` textarea uses `data-dictation="wispr"`. Its Marathi disclosure says Nivad stores the typed text on the phone and that Wispr Flow or another voice keyboard follows its own privacy and network policy. The interaction uses the drawer’s text input and local persistence.

README and the text deck record the project’s statement that prompts were dictated with Wispr Flow. Session #1 is logged in [docs/build-evidence/wispr-flow-chain.md](docs/build-evidence/wispr-flow-chain.md) (9 Dec 2026, operator Dhruv Patil, dictated prompt and landed changes filled). Its `commit_sha` is still `[FILL AFTER LOCAL COMMIT]` and its screenshot is still `docs/build-evidence/flow-session-01.png` marked `[ATTACH SCREENSHOT AFTER COMMIT]`. Session #2, the ≥ 20-case real-defect chain, has 0 logged cases and remains pending fieldwork.

## 8. Governance, Consent, Privacy & Cross-Artifact Reconciliation Matrix

| Artifact | Reconciliation against current HEAD |
|---|---|
| [README.md](README.md) | Current caregiver confirmation, 40-clip library, replay denominators, Music-class exception, published-ref wording, and on-device text disclosure agree with the inspected implementation. |
| [docs/DECK_TEXT_FINAL.md](docs/DECK_TEXT_FINAL.md) | Matches the current caregiver confirmation boundary, disabled voice hold default, 40 clips, and remote ref distinction. The 150 ms minimum and unconditional Music-reject wording are stale. The Compose row still calls the local changes uncommitted. The earlier test totals are marked historical. The recorded replay remains household bench evidence. |
| [docs/ACCEPTANCE_CRITERIA.md](docs/ACCEPTANCE_CRITERIA.md) | A3 records the 9 Dec 2026 `mic-ha` / `mic-haha` run on looped `ha-repeat.wav`: caregiver हो, and a later हा ignored. C8 and P2 use the current `node scripts/count-lines.mjs` figure, `meaningful lines: 13995`. P2 links Session #1 in `docs/build-evidence/wispr-flow-chain.md`; the commit SHA and screenshot there are still placeholders, and Session #2 is pending fieldwork. Q1 still records the 8 Dec working-tree unit and Playwright totals, with no SHA for that run. C6 and G10 do not establish a fresh-clone pass on this SHA. |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Current reducer boundary, Workbox shell, Dexie v3, backup transaction, and redacted traces match inspected source. The level table still gives a 150 ms minimum. Its degraded-filter row collapses distinct loading and unavailable messages into one. The documented strict Personal threshold and unconditional Music rejection omit current allowances. |
| [docs/RISK_REGISTER.md](docs/RISK_REGISTER.md) | Records mitigations and open risks around false triggers, missed quiet signals, speaker consent and physical-device readiness. |
| [ATTRIBUTION.md](ATTRIBUTION.md) | Identifies synthetic clip provenance, model and asset terms, and the open speaker-release item. |
| [docs/LICENCES.md](docs/LICENCES.md) | Records MIT project terms separately from asset/runtime terms. It lists Apache-2.0 YAMNet and the unresolved speaker release for the 40 Marathi MP3s. |
| [deck/Nivad-pitch.pdf](deck/Nivad-pitch.pdf) | **[PENDING REBUILD]**. Latest path commit is the 30 November publish, `b093e70`. Current slide text is in `docs/DECK_TEXT_FINAL.md`. |
| 30 November YouTube demo | **[PENDING REBUILD]**. `docs/DEMO_SCRIPT_FINAL.md` identifies the published take as older and warns it can show the superseded second-sound behavior. Playback was not inspected in this audit. |

**OPEN — speaker release.** The `mr_lim_M` LIMMITS 2024 speaker-release consent for the 40 bundled TTS clips is undocumented. The weights license does not establish a speaker release. Keep this item open until the clips are replaced with consented native recordings or CC BY 4.0 clips with documented speaker-release provenance.

**Verified hygiene.** Plain `dist/` and its precache contain 0 copies of the three named portraits. This packet contains 0 absolute macOS user-home paths. The tracked audio inventory is 40 bundled synthetic MP3s and 15 test WAV fixtures. It contains 0 raw household audio files. The synchronized Markdown agrees on the current caregiver confirmation boundary where stated as current product behavior, clip inventory where stated, and speaker-consent status. A zero-contradiction claim across all reviewed documents is unsupported because Q1, C6, and G10 still describe earlier runs, and Session #1’s commit SHA and screenshot are still placeholders.
