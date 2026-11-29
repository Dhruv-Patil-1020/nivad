# Deck text

Slide copy for a later PDF. This file is not the PDF. `deck/Nivad-pitch.pdf` does not exist. No live URL and no video URL exist. The repository has no remote.

Every figure is copied from a named file or labelled estimate. This session did not re-open the external PDFs. Population arithmetic is the author's estimate in `~/Documents/wispr-round2/Nivad-v2-guessing-game.md`. It is not a count of Nivad users. 9.38 million and 8.8 million are not presented as users.

No home-try note exists. Room rows in `docs/AUDIO_TEST_LOG.md` are blank.

## 1. Title

**निवड · Nivad: Ask by voice, answer with one sound**

When someone understands everything but can't name what they want, Nivad walks through their own things in Marathi, and they choose with one sound: 'हा'.

Dhruv Patil.

Repository URL: https://github.com/Dhruv-Patil-1020/nivad (public).

## 2. Problem and solution

**Problem and solution**

Problem: people who understand but can't name what they want; families guess. One line of the story: he understands the question, and the family still guesses the thing.

Solution: a spoken walk through his own things, one sound as the answer, then confirmation. Screenshot: `docs/screenshots/stage3-result.png` (Playwright touch run, result line **आबांनी हे निवडलं**). The seed has no photographs.

## 3. Problem and solution (how it works)

**Problem and solution (how it works)**

Five steps in the app:

1. Tap **काय हवंय? — सुरू करा**.
2. Spoken categories, one at a time.
3. Spoken items, one at a time.
4. A short sound or a tap marks a possible choice. Read-back, for example **काठी… बरोबर?**.
5. Confirmation. The default mode asks the caregiver to tap **हो**. The result line follows.

Four layers, from the screen and the reducer: the meter is a sound, **ऐकलं** is a possible response, **हे?** is the selection, and the result line is the confirmed request. A timeout or **नाही** does not confirm.

## 4. Who it is for

**Who it is for**

Primary users: families and hired attendants of adults who understand but cannot express what they want.

Scale, estimate, not a published headcount: about 0.2–1.1 million Indian adults, central guess about 0.5 million. Method, copied from the v2 note:

- Stroke input 9.38 million (GBD 2021, sum of subtypes) times an assumed 10–20% with chronic aphasia times an assumed 20–45% with an expressive-type profile is about 0.19–0.84 million. The 9.38 million figure is not the user count. The v2 note says the 10–20% chronic share has no Indian community study.
- Parkinson's input 770,800 (GBD 2019) times an assumed 3.5–22% is about 27,000–170,000. That product is part of the same estimate. It is not a Nivad measurement.
- Dementia prevalence is a poor fit for this task and is not added as users.

Context, not a user count: 15,311 registered audiologists and speech therapists in one combined category (RCI annual report 2023-24, as cited in the v2 note).

A cited caregiver figure in the v2 note, not measured here: about 3 caregivers per bedridden adult. Source URL below.

## 5. Dependencies, costs, risks and fallbacks

**Dependencies, costs, risks and fallbacks**

Voice tools and models:

| Piece | Where it runs | Cost in this prototype |
|---|---|---|
| Web Audio sound detection | On the device | ₹0 |
| Piper `mr_IN-google-medium` clips, generated offline, committed as files | Not inside the container | ₹0 to run the site. Training data CC BY-SA 4.0. The Piper program is GPL-3.0 and is not shipped |
| Family recordings | `MediaRecorder` in the browser | ₹0 |
| Marathi `speechSynthesis` | Only if the browser has a Marathi voice | ₹0 |
| Caregiver speech recognition | Not built | — |
| IndexedDB | On the device | ₹0 |
| Static hosting | nginx in Docker locally | Hosting cost: not yet measured |

Cost per family: ₹0 for this prototype's software. Hosting cost: not yet measured.

## 6. Dependencies, costs, risks and fallbacks

**Dependencies, costs, risks and fallbacks**

| Risk | Fallback in this repo |
|---|---|
| A noise burst is treated as a choice | Bursts longer than `maxBurstMs` (1500) become sustained noise, not a selection (`src/audio/input/detector.ts`). The mic is disarmed while audio plays, plus a 400 ms tail. Confirm is a separate step. Default mode is `voice-caregiver-confirm`. |
| A real response is missed | Calibration screen. Touch mode **स्पर्शाने निवड**. If the microphone is denied, **स्पर्श वापरा**. |
| No Marathi voice on the device | Family recording, then the committed clip, then a tone. Not an English voice (`src/audio/output/voiceChain.ts`). |
| Comprehension assumed too quickly | Not handled by the software. Do not treat the app as a clinical judgement. |

Measured audio, from `docs/AUDIO_TEST_LOG.md` only:

- Automated, fake files, 2026-11-29, n as in that log. `mic-tv` with noise suppression off: result count 0, confirm count 0, one spec. An earlier noise-only file with suppression on reached a confirmed काठी (the log does not give an n for that earlier file).
- Quiet-room "हा" out of 20, television for 2 minutes, caregiver speech, fan, self-trigger, and 10 full runs with the television on: **not measured**. The cells are empty.
- No home-try numbers.

## 7. Launch plan

**Launch plan**

First users: one family, a private try. Report only what happened. That try has not been written up. No home-try note is in the repo.

Then, planned and not started: 10 families through a Pune speech-language pathology school and stroke support groups. No organisation is named here, because this session has no record of one that Dhruv has already contacted. "10" is a plan, not a count of conversations.

Metrics to collect later, not yet collected: time to the right item compared with guessing; successful requests per week; caregiver confidence; feedback from a speech-language pathologist.

Later, labelled future: a Hindi pack, a communication passport, hospital or ICU and home-care partners. A modelled ICU-bed figure of about 95,000 is a model in the v2 note, not a count of beds and not a user count.

## 8. What is real today

**What is real today**

Same split as the README table. Works in tests: touch flow, fake-microphone voice flow, caregiver-confirm default, inventory, clips, ranking, keyboard, Docker files. Not built: seed photos, caregiver speech recognition, room microphone log, public repository, video, this deck as a PDF.

`node scripts/count-lines.mjs` on 2026-11-29 reported `meaningful lines: 5782`.

Stage 8 handoff, 2026-11-29 13:29 IST, not re-run for this text: Vitest `97 passed (97)`. Playwright `66 passed (46.9s)`. axe: 0 serious or critical on the screens named in that handoff. This packaging stage's own Docker result is in `docs/SESSION_HANDOFF.md` after the scripts run.

## 9. Competitors, honestly

**Competitors, honestly**

No "first" and no "only" for Nivad. Rows are what the source note says each product has and lacks for this job.

| Product | Has | Lacks, as stated in the source |
|---|---|---|
| Avaz | Marathi and Hindi, own photos, recorded voice | No built-in spoken funnel, no voice switch, English UI |
| Jellow Care | English, Hindi, and Marathi; preset sentences; one-touch yes/no; keyboard; Google TTS | Own photos and recording unverified in the source note. Described there as patient-initiated fixed phrases, without partner listening |
| Ace Centre Echo | Auditory scanning tree | No sound switch, no photos, iOS only, Marathi unverified |
| Voxetu | Microphone "breath" switch for yes | No spoken scanning, no photo inventory, Marathi not stated. Vendor claims only |
| Ryan's Voice | On-device listening; suggested replies plus yes, no, help, and wait | Indian languages not listed in the source note. iOS. The note says no re-selection check |
| iOS Switch Control sound actions | Fixed sounds used as switches | System-wide, not a vocabulary. "हा" is not one of the sounds |

## 10. Close

निवड · Nivad. When someone understands everything but can't name what they want, Nivad walks through their own things in Marathi, and they choose with one sound: 'हा'.

Repository: https://github.com/Dhruv-Patil-1020/nivad (public). Video: not recorded. Live link: not published.

Contact: no public address is written in this file.

The build was done with AI coding agents in Cursor and prompts were dictated with Wispr Flow.

## Claims

| Claim | Source | Estimate? |
|---|---|---|
| One-line pitch | README, required wording | N |
| Default mode `voice-caregiver-confirm`; `listenMs` 3500 | `src/storage/settings.ts` | N |
| Burst longer than 1500 ms is sustained; tail guard 400 ms | `src/audio/input/detector.ts` `detectorDefaults` | N |
| Meaningful lines 5782 | `node scripts/count-lines.mjs`, 2026-11-29 | N |
| Vitest 97 passed; Playwright 66 passed; axe 0 serious or critical; contrast 25 pairs, lowest person-facing 7.02 | `docs/SESSION_HANDOFF.md` Stage 8, 2026-11-29 13:29 IST | N |
| Automated audio figures (dBFS, frame counts, result count 0 on `mic-tv`, one earlier noise-only confirm) | `docs/AUDIO_TEST_LOG.md` | N |
| False confirmed requests with a television, 10 room runs | `docs/AUDIO_TEST_LOG.md` manual row, empty | Not measured |
| About 0.2–1.1 million Indian adults, central guess about 0.5 million | `~/Documents/wispr-round2/Nivad-v2-guessing-game.md` arithmetic | Y |
| 9.38 million living after stroke, GBD 2021, sum of subtypes. Not the user count | https://www.thelancet.com/cms/10.1016/S1474-4422(24)00369-7/attachment/221cc60c-4b50-4a37-9096-c1ba8c5fc9ac/mmc1.pdf via the v2 note | N as a copied source figure; Y if used as users (do not) |
| 10–20% chronic aphasia and 20–45% expressive-type, producing about 0.19–0.84 million | v2 note arithmetic. The note says the chronic share has no Indian community study | Y |
| Parkinson's 770,800, GBD 2019 | https://www.thelancet.com/journals/langlo/article/PIIS2214-109X(21)00164-9/fulltext via the v2 note | N as a copied source figure |
| 3.5% and 18.5% speech-impairment split, and the 3.5–22% band used in the estimate | https://pubmed.ncbi.nlm.nih.gov/22387592/ via the v2 note; the band is the note's arithmetic | Y for the band and the 27,000–170,000 product |
| 8.8 million dementia figure | https://alz-journals.onlinelibrary.wiley.com/doi/10.1002/alz.12928 via the v2 note. Poor fit. Not a user count | N as a copied source figure; do not use as users |
| 15,311 registered audiologists and speech therapists, one combined category, RCI 2023-24 | https://cdnbbsr.s3waas.gov.in/s34f4eeef3a8c90dfceaddd5c6d64e4ebb/uploads/2025/07/202507141090347321.pdf via the v2 note | N as copied. This session did not re-read the PDF |
| About 3 caregivers per bedridden adult | https://pmc.ncbi.nlm.nih.gov/articles/PMC3180935/ via the v2 note | N as copied from that citation. Not measured by Nivad |
| About 95,000 ICU beds | https://www.medrxiv.org/content/10.1101/2020.06.16.20132787v1.full via the v2 note, which calls it a model | Y (model, not a census) |
| 10 families, Pune school, stroke groups | Launch plan in this file | Y. Plan only. No organisation named |
| Avaz has / lacks | https://avazapp.freshdesk.com/support/solutions/articles/11000104968 via the v2 note | N |
| Jellow Care has / lacks | https://www.jellow.org/jellow-care.php via `~/Documents/wispr-round2/Nivad-decision-report.md` | N |
| Ace Centre Echo has / lacks | https://docs.acecentre.org.uk/products/echo/access-methods via the v2 note | N |
| Voxetu has / lacks | https://voxetu.com/ via the v2 note | N |
| Ryan's Voice has / lacks | https://rockshoretechnologies.com/ryans-voice via `~/Documents/wispr-round2/Nivad-decision-report.md` | N |
| iOS Switch Control sound actions | https://support.apple.com/en-ca/guide/iphone/iphc9d32b862/ios via the v2 note | N |
| Prototype software cost ₹0; hosting not yet measured | This file, from the unpaid local stack. No invoice | N for ₹0 software tools listed; hosting is not measured |
| GitHub URL | https://github.com/Dhruv-Patil-1020/nivad, `gh repo view` visibility `PUBLIC` on 2026-11-29 14:09 IST | N |
| Video URL, live URL | Not recorded. Not published | N |
