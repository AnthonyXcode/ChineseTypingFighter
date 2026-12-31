"""Stage 1 for the mobile corpus: public-domain essays from zh.wikisource.org (cached, never re-downloaded).

The App Store build must not contain 倪匡《奔龍》, which is still under copyright. These authors died in
1936 (魯迅) and 1948 (朱自清) and every text was published before 1931, so they are in the public domain
in Hong Kong, China, Taiwan and the United States.

Writes simplified text to data/raw-classics/work/chNN.txt, the input of segment.py.
Run through run_classics.py.
"""
import html
import re
import time

import requests
from opencc import OpenCC
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))  # noqa: E402
from common import RAW, WORK

API = "https://zh.wikisource.org/w/api.php"
HEADERS = {"User-Agent": "Mozilla/5.0"}
# chapter -> Wikisource pages; keep in step with CLASSIC_CHAPTERS in apps/mobile/src/content.ts
CHAPTER_PAGES = [
    ["孔乙己"],
    ["一件小事", "兔和貓"],
    ["鴨的喜劇", "匆匆"],
    ["故鄉"],
    ["社戲"],
    ["背影", "荷塘月色"],
    ["阿長與《山海經》"],
    ["五猖會"],
    ["從百草園到三味書屋"],
    ["父亲的病"],
    ["琐记"],
    ["藤野先生"],
    ["范愛農"],
]
HAN = re.compile(r"[一-鿿]")
# editorial footnotes and licence boxes on the page are not part of the works
NOTES = re.compile(r"公有领域|版权|出版社|纪念委员会|工作人员|初次发表|最初发表|本篇|编集|编印|注释")
t2s = OpenCC("t2s")


def fetch(title):
    out = RAW / (re.sub(r"\W", "_", title) + ".html")
    if not out.exists():
        for _ in range(4):
            r = requests.get(API, params={"action": "parse", "page": title, "prop": "text", "redirects": 1,
                                          "format": "json", "formatversion": 2, "variant": "zh-hans"},
                             headers=HEADERS, timeout=30)
            if r.status_code != 429:
                break
            time.sleep(min(60, int(r.headers.get("Retry-After") or 15)))
        r.raise_for_status()
        out.write_text(r.json()["parse"]["text"], encoding="utf-8")
        time.sleep(3)
    return out.read_text(encoding="utf-8")


def extract(raw):
    raw = re.sub(r"(?is)<(style|script|table|sup|h\d)\b.*?</\1>", "", raw)
    paras = re.findall(r"(?is)<p\b[^>]*>(.*?)</p>", raw)
    lines = []
    for p in paras:
        t = html.unescape(re.sub(r"(?s)<[^>]+>", "", p))
        t = t2s.convert(re.sub(r"[\s\u200b\ufeff]+", "", t))
        t = re.sub(r"\[\d+\]", "", t)
        # older spellings -> the standard forms learners know
        t = t.replace("甚么", "什么").replace("馀", "余")
        t = re.sub(r"(?<![显名土卓论编])著(?![名作者书述])", "着", t)
        # the rest of the pipeline works on “ ” ‘ ’
        t = t.translate(str.maketrans("「」『』", "“”‘’"))
        if len(HAN.findall(t)) >= 4 and not NOTES.search(t):
            lines.append(t)
    return "\n".join(lines)


def main():
    for i, titles in enumerate(CHAPTER_PAGES, 1):
        parts = [extract(fetch(t)) for t in titles]
        for t, p in zip(titles, parts):
            print(f"ch{i:02d} {t}: {len(HAN.findall(p))} Han  {p[:26]!r} … {p[-22:]!r}")
        (WORK / f"ch{i:02d}.txt").write_text("\n".join(parts), encoding="utf-8")


if __name__ == "__main__":
    main()
