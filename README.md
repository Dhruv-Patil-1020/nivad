<h1 align="center">Nivad (निवड)</h1>

<p align="center"><strong>Every voice app assumes fluent sentences. Nivad is built for an 85-year-old grandfather who can only say one sound: <code>"हा"</code>.</strong></p>

<p align="center">In Marathi, <em>Nivad</em> means <em>choice</em>. Nivad reads daily choices aloud offline using 70 core Marathi clips.<br>
Family members can record custom morning voice cards locally in seconds. His single <code>"हा"</code> picks a choice; a caregiver confirms it.</p>

<p align="center">
  <strong><a href="https://dhruv-patil-1020.github.io/nivad/">Live PWA</a></strong> ·
  <strong><a href="docs/MENTOR_PROOF.md">30-Sec Mentor Proof Cards</a></strong> ·
  <strong><a href="#-try-breaking-it-in-60-seconds">Try Breaking It (60s)</a></strong> ·
  <strong><a href="#-architecture--what-we-built">Architecture</a></strong>
</p>

<p align="center">
  <img alt="Offline-First PWA" src="https://img.shields.io/badge/Offline--First-PWA-17675c">
  <img alt="Zero Cloud APIs" src="https://img.shields.io/badge/Cloud_APIs-0-17675c">
  <img alt="Unit Tests: 367 Passing" src="https://img.shields.io/badge/Unit_Tests-367_Passing-246044">
  <img alt="E2E: 92 Passing" src="https://img.shields.io/badge/E2E-92_Passing-246044">
  <img alt="WCAG Contrast: 30/30" src="https://img.shields.io/badge/WCAG_Contrast-30%2F30-315578">
  <img alt="Communication Aid · Not Therapy" src="https://img.shields.io/badge/Communication_Aid-Not_Therapy-82381f">
</p>

## Uncut real-user offline proof

**35 seconds at home with a second elder.** Face blurred, no internet, soft and slurred vocal cues. The key moment is the last eleven seconds: he keeps speaking, but the app waits for a person to confirm.

<!-- DRAG AND DROP nivad-elder2-podium-16x9.mp4 HERE IN GITHUB WEB EDITOR -->

| Time | Observed Behavior |
| :--- | :--- |
| `00:00–00:16` | 4 categories skipped (`माझी माणसं`, `मला काय करायचंय`, `मला कसं वाटतंय`, `घरच्या गोष्टी`) — **0 false triggers** |
| `~00:19.7` | 1st soft vocal cue caught → opens **`माझ्या गरजा`** (*My needs*) hands-free |
| `~00:22.1` | 2nd vocal cue caught → halts immediately on **`रुमाल`** (*Handkerchief*) |
| `00:24–00:35` | Safe confirmation hold while elder continues speaking → caregiver confirms (`हो`) → `रुमाल · निवड नोंदवली` |

## 🧪 Try Breaking It in 60 Seconds

Pick a check for a one-minute demo. Allow extra time for the first download and full silent scans.

1. **Load once online.** Open the [live PWA](https://dhruv-patil-1020.github.io/nivad/). Let the service worker finish caching the UI, 70 Marathi MP3s, YAMNet model and MediaPipe WASM. Reload once online so the worker controls the page.
2. **Cut the connection.** Turn **Airplane Mode ON**, disable Wi-Fi and reload normally. Switch **मराठी ↔ English**. The page requests `notranslate` so browser translation doesn't replace the app's labels. Avoid a cache-bypassing hard refresh.
3. **Add a choice offline.** Tap **+ Today's story** on the bottom dock. Record a two-second morning message, stop, name it and save. Play it back, then open **Today's stories** in the next scan. The recording lives in IndexedDB (`db.todayCards`).
4. **Challenge the mic.** Enable **Settings → Voice inspector**, then **Voice ('Ha') → Start with Voice**. In `JudgeInspector`, try **Close mic** in a noisy hall. Clap or talk in the background; compare level, threshold and top classes. Say **हा** close to the phone during the desired category's listening window, then again for an item. Repeat it at read-back: only **हो — बरोबर** (*Yes — Correct*) should confirm.
5. **Say nothing.** Start a fresh category scan in a quiet room. After two complete silent cycles at default settings, look for **All quiet. Restart or stop?** No choice should appear in History.
6. **Interrupt a run.** Tap **Stop**, then immediately **Start with Voice**. Check that only one scan plays. Deny mic permission and tap **Use touch**. For a mic-free spoken scan, choose **Partner assisted** on Home; it is also offered during sustained noise.

## 🛠 Architecture — What We Built

```mermaid
flowchart LR
  audio["Offline Marathi audio<br/>70 MP3s + local family cards"] --> mute["Playback disarm<br/>Anti-echo"]
  mute --> listen["Listen window"] --> pcm["Web Audio PCM<br/>16 kHz"]
  pcm --> room["Room gate<br/>Quiet room: lockout<br/>Close mic: −16 dBFS + 12 dB SNR"]
  room --> filter["On-device YAMNet WASM<br/>+ sustained vocal gate"]
  filter --> fsm["Deterministic FSM"] --> human["Caregiver confirms<br/>हो"]
  human --> store["IndexedDB<br/>Time-of-day ranking"]
```

| Custom Team-Built Engineering | Open-Source / Browser Primitives | Runtime Cloud APIs |
| :--- | :--- | :--- |
| [Scan state machine](src/domain/flow/machine.ts) and [effect runner](src/hooks/useFlowRunner.ts) separate speaking, listening, read-back, confirmation and rest. | TypeScript, React | None |
| [Burst detection and room presets](src/audio/input/detector.ts), [settings](src/storage/settings.ts), [vocal gate](src/audio/input/cascadeGate.ts) and [classifier adapter](src/audio/input/yamnetClassifier.ts) distinguish short cues from sustained noise. | Web Audio API, MediaPipe Tasks Audio, YAMNet, WASM | None |
| [Player](src/audio/output/player.ts) events [disarm recognition](src/hooks/useVocalSwitch.ts). [Mic sessions](src/audio/input/micSession.ts), [stream teardown](src/audio/input/micStream.ts) and [PCM capture](src/audio/input/pcmCapture.ts) coordinate restart across devices. | MediaStream, AudioContext | None |
| [Ranking](src/domain/ranking.ts): `3 * inBucket + totalConfirmed + (within24h ? 1 : 0)`. [Local time buckets](src/domain/bucket.ts); ties use `defaultOrder`, then `Intl.Collator('mr')`. | JavaScript Date and Intl | None |
| The [family recorder](src/audio/recorder.ts) saves [story cards](src/storage/today.ts) in the [local database](src/storage/db.ts). [Backup](src/storage/backup.ts) restores five tables in one transaction, excluding selections and traces. | MediaRecorder, Dexie, IndexedDB, Blob | None |
| [Precache configuration](vite.config.ts) and [audio manifest repair](src/audio/clips.ts) recover a missing clip mapping on retry without wiping the cache. | Vite, Workbox, Cache Storage | None |
| [JudgeInspector](src/ui/components/JudgeInspector.tsx) exposes the live state, level, floor, threshold and classifier verdict. [Browser tests](tests/e2e) exercise the same flow. | React, Playwright | None |

**Zero cloud APIs.** A complete install needs no network calls for an offline scan. Initial downloads, update checks and repair of missing assets can contact the static host.

## Interface showcase

<table>
  <tr><th>Home</th><th>“All quiet” pause</th><th>JudgeInspector</th><th>Three-card History</th></tr>
  <tr>
    <td width="25%"><img src="docs/showcase/01-home-bottom-en.png" alt="Home with partner and voice modes, category tiles and bottom dock"></td>
    <td width="25%"><img src="docs/showcase/02-pause-all-quiet-en.png" alt="Resting elder illustration with Restart and Stop controls"></td>
    <td width="25%"><img src="docs/showcase/04-judge-inspector-en.png" alt="Inspector showing scan.speaking, mic preset and classifier fields"></td>
    <td width="25%"><img src="docs/showcase/05-history-en.png" alt="Today's selections, Why first and collapsed rejected outcomes"></td>
  </tr>
  <tr><td>Use voice or partner taps.</td><td>Rest after silence.</td><td>Inspect a decision.</td><td>See why an item leads.</td></tr>
</table>

## Verified engineering and test evidence

| Check | Result | What it covers |
| :--- | :--- | :--- |
| `npm test` | **73 files, 367 tests passed** | State transitions, speaker-echo disarm, teardown races, ranking and backup rollback. |
| `npm run test:e2e:safe` | **92 passed, 0 failed, 0 skipped** | Offline reload, synthetic हा through live YAMNet, melody rejection, no confirmation under babble, repeated cues, incomplete precache repair, denied mic and axe checks at 320×640. |
| `npm run build` + [dist checks](scripts/check-dist-invariants.mjs) | **70 MP3s**, `aaba-rest.png`, YAMNet and WASM precached | `portraits=0` · `remote_fonts_cdn_icons=0` |
| `node scripts/contrast-check.mjs` | **30/30** WCAG contrast pairs passed | Color pairs only, not a full accessibility audit. |

### Quick start

Use Node.js, npm and Google Chrome. Run the final line in a second terminal; Playwright starts its own production preview.

```sh
npm install
npm run dev
npm test && npm run test:e2e:safe
```

## Field testing and practitioner input

**Family and second-elder home testing.** We built Nivad around Aaba, our 85-year-old grandfather. The uncut offline session above documents one other elder's experience. The zero false triggers refer only to the four skipped categories in that recording.

**Dr. Sonal Chitnis · Clinical consultation.** Her guidance shaped session pacing, the two-cycle fatigue pause, explicit confirmation and the everyday choices a family would actually offer at home.

**Dr. Lokesh Nehete · Independent practitioner review of the live app.** This is early feedback, not a clinical trial. The benefits described are his assessment, not measured outcomes.

**[▶ Dr. Nehete’s video feedback (1:02)](docs/evidence/dr-lokesh-nehete-feedback.mp4)** · [Download original MP4 (12.4 MB)](https://raw.githubusercontent.com/Dhruv-Patil-1020/nivad/main/docs/evidence/dr-lokesh-nehete-feedback.mp4)

**Written feedback · Marathi · verbatim**

> "बोलण्यास अडचण असलेल्या (Slurred Speech) रुग्णांसाठी हे ॲप खरोखरच वरदान ठरेल. अनेकदा रुग्णांना नेमके काय हवे आहे, त्रास होत आहे की मदतीची गरज आहे, हे स्पष्टपणे सांगता येत नाही; अशा वेळी हे ॲप रुग्ण आणि त्यांची काळजी घेणारे (Attendant) यांच्यातील संवादाचा उत्तम दुवा बनते. या ॲपचा वापर करणे अत्यंत सोपे असून, रुग्ण अगदी सहजपणे आपल्या गरजा समोरच्या व्यक्तीपर्यंत पोहोचवू शकतात. यामुळे रुग्णांची चिडचिड कमी होते आणि त्यांना मानसिक आधारही मिळतो. रुग्ण आणि नातेवाईक दोघांचाही ताण हलका करणारे हे एक अत्यंत उपयुक्त आणि स्तुत्य ॲप आहे. नक्कीच वापरून पहावे!"

**English translation**

> “This app could be a real blessing for patients with slurred speech. Often, patients cannot clearly explain exactly what they want, whether they are in discomfort or whether they need help. At such times, this app serves as an excellent bridge between patients and their caregivers. It is very easy to use, and patients can readily convey their needs to the person with them. This reduces frustration and gives them emotional support. It is a very useful and commendable app that eases the strain on both patients and their families. Do give it a try!”

## Scope and known limitations

- **Home communication only.** Not speech therapy, clinical diagnosis or an emergency call bell. A caregiver must be present to confirm.
- **One cue, guided choices.** हा selects what the phone just offered. Nivad does not transcribe open-ended Marathi or infer intent from speech.
- **Room noise matters.** Quiet room defaults to soft bedroom voices and can lock out under loud chatter. Close mic requires a peak of at least **−16.0 dBFS** and **12 dB above the floor**. Move closer; a soft voice may be missed.
- **History is read-only.** No per-selection deletion or multi-day archive view. [Today's confirmed selections](src/ui/screens/History.tsx) are date-filtered; the collapsed **Rejected / unconfirmed** drawer is all-time. Today's stories do not expire at midnight. Edit or delete them manually.
- **Family privacy.** The three demo portraits stay local and [gitignored](.gitignore). Both `main` and the deployed `gh-pages` build exclude them (`portraits=0`). Exported backups can contain private recordings and photos and are not encrypted.
