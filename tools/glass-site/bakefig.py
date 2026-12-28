#!/usr/bin/env python3
"""Bakes each Hunter's stage figure: the splash picture x the cut-out (lh13/h/<id>.webp, alpha), at the sizes the stage picture
is served in (960 / 1600 / 2400), into lh16/h/<art>spw-<w>.webp with real transparency (RGBA WebP). The names keep the picture's own stem (kaelspw-, ryzzspw-)
so the page's per-Hunter crop rules (img[srcset*="kaelspw"] in site.css) reach the figure too.
Why: the stage light (lh15/extras.js) is drawn BETWEEN the picture and this figure, so no mask, late or dropped, can ever put light
over a Hunter (owner 12-27 "the character models glitch on my wide screen"). Same pixels as the picture under them, same alpha
the old CSS mask used (the 800 px cut-out scaled up bilinear), so there is no outline, halo or doubled fringe.
Re-bake after changing a splash or a cut-out, then bump the figures' folder (lh16, here and in build.py) so no cache keeps the old figure (the CDN ignores ?v=).
Run: python3 tools/glass-site/bakefig.py   (needs Pillow)"""
import os, sys
from multiprocessing import Pool
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CUT = os.path.join(ROOT, "lh13", "h")  # the cut-outs stay where they were drawn
OUT = os.path.join(ROOT, "lh16", "h")
ART_ID = {"tenzo": "tarek", "sparkle": "ryzz", "meeko": "pip", "albert": "breaker", "neve": "claire", "lace": "lisette", "gil": "gill"}  # as in build.py


def bake(job):
    hid, w = job
    a = ART_ID.get(hid, hid)
    cut = Image.open(os.path.join(CUT, hid + ".webp")).convert("RGBA").getchannel("A")
    pic = Image.open(os.path.join(ROOT, "assets", "img", "hunters", f"{a}spw-{w}.webp")).convert("RGB")
    pic.putalpha(cut.resize(pic.size, Image.BILINEAR))
    dst = os.path.join(OUT, f"{a}spw-{w}.webp")
    pic.save(dst, "WEBP", quality=90, alpha_quality=100, method=4)
    return os.path.getsize(dst)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    jobs = [(f[:-5], w) for f in sorted(os.listdir(CUT)) for w in (960, 1600, 2400)]
    with Pool(8) as p:
        sizes = p.map(bake, jobs)
    print(f"baked {len(jobs)} figures, {sum(sizes) // 1024} KB")
