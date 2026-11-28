# निवड — Nivad

A Marathi-first communication aid for someone who understands speech but cannot say what he wants.

Nivad संवादासाठी मदत आहे; उपचार नाही.

## Run with Docker

```bash
docker compose up --build
```

Open http://localhost:3000.

The microphone works on http://localhost:3000 and on HTTPS. On a phone opening `http://<laptop-ip>:3000`, browsers block the microphone.

## Run for development

```bash
npm ci
npm run dev
```

## Status

Work in progress. The saved response mode stays `voice-caregiver-confirm`. In this build the microphone is not armed yet, so voice modes follow the same touch path until the switch arrives.

## Test timing

`?testTiming=1` caps a spoken clip at 300 ms and sets the listen window to 2.5 seconds. It does nothing unless that parameter is present.

`&mode=touch`, `voice`, `voice-caregiver-confirm`, or `caregiver` changes the response mode only when `testTiming=1` is also in the URL. Playwright’s touch specs use `/?testTiming=1&mode=touch`, so they never ask for the microphone. A normal visit ignores both and keeps the saved settings.
