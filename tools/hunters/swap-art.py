#!/usr/bin/env python3
"""Put new pictures of a Hunter on the site in one go, then rebuild the pages. Changes files only: it never commits or pushes.

    /home/boki/venv-img/bin/python -I tools/hunters/swap-art.py susu FOLDER

FOLDER holds <id>_spotlight_layer_2400.png (see-through figure, 2400x1350, already placed for the stage) and
<id>_portrait_1024.png (square). Writes <id>spw-960/1600/2400.webp on the shared stage backdrop and <id>-face-192.webp.
"""
import hashlib, os, subprocess, sys
from PIL import Image

SITE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BACKDROP = "/home/boki/gens/spotlight-all-site-1207/work/backdrop.png"
RETIRED = {"c7fccb553ce723d4f77f941c0e53f07e"}  # md5 of pictures the owner has replaced (Susu's yellow gloves, 12-23)
FACE = {"susu": (112, 90, 912, 890)}  # square around the face in the 1024 portrait; the whole portrait if not listed

hid, folder = sys.argv[1:3]
layer, portrait = (os.path.join(folder, f"{hid}_{n}.png") for n in ("spotlight_layer_2400", "portrait_1024"))
for p in (layer, portrait):
    if hashlib.md5(open(p, "rb").read()).hexdigest() in RETIRED:
        sys.exit(f"{p} is a retired picture, not used")
fig, face = Image.open(layer).convert("RGBA"), Image.open(portrait).convert("RGB")
assert fig.size == (2400, 1350) and face.size == (1024, 1024), (fig.size, face.size)
stage = Image.open(BACKDROP).convert("RGBA").resize(fig.size, Image.LANCZOS)
stage.alpha_composite(fig)
out = os.path.join(SITE, "assets", "img", "hunters", hid)
for w in (960, 1600, 2400):
    h = {960: 540, 1600: 900, 2400: 1350}[w]
    stage.convert("RGB").resize((w, h), Image.LANCZOS).save(f"{out}spw-{w}.webp", quality=88, method=6)
face.crop(FACE.get(hid, (0, 0, 1024, 1024))).resize((192, 192), Image.LANCZOS).save(f"{out}-face-192.webp", quality=90, method=6)
for cmd in (["python3", "tools/hunters/hashart.py"], ["python3", "tools/glass-site/build.py"], ["tools/minify/run.sh"]):
    subprocess.run(cmd, cwd=SITE, check=True)
