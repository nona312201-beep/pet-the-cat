import argparse
import json
from datetime import datetime
from pathlib import Path
from shutil import copyfile
from subprocess import CalledProcessError

from build_all import build
from config import ANIMALS, ASSETS_DIR, HEADS, OUT_HTML, DATA_DIR


def load_json(name):
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


def write_json(name, data, **options):
    (DATA_DIR / name).write_bytes(json.dumps(data, **options).encode("utf-8"))


def game_config(placement, body, size):
    tail = body["tail"]
    root = body["root"]
    pivot_x, pivot_y = body["piv"]
    return {
        "heads": {name: placement[name] for name in HEADS},
        "paws": {name: body["paws"][name] for name in ("x1", "y0", "y1")},
        "tail": {
            "x": tail["x0"],
            "y": tail["cy"],
            "w": tail["x1"] - tail["x0"],
            "h": tail["ymax"] - tail["ymin"],
            "oy": round(tail["cy"] - tail["ymin"], 1),
        },
        "piv": {"x": pivot_x, "y": pivot_y},
        "hc": dict(zip(("x", "y"), body["hc"])),
        **{name: body[name] for name in ("ratio", "floor", "bbox", "root", "backY", "belly")},
        "bump": [pivot_x + 40, root + 30],
        "ramp": [pivot_x + 100, root - 100],
        "size": size,
    }


def measure_animals(animals):
    from measure2 import measure
    from measure_body import measure_body
    from place import place_heads, save_previews

    cfg = load_json("cfg.json")
    placements = load_json("placements.json")
    bodies = load_json("bodyparams.json")
    # 橘貓是所有頭部對位的校正基準，部分量測也需要讀取牠的原圖。
    head_ids = tuple(dict.fromkeys(("orange", *animals)))
    measured_heads = {animal: measure(animal) for animal in head_ids}
    selected_placements = place_heads(measured_heads, animals)
    for animal in animals:
        placements[animal] = selected_placements[animal]
        bodies[animal] = measure_body(animal, placements[animal])
        cfg[animal] = game_config(placements[animal], bodies[animal], cfg[animal]["size"])

    save_previews(selected_placements)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    backup = DATA_DIR / f"cfg.json.bak-{stamp}"
    copyfile(DATA_DIR / "cfg.json", backup)
    print(f"原有遊戲參數已備份至 {backup}")
    write_json("placements.json", placements, indent=1)
    write_json("bodyparams.json", bodies, indent=1)
    write_json("cfg.json", cfg)


def main():
    parser = argparse.ArgumentParser(description="建置《摸摸看：貓與大貓》離線版。")
    parser.add_argument("--prep", action="store_true", help="從 PNG 原圖重新產生 WebP")
    parser.add_argument("--measure", action="store_true", help="備份後覆寫所選動物的量測參數")
    parser.add_argument("--animals", help="以逗號分隔的動物代號，僅用於處理圖片或量測")
    parser.add_argument("--output", type=Path, default=OUT_HTML, help="另存 HTML 到指定路徑")
    args = parser.parse_args()

    animals = ANIMALS
    if args.animals is not None:
        if not (args.prep or args.measure):
            parser.error("--animals 必須搭配 --prep 或 --measure。")
        animals = tuple(dict.fromkeys(part.strip() for part in args.animals.split(",")))
        invalid = [animal or "（空白）" for animal in animals if animal not in ANIMALS]
        if invalid:
            parser.error("無效的動物代號：" + "、".join(invalid))

    if (args.prep or args.measure) and ASSETS_DIR is None:
        parser.error("請先設定 PET_ASSETS_DIR 指向 PNG 原圖資料夾。例如 PowerShell："
                     " $env:PET_ASSETS_DIR = 'H:\\專案\\assets'")
    if (args.prep or args.measure) and not ASSETS_DIR.is_dir():
        parser.error(f"PET_ASSETS_DIR 指向的資料夾不存在：{ASSETS_DIR}")

    try:
        if args.measure:
            measure_animals(animals)
        if args.prep:
            from prep_all import prepare_animals

            prepare_animals(animals)
        build(args.output)
    except (OSError, ImportError, CalledProcessError) as error:
        parser.exit(1, f"建置失敗：{error}\n")
    print(f"HTML 已建置至 {args.output}（{args.output.stat().st_size:,} 位元組）")


if __name__ == "__main__":
    main()
