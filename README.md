<div align="center">

<h1 align="center">
  <img src="public/logo.svg" alt="" width="108" height="96"><br>
  Nivad (निवड)
</h1>

**Nivad reads Marathi choices aloud. A person with limited speech can signal a choice with one sound, and a caregiver confirms it.**

**[Live App](https://dhruv-patil-1020.github.io/nivad/)** · **[Pitch Deck](deck/Nivad-Finale-Deck.pdf)** · **[35s offline home test](#a-handkerchief-in-35-seconds)** · **[Validation & Test Log](docs/MENTOR_PROOF.md)**

<p align="center">
  <img src="https://img.shields.io/badge/PWA-Offline--First-2F6F4E?style=flat-square" alt="Offline-First PWA">
  <img src="https://img.shields.io/badge/Cloud_APIs-Zero_at_Runtime-1F2937?style=flat-square" alt="Zero Cloud APIs at Runtime">
  <img src="https://img.shields.io/badge/Scope-Communication_Aid_%C2%B7_Not_Therapy-9A6B2F?style=flat-square" alt="Communication Aid, Not Therapy">
</p>

[Try it offline](#try-it-offline) · [Why Nivad](#problem-and-evidence) · [Run locally](#run-locally) · [Engineering](#engineering) · [Tests](#verification) · [Limits and privacy](#limits-and-privacy) · [Field testing](#field-testing-and-practitioner-input)

</div>

## Try it offline

> **Test Offline in 60 Seconds** · Allow extra time for the first download.
>
> 1. **Set up online.** Open the [app](https://dhruv-patil-1020.github.io/nivad/), select **English** and wait for **Ready offline** at the bottom of Home. Prompts stay in Marathi.
> 2. **Disconnect and signal.** Enable airplane mode, turn Wi-Fi off and reload normally. Select **Voice ('Ha') → My needs** and allow microphone access. Say **हा** (ha) when **Signal now** appears for the item you want.
> 3. **Check the read-back.** Repeat **हा**. The choice should stay pending. Once the caregiver checks intent and taps **Yes — Correct**, open **Done → History** to verify one new confirmation.

**Mic unavailable?** Choose **Partner assisted → Start with Partner**. Tap **Next** to hear each option and **Select this** when the person signals. This mode works without a microphone or model.

## Problem and evidence

Our grandfather Aaba can make a sound like **हा**. His family still has to guess whether he wants water, spectacles or a handkerchief. Each wrong guess delays the request.

Tap **Start with Voice** to hear the categories. Aaba can signal when he hears **माझ्या गरजा** (My needs), then again for **रुमाल** (handkerchief). The timing of the cue tells Nivad which option to read back. Only the caregiver can confirm it.

## A handkerchief in 35 seconds

A second elder tried Nivad offline at home. **He kept speaking during read-back. The choice stayed pending until the caregiver tapped हो (Yes).** This recording documents one completed request.

https://github.com/user-attachments/assets/6dea0174-83d5-4943-9660-72ba802efd16

| Time | What happened |
| --- | --- |
| 0–16 s | The scan passed four categories without opening any of them. |
| ~20 s | A soft cue opened **माझ्या गरजा** (My needs). |
| 22.1 s | The next cue proposed **रुमाल** (handkerchief). |
| 24–31 s | The phone read the choice back. Continued speech did not confirm it. |
| ~32 s | The caregiver tapped **हो** (Yes). The phone showed the recorded choice. |

## Engineering

Nivad is a React and TypeScript progressive web app built with Vite. It runs on the phone after the first download. The interface supports English and Marathi. All 70 bundled spoken prompts are in Marathi.

### Run locally

We recommend Node.js 26 and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite. The model, WebAssembly files and Marathi prompts are in the repository. No API key or backend is required.

**Check the production build offline.** The [service worker](src/main.tsx) registers only in production. With Chrome installed, run the following in a second terminal from the repository root.

```sh
VITE_BASE=/nivad/ npm run build
node scripts/check-pages-offline.mjs
```

The script serves the build under `/nivad/`, checks the initial cache, then disconnects the browser and reopens the app through five URL variants.

### What we built vs. on-device YAMNet

**YAMNet labels sounds. Nivad decides whether a sound belongs to the current option.** The app does not transcribe words or infer intent.

| Stage | Implementation |
| --- | --- |
| 1. Play a choice | Our [player](src/audio/output/player.ts) plays a clip. The [mic hook](src/hooks/useVocalSwitch.ts) ignores input during playback and for 400 ms afterward to avoid selecting the prompt itself. |
| 2. Detect a cue | Our [detector](src/audio/input/detector.ts) separates short bursts from sustained noise. With filtering enabled, MediaPipe runs the third-party [YAMNet model](src/audio/input/yamnetClassifier.ts) locally on 16 kHz audio using WebAssembly. |
| 3. Match the option | For a Music label, our [filter](src/audio/input/cascadeGate.ts) checks for a steady vowel or competing vocal class. The [input gate](src/domain/flow/vocalGate.ts) rejects duplicates and results from another session, mic, listening window or option. |
| 4. Check intent | Our [state machine](src/domain/flow/machine.ts) requests read-back. It accepts `CONFIRM_YES` only from the caregiver in the `confirm` state. Only confirmed choices affect [time-of-day ranking](src/domain/ranking.ts). |
| 5. Save locally | [IndexedDB](src/storage/db.ts) holds family recordings and selections. The [service worker](vite.config.ts) caches the app, clips and model. An [online retry](src/audio/clips.ts) can repair the audio index without clearing family data. |

**Trace a cue.** Enable **Settings → Voice inspector**, start a voice scan and watch the state change from speaking to listening. Compare the microphone level with the classifier verdict. [Inspect a run and interpret the logs](docs/MENTOR_PROOF.md#judgeinspector).

## Verification

<p align="center">
  <img src="https://img.shields.io/badge/Unit_Tests-374_Passing-2F6F4E?style=flat-square" alt="374 Unit Tests Passing">
  <img src="https://img.shields.io/badge/E2E_Tests-92_Passing-2F6F4E?style=flat-square" alt="92 E2E Tests Passing">
</p>

Recorded at [`e16d7c4`](https://github.com/Dhruv-Patil-1020/nivad/commit/e16d7c4a048d7e577f70370876360bdafd3e21cd) using Chrome for browser checks. Changes through `20e381d` covered documentation and screenshots only.

| Check | Result |
| --- | --- |
| `npm test` | **374 passed** across **75 files** |
| `npm run test:e2e:safe` | **92 passed**, 0 failed, 0 skipped |
| [Production build](scripts/check-dist-invariants.mjs) | **174 precache entries** including 70 Marathi MP3s, 24 WebP illustrations, local Radio SVG and `aaba-rest.png`. `portraits=0`. |
| [Local Pages build, offline](scripts/check-pages-offline.mjs) | **174/174** URLs cached on first install, **5/5** offline reopen paths passed |
| [Contrast check](scripts/contrast-check.mjs) | **30/30** color pairs passed |

[Reproduce the checks](docs/MENTOR_PROOF.md#reproduce-the-build-and-browser-checks) · [Audio test log](docs/AUDIO_TEST_LOG.md) · [Single-room audio replay](docs/eval/real-room-20261209.md)

The browser tests use simulated microphone input. In one offline replay, YAMNet classified part of a cough as speech. A sound can pass the filter and still be the wrong cue. We have no accuracy rate across households, phones or rooms.

## Communication Experience

<table>
  <tr><th>Choose a mode</th><th>Signal after a prompt</th><th>Confirm together</th></tr>
  <tr>
    <td width="33%" align="center"><img width="220" src="docs/showcase/01-home-bottom-en.png" alt="Home with Partner assisted and Voice modes above everyday categories"></td>
    <td width="33%" align="center"><img width="220" src="docs/showcase/listening-en.png" alt="Walking stick with a Signal now prompt and Spectacles coming next"></td>
    <td width="33%" align="center"><img width="220" src="docs/showcase/confirm-en.png" alt="Walking stick read-back with Yes, No and Not sure buttons"></td>
  </tr>
</table>

The listening, confirmation, story and History screenshots use a simulated microphone in Chrome. See the [home recording](#a-handkerchief-in-35-seconds) for a real interaction.

## Real-World Use

- **Quiet pause** stops the category scan after two silent passes by default. A caregiver can restart or stop.
- **Today’s Story** lets a family record a familiar question with permission, such as “चहा घेऊया का?” (Shall we have tea?).
- **History → Why first?** shows how previous confirmations at this time of day affect the order of choices.

<details>
<summary>See the pause, recording and history screens</summary>

<table>
  <tr><th>Quiet pause</th><th>Today’s Story</th><th>History</th></tr>
  <tr>
    <td width="33%" align="center"><img width="220" src="docs/showcase/02-pause-all-quiet-en.png" alt="All quiet screen with Restart and Stop controls"></td>
    <td width="33%" align="center"><img width="220" src="docs/showcase/story-en.png" alt="A saved Marathi story card with recording and preview controls"></td>
    <td width="33%" align="center"><img width="220" src="docs/showcase/05-history-en.png" alt="One confirmed walking-stick choice and its time-of-day ranking"></td>
  </tr>
</table>

</details>

## Limits and privacy

**Keep a caregiver present.** Nivad supports everyday communication. It cannot provide therapy, diagnosis or emergency assistance.

| Risk or unknown | Fallback or next check |
| --- | --- |
| Nearby speech or missed cues | **Quiet room** adapts to background noise and can pause in sustained noise. **Close mic** requires a stronger cue and may miss a soft voice. Switch to **Partner assisted** if either preset is unreliable. |
| Misread intent | Check the read-back with the elder. Reject an incorrect choice or tap **Not sure**. Further speech cannot confirm it. |
| Audio dropout or incomplete cache | Restart for a mic dropout. [Mic startup](src/audio/input/micStream.ts) waits up to 400 ms for cleanup. A damaged audio index needs a retry online against a corrected source. |
| Family privacy | Get explicit permission before recording and separate consent for research use. Clearing site data can erase local recordings and selections. Protect or delete unencrypted backups, which can include audio and photos but omit selection history. |
| Bundled synthetic voice | **Speaker consent and output distribution rights remain unresolved.** Before wider release, clarify both or replace the clips with consented, licensed recordings. [Voice source](ATTRIBUTION.md) · [Risk R7](docs/RISK_REGISTER.md) |
| Operating cost | Runtime cloud inference costs **₹0**. We have yet to measure support and distribution costs per household. |

## Field testing and practitioner input

**Dr. Sonal Chitnis** advised us on everyday choices, pacing, the two-cycle pause and caregiver confirmation.

**Dr. Lokesh Nehete** independently reviewed the live app. His comments reflect his clinical perspective. We haven’t measured changes in frustration, caregiver stress or request time.

[Alternatives and proposed pilot](#competition-and-adoption) · [Clinician and rehab outreach](#early-clinician--rehab-outreach)

<details>
<summary>▶ Watch Dr. Nehete’s video feedback (1:02)</summary>

https://github.com/user-attachments/assets/14b6917f-dfc6-48f6-a875-ad6ac17c9eb8

</details>

<details>
<summary>Read Dr. Nehete’s original Marathi review and English translation</summary>

**Written feedback · Marathi · verbatim**

> "बोलण्यास अडचण असलेल्या (Slurred Speech) रुग्णांसाठी हे ॲप खरोखरच वरदान ठरेल. अनेकदा रुग्णांना नेमके काय हवे आहे, त्रास होत आहे की मदतीची गरज आहे, हे स्पष्टपणे सांगता येत नाही; अशा वेळी हे ॲप रुग्ण आणि त्यांची काळजी घेणारे (Attendant) यांच्यातील संवादाचा उत्तम दुवा बनते. या ॲपचा वापर करणे अत्यंत सोपे असून, रुग्ण अगदी सहजपणे आपल्या गरजा समोरच्या व्यक्तीपर्यंत पोहोचवू शकतात. यामुळे रुग्णांची चिडचिड कमी होते आणि त्यांना मानसिक आधारही मिळतो. रुग्ण आणि नातेवाईक दोघांचाही ताण हलका करणारे हे एक अत्यंत उपयुक्त आणि स्तुत्य ॲप आहे. नक्कीच वापरून पहावे!"

**English translation**

> “This app could be a real blessing for patients with slurred speech. Often, patients cannot clearly explain exactly what they want, whether they are in discomfort or whether they need help. At such times, this app serves as an excellent bridge between patients and their caregivers. It is very easy to use, and patients can readily convey their needs to the person with them. This reduces frustration and gives them emotional support. It is a very useful and commendable app that eases the strain on both patients and their families. Do give it a try!”

</details>

## Competition and adoption

Familiar gestures, picture boards or a caregiver’s questions may already work well. Nivad is designed for someone who can follow spoken Marathi options and signal reliably but struggles to point or speak a command. It uses the phone mic without an extra switch and requires a caregiver to check intent.

Avaz already supports [external switches](https://avazapp.freshdesk.com/support/solutions/articles/1000172724-how-do-i-use-external-switches-with-avaz-) and [offline use after setup](https://avazapp.freshdesk.com/support/solutions/articles/1000172716-do-i-need-an-internet-connection-to-run-avaz-). We have no head-to-head results. Families can try Nivad with their own recordings and see how confirmed choices change the scan order.

### Starting in Maharashtra

We propose a **20-household pilot** through local rehab referrals. First check the cue on each family’s phone in their own room and confirm a caregiver can help. Measure baseline request frequency and caregiver time, compare matched requests with usual guessing, track missed and unintended cues, and check repeat use at 30 days.

<details>
<summary>National context and sources</summary>

India had about **1.25 million new strokes in 2021**, roughly 10% of the global total ([GBD 2021, The Lancet Neurology, table 1](https://pmc.ncbi.nlm.nih.gov/articles/pmid/39304265/)). India’s population aged 60+ was **149 million in 2022**, projected to reach **347 million in 2050** ([UNFPA and IIPS, India Ageing Report 2023, PDF p. 20](https://india.unfpa.org/sites/default/files/pub-pdf/20230926_india_ageing_report_2023_web_version_.pdf#page=20)). Neither figure measures demand for Nivad. The number of eligible households in Maharashtra is unknown.

</details>

## Early Clinician & Rehab Outreach

As of 12 December 2026, we had six conversations with clinicians, rehab teams and caregiver contacts. No partnership or clinical outcome has been established.

<details>
<summary>View outreach status as of 12 December 2026</summary>

| Professional / Organization | Relevant Expertise | Outreach Status |
| --- | --- | --- |
| **Neurova Health** · Chennai, India-wide | Online neurorehabilitation with RCI-registered speech-language pathologists supporting post-stroke aphasia and caregivers. | Expressed interest in Nivad and willingness to explore working together. |
| **RL (Rajamma Lions) Neuro Rehab Centre** · Bengaluru | Speech, language and swallowing care for adults and seniors with stroke, aphasia, Parkinson’s or brain injury. | Responded positively. Its speech-language team is reviewing the demo. |
| **Association contact, MISHA** · Maharashtra | Maharashtra branch of the Indian Speech and Hearing Association. | Praised the work, expressed interest in continuing and plans a call the week of 14 December 2026. |
| **Speech-language pathologist, Vaikhari** · Pune | ASHA-certified clinician working with augmentative and alternative communication (AAC) and Marathi speech resources. | Agreed to connect in January 2027 to discuss practical fit using real cases. |
| **Founder and speech-language pathologist, SaySure** · Indore | Adult stroke and aphasia care. Volunteers with Aphasia Stroke India. | Found the demo interesting and expressed interest in testing the prototype. |
| **Caregiver support contact, Alzheimer's Support Group Pune** | Caregiver and elder support, outside direct post-stroke speech rehabilitation. | Saw promise for people with language difficulties in an early review and referred us to Deenanath Mangeshkar Hospital, Pune. |

</details>

## License and attribution

The source code uses the [MIT License](LICENSE). See [third-party attribution](ATTRIBUTION.md) and the [open voice rights issue](docs/RISK_REGISTER.md) before distributing the bundled audio.
