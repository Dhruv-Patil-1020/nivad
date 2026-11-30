# Demo script (final), target 2:45–2:55

**Rules for the take**
- The person answering is a **role-played adult volunteer**, captioned "Role-played. Not a patient."
- No family member's face, voice, name or medical details appear.
- Every app action shown is real. The core take (0:35–1:35) is **one continuous recording with no cuts**.
- If a sound is missed on camera, keep it. Re-run the step, or tap instead.

**Equipment**
- MacBook with Chrome.
- The app at `http://localhost:3000` after `docker compose up --build`. The live link https://dhruv-patil-1020.github.io/nivad/ also works.
- macOS screen recording: `Shift-Cmd-5` → *Record Selected Portion* → Options → Microphone: *MacBook Microphone*. This captures your voice-over and the volunteer's "हा".
- A second person (the volunteer) sits next to the laptop.

## Before you press record (10 minutes)

1. `docker compose up --build`, then open http://localhost:3000 in Chrome.
2. Narrow the Chrome window to about 430 px wide, or use DevTools → device toolbar → a 412×915 phone, so the screens look like a phone.
3. **सेटिंग्ज**:
   - Mode: **आवाजाने निवड — खात्री घरच्यांकडून** (the default; the caregiver confirms with **हो**).
   - Listening time: 4–5 सेकंद.
   - Tap **पुन्हा कॅलिब्रेट करा** with the volunteer: 3 seconds of quiet, then "हा" three times.
4. The repository has pictures for the object, food and comfort rows, and for **डॉक्टर**. In सेटिंग्ज tap **डेमो डेटा पुन्हा भरा** once so this browser loads them. **मुलगा**, **सून** and **नातू** stay as icons until a photo is added on the phone. For the add-an-item step later, the shawl photo is `public/demo/shawl.jpg`.
5. The household pictures are the familiar things: a radio, a steel glass of water, chai, a thali, fruit, a hand on a knee, someone being turned in bed, a bathroom with a mug, a person wrapped in a blanket, a fan, and a bed. The doctor picture is a white coat and a stethoscope.
6. Quiet room. TV and fan off. Phone on silent. Close other tabs. Volume high enough to hear the Marathi clips.
7. Do one dry run. Then reload the page so the run starts clean.

## Script with timings

### 0:00–0:18 · The problem (title cards over a dark-cream background, your voice-over)

> "My grandfather wanted his walking stick. He understood every word we said, but he couldn't say 'stick'. We guessed spectacles, water, everything else, and he got frustrated. What if communication didn't have to begin with guessing?"

On screen: three short text cards.
1. "He understood us."
2. "He couldn't say the word."
3. "We guessed."

No photos of anyone.

### 0:18–0:35 · What Nivad is (Home screen)

> "This is Nivad, निवड: a Marathi communication aid. It walks through a person's own things, one at a time, and they answer with one sound or one tap. Nothing counts as a request until it's confirmed."

On screen: the Home screen. Point at **सगळं विचारा — सुरू करा** and the mode line. Caption: "Role-played. Not a patient."

### 0:35–1:35 · One continuous take: the core flow (no cuts)

1. You tap **सगळं विचारा — सुरू करा** and allow the microphone.
2. Nivad speaks **काय हवंय?**, then **वापरायची वस्तू**. The listening ring shows **ऐकतोय…**.
3. The volunteer says "**हा**". The meter jumps, **ऐकलं** flashes, and Nivad moves into the category.
   - Voice-over (quietly): "A sound only marks a possible choice."
4. Items are spoken. On **काठी** the volunteer says "**हा**".
5. The screen shows **हे?**, then reads back **काठी… बरोबर?**
6. The volunteer says "**हा**" again. The hint reads **‘हा’ ऐकलं — खात्री करा**.
   - Voice-over: "In the default mode, the family confirms."
7. You tap **हो**.
8. The result shows **काठी** and **आबांनी हे निवडलं**.
   - Voice-over: "From 'काय हवंय?' to the right thing, without guessing."

### 1:35–1:55 · "No" and "something else" (touch is fine here)

1. Tap **पुन्हा विचारा**. On the category screen, tap **वापरायची वस्तू**, then tap **चष्मा**.
2. At the read-back, tap **नाही**. The screen says **ठीक आहे, पुढे पाहू** and the next item follows.
   - Voice-over: "A 'no' is respected. A timeout never confirms."
3. Tap **थांबा**: everything stops and you are back home.
4. Optional: start again and tap **दुसरं काही** on the first category screen to show the something-else panel.

### 1:55–2:20 · Personalisation (Inventory → + नवीन वस्तू)

> "Every family adds their own things: a photo, the Marathi name, and the name recorded in a family voice."

1. Tap **फोटो काढा** or **गॅलरीमधून** and pick a photo of a shawl or a cup (no faces).
2. Type **शाल**.
3. Choose **वापरायची वस्तू**.
4. Tap **रेकॉर्ड करा**, say "शाल", then **ऐका**.
5. Tap **जतन करा**. The item appears in the list with the badge **घरचा आवाज**.

### 2:20–2:40 · Technical evidence (Terminal + README)

> "It runs with one command, `docker compose up`. No API keys, no AI model, no account. Photos and recordings stay on the phone. The Marathi voice and the fallbacks are tested. The sound detector hears a sound, not words, so the default waits for a family member's yes."

On screen:
- Terminal with `docker compose up --build` and the healthy container.
- The README section "Environment variables and API keys".
- The live link in the address bar.

### 2:40–2:55 · Close (Result screen or title card)

> "Nivad helps people communicate what they need, one familiar choice at a time. Built by voice with Wispr Flow."

On screen: **निवड · Nivad**, github.com/Dhruv-Patil-1020/nivad, dhruv-patil-1020.github.io/nivad, and "Role-played demo. Not clinical validation."

## Shot list

| # | Shot | Source | Length |
|---|---|---|---|
| 1 | Three text cards | Keynote/Canva or plain slides | 0:18 |
| 2 | Home screen | Screen recording | 0:17 |
| 3 | Core voice flow, one take | Screen recording with the laptop mic on | 1:00 |
| 4 | नाही, थांबा, दुसरं काही | Screen recording | 0:20 |
| 5 | Add an item | Screen recording | 0:25 |
| 6 | Terminal + README + live link | Screen recording | 0:20 |
| 7 | Closing card | Slide | 0:15 |

## Subtitles (English, burn in or upload as .srt)

```
00:00 My grandfather wanted his walking stick.
00:04 He understood every word, but couldn't say "stick".
00:08 We guessed spectacles, water, everything else.
00:13 What if communication didn't begin with guessing?
00:18 Nivad (निवड): a Marathi communication aid.
00:24 It walks through a person's own things, one at a time.
00:29 They answer with one sound or one tap.
00:35 [Nivad, in Marathi] "What do you want?" … "Things to use"
00:44 A sound only marks a possible choice.
00:55 [Nivad] "Walking stick… right?"
01:05 In the default mode, the family confirms.
01:20 Result: "Aaba chose this."
01:35 A "no" is respected. A timeout never confirms.
01:55 Families add their own things: photo, Marathi name, family voice.
02:20 One command: docker compose up. No API keys. No AI model.
02:30 The detector hears a sound, not words, so the family confirms.
02:40 Nivad: one familiar choice at a time.
02:50 Role-played demo. Not clinical validation.
```

## Length check before upload

```bash
ffprobe -v error -show_entries format=duration -of csv=p=0 nivad-demo.mp4
```

The number must be **≤ 180** (seconds). Aim for 165–175.

## YouTube

- **Visibility:** Public. The organisers' reminder asks for a public link; the brief allows public or unlisted.
- **Title:** `Nivad (निवड) — a Marathi communication aid: answer with one sound | India Runs on Voice, Round 2`
- **Description:**

```text
Nivad helps someone who understands but cannot name what they want. It walks through their own things in Marathi, one at a time, and they answer with one sound ("हा") or one tap. Nothing counts as a request until it is confirmed.

Code (public): https://github.com/Dhruv-Patil-1020/nivad
Live link: https://dhruv-patil-1020.github.io/nivad/
Run locally: docker compose up --build, then open http://localhost:3000 (no API keys).

Role-played demo with an adult volunteer. Not a patient, not clinical validation. Nivad is a communication aid, not therapy or treatment.
Built for the Scaler × Wispr Flow "India Runs on Voice" hackathon, Round 2. Prompts dictated with Wispr Flow.
```

- **Thumbnail:**
  - Cream background (#FBF7F0) with the result screen (**काठी** · **आबांनी हे निवडलं**) on the right.
  - Large text on the left: "हा → काठी", with a small "Nivad · निवड" beneath.
  - No faces.

## After upload

1. Open the link in a private window to confirm it plays while logged out.
2. Add the URL to the README "Demo video" row and to the submission form.
