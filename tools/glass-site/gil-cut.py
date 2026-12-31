"""Gil's picture cut into clean moving pieces (owner 12-31 "gils arm moves when clicked and it looks bugged").
    python3 tools/glass-site/gil-cut.py [--test]
Reads tools/glass-site/gil: still.webp (the painting), rough.png (the first, chewed cut: 1 = Gil) and light.webp (the tonic's light on him).
What it does: 1. gives back what the first cut ate where his own highlights had the wall's colour (pin tail, lip, collar, cuff, robot arm),
filled from his own paint right beside it; 2. redraws the outline as one smooth line, a hair inside the painted edge, so no backdrop rides along;
3. splits him: body, whole arm up to the coat seam, both fins whole, tail, and the strip of leg that hides the tail's root.
At rest the pieces lie exactly on the painting. Writes fx1/gill14-*.webp, the click figure fx1/r1/gill14-g.webp, and the backdrop without
the first cut's leftovers (fx1/b15, fx1/f15, fx1/r1/gill14spw). Then run gil-press.py for the click faces. The other inputs: tonic.png (the
liquid's own piece), bend.webp (where his breath bends him), back.webp (the first backdrop)."""
import os, shutil, sys
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
IN = os.path.join(ROOT, "tools", "glass-site", "gil")
FX = os.path.join(ROOT, "fx1")
W, H, SS = 2400, 1350, 4
VER = "gill14"
G = (1136, 16, 1048, 1334)      # the figure's own box in the picture
PIECES = [  # the same order as the layers in live.js: box in the picture, box in the atlas
    ("tail", (1144, 760, 456, 512), (0, 0)), ("leg", (1480, 768, 136, 488), (456, 0)),
    ("fin1", (1504, 296, 104, 124), (0, 512)), ("fin2", (1752, 320, 72, 112), (104, 512)),
    ("arm", (1216, 72, 344, 480), (592, 0))]
TONIC = ((1244, 123, 160, 160), (936, 0))
ATLAS = (1100, 640)

still = np.asarray(Image.open(os.path.join(IN, "still.webp")).convert("RGB")).astype(np.float32)
rough = np.zeros((H, W), np.uint8)
rough[:, 1130:2190] = np.asarray(Image.open(os.path.join(IN, "rough.png")).convert("L")) > 127


def poly(*pts, shape=(H, W), k=1):
    m = np.zeros((shape[0] * k, shape[1] * k), np.uint8)
    cv2.fillPoly(m, [np.round(np.array(pts, np.float32) * k * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    if k > 1:
        m = cv2.resize(m, (shape[1], shape[0]), interpolation=cv2.INTER_AREA)
    return m.astype(np.float32) / 255


def spread(rgb, known, sig=(1, 2, 4, 8, 16, 32)):
    """fill every unknown pixel from the nearest known ones, soft: his own paint running on"""
    out, have = rgb * known[..., None], known.copy()
    for s in sig:
        a = cv2.GaussianBlur(known, (0, 0), s)
        c = cv2.GaussianBlur(rgb * known[..., None], (0, 0), s) / np.maximum(a, 1e-6)[..., None]
        t = np.clip(a / .10, 0, 1) * (1 - have)
        out += c * t[..., None]; have += t
    return out / np.maximum(have, 1e-6)[..., None]


# ---- 1. give back what the first cut ate
rgb, solid = still.copy(), rough.copy()
near = cv2.erode(solid, np.ones((3, 3), np.uint8))   # pixels that hold no backdrop
solid[poly((1252, 236), (1259, 236), (1267, 243), (1264, 247), (1254, 243), k=4) > .5] = 0  # a star of the backdrop by his finger
n, lab, st, _ = cv2.connectedComponentsWithStats(solid)
for i in range(1, n):
    x, y, w, h, a = st[i]
    if a < 400 and x + w < 1870 and not (1500 < x < 1830 and 300 < y < 440):
        solid[lab == i] = 0                          # crumbs that belong to nothing

FILL = [  # the robot arm, the lip, the cuff: colour runs on from both sides
    [(1871, 548.5), (1882, 551), (1888, 558), (1894, 566), (1902, 580), (1909, 592), (1916.5, 605), (1919, 611), (1908, 610), (1890, 577), (1878, 579), (1884, 571)],
    [(1933, 636), (1939, 636), (1941, 644), (1935, 644)],
    [(1941, 637), (1949, 643), (1953, 641.5), (1961, 660), (1953, 663), (1944, 650)],
    [(1975, 675), (1994, 675), (1996, 681), (1984, 685), (1975, 681)], [(1993, 683), (1998, 683), (2007, 696), (2003, 701), (1994, 696)],
    [(1896, 692), (1903, 692), (1903, 704), (1896, 704)],
    [(2036, 731), (2040, 725), (2052, 720), (2058, 722), (2058, 728), (2044, 729)],
    [(2052, 740), (2056, 734), (2068, 731), (2074, 733), (2080, 746), (2070, 743), (2062, 739)],
    [(2086, 734.5), (2098, 736.5), (2108, 740), (2114, 742.5), (2119, 747.5), (2112, 751), (2098, 752), (2094, 746), (2088, 741)],
    [(2136, 766), (2143, 766), (2157, 780), (2157, 792), (2148, 792)], [(2149, 770), (2154, 772), (2164, 778), (2164, 786), (2154, 784)],
    [(2121, 802), (2128, 802), (2128, 817), (2121, 817)], [(2135, 821), (2144, 821), (2144, 835), (2135, 835)], [(2081, 823), (2086, 823), (2096, 836), (2096, 842), (2090, 838)],
    [(1753, 373), (1758, 373), (1759, 384), (1757, 394), (1754, 402), (1748, 409), (1741, 412), (1736, 412), (1737, 403), (1744, 397), (1749, 389), (1750, 380)],
    [(1739, 390), (1745, 390), (1745, 400), (1739, 400)],
    [(1321, 299), (1345, 299), (1345, 303), (1321, 303)]]
FILL += [[(x - 2, y - 2), (x + 3, y - 2), (x + 3, y + 3), (x - 2, y + 3)] for x, y in ((2075, 742), (2108, 743), (2082, 826), (2120, 803), (2162, 793), (1876, 549))]  # single dark dots left between
for p in FILL:
    a = (poly(*p, k=4) > .5) & (near == 0)
    solid |= a.astype(np.uint8)
    y, x = np.where(a); b = (max(0, x.min() - 60), max(0, y.min() - 60), x.max() + 60, y.max() + 60)
    rgb[b[1]:b[3], b[0]:b[2]][a[b[1]:b[3], b[0]:b[2]]] = spread(rgb[b[1]:b[3], b[0]:b[2]], (near[b[1]:b[3], b[0]:b[2]]).astype(np.float32), (1.2, 2.5, 5, 10, 20))[a[b[1]:b[3], b[0]:b[2]]]


def lay(pts, colour, soft=.6, only=None):
    """a small flat of one of his own colours, laid on and counted as his"""
    global rgb
    a = cv2.GaussianBlur(poly(*pts, k=4), (0, 0), soft)
    solid[poly(*pts, k=4) > .5] = 1
    if only is not None:
        a = a * only
    if not isinstance(colour, np.ndarray):
        colour = np.array(colour, np.float32)
    rgb = rgb * (1 - a[..., None]) + colour * a[..., None]


gap = cv2.GaussianBlur((1 - near).astype(np.float32), (0, 0), .7)
# the fish pin's tail had the wall's own colour: its two tips, lit on top and shaded underneath like its other bones
lay([(1614.5, 186), (1633, 186), (1631, 199), (1620, 202), (1616, 210), (1615.5, 190)], (43, 44, 44), only=gap)
lay([(1631.5, 187.5), (1625, 189), (1612.0, 188.0), (1616.0, 194), (1617.0, 200), (1611.5, 214.5), (1615, 214), (1620.5, 200.5), (1628.5, 198.5)], (176, 169, 154), only=gap)
lay([(1626, 188.7), (1612.4, 187.8), (1615, 190.4), (1626, 191.2)], (232, 226, 214), .5, only=gap)
lay([(1611.6, 188), (1615.6, 194.2), (1616.4, 200), (1611.2, 214), (1613.2, 214), (1618.2, 200), (1617.4, 193.6), (1613.6, 188.4)], (120, 112, 98), .5, only=gap)


def heal(pts, floor):
    """a dark crack or speck the first cut left behind: closed with the paint on both sides of it"""
    b = (int(min(p[0] for p in pts)) - 14, int(min(p[1] for p in pts)) - 14, int(max(p[0] for p in pts)) + 14, int(max(p[1] for p in pts)) + 14)
    at = np.s_[b[1]:b[3], b[0]:b[2]]
    inside, v = poly(*pts, k=4)[at], rgb[at]
    a = cv2.GaussianBlur(cv2.dilate(inside * (v.min(2) < floor), np.ones((3, 3))), (0, 0), .6) * cv2.dilate(inside, np.ones((3, 3)))
    good = cv2.erode(((v.min(2) >= floor) & (solid[at] > 0)).astype(np.uint8), np.ones((3, 3), np.uint8))
    rgb[at] = v * (1 - a[..., None]) + spread(v, good.astype(np.float32), (.8, 1.6, 3, 6)) * a[..., None]


heal([(1980, 1272), (1985, 1272), (1984, 1290), (1980, 1292)], 120)      # the blade
heal([(1625, 189), (1626, 186.3), (1632.5, 186.3), (1632.5, 193), (1630, 199.5), (1626.5, 199.5)], 118)  # the pin
heal([(2073, 740), (2078, 740), (2078, 745), (2073, 745)], 100)
heal([(2104, 741), (2110, 741), (2110, 746), (2104, 746)], 100)
# the collar's white front edge, up to its tip
lay([(1581, 407.6), (1593.5, 420.5), (1592, 427), (1586, 426.5), (1583.2, 418)], (238, 233, 227), only=gap)
# the shirt cuff on the thumb side, white on the wall's white
lay([(1361, 288.5), (1369, 279), (1373, 281), (1375, 288), (1371, 294), (1364, 300.5)], (222, 216, 212), only=gap)
# the loop of the flask's handle is open: only a breath of glass in it
LOOP = [(1291.5, 131), (1297, 128.8), (1306, 127.6), (1308, 130), (1307, 138), (1299, 140), (1290, 143), (1288.5, 138)]
solid = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
inv = 1 - solid                                       # pinholes
n, lab, st, _ = cv2.connectedComponentsWithStats(inv, connectivity=4)
for i in range(1, n):
    if st[i][4] < 26:
        solid[lab == i] = 1

# ---- fins: one whole fin each (rays and skin together), the slits between them closed
FIN1 = [(1512, 302), (1530, 306), (1566, 314), (1590, 319), (1596, 324), (1597, 340), (1596, 362), (1588, 371), (1560, 396), (1538, 412), (1530, 408), (1544, 385), (1526, 370), (1510, 366), (1510, 358), (1532, 348), (1535, 330)]
FIN2 = [(1779, 337), (1792, 332), (1806, 329), (1806, 338), (1796, 352), (1797, 366), (1812, 380), (1810, 388), (1799, 388), (1794, 402), (1800, 420), (1798, 426), (1788, 424), (1762, 385), (1765, 377), (1773, 368), (1779, 360)]
fin1, fin2 = (poly(*p, k=4) > .5 for p in (FIN1, FIN2))
for f in (fin1, fin2):
    c = cv2.morphologyEx((solid * f).astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    solid |= (c & f).astype(np.uint8)

# ---- 2. one smooth outline, a hair inside; the edge takes its colour from just inside, so no backdrop comes along
big = cv2.resize(solid * 255, (W * SS, H * SS), interpolation=cv2.INTER_NEAREST)
big = cv2.GaussianBlur(big, (0, 0), 1.15 * SS)
fine = np.zeros((H, W), np.uint8)                     # thin things (rays, pin, guard, blade) keep their width
thin = cv2.morphologyEx(solid, cv2.MORPH_TOPHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
thin = cv2.GaussianBlur(cv2.resize(cv2.dilate(thin, np.ones((3, 3), np.uint8)).astype(np.float32), (W * SS, H * SS), interpolation=cv2.INTER_LINEAR), (0, 0), 2 * SS)
level = 255 * (.62 - .20 * np.clip(thin, 0, 1))
cut = (big.astype(np.float32) > level).astype(np.float32)
matte = cv2.resize(cv2.GaussianBlur(cut, (0, 0), 1.1), (W, H), interpolation=cv2.INTER_AREA)
inner = cv2.erode(solid, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
inner1 = cv2.erode(solid, np.ones((3, 3), np.uint8))
core = inner1.astype(np.float32) * .02 + inner.astype(np.float32) * .98
core = np.where(solid > 0, np.maximum(core, .0004), 0).astype(np.float32)
skin = np.zeros_like(rgb); wsum = np.zeros((H, W, 1), np.float32)
for s in (1.0, 2.2, 5):
    a = cv2.GaussianBlur(core, (0, 0), s)[..., None]; c = cv2.GaussianBlur(rgb * core[..., None], (0, 0), s) / np.maximum(a, 1e-9)
    t = np.clip(a / .02, 0, 1) * (1 - wsum); skin += c * t; wsum += t
c5 = cv2.GaussianBlur(rgb * solid[..., None].astype(np.float32), (0, 0), 1.2) / np.maximum(cv2.GaussianBlur(solid.astype(np.float32), (0, 0), 1.2), 1e-6)[..., None]
skin = skin + c5 * (1 - wsum)
keep = np.clip(cv2.GaussianBlur(cv2.erode(solid, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), .6) * 1.6 - .6, 0, 1)[..., None]
paint = rgb * keep + skin * (1 - keep)                 # the painting inside, its own paint run on at the rim
loop = poly(*LOOP, k=4)
matte = matte * (1 - .86 * loop)

# ---- 3. the pieces
LEG = [(1507, 915), (1505, 926), (1507.5, 940), (1510.5, 960), (1513.5, 980), (1516.5, 1000), (1520, 1015), (1523.5, 1035), (1528.5, 1055), (1533.5, 1070), (1538.5, 1090), (1541.5, 1110), (1543.5, 1135), (1547.5, 1150), (1556, 1165), (1560.5, 1179), (1561, 1186)]
leftof = poly(*(LEG + [(1561, 1290), (1130, 1290), (1130, 760), (1488.5, 760), (1488.5, 915)]), k=4)
tailm = matte * leftof
under = poly(*([(x - 5, y) for x, y in LEG] + [(x + 15, y - 2) for x, y in LEG[::-1]]), k=4)
known = (cv2.erode((tailm * (1 - poly(*([(x - 2.5, y) for x, y in LEG] + [(1620, 1290), (1620, 900)]), k=4)) > .98).astype(np.uint8), np.ones((3, 3), np.uint8))).astype(np.float32)
tailc = paint.copy(); hid = (poly(*([(x - 2.5, y) for x, y in LEG] + [(1620, 1290), (1620, 900)]), k=4) > 0) & (under > 0)
tailc[hid] = spread(paint[880:1240, 1400:1640], known[880:1240, 1400:1640])[hid[880:1240, 1400:1640]]
tailm = np.maximum(tailm, under * poly((1480, 928), (1520, 918), (1590, 1160), (1561, 1183), (1480, 1240), k=4))
bodym = matte * (1 - leftof)
strip = poly(*([(1500, 776), (1486, 850), (1494, 915)] + LEG[1:] + [(1566, 1240), (1604, 1240), (1604, 1150), (1586, 1080), (1572, 960), (1560, 860), (1530, 790)]), k=4)
legm = matte * (1 - leftof) * strip
for lo, hi in ((768, 788),):
    legm[lo:hi] *= np.linspace(0, 1, hi - lo)[:, None]
fins = []
for f, root in ((FIN1, [(1590, 316), (1600, 316), (1600, 372), (1586, 372), (1589, 345)]), (FIN2, [(1760, 340), (1781, 336), (1778, 362), (1769, 372), (1764, 384), (1758, 384)])):
    m = poly(*f, k=4); fins.append(matte * m)
    stay = cv2.GaussianBlur(poly(*root, k=4), (0, 0), 1.2)      # the root stays on the head too, so nothing opens there
    bodym = bodym * (1 - m * (1 - np.clip(stay, 0, 1)))
# the arm: cut inside the coat, along the shoulder seam. live.js bends it from there: at the seam it never moves
SEAM = [(1534, 405), (1533, 426), (1526, 450), (1518, 480), (1513, 510), (1512.5, 545)]
armside = poly(*(SEAM + [(1440, 560), (1200, 420), (1200, 60), (1480, 60)]), k=4)
wide = poly(*([(x + 7, y) for x, y in SEAM] + [(1440, 560), (1200, 420), (1200, 60), (1480, 60)]), k=4)
fence = 1 - poly((1500, 290), (1600, 290), (1600, 409), (1541, 411.5), (1500, 409), k=4)  # not the fin above it
armm = matte * wide * fence
bodym = bodym * (1 - armside * fence)


def rgba(c, m):
    return np.clip(np.dstack([c, m * 255]) + .5, 0, 255).astype(np.uint8)


def over(dst, c, m):
    return dst * (1 - m[..., None]) + c * m[..., None]


if __name__ == "__main__":
    # colour runs on past the edge, so a scaled or bent edge never picks up black
    run = spread(paint, (matte > .5).astype(np.float32), (1.5, 4, 10))
    paint = np.where((matte > .5)[..., None], paint, run)
    ins = {"tail": (np.where(hid[..., None], tailc, paint), tailm), "leg": (paint, legm), "fin1": (paint, fins[0]), "fin2": (paint, fins[1]), "arm": (paint, armm)}
    atlas = np.zeros((ATLAS[1], ATLAS[0], 4), np.uint8)
    for name, (x, y, w, h), (ax, ay) in PIECES:
        c, m = ins[name]; atlas[ay:ay + h, ax:ax + w] = rgba(c, m)[y:y + h, x:x + w]
        q = m.copy(); q[y + 1:y + h - 1, x + 1:x + w - 1] = 0
        print(name, "touches its box" if q.max() > .02 else "fits")
    print("size", ATLAS)
    if "--test" in sys.argv:
        out = sys.argv[sys.argv.index("--test") + 1]
        np.savez(out, body=rgba(paint, bodym), matte=matte, paint=paint, **{k: rgba(*v) for k, v in ins.items()})
        sys.exit()

    def save(im, name, q=93):
        os.makedirs(os.path.dirname(os.path.join(FX, name)), exist_ok=True)
        im.save(os.path.join(FX, name), "WEBP", quality=q, alpha_quality=100, method=6, exact=True)

    tx, ty = TONIC[1]; atlas[ty:ty + 160, tx:tx + 160] = np.asarray(Image.open(os.path.join(IN, "tonic.png")).convert("RGBA"))
    save(Image.fromarray(atlas), VER + "-s.webp")
    x, y, w, h = G
    for name in (VER + "-g.webp", "r1/" + VER + "-g.webp"):
        save(Image.fromarray(rgba(paint, bodym)[y:y + h, x:x + w]), name)
    shutil.copy(os.path.join(IN, "bend.webp"), os.path.join(FX, VER + "-y.webp"))
    # the tonic's light on him: one soft picture, shared between body and arm along the new seam (one texel = 8 picture pixels, from 1100, 0)
    lit = np.asarray(Image.open(os.path.join(IN, "light.webp")).convert("RGB")).astype(np.float32)[..., 0]
    whole = np.maximum(lit[:, :100], lit[:, 100:])
    share = cv2.warpAffine(cv2.GaussianBlur(armside, (0, 0), 6), np.float32([[1 / 8, 0, -1100 / 8 - 7 / 16], [0, 1 / 8, 8 - 7 / 16]]), (100, 88), flags=cv2.INTER_LINEAR)
    m = np.zeros((88, 200, 3), np.float32); m[:, :100, 0] = whole * (1 - share); m[:, 100:, 0] = whole * share
    save(Image.fromarray(np.clip(m + .5, 0, 255).astype(np.uint8)), VER + "-m.webp", 95)
    # the backdrop behind him: the wall is flat paint; dots and slivers of him that the first clean-up left are wiped, its two edges stay sharp
    back = np.asarray(Image.open(os.path.join(IN, "back.webp")).convert("RGB"))
    wall = poly((1417, -5), (1622, -5), (1870, 1052), (1262, 1052), k=2) + poly((1622, -5), (1688, -5), (2102, 1046), (1870, 1052), k=2)
    was = cv2.dilate(rough, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
    flat = cv2.medianBlur(cv2.medianBlur(back, 25), 9)
    a = cv2.GaussianBlur((was * (cv2.erode((np.clip(wall, 0, 1) > .99).astype(np.uint8), np.ones((9, 9), np.uint8)))).astype(np.float32), (0, 0), 1.5)[..., None]
    back = Image.fromarray(np.clip(back * (1 - a) + flat * a + .5, 0, 255).astype(np.uint8))
    for wd in (960, 1600, 2400):
        b = back if wd == 2400 else back.resize((wd, wd * 9 // 16), Image.LANCZOS)
        save(b, f"b15/gillspw-{wd}.webp", 90); save(b, f"r1/{VER}spw-{wd}.webp", 90)
        os.makedirs(os.path.join(FX, "f15"), exist_ok=True); shutil.copy(os.path.join(FX, "f12", f"gillspw-{wd}.webp"), os.path.join(FX, "f15", f"gillspw-{wd}.webp"))
    print("wrote", VER)
