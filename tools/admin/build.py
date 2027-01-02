#!/usr/bin/env python3
"""Builds the admin's Resources tab (admin/resources.json) and the list the admin search bar looks through (admin/search-index.json).

Resources: every file named here must exist on the website. A missing one stops the build, so a dead Download button cannot ship.
Search: read from the pages themselves (tabs, headings, the Links list, Resources, Hunters, Boki), so a new tab, heading, link, Hunter or
Boki turns up by itself. Rows a team member may not open are marked "a" and the search bar leaves them out for them.
Also puts the search bar on every page under admin/ and the file's own hash behind every use of the files below.
Plain python, no packages. Run by tools/minify/run.sh after the Hunter art got its hashed names. More: tools/admin/README.md
Usage: tools/admin/build.py [--check]   (--check only reports; exit 1 if anything is stale)
"""
import glob, hashlib, json, os, re, struct, sys, unicodedata

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CHECK = "--check" in sys.argv
stale = []


def read(p):
    return open(os.path.join(ROOT, p), encoding="utf-8").read()


def dims(p):
    """width, height from the file's own header (png, webp, jpg)"""
    d = open(p, "rb").read()
    if d[:8] == b"\x89PNG\r\n\x1a\n":
        return struct.unpack(">II", d[16:24])
    if d[8:12] == b"WEBP":
        k = d[12:16]
        if k == b"VP8X":
            return 1 + int.from_bytes(d[24:27], "little"), 1 + int.from_bytes(d[27:30], "little")
        if k == b"VP8L":
            v = int.from_bytes(d[21:25], "little")
            return (v & 0x3FFF) + 1, (v >> 14 & 0x3FFF) + 1
        return struct.unpack("<HH", d[26:30])[0] & 0x3FFF, struct.unpack("<HH", d[26:30])[1] & 0x3FFF
    if d[:2] == b"\xff\xd8":
        i = 2
        while i < len(d):
            m, n = d[i + 1], struct.unpack(">H", d[i + 2:i + 4])[0]
            if 0xC0 <= m <= 0xCF and m not in (0xC4, 0xC8, 0xCC):
                h, w = struct.unpack(">HH", d[i + 5:i + 9])
                return w, h
            i += 2 + n
    sys.exit(f"admin build: cannot read the size of {p}")


def file(path, dl=None):
    """facts of one file that is on the website"""
    p = os.path.join(ROOT, path.split("?")[0])
    if not os.path.isfile(p):
        sys.exit(f"admin build: {path} is not on the website")
    ext = p.rsplit(".", 1)[1].lower()
    r = {"f": "/" + path, "b": os.path.getsize(p), "fmt": {"jpg": "JPG"}.get(ext, ext.upper()), "dl": dl or os.path.basename(p)}
    if ext in ("png", "webp", "jpg"):
        r["w"], r["h"] = dims(p)
    return r


def logo():
    B = "assets/img/brand/project-boki-logo-"
    def it(k, t, d, bg):
        return {"id": "logo-" + k, "t": t, "d": d, "bg": bg, "pv": f"/{B}{k}-640.webp", "q": "logo wordmark brand png", **file(f"{B}{k}.png")}
    return {"id": "logo", "t": "Logo", "d": "Not sure which one? Take the first. It works on any background.", "items": [
        it("transparent", "Project Boki logo, transparent", "No background. Use it on any colour, light or dark.", "chk"),
        it("on-dark", "Logo on dark", "Ready picture with our dark purple behind it.", "dark"),
        it("on-light", "Logo on light", "Ready picture with white behind it.", "light"),
        it("glow", "Logo with glow, transparent", "No background, with the neon glow. Only for dark backgrounds.", "dark"),
        {"id": "logo-icon", "t": "Square icon", "d": "Small mask icon with round corners, for a profile picture or an app.", "bg": "chk", "pv": "/assets/img/icon-512.png?v=2",
         "q": "logo icon avatar profile favicon png", **file("assets/img/icon-1024.png", "project-boki-icon-1024.png"),
         "more": [{"t": "512 px", **file("assets/img/icon-512.png", "project-boki-icon-512.png")},
                  {"t": "Full square, 512 px", **file("assets/img/icon-maskable-512.png", "project-boki-icon-square-512.png")}]},
        {"id": "logo-banner", "t": "Banner", "d": "Wide picture for the top of a profile page.", "bg": "dark", "pv": "/assets/img/banner-v2-1500x500.jpg", "q": "logo banner header cover twitter youtube jpg",
         **file("assets/img/banner-v2-1920x640.jpg", "project-boki-banner-1920x640.jpg"), "more": [{"t": "Smaller", **file("assets/img/banner-v2-1500x500.jpg", "project-boki-banner-1500x500.jpg")}]},
    ]}


def colour(k, t, hexa, d):
    return {"id": "colour-" + k, "t": t, "d": d, "color": hexa, "rgb": ", ".join(str(int(hexa[i:i + 2], 16)) for i in (1, 3, 5)), "q": "colour color hex brand palette"}


def brand():
    css = read("css/glass/site.css").upper()
    cols = [("acid", "Acid yellow", "#E8FF2A", "Buttons and the chosen thing."), ("bone", "Bone", "#F1E9DC", "Text on dark, frames."),
            ("pink", "Hot pink", "#FF2A78", "Small accents."), ("ink", "Ink", "#090A1E", "Page background."), ("night", "Night", "#0C0616", "Darker background."),
            ("pen", "Pen", "#14122B", "Text on yellow and on paper."), ("blue", "Deep blue", "#1B2063", "Brush strokes behind titles."), ("violet", "Violet", "#34104F", "Brush strokes, diamonds.")]
    for _, t, h, _ in cols:
        if h not in css:
            sys.exit(f"admin build: brand colour {t} {h} is no longer in css/glass/site.css, update tools/admin/build.py")
    cols.append(("logo-purple", "Logo purple", "#21172F", "The dark colour behind the logo."))
    def google(k, t, d, wt=400, it=0):
        if f"'{t.upper()}'" not in css:
            sys.exit(f"admin build: the website no longer uses the font {t}, update tools/admin/build.py")
        return {"id": "font-" + k, "t": t, "d": d + " Free, from Google Fonts.", "font": t, "wt": wt, "it": it, "href": "https://fonts.google.com/specimen/" + t.replace(" ", "+"), "q": "font typeface letters type brand"}
    def own(k, t, d, path):
        return {"id": "font-" + k, "t": t, "d": d, "font": t, "q": "font typeface letters type brand", **file(path)}
    return {"id": "brand", "t": "Brand colours and fonts", "k": "small", "d": "Press a button to copy a colour.", "items": [colour(*c) for c in cols] + [
        google("pirata", "Pirata One", "Website: big titles."), google("bebas", "Bebas Neue", "Website: names and buttons."),
        google("barlow", "Barlow Condensed", "Website: normal text.", 500), google("cormorant", "Cormorant Garamond", "Website: short taglines.", 600, 1),
        own("lilita", "Lilita One", "Game: big words and numbers.", "assets/fonts/LilitaOne-Regular.ttf"), own("rubik", "Rubik", "Game: normal text.", "assets/fonts/Rubik.ttf")]}


def hunter_list():
    """the Hunters on the home page, in the home page's order: (url name, name, title, upcoming)"""
    ul = re.search(r'<ul[^>]*id="h-pick".*?</ul>', read("index.html"), re.S)
    out = []
    for li in re.findall(r"<li.*?</li>", ul.group(0), re.S) if ul else []:
        m = re.search(r'<a class="tile[^"]*" href="([^"]+)"[^>]*aria-label="([^",]+), ([^"]+)"', li)
        face = re.search(r'/assets/img/hunters/h/([a-z0-9]+)-face-192\.', li)
        if not m or not face:
            sys.exit("admin build: a Hunter tile on the home page looks different now, update hunter_list() in tools/admin/build.py")
        out.append({"href": "/" + m[1], "id": re.sub(r"[^a-z]", "", m[1].replace("hunters", "")), "art": face[1], "name": m[2], "title": m[3], "up": "pcoming" in li})
    if len(out) < 16:
        sys.exit(f"admin build: only {len(out)} Hunters found on the home page")
    return out


def hunters():
    art = json.loads(re.search(r"const ART_H = (\{.*?\});", read("assets/site.js")).group(1))   # the live file names
    url = lambda k: f"assets/img/hunters/h/{k}.{art[k]}.webp"
    items = []
    for h in hunter_list():
        items.append({"id": "hunter-" + h["id"], "t": h["name"], "d": h["title"] + (". Marked Upcoming on the website." if h["up"] else ""), "bg": "cover", "pv": "/" + url(h["art"] + "spw-960"),
                      "q": "hunter character picture art splash", "face": "/" + url(h["art"] + "-face-192"), **file(url(h["art"] + "spw-2400"), f"project-boki-{h['id']}.webp"),
                      "more": [{"t": "Portrait", **file(url(h["art"] + "-face-192"), f"project-boki-{h['id']}-portrait.webp")}, {"t": "Page on the website", "href": h["href"]}]})
    return {"id": "hunters", "t": "Hunters", "d": "The pictures on the website now, in the website's order.", "items": items}


def boki():
    items = []
    for b in json.loads(read("assets/boki.json"))["revealed"]:
        p = f"assets/img/boki-front/{b['id']}-%s.webp?v={b['v']}"
        items.append({"id": "boki-" + b["id"], "t": b["name"], "d": ", ".join(x.capitalize() for x in b["types"]), "bg": "", "pv": "/" + p % 240, "q": "boki creature picture art " + " ".join(b["types"]),
                      **file(p % 960, f"project-boki-{b['name'].lower()}.webp"), "more": [{"t": "Open in the Bokidex", "href": "/bokidex/#boki-" + b["id"]}]})
    return {"id": "boki", "t": "Boki", "k": "small", "d": "The Boki shown on the website, without background. The rest are in the Bokidex.", "items": items}


def film():
    V = "assets/video/drop"
    items = [{"id": "film-drop", "t": "Airship flight", "d": "The moving picture on the home page, no sound. The real trailer is not out yet.", "video": 1, "s": 19, "pv": "/assets/img/game/drop-poster-960.webp", "q": "trailer film video movie clip footage",
              **file(V + ".mp4", "project-boki-airship.mp4"), "w": 1920, "h": 1080, "more": [{"t": "Smaller, 720p", **file(V + "-720.mp4", "project-boki-airship-720.mp4")}]}]
    kit = re.search(r"<h2>Screenshots</h2>(.*?)<h2>", read("presskit.html"), re.S)
    for f, pv, alt in re.findall(r'<a href="(assets/[^"]+)"[^>]*><img src="(assets/[^"]+)" alt="([^"]+)"', kit.group(1) if kit else ""):
        k = re.sub(r"-\d+\..*", "", os.path.basename(f))
        items.append({"id": "shot-" + k, "t": alt, "d": "", "bg": "cover", "pv": "/" + pv, "q": "screenshot picture image game", **file(f, f"project-boki-{k}.webp")})
    if len(items) < 2:
        sys.exit("admin build: no screenshots found in presskit.html")
    return {"id": "film", "t": "Film and screenshots", "items": items}


def links():
    L = [("website", "Website", "The home page. This is the page to send to players.", "/", "game page home site url signup beta"), ("hunters", "Hunters page", "Every Hunter on one page.", "/hunters/", "characters"),
         ("bokidex", "Bokidex", "Every Boki with its picture and text.", "/bokidex/", "creatures dex"), ("3d", "Model Room", "Every 3D model. Asks for Google sign-in or the room password.", "/3d/", "3d models"),
         ("3d-boki", "Boki 3D", "The Boki models. Same sign-in as the Model Room.", "/3d/boki/", "3d models"), ("2d", "2D art", "The Hunter pictures on one page.", "/2d/", "art"),
         ("presskit", "Press kit", "Facts, text, pictures and logos for press and creators.", "/presskit.html", "media press facts"), ("devlog", "Devlog", "What changed in the game.", "/devlog.html", "news updates blog"),
         ("discord", "Discord", "The invite to our server.", discord(), "chat community invite server"), ("repo", "Game code on GitHub", "Needs an invite from Orri.", "https://github.com/OrriBogdan2/project-boki", "repo repository git code"),
         ("team", "Team page", "How the team works together.", "/team/", "onboarding"), ("teamkit", "Team kit", "Set-up help for a new team member.", "/team/kit/", "onboarding setup")]
    items = [{"id": "link-" + k, "t": t, "d": d, "href": h, "q": q} for k, t, d, h, q in L]
    items.insert(6, {"id": "link-voices", "t": "Voices", "d": "Every Hunter voice line, with play buttons. Admins only.", "href": "/admin/voices/", "q": "sound audio voice lines", "a": 1})
    for i in items:
        if i["href"][0] == "/" and not os.path.isfile(os.path.join(ROOT, i["href"].strip("/") or ".", "index.html")) and not os.path.isfile(os.path.join(ROOT, i["href"][1:])):
            sys.exit(f"admin build: the page {i['href']} is not on the website")
    return {"id": "links", "t": "Links", "items": items}


def discord():
    for f in ("assets/site.js", "js/glass/site.js", "index.html", "assets/signup.js"):
        m = os.path.exists(os.path.join(ROOT, f)) and re.search(r"https://discord\.gg/\w+", read(f))
        if m:
            return m.group(0)
    sys.exit("admin build: no Discord invite found on the website")


def write(path, text):
    p = os.path.join(ROOT, path)
    if os.path.exists(p) and read(path) == text:
        return
    stale.append(path)
    if not CHECK:
        open(p, "w", encoding="utf-8").write(text)


def dump(o):
    return json.dumps(o, ensure_ascii=False, separators=(",", ":")) + "\n"


def stamp(html, url):
    """put the file's own hash behind every use of it, so a changed file is never served from an old copy"""
    h = hashlib.md5(NEW.get(url) or open(os.path.join(ROOT, url), "rb").read()).hexdigest()[:8]
    return re.sub(re.escape("/" + url) + r"(\?v=[0-9a-z]+)?(?=[\"'])", f"/{url}?v={h}", html)


# ---------------------------------------------------------------- search list
SKIP = {"Details", "Notes", "Trend", "Today", "Summary line", "What the words mean", "How this is measured", "Details (for developers)"}   # headings that say nothing outside their tab
ADMINS = {"Questions and requests to Orri", "Send a request", "Requests sent"}   # parts of the Team tab that a team member does not see
SITE = "https://projectboki.com"


def js(s):
    return re.sub(r"\\(.)", r"\1", s)


def slug(t):   # same as slug() in admin/index.html
    return re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", t).encode("ascii", "ignore").decode().lower()).strip("-")


def body(page, start):
    """the text of one top-level function or view: from its first line to the line that closes it"""
    i = page.index(start)
    first = page[i:page.index("\n", i)]
    return first if re.search(r"\}\s*;?\s*(//.*)?$", first) else page[i:re.compile(r"^\};?", re.M).search(page, i).end()]


def headings(page, key, name):
    src = body(page, f"VIEWS.{key} =")
    found = re.findall(r"sectionH\('((?:\\.|[^'\\])+)'|class=\"lk-h\">([^<`$]+)<|fold\('[^']*',\s*'((?:\\.|[^'\\])+)'|<h[23][^>]*>([^<`$]+)</h[23]>", src)
    for fn in sorted(set(re.findall(r"\b([a-zA-Z_]\w+)\(", src))):   # parts drawn by a helper that only this tab uses
        if f"\nfunction {fn}(" in page and fn not in ("sectionH", "fold", "stat") and len(re.findall(rf"\b{fn}\(", page)) <= 3:
            found += re.findall(r"sectionH\('((?:\\.|[^'\\])+)'()|fold\('[^']*',\s*'((?:\\.|[^'\\])+)'()", body(page, f"function {fn}("))
    out = []
    for f in found:
        t = js(next(x for x in f if x)).strip()
        if t not in SKIP and t != name and "${" not in t and "<" not in t and t not in out:
            out.append(t)
    return out


def index(groups):
    page = read("admin/index.html")
    sections = re.findall(r"^  \['(\w+)','([^']+)','[^']*','(\w+)'(?:,'([^']+)')?\]", body_of_list(page, "const SECTIONS = ["), re.M)
    closed = set(re.findall(r"'(\w+)'", re.search(r"for \(const k of \[([^\]]+)\]\)[^\n]*SECTIONS\.splice", page).group(1)))   # tabs a team member does not have
    block = body_of_list(page, "const LINK_GROUPS = [")
    gh = re.search(r"const GH = '([^']+)'", page).group(1)
    S = r"'((?:\\.|[^'\\])*)'"
    listed = [(gh + js(b) if a else js(c), js(t), js(d), x) for a, b, c, t, d, x in re.findall(rf"^  \[(?:(GH)(?:\+{S})?|{S}),\s*{S},\s*{S}(?:,\s*(true|'[^']*'))?\]", block, re.M)]
    if len(sections) < 10 or len(listed) != len(re.findall(r"^  \[", block, re.M)) or "money" not in closed:
        sys.exit("admin build: the tab list or the Links list in admin/index.html looks different now, update index() in tools/admin/build.py")
    rows, seen = [], set()
    def add(e, at=None):
        k = e["h"].replace(SITE, "") or "/"
        if k in seen:
            return
        seen.add(k)
        rows.append({x: v for x, v in e.items() if v not in (None, "", 0)})
    about = {h: d for h, _, d, _ in listed}
    for k, t, _, url in sections:
        h = url or f"/admin/#{k}"
        add({"t": t, "k": "Page", "d": about.get(h), "h": h, "tab": k, "own": int(bool(url)), "a": int(k in closed), "q": "tab"})
        if not url:
            for w in headings(page, k, t):
                add({"t": w, "k": "Section", "d": "In " + t, "h": f"/admin/#{k}/{slug(w)}", "tab": k, "a": int(k in closed or w in ADMINS)})
    for p, html in admin_pages():
        h = "/" + os.path.dirname(p) + "/"
        t = re.search(r"<h1[^>]*>([^<]+)</h1>", html) or re.search(r"<title>([^<]+)</title>", html)
        add({"t": t.group(1).strip(), "k": "Page", "h": h, "d": "Its own page", "a": int("['owner','admin'].includes" in html)})
    KIND = {"logo": "Logo", "hunters": "Hunter", "boki": "Boki", "links": "Link"}
    for g in groups:
        if g["id"] != "links":
            add({"t": {"logo": "All logos", "hunters": "Hunter pictures", "boki": "Boki pictures"}.get(g["id"], g["t"]), "k": "Resources", "d": f"{len(g['items'])} to pick from", "h": f"/admin/#resources/{g['id']}", "tab": "resources", "top": int(g["id"] in ("brand", "hunters", "boki", "film"))})
        for i in g["items"]:
            kind = "Colour" if "color" in i else "Font" if "font" in i else "Film" if "video" in i else "Screenshot" if i["id"].startswith("shot-") else KIND.get(g["id"], "Resources")
            if kind == "Link":
                add({"t": i["t"], "k": kind, "d": i["d"], "h": i["href"], "q": i["q"], "a": i.get("a"), "top": int(i["id"] == "link-website")})
            else:
                facts = f"{i['w']} x {i['h']}, {i['fmt']}" if i.get("w") else i.get("color")
                add({"t": i["t"], "k": kind, "d": facts if kind in ("Logo", "Film", "Colour") else i["d"], "h": f"/admin/#resources/{i['id']}", "tab": "resources", "q": i["q"] + " " + i.get("fmt", "") + (" " + i["d"] if kind == "Hunter" else "") + (" " + i["color"] if "color" in i else ""),
                     "p": None if kind in ("Colour", "Font") else i.get("face") or i.get("pv"), "c": i.get("color"), "f": i.get("f"), "dl": i.get("dl"), "b": "logo" if i["id"] == "logo-transparent" else None, "top": int(i["id"] == "logo-transparent")})
    for h, t, d, x in listed:
        m = re.match(r"/admin/#(\w+)$", h)
        add({"t": t, "k": "Page" if h.startswith("/admin/") else "Link", "d": d, "h": h, "tab": m and m.group(1), "a": int(x == "true" or bool(m and m.group(1) in closed))})
    for n in hunter_list():
        add({"t": n["name"] + " in the Hunters tab", "k": "Section", "d": "2D, 3D and rating", "h": f"/admin/#hunters/{slug(n['name'])}", "tab": "hunters"})
        add({"t": n["name"] + " on the website", "k": "Link", "d": n["title"], "h": n["href"]})
    shown = {i["id"][5:] for g in groups if g["id"] == "boki" for i in g["items"]}
    dex = json.loads(read("bokidex/d/data.json"))["dex"]["entries"]
    for b in dex:
        if b["id"] not in shown and not b["unknown"]:
            add({"t": b["name"], "k": "Boki", "d": ", ".join(x.capitalize() for x in b["types"]) + ". In the Bokidex", "h": "/bokidex/#boki-" + b["id"], "q": "boki creature " + (b.get("oldName") or "")})
    return rows


def body_of_list(page, start):
    i = page.index(start)
    return page[i:page.index("\n];", i)]


def admin_pages():
    """every real page under admin/ except the Control Room itself (a page that only forwards is left alone)"""
    for p in sorted(glob.glob(os.path.join(ROOT, "admin", "*", "index.html"))):
        html = open(p, encoding="utf-8").read()
        if 'http-equiv="refresh"' not in html:
            yield os.path.relpath(p, ROOT), html


GROUPS = [logo, brand, hunters, boki, film, links]   # the order on the page
NEW = {}


def main():
    groups = [g() for g in GROUPS]
    for g in groups:
        ids = [i["id"] for i in g["items"]]
        if len(ids) != len(set(ids)):
            sys.exit(f"admin build: two items with the same id in {g['id']}")
    for path, o in (("admin/resources.json", {"groups": groups}), ("admin/search-index.json", {"rows": index(groups)})):
        NEW[path] = dump(o).encode()
        write(path, dump(o))
    for p, html in [("admin/index.html", read("admin/index.html")), *admin_pages()]:
        if "/admin/search.js" not in html:
            html = html.replace("</body>", '<script src="/admin/search.js" data-index="/admin/search-index.json"></script>\n</body>', 1)
        for u in ("admin/resources.js", "admin/resources.json", "admin/search.js", "admin/search-index.json"):
            html = stamp(html, u)
        write(p, html)
    print(("admin: stale: " if CHECK else "admin: wrote ") + ", ".join(stale) if stale else "admin: up to date")
    sys.exit(1 if CHECK and stale else 0)


if __name__ == "__main__":
    main()
