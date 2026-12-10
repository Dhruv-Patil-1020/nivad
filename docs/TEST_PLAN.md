# Test plan

Automated tests prove logic and browser behaviour. They do **not** prove the microphone switch works at a real bedside. Real-device checks in §5 are required, and their results go into `docs/AUDIO_TEST_LOG.md` exactly as observed.

## 1. Commands

```bash
npm run typecheck         # tsc -b --noEmit (TypeScript 5.9.3)
npm test                  # vitest run
npm run test:e2e          # playwright test (installed Chrome; starts vite preview)
npm run test:e2e:docker   # playwright against http://localhost:3000 (compose running)
node scripts/make-audio-fixtures.mjs   # regenerate WAV fixtures
node scripts/count-lines.mjs
bash scripts/verify-compose.sh
bash scripts/fresh-clone-test.sh
```

## 2. Unit tests (Vitest, jsdom)

| File | Cases |
|---|---|
| `src/domain/flow/machine.test.ts` | All 21 transition rules. Also: result only via confirm; mic never armed in speaking states; "दुसरं काही" last; STOP always → stopped. Cycles → paused. Category SOUND = navigation, item SOUND = possible. `voice` vs `voice-caregiver-confirm` confirm behaviour. Timeout ≠ confirmation |
| `src/audio/input/detector.test.ts` | Synthetic frame streams: 300 ms burst at −20 dB over −60 dB floor → `burst`. 100 ms → nothing. 2 s → `sustained`, then re-arm only after 500 ms quiet. 40 ms dip inside a burst → still one burst. Cooldown blocks a second burst within 800 ms. Disarmed during playing and for 400 ms after → nothing. Floor rises with steady −35 dB noise and threshold follows |
| `src/audio/input/calibration.test.ts` | Floor = median of silence frames. Margin = clamp((peak−floor)/2, 8, 18). Separation < 10 dB → warning + recommended mode |
| `src/domain/ranking.test.ts` | Bucket boundaries (04:59/05:00, 10:59/11:00, 15:59/16:00, 20:59/21:00). Formula. Ties by defaultOrder then Marathi collation. Only confirmed counts. Pagination: 4 items + "दुसरं काही"; back option on item pages |
| `src/domain/labels.test.ts` | Normalisation (NFC, trim, nukta, zero-width joiners, trailing particles का/ना/हवं/हवी/हवा/हवे/हवंय), matching "काठी हवी का" → काठी; "चष्मा दे" → चष्मा; no false match on unrelated words |
| `src/audio/output/voiceChain.test.ts` | Order: recording → clip → mr voice → visual. With only `en-US` and `hi-IN` voices available → visual-only (never English, never Hindi unless a setting allows it). Estimated duration formula |
| `src/storage/*.test.ts` | fake-indexeddb: add/edit/delete item; delete removes blobs; seed runs once; selections stored with bucket; settings defaults |
| `src/ui/components/*.test.tsx` | `OptionStage` renders photo with Marathi alt; `ConfirmBar` buttons have accessible names; `ListeningIndicator` text changes per state; `ItemForm` validation (label required) |

Test doubles: inject `AudioPort` (play/stop/events), `MicPort` (frames/armed), `Clock` (now, timers) interfaces into the runner. jsdom has no Web Audio, MediaRecorder or IndexedDB, so never reach for real browser APIs in unit tests.

## 3. Browser tests (Playwright 1.65.1, installed Google Chrome)

`playwright.config.ts`:
- **Use installed Chrome:** `use.channel = 'chrome'`. The headless shell may not support fake media.
- **Base URL:** `webServer` runs `npm run build && npx vite preview --port 4173 --strictPort`. The `docker` project uses `baseURL: http://localhost:3000` with no webServer.
- **One project per audio fixture**, each with `launchOptions.args`:
  - `--use-fake-ui-for-media-stream`
  - `--use-fake-device-for-media-stream`
  - `--use-file-for-fake-audio-capture=<abs path>/tests/fixtures/audio/<name>.wav%noloop`
  - `--autoplay-policy=no-user-gesture-required`
  - `permissions: ['microphone']`.
- Tag each test (`@silence`, `@ha`, `@haha`, `@tv`) and bind each project with `grep`.
- A `nomic` project denies microphone permission (`permissions: []` plus a `getUserMedia` override if needed).

Fixtures are made by `scripts/make-audio-fixtures.mjs`: 48 kHz mono 16-bit WAV, written in pure Node, deterministic.

| Fixture | Content |
|---|---|
| `silence.wav` | 20 s of −70 dBFS noise |
| `ha-burst.wav` | Silence, then a 350 ms voiced burst (fundamental ~140 Hz + harmonics, attack/decay envelope, −18 dBFS) placed to land inside the first item's listening window; then silence |
| `ha-ha.wav` | Two bursts: one in an item window, one ~2.5 s later in the confirm window |
| `tv-babble.wav` | 20 s of continuous speech-band noise with syllable-rate amplitude modulation at −30 dBFS |

Because fixture timing depends on app timing, a URL flag `?testTiming=1` shortens clips to 300 ms and windows to 2.5 s. It only activates when that query parameter is present (`&mode=voice` may force the response mode only together with it). It is documented in the README as a testing aid and changes nothing for normal use.

| Spec | Checks |
|---|---|
| `home.spec.ts` | Heading "निवड", start button, nav, disclaimer; no console errors; axe scan |
| `inventory.spec.ts` | Add item with `setInputFiles` (fixture JPEG), label, category; reload; still present with image; edit; delete with confirm |
| `flow-touch.spec.ts` | (`?testTiming=1&mode=touch`, as for all touch specs) Start → tap category → tap item → read-back visible → tap हो → result shows label and the result line (default "आबांनी हे निवडलं"); history has 1 confirmed; no microphone permission requested |
| `flow-reject.spec.ts` | Tap item → नाही → next item shown; history has 1 rejected and 0 confirmed |
| `flow-else.spec.ts` | "दुसरं काही" at item level → next page; at category level → something-else panel; add-item shortcut opens editor |
| `stop.spec.ts` | थांबा during speaking, listening and confirm → home; no audio playing (check a `data-audio-state` attribute) |
| `mic-ha.spec.ts` (@ha) | Voice mode: burst during item window → "हे?" possible state visible → read-back |
| `mic-haha.spec.ts` (@haha) | Voice mode: a second burst stays on confirm until the caregiver taps हो |
| `mic-silence.spec.ts` (@silence) | Full cycles → paused; zero possible states |
| `mic-tv.spec.ts` (@tv) | Zero confirmed results; "आजूबाजूला आवाज आहे" shown at least once |
| `mic-denied.spec.ts` (nomic) | Error message + "स्पर्श वापरा" button → touch mode works |
| `a11y.spec.ts` | axe on Home, Communicate (each state via test hooks), Result, Inventory, ItemEditor, Calibration, Settings: 0 serious/critical |
| `layout.spec.ts` | Screenshots at 320×640, 360×800, 412×915, 800×360 (phone landscape), 768×1024 and 1280×800 into `docs/screenshots/`; nothing overflows horizontally (`document.documentElement.scrollWidth <= innerWidth`); person buttons ≥ 96 px tall (≥ 72 px at 800×360); the fixed control bar does not cover the focused element |
| `reduced-motion.spec.ts` | `reducedMotion: 'reduce'` → listening ring has no animation (computed style) |

If fake audio does not reach `getUserMedia` in the installed Chrome, check the Chrome channel, the `%noloop` suffix, and the WAV path before changing any app code.

## 4. Docker and repository checks

`scripts/verify-compose.sh` (exit non-zero on any failure):
1. `docker compose config >/dev/null`
2. `docker compose up --build -d`
3. Wait up to 60 s for `curl -fsS http://localhost:${NIVAD_PORT:-3000}/`
4. Check the HTML contains `lang="mr"` and `id="root"`
5. `docker compose ps` shows healthy/running
6. `docker compose logs --no-color | tail -50`
7. Only if `E2E=1` **and** `node_modules/` exists: `npm run test:e2e:docker -- --grep @smoke` against the container. Otherwise print "e2e smoke skipped". A stranger's fresh clone must pass without Node installed.
8. `docker compose down`

`scripts/fresh-clone-test.sh`:
1. `rm -rf /tmp/nivad-fresh`
2. `git clone <repo url or local path> /tmp/nivad-fresh`
3. Confirm `/tmp/nivad-fresh` has no `.env`
4. Run `verify-compose.sh` there with `E2E=0`. Only Docker and curl are needed, as for someone cloning the repo
5. Print PASS or FAIL

`scripts/check-secrets.sh`:
1. `git ls-files | grep -E '(^|/)\.env$'` must be empty
2. `git grep -nEi '(api[_-]?key|secret|token|password|bearer)\s*[:=]'` must be empty, apart from allow-listed docs lines

## 5. Manual real-device checklist (maintainer)

Record each result in `docs/AUDIO_TEST_LOG.md` with date, device, browser version, distance, room.

**Desktop Chrome (localhost:3000):**
- [ ] Start plays "काय हवंय?" (or the family prompt).
- [ ] Categories and items are spoken in Marathi with the chosen speaker; no English voice anywhere.
- [ ] Calibration completes; meter moves; threshold line visible.
- [ ] Quiet room: 20 × "हा" at 1 m → detected count.
- [ ] TV at normal volume 2 m away, 2 minutes armed → possible responses / sustained events.
- [ ] Caregiver talking nearby, 2 minutes → possible responses.
- [ ] Fan on, 2 minutes → possible responses.
- [ ] App speaking through laptop speakers, 20 prompts → any self-triggers?
- [ ] 10 full runs with TV on and no intended response → **false confirmed requests (target 0)**.
- [ ] Mic permission denied → touch mode offered and works.

**Android Chrome** (HTTPS live link, or `adb reverse tcp:3000 tcp:3000` and open `http://localhost:3000`):
- [ ] Same checks as above at reduced counts (10 trials each).
- [ ] Camera opens from "फोटो" with the back camera; photo saved and shown.
- [ ] Recording a family voice works and plays back after reload.
- [ ] Layout fits a 360–412 px wide screen with no horizontal scroll.
- [ ] Screen stays awake during a run, if the Wake Lock API is implemented (optional).

## 6. Accessibility manual checks

- [ ] Keyboard-only: Tab through Home → Start → use Space/Enter to choose and confirm → Esc stops.
- [ ] VoiceOver (macOS) or TalkBack (Android): the start button, options, हो/नाही and थांबा are announced with Marathi names; live region announces state changes.
- [ ] Zoom to 200%: the caregiver screens still work.

## 7. Private home try: observation sheet (a family member fills it in)

Not research and not clinical validation. No video or audio of your grandfather. No name or medical details written down.

Rules:
- Only if he clearly agrees.
- At most 10 minutes and 5 questions.
- Low-stakes items only.
- Stop at the first sign of fatigue or distress.

For each attempt write:

| Field | Value |
|---|---|
| Time of day | |
| What he wanted (as later understood) | |
| How the run started (his sound / caregiver noticed) | |
| Mode (voice / voice + caregiver confirm / touch) | |
| Did Nivad reach the right item? (yes / no / partly) | |
| Seconds to the right item (stopwatch) | |
| Same request by guessing, seconds (if it happened) | |
| Wrong selections or false triggers | |
| Fatigue or distress (none / some / stopped) | |
| Caregiver's comment: easier than guessing? when would they use it? | |

Report in the deck only as: "Tried privately at home with one family caregiver over N short sessions; observations, not a clinical study."
