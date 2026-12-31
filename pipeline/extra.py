"""Supplementary practice words for the charts' focus drill (apps/web/public/data/extra.json).

The main data only holds words from 倪匡《奔龍》, so rare chart cards (粵 oe, kw, 普 iong ...) have
just a handful of items. For every chart card (initial / final / tone, per system) whose novel pool is
short of TARGET, add common words from jieba's frequency dictionary:
  1. words where EVERY character has that card, then
  2. words where at least one character has it (for cards too rare to fill a round on their own).
Readings use the same annotators as the main pipeline (pypinyin phrase-aware, ToJyutping on the
traditional text, OpenCC s2hk). These items are used only by the focus drill and 複習, never by
learn chapters / test / challenge.

Run: .venv/bin/python pipeline/extra.py
"""
import json
import re
from datetime import date
from pathlib import Path

import jieba

import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))  # noqa: E402
from common import PUBLIC, is_han
from annotate import clause_jyutping, clause_pinyin, to_trad

TARGET = 20          # items a focus round needs
BUFFER = 30          # aim a bit higher so consecutive rounds vary
# jieba frequency floors (word, single char): everyday words first; the low tier is only drawn on
# for cards that are still short (粵 oe 靴/鋸, ot 喝/割 ...)
COMMON = (300, 2000)
RARE = (5, 50)
SKIP_TAGS = {"nr", "nrt", "nrfg", "nz", "nt", "ns", "x", "eng"}  # names / proper nouns / non-words

# Cantonese-only words (not in jieba's Mandarin dictionary) for the syllabic 唔 m card.
# Jyutping only: pinyin is left empty so they never show up in Mandarin drills.
CANTONESE_ONLY = "唔 唔好 唔係 唔該 唔使 唔知 唔得 唔怕 唔通 唔理 唔夠 唔同 唔會 唔要 唔見 唔記得 唔可以 唔明 唔信 唔肯".split()

PY_INITIALS = ["zh", "ch", "sh", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h",
               "j", "q", "x", "r", "z", "c", "s", "y", "w"]
JP_INITIALS = ["gw", "kw", "ng", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "w",
               "z", "c", "s", "j"]
PY_FINALS = ("a o e i u v ai ei ao ou an en ang eng ong ia ie iao iu ian in iang ing iong "
             "ua uo uai ui uan un uang ve er").split()
JP_FINALS = ("aa aai aau aam aan aang aap aat aak ai au am an ang ap at ak e ei eng ek i iu im in "
             "ing ip it ik o oi ou on ong ot ok oe oeng oek eoi eon eot u ui un ung ut uk yu yun "
             "yut m ng").split()
TONES = {"pinyin": list("12345"), "jyutping": list("123456")}
INITIALS = {"pinyin": PY_INITIALS, "jyutping": JP_INITIALS}
FINALS = {"pinyin": PY_FINALS, "jyutping": JP_FINALS}

PY_YW_FINAL = {
    "yi": "i", "ya": "ia", "ye": "ie", "yao": "iao", "you": "iu", "yan": "ian", "yin": "in",
    "yang": "iang", "ying": "ing", "yong": "iong", "yo": "io", "yu": "v", "yue": "ve",
    "yuan": "van", "yun": "vn", "wu": "u", "wa": "ua", "wo": "uo", "wai": "uai", "wei": "ui",
    "wan": "uan", "wen": "un", "wang": "uang", "weng": "ueng",
}


def chart_parts(reading, system):
    """Mirror of packages/engine/src/engine/romanization.ts chartParts()."""
    m = re.match(r"^([a-z]+?)([0-9]?)$", reading.strip().lower())
    body, tone = m.group(1), m.group(2)
    if system == "pinyin":
        tone = tone or "5"
        body = re.sub(r"^([jqxy])v", r"\1u", body)
    if body in ("m", "n", "ng"):
        return "", body, tone
    ini, fin = "", body
    for i in INITIALS[system]:
        if body.startswith(i) and len(body) > len(i):
            ini, fin = i, body[len(i):]
            break
    if system == "pinyin":
        if ini in ("y", "w"):
            fin = PY_YW_FINAL.get(ini + fin, fin)
        elif ini in ("j", "q", "x") and fin.startswith("u"):
            fin = "v" + fin[1:]
    return ini, fin, tone


def cards():
    for system in ("pinyin", "jyutping"):
        for k in INITIALS[system]:
            yield system, 0, k
        for k in FINALS[system]:
            yield system, 1, k
        for k in TONES[system]:
            yield system, 2, k


def parts_of(item, system):
    if not all(s[system] for s in item["syllables"]):
        return [("?", "?", "?")]  # no reading in this system
    return [chart_parts(s[system], system) for s in item["syllables"]]


def in_normal_pool(item):
    return item["kind"] != "char" or item["level"] == 1


def load_base():
    items = []
    for f in ("chars", "words", "phrases"):
        items += json.loads((PUBLIC / f"{f}.json").read_text(encoding="utf-8"))["items"]
    return items


def common_char(simp, trad):
    """GB2312 level-1 (3755 most used simplified chars) and Big5 常用字 (A440-C67E) for the trad form."""
    try:
        g = simp.encode("gb2312")
        b = trad.encode("big5")
    except UnicodeEncodeError:
        return False
    return 0xB0 <= g[0] <= 0xD7 and 0xA440 <= (b[0] << 8 | b[1]) <= 0xC67E


def candidates(floor, ceiling=None):
    """jieba words (1-4 Han chars) with frequency in [floor, ceiling), most frequent first, annotated."""
    dict_path = Path(jieba.__file__).parent / "dict.txt"
    rows = []
    for line in dict_path.read_text(encoding="utf-8").splitlines():
        parts = line.split()
        if len(parts) < 3:
            continue
        w, freq, tag = parts[0], int(parts[1]), parts[2]
        if not is_han(w) or not 1 <= len(w) <= 4 or tag in SKIP_TAGS:
            continue
        i = 1 if len(w) == 1 else 0
        if freq < floor[i] or (ceiling and freq >= ceiling[i]):
            continue
        rows.append((freq, w))
    rows.sort(reverse=True)
    for freq, w in rows:
        trad = to_trad(w)
        if not all(common_char(a, b) for a, b in zip(w, trad)):
            continue
        try:
            py = clause_pinyin([w])
            jp = clause_jyutping(trad)
        except TypeError:  # pypinyin chokes on chars it has no reading for
            continue
        if len(py) != len(w) or len(jp) != len(w) or None in py or None in jp:
            continue
        yield {
            "text": w, "textTrad": trad, "freq": freq,
            "syllables": [
                {"hanzi": c, "hanziTrad": t, "pinyin": p, "jyutping": j, "polyphonic": False}
                for c, t, p, j in zip(w, trad, py, jp)
            ],
        }


def cantonese_only():
    for trad in CANTONESE_ONLY:
        jp = clause_jyutping(trad)
        if None in jp or len(jp) != len(trad):
            continue
        yield {
            "text": trad, "textTrad": trad, "freq": 0,
            "syllables": [
                {"hanzi": c, "hanziTrad": c, "pinyin": "", "jyutping": j, "polyphonic": False}
                for c, j in zip(trad, jp)
            ],
        }


def main():
    base = load_base()
    seen_text = {it["text"] for it in base}
    common = list(cantonese_only()) + list(candidates(COMMON))
    rare = list(candidates(RARE, COMMON))
    print(f"{len(common)} common + {len(rare)} rare annotated candidates")

    chosen = {}  # text -> item
    report = []
    for system, cat, key in cards():
        def strict(it):
            return all(p[cat] == key for p in parts_of(it, system))

        def touches(it):
            return any(p[cat] == key for p in parts_of(it, system))

        base_strict = sum(1 for it in base if strict(it))
        base_touch = sum(1 for it in base if in_normal_pool(it) and touches(it) and not strict(it))
        if base_strict >= BUFFER:
            continue
        n_strict, n_touch = base_strict, base_touch
        picked = [c for c in chosen.values() if strict(c)]
        n_strict += len(picked)
        cand = common + rare
        for c in cand:
            if n_strict >= BUFFER:
                break
            if c["text"] in seen_text or c["text"] in chosen or not strict(c):
                continue
            chosen[c["text"]] = c
            n_strict += 1
        n_touch += sum(1 for c in chosen.values() if touches(c) and not strict(c))
        for c in cand:
            if n_strict + n_touch >= BUFFER:
                break
            if c["text"] in seen_text or c["text"] in chosen or strict(c) or not touches(c):
                continue
            chosen[c["text"]] = c
            n_touch += 1
        report.append(f"{system:8} {['initial', 'final', 'tone'][cat]:7} {key:5} "
                      f"novel {base_strict:3} -> strict {n_strict:3}, +partial {n_touch:3}")

    items = []
    for i, c in enumerate(sorted(chosen.values(), key=lambda c: -c["freq"]), 1):
        n = len(c["text"])
        items.append({
            "id": f"x-{i:06d}",
            "kind": "char" if n == 1 else "word",
            "text": c["text"], "textTrad": c["textTrad"], "syllables": c["syllables"],
            "level": 1 if n == 1 else 2 if n == 2 else 3,
            "freq": c["freq"],
            "chapter": 0,
        })
    out = {"version": 1, "source": "jieba 詞頻（拼音表重點練習補充）", "generatedAt": date.today().isoformat(),
           "items": items}
    (PUBLIC / "extra.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")),
                                       encoding="utf-8")
    print("\n".join(report))
    print(f"wrote {len(items)} items to {PUBLIC}/extra.json")


if __name__ == "__main__":
    main()
