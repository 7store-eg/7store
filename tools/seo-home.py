#!/usr/bin/env python3
"""7 Store — محتوى ثابت وروابط داخلية في الصفحة الرئيسية.

الصفحة الرئيسية كانت شل فاضي للسبا: ١٦٣ حرف نص بس وصفر روابط، فجوجل
بيشوفها صفحة فاضية. السكربت ده بيحط بلوك HTML حقيقي (مش جافاسكريبت) بعد
جذر التطبيق فيه: عنوان h1، تعريف بالمتجر، خطوات الشحن، وروابط لكل صفحة
لعبة موجودة على الموقع + صفحات المساعدة.

بيقرا ترتيب الألعاب وأسماءها من tools/home-games.json (نفس ترتيب شبكة
الرئيسية، بيتولّد من قاعدة البيانات).

الاستخدام: python3 tools/seo-home.py
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path('.')
GAMES = ROOT / 'tools' / 'home-games.json'
HOME = ROOT / 'index.html'
INTRO = ROOT / 'tools' / 'home-intro.html'

START = '<!--s7home-->'
END = '<!--/s7home-->'

STYLE = """
.s7hcopy{max-width:900px;margin:0 auto;padding:22px 18px 44px;color:#e8e2d2;font:16px/1.95 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;direction:rtl;text-align:right}
.s7hcopy h1{font-size:22px;margin:6px 0 10px;color:#ffd34e}
.s7hcopy h2{font-size:19px;margin:26px 0 8px;color:#ffd34e}
.s7hcopy h3{font-size:16px;margin:18px 0 4px;color:#f2dfb5}
.s7hcopy p,.s7hcopy li{color:#d9d3c4}
.s7hcopy ul,.s7hcopy ol{padding-inline-start:20px;margin:8px 0}
.s7hcopy .box{background:#14161b;border:1px solid #2a2d36;border-radius:14px;padding:14px 16px;margin:12px 0}
.s7hcopy .games{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;margin:12px 0 4px;padding:0;list-style:none}
.s7hcopy .games a{display:block;padding:10px 12px;border:1px solid #2a2d36;border-radius:11px;color:#e8e2d2;text-decoration:none;font-weight:700;background:#111318}
.s7hcopy .links{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}
.s7hcopy .links a{display:inline-block;padding:10px 14px;border:1px solid #2a2d36;border-radius:11px;color:#e8e2d2;text-decoration:none;font-weight:700}
.s7hcopy .s7-home-about{border-top:1px solid #2a2d36;margin-top:26px;padding-top:6px}
.s7hcopy .s7-home-about a{color:#ffd34e}
"""


def intro_html() -> str:
    if not INTRO.exists():
        return ''
    return INTRO.read_text(encoding='utf8').strip() + '\n\n'


GUIDES = ROOT / 'guides'
GUIDE_ORDER = ['player-id-guide', 'id-vs-login', 'payment-methods-egypt',
               'choose-package', 'common-mistakes', 'account-safety']


def guide_links() -> list:
    """(slug, عنوان) لكل صفحة دليل موجودة، بترتيب مفيد للزائر."""
    found = {}
    for p in sorted(GUIDES.glob('*/index.html')):
        t = p.read_text(encoding='utf8')
        h1 = re.search(r'<h1[^>]*>(.*?)</h1>', t, re.S)
        name = re.sub(r'<[^>]+>', '', h1.group(1)).strip() if h1 else p.parent.name
        found[p.parent.name] = name
    ordered = [(s, found.pop(s)) for s in GUIDE_ORDER if s in found]
    ordered += sorted(found.items())
    return ordered


def block(games: list) -> str:
    items = ''.join(
        f'<li><a href="/g/{g["slug"]}/">{g["name"]}</a></li>' for g in games
    )
    count = len(games)
    guides = ''.join(
        f'<li><a href="/guides/{slug}/">{name}</a></li>' for slug, name in guide_links()
    )
    guides_block = (
        '<h2>أدلة الشراء والدفع</h2>\n'
        f'<ul class="games">{guides}</ul>\n' if guides else ''
    )
    return f"""{START}
<section class="s7hcopy" id="home-games" aria-label="عن 7 ستور">
<style>{STYLE}</style>
<h1>شحن ألعاب في مصر — 7 ستور</h1>
<p>7 ستور متجر مصري لشحن الألعاب بالآي دي: شدات ببجي، جواهر فري فاير، و{count} لعبة تانية من الألعاب اللي بتتشحن بآي دي اللاعب بس من غير كلمة سر. تختار اللعبة والباقة، تدخل آي دي اللاعب، وتدفع فودافون كاش أو إنستاباي، وإحنا بنراجع التحويل وبعدين بننفّذ الطلب ونبلّغك بالحالة.</p>

<div class="box">
<h2>إزاي تشحن من 7 ستور</h2>
<ol>
<li>اختار اللعبة من القائمة تحت، وافتح صفحة اللعبة.</li>
<li>اختار الباقة اللي تناسبك، واكتب آي دي اللاعب بتاعك (مش الإيميل ولا اسم الحساب).</li>
<li>حوّل المبلغ على فودافون كاش أو إنستاباي مع إثبات التحويل، وإحنا بنراجع وبنشحن.</li>
</ol>
</div>

<h2>الألعاب المتاحة للشحن</h2>
<ul class="games">{items}</ul>

{guides_block}

{intro_html()}<h2>أسعار الشحن ووقت التنفيذ</h2>
<p>السعر اللي بيظهر في صفحة اللعبة هو السعر النهائي قبل الدفع، وبيتحدّث مع سعر الشحن الرسمي. أول ما التحويل يتأكد، الشحن غالباً بيتنفّذ في أقل من ساعة؛ ولو الدفع اتأكد بعد 8 بالليل، الطلب بيتنفّذ أول الصبح. كل الشحن على آي دي اللاعب نفسه، ومفيش طلب لكلمة سر أو بيانات دخول في أي وقت.</p>

<div class="links">
<a href="/about/">عن المتجر</a>
<a href="/how-it-works/">طريقة الطلب</a>
<a href="/games/">الألعاب</a>
<a href="/guides/">الأدلة</a>
<a href="/faq/">الأسئلة الشائعة</a>
<a href="/contact/">تواصل معنا</a>
<a href="/refund/">سياسة الاسترجاع</a>
<a href="/privacy/">الخصوصية</a>
<a href="/terms/">الشروط</a>
</div>
</section>
{END}
"""


def main() -> int:
    games = json.loads(GAMES.read_text(encoding='utf8'))
    games = [g for g in games if (ROOT / 'g' / g['slug'] / 'index.html').exists()]
    html = HOME.read_text(encoding='utf8')
    html = re.sub(re.escape(START) + r'[\s\S]*?' + re.escape(END) + r'\s*', '', html)
    if '</body>' not in html:
        print('index.html has no </body>')
        return 1
    html = html.replace('</body>', block(games) + '</body>')
    HOME.write_text(html, encoding='utf8')
    print('home seo block written with', len(games), 'game links')
    return 0


if __name__ == '__main__':
    sys.exit(main())
