#!/usr/bin/env python3
"""7 Store — يكتب محتوى ثابت لكل صفحة لعبة.

الصفحات كانت شل SPA بيتفك بالجافاسكريبت، فمفيش نص حقيقي فيها: 27–31 كلمة بس.
ده بيكتب بلوك HTML حقيقي (مش جافاسكريبت) جوه كل /g/<slug>/index.html، بعد
جذر التطبيق، فيه: اللعبة إيه، الشحن بيتم إزاي عندنا، الباقات معناها إيه، وقت
التنفيذ، وأسئلة شائعة. المحتوى بيتبني مرة واحدة وقت الريلين، فالزائر على شبكة
ضعيفة بيقراه من غير ما يستنى أي سكربت.

الاستخدام: python3 tools/game-copy.py
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path('.')
COPY = ROOT / 'tools' / 'game-copy.json'
GUIDES_FILE = ROOT / 'tools' / 'game-guides.html'

STYLE = """
.s7gcopy{max-width:820px;margin:0 auto;padding:18px 18px 40px;color:#e8e2d2;font:16px/1.95 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;direction:rtl;text-align:right}
.s7gcopy h1{font-size:20px;margin:6px 0 10px;color:#ffd34e}
.s7gcopy h2{font-size:19px;margin:26px 0 8px;color:#ffd34e}
.s7gcopy h3{font-size:16px;margin:18px 0 4px;color:#f2dfb5}
.s7gcopy p,.s7gcopy li{color:#d9d3c4}
.s7gcopy ul{padding-inline-start:20px;margin:8px 0}
.s7gcopy .box{background:#14161b;border:1px solid #2a2d36;border-radius:14px;padding:14px 16px;margin:12px 0}
.s7gcopy .faq{border-top:1px solid #2a2d36;padding-top:10px;margin-top:14px}
.s7gcopy .links{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}
.s7gcopy .links a{display:inline-block;padding:10px 14px;border:1px solid #2a2d36;border-radius:11px;color:#e8e2d2;text-decoration:none;font-weight:700}
"""


def load_guides() -> dict:
    """مقالات المحتوى الطويلة لكل لعبة، مفصولة بتعليق <!-- ===== slug ===== -->."""
    if not GUIDES_FILE.exists():
        return {}
    text = GUIDES_FILE.read_text(encoding='utf8')
    out = {}
    for m in re.finditer(r'<!--\s*=====\s*([a-z0-9-]+)\s*=====\s*-->(.*?)(?=<!--\s*=====|\Z)', text, re.S):
        body = m.group(2).strip()
        if body:
            out[m.group(1)] = body
    return out


GUIDES = {}


def block(slug: str, g: dict, related: list) -> str:
    faq = ''.join(
        f'<div class="faq"><h3>{q}</h3><p>{a}</p></div>' for q, a in g['faq']
    )
    points = ''.join(f'<li>{p}</li>' for p in g['how'])
    rel = ''.join(
        f'<a href="{r["href"]}">{r["text"]}</a>'
        for r in related
        if r.get('href', '').startswith('/g/') and r.get('text')
    )
    guide = GUIDES.get(slug)
    if guide:
        # أول عنوان في المقال هو عنوان الصفحة: h2 -> h1 (الصفحة لازم يبقى فيها h1 في الـHTML نفسه)
        guide = re.sub(r'<h2>(.*?)</h2>', r'<h1>\1</h1>', guide, count=1, flags=re.S)
        return f"""<section class="s7gcopy" id="about-game" aria-label="عن شحن {g['name']}">
<style>{STYLE}</style>
{guide}

<div class="links">
<a href="/">كل الألعاب</a>
{rel}
<a href="/refund/">سياسة الاسترجاع</a>
<a href="/contact/">تواصل معنا</a>
<a href="/faq/">كل الأسئلة</a>
<a href="/guides/">الأدلة</a>
</div>
</section>
"""
    return f"""<section class="s7gcopy" id="about-game" aria-label="عن شحن {g['name']}">
<style>{STYLE}</style>
<h1>شحن {g['name']} في مصر</h1>
<p>{g['about']}</p>

<div class="box">
<h3>الشحن عندنا بيتم إزاي</h3>
<ul>{points}</ul>
</div>

<h2>الباقات معناها إيه</h2>
<p>{g['packs']}</p>

<h2>وقت التنفيذ</h2>
<p>{g['delivery']}</p>

<h2>أسئلة شائعة عن شحن {g['name']}</h2>
{faq}

<div class="links">
<a href="/">كل الألعاب</a>
{rel}
<a href="/refund/">سياسة الاسترجاع</a>
<a href="/contact/">تواصل معنا</a>
<a href="/faq/">كل الأسئلة</a>
</div>
</section>
"""


def main() -> int:
    global GUIDES
    GUIDES = load_guides()
    data = json.loads(COPY.read_text(encoding='utf8'))
    written = 0
    for slug, g in data.items():
        page = ROOT / 'g' / slug / 'index.html'
        if not page.exists():
            print('skip (no page):', slug)
            continue
        html = page.read_text(encoding='utf8')
        m = re.search(r'<script type="application/json" id="s7seo-data">(.*?)</script>', html, re.S)
        related = []
        if m:
            try:
                related = json.loads(m.group(1)).get('related') or []
            except Exception:
                related = []
        html = re.sub(r'<section class="s7gcopy"[\s\S]*?</section>\s*', '', html)
        html = html.replace('</body>', block(slug, g, related) + '</body>')
        page.write_text(html, encoding='utf8')
        written += 1
    print('game copy written into', written, 'pages,', len(GUIDES), 'with guide content')
    return 0


if __name__ == '__main__':
    sys.exit(main())
