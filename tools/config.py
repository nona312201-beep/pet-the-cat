import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "web" / "data"
BUILD_WEBP = ROOT / "build" / "webp"
REVIEW = ROOT / "build" / "review"
OUT_HTML = ROOT / "web" / "index.html"
MANUAL_HEADS = ROOT / "tools" / "data" / "orange_manual_heads.json"
AUDIO_DIR = Path(os.environ["PET_AUDIO_DIR"]).expanduser().resolve() if os.environ.get("PET_AUDIO_DIR") else ROOT / "build" / "audio"
MUSIC_TRACKS = ("title", "town", "reserve", "night", "ending")
ASSETS_DIR = Path(os.environ["PET_ASSETS_DIR"]).expanduser().resolve() if os.environ.get("PET_ASSETS_DIR") else None

ANIMALS = ("orange", "tabby", "black", "tux", "calico", "puma", "tiger", "serval", "leopard")
HEADS = ("head_side", "head_front_tilt", "head_side_squint", "head_side_angry", "head_bite_back")
LAYERS = ("body", "tail", "paws", "belly", *HEADS)
