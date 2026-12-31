"""Shared paths and helpers for the 奔龍 data pipeline."""
from pathlib import Path
import os
import re

ROOT = Path(__file__).resolve().parent.parent
PIPE = ROOT / "pipeline"
DATA = ROOT / "data"
# "classics" = public-domain corpus bundled with the mobile app (run_classics.py); default = the novel (web app)
CLASSICS = os.environ.get("CTF_CORPUS") == "classics"
RAW = DATA / ("raw-classics" if CLASSICS else "raw")
WORK = RAW / "work"          # intermediate files (contain full text -> stay in gitignored raw/)
PUBLIC = ROOT / "apps" / "mobile" / "assets" / "data" if CLASSICS else ROOT / "apps" / "web" / "public" / "data"
CHAPTERS = list(range(1, 14))
SOURCE = "魯迅、朱自清散文及小說（公有領域）" if CLASSICS else "倪匡《奔龍》"

HAN_RE = re.compile(r"^[一-鿿]+$")


def is_han(s: str) -> bool:
    return bool(s) and bool(HAN_RE.match(s))


for d in (RAW, WORK):
    d.mkdir(parents=True, exist_ok=True)


# Early-20th-century words that do not belong in a study app rated for all ages (classics corpus only)
UNSUITABLE = re.compile("支那|裸|死尸|畜生|枪毙|自杀|强盗|杀头|吃人|鸦片|妈的")


def suitable(text: str) -> bool:
    return not (CLASSICS and UNSUITABLE.search(text))
