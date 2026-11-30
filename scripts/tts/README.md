# Marathi clip generation

Piper runs here, on a machine with Python. Docker never installs it.

The clips committed in `public/audio/mr/` on 2026-11-30 are **not** this script’s output. They are Indic Tiny TTS Marathi, male voice `mr_lim_M`. See `ATTRIBUTION.md` and D20. Running `--mode clips` overwrites that set with Piper.

## Environment

```bash
uv venv -p 3.13 scripts/tts/.venv
uv pip install --python scripts/tts/.venv/bin/python piper-tts==1.8.0
```

`scripts/tts/.venv/` and `scripts/tts/.cache/` are gitignored.

## Voice

- Model: `mr_IN-google-medium`
- Repository: https://huggingface.co/rhasspy/piper-voices
- Pinned commit (`sha` from the Hugging Face model API): `7d1912925c997866f80a3948d2122926c87a6058`
- Download: `/resolve/7d1912925c997866f80a3948d2122926c87a6058/mr/mr_IN/google/medium/`
- `mr_IN-google-medium.onnx` sha256: `c6a6e32a2e0791e0651a2df6758c46d06f1edf7c7041a0c2671657836343ccf0`
- `mr_IN-google-medium.onnx.json` sha256: `69f67397abae6715d0f44366437817d7cbf8b3d72fe293be07d712f5979b05cc`
- Cached under `scripts/tts/.cache/` and reused if present
- Synthesis uses `SynthesisConfig(speaker_id=…, length_scale=1.1)` from Piper 1.8.0 (`synthesize_wav`)

Speaker ids are 0–8. Speaker **3** (`mrt_02624`) was the committed voice on 2026-11-29. D20 replaced those files. Backup speaker **0** (`mrt_01523`) is still at `/tmp/nivad-mr-backup-speaker0-20261129`. Speaker 3 is at `/tmp/nivad-mr-backup-speaker3-20261130`.

Samples for "काय हवंय?", "वापरायची वस्तू", and "काठी… बरोबर?" are written to `assets-incoming/speakers/` by:

```bash
scripts/tts/.venv/bin/python scripts/tts/generate_clips.py --mode samples
```

Regenerate a Piper set, which replaces the Indic Tiny clips:

```bash
scripts/tts/.venv/bin/python scripts/tts/generate_clips.py --mode clips --speaker 3
```

That writes 22,050 Hz mono mp3 at about 64 kbps, loudness-normalised to −16 LUFS, plus `public/audio/mr/manifest.json`.
