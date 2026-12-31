#!/usr/bin/env python3
"""Put the site's one theme on the plain pages (devlog, press kit, privacy, 404): the home page's top bar, fonts, background and footer.

These pages are written by hand: edit their <main>. This script only replaces what is around it (styles, <header>, <footer>, scripts)
with the shared parts from build.py, so the bar can never drift from the home page again. build.py runs it at the end of every build.
"""
import os
import re

PAGES = ["devlog.html", "presskit.html", "privacy.html", "404.html"]
CSS_V = "1"  # css/glass/pages.css cache version
BOKI = '''<script>(function(){var g=document.getElementById("pk-boki");if(!g)return;fetch("/assets/boki.json").then(function(r){return r.json()}).then(function(x){var l=(x.revealed||[]).slice().sort(function(a,b){return a.name.localeCompare(b.name)});if(!l.length)return;l.forEach(function(b){var a=document.createElement("a"),i=new Image(),c=document.createElement("span"),s=function(w){return"/assets/img/boki-front/"+b.id+"-"+w+".webp?v="+b.v};a.className="pk-boki";a.href=s(960);a.target="_blank";i.loading="lazy";i.alt=b.name+" art";i.src=s(480);c.className="pk-cap";c.textContent=b.name;a.append(i,c);g.append(a)});g.hidden=false;document.getElementById("pk-soon").hidden=true}).catch(function(){})})();</script>
'''


def once(pattern, new, s, name):
    out, n = re.subn(pattern, lambda _m: new, s, count=1, flags=re.S)
    assert n == 1, f"{name}: {pattern[:40]} not found"
    return out


def theme(root, css_links, nav, foot, tail):
    for name in PAGES:
        path = os.path.join(root, name)
        s = open(path, encoding="utf-8").read()
        css = f'{css_links}\n<link rel="stylesheet" href="/css/glass/pages.css?v={CSS_V}">\n<!--/theme-->'
        if "<!--/theme-->" in s:
            s = once(r'<link rel="preconnect" href="https://fonts\.googleapis\.com">.*?<!--/theme-->', css, s, name)
        else:
            s = once(r'<link rel="stylesheet" href="/?assets/style\.min\.css[^>]*>', css, s, name)
        s = once(r'<header class="nav.*?</header>\n?', nav, s, name)
        extra = BOKI if 'id="pk-boki"' in s else ""
        if '<footer class="foot"' in s:
            s = once(r'<footer class="foot".*</html>\s*', foot + tail(extra), s, name)
        else:
            s = once(r'</main>.*</html>\s*', "</main>\n" + foot + tail(extra), s, name)
        open(path, "w", encoding="utf-8").write(s)
    print("themed", len(PAGES), "plain pages")
