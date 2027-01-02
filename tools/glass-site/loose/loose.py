#!/usr/bin/env python3
"""Which parts of a Hunter may swing, and the maps js/glass/live.js swings them by (owner 01-01 "some of the vfx/animation makes the characters distort").

The rule: a painting never bends. Faces, hands, arms, weapons, metal, horns and the body stand still; the breath moves the whole picture as one piece (lean() in
live.js). Only loose hair, cloth ends, tails and fur swing, and only inside their own painted shape: the swing fades out before it reaches anything hard.

  ID.png       1200 x 675, one value a pixel: 0 nothing painted, 1 hard, 2 face (the swing keeps a wider berth), 3 loose. Made with `mask`, looked at, touched up by hand.
  loose.json   which picture each mask was made for. A new picture needs a new mask; until it has one that Hunter does not swing at all.

  python3 loose.py mask ID "hair" "braid" ... [--face "face"]   asks fal-ai/sam-3 for the loose things by name (fal-img), writes ID.png, then LOOK at it: loose.py show ID
  python3 loose.py show ID out.jpg                              green = loose, blue = face, over the painting
  python3 loose.py bake ID ...                                  writes fx1/ID16-w.webp (upper half: the swing; lower half: Maiko's swell and where his veins run)
  check.py (next to this file) opens the real page's code and measures it."""
import base64, hashlib, io, json, os, re, sys
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE + "/../../..") + "/"
PW, PH, AM = 2400, 1350, 32.0
VER = {"vex": "17"}  # the others: 16

# hair and cloth: root x, y -> tip x, y, half width at root and tip, sway at root and tip (picture pixels), how late it comes (0..1). The mask cuts everything else away
SWAY = {
    "vex": [(1450, 185, 1335, 330, 70, 90, 0, 15, 0), (1445, 330, 1440, 510, 50, 46, 0, 11, .22), (1600, 190, 1690, 340, 64, 90, 0, 15, .5), (1628, 320, 1652, 505, 44, 42, 0, 10, .68)],
}


def smooth(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def art(h): return f"{ROOT}fx1/{h}{VER.get(h, '16')}-g.webp"
def stamp_of(h): return hashlib.md5(open(art(h), "rb").read()).hexdigest()[:12]
def known(): p = HERE + "/loose.json"; return json.load(open(p)) if os.path.exists(p) else {}


def rect(h):
    """where the figure's picture sits on the 2400 x 1350 painting (from live.js)"""
    s = open(ROOT + "js/glass/live.js", encoding="utf8").read(); m = re.search(rf'^    {h}: \{{ base: true.*?\bg: \[([\d, ]+)\]', s, re.M) or re.search(rf'"{h}":\{{.*?"g":\[([\d,]+)\]', s); return [int(v) for v in m.group(1).split(",")]


def figure(h):
    """the whole figure on the 2400 x 1350 picture"""
    x, y, w, k = rect(h); f = Image.open(art(h)).convert("RGBA").resize((w, k), Image.LANCZOS); o = Image.new("RGBA", (PW, PH)); o.paste(f, (x, y)); return np.asarray(o)


def label(h, any_picture=False):
    """this Hunter's mask, or None when there is none for the picture that is on the page now"""
    p = f"{HERE}/{h}.png"
    if not os.path.exists(p) or not any_picture and known().get(h) != stamp_of(h): return None
    return np.asarray(Image.open(p))


def guard(h, W, H):
    """0 on everything hard and close to it, 1 well inside loose hair and cloth. None: no mask, nothing may swing"""
    m = label(h)
    if m is None: return None
    k = PW / m.shape[1]; d = nd.distance_transform_edt(~((m == 1) | (m == 2))) * k; f = nd.distance_transform_edt(m != 2) * k if (m == 2).any() else np.full(m.shape, 999.0)
    g = smooth(8, 64, d) * smooth(10, 120, f); g = cv2.resize(g.astype(np.float32), (W, H), interpolation=cv2.INTER_AREA)
    hard = cv2.resize((d < 7).astype(np.float32), (W, H), interpolation=cv2.INTER_AREA) > 0; g[nd.binary_dilation(hard, iterations=1)] = 0; return g


def capsule(xx, yy, x0, y0, x1, y1, r0, r1, lo, hi, head=1.6, foot=.55):
    dx, dy = x1 - x0, y1 - y0; n = np.hypot(dx, dy); s = ((xx - x0) * dx + (yy - y0) * dy) / n / n; c = np.clip(s, 0, 1); q = np.abs((xx - x0) * dy - (yy - y0) * dx) / n
    return 1 - smooth(lo, hi, np.sqrt(q * q + (np.maximum(s - 1, 0) * n * foot) ** 2 + (np.maximum(-s, 0) * n * head) ** 2) / (r0 + (r1 - r0) * c)), c, np.array([abs(dy), -dx * (1 if dy > 0 else -1)]) / n


def field(h, pieces, W, H):
    """how far (picture pixels) and how late every place swings"""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); xx = (xx + .5) * PW / W; yy = (yy + .5) * PH / H
    D = np.zeros((H, W, 2), np.float32); ph = np.zeros((H, W), np.float32); wt = np.full((H, W), 1e-3, np.float32); g = guard(h, W, H)
    if g is None: print(h, "has no mask for this picture: nothing swings"); return D, ph
    for x0, y0, x1, y1, r0, r1, a0, a1, f in pieces:
        w, c, n = capsule(xx, yy, x0, y0, x1, y1, r0, r1, .7, 1.7); D += ((a0 + (a1 - a0) * c ** 1.4) * w)[..., None] * n; ph += w * (f + .30 * c); wt += w
    s = 2.5 * W / 600; D /= np.maximum(wt, 1)[..., None]; return nd.gaussian_filter(D, (s, s, 0)) * g[..., None], nd.gaussian_filter(ph, s * 3) / nd.gaussian_filter(wt, s * 3)  # where two meet they share, and one runs softly over into the other


def bake(h, pieces=None, low=None, W=600, H=338):
    D, ph = field(h, pieces or SWAY[h], W, H); a = np.full((H * 2, W, 3), 128, np.float32); a[..., 2] = 0
    a[:H, :, :2] += D / AM * 127; a[:H, :, 2] = np.clip(ph, 0, .99) * 255
    if low is not None: a[H:] = low
    f = f"{ROOT}fx1/{h}{VER.get(h, '16')}-w.webp"; Image.fromarray(np.clip(np.round(a), 0, 255).astype(np.uint8)).save(f, "WEBP", lossless=True, quality=100, method=6)
    print(h, "swings up to %.1f px, %d bytes" % (np.hypot(D[..., 0], D[..., 1]).max(), os.path.getsize(f))); return f


def mask(h, names, face="face"):
    sys.path.insert(0, "/home/boki/bin"); import fal_img, urllib.request
    fig = figure(h); al = fig[..., 3]; im = Image.new("RGB", (PW, PH), (70, 80, 90)); im.paste(Image.fromarray(fig), (0, 0), Image.fromarray(al)); b = io.BytesIO(); im.save(b, "PNG"); uri = "data:image/png;base64," + base64.b64encode(b.getvalue()).decode()
    def ask(q):
        js = fal_img.run("fal-ai/sam-3/image", {"image_url": uri, "prompt": q, "return_multiple_masks": True, "max_masks": 12, "apply_mask": False, "output_format": "png"}); m = np.zeros((675, 1200), bool)
        for x in js.get("masks") or []: u = x["url"]; r = base64.b64decode(u.split(",", 1)[1]) if u.startswith("data:") else urllib.request.urlopen(u, timeout=300).read(); m |= np.asarray(Image.open(io.BytesIO(r)).convert("L").resize((1200, 675), Image.BOX)) > 127
        print(h, q, "%.3f" % m.mean()); return m
    put(h, [ask(q) for q in names], ask(face))


def put(h, loose, face):
    """writes ID.png: loose where a loose thing was found, hard everywhere else on the figure. The soft rim of the hair belongs to the hair"""
    al = cv2.resize(figure(h)[..., 3].astype(np.float32), (1200, 675), interpolation=cv2.INTER_AREA) > 24; L = np.zeros((675, 1200), bool)
    for m in loose: L |= m
    L &= ~nd.binary_erosion(face, iterations=1); rest = al & ~L & ~face; n, c = nd.label(rest); big = nd.binary_opening(rest, iterations=3); keep = np.unique(n[big]); rim = rest & ~np.isin(n, keep)  # slivers between hair and air
    rim |= rest & ~nd.binary_dilation(big, iterations=5) & nd.binary_dilation(L, iterations=5); o = np.zeros((675, 1200), np.uint8); o[al] = 1; o[al & (L | rim)] = 3; o[face & ~L] = 2
    save(h, o)


def save(h, o): Image.fromarray(o).save(f"{HERE}/{h}.png", optimize=True); k = known(); k[h] = stamp_of(h); json.dump(k, open(HERE + "/loose.json", "w"), indent=1, sort_keys=True)


def show(h, out):
    f = figure(h).astype(np.float32); a = f[..., 3:] / 255; im = cv2.resize(f[..., :3] * a + 60 * (1 - a), (1200, 675), interpolation=cv2.INTER_AREA); m = label(h, True)
    im[m == 3] = im[m == 3] * .5 + np.float32([30, 220, 60]) * .5; im[m == 2] = im[m == 2] * .5 + np.float32([60, 90, 255]) * .5; im[m == 0] *= .5; Image.fromarray(im.astype(np.uint8)[:, 400:]).save(out, quality=92)


if __name__ == "__main__":
    c, a = sys.argv[1], sys.argv[2:]
    if c == "mask": f = a[a.index("--face") + 1] if "--face" in a else "face"; a = a[:a.index("--face")] if "--face" in a else a; mask(a[0], a[1:], f)
    elif c == "show": show(a[0], a[1])
    elif c == "bake":
        for h in a:
            if h == "maiko": import maiko; maiko.bake()
            else: bake(h)
