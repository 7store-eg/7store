#!/usr/bin/env python3
"""Stamp a new build id into build.json and every page's build pin.

Usage: python3 tools/stamp-build.py 20261207-0115 [--entry /7store/assets/index-XXXX.js]

Every page carries <script data-s7build="ID"> that fetches /7store/build.json with
cache:no-store and reloads once with ?qa=ID when the ids differ. The two must always
be stamped together, or each page pays one extra redirect per session.

The Google site-verification file is left alone on purpose.
"""
import json, pathlib, re, sys

SKIP = {"google97b7826230dfc1bd.html"}
ROOT = pathlib.Path(__file__).resolve().parent.parent

def main():
    if len(sys.argv) < 2:
        sys.exit("usage: stamp-build.py <build-id> [--entry PATH]")
    build = sys.argv[1].strip()
    entry = None
    if "--entry" in sys.argv:
        entry = sys.argv[sys.argv.index("--entry") + 1]
    bj = ROOT / "build.json"
    data = json.loads(bj.read_text(encoding="utf8")) if bj.exists() else {}
    data["build"] = build
    if entry:
        data["entry"] = entry
    data.setdefault("entry", "/7store/assets/index-ops12-20261207.js")
    bj.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf8")

    changed = 0
    total = 0
    for p in sorted(ROOT.rglob("*.html")):
        if ".git" in p.parts or p.name in SKIP:
            continue
        s = p.read_text(encoding="utf8")
        if 'data-s7build' not in s:
            print("UNSTAMPED (no pin block, needs manual insert):", p.relative_to(ROOT))
            continue
        total += 1
        s2 = re.sub(r'data-s7build="[^"]*"', f'data-s7build="{build}"', s)
        s2 = re.sub(r'var B="[^"]*"', f'var B="{build}"', s2)
        if s2 != s:
            p.write_text(s2, encoding="utf8")
            changed += 1
    print(f"build id {build}: stamped {total} pages, {changed} changed, build.json updated")

if __name__ == "__main__":
    main()
