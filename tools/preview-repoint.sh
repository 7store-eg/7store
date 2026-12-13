#!/usr/bin/env bash
# Point the admin-only preview at the build that is actually on the site.
#
# Every release prunes the previous build's files, so the stored preview pages
# (public.preview_pages) start asking for files that no longer exist and an
# admin gets a blank page. Run this right after a release is pushed.
#
#   bash tools/preview-repoint.sh            # use the build in build.json
#   bash tools/preview-repoint.sh 20261213-0900
set -euo pipefail
cd "$(dirname "$0")/.."

BUILD="${1:-$(python3 -c "import json;print(json.load(open('build.json'))['build'])")}"
SITE="${SITE:-https://7store.dpdns.org}"
export PGPASSWORD="${PGPASSWORD:-$(cat "$HOME/.vault/supabase-7-store-db-password-79abeb/password")}"
PSQL=(psql -h aws-0-eu-central-1.pooler.supabase.com -p 5432 -U postgres.sqwwcgvtpbmhsksyrtol -d postgres -At)

echo "repointing preview pages to build $BUILD"

"${PSQL[@]}" -c "
update preview_pages set html =
  regexp_replace(
    regexp_replace(
      regexp_replace(html, '/([a-z0-9][a-z0-9.-]*)[.]\d{8}-\d{4}[.]js', '/\1.js', 'g'),
      'assets/(index|store-supabase)-\d{8}-\d{4}', 'assets/\1-$BUILD', 'g'),
    'data-s7build=\"\d{8}-\d{4}\"', 'data-s7build=\"$BUILD\"', 'g')
where html ~ '[.]\d{8}-\d{4}[.]js' or html ~ 'assets/(index|store-supabase)-\d{8}-\d{4}'
   or html ~ 'data-s7build=\"\d{8}-\d{4}\"';
update preview_pages set html = regexp_replace(html, 'var B=\"\d{8}-\d{4}\"', 'var B=\"$BUILD\"', 'g')
where html ~ 'var B=\"\d{8}-\d{4}\"';
select count(*) from preview_pages;
" > /tmp/preview-count.txt
echo "rows: $(cat /tmp/preview-count.txt)"

"${PSQL[@]}" -c "select distinct m[1] from preview_pages p, regexp_matches(p.html, '(?:src|href)=\"(/[^\"]*[.](?:js|css))\"', 'g') as m order by 1;" > /tmp/preview-refs.txt

fail=0
while read -r u; do
  [ -z "$u" ] && continue
  code=$(curl -s -o /dev/null -w '%{http_code}' "$SITE$u")
  if [ "$code" != "200" ]; then echo "MISSING $code $u"; fail=1; fi
done < /tmp/preview-refs.txt
echo "refs checked: $(grep -c . /tmp/preview-refs.txt || true), missing: $fail"
[ "$fail" = "0" ] || { echo "preview still points at missing files"; exit 1; }
echo "preview is consistent with build $BUILD"
