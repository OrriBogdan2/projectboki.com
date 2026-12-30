"""Vex's click reaction for the stage picture: the angry face in three steps, her orange turned red, the red backdrop without the ground pad.
    python3 tools/glass-site/vex-press.py WORK/fig_rgba.png HEAD.png ANGRY.png
HEAD/ANGRY: the same 1024 px crop around her head, calm and angry. Run after vex-picture.py and vex-live.py."""
import json, os, sys
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
EYES, SCALE, CROP = (1525, 250), .565, (875, 0, 760)  # as in vex-picture.py; the crop is taken from the picture already turned upright around her eyes
SRC_EYES = (1255, 368)
fig = np.asarray(Image.open(sys.argv[1]).convert("RGBA")).astype(np.float32)
calm, angry = (cv2.imread(p)[..., ::-1].copy() for p in sys.argv[2:4])
live = open(os.path.join(ROOT, "js", "glass", "live.js")).read().split("\n")[7]
gx, gy, gw, gh = json.JSONDecoder().raw_decode(live[live.index("var DATA = ") + 11:])[0]["vex"]["g"]
r1 = os.path.join(ROOT, "fx1", "r1")

# the face, morphed (not faded) from calm to angry
flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
ga, gb = (cv2.cvtColor(i, cv2.COLOR_RGB2GRAY) for i in (calm, angry))
ab, ba = flow.calc(ga, gb, None), flow.calc(gb, ga, None)
Y, X = np.mgrid[0:1024, 0:1024].astype(np.float32)
k = CROP[2] / 1024 * SCALE  # stage px per crop px
ox, oy = EYES[0] + (CROP[0] - SRC_EYES[0]) * SCALE, EYES[1] + (CROP[1] - SRC_EYES[1]) * SCALE
side = 384
rx, ry = int(ox + 505 * k - side / 2), max(0, int(oy + 520 * k - side / 2))
M = np.array([[k, 0, ox - rx], [0, k, oy - ry]], np.float32)
oval = np.clip((1 - np.hypot((X - 505) / 175, (Y - 520) / 215)) / .16, 0, 1)
oval = oval * oval * (3 - 2 * oval)
clear = fig[ry:ry + side, rx:rx + side, 3] / 255
for n, t in enumerate((.4, .75, 1.0), 1):
    a = cv2.remap(calm, X - ab[..., 0] * t, Y - ab[..., 1] * t, cv2.INTER_CUBIC).astype(np.float32)
    b = cv2.remap(angry, X - ba[..., 0] * (1 - t), Y - ba[..., 1] * (1 - t), cv2.INTER_CUBIC).astype(np.float32)
    w = t * t * (3 - 2 * t)
    c = cv2.warpAffine(np.dstack([a * (1 - w) + b * w, oval * 255]), M, (side, side), flags=cv2.INTER_AREA, borderValue=0)
    c[..., 3] *= clear
    Image.fromarray(np.clip(c + .5, 0, 255).astype(np.uint8), "RGBA").save(os.path.join(r1, f"vex-{n}.webp"), "WEBP", quality=92, alpha_quality=100, method=6)

# everything that burns orange on her burns red; skin (less saturated), the coin and her face stay
c = fig[gy:gy + gh, gx:gx + gw]
hsv = cv2.cvtColor(np.clip(c[..., :3], 0, 255).astype(np.float32) / 255, cv2.COLOR_RGB2HSV)
step = lambda v, lo, hi: (lambda q: q * q * (3 - 2 * q))(np.clip((v - lo) / (hi - lo), 0, 1))
yy, xx = np.mgrid[0:gh, 0:gw]; xx = xx + gx; yy = yy + gy
hair = (yy < oy + 780 * k) & (np.abs(xx - (ox + 505 * k)) > 190 * k)  # beside the neck there is only hair, also where it is pale
w = np.where(hair, step(hsv[..., 1], .24, .42), step(hsv[..., 1], .50, .66)) * step(hsv[..., 2], .20, .36) * (1 - step(hsv[..., 0], 38, 46))
face = np.clip((1 - np.hypot((xx - (ox + 505 * k)) / (150 * k), (yy - (oy + 520 * k)) / (200 * k))) / .1, 0, 1)
coin = np.clip((1 - np.hypot(xx - (ox + 640 * k), yy - (oy + 968 * k)) / (62 * k)) / .1, 0, 1)
w = cv2.GaussianBlur((w * (1 - face) * (1 - coin)).astype(np.float32), (0, 0), .8)
h2 = hsv.copy(); h2[..., 0] = (hsv[..., 0] * .35 + 350) % 360; h2[..., 1] = np.clip(hsv[..., 1] * 1.08, 0, 1)
red = cv2.cvtColor(h2, cv2.COLOR_HSV2RGB) * 255
out = np.dstack([c[..., :3] * (1 - w[..., None]) + red * w[..., None], c[..., 3]])
Image.fromarray(np.clip(out + .5, 0, 255).astype(np.uint8), "RGBA").save(os.path.join(r1, "vex-g.webp"), "WEBP", quality=92, alpha_quality=100, method=6)

# the red backdrop: the pale ground pad goes, as in the blue one
back = np.asarray(Image.open(os.path.join(r1, "vexspw-2400.webp")).convert("RGB")).astype(np.float32)
pad = ((back.sum(2) / 3 > 30) & (np.arange(1350)[:, None] > 1118) & (np.arange(2400)[None] > 1100) & (np.arange(2400)[None] < 2150)).astype(np.uint8)
pad = cv2.dilate(pad, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
back = np.where(pad[..., None] > 0, np.median(back[1130:1350, 700:1100].reshape(-1, 3), 0), back)
im = Image.fromarray(np.clip(back + .5, 0, 255).astype(np.uint8))
for ww in (960, 1600, 2400):
    im.resize((ww, ww * 9 // 16), Image.LANCZOS).save(os.path.join(r1, f"vexspw-{ww}.webp"), "WEBP", quality=90, method=4)

p = os.path.join(r1, "react.json")
rows = [l for l in open(p).read().split("\n") if not l.startswith('"vex":')]
entry = {"fig": 0, "S": [0, 0, .01, 0], "S2": [.01, 0, .9, 1.0], "V": [.3, .5, .3, .5], "N": [0] * 16, "X": [0, 0, 0, 0], "H": [.985, 1.05, 1.05, .5], "L": [1.07, .94, .9], "all": [0, 1, 2, 3, 4, 5, 6, 8], "rect": [rx, ry, side, side], "light": "#ff1a24"}
rows.insert(1, '"vex":' + json.dumps(entry, separators=(",", ":")) + ",")
open(p, "w").write("\n".join(rows)); json.loads("\n".join(rows))
print("face", rx, ry, "red px", int(w.sum()))
