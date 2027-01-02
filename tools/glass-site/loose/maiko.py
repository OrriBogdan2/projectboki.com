#!/usr/bin/env python3
"""Maiko's blood power (owner 01-01: "ONLY while pressed he may swell up on purpose with his blood power"): the lower half of fx1/maiko16-w.webp.
r, g = how far every place moves out at the height of the surge (shift / AM / 2): chest, shoulders and upper arms grow from the breastbone; the head and each hand with its
wrapped forearm move as one stiff piece; from the belt down nothing moves. One smooth field between them, so there is no local bulge. b = where his veins run (live.js, uv).
Run through loose.py: python3 loose.py bake maiko"""
import numpy as np, cv2, heapq
from PIL import Image
from scipy import ndimage as nd, sparse as sp
from scipy.sparse.linalg import spsolve
import loose
from loose import PW, PH, AM, smooth

W, H = 1200, 676; GROW = .085; C = (1640, 640)
HEAD, RIGHT, LEFT = (2, -11), (13, -5), (-13, 1)  # where the surge carries the head, his raised hand, his lowered hand (live.js `ride` = RIGHT, for the ribbon)
SWAY = [(1565, 248, 1451, 381, 62, 100, 0, 13, 0), (1784, 248, 1793, 410, 27, 48, 0, 9, .4), (1582, 424, 1608, 685, 40, 46, 0, 9, .2), (1746, 448, 1784, 714, 36, 42, 0, 9, .5), (1954, 732, 1969, 1051, 110, 124, 0, 16, .3),
        (1318, 790, 1290, 1094, 124, 124, 0, 12, .6), (1764, 828, 1802, 1340, 48, 86, 0, 16, .1), (1527, 942, 1413, 1350, 57, 114, 0, 11, .45), (1860, 970, 1916, 1350, 48, 76, 0, 9, .75)]


def parts(): return {n: np.asarray(Image.open(f"{loose.HERE}/maiko-parts.png")) == i for i, n in enumerate(("none", "skin", "hand", "face", "cloth", "wrap"))}  # 1200 x 675


def swell():
    P = parts(); w, h = 300, 169; k = PW / w; small = lambda m: cv2.resize(m.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); xx = (xx + .5) * k; yy = (yy + .5) * PH / h; wt = np.zeros((h, w)); U = np.zeros((h, w, 2))
    def put(m, u, a): m = m * a; U[:] = (U * wt[..., None] + np.stack(np.broadcast_arrays(*u), -1) * m[..., None]) / np.maximum(wt + m, 1e-9)[..., None]; wt[:] = wt + m
    body = small(P["skin"]); body = body * (yy > 340) * (xx < 1870); gx, gy = (xx - C[0]) * GROW, (yy - C[1]) * GROW * .8
    top = 1 - smooth(740, 890, yy); put(body, (gx * top, gy * top), .03)
    put(small(P["cloth"]) * (yy > 380) * (yy < 820) * (xx > 1240) * (xx < 1870), (gx * top, gy * top), .008)
    hand = small(P["hand"] | P["wrap"]); put(hand * (xx > 1700), RIGHT, 30); put(hand * (xx < 1700), LEFT, 30); put(small(P["face"]), HEAD, 30)
    put(((yy > 905) * (xx > 1470) * (xx < 2100)).astype(np.float32), (0, 0), 4); put((yy > 1290).astype(np.float32) * (1 - hand), (0, 0), 2)
    n = w * h; e = np.ones(n); d2 = lambda m: sp.diags([np.ones(m - 1), -2 * np.ones(m) + np.r_[1, np.zeros(m - 2), 1], np.ones(m - 1)], [-1, 0, 1]); L = sp.kron(sp.eye(h), d2(w)) + sp.kron(d2(h), sp.eye(w))
    A = (sp.diags(wt.ravel()) + 9 * (L.T @ L) + .002 * sp.eye(n) * 1e-3).tocsc(); u = np.stack([spsolve(A, (wt * U[..., i]).ravel()).reshape(h, w) for i in (0, 1)], -1).astype(np.float32)
    u = cv2.resize(u, (W, H), interpolation=cv2.INTER_CUBIC); big = lambda m: cv2.resize(m.astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR) > .5; xs = np.arange(W)[None] * 2
    for m, to in ((big(P["hand"] | P["wrap"]) & (xs > 1700), RIGHT), (big(P["hand"] | P["wrap"]) & (xs < 1700), LEFT), (big(P["face"]), HEAD)):  # exactly one move all over, with a soft way out round it
        g = smooth(26, 5, nd.distance_transform_edt(~m))[..., None]; u = u * (1 - g) + np.float32(to) * g
    return u


def veins():
    """branches that leave the heart and run over chest, shoulder, neck side and hands, thinner as they go; only on bare skin, never on the face"""
    P = parts(); bare = P["skin"] | P["hand"]; skin = nd.binary_erosion(bare, iterations=4); room = nd.distance_transform_edt(skin); rng = np.random.default_rng(5); S = skin.shape
    fine = lambda s: (lambda a: (a - a.mean()) / a.std())(nd.gaussian_filter(rng.random(S), s)); n = np.exp(1.0 * fine(3) + 1.0 * fine(8)); cost = np.where(skin, .15 + n + 3.0 / (1 + room), 400.0)
    def grow(src):  # the shortest ways over uneven ground wander and join like veins do
        D = np.full(S, np.inf); B = {src: None}; D[src] = 0; q = [(0.0, src)]
        while q:
            d, (y, x) = heapq.heappop(q)
            if d > D[y, x]: continue
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    Y, X = y + a, x + b
                    if (a or b) and 0 <= Y < S[0] and 0 <= X < S[1] and skin[Y, X]:
                        c = d + cost[Y, X] * (1.41 if a and b else 1) + .35 * rng.random()
                        if c < D[Y, X]: D[Y, X] = c; B[(Y, X)] = (y, x); heapq.heappush(q, (c, (Y, X)))
        return B
    K = 4; o = np.zeros((S[0] * K, S[1] * K), np.uint8); regions, k = nd.label(skin); heart = np.array((280, 814))
    for r in range(1, k + 1):
        ys, xs = np.where(regions == r)
        if len(ys) < 250: continue
        big = len(ys) > 4000; i = np.argmin(np.hypot(ys - heart[0], xs - heart[1])) if big else np.argmax(ys) if ys.mean() < 260 else np.argmin(ys); src = (int(ys[i]), int(xs[i])); B = grow(src); ends = []
        for j in rng.permutation(len(ys)):
            e = (int(ys[j]), int(xs[j]))
            if e in B and room[e] > (3 if big else 1.2) and all(np.hypot(e[0] - b, e[1] - c) > (19 if big else 9) for b, c in ends): ends.append(e)
        flow = {}
        for e in ends:
            while e is not None: flow[e] = flow.get(e, 0) + 1; e = B[e]
        pos = {e: np.float32(e) for e in flow}; kids = {}
        for e in flow:
            if B[e] is not None: kids.setdefault(B[e], []).append(e)
        for _ in range(14):  # the tree is smoothed as one, so branches stay joined
            pos = {e: p if e == src or e not in kids else .4 * p + .3 * pos[B[e]] + .3 * sum(pos[c] * flow[c] for c in kids[e]) / sum(flow[c] for c in kids[e]) for e, p in pos.items()}
        for e in flow:
            if B[e] is not None: a, b = pos[e], pos[B[e]]; cv2.line(o, (int(a[1] * K * 8), int(a[0] * K * 8)), (int(b[1] * K * 8), int(b[0] * K * 8)), 255, int(round(K * min(3.0, .55 + .42 * flow[e] ** .5))), cv2.LINE_AA, 3)
    v = cv2.resize(o.astype(np.float32) / 255, (S[1], S[0]), interpolation=cv2.INTER_AREA); g = nd.gaussian_filter(v, 5); edge = nd.gaussian_filter(nd.binary_erosion(bare, iterations=2).astype(np.float32), 1)
    return cv2.resize(np.clip(.9 * nd.gaussian_filter(v, .6) + .20 * g / g.max(), 0, 1) * edge, (W, H), interpolation=cv2.INTER_LINEAR)


def bake():
    u = swell(); low = np.full((H, W, 3), 128, np.float32); low[..., :2] += u / AM * 127 * .5; low[..., 2] = veins() * 255; print("maiko swells up to %.1f px" % np.hypot(u[..., 0], u[..., 1]).max())
    loose.bake("maiko", SWAY, low, W, H)
