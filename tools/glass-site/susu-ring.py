"""Susu's living parts, cut from her finished still picture (owner 01-01 "the bottom hand for susu on website needs to be better in terms of holding the mochi ring").
    python3 tools/glass-site/susu-ring.py PICTURE.png      needs numpy, Pillow, opencv, scipy. PICTURE = her cut-out, 2400x1350, ring painted in
Writes the still figure lh16/h28, the stage pictures assets/img/hunters/sususpw-*, and what live.js draws: fx1/susu17-{g,k,t,s,m,y} and, for the click, fx1/r1/susu17-* (react.json "nm").
K is the ring as painted: every 20th of 720 even steps round its middle line: x, y, half width, and how far the stripes run ahead of an even twist (in stripe pairs; 14 pairs to a
turn). live.js ringprep has the same table and starts from exactly this pose, so the still turns into the living picture without a jump."""
import hashlib
import json
import os
import shutil
import sys

import cv2
import numpy as np
from PIL import Image
from scipy.interpolate import CubicSpline
from scipy.ndimage import map_coordinates

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
FX = os.path.join(ROOT, "fx1")
X0, Y0, W, H, UP = 1172, 80, 700, 1270, 8
LIVE = open(os.path.join(ROOT, "js", "glass", "live.js")).read()
K = np.array(json.loads(LIVE.split("var K = ", 1)[1].split(";", 1)[0]), float)
LIGHT = np.array([-.121, -.572, .811])                                   # the painting's light on the ring, as in the shader (uK 41, 42)
PINK, GOLD = np.array([.564, .329, .315]), np.array([.656, .495, .183])          # how dark each stripe is where no light falls on it (full light = 1)
M = 720


def poly(*p):
    m = np.zeros((H * UP, W * UP), np.uint8)
    cv2.fillPoly(m, [np.round(np.array(p, float) * UP).astype(np.int32)], 255, cv2.LINE_AA)
    return cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def fx(name):
    return Image.open(os.path.join(FX, name))


def save(a, name, **kw):
    Image.fromarray(np.clip(np.asarray(a, np.float32) + .5, 0, 255).astype(np.uint8)).save(os.path.join(FX, name), "WEBP", method=6, **kw)
    print(name, os.path.getsize(os.path.join(FX, name)))


src = Image.open(sys.argv[1]).convert("RGBA")
assert src.size == (2400, 1350)
new = np.asarray(src.crop((X0, Y0, X0 + W, Y0 + H)), np.float32)
g = np.asarray(fx("susu15-g.webp").convert("RGBA"), np.float32)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

# ---- the ring: middle line, normals, half widths, stripes
at = np.arange(len(K)) * M / len(K)
ring = CubicSpline(np.r_[at, M], np.vstack([K, K[:1]]), bc_type="periodic")(np.arange(M))
c, hw, phase = ring[:, :2], ring[:, 2], ring[:, 3] + 14 * np.arange(M) / M
tan = np.roll(c, -2, 0) - np.roll(c, 2, 0)
tan /= np.hypot(*tan.T)[:, None]
nor = np.stack([-tan[:, 1], tan[:, 0]], 1)


def ringmask(k):
    m = np.zeros((H * 4, W * 4), np.uint8)
    a, b = c + nor * hw[:, None] * k, c - nor * hw[:, None] * k
    for i in range(M):
        j = (i + 1) % M
        cv2.fillConvexPoly(m, np.round(np.array([a[i], a[j], b[j], b[i]]) * 4).astype(np.int32), 255)
    return cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


# ---- the stripes: two pairs from the front of the ring, the light taken out again (the shader puts it back on, for the way each piece faces)
TW, TH, REP = 1024, 256, 2
P0 = 3.25


def cut(p0, n):
    p = p0 + (np.arange(n) + .5) * REP / TW
    s = np.interp(p, np.r_[phase, phase[0] + 14], np.arange(M + 1.)) % M
    v = (((np.arange(TH) + .5) / TH - .5) / .47)[:, None]
    i = s.astype(int); f = (s - i)[:, None]
    at_ = lambda z: z[i % M] * (1 - f) + z[(i + 1) % M] * f
    C, N, w = at_(c), at_(nor), at_(hw[:, None])[:, 0]
    vc = np.clip(v, -.93, .93)
    e = 1 + .03 * np.cos(4 * np.pi * p[None] + np.where(v > 0, 0, .3))    # the strands' own outline, as in the shader
    q = C[None] + N[None] * (vc * e * w[None])[..., None]
    col = np.dstack([map_coordinates(new[..., k], [q[..., 1], q[..., 0]], order=3, mode="nearest") for k in range(3)])
    lam = np.clip(N[None, :, 0] * vc * LIGHT[0] + N[None, :, 1] * vc * LIGHT[1] + np.sqrt(1 - vc * vc) * LIGHT[2], .06, 1)
    pink = np.clip(((col[..., 0] - col[..., 1]) / np.maximum(col[..., 0], 1) - .36) / .18, 0, 1)[..., None]
    glint = np.clip(((col[..., 2] - col[..., 1]) / 255 - .03) / .09, 0, 1)[..., None]                    # a white glint on a pink stripe
    pink = np.maximum(pink * pink * (3 - 2 * pink), glint * glint * (3 - 2 * glint))
    dark = GOLD + (PINK - GOLD) * pink
    return col / (dark + (1 - dark) * lam[..., None])


lap = 150
strip = cut(P0, TW + lap)
f = np.linspace(0, 1, lap)[None, :, None]; f = f * f * (3 - 2 * f)
tile = strip[:, :TW].copy()
tile[:, :lap] = strip[:, :lap] * f + strip[:, TW:] * (1 - f)            # the end runs on into the start: no seam
tile[..., 2] = np.where(tile[..., 2] > tile[..., 1], np.minimum(tile[..., 2], tile[..., 1] + .32 * tile[..., 0]), tile[..., 2])   # pink stays pink in the shade
tile = np.roll(tile, round(P0 / REP * TW) % TW, 1)                     # column 0 = the start of a yellow stripe
save(tile * .8, "susu17-t.webp", quality=95)   # .8: her brightest stripes would not fit otherwise; the shader takes it back

# ---- her hands. Lower hand: four fingers come up in front of the ring and the thumb lies over it from above; the palm is behind it
fingers = [poly((638.5, 698), (638.5, 695.5), (641, 694), (646, 694.5), (652, 697), (658, 700.5), (664, 705), (669, 708.5), (672.5, 712), (675, 718), (672, 724), (667, 727), (660, 727.5), (654, 723.5), (649, 718.5), (643, 711.5), (639.5, 704)),
           poly((618.5, 708), (619.5, 704.5), (623, 703.3), (627, 704), (632, 706), (639, 711.5), (646, 717.5), (652, 722.5), (656, 727.5), (656.5, 733), (653, 738.5), (647, 740), (641, 738), (634, 732), (627, 724), (621, 715)),
           poly((598.5, 717), (600, 713), (603, 712), (607, 713), (612, 716.5), (619, 723), (627, 730.5), (633, 737), (635, 743), (631.5, 749.5), (625, 751), (618, 748), (611, 740), (604, 730), (600, 722)),
           poly((584.5, 725.5), (586, 722.5), (588.5, 722), (592.5, 723.5), (598, 728.5), (605, 736.5), (611, 743.5), (613, 749), (610.5, 754), (606, 755.5), (600, 752), (594, 744.5), (588, 735))]
web = poly((654, 724), (663, 727), (661, 732), (657, 738), (648, 742), (643, 748), (635, 751.5), (628, 752.5), (622, 757), (609, 758.5), (604, 755), (611, 747), (616, 746), (624, 749.5), (632, 743), (633, 734), (640, 737.5), (652, 734))
thumb = poly((596.5, 681.5), (600, 677.5), (605, 674), (610, 672), (613, 669), (618, 665.3), (623, 662.3), (630, 660.3), (637, 659.7), (643, 661), (648, 664), (650.8, 668), (648.5, 671.5), (643, 674.5), (635, 677.7), (627, 681), (619, 685), (612, 687.3), (605, 687.5), (599, 685))
pearls = poly((608, 628), (618, 630), (621.5, 634), (624.3, 638), (626, 643), (625.5, 649), (622.5, 651), (618, 647), (608, 645))
low = np.maximum.reduce(fingers + [web, thumb, pearls])
inring = ringmask(1.05)
# what the painting shows of her beside the ring, and the fingers on it
hold = (xx > 540) & (yy > 585) & (yy < 800)
skin = np.zeros((H, W), np.uint8)                                      # painted skin to run on behind the ring
skin[(poly((592, 668), (608, 655), (622, 657), (616, 664), (600, 674)) > .99) & (ringmask(1.15) < .01)] = 1
flesh = (new[..., 0] - new[..., 1] < 95) & (new[..., 1] - new[..., 2] > 15) & (new[..., 0] > 120)
skin[(cv2.erode(np.maximum.reduce(fingers + [thumb]), np.ones((5, 5))) > .99) & flesh] = 1
palm = poly((587, 664), (600, 648), (620, 642), (626, 650), (640, 658), (652, 664), (668, 696), (673, 706), (674, 716), (662, 728), (655, 738), (643, 748), (628, 752.5), (600, 758), (586, 756.5), (580, 754), (578, 750), (579, 744), (584, 733), (589, 715), (590, 700), (589, 676))
palm *= new[..., 3] / 255
ys, xs = slice(630, 780), slice(560, 690)
fill = new[..., :3].copy()
fill[ys, xs] = cv2.inpaint(new[ys, xs, :3].astype(np.uint8), 1 - skin[ys, xs], 9, cv2.INPAINT_TELEA)
fill = cv2.GaussianBlur(fill, (0, 0), 1.5) * (1 - .22 * np.clip((yy - 672) / 14, 0, 1)- .1 * np.clip((yy - 730) / 20, 0, 1))[..., None]   # in the shade of the ring
under = np.dstack([fill, palm * 255])


def over(top, a, bot):                                                 # premultiplied mix of two RGBA pictures by a mask
    a = a[..., None]
    al = top[..., 3:] * a + bot[..., 3:] * (1 - a)
    return np.dstack([(top[..., :3] * top[..., 3:] * a + bot[..., :3] * bot[..., 3:] * (1 - a)) / np.maximum(al, 1e-3), al])


def figure(old, paint, grade=None):
    """old = the body without the ring; paint = the finished picture"""
    p = paint.copy()
    u = under.copy()
    if grade is not None:
        p[..., :3], u[..., :3] = grade(p[..., :3]), grade(u[..., :3])
    arm = poly((519, 438), (560, 438), (566, 480), (584, 535), (596, 575), (612, 600), (624, 618), (630, 636), (629, 652), (624, 664), (600, 682), (560, 682), (519, 560))
    box = (xx > 590) | (xx > 572) & (yy > 690) | (xx > 560) & (yy > 560) & (yy < 690)
    back = old.copy()
    back[box & (yy > 438) & (yy < 800), 3] = 0                          # the old fist goes
    back = over(u, (palm > 0).astype(np.float32), back)
    beside = 1 - cv2.dilate(ringmask(1.16), np.ones((3, 3)))            # clear of the painted ring
    heel = cv2.GaussianBlur(((yy > 738) & (yy < 800) & (xx > 578 + np.clip(756 - yy, 0, 3)) & (new[..., 0] - new[..., 1] < 95) & (new[..., 3] > 30) & (ringmask(1.0) < .5)).astype(np.float32), (0, 0), .7)
    out = over(p, np.maximum(cv2.GaussianBlur(arm, (0, 0), .8) * beside, np.maximum(low, heel)), back)
    up = poly((0, 290), (112, 290), (112, 440), (96, 462), (0, 462))
    upfront = np.maximum(beside, front_up)
    return over(p, up * upfront, out)


old_k = np.asarray(fx("susu16-k.webp").convert("RGB"), np.float32) / 255
upper = (xx < 116) & (yy > 300) & (yy < 474)
front_up = np.where(upper, old_k[..., 1], 0).astype(np.float32)          # raised hand: her fingers as they were
body = figure(g, new)
save(body, "susu17-g.webp", quality=93, exact=True)

# ---- masks for the ring's draw: r = her body (hides the far side), g = what lies on the ring, b = shade her fingers throw on it
r = np.clip(body[..., 3] / 255 * 2 - 1, 0, 1)
r = np.where((xx > 519) & (yy > 438) & (yy < 800) | upper, r, old_k[..., 0])
front = np.maximum(front_up, low)
tips = np.maximum.reduce(fingers)
shade = np.maximum(cv2.GaussianBlur(tips, (0, 0), 2), .8 * cv2.GaussianBlur(np.roll(tips, (3, 2), (0, 1)), (0, 0), 3.5))
shade = np.maximum(shade, .45 * cv2.GaussianBlur(np.roll(thumb, (4, -2), (0, 1)), (0, 0), 2))
gaps = poly((640, 708), (646, 714), (654, 724), (652, 734), (646, 728), (636, 714)) + poly((620, 716), (627, 724), (634, 733), (632, 744), (622, 736), (612, 722)) + poly((600, 729), (604, 731), (612, 741), (618, 748), (612, 748), (604, 738), (597, 730))
shade = np.maximum(np.clip(shade, 0, 1) * .8, cv2.GaussianBlur(np.clip(gaps, 0, 1), (0, 0), 2) * np.clip((yy - 706 + (xx - 640) * -.35) / 22, .2, 1))
shade = np.where(upper, old_k[..., 2], shade * (hold & (xx > 570)))
save(np.dstack([r, front, shade]) * 255, "susu17-k.webp", lossless=True, quality=100)

# ---- hair, ribbon and sash as they were; the end of the sash from the cleaned picture
atlas = np.asarray(fx("susu15-s.webp").convert("RGBA"), np.float32).copy()
dx, dy, dw, dh = 1224, 752, 256, 464
ax, ay, aw, ah = 0, 548, 205, 371
piece = np.asarray(src.crop((dx, dy, dx + dw, dy + dh)).resize((aw, ah), Image.LANCZOS), np.float32)
sx, sy = np.meshgrid(dx + (np.arange(aw) + .5) * dw / aw, dy + (np.arange(ah) + .5) * dh / ah)
end = np.clip((sy - 1085) / 10, 0, 1) * (sx < 1406 - (sy - 1080) * .17)
part = atlas[ay:ay + ah, ax:ax + aw]
atlas[ay:ay + ah, ax:ax + aw] = over(piece, end.astype(np.float32), part)
save(atlas, "susu17-s.webp", quality=93, exact=True)
for n in "my":
    shutil.copyfile(os.path.join(FX, f"susu15-{n}.webp"), os.path.join(FX, f"susu17-{n}.webp"))

# ---- the click: the same hand in the second colours (the change is read off her arm, which both pictures have)
warm = np.asarray(fx("r1/susu-g.webp").convert("RGBA"), np.float32)
sel = (xx > 540) & (yy > 480) & (yy < 760) & (g[..., 3] > 250)
basis = lambda z: np.concatenate([z, z * z / 255, np.ones_like(z[..., :1]) * 255], -1)
fit = np.linalg.lstsq(basis(g[sel][:, :3]), warm[sel][:, :3], rcond=None)[0]
print("second colours, error on her arm", np.abs(basis(g[sel][:, :3]) @ fit - warm[sel][:, :3]).mean(0).round(2))
save(figure(warm, new, lambda z: np.clip(basis(z) @ fit, 0, 255)), "r1/susu17-g.webp", quality=93, exact=True)
for n in ("-1", "-2", "-3", "spw-960", "spw-1600", "spw-2400"):
    shutil.copyfile(os.path.join(FX, "r1", f"susu{n}.webp"), os.path.join(FX, "r1", f"susu17{n}.webp"))

# ---- the stills: her figure, and the opaque stage picture (backdrop, figure, loose sprinkles)
data = json.JSONDecoder().raw_decode(LIVE.split("var DATA = ")[1])[0]["susu"]
plate = Image.alpha_composite(fx("b12/sususpw-2400.webp").convert("RGBA"), src)
sheet = Image.fromarray(atlas.clip(0, 255).astype(np.uint8))
for layer in data["L"]:
    if layer["t"] == "p":
        x, y, w, h = layer["a"]
        plate.alpha_composite(sheet.crop((x, y, x + w, y + h)).resize(layer["d"][2:], Image.LANCZOS), tuple(layer["d"][:2]))
art = os.path.join(ROOT, "assets", "img", "hunters")
os.makedirs(os.path.join(ROOT, "lh16", "h28"), exist_ok=True)
for w in (960, 1600, 2400):
    name, size = f"sususpw-{w}.webp", (w, w * 9 // 16)
    src.resize(size, Image.LANCZOS).save(os.path.join(ROOT, "lh16", "h28", name), quality=93)
    plate.convert("RGB").resize(size, Image.LANCZOS).save(os.path.join(art, name), quality=93)
    raw = open(os.path.join(art, name), "rb").read()
    open(os.path.join(art, "h", name.replace(".webp", "." + hashlib.md5(raw).hexdigest()[:10] + ".webp")), "wb").write(raw)
