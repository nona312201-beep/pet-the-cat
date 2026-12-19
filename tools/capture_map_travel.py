"""錄下「過關回地圖」移動轉場的驗收影片與逐格聯絡表。

用法：python tools/capture_map_travel.py [建置好的 index.html]（預設 build/preview/t2.1/index.html）
輸出：build/review/map_travel/ 下每個情境一支 .mp4、一張聯絡表 .jpg，以及 index.html。
需要 ffmpeg。
"""

import json
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
from test_story import PLANS, PLAY  # noqa: E402

OUT = ROOT / "build" / "review" / "map_travel"
INTRO = {"chapters": {"1": 1, "2": 1, "3": 1}, "intro": True}
DESK = {"width": 1060, "height": 700}
SCENES = [
    ("01_1-1到1-2", "1-1 → 1-2（白天）", "1-1", {}, {}),
    ("02_1-4到1-5_夜晚", "1-4 → 1-5（夜晚配色）", "1-4", {lv: 1 for lv in ("1-1", "1-2", "1-3")}, {"night": True}),
    ("03_1-5到2-1_入口雲霧", "1-5 → 2-1（走過入口、雲霧散開）", "1-5", {lv: 1 for lv in ("1-1", "1-2", "1-3", "1-4")}, {}),
    ("04_重玩不移動", "重玩已三星的 1-1（只回地圖，不移動）", "1-1", {"1-1": 3}, {}),
    ("05_手機直拿", "手機直拿（畫面轉 90 度）1-1 → 1-2", "1-1", {}, {"phone": True}),
    ("06_減少動態", "系統「減少動態效果」1-1 → 1-2", "1-1", {}, {"reduce": True}),
]


def record(browser, html, key, level, stars, opt, tmp):
    phone = opt.get("phone")
    vp = {"width": 390, "height": 844} if phone else DESK
    ctx = browser.new_context(viewport=vp, device_scale_factor=1, is_mobile=bool(phone), has_touch=bool(phone),
                              reduced_motion="reduce" if opt.get("reduce") else "no-preference",
                              record_video_dir=str(tmp), record_video_size=vp)
    save = {"stars": stars, **INTRO}
    init = (f"localStorage.setItem('pet-story-mode','story');localStorage.setItem('pet-story-v1',{json.dumps(json.dumps(save))});"
            + ("localStorage.setItem('pet-night','1');" if opt.get("night") else "localStorage.setItem('pet-night','0');"))
    ctx.add_init_script(f"if(!sessionStorage.getItem('s')){{{init}sessionStorage.setItem('s','1')}}")
    page = ctx.new_page()
    t_open = time.monotonic()
    page.goto(html.as_uri() + "?test=1")
    page.locator("#loading").wait_for(state="hidden")
    page.evaluate("id=>window.__test.story.start(id)", level)
    page.wait_for_function("['intro','chapter'].includes(window.__test.story.state().phase)")
    page.evaluate("window.__test.story.skip()")
    page.evaluate("window.__test.freeze(true)")
    page.evaluate(PLAY, [PLANS[level], 60 * 240])
    page.evaluate("window.__test.freeze(false)")
    page.locator(".sov-card.win").get_by_role("button", name="繼續").click()
    page.evaluate("scrollTo(0,0)")
    page.wait_for_timeout(400)
    start = time.monotonic() - t_open
    frames = []
    page.get_by_role("button", name="略過對話").click()
    page.evaluate("scrollTo(0,0)")  # Playwright 點按鈕時可能把頁面捲下去，影片從頂端錄。
    t0 = time.monotonic()
    while time.monotonic() - t0 < 5.2:
        shot = tmp / f"{key}_{len(frames):03d}.jpg"
        page.screenshot(path=str(shot), type="jpeg", quality=80)
        frames.append((time.monotonic() - t0, shot))
        page.wait_for_timeout(60)
    page.wait_for_timeout(500)
    video = page.video.path()
    ctx.close()
    mp4 = OUT / f"{key}.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{max(0, start - 0.4):.2f}", "-i", str(video), "-t", "6.5",
                    "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", str(mp4)], check=True)
    return frames


def sheet(key, frames):
    from PIL import Image, ImageDraw
    pick = [f for i, f in enumerate(frames) if i % max(1, len(frames) // 12) == 0][:12]
    ims = [Image.open(p).convert("RGB") for _, p in pick]
    w = 320
    ims = [im.resize((w, int(im.height * w / im.width))) for im in ims]
    h = ims[0].height
    out = Image.new("RGB", (w * 4, (h + 18) * 3), "white")
    d = ImageDraw.Draw(out)
    for n, (im, (t, _)) in enumerate(zip(ims, pick)):
        x, y = (n % 4) * w, (n // 4) * (h + 18)
        out.paste(im, (x, y + 18))
        d.text((x + 4, y + 3), f"{t:.2f}s", fill="black")
    out.save(OUT / f"{key}.jpg", quality=85)


def main():
    html = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "build" / "preview" / "t2.1" / "index.html").resolve()
    OUT.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp())
    items = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for key, title, level, stars, opt in SCENES:
            frames = record(browser, html, key, level, stars, opt, tmp)
            sheet(key, frames)
            items.append((key, title))
            print("錄好", title)
        browser.close()
    cards = "\n".join(f'<section><h2>{t}</h2><video src="{k}.mp4" controls muted playsinline></video>'
                      f'<details><summary>逐格</summary><img src="{k}.jpg" alt=""></details></section>' for k, t in items)
    (OUT / "index.html").write_text(f"""<!doctype html><meta charset="utf-8"><title>過關回地圖：移動轉場</title>
<style>body{{font-family:system-ui,"Noto Sans TC",sans-serif;margin:24px;background:#faf6ef;color:#2a1e17}}
section{{margin:0 0 28px}}video{{max-width:100%;max-height:70vh;border-radius:10px;background:#000}}img{{max-width:100%}}</style>
<h1>過關回地圖：移動轉場（T2.1）</h1><p>每支影片從略過結尾對話開始。</p>{cards}""", encoding="utf-8")
    shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
