#!/usr/bin/env python3
"""Makes the logo downloads in assets/img/brand/ from tools/og/lockup.html (the cracked PROJECT plaque over BOKI).

    python3 tools/brand/logos.py        (needs playwright with chromium, pillow, numpy, scipy)

Why not just save the page as a transparent PNG: wordmark-boki-2000.webp has thin see-through seams inside the letters and in the
mask's eye. They never show on a dark page and look like white specks on a light one. Here everything inside the coloured outline
is made solid, with the colours it has on the dark page.
  project-boki-logo-transparent.png  solid, no glow: for any background
  project-boki-logo-glow.png         solid inside, soft glow around: for dark backgrounds
  project-boki-logo-on-dark.png      the glow one on the brand dark
  project-boki-logo-on-light.png     the plain one on white
"""
import functools, http.server, io, os, threading
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
from scipy import ndimage as nd

SITE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(SITE, "assets", "img", "brand")
DARK = np.array([33, 23, 47], float)   # background of logo-dark-v2-1920.jpg
SCALE = 2000 / 1280                     # the wordmark at its own 2000 px, never enlarged
LINE = 11.3                             # width in px of the coloured line around the black stroke
PAD = 24                                # empty pixels around the cut logo
DOT = 140                               # the paint dots are brighter than the glow around them


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def shots():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=SITE))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    flat = ".pj,.pj-chip{filter:none!important}"
    pad = ".lockup{padding:60px!important}"
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        for name, css in {"full": pad, "plaque": pad + flat + ".pj-edge .soft{display:none}.wordmark{visibility:hidden}",
                          "word": pad + ".pj{visibility:hidden!important}.pj-ghost{display:inline}"}.items():
            g = b.new_page(viewport={"width": 1600, "height": 1000}, device_scale_factor=SCALE)
            g.goto(f"http://127.0.0.1:{srv.server_port}/tools/og/lockup.html", wait_until="networkidle")
            g.add_style_tag(content=css)
            g.evaluate("document.fonts.ready")
            g.wait_for_timeout(400)
            out[name] = np.asarray(Image.open(io.BytesIO(g.locator("#lk").screenshot(omit_background=True))).convert("RGBA"), float)
            g.close()
        b.close()
    srv.shutdown()
    return out


def over(rgba, bg):
    a = rgba[..., 3:] / 255
    return rgba[..., :3] * a + bg * (1 - a)


def save(rgb, alpha, name, bg=None, canvas=None):
    a = np.clip(alpha, 0, 1)
    im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a * 255]).round().astype("uint8"))
    x0, y0, x1, y1 = im.getchannel("A").point(lambda v: 255 * (v > 2)).getbbox()
    im = im.crop((x0 - PAD, y0 - PAD, x1 + PAD, y1 + PAD))
    if bg is not None:
        c = Image.new("RGBA", canvas, tuple(int(v) for v in bg) + (255,))
        im.thumbnail((int(canvas[0] * .78), int(canvas[1] * .78)), Image.LANCZOS)
        c.alpha_composite(im, ((canvas[0] - im.width) // 2, (canvas[1] - im.height) // 2))
        im = c.convert("RGB")
    path = os.path.join(OUT, name)
    im.save(path, optimize=True)
    print(name, im.size, im.mode, os.path.getsize(path) // 1024, "KB")
    im.thumbnail((640, 360), Image.LANCZOS)                               # the small picture the admin Resources tab shows
    im.save(path[:-4] + "-640.webp", quality=88, method=6)


def main():
    os.makedirs(OUT, exist_ok=True)
    s = shots()
    dark = over(s["full"], DARK)                                          # the logo exactly as it looks on the dark page
    bright = over(s["word"], DARK).max(axis=2)
    h, w = bright.shape
    up = nd.zoom(bright, 4, order=1, grid_mode=True, mode="nearest")      # the edge is found at 4x, so it comes out smooth
    keep = lambda m, least: np.isin((lab := nd.label(m)[0]), 1 + np.flatnonzero(np.bincount(lab.ravel())[1:] >= least))
    body = nd.binary_fill_holes(keep(up < 14, 20000))                     # letters and mask: everything inside the black stroke
    far = nd.distance_transform_edt(~nd.gaussian_filter(body.astype(float), 3).__gt__(.5)) / 4
    dots = keep(nd.binary_opening((up > DOT) & (far > LINE + 2), iterations=3), 16 * 20)
    lab, n = nd.label(dots)                                               # a paint dot stands out from what is around it, a patch of glow does not
    for k in range(1, n + 1):
        me = lab == k
        ring = nd.binary_dilation(me, iterations=20) & ~nd.binary_dilation(me, iterations=10)
        if np.median(up[me]) - np.percentile(up[ring], 75) < 35:
            dots[me] = False
    shape = (far <= LINE) | dots
    edge = nd.gaussian_filter(shape.astype(float), 1.6).reshape(h, 4, w, 4).mean(axis=(1, 3))
    mask = np.maximum(edge, s["plaque"][..., 3] / 255)
    # edge pixels take the colour of the solid pixel next to them, so no dark rim shows on white
    idx = nd.distance_transform_edt(mask < .98, return_distances=False, return_indices=True)
    rgb = np.where((mask < .98)[..., None], dark[idx[0], idx[1]], dark)
    save(rgb, mask, "project-boki-logo-transparent.png")
    save(rgb, mask, "project-boki-logo-on-light.png", (255, 255, 255), (1920, 1080))
    # glow version: solid inside, outside the page's own glow
    ga = np.maximum(mask, s["full"][..., 3] / 255)
    grgb = np.where((mask > .5)[..., None], dark, s["full"][..., :3])
    save(grgb, ga, "project-boki-logo-glow.png")
    save(grgb, ga, "project-boki-logo-on-dark.png", DARK, (1920, 1080))


if __name__ == "__main__":
    main()
