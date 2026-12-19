"""把生成的背景音樂整理成遊戲可用的循環檔。

用法：
    python tools/prep_music.py 原始資料夾 [--out build/audio]

原始資料夾裡的檔名以曲名開頭即可（例如「title：港邊小鎮主題.mp3」）。每首會：
1. 找出前奏後與淡出前最相像的兩個點當循環起訖，並在接縫前做交叉淡化，循環時聽不出接點；
2. 把響度調到一致（循環曲較小聲，留空間給呼嚕聲與撫摸聲；結局主題曲較大聲）；
3. 用較低位元率重新編碼，五首合計控制在 HTML 上限內；
4. 寫出 loops.json，記錄每首的循環起訖秒數。
需要 ffmpeg 在 PATH 上。
"""

import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SR = 44100
# 每首：循環起點與終點的大約位置（秒，負數表示從結尾倒數）、搜尋範圍、響度、位元率。
PLAN = {
    # fade：接縫交叉淡化秒數。節奏明顯的曲子短一點，氛圍曲長一點讓接縫融掉。
    # match：rhythm 比對節奏（鼓點清楚的曲子），harmony 比對和聲（沒有固定拍子的氛圍曲）。
    "title":   {"start": 9.0,  "end": -22.0, "search": (3.0, 4.0), "lufs": -21, "kbps": 64, "loop": True, "fade": 3.0, "match": "harmony"},
    "town":    {"start": 2.0,  "end": -12.0, "search": (2.0, 3.0), "lufs": -22, "kbps": 56, "loop": True, "fade": 1.0, "match": "rhythm"},
    "reserve": {"start": 13.5, "end": -12.0, "search": (2.0, 3.0), "lufs": -22, "kbps": 56, "loop": True, "fade": 1.0, "match": "rhythm"},
    "night":   {"start": 2.0,  "end": -14.0, "search": (2.0, 3.0), "lufs": -23, "kbps": 56, "loop": True, "fade": 3.5, "match": "harmony"},
    "ending":  {"start": 0.0,  "end": None,  "search": None,       "lufs": -18, "kbps": 64, "loop": False},
}
CROSSFADE = 1.2


def decode(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype="<f4").reshape(-1, 2).copy()


def features(mono):
    """每 512 個樣本一格，24 個對數頻帶的能量（對數），用來比對兩段聽起來像不像。"""
    n, hop = 2048, 512
    frames = np.lib.stride_tricks.sliding_window_view(mono, n)[::hop] * np.hanning(n)
    mag = np.abs(np.fft.rfft(frames, axis=1))
    freqs = np.fft.rfftfreq(n, 1 / SR)
    edges = np.geomspace(60, 12000, 25)
    bands = np.stack([mag[:, (freqs >= a) & (freqs < b)].mean(1) for a, b in zip(edges[:-1], edges[1:])], 1)
    return np.log(bands + 1e-6), hop


def chroma(mono, hop=512, n=4096):
    """每格 12 個音級的能量比例，用來比對和聲。"""
    frames = np.lib.stride_tricks.sliding_window_view(mono, n)[::hop] * np.hanning(n)
    mag = np.abs(np.fft.rfft(frames, axis=1))
    freqs = np.fft.rfftfreq(n, 1 / SR)
    ok = (freqs > 60) & (freqs < 4000)
    pitch = np.round(12 * np.log2(freqs[ok] / 440)).astype(int) % 12
    out = np.stack([mag[:, ok][:, pitch == k].sum(1) for k in range(12)], 1)
    return out / (out.sum(1, keepdims=True) + 1e-9)


def find_loop_harmony(x, start, end, search):
    """氛圍曲：找前後兩段和聲最接近的位置（比對 12 秒，曲尾不夠就縮短）。"""
    mono = x.mean(1)
    hop = 512
    feat = chroma(mono, hop)
    to_frame = lambda sec: int(sec * SR / hop)
    win = max(to_frame(4.0), min(to_frame(12.0), len(feat) - to_frame(end + search[1]) - 1))
    starts = list(range(max(0, to_frame(start - search[0])), to_frame(start + search[0])))
    blocks = np.stack([feat[s:s + win] for s in starts])
    best = (np.inf, 0, 0)
    for e in range(to_frame(end - search[1]), min(len(feat) - win - 1, to_frame(end + search[1]))):
        d = np.abs(blocks - feat[e:e + win]).mean((1, 2))
        i = int(np.argmin(d))
        if d[i] < best[0]:
            best = (d[i], starts[i], e)
    d, s, e = best
    return s * hop, e * hop, 0.0, d


def find_loop(x, start, end, search):
    """在起訖附近找「起點之後」與「終點之後」最相像的位置：
    節奏（起音的強弱起伏）要對得上，音色也要接近，再對齊到波形。"""
    mono = x.mean(1)
    feat, hop = features(mono)
    onset = np.maximum(0, np.diff(feat, axis=0)).sum(1)
    onset = np.concatenate([[0], onset])
    to_frame = lambda sec: int(sec * SR / hop)
    # 比對終點之後的 8 秒；曲尾不夠長就縮短，但至少 3 秒。
    win = max(to_frame(3.0), min(to_frame(8.0), len(feat) - to_frame(end + search[1]) - 1))
    s_lo = max(0, to_frame(start - search[0]))
    s_hi = min(len(feat) - win - 1, to_frame(start + search[0]))
    e_lo = to_frame(end - search[1])
    e_hi = min(len(feat) - win - 1, to_frame(end + search[1]))
    norm = lambda v: (v - v.mean()) / (v.std() + 1e-9)
    starts = list(range(s_lo, s_hi))
    s_on = np.stack([norm(onset[s:s + win]) for s in starts])
    s_ft = np.stack([feat[s:s + win] for s in starts])
    best = (-np.inf, 0, 0, 0, 0)
    for e in range(e_lo, e_hi):
        corr = (s_on * norm(onset[e:e + win])).mean(1)
        diff = np.abs(s_ft - feat[e:e + win]).mean((1, 2))
        score = corr - 0.5 * diff
        i = int(np.argmax(score))
        if score[i] > best[0]:
            best = (score[i], starts[i], e, corr[i], diff[i])
    _, s, e, corr, diff = best
    s_samp, e_samp = s * hop, e * hop
    # 樣本層級：在 ±10 ms 內找波形最吻合的位移。
    span, ref = 441, 4096
    a = mono[e_samp:e_samp + ref]
    shifts = [k for k in range(-span, span) if s_samp + k >= 0 and s_samp + k + len(a) <= len(mono)]
    scores = [np.dot(a, mono[s_samp + k:s_samp + k + len(a)]) for k in shifts]
    s_samp += shifts[int(np.argmax(scores))]
    return s_samp, e_samp, corr, diff


def crossfade(x, s, e, seconds=CROSSFADE):
    """讓終點前的一段逐漸變成起點前的一段，跳回起點時聲音是連續的。"""
    n = min(int(seconds * SR), s, e - s)
    if n <= 0:
        return x[:e]
    out = x[:e].copy()
    t = np.linspace(0, np.pi / 2, n)[:, None]
    out[e - n:e] = x[e - n:e] * np.cos(t) + x[s - n:s] * np.sin(t)
    return out


def loudness(x):
    """以 ffmpeg 的 ebur128 量測整體響度（LUFS）。"""
    proc = subprocess.run(["ffmpeg", "-v", "info", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "ebur128", "-f", "null", "-"],
                          input=x.astype("<f4").tobytes(), capture_output=True)
    text = proc.stderr.decode("utf-8", "replace")
    tail = text[text.rfind("Summary:"):]
    for line in tail.splitlines():
        if line.strip().startswith("I:"):
            return float(line.split()[1])
    raise RuntimeError("量不到響度")


def encode(x, path, kbps):
    proc = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                           "-c:a", "libmp3lame", "-b:a", f"{kbps}k", str(path)],
                          input=x.astype("<f4").tobytes(), capture_output=True)
    if proc.returncode:
        raise RuntimeError(proc.stderr.decode("utf-8", "replace"))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source", type=Path)
    parser.add_argument("--out", type=Path, default=ROOT / "build" / "audio")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    loops, total, seams = {}, 0, {}
    for name, plan in PLAN.items():
        matches = sorted(p for p in args.source.iterdir() if p.is_file() and p.name.startswith(name) and p.suffix.lower() in (".mp3", ".wav", ".ogg", ".m4a", ".flac"))
        if not matches:
            print(f"略過 {name}：找不到以 {name} 開頭的檔案")
            continue
        x = decode(matches[0])
        dur = len(x) / SR
        if plan["loop"]:
            end = dur + plan["end"] if plan["end"] < 0 else plan["end"]
            finder = find_loop_harmony if plan["match"] == "harmony" else find_loop
            s, e, corr, diff = finder(x, plan["start"], end, plan["search"])
            x = crossfade(x, s, e, plan["fade"])
            loops[name] = [round(s / SR, 4), round(e / SR, 4)]
            note = f"循環 {s / SR:.2f}–{e / SR:.2f} 秒（{'和聲差' if plan['match'] == 'harmony' else '節奏相關'} {diff if plan['match'] == 'harmony' else corr:.3f}，接縫淡化 {plan['fade']} 秒）"
            seams[name] = (s, e)
        else:
            # 結局曲只去掉尾端的靜音，播完就停在最後。
            mono = np.abs(x.mean(1))
            last = len(mono) - np.argmax(mono[::-1] > 1e-3)
            x = x[:last]
            note = "不循環"
        gain = 10 ** ((plan["lufs"] - loudness(x)) / 20)
        x = np.clip(x * gain, -0.98, 0.98)
        path = args.out / f"{name}.mp3"
        encode(x, path, plan["kbps"])
        if name in seams:
            # 試聽接縫：循環終點前 6 秒接回起點後 6 秒，聽起來要像同一段音樂。
            s, e = seams[name]
            n = 6 * SR
            preview = np.concatenate([x[max(0, e - n):e], x[s:s + n]])
            encode(preview, args.out / f"_接縫試聽_{name}.mp3", 96)
        size = path.stat().st_size
        total += size
        print(f"{name}: {matches[0].name} → {path.name}，{len(x) / SR:.1f} 秒，{plan['kbps']} kbps，{size:,} 位元組，{note}")
    (args.out / "loops.json").write_text(json.dumps(loops, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"合計 {total:,} 位元組（內嵌後約 {total * 4 / 3 / 1024 / 1024:.1f} MiB）")


if __name__ == "__main__":
    sys.exit(main())
