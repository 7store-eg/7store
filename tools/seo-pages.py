#!/usr/bin/env python3
"""7 Store — عنوان h1 ومقدمة ثابتة لصفحات المساعدة اللي كانت شل فاضي.

/faq/ و/terms/ و/track/ كانت شل سبا من غير أي نص في الـHTML، فمفيش h1 ولا
محتوى يتقرا. السكربت ده بيحط بلوك ثابت صغير (h1 + فقرة تعريف) بعد جذر
التطبيق. النص التعريفي قصير ومطابق للي الصفحة بتعمله فعلاً.

الاستخدام: python3 tools/seo-pages.py
"""
import pathlib
import re
import sys

ROOT = pathlib.Path('.')
START = '<!--s7page-->'
END = '<!--/s7page-->'

STYLE = """
.s7pcopy{max-width:820px;margin:0 auto;padding:22px 18px 44px;color:#e8e2d2;font:16px/1.95 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;direction:rtl;text-align:right}
.s7pcopy h1{font-size:21px;margin:6px 0 10px;color:#ffd34e}
.s7pcopy p{color:#d9d3c4;margin:8px 0}
.s7pcopy a{color:#ffd34e}
"""

PAGES = {
    'faq/index.html': (
        'الأسئلة الشائعة عن الشحن في 7 ستور',
        'في الصفحة دي بجاوب على الأسئلة اللي بتتكرر عن الشحن من 7 ستور: إزاي تشحن بآي دي اللاعب، '
        'طرق الدفع (فودافون كاش وإنستاباي)، إثبات التحويل، وقت التنفيذ، وتتبع الطلب. '
        'لو سؤالك مش موجود، كلّمنا من <a href="/contact/">صفحة التواصل</a>.',
    ),
    'terms/index.html': (
        'شروط استخدام 7 ستور',
        'الشروط دي بتنظّم استخدام متجر 7 ستور وخدمة شحن الألعاب: الطلبات والدفع والمراجعة، '
        'تنفيذ الشحن على آي دي اللاعب، الإلغاء والاسترجاع، ومسؤولية كل طرف. '
        'استخدامك للمتجر معناه إنك موافق على الشروط دي.',
    ),
    'track/index.html': (
        'تتبع طلبك في 7 ستور',
        'تقدر تتابع حالة طلبك من الصفحة دي برقم الطلب وآخر ٤ أرقام من رقم الموبايل اللي طلبت بيه، '
        'أو بآي دي اللاعب. حالة الطلب بتوصلك على الإيميل كمان، ولو محتاج مساعدة كلّمنا من '
        '<a href="/contact/">صفحة التواصل</a>.',
    ),
}


def block(h1: str, text: str) -> str:
    return f"""{START}
<section class="s7pcopy" aria-label="{h1}">
<style>{STYLE}</style>
<h1>{h1}</h1>
<p>{text}</p>
</section>
{END}
"""


def main() -> int:
    written = 0
    for rel, (h1, text) in PAGES.items():
        page = ROOT / rel
        if not page.exists():
            print('skip (no page):', rel)
            continue
        html = page.read_text(encoding='utf8')
        if '<h1' in html:
            print('skip (already has h1):', rel)
            continue
        html = re.sub(re.escape(START) + r'[\s\S]*?' + re.escape(END) + r'\s*', '', html)
        html = html.replace('</body>', block(h1, text) + '</body>')
        page.write_text(html, encoding='utf8')
        written += 1
    print('page intros written into', written, 'pages')
    return 0


if __name__ == '__main__':
    sys.exit(main())
