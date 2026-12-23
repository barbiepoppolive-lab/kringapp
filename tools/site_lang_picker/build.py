#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Kring website: six-language picker + home pages in Chinese, Hindi, Japanese and Korean (22 Dec 2026).

    python3 tools/site_lang_picker/build.py            -> writes tools/site_lang_picker/out/

Reads the live pages kept in src/ (/, /en/, parrot.js, parrot.css, sitemap.xml: byte-for-byte what production served on 22 Dec)
and writes an overlay that is laid over the live site tree:
    index.html, en/index.html                     only the language picker changes (head language script, hreflang, top button, asset versions)
    zh/ hi/ ja/ ko/ index.html                    the English home page with every word translated (tr.py)
    assets/parrot/parrot.js, parrot.css           picker styles + the page script reads a translated page's words from window.KR_T
    sitemap.xml                                   the four new pages + alternates among all six
    headers_add.txt                               four blocks to add to _headers (same policy as /en/)
The build stops if any English text is left on a translated page."""
import os, re, sys, html
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import tr

SRC, OUT = os.path.join(HERE, 'src'), os.path.join(HERE, 'out')
ORIGIN = 'https://kringapp.com'
ALL = ['th', 'en', 'zh', 'hi', 'ja', 'ko']
PATH = {l: ('/' if l == 'th' else f'/{l}/') for l in ALL}
VER = '23dec-lp3'   # new address for parrot.js / parrot.css, so no phone keeps yesterday's copy
GLOBE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.5 3.9 5.5 3.9 9s-1.3 6.5-3.9 9c-2.6-2.5-3.9-5.5-3.9-9S9.400 5.500 12 3z"/></svg>'.replace('9.400 5.500', '9.4 5.5')


def read(p):
    with open(os.path.join(SRC, p), encoding='utf8') as f: return f.read()


def write(p, s):
    full = os.path.join(OUT, p); os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, 'w', encoding='utf8', newline='') as f: f.write(s)


def sub1(s, old, new, what, count=1):
    n = s.count(old)
    if n != count: raise SystemExit(f'build: expected {count} x {what!r}, found {n}')
    return s.replace(old, new)


# ------------------------------------------------------------------ pieces shared by all six pages
def lang_script(P):
    return ("<script>/* Kring language: ?lang= > saved choice > phone language (th* = Thai) > English. Same key as the app. "
            "Thai lives at /, the others at /en/ /zh/ /hi/ /ja/ /ko/. */(function(){try{var P='" + P + "',A=['th','en','zh','hi','ja','ko'],S=location.search,"
            "q=(new URLSearchParams(S).get('lang')||'').toLowerCase(),l=null;if(A.indexOf(q)>=0){l=q;try{localStorage.setItem('kr8_lang',q)}catch(e){}}"
            "else{try{l=localStorage.getItem('kr8_lang')}catch(e){}if(P!=='th')l=P}if(A.indexOf(l)<0){if(navigator.webdriver||/bot|crawl|spider|facebookexternalhit|line-poker|preview|lighthouse|slurp/i.test(navigator.userAgent))return;"
            "var n=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||''];l=String(n[0]||'').toLowerCase().indexOf('th')===0?'th':'en'}"
            "if(l!==P)location.replace((l==='th'?'/':'/'+l+'/')+S+location.hash)}catch(e){}})();</script>")


def hreflang_block():
    rows = [f'<link href="{ORIGIN}{PATH[l]}" hreflang="{tr.HTML_LANG[l]}" rel="alternate"/>' for l in ALL]
    rows.append(f'<link href="{ORIGIN}/en/" hreflang="x-default" rel="alternate"/>')
    return '\n'.join(rows)


def picker(P):
    """the old TH / EN pill becomes: globe + this page's language in its own name; the six choices open under it (a <details>, so it works without script)"""
    links = ''.join(
        f'<a data-setlang="{l}" href="{PATH[l]}" lang="{tr.HTML_LANG[l]}" hreflang="{tr.HTML_LANG[l]}"' + (' class="on" aria-current="true"' if l == P else '') + f'>{tr.OWN[l]}</a>'
        for l in ['en', 'th', 'zh', 'hi', 'ja', 'ko'])
    return (f'<details class="lgp" id="lgp"><summary class="lang" aria-label="{tr.A11Y_LANG[P]}: {tr.OWN[P]}">{GLOBE}<span>{tr.OWN[P]}</span></summary>'
            f'<div class="lgl">{links}</div></details>')


OLD_SCRIPT = re.compile(r'<script>/\* Kring language:.*?</script>', re.S)
OLD_HREFLANG = re.compile(r'(?:<link href="[^"]+" hreflang="[^"]+" rel="alternate"/>\n?)+')
OLD_PILL = re.compile(r'<a class="lang" data-setlang="(?:th|en)" href="[^"]+">(?:TH|EN)</a>')


def common(page, P):
    for rx, new, what in ((OLD_SCRIPT, lang_script(P), 'language script'), (OLD_HREFLANG, hreflang_block() + '\n', 'hreflang links'), (OLD_PILL, picker(P), 'TH/EN pill')):
        if len(rx.findall(page)) != 1: raise SystemExit(f'build: {what} not found exactly once on the {P} page')
        page = rx.sub(lambda m: new, page)
    page = sub1(page, 'parrot.css?v=22dec2', f'parrot.css?v={VER}', 'parrot.css link')
    page = sub1(page, 'parrot.js?v=21dec1', f'parrot.js?v={VER}', 'parrot.js link', count=page.count('parrot.js?v=21dec1'))
    return page


# ------------------------------------------------------------------ a translated page, made from /en/
def attr_safe(s): return s.replace('&', '&amp;').replace('"', '&quot;')


def text_nodes(body):
    """every visible text node (scripts, styles and icons left out), for the leftover check"""
    t = re.sub(r'<script.*?</script>|<style.*?</style>|<svg.*?</svg>', '', body, flags=re.S)
    return [x.strip() for x in re.findall(r'>([^<>]+)<', t) if x.strip()]


def translate(en, L):
    i = en.index('<body')
    head, body = en[:i], en[i:]

    # ---- head
    head = sub1(head, '<html class="notranslate" lang="en" translate="no">', f'<html class="notranslate" lang="{tr.HTML_LANG[L]}" translate="no">', 'html lang')
    for k, v in tr.HEAD.items():
        n = head.count(k)
        if not n: raise SystemExit(f'build: head text not found: {k[:50]}')
        head = head.replace(f'>{k}<', f'>{html.escape(v[L], quote=False)}<').replace(f'content="{k}"', f'content="{attr_safe(v[L])}"')
    head = sub1(head, f'<link href="{ORIGIN}/en/" rel="canonical"/>', f'<link href="{ORIGIN}{PATH[L]}" rel="canonical"/>', 'canonical')
    head = sub1(head, f'<meta content="{ORIGIN}/en/" property="og:url"/>', f'<meta content="{ORIGIN}{PATH[L]}" property="og:url"/>', 'og:url')
    head = sub1(head, '<meta content="en_US" property="og:locale"/>', f'<meta content="{tr.OG_LOCALE[L]}" property="og:locale"/>', 'og:locale')
    head = sub1(head, f'<link rel="alternate" type="text/markdown" href="{ORIGIN}/en/index.md" title="Markdown">\n', '', 'markdown twin link')   # the Markdown twin exists in Thai and English only

    # ---- body: marks
    body = sub1(body, '<body data-lang="en" data-ref="home-en">', f'<body data-lang="{L}" data-ref="home-en">', 'body tag')
    body = sub1(body, '<a class="logo" href="/en/">', f'<a class="logo" href="{PATH[L]}">', 'logo link')

    # ---- body: pieces with links inside
    def unit(t):   # '{a}…{/a}' -> a function that takes the original <a ...> tags in order
        parts = re.split(r'\{a\}|\{/a\}', t)
        def make(opens):
            out, k = parts[0], 0
            for j in range(1, len(parts), 2):
                out += opens[k] + parts[j] + '</a>' + (parts[j + 1] if j + 1 < len(parts) else ''); k += 1
            return out
        return make
    ios = unit(tr.UNITS['ios'][L])
    body, n = re.subn(r'🍎 App Store coming soon · iPhone\? Use the (<a [^>]*>)web app</a>', lambda m: ios([m.group(1)]), body)
    if n != 6: raise SystemExit(f'build: iPhone hint found {n} times, expected 6')
    fine = unit(tr.UNITS['fine'][L])
    body, n = re.subn(r'Free · 18\+ · Tapping “Join” = you accept the (<a href="/terms">)Terms</a> and (<a href="/privacy">)Privacy</a>', lambda m: fine([m.group(1), m.group(2)]), body)
    if n != 1: raise SystemExit('build: the small print under Join was not found')
    oi = tr.UNITS['openin'][L]
    assert '"' not in oi
    body = sub1(body, '<span data-ios="Choose "Open in browser"">Choose "Open in browser"</span>', f'<span data-ios="{oi}">{oi}</span>', 'open-in-browser step')

    # ---- body: the parrots' lines
    for k, v in tr.SAY.items():
        body = sub1(body, f'<p>{k}</p>', f'<p>{v[L]}</p>', 'parrot line ' + k[:30])

    # ---- body: attributes
    for k, v in tr.ATTR.items():
        for a in ('alt', 'aria-label', 'title'):
            body = body.replace(f'{a}="{k}"', f'{a}="{attr_safe(v[L])}"')

    # ---- body: whole text nodes, longest first
    for k in sorted(tr.TEXT, key=len, reverse=True):
        rx = re.compile(r'>(\s*)' + re.escape(k) + r'(\s*)<')
        if not rx.search(body): raise SystemExit(f'build: text not found on the English page: {k[:60]}')
        body = rx.sub(lambda m: '>' + m.group(1) + html.escape(tr.TEXT[k][L], quote=False).replace('|', '<wbr>') + m.group(2) + '<', body)   # '|' in a headline = it may break here

    # ---- body: links. Every link into the app carries the language; Google Play is told which page sent the visitor
    def app_link(m):
        u = html.unescape(m.group(1))
        u += ('&' if '?' in u else '?') + 'lang=' + L
        return 'href="' + u.replace('&', '&amp;') + '"'
    body, n = re.subn(r'href="(/app/[^"]*)"', app_link, body)
    if n < 10: raise SystemExit(f'build: only {n} app links found')
    body = body.replace('utm_content%3Den', 'utm_content%3D' + L)

    # ---- body: the words the page script writes
    tag = '<script src="/assets/parrot/parrot.js?v=21dec1" defer></script>'   # common() gives it the new version afterwards
    body = sub1(body, tag, f'<script>window.KR_T={tr.JS[L]};</script>\n{tag}', 'page script tag')

    return head + body


def leftovers(page, L):
    """English still on a translated page: any visible text or alt / label with Latin words that is not one of this language's own lines.
    (Translated lines may hold brand words: Kring, Ring, LINE, Google Play, eSIM …; they are known because they come from tr.py.)"""
    body = page[page.index('<body'):]
    ok = set(tr.KEEP) | set(tr.OWN.values())
    for table in (tr.TEXT, tr.SAY, tr.UNITS):
        for v in table.values():
            for piece in re.split(r'<[^>]+>|\{a\}|\{/a\}|\|', v[L]): ok.add(html.unescape(piece).strip())
    bad = [t for t in text_nodes(body) if re.search(r'[A-Za-z]{2,}', t) and html.unescape(t) not in ok]
    labels = {v[L] for v in tr.ATTR.values()}
    bad += [m for m in re.findall(r'(?:alt|aria-label|title)="([^"]*[A-Za-z]{3,}[^"]*)"', re.sub(r'<svg.*?</svg>', '', body, flags=re.S))
            if html.unescape(m) not in labels and not m.startswith(tr.A11Y_LANG[L])]
    return sorted(set(bad))


# ------------------------------------------------------------------ parrot.js / parrot.css / sitemap / headers
def page_script(js):
    js = sub1(js, "TH=B.getAttribute('data-lang')==='th',QS=", "TH=B.getAttribute('data-lang')==='th',PL=B.getAttribute('data-lang')||'en',X=W.KR_T||null,QS=", 'js: page language')
    js = sub1(js, "D.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-setlang]');if(b){try{localStorage.setItem('kr8_lang',b.getAttribute('data-setlang'))}catch(x){}}},true);",
              "D.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-setlang]');if(b){try{localStorage.setItem('kr8_lang',b.getAttribute('data-setlang'))}catch(x){}}},true);\n"
              "/* 22 Dec: the language picker (six languages). It is a <details>, so it opens without this script; here it closes on a tap outside or Esc. X = a translated page's own words (window.KR_T). */\n"
              "var LG=D.getElementById('lgp');if(LG){D.addEventListener('click',function(e){if(LG.open&&!LG.contains(e.target))LG.open=false});addEventListener('keydown',function(e){if(e.key==='Escape')LG.open=false});LG.addEventListener('toggle',function(){D.documentElement.classList.toggle('lg-open',LG.open)})}", 'js: picker')
    # 23 Dec: ONE language choice for site and app: every link into the app carries a language
    js = sub1(js, "$$('a[data-join],a[data-open],a[data-setlang]').forEach(carry);",
              "$$('a[data-join],a[data-open],a[data-setlang]').forEach(carry);\n"
              "/* 23 Dec: ONE language choice for site and app. Every link into the app carries a language: the visitor's saved choice when there is one (picked here or in the app), else this page's language. So the app opens in the language the visitor is reading, and a link never overwrites a choice already made. */\n"
              "var SL='';try{SL=(localStorage.getItem('kr8_lang')||'').toLowerCase()}catch(e){}if(['th','en','zh','hi','ja','ko'].indexOf(SL)<0)SL='';\n"
              "$$('a[href]').forEach(function(a){try{var u=new URL(a.getAttribute('href'),location.href);if(u.origin===location.origin&&u.pathname.indexOf('/app/')===0&&!/\\.[a-z0-9]+$/i.test(u.pathname)){u.searchParams.set('lang',SL||PL);a.href=u.href}}catch(e){}});", 'js: app links carry the language')
    js = sub1(js, "var r=u.searchParams.get('ref');if(r)q.set('ref',r);", "var r=u.searchParams.get('ref');if(r)q.set('ref',r);var lg=u.searchParams.get('lang');if(lg)q.set('lang',lg);", 'js: LINE join keeps the language')
    js = sub1(js, "lang:TH?'th':'en'", 'lang:PL', 'js: event language')
    # at the very end of the page the last slide's first speech bubble slides up under the top bar: it steps aside for the globe
    js = sub1(js, "var fin=D.getElementById('s7');if(fin)fo.observe(fin);", "var fin=D.getElementById('s7');if(fin)fo.observe(fin);\n var ftE=$('footer.ft');if(ftE)new IntersectionObserver(function(es){HTML.classList.toggle('ft-in',es[0].isIntersecting)},{threshold:.2}).observe(ftE);", 'js: footer in view')
    js = sub1(js, "if(kpPill)kpPill.classList.toggle('on',on);", "if(kpPill)kpPill.classList.toggle('on',on);HTML.classList.toggle('stk-on',sOn);if(on&&LG)LG.open=false;", 'js: globe only beside the top pill')
    js = sub1(js, "var l=on?(TH?'ปิดเสียงนกแก้ว':'Turn parrot sounds off'):(TH?'เปิดเสียงนกแก้ว':'Turn parrot sounds on');",
              "var l=on?(X&&X.sndOff||(TH?'ปิดเสียงนกแก้ว':'Turn parrot sounds off')):(X&&X.sndOn||(TH?'เปิดเสียงนกแก้ว':'Turn parrot sounds on'));", 'js: sound label')
    old = "(coarse?'<em>Psst.</em> Swipe up.':'<em>Psst.</em> Scroll down.');"
    js = sub1(js, old, old + "if(X&&X.lbl){LBL=X.lbl[coarse?0:1];PSST=X.psst[coarse?0:1]}", 'js: swipe cue')
    js = sub1(js, " demo:'Demo only · nothing is saved'\n};", " demo:'Demo only · nothing is saved'\n};\nif(X){for(var xk in X)T[xk]=X[xk]}", 'js: word table')
    # 22 Dec (founder): the weekly board ended on 13 Dec; a winner's card speaks of the daily race on every page
    js = sub1(js, "won:'ชนะบอร์ดสัปดาห์ที่แล้ว · จ่ายเป็นโค้ด TrueMoney'", "won:'ผู้ชนะการแข่งประจำวัน'", 'js: Thai winner line')
    js = sub1(js, "won:'Won last week’s board · paid as TrueMoney'", "won:'Daily race winner'", 'js: English winner line')
    js = sub1(js, "openJoin(T.open(TH?'ดูทั้งหมด':'see all questions'))", "openJoin(T.open(X&&X.seeAll||(TH?'ดูทั้งหมด':'see all questions')))", 'js: see all')
    js = sub1(js, "x.setAttribute('aria-label',ENL?'Back':'ย้อนกลับ')", "x.setAttribute('aria-label',X&&X.backA||(ENL?'Back':'ย้อนกลับ'))", 'js: back label')
    js = sub1(js, "n.setAttribute('aria-label',(ENL?'App tabs ':'เมนูแอป ')+(i+1))", "n.setAttribute('aria-label',(X&&X.tabsA||(ENL?'App tabs ':'เมนูแอป '))+(i+1))", 'js: tab bar label')
    return js


CSS_ADD = """
/* 22 Dec: language picker (six languages) where the TH / EN pill was. Same pill; a globe and the language's own name; the six choices drop under it. No glow, no frame. */
.lgp{position:relative}
.lgp>summary{display:flex;align-items:center;gap:6px;padding:0 14px 0 12px;color:#fff;cursor:pointer;list-style:none;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}
.lgp>summary::-webkit-details-marker{display:none}
.lgp>summary svg{flex:none;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.lgl{position:absolute;right:0;top:calc(100% + 6px);display:grid;grid-template-columns:repeat(2,minmax(92px,auto));gap:6px}
.lgl a{display:grid;place-items:center;min-height:44px;padding:0 14px;border-radius:99px;background:rgba(5,6,13,.92);color:#fff;font-weight:600;font-size:14px;line-height:1.5;text-decoration:none;white-space:nowrap}
.lgl a.on{background:var(--b)}
.lgp>summary:focus-visible,.lgl a:focus-visible{outline:2px solid var(--pl);outline-offset:2px}
/* open: the choices sit above the sound button and the top pill */
.lg-open #top,#top:has(.lgp[open]){z-index:61}
/* once the visitor has scrolled past the first slide the button is the globe alone: the Join / Get the app pill was placed for the short TH / EN pill, and the last slide's speech bubbles pass under the bar */
.stk-on .lgp>summary{padding:0 14px}
.stk-on .lgp>summary span{display:none}
/* at the foot of the page the last slide's first speech bubble would slide under the globe: it steps aside by the globe's width */
#s7 .fin-talk .says{transition:padding .2s ease}
.ft-in #s7 .fin-talk .says{padding-right:50px}
/* the four new languages: words never break in the middle (Korean), Japanese headlines break by phrase, Hindi marks are not cut off */
html:lang(ko){word-break:keep-all}
html:lang(zh) .kp-ih a,html:lang(ja) .kp-ih a{white-space:nowrap}
html:lang(ja) .say p,html:lang(zh) .say p{word-break:auto-phrase}
/* Chinese and Japanese headlines break only where the translation allows (<wbr>), never one character alone on a line */
html:lang(ja) :is(h1,h2,.big,.plus),html:lang(zh) :is(h1,h2,.big,.plus){word-break:keep-all;overflow-wrap:anywhere}
"""


def sitemap(xml):
    def alts():
        rows = [f'    <xhtml:link rel="alternate" hreflang="{tr.HTML_LANG[l]}" href="{ORIGIN}{PATH[l]}"/>' for l in ALL]
        rows.append(f'    <xhtml:link rel="alternate" hreflang="x-default" href="{ORIGIN}/en/"/>')
        return '\n'.join(rows)
    def entry(l, lastmod): return f'  <url>\n    <loc>{ORIGIN}{PATH[l]}</loc>\n    <lastmod>{lastmod}</lastmod>\n{alts()}\n  </url>\n'
    rx = re.compile(r'  <url>\n    <loc>https://kringapp\.com/(?:en/)?</loc>\n    <lastmod>([^<]+)</lastmod>\n(?:    <xhtml:link [^\n]+\n)+  </url>\n')
    found = rx.findall(xml)
    if len(found) != 2: raise SystemExit('build: the two home entries were not found in sitemap.xml')
    first = rx.search(xml).start()
    xml = rx.sub('', xml)
    new = entry('th', found[0]) + entry('en', found[1]) + ''.join(entry(l, '2026-12-22') for l in tr.LANGS)
    return xml[:first] + new + xml[first:]


HEADERS_ADD = ''.join(f"""/{l}/
  Cache-Control: public, max-age=0, must-revalidate
  Content-Security-Policy: default-src 'self'; img-src 'self' data:; font-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; connect-src 'self' https://pedxoxpammnyfnizljyj.supabase.co https://cloudflareinsights.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'
  X-Frame-Options: DENY

""" for l in tr.LANGS)


def main():
    th, en = read('index.html'), read('en/index.html')
    write('index.html', common(th, 'th'))
    en2 = common(en, 'en')
    write('en/index.html', en2)
    for L in tr.LANGS:
        page = translate(en, L)            # translated from the untouched English page …
        page = common(page, L)             # … then the same picker, language script and hreflang as every page
        left = leftovers(page, L)
        if left: raise SystemExit(f'build: English left on the {L} page: ' + ' | '.join(left[:20]))
        write(f'{L}/index.html', page)
    write('assets/parrot/parrot.js', page_script(read('assets/parrot/parrot.js')))
    write('assets/parrot/parrot.css', read('assets/parrot/parrot.css') + CSS_ADD)
    write('sitemap.xml', sitemap(read('sitemap.xml')))
    write('headers_add.txt', HEADERS_ADD)
    print('built:', ', '.join(sorted(os.listdir(OUT))))


if __name__ == '__main__':
    main()
