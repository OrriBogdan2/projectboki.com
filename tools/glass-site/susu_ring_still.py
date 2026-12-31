"""Bake Susu's first pose from the shipped textures. Run with venv-img Python."""
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
FX = ROOT / "fx1"
W, H, SS = 700, 1270, 2
n0 = 216
K = np.array([(233, 226), (158, 250), (98, 310), (104, 392), (152, 462), (227, 519), (305, 564), (387, 606), (465, 650), (540, 694),
              (606, 726), (650, 716), (664, 658), (654, 584), (630, 512), (594, 440), (545, 368), (484, 305), (415, 254), (328, 228)], float)


def catmull_rom(K, n):
    N = len(K); t = np.arange(n) / n * N; i = t.astype(int); f = (t - i)[:, None]
    a, b, c_, d_ = K[(i - 1) % N], K[i % N], K[(i + 1) % N], K[(i + 2) % N]
    return .5 * (2 * b + (c_ - a) * f + (2 * a - 5 * b + 4 * c_ - d_) * f * f + (3 * b - a - 3 * c_ + d_) * f ** 3)


c = catmull_rom(K, n0)
known = {0: 32, 1: 38, 2: 46, 3: 48, 4: 49, 5: 50, 6: 51, 7: 51, 8: 50, 9: 42, 10: 28, 11: 24, 12: 31, 13: 39, 14: 40, 15: 38, 16: 34, 17: 30, 18: 28, 19: 28}
h = np.interp(np.arange(n0) / n0 * len(K), list(range(len(K) + 1)), [known[i % len(K)] for i in range(len(K) + 1)]) * 0.93
# resample the loop evenly by length
M = 720
d = np.linalg.norm(np.roll(c, -1, 0) - c, axis=1); s = np.concatenate([[0], np.cumsum(d)]); LEN = s[-1]
q = np.linspace(0, LEN, M, endpoint=False)
C = np.stack([np.interp(q, s, np.append(c[:, a], c[0, a])) for a in (0, 1)], 1)
k = np.hanning(9); k /= k.sum()
C = np.stack([np.convolve(np.tile(C[:, a], 3), k, 'same')[M:2 * M] for a in (0, 1)], 1)
HW = np.interp(q, s, np.append(h, h[0]))
sn = q / LEN                                     # 0..1 round the loop


def near(p):
    return sn[np.argmin(np.linalg.norm(C - np.array(p), axis=1))]


HL, HR = near((92, 330)), near((640, 726))       # where each hand holds it


def gap(a, b):
    x = np.abs(a - b) % 1.0
    return np.minimum(x, 1 - x)


free = np.clip(np.minimum(gap(sn, HL), gap(sn, HR)) / 0.13, 0, 1)
free = 0.10 + 0.90 * free * free * (3 - 2 * free)   # the hands let it slide but hold its place

# in her hands the rope lies on the palm (live.js ringprep does the same)
C0 = C.copy()
for p_, reach, dx, dy in (((101, 392), 130, -12, 1), ((612, 727), 90, 1, 5)):
    z = np.minimum(1, gap(sn, sn[np.argmin(np.linalg.norm(C0 - np.array(p_), axis=1))]) * LEN / reach)
    C = C + ((1 - z * z) ** 2)[:, None] * np.array([dx, dy])

tile = np.array(Image.open(FX / 'susu15-t.webp'), np.float32)
PITCHES, REP = 3, 4


def pose():
    """At zero seconds only the phase offsets remain."""
    w = 2 * np.pi * sn
    wave = 15 * np.sin(3 * w) + 8 * np.sin(5 * w + 1.1) + 7 * np.sin(2 * w + 2.3)
    sag = np.sin(.6) + .35 * np.sin(2.)
    lag = np.sin(-.7) + .35 * np.sin(.8)
    tan = np.roll(C0, -2, 0) - np.roll(C0, 2, 0); tan /= np.linalg.norm(tan, axis=1)[:, None]
    nor = np.stack([-tan[:, 1], tan[:, 0]], 1)
    P = C + nor * (wave * free)[:, None]
    P[:, 1] += 7 * sag * free
    P[:, 0] += 4 * lag * free
    # mochi: where the rope is stretched it goes thinner, where it bunches it swells
    fat = 1 + 0.085 * np.sin(3 * w + 1.9) * free + 0.05 * np.sin(6 * w + .4) * free
    seg = np.linalg.norm(np.roll(P, -1, 0) - P, axis=1)
    stretch = np.convolve(np.tile(seg / (LEN / M), 3), np.ones(31) / 31, 'same')[M:2 * M]
    fat = 1 + (fat - 1) * free
    fat = fat / np.sqrt(np.clip(stretch, .8, 1.25))
    # how far the pattern has travelled: a steady turn with a soft pull in it
    roll = 0.02 * np.sin(1.)
    w_ = HW * fat                               # never wider than the bend it lies in, so slices cannot cross
    a_ = np.unwrap(np.arctan2(*(np.roll(P, -6, 0) - np.roll(P, 6, 0)).T[::-1]))
    cur = np.abs(np.convolve(np.tile(np.angle(np.exp(1j * (np.roll(a_, -6) - np.roll(a_, 6)))), 3), np.ones(15) / 15, 'same')[M:2 * M]) / (12 * LEN / M)
    lim = 0.92 / np.maximum(cur, 1e-4)
    w_ = np.minimum(w_, lim)
    k_ = np.hanning(61); k_ /= k_.sum()
    w_ = np.minimum(np.convolve(np.tile(w_, 3), k_, 'same')[M:2 * M], w_ + 3)
    return P, w_, roll


def look(tt, x, y):
    x = np.clip(x, 0, tt.shape[1] - 1.001); y = np.clip(y, 0, tt.shape[0] - 1.001)
    i, k = x.astype(int), y.astype(int); a, b = (x - i)[:, None], (y - k)[:, None]
    return (tt[k, i] * (1 - a) + tt[k, i + 1] * a) * (1 - b) + (tt[k + 1, i] * (1 - a) + tt[k + 1, i + 1] * a) * b


def strip(P, w, roll, i0, i1):
    """RGBA picture of the rope between nodes i0..i1 (may wrap), drawn quad by quad at SS size."""
    Wd, Hd = W * SS, H * SS
    col = np.zeros((Hd, Wd, 3), np.float32); al = np.zeros((Hd, Wd), np.float32)
    idx = np.arange(i0, i1 + 1)
    p = P[idx % M]
    tan = np.roll(P, -3, 0) - np.roll(P, 3, 0); tan /= np.linalg.norm(tan, axis=1)[:, None]
    k9 = np.hanning(33); k9 /= k9.sum()          # neighbouring slices share a direction: no pinch in the tight corner, no saw edge
    tan = np.stack([np.convolve(np.tile(tan[:, a], 3), k9, 'same')[M:2 * M] for a in (0, 1)], 1); tan /= np.linalg.norm(tan, axis=1)[:, None]
    nor = np.stack([-tan[:, 1], tan[:, 0]], 1)[idx % M]
    u = (idx / M * REP)                          # in tiles
    # rasterise u and v (across, -1..1) as maps, then look the pattern up once
    mu = np.full((Hd, Wd), np.nan, np.float32); mv = np.zeros((Hd, Wd), np.float32); ang = np.zeros((Hd, Wd), np.float32)
    for a in range(len(idx) - 1):
        e = 1.12
        ww0, ww1 = w[idx[a] % M] * e, w[idx[a + 1] % M] * e
        A0, A1 = p[a] - nor[a] * ww0, p[a] + nor[a] * ww0
        B0, B1 = p[a + 1] - nor[a + 1] * ww1, p[a + 1] + nor[a + 1] * ww1
        quad = np.array([A0, A1, B1, B0]) * SS
        x0, y0 = np.floor(quad.min(0)).astype(int) - 1; x1, y1 = np.ceil(quad.max(0)).astype(int) + 2
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, Wd), min(y1, Hd)
        if x1 <= x0 or y1 <= y0:
            continue
        gy, gx = np.mgrid[y0:y1, x0:x1]
        Hm = cv2.getPerspectiveTransform(quad.astype(np.float32), np.float32([[0, -e], [0, e], [1, e], [1, -e]]))
        den = Hm[2, 0] * gx + Hm[2, 1] * gy + Hm[2, 2]
        uu = (Hm[0, 0] * gx + Hm[0, 1] * gy + Hm[0, 2]) / den
        vv = (Hm[1, 0] * gx + Hm[1, 1] * gy + Hm[1, 2]) / den
        m = (uu >= -0.02) & (uu <= 1.02) & (np.abs(vv) <= e)
        mu[y0:y1, x0:x1][m] = (u[a] + uu * REP / M)[m]
        mv[y0:y1, x0:x1][m] = vv[m]
        ang[y0:y1, x0:x1][m] = np.arctan2(nor[a][1], nor[a][0])
    on = ~np.isnan(mu)
    U = mu[on] - roll; V = mv[on]
    # the outline follows the strands: each lobe bulges past the edge and tucks in between
    ph = 2 * np.pi * PITCHES * 2 * U
    edge = np.where(V > 0, 1 + 0.085 * np.cos(ph + 2.4), 1 + 0.085 * np.cos(ph + 0.4))
    V2 = V / edge
    px = (U % 1.0) * tile.shape[1]
    py = (V2 * .47 + .5) * tile.shape[0] - .5
    samp = look(np.concatenate([tile, tile[:, :2]], 1), px, py)
    # light stays put while the rope turns: lit from the upper left, darker underneath, a soft gloss that rides the bends
    a = ang[on]
    vz = np.sqrt(np.clip(1 - V2 * V2, 0, 1))
    nx, ny = np.cos(a) * V2, np.sin(a) * V2
    lam = np.clip(nx * -0.35 + ny * -0.60 + vz * 0.72, 0, 1)
    shade = 0.62 + 0.52 * lam
    gloss = np.clip(nx * -0.30 + ny * -0.52 + vz * 0.80, 0, 1) ** 26 * 0.30
    samp = samp * shade[:, None] + 255 * gloss[:, None] * np.array([1.0, .97, .92])
    col[on] = np.clip(samp, 0, 255)
    al[on] = np.clip((1 - np.abs(V2)) * 40 * SS / 2, 0, 1)
    col = cv2.resize(col * al[..., None], (W, H), interpolation=cv2.INTER_AREA)
    al = cv2.resize(al, (W, H), interpolation=cv2.INTER_AREA)
    return col, al                               # premultiplied



def ring():
    P, width, roll = pose()
    left, right = round(HL * M), round(HR * M)
    back, ba = strip(P, width, roll, right + 10, left + M + 6)
    front, fa = strip(P, width, roll, left - 14, right + 18)
    body, hands, shade = np.array(Image.open(FX / 'susu16-k.webp').convert('RGB'), np.float32).transpose(2, 0, 1) / 255  # susu-hand.py
    shadow = cv2.GaussianBlur(np.roll(fa, (15, 6), (0, 1)), (0, 0), 9) * body * (1 - hands) * .42
    rgb = shadow[..., None] * [92, 34, 52]
    alpha = shadow
    for col, coverage, mask in [(back, ba, body), (front, fa, hands)]:
        a = coverage * (1 - mask)
        rgb = rgb * (1 - a[..., None]) + col * (1 - mask[..., None]) * (1 - shade[..., None] * [.50, .64, .62])
        alpha = alpha * (1 - a) + a
    rgba = np.dstack((rgb / np.maximum(alpha[..., None], 1e-6), alpha * 255))
    return Image.fromarray(np.clip(rgba.round(), 0, 255).astype('uint8'))


def bake():
    live = (ROOT / 'js/glass/live.js').read_text()
    data = json.JSONDecoder().raw_decode(live.split('var DATA = ')[1])[0]['susu']
    pos = tuple(data['g'][:2])
    figure = Image.new('RGBA', (2400, 1350))
    figure.alpha_composite(Image.open(FX / 'susu15-g.webp'), pos)
    atlas = Image.open(FX / 'susu15-s.webp')
    sprinkles = Image.new('RGBA', figure.size)
    for layer in data['L']:
        if layer['t'] == 'R':
            figure.alpha_composite(ring(), pos)
        elif layer['t'] in ('f', 'p'):
            x, y, w, h = layer['a']
            dest = sprinkles if layer['t'] == 'p' else figure
            piece = atlas.crop((x, y, x + w, y + h))
            dest.alpha_composite(piece.resize(layer['d'][2:], Image.LANCZOS), tuple(layer['d'][:2]))

    background = Image.open(FX / 'b12/sususpw-2400.webp').convert('RGBA')
    plate = Image.alpha_composite(background, figure).convert('RGB')
    art = ROOT / 'assets/img/hunters'
    for w in (960, 1600, 2400):
        name = f'sususpw-{w}.webp'
        size = (w, w * 9 // 16)
        fg = figure.resize(size, Image.LANCZOS)
        fg.save(ROOT / 'lh16/h2' / name, quality=93)  # build.py FIGV
        splash = Image.alpha_composite(plate.convert('RGBA'), sprinkles).convert('RGB')
        splash.resize(size, Image.LANCZOS).save(art / name, quality=93)
        content = (art / name).read_bytes()
        digest = hashlib.md5(content).hexdigest()[:10]
        (art / 'h' / name.replace('.webp', f'.{digest}.webp')).write_bytes(content)


if __name__ == '__main__':
    bake()
