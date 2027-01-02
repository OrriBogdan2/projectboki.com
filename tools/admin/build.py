#!/usr/bin/env python3
"""Builds what the admin's Resources tab shows (admin/resources.json).

Every file named here must exist on the website: a missing one stops the build, so a dead Download button cannot ship.
Plain python, no packages. Run by tools/minify/run.sh after the Hunter art got its hashed names.
Usage: tools/admin/build.py [--check]   (--check only reports; exit 1 if anything is stale)
"""
import glob, hashlib, json, os, re, struct, sys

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
    ]}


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


GROUPS = [logo]
NEW = {}


def main():
    res = dump({"groups": [g() for g in GROUPS]})
    NEW["admin/resources.json"] = res.encode()
    write("admin/resources.json", res)
    page = read("admin/index.html")
    for u in ("admin/resources.js", "admin/resources.json"):
        page = stamp(page, u)
    write("admin/index.html", page)
    print(("admin: stale: " if CHECK else "admin: wrote ") + ", ".join(stale) if stale else "admin: up to date")
    sys.exit(1 if CHECK and stale else 0)


if __name__ == "__main__":
    main()
