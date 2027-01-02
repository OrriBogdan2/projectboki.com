"""Vex, Kael and Meeko (pip) in the new even light (owner 01-01): their figure, moving parts, click figure and second face are all cut again from the new still.

    python3 tools/glass-site/press9/relight.py [vex kael pip]

What moves and how it moves stays as it was: only the OUTLINES of the old cut-outs are used (fx1/<id><old version>-g/-s.webp over the old still), every colour comes from lh16/<FIGV>/IDspw-2400.webp.
writes  fx1/<id>17-g/-s/-m/-y.webp, fx1/b17/, fx1/f17/ (empty), fx1/r1/<id>*.webp, assets/img/hunters/IDspw-*.webp, lh13/h/, and the version in js/glass/live.js and fx1/r1/react.json.
"""
import hashlib, json, os, re, shutil, sys
import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import press9 as P
from press9 import ROOT, HERE, load, save, blur, smooth, bleed, three

NEW = "17"
OLD = {"vex": ("15", "h17"), "kael": ("11", "h21"), "pip": ("12", "h24")}  # version of the old cut-outs, folder of the still they were cut from
SITE = {"pip": "meeko"}
P.FACE.update(vex=(1522, 256, 92, 100), kael=(1548, 226, 92, 70), pip=(1700, 606, 116, 128))
DROP = {"vex": [0, 1]}  # two big orange lights that fell on her body from both sides


def data():
    p = ROOT + "js/glass/live.js"; t = open(p, encoding="utf8").read(); i = t.index("var DATA = ") + 11; D, n = json.JSONDecoder().raw_decode(t[i:]); return p, t, i, n, D


def figure(h):
    """the new figure without its moving parts: the old outline over the new paint; where something was painted in behind a part, that paint is brought to the new light"""
    v, f = OLD[h]; x, y, w, hh = data()[4][h]["g"]; sl = (slice(y, y + hh), slice(x, x + w)); still = load(ROOT + f"lh16/{P.FIGV[h]}/{h}spw-2400.webp"); was = load(ROOT + f"lh16/{f}/{h}spw-2400.webp"); n, o, b = bleed(still)[sl], was[sl], load(ROOT + f"fx1/{h}{v}-g.webp")
    cut = np.clip(b[..., 3] / np.maximum(o[..., 3], 1), 0, 1) * (o[..., 3] > 8); i = nd.distance_transform_edt(o[..., 3] < 200, return_distances=False, return_indices=True); cut = np.where(o[..., 3] < 200, cut[i[0], i[1]], cut); out = n.copy(); out[..., 3] = still[sl][..., 3] * np.where(cut > .97, 1, cut)
    other = (np.abs(blur(b[..., 0] - o[..., 0], 1)) + np.abs(blur(b[..., 1] - o[..., 1], 1)) + np.abs(blur(b[..., 2] - o[..., 2], 1)) > 36) & (b[..., 3] > 40); other = nd.binary_opening(other, iterations=2) & (h == "kael"); print(h, "painted in behind the parts: %d px" % other.sum())
    if other.any():  # only Kael: his flames stand in front of the trousers and the cape. Behind Meeko's tails and ears there is her own fur
        same = ((~nd.binary_dilation(other, iterations=5)) & (b[..., 3] > 250)).astype(np.float32); k = np.clip(blur(nd.binary_dilation(other, iterations=4), 1.5) * smooth(.5, .95, cut), 0, 1)[..., None]
        gain = np.stack([(blur(n[..., c] * same, 40) + 1e-3) / (blur(b[..., c] * same, 40) + 1e-3) for c in range(3)], -1); out[..., :3] = out[..., :3] * (1 - k) + np.clip(b[..., :3] * np.clip(gain, .6, 1.5), 0, 255) * k
    return still, out, (x, y, w, hh)


def atlas(h, still, D):
    """the moving parts: the old outlines, the new paint"""
    v, f = OLD[h]; s = load(ROOT + f"fx1/{h}{v}-s.webp"); ao, an = load(ROOT + f"lh16/{f}/{h}spw-2400.webp")[..., 3], still[..., 3]; near = bleed(still)[..., :3]; oldp = bleed(load(ROOT + f"lh16/{f}/{h}spw-2400.webp"))[..., :3]; out = s.copy()
    if h == "vex": out[..., 3] = s[..., 3]; return out  # only a soft shape that holds her glows, no paint
    for l in D["L"]:
        if l["t"] != "f": continue
        x, y, w, hh = l["d"]; X, Y, W, H = l["a"]; x1, y1 = min(x + w, 2400), min(y + hh, 1350); a = s[Y:Y + H, X:X + W, 3]; W, H = a.shape[::-1]; z = lambda q: cv2.resize(cv2.copyMakeBorder(q[y:y1, x:x1], 0, y + hh - y1, 0, x + w - x1, cv2.BORDER_REPLICATE), (W, H), interpolation=cv2.INTER_AREA)
        c = z(near); r = np.clip(z(an) / np.maximum(z(ao), 1), 0, 1); r = np.where(z(ao) > 8, r, 0)
        if l.get("st") != 2:  # what stood in front of this part was painted out of it (Kael's flames out of his cape): keep that paint, in the new light
            b = s[Y:Y + H, X:X + W, :3]; e = z(oldp); other = nd.binary_opening((np.abs(blur(b[..., 0] - e[..., 0], .7)) + np.abs(blur(b[..., 1] - e[..., 1], .7)) + np.abs(blur(b[..., 2] - e[..., 2], .7)) > 30) & (a > 60), iterations=1); q, m = nd.label(other); other = np.isin(q, 1 + np.where(nd.sum(other, q, range(1, m + 1)) > 60)[0])
            if h == "kael" and other.any():
                same = ((~nd.binary_dilation(other, iterations=4)) & (a > 250)).astype(np.float32); k = np.clip(blur(nd.binary_dilation(other, iterations=4), 1.2), 0, 1)[..., None]
                gain = np.stack([(blur(c[..., i] * same, 16) + 1e-2) / (blur(b[..., i] * same, 16) + 1e-2) for i in range(3)], -1); c = c * (1 - k) + np.clip(b * np.clip(gain, .6, 1.6), 0, 255) * k
            print(h, l["d"], "painted in: %d px" % other.sum())
        if l.get("st") == 2: k = (a / 255)[..., None]; c = np.stack([blur(c[..., i] * k[..., 0], 2) for i in range(3)], -1) / np.maximum(blur(k[..., 0], 2), 1e-3)[..., None]; r = 1  # a soft glow: soft colour
        if h == "kael" and w == 1200:  # his flames bend a lot: their soft rim takes the flame's own colour, or specks of the cape behind them flash up
            core = nd.binary_erosion(a > 235); i = nd.distance_transform_edt(~core, return_distances=False, return_indices=True); k = blur(core, .6)[..., None]; c = c * k + c[i[0], i[1]] * (1 - k)
        out[Y:Y + H, X:X + W, :3] = c; out[Y:Y + H, X:X + W, 3] = a * r
    return out


def kept(h):
    """where the second colours went in the old picture (kept as a small picture, because the old click picture is overwritten)"""
    p = HERE + f"/turn/{h}.webp"
    if not os.path.exists(p):
        v = OLD[h][0]; a, b = load(ROOT + f"fx1/{h}{v}-g.webp"), load(ROOT + f"fx1/r1/{h}-g.webp"); d = np.abs(a - b)[..., :3].max(2) * (a[..., 3] > 30); m = nd.binary_dilation(nd.binary_opening(d > 22), iterations=4); Image.fromarray((m * 255).astype(np.uint8)).save(p, "WEBP", lossless=True)
    return load(p, "L") / 255


def graphics(h, a):
    """exactly the sum the graphics chip does for his moving parts (js/glass/live.js, cM = 1), so figure, cape and flames turn alike"""
    R = json.load(open(ROOT + "fx1/r1/react.json"))[h]; yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype(np.float32); k = cv2.cvtColor(np.clip(cv2.GaussianBlur(a[..., :3], (0, 0), .8) / 255, 0, 1).astype(np.float32), cv2.COLOR_RGB2HSV); H = cv2.cvtColor(np.clip(a[..., :3] / 255, 0, 1).astype(np.float32), cv2.COLOR_RGB2HSV)
    rc = lambda r: smooth(r[0] - 24, r[0] + 24, xx) * (1 - smooth(r[2] - 24, r[2] + 24, xx)) * smooth(r[1] - 24, r[1] + 24, yy) * (1 - smooth(r[3] - 24, r[3] + 24, yy)); R["H"] = R.get("HP", R["H"]); S, S2, V, X = R["S"], R["S2"], R["V"], R["X"]
    g = np.max([xx * 0] + [rc(R["N"][i:i + 4]) for i in range(0, 16, 4) if R["N"][i + 2] > 0], 0); dh = (k[..., 0] / 360 - S[0] + .5) % 1 - .5; up = S[3] + S2[1] * smooth(S2[2], S2[3], k[..., 1]); lo, hi = V[0] + (V[2] - V[0]) * g, V[1] + (V[3] - V[1]) * g
    w = (1 - smooth(S[1], S[1] + S[2], -dh)) * (1 - smooth(0, S2[0], dh - up)) * smooth(0, 1, (k[..., 1] - lo) / (hi - lo)) * (1 - rc(X)); w = blur(w, .6)[..., None]; dh = (H[..., 0] / 360 - S[0] + .5) % 1 - .5
    c = cv2.cvtColor(np.stack([(R["H"][0] + dh * .5) % 1 * 360, np.clip(H[..., 1] * R["H"][1], 0, 1), np.clip(H[..., 2] * R["H"][2], 0, 1)], -1).astype(np.float32), cv2.COLOR_HSV2RGB) * 255
    a = a.copy(); a[..., :3] = np.clip((a[..., :3] * (1 - w) + c * w) * (1 + (np.float32(R["L"]) - 1) * (1 - w) * R["H"][3]), 0, 255); return a


def turned(h, a):
    """second colours: Vex's fire red, Kael's red purple, Meeko's sun a cold blue (and its warm light off the fur)"""
    if h == "kael": return graphics(h, a)
    x, y, w, hh = BOX[h]; z = np.zeros(a.shape[:2], np.float32); z[y:y + hh, x:x + w] = kept(h); z = np.clip(blur(z, 1.5), 0, 1); a = a.copy(); H = cv2.cvtColor(np.clip(a[..., :3] / 255, 0, 1).astype(np.float32), cv2.COLOR_RGB2HSV); d = (H[..., 0] + 180) % 360 - 180; S, V = H[..., 1], H[..., 2]
    if h == "vex": m = z * smooth(2, 9, d) * (1 - smooth(46, 56, d)) * smooth(.58, .72, S) * smooth(.14, .24, V); to, ks, kv = 355 + (d - 24) * .18, 1.04, np.where(d > 20, .97, 1)
    else:  # Meeko: her own sun, and all it lights
        yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]; near = ((xx > 1722) & (yy > 573)) | ((xx > 1611) & (yy > 573) & (yy < 709)) | ((xx > 1600) & (yy > 925)) | ((xx > 1644) & (yy > 700)); z = np.maximum(z, blur(near, 6))
        z = z * (1 - (yy < 660) * (1 - smooth(.38, .6, V)))  # her dark eyeliner and nose stay
        sun = np.maximum(smooth(.50, .68, S), smooth(37, 45, d) * smooth(.30, .42, S)) * smooth(8, 18, d) * (1 - smooth(74, 92, d)); y = smooth(24, 52, d)  # the sun itself: orange is its depth, yellow its light
        head = (1 - smooth(690, 730, yy.astype(np.float32))) * (1 - smooth(1818, 1834, xx.astype(np.float32)))  # her pink eyes stay
        lock = blur(cv2.fillPoly(np.zeros(V.shape, np.float32), [np.int32([[1566, 690], [1615, 716], [1652, 745], [1645, 800], [1620, 810], [1584, 804], [1592, 760]])], 1.0), 2) * (1 - smooth(27, 33, d)); z = np.maximum(z, lock)
        lit = np.maximum(blur(near, 6), lock) * smooth(-88 + 76 * head, -48 + 52 * head, d) * (1 - smooth(74, 92, d)) * smooth(.05, .12, S) * (1 - sun)  # its warm light on her fur goes back to her own lilac, by and by: no white fingers, no pink seams
        m = z * np.minimum(1, sun + lit / np.maximum(1 - sun, .02) * (1 - sun ** 2)); q = sun / np.maximum(sun + lit, 1e-3); to = 210 - 8 * y; N0 = cv2.cvtColor(np.stack([np.float32(to), (.62 - .38 * y).astype(np.float32), np.clip(V * (.90 + .10 * y), 0, 1).astype(np.float32)], -1), cv2.COLOR_HSV2RGB)
        N1 = cv2.cvtColor(np.stack([np.full_like(V, 256), np.clip(.13 + .30 * (1 - V), 0, .34).astype(np.float32), np.clip(V * (1 - .16 * S), 0, 1).astype(np.float32)], -1), cv2.COLOR_HSV2RGB)
        m = blur(m, .7)[..., None]; q = blur(q, .7)[..., None]; a[..., :3] = a[..., :3] * (1 - m) + (N0 * q + N1 * (1 - q)) * 255 * m; return a
    m = blur(m, .7)[..., None]; N = np.stack([np.broadcast_to(np.float32(to), d.shape) % 360, np.clip(S * ks, 0, 1), np.clip(V * kv, 0, 1)], -1).astype(np.float32); a[..., :3] = a[..., :3] * (1 - m) + cv2.cvtColor(N, cv2.COLOR_HSV2RGB) * 255 * m; return a


def stages(h, still):
    """the same clean stage as the others; the click's light keeps this Hunter's colours"""
    v = {"vex": "12", "kael": "11", "pip": "12"}[h]; p = HERE + f"/turn/{h}-light.json"
    if not os.path.exists(p):
        a, b = load(ROOT + f"fx1/b{v}/{h}spw-2400.webp", "RGB"), load(ROOT + f"fx1/r1/{h}spw-2400.webp", "RGB"); l = a @ np.float32([.299, .587, .114]); json.dump([[q, *[round(float(np.median(b[..., c][np.abs(l - q) < 5])), 1) for c in range(3)]] for q in (4, 16, 52, 150, 200, 250) if (np.abs(l - q) < 5).sum() > 200], open(p, "w"))
    r = np.float32(json.load(open(p))); a = P.stage(); l = a @ np.float32([.299, .587, .114]); three(a, f"fx1/b{NEW}/{h}spw-%d.webp", 88); three(np.stack([np.interp(l, r[:, 0], r[:, c]) for c in (1, 2, 3)], -1), f"fx1/r1/{h}spw-%d.webp", 84)
    k = still[..., 3:] / 255; three(a * (1 - k) + still[..., :3] * k, f"assets/img/hunters/{h}spw-%d.webp", 88); os.makedirs(ROOT + f"fx1/f{NEW}", exist_ok=True)
    for n in (960, 1600, 2400): shutil.copy(ROOT + f"fx1/f{v}/{h}spw-{n}.webp", ROOT + f"fx1/f{NEW}/{h}spw-{n}.webp")


BOX = {h: data()[4][h]["g"] for h in OLD}
own = P.turned
P.turned = lambda h, a: turned(h, a) if h in OLD else own(h, a)


def bake(h):
    v = OLD[h][0]; D = data()[4][h]; still, fig, (x, y, w, hh) = figure(h); kept(h); stages(h, still); save(bleed(fig), f"fx1/{h}{NEW}-g.webp", 92); full = np.zeros_like(still); full[y:y + hh, x:x + w] = bleed(fig)
    if D.get("s"): save(atlas(h, still, D), f"fx1/{h}{NEW}-s.webp", 92)
    for k in "my":
        if os.path.exists(ROOT + f"fx1/{h}{v}-{k}.webp"): shutil.copy(ROOT + f"fx1/{h}{v}-{k}.webp", ROOT + f"fx1/{h}{NEW}-{k}.webp")
    save(turned(h, full)[y:y + hh, x:x + w], f"fx1/r1/{h}-g.webp", 90); R = json.load(open(ROOT + "fx1/r1/react.json")); rect = R[h]["rect"]; P.face(h, full, rect)
    a = Image.fromarray(still[..., 3].astype(np.uint8)).resize((800, 450), Image.LANCZOS); Image.merge("RGBA", [Image.new("L", a.size, 255)] * 3 + [a]).save(ROOT + f"lh13/h/{SITE.get(h, h)}.webp", "WEBP", quality=80, method=6, exact=True)
    p, t, i, n, D = data(); s = t[i:i + n]; d = D[h]; first = d["v"] != NEW; q = hashlib.md5(b"".join(open(ROOT + "fx1/" + f, "rb").read() for f in [f"{h}{NEW}-g.webp", f"{h}{NEW}-s.webp"] + [f"r1/{h}-{n}.webp" for n in "123g"] + [f"r1/{h}spw-{n}.webp" for n in (960, 1600, 2400)])).hexdigest()[:8]
    if first: d["v"] = NEW; d["L"] = [l for z, l in enumerate(d["L"]) if z not in DROP.get(h, [])]
    d["q"] = R[h]["q"] = f"?v={q}"  # the address of this bake: no old picture is ever mixed with a new one
    b = s.index(f'"{h}":{{"base"'); _, m = json.JSONDecoder().raw_decode(s[b + len(h) + 3:]); s = s[:b] + f'"{h}":' + json.dumps(d, separators=(",", ":"), ensure_ascii=False) + s[b + len(h) + 3 + m:]; assert json.loads(s) == D; open(p, "w", encoding="utf8").write(t[:i] + s + t[i + n:])
    if first and h in DROP: R[h]["all"] = [a - sum(z < a for z in DROP[h]) for a in R[h]["all"] if a not in DROP[h]]
    if h == "pip": R[h].update(pick=[2], S=[.06, .12, .08, .08], S2=[.04, 0, .9, 1], V=[.05, .15, .05, .15], H=[0.5833, 0.42, 0.97, 0.5], HP=[.78, .52, .97, .5])  # the sunlit tip of the big tail goes back to her lilac, like the rest of her fur
    open(ROOT + "fx1/r1/react.json", "w").write("{" + ",\n".join(f'"{a}":{json.dumps(z, separators=(",", ":"))}' for a, z in R.items()) + "\n}\n")
    print(h, "done", flush=True)


if __name__ == "__main__":
    for h in sys.argv[1:] or OLD: bake(h)
