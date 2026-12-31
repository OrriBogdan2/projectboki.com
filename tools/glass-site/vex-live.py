"""Vex's living part for the stage picture (owner 12-30, bigger and upright): breathing, hair lag, ember glow, warm light, muzzle smoke and sparks.
Run after vex-picture.py:  python3 tools/glass-site/vex-live.py WORK/fig_rgba.png  (the 2400x1350 figure on the stage, written by vex-picture.py).
Writes fx1/vex14-g.webp (the figure, drawn live), vex14-y.webp (breathing depth: G = body, B = hair that lags), vex14-s.webp (her outline, keeps warm light on her)
and replaces the "vex" entry of DATA in js/glass/live.js. The gun will be replaced: MUZZLE is the one line to move."""
import colorsys, json, os, sys
import numpy as np
from PIL import Image
import cv2

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MUZZLE = [1093, 1231]      # where the barrels end on the 2400x1350 stage: smoke, sparks and the barrel glow ride on this point
HAIR_TIPS = [[1667, 229], [1410, 419], [1638, 464]]   # where the lit hair ends are
CORE = [1623, 566]         # the glowing disc on her chest
V = "14"

fig = np.asarray(Image.open(sys.argv[1]).convert("RGBA"))
A = fig[..., 3]
ys, xs = np.where(A > 4)
gx, gy = int(max(0, xs.min() - 16) // 2 * 2), int(max(0, ys.min() - 16) // 2 * 2)
gw, gh = int(min(2400, xs.max() + 17) - gx), int(min(1350, ys.max() + 17) - gy)
gw += gw % 2; gh += gh % 2
crop = fig[gy:gy + gh, gx:gx + gw]
Image.fromarray(crop, "RGBA").save(os.path.join(ROOT, "fx1", f"vex{V}-g.webp"), "WEBP", lossless=True, quality=100, method=4)

# breathing depth map over the whole stage at 1/8: G weight 1 on the body down to the hips, 0 at the floor; B the hair that follows the breath late
Y, X = np.mgrid[0:1350:8, 0:2400:8]
ramp = np.clip((1330 - Y) / (1330 - 800.0), 0, 1); ramp = ramp * ramp * (3 - 2 * ramp)
hsv = cv2.cvtColor(crop[..., :3], cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
H, S, Vv = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
hair = ((H > 8) & (H < 40) & (S > .30) & (Vv > .62)).astype(np.float32)
yy, xx = np.mgrid[0:gh, 0:gw]
hair[(np.hypot(xx + gx - CORE[0], yy + gy - CORE[1]) < 110)] = 0       # not the chest disc
hair[yy + gy > 760] = 0
hair = cv2.morphologyEx(hair, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
hair_full = np.zeros((1350, 2400), np.float32); hair_full[gy:gy + gh, gx:gx + gw] = hair
hair_s = cv2.GaussianBlur(cv2.resize(hair_full, (300, 169), interpolation=cv2.INTER_AREA), (0, 0), 1.2)
hair_s = np.clip(hair_s * 2.2, 0, 1)
body = ramp.astype(np.float32)
ymap = np.zeros((169, 300, 3), np.float32)
ymap[..., 1] = body
ymap[..., 2] = hair_s
Image.fromarray(np.clip(ymap * 127 + 128 + .5, 0, 255).astype(np.uint8)).save(os.path.join(ROOT, "fx1", f"vex{V}-y.webp"), "WEBP", lossless=True, method=4)
np.save(os.path.join(os.path.dirname(sys.argv[1]), "hair_stage.npy"), hair_full)

# her outline at half size: the warm light is laid on her only (the pale halo of the stage stays dark)
sil = cv2.resize(crop[..., 3], (gw // 2, gh // 2), interpolation=cv2.INTER_AREA)
Image.fromarray(np.dstack([np.full(sil.shape + (3,), 255, np.uint8), sil]), "RGBA").save(os.path.join(ROOT, "fx1", f"vex{V}-s.webp"), "WEBP", lossless=True, method=4)
mask = [0, 0, gw // 2, gh // 2]
box = [gx, gy, gw, gh]

mx, my = MUZZLE
L = [
    # warm light from the stage on her: the gun arm side and the far shoulder (like the page's old Vex)
    {"t": "g", "d": box, "at": [1123, 731], "R": 330, "q": 1.2, "al": 0.30, "c": [255, 118, 28], "ph": 0.0, "fk": 1.4, "a": mask},
    {"t": "g", "d": box, "at": [1815, 782], "R": 300, "q": 1.4, "al": 0.26, "c": [255, 126, 36], "ph": 1.7, "fk": 1.4, "a": mask},
    # the disc on her chest
    {"t": "g", "d": [CORE[0] - 120, CORE[1] - 120, 240, 240], "at": CORE, "R": 105, "q": 1.0, "al": 0.55, "c": [255, 140, 40], "ph": 0.5, "fk": 1.6},
    # the barrels' own heat
    {"t": "g", "d": [mx - 200, my - 170, 400, 340], "at": [mx, my], "R": 150, "q": 0.9, "al": 0.45, "c": [255, 150, 55], "ph": 1.1, "fk": 1.8},
    {"t": "s", "P": 5.0, "d": [mx - 150, my - 160, 300, 190], "o": [mx, my - 4], "c": [172, 170, 184], "al": 0.42},
    {"t": "w", "d": [mx - 210, my - 240, 420, 300], "at": [mx, my - 6], "h": 230, "x": 60, "R": 5, "sp": 220, "al": 0.85, "c": [255, 140, 52]},
]
for hx, hy in HAIR_TIPS:
    L.insert(4, {"t": "g", "d": [hx - 110, hy - 110, 220, 220], "at": [hx, hy], "R": 70, "q": 1.0, "al": 0.38, "c": [255, 150, 60], "ph": hx * .01, "fk": 1.6})
entry = {"base": True, "s": [gw // 2, gh // 2], "L": L, "g": box, "br": [4.36, 0.62], "v": V}

p = os.path.join(ROOT, "js", "glass", "live.js")
lines = open(p).read().split("\n")
s = lines[7]
i = s.index("var DATA = ") + len("var DATA = ")
d, e = json.JSONDecoder().raw_decode(s[i:])
d["vex"] = entry
lines[7] = s[:i] + json.dumps(d, separators=(",", ":")) + s[i + e:]
open(p, "w").write("\n".join(lines))
print("g", box, "hair px", int(hair.sum()), "muzzle", MUZZLE)
