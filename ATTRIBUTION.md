# Attribution

Nivad generates Marathi speech offline and commits the clips. The container does not run Piper or Python.

- **Piper** (`piper-tts` 1.8.0, GPL-3.0) is an offline generation tool. The program is not distributed with Nivad. Generated audio is not a derivative of the Piper source.
- **Voice** `mr_IN-google-medium` from [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices) at commit `7d1912925c997866f80a3948d2122926c87a6058`. Nine speakers, 22,050 Hz. Trained on OpenSLR-64 Marathi, **CC BY-SA 4.0**.
- **Generated clips** in `public/audio/mr/` are licensed **CC BY-SA 4.0**. The committed set uses speaker id 0, chosen temporarily without a listening session. Family review of `docs/MARATHI_STRINGS.md` is still open.
- **Font** Noto Sans Devanagari, SIL Open Font License 1.1.
- **Demo photos**, when added, are by Dhruv Patil under **CC BY 4.0**. No photos of faces. None are in the repository yet.
