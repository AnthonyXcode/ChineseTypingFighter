"""Build the word lists bundled with the mobile app -> apps/mobile/assets/data/*.json.

Same stages as run_all.py, on public-domain texts (see scrape_classics.py).
Usage:  .venv/bin/python -I -B pipeline/run_classics.py   (from the project root)
"""
import os
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))  # noqa: E402
sys.dont_write_bytecode = True
os.environ["CTF_CORPUS"] = "classics"  # before common.py is imported
import scrape_classics, segment, annotate, grade, export, extra, paragraphs, validate  # noqa: E401,E402

for stage in (scrape_classics, segment, annotate, grade, export, extra, paragraphs, validate):
    stage.main()
