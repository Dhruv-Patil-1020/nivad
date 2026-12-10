# Deck text (final)

Text source for a deck. `deck/Nivad-pitch.pdf` is the 30 Nov deck and has not been rebuilt from this text. Counts from 29 Nov are kept only where the date is in the same cell.

- **Repository and live page:** `origin/main` is `3bae6be`. GitHub Pages is `c61e93a` (`deploy: main@3bae6be`). This working tree is not that Pages deploy. The live page is not claimed to match this text.
- **Video:** https://youtu.be/pQbZhefsIHA is the 30 Nov take and has not been re-recorded.

**Required sections**, as the slide tags show them:
1. Problem and solution (slides 2–4)
2. Who it is for — users and scale (slide 5)
3. Dependencies — voice tools, models, services, cost, risks and fallbacks (slides 6–7)
4. Launch plan — first users and growth (slide 8)

Population figures are copied from the cited sources. The 0.2–1.1 million range is the author's model, not a published count. 9.38 million and 8.8 million are context, not users.

## 1. Title

**निवड · Nivad — One familiar choice at a time.**

For an adult with preserved Marathi comprehension who cannot name what they want, Nivad walks through their own things in Marathi, and they choose with one sound or one tap. Nothing is spoken as a request until it is confirmed.

Working prototype · Track: Everyday access · Language: Marathi. The public repository and live page are listed in `README.md`. Footer: Nivad is a communication aid. It is not therapy, diagnosis or treatment.

## 2. Problem and solution — The guessing game

At a Marathi bedside, someone in the household wanted his walking stick. Spoken Marathi still made sense to him. He could not say the word. The people beside him guessed spectacles, then water, then everything else, and he grew frustrated.

**Who has this problem:**
- Adults with preserved Marathi comprehension who cannot name what they want. Many can still make a sound or a tap. A diagnosis is not required to use the prototype, and this deck does not claim one.
- The family members and hired attendants beside them, who guess one idea at a time.

**Why guessing fails:**
- The guesses come from the caregiver's head, in random order. The right item may never be offered.
- Picture-board apps expect the person to navigate pages, and most boards are generic, not his own things.

**What already works in care:**
- **Partner-assisted scanning.** The partner offers options one at a time, always including "something else", and reads the choice back (Burkhart).
- **Personal photos.** People with severe aphasia matched words to their own photos far more accurately than to generic photos or icons: 97% vs 54% vs 33% (McKelvey et al. 2010, n = 8).

Nivad turns that practice into a spoken, personal, Marathi routine on a phone. No medical details of any family member are used.

## 3. Problem and solution — How Nivad works

Five steps:
1. The caregiver taps **सगळं विचारा — सुरू करा**. Nivad asks **काय हवंय?**
2. Six categories are spoken one at a time: **तातडीचं**, **आज**, **काही ऐकलं का?**, **शरीर**, **गरजा**, **माणूस**. **दुसरं काही** is last on the page. It is not a stored category. **कठीण दिवस** offers four essentials instead.
3. His own things are offered, with family voice recordings. Pictures stay off until **फोटो दाखवा** is **मध्यम** or **मोठे** (`photosEnabled` defaults to false).
4. A short sound ("हा") or a tap marks a possible choice. Nivad reads it back: **काठी… बरोबर?**
5. The caregiver taps **हो**. That is the only confirmation. A second **हा** is ignored and counted. Silence does not confirm. The result sentence defaults to **आबांनी हे निवडलं** and can be edited.

Four screenshots from the live prototype: category, item, read-back/confirm, result.

**Safety layers:**
- **Sound:** the meter moves.
- **Possible response:** a burst of 120–1500 ms. On a continuous loud bed, a smooth 200–900 ms rise of at least 7 dB can also be a burst. Those TV-bed numbers were fit on one bedroom on 9 Dec 2026. They are not a claim about any other room.
- **Selection:** **हे?**, then read-back.
- **Confirmed:** only after the caregiver's **हो**. A second sound is counted and ignored. An 800 ms touch hold on **तातडीचं** rings the call bell. A long **हा** rings it only if the quiet-room voice hold is turned on. That switch defaults to off.

## 4. Problem and solution — What is built, and how it is verified

| Built and working | Evidence |
|---|---|
| Touch flow to a confirmed request | Local Playwright on this working tree. Docker was not run on this tree: the daemon was not running |
| A sound marks a possible choice; read-back | Fake-microphone browser tests |
| Family inventory: photo, Marathi label, family voice | Survives reload (IndexedDB) |
| 40 Marathi clips in this working tree; never an English voice | `verify-marathi-clips`: `files=40`. LIMMITS `mr_lim_M` consent is still open |
| Time-of-day ordering from confirmed choices | Ranking unit tests |
| Stop, reject, something else, keyboard | Browser tests |
| `docker compose up` with no keys and no `.env` | The compose file is in the tree. It was not run on 8 Dec 2026 because the daemon was not running. A clone of `origin/main` is `3bae6be`, which is not this working tree |

**Counts on this working tree (9 Dec 2026):**
- Unit tests: 249 passed (59 files). The 8 Dec run on the previous tree was 248.
- Playwright projects are listed in `playwright.config.ts`. `npx playwright test --list` reports 120 rows: 70 on the non-Docker projects and 50 on `docker` (the preview UI specs run again against the container). The earlier "66" was a full run on an older tree. 67.0 was a weighted score out of 100 for commit `e775078`, not a test total. This is not a human-accuracy rate.
- Meaningful lines: 13,995 (`node scripts/count-lines.mjs`, tests excluded). The 29 Nov figure of 5,798, and the 8 Dec figure of 13,862, describe those earlier trees. They are not this count.

An on-device YAMNet model runs in the browser from local files. No API key is used. No audio is sent to a server. Online `webkitSpeechRecognition` is not in this build. The 8 Dec 2026 single-household offline WAV benchmark is `docs/eval/real-room-20261208.md` (n = 1). It is not clinical validation.

## 5. Who it is for — users and scale

**The user and the operator:**
- **User:** an adult with preserved Marathi comprehension who cannot name what they want, and can still make a sound or a tap.
- **Operator:** the family caregiver or hired attendant beside them. In one Indian study, bedridden adults had about 3 caregivers each, and none of the hired helpers were trained (Chandigarh, n = 100).
- **First segment:** Marathi-speaking families in Maharashtra, reached through speech-language therapists and stroke-support groups. Not yet sized.

**Evidence (population figures):**
- 9.38 million people living after stroke in India (GBD 2021, sum of subtypes). Context, not users.
- Aphasia in 27.9% (Delhi) and 40.4% (Kolkata) of acute-stroke patients in Indian hospital series. Of those, 42–48% were expressive-type.
- 770,800 people with Parkinson's in India (GBD 2019).
- 15,311 registered audiologists and speech therapists, counted as one combined category (RCI 2023-24).

**Model, not a count:** about 0.2–1.1 million Indian adults understand speech but cannot reliably say what they want. The central guess is about 0.5 million. Method:
- **Stroke:** 9.38M × 10–20% with chronic aphasia × 20–45% expressive-type ≈ 0.19–0.84M.
- **Parkinson's:** 770,800 × 3.5–22% with severe or profound speech impairment ≈ 27k–170k.
- **ALS/MND:** ≈ 5k–20k.
- **Weakest input:** the chronic-aphasia share, because there is no Indian community study.
- **Excluded:** dementia (≈ 8.8M), because comprehension also declines.

## 6. Dependencies — voice tools, models, services, cost

| Piece | What it does | Where it runs | Cost |
|---|---|---|---|
| Web Audio level gate, then YAMNet | A burst of 120–1500 ms, or a 200–900 ms rise of at least 7 dB out of a sustained bed, then an on-device class check. Not speech recognition. Top class in cough, throat clearing, sneeze, snort, clapping, knock, tap, door, alarm, crowd, chatter, television, or music is dropped. Music is kept for a steady voiced tone, or when Singing or another vocal class is competitive (score at least 0.12 and at least 0.35× Music). Singing as the top class is kept. If the model file fails, voice selection closes and a Marathi line tells the caregiver to use touch | On the phone, from `/models/yamnet/`. The download URL is used only by `scripts/setup-yamnet-assets.mjs` | ₹0 billed |
| Personal MFCC | Optional check after five saved हा takes. On in settings, inert before that. Embeddings only | On the phone | ₹0 billed |
| Indic Tiny TTS Marathi, male `mr_lim_M` | 40 clips in this working tree, including four answer-backs. All six live category names have a bundled male clip. Weights CC BY 4.0. Code and Vocos MIT. LIMMITS speaker-release consent is not resolved and stays open until human-recorded native Marathi clips replace this voice. Native replacements are not installed. The lines added on 8 Dec 2026 were not part of the 30 Nov listen | Offline generator; the TTS model is not shipped | ₹0 billed |
| MediaRecorder | The family records each item's name, and four answer-backs, in their own voice | On the phone | ₹0 billed |
| Browser Marathi voice | Used only if no recording or clip exists, and only when `localService === true` and the language starts with `mr`. Otherwise a tone and a caption. Never `en-US` or `hi-IN` | On the phone, if a local Marathi voice exists | ₹0 billed |
| IndexedDB (Dexie) | Photos, recordings, history, settings, today cards, answer-backs, enrollment embeddings | On the phone | ₹0 billed |
| React, TypeScript, Vite, `@mediapipe/tasks-audio` 1.3.0 | The app and the YAMNet wrapper (Apache-2.0). The `.tflite` weights are a separate Apache-2.0 file | Static files | ₹0 billed |
| Docker (nginx) / GitHub Pages | Serves the static build on port 3000, or Pages `c61e93a` | The server holds no family data. Docker was not run on this tree: the daemon was not running | ₹0 billed |

What it does not use: API keys or `.env`, cloud speech recognition, accounts, or a backend. It does use one on-device model, YAMNet, loaded from the same origin.

Billed API cost per family: ₹0, on a phone the family already owns. Pages `c61e93a` is the current public deploy of `main` `3bae6be`. Caregiver time, household setup, and phone battery were not measured. A ₹0 API bill is not a ₹0 household.

Licences: app MIT; YAMNet model and the MediaPipe wrapper Apache-2.0 (separate artefacts); `mr_lim_M` acoustic weights CC BY 4.0 with the LIMMITS consent gap still open; fonts OFL-1.1; no GPL/AGPL runtime dependency (`ATTRIBUTION.md`, `docs/LICENCES.md`). The older Piper / OpenSLR-64 layer is the retired generator, not the shipped clips.

## 7. Dependencies — risks and fallbacks

| Risk | Fallback in the prototype |
|---|---|
| TV, talking or a cough looks like a choice | Sounds longer than 1.5 s count as noise. The mic is off while Nivad speaks or the browser voice speaks, plus 400 ms. YAMNet can drop a cough or television class when the model has loaded. A sound only marks a possible choice, and only the caregiver's **हो** confirms. The single-household replay did not drive cough accepts to zero |
| A real response is missed | Per-device calibration; adjustable listening time; touch mode; caregiver mode |
| Microphone blocked or missing | A clear Marathi message and one tap to **स्पर्श वापरा** |
| No Marathi voice on the phone | Family recording → committed clip → Marathi browser voice → silent tone. Never English |
| Comprehension assumed too quickly | Not a software fix: a speech-language therapist should guide use |

**Measured, and what each measurement is:**
- 29 Nov 2026 fake-microphone files (`docs/AUDIO_TEST_LOG.md`): a short burst can mark a possible choice. Silence gives no selection. The TV-babble file with noise suppression off gave 0 confirmations in that run. The row that says two bursts reached a result is historical. The shipped reducer does not confirm on a second sound.
- 8 Dec 2026 offline WAV replay of one bedroom (`docs/eval/real-room-20261208.md`, n = 1). Level + YAMNet. Not a live Chrome room, not clinical validation, not multi-household efficacy.

**Not yet measured:** the bedside rows (हा out of 20 at 1 m; TV on, 10 runs with no intended response), battery, cold load, and any test with a person who cannot speak. No clinical validation.

## 8. Launch plan — first users and growth

- **Now (December 2026).** Share the live link with 3–5 consenting caregiver households. Caregivers photograph their person's own things, record the names, and note time-to-item against guessing. This is not a clinical study.
- **Next (January–February 2027).** Ask a speech-language therapist to review the flow, the Marathi wording, and who it should not be used for. Then run a 10-family pilot through Pune rehabilitation and stroke-support channels. This is planned; none have been contacted yet.
- **Later.** Hindi and other language packs; a printable "how he says yes" card for new attendants; home-care agencies and hospital wards as distribution partners.

**Metrics:**
- Seconds to the right item, compared with guessing.
- Wrong selections and rejections per run.
- How often **दुसरं काही** is needed.
- Whether the Marathi audio is understood.
- Caregiver confidence and therapist feedback.

**How first users find it:** a link and a QR code on a bedside card. No app store, no account, free for families.

No partnership, endorsement or pilot is claimed.

## 9. Context — what exists already

| Product | Has | Lacks for this job |
|---|---|---|
| Avaz (India) | Marathi and Hindi, own photos, recorded voice | No built-in spoken funnel, no voice switch, English interface |
| Jellow Care (IIT Bombay) | English, Hindi, Marathi; preset sentences; one-touch yes/no | Fixed phrases the person starts; no family photo funnel |
| Ace Centre Echo | Spoken (auditory) scanning tree | No sound switch, no photos, iOS only, Marathi not stated |
| Voxetu | Microphone "breath" switch for yes | No spoken scanning, no photo inventory, Marathi not stated (vendor claims) |
| Ryan's Voice | Listens to the partner; suggested replies plus yes/no/help/wait | iOS; Indian languages not listed; no re-selection check |
| Vocable | Free, open source; answers spoken yes/no and either-or questions | Listening mode is English only |
| iOS Switch Control (sound) | Fixed mouth sounds as switches | System-wide, not a vocabulary; "हा" is not one of the sounds |

Each piece exists somewhere. We found no product that combines all of these:
- a caregiver-started spoken walk-through in Marathi;
- the person's own photographed things;
- a sound as the switch;
- a read-back confirmation.

We do not claim to be first. The products were checked on 27–28 Nov 2026 against each product's own page or store listing.

## 10. Honest status — what is not done yet

**Limits today:**
- No test with a person who cannot speak; no clinical validation.
- The bedside microphone protocol is not filled in. The default still waits for the caregiver's **हो**. The 8 Dec 2026 offline replay is one household's files, not that protocol.
- The Marathi voice in this tree is Indic Tiny TTS, male `mr_lim_M`, 40 clips. Pronunciation of the earlier set was listened to on 30 Nov 2026. LIMMITS speaker-release consent is not resolved and stays open until human-recorded native Marathi clips replace it. Native replacement clips are not installed. Piper speaker 3 is a backup outside the repo, not the shipped voice.
- Nineteen seed items. Sixteen have a committed picture, including a drawn doctor. मुलगा, सून and नातू stay icons until a family adds a photo on the phone. Pictures are hidden until a caregiver turns them on. The shawl file is not a seed item.
- Data lives in one phone's browser. Settings can save a JSON backup on that phone and bring it back. There is no sync. Safari can still evict IndexedDB. Import checks schema, size, photo and audio types, duplicate ids, and each settings field's type before it writes. `listenMs` must be a finite number from 2000 to 8000, `itemsPerPage` an integer from 1 to 8, and `cycles` an integer from 1 to 5. A backup that asks for voice confirmation, or that turns the old long-press flag off without the voice-hold switch, is normalised so only the caregiver's **हो** confirms and the voice call bell stays off. A file that fails the checks is refused and the stored rows stay.
- Sound detection is not speech recognition. On the 8 Dec 2026 single-household offline replay (`docs/eval/real-room-20261208.md`, n = 1), YAMNet reduced false accepts on one real cough file from 4 to 1, with no loss of beneficiary recall. The level gate emitted 0 bursts on the television files, so YAMNet was not invoked on those files. It still accepted one cough burst, and it accepted speech from both speakers. It does not know हा.

**Never claimed:**
- That it treats aphasia or improves recovery.
- That it knows what someone intends.
- That a detected sound is consent or a decision.
- That it replaces a speech-language therapist.

## 11. Close

**Communication shouldn't begin with guessing.** Nivad helps people communicate what they need, one familiar choice at a time.

- Code: the repository above. Run `docker compose up --build`, then open localhost:3000.
- Live: the link above.
- Prompts for this build were dictated with Wispr Flow.

## 12. Sources

See the claims table below. Every URL also appears on slide 12.

## Claims

| Claim | Source | Estimate? |
|---|---|---|
| Default mode `voice-caregiver-confirm`; listen time 3.5 s | `src/storage/settings.ts` | N |
| Bursts over 1500 ms are noise; a हा on a TV bed is a 200–900 ms onset at least 7 dB above that bed; 400 ms tail guard | `src/audio/input/detector.ts` | N |
| 102 unit tests, 68 browser tests, 0 serious/critical axe on the screens checked that day | Release run, 29 Nov 2026 ~17:30 IST. An earlier tree. Not the current counts | N for that date |
| 5,798 meaningful lines | `node scripts/count-lines.mjs`, 29 Nov 2026. Not the current line count | N for that date |
| Current unit tests, browser projects, meaningful lines | README "Checks on this working tree", 9 Dec 2026 (249 unit tests, 13,995 meaningful lines) | N for that run. Not human accuracy |
| Live link works end to end | `node scripts/verify-live.mjs`, 29 Nov 2026 17:31 IST. Not re-run on 8 Dec 2026. The page was not claimed to match this tree | N for that date |
| Fake-microphone log | `docs/AUDIO_TEST_LOG.md`, 29 Nov 2026 | N for those files |
| Single-household offline WAV benchmark | `docs/eval/real-room-20261208.md`, n = 1 | N for those files. Not clinical validation |
| 9 Dec rescore of the same bedroom | `docs/eval/real-room-20261209.md`. Bench A 18/21, Bench B 16/17, Bench C 9/36 level, 4/36 YAMNet, 2/36 personal. TV-only bursts 0/0/0 | N for those files. Not clinical validation |
| Bedside rows (20 हा, TV, fan, self-trigger) | Empty rows in `docs/AUDIO_TEST_LOG.md` | Not measured |
| 9.38 million living after stroke (context, not users) | https://www.thelancet.com/cms/10.1016/S1474-4422(24)00369-7/attachment/221cc60c-4b50-4a37-9096-c1ba8c5fc9ac/mmc1.pdf | N |
| Aphasia 27.9% Delhi | https://pmc.ncbi.nlm.nih.gov/articles/PMC4683882/ | N |
| Aphasia 40.4% Kolkata | https://doi.org/10.1080/02687038.2019.1630597 | N |
| Aphasia type at one year | https://neuropsykolog.dk/artikler/Pedersen_2004_Aphasia.pdf | N |
| Parkinson's 770,800 | https://www.thelancet.com/journals/langlo/article/PIIS2214-109X(21)00164-9/fulltext | N |
| Severe/profound speech impairment in Parkinson's (3.5% + 18.5%) | https://pubmed.ncbi.nlm.nih.gov/22387592/ | N (non-Indian cohort) |
| Dementia ≈ 8.8M, excluded | https://alz-journals.onlinelibrary.wiley.com/doi/10.1002/alz.12928 | N |
| 15,311 audiologists and speech therapists | https://cdnbbsr.s3waas.gov.in/s34f4eeef3a8c90dfceaddd5c6d64e4ebb/uploads/2025/07/202507141090347321.pdf | N |
| About 3 caregivers per bedridden adult | https://pmc.ncbi.nlm.nih.gov/articles/PMC3180935/ | N |
| Partner-assisted auditory scanning | https://lindaburkhart.com/wp-content/uploads/2016/07/Isaac_instructional_06.pdf | N |
| Personal photos 97% / 54% / 33% | https://pubs.asha.org/doi/10.1044/1058-0360(2009/08-0021) | N (n = 8) |
| 0.2–1.1 million adults | Author's arithmetic above | **Y** |
| Competitor rows | Avaz https://avazapp.freshdesk.com/support/solutions/articles/11000104968 · Jellow Care https://www.jellow.org/jellow-care.php · Echo https://docs.acecentre.org.uk/products/echo/access-methods · Voxetu https://voxetu.com/ · Ryan's Voice https://rockshoretechnologies.com/ryans-voice · Vocable https://www.vocable.app/ · iOS https://support.apple.com/en-ca/guide/iphone/iphc9d32b862/ios | N (checked 27–28 Nov 2026) |
| Launch steps and the 10-family pilot | This plan | **Y** (plan only) |
