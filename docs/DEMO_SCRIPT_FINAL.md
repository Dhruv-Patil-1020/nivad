# Demo script (final), target 2:50, hard limit 3:00

You narrate and screen-record this yourself. Do not run `scripts/build-demo.mjs`: its English Piper narration does not match the voice-first story.

**Rules for the take**
- The person answering is a **role-played adult volunteer**, captioned "Role-played. Not a patient."
- Optional short real-use clip of Aaba (see "Real-use clip"). Only with family consent, hands and screen only.
- Every app action shown is real. The core take (0:35–1:35) is **one continuous recording with no cuts**.
- If a sound is missed on camera, keep it. Say it again, or tap instead.
- Say **"it can't yet tell हा from a cough"** in exactly those words once, in the technical part. The README uses the same sentence.

## Equipment
- MacBook with Chrome, quiet room. TV and fan off, phone on silent, other tabs closed.
- The app at `http://localhost:3000` after `docker compose up --build` (the live link https://dhruv-patil-1020.github.io/nivad/ is the backup).
- macOS screen recording: `Shift-Cmd-5` → *Record Selected Portion* → Options → Microphone: *MacBook Microphone*. This captures your voice-over and the volunteer's "हा".
- A second person (the volunteer) sits next to the laptop.

## Before you press record (10 minutes)

1. **Fresh browser state.** Open `http://localhost:3000` in a new Chrome window with site data cleared (or a fresh profile), so the run shows what a first-time visitor sees. Do not add `?mode=` to the address.
2. **Check voice is the mode.** The home screen mode line must read **आवाजाने निवड — खात्री घरच्यांकडून**. If it reads **स्पर्शाने निवड**, open **सेटिंग्ज** and pick the voice option, or tap **आवाज पुन्हा वापरा** if it is on the home screen.
3. Narrow the Chrome window to about 430 px wide, or use DevTools → device toolbar → a 412×915 phone, so the screens look like a phone.
4. Optional: **सेटिंग्ज → पुन्हा कॅलिब्रेट करा** with the volunteer (3 seconds of quiet, then "हा" three times). A weak result can save touch mode, so go back to the home screen and check the mode line again.
5. The demo pictures are neutral household items. **मुलगा**, **सून** and **नातू** stay icons in this build. Do not add real family photos for the recording unless the family agrees.
6. Volume high enough to hear the Marathi clips. Do one dry run, then reload the page so the take starts clean.

## Script with timings

### 0:00–0:18 · The problem (three text cards, your voice-over)

> "My grandfather wanted his walking stick. He understood every word, but he couldn't say 'stick'. We guessed spectacles, water, everything else, and he got frustrated. What if communication didn't have to begin with guessing?"

On screen: three short cards. 1. "He understood us." 2. "He couldn't say the word." 3. "We guessed." No photos of anyone.

### 0:18–0:35 · What Nivad is (home screen)

> "This is Nivad, निवड. It speaks a person's own things in Marathi, one at a time, and he answers with one sound: हा. Family can always tap instead."

On screen: the home screen. Point at **सगळं विचारा — सुरू करा**. Caption: "Role-played. Not a patient."

### 0:35–1:35 · One continuous take: the core flow (no cuts)

1. Tap **सगळं विचारा — सुरू करा**. Allow the microphone.
2. Nivad speaks **काय हवंय?**, then the first category, **वापरायची वस्तू**. The voice panel shows moving bars and **बोलतोय…**, then **ऐकतोय…** while the microphone listens.
3. The volunteer says "**हा**" while **वापरायची वस्तू** is on screen. The panel shows **ऐकलं**, and Nivad opens the category.
   - Voice-over (quietly): "A sound only marks a possible choice."
4. Items are spoken, one at a time. When **काठी** is on screen, the volunteer says "**हा**".
5. The photo shows **हे?** and the panel shows **ऐकलं**. Nivad then reads back **काठी… बरोबर?** and the buttons **नाही**, **हो**, **थांबा** appear.
   - Voice-over: "It reads it back before anything counts."
6. The volunteer says "**हा**" again, or you tap **हो**. Either one finishes the choice.
7. The result shows **काठी**, the banner **घरच्यांना कळवलं**, and **आबांनी हे निवडलं**.
   - Voice-over: "From 'what do you want?' to the right thing, without guessing."

The photo card does not move between steps 5 and 7. The bars keep moving the whole way.

### 1:35–1:55 · "No" and "something else" (touch is fine here)

1. Tap **पुन्हा विचारा**. On the category screen, say or tap **वापरायची वस्तू**, then **चष्मा**.
2. At the read-back, tap **नाही**. The screen says **ठीक आहे, पुढे पाहू** and the next item follows.
   - Voice-over: "A 'no' is respected. Waiting never confirms."
3. Tap **थांबा**: everything stops and you are back home.
4. Optional: start again and tap **दुसरं काही** on the first category screen.

### 1:55–2:20 · Personalisation (वस्तू → + नवीन वस्तू)

> "Every family adds their own things: a photo, the Marathi name, and the name recorded in their own voice. Real family photos stay on the family's own device."

1. Tap **गॅलरीमधून** and pick `public/demo/shawl.jpg` (no faces).
2. Type **शाल**.
3. Choose **वापरायची वस्तू**.
4. Tap **रेकॉर्ड करा**, say "शाल", then **ऐका**.
5. Tap **जतन करा**. The item appears in the list with the badge **घरचा आवाज**.

### 2:20–2:42 · Technical evidence (terminal + README)

> "It runs with one command, docker compose up. No API keys, no AI model, no account. Everything stays in the browser. The detector hears a sound, not words. It can't yet tell हा from a cough, so we're testing it at home with Aaba now."

On screen:
- Terminal with `docker compose up --build` and the container healthy.
- The README section "Environment variables and API keys".
- The live link in the address bar.

### 2:42–2:55 · Close (result screen or title card)

> "Nivad helps people communicate what they need, one familiar choice at a time. Built by voice with Wispr Flow."

On screen: **निवड · Nivad**, github.com/Dhruv-Patil-1020/nivad, dhruv-patil-1020.github.io/nivad, and "Role-played demo. Not clinical validation."

## Real-use clip (optional, 8–10 seconds, inside the 0:35–1:35 take or after the close)

- Only with the family's consent, and only if Aaba is comfortable that day.
- Frame **his hand and the phone screen only**. No face, no illness close-ups, no struggle. Stop the moment he tires.
- Caption: "Real use at home, with the family's consent."
- Do not use this clip to claim accuracy. The README says what is and is not measured.
- Backup if the clip is not possible: use the role-played take only. Keep the caption "Role-played. Not a patient."

## Shot list

| # | Shot | Source | Length |
|---|---|---|---|
| 1 | Three text cards | Keynote/Canva or plain slides | 0:18 |
| 2 | Home screen | Screen recording | 0:17 |
| 3 | Core voice flow, one take | Screen recording with the laptop mic on | 1:00 |
| 4 | नाही, थांबा, दुसरं काही | Screen recording | 0:20 |
| 5 | Add an item | Screen recording | 0:25 |
| 6 | Terminal + README + live link | Screen recording | 0:22 |
| 7 | Closing card | Slide | 0:13 |

Total 2:55. Cut shot 4's optional step first if you run long.

## Subtitles (English, burn in or upload as .srt)

```
00:00 My grandfather wanted his walking stick.
00:04 He understood every word, but couldn't say "stick".
00:08 We guessed spectacles, water, everything else.
00:13 What if communication didn't begin with guessing?
00:18 Nivad (निवड): it speaks a person's own things in Marathi.
00:26 He answers with one sound: हा. Family can always tap.
00:35 [Nivad, in Marathi] "What do you want?" … "Things to use"
00:44 A sound only marks a possible choice.
00:55 [Nivad] "Walking stick… right?"
01:05 It reads back before anything counts.
01:20 Result: "Aaba chose this."
01:35 A "no" is respected. Waiting never confirms.
01:55 Families add their own things: photo, Marathi name, family voice.
02:20 One command: docker compose up. No API keys. No AI model.
02:30 It can't yet tell हा from a cough.
02:42 Nivad: one familiar choice at a time.
02:50 Role-played demo. Not clinical validation.
```

## Length check before upload

```bash
ffprobe -v error -show_entries format=duration -of csv=p=0 nivad-demo.mp4
```

The number must be **≤ 180** (seconds). Aim for 165–175.

## YouTube

- **Visibility:** Public (the brief also allows unlisted). Not Vimeo or Drive.
- **Title:** `Nivad (निवड) — a Marathi communication aid: answer with one sound | India Runs on Voice, Round 2`
- **Description:**

```text
Nivad helps someone who understands but cannot name what they want. It speaks their own things in Marathi, one at a time, and they answer with one sound ("हा") or one tap. A second sound at the read-back, or a tap on "हो", finishes the choice.

Code (public): https://github.com/Dhruv-Patil-1020/nivad
Live link: https://dhruv-patil-1020.github.io/nivad/
Run locally: docker compose up --build, then open http://localhost:3000 (no API keys, no .env).

It can't yet tell हा from a cough. Role-played demo with an adult volunteer. Not a patient, not clinical validation. Nivad is a communication aid, not therapy or treatment.
Built for the Scaler × Wispr Flow "India Runs on Voice" hackathon, Round 2. Prompts dictated with Wispr Flow.
```

- **Thumbnail:** cream background (#FBF7F0), the result screen (**काठी** · **आबांनी हे निवडलं**) on the right, large text "हा → काठी" on the left, small "Nivad · निवड" beneath. No faces.

## After upload

1. Open the link in a private window to confirm it plays while logged out.
2. Add the URL to the README "Video" row **and** to the submission form. Both places, same link.
