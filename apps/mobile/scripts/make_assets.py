"""Generate the bundled fonts, sounds and app icon.

  .venv/bin/python apps/mobile/scripts/make_assets.py <dir with the Noto Serif .ttf files>   (from the repo root)

Fonts come from the npm packages @expo-google-fonts/noto-serif-tc and noto-serif-sc (SIL OFL 1.1). They are 10 MB each, so
they are cut down to the characters the app shows; anything else (e.g. a typed 俠名) falls back to PingFang.
Re-run after changing UI strings or word lists. Needs: fonttools, numpy, pillow.
"""
import json
import sys
import wave
from pathlib import Path

import numpy as np
from fontTools import subset
from PIL import Image, ImageDraw, ImageFont

APP = Path(__file__).resolve().parent.parent
REPO = APP.parent.parent
ASSETS = APP / "assets"
RATE = 44100


def used_chars():
    chars = set(map(chr, range(0x20, 0x17F))) | set("ǎǐǒǔǚǜǘǖāēīōūˉˊˇˋ·→←＋－−×％∞★☆…—“”‘’「」『』《》（），。！？；：、・①②③")
    for f in (ASSETS / "data").glob("*.json"):
        chars |= set(json.dumps(json.loads(f.read_text(encoding="utf-8")), ensure_ascii=False))
    for root in (APP / "src", REPO / "packages/engine/src"):
        for f in root.rglob("*.ts*"):
            chars |= set(f.read_text(encoding="utf-8"))
    return {c for c in chars if c.isprintable()}


def fonts(src):
    chars = used_chars()
    for name, out in (("600SemiBold/NotoSerifTC_600SemiBold", "Serif"), ("900Black/NotoSerifTC_900Black", "SerifBlack"),
                      ("900Black/NotoSerifSC_900Black", "SerifBlackSC")):
        f = next(p for p in src.rglob("*.ttf") if p.name == name.split("/")[1] + ".ttf")
        opt = subset.Options(layout_features=["kern", "liga"], name_IDs=["*"], notdef_outline=True)
        font = subset.load_font(str(f), opt)
        missing = sorted(c for c in chars if ord(c) not in font.getBestCmap() and "\u4e00" <= c <= "\u9fff")
        s = subset.Subsetter(opt)
        s.populate(unicodes=[ord(c) for c in chars])
        s.subset(font)
        # iOS looks fonts up by PostScript name; keep it equal to the file name
        for rec in font["name"].names:
            if rec.nameID in (1, 4, 6, 16):
                rec.string = f"CTF{out}"
        dst = ASSETS / "fonts" / f"CTF{out}.ttf"
        font.save(dst)
        print(f"{dst.name}: {dst.stat().st_size // 1024} KB, {len(missing)} Han chars not in font: {''.join(missing)[:80]}")


def tone(freq, dur, kind="sine", gain=0.2, delay=0.0, slide=None):
    n = int(RATE * dur)
    t = np.arange(n) / n
    f = freq * (slide / freq) ** t if slide else np.full(n, float(freq))
    ph = np.cumsum(f) / RATE % 1
    w = {"sine": np.sin(2 * np.pi * ph), "triangle": 1 - 4 * np.abs(ph - 0.5),
         "square": np.where(ph < 0.5, 1, -1), "sawtooth": 2 * ph - 1}[kind]
    env = np.minimum(np.arange(n) / (0.01 * RATE), 1) * 0.0005 ** t
    return delay, w * env * gain


def noise(dur, gain, delay=0.0, lowpass=1800):
    n = int(RATE * dur)
    x = np.random.default_rng(1).uniform(-1, 1, n) * (1 - np.arange(n) / n)
    a = 1 - np.exp(-2 * np.pi * lowpass / RATE)
    y = np.empty(n)
    acc = 0.0
    for i in range(n):
        acc += a * (x[i] - acc)
        y[i] = acc
    return delay, y * gain


# same voices as apps/web/src/ui/audio/sfx.ts
SFX = {
    "correct": [tone(660, .12, "triangle"), tone(990, .16, "triangle", delay=.08)],
    "wrong": [tone(220, .25, "sawtooth", .1, slide=140)],
    "hit": [noise(.12, .5, 0, 2600), tone(180, .12, "square", .1, slide=80)],
    "hurt": [noise(.22, .6, 0, 700), tone(140, .3, "sawtooth", .12, slide=60)],
    "combo": [tone(f, .18, "triangle", .18, i * .07) for i, f in enumerate((523, 659, 784, 1047))] + [noise(.4, .15, .25, 5000)],
    "click": [tone(880, .05, "sine", .1)],
    "victory": [tone(f, .3, "triangle", .18, i * .12) for i, f in enumerate((392, 523, 659, 784))],
    "defeat": [tone(f, .35, "sine", .16, i * .15) for i, f in enumerate((392, 330, 262, 196))],
}


def sounds():
    for name, parts in SFX.items():
        buf = np.zeros(max(int(d * RATE) + len(w) for d, w in parts) + 200)
        for d, w in parts:
            i = int(d * RATE)
            buf[i:i + len(w)] += w
        buf = np.clip(buf * 1.8, -1, 1)
        with wave.open(str(ASSETS / "sfx" / f"{name}.wav"), "wb") as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(RATE)
            f.writeframes((buf * 32767).astype("<i2").tobytes())


def icon():
    """A cinnabar seal with 俠, on xuan paper. 1024 px, no alpha (App Store requirement)."""
    S = 2048
    rng = np.random.default_rng(7)
    yy, xx = np.mgrid[0:S, 0:S] / S
    glow = np.clip(1.1 - np.hypot(xx - .35, yy - .25), 0, 1)[..., None]
    paper = np.array([233, 219, 188]) + glow * np.array([18, 20, 26])
    paper = paper + rng.normal(0, 3.2, (S, S, 1))
    img = Image.fromarray(np.clip(paper, 0, 255).astype("uint8"))
    mask = Image.new("L", (S, S), 0)
    d = ImageDraw.Draw(mask)
    m = int(S * .115)
    d.rounded_rectangle((m, m, S - m, S - m), radius=int(S * .1), fill=255)
    f = ImageFont.truetype(str(ASSETS / "fonts" / "CTFSerifBlack.ttf"), int(S * .64))
    d.text((S / 2, S / 2), "俠", font=f, fill=0, anchor="mm")
    t = int(S * .022)
    d.rounded_rectangle((m + 2 * t, m + 2 * t, S - m - 2 * t, S - m - 2 * t), radius=int(S * .072), outline=0, width=int(t * .7))
    chips = Image.fromarray((rng.random((S // 14, S // 14)) > .012).astype("uint8") * 255).resize((S, S), Image.BICUBIC)
    alpha = np.minimum(np.asarray(mask), np.asarray(chips))
    img.paste(Image.new("RGB", (S, S), (184, 58, 43)), mask=Image.fromarray(alpha))
    img.resize((1024, 1024), Image.LANCZOS).save(ASSETS / "icon.png")
    seal = Image.new("RGBA", (S, S), (184, 58, 43, 0))
    seal.putalpha(Image.fromarray(alpha))
    seal.crop((m, m, S - m, S - m)).resize((600, 600), Image.LANCZOS).save(ASSETS / "splash.png")


if __name__ == "__main__":
    fonts(Path(sys.argv[1]))
    sounds()
    icon()
