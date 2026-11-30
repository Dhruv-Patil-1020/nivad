<h1><img src="public/logo.png" alt="" width="63" height="56" align="absmiddle" /> निवड · Nivad</h1>

When someone understands everything but can't name what they want, Nivad speaks his own list in Marathi. He chooses with one short sound: **हा**.

Nivad संवादासाठी मदत आहे; उपचार नाही.

How it works in one line: someone taps start, Nivad speaks one thing at a time, a short sound (or a tap) marks it, Nivad reads it back, and a second short sound, or the person beside him tapping **हो**, finishes the choice.

| Send | Where it is |
|---|---|
| Code | https://github.com/Dhruv-Patil-1020/nivad |
| Live page | https://dhruv-patil-1020.github.io/nivad/ |
| Deck | `deck/Nivad-pitch.pdf` (11 pages) |
| Video | https://youtu.be/pQbZhefsIHA |

## Try it

Open the live page in Chrome. No account. No API key. A first visit starts in voice mode: Chrome asks for the microphone when you tap **सगळं विचारा — सुरू करा**.

```bash
git clone https://github.com/Dhruv-Patil-1020/nivad
cd nivad
docker compose up --build
```

Then open http://localhost:3000. That port shows this app. `.env` is not required. `.env.example` only has `NIVAD_PORT=3000`.

### Environment variables and API keys

None are required. The app has no backend, no API key and no `.env`. The only variable anywhere is the optional `NIVAD_PORT` (host port for Docker, default 3000), listed in `.env.example`. The build-time `VITE_BASE` is used only to publish the GitHub Pages copy under `/nivad/`.

On this machine: `npm ci`, then `npm run dev`.

If this browser already has an older list, open **सेटिंग्ज** and tap **डेमो डेटा पुन्हा भरा** once so the pictures load.

| Use it | What it does | Try it |
|---|---|---|
| Choose by sound | The default on a first visit. A short sound marks the item on screen. Nivad reads it back, and a second short sound, or a tap on **हो**, finishes the choice. | Allow the microphone, tap start, say **हा** when the right item is showing, say **हा** again at **बरोबर?** (or tap **हो**). |
| Choose by touch | No microphone. Tap the spoken item, then **हो**. | The one-minute steps below. |
| Make the list his | Add a photo and a recording of the name in the family's voice. | Open **वस्तू**, then add an item. |

### One minute, by voice

1. Open the live page (or http://localhost:3000) and tap **सगळं विचारा — सुरू करा**. Allow the microphone.
2. Nivad says **काय हवंय?** and then the categories. When **वापरायची वस्तू** is on screen, say **हा**.
3. When **काठी** is on screen, say **हा**. The screen shows **ऐकलं** and **हे?**, then Nivad says **काठी** and shows **बरोबर?** on screen.
4. Say **हा** again, or tap **हो**. The result line reads **आबांनी हे निवडलं**.

If the microphone is refused, the screen offers **स्पर्श वापरा**. That moves this browser tab to touch for the visit only; the saved mode stays voice. **आवाज पुन्हा वापरा** on the home screen switches back.

### One minute, no microphone

1. Tap **सेटिंग्ज**, then **स्पर्शाने निवड**, then **मागे**.
2. Tap **सगळं विचारा — सुरू करा**.
3. When **वापरायची वस्तू** is on screen, tap it.
4. When **काठी** is on screen, tap it.
5. When **हो** is shown, tap it.

The result line reads **आबांनी हे निवडलं**.

![Result after a touch run chooses काठी. Playwright screenshot, not a photograph of a person.](docs/screenshots/stage3-result.png)

What to look for: the page is in Marathi, the first button is **सगळं विचारा — सुरू करा**, and the stick, water, tea, and doctor rows have pictures. On the public page, **मुलगा**, **सून**, and **नातू** stay icons.

On 30 Nov 2026 a fresh Chrome visit to the live page loaded the stick picture from `/nivad/demo/stick.jpg`. The longer check log is `docs/SESSION_HANDOFF.md`. A real room, including with a television on, has not been counted.

## Who it is for

A person who understands the question and cannot say the name of the thing he wants, and the family member sitting with him. The list is his: a stick, water, tea, someone to call. The family stops guessing one idea after another.

## How a run goes

With nothing confirmed yet, the spoken order is **वापरायची वस्तू**, **खाणं-पिणं**, **शरीर-आराम**, **माणूस**, then **दुसरं काही**. Among things to use, **काठी** is first.

A sound shows **ऐकलं** and **हे?**. A tap goes straight to **हे?**. Nivad then reads it back, for example **काठी… बरोबर?**. **नाही**, or waiting too long, does not store a confirmed choice. **थांबा**, or Escape, returns home.

A sound while Nivad is asking **बरोबर?** finishes the choice. The result stays on screen and the microphone turns off. Waiting without a sound does not finish it.

## Pictures and voice

The demo list has neutral pictures for the things to use, the food, the comfort rows, and **डॉक्टर**. **मुलगा**, **सून**, and **नातू** stay icons in the Docker and live-page builds. Real family photos are added locally by each family, on their own device, in **वस्तू**. A developer machine can also hold the gitignored files `public/demo/son.jpg`, `daughter-in-law.jpg`, and `grandson.jpg`; they are not in the repository, are excluded from the Docker image (`.dockerignore`), and are removed from the live-page build by `scripts/deploy-pages.sh`.

The voice used is, in order: a family recording if one was saved, then the committed Marathi clip, then a Marathi browser voice, then a short tone. An English voice is not used. The clips are synthetic, from Indic Tiny TTS Marathi, male voice `mr_lim_M`, approved by listening on 2026-11-30. The model is not in the app and not in the Docker image. There is no API key and no speech service. Credit is in `ATTRIBUTION.md`.

Typing is not required for a choice.

## What it does not do

- It does not recognise words. A sound is a sound, not a sentence.
- It can't yet tell हा from a cough.
- Silence does not finish a choice. A short sound during **बरोबर?** does, so a cough at that moment would too. **नाही** moves to the next thing.
- It does not send the list, the photos, or the microphone audio to a server. They stay in this browser (IndexedDB, name `nivad`).
- The microphone needs HTTPS or localhost. A phone that opens the laptop over plain HTTP will not get it. If permission is refused, the screen offers **स्पर्श वापरा** for that visit only.
- There is no separate hardware switch.
- The demo video is https://youtu.be/pQbZhefsIHA.

Nivad is not for a medical decision or for consent.

## Where the detail lives

`docs/ACCEPTANCE_CRITERIA.md` and `docs/SESSION_HANDOFF.md` hold the check log. `docs/AUDIO_TEST_LOG.md` is the empty room log. Licences are `docs/LICENCES.md` and `ATTRIBUTION.md`. The source licence is MIT (`LICENSE`). The deck is `deck/Nivad-pitch.pdf`.

The build was done with AI coding agents in Cursor. Prompts were dictated with Wispr Flow.
