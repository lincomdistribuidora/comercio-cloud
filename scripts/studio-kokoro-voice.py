"""Optional local Kokoro 82M bridge. Prepare explicitly; synthesis never uses the network."""
import base64
import contextlib
import io
import json
import math
import os
import re
from pathlib import Path
import sys
import wave

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".orbita-local" / "kokoro-cache"
MARKER = CACHE / "ready-v1.json"
VOICES = ("pm_alex", "pm_santa", "pf_dora")
MAX_SAMPLES = 24_000 * 540


def configure(prepare):
    CACHE.mkdir(parents=True, exist_ok=True)
    os.environ["HF_HOME"] = str(CACHE)
    os.environ["HF_HUB_CACHE"] = str(CACHE / "hub")
    os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
    os.environ["HF_HUB_OFFLINE"] = "0" if prepare else "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "0" if prepare else "1"


def pipeline():
    from kokoro import KPipeline
    return KPipeline(lang_code="p", repo_id="hexgrad/Kokoro-82M", device="cpu")


def safe_segments(engine, text):
    """Avoid Kokoro's phoneme-limit truncation; preserve words and sentence breaks."""
    def split(segment):
        segment = segment.strip()
        if not segment:
            return
        phonemes, _ = engine.g2p(segment)
        if len(phonemes or "") <= 500:
            if phonemes:
                yield segment
            return
        words = segment.split()
        if len(words) < 2:
            raise ValueError("Uma palavra excede o limite de fonemas.")
        midpoint = len(words) // 2
        yield from split(" ".join(words[:midpoint]))
        yield from split(" ".join(words[midpoint:]))
    for segment in re.split(r"(?<=[.!?])\s+|\n+", text):
        yield from split(segment)


def wav_audio(engine, text, voice, speed):
    import numpy as np
    output = io.BytesIO()
    count = 0
    peak = 0.0
    with wave.open(output, "wb") as writer:
        writer.setnchannels(1)
        writer.setsampwidth(2)
        writer.setframerate(24_000)
        results = (result for segment in safe_segments(engine, text)
                   for result in engine(segment, voice=voice, speed=speed))
        for _, _, audio in results:
            if audio is None:
                continue
            samples = audio.detach().cpu().numpy().reshape(-1)
            if not np.isfinite(samples).all():
                raise ValueError("A voz gerou amostras inválidas.")
            if samples.size:
                peak = max(peak, float(np.max(np.abs(samples))))
            count += len(samples)
            if count > MAX_SAMPLES:
                raise ValueError("A fala ultrapassou a duração máxima.")
            writer.writeframes((np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes())
    if count == 0 or peak < 0.0001:
        raise ValueError("Kokoro não gerou áudio.")
    return output.getvalue()


def prepare():
    configure(True)
    MARKER.unlink(missing_ok=True)
    engine = pipeline()
    for voice in VOICES:
        print("Verificando voz " + voice, flush=True)
        wav_audio(engine, "Olá! Esta é uma voz de teste do Órbita.", voice, 1.0)
    MARKER.write_text(json.dumps({"version": 1, "voices": VOICES}), encoding="utf-8")
    print("Kokoro preparado. As três vozes estão disponíveis para uso offline.", flush=True)


def synthesize():
    configure(False)
    request = json.loads(sys.stdin.buffer.read(20_001).decode("utf-8"))
    voice = request.get("voiceId", "").removeprefix("kokoro:")
    text = request.get("text")
    speed = request.get("rate")
    if (request.get("action") != "synthesize" or voice not in VOICES
            or not isinstance(text, str) or not text.strip() or len(text) > 1500
            or not isinstance(speed, (int, float)) or not math.isfinite(speed)
            or not 0.65 <= speed <= 1.4):
        raise ValueError("Solicitação Kokoro inválida.")
    if not MARKER.is_file():
        raise ValueError("Prepare o Kokoro localmente antes de gerar uma fala.")
    with contextlib.redirect_stdout(sys.stderr):
        audio = wav_audio(pipeline(), text, voice, speed)
    print(json.dumps({"wav": base64.b64encode(audio).decode("ascii")}), flush=True)


if __name__ == "__main__":
    # Setup logs go to the terminal; the bridge reserves stdout for JSON.
    if sys.argv[1:] == ["--prepare"]:
        prepare()
    elif not sys.argv[1:]:
        try:
            synthesize()
        except Exception as error:
            print(type(error).__name__, file=sys.stderr)
            print(json.dumps({"error": "Falha na síntese Kokoro offline. Verifique a preparação local e tente uma fala menor."}), flush=True)
    else:
        sys.exit("Uso: studio-kokoro-voice.py [--prepare]")
