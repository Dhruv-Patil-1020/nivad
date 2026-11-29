# Audio test log

Automated rows are from this machine on 2026-11-29. They are not the bedside trials. The blank rows below are for Dhruv to fill in verbatim. Do not treat a single automated pass as reliability.

## Automated (Playwright, installed Chrome, fake WAV)

| Date | Device | Browser | Mic/distance | Condition | Trials/duration | Result | Notes |
|---|---|---|---|---|---|---|---|
| 2026-11-29 | This Mac, fake capture | Chrome via Playwright 1.65.1, `channel: 'chrome'` | `ha-burst.wav`, `%noloop`, 48 kHz mono s16 | Levels during the file | 181 frames | Quiet window max −88.1 dBFS. Burst window max −18.2 dBFS | Spike `mic-debug`. Echo cancellation on, noise suppression on, auto gain off |
| 2026-11-29 | This Mac, fake capture | Chrome via Playwright 1.65.1 | `ha-burst.wav`, `%noloop` | Independent audit rerun of `mic-spike` | 181 frames | Quiet window max −87.88 dBFS. Burst window max −18.24 dBFS | Run-to-run variation: the first spike logged −88.1 dBFS quiet. Same file, same machine |
| 2026-11-29 | same | same | `ha-burst.wav` | Item listen window | 1 run | Possible state, then read-back `काठी… बरोबर?` | `mic-ha` passed in the 30-test run |
| 2026-11-29 | same | same | `ha-ha.wav` | Select then confirm | 1 run | Result `आबांनी हे निवडलं` for काठी | `mic-haha` passed |
| 2026-11-29 | same | same | `silence.wav` | Full cycles, no tap | 1 run, 28.9 s | Paused. Possible count stayed 0 | `mic-silence` passed |
| 2026-11-29 | same | same | `tv-babble.wav`, noise suppression **on**, quiet floor −60 dB | 3 s of frames | 147 frames | 23 frames above −45 dBFS. Max −30. Min −180. Noise line did not appear in 8 s | Suppressor gates the file. An earlier noise-only file with suppression on reached a confirmed काठी |
| 2026-11-29 | same | same | `tv-babble.wav`, noise suppression **off**, quiet floor −60 dB | Armed listen | 146 frames, then the spec | 145 frames above −45 dBFS. Min −51. Max −29. Noise line shown. Result count 0. Confirm count 0 | `mic-tv` passed with suppression stored off. Product default stays on |
| 2026-11-29 | same | same | Permission replaced with `NotAllowedError` | 1 run | Error text and स्पर्श वापरा, then a touch selection of काठी | `mic-denied` passed |

## Manual checklist (not filled)

| Date | Device | Browser | Mic/distance | Condition | Trials/duration | Result | Notes |
|---|---|---|---|---|---|---|---|
| | | | | Quiet room, true "हा" at 1 m | 20 trials | | Report detected / 20 |
| | | | | Quiet room, silence | 2 min armed | | Report possible responses |
| | | | | TV at normal volume, 2 m away | 2 min armed | | Report possible responses and sustained events |
| | | | | Caregiver talking nearby | 2 min armed | | Report possible responses |
| | | | | Ceiling fan on | 2 min armed | | Report possible responses |
| | | | | App speaking (self-trigger) | 20 prompts | | Report possible responses during the tail guard |
| | | | | Full flow with TV on, no intended response | 10 runs | | False confirmed requests (target 0) |
| | | | | `noiseSuppression` on versus off | Stage 4 A/B, real room | | Record which setting is kept |
