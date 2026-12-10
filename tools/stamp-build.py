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

def rotate(build, data):
    """Give the app assets a filename that carries this build id.

    A deploy must never reuse a filename whose bytes changed: a phone with a
    warm browser cache keeps the old copy under the old name and pairs it with
    the new page, which is how the packages area went blank for a customer.
    Renames the entry bundle, the supabase chunk and the css, and repoints every
    reference: the html pages, the entry's chunk import, and the chunk's
    circular import back to the entry plus its preload map.
    """
    assets = ROOT / "assets"
    entry_path = data.get("entry") or ""
    entry_name = pathlib.PurePosixPath(entry_path).name
    if not entry_name or not (assets / entry_name).exists():
        print("rotate: entry not found, skipped:", entry_name)
        return data
    esrc = (assets / entry_name).read_text(encoding="utf8")
    m = re.search(r'import\("\./(store-supabase-[^"]+\.js)"\)', esrc)
    if not m:
        print("rotate: no supabase chunk import in", entry_name, "- skipped")
        return data
    chunk_name = m.group(1)
    csrc = (assets / chunk_name).read_text(encoding="utf8")
    idx = (ROOT / "index.html").read_text(encoding="utf8")
    mc = re.search(r'assets/(index-[^"]+\.css)', idx)
    css_name = mc.group(1) if mc else None

    new_entry = f"index-{build}.js"
    new_chunk = f"store-supabase-{build}.js"
    new_css = f"index-{build}.css" if css_name else None
    if new_entry == entry_name:
        print("rotate: already rotated for this build")
        return data

    esrc2 = esrc.replace(chunk_name, new_chunk)
    csrc2 = csrc.replace(entry_name, new_entry)
    if css_name and new_css:
        csrc2 = csrc2.replace(css_name, new_css)
        (assets / new_css).write_text((assets / css_name).read_text(encoding="utf8"), encoding="utf8")
    (assets / new_entry).write_text(esrc2, encoding="utf8")
    (assets / new_chunk).write_text(csrc2, encoding="utf8")
    data["entry"] = f"/7store/assets/{new_entry}"

    pages = 0
    for p in ROOT.rglob("*.html"):
        if ".git" in p.parts or p.name in SKIP:
            continue
        t = p.read_text(encoding="utf8")
        t2 = t.replace(entry_name, new_entry).replace(chunk_name, new_chunk)
        if css_name and new_css:
            t2 = t2.replace(css_name, new_css)
        if t2 != t:
            p.write_text(t2, encoding="utf8")
            pages += 1
    print(f"rotate: {entry_name} -> {new_entry}, {chunk_name} -> {new_chunk}"
          + (f", {css_name} -> {new_css}" if css_name else "")
          + f", {pages} pages repointed")
    return data



BUILD_FILE = re.compile(r'^(?:index|store-supabase)-(\d{8}-\d{4})\.(?:js|css)$')
GRACE_MINUTES = 30


def prune(build):
    """Delete build files that no page can ask for any more.

    The current build always stays. The previous one stays only while it is
    younger than GRACE_MINUTES, because a phone that loaded a page seconds
    before the deploy may still ask for it; after that it is gone too. Nothing
    older than that is ever kept, so old bundles cannot pile up and be served
    by accident.
    """
    import time
    assets = ROOT / "assets"
    builds = {}
    for f in assets.iterdir():
        m = BUILD_FILE.match(f.name)
        if m:
            builds.setdefault(m.group(1), []).append(f)
    keep = {build}
    older = sorted(b for b in builds if b != build)
    if older:
        prev = older[-1]
        age = (time.time() - max(x.stat().st_mtime for x in builds[prev])) / 60
        if age <= GRACE_MINUTES:
            keep.add(prev)
    removed = []
    for b, files in builds.items():
        if b in keep:
            continue
        for f in files:
            f.unlink()
            removed.append(f.name)
    print(f"prune: removed {len(removed)} old build files, kept {sorted(keep)}")


HELPER_JS = re.compile(r'src="(/7store/(?!assets/)[A-Za-z0-9_.-]+\.js)(?:\?v=[^"]*)?"')


def stamp_helpers(build):
    """Put the build id on every helper script reference.

    The helper scripts keep the same file name, so a phone that kept one in
    its cache would run yesterday's code. The query is the build id, so a new
    deploy is a new URL and the old one is never asked for again.
    """
    n = 0
    for p in sorted(ROOT.rglob("*.html")):
        if ".git" in p.parts or p.name in SKIP:
            continue
        s = p.read_text(encoding="utf8")
        s2 = HELPER_JS.sub(lambda m: 'src="%s?v=%s"' % (m.group(1), build), s)
        if s2 != s:
            p.write_text(s2, encoding="utf8")
            n += 1
    print(f"helpers: build id on every script reference in {n} pages")


HELPER_REF = re.compile(r'/7store/([A-Za-z0-9_.-]+?)\.js(?:\?v=[^"\']*)?')
BUILD_SUFFIX = re.compile(r'(?:\.\d{8}-\d{4})+$')


def helper_base(name):
    return BUILD_SUFFIX.sub('', name)


IMG_REF = re.compile(r'/7store/([A-Za-z0-9_.-]+?\.(?:webp|png|jpe?g|svg|gif|ico))(?:\?v=[^"\')\s]*)?')


def stamp_images(build):
    """Version every root image reference with the build.

    Images are cached by the edge for 30 days, so a replaced picture kept
    showing the old file next to the new one. A ?v=<build> query makes each
    deploy a new URL for the same file.
    """
    def one(m):
        return f"/7store/{m.group(1)}?v={build}"
    touched = 0
    targets = [p for p in ROOT.rglob("*.html") if ".git" not in p.parts and p.name not in SKIP]
    targets += [f for f in ROOT.glob("*.js") if BUILD_SUFFIX.search(f.name)]
    for p in sorted(targets):
        t = p.read_text(encoding="utf8")
        t2 = IMG_REF.sub(one, t)
        if t2 != t:
            p.write_text(t2, encoding="utf8")
            touched += 1
    print(f"images: versioned in {touched} files")


def hash_helpers(build):
    """Give every root helper script a filename that carries the build.

    The helpers keep a stable name, so a phone (or an edge) that kept one
    cached kept running yesterday's code. Copying each one to
    name.<build>.js and pointing every reference at the copy means a deploy is
    a set of brand new URLs, and the old ones are never asked for again.
    Loaders inside the scripts are rewritten too, and old copies are deleted.
    """
    import shutil
    names = set()
    for p in ROOT.glob("*.html"):
        for m in HELPER_REF.finditer(p.read_text(encoding="utf8")):
            names.add(helper_base(m.group(1)))
    for p in sorted(ROOT.rglob("*.html")):
        if ".git" in p.parts or p.name in SKIP:
            continue
        for m in HELPER_REF.finditer(p.read_text(encoding="utf8")):
            names.add(helper_base(m.group(1)))
    names = {n for n in names if (ROOT / (n + ".js")).exists()}
    for n in sorted(names):
        src = ROOT / (n + ".js")
        shutil.copyfile(src, ROOT / f"{n}.{build}.js")
    def repoint(text):
        def one(m):
            base = helper_base(m.group(1))
            return f"/7store/{base}.{build}.js" if base in names else m.group(0)
        return HELPER_REF.sub(one, text)
    touched = 0
    for p in sorted(ROOT.rglob("*.html")):
        if ".git" in p.parts or p.name in SKIP:
            continue
        t = p.read_text(encoding="utf8")
        t2 = repoint(t)
        if t2 != t:
            p.write_text(t2, encoding="utf8")
            touched += 1
    for n in sorted(names):
        f = ROOT / f"{n}.{build}.js"
        t = f.read_text(encoding="utf8")
        t2 = repoint(t)
        if t2 != t:
            f.write_text(t2, encoding="utf8")
    # old copies go
    pat = re.compile(r'^(.+?)\.(\d{8}-\d{4})\.js$')
    gone = 0
    for f in ROOT.glob("*.js"):
        m = pat.match(f.name)
        if m and m.group(1) in names and m.group(2) != build:
            f.unlink(); gone += 1
    print(f"helpers: {len(names)} scripts hashed for {build}, {touched} pages repointed, {gone} old copies removed")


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
    else:
        data.setdefault("entry", "/7store/assets/index-ops12-20261207.js")
        data = rotate(build, data)
    bj.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    prune(build)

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
    hash_helpers(build)
    stamp_images(build)

if __name__ == "__main__":
    main()
