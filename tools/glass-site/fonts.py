#!/usr/bin/env python3
"""The site's own copies of its four typefaces (site-perf-1228). Before this they came from Google in six files over two extra
connections, and the text jumped when they arrived. Run only when a typeface or weight changes:
  python3 tools/glass-site/fonts.py   (needs fontTools + brotli)
In: tools/glass-site/fonts-src/*.woff2 (Google's latin and latin-ext files, as served). Out: css/glass/f/<name>.<hash>.woff2 and
css/glass/fonts.css, which build.py writes into every page's <head>.
- core: the characters the pages use, a much smaller file, preloaded.  - rest / ext: Google's full files, only fetched when a page
  shows a character outside core (a player's name with an accent, say).
- "<name> fb": the stand-in while a typeface loads: the system sans at the typeface's own width and line height, so nothing moves."""
import glob, hashlib, io, os
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "css", "glass", "f"); SRC = os.path.join(HERE, "fonts-src")
CORE = list(range(0x20, 0x7F)) + [0xA0, 0xA9, 0xB7, 0xD7, 0xE9, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026]
CORE_R = "U+0-7E,U+A0,U+A9,U+B7,U+D7,U+E9,U+2013-2014,U+2018-2019,U+201C-201D,U+2022,U+2026"
REST_R = "U+7F-9F,U+A1-A8,U+AA-B6,U+B8-D6,U+D8-E8,U+EA-FF,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+304,U+308,U+329,U+2000-2012,U+2015-2017,U+201A-201B,U+201E-2021,U+2023-2025,U+2027-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"
EXT_R = "U+100-130,U+132-151,U+154-2BA,U+2BD-2C5,U+2C7-2CC,U+2CE-2D7,U+2DD-2FF,U+305-307,U+309-328,U+32A-330,U+332-36F,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF"
# file stem, family, css weight, css style, axis limit
FACES = [("barlow-400", "Barlow Condensed", "400", "normal", None), ("barlow-500", "Barlow Condensed", "500", "normal", None),
         ("barlow-600", "Barlow Condensed", "600", "normal", None), ("barlow-700", "Barlow Condensed", "700", "normal", None),
         ("bebas", "Bebas Neue", "400", "normal", None), ("pirata", "Pirata One", "400", "normal", None),
         ("cormorant-i", "Cormorant Garamond", "500 600", "italic", None)]
# English letter frequency (per 1000 characters of the pages' kind of text) against Arial's advance widths (1/2048 em)
FREQ = dict(zip("etaoinshrdlcumwfgypbvk ", [102, 75, 65, 62, 57, 57, 53, 50, 50, 35, 33, 23, 23, 20, 19, 18, 16, 16, 15, 12, 8, 6, 185]))
ARIAL = dict(zip("etaoinshrdlcumwfgypbvk ", [1139, 569, 1139, 1139, 455, 1139, 1024, 1139, 682, 1139, 455, 1024, 1139, 1706, 1479, 569, 1139, 1024, 1139, 1139, 1024, 1024, 569]))
ARIAL_CAPS = dict(zip("etaoinshrdlcumwfgypbvk ", [1366, 1251, 1366, 1593, 569, 1479, 1366, 1479, 1479, 1479, 1139, 1479, 1479, 1706, 1933, 1251, 1593, 1366, 1366, 1366, 1366, 1366, 569]))


def put(name, data):
    fn = f"{name}.{hashlib.md5(data).hexdigest()[:10]}.woff2"
    with open(os.path.join(OUT, fn), "wb") as f: f.write(data)
    return "/css/glass/f/" + fn


def core(path, limit):
    f = TTFont(path)
    if limit:
        f = instancer.instantiateVariableFont(f, limit); b = io.BytesIO(); f.flavor = None; f.save(b); b.seek(0); f = TTFont(b)
        if "gvar" in f: f["gvar"].variations.setdefault(".notdef", []) if isinstance(f["gvar"].variations, dict) else f["gvar"].variations.data.setdefault(".notdef", [])
    o = subset.Options(); o.layout_features += ["tnum", "lnum"]  # + the usual kerning and ligatures; o.flavor = "woff2"; o.hinting = True; o.notdef_outline = True; o.name_IDs = ["*"]
    s = subset.Subsetter(o); s.populate(unicodes=CORE); s.subset(f); f.flavor = "woff2"
    b = io.BytesIO(); f.save(b); return b.getvalue()


def fallback(path, fam, style, caps):
    f = TTFont(path); u = f["head"].unitsPerEm; cm = f.getBestCmap(); hm = f["hmtx"]; h = f["hhea"]
    w = sum(n * hm[cm[ord(c.upper() if caps else c)]][0] / u for c, n in FREQ.items())
    a = sum(n * (ARIAL_CAPS if caps else ARIAL)[c] / 2048 for c, n in FREQ.items()); k = w / a
    src = 'local("Arial"),local("ArialMT"),local("Roboto"),local("Liberation Sans"),local("Arimo")'
    return (f'@font-face{{font-family:"{fam} fb";src:{src};size-adjust:{k:.2%};ascent-override:{h.ascent / u / k:.2%};'
            f'descent-override:{-h.descent / u / k:.2%};line-gap-override:{h.lineGap / u / k:.2%};unicode-range:{CORE_R}}}')


os.makedirs(OUT, exist_ok=True)
for p in glob.glob(os.path.join(OUT, "*.woff2")): os.remove(p)
css = []
for stem, fam, wt, style, limit in FACES:
    latin, ext = os.path.join(SRC, stem + ".woff2"), os.path.join(SRC, stem + "-ext.woff2")
    for name, data, rng in ((stem, core(latin, limit), CORE_R), (stem + "-rest", open(latin, "rb").read(), REST_R), (stem + "-ext", open(ext, "rb").read(), EXT_R)):
        css.append(f'@font-face{{font-family:"{fam}";font-style:{style};font-weight:{wt};font-display:swap;src:url({put(name, data)}) format("woff2");unicode-range:{rng}}}')
        print(name, len(data))
for stem, fam, style, caps in (("barlow-500", "Barlow Condensed", "normal", False), ("bebas", "Bebas Neue", "normal", True), ("pirata", "Pirata One", "normal", False), ("cormorant-i", "Cormorant Garamond", "italic", False)):
    css.append(fallback(os.path.join(SRC, stem + ".woff2"), fam, style, caps))
open(os.path.join(ROOT, "css", "glass", "fonts.css"), "w").write("\n".join(css) + "\n")
print("fonts.css", len("\n".join(css)))
