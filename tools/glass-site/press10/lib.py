"""Cut painted sheets into pieces and pack them (press10: the resting effects of the six new Hunters, the click moments of the sixteen)."""
import numpy as np, cv2, os
from PIL import Image
from scipy import ndimage as nd
R = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..")) + "/"
def rd(p): return np.asarray(Image.open(p).convert("RGBA")).astype(np.float32)
def sv(a, p, q=90): Image.fromarray(np.clip(np.round(a), 0, 255).astype(np.uint8)).save(p, "WEBP", quality=q, method=6, alpha_quality=95)
def bleed(a): # colour under the clear part = nearest painted colour, so no edge ever shows a foreign fringe
    m = a[..., 3] > 200
    if not m.any(): m = a[..., 3] > 40
    if not m.any(): return a
    i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); near = a[i[0], i[1], :3]; w = np.clip(a[..., 3:] / 255 * 4 - .2, 0, 1); b = a.copy(); b[..., :3] = a[..., :3] * w + near * (1 - w); return b
def glow(p): # painted light on black: how bright it is = how solid it is
    a = rd(p); v = a[..., :3].max(-1, keepdims=True); al = np.clip((v - 10) / 200, 0, 1) ** .8; a[..., :3] = np.clip(a[..., :3] / np.maximum(al, .02), 0, 255); a[..., 3:] = al * 255; return a
def parts(a, grow=9, least=300):
    l, n = nd.label(nd.binary_dilation(a[..., 3] > 40, iterations=grow)); o = []
    for i, s in enumerate(nd.find_objects(l)):
        q = a[s].copy(); q[..., 3] *= (l[s] == i + 1)
        if (q[..., 3] > 128).sum() < least: continue
        ys, xs = np.where(q[..., 3] > 6); q = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; o.append((s[0].start + ys.min(), s[1].start + xs.min(), q))
    return o
def rows(o, gap=110): # reading order
    o = sorted(o, key=lambda e: e[0] + e[2].shape[0] / 2); Q = []
    for e in o:
        c = e[0] + e[2].shape[0] / 2
        if Q and c - Q[-1][0] < gap: Q[-1][1].append(e)
        else: Q.append([c, [e]])
    return [q[2] for r in Q for q in sorted(r[1], key=lambda e: e[1])]
def sc(q, k):
    if k == 1: return q
    pm = q.copy(); pm[..., :3] *= q[..., 3:] / 255; pm = cv2.resize(pm, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); al = np.maximum(pm[..., 3:] / 255, 1e-3); pm[..., :3] = np.clip(pm[..., :3] / al, 0, 255); return pm
def pack(sp, W, top=None, pad=16):
    idx = sorted(range(len(sp)), key=lambda i: -sp[i].shape[0]); x = y = pad; h = 0; pos = [None] * len(sp)
    if top is not None: y = top.shape[0] + pad
    for i in idx:
        q = sp[i]; assert q.shape[1] + 2 * pad <= W, (i, q.shape)
        if x + q.shape[1] + pad > W: x = pad; y += h + pad; h = 0
        pos[i] = [x, y, q.shape[1], q.shape[0]]; x += q.shape[1] + pad; h = max(h, q.shape[0])
    H = (y + h + pad + 3) // 4 * 4; A = np.zeros((H, W, 4), np.float32)
    if top is not None: A[:top.shape[0]] = top
    for q, p in zip(sp, pos): A[p[1]:p[1] + p[3], p[0]:p[0] + p[2]] = q
    return A, [W, H], pos
def grade(a, lo, mid, hi, k=1.0, gain=1.0): # the same painting in another light: dark, middle and bright tone are given, k = how much of it
    y = (a[..., :3] @ np.array([.3, .55, .15], np.float32) / 255 * gain)[..., None].clip(0, 1); lo, mid, hi = (np.array(c, np.float32) for c in (lo, mid, hi))
    g = np.where(y < .5, lo + (mid - lo) * y * 2, mid + (hi - mid) * (y - .5) * 2); b = a.copy(); b[..., :3] = a[..., :3] * (1 - k) + g * k; return b
