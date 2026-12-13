<h1 align="center">
  <img src="public/logo.svg" alt="" width="108" height="96"><br>
  Nivad (निवड)
</h1>

**Nivad lets an elder choose from spoken Marathi options with one sound. A caregiver confirms the choice. It works offline after setup.**

**[Live App](https://dhruv-patil-1020.github.io/nivad/)** · **[35s offline home test](#a-handkerchief-in-35-seconds)** · **[Validation & Test Log](docs/MENTOR_PROOF.md)**

<p align="center">
  <img src="https://img.shields.io/badge/PWA-Offline--First-2F6F4E?style=flat-square" alt="Offline-First PWA">
  <img src="https://img.shields.io/badge/Cloud_APIs-Zero_at_Runtime-1F2937?style=flat-square" alt="Zero Cloud APIs at Runtime">
  <img src="https://img.shields.io/badge/Unit_Tests-374_Passing-2F6F4E?style=flat-square" alt="374 Unit Tests Passing">
  <img src="https://img.shields.io/badge/E2E_Tests-92_Passing-2F6F4E?style=flat-square" alt="92 E2E Tests Passing">
  <img src="https://img.shields.io/badge/Scope-Communication_Aid_%C2%B7_Not_Therapy-9A6B2F?style=flat-square" alt="Communication Aid, Not Therapy">
</p>

[Try it offline](#try-it-offline) · [Problem & evidence](#problem-and-evidence) · [Competition & adoption](#competition-and-adoption) · [Engineering](#engineering) · [Test results](#verification) · [Risks & fallbacks](#limits-and-privacy)

## Try it offline

> **Test Offline in 60 Seconds** (after the initial download)
>
> 1. **Set up online.** Open the [app](https://dhruv-patil-1020.github.io/nivad/), choose **English** for these labels and wait for **Ready offline** at the bottom of Home. Prompts stay in Marathi.
> 2. **Disconnect and signal.** Enable airplane mode, turn Wi-Fi off and reload normally. Tap **Voice ('Ha') → My needs**, allow the mic and say **हा** (ha) near the phone when **Signal now** appears for the desired item.
> 3. **Check the read-back.** Repeat **हा**. The choice should stay pending. Once the caregiver checks intent and taps **Yes — Correct**, open **Done → History** to verify one new confirmation.

**Without a mic or model**, choose **Partner assisted → Start with Partner**. Tap **Next** to hear each option and **Select this** when the person signals.

## Problem and evidence

**How can Aaba ask for a handkerchief?** Our grandfather can make a sound like **हा**. His family still has to guess whether he wants water, his spectacles or a handkerchief. Each wrong guess delays the request.

Tap **Start with Voice** to hear the full list. Aaba can signal once for **माझ्या गरजा** (My needs), then again for **रुमाल** (handkerchief). We designed this for Marathi-speaking elders who can follow spoken choices and give a repeatable cue, with a caregiver present to check intent.

## A handkerchief in 35 seconds

**A different elder completed one request offline at home.** He kept speaking after his choice. Nivad waited for the caregiver. This recording tells us neither how often the system makes mistakes nor how much time it saves.

https://github.com/user-attachments/assets/6dea0174-83d5-4943-9660-72ba802efd16

| Time | What happened |
| --- | --- |
| 0–16 s | The scan passed four categories without opening any of them. |
| ~20 s | A soft cue opened **माझ्या गरजा** (My needs). |
| 22.1 s | The next cue proposed **रुमाल** (handkerchief). |
| 24–31 s | The phone read the choice back. Continued speech did not confirm it. |
| ~32 s | The caregiver tapped **हो** (Yes). The phone showed the recorded choice. |

### Starting in Maharashtra

- **Who could use it?** We propose asking local rehab teams for referrals. Count distinct Marathi-speaking households where an elder with limited speech can signal reliably on the family phone in their room and a caregiver can confirm. The eligible population is unknown.
- **National context only.** India had about **1.25 million new strokes in 2021**, roughly 10% of the global total ([GBD 2021, The Lancet Neurology, table 1](https://pmc.ncbi.nlm.nih.gov/articles/pmid/39304265/)). India’s population aged 60+ was **149 million in 2022**, projected to reach **347 million in 2050** ([UNFPA and IIPS, India Ageing Report 2023, PDF p. 20](https://india.unfpa.org/sites/default/files/pub-pdf/20230926_india_ageing_report_2023_web_version_.pdf#page=20)). Neither figure measures demand for Nivad.
- **Proposed 20-household pilot.** Record baseline request frequency and caregiver time. Compare matched requests with each family’s usual guessing, track missed cues and unintended proposals across rooms, and check repeat use at 30 days.

## Competition and adoption

| Current option | When Nivad may help |
| --- | --- |
| Caregiver guessing or picture boards | Familiar routines may already work. If guessing takes repeated attempts or pointing is difficult, a spoken list lets the elder signal when the right option comes up. |
| Voice commands | A command needs recognizable words. Nivad uses the timing of a sound, so the elder need not pronounce the item. |
| Avaz AAC | Avaz already supports [external switches](https://avazapp.freshdesk.com/support/solutions/articles/1000172724-how-do-i-use-external-switches-with-avaz-) and [offline use after setup](https://avazapp.freshdesk.com/support/solutions/articles/1000172716-do-i-need-an-internet-connection-to-run-avaz-). Nivad offers a narrower Marathi workflow using the phone mic without an extra switch. A caregiver still has to confirm. |

**Why families might keep using it.** Families can record familiar phrases and see why past choices come first at a given time of day. Trusted referrals could help families assess fit. We’ve had [six outreach conversations](#early-clinician--rehab-outreach). We have no contracted partners or head-to-head results.

**Hypothetical expansion, separate from the pilot.** Five partners × four referrals per month × six months would yield **120 referrals**. If half complete a first confirmed task, **60 activate**. If half of those use it again at the 30-day follow-up, **30 return**. All rates and volumes are assumptions.

## Communication Experience

The listening, confirmation, story and History screenshots use a simulated microphone in Chrome. The [home recording](#a-handkerchief-in-35-seconds) is separate.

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
    <td width="50%">With permission, record a family question such as “चहा घेऊया का?” (Shall we have tea?). It stays on the device until removed.</td>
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

### What we built vs. on-device YAMNet

**Nivad controls which option a cue can propose.** The third-party model labels sounds. It cannot transcribe Marathi, infer intent or confirm a request.

| Stage | What runs on the phone |
| --- | --- |
| Nivad · play and listen | The [player](src/audio/output/player.ts) speaks a Marathi option. [Input stays disarmed](src/hooks/useVocalSwitch.ts) during playback and for 400 ms afterward. The [detector](src/audio/input/detector.ts) isolates a burst against the room noise. |
| Third-party · classify | With the filter enabled, MediaPipe WASM runs [YAMNet](src/audio/input/yamnetClassifier.ts) on local 16 kHz audio. It returns sound labels such as Speech or Music. |
| Nivad · check the cue | For Music, our [filter](src/audio/input/cascadeGate.ts) checks for a steady vowel or competing vocal class. The [input gate](src/domain/flow/vocalGate.ts) rejects duplicate events and results from the wrong session, mic, window or option. |
| Nivad · propose and confirm | Our [deterministic state machine](src/domain/flow/machine.ts) triggers read-back of the proposed choice. It accepts `CONFIRM_YES` only in the confirm state from the caregiver. Only confirmed choices affect [time-of-day ranking](src/domain/ranking.ts). |
| Nivad · save and recover | [IndexedDB](src/storage/db.ts) stores family recordings and selections locally. A [service worker](vite.config.ts) caches the app, audio and model. An [online retry](src/audio/clips.ts) can repair the cached audio index without clearing family data. Scans use no cloud APIs. |

The UI supports English and Marathi. All 70 bundled clips are in Marathi. Another language could reuse the scan logic but would need local wording, consented recordings and usability tests with families.

[Inspect a live decision, test noise recovery or reproduce the offline checks](docs/MENTOR_PROOF.md)

## Verification

Tested locally at [`e16d7c4`](https://github.com/Dhruv-Patil-1020/nivad/commit/e16d7c4a048d7e577f70370876360bdafd3e21cd) with Chrome for browser checks. Changes through `20e381d` covered documentation and screenshots only.

**Reliability across people, phones and rooms remains unmeasured.** The [audio test log](docs/AUDIO_TEST_LOG.md) separates simulated input and recorded replays from live bedside trials.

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

For the production offline check, run these commands after `npm ci` with Chrome installed. The script starts its own local preview under `/nivad/`, checks the cache and reopens the app offline.

```sh
VITE_BASE=/nivad/ npm run build
node scripts/check-pages-offline.mjs
```

## Limits and privacy

**Keep a caregiver present.** Nivad supports everyday communication. It cannot provide therapy, diagnosis or emergency assistance.

| Risk or unknown | Fallback or next check |
| --- | --- |
| Nearby speech or missed cues | **Quiet room** adapts to background noise and can pause in sustained noise. **Close mic** requires a stronger cue and may miss a soft voice. Switch to **Partner assisted** if either preset is unreliable. |
| Misread intent | Check the read-back with the elder. Reject an incorrect choice or tap **Not sure**. Further speech cannot confirm it. |
| Audio dropout or incomplete cache | Restart for a mic dropout. [Mic startup](src/audio/input/micStream.ts) waits up to 400 ms for cleanup. A damaged audio index needs a retry online against a corrected source. |
| Family privacy | Get explicit permission before recording and separate consent for research use. Clearing site data can erase local recordings and selections. Protect or delete unencrypted backups, which can include audio and photos but omit selection history. |
| Bundled synthetic voice | **Speaker consent and output distribution rights remain unresolved.** Before wider release, clarify both or replace the clips with consented, licensed recordings. [Voice source](ATTRIBUTION.md) · [Risk R7](docs/RISK_REGISTER.md) |
| Operating cost | Runtime cloud inference costs **₹0**. Support and distribution still cost money. Grants, institutional sponsorship and optional clinic customization are untested possibilities. Willingness to pay is unknown. |
