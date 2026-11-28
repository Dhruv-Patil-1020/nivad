# Risk register

L = likelihood, I = impact (H/M/L). Grok copies this into `docs/RISK_REGISTER.md` in Stage 0 and updates the Status column at each stage.

| # | Risk | L | I | Mitigation | Owner | Trigger to act | Status |
|---|---|---|---|---|---|---|---|
| R1 | Docker daemon not running; compose checks impossible | H | H | `open -a Docker`; wait for `docker info`; recovery prompt R1 | Dhruv | Stage 0 report | Open — daemon was running at Stage 0 (`docker info` Server 29.8.1, 2026-11-28 22:13 IST). Risk stays open if Docker Desktop stops before a later stage |
| R2 | Microphone switch false-triggers from TV, talking, fan | H | H | Max-burst-duration rule, adaptive floor, half-duplex gating, two-stage confirmation, `voice-caregiver-confirm` default if measurements are weak | Grok + Dhruv | > 0 false confirmed requests in TV test | Open — detector rules and the caregiver-confirm default are in. Playwright `tv-babble.wav` with suppression off: 0 confirms. A noise-only file with suppression on did confirm काठी once. Room TV count is not taken |
| R3 | App's own audio triggers the switch | M | H | Web Audio playback with exact `ended`, 400 ms tail guard, echo cancellation; Playwright + manual test | Grok | Any self-trigger in 20 prompts | Open — unit test holds the switch disarmed during playback and for 400 ms after. The 20-prompt room check is not done |
| R4 | Person's real response is missed (soft voice, distance) | M | H | Calibration per device, adjustable margin and listen time, touch and caregiver fallback always on screen | Grok | < 16/20 detections in quiet room | Open — calibration and the 2–8 s slider exist. The 20-trial count is not done |
| R5 | Fake-mic Playwright tests don't receive audio | M | M | Use installed Chrome (`channel: 'chrome'`), `%noloop`, absolute WAV paths, 48 kHz mono 16-bit; recovery prompt R7 | Grok | Stage 4 | Mitigated 2026-11-29 — spike on `ha-burst.wav`: quiet max about −88 dBFS, burst max −18.2 dBFS. `npx playwright test` 30 passed, including the mic projects |
| R6 | Piper fails to install or generate | M | M | Python 3.13 via `uv`, `piper-tts==1.8.0` (tested 27 Nov); fall back to family recordings and the two clips already in `~/Documents/wispr-round2/samples` | Grok | Stage 5 | Open |
| R7 | Marathi clip pronunciation sounds wrong | M | M | Dhruv reviews 9 speakers; family recordings preferred; strings reviewed before generation | Dhruv | Stage 5 review | Open |
| R8 | Marathi grammar errors in UI text or result sentence | M | M | Gender-neutral phrasings ("आबांनी हे निवडलं", "हे हवंय"); `docs/MARATHI_STRINGS.md` review | Dhruv | Any string flagged | Open |
| R9 | Browser picks an English TTS voice | M | H (dignity) | Strict `lang.startsWith('mr')` filter, unit test, visual-only fallback | Grok | Unit test fail | Open |
| R10 | Mic blocked on phone over plain HTTP LAN | H | M | Document; HTTPS live link or `adb reverse` | Grok (README) | Phone testing | Open |
| R11 | Tailwind v4 / Vite 8 / Vitest 5 config differences from older tutorials | M | M | Follow current official docs; pin exact versions; recovery prompts R3/R4 | Grok | Build or test config errors | Open |
| R12 | Agent claims success without running commands, or deletes failing tests | M | H | Master prompt rules; evidence required in handoff; independent final audit | Dhruv | Any unverifiable claim | Open |
| R13 | Scope creep (LLM features, extra screens) consumes the schedule | M | H | P0/P1/P2 and cut rules; recovery prompt R17 | Dhruv | Behind schedule at any gate | Open |
| R14 | IndexedDB data lost (Safari eviction) or bloated by large photos | L | M | Resize photos; `navigator.storage.persist()`; demo reset; note Safari 7-day eviction in README | Grok | — | Open |
| R15 | Judges read the switch as "not real voice" | M | M | Clear framing: the person answers by speaking; honest explanation of sound detection vs recognition; caregiver voice recording; spoken Marathi output | Dhruv (video/deck) | — | Open |
| R16 | Privacy or dignity harm (grandfather on camera, medical claims) | L | H | Role-played demo labelled; no faces of family in repo; disclaimer; claims list in `docs/MARATHI_STRINGS.md` and README | Dhruv | — | Open |
| R17 | Deadline ambiguity (press release said 29 Nov; dashboard and live page say 30 Nov) | L | H | Submit by Mon 19:00 IST; confirm dashboard once on Sunday | Dhruv | — | Open |
| R18 | GitHub Pages base-path breaks assets/audio | M | L | `base: process.env.VITE_BASE ?? '/'`; workflow sets `/nivad/`; test live URL; skip if broken | Grok | S-LIVE | Open |
| R19 | Context drift in a long Grok session (forgets constraints) | M | M | Persistent docs; re-anchor prompt R16; commit after each stage | Dhruv | Contradictory edits | Open |
| R20 | Android Chrome mic contention between switch, recorder and speech recognition | M | M | Single mic owner at a time; stop switch stream before recording/recognition | Grok | Stage 2/4/7 | Open for speech recognition (Stage 7). Recorder path mitigated 2026-11-29: `claimExclusive('recorder')` stops the switch stream before `getUserMedia` |
