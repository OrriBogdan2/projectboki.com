#!/usr/bin/env python3
"""Vex's website picture from ONE flat-background picture of her (1792x2400, figure on plain grey): swap the gun arm by
re-running this with the new picture path. Writes the stage pictures, the baked figure and the cut-out into the site worktree.
    /home/boki/venv-img/bin/python build_vex.py PICTURE.png [--scale 0.53] [--out /mnt/HC_Volume_107406663/wt-site-vex]
Figure: keyed from the flat background (colours un-mixed at the edge), placed so the eyes sit where the other Hunters' faces sit,
legs run off the bottom of the stage (no feet). Backdrop = the clean stage (fx1/b12, no figure)."""
import numpy as np, cv2, os, sys, argparse, warnings
from PIL import Image
warnings.filterwarnings("ignore")
ap = argparse.ArgumentParser(); ap.add_argument("pic"); ap.add_argument("--scale", type=float, default=0.53)
ap.add_argument("--out", default="/mnt/HC_Volume_107406663/wt-site-vex"); ap.add_argument("--fig", default="h15")
ap.add_argument("--eyes", default="890,342", help="eye midpoint in the picture (px)"); ap.add_argument("--to", default="1500,262", help="where it goes on the 2400x1350 stage")
ap.add_argument("--rot", type=float, default=0, help="degrees clockwise around the eyes"); ap.add_argument("--fade", default="1349,1350", help="stage y where the legs go from solid to clear")
ap.add_argument("--face", default="470,0,1270,800", help="square around the head in the picture, for the roster face tile")
ap.add_argument("--work", default="/home/boki/gens/site-vex-1229-work"); a = ap.parse_args()
R, W = a.out + "/", a.work + "/"
S = a.scale; FX, FY = map(float, a.eyes.split(",")); TX, TY = map(float, a.to.split(",")); F0, F1 = map(float, a.fade.split(","))
im = cv2.imread(a.pic).astype(np.float32); h, w = im.shape[:2]
bg = np.median(np.concatenate([im[:12].reshape(-1, 3), im[-12:].reshape(-1, 3), im[:, :12].reshape(-1, 3), im[:, -12:].reshape(-1, 3)]), 0)
d0 = np.sqrt(((im - bg) ** 2).sum(2)); d = cv2.GaussianBlur(d0, (0, 0), 0.6)
isbg = (d < 12).astype(np.uint8)
n, lab, stb, _ = cv2.connectedComponentsWithStats(isbg, connectivity=4)
border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
GUN = (0, 860, 1060, 2400)  # x0, y0, x1, y1 in the picture: pale shine on the barrels is the background's grey, but it is metal, never a hole
big = {i for i in range(1, n) if stb[i, cv2.CC_STAT_AREA] >= 3 and not (GUN[0] < stb[i, 0] and stb[i, 0] + stb[i, 2] < GUN[2] and stb[i, 1] > GUN[1])}  # enclosed pockets of background (between hair strands, chain links) are background too
bgm = np.isin(lab, list(border | big)); fig = (~bgm).astype(np.uint8)
# a light ringing halo just outside dark edges (brighter than the background) is not part of the figure
lightpos = ((im >= bg - 3).all(axis=2)) & (d < 45)
fig[lightpos & (cv2.dilate(bgm.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))) > 0)] = 0
n, lab2, st, _ = cv2.connectedComponentsWithStats(fig, connectivity=8)
keep = np.zeros_like(fig)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] > 400: keep[lab2 == i] = 1
fig = cv2.morphologyEx(keep, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
dist_in = cv2.distanceTransform(fig, cv2.DIST_L2, 3)
ramp = np.clip((cv2.GaussianBlur(d0, (0, 0), 0.5) - 6) / (46 - 6), 0, 1)  # edge pixels that are mostly background colour go clear: no pale outline round the hair
ring = cv2.dilate(fig, np.ones((3, 3), np.uint8)) > 0
al = np.clip(np.where(dist_in > 3, 1.0, np.where(ring, np.clip((ramp - 0.3) / 0.7, 0, 1), 0.0)), 0, 1).astype(np.float32)
core = cv2.erode((al > 0.98).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.uint8)
im8 = np.clip(im, 0, 255).astype(np.uint8)
inner = cv2.inpaint(im8, (1 - core) * 255, 6, cv2.INPAINT_TELEA).astype(np.float32)
near = cv2.distanceTransform(1 - core, cv2.DIST_L2, 3) <= 4.5
unmix = np.clip((im - (1 - al[..., None]) * bg) / np.maximum(al[..., None], 0.25), 0, 255)
col = np.where((al < 0.98)[..., None], np.where(near[..., None], inner, unmix), im)
# roster face tile (192 / 320): the head on the same slate as the other Hunters' tiles
x0, y0, x1, y1 = map(int, a.face.split(","))
tile = (col * al[..., None] + np.array([92, 75, 64], np.float32) * (1 - al[..., None]))[y0:y1, x0:x1, ::-1]
tile = Image.fromarray(np.clip(tile + .5, 0, 255).astype(np.uint8))
for ww in (192, 320): tile.resize((ww, ww), Image.LANCZOS).save(R + f"assets/img/hunters/vex-face-{ww}.webp", "WEBP", quality=90, method=6)
# place: x' = S*x + (TX - S*FX), same for y; legs dissolve by stage y
M = cv2.getRotationMatrix2D((FX, FY), -a.rot, S); M[:, 2] += (TX - FX, TY - FY)
pm = np.dstack([col * al[..., None], al])
out = cv2.warpAffine(pm, M, (2400, 1350), flags=cv2.INTER_AREA if S < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
A = np.clip(out[..., 3], 0, 1); A = np.where(A < 0.03, 0, A)
yy = np.arange(1350, dtype=np.float32)[:, None]; xx = np.arange(2400, dtype=np.float32)[None, :]; legs = np.clip((xx - 1380) / 90, 0, 1); legs = legs * legs * (3 - 2 * legs)  # only the legs dissolve, never the gun
A = A * (1 - legs * (1 - np.clip((F1 - yy) / (F1 - F0), 0, 1)))
C = np.clip(np.where(out[..., 3:4] > 1e-4, out[..., :3] / np.maximum(out[..., 3:4], 1e-4), 0), 0, 255)
cA = (A > 0.6).astype(np.float32)
num = cv2.GaussianBlur(C * cA[..., None], (0, 0), 2.5); den = cv2.GaussianBlur(cA, (0, 0), 2.5)[..., None]
C = np.where(((A < 0.6) & (den[..., 0] > 0.04))[..., None], num / np.maximum(den, 1e-3), C)
Crgb = C[..., ::-1]
back = np.asarray(Image.open(R + "fx1/b12/vexspw-2400.webp").convert("RGB")).astype(np.float32)
# the halftone ground pad was made for feet that stood on it; the legs now dissolve into the dark floor above it, so the pad goes (backdrop only, the stage pair too)
pad = ((back.sum(2) / 3 > 38) & (np.arange(1350)[:, None] > 1118) & (np.arange(2400)[None, :] > 1100) & (np.arange(2400)[None, :] < 2150)).astype(np.uint8)
if pad.any():
    pad = cv2.dilate(pad, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    floor = np.median(back[1130:1350, 700:1100].reshape(-1, 3), 0)
    back = np.where(pad[..., None] > 0, floor, back)
    bi = Image.fromarray(np.clip(back + .5, 0, 255).astype(np.uint8))
    for ww in (960, 1600, 2400): (bi if ww == 2400 else bi.resize((ww, ww * 9 // 16), Image.LANCZOS)).save(R + f"fx1/b12/vexspw-{ww}.webp", "WEBP", quality=90, method=4)
Ap = np.clip(A * 1.6, 0, 1)  # the painting under the figure has a slightly bolder edge: no backdrop colour shows through the soft figure above it
final = back * (1 - Ap[..., None]) + Crgb * Ap[..., None]
fin = Image.fromarray(np.clip(final + .5, 0, 255).astype(np.uint8))
np.save(W + "fig_alpha.npy", A); np.save(W + "fig_col.npy", Crgb.astype(np.float32))
for ww in (960, 1600, 2400):
    (fin if ww == 2400 else fin.resize((ww, ww * 9 // 16), Image.LANCZOS)).save(R + f"assets/img/hunters/vexspw-{ww}.webp", "WEBP", quality=90, method=4)
# cut-out (800x450 alpha), eroded a few px so the baked figure never carries a backdrop-coloured fringe
Ae = cv2.erode(A, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
a8 = cv2.resize(Ae, (800, 450), interpolation=cv2.INTER_AREA)
Image.fromarray(np.dstack([np.full((450, 800, 3), 255, np.uint8), (np.clip(a8, 0, 1) * 255 + .5).astype(np.uint8)]), "RGBA").save(R + "lh13/h/vex.webp", "WEBP", quality=90, alpha_quality=100, method=4)
os.makedirs(R + "lh16/" + a.fig, exist_ok=True)
pm2 = np.dstack([Crgb * A[..., None], A])
for ww in (960, 1600, 2400):
    p = pm2 if ww == 2400 else cv2.resize(pm2, (ww, ww * 9 // 16), interpolation=cv2.INTER_AREA)
    alp = np.clip(p[..., 3], 0, 1); c = np.where(alp[..., None] > 1e-4, p[..., :3] / np.maximum(alp[..., None], 1e-4), 0)
    Image.fromarray(np.dstack([np.clip(c + .5, 0, 255).astype(np.uint8), (alp * 255 + .5).astype(np.uint8)]), "RGBA").save(R + f"lh16/{a.fig}/vexspw-{ww}.webp", "WEBP", quality=90, alpha_quality=100, method=4)
ys, xs = np.where(A > .5); print("figure bbox", xs.min(), xs.max(), ys.min(), ys.max())
# review pictures
rgba = Image.fromarray(np.dstack([Crgb.astype(np.uint8), (A * 255 + .5).astype(np.uint8)]), "RGBA"); rgba.save(W + "fig_rgba.png")
fin.resize((1200, 675), Image.LANCZOS).save(W + "final_small.png")
