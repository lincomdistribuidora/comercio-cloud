"""Local-only speech recognition. The model must already be downloaded."""
import json
import sys
from faster_whisper import WhisperModel

model = WhisperModel(sys.argv[1], device="cpu", compute_type="int8", local_files_only=True)
segments, _ = model.transcribe(sys.argv[2], language="pt", beam_size=3, vad_filter=True)
cues = [
    {"start": round(s.start, 3), "end": round(min(s.end, 180), 3), "text": s.text.strip()}
    for s in segments if s.start < 180 and s.end > s.start and s.text.strip()
]
print(json.dumps({"cues": cues}, ensure_ascii=True))
