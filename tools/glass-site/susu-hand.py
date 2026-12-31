"""Susu's hands and the ring: her fingers lie in front of the rope, her palms behind it (owner 12-31 "the ring should go through her fingers").
    python3 tools/glass-site/susu-hand.py
Writes fx1/susu16-k.webp for the ring's draw (live.js) and its still (susu_ring_still.py), cut from the outline of her own live picture:
r = her whole body (hides the far side of the ring), g = what lies in front of the rope in her hands, b = the shade her fingers throw on the rope.
Nothing of her is painted here."""
import os
import cv2
import numpy as np
from PIL import Image

FX = os.path.join(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")), "fx1")
H, W, UP = 1270, 700, 8


def poly(*p):
    m = np.zeros((H * UP, W * UP), np.uint8)
    cv2.fillPoly(m, [np.round(np.array(p, float) * UP).astype(np.int32)], 255, cv2.LINE_AA)
    return cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


old = np.asarray(Image.open(os.path.join(FX, "susu15-k.webp")).convert("RGB"), np.float32) / 255
body, front = old[..., 0].copy(), old[..., 1].copy()
yy, xx = np.mgrid[0:H, 0:W]
up, low = (xx < 116) & (yy > 300) & (yy < 474), (xx > 578) & (yy > 640) & (yy < 800)
# at the fingers' soft outline the rope reaches right up to the skin: no line of wall between them
firm = np.clip(body * 2 - 1, 0, 1)
for where in (up, low):
    body[where] = firm[where]
front[low] = body[low]                              # the fist and the wrist above it
front[up] = np.minimum(old[..., 1], firm)[up]
# raised hand: right of this crease lie the palm and the ball of the thumb. The rope lies over them
palm = poly((63, 390.5), (57, 393.5), (55, 399), (53, 406), (51.5, 411), (54, 418), (57.5, 424), (64, 430), (72, 437.5), (80, 446), (86, 455), (91, 463), (99, 470), (125, 474), (125, 390.5))
# lower hand: the hollow between thumb and forefinger, with the palm in its shade. The rope runs through it
hollow = poly((616.5, 722.5), (621.5, 720), (625, 715.5), (629.5, 709.5), (635, 706.5), (642, 706), (650.5, 706.5), (648.5, 711), (644.5, 716), (640.5, 723.5), (632, 725.2), (624, 726.3), (616.5, 725.5))
chink = (xx > 612) & (xx < 632) & (yy > 717) & (yy < 730)   # the see-through chink between thumb and forefinger: the rope fills it
front[chink] = np.clip(body[chink] * 3.2 - 2.2, 0, 1)
front *= (1 - palm) * (1 - hollow)
# shade: close to the fingers, falling to the lower right like the rest of her light
near = np.zeros((H, W), np.float32); near[up | low] = front[up | low]
shade = np.maximum(cv2.GaussianBlur(near, (0, 0), 2.2), .8 * cv2.GaussianBlur(np.roll(near, (5, 4), (0, 1)), (0, 0), 5))
edge = cv2.GaussianBlur((up | low).astype(np.float32), (0, 0), 4)
shade = np.clip(shade * edge * 1.15, 0, 1)
deep = cv2.dilate(hollow, np.ones((7, 7)))                                  # inside the fist it is dark, darkest at the back
shade = np.maximum(shade, deep * np.clip(.62 + (xx - 632) * .012 + (712 - yy) * .015, .5, .95))
out = np.dstack([body, front, shade])
Image.fromarray((out * 255 + .5).astype(np.uint8)).save(os.path.join(FX, "susu16-k.webp"), "WEBP", lossless=True, quality=100, method=6)
print("susu16-k", os.path.getsize(os.path.join(FX, "susu16-k.webp")))
