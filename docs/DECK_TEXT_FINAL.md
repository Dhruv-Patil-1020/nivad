# Deck text (final)

Text source for `deck/Nivad-pitch.pdf` (12 pages, built from `deck/deck.html` by `node deck/build-pdf.mjs`). Photo line updated 30 Nov 2026.

- **Repository:** https://github.com/Dhruv-Patil-1020/nivad (public).
- **Live link:** https://dhruv-patil-1020.github.io/nivad/ (static build of `main`).
- **Video:** added to the README and the submission form after upload.

**Required sections**, as the slide tags show them:
1. Problem and solution (slides 2–4)
2. Who it is for — users and scale (slide 5)
3. Dependencies — voice tools, models, services, cost, risks and fallbacks (slides 6–7)
4. Launch plan — first users and growth (slide 8)

Population figures are copied from the cited sources. The 0.2–1.1 million range is the author's model, not a published count. 9.38 million and 8.8 million are context, not users.

## 1. Title

**निवड · Nivad — One familiar choice at a time.**

When someone understands what is said but cannot name what they want, Nivad walks through their own things in Marathi, and they choose with one sound or one tap. Nothing is spoken as a request until it is confirmed.

Working prototype · Track: Everyday access · Language: Marathi. Code (public) and live link as above. Footer: Nivad is a communication aid. It is not therapy, diagnosis or treatment.

## 2. Problem and solution — The guessing game

My grandfather wanted his walking stick. He understood us. He could not say the word. We guessed spectacles, then water, then everything else, and he grew frustrated.

**Who has this problem:**
- Adults who understand what is said but cannot name what they want, after a stroke or another neurological illness. Many can still make a sound or a tap.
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
2. Categories are spoken one at a time.
3. His own things are offered, with family photos and family voice recordings.
4. A short sound ("हा") or a tap marks a possible choice. Nivad reads it back: **काठी… बरोबर?**
5. The caregiver taps **हो** (the default). The result is **आबांनी हे निवडलं**.

Four screenshots from the live prototype: category, item, read-back/confirm, result.

**Safety layers:**
- **Sound:** the meter moves.
- **Possible response:** a burst of 150–1500 ms.
- **Selection:** **हे?**, then read-back.
- **Confirmed:** only after **हो**, or after a second sound in voice-only mode.

## 4. Problem and solution — What is built, and how it is verified

| Built and working | Evidence |
|---|---|
| Touch flow to a confirmed request | Playwright, local build and Docker |
| A sound marks a possible choice; read-back | Fake-microphone browser tests |
| Family inventory: photo, Marathi label, family voice | Survives reload (IndexedDB) |
| 32 Marathi clips; never an English voice | Voice-chain unit tests |
| Time-of-day ordering from confirmed choices | Ranking unit tests |
| Stop, reject, something else, keyboard | Browser tests |
| `docker compose up` with no keys and no `.env` | Fresh clone from GitHub |

**Counts:**
- 102 / 102 unit tests.
- 68 / 68 browser tests.
- 0 serious or critical axe violations on 8 screens; person-facing contrast ≥ 7:1.
- 5,798 meaningful lines of code.

No AI model and no API key are used at runtime.

## 5. Who it is for — users and scale

**The user and the operator:**
- **User:** an adult who understands what is said, cannot name what they want, and can still make a sound or a tap.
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
| Web Audio API | Sound detector: level threshold, burst length, cooldown. Not speech recognition | On the phone | ₹0 |
| Indic Tiny TTS Marathi, male `mr_lim_M` | 32 Marathi clips, committed. Weights CC BY 4.0. Code and Vocos MIT | Offline generator; the model is not shipped | ₹0 |
| MediaRecorder | The family records each item's name in their own voice | On the phone | ₹0 |
| Browser Marathi voice | Used only if no recording or clip exists; never English | On the phone, if available | ₹0 |
| IndexedDB (Dexie) | Photos, recordings, history, settings | On the phone | ₹0 |
| React, TypeScript, Vite | The app | Static files | ₹0 |
| Docker (nginx) / GitHub Pages | Serves the static build on port 3000, or as the live link | The server holds no family data | ₹0 |

What it does not use: an AI model at runtime, API keys or `.env`, cloud speech recognition, accounts, or a backend.

Cost per family: ₹0 today, on a phone the family already owns. Static hosting runs on a free tier.

Licences: app MIT; OpenSLR-64 training data CC BY-SA 4.0; font OFL-1.1; no GPL/AGPL runtime dependency. No separate clip-output licence was found (`ATTRIBUTION.md`, `docs/LICENCES.md`).

## 7. Dependencies — risks and fallbacks

| Risk | Fallback in the prototype |
|---|---|
| TV, talking or a cough looks like a choice | Sounds longer than 1.5 s count as noise. The mic is off while Nivad speaks, plus 400 ms. A sound only marks a possible choice, and the default needs the caregiver's **हो** |
| A real response is missed | Per-device calibration; adjustable listening time; touch mode; caregiver mode |
| Microphone blocked or missing | A clear Marathi message and one tap to **स्पर्श वापरा** |
| No Marathi voice on the phone | Family recording → committed clip → Marathi browser voice → silent tone. Never English |
| Comprehension assumed too quickly | Not a software fix: a speech-language therapist should guide use |

**Measured** (automated, fake microphone files, `docs/AUDIO_TEST_LOG.md`):
- A short burst gives a possible choice and a read-back.
- Two bursts confirm only in voice-only mode.
- Silence gives no selection.
- The TV noise file with noise suppression off gave 0 confirmations. One earlier noise file with suppression on did confirm, which is why the default waits for **हो**.

**Not yet measured:** real-room counts ("हा" out of 20; TV on, 10 runs), and any test with a person who cannot speak. No clinical validation.

## 8. Launch plan — first users and growth

- **Now (December 2026).** Share the live link with our own family and 3–5 caregiver households we know. Caregivers photograph their person's own things, record the names, and note time-to-item against guessing. This is not a clinical study.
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
- Real-room microphone counts are not measured, so the default waits for the caregiver's **हो**.
- The Marathi voice is Indic Tiny TTS, male `mr_lim_M`, approved by listening on 30 Nov 2026. Piper speaker 3 is the backup. The LIMMITS speaker-release consent is undocumented; the author accepted that and credited the corpus.
- Sixteen seed rows have a picture, including a drawn doctor. मुलगा, सून and नातू stay icons until a family adds a photo on the phone. The shawl file is not a seed item.
- Data lives in one phone's browser, with no backup or sync.
- Sound detection is not speech recognition and cannot tell a "हा" from a cough.

**Never claimed:**
- That it treats aphasia or improves recovery.
- That it knows what someone intends.
- That a detected sound is consent or a decision.
- That it replaces a speech-language therapist.

## 11. Close

**Communication shouldn't begin with guessing.** Nivad helps people communicate what they need, one familiar choice at a time.

- Code: the repository above. Run `docker compose up --build`, then open localhost:3000.
- Live: the link above.
- Built with AI coding agents in Cursor; prompts dictated with Wispr Flow.

## 12. Sources

See the claims table below. Every URL also appears on slide 12.

## Claims

| Claim | Source | Estimate? |
|---|---|---|
| Default mode `voice-caregiver-confirm`; listen time 3.5 s | `src/storage/settings.ts` | N |
| Bursts over 1500 ms are noise; 400 ms tail guard | `src/audio/input/detector.ts` | N |
| 102 unit tests, 68 browser tests, 0 serious/critical axe; landmark rules clean on run screens | Release run, 29 Nov 2026 ~17:30 IST (`npm test`, `npx playwright test`) | N |
| 5,798 meaningful lines | `node scripts/count-lines.mjs`, 29 Nov 2026 | N |
| Live link works end to end | `node scripts/verify-live.mjs`, 29 Nov 2026 17:31 IST | N |
| Automated audio results | `docs/AUDIO_TEST_LOG.md` | N |
| Real-room counts | Empty rows in `docs/AUDIO_TEST_LOG.md` | Not measured |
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
