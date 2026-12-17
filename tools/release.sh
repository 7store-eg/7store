#!/usr/bin/env bash
# Bring the storefront back in one go. Nothing here runs until the owner says go.
#
#   bash tools/release.sh 20261213-0600
#
# One deploy does all of it: the real pages come back, they point at the bundles that
# exist, the lazy-image helper and the maintenance gate are wired in, the phone
# confirmation step rides on /login and /account, and one build id is stamped across
# every page while the older bundle files are deleted.
#
# Ordering permissions and the phone gate are separate SQL steps, printed at the end,
# so the pages and the server rules land together.
set -euo pipefail
BUILD="${1:?usage: release.sh <build-id>  e.g. 20261213-0600}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# 1/5 used to be `git checkout 943abbaa -- . ':!db' ':!tools'`, which put every
# tracked file back to the pre-maintenance commit and silently undid anything
# edited since (the SEO title and description, page copy, the download page...).
# The branch carries the real pages itself now, so the build reads the working
# tree and nothing is reset. Keep edits in the files; they survive a release.
echo "1/5 using the pages in the working tree (no reset to a base commit)"
python3 tools/game-copy.py >/dev/null 2>&1 || true
python3 tools/seo-home.py >/dev/null 2>&1 || true
python3 tools/seo-pages.py >/dev/null 2>&1 || true

echo "2/5 pointing pages at bundles that exist and wiring the helpers"
python3 - "$BUILD" <<'PY'
import glob, json, os, pathlib, re, shutil, sys

build = sys.argv[1]
root = pathlib.Path('.')
assets = root / 'assets'

entry = sorted(glob.glob('assets/index-*.js'))[-1].split('/')[-1]
chunk = sorted(glob.glob('assets/store-supabase-*.js'))[-1].split('/')[-1]
css = 'index-%s.css' % build

# the stylesheet the pages will ask for has to exist before stamp-build reads it
shutil.copyfile('tools/storefront.css', str(assets / css))

# build.json must name the entry that exists, or rotate() bails out
data = json.loads((root / 'build.json').read_text(encoding='utf8'))
data['entry'] = '/7store/assets/' + entry
(root / 'build.json').write_text(json.dumps(data, ensure_ascii=False), encoding='utf8')

pages = 0
for p in sorted(root.rglob('*.html')):
    if '.git' in p.parts or p.name == 'google97b7826230dfc1bd.html':
        continue
    # the private app store under /apps/ is its own little site: no store helpers,
    # no build stamp, and the mirror/gate scripts would break it
    if p.parts and p.parts[0] == 'apps':
        continue
    t = p.read_text(encoding='utf8')
    t2 = re.sub(r'index-\d{8}-\d{4}\.js', entry, t)
    t2 = re.sub(r'store-supabase-\d{8}-\d{4}\.js', chunk, t2)
    t2 = re.sub(r'index-\d{8}-\d{4}\.css', css, t2)
    if 'rel="preconnect"' not in t2:
        t2 = t2.replace('</head>', '  <link rel="preconnect" href="https://sqwwcgvtpbmhsksyrtol.supabase.co" crossorigin>\n  <link rel="dns-prefetch" href="https://sqwwcgvtpbmhsksyrtol.supabase.co">\n</head>')
    if 'admin' in p.parts and 's7adminstop' not in t2:
        t2 = t2.replace('</body>', '  <script defer src="/7store/s7adminstop.js"></script>\n</body>')
    if 'admin' in p.parts and 's7suppliernav' not in t2:
        t2 = t2.replace('</body>', '  <script defer src="/7store/s7suppliernav.js"></script>\n</body>')
    if 'admin' in p.parts and 's7adminfast' not in t2:
        t2 = t2.replace('<script type="module"', '  <script src="/7store/s7adminfast.js"></script>\n    <script type="module"', 1)
    if 's7mirror' not in t2:
        t2 = t2.replace('<head>', '<head>\n  <script src="/7store/s7mirror.js"></script>', 1)
    if 'admin' in p.parts:
        t2 = re.sub(r's7adminmobile\.css\?v=\d{8}-\d{4}', 's7adminmobile.css?v=' + build, t2)
    if 'admin' in p.parts and 's7adminmobile.css' not in t2:
        t2 = t2.replace('</head>', '  <link rel="stylesheet" href="/7store/s7adminmobile.css?v=' + build + '">\n</head>')
    if 'admin' in p.parts and 's7adminmobile' not in t2:
        t2 = t2.replace('</body>', '  <script defer src="/7store/s7adminmobile.js"></script>\n</body>')
    if 's7gate' not in t2:
        t2 = t2.replace('</head>', '  <script defer src="/7store/s7gate.js"></script>\n</head>')
    if os.environ.get('S7_DESIGN') == '1' and 's7design.css' not in t2:
        t2 = t2.replace('</head>', '  <link rel="stylesheet" href="/7store/s7design.css?v=' + build + '">\n</head>')
    if os.environ.get('S7_DESIGN') == '1' and 's7design' not in t2:
        t2 = t2.replace('</body>', '  <script defer src="/7store/s7design.js"></script>\n</body>')
    if p.parts and p.parts[0] == 'g' and 's7quickorder' not in t2:
        t2 = t2.replace('</body>', '  <script defer src="/7store/s7quickorder.js"></script>\n</body>')
    if 's7lazy' not in t2:
        t2 = t2.replace('</body>', '  <script defer src="/7store/s7lazy.js"></script>\n</body>')
    # every release used to append another copy of each helper (the guard looked
    # for the unhashed name). Collapse duplicate script tags down to one.
    seen = set()
    def _keep(m):
        src = m.group(1)
        base = re.sub(r"\\.[0-9]{8}-[0-9]{4}\\.js$", ".js", src)
        if base in seen:
            return ""
        seen.add(base)
        return m.group(0)
    t2 = re.sub(r'<script[^>]*src="([^"]+)"[^>]*></script>', _keep, t2)
    if t2 != t:
        p.write_text(t2, encoding='utf8')
        pages += 1
print('pages repointed:', pages)

for rel in ('login/index.html', 'account/index.html'):
    q = root / rel
    if not q.exists():
        continue
    t = q.read_text(encoding='utf8')
    if 's7verifyboot' not in t:
        t = t.replace('</body>', '  <script defer src="/7store/s7verify.js"></script>\n'
                                '  <script defer src="/7store/s7verifyboot.js"></script>\n</body>')
        q.write_text(t, encoding='utf8')
        print('verify step added to', rel)
PY

echo "3/5 stamping build $BUILD"
python3 tools/stamp-build.py "$BUILD"

echo "4/5 stylesheet under the new id"
cp tools/storefront.css "assets/index-${BUILD}.css"

echo "5/5 syntax check"
node --check "assets/index-${BUILD}.js"
node --check "assets/store-supabase-${BUILD}.js"
node --check sw.js
node --check s7gate.js
node --check s7lazy.js
node --check s7design.js
node --check s7verifyboot.js

echo
echo "ready. now, in this order:"
echo "  psql -f db/2026-12-13-maintenance-off.sql      # order permissions back"
echo "  update public.settings set value = jsonb_set(value,'{on}','false') where key='maintenance';"
echo "  # the phone gate stays off until the verify screen is live for real customers"
echo "  # S7_DESIGN=1 bash tools/release.sh <build> ships the tidied layout (s7design.css)
  # bash tools/preview-repoint.sh <build>   # after the push: keep the admin preview pointing at live files"
echo "  git add -A && git commit -m 'release: $BUILD' && git push origin gh-pages"
