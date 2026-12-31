#!/usr/bin/env python3
"""Vex's stage picture from her Glass-style painting (owner 12-31 "yes to vex").
    vex-glass.py PAINTING.png GUIDE.png MASK.png OUT_DIR
GUIDE = the old stage figure in the same 1024x1536 frame (stage x 920..1920, 150 px down): the painting is lined up on it, so her eyes,
chest disc and barrels stay where the glow, smoke and click face expect them. PAINTING has a flat cream background (the colour of the stage light: no dark crumbs round the hair). MASK = her cut-out. Then run vex-live.py and vex-press.py."""
import os, sys
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")) + "/"
FIG = "h17"
art, guide = (cv2.imread(p).astype(np.float32) for p in sys.argv[1:3])
al = cv2.imread(sys.argv[3], 0).astype(np.float32) / 255
out = sys.argv[4]
g = lambda i: cv2.GaussianBlur(cv2.cvtColor(i.astype(np.uint8), cv2.COLOR_BGR2GRAY), (0, 0), 2)
bg = np.median(np.concatenate([art[:200, :200].reshape(-1, 3), art[:200, -200:].reshape(-1, 3)]), 0)
al = np.clip((al - .06) / .88, 0, 1)
col = np.where(al[..., None] > .98, art, np.clip((art - (1 - al[..., None]) * bg) / np.maximum(al[..., None], .3), 0, 255))
slate = np.array([48, 32, 30], np.float32)  # the guide's own backdrop: lined up like with like
m = np.eye(2, 3, dtype=np.float32)
cc, m = cv2.findTransformECC(g(guide), g(col * al[..., None] + slate * (1 - al[..., None])), m, cv2.MOTION_AFFINE, (3, 200, 1e-6), None, 5)
k = 1.024  # painting px per stage px
S = np.array([[k, 0, -920 * k], [0, k, 150 * k], [0, 0, 1]])
M = (np.vstack([m, [0, 0, 1]]) @ S)[:2]
p = cv2.warpAffine(np.dstack([col * al[..., None], al]), M, (2400, 1350), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP)
A = np.clip(p[..., 3], 0, 1); A[A < .03] = 0
n, lab, st, _ = cv2.connectedComponentsWithStats((A > 0).astype(np.uint8))
for i in range(1, n):
    if st[i, 4] < 900: A[lab == i] = 0
C = np.clip(np.where(A[..., None] > 1e-3, p[..., :3] / np.maximum(A[..., None], 1e-3), 0), 0, 255)[..., ::-1]
rgba = Image.fromarray(np.dstack([C + .5, A * 255 + .5]).clip(0, 255).astype(np.uint8), "RGBA")
rgba.save(out + "/fig_rgba.png")
flat = Image.new("RGBA", rgba.size, (30, 32, 48, 255)); flat.alpha_composite(rgba)
flat.crop((1310, 42, 1739, 471)).convert("RGB").resize((1024, 1024), 3).save(out + "/head.png")
back = np.asarray(Image.open(ROOT + "fx1/b12/vexspw-2400.webp").convert("RGB")).astype(np.float32)
Ap = np.clip(A * 1.6, 0, 1)[..., None]
fin = Image.fromarray(np.clip(back * (1 - Ap) + C * Ap + .5, 0, 255).astype(np.uint8))
os.makedirs(ROOT + "lh16/" + FIG, exist_ok=True)
pm = np.dstack([C * A[..., None], A])
for w in (960, 1600, 2400):
    h = w * 9 // 16
    fin.resize((w, h), 3).save(ROOT + f"assets/img/hunters/vexspw-{w}.webp", "WEBP", quality=90, method=4)
    q = pm if w == 2400 else cv2.resize(pm, (w, h), interpolation=cv2.INTER_AREA)
    a = np.clip(q[..., 3:], 0, 1)
    Image.fromarray(np.dstack([q[..., :3] / np.maximum(a, 1e-3) + .5, a * 255 + .5]).clip(0, 255).astype(np.uint8), "RGBA").save(
        ROOT + f"lh16/{FIG}/vexspw-{w}.webp", "WEBP", quality=90, alpha_quality=100, method=4)
a8 = cv2.resize(cv2.erode(A, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))), (800, 450), interpolation=cv2.INTER_AREA)
Image.fromarray(np.dstack([np.full((450, 800, 3), 255), a8 * 255 + .5]).clip(0, 255).astype(np.uint8), "RGBA").save(ROOT + "lh13/h/vex.webp", "WEBP", quality=90, alpha_quality=100, method=4)
# roster tile: same place of the head as before
slate = Image.new("RGBA", rgba.size, (64, 75, 92, 255)); slate.alpha_composite(rgba)
slate.crop((1310, 42, 1739, 471)).convert("RGB").save(out + "/tile_test.png")
ys, xs = np.where(A > .5); print("fit", round(cc, 4), m.round(3).tolist(), "bbox", xs.min(), xs.max(), ys.min(), ys.max())
