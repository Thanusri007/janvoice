"""CPU-only IndicConformer decoding for explicit regional language selections."""
from pathlib import Path
from io import BytesIO
from functools import lru_cache
import unicodedata

import numpy as np

from faster_whisper.audio import decode_audio
from app.config import settings
from app.utils.errors import JanVoiceError

INDIC = {"gu", "kn", "ml", "te"}


@lru_cache(maxsize=1)
def recognizer(directory: Path, language: str):
    import sherpa_onnx
    model = directory / language / "model.int8.onnx"
    tokens = directory / "tokens.txt"
    if not model.is_file() or not tokens.is_file():
        raise JanVoiceError("INDIC_MODEL_MISSING", "Install the regional speech model with scripts/download_indic.py.", 503)
    return sherpa_onnx.OfflineRecognizer.from_nemo_ctc(
        model=str(model), tokens=str(tokens), num_threads=2,
    )


def decode_indic(path: Path | BytesIO, language: str) -> tuple[str, float]:
    samples = decode_audio(str(path) if isinstance(path, Path) else path, sampling_rate=16000)
    engine = recognizer(Path(settings.whisper_model_dir).parent / "indic", language)
    stream = engine.create_stream()
    # Padding short form answers can suppress an initial syllable or digit.
    stream.accept_waveform(16000, samples if isinstance(path, BytesIO) else np.pad(samples, (5600, 5600)))
    engine.decode_stream(stream)
    transcript = unicodedata.normalize("NFC", stream.result.text.strip())
    if not transcript:
        raise JanVoiceError("TRANSCRIPTION_EMPTY", "No words were recognized. Record your answer again.", 422)
    return transcript, len(samples) / 16000
