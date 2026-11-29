# निवड · Nivad

When someone understands everything but can't name what they want, Nivad speaks his own list in Marathi. He chooses with one short sound: **हा**.

Nivad संवादासाठी मदत आहे; उपचार नाही.

## Try it

Open https://dhruv-patil-1020.github.io/nivad/ in Chrome. No account. No API key.

On a new machine:

```bash
git clone https://github.com/Dhruv-Patil-1020/nivad
cd nivad
docker compose up --build
```

Then open http://localhost:3000. The app is what that port shows. `.env` is not required. `.env.example` only has `NIVAD_PORT=3000`.

On this machine, for development: `npm ci`, then `npm run dev`.

If this browser already has an older copy of the list, open **सेटिंग्ज** and tap **डेमो डेटा पुन्हा भरा** once so the pictures load.

### One minute, no microphone

1. Tap **सेटिंग्ज**, then **स्पर्शाने निवड**, then **मागे**.
2. Tap **काय हवंय? — सुरू करा**.
3. When **वापरायची वस्तू** is on screen, tap it.
4. When **काठी** is on screen, tap it.
5. When **हो** is shown, tap it.

The result line reads **आबांनी हे निवडलं**.

![Result after a touch run chooses काठी. Playwright screenshot, not a photograph of a person.](docs/screenshots/stage3-result.png)

The saved default is not this touch path. It asks for the microphone. A short sound can mark a choice. The person beside him still taps **हो**.

## Who it is for

A person who understands the question and cannot say the name of the thing he wants, and the family member sitting with him. The list is his: a stick, water, tea, someone to call. The family stops guessing one idea after another.

## What you can do

| | |
|---|---|
| Start | **काय हवंय? — सुरू करा** speaks the question. |
| Hear the list | Groups, then items, one at a time, in Marathi. |
| Choose | A tap, or a short sound while that item is listening. The screen shows **हे?**. |
| Confirm | Nivad reads it back, for example **काठी… बरोबर?**. The default waits for **हो**. The mode **आवाजाने निवड** lets a second sound confirm. |
| Stop | **थांबा**, or Escape, returns home. |
| Make it his | Add, edit, or delete an item. Add a photo, and record the name in the family's own voice. |

Typing is not required for a choice.

## How a run goes

With nothing confirmed yet, the spoken order is **वापरायची वस्तू**, **खाणं-पिणं**, **शरीर-आराम**, **माणूस**, then **दुसरं काही**. Among things to use, **काठी** is first.

A sound flashes **ऐकलं**, then **हे?**. A tap goes straight to **हे?**. **नाही**, or waiting too long, does not store a confirmed choice.

## Pictures and voice in this copy

The demo list has pictures for the things to use, the food, the comfort rows, and **डॉक्टर**. **मुलगा**, **सून**, and **नातू** show a picture only on a machine that has the gitignored files `public/demo/son.jpg`, `daughter-in-law.jpg`, and `grandson.jpg`. Those three files are not in the repository and not on the live page.

The voice used is, in order: a family recording if one was saved, then the committed Marathi clip, then a Marathi browser voice, then a short tone. An English voice is not used. The clips are Piper speaker 3 (`mrt_02624`), chosen on 2026-11-29. Piper is not in the app and not in the Docker image. There is no API key and no speech service.

## What it does not do

- It does not recognise words. A sound is a sound, not a sentence.
- It does not finish the choice by itself. The default still needs **हो**.
- It does not send the list, the photos, or the microphone audio to a server. They stay in this browser.
- A count from a real room, including with a television on, is not filled in. See `docs/AUDIO_TEST_LOG.md`.
- There is no separate hardware switch.
- The YouTube demo is not uploaded yet. The script is `docs/DEMO_SCRIPT_FINAL.md`. The deck is `deck/Nivad-pitch.pdf`.

## Privacy

Items, photos, recordings, history, and settings stay in IndexedDB in the browser, database name `nivad`. The microphone needs HTTPS or localhost. A phone that opens the laptop over plain HTTP will not get the microphone. If permission is refused, the screen offers **स्पर्श वापरा**.

Nivad is not for a medical decision or for consent.

## Where the detail lives

The check log is `docs/SESSION_HANDOFF.md` and `docs/ACCEPTANCE_CRITERIA.md`. Licences are `docs/LICENCES.md` and `ATTRIBUTION.md`. The source licence is MIT (`LICENSE`).

The build was done with AI coding agents in Cursor. Prompts were dictated with Wispr Flow.
