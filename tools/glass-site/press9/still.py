"""A delivered still (2400 x 1350, clear ground) into lh16/<folder>/IDspw-960/1600/2400.webp.   python3 still.py kael FILE.png h32

Kael's still had bits of its old slate blue backdrop left in the holes of the cape, along the top of the shoulders and between two locks: those are cut out."""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")) + "/"


def backdrop(a):
    R, G, B, A = [a[..., i].astype(np.float32) for i in range(4)]; seed = (B - R > 12) & (G - R > 2) & (A > 30); may = (B - R > 3) & (G - R > -3) & (a[..., :3].max(2) < 88) & (A > 8); may[560:] = False; seed &= may
    l, n = nd.label(may, np.ones((3, 3))); z = nd.sum(seed, l, range(1, n + 1)); m = np.isin(l, 1 + np.where(z >= 3)[0]); m = nd.binary_fill_holes(nd.binary_closing(m, iterations=3) & (may | m)) | m; near = nd.binary_dilation(m, iterations=8); left = (A > 20) & ~nd.binary_dilation(m, iterations=1); m |= near & left & ~nd.binary_opening(left, iterations=2) & (a[..., :3].max(2) < 110) & (R < G + 14); k = np.clip(nd.gaussian_filter(nd.binary_dilation(m, iterations=1).astype(np.float32), .7) * 1.2, 0, 1); print("backdrop cut out: %d px" % m.sum()); a = a.copy(); A = np.round(A * (1 - k)); l, n = nd.label(A > 12); z = nd.sum(A > 12, l, range(1, n + 1)); A[np.isin(l, 1 + np.where(z < 60)[0]) & nd.binary_dilation(m, iterations=8)] = 0; a[..., 3] = A; return a


h, f, d = sys.argv[1:]; a = np.asarray(Image.open(f).convert("RGBA")); assert a.shape == (1350, 2400, 4); a = backdrop(a) if h == "kael" else a; os.makedirs(ROOT + f"lh16/{d}", exist_ok=True)
for w in (960, 1600, 2400): Image.fromarray(a).resize((w, w * 9 // 16), Image.LANCZOS).save(ROOT + f"lh16/{d}/{h}spw-{w}.webp", "WEBP", quality=92, alpha_quality=100, method=6)
