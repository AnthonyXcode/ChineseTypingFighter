"""Paragraph drill passages -> apps/web/public/data/paragraphs.json.

Groups consecutive sentences of one chapter into passages of MIN_HAN..MAX_HAN Han characters and
keeps PARA_COUNT of them, spread evenly over the chapters. Readings come straight from the
in-context annotation (annotate.py: phrase-aware pypinyin, ToJyutping, OpenCC s2hk, overrides).

Unlike the other exports these passages are verbatim excerpts of the novel; the owner chose to
include them for the paragraph drill. PARA_COUNT keeps the share of the novel small.

Token shape (compact keys, the file is fetched by the browser):
  {"s": simplified, "t": traditional, "py": "zhong1", "jp": "zung1", "pyAlt": [...]}  Han char
  {"s": "，", "t": "，"}                                                               punctuation
Run: .venv/bin/python -I -B pipeline/paragraphs.py
"""
import json
import random
from collections import defaultdict
from datetime import datetime, timezone

import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))  # noqa: E402
from common import WORK, PUBLIC, SOURCE, suitable

MIN_HAN = 50
MAX_HAN = 100
PARA_COUNT = 60
SEED = 20261210
# Mandarin tone sandhi: the learner may type the citation or the sandhi tone.
PY_SANDHI = {"一": ["yi1", "yi2", "yi4"], "不": ["bu4", "bu2"]}
# Hong Kong style quotes in the traditional text
TRAD_PUNCT = {"“": "「", "”": "」", "‘": "『", "’": "』"}


def sentence_tokens(si, sent, clauses_of):
    """Tokens of one sentence, or None if a Han char lacks a reading."""
    by_pos = {}
    for cl in clauses_of[si]:
        for i, ch in enumerate(cl["text"]):
            by_pos[cl["start"] + i] = (ch, cl["trad"][i], cl["py"][i], cl["jp"][i])
    out = []
    for pos, ch in enumerate(sent["text"]):
        if pos in by_pos:
            s, t, py, jp = by_pos[pos]
            if not py or not jp:
                return None
            tok = {"s": s, "t": t, "py": py, "jp": jp}
            alts = [r for r in PY_SANDHI.get(s, []) if r != py]
            if alts:
                tok["pyAlt"] = alts
            out.append(tok)
        elif ch.strip():
            out.append({"s": ch, "t": TRAD_PUNCT.get(ch, ch)})
    return out


def clean(tokens):
    """Suitable for all ages and free of stray marks from the source page (﹋ ...)."""
    text = "".join(t["s"] for t in tokens)
    return suitable(text) and all("py" in t or t["s"] in "，。！？；：、…—·“”‘’（）《》" for t in tokens)


def han_count(tokens):
    return sum(1 for t in tokens if "py" in t)


def main():
    d = json.loads((WORK / "annotated.json").read_text(encoding="utf-8"))
    sents, clauses = d["sentences"], d["clauses"]
    clauses_of = defaultdict(list)
    for cl in clauses:
        clauses_of[cl["sent"]].append(cl)
    toks = [sentence_tokens(i, s, clauses_of) for i, s in enumerate(sents)]

    # greedy, non-overlapping passages of whole consecutive sentences within a chapter
    by_ch = defaultdict(list)
    i = 0
    while i < len(sents):
        acc, n, j = [], 0, i
        while j < len(sents) and sents[j]["ch"] == sents[i]["ch"] and toks[j] is not None:
            acc += toks[j]
            n = han_count(acc)
            j += 1
            if n >= MIN_HAN:
                break
        if MIN_HAN <= n <= MAX_HAN and clean(acc):
            by_ch[sents[i]["ch"]].append(acc)
            i = j
        else:
            i += 1

    rng = random.Random(SEED)
    chapters = sorted(by_ch)
    total = sum(len(v) for v in by_ch.values())
    picked = []
    for ch in chapters:
        pool = by_ch[ch]
        k = min(len(pool), max(1, round(PARA_COUNT * len(pool) / total)))
        for tokens in sorted(rng.sample(range(len(pool)), k)):
            picked.append((ch, pool[tokens]))
    picked = picked[:PARA_COUNT]

    paragraphs = [{"id": f"g-{n + 1:04d}", "chapter": ch, "tokens": tokens} for n, (ch, tokens) in enumerate(picked)]
    out = {
        "version": 1,
        "source": SOURCE,
        "generatedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "paragraphs": paragraphs,
    }
    PUBLIC.mkdir(parents=True, exist_ok=True)
    (PUBLIC / "paragraphs.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    han = sum(han_count(p["tokens"]) for p in paragraphs)
    novel = sum(len(cl["text"]) for cl in clauses)
    print(f"paragraphs: {len(paragraphs)} passages ({total} candidates), {han} Han chars = {han / novel:.1%} of the novel")


if __name__ == "__main__":
    main()
