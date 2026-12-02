import json

from PIL import Image, ImageDraw

from config import ASSETS_DIR, HEADS, MANUAL_HEADS, REVIEW


def place_heads(measured, animals):
    manual = json.loads(MANUAL_HEADS.read_text(encoding="utf-8"))
    orange = measured["orange"]
    orange_scale = orange["head_side"]["k"]
    corrections = {}
    for name in HEADS:
        p = manual[name]
        cx = p["mx"] + (768 - p["ax"]) * p["k"]
        cy = p["my"] + (768 - p["ay"]) * p["k"]
        reference = orange[name]
        corrections[name] = (
            p["k"] / reference["k"],
            (cx - reference["cx"]) / orange_scale,
            (cy - reference["cy"]) / orange_scale,
        )

    placements = {}
    for animal in animals:
        reference = measured[animal]
        scale = reference["head_side"]["k"]
        heads = {}
        for name in HEADS:
            ratio, dx, dy = corrections[name]
            head = reference[name]
            heads[name] = dict(
                k=round(head["k"] * ratio, 4), ax=768, ay=768,
                mx=round(head["cx"] + dx * scale, 1),
                my=round(head["cy"] + dy * scale, 1),
            )
        heads["_headbox"] = reference["_headbox"]
        placements[animal] = heads
    return placements


def composite(animal, name, placement):
    body = Image.open(ASSETS_DIR / animal / "body_neck.png").convert("RGBA")
    scale = placement["k"]
    size = round(1536 * scale)
    head = Image.open(ASSETS_DIR / animal / f"{name}.png").convert("RGBA")
    head = head.resize((size, size), Image.Resampling.LANCZOS)
    image = Image.new("RGBA", (2048, 1024), (150, 165, 185, 255))
    image.alpha_composite(body)
    image.alpha_composite(head, (
        round(placement["mx"] - placement["ax"] * scale),
        round(placement["my"] - placement["ay"] * scale),
    ))
    return image


def save_previews(placements):
    REVIEW.mkdir(parents=True, exist_ok=True)
    rows = list(placements)
    for part, names in (("a", rows[:5]), ("b", rows[5:])):
        if not names:
            continue
        image = Image.new("RGB", (90 + len(HEADS) * 300, len(names) * 250), "white")
        draw = ImageDraw.Draw(image)
        for i, animal in enumerate(names):
            draw.text((4, i * 250 + 110), animal, fill="black")
            for j, name in enumerate(HEADS):
                cell = composite(animal, name, placements[animal][name])
                cell = cell.crop((0, 0, 1000, 830)).resize((300, 249)).convert("RGB")
                image.paste(cell, (90 + j * 300, i * 250))
        image.save(REVIEW / f"place_{part}.jpg", quality=85)
