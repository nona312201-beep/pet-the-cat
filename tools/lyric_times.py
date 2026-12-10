"""找出歌曲裡人聲每一句的起訖秒數，給片尾動畫的歌詞時間（web/app/ending.js 的 LYRICS）用。

做法：先用 UVR 的人聲分離模型（UVR-MDX-NET-Voc_FT.onnx，約 64 MB，
https://github.com/TRvlvr/model_repo/releases/tag/all_public_uvr_models）把人聲抽出來，
再以 20 毫秒為單位算音量，高於門檻的連續區段就是一句（或半句）。
間隔短於 0.18 秒的合併，短於 0.12 秒的捨去。

用法：
    pip install onnxruntime numpy
    python tools/lyric_times.py build/audio/ending.mp3 --model 路徑/UVR-MDX-NET-Voc_FT.onnx

輸出每段的開始、結束、長度（秒）。《慢慢摸》每句約 5.44 秒（兩小節），
兩段一組的就是以空格分開的前後半句，長的一段是一口氣唱完的整句。需要 ffmpeg。
"""

import argparse
import subprocess
from pathlib import Path

import numpy as np

NF, HOP, DF, DT = 7680, 1024, 3072, 256


def decode(path, rate=44100):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "2", "-ar", str(rate), "-f", "f32le", "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).T.astype(np.float64)


def separate(x, model):
    import onnxruntime as ort
    chunk = HOP * (DT - 1)
    trim = NF // 2
    gen = chunk - 2 * trim
    n = x.shape[1]
    pad = gen - n % gen
    mix = np.concatenate([np.zeros((2, trim)), x, np.zeros((2, pad)), np.zeros((2, trim))], 1)
    win = np.hanning(NF + 1)[:-1]

    def stft(w):
        w = np.pad(w, (NF // 2, NF // 2), mode="reflect")
        frames = np.lib.stride_tricks.sliding_window_view(w, NF)[::HOP] * win
        return np.fft.rfft(frames, axis=1).T

    def istft(spec, length):
        frames = np.fft.irfft(spec.T, n=NF, axis=1) * win
        out = np.zeros(length + NF)
        norm = np.zeros(length + NF)
        for i, f in enumerate(frames):
            out[i * HOP:i * HOP + NF] += f
            norm[i * HOP:i * HOP + NF] += win ** 2
        return (out / np.maximum(norm, 1e-8))[NF // 2:NF // 2 + length]

    session = ort.InferenceSession(str(model), providers=["CPUExecutionProvider"])
    parts = []
    for i in range(0, n + pad, gen):
        w = mix[:, i:i + chunk]
        specs = [stft(w[c]) for c in range(2)]
        inp = np.stack([specs[0].real, specs[0].imag, specs[1].real, specs[1].imag])[:, :DF].astype(np.float32)[None]
        out = session.run(None, {"input": inp})[0][0]
        chans = []
        for c in range(2):
            spec = np.zeros((NF // 2 + 1, DT), complex)
            spec[:DF] = out[2 * c] + 1j * out[2 * c + 1]
            chans.append(istft(spec, chunk))
        parts.append(np.array(chans)[:, trim:-trim])
    return np.concatenate(parts, 1)[:, :n] * 1.021


def phrases(vocals, rate=44100, threshold=-36.0):
    mono = vocals.mean(0)
    hop = rate // 50
    n = len(mono) // hop
    db = 20 * np.log10(np.sqrt((mono[:n * hop].reshape(n, hop) ** 2).mean(1)) + 1e-6)
    on = db > threshold
    segs = []
    i = 0
    while i < n:
        if on[i]:
            j = i
            while j < n and on[j]:
                j += 1
            segs.append([i * .02, j * .02])
            i = j
        else:
            i += 1
    merged = []
    for a, b in segs:
        if merged and a - merged[-1][1] < .18:
            merged[-1][1] = b
        else:
            merged.append([a, b])
    return [s for s in merged if s[1] - s[0] > .12]


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("song", type=Path)
    parser.add_argument("--model", type=Path, required=True)
    parser.add_argument("--threshold", type=float, default=-36.0, help="人聲音量門檻（dBFS），預設 -36")
    args = parser.parse_args()
    for a, b in phrases(separate(decode(args.song), args.model), threshold=args.threshold):
        print(f"{a:7.2f} {b:7.2f}  {b - a:5.2f}")


if __name__ == "__main__":
    main()
