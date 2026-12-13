#!/usr/bin/env python3
# Storefront design preview: one self-contained page, real games and real prices.
import json, html, pathlib

games = json.load(open('/tmp/g.json'))
pkgs = json.load(open('/tmp/p.json'))
BASE = 'https://7store.dpdns.org'

def img(p):
    return BASE + p.replace('/7store/', '/')

by_slug = {}
for p in pkgs:
    by_slug.setdefault(p['slug'], []).append(p)

def money(v):
    v = float(v)
    return ('%.0f' % v) if v == int(v) else ('%.2f' % v)

def game_tile(g, active=False):
    return f'''<a class="tile{' on' if active else ''}" href="#{g['slug']}">
      <span class="tile-art"><img src="{img(g['image'])}" alt="{html.escape(g['name_ar'])}" loading="lazy" width="88" height="88"></span>
      <span class="tile-name">{html.escape(g['name_ar'])}</span>
    </a>'''

def pkg_card(p, unit, hot=False):
    return f'''<button class="pack{' hot' if hot else ''}" type="button">
      {('<span class="pack-tag">الأكثر طلبًا</span>') if hot else ''}
      <span class="pack-name">{html.escape(p['name'])}</span>
      <span class="pack-price"><b>{money(p['price'])}</b><i>ج.م</i></span>
      <span class="pack-unit">{html.escape(unit)}</span>
    </button>'''

hero_game = next(g for g in games if g['slug'] == 'pubg-mobile')
ff_game = next(g for g in games if g['slug'] == 'free-fire')
pubg = by_slug.get('pubg-mobile', [])[:8]
ff = by_slug.get('free-fire', [])[:6]
pick = pubg[2] if len(pubg) > 2 else pubg[0]

tiles = '\n'.join(game_tile(g, g['slug'] == 'pubg-mobile') for g in games[:10])
pubg_cards = '\n'.join(pkg_card(p, hero_game['unit'], i == 1) for i, p in enumerate(pubg))
ff_cards = '\n'.join(pkg_card(p, ff_game['unit']) for p in ff)

CSS = '''
@font-face{font-family:Cairo;src:url(BASE/fonts/cairo-arabic-400.woff2) format('woff2');font-weight:400;font-display:swap}
@font-face{font-family:Cairo;src:url(BASE/fonts/cairo-arabic-700.woff2) format('woff2');font-weight:700;font-display:swap}
@font-face{font-family:Cairo;src:url(BASE/fonts/cairo-arabic-900.woff2) format('woff2');font-weight:900;font-display:swap}
:root{--bg:#0B0A07;--surf:#14120C;--line:#2C2618;--gold:#F5C542;--gold2:#FFD65C;--ink:#F6EFDD;--mut:#A79B7E}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:Cairo,system-ui,Tahoma,sans-serif;line-height:1.7;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
.wrap{max-width:1060px;margin:0 auto;padding:0 16px}
header{position:sticky;top:0;z-index:20;background:rgba(11,10,7,.88);backdrop-filter:blur(12px);border-bottom:1px solid var(--line)}
.bar{display:flex;align-items:center;gap:10px;padding:10px 0}
.brand{display:flex;align-items:center;gap:8px;font-weight:900;font-size:17px}
.brand b{color:var(--gold)}
.brand svg{width:26px;height:26px}
.search{flex:1;display:flex;align-items:center;gap:8px;background:var(--surf);border:1px solid var(--line);border-radius:14px;padding:9px 12px;color:var(--mut);font-size:13px;min-width:0}
.search span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cart{background:var(--gold);color:#191307;border:0;border-radius:12px;padding:9px 14px;font:inherit;font-weight:900;font-size:13px;white-space:nowrap}
.hero{padding:22px 0 4px;position:relative;overflow:hidden}
.hero:before{content:'';position:absolute;inset:-30% 45% 45% -25%;background:radial-gradient(closest-side,rgba(245,197,66,.15),transparent 70%);pointer-events:none}
.hero h1{font-size:25px;line-height:1.5;margin:0 0 8px;font-weight:900}
.hero h1 em{font-style:normal;color:var(--gold)}
.hero p{margin:0 0 14px;color:var(--mut);font-size:14px;max-width:48ch}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}
.chip{display:inline-flex;align-items:center;gap:6px;background:var(--surf);border:1px solid var(--line);border-radius:999px;padding:6px 12px;font-size:12px;color:#E7DCC2}
.chip i{color:var(--gold);font-style:normal}
.cta{display:flex;gap:10px;margin-bottom:6px;max-width:400px}
.btn{border:0;border-radius:14px;padding:13px 20px;font:inherit;font-weight:900;font-size:14px;cursor:pointer}
.btn-p{background:linear-gradient(180deg,var(--gold2),var(--gold));color:#191307;flex:1}
.btn-g{background:var(--surf);border:1px solid var(--line);color:var(--ink)}
h2{font-size:18px;margin:26px 0 12px;font-weight:900;display:flex;align-items:center;justify-content:space-between}
h2 small{font-size:12px;color:var(--mut);font-weight:400}
.rail{display:flex;gap:10px;overflow-x:auto;padding:2px 0 8px;scrollbar-width:none}
.rail::-webkit-scrollbar{display:none}
.tile{flex:0 0 96px;display:flex;flex-direction:column;align-items:center;gap:7px;padding:8px 6px;border-radius:16px;border:1px solid transparent}
.tile.on{background:var(--surf);border-color:#3A3119}
.tile-art{width:72px;height:72px;border-radius:18px;overflow:hidden;display:block;background:#1B1810;box-shadow:0 8px 20px -10px rgba(0,0,0,.9)}
.tile-art img{width:100%;height:100%;object-fit:cover;display:block}
.tile-name{font-size:11.5px;color:#D9CDB2;text-align:center;line-height:1.35}
.game-head{display:flex;align-items:center;gap:12px;background:var(--surf);border:1px solid var(--line);border-radius:18px;padding:12px;margin-top:6px}
.game-head .ga{width:56px;height:56px;border-radius:14px;overflow:hidden;flex:0 0 auto}
.game-head .ga img{width:100%;height:100%;object-fit:cover}
.game-head h3{margin:0;font-size:16px;font-weight:900}
.game-head span{font-size:12px;color:var(--mut)}
.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
.pack{position:relative;text-align:right;background:var(--surf);border:1px solid var(--line);border-radius:16px;padding:13px 13px 11px;font:inherit;color:var(--ink);cursor:pointer;display:flex;flex-direction:column;gap:2px}
.pack.hot{border-color:#5B4A18;background:linear-gradient(180deg,#221C0C,var(--surf))}
.pack-tag{position:absolute;top:-9px;left:12px;background:var(--gold);color:#191307;font-size:10px;font-weight:900;border-radius:999px;padding:2px 8px}
.pack-name{font-size:12.5px;color:#DCD0B4;line-height:1.5;min-height:2.5em}
.pack-price{display:flex;align-items:baseline;gap:4px;margin-top:2px}
.pack-price b{font-size:19px;font-weight:900;color:var(--gold2)}
.pack-price i{font-style:normal;font-size:11px;color:var(--mut)}
.pack-unit{font-size:10.5px;color:#7E7460}
.steps{display:flex;flex-direction:column;gap:10px;margin-top:6px}
.step{background:var(--surf);border:1px solid var(--line);border-radius:18px;padding:14px}
.step-head{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.num{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--gold);color:#191307;font-weight:900;font-size:13px;flex:0 0 auto}
.step-head b{font-size:14px}
.step-head small{margin-inline-start:auto;color:var(--mut);font-size:11px}
.field{display:flex;flex-direction:column;gap:6px;margin-bottom:10px}
.field label{font-size:12px;color:var(--mut)}
.field input,.field select{background:#0E0C08;border:1px solid var(--line);border-radius:12px;padding:12px;color:var(--ink);font:inherit;font-size:14px;width:100%}
.pays{display:flex;gap:8px}
.pay{flex:1;display:flex;align-items:center;justify-content:center;gap:7px;background:#0E0C08;border:1px solid var(--line);border-radius:12px;padding:12px;font-size:13px;font-weight:700}
.pay.on{border-color:var(--gold);background:#1E1808;color:var(--gold2)}
.pay i{font-style:normal;font-size:15px}
.sum{display:flex;justify-content:space-between;font-size:13px;color:#D8CCB0;padding:6px 0;border-bottom:1px dashed #2A2416}
.sum:last-of-type{border:0;font-size:15px;font-weight:900;color:var(--ink);padding-top:10px}
.note{font-size:11.5px;color:var(--mut);margin:10px 0 0;line-height:1.8}
footer{margin:34px 0 26px;padding-top:16px;border-top:1px solid var(--line);display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;font-size:12px;color:var(--mut)}
.foot-cta{background:#12200F;border:1px solid #23401C;color:#B8E6A6;border-radius:12px;padding:9px 14px;font-weight:700}
.hero-grid{display:block}
.pick{display:none}
@media(min-width:820px){
  .hero h1{font-size:33px}
  .hero-grid{display:grid;grid-template-columns:1.1fr .9fr;gap:26px;align-items:center}
  .pick{display:block;background:linear-gradient(165deg,#221C0C,#14120C 60%);border:1px solid #3A3119;border-radius:22px;padding:18px}
  .pick-top{display:flex;align-items:center;gap:10px;margin-bottom:12px}
  .pick-top img{width:48px;height:48px;border-radius:12px;object-fit:cover}
  .pick-top b{font-size:14px}
  .pick-top span{font-size:11.5px;color:var(--mut);display:block}
  .pick-price{display:flex;align-items:baseline;gap:6px;margin:0 0 8px}
  .pick-price b{font-size:30px;font-weight:900;color:var(--gold2)}
  .pick-price i{font-style:normal;font-size:12px;color:var(--mut)}
  .pick-row{display:flex;justify-content:space-between;font-size:12px;color:#D8CCB0;padding:5px 0;border-bottom:1px dashed #2A2416}
  .pick-row:last-of-type{border:0}
  .pick .btn{width:100%;margin-top:10px}
  .grid{grid-template-columns:repeat(4,1fr)}
  .rail{gap:14px}
  .tile{flex:0 0 116px}
  .tile-art{width:86px;height:86px}
  .steps{display:grid;grid-template-columns:1fr 1fr 1fr;align-items:start}
}
'''.replace('BASE', BASE)

doc = f'''<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0B0A07">
<title>7 ستور — تصميم جديد (معاينة)</title>
<style>{CSS}</style>
</head>
<body>
<header><div class="wrap bar">
  <span class="brand"><svg viewBox="0 0 160 160" aria-hidden="true"><path d="M40 40 25 15 60 27 80 4 100 27 135 15 120 40Z" fill="#ffcf4c"/><path d="M32 53h103v25L78 154H40l56-74H32z" fill="#f5bc28" stroke="#ffe998" stroke-width="2"/></svg><b dir="ltr">7 Store</b></span>
  <span class="search"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#A79B7E" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span>دوّر على لعبة أو باقة</span></span>
  <button class="cart" type="button">السلة</button>
</div></header>

<main class="wrap">
  <section class="hero"><div class="hero-grid"><div>
    <h1>اشحن لعبتك في <em>دقيقة</em>،<br>والدفع زي ما يريحك.</h1>
    <p>ببجي، فري فاير، موبايل ليجندز وأكتر من 50 لعبة. كل طلب بيتراجع بإيدنا قبل التنفيذ، ومفيش رسوم مخفية.</p>
    <div class="chips">
      <span class="chip"><i>✓</i> تسليم من 5 لـ 30 دقيقة</span>
      <span class="chip"><i>✓</i> فودافون كاش وإنستاباي</span>
      <span class="chip"><i>✓</i> دعم على واتساب</span>
    </div>
    <div class="cta"><button class="btn btn-p" type="button">اختار لعبتك</button><button class="btn btn-g" type="button">تتبّع طلب</button></div>
  </div>
  <aside class="pick">
    <div class="pick-top"><img src="{img(hero_game['image'])}" alt=""><div><b>{html.escape(pick['name'])}</b><span>{html.escape(hero_game['name_ar'])}</span></div></div>
    <div class="pick-price"><b>{money(pick['price'])}</b><i>ج.م</i></div>
    <div class="pick-row"><span>المطلوب منك</span><span>الآي دي بس، مفيش باسورد</span></div>
    <div class="pick-row"><span>التسليم</span><span>من 5 لـ 30 دقيقة</span></div>
    <div class="pick-row"><span>المراجعة</span><span>بإيد فريقنا قبل التنفيذ</span></div>
    <button class="btn btn-p" type="button">اشحن دلوقتي</button>
  </aside>
  </div></section>

  <h2>الألعاب <small>اسحب وشوف الكل</small></h2>
  <div class="rail">
{tiles}
  </div>

  <h2>{html.escape(hero_game['name_ar'])} <small>الأسعار بالجنيه المصري</small></h2>
  <div class="game-head">
    <span class="ga"><img src="{img(hero_game['image'])}" alt=""></span>
    <div><h3>{html.escape(hero_game['name_ar'])} — شدات {html.escape(hero_game['unit'])}</h3><span>محتاج بس الآي دي بتاعك، مفيش باسورد.</span></div>
  </div>
  <div class="grid" style="margin-top:12px">
{pubg_cards}
  </div>

  <h2>{html.escape(ff_game['name_ar'])} <small>جواهر وأسبوعي وشهري</small></h2>
  <div class="grid">
{ff_cards}
  </div>

  <h2>إتمام الطلب <small>3 خطوات بس</small></h2>
  <div class="steps">
    <div class="step">
      <div class="step-head"><span class="num">1</span><b>بيانات حسابك في اللعبة</b><small>مرة واحدة</small></div>
      <div class="field"><label>الآي دي (Player ID)</label><input value="5123456789" inputmode="numeric"></div>
      <div class="field"><label>السيرفر</label><select><option>مصر / الشرق الأوسط</option><option>آسيا</option></select></div>
    </div>
    <div class="step">
      <div class="step-head"><span class="num">2</span><b>طريقة الدفع</b><small>تحويل أو محفظة</small></div>
      <div class="pays"><span class="pay on"><i>📱</i> فودافون كاش</span><span class="pay"><i>🏦</i> إنستاباي</span></div>
      <p class="note">بعد ما تحوّل، ارفع صورة التحويل هنا عشان نراجع الطلب على طول.</p>
    </div>
    <div class="step">
      <div class="step-head"><span class="num">3</span><b>راجع وأكّد</b><small>قبل الدفع</small></div>
      <div class="sum"><span>الباقة</span><span>{html.escape(pick['name'])}</span></div>
      <div class="sum"><span>الآي دي</span><span>5123456789</span></div>
      <div class="sum"><span>الإجمالي</span><span>{money(pick['price'])} ج.م</span></div>
      <button class="btn btn-p" style="width:100%;margin-top:10px" type="button">أكّد الطلب</button>
    </div>
  </div>
  <p class="note">ده تصميم مبدئي للمعاينة بس — الألعاب والأسعار حقيقية من المتجر، والأزرار مش شغالة هنا.</p>
</main>

<footer class="wrap">
  <span>ساعات العمل: يوميًا 10 صباحًا — 2 بعد منتصف الليل</span>
  <a class="foot-cta" href="https://wa.me/201016311869">كلّم الدعم على واتساب</a>
</footer>
</body>
</html>
'''
pathlib.Path('/downloads/design-preview.html').write_text(doc, encoding='utf8')
print('written', len(doc), 'bytes')
