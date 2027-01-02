"""The six upcoming Hunters (owner 01-01 "add it to the website and add vfx and click to all of them"): moving hair and cloth, the click, the second face.

    python3 tools/glass-site/press9/press9.py [id ...]       run it again whenever a picture or a second face is new; everything gets a new address by itself

reads   lh16/<FIGV>/IDspw-2400.webp (the figure that is live), press9/faces/ID-face2.webp (the same picture with the second face; missing = the face stays)
writes  fx1/b16/, fx1/r1/IDspw-*.webp, assets/img/hunters/IDspw-*.webp (the stage, the stage on a click, the whole picture; then run tools/hunters/hashart.py),
        fx1/ID16-g/-w/-y.webp (figure, sway map, breathing), fx1/r1/ID-g/-1/-2/-3.webp (second colours, second face in three steps),
        lh13/h/ID.webp (the white shape the opening door loads), and the numbers of the six in js/glass/live.js and fx1/r1/react.json. Needs numpy, scipy, pillow, opencv.
"""
import hashlib, json, os, re, sys
import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.interpolate import RBFInterpolator

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..")) + "/"
IDS = "zitch maiko shigure rukia vera crow".split()
PW, PH, W0, H0, AM = 2400, 1350, 600, 338, 32.0
FIGV = eval(re.search(r"^FIGV = (\{.*\})", open(ROOT + "tools/glass-site/build.py", encoding="utf8").read(), re.M).group(1))
ATLAS = json.load(open(HERE + "/atlas.json"))  # where each painted piece sits in fx1/r1/ID-e.webp

# hair, cloth, tail: root x, y -> tip x, y, half width at root and tip, sway at root and tip (picture pixels), how late it comes (0..1)
SWAY = {
    "zitch": [(1400, 520, 1240, 880, 45, 55, 0, 7, 0), (1240, 880, 1100, 1080, 60, 130, 7, 20, .12), (1470, 230, 1405, 400, 55, 55, 0, 10, .3), (1690, 240, 1770, 340, 50, 70, 0, 10, .55), (1230, 1010, 1140, 1340, 60, 90, 0, 12, .2), (1820, 1000, 1920, 1345, 80, 100, 0, 12, .6)],
    "maiko": [(1565, 248, 1451, 381, 62, 90, 0, 13, 0), (1784, 248, 1793, 410, 27, 48, 0, 9, 0.4), (1582, 424, 1608, 685, 40, 46, 0, 9, 0.2), (1746, 448, 1784, 714, 36, 42, 0, 9, 0.5), (1954, 732, 1969, 1051, 90, 114, 0, 16, 0.3), (1318, 790, 1290, 1094, 124, 124, 0, 10, 0.6), (1764, 828, 1802, 1340, 48, 76, 0, 16, 0.1), (1527, 942, 1413, 1350, 57, 114, 0, 11, 0.45), (1860, 970, 1916, 1350, 48, 76, 0, 9, 0.75)],
    "shigure": [(1330, 290, 1180, 365, 45, 55, 0, 7, .3), (1150, 430, 1030, 690, 70, 90, 0, 8, .1), (1060, 740, 1010, 1240, 70, 100, 0, 10, .35), (1200, 850, 1140, 1120, 45, 65, 0, 11, .2), (1150, 1190, 1000, 1349, 70, 90, 0, 8, .5), (1575, 980, 1640, 1349, 35, 60, 0, 9, .7), (1525, 290, 1535, 385, 18, 22, 0, 5, .5)],
    "rukia": [(1500, 270, 1350, 335, 45, 55, 0, 7, 0), (1450, 640, 1430, 890, 50, 65, 0, 9, .35), (1700, 280, 1750, 480, 35, 50, 0, 7, .6), (1628, 930, 1612, 1180, 30, 36, 0, 7, .3), (1676, 930, 1668, 1175, 30, 36, 0, 7, .5), (1940, 1010, 2010, 1330, 60, 95, 0, 12, .1), (1480, 950, 1400, 1130, 40, 45, 0, 5, .7)],
    "vera": [(1440, 260, 1345, 350, 45, 55, 0, 7, .2), (1250, 520, 985, 700, 60, 100, 0, 13, 0), (1790, 300, 1870, 400, 45, 60, 0, 7, .5), (1900, 560, 2060, 760, 40, 70, 0, 9, .6), (1180, 1090, 1030, 1349, 80, 120, 0, 10, .25), (1990, 1160, 2070, 1349, 40, 70, 0, 8, .65), (1180, 760, 1030, 790, 50, 60, 0, 5, .4)],
    "crow": [(1900, 130, 1610, 190, 70, 60, 0, 11, 0), (1860, 190, 1670, 270, 55, 50, 0, 10, .2), (1900, 330, 1750, 320, 45, 45, 0, 8, .5), (1370, 270, 1510, 215, 40, 40, 0, 9, .35), (1290, 330, 1490, 320, 50, 45, 0, 9, .1), (1260, 380, 1430, 430, 50, 45, 0, 8, .4), (1200, 450, 1230, 690, 60, 60, 0, 6, .6), (2070, 380, 2060, 640, 60, 60, 0, 7, .7), (1230, 820, 1190, 1090, 70, 80, 0, 9, .3), (2000, 820, 2040, 1060, 60, 70, 0, 9, .55), (1960, 1150, 1920, 1349, 40, 50, 0, 7, .8)],
}
# what stays still inside a swing: x, y -> x, y, half width (arms, hands, faces, weapons)
STILL = {
    "rukia": [(1275, 430, 1275, 1349, 125), (1215, 375, 1390, 470, 62), (1390, 470, 1405, 610, 55), (1606, 290, 1606, 292, 100), (1430, 150, 1470, 220, 60), (1680, 90, 1685, 190, 50), (1620, 470, 1690, 840, 130), (1830, 640, 1900, 950, 65)],
    "maiko": [(1950, 334, 1954, 466, 71), (1954, 466, 1983, 676, 59), (1358, 856, 1361, 1046, 55), (1361, 1056, 1384, 1246, 59), (1679, 248, 1688, 286, 81)],
    "shigure": [(1330, 935, 1500, 1030, 60), (1500, 1030, 2295, 1335, 45), (1510, 480, 1470, 960, 90), (1458, 300, 1458, 302, 78), (1370, 120, 1500, 160, 60)],
    "vera": [(2078, 70, 1880, 1349, 62), (1440, 560, 1490, 720, 100), (1230, 850, 1800, 870, 85), (1612, 390, 1612, 392, 120), (1950, 900, 2010, 1100, 70), (1300, 540, 1330, 600, 80)],
    "crow": [(1650, 560, 1650, 562, 115), (1405, 530, 1510, 490, 45), (1710, 440, 1845, 378, 45), (1490, 690, 1510, 900, 85), (1390, 1070, 1810, 1060, 90), (1840, 640, 1940, 740, 90), (1850, 850, 1700, 1000, 90), (1600, 760, 1700, 760, 130)],  # the last two: her horns, hard bone
}
BREATH = {"zitch": (520, 860), "maiko": (600, 922), "shigure": (520, 950), "rukia": (480, 840), "vera": (600, 1050), "crow": (620, 1080)}  # shoulders, hips
# what the click pushes out of place: x, y, radius x, radius y, by dx, dy. Ears also flick now and then at rest
PRESS = {}  # owner 01-01: the pictures never bend out of shape, so no part is pushed any more
# the places the click's painted pieces hang on
PLACE = {
    "maiko": "h: 202, arm: { palm: [1950, 395], wrist: [1954, 476], elbow: [1985, 676], tail: [2301, 443, 238, -494] }",
    "shigure": "fur: [[1120, 430, -1, -.7], [1250, 340, -.5, -1], [1000, 650, -1, -.3], [985, 1080, -1, -.3], [1580, 520, .6, -1], [1610, 1060, 1, -.3]], cut: [1500, 690, .2, 2000]",
    "rukia": "mid: [1650, 660], claw: [2130, 560, 620, 165], bone: [[1650, 780, -1.25, 540, 0], [1650, 780, -.78, 660, 1], [1650, 780, -.5, 730, 2], [1650, 780, .02, 690, 3], [1650, 780, .5, 740, 4], [1650, 780, .88, 650, 5], [1650, 780, 1.25, 540, 0]]",
    "vera": "gun: [2079, 66, -1.382, 400]",
    "crow": "mid: [1645, 760], from: [[1180, 440, -1, -.5], [2080, 440, 1, -.5], [1190, 950, -1, 0], [2030, 950, 1, 0], [1440, 230, -.5, -1], [1820, 110, .6, -1]]",
}
LEAN = {"zitch": [4.7, .2], "maiko": [4.9, .5], "shigure": [5.0, .6], "rukia": [4.6, .35], "vera": [4.7, .45], "crow": [5.0, .15]}
LIGHT = dict(zitch="#e05ad0", maiko="#ff2440", shigure="#7fe6ff", rukia="#ff5a48", vera="#ff3f92", crow="#a6ff2e")
# the face itself (brow to chin): middle x, y, radius x, y. Only this oval changes on a click, with a soft rim; hair, horns, crown, ears and hands stay the live picture
FACE = dict(zitch=(1585, 310, 62, 86), maiko=(1687, 260, 63, 84), shigure=(1456, 300, 50, 62), rukia=(1606, 292, 78, 80), vera=(1612, 388, 92, 96), crow=(1650, 560, 92, 104))
# second colours: hue in the middle, half width, soft edge, least colour from..to, new hue, colour x, light x(, not above this colour from..to)
TURN = {
    "zitch": [(14, 15, 6, .52, .64, 312, 1.15, 1.25)], "maiko": [(318, 24, 10, .38, .52, 354, 1.25, 1.02), (275, 30, 10, .12, .3, 352, 1.8, .9)], 
    "shigure": [(226, 24, 12, .45, .60, 192, 1.0, 1.5)], "rukia": [(220, 28, 14, .36, .50, 2, 1.2, 1.15)], "vera": [(335, 24, 10, .30, .44, 356, 1.25, .90)], "crow": [(68, 18, 8, .30, .44, 88, 1.35, 1.55)]}
KEEP = {
    "zitch": [(1572, 336, 1606, 360)],  # boxes that keep their painted colours (faces, skin): x0, y0, x1, y1
    "crow": [(1555, 430, 1765, 665)]}
HORNS = {}  # hard bone that must keep its painted colour: id: [outlines on the 2400 x 1350 picture]

# cloth that turns as one whole piece inside these outlines, folds and highlights too (else it turned in blotches): outlines, then the same numbers as TURN
PART = {
    "zitch": [([[(1670, 416), (1893, 373), (1979, 535), (1970, 973), (1779, 973), (1608, 745), (1608, 602), (1731, 459)], [(1665, 1340), (1836, 1097), (1955, 1340)], [(1160, 573), (1227, 573), (1284, 697), (1331, 697), (1331, 783), (1160, 783)], [(1189, 1340), (1227, 1135), (1265, 1135), (1236, 1340)], [(1634, 385), (1695, 385), (1695, 423), (1634, 423)]], (16, 15, 6, .44, .54, 312, 1.25, 1.25, 0, .62))],  # the darker half of every stitch (only dark paint: not skin, not the coat)
    "vera": [([[(1150, 560), (2100, 560), (2100, 1350), (1150, 1350)]], (325, 33, 8, .12, .24, 356, 1.25, .92))],  # lilac lights on the coat and trousers
    "shigure": [([[(1090, 740), (1345, 700), (1345, 900), (1160, 1160), (1090, 1100)]], (358, 22, 8, .30, .44, 192, .80, 1.45))]}  # the sash: never the marks on his face
SKIN = {"zitch": [[(1664, 288), (1704, 288), (1704, 345), (1648, 345), (1648, 322), (1664, 318)], [(1578, 375), (1632, 372), (1632, 393), (1590, 396)], [(1703, 858), (1734, 858), (1734, 897), (1703, 897)]]}  # ear, jaw, inside of the cuff: their brown shade is no stitch
PAINTED = {}


RAMP = {  # the stage on a click, dark to light: shadow, dark field, lit field, cone shade, cone light, dots
    'zitch':((14,4,18),(38,10,48),(96,28,104),(196,112,190),(255,196,240),(255,240,252)),
    'maiko':((14,2,5),(44,4,12),(116,10,26),(206,118,112),(255,216,204),(255,244,238)),
    'shigure':((2,10,16),(3,32,46),(10,92,118),(116,190,214),(214,244,255),(246,253,255)),
    'rukia':((16,4,8),(48,8,20),(120,22,40),(222,100,84),(255,166,142),(255,236,226)),
    'vera':((18,2,12),(56,4,36),(140,12,84),(228,84,142),(255,168,202),(255,238,246)),
    'crow':((5,12,2),(14,36,4),(46,100,8),(130,180,34),(206,246,92),(246,255,214))}


def load(p, mode="RGBA"): return np.asarray(Image.open(p).convert(mode)).astype(np.float32)
def smooth(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def blur(a, s): return nd.gaussian_filter(a.astype(np.float32), s)


def save(a, p, q=90, lossless=False):
    Image.fromarray(np.clip(np.round(a), 0, 255).astype(np.uint8)).save(ROOT + p, "WEBP", **({"lossless": True, "quality": 100, "exact": True} if lossless else {"quality": q, "method": 6, "alpha_quality": 95}))


def bleed(a):
    """the colour under the clear part is the nearest painted colour, so a swinging edge never shows a strange fringe or a faded rim"""
    m = a[..., 3] > 200
    if not m.any(): return a
    i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); near = a[i[0], i[1], :3]; w = np.clip(a[..., 3:] / 255 * 4 - .2, 0, 1); b = a.copy(); b[..., :3] = a[..., :3] * w + near * (1 - w); return b


def capsule(xx, yy, x0, y0, x1, y1, r0, r1, lo, hi, head=1.6, foot=.55):
    dx, dy = x1 - x0, y1 - y0; n = np.hypot(dx, dy); s = ((xx - x0) * dx + (yy - y0) * dy) / n / n; c = np.clip(s, 0, 1); q = np.abs((xx - x0) * dy - (yy - y0) * dx) / n
    return 1 - smooth(lo, hi, np.sqrt(q * q + (np.maximum(s - 1, 0) * n * foot) ** 2 + (np.maximum(-s, 0) * n * head) ** 2) / (r0 + (r1 - r0) * c)), c, np.array([abs(dy), -dx * (1 if dy > 0 else -1)]) / n


def swaymap(h):
    """upper half: sway (r, g = shift / AM, b = how late); lower half: what the click pushes (r, g = shift / AM / 2)"""
    yy, xx = np.mgrid[0:H0, 0:W0].astype(np.float32); xx = (xx + .5) * PW / W0; yy = (yy + .5) * PH / H0
    D = np.zeros((H0, W0, 2), np.float32); ph = np.zeros((H0, W0), np.float32); wt = np.full((H0, W0), 1e-3, np.float32); hold = np.ones((H0, W0), np.float32); E = np.zeros_like(D)
    for x0, y0, x1, y1, r0, r1, a0, a1, f in SWAY[h]:
        w, c, n = capsule(xx, yy, x0, y0, x1, y1, r0, r1, .55, 1.35); D += ((a0 + (a1 - a0) * c ** 1.5) * w)[..., None] * n; ph += w * (f + .30 * c); wt += w
    for x0, y0, x1, y1, r in STILL.get(h, []): hold *= 1 - capsule(xx, yy, x0, y0, x1, y1, r, r, .8, 1.5, 1, 1)[0]
    for x, y, rx, ry, dx, dy in PRESS.get(h, []): E += (1 - smooth(.35, 1.25, np.hypot((xx - x) / rx, (yy - y) / ry)))[..., None] * np.float32([dx, dy])
    ph = blur(ph, 3) / blur(wt, 3); D = nd.gaussian_filter(D * hold[..., None], (2.5, 2.5, 0)); a = np.zeros((H0 * 2, W0, 3), np.float32) + 128
    a[:H0, :, :2] += D / AM * 127; a[:H0, :, 2] = np.clip(ph, 0, .99) * 255; a[H0:, :, :2] += nd.gaussian_filter(E, (1.5, 1.5, 0)) / AM * 127 * .5
    return a, D


def breath(h, D):
    y = (np.arange(169) + .5) * PH / 169; g = 1 - smooth(*BREATH[h], y); a = np.zeros((169, 300, 3), np.float32) + 128; a[..., 1] += 127 * g[:, None]
    a[..., 2] += np.clip(cv2.resize(np.hypot(D[..., 0], D[..., 1]), (300, 169)) / 16, 0, 1) * 46 * (.35 + .65 * g[:, None]); return a


# pale ends of a Hunter's hair: in the second colours they must turn with the hair, or they stay behind as a cream fringe
TIPS = {}


def tips(h, shape):
    k = np.zeros(shape, np.float32); [cv2.fillPoly(k, [np.int32(q)], 1.0) for q in TIPS.get(h, [])]; return k


def turned(h, a):
    a = a.copy(); H = cv2.cvtColor(np.clip(a[..., :3] / 255, 0, 1).astype(np.float32), cv2.COLOR_RGB2HSV); out = a[..., :3].copy(); T = H
    if h == "crow": T = cv2.cvtColor(np.clip(cv2.GaussianBlur(a[..., :3], (0, 0), 2) / 255, 0, 1).astype(np.float32), cv2.COLOR_RGB2HSV)  # calm colour to choose by: no speckles
    area = lambda ps, b: blur(np.max([cv2.fillPoly(np.zeros(H.shape[:2], np.float32), [np.int32(q)], 1.0) for q in ps], 0), b)
    for c, w, s, s0, s1, to, ks, kv, *mx, ps in [(*t, None) for t in TURN[h]] + [(*t, ps) for ps, t in PART.get(h, [])]:
        d = np.abs((T[..., 0] - c + 180) % 360 - 180); m = (1 - smooth(w, w + s, d)) * smooth(s0, s1, T[..., 1]) * smooth(.04, .12, H[..., 2])
        if len(mx) > 1: m *= 1 - smooth(mx[1] - .06, mx[1] + .04, H[..., 2])
        elif mx: m *= 1 - smooth(mx[0], mx[1], H[..., 1])  # a coat, not the hair of nearly the same colour
        for b in KEEP.get(h, []): k = np.zeros_like(m); k[b[1]:b[3], b[0]:b[2]] = 1; m = m * (1 - blur(k, 14))
        for poly in HORNS.get(h, []): k = np.zeros(m.shape, np.float32); cv2.fillPoly(k, [np.int32(poly)], 1.0); m = m * (1 - np.clip(blur(k, 2.2) * 1.25, 0, 1))
        if h in PAINTED: m *= 1 - area(PAINTED[h], 2)
        if h in SKIN: m *= 1 - area(SKIN[h], 1.5)
        if ps: m *= np.clip(area(ps, 1.2) * 1.5, 0, 1)
        m = blur(m, .8); N = H.copy(); N[..., 0] = (to + ((H[..., 0] - c + 180) % 360 - 180) * .35) % 360; N[..., 1] = np.clip(H[..., 1] * ks, 0, 1); N[..., 2] = np.clip(H[..., 2] * kv, 0, 1)
        if ps and h == 'rukia': N[..., 0] = to; N[..., 1] = np.maximum(N[..., 1], .86 * smooth(.28, .5, H[..., 1]))  # dark folds stay red, not brown
        if ps and h == "rukia":  # the thin lilac seam between the blue cloth and its red hem turns too
            z = smooth(228, 245, H[..., 0]) * (1 - smooth(325, 340, H[..., 0])) * smooth(.30, .40, H[..., 2]) * (1 - smooth(.55, .65, H[..., 2])) * (nd.grey_dilation(m, size=(7, 7)) > .5) * nd.binary_dilation((np.minimum(H[..., 0], 360 - H[..., 0]) < 14) & (H[..., 1] > .6), iterations=4) * np.clip(area(ps[-1:], 1.2) * 1.5, 0, 1); z = blur(z, .6); m = np.maximum(m, z); N[..., 1] = np.maximum(N[..., 1], .86 * np.minimum(z * 1.5, 1))
        out = out * (1 - m[..., None]) + cv2.cvtColor(N, cv2.COLOR_HSV2RGB) * 255 * m[..., None]
    if h in TIPS:
        R, G, B = a[..., 0], a[..., 1], a[..., 2]; m = blur(tips(h, R.shape), 2) * smooth(150, 190, R) * (1 - smooth(32, 52, G - B)) * smooth(8, 30, R - B) * smooth(70, 120, G); m = blur(m, .8)[..., None]  # pale and warm: not the glove, not the gold
        y = (a[..., :3] @ np.float32([.3, .5, .2]))[..., None]; out = out * (1 - m) + np.clip(y * np.float32([1.05, .78, .80]) + np.float32([20, -62, -56]), 0, 255) * m
    a[..., :3] = out; return a


# a second face that was drawn a little beside the live one: points of the live face and the same points in the delivered one (x, y -> x, y)
PINS = {}
MARKS = {"shigure"}  # red paint on the skin that must stay exactly the live one


def oval(h, yy, xx, k=1.0, soft=.22):
    x, y, rx, ry = FACE[h]; return 1 - smooth(1 - soft, 1 + soft, (np.abs((xx - x) / rx / k) ** 2.4 + np.abs((yy - y) / ry / k) ** 2.4) ** (1 / 2.4))


def fitted(h, fig):
    """the delivered second face (a crop that was painted over a plain dark ground) laid exactly on the live picture: shifted and turned until the head round the face fits, then its light brought to the live one at the rim"""
    p = HERE + f"/faces/{h}-face2.webp"
    if not os.path.exists(p): return None
    bx, by, bw, bh = json.load(open(HERE + "/faces/boxes.json"))[h]; sl = (slice(by, by + bh), slice(bx, bx + bw)); new = load(p, "RGB"); old = fig[sl][..., :3]; al = fig[sl][..., 3]; yy, xx = np.mgrid[by:by + bh, bx:bx + bw].astype(np.float32)
    ring = (oval(h, yy, xx, 2.1) * (1 - oval(h, yy, xx, 1.0)) > .5) & (al > 250); ring &= blur(np.abs(old - new).max(2), 2) < 40; g = lambda q: cv2.cvtColor(np.clip(q, 0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY)
    M = np.eye(2, 3, dtype=np.float32); cc, M = cv2.findTransformECC(g(old), g(new), M, cv2.MOTION_AFFINE, (3, 200, 1e-6), nd.binary_erosion(ring, iterations=2).astype(np.uint8), 5)
    fit = cv2.warpAffine(new, M, (bw, bh), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    if h in PINS:
        q = np.float64(PINS[h]); fx, fy, rx, ry = FACE[h]; t = np.arange(0, 6.283, .262); z = np.stack([fx + 1.75 * rx * np.cos(t), fy + 1.5 * ry * np.sin(t)], 1); I = RBFInterpolator(np.r_[q[:, :2], z], np.r_[q[:, 2:] - q[:, :2], z * 0], kernel="thin_plate_spline", smoothing=2)
        d = I(np.stack([xx, yy], -1).reshape(-1, 2)).reshape(bh, bw, 2).astype(np.float32) * oval(h, yy, xx, 1.45)[..., None]; fit = cv2.remap(fit, xx - bx + d[..., 0], yy - by + d[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    rim = ((oval(h, yy, xx, 1.15) > .05) & (oval(h, yy, xx, .9) < .9) & (al > 250)).astype(np.float32); rim *= np.abs(old - fit).max(2) < 40  # the same paint in both: that is where the light is compared
    k = (oval(h, yy, xx, 1.1) > .5) & (al > 250) & (np.abs(old - fit).max(2) < 45) & (old.max(2) > 115) & (fit.max(2) > 115); gain = (np.median(old[k], 0) / np.median(fit[k], 0))[None, None]  # one light for the whole face, measured where both show the same paint
    res = np.abs(old - fit * gain).max(2)[ring]
    assert cc > .95, (h, "the second face does not lie on the live one", cc); print(h, "fit: shift %.2f %.2f, match %.4f, left over in the head round the face %.1f, light x%s" % (M[0, 2] + M[0, 0] * bw / 2 + M[0, 1] * bh / 2 - bw / 2, M[1, 2] + M[1, 0] * bw / 2 + M[1, 1] * bh / 2 - bh / 2, cc, res.mean(), np.round(gain[0, 0], 3)))
    fit = np.clip(fit * np.clip(gain, .85, 1.18), 0, 255)
    if h in MARKS:
        r = (old[..., 0] - np.maximum(old[..., 1], old[..., 2]) > 112) & (old[..., 1] - old[..., 2] < 30) & (old[..., 0] > 90) & (oval(h, yy, xx) > .5); l, n = nd.label(nd.binary_dilation(r, iterations=2)); z = nd.sum(r, l, range(1, n + 1)); r &= np.isin(l, 1 + np.where(z > 100)[0]); k = np.clip(blur(nd.binary_dilation(r, iterations=3), 1.3), 0, 1)[..., None]; fit = old * k + fit * (1 - k)
    out = fig.copy(); out[sl][..., :3] = fit; return out


def face(h, fig, rect):
    """the second face in three steps (a third, two thirds, there), moved and mixed along the way from the first, inside the oval"""
    x, y, w, _ = rect; sl = (slice(y, y + w), slice(x, x + w)); new = fitted(h, fig)
    if new is None:
        for n in (1, 2, 3): Image.new("RGBA", (w, w), (0, 0, 0, 0)).save(ROOT + f"fx1/r1/{h}-{n}.webp", "WEBP", lossless=True)
        return None
    yy, xx = np.mgrid[y:y + w, x:x + w].astype(np.float32); m = oval(h, yy, xx); A = turned(h, fig)[sl]; B = turned(h, new)[sl]; M = np.maximum(m, .0)[..., None]; B[..., :3] = A[..., :3] * (1 - oval(h, yy, xx, 1.25)[..., None]) + B[..., :3] * oval(h, yy, xx, 1.25)[..., None]
    if h == "rukia":  # the strip in her teeth is the same in both faces: it is left to the figure, so it turns red in one go and not first at the mouth
        s = [(lambda H: (np.abs(H[..., 0] - 214) < 24) & (H[..., 1] > .45) & (H[..., 2] > .14))(cv2.cvtColor(np.clip(q[sl][..., :3] / 255, 0, 1).astype(np.float32), cv2.COLOR_RGB2HSV)) for q in (fig, new)]
        m = m * (1 - np.clip(blur(nd.binary_dilation(nd.binary_closing(s[0] & s[1], iterations=2)), .8), 0, 1))
    ga, gb = [cv2.cvtColor(np.clip(q[..., :3], 0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY) for q in (A, B)]; f, g = [cv2.calcOpticalFlowFarneback(*q, None, .5, 4, 25, 5, 7, 1.5, 0) for q in ((ga, gb), (gb, ga))]; yy, xx = np.mgrid[0:w, 0:w].astype(np.float32)
    for n, t in ((1, 1 / 3), (2, 2 / 3), (3, 1)):
        k = t * t * (3 - 2 * t); a = cv2.remap(A, xx - k * f[..., 0], yy - k * f[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); b = cv2.remap(B, xx - (1 - k) * g[..., 0], yy - (1 - k) * g[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        q = a * (1 - k) + b * k; q[..., 3] = m * A[..., 3]; save(q, f"fx1/r1/{h}-{n}.webp", 94)
    return True


def stage(): return load(HERE + "/stage.webp", "RGB")  # the one clean stage for all six (owner 01-01: whole dots)


def three(a, p, q): [Image.fromarray(np.clip(np.round(a), 0, 255).astype(np.uint8)).resize((w, w * 9 // 16), Image.LANCZOS).save(ROOT + p % w, "WEBP", quality=q, method=6) for w in (960, 1600, 2400)]


def stages(h, fig):
    """the stage behind the living Hunter, the same in the click's light, and the whole picture (figure on the stage) for everywhere else"""
    a = stage(); three(a, f"fx1/b16/{h}spw-%d.webp", 88); y = a @ np.float32([.299, .587, .114]); c = np.float32(RAMP[h]); three(np.stack([np.interp(y, [0, 16, 52, 150, 200, 250], c[:, i]) for i in range(3)], -1), f"fx1/r1/{h}spw-%d.webp", 84)
    k = fig[..., 3:] / 255; three(a * (1 - k) + fig[..., :3] * k, f"assets/img/hunters/{h}spw-%d.webp", 88)


def unblue(fig):
    """Crow's cut-out: navy specks and rims of an old backdrop in her dark hair take the green of the hair, as dark as they were"""
    f = fig.copy(); R, G, B = f[..., 0], f[..., 1], f[..., 2]; m = smooth(-6, 4, B - G) * (1 - smooth(120, 150, f[..., :3].max(2))) * (B >= R * .95); m = np.clip(blur(m, .8) * 1.3, 0, 1)[..., None]
    y = (f[..., :3] @ np.float32([.3, .5, .2]))[..., None]; f[..., :3] = f[..., :3] * (1 - m) + y * np.float32([.95, 1.22, .5]) * m; return f


CLEAN = {"crow": unblue}


def bake(h):
    fig = load(ROOT + f"lh16/{FIGV.get(h, 'h')}/{h}spw-2400.webp"); fig = CLEAN[h](fig) if h in CLEAN else fig; ys, xs = np.where(fig[..., 3] > 2); m = 40
    x, y, X, Y = int(max(0, xs.min() - m)) & ~1, int(max(0, ys.min() - m)) & ~1, int(min(PW, xs.max() + m)), int(min(PH, ys.max() + m)); rect = [FACE[h][0] - 192, max(0, FACE[h][1] - 192), 384, 384]
    stages(h, fig)
    save(bleed(fig[y:Y, x:X]), f"fx1/{h}16-g.webp", 92); save(bleed(turned(h, fig)[y:Y, x:X]), f"fx1/r1/{h}-g.webp", 90); w, D = swaymap(h); save(w, f"fx1/{h}16-w.webp", lossless=True); save(breath(h, D), f"fx1/{h}16-y.webp", lossless=True)
    a = Image.fromarray(fig[..., 3].astype(np.uint8)).resize((800, 450), Image.LANCZOS); Image.merge("RGBA", [Image.new("L", a.size, 255)] * 3 + [a]).save(ROOT + f"lh13/h/{h}.webp", "WEBP", quality=80, method=6, exact=True)  # the white shape the opening door asks for, of every Hunter (it was a 404 for the eight)
    st = face(h, fig, rect); stamp(h, [x, y, X - x, Y - y], rect); print(h, [x, y, X - x, Y - y], "second face" if st else "NO SECOND FACE", flush=True)


def stamp(h, g, rect):
    """this Hunter's numbers; q = the address of this bake (a hash of its pictures), so no old copy is ever mixed with a new one"""
    k = hashlib.md5(b"".join(open(ROOT + "fx1/" + f, "rb").read() for f in [f"{h}16-{n}.webp" for n in "gwy"] + [f"r1/{h}-{n}.webp" for n in "123ge"] + [f"r1/{h}spw-{n}.webp" for n in (960, 1600, 2400)])).hexdigest()[:8]
    js = lambda v: json.dumps(v, separators=(",", ":")); p = ROOT + "js/glass/live.js"; s = open(p, encoding="utf8").read(); pl = PLACE.get(h)
    line = f'    {h}: {{ base: true, v: "16", q: "?v={k}", L: [], R: [560, 0, 2400, 1350], g: {js(g)}, br: {js(LEAN[h])}, fx: {{ z: {js(ATLAS[h]["z"])}, s: {js(ATLAS[h]["s"])}{", " + pl if pl else ""} }} }}'
    s, n = re.subn(rf'^    {h}: \{{ base: true, v: "16".*?(,?)$', lambda m: line + m.group(1), s, flags=re.M); assert n == 1, (h, n); open(p, "w", encoding="utf8").write(s)
    p = ROOT + "fx1/r1/react.json"; R = json.load(open(p)); R[h] = {"fig": 0, **{a: R["sable"][a] for a in ("S", "S2", "V", "N", "X")}, "H": [0, 0, 1, 0], "L": [1, 1, 1], "all": [], "rect": rect, "light": LIGHT[h], "q": f"?v={k}"}
    open(p, "w").write("{" + ",\n".join(f'"{a}":{js(v)}' for a, v in R.items()) + "\n}\n")


if __name__ == "__main__":
    for h in sys.argv[1:] or IDS: bake(h)
