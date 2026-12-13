#!/usr/bin/env bash
# Bring the storefront back in one go. Nothing here runs until the owner says go.
#
#   bash tools/release.sh 20261213-0600
#
# What it does, in one deploy:
#   1. puts the real pages back (the commit before the maintenance notice),
#   2. points them at the bundles that exist and adds the lazy-image helper,
#   3. stamps one build id across every page and deletes the older bundle files,
#   4. restores the stylesheet under the new build id.
# Ordering permissions and the phone gate are separate SQL steps (see below), so
# the pages and the server rules land together.
set -euo pipefail
BUILD="${1:?usage: release.sh <build-id>  e.g. 20261213-0600}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

MAINT_BASE="bdcf5f2b"      # the commit whose parent still has the real pages
echo "1/5 restoring pages from $MAINT_BASE^"
git checkout "$MAINT_BASE^" -- . ':!db' ':!tools' || {
  echo "could not restore pages from git"; exit 1; }

echo "2/5 pointing pages at the bundles that exist"
python3 - "$BUILD" <<'PY'
import pathlib, re, sys, glob
root = pathlib.Path('.')
entry = sorted(glob.glob('assets/index-*.js'))[-1]
chunk = sorted(glob.glob('assets/store-supabase-*.js'))[-1]
css = 'assets/index-20261213-0348.css'
for p in root.rglob('*.html'):
    if '.git' in p.parts or p.name == 'google97b7826230dfc1bd.html':
        continue
    t = p.read_text(encoding='utf8')
    t2 = re.sub(r'index-\d{8}-\d{4}\.js', entry.split('/')[-1], t)
    t2 = re.sub(r'store-supabase-\d{8}-\d{4}\.js', chunk.split('/')[-1], t2)
    t2 = re.sub(r'index-\d{8}-\d{4}\.css', css.split('/')[-1], t2)
    if 's7gate.js' not in t2:
        t2 = t2.replace('</head>', '  <script defer src="/7store/s7gate.js"></script>\n</head>')
    if 's7lazy.js' not in t2:
        t2 = t2.replace('</body>', '  <script defer src="/7store/s7lazy.js"></script>\n</body>')
    if t2 != t:
        p.write_text(t2, encoding='utf8')
print('pages repointed')

for rel in ('login/index.html', 'account/index.html'):
    q = root / rel
    if not q.exists():
        continue
    t = q.read_text(encoding='utf8')
    if 's7verifyboot.js' not in t:
        t = t.replace('</body>', '  <script defer src="/7store/s7verify.js"></script>' + chr(10) + '  <script defer src="/7store/s7verifyboot.js"></script>' + chr(10) + '</body>')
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
echo
echo "now, in this order:"
echo "  psql -f db/2026-12-13-maintenance-off.sql      # order permissions back"
echo "  psql -f db/2026-12-13-order-phone-gate.sql     # (only if the verify screen is live)"
echo "  update public.settings set value = jsonb_set(value,'{on}','true') where key='orders_require_phone_verified';"
echo "  git add -A && git commit -m 'release: $BUILD' && git push origin gh-pages"
