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
    "maiko": [(1560, 190, 1440, 330, 65, 95, 0, 14, 0), (1790, 190, 1800, 360, 28, 50, 0, 9, .4), (1578, 375, 1605, 650, 42, 48, 0, 9, .2), (1750, 400, 1790, 680, 38, 44, 0, 9, .5), (1970, 700, 1985, 1035, 95, 120, 0, 17, .3), (1300, 760, 1270, 1080, 130, 130, 0, 11, .6), (1770, 800, 1810, 1340, 50, 80, 0, 17, .1), (1520, 920, 1400, 1350, 60, 120, 0, 12, .45), (1870, 950, 1930, 1350, 50, 80, 0, 9, .75)],
    "shigure": [(1715, 110, 1795, 400, 75, 75, 0, 17, 0), (1545, 340, 1540, 605, 40, 50, 0, 10, .35), (1655, 340, 1665, 615, 32, 42, 0, 10, .55), (1390, 300, 1240, 440, 90, 110, 0, 9, .6), (1370, 820, 1250, 1300, 90, 140, 0, 15, .2), (1490, 780, 1475, 885, 35, 55, 0, 8, .1), (1580, 780, 1605, 895, 30, 50, 0, 8, .4), (1880, 980, 2070, 1270, 90, 160, 0, 22, .5), (1990, 690, 1965, 1010, 70, 70, 0, 13, .8), (1610, 900, 1590, 1345, 90, 130, 0, 10, .15)],
    "rukia": [(1530, 300, 1400, 480, 85, 100, 0, 11, 0), (1480, 700, 1425, 850, 45, 55, 0, 9, .35), (1830, 620, 1870, 770, 40, 60, 0, 10, .6), (1470, 950, 1310, 1180, 60, 110, 0, 17, .2), (1516, 715, 1485, 800, 24, 32, 0, 9, .5), (1530, 1000, 1360, 1140, 50, 70, 0, 8, .7), (1880, 990, 1965, 1100, 45, 50, 0, 8, .1), (1600, 1000, 1580, 1225, 30, 36, 0, 7, .3), (1672, 1000, 1680, 1205, 28, 32, 0, 7, .55)],
    "vera": [(1500, 260, 1320, 700, 85, 150, 0, 19, 0), (1760, 260, 1890, 690, 75, 130, 0, 17, .5), (1620, 180, 1700, 110, 60, 70, 0, 5, .3), (1400, 940, 1280, 1345, 60, 110, 0, 14, .2), (1780, 950, 1930, 1345, 60, 120, 0, 15, .65)],
    "crow": [(1410, 448, 1260, 868, 70, 75, 0, 14, 0), (1760, 400, 1790, 728, 45, 75, 0, 16, .45), (1575, 310, 1555, 455, 36, 48, 0, 7, .2), (1260, 888, 1205, 1188, 70, 70, 0, 8, .6), (1190, 1180, 1150, 1345, 30, 60, 0, 10, .3), (1792, 1088, 1800, 1345, 20, 40, 0, 9, .8), (1890, 968, 1910, 1218, 90, 130, 0, 6, .35)],
}
# what stays still inside a swing: x, y -> x, y, half width (arms, hands, faces, weapons)
STILL = {
    "rukia": [(1300, 100, 1275, 1349, 72), (1390, 560, 1290, 740, 85), (1290, 740, 1520, 660, 62), (1420, 540, 1600, 530, 45), (1652, 408, 1530, 610, 26), (1652, 410, 1850, 375, 30), (1640, 330, 1650, 400, 80), (1870, 330, 1930, 620, 70)],
    "maiko": [(1965, 280, 1970, 420, 75), (1970, 420, 2000, 640, 62), (1342, 830, 1345, 1030, 58), (1345, 1040, 1370, 1240, 62), (1680, 190, 1690, 230, 85)],
    "shigure": [(1180, 660, 1480, 715, 42), (1480, 715, 1770, 780, 38), (1770, 780, 2100, 880, 50), (1760, 850, 2060, 920, 34), (1595, 260, 1595, 340, 75), (1300, 560, 1290, 700, 65), (1960, 700, 1860, 800, 55)],
    "vera": [(1690, 590, 2065, 55, 42), (1600, 760, 1700, 590, 70), (1530, 325, 1480, 420, 42), (1480, 420, 1440, 540, 70), (1400, 590, 1360, 690, 85), (1590, 260, 1600, 380, 85), (1810, 490, 1830, 540, 65), (1840, 620, 1830, 760, 85)],
    "crow": [(1660, 298, 1670, 408, 85), (1370, 608, 1360, 838, 72), (1460, 448, 1720, 738, 75), (1760, 688, 1920, 948, 55), (1440, 282, 1580, 250, 52), (1695, 245, 1855, 236, 52)],  # the last two: her horns, hard bone
}
BREATH = {"zitch": (520, 860), "maiko": (560, 900), "shigure": (480, 860), "rukia": (500, 860), "vera": (500, 880), "crow": (508, 888)}  # shoulders, hips
# what the click pushes out of place: x, y, radius x, radius y, by dx, dy. Ears also flick now and then at rest
PRESS = {"rukia": [(1516, 118, 84, 124, -20, 40), (1812, 180, 84, 112, 22, 34)], "shigure": [(1512, 128, 64, 80, -7, 20), (1668, 122, 64, 80, 9, 20)]}
# the places the click's painted pieces hang on
PLACE = {
    "maiko": "h: 213, arm: { palm: [1965, 345], wrist: [1970, 430], elbow: [2002, 640], tail: [2335, 395, 250, -520] }",
    "shigure": "fur: [[1330, 360, -1, -.7], [1450, 270, -.5, -1], [1240, 440, -1, -.3], [1250, 1020, -1, -.3], [1980, 1060, 1, -.6], [2060, 1200, 1, -.3]], cut: [1640, 745, .2, 2000]",
    "rukia": "mid: [1610, 640], claw: [2080, 560, 620, 165], bone: [[1610, 760, -1.25, 540, 0], [1610, 760, -.86, 660, 1], [1610, 760, -.5, 730, 2], [1610, 760, .02, 690, 3], [1610, 760, .5, 740, 4], [1610, 760, .88, 650, 5], [1610, 760, 1.25, 540, 0]]",
    "vera": "gun: [2066, 54, -.947, 430]",
    "crow": "mid: [1630, 688], from: [[1320, 448, -1, -.5], [1780, 448, 1, -.5], [1290, 688, -1, 0], [1820, 688, 1, 0], [1440, 390, -.5, -1], [1760, 330, .6, -1]]",
}
LEAN = {"zitch": [4.7, .2], "maiko": [4.9, .5], "shigure": [5.0, .6], "rukia": [4.6, .35], "vera": [4.7, .45], "crow": [5.0, .15]}
LIGHT = dict(zitch="#e05ad0", maiko="#ff2440", shigure="#7fe6ff", rukia="#ff5a48", vera="#ff3f92", crow="#a6ff2e")
# the face itself (brow to chin): middle x, y, radius x, y. Only this oval changes on a click, with a soft rim; hair, horns, crown, ears and hands stay the live picture
FACE = dict(zitch=(1585, 310, 62, 86), maiko=(1688, 203, 66, 88), shigure=(1588, 308, 60, 86), rukia=(1660, 358, 82, 92), vera=(1602, 310, 76, 94), crow=(1665, 328, 82, 112))
# second colours: hue in the middle, half width, soft edge, least colour from..to, new hue, colour x, light x(, not above this colour from..to)
TURN = {
    "zitch": [(14, 15, 6, .52, .64, 312, 1.15, 1.25)], "maiko": [(318, 24, 10, .38, .52, 354, 1.25, 1.02), (275, 30, 10, .12, .3, 352, 1.8, .9)], 
    "shigure": [], "rukia": [], "vera": [(335, 24, 10, .30, .44, 356, 1.25, .90)], "crow": [(100, 32, 12, .18, .30, 86, 1.35, 1.55)]}
KEEP = {
    "zitch": [(1572, 336, 1606, 360)],  # boxes that keep their painted colours (faces, skin): x0, y0, x1, y1
    "shigure": [(1540, 220, 1690, 380)], "crow": [(1580, 228, 1740, 438)]}
HORNS = {  # hard bone: keeps its painted colour too (outlines on the 2400 x 1350 picture)
    "crow": [[(1438, 277), (1452, 283), (1475, 281), (1500, 273), (1528, 270), (1545, 278), (1556, 296), (1564, 262), (1545, 250), (1525, 242), (1505, 244), (1485, 252), (1465, 268)],
             [(1849, 236), (1835, 243), (1775, 248), (1752, 252), (1738, 268), (1730, 284), (1716, 262), (1722, 240), (1740, 222), (1762, 215), (1785, 219), (1810, 230)]]}

# cloth that turns as one whole piece inside these outlines, folds and highlights too (else it turned in blotches): outlines, then the same numbers as TURN
PART = {
    "zitch": [([[(1670, 416), (1893, 373), (1979, 535), (1970, 973), (1779, 973), (1608, 745), (1608, 602), (1731, 459)], [(1665, 1340), (1836, 1097), (1955, 1340)], [(1160, 573), (1227, 573), (1284, 697), (1331, 697), (1331, 783), (1160, 783)], [(1189, 1340), (1227, 1135), (1265, 1135), (1236, 1340)], [(1634, 385), (1695, 385), (1695, 423), (1634, 423)]], (16, 15, 6, .44, .54, 312, 1.25, 1.25, 0, .62))],  # the darker half of every stitch (only dark paint: not skin, not the coat)
    "vera": [([[(1150, 560), (2100, 560), (2100, 1350), (1150, 1350)]], (325, 33, 8, .12, .24, 356, 1.25, .92))],  # lilac lights on the coat and trousers
    "rukia": [([[(1638, 386), (1678, 388), (1674, 434), (1638, 434)], [(1300, 689), (1362, 689), (1387, 683), (1423, 668), (1474, 632), (1512, 690), (1534, 698), (1502, 814), (1446, 792), (1351, 800), (1305, 782)], [(1634, 394), (1672, 388), (1600, 510), (1548, 612), (1518, 612), (1530, 590), (1563, 531), (1600, 470)],
                [(1560, 625), (1665, 588), (1741, 574), (1800, 580), (1802, 606), (1741, 596), (1670, 612), (1565, 648)], [(1644, 390), (1740, 392), (1840, 362), (1900, 328), (1925, 325), (1978, 500), (1978, 515), (1885, 554), (1868, 540), (1866, 450), (1845, 390), (1750, 424), (1655, 428)],
                [(1500, 838), (1530, 844), (1600, 859), (1682, 872), (1718, 881), (1745, 930), (1790, 900), (1800, 860), (1880, 843), (1890, 960), (1990, 1120), (1960, 1150), (1250, 1180), (1250, 1050), (1440, 970)]], (216, 34, 14, .13, .24, 2, 1.25, 1.15))],
    "shigure": [([[(1225, 640), (1226, 631), (1234, 621), (1249, 614), (1264, 613), (1281, 618), (1288, 624), (1288, 614), (1289, 603), (1301, 574), (1304, 568), (1310, 573), (1310, 594), (1296, 620), (1293, 626), (1294, 644), (1290, 640), (1287, 631), (1277, 626), (1264, 621), (1249, 623), (1237, 629), (1231, 639), (1229, 650)], [(1881, 750), (1889, 744), (1901, 744), (1917, 751), (1928, 764), (1933, 777), (1930, 788), (1924, 797), (1912, 799), (1920, 791), (1922, 778), (1917, 768), (1908, 759), (1896, 751), (1884, 751)], [(1431, 735), (1480, 735), (1780, 770), (1770, 815), (1640, 830), (1640, 912), (1431, 912)], [(1378, 965), (1432, 965), (1432, 1118), (1378, 1118)]], (358, 22, 8, .22, .36, 192, .80, 1.45))]}  # bow, sash, lining, wrist bands: never his skin
SKIN = {"zitch": [[(1664, 288), (1704, 288), (1704, 345), (1648, 345), (1648, 322), (1664, 318)], [(1578, 375), (1632, 372), (1632, 393), (1590, 396)], [(1703, 858), (1734, 858), (1734, 897), (1703, 897)]]}  # ear, jaw, inside of the cuff: their brown shade is no stitch
PAINTED = {"crow": [[(1244, 1152), (1289, 1040), (1320, 975), (1393, 912), (1440, 882), (1511, 850), (1560, 836), (1615, 828), (1689, 820), (1740, 850), (1770, 900), (1785, 960), (1775, 1040), (1745, 1120), (1740, 1240), (1735, 1350), (1250, 1350)]]}  # her trousers keep their colour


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
TIPS = {"vera": [[(1369, 382), (1387, 390), (1417, 406), (1449, 402), (1442, 428), (1427, 455), (1412, 486), (1394, 511), (1364, 544), (1357, 516), (1336, 521), (1298, 557), (1298, 592), (1270, 572), (1280, 531), (1308, 501), (1311, 483), (1321, 458), (1387, 440), (1371, 415)], [(1552, 85), (1580, 85), (1580, 113), (1552, 123), (1540, 158), (1517, 217), (1524, 234), (1517, 242), (1481, 283), (1451, 283), (1448, 217), (1466, 141)], [(1257, 630), (1313, 614), (1316, 670), (1303, 716), (1321, 736), (1361, 731), (1394, 726), (1412, 812), (1382, 812), (1316, 792), (1270, 701)]]}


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
