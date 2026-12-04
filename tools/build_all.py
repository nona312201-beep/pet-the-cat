import base64
import json
import subprocess

from config import ANIMALS, BUILD_WEBP, LAYERS, ROOT, DATA_DIR


def embedded_webp(path):
    data = path.read_bytes()
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise OSError(f"無法內嵌 WebP：{path}")

    # 備份的素材含額外的 C2PA 區塊。v2.0 HTML 只內嵌遊戲需要的 WebP。
    chunks = []
    offset = 12
    while offset < len(data):
        size = int.from_bytes(data[offset + 4:offset + 8], "little")
        end = offset + 8 + size + size % 2
        if offset + 8 > len(data) or end > len(data):
            raise OSError(f"WebP 區塊不完整：{path}")
        if data[offset:offset + 4] != b"C2PA":
            chunks.append(data[offset:end])
        offset = end

    contents = b"WEBP" + b"".join(chunks)
    return b"RIFF" + len(contents).to_bytes(4, "little") + contents


def image_uri(path):
    return "data:image/webp;base64," + base64.b64encode(embedded_webp(path)).decode("ascii")


def build(output):
    assets = {"common": {"hand": image_uri(BUILD_WEBP / "common" / "hand.webp")}}
    for animal in ANIMALS:
        assets[animal] = {
            layer: image_uri(BUILD_WEBP / animal / f"{layer}.webp") for layer in LAYERS
        }

    cfg = json.loads((DATA_DIR / "cfg.json").read_text(encoding="utf-8"))
    app = ROOT / "web" / "app"
    output_js = subprocess.run(
        ["node", str(ROOT / "tools" / "bundle.cjs")],
        check=True,
        stdout=subprocess.PIPE,
    ).stdout.decode("utf-8")
    stylesheet = (app / "style.css").read_text(encoding="utf-8")
    template = (app / "index.html").read_text(encoding="utf-8")
    template = template.replace("__APP_CSS__", stylesheet).replace("__APP_JS__", output_js)
    html = template.replace("__ASSETS__", json.dumps(assets)).replace("__CFG__", json.dumps(cfg))
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(html.encode("utf-8"))
