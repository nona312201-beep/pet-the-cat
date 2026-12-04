"""以限測試網址的畫格工具輸出每種表情切換的逐格聯絡表。"""

import argparse
import base64
from html import escape
from itertools import permutations
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

from test_baseline import ANIMALS, FIXED_FRAMES, HEADS, ROOT, VIEWPORT, load_idle


NAMES = {
    "orange": "橘貓", "tabby": "虎斑", "black": "黑貓", "tux": "賓士", "calico": "三花",
    "puma": "美洲獅", "tiger": "老虎", "serval": "藪貓", "leopard": "花豹",
}
EXPRESSIONS = dict(zip(HEADS, ("側面", "正面歪頭", "瞇眼", "生氣", "回頭咬")))
CAPTURE = """
({from, to, heads}) => {
    const hook = window.__test;
    const stage = document.querySelector('#cv');
    hook.freeze(true);
    hook.setHead(from);
    hook.step();
    const {ox,oy,s} = hook.view();
    const boxes = Object.values(heads).map(({ax,ay,mx,my,k}) => {
        const x = mx - ax*k, y = my - ay*k;
        return [x,y,x+1536*k,y+1536*k];
    });
    const left = Math.max(0, Math.floor(ox + s * Math.min(...boxes.map(box => box[0])) - 22));
    const top = Math.max(0, Math.floor(oy + s * Math.min(...boxes.map(box => box[1])) - 30));
    const right = Math.min(stage.width, Math.ceil(ox + s * Math.max(...boxes.map(box => box[2])) + 22));
    const bottom = Math.min(stage.height, Math.ceil(oy + s * Math.max(...boxes.map(box => box[3])) + 30));
    const zoom = Math.min(1, 205 / (right-left), 185 / (bottom-top));
    const w = Math.round((right-left)*zoom), h = Math.round((bottom-top)*zoom);
    const gap = 4, titleHeight = 22, maximumFrames = 19;
    const sheet = document.createElement('canvas');
    sheet.width = (w+gap)*maximumFrames-gap; sheet.height = h+titleHeight;
    const g = sheet.getContext('2d');
    g.fillStyle = '#f7ebdb'; g.fillRect(0,0,sheet.width,sheet.height);
    g.font = '13px system-ui'; g.fillStyle = '#332318';

    hook.setHead(to, true);
    hook.step();
    if (hook.state().headFraction !== 0) throw Error('沒有捕捉到起始畫格');
    let frame = 0, mixed = 0, significant = 0;
    while (frame < maximumFrames) {
        const weights = Object.values(hook.headWeights());
        if (weights.filter(weight => weight > 0).length > 1) mixed++;
        if (weights.filter(weight => weight >= .15 && weight <= .85).length > 1) significant++;
        const x = frame * (w+gap);
        g.fillText((frame*1000/60).toFixed(1)+' ms',x+4,15);
        g.drawImage(stage,left,top,right-left,bottom-top,x,titleHeight,w,h);
        if (hook.state().headFraction === 1) break;
        frame++;
        hook.step();
    }
    if (frame === maximumFrames) throw Error('切換超過 300 毫秒');
    const output = document.createElement('canvas');
    output.width = (w+gap)*(frame+1)-gap; output.height = sheet.height;
    output.getContext('2d').drawImage(sheet,0,0);
    return {png:output.toDataURL().split(',')[1], frames:frame+1, ms:frame*1000/60, mixed, significant};
}
"""


def write_index(output, results):
    sections = []
    for animal, transitions in results.items():
        rows = []
        for transition in transitions:
            title = f"{EXPRESSIONS[transition['from']]} → {EXPRESSIONS[transition['to']]}"
            path = escape(f"{animal}/{transition['file']}", quote=True)
            rows.append(
                f'<h3>{title} · {transition["ms"]:.0f} 毫秒 · 混合 {transition["significant"]} 格</h3>'
                f'<div class="strip"><a href="{path}"><img loading="lazy" src="{path}" alt="{title}的逐格聯絡表"></a></div>'
            )
        sections.append(f"<details><summary>{NAMES[animal]}</summary>{''.join(rows)}</details>")
    (output / "index.html").write_text(
        """<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>表情切換逐格聯絡表</title>
<style>body{margin:24px;font:16px/1.5 system-ui;background:#f7ebdb;color:#302016}
details{margin:8px 0;padding:8px 12px;border:1px solid #bcaa95;border-radius:10px}
summary{font-weight:bold;cursor:pointer}.strip{overflow-x:auto}img{display:block;max-width:none}</style>
<h1>表情切換逐格聯絡表</h1><p>展開動物後可橫向查看每 1/60 秒的畫格，點圖可開啟原圖。</p>"""
        + "".join(sections), encoding="utf-8",
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("html", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "build" / "review" / "head_transitions")
    parser.add_argument("--animals", nargs="+", choices=ANIMALS, default=ANIMALS)
    args = parser.parse_args()
    positions = json.loads((ROOT / "web" / "data" / "cfg.json").read_bytes())
    results = {}
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        for animal in args.animals:
            context = browser.new_context(viewport=VIEWPORT, device_scale_factor=1, color_scheme="light")
            page = context.new_page()
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda message: errors.append(message.text) if message.type=="error" else None)
            page.route("https://fonts.googleapis.com/**", lambda route: route.fulfill(body="", content_type="text/css"))
            page.add_init_script(FIXED_FRAMES)
            load_idle(page, args.html.resolve().as_uri() + "?test=1", animal)
            target = args.output / animal
            target.mkdir(parents=True, exist_ok=True)
            cases = []
            for before, after in permutations(HEADS, 2):
                capture = page.evaluate(CAPTURE, {"from": before, "to": after, "heads": positions[animal]["heads"]})
                name = f"{before}→{after}.png"
                (target / name).write_bytes(base64.b64decode(capture.pop("png")))
                cases.append({**capture, "from": before, "to": after, "file": name})
            context.close()
            results[animal] = cases
            print(f"{NAMES[animal]}已擷取 {len(cases)} 種切換。", flush=True)

    (args.output / "timing.json").write_text(
        json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8",
    )
    write_index(args.output, results)
    if errors:
        raise SystemExit("\n".join(errors))


if __name__ == "__main__":
    main()
