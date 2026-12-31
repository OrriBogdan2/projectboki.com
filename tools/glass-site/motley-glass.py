#!/usr/bin/env python3
"""Motley's stage picture and its living parts from his Glass-style painting (owner 12-31: pose 1, same click effects as before).
    motley-glass.py WORK_DIR [PAINTING.png]
WORK_DIR: base.png (the painting without the reaching hand and the cards), back.png (card backs, painting crop 150,480 +660), m_full.png / m_base.png
(outlines, 2x), face.png (the angry face, painting crop 183,300 +404). Writes fx1/motley17-{g,s,m,y}.webp, the still pictures, the click faces and
the "motley" entries of DATA (js/glass/live.js) and fx1/r1/react.json. All places below are painting px (1152x1728); st() turns them into stage px."""
import json, os, sys
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")) + "/"
W = sys.argv[1].rstrip("/") + "/"
ART = sys.argv[2] if len(sys.argv) > 2 else W + "../final/motley_pose_a2.png"
FIG, V, VR = "h18", "17", "17"
K, OX, OY = .95, 1046, 50
SW, SH = 2400, 1350
CARDS = [[(270, 688), (349, 654), (400, 768), (326, 803)], [(387, 641), (467, 628), (489, 747), (414, 762)],
         [(511, 624), (551, 628), (595, 641), (573, 759), (493, 747)], [(636, 658), (708, 701), (650, 807), (577, 766)]]
TILT = [-.43, -.20, .18, .50]
PALM = [(300, 836), (316, 830), (332, 838), (345, 858), (420, 868), (505, 912), (640, 905), (650, 990), (300, 1000)]
FINGERS = [([(326, 866), (322, 838), (345, 800), (385, 772), (408, 782), (372, 850), (362, 868)], (344, 856), (4.3, 1.6), .36),
           ([(452, 912), (452, 850), (450, 806), (470, 806), (502, 862), (506, 912)], (478, 908), (3.9, 2.7), .085),
           ([(520, 918), (516, 850), (494, 790), (494, 766), (560, 780), (580, 830), (566, 924)], (542, 916), (4.7, 4.1), .215),
           ([(560, 940), (566, 900), (596, 850), (594, 800), (616, 798), (656, 850), (650, 910), (600, 950)], (584, 936), (5.1, 5.2), .345)]
HANG = [(972, 226), (1024, 226), (1062, 300), (1118, 380), (1118, 540), (1000, 545), (930, 440), (930, 320), (966, 270)]
st = lambda p: (p[0] * K + OX, p[1] * K + OY)


def warp(img, scale=1.0, at=(0, 0)):  # painting-space picture (scale = its px per painting px, at = where its corner sits) on the stage
    m = np.array([[K / scale, 0, OX + at[0] * K], [0, K / scale, OY + at[1] * K]], np.float32)
    if K / scale < .7: img = cv2.GaussianBlur(img, (0, 0), .5 * scale / K * .8)
    return cv2.warpAffine(img, m, (SW, SH), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def cut(img, a):  # the flat slate ground taken out of the edge colours
    bg = np.median(np.concatenate([img[150:350, 300:900].reshape(-1, 3), img[900:1200, 2200:].reshape(-1, 3)]), 0)
    a = np.clip((a - .06) / .88, 0, 1)
    c = np.where(a[..., None] > .985, img, np.clip((img - (1 - a[..., None]) * bg) / np.maximum(a[..., None], .3), 0, 255))
    n, lab, s, _ = cv2.connectedComponentsWithStats((a > .03).astype(np.uint8))
    for i in range(1, n):
        if s[i, 4] < 700: a[lab == i] = 0
    a[a < .03] = 0
    ink = (a > .985).astype(np.uint8)  # colour under the edge comes from inside the figure
    near = cv2.erode(ink, np.ones((3, 3), np.uint8))
    _, lb = cv2.distanceTransformWithLabels(1 - near, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    yy, xx = np.where(near > 0); lut = np.zeros((lb.max() + 1, 2), np.int32); lut[lb[yy, xx]] = np.c_[yy, xx]
    q = lut[lb]; inner = c[q[..., 0], q[..., 1]]
    e = np.clip((1 - a) * 1.6, 0, 1)[..., None] * (a[..., None] > 0)
    return c * (1 - e) + inner * e, a


def poly(pts, soft):
    m = np.zeros((SH, SW), np.uint8); cv2.fillPoly(m, [np.array([st(p) for p in pts], np.float32).round().astype(np.int32)], 255)
    return cv2.GaussianBlur(m, (0, 0), soft).astype(np.float32) / 255


ramp = lambda v, lo, hi: (lambda x: x * x * (3 - 2 * x))(np.clip((v - lo) / float(hi - lo), 0, 1))
rd = lambda p: cv2.imread(p).astype(np.float32)
art, afull = cut(warp(rd(ART)), warp(cv2.imread(W + "m_full.png", 0).astype(np.float32) / 255, 2))
bas, abase = cut(warp(rd(W + "base.png")), warp(cv2.imread(W + "m_base.png", 0).astype(np.float32) / 255, 2))
back = warp(rd(W + "back.png"), 1024 / 660., (150, 480))
Y, X = np.mgrid[0:SH, 0:SW].astype(np.float32)
PX, PY = (X - OX) / K, (Y - OY) / K
# the tail = everything right of the back leg from the hip down
edge = np.interp(PY, [560, 620, 700, 800, 900, 1000, 1200, 1400], [846, 846, 838, 842, 850, 858, 868, 880])
tail = (PX > edge).astype(np.float32) * (PY > 540)
tail = np.where((PY > 540), cv2.GaussianBlur(tail, (0, 0), 1.2), 0)
tail_a = abase * tail * ramp(PY, 560, 590)
hang = poly(HANG, 2.0)
hang_a = afull * hang
A = abase * (1 - tail * ramp(PY, 640, 720)) * (1 - poly(HANG, 2.0) * ramp(PY, 246, 266))
A[A < .02] = 0
C = bas

atlas, spots, cur = np.zeros((1400, 1024, 4), np.float32), {}, [0, 0, 0]


def put(name, box, col, al):  # stage box -> atlas place
    x, y, w, h = box
    if cur[0] + w + 3 > 1024: cur[0], cur[1], cur[2] = 0, cur[1] + cur[2] + 3, 0
    ax, ay = cur[0], cur[1]
    atlas[ay:ay + h, ax:ax + w] = np.dstack([col[y:y + h, x:x + w, ::-1], al[y:y + h, x:x + w] * 255])
    cur[0] += w + 3; cur[2] = max(cur[2], h)
    return [ax, ay, w, h]


def bbox(a, pad=2):
    ys, xs = np.where(a > .02)
    x, y = max(0, xs.min() - pad), max(0, ys.min() - pad)
    return [int(x), int(y), int(min(SW, xs.max() + pad + 1) - x), int(min(SH, ys.max() + pad + 1) - y)]


P = lambda p: [round(v) for v in st(p)]
HAND = P((284, 888)) + [.02, 6.1, .3, 0, [5.6, .36, 5.2, .012]]
cards_m = np.max([poly(q, .8) for q in CARDS], 0)
body = np.clip(afull, 0, 1) * (1 - cards_m)
palm = poly(PALM, 3.0)
fing = [poly(q, 2.0) for q, *_ in FINGERS]
for (q, j, *_), f in zip(FINGERS, fing):  # the palm ends at each knuckle, the finger carries on over it
    jx, jy = st(j)
    palm = palm * (1 - f * (1 - ramp(Y, jy - 12, jy + 1)))
# the leg behind the hand is not the hand: skin is lighter and pinker than cloth, and the leg only shows between the fingers and under the palm
leg = np.abs(art - warp(rd(W + "bare.png"))).max(-1)  # bare.png = no hand at all
diff = cv2.GaussianBlur(leg, (0, 0), 1.0)
skin = ramp(diff, 12, 30)
inside = cv2.morphologyEx((skin > .5).astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
n, lab, s, _ = cv2.connectedComponentsWithStats(inside * ((palm + np.max(fing, 0)) > .3).astype(np.uint8))
inside = (lab == 1 + np.argmax(s[1:, 4])).astype(np.float32)
inv = 1 - inside; n, lab, s, _ = cv2.connectedComponentsWithStats(inv.astype(np.uint8))  # small holes are light on skin
for i in range(1, n):
    if s[i, 4] < 260: inside[lab == i] = 1
v8 = art.clip(0, 255).astype(np.uint8); lum_ = art.max(-1)  # scraps of the striped leg between the fingers: sorted out by colour
gc = np.full((SH, SW), cv2.GC_BGD, np.uint8); gc[inside > 0] = cv2.GC_PR_FGD; gc[(inside > 0) & (lum_ < 88)] = cv2.GC_PR_BGD
gc[cv2.erode(((inside > 0) & (lum_ > 128)).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0] = cv2.GC_FGD
x0, y0, w0, h0 = bbox(inside, 20); sub = gc[y0:y0 + h0, x0:x0 + w0].copy()
cv2.grabCut(v8[y0:y0 + h0, x0:x0 + w0].copy(), sub, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
inside = np.zeros((SH, SW), np.float32); inside[y0:y0 + h0, x0:x0 + w0] = (sub == 1) | (sub == 3)
inside = cv2.morphologyEx(inside, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
n, lab, s, _ = cv2.connectedComponentsWithStats(inside.astype(np.uint8))
for i in range(1, n):
    if s[i, 4] < 400: inside[lab == i] = 0
n, lab, s, _ = cv2.connectedComponentsWithStats((1 - inside).astype(np.uint8))
for i in range(1, n):
    if s[i, 4] < 260: inside[lab == i] = 1
hand = np.clip(cv2.GaussianBlur(inside, (0, 0), .9) * 1.25 - .2, 0, 1) * body
np.save(W + "hand_mask.npy", hand.astype(np.float32))
order = []
b = bbox(tail_a); order.append(("tail", b, tail_a, bas))
bm = hand * palm; order.append(("palm", bbox(bm), bm, art))
for i, f in enumerate(fing): m = hand * f; order.append((f"f{i}", bbox(m), m, art))
order.append(("hang", bbox(hang_a), hang_a, art))
for i, q in enumerate(CARDS):
    m = poly(q, .8); bx = bbox(m); order += [(f"c{i}", bx, m, art), (f"b{i}", bx, m, back)]
glow = ramp(bas.max(-1), 110, 200)
eye_m = glow * poly([(296, 505), (360, 505), (360, 542), (296, 542)], 2); grin_m = glow * poly([(348, 455), (472, 455), (472, 588), (348, 588)], 2)
order += [("eye", bbox(eye_m, 6), eye_m, bas), ("grin", bbox(grin_m, 6), grin_m, bas)]
for nm, bx, m, col in sorted(order, key=lambda o: -o[1][3]): spots[nm] = (bx, put(nm, bx, col, m))
hh = cur[1] + cur[2]; hh += hh % 2
Image.fromarray(np.clip(atlas[:hh] + .5, 0, 255).astype(np.uint8), "RGBA").save(ROOT + f"fx1/motley{V}-s.webp", "WEBP", quality=94, alpha_quality=100, method=6, exact=True)

# field map: the tail's own line (direction, how far along, how much it swings), then flat patches for the two glows
tb = spots["tail"][0]; mw, mh = max(16, tb[2] // 8), tb[3] // 8
M = np.zeros((mh + 14, max(mw * 2, 60), 3), np.uint8); M[..., 0] = 127
rows = []; last = None
for y in range(tb[1], tb[1] + tb[3]):
    xs = np.where(tail_a[y] > .3)[0]; last = xs.mean() if len(xs) else last; rows.append(last if last is not None else tb[0])
mid = cv2.GaussianBlur(np.array(rows, np.float32)[None], (0, 0), 30)[0]; dx = np.gradient(mid); ln = np.hypot(dx, 1); s_ = np.cumsum(ln); S = float(s_[-1])
for j in range(mh):
    i = min(len(mid) - 1, j * 8 + 4); w = ramp(s_[i], .10 * S, .98 * S) ** 1.15
    M[j, :mw] = [127 + 127 * dx[i] / ln[i], 127 + 127 / ln[i], 255 * w]; M[j, mw:2 * mw] = [255 * s_[i] / S, 255, 255 * w]
M[mh + 1:mh + 13, :28] = [127, 0, 0]; M[mh + 1:mh + 13, 28:56] = [73, 255, 0]
Image.fromarray(M).save(ROOT + f"fx1/motley{V}-m.webp", "WEBP", lossless=True, method=6)
yr = 1 - ramp(np.mgrid[0:1350:8, 0:2400:8][0].astype(np.float32), 780, 1345)
Image.fromarray(np.dstack([np.full_like(yr, 128), 128 + 127 * yr, np.full_like(yr, 128)]).astype(np.uint8)).save(ROOT + f"fx1/motley{V}-y.webp", "WEBP", lossless=True, method=6)
g = bbox(A, 8); g[0] -= g[0] % 2; g[1] -= g[1] % 2; g[2] += g[2] % 2; g[3] = SH - g[1]
fig = np.dstack([C[..., ::-1], A * 255]); fig = np.clip(fig + .5, 0, 255).astype(np.uint8)
gi = Image.fromarray(fig[g[1]:g[1] + g[3], g[0]:g[0] + g[2]], "RGBA")
gi.save(ROOT + f"fx1/motley{V}-g.webp", "WEBP", quality=93, alpha_quality=100, method=6, exact=True)
gi.save(ROOT + "fx1/r1/motley-g.webp", "WEBP", quality=93, alpha_quality=100, method=6, exact=True)

d = lambda n: spots[n][0]
a = lambda n: spots[n][1]
L = [{"t": "f", "d": d("tail"), "S": round(S, 1), "A": 46, "A2": 7, "k": .0032, "w": 1.45, "FL": 0, "G": [0, 0, 0], "gp": [400, 4], "lw": [0, 1], "a": a("tail"), "m": [0, 0, mw * 2, mh]},
     {"t": "p", "d": d("palm"), "jo": [HAND], "pd": 30, "a": a("palm")}]
for i, (q, j, (T, ph), at) in enumerate(FINGERS): L.append({"t": "p", "d": d(f"f{i}"), "jo": [HAND, P(j) + [.03, T, ph, 0, [5.6, at, 2.3, -.085]]], "pd": 34, "a": a(f"f{i}")})
L.append({"t": "p", "d": d("hang"), "jo": [P((994, 232)) + [.035, 5.3, 1.1, 0]], "pd": 40, "a": a("hang")})
gx, gy = P((480, 880)); L.append({"t": "w", "d": [gx - 280, gy - 470, 560, 560], "at": [gx, gy], "h": 470, "x": 90, "R": 13, "sp": 330, "al": .8, "c": [160, 92, 255]})
for i, q in enumerate(CARDS):
    cx, cy = st((np.mean([min(p[0] for p in q), max(p[0] for p in q)]), np.mean([min(p[1] for p in q), max(p[1] for p in q)])))
    L.append({"t": "p", "d": d(f"c{i}"), "b": [7, 20], "r": .1, "T": 3.6, "ph": round(.9 * i, 1), "g": .45, "pd": 110, "fp": [round(cx, 1), round(cy, 1), TILT[i], 5.6, round(.13 * i, 2), 1.9, 46], "a": a(f"c{i}"), "a2": a(f"b{i}")})
gl_ = {"t": "f", "S": 200., "gp": [260, 2.8], "lw": [0, .01], "m": [0, mh + 1, 56, 12]}
L += [dict(gl_, d=d("eye"), st=2, G=[.5, .55, 0], a=a("eye")), dict(gl_, d=d("grin"), G=[.35, .4, 0], a=a("grin"))]
entry = {"base": True, "s": [1024, hh], "m": [M.shape[1], M.shape[0]], "L": L, "g": g, "br": [4.32, .44], "v": V}
p = ROOT + "js/glass/live.js"; ls = open(p).read().split("\n"); s7 = ls[7]; i = s7.index("var DATA = ") + 11
D, e = json.JSONDecoder().raw_decode(s7[i:]); D["motley"] = entry; ls[7] = s7[:i] + json.dumps(D, separators=(",", ":")) + s7[i + e:]; open(p, "w").write("\n".join(ls))

# click faces: pink, redder, then the angry one
q = 404; nm = rd(ART)[300:300 + q, 183:183 + q]; nm = cv2.resize(nm, (384, 384), interpolation=cv2.INTER_AREA); ang = cv2.resize(rd(W + "face.png"), (384, 384), interpolation=cv2.INTER_AREA)
yy, xx = np.mgrid[0:384, 0:384]; el = np.hypot((xx - 208) / 168., (yy - 218) / 100.); fa = 1 - ramp(el, .80, 1.0)
fa = fa * ramp(cv2.resize(cv2.imread(W + "m_full.png", 0)[600:600 + 2 * q, 366:366 + 2 * q].astype(np.float32) / 255, (384, 384), interpolation=cv2.INTER_AREA), .6, .98)
lum = nm.max(-1, keepdims=True); hot = ramp(lum, 60, 190)
f1 = nm * (1 - hot) + hot * lum * np.array([.72, .42, 1.0]); f2 = nm * (1 - hot) + hot * lum * np.array([.24, .20, 1.0])
for k, f in enumerate((f1, f2, ang), 1): Image.fromarray(np.clip(np.dstack([f[..., ::-1], fa * 255]) + .5, 0, 255).astype(np.uint8), "RGBA").save(ROOT + f"fx1/r1/motley-{k}.webp", "WEBP", quality=92, alpha_quality=100, method=6, exact=True)
rj = json.load(open(ROOT + "fx1/r1/react.json")); ids = [l["t"] for l in L]
rj["motley"].update(rect=[round(183 * K + OX), round(300 * K + OY), 384, 384], all=[ids.index("w")], hide=[len(L) - 2, len(L) - 1])
open(ROOT + "fx1/r1/react.json", "w").write(json.dumps(rj, separators=(",", ":")))

# still pictures (whole figure, nothing taken apart)
bk = np.asarray(Image.open(ROOT + "fx1/b12/motleyspw-2400.webp").convert("RGB")).astype(np.float32); FC = art[..., ::-1]; FA = np.maximum(afull, cards_m)
fin = Image.fromarray(np.clip(bk * (1 - FA[..., None]) + FC * FA[..., None] + .5, 0, 255).astype(np.uint8)); pm = np.dstack([FC * FA[..., None], FA]); os.makedirs(ROOT + "lh16/" + FIG, exist_ok=True)
for w in (960, 1600, 2400):
    h = w * 9 // 16; fin.resize((w, h), 3).save(ROOT + f"assets/img/hunters/motleyspw-{w}.webp", "WEBP", quality=90, method=4)
    z = pm if w == 2400 else cv2.resize(pm, (w, h), interpolation=cv2.INTER_AREA); za = np.clip(z[..., 3:], 0, 1)
    Image.fromarray(np.dstack([z[..., :3] / np.maximum(za, 1e-3) + .5, za * 255 + .5]).clip(0, 255).astype(np.uint8), "RGBA").save(ROOT + f"lh16/{FIG}/motleyspw-{w}.webp", "WEBP", quality=90, alpha_quality=100, method=4)
a8 = cv2.resize(cv2.erode(FA, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))), (800, 450), interpolation=cv2.INTER_AREA)
Image.fromarray(np.dstack([np.full((450, 800, 3), 255), a8 * 255 + .5]).clip(0, 255).astype(np.uint8), "RGBA").save(ROOT + "lh13/h/motley.webp", "WEBP", quality=90, alpha_quality=100, method=4)
fin.save(W + "still.png")
# proof: figure and pieces put back where they sit
cv = np.zeros((SH, SW, 3), np.float32) + np.array([205, 200, 180], np.float32); cv = cv * (1 - A[..., None]) + C[..., ::-1] * A[..., None]
for nm_ in ["tail", "palm", "f0", "f1", "f2", "f3", "hang", "c0", "b1", "c2", "b3"]:
    (x, y, w, h), (ax, ay, _, _) = spots[nm_]; t = atlas[ay:ay + h, ax:ax + w]; al = t[..., 3:] / 255; cv[y:y + h, x:x + w] = cv[y:y + h, x:x + w] * (1 - al) + t[..., :3] * al
Image.fromarray(cv.astype(np.uint8)).save(W + "proof.png"); Image.fromarray(np.clip(atlas[:hh], 0, 255).astype(np.uint8), "RGBA").save(W + "atlas.png")
print("figure", g, "atlas", hh, "tail", tb, round(S), "layers", len(L))
