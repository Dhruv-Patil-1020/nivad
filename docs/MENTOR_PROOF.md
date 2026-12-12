# Nivad · 30-second mentor proof cards

[Open Nivad](https://dhruv-patil-1020.github.io/nivad/) · [Phone walkthrough](../README.md#try-it-offline) · [Test results](../README.md#verification)

**Practitioner perspective:** [Watch Dr. Lokesh Nehete’s feedback (1:02)](evidence/dr-lokesh-nehete-feedback.mp4) · [Read his Marathi comments and English translation](../README.md#field-testing-and-practitioner-input). This is an independent review of the live app, not a clinical trial.

**Start here:** Choose English, enable **Settings → Voice inspector**, then select **Voice ('Ha')**. Each card gives one short check from the stated starting point. Prepare long scans and the offline cache first. The linked tests cover cases a phone demo cannot isolate.

[Read the live voice inspector and exported logs](#judgeinspector)

## 1 · Deterministic scan and two-cycle fatigue pause

| Check | Evidence |
| :--- | :--- |
| **Claim** | Silence ends the scan without choosing for the person. |
| **Custom mechanism** | The state machine advances one option at a time. Only a complete silent pass increments the counter. Sustained noise resets it. At the default of two, the category scan pauses; the runner disarms input and stops advancing. |
| **Exact file paths** | [`src/domain/flow/machine.ts`](../src/domain/flow/machine.ts) · [`src/hooks/useFlowRunner.ts`](../src/hooks/useFlowRunner.ts) · [`src/storage/settings.ts`](../src/storage/settings.ts) |
| **Failure prevented** | An unanswered prompt becoming a choice or repeating indefinitely. |
| **30-second live proof** | Start near the end of the second silent category pass. Let the last option expire. Look for **All quiet. Restart or stop?** Wait through another listening interval: nothing advances. Tap **Restart**. |
| **Verified tests** | [Silent vs noisy passes](../src/domain/flow/machine.test.ts) · [Pause without a candidate and item-level checkpoint](../tests/e2e/mic-silence.spec.ts) |
| **Known limit** | This counts passes, not fatigue. The [cycle setting](../src/domain/cycles.ts) allows 1–5. Exhausting an item's category opens a caregiver checkpoint instead of the top-level pause. |

## 2 · On-device YAMNet WASM and sustained vocal gate

| Check | Evidence |
| :--- | :--- |
| **Claim** | A sound crossing the meter threshold is not enough to select an option. |
| **Custom mechanism** | The detector separates bursts from sustained noise. MediaPipe runs YAMNet on local 16 kHz PCM. The gate rejects classes such as clapping and cough. For a `Music` label, it checks for a steady vowel or competing vocal class before rejecting. Sustained noise alone never selects. |
| **Exact file paths** | [`src/audio/input/pcmCapture.ts`](../src/audio/input/pcmCapture.ts) · [`src/audio/input/detector.ts`](../src/audio/input/detector.ts) · [`src/audio/input/yamnetClassifier.ts`](../src/audio/input/yamnetClassifier.ts) · [`src/audio/input/cascadeGate.ts`](../src/audio/input/cascadeGate.ts) · [`src/hooks/useVocalSwitch.ts`](../src/hooks/useVocalSwitch.ts) |
| **Failure prevented** | Treating a loud transient, continuous background sound or unavailable filter as a verified cue. |
| **30-second live proof** | With the filter ready, clap once during listening. Check whether the burst reached classification. In a new window, say a short **हा**. Compare the state and verdict, not just the peak level. |
| **Verified tests** | [Synthetic हा and melody through live YAMNet](../tests/e2e/mic-yamnet.spec.ts) · [Steady vowel vs moving tune](../src/audio/input/cascadeGate.test.ts) · [Continuous babble](../tests/e2e/mic-tv.spec.ts) |
| **Known limit** | YAMNet labels sounds, not Marathi words or intent. Nearby speech can pass. The babble fixture checks that nothing is confirmed; it does not establish a rejection rate. |

**What happened in a real room?** In the [9 December offline replay](eval/real-room-20261209.md), YAMNet retained one of six bursts from a cough clip because it labeled that burst Speech. This was a candidate in a replay, not a confirmed request. The single-bedroom recording set also informed tuning.

## 3 · Speaker disarm and serialized audio restart

| Check | Evidence |
| :--- | :--- |
| **Claim** | A prompt cannot select itself during playback, and an old mic result cannot select a new option. |
| **Custom mechanism** | Playback closes admission through **400 ms after output ends**. A cue carries its session, mic epoch, window, option and event ID. Stop releases tracks and registers pending capture and `AudioContext` teardown. Restart waits for teardown before acquiring input. |
| **Exact file paths** | [`src/audio/output/player.ts`](../src/audio/output/player.ts) · [`src/hooks/useVocalSwitch.ts`](../src/hooks/useVocalSwitch.ts) · [`src/domain/flow/vocalGate.ts`](../src/domain/flow/vocalGate.ts) · [`src/audio/input/micSession.ts`](../src/audio/input/micSession.ts) · [`src/audio/input/micStream.ts`](../src/audio/input/micStream.ts) · [`src/audio/input/pcmCapture.ts`](../src/audio/input/pcmCapture.ts) |
| **Failure prevented** | Speaker echo, late classification crossing into the next option and overlapping mic acquisition during rapid restart. |
| **30-second live proof** | Say **हा** while a prompt is playing, then stop speaking. It should not select. Tap **Stop → Start with Voice** quickly. Listen for one prompt stream and watch for fresh meter readings. |
| **Verified tests** | [Playback tail](../src/hooks/useFlowRunner.safety.test.tsx) · [Stale window and mic transfer](../src/domain/flow/vocalGate.test.ts) · [Acquisition waits](../src/audio/input/micStream.test.ts) · [Idempotent capture stop](../src/audio/input/pcmCapture.test.ts) |
| **Known limit** | The teardown wait has a separate **400 ms cap** so a stuck browser close cannot hang startup. This is a timing guard, not acoustic echo removal or a guarantee for every device. |

## 4 · Quiet room vs Close mic

| Check | Evidence |
| :--- | :--- |
| **Claim** | The family can trade soft-voice sensitivity for stronger rejection of distant chatter. |
| **Custom mechanism** | **Quiet room** defaults to an adaptive floor and locks out on sustained loud ambience or repeated off-window chatter. **Close mic** replaces that lockout with `max(−16 dBFS, floor + 12 dB)`. Both peak and signal-to-noise requirements must pass. |
| **Exact file paths** | [`src/storage/settings.ts`](../src/storage/settings.ts) · [`src/audio/input/detector.ts`](../src/audio/input/detector.ts) · [`src/hooks/useVocalSwitch.ts`](../src/hooks/useVocalSwitch.ts) · [`src/ui/components/JudgeInspector.tsx`](../src/ui/components/JudgeInspector.tsx) |
| **Failure prevented** | Continuing a soft-voice scan when room noise dominates, or treating distant speech as a near-field cue. |
| **30-second live proof** | In a busy room, watch **Floor** and **Threshold**. If locked out, tap **Use close mic**; otherwise tap **Close mic** in the inspector. Compare a distant cue with one spoken near the phone. |
| **Verified tests** | [Ambient ceiling, playback chatter and near-field bursts](../src/audio/input/detector.test.ts) · [Lockout, preset persistence and partner handoff](../src/ui/screens/Communicate.hall.test.tsx) |
| **Known limit** | Close mic may miss a quiet user or admit another nearby speaker. Use **Partner assisted** if the room or the person's voice makes the gate unreliable. |

## 5 · Only a person can confirm

| Check | Evidence |
| :--- | :--- |
| **Claim** | A second **हा** is not **हो — बरोबर**. Only the caregiver can record a confirmed choice. |
| **Custom mechanism** | `CONFIRM_YES` requires the `confirm` state and `caregiver` source. A confirmation ID combines run, item and category so repeat writes resolve to the same row. Ranking reads only `confirmed` outcomes. |
| **Exact file paths** | [`src/domain/flow/machine.ts`](../src/domain/flow/machine.ts) · [`src/hooks/useFlowRunner.ts`](../src/hooks/useFlowRunner.ts) · [`src/storage/history.ts`](../src/storage/history.ts) · [`src/domain/ranking.ts`](../src/domain/ranking.ts) · [`src/ui/screens/History.tsx`](../src/ui/screens/History.tsx) |
| **Failure prevented** | Continued speech approving a choice, double taps inflating counts, or rejected choices changing the next ranking. |
| **30-second live proof** | At confirmation, repeat **हा** and wait. The choice must stay open. Tap **Yes — Correct** twice quickly. Open **History** and check for one new confirmed entry. |
| **Verified tests** | [Repeated हा held for caregiver](../tests/e2e/mic-haha.spec.ts) · [Rapid double confirmation](../tests/e2e/confirm-once.spec.ts) · [Rejection returns to scan](../tests/e2e/flow-reject.spec.ts) · [Duplicate ID handling](../src/storage/history.test.ts) |
| **Known limit** | A caregiver still has to check intent. History is read-only; the rejected/unconfirmed drawer spans all dates. |

## 6 · Time-of-day ranking and offline family audio

| Check | Evidence |
| :--- | :--- |
| **Claim** | The family can see why an item ranks first and add a spoken choice without uploading audio. |
| **Custom mechanism** | Score = `3 × inBucket + totalConfirmed + (within24h ? 1 : 0)`. Any confirmation aged 0–24 hours inclusive adds one point once. Local buckets start at 05:00, 11:00, 16:00 and 21:00. Ties use `defaultOrder`, then `Intl.Collator('mr')`. Story blobs bind to their recorded text in `db.todayCards`. |
| **Exact file paths** | [`src/domain/ranking.ts`](../src/domain/ranking.ts) · [`src/domain/bucket.ts`](../src/domain/bucket.ts) · [`src/domain/flow/options.ts`](../src/domain/flow/options.ts) · [`src/ui/components/TodayDrawer.tsx`](../src/ui/components/TodayDrawer.tsx) · [`src/audio/recorder.ts`](../src/audio/recorder.ts) · [`src/storage/db.ts`](../src/storage/db.ts) · [`src/storage/today.ts`](../src/storage/today.ts) · [`src/storage/backup.ts`](../src/storage/backup.ts) |
| **Failure prevented** | Rejections promoting an item, changed text silently reusing the wrong recording, or an import replacing local history. |
| **30-second live proof** | Offline, check **History → Why first?** for current-bucket and total counts. Return Home, tap **+ Today's story**, record a short phrase, name it and save. Reload and play it from the drawer. |
| **Verified tests** | [Bucket edges, scoring and ties](../src/domain/ranking.test.ts) · [Recording survives reload and text changes flag review](../tests/e2e/today-recording.spec.ts) · [Backup validation and rollback](../src/storage/backup.test.ts) |
| **Known limit** | Manual order overrides ranking. Stories keep their own order and persist until changed or cleared. Backup covers `items`, `settings`, `todayCards`, `answerBacks` and `enrollment`, not `selections` or `traces`. |

## 7 · Offline precache and incomplete manifest recovery

| Check | Evidence |
| :--- | :--- |
| **Claim** | A complete install works offline. A broken cached audio index can recover without clearing family data. |
| **Custom mechanism** | The service worker precaches the UI, 70 Marathi MP3s, model and WASM. On retry, the app removes only the incompatible audio manifest's revisioned key, fetches from the origin and checks the replacement against cached MP3s before writing it back. |
| **Exact file paths** | [`vite.config.ts`](../vite.config.ts) · [`src/main.tsx`](../src/main.tsx) · [`src/audio/clips.ts`](../src/audio/clips.ts) · [`scripts/check-dist-invariants.mjs`](../scripts/check-dist-invariants.mjs) |
| **Failure prevented** | Retrying the same broken cache entry forever, or clearing unrelated audio and local choices to repair one index. |
| **30-second live proof** | With the service worker in control, disconnect and reload. Start a scan and listen for a clip. For the repair itself, run the isolated test below against a local build; it removes `prompt_what` from the served index, then repairs the origin. |
| **Verified tests** | [Offline reload and touch confirmation](../tests/e2e/offline-pwa.spec.ts) · [Repair, reload, offline replay, persistent failure and Stop during retry](../tests/e2e/sw-manifest.spec.ts) |
| **Known limit** | Repair needs a reachable, corrected origin. If it stays broken, use assisted touch or Stop. A fresh install cannot download missing files in Airplane Mode. |

```sh
npx playwright test tests/e2e/sw-manifest.spec.ts --project=default --workers=1
```

<a id="judgeinspector"></a>

## Card 08 — JudgeInspector: Live Engineering Observability

**30-second check.** Start with **Voice inspector** enabled and **My needs** open in voice mode. Watch **State** move from speaking to listening. Say **हा** during the intended item. At read-back, repeat the cue and wait. Tap **Yes — Correct** and check History. Reopen the inspector and use **Export logs** to inspect the latest run.

<details>
<summary>Inspect the screen and interpret the numbers</summary>

<img src="showcase/04-judge-inspector-en.png" width="260" alt="Voice inspector during scan.speaking with the mic preset, signal levels and classifier fields">

| Signal | How to interpret it |
| --- | --- |
| Live state | [Communicate](../src/ui/screens/Communicate.tsx) supplies the current scan state, effective mic preset and lockout reason to [JudgeInspector](../src/ui/components/JudgeInspector.tsx). Compare level, floor, threshold and detector events with the latest filter verdict. A verdict alone cannot confirm a choice. |
| Model status | The inspector exposes `data-yamnet-status`. **Top classes** shows scores when available or **Unavailable** on failure. A dash alone does not establish readiness. |
| Detector frames | [useVocalSwitch](../src/hooks/useVocalSwitch.ts) times burst processing. [CascadeLatency](../src/audio/input/cascadeGate.ts) retains up to 80 timings. The screen omits this sample count and can show zero before the first sample. |
| Completed sessions | [Trace statistics](../src/domain/traceStats.ts) use confirmed runs only, including retries. Read median and p95 in milliseconds alongside the completed count. No completions gives a dash. Pauses, stops, errors and timeouts fall under incomplete. Timeouts also have a separate count. |
| Export | The [runner](../src/hooks/useFlowRunner.ts) folds states into [run summaries](../src/domain/runTrace.ts). [Storage](../src/storage/traces.ts) keeps up to 30. Check `nivad-traces.json` for outcome, elapsed time, retries and ignored confirmation sounds. Use outcome to distinguish pauses from errors. The export omits raw audio and a full event timeline. |

**Tests** · [Preset and lockout](../src/ui/screens/Communicate.hall.test.tsx) · [Caregiver confirmation](../tests/e2e/mic-haha.spec.ts) · [Run boundaries](../src/domain/runTrace.test.ts) · [Percentile denominators](../src/domain/traceStats.test.ts) · [Export](../src/storage/traces.test.ts)

</details>

## Reproduce the build and browser checks

Use Node.js, npm and Chrome. Start from the repository root with port 4173 free. The browser suite builds and starts its own preview. It can regenerate tracked screenshots under `docs/screenshots/`, so use a clean checkout when comparing changes.

```sh
npm ci
npm test
node scripts/contrast-check.mjs
npm run test:e2e:safe
VITE_BASE=/nivad/ npm run build
node scripts/check-pages-offline.mjs
```

### What to inspect on e16d7c4

- **First install.** The [build check](../scripts/check-dist-invariants.mjs) counts 174 unique precache entries. Look for 70 Marathi MP3s, 24 WebP illustrations, [Radio SVG](../public/images/radio.svg), [rest illustration](../public/images/aaba-rest.png), YAMNet and audio WASM. Confirm `portraits=0` and `remote_fonts_cdn_icons=0`.
- **Offline reopen.** The [Pages check](../scripts/check-pages-offline.mjs) runs locally under `/nivad/`. It checks all 174 URLs in Cache Storage, disables the ordinary HTTP cache for reload, then opens five offline URL variants in new tabs. On a phone, look for **Ready offline** in the Home footer before disconnecting. A normal reload should still play a Marathi prompt.
- **Microphone startup.** Leave the browser permission prompt open before allowing access. Check that the scan waits for input to be ready. Deny access on a separate run and try **Use touch**. See [mic startup](../src/hooks/useVocalSwitch.test.tsx) and [permission denial](../tests/e2e/mic-denied.spec.ts).
- **Noise recovery.** During lockout, switch to **Continue with partner**. Check that the microphone stops and that the caregiver can advance choices. See [room noise tests](../src/ui/screens/Communicate.hall.test.tsx).
- **Display and audio.** Switch between Marathi and English. The labels change and the recorded prompts stay in Marathi. Check [language switching](../tests/e2e/lang.spec.ts), [Radio artwork](../src/ui/components/CategoryArt.test.tsx) and [small-screen accessibility](../tests/e2e/a11y.spec.ts).

The README screenshots illustrate the interface. The listening, confirmation, story and History captures used a simulated microphone in Chrome. The home session is described separately.
