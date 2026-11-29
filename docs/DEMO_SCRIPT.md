# Demo script (3:00)

Role-played. Not a patient.

This is a recording plan for the app as it is. It adds no product features. Title cards and English lines below are for the video editor. The app has no English-caption switch and no button named **डेमोसाठी तयार करा**.

Do not say that a dictation product was used. Wispr Flow: waiting for Dhruv to confirm.

The manual rows in `docs/AUDIO_TEST_LOG.md` are blank. There is no home-try note. Spoken numbers in this script are only the automated rows below, or they are labelled as not measured.

## Before record

- Leave the response mode at its default, **आवाजाने निवड — खात्री घरच्यांकडून**, for the voice take. A second sound does not confirm in that mode. The caregiver taps **हो**.
- Default listen time is 3.5 seconds (`listenMs: 3500`). The settings slider can move it. There is no control that sets 4 seconds and inserts history.
- **डेमो डेटा पुन्हा भरा** restores the 19 seed items and removes items you added. It does not insert sample history. Do not invent four morning **चहा** rows.
- Seed items have no photographs (`public/demo/` is empty aside from `.gitkeep`). The run shows icons until someone adds a photo in the editor.
- Calibrate if you will use the microphone. Allow the microphone in Chrome on localhost or HTTPS.
- Turn **आवाज तपासणी** off until the honest-audio section.

## 0:00–0:15 Voice-over

Plain title card. No name. No diagnosis.

Spoken: "He understands the question. He cannot say the word for the thing he wants. The family starts guessing."

On screen: the two sentences, and the line "Role-played. Not a patient."

## 0:15–0:30 Guessing

Role-play, not the app. One person offers **चष्मा**, then **पाणी**. The other shakes their head. No medical detail.

## 0:30–1:15 One unedited take

Chrome, http://localhost:3000, default mode. One take, no cut inside this block.

1. Caregiver taps **काय हवंय? — सुरू करा** and allows the microphone.
2. The app speaks the question, then categories. The screen shows one option and a progress count such as `1 / 5`, not a clock.
3. The person makes a short sound while **वापरायची वस्तू** is listening. The meter moves. **ऐकलं** shows.
4. Items are spoken. There is an icon, not a photo, unless a photo was added earlier.
5. A short sound while **काठी** is listening. **हे?** then the read-back **काठी… बरोबर?**.
6. A second short sound. In the default mode the hint is **‘हा’ ऐकलं — खात्री करा**. The caregiver taps **हो**.
7. Result line **आबांनी हे निवडलं**.

If the mode were **आवाजाने निवड**, the second sound could confirm by itself. That is not the saved default, and the room log is blank, so the recording stays on the default and the tap.

## 1:15–1:40 Add an item

From a category page, tap **दुसरं काही**, then **नवीन वस्तू जोडा**. On an item page, **दुसरं काही** goes to the next page instead of the add panel.

Photograph a shawl, or pick one from the gallery. Do not photograph a face. Type **शाल**. Record the word. Tap **जतन करा**. Start again and the new item can appear. This step is a real editor action. The shawl is not in the seed.

## 1:40–2:00 Ranking

Open **इतिहास**. **का पहिलं?** lists the top items from confirmed rows only. The sentence is the bucket word, the count in that part of the day, and the total. Example shape, not a measured home result: `चहा: सकाळी 1 वेळा निवडलं · एकूण 1` after one morning confirmation.

There is no stored home try. Do not say that **चहा** was chosen four times unless those four confirmed selections happened on camera. Rejected rows do not move the rank (`src/domain/ranking.ts`).

## 2:00–2:25 Rejection, touch, stop

Start a run. Either stay silent through a listen window or tap **नाही**. The note **ठीक आहे, पुढे पाहू** can show, and the next option follows. A rejected row is not a confirmed request.

Then **सेटिंग्ज**, tap **स्पर्शाने निवड**, go back, and start again. That mode does not ask for the microphone. Tap an option. Tap **थांबा**. The run returns home and the audio stops.

## 2:25–2:45 What the sound detector is

**सेटिंग्ज**, turn on **आवाज तपासणी**, start a run, show the overlay, then turn it off.

Spoken, with the log's limits:

"It detects a sound, not words. A sound is only a possible choice. In the default mode a second sound does not confirm; the caregiver taps हो. The room checklist is blank, so there is no measured false-confirmed count with a television on. One automated file, tv-babble with noise suppression off, had result count 0 and confirm count 0. The same log says an earlier noise-only file with suppression on did confirm काठी. docker compose up needs no API key."

Do not quote a detection rate out of 20. Those cells are empty.

## 2:45–3:00 Close

Spoken: "Nivad ends the guessing game."

Do not add a sentence about Wispr Flow unless Dhruv confirms it. Wispr Flow: waiting for Dhruv to confirm.

On screen: the repository line stays blank until a public URL exists. "Role-played. Not a patient."

## Recording checklist

- Quiet room. Television off for the main take. The television case is not a measured room result yet.
- Phone or tablet on a stand, if that is the camera. Browser is Chrome.
- Volume high enough to hear the Marathi clips. Calibrate first if the take uses the microphone.
- Close other tabs. Airplane mode except while the page is loading, if you are on a network you do not want live.
- Screen recorder: one unedited core take for 0:30–1:15. Record a backup on a laptop.
- Upload to YouTube as **Unlisted**.

Title:

`निवड · Nivad — role-played demo`

Description:

```text
Role-played demo; not clinical validation.
Repository: (none yet — add the URL only after it exists)
```
