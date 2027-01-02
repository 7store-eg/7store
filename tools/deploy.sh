#!/usr/bin/env bash
# نشر آمن لـ 7 ستور: يبني كل حاجة تحت معرّف بناء جديد، يتأكد إن كل ملف
# مطلوب موجود فعلًا، وبعدين يرفع على مرحلتين:
#
#   1) الملفات الجديدة بس (assets + helper scripts) — الصفحات القديمة تفضل
#      شغالة وهي بتشاور على ملفاتها القديمة اللي لسه موجودة.
#   2) الصفحات المحدّثة + حذف ملفات البناء القديم — بعد ما نتأكد إن الجديد
#      بيرجع 200 على السيرفر.
#
# كده لو النشر اتقطع في النص، الموقع بيفضل شغال بالنسخة القديمة.
#
# الاستخدام:  bash tools/deploy.sh 20270101-1200
#            bash tools/deploy.sh            # معرّف من الوقت الحالي
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
BUILD="${1:-$(date +%Y%m%d-%H%M)}"
SITE="${S7_SITE:-https://7store.dpdns.org}"
UA='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36'

echo "== 0/6 فحص نظافة الشغل =="
if [ -n "$(git status --porcelain -- . ':!tools/deploy.sh')" ]; then
  echo "في تعديلات غير محفوظة. اعمل commit أو stash الأول." >&2
  exit 1
fi
git fetch origin gh-pages --quiet
if [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/gh-pages)" ]; then
  echo "الفرع مختلف عن origin/gh-pages. اعمل pull --rebase الأول." >&2
  exit 1
fi

echo "== 1/6 بناء $BUILD =="
S7_DESIGN=1 bash tools/release.sh "$BUILD"

echo "== 2/6 كل ملف مطلوب من الصفحات موجود؟ =="
python3 - "$BUILD" <<'PY'
import re, sys, pathlib
build = sys.argv[1]
root = pathlib.Path('.')
ref = re.compile(r'/7store/([A-Za-z0-9_./-]+\.(?:js|css|webp|png|jpe?g|svg|gif|ico|woff2|webmanifest))(?:\?[^"\'\s]*)?')
missing = {}
for p in sorted(root.rglob('*.html')):
    if '.git' in p.parts:
        continue
    for m in ref.finditer(p.read_text(encoding='utf8')):
        rel = m.group(1)
        if rel == 'build.js':      # بيتولّد على السيرفر، مش ملف في الريبو
            continue
        if not (root / rel).exists():
            missing.setdefault(rel, []).append(str(p))
# الملفات اللي بيتولّدها النشر على السيرفر مش في الريبو، فنتجاهل اللي تحتها
if missing:
    print('ملفات مطلوبة ومش موجودة في الشجرة:')
    for rel, pages in sorted(missing.items())[:40]:
        print('  ', rel, '<-', pages[0], f'(+{len(pages)-1})' if len(pages) > 1 else '')
    sys.exit(1)
print('كل الإشارات لملفات محلية موجودة ✔')
PY

echo "== 3/6 المرحلة الأولى: الملفات الجديدة بس =="
git add -A
git diff --cached --diff-filter=D --name-only -z | xargs -0 -r git restore --staged --
if git diff --cached --quiet; then
  echo "مفيش ملفات جديدة تترفع."
else
  git commit -q -m "release $BUILD: الملفات الجديدة (assets + helpers) قبل تحديث الصفحات"
  git push origin gh-pages
  echo "-- استنى النشر --"
  sleep 45
fi

echo "== 4/6 الملفات الجديدة بترجع 200 على السيرفر؟ =="
for f in "assets/index-$BUILD.js" "assets/index-$BUILD.css" "assets/store-supabase-$BUILD.js"; do
  code=$(curl -s -o /dev/null -w '%{http_code}' -A "$UA" "$SITE/$f")
  echo "  $code /$f"
  if [ "$code" != "200" ]; then
    echo "الملف $f مش متاح على السيرفر — وقفنا قبل ما نلمس الصفحات. الموقع لسه على النسخة القديمة." >&2
    exit 1
  fi
done

echo "== 5/6 المرحلة التانية: الصفحات + حذف البناء القديم =="
git add -A
if git diff --cached --quiet; then
  echo "مفيش صفحات اتغيّرت."
else
  git commit -q -m "release $BUILD: الصفحات على البناء الجديد"
  git push origin gh-pages
  sleep 45
fi

echo "== 6/6 فحص الموقع بعد النشر =="
fail=0
for u in / /g/pubg-mobile/ /apps/ /guides/ /sitemap.xml /robots.txt; do
  code=$(curl -s -o /dev/null -w '%{http_code}' -A "$UA" "$SITE$u")
  echo "  $code $u"
  [ "$code" = "200" ] || fail=1
done
stamp=$(curl -s -A "$UA" "$SITE/" | grep -o 'data-s7build="[^"]*"' | head -1)
echo "  الرئيسية شايلة $stamp"
case "$stamp" in
  *"$BUILD"*) ;;
  *) echo "الرئيسية لسه مش على البناء الجديد — راجع Cloudflare." >&2; fail=1 ;;
esac
[ "$fail" = 0 ] || exit 1
echo "تم النشر $BUILD والموقع بيرجع 200."
