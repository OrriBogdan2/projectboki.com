#!/usr/bin/env python3
"""check.py [--site ROOT] [--width 1440] [--layers] [--dump DIR] [ID ..]     fails when a hard part of a Hunter bends by more than 0.6 px

Opens the real page with the real js/glass/live.js, but with fine grey noise in place of the painting (same outline), so every spot can be followed to a few
hundredths of a pixel. It runs through 12 s of rest, the mouse going slowly across, a click and the click back, on a clock stepped by hand, and measures what is
left of the movement once the best move of the part as ONE stiff piece (slide, turn, even size) is taken out. Hard is what ID.png in this folder says (1 and 2);
a Hunter without such a mask has nothing that may bend, so there the whole figure counts. Maiko alone may swell up while pressed: then his face and each hand
(maiko-parts.png) must each stay stiff on their own. --layers also keeps the cut-out pieces (hair, cloth) and only measures. --dump writes the tracks (npz).
Needs playwright and opencv; CH=path of a Chromium. Exit 0 = all stiff, 1 = something bends."""
import argparse, functools, http.server, io, json, math, os, re, sys, threading
import cv2, numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); LIMIT = .6
NAMES = dict(vex="Vex", maiko="Maiko", kael="Kael", zitch="Zitch", ryzz="Sparkle", hollis="Hollis", breaker="Albert", claire="Neve", susu="Susu", pip="Meeko", tarek="Tenzo", cinder="Cinder", gill="Gil", motley="Motley",
             kessa="Kessa", grimble="Grimble", lisette="Lace", sable="Sable", vera="Vera", shigure="Shigure", rukia="Rukia", crow="Crow")
PLAN = [("rest", 1 / 4)] * 48 + [("mouse", 1 / 5)] * 20 + [("click", 1 / 20)] * 50 + [("back", 1 / 20)] * 40


def noise(body, seed=1):
    a = np.array(Image.open(io.BytesIO(body)).convert("RGBA")); r = np.random.default_rng(seed); h, w = a.shape[:2]; n = np.zeros((h, w), np.float32)
    for s, k in ((2.2, 1.0), (6, .8)): g = cv2.GaussianBlur(r.standard_normal((h, w)).astype(np.float32), (0, 0), s); n += k * g / g.std()
    a[..., :3] = np.clip(128 + 46 * n, 8, 247).astype(np.uint8)[..., None]; o = io.BytesIO(); Image.fromarray(a).save(o, "PNG", compress_level=1); return o.getvalue()


def engine(js, layers):
    """only the figure is drawn: no light, no particles, no second face or colours (they would cover the noise), nothing else changed"""
    def sub(a, b, js):
        js, n = re.subn(a, b, js); assert n, "live.js has changed, check.py no longer finds: " + a; return js
    js = sub(r"(var face = function \(\) \{)", r"\1 return;", js); js = sub(r"gl\.uniform1f\(U\.cA, ra\)", "gl.uniform1f(U.cA, 0)", js); js = sub(r"gl\.uniform1f\(U\.cT, ra\)", "gl.uniform1f(U.cT, 0)", js)
    js = sub(r"(function fxDraw\([^)]*\) \{)", r"\1 return;", js); js = re.sub(r"(function ambDraw\([^)]*\) \{)", r"\1 return;", js); js = js.replace("f4(U.uv, w * E", "f4(U.uv, 0")
    js = sub(r"(gl\.viewport\(0, cv\.height - h, w, h\);)", r"\1 window.BVV = Array.from(e.V);", js); i = js.index("var DATA = ") + 11; D, n = json.JSONDecoder().raw_decode(js[i:])
    for k in D:
        if "L" in D[k]: D[k]["L"] = [l for l in D[k]["L"] if layers and l["t"] in "fp" and not l.get("em")]
    return js[:i] + json.dumps(D) + js[i + n:]


def film(pg, root, port, id, W, layers):
    """one picture of the live canvas per step of PLAN, the view it was drawn with, and the console errors (left out: blocked outside addresses, and a duration below 0 that only the hand-stepped clock causes)"""
    err = []; pg.on("console", lambda m: err.append(m.text[:160]) if m.type == "error" and "ERR_FAILED" not in m.text and "must be non-negative" not in m.text else None); pg.on("pageerror", lambda e: err.append(str(e)[:200]) if "must be non-negative" not in str(e) else None)
    js = engine(open(os.path.join(root, "js/glass/live.js")).read(), layers); path = lambda r: os.path.join(root, re.sub(r"[?#].*", "", r.request.url).split("/", 3)[3])
    pg.route(re.compile(r"/js/glass/live\.js"), lambda r: r.fulfill(body=js, content_type="text/javascript"))
    pg.route(re.compile(r"/fx1/%s[a-z]*\d*-[gs]\.webp" % id), lambda r: r.fulfill(body=noise(open(path(r), "rb").read()), content_type="image/png"))
    pg.route(re.compile(r"^https?://(?!127\.0\.0\.1)"), lambda r: r.abort()); pg.add_init_script(path=os.path.join(HERE, "clock.js"))
    pg.goto(f"http://127.0.0.1:{port}/", wait_until="domcontentloaded", timeout=120000); pg.wait_for_timeout(2000)
    pg.evaluate("window.scrollTo(0,document.querySelector('.stage-art').getBoundingClientRect().top+scrollY-40)"); pg.wait_for_timeout(800)
    pg.evaluate("n=>[...document.querySelectorAll('.tile')].find(e=>(e.getAttribute('aria-label')||e.textContent).trim().startsWith(n)).click()", NAMES[id]); pg.wait_for_timeout(4000)
    for _ in range(240):
        if pg.evaluate("()=>{const s=document.querySelector('.stage-art'),c=s.querySelectorAll('.hlive');return c.length===1&&!!s.querySelector('.rx')&&s.querySelector('.rx').complete&&!document.getAnimations().some(a=>a instanceof CSSTransition&&a.effect.target.closest('.stage-art'))}"): break
        pg.wait_for_timeout(500)
    pg.wait_for_timeout(2000); c = pg.evaluate("()=>{const r=document.querySelector('.stage-art .hlive').getBoundingClientRect();return [r.x,r.y,r.width,r.height]}"); x0, y0 = c[0] + c[2] * .64, c[1] + c[3] * .5; touch = W < 900
    if not touch: pg.mouse.move(x0, y0)
    pg.evaluate("BV.start()"); out = []; last = None; m = 0
    for ph, dt in PLAN:
        if ph == "mouse" and not touch: m += 1; pg.mouse.move(W * (.14 + .76 * (.5 - .5 * math.cos(math.pi * m / 20))) if m < 20 else x0, y0)
        if ph in ("click", "back") and ph != last: pg.touchscreen.tap(x0, y0) if touch else pg.mouse.click(x0, y0); pg.wait_for_timeout(200)
        last = ph; pg.evaluate("d=>BV.step(d)", dt * 1000); b = pg.evaluate("document.querySelector('.stage-art .hlive').toDataURL('image/png').split(',')[1]")
        import base64; out.append(cv2.imdecode(np.frombuffer(base64.b64decode(b), np.uint8), cv2.IMREAD_UNCHANGED))
    return out, pg.evaluate("window.BVV"), err, c[2] / out[0].shape[1]


def follow(F, step=8):
    """every step px: where that spot of the first picture is in each later one. points, [frame, point, xy], which are sure"""
    grey = [f[..., 0] * (f[..., 3:4][..., 0] > 250) for f in F]; a = cv2.erode((F[0][..., 3] > 250).astype(np.uint8), np.ones((15, 15))); ys, xs = np.mgrid[10:a.shape[0] - 10:step, 10:a.shape[1] - 10:step]
    k = a[ys, xs] > 0; P = np.stack((xs[k], ys[k]), -1).astype(np.float32)[:, None]; o = dict(winSize=(13, 13), maxLevel=3, criteria=(3, 40, .003)); R = []; S = []; q = P
    for g in grey:
        q, s, _ = cv2.calcOpticalFlowPyrLK(grey[0], g, P, None, **o); b, s2, _ = cv2.calcOpticalFlowPyrLK(g, grey[0], q, None, **o); R.append(q[:, 0]); S.append((s[:, 0] > 0) & (s2[:, 0] > 0) & (np.hypot(*(b - P)[:, 0].T) < .25))
    return P[:, 0], np.array(R), np.array(S)


def stiff(P, Q):
    """what is left of P -> Q after the best slide + turn + even size, robust against a few lost spots: [point] px"""
    k = np.ones(len(P), bool)
    for _ in range(4):
        z, w = P[k] @ [1, 1j], Q[k] @ [1, 1j]; a = np.vdot(z - z.mean(), w - w.mean()) / max(1e-9, np.vdot(z - z.mean(), z - z.mean()).real); r = np.abs(Q @ [1, 1j] - (w.mean() + a * (P @ [1, 1j] - z.mean()))); k = r <= max(.3, np.percentile(r, 60))
    return r


def measure(P, Q, S, sel):
    """(px, percent, spot): the largest bend inside one part over some frames; the 0.5 % worst spots are left out as tracking slips"""
    best = (0., 0., (0, 0))
    for q, s in zip(Q, S):
        k = sel & s
        if k.sum() < 12: continue
        r = stiff(P[k], q[k]); v = float(np.percentile(r, 99.5)); d = q[k] - P[k]; at = {(int(x), int(y)): i for i, (x, y) in enumerate(P[k])}; e = []
        for (x, y), i in at.items():
            for j in (at.get((x + 48, y)), at.get((x, y + 48))):
                if j is not None: e.append(np.hypot(*(d[j] - d[i])) / 48)
        if v > best[0]: best = (v, 100 * float(np.percentile(e, 99)) if e else 0., tuple(P[k][np.argsort(r)[int(len(r) * .995) - 1]]))
    return best


def parts(id, root, P, V, shape):
    """{part: which points}, and the same for Maiko's press"""
    X = (V[0] + P[:, 0] / shape[1] * V[2]).clip(0, 2399); Y = (V[1] + P[:, 1] / shape[0] * V[3]).clip(0, 1349)
    def read(f): m = np.array(Image.open(f)); return lambda *v: np.isin(m[(Y * m.shape[0] / 1350).astype(int), ((X - 800).clip(0, 1599) * m.shape[1] / 1600).astype(int)] if m.shape[1] / m.shape[0] < 1.5 else m[(Y * m.shape[0] / 1350).astype(int), (X * m.shape[1] / 2400).astype(int)], v)
    f = os.path.join(HERE, id + ".png"); g = os.path.join(HERE, "maiko-parts.png")
    a = {"all hard parts": read(f)(1, 2)} if os.path.exists(f) else {"whole figure": np.ones(len(P), bool)}
    return a, ({"face": read(g)(3), "raised hand": read(g)(2) & (Y < 800), "low hand": read(g)(2) & (Y > 800)} if id == "maiko" else a)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("ids", nargs="*"); ap.add_argument("--site", default=os.path.join(HERE, "../../..")); ap.add_argument("--width", type=int, default=1440); ap.add_argument("--layers", action="store_true"); ap.add_argument("--dump"); a = ap.parse_args(); root = os.path.abspath(a.site); bad = 0
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=root)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CH"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        for id in a.ids or NAMES:
            cx = b.new_context(viewport=dict(width=a.width, height=900 if a.width > 900 else 844), has_touch=a.width < 900, is_mobile=a.width < 900)
            for turn in range(4):  # a busy machine can be too slow for the page: open it again
                try: F, V, err, k = film(cx.new_page(), root, srv.server_address[1], id, a.width, a.layers); break
                except Exception as e:
                    if turn == 3: raise
                    print(f"      {id}: again ({str(e)[:70]!r})", flush=True); [g.close() for g in cx.pages]
            cx.close()
            P, Q, S = follow(F); ph = np.array([x[0] for x in PLAN]); A, B = parts(id, root, P, V, F[0].shape)
            if a.dump: os.makedirs(a.dump, exist_ok=True); np.savez_compressed(f"{a.dump}/{id}.npz", P=P, Q=Q, S=S, V=V, shape=F[0].shape[:2], ph=ph, k=k)
            for when, sel, M in (("rest", ph == "rest", A), ("mouse", ph == "mouse", A), ("click", (ph == "click") | (ph == "back"), B)):
                for n, m in M.items():
                    px, pc, at = measure(P, Q[sel], S[sel], m); px *= k; no = px > LIMIT; bad += no; print(f"{'BENDS' if no else 'ok   '} {id:8} {when:5} {n:15} {px:5.2f} px {pc:5.2f} %" + (f"  worst at {V[0] + at[0] / F[0].shape[1] * V[2]:.0f}, {V[1] + at[1] / F[0].shape[0] * V[3]:.0f}" if no else ""), flush=True)
            d = Q[-1] - P; print(f"{'':6}{id:8} 2 s after the click back: {np.percentile(np.hypot(*(d[S[-1]]).T), 50) * k:.2f} px from where it was" + (f"   CONSOLE: {err}" if err else ""), flush=True); bad += bool(err)
        b.close()
    srv.shutdown(); print("FAIL" if bad and not a.layers else "ok"); return 1 if bad and not a.layers else 0


if __name__ == "__main__": sys.exit(main())
