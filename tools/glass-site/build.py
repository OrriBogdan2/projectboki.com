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
V = "107"  # glass css cache version (bump when css/glass/site.css changes)
JV = "124"  # glass js cache version (js/glass/site.js)
TV = "12"  # assets/topbar.js cache version


def read(*p):
    return open(os.path.join(ROOT, *p), encoding="utf-8").read()


def live(name):
    return read("tools", "glass-site", "live", name + ".html").rstrip("\n")


# id, name, title, role: names, order and roles come from the live roster table in assets/site.js
_roster = re.search(r"^const HUNTERS = \[\n(.*?)\n\];", read("assets", "site.js"), re.S | re.M).group(1)
HUNTERS = [(i, n, t, r) for i, n, t, r in re.findall(r'\["(\w+)", "([^"]+)", "([^"]+)", (?:true|false), "([^"]+)"\]', _roster)]
assert HUNTERS, "no roster found in assets/site.js"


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


# Opening screen (owner 12-26 picked "the world is inside the egg"): four vault rings lock as the page's files really arrive, the egg
# opens and the camera flies through it onto the page. Source: live/loadin.html; art: /assets/loadin/vault.bin. Every load; short on a repeat visit.
# The page behind it never moves: the egg opens onto the page already in its final place (owner 12-27).
LOADER = live("loadin") + "\n"


# Living first screen, hunter lights and shiny cards (owner 12-25 "ship the website improvements"). Files in /lh5, asked
# for only after the page has loaded; new version = new folder name (the CDN ignores ?v=).
# living-hero.js (the moving top picture) is off since 01-02: its layers are cut from the OLD top picture and left holes
# in Neve on the new one. Put it back only with layers cut from the picture that is live.
LIVING = '''<script>window.BOKI_XB="/lh15/";window.BOKI_LH={mode:"C",base:"/lh15/"};(function(f){document.documentElement.classList.contains("ld-on")||document.readyState==="complete"?f():addEventListener("load",f)})(function(){var d=document,n=0,b="/lh15/",c=["living-hero.css","extras.css","../lh20/card.css"],j=["/lh23/extras.js","/lh20/card.js"];d.lhReady=1;d.dispatchEvent(new Event("lh-ready"));function go(){if(++n==c.length)j.forEach(function(u){var s=d.createElement("script");s.src=u+"?v=12";d.body.appendChild(s)})}c.forEach(function(u){var l=d.createElement("link");l.rel="stylesheet";l.href=b+u+"?v=11";l.onload=l.onerror=go;d.head.appendChild(l)})})</script>
'''


def tail(extra=""):
    return f'''{live("symbols")}
{extra}<script src="{signup_ref()}"></script>
<script src="/assets/topbar.js?v={TV}" defer></script>
<script src="/js/glass/site.js?v={JV}" defer></script>
</body>
</html>
'''


# the next Hunters (owner 12-31 "just add them to the scroll with an upcoming"): last in every Hunter list; their page says "Coming soon" where the abilities go (owner 01-02)
UPCOMING = [
    ("maiko", "Maiko", "The Scarlet Host", "", "#e0304a", "Jump at enemies and kick off them to send them flying."),
    ("vera", "Vera", "The Rose Colonel", "", "#ff5fb0", "Hold one lane with your long gun and shoot whoever crosses it."),
    ("zitch", "Zuri", "The Second Hand", "", "#b79aff", "Flip enemies into your sewn hands and let the hands throw them."),
    ("shigure", "Shigure", "The Winter Coat", "", "#7fd0ff", "Let enemies come to you and cut them the moment they swing."),
    ("rukia", "Rukia", "The Bared Fang", "", "#8fb4ff", "Chase a lone enemy and pound them with both fists."),
    ("crow", "Crow", "The Grinning Omen", "", "#58e06a", "Fix your glowing eyes on an enemy and walk them down."),
]
KITS.update({u[0]: dict(color=u[4], style=u[5], soon=True, kit=[]) for u in UPCOMING})
ALL = HUNTERS + [u[:4] for u in UPCOMING]


def slug(hid):
    """the page address: the name people know, where the picture files still carry an older one"""
    return {"zitch": "zuri"}.get(hid, hid)


def face(hid, sizes="96px", lazy=True, big=False):
    l = ' loading="lazy" decoding="async"' if lazy else ""
    if big:  # Hunter-page roster: the computer faces are ~150 px wide, so a 2x screen takes the 320 file (phone keeps the 192)
        l = f' srcset="{art(hid, "face-192")} 192w, {art(hid, "face-320")} 320w" sizes="(min-width:1100px) 150px, 64px"' + l
    return f'<img src="{art(hid, "face-192")}" width="192" height="192" alt=""{l}>'


def rail(p, on=None, go=False, big=False):
    """Glass's diamond portraits (the party seats / store list): a bone frame, the face clipped to a diamond.
    go=True (home): big prev/next arrows on both sides; site.js steps the roster with them, the arrow keys and sideways wheel."""
    out = ['<div class="rail-row">', f'<button class="rail-go prev" type="button" aria-label="Previous Hunter">{cap("←")}</button>'] if go else []
    out.append('<ul class="rail" id="h-pick">')
    for hid, name, title, role in ALL:
        col = KITS[hid]["color"]
        cls = "tile on" if hid == on else "tile"
        out.append(f'<li><a class="{cls}" href="{p}{slug(hid)}/" style="--hc:{col}" aria-label="{e(name)}, {e(title)}"><span class="dia">{face(hid, big=big)}</span><span class="nm">{e(name)}</span>{SOON_TAG if soon(hid) else ""}</a></li>')
    out.append("</ul>")
    if go:
        out += [f'<button class="rail-go next" type="button" aria-label="Next Hunter">{cap("→")}</button>', "</div>"]
    return "\n".join(out)


def figset(hid):
    """the Hunter's stage figure (picture x cut-out, real transparency), baked by tools/glass-site/bakefig.py; names keep the picture's stem"""
    a = ART_ID.get(hid, hid)
    d = FIGV.get(a, "h")  # a figure that changed after it went live gets a new address (the CDN keeps the old one)
    for w in (960, 1600, 2400):
        assert os.path.exists(os.path.join(ROOT, "lh16", d, f"{a}spw-{w}.webp")), f"lh16/{d}/{a}spw-{w}.webp missing: run tools/glass-site/bakefig.py"
    return ", ".join(f"/lh16/{d}/{a}spw-{w}.webp {w}w" for w in (960, 1600, 2400)), f"/lh16/{d}/{a}spw-1600.webp"


def mist(hid):
    """owner 12-27 "make sure the mist flows": Albert's collar mist is a looping picture the size of his stage picture, clear everywhere but the well"""
    a = ART_ID.get(hid, hid)
    if not os.path.exists(os.path.join(ROOT, "assets", "img", "hunters", a + MISTV.get(a, "mist4") + "-1600.webp")):
        return {}
    v = [f"/{art_file(a + MISTV.get(a, 'mist4'), w)}" for w in (960, 1600)]
    return dict(mset=f"{v[0]} 960w, {v[1]} 1600w", msrc=v[1])


# a picture that changes after it went live gets a new address (the CDN keeps the old one): folder of the figure (lh16/), of the base pair (fx1/b, fx1/f), name of the mist
FIGV = {"pip": "h39", "susu": "h28", "vex": "h32", "motley": "h18", "vera": "h39", "rukia": "h38", "borgus": "h21", "maiko": "h43", "shigure": "h39", "gill": "h2", "kael": "h41", "breaker": "h13", "breakerphone": "h9", "grimble": "h3", "grimblephone": "h6", "tarek": "h5", "hollis": "h7", "crow": "h42", "zitch": "h44", "cinder": "h42", "claire": "h42"}
PAIRV = {"kael": "17", "breaker": "14", "breakerphone": "14", "grimble": "12", "grimblephone": "12", "hollis": "12", "motley": "12", "tarek": "11", "ryzz": "12", "claire": "16", "vex": "17", "susu": "17", "pip": "16", "cinder": "16", "lisette": "12", "kessa": "11", "gill": "15", "sable": "13",
         "zitch": "16", "maiko": "16", "shigure": "16", "rukia": "16", "vera": "16", "crow": "16"}  # the last six: fx1/<art>16-g/-w/-y.webp, made by press9/press9.py
MISTV = {"breaker": "mist13", "breakerphone": "mist9"}
NO_LIVE = set()  # Hunters whose living part must stay off (a painting changed and the part was not redrawn yet)


def living(hid):
    """owner 12-27 "the same for Kael's dark sword, Meeko's sun": each Hunter's living part (js/glass/live.js draws fx1/<art>-s/-m.webp).
    Where the part moves off its painted spot there is a base picture and figure without it (fx1/b, fx1/f): the stage swaps to those once
    the part can be drawn; the painting itself stays the fallback (reduced motion, no WebGL2, a missing file)."""
    a = ART_ID.get(hid, hid)
    if a in NO_LIVE or not any(os.path.exists(os.path.join(ROOT, "fx1", f)) for f in (f"{a}-s.webp", f"{a}{PAIRV.get(a, '')}-g.webp")):
        return {}
    d = {"lv": 1}
    if os.path.exists(os.path.join(ROOT, "fx1", "b" + PAIRV.get(a, ""), f"{a}spw-1600.webp")):
        for k, p in (("l", "b" + PAIRV.get(a, "")), ("lf", "f" + PAIRV.get(a, ""))):
            for w in (960, 1600, 2400):
                assert os.path.exists(os.path.join(ROOT, "fx1", p, f"{a}spw-{w}.webp")), f"fx1/{p}/{a}spw-{w}.webp missing"
            d[k + "set"] = ", ".join(f"/fx1/{p}/{a}spw-{w}.webp {w}w" for w in (960, 1600, 2400))
            d[k + "src"] = f"/fx1/{p}/{a}spw-1600.webp"
    return d


def art_file(stem, w):
    f = f"assets/img/hunters/{stem}-{w}.webp"
    return f + "?m=" + hashlib.md5(open(os.path.join(ROOT, f), "rb").read()).hexdigest()[:8]


def phone(hid):
    """owner 12-28 "albert needs to be zoomed out, especially on mobile": a second, smaller painting for phones, so hammer, ears and shield are all in
    the picture (<art>phonespw / lh16/h/<art>phonespw / <art>phonemist4 / fx1/<art>phone); site.js puts these fields over the wide ones on a phone."""
    a = ART_ID.get(hid, hid) + "phone"
    if not os.path.exists(os.path.join(ROOT, "assets", "img", "hunters", a + "spw-1600.webp")):
        return {}
    s, f = srcset(a), figset(a)
    return {"ph": dict(set=s, src=art(a + "spw", 1600), fset=f[0], fsrc=f[1], **mist(a), **living(a))}


def srcset(hid):
    return f"{art(hid + 'spw', 960)} 960w, {art(hid + 'spw', 1600)} 1600w, {art(hid + 'spw', 2400)} 2400w"


FULL_ART = False  # owner 12-25: no full-screen view of the Hunters while the site shows no splashes; True brings it back


def spotlight(hid, alt, sizes, lazy=True, ident="", zoom=False):
    """the Hunter's spotlight art, the only Hunter art on the site (owner 12-21); one focal point fits all (heads share one size and centre)"""
    l = ' loading="lazy" decoding="async"' if lazy else ' fetchpriority="high"'
    i = f' id="{ident}"' if ident else ""
    z = f' data-zoom data-full="{art(hid + "spw", 2400)}"' if zoom and FULL_ART else ""
    return f'<img{i}{z} src="{art(hid + "spw", 1600)}" srcset="{srcset(hid)}" sizes="{sizes}" width="1600" height="893" alt="{e(alt)}" style="object-position:80% 30%"{l}>'


def preload(hid, sizes):
    return f'<link rel="preload" as="image" imagesrcset="{srcset(hid)}" imagesizes="{sizes}" fetchpriority="high">\n'


def expand():
    if not FULL_ART:
        return ""
    return '<button class="expand" type="button" aria-label="View full art"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"/></svg><span>View full art</span></button>'


# owner 12-05: a subclass shows its own name in its family's colour (Gunslinger = Marksman colour, like Lace)
ROLE_FAMILY = {"gunslinger": "marksman", "sniper": "marksman"}


def role_family(role):
    r = role.lower()
    return ROLE_FAMILY.get(r, r)


def role_line(role, title):
    if not role:
        return e(title)
    # owner 12-05: "Gunslinger, the Hired Gun" read as if Gunslinger were her name; title first, then class
    return f'{e(title)} <span class="h-role">&middot; <em class="r-{role_family(role)}">{e(role)}</em></span>'


def soon(hid):
    """a Hunter that is not in the game yet ("soon" in assets/hunters.json) says so everywhere it is shown"""
    return bool(KITS[hid].get("soon"))


SOON = "<b>Upcoming</b><span>Not in the game yet</span>"
SOON_TAG = '<span class="soon-tag">Upcoming</span>'
def write(rel, s):
    s = re.sub(r"(spw-\d+\.webp)(?![\w?])", r"\1?v=" + JV, s)  # new splash = new address: no cached old pose under a new figure
    assert chr(8212) not in s and chr(8211) not in s, "dash in " + rel
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w").write(s)


ART_SIZES = "(min-width:900px) 70vw, 100vw"  # 12-05: bigger blended stage/roster art (70% wide on desktop, full bleed on phones)


# ------------------------------------------------------------------ home
def home():
    vex = HUNTERS[0]
    k0 = KITS[vex[0]]
    data = [dict(id=h[0], name=h[1], title=h[2], role=h[3], color=KITS[h[0]]["color"], style=KITS[h[0]]["style"],
                 alt=f"{h[1]}, {h[2]}", set=srcset(h[0]), src=art(h[0] + "spw", 1600), full=art(h[0] + "spw", 2400), fset=figset(h[0])[0], fsrc=figset(h[0])[1], **mist(h[0]), **living(h[0]), **phone(h[0]), **({"soon": 1} if soon(h[0]) else {}), **({} if slug(h[0]) == h[0] else {"slug": slug(h[0])})) for h in ALL]
    picture = live("hero-picture").replace('class="hero-art"', 'class="hero-img"')
    s = top(home_head(), "#how", ' class="home"').replace('<body class="home">\n', '<body class="home">\n' + LOADER, 1)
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
<p class="st-count"><span class="st-lab">Hunter</span> <b id="st-no">01</b><span class="st-of">/ {len(ALL)}</span></p>
<h3 class="slab" id="st-slab"><span class="bd" aria-hidden="true"></span><span id="st-name">{e(vex[1])}</span></h3>
<p class="h-title" id="st-title">{role_line(vex[3], vex[2])}</p>
<p class="soon" id="st-soon"{"" if soon(vex[0]) else " hidden"}>{SOON}</p>
<p class="h-style" id="st-style">{e(k0["style"])}</p>
<a class="btn" id="st-link" href="hunters/{vex[0]}/">{cap("Enter")}<span>Abilities</span></a>
<div class="arrows"><button class="arrow" type="button" id="h-prev" aria-label="Previous Hunter">{cap("←")}</button><button class="arrow" type="button" id="h-next" aria-label="Next Hunter">{cap("→")}</button></div>
</div>
<div class="stage-art"><div class="blend">{spotlight(vex[0], f"{vex[1]}, {vex[2]}", ART_SIZES, True, "st-img", True)}</div>{expand()}</div>
</div>
<div class="pin-run" aria-hidden="true"></div>
</div>
<p class="swipe">Swipe for all {len(ALL)}</p>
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
    s = s.replace('<script src="/js/glass/site.js', f'<script src="/js/glass/live.js?v={JV}" defer></script>\n<script src="/js/glass/site.js', 1)  # the Hunters' living parts, before the stage that uses them
    s = s.replace("</body>", LIVING + "</body>")
    write("index.html", s)


# ------------------------------------------------------------------ hunters list
def hunters_index():
    s = top(page_head("Hunters: Project Boki", "Choose your Hunter. A top-down hero shooter with WASD controls.", "hunters/"), "#main", ' data-sec="hunters"')
    s += nav()
    cards = []
    for n, (hid, name, title, role) in enumerate(ALL):
        col = KITS[hid]["color"]
        tag, link = "a", f'href="{slug(hid)}/" id="{hid}"' if soon(hid) else f'href="{hid}/"'
        cards.append(f'''<{tag} class="card" {link} style="--hc:{col};--fi:{n % 3}" data-r>
<div class="card-art"><span class="crop">{spotlight(hid, f"{name}, {title}", "(min-width:1100px) 55vw, (min-width:700px) 84vw, 130vw", n > 2)}</span>{SOON_TAG if soon(hid) else ""}</div>
<div class="card-t"><span class="dia">{face(hid)}</span><div><h2 class="slab"><span class="bd" aria-hidden="true"></span><span>{e(name)}</span></h2><p class="h-title">{role_line(role, title)}</p></div></div>
</{tag}>''')
    s += f'''<main id="main">
<section class="sec page-top ground ground-b">
<div class="wrap">
{mark("Roster · " + str(len(ALL)) + " Hunters", "Hunters", "Choose your Hunter. A top-down hero shooter with WASD controls.", "h1")}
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
    hid, name, title, role = ALL[i]
    k = KITS[hid]
    col = k["color"]
    prev, nxt = ALL[i - 1], ALL[(i + 1) % len(ALL)]
    # the full-art viewer browses these (owner 12-22)
    roster = e(json.dumps([[slug(h[0]), art(h[0] + "spw", 2400), f"{h[1]}, {h[2]}"] for h in ALL], separators=(",", ":")))
    abil = []
    for n, a in enumerate(k["kit"]):
        key = a.get("key") or "Passive"
        kind = f"<small>{e(a['kind'] if a.get('key') else 'Passive')}</small>"  # Passive shows on phones only: on a computer the box says it
        abil.append(f'<li class="ab{'' if a.get("key") else ' is-passive'}" style="--fi:{n}">{cap(key)}<div><h3>{e(a["name"])}{kind}</h3><p>{e(a["line"])}</p></div></li>')
    kit = '<p class="kit-soon">Coming soon</p>' if soon(hid) else '<ul class="kit-list">\n' + "\n".join(abil) + "\n</ul>"
    s = top(page_head(f"{name}, {title}: Project Boki", ("Upcoming Hunter, not in the game yet. " if soon(hid) else "") + k["style"], f"hunters/{slug(hid)}/", preload(hid, ART_SIZES)), "#main", ' data-sec="hunters"')
    s += nav()
    s += f'''<main id="main" style="--hc:{col}">
<section class="h-roster ground ground-b">
<div class="h-art" data-at="{i}" data-roster="{roster}"><div class="blend">{spotlight(hid, f"{name}, {title}", ART_SIZES, False, "", True)}</div>{expand()}</div>
<div class="wrap h-in">
<div class="dos">
<p class="pre">Roster · {i + 1:02d} / {len(ALL)}</p>
<h1 class="slab"><span class="bd" aria-hidden="true"></span><span>{e(name)}</span></h1>
<p class="h-title">{role_line(role, title)}</p>{chr(10) + '<p class="soon">' + SOON + "</p>" if soon(hid) else ""}
<p class="h-style">{e(k["style"])}</p>
<p class="pre kit-pre">Abilities</p>
{kit}
<nav class="pn" aria-label="More Hunters">
<a href="../{slug(prev[0])}/" data-key="ArrowLeft">{cap("←")}<span>{e(prev[1])}</span></a>
<a href="../{slug(nxt[0])}/" data-key="ArrowRight">{cap("→")}<span>{e(nxt[1])}</span></a>
<a href="../">{cap("Esc")}<span>All Hunters</span></a>
</nav>
</div>
</div>
</section>
<section class="sec more-h ground"><div class="wrap">
{mark("Roster", "Choose your Hunter.")}
<p class="swipe">Swipe for all {len(ALL)}</p>
{rail("../", hid, big=True)}
</div></section>
{join()}
</main>
'''
    s += foot() + tail()
    write(f"hunters/{slug(hid)}/index.html", s)


home()
hunters_index()
for n in range(len(ALL)):
    hunter(n)
print("built", 2 + len(ALL), "pages")

import pages  # noqa: E402  the devlog, press kit, privacy and 404 pages wear the same bar, fonts and footer

pages.theme(ROOT, CSS_LINKS, nav(), foot(), tail)
