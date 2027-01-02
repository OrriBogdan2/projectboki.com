"""fx1/<art>16-a.webp: the small pieces that drift round each of the six new Hunters at rest. Upper half = resting colours, lower half = the same
pieces in their second colours (js/glass/live.js blends the two). Cut from their own click sheets (fx1/r1/<art>-e.webp); Zitch's leather scraps and
Shigure's fur were painted for this (cut/scraps.webp, cut/fur.webp)."""
import json
from lib import *
X = json.load(open(R + "tools/glass-site/press9/atlas.json")); O = {}
def own(n, ids): a = rd(R + f"fx1/r1/{n}-e.webp"); return [a[y:y + h, x:x + w] for x, y, w, h in (X[n]["s"][i] for i in ids)]
def out(n, sp, A_, B_, W=768, top=None):
    a, z, pos = pack(sp, W, top); a = bleed(a); sv(np.concatenate([A_(a), B_(a)]), R + f"fx1/{n}16-a.webp", 88); O[n] = {"z": [z[0], z[1] * 2], "s": pos}
def fit(sp, w): return [sc(q, min(1, w / max(q.shape[:2]))) for q in sp]
same = lambda a: a
cut = R + "tools/glass-site/press10/cut"
out("zitch", fit(rows(parts(rd(cut + "/scraps.webp"), 8)), 210), same, lambda a: grade(a, (20, 4, 30), (176, 70, 170), (255, 214, 250), .62, 1.15), 1024)
t = sc(rd(R + "fx1/r1/maiko-e.webp")[:X["maiko"]["h"]], .5); O["h"] = t.shape[0]
out("maiko", fit(own("maiko", [1, 0, 2, 8, 9]), 150), lambda a: grade(a, (14, 0, 6), (120, 6, 26), (255, 150, 150), .55), lambda a: grade(a, (40, 0, 8), (236, 16, 44), (255, 214, 204), .5, 1.1), 768, t)
out("shigure", fit(rows(parts(rd(cut + "/fur.webp"), 8)), 210) + fit(own("shigure", [4, 5, 6, 7, 8]), 110), same, lambda a: grade(a, (16, 50, 92), (96, 196, 236), (240, 255, 255), .75), 1024)
out("rukia", fit(own("rukia", [6, 7, 8, 9, 12, 13, 14, 15]), 130), same, lambda a: grade(a, (54, 0, 4), (226, 62, 48), (255, 220, 190), .7), 640)
out("vera", fit(own("vera", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), 130) + fit(own("vera", [16, 15, 18]), 190), lambda a: grade(a, (120, 52, 66), (240, 168, 172), (255, 240, 226), .78, 1.5), same, 1024)
out("crow", fit(own("crow", [1, 3, 5, 7, 8]), 300), lambda a: grade(a, (4, 10, 14), (38, 84, 88), (190, 236, 226), .8, 1.25), lambda a: grade(a, (4, 14, 2), (84, 150, 20), (232, 255, 170), .6, 1.35), 1024)
# 01-02: Cinder's licks of fire, Meeko's petals, Neve's ice. The click's own sheet (fx1/r1/ID-e.webp) is the same pieces, larger, in the second colours
def own2(n, f, w, W2, gr):
    q = fit(rows(parts(rd(cut + f), 8)), w); out(n, q, same, gr, 1024); big = fit(rows(parts(rd(cut + f), 8)), W2); a, z, pos = pack(big, 1024); sv(bleed(gr(a)), R + f"fx1/r1/{n}-e.webp", 90); X[n] = {"z": z, "s": pos}
own2("cinder", "/embers.webp", 170, 230, lambda a: grade(a, (6, 20, 90), (40, 140, 255), (235, 250, 255), .8, 1.1))
own2("pip", "/petals.webp", 150, 210, lambda a: grade(a, (40, 50, 130), (150, 170, 250), (245, 250, 255), .8, 1.1))
own2("claire", "/crystals.webp", 150, 210, lambda a: grade(a, (0, 70, 80), (60, 220, 180), (240, 255, 250), .8, 1.1))
sv(bleed(grade(pack(fit(rows(parts(rd(cut + "/scraps.webp"), 8)), 210), 1024)[0], (20, 4, 30), (176, 70, 170), (255, 214, 250), .62, 1.15)), R + "fx1/r1/zitch-e.webp", 90); X["zitch"] = {"z": O["zitch"]["z"], "s": O["zitch"]["s"]}
json.dump(X, open(R + "tools/glass-site/press9/atlas.json", "w"))
json.dump(O, open(R + "tools/glass-site/press10/amb.json", "w")); [print(k, v) for k, v in O.items()]
