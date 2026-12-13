"""Download the four local Indic speech models and shared vocabulary."""
from pathlib import Path
from huggingface_hub import snapshot_download

if __name__ == "__main__":
    snapshot_download(
        "parismitaglobalsolutions/indicconformer-sherpa-onnx",
        revision="9721eb71eea141fae0982cfcdb9dd2e3d4953c4a",
        local_dir=Path(__file__).resolve().parents[1] / "models" / "indic",
        allow_patterns=["tokens.txt", "README.md", *[f"{lang}/model.int8.onnx" for lang in ("te","gu","kn","ml")]],
    )
