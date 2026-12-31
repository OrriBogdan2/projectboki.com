"""Gil's face for the click reaction: the laugh closes into a sly clamped grin, in three steps.
    python3 tools/glass-site/gil-press.py HEAD.png SLY.png
HEAD/SLY: the stage picture's crop (1440, 60, 512, 512) at double size, laughing and sly."""
import importlib.util, json, os, sys
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
R1, CROP, RECT = os.path.join(ROOT, "fx1", "r1"), (1440, 60), (1480, 143, 384, 384)
calm, sly = (cv2.imread(p)[..., ::-1].copy() for p in sys.argv[1:3])
# the slit in his lip and the chipped tooth, closed as in the figure (gil-cut.py)
spec = importlib.util.spec_from_file_location("cut", os.path.join(os.path.dirname(os.path.abspath(__file__)), "gil-cut.py")); cut = importlib.util.module_from_spec(spec); spec.loader.exec_module(cut)
sq = np.s_[CROP[1]:CROP[1] + 512, CROP[0]:CROP[0] + 512]
lip = cv2.GaussianBlur(cut.poly((1733, 370), (1762, 370), (1762, 410), (1733, 415), k=2), (0, 0), 1)[sq][..., None] * (cut.paint - cut.still)[sq]
calm = np.clip(calm + cv2.resize(lip, (1024, 1024), interpolation=cv2.INTER_CUBIC) + .5, 0, 255).astype(np.uint8)
# face, neck and collar; the fins stay out (they are moving pieces drawn on top)
FACE = [(316, 446), (345, 418), (400, 402), (470, 412), (540, 432), (610, 448), (662, 456), (690, 462), (688, 505), (676, 545), (682, 575), (678, 606), (655, 640), (668, 668), (662, 700), (640, 712), (600, 716), (545, 752), (480, 782), (420, 802),
        (375, 800), (345, 770), (322, 725), (306, 660), (300, 600), (312, 560), (300, 520), (303, 480)]
mask = np.zeros((1024, 1024), np.uint8)
cv2.fillPoly(mask, [np.array(FACE, np.int32)], 255)
mask = cv2.GaussianBlur(mask, (0, 0), 2.5)
# where the big open jaw and the round eye were, there is backdrop now: the pressed backdrop's own colours
back = cv2.resize(np.asarray(Image.open(os.path.join(R1, "gill14spw-2400.webp")).convert("RGB"))[CROP[1]:CROP[1] + 512, CROP[0]:CROP[0] + 512], (1024, 1024), interpolation=cv2.INTER_CUBIC)
yy, xx = np.mgrid[0:1024, 0:1024]
s = sly.astype(np.int32)
grey = (np.ptp(s, axis=2) < 34) & (s.mean(2) > 105) & (xx > 630) & (yy > 642)
navy = (s[..., 2] > s[..., 1] + 14) & (s.mean(2) < 70) & (xx > 664) & (yy > 480) & (yy < 600)
back = np.where((xx > 660)[..., None] & (yy < 620)[..., None], np.array([59, 46, 55]), back)  # beside the eye the stage's own light lies over the backdrop: the colour seen there
navy |= (cv2.dilate(navy.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0) & (s.mean(2) < 60) & (xx > 672)
hole = cv2.morphologyEx((grey | navy).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
hole = cv2.GaussianBlur(cv2.dilate(hole, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1)[..., None]
sly = np.clip(sly * (1 - hole) + back * hole, 0, 255).astype(np.uint8)
flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
ga, gb = (cv2.cvtColor(i, cv2.COLOR_RGB2GRAY) for i in (calm, sly))
ab, ba = flow.calc(ga, gb, None), flow.calc(gb, ga, None)
Y, X = np.mgrid[0:1024, 0:1024].astype(np.float32)
x0, y0 = (RECT[0] - CROP[0]) * 2, (RECT[1] - CROP[1]) * 2
for n, t in enumerate((.4, .75, 1.0), 1):
    a = cv2.remap(calm, X - ab[..., 0] * t, Y - ab[..., 1] * t, cv2.INTER_CUBIC).astype(np.float32)
    b = cv2.remap(sly, X - ba[..., 0] * (1 - t), Y - ba[..., 1] * (1 - t), cv2.INTER_CUBIC).astype(np.float32)
    w = t * t * (3 - 2 * t)
    c = np.dstack([a * (1 - w) + b * w, mask])[y0:y0 + 768, x0:x0 + 768]
    c = cv2.resize(c, (384, 384), interpolation=cv2.INTER_AREA)
    Image.fromarray(np.clip(c + .5, 0, 255).astype(np.uint8), "RGBA").save(os.path.join(R1, f"gill14-{n}.webp"), "WEBP", quality=93, alpha_quality=100, method=6)
p = os.path.join(R1, "react.json")
rows = open(p).read().split("\n")
for i, l in enumerate(rows):
    if l.startswith('"gill":'):
        d = json.loads(l[7:].rstrip(","))
        d["on"] = 1; d["nm"] = "gill14"  # nm: the files' own name; over the body, under the fins
        rows[i] = '"gill":' + json.dumps(d, separators=(",", ":")) + ("," if l.endswith(",") else "")
        print("gill row")
open(p, "w").write("\n".join(rows)); json.loads("\n".join(rows))
