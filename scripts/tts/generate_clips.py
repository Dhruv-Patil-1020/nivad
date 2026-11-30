#!/usr/bin/env python3
"""Offline Piper generation. Not used by Docker.

Mode samples: one WAV per speaker (0–8) for three phrases, under assets-incoming/speakers/.
Mode clips: every phrases.json line for one speaker, loudness-normalised mp3 in public/audio/mr/.
The committed clips are Indic Tiny TTS male `mr_lim_M` as of D20 (2026-11-30).
Running `--mode clips` overwrites `public/audio/mr/` with Piper.
Backup speaker is 0. Speaker 3 is backed up outside the repo.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
import wave
from pathlib import Path
from urllib.request import urlretrieve

from piper import PiperVoice
from piper.config import SynthesisConfig

VOICE_COMMIT = "7d1912925c997866f80a3948d2122926c87a6058"
VOICE_FILES = ("mr_IN-google-medium.onnx", "mr_IN-google-medium.onnx.json")
VOICE_URL = (
    "https://huggingface.co/rhasspy/piper-voices/resolve/"
    f"{VOICE_COMMIT}/mr/mr_IN/google/medium"
)
LENGTH_SCALE = 1.1

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CACHE = HERE / ".cache"
PHRASES = HERE / "phrases.json"

SAMPLES = (
    ("prompt_what", "काय हवंय?"),
    ("cat_use", "वापरायची वस्तू"),
    ("readback", "काठी… बरोबर?"),
)


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def ensure_voice() -> Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    for name in VOICE_FILES:
        dest = CACHE / name
        if dest.exists() and dest.stat().st_size > 0:
            continue
        urlretrieve(f"{VOICE_URL}/{name}", dest)
    for name in VOICE_FILES:
        print(f"{name} sha256 {sha256(CACHE / name)}")
    return CACHE / VOICE_FILES[0]


def synthesise(voice: PiperVoice, text: str, path: Path, speaker: int) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as handle:
        voice.synthesize_wav(
            text,
            handle,
            syn_config=SynthesisConfig(speaker_id=speaker, length_scale=LENGTH_SCALE),
        )


def duration_ms(path: Path) -> int:
    with wave.open(str(path), "rb") as handle:
        return int(round(handle.getnframes() / handle.getframerate() * 1000))


def mode_samples(voice: PiperVoice) -> None:
    out = ROOT / "assets-incoming" / "speakers"
    for speaker in range(9):
        for key, text in SAMPLES:
            synthesise(voice, text, out / f"spk{speaker}_{key}.wav", speaker)
    print("Play with:")
    for speaker in range(9):
        for key, _text in SAMPLES:
            print(f"afplay {out / f'spk{speaker}_{key}.wav'}")


def mode_clips(voice: PiperVoice, speaker: int) -> None:
    phrases = json.loads(PHRASES.read_text(encoding="utf-8"))
    public = ROOT / "public" / "audio" / "mr"
    public.mkdir(parents=True, exist_ok=True)
    tmp = CACHE / "wav"
    tmp.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, dict[str, object]] = {}
    for phrase in phrases:
        key = phrase["key"]
        wav = tmp / f"{key}.wav"
        synthesise(voice, phrase["text"], wav, speaker)
        mp3 = public / f"{key}.mp3"
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(wav),
                "-af",
                "loudnorm=I=-16:TP=-1.5:LRA=11",
                "-ac",
                "1",
                "-ar",
                "22050",
                "-b:a",
                "64k",
                str(mp3),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        manifest[key] = {"file": mp3.name, "text": phrase["text"], "ms": duration_ms(wav)}
    (public / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"wrote {len(manifest)} clips to {public}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=("samples", "clips"), required=True)
    parser.add_argument("--speaker", type=int)
    args = parser.parse_args()
    if args.mode == "clips" and args.speaker is None:
        raise SystemExit("clips mode needs --speaker")
    model = ensure_voice()
    voice = PiperVoice.load(model)
    if args.mode == "samples":
        mode_samples(voice)
    else:
        mode_clips(voice, args.speaker)


if __name__ == "__main__":
    main()
