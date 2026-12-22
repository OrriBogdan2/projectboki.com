#!/usr/bin/env python3
"""Builds the glass-UI home and Hunter pages into the site root. Run: python3 tools/glass-site/build.py (then tools/minify/run.sh)
Writes index.html, hunters/index.html and hunters/<id>/index.html.
Sources of truth: assets/hunters.json (kit text), assets/site.js HUNTERS (names, order, roles), and tools/glass-site/live/*.html
(blocks copied word for word from the pre-restyle home page: head, hero picture, trailer, art, FAQ). Edit those, not the pages.
Look: Glass's "Project Arcanepunk, direction III Hard Light" UI pack (see DESIGN.md). Hunter art is never darkened."""
import hashlib, html, json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))  # site root: pages are written here
KITS = json.load(open(os.path.join(ROOT, "assets", "hunters.json")))
V = "42"  # glass css cache version (bump when css/glass/site.css changes)
JV = "40"  # glass js cache version (js/glass/site.js)
TV = "10"  # assets/topbar.js cache version


def read(*p):
    return open(os.path.join(ROOT, *p), encoding="utf-8").read()


def live(name):
    return read("tools", "glass-site", "live", name + ".html").rstrip("\n")


# splash focal x (%) for the 16:9 splashes (design choice of the glass pages)
FOCAL = {"vex": 50, "tenzo": 50, "sparkle": 55, "kael": 62, "lace": 55, "albert": 66, "meeko": 58, "neve": 38,
         "grimble": 55, "cinder": 50, "motley": 56, "gil": 46, "sable": 46}
# per-Hunter splash fade sizes (css .blend vars; default: bottom 20% desktop / 24% phone, left 8-18-30%).
# Owner 12-07: every splash fades the same at the bottom (the short 3-5% fade on boots-at-the-edge splashes read as a hard
# edge on Neve), so no Hunter overrides --fbh. Kael's sword tip reaches the far left, so his left fade is narrower and straight (a slanted
# fade that starts at 0% leaves a hard seam on the box edge; it vanished at 1366) and his hunter page
# frames the splash from its left edge (H_FOCAL; the 16:10 box crops ~10% of the width, the cards keep FOCAL).
CARD_POS = {"albert": (60, 25)}  # hunters list card crop (object-position x%, y%) where it differs from FOCAL / 30 (Albert sits higher and left on the cards)
BLEND = {"kael": "--fla:90deg;--fl0:0%;--fl1:7%;--fl2:18%"}
H_FOCAL = {"kael": 0}


def blend(hid):
    return f'<div class="blend" style="{BLEND[hid]}">' if hid in BLEND else '<div class="blend">'


# id, name, title, role, focal x: names, order and roles come from the live roster table in assets/site.js
_roster = re.search(r"^const HUNTERS = \[\n(.*?)\n\];", read("assets", "site.js"), re.S | re.M).group(1)
HUNTERS = [(i, n, t, r, FOCAL[i]) for i, n, t, r in re.findall(r'\["(\w+)", "([^"]+)", "([^"]+)", (?:true|false), "([^"]+)"\]', _roster)]
assert len(HUNTERS) == len(FOCAL), "roster changed: add a focal point for the new Hunter"


ART_ID = {"tenzo": "tarek", "sparkle": "ryzz", "meeko": "pip", "albert": "breaker", "neve": "claire", "lace": "lisette", "gil": "gill"}


def art(hid, w):
    """content-hash file name (tools/hunters/hashart.py): GitHub's CDN ignores ?v=, so art URLs carry the hash of their bytes"""
    base, sp = re.match(r"^([a-z]+?)(spw?)?$", hid).groups()
    stem = f"{ART_ID.get(base, base)}{sp or ''}-{w}"  # art files keep their pre-rename names (12-08 URL rename)
    h = hashlib.md5(open(os.path.join(ROOT, "assets", "img", "hunters", stem + ".webp"), "rb").read()).hexdigest()[:10]
    rel = f"assets/img/hunters/h/{stem}.{h}.webp"
    assert os.path.exists(os.path.join(ROOT, rel)), rel + " missing: run tools/hunters/hashart.py"
    return "/" + rel


def signup_ref():
    """the live sign-up and analytics script; tools/minify/run.sh keeps this reference current afterwards"""
    h = hashlib.sha256(open(os.path.join(ROOT, "assets", "signup.min.js"), "rb").read()).hexdigest()[:10]
    return "/assets/signup.min.js?v=" + h


e = html.escape
PROJECT = "".join(f"<span>{c}</span>" for c in "Project")  # one box per letter: the lockup spreads them to Boki's width

FONTS = "https://fonts.googleapis.com/css2?family=Pirata+One&family=Bebas+Neue&family=Barlow+Condensed:wght@400;500;600;700&family=Cormorant+Garamond:ital,wght@1,500;1,600&display=swap"

DISCORD = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-discord"/></svg>'

def egg():
    return '<img class="rare-egg" src="/assets/img/egg-gold-128.webp" srcset="/assets/img/egg-gold-128.webp 1x, /assets/img/egg-gold-256.webp 2x" width="64" height="64" alt="" decoding="async">'


def perk():
    return '<p class="su-perk su-prize"><span class="perk">' + egg() + '<span class="perk-t"><span class="perk-a">Early sign-ups get a</span><b class="rare">rare Boki egg.</b></span></span></p>'


def rooted(frag):
    """fragment paths are written relative to the site root: make them root-absolute so they work from /hunters/<id>/ too"""
    return re.sub(r'(?<=[\s",])assets/', "/assets/", frag)


def cap(k):
    return f'<i class="cap">{e(k)}</i>'


def form(fid, cls, inp):
    # Glass "PLAY" bar: an acid brush slab; the submit is the ENTER key (it is: Enter sends the form)
    return f'''<form class="signup {cls}" id="{fid}" hidden>
<label class="sr" for="{inp}">Email for beta invites</label>
<div class="su-row"><span class="bd" aria-hidden="true"></span><input id="{inp}" name="email" type="email" required autocomplete="email" placeholder="you@email.com"><button class="btn btn-ink" type="submit">{cap("Enter")}<span>Join the beta</span></button></div>
<div class="su-done" role="status" hidden></div>
</form>'''


CSS_LINKS = f'''<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="{FONTS}" rel="stylesheet">
<link rel="stylesheet" href="/css/glass/site.css?v={V}">'''


def head_script():
    """the live page's small head script (reload to top, html.js, signed-in admin, ready flags), word for word"""
    return re.search(r"^<script>\n.*?\n</script>$", live("head"), re.S | re.M).group(0)


def home_head():
    h = live("head")
    assert h.count("<!--CSS-->") == 1
    return h.replace("<!--CSS-->", CSS_LINKS)


def page_head(title, desc, path, preload=""):
    url = "https://projectboki.com/" + path
    og = re.search(r'<meta property="og:image" content="([^"]+)">', live("head")).group(1)  # same share card as the home page
    icons = "\n".join(re.findall(r'^<link rel="(?:icon|apple-touch-icon)"[^\n]*>$', live("head"), re.M))
    crumbs = [("Project Boki", "https://projectboki.com/"), ("Hunters", "https://projectboki.com/hunters/")]
    if path != "hunters/":
        crumbs.append((title.split(",")[0], url))
    ld = {"@context": "https://schema.org", "@type": "BreadcrumbList",
          "itemListElement": [{"@type": "ListItem", "position": n + 1, "name": nm, "item": u} for n, (nm, u) in enumerate(crumbs)]}
    return f'''<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="theme-color" content="#080d18">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
{icons}
<meta property="og:type" content="website">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{og}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:site_name" content="Project Boki">
<link rel="canonical" href="{url}">
<link rel="manifest" href="/site.webmanifest">
<script type="application/ld+json">{json.dumps(ld, separators=(",", ":"))}</script>
{preload}{CSS_LINKS}
{head_script()}'''


def top(head_html, skip="#main", body=""):
    return f'''<!doctype html>
<html lang="en">
<head>
{head_html}
</head>
<body{body}>
<a class="skip" href="{skip}">Skip to content</a>
'''


def nav(home=False):
    at = "" if home else "/"
    brand = "#top" if home else "/"
    return f'''<header class="nav" id="nav"><div class="wrap nav-in">
<a class="brand" href="{brand}" aria-label="Project Boki home"><img src="/assets/img/brand-96.webp?v=2" width="44" height="44" alt=""><span class="brand-t"><small>{PROJECT}</small><b>Boki</b></span></a>
<nav class="links nav-links" aria-label="Main">
<a href="{at}#hunters">Hunters</a>
<a href="{at}#faq">FAQ</a>
</nav>
<div class="nav-cta">
<a class="icon-btn js-discord" href="#" target="_blank" rel="noopener" aria-label="Discord" hidden>{DISCORD}</a>
<a class="btn btn-solid btn-sm" id="nav-join" href="{at}#join" aria-controls="nav-su" aria-expanded="false">Join the beta</a>
<form class="signup nav-su" id="nav-su" hidden>
<label class="sr" for="nav-email">Email for beta invites</label>
<p class="nav-su-t">Get a beta invite and a <b class="rare">rare egg</b>.</p>
<div class="su-row"><span class="bd" aria-hidden="true"></span><input id="nav-email" name="email" type="email" required autocomplete="email" placeholder="you@email.com"><button class="btn btn-ink" type="submit">Join the beta</button></div>
<div class="su-done" role="status" hidden></div>
</form>
</div>
</div></header>
'''


def mark(pre, title, sub="", tag="h2", cls=""):
    s = f'<p class="ss">{sub}</p>' if sub else ""
    return f'<header class="mark {cls}" data-r><p class="pre">{pre}</p><{tag} class="arc">{title}</{tag}>{s}</header>'


def join(no=""):
    pre = f"{no} · Closed beta" if no else "Closed beta"
    return f'''<section id="join" class="sec join ground">
<div class="wrap join-in">
<div>{mark(pre, "Join the closed beta.")}
<p class="join-alt" data-r><a class="btn btn-ghost js-discord" href="#" target="_blank" rel="noopener" hidden>{DISCORD}<span>Join our Discord</span></a></p></div>
<div class="join-card" data-r>
{perk()}
{form("signup", "join-su", "su-email")}
</div>
</div>
</section>
'''


def foot(home=False):
    top_ = "#top" if home else "/"
    return f'''<footer class="foot"><div class="wrap">
<div class="foot-in">
<a class="foot-wm" href="{top_}" aria-label="Project Boki, back to top"><img src="/assets/img/lockup-640.webp" width="640" height="324" alt="Project Boki" loading="lazy"></a>
<nav aria-label="Footer">
<a href="/hunters/">Hunters</a>
<a href="/bokidex/">Bokidex</a>
<a class="js-discord" href="#" target="_blank" rel="noopener" hidden>Discord</a>
<a href="/presskit.html">Press kit</a>
<a href="/devlog.html">Devlog</a>
<a href="mailto:hello@projectboki.com">Contact</a>
<a href="/privacy.html">Privacy</a>
<a class="js-cookies" href="#" hidden>Cookies</a>
</nav>
</div>
<p class="foot-c">© 2026 Project Boki</p>
</div></footer>
<div class="consent" id="consent" role="dialog" aria-live="polite" aria-label="Cookie choice" hidden>
<p>We use cookies to see how people find Boki. Nothing is sold. <a href="/privacy.html">Privacy</a></p>
<div class="consent-b"><button class="btn btn-ghost btn-sm" type="button" data-no>Decline</button><button class="btn btn-solid btn-sm" type="button" data-yes>Accept</button></div>
</div>
'''


def tail(extra=""):
    return f'''{live("symbols")}
{extra}<script src="{signup_ref()}"></script>
<script src="/assets/topbar.js?v={TV}" defer></script>
<script src="/js/glass/site.js?v={JV}" defer></script>
</body>
</html>
'''


def face(hid, sizes="96px", lazy=True):
    l = ' loading="lazy" decoding="async"' if lazy else ""
    return f'<img src="{art(hid, "face-192")}" width="192" height="192" alt=""{l}>'


def rail(p, on=None, go=False):
    """Glass's diamond portraits (the party seats / store list): a bone frame, the face clipped to a diamond.
    go=True (home): big prev/next arrows on both sides; site.js steps the roster with them, the arrow keys and sideways wheel."""
    out = ['<div class="rail-row">', f'<button class="rail-go prev" type="button" aria-label="Previous Hunter">{cap("←")}</button>'] if go else []
    out.append('<ul class="rail" id="h-pick">')
    for hid, name, title, role, fx in HUNTERS:
        col = KITS[hid]["color"]
        cls = "tile on" if hid == on else "tile"
        out.append(f'<li><a class="{cls}" href="{p}{hid}/" style="--hc:{col}" aria-label="{e(name)}, {e(title)}"><span class="dia">{face(hid)}</span><span class="nm">{e(name)}</span></a></li>')
    out.append("</ul>")
    if go:
        out += [f'<button class="rail-go next" type="button" aria-label="Next Hunter">{cap("→")}</button>', "</div>"]
    return "\n".join(out)


def srcset(hid):
    return f"{art(hid, 960)} 960w, {art(hid, 1600)} 1600w, {art(hid, 2400)} 2400w"


SPOT_FX = 80  # spotlight art focal x (%), the same for every Hunter (heads measured to one size and centre, 12-08)


def sp_srcset(hid):
    return f"{art(hid + 'sp', 960)} 960w, {art(hid + 'sp', 1600)} 1600w, {art(hid + 'sp', 2400)} 2400w"


def spot_attrs(hid):
    """a Hunter page's splash <img> also carries the spotlight art (assets/img/hunters/<id>sp-*), swapped in by SPOT_JS / site.js"""
    return f' data-sp-set="{sp_srcset(hid)}" data-sp-src="{art(hid + "sp", 1600)}" data-sp-full="{art(hid + "sp", 2400)}"'


# runs right after the page's first splash: a saved "Spotlight" choice shows the spotlight art at first paint (no flash of the splash)
SPOT_JS = ('<script>(function(i){try{if(localStorage.getItem("boki-art2")!=="spot"||!i.getAttribute("data-sp-set"))return;'
           'i.setAttribute("data-b-set",i.getAttribute("srcset"));i.setAttribute("data-b-src",i.getAttribute("src"));'
           'i.setAttribute("data-b-full",i.getAttribute("data-full"));i.setAttribute("data-b-fx",i.style.objectPosition);'
           'i.srcset=i.getAttribute("data-sp-set");i.src=i.getAttribute("data-sp-src");i.setAttribute("data-full",i.getAttribute("data-sp-full"));'
           'i.style.objectPosition="' + str(SPOT_FX) + '% 30%";document.documentElement.classList.add("art-spot")}catch(e){}})(document.currentScript.previousElementSibling);</script>')


def artsw():
    return ('<div class="artsw" role="group" aria-label="Hunter art"><button type="button" data-m="splash" aria-pressed="true">Splash</button>'
            '<button type="button" data-m="spot" aria-pressed="false">Spotlight</button></div>')


def splash(hid, alt, sizes, fx, lazy=True, ident="", zoom=False, spot=False, y=30):
    l = ' loading="lazy" decoding="async"' if lazy else ' fetchpriority="high"'
    i = f' id="{ident}"' if ident else ""
    z = f' data-zoom data-full="{art(hid, 2400)}"' if zoom else ""
    sp = spot_attrs(hid) if spot else ""
    return f'<img{sp}{i}{z} src="{art(hid, 1600)}" srcset="{srcset(hid)}" sizes="{sizes}" width="1600" height="893" alt="{e(alt)}" style="object-position:{fx}% {y}%"{l}>'


def preload(hid, sizes):
    return f'<link rel="preload" as="image" imagesrcset="{srcset(hid)}" imagesizes="{sizes}" fetchpriority="high">\n'


def expand():
    return '<button class="expand" type="button" aria-label="View full art"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"/></svg><span>View full art</span></button>'


# owner 12-05: a subclass shows its own name in its family's colour (Gunslinger = Marksman colour, like Lace)
ROLE_FAMILY = {"gunslinger": "marksman"}


def role_family(role):
    r = role.lower()
    return ROLE_FAMILY.get(r, r)


def role_line(role, title):
    # owner 12-05: "Gunslinger, the Hired Gun" read as if Gunslinger were her name; title first, then class
    return f'{e(title)} <span class="h-role">&middot; <em class="r-{role_family(role)}">{e(role)}</em></span>'


def write(rel, s):
    assert chr(8212) not in s and chr(8211) not in s, "dash in " + rel
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w").write(s)


ART_SIZES = "(min-width:900px) 70vw, 100vw"  # 12-05: bigger blended stage/roster art (70% wide on desktop, full bleed on phones)


# ------------------------------------------------------------------ home
def home():
    vex = HUNTERS[0]
    k0 = KITS[vex[0]]
    data = [dict(id=h[0], name=h[1], title=h[2], role=h[3], fx=h[4], color=KITS[h[0]]["color"], style=KITS[h[0]]["style"],
                 alt=f"{h[1]}, {h[2]}", set=srcset(h[0]), src=art(h[0], 1600), full=art(h[0], 2400), bl=BLEND.get(h[0], ""),
                 sset=sp_srcset(h[0]), ssrc=art(h[0] + "sp", 1600), sfull=art(h[0] + "sp", 2400), sfx=SPOT_FX) for h in HUNTERS]
    picture = live("hero-picture").replace('class="hero-art"', 'class="hero-img"')
    s = top(home_head(), "#how", ' class="home"')
    s += nav(True)
    s += f'''<main id="top">
<section class="hero ground" id="hero" aria-label="Project Boki">
<div class="hero-media wedge" aria-hidden="true">{rooted(picture)}</div>
<div class="wrap hero-body"><div class="hero-col">
<h1 class="lockup" aria-label="Project Boki"><small>{PROJECT}</small><b>Boki</b></h1>
<p class="hero-hl">Every hunter needs a Boki.</p>
<p class="hero-tag">a creature collector <i>×</i> extraction game for PC</p>
<div class="hero-card">
{form("hero-su", "hero-su", "hero-email")}
<a class="btn su-fallback" href="#join">Join the beta</a>
{perk()}
</div>
</div></div>
</section>

<section id="hunters" class="sec roster ground ground-b">
<div class="wrap">
{mark("01 · Roster", "Choose your Hunter.", "A top-down hero shooter with WASD controls.")}
<div class="pin" id="st-pin">
<div class="stage" id="stage" style="--hc:{k0["color"]}" data-r>
<div class="stage-info" aria-live="polite">
<p class="st-count"><span class="st-lab">Hunter</span> <b id="st-no">01</b><span class="st-of">/ {len(HUNTERS)}</span></p>
<h3 class="slab" id="st-slab"><span class="bd" aria-hidden="true"></span><span id="st-name">{e(vex[1])}</span></h3>
<p class="h-title" id="st-title">{role_line(vex[3], vex[2])}</p>
<p class="h-style" id="st-style">{e(k0["style"])}</p>
<a class="btn" id="st-link" href="hunters/{vex[0]}/">{cap("Enter")}<span>Abilities</span></a>
<div class="arrows"><button class="arrow" type="button" id="h-prev" aria-label="Previous Hunter">{cap("←")}</button><button class="arrow" type="button" id="h-next" aria-label="Next Hunter">{cap("→")}</button></div>
</div>
<div class="stage-art">{blend(vex[0])}{splash(vex[0], f"{vex[1]}, {vex[2]}", ART_SIZES, vex[4], True, "st-img", True)}</div>{expand()}{artsw()}</div>
</div>
<div class="pin-run" aria-hidden="true"></div>
</div>
<p class="swipe">Swipe for all {len(HUNTERS)}</p>
{rail("hunters/", vex[0], True)}
<p class="all-h" data-r><a class="btn btn-ghost" href="hunters/">All Hunters</a></p>
</div>
</section>

<section class="trailer" id="trailer" aria-label="Gameplay">
{rooted(live("trailer-media"))}
</section>

<section id="how" class="sec heist" aria-label="How it works">
<div class="sheet">
<div class="wrap">
{mark("02 · The run", "Every match is a heist.", "", "h2", "ink")}
<ol class="steps" data-r>
<li class="step">{cap("1")}<span>Drop in.</span></li>
<li class="step">{cap("2")}<span>Claim the heart.</span></li>
<li class="step">{cap("3")}<span>Get out.</span></li>
</ol>
</div>
</div>
</section>

<section id="boki" class="sec boki ground">
<div class="wrap">
{mark("03 · Bokidex", "Over 250 Boki to find.")}
<div class="wall" id="wall" role="group" aria-label="Boki" data-r></div>
<p class="wall-foot" data-r><a class="btn" href="/bokidex/">Check out the Bokidex</a></p>
{mark("04 · Bond", "Raise your Boki and fight as one.", "", "h2", "boki-2")}
{rooted(live("pillars"))}
</div>
</section>

<section id="faq" class="sec faq ground ground-b">
<div class="wrap">
{mark("05 · Questions", "FAQ")}
<div class="faq-in">
<div class="faq-side" data-r>
{rooted(live("bubblisk"))}
<a class="btn btn-ghost js-discord" href="#" target="_blank" rel="noopener" hidden>{DISCORD}<span>Ask us on Discord</span></a>
</div>
{live("faq-qa")}
</div>
<p class="faq-join"><a class="btn" href="#join">Join the beta</a></p>
</div>
</section>

{join("06")}
</main>
'''
    s += foot(True)
    s += tail("<script>window.BOKI_HUNTERS=" + json.dumps(data, separators=(",", ":")) + "</script>\n")
    write("index.html", s)


# ------------------------------------------------------------------ hunters list
def hunters_index():
    s = top(page_head("Hunters: Project Boki", "Choose your Hunter. A top-down hero shooter with WASD controls.", "hunters/"), "#main", ' data-sec="hunters"')
    s += nav()
    cards = []
    for n, (hid, name, title, role, fx) in enumerate(HUNTERS):
        col = KITS[hid]["color"]
        cx, cy = CARD_POS.get(hid, (fx, 30))
        cards.append(f'''<a class="card" href="{hid}/" style="--hc:{col};--fi:{n % 3}" data-r>
<div class="card-art">{splash(hid, f"{name}, {title}", "(min-width:1100px) 33vw, (min-width:700px) 50vw, 100vw", cx, n > 2, y=cy)}</div>
<div class="card-t"><span class="dia">{face(hid)}</span><div><h2 class="slab"><span class="bd" aria-hidden="true"></span><span>{e(name)}</span></h2><p class="h-title">{role_line(role, title)}</p></div></div>
</a>''')
    s += f'''<main id="main">
<section class="sec page-top ground ground-b">
<div class="wrap">
{mark("Roster · " + str(len(HUNTERS)) + " Hunters", "Hunters", "Choose your Hunter. A top-down hero shooter with WASD controls.", "h1")}
<div class="grid-h">
{chr(10).join(cards)}
</div>
</div>
</section>
{join()}
</main>
'''
    s += foot() + tail()
    write("hunters/index.html", s)


# ------------------------------------------------------------------ hunter detail
def hunter(i):
    hid, name, title, role, fx = HUNTERS[i]
    k = KITS[hid]
    col = k["color"]
    prev, nxt = HUNTERS[i - 1], HUNTERS[(i + 1) % len(HUNTERS)]
    abil = []
    for n, a in enumerate(k["kit"]):
        key = a.get("key") or "P"
        abil.append(f'<li class="ab" style="--fi:{n}">{cap(key)}<div><h3>{e(a["name"])}<small>{e(a["kind"])}</small></h3><p>{e(a["line"])}</p></div></li>')
    s = top(page_head(f"{name}, {title}: Project Boki", k["style"], f"hunters/{hid}/", preload(hid, ART_SIZES)), "#main", ' data-sec="hunters"')
    s += nav()
    s += f'''<main id="main" style="--hc:{col}">
<section class="h-roster ground ground-b">
<div class="h-art">{blend(hid)}{splash(hid, f"{name}, {title}", ART_SIZES, H_FOCAL.get(hid, fx), False, "", True, True)}{SPOT_JS}</div>{expand()}{artsw()}</div>
<div class="wrap h-in">
<div class="dos">
<p class="pre">Roster · {i + 1:02d} / {len(HUNTERS)}</p>
<h1 class="slab"><span class="bd" aria-hidden="true"></span><span>{e(name)}</span></h1>
<p class="h-title">{role_line(role, title)}</p>
<p class="h-style">{e(k["style"])}</p>
<p class="pre kit-pre">Abilities</p>
<ul class="kit-list">
{chr(10).join(abil)}
</ul>
<nav class="pn" aria-label="More Hunters">
<a href="../{prev[0]}/" data-key="ArrowLeft">{cap("←")}<span>{e(prev[1])}</span></a>
<a href="../{nxt[0]}/" data-key="ArrowRight">{cap("→")}<span>{e(nxt[1])}</span></a>
<a href="../">{cap("Esc")}<span>All Hunters</span></a>
</nav>
</div>
</div>
</section>
<section class="sec more-h ground"><div class="wrap">
{mark("Roster", "Choose your Hunter.")}
<p class="swipe">Swipe for all {len(HUNTERS)}</p>
{rail("../", hid)}
</div></section>
{join()}
</main>
'''
    s += foot() + tail()
    write(f"hunters/{hid}/index.html", s)


home()
hunters_index()
for n in range(len(HUNTERS)):
    hunter(n)
print("built", 2 + len(HUNTERS), "pages")
