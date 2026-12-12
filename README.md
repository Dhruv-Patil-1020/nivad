<h1 align="center">
  <img src="public/logo.svg" alt="" width="108" height="96"><br>
  Nivad (निवड)
</h1>

<p align="center">
  <img src="https://img.shields.io/badge/PWA-Offline--First-2F6F4E?style=flat-square" alt="Offline-First PWA">
  <img src="https://img.shields.io/badge/Cloud_APIs-Zero_at_Runtime-1F2937?style=flat-square" alt="Zero Cloud APIs at Runtime">
  <img src="https://img.shields.io/badge/Unit_Tests-374_Passing-2F6F4E?style=flat-square" alt="374 Unit Tests Passing">
  <img src="https://img.shields.io/badge/E2E_Tests-92_Passing-2F6F4E?style=flat-square" alt="92 E2E Tests Passing">
  <img src="https://img.shields.io/badge/Scope-Communication_Aid_%C2%B7_Not_Therapy-9A6B2F?style=flat-square" alt="Communication Aid, Not Therapy">
</p>

**Aaba, our 85-year-old grandfather, can say one sound, “हा” (ha). How can he ask for a handkerchief?**

Nivad reads choices aloud in Marathi. Aaba can signal once for **My needs**, then again for **handkerchief**. The phone reads his choice back. A family member checks with him and taps **Yes** to confirm.

*Nivad* means *choice*. All 70 Marathi clips work offline after the first download. Families can add their own recordings or guide the scan without a microphone.

**[Open the app](https://dhruv-patil-1020.github.io/nivad/)** · [Try it offline](#try-it-offline) · [Engineering](#engineering) · [Mentor proof cards](docs/MENTOR_PROOF.md) · [Test results](#verification)

## A handkerchief in 35 seconds

A second elder tried Nivad offline at home. **He kept speaking after his choice.** Nivad waited for the caregiver.



https://github.com/user-attachments/assets/6dea0174-83d5-4943-9660-72ba802efd16



| Time | What happened |
| --- | --- |
| 0–16 s | The scan passed four categories without opening any of them. |
| ~20 s | A soft cue opened **माझ्या गरजा** (My needs). |
| 22.1 s | The next cue proposed **रुमाल** (handkerchief). |
| 24–31 s | The phone read the choice back. Continued speech did not confirm it. |
| ~32 s | The caregiver tapped **हो** (Yes). The phone showed the recorded choice. |

## Try it offline

1. **Open the [app](https://dhruv-patil-1020.github.io/nivad/) online.** Select English if you prefer. The spoken prompts stay in Marathi. Wait for **Ready offline** at the bottom of Home.
2. **Turn on airplane mode**, switch off Wi-Fi and reload normally.
3. **Choose Voice ('Ha') → My needs** and allow microphone access. When **Signal now** appears for an item, say a short **हा** near the phone.
4. **Repeat the sound at read-back.** The choice should stay open. Tap **Yes — Correct**, then **Done → History** to see one confirmed choice.

For a mic-free demo, choose **Partner assisted**. Tap **Next** to hear each option and **Select this** when the person signals.

## Communication Experience

<table>
  <tr>
    <th>Home</th>
    <th>Auditory scanning</th>
  </tr>
  <tr>
    <td width="50%" align="center"><img width="250" src="docs/showcase/01-home-bottom-en.png" alt="Home with Partner assisted and Voice modes above everyday categories"></td>
    <td width="50%" align="center"><img width="250" src="docs/showcase/listening-en.png" alt="Walking stick with a Signal now prompt and Spectacles coming next"></td>
  </tr>
  <tr>
    <td>Choose how to signal.</td>
    <td>Listen for one item at a time.</td>
  </tr>
  <tr>
    <th>Explicit confirmation</th>
    <th>Quiet pause</th>
  </tr>
  <tr>
    <td width="50%" align="center"><img width="250" src="docs/showcase/confirm-en.png" alt="Walking stick read-back with Yes, No and Not sure buttons"></td>
    <td width="50%" align="center"><img width="250" src="docs/showcase/02-pause-all-quiet-en.png" alt="All quiet screen with Restart and Stop controls"></td>
  </tr>
  <tr>
    <td>Check the choice together.</td>
    <td>Rest after two silent category scans.</td>
  </tr>
</table>

## Real-World Use

<table>
  <tr><th>Today's Story</th><th>History</th></tr>
  <tr>
    <td align="center"><img width="250" src="docs/showcase/story-en.png" alt="A saved Marathi story card with recording and preview controls"></td>
    <td align="center"><img width="250" src="docs/showcase/05-history-en.png" alt="One confirmed walking-stick choice and its time-of-day ranking"></td>
  </tr>
  <tr>
    <td width="50%">Record a family question such as “चहा घेऊया का?” (Shall we have tea?). It stays on the device until removed.</td>
    <td width="50%">Open <strong>Why first?</strong> to see how confirmed choices at this time of day affect the next scan.</td>
  </tr>
</table>

## Field testing and practitioner input

The home session shows one completed request. We haven’t measured time or effort against guessing, gestures or communication boards.

**Dr. Sonal Chitnis** advised us on everyday choices, pacing, the two-cycle pause and caregiver confirmation.

**Dr. Lokesh Nehete** independently reviewed the live app. His comments describe his clinical perspective. We haven’t measured changes in frustration or caregiver stress.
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

## Early Clinician & Rehab Outreach

**12 December 2026** · We asked clinicians, rehab teams and caregiver groups where Nivad could help in daily life.

| Professional / Organization | Relevant Expertise | Outreach Status |
| --- | --- | --- |
| **Neurova Health** · Chennai, India-wide | Online neurorehabilitation with RCI-registered speech-language pathologists supporting post-stroke aphasia and caregivers. | Expressed interest in Nivad and willingness to explore working together. |
| **RL (Rajamma Lions) Neuro Rehab Centre** · Bengaluru | Speech, language and swallowing care for adults and seniors with stroke, aphasia, Parkinson’s or brain injury. | Responded positively. Its speech-language team is reviewing the demo. |
| **Association contact, MISHA** · Maharashtra | Maharashtra branch of the Indian Speech and Hearing Association. | Praised the work, expressed interest in continuing and plans a call the week of 14 December 2026. |
| **Speech-language pathologist, Vaikhari** · Pune | ASHA-certified clinician working with augmentative and alternative communication (AAC) and Marathi speech resources. | Agreed to connect in January 2027 to discuss practical fit using real cases. |
| **Founder and speech-language pathologist, SaySure** · Indore | Adult stroke and aphasia care. Volunteers with Aphasia Stroke India. | Found the demo interesting and expressed interest in testing the prototype. |
| **Caregiver support contact, Alzheimer's Support Group Pune** | Caregiver and elder support, outside direct post-stroke speech rehabilitation. | Saw promise for people with language difficulties in an early review and referred us to Deenanath Mangeshkar Hospital, Pune. |

Demo reviews and follow-ups are still underway. No formal partnership or clinical outcome has been established.

## Engineering

**How does one sound become a choice?** We built a [deterministic state machine](src/domain/flow/machine.ts) that ties each cue to one spoken option. [YAMNet](src/audio/input/yamnetClassifier.ts) classifies sounds locally through MediaPipe WASM. Our code decides when a sound can count.

| Step | What Nivad does |
| --- | --- |
| Speak | The [audio player](src/audio/output/player.ts) plays a Marathi clip. [Input stays disarmed](src/hooks/useVocalSwitch.ts) during playback and for 400 ms afterward. |
| Listen | The [detector](src/audio/input/detector.ts) can pause in sustained noise or require a strong near-field cue in Close mic mode. Our [vocal gate](src/audio/input/cascadeGate.ts) checks for a steady vowel when the model reports music. |
| Restart | [Mic startup](src/audio/input/micStream.ts) waits up to 400 ms for teardown. The [input gate](src/domain/flow/vocalGate.ts) rejects results from earlier sessions or listening windows. |
| Confirm | A caregiver taps Yes after read-back. Only confirmed choices affect [time-of-day ranking](src/domain/ranking.ts). |
| Remember | [IndexedDB](src/storage/db.ts) stores family recordings and selections locally. A [service worker](vite.config.ts) caches the app, audio and model. An [online retry](src/audio/clips.ts) can repair the cached audio index without clearing family data. Scans use no cloud APIs. |

[Inspect a live decision, test noise recovery or reproduce the offline checks](docs/MENTOR_PROOF.md)

## Verification

Tested locally at [`e16d7c4`](https://github.com/Dhruv-Patil-1020/nivad/commit/e16d7c4a048d7e577f70370876360bdafd3e21cd) with Chrome for browser checks.

| Check | Result |
| --- | --- |
| `npm test` | **374 passed** across **75 files** |
| `npm run test:e2e:safe` | **92 passed**, 0 failed, 0 skipped |
| [Production build](scripts/check-dist-invariants.mjs) | **174 precache entries** including 70 Marathi MP3s, 24 WebP illustrations, local Radio SVG and `aaba-rest.png`. `portraits=0`. |
| [Pages offline check](scripts/check-pages-offline.mjs) | **174/174** URLs cached on first install, **5/5** offline reopen paths passed |
| [Contrast check](scripts/contrast-check.mjs) | **30/30** color pairs passed |

### Run locally

With Node.js and npm installed, run the following from the repository root.

```sh
npm ci
npm run dev
```

## Limits and privacy

- **Keep a caregiver present.** Nivad supports everyday communication. It cannot provide therapy, diagnosis or emergency assistance.
- **Check each choice.** Nearby speech can trigger a selection and soft cues can be missed. Try **Close mic** or switch to **Partner assisted**. Nivad does not transcribe speech.
- **Protect family data.** Clearing site data can erase recordings. Exported backups may include private audio and photos, are unencrypted and exclude selection history.
