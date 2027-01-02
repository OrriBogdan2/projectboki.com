"""fx1/r1/<art>-e.webp for the sixteen released Hunters: the painted pieces of the one thing that happens when you click them (js/glass/live.js, FX).
Cut from the sheets in cut/ (painted for this; light is painted on black and its brightness becomes how solid it is)."""
import json, sys
from lib import *
CUT = R + "tools/glass-site/press10/cut/"; X = json.load(open(R + "tools/glass-site/press9/atlas.json")); P = R + "tools/glass-site/press10/mom.json"
O = json.load(open(P)) if os.path.exists(P) else {}; only = sys.argv[1:]
def own(n, ids): a = rd(R + f"fx1/r1/{n}-e.webp"); return [a[y:y + h, x:x + w] for x, y, w, h in (X[n]["s"][i] for i in ids)]
def cut(n, grow=8, least=300, gap=110): return rows(parts(rd(CUT + n + ".webp"), grow, least), gap)
def fit(sp, w): return [sc(q, min(1, w / max(q.shape[:2]))) for q in sp]
def box(a, t=8): ys, xs = np.where(a[..., 3] > t); return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def lay(sp): return [np.rot90(q, 1).copy() for q in sp]  # a thing that stands: laid on its side, its foot at the right end
def out(n, sp, W, q=88):
    a, z, pos = pack(sp, W); sv(bleed(a), R + f"fx1/r1/{n}-e.webp", q); O[n] = {"z": z, "s": pos}; print(n, z, len(pos), os.path.getsize(R + f"fx1/r1/{n}-e.webp") // 1024, "KB", [(p[2], p[3]) for p in pos])
def smoke(lo, mid, hi, k=.8): return [grade(q, lo, mid, hi, k) for q in fit(own("vera", [15, 16, 18]), 240)]
def light(q, a=1.0): # painted on a clear sheet with dark fringes: keep, just a little brighter
    q = q.copy(); q[..., :3] = np.clip(q[..., :3] * a, 0, 255); return q
def slices(a, n): w = a.shape[1] // n; return [box(a[:, i * w:(i + 1) * w]) for i in range(n)]
M = {
    "ryzz": lambda: out("ryzz", [sc(q, .9) for q in lay(slices(rd(CUT + "bolts.webp"), 3))], 1536),
    "hollis": lambda: out("hollis", [sc(box(rd(CUT + "swirl.webp")), .8)], 896),
    "vex": lambda: out("vex", [sc(box(glow(CUT + "muzzle.webp")[:, :1330], 20), .62)] + fit(cut("casings"), 150) + smoke((40, 22, 20), (150, 110, 100), (255, 226, 200), .7), 1024),
    "breaker": lambda: out("breaker", [sc(box(glow(CUT + "paw.webp"), 20), .66)] + fit(cut("rocks"), 250) + smoke((60, 54, 60), (160, 140, 130), (255, 236, 210), .6), 1024),
    "claire": lambda: out("claire-m", lay([sc(q, .95) for q in cut("ice", 6, 300, 200)]), 1024),
    "susu": lambda: out("susu", fit(cut("cupcakes", 5, 200, 200), 300), 1024),
    "kael": lambda: out("kael", [sc(box(glow(CUT + "slash.webp"), 14), .85)], 1536),
    "pip": lambda: out("pip-m", fit(cut("blossoms"), 150), 768),
    "tarek": lambda: out("tarek", fit(cut("stones", 5, 100), 230), 1024),
    "cinder": lambda: out("cinder-m", [sc(q, .8) for q in slices(glow(CUT + "plume.webp"), 3)], 1280),
    "gill": lambda: out("gill", fit(cut("tonic", 14, 60, 250), 400), 1024),
    "motley": lambda: out("motley", fit(cut("cards"), 280), 1024),
    "grimble": lambda: out("grimble", [sc(q, .95) for q in cut("dial", 5)], 1280),
    "lisette": lambda: out("lisette", [sc(q, .7) for q in cut("arrows", 5)], 1152),
    "sable": lambda: out("sable", lay([sc(q, .8) for q in cut("blades", 4)]), 1024),
}
for n in (only or M): M[n]()
json.dump(O, open(P, "w"))
