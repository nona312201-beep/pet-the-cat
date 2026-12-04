"""從翻肚 PNG 量測可摸區域，並產生與遊戲判定相同的遮色預覽。"""

import argparse
import json

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from config import ANIMALS, ASSETS_DIR, DATA_DIR, REVIEW, ROOT


MANUAL = ROOT / "tools" / "data" / "belly_manual.json"
PAW_RADIUS = 100
COLORS = {
    "head": (44, 197, 240),
    "paw": (255, 198, 65),
    "tail": (115, 220, 111),
    "belly": (238, 113, 147),
}
NAMES = {
    "orange": "橘貓", "tabby": "虎斑", "black": "黑貓", "tux": "賓士", "calico": "三花",
    "puma": "美洲獅", "tiger": "老虎", "serval": "藪貓", "leopard": "花豹",
}


def load_image(animal):
    with Image.open(ASSETS_DIR / animal / "body_belly_up.png") as original:
        image = original.convert("RGBA")
    if image.size != (2048, 1024):
        raise ValueError(f"{animal}：翻肚原圖應是 2048×1024。")
    return image


def alpha_mask(image, cutoff=128):
    return np.asarray(image.getchannel("A")) > cutoff


def auto_measure(mask):
    ys, xs = mask.nonzero()
    if not len(xs):
        raise ValueError("翻肚原圖找不到不透明區域。")

    x0, x1 = int(xs.min()), int(xs.max())
    width = x1 - x0
    cy = round((int(ys.min()) + int(ys.max())) / 2)

    # 在右半側尋找從軀幹到細尾的最大下降，避免使用固定尾巴比例。
    thickness = mask.sum(axis=0)
    radius = max(12, round(width * 0.018))
    smooth = np.convolve(thickness, np.ones(2 * radius + 1) / (2 * radius + 1), mode="same")
    tx0, tx1 = x0 + round(width * .55), x0 + round(width * .91)
    tail_x = tx0 + int(np.argmin(smooth[tx0+radius:tx1+radius] - smooth[tx0-radius:tx1-radius]))

    # 左側的頭部輪廓以實際像素估計圓心與半徑，排除細鬚及少量邊緣像素。
    face = xs < x0 + width * .285
    if not np.any(face):
        raise ValueError("找不到頭部輪廓。")
    head = [round(float(np.median(xs[face]))), round(float(np.median(ys[face])))]
    distances = np.hypot(xs[face] - head[0], ys[face] - head[1])
    head_radius = round(float(np.percentile(distances, 89)))

    # 兩對爪分開搜尋。沿輪廓找上、下突出區，再往肢體內側取落點。
    paws = []
    for start, end in ((.25, .47), (.60, .86)):
        low = x0 + round((tail_x - x0) * start / .76)
        high = min(tail_x, x0 + round((tail_x - x0) * end / .76))
        for direction in (-1, 1):
            portion = (xs >= low) & (xs < high) & ((ys - cy) * direction > 0)
            if not np.any(portion):
                raise ValueError("翻肚輪廓找不到四爪的候選落點。")
            distances = (ys[portion] - cy) * direction
            outer = distances >= np.percentile(distances, 92)
            outer_x, outer_y = xs[portion][outer], ys[portion][outer]
            px = round(float(np.median(outer_x)))
            py = round(float(np.median(outer_y))) - direction * 55
            # 端點附近的輪廓有斜率時，收斂到最接近的實體像素。
            candidates_y, candidates_x = ys[portion], xs[portion]
            nearest = np.argmin((candidates_x - px)**2 + (candidates_y - py)**2)
            paws.append([int(candidates_x[nearest]), int(candidates_y[nearest])])
    if len(set(map(tuple, paws))) != 4:
        raise ValueError("翻肚輪廓的四爪候選落點重複。")
    return dict(cy=cy, head=head, headR=head_radius, paws=paws, tailX=tail_x)


def load_overrides():
    return json.loads(MANUAL.read_text(encoding="utf-8"))


def measure_image(image, overrides):
    mask = alpha_mask(image)
    automatic = auto_measure(mask)
    result = {**automatic, **overrides.get("zones", {})}
    for x, y in (result["head"], *result["paws"]):
        if not (0 <= x < mask.shape[1] and 0 <= y < mask.shape[0] and mask[y, x]):
            raise ValueError(f"座標 ({x}, {y}) 沒有落在動物輪廓內。")
    return automatic, result


def measure_belly(animal):
    return measure_image(load_image(animal), load_overrides().get(animal, {}))[1]


def zone_masks(image, zones):
    solid = alpha_mask(image, cutoff=39)
    y, x = np.ogrid[:image.height, :image.width]
    hx, hy = zones["head"]
    head = solid & ((x - hx)**2 + (y - hy)**2 < zones["headR"]**2)
    paws = np.zeros_like(solid)
    for px, py in zones["paws"]:
        paws |= (x - px)**2 + (y - py)**2 < PAW_RADIUS**2
    paws &= solid & ~head
    tail = solid & ~head & ~paws & (x > zones["tailX"])
    return dict(head=head, paw=paws, tail=tail, belly=solid & ~head & ~paws & ~tail)


def font():
    for name in ("msjh.ttc", "NotoSansCJK-Regular.ttc"):
        try:
            return ImageFont.truetype(name, 28)
        except OSError:
            pass
    return ImageFont.load_default()


def make_preview(image, animal, zones):
    canvas = Image.new("RGBA", image.size, (240, 230, 216, 255))
    canvas.alpha_composite(image)
    masks = zone_masks(image, zones)
    color = np.zeros((image.height, image.width, 4), np.uint8)
    for key, mask in masks.items():
        color[mask] = (*COLORS[key], 63)
    canvas.alpha_composite(Image.fromarray(color))

    draw = ImageDraw.Draw(canvas)
    hx, hy = zones["head"]
    r = zones["headR"]
    draw.ellipse((hx-r, hy-r, hx+r, hy+r), outline=COLORS["head"], width=8)
    for x, y in zones["paws"]:
        r = PAW_RADIUS
        draw.ellipse((x-r, y-r, x+r, y+r), outline=COLORS["paw"], width=8)
        draw.ellipse((x-12, y-12, x+12, y+12), fill=COLORS["paw"], outline="#4e3522", width=2)
    tail_rows = np.nonzero(masks["tail"].any(axis=1))[0]
    line = zones["tailX"]
    draw.line((line, int(tail_rows.min())-45, line, int(tail_rows.max())+45),
              fill=COLORS["tail"], width=9)
    belly_box = Image.fromarray(masks["belly"]).getbbox()
    draw.rectangle(belly_box, outline=COLORS["belly"], width=5)
    photo = canvas.convert("RGB").resize((1024, 512), Image.Resampling.LANCZOS)
    card = Image.new("RGB", (1024, 558), "#f0e6d8")
    card.paste(photo, (0, 46))
    label = font()
    label_text = animal if not isinstance(label, ImageFont.FreeTypeFont) else NAMES[animal]
    ImageDraw.Draw(card).text((16, 5), label_text, font=label, fill="#402e25")
    return card


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--animals", choices=ANIMALS, nargs="+", default=ANIMALS)
    args = parser.parse_args()
    if not ASSETS_DIR or not ASSETS_DIR.is_dir():
        parser.error("請設定 PET_ASSETS_DIR 指向九隻動物的 PNG 原圖目錄。")

    overrides = load_overrides()
    config_path = DATA_DIR / "cfg.json"
    cfg = json.loads(config_path.read_bytes())
    output = REVIEW / "belly"
    output.mkdir(parents=True, exist_ok=True)
    measurements = {}
    cards = []
    try:
        for animal in args.animals:
            image = load_image(animal)
            manual = overrides.get(animal, {})
            automatic, result = measure_image(image, manual)
            measurements[animal] = {
                "old": cfg[animal]["belly"], "automatic": automatic, "result": result,
                "notes": manual.get("notes", ""),
            }
            cards.append((animal, make_preview(image, animal, result)))
            cfg[animal]["belly"] = result
    except (OSError, ValueError) as error:
        parser.error(f"{animal} 的翻肚輪廓需要複核：{error}")

    for animal, card in cards:
        card.save(output / f"{animal}.png")
    if tuple(args.animals) == ANIMALS:
        overview = Image.new("RGB", (1920, 1047), "#f0e6d8")
        for index, (_, card) in enumerate(cards):
            overview.paste(card.resize((640, 349), Image.Resampling.LANCZOS),
                           (index % 3 * 640, index // 3 * 349))
        overview.save(output / "overview.png")
    (output / "measurements.json").write_text(
        json.dumps(measurements, ensure_ascii=False, indent=2) + "\n", encoding="utf-8",
    )
    config_path.write_bytes(json.dumps(cfg).encode("utf-8"))
    print(f"已量測 {len(cards)} 隻動物的翻肚區域。預覽位於 {output}")


if __name__ == "__main__":
    main()
