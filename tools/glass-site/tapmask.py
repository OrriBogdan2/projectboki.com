#!/usr/bin/env python3
"""Where each Hunter stands in the picture, as 32 x 18 yes/no fields, so a tap on the Hunter is told from a tap on the air
(js/glass/voice.js). Read from the figures' own transparency (lh16/, the folders build.py names in FIGV).

    python3 tools/glass-site/tapmask.py      needs Pillow; run after bakefig.py, then build.py

Writes tools/glass-site/tapmask.json: {picture id: [figure folder, base64 of 72 bytes, row by row, first field = highest bit]}.
"""
import base64
import json
import os
import re

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
FIGV = eval(re.search(r"^FIGV = (\{.*\})", open(os.path.join(HERE, "build.py"), encoding="utf-8").read(), re.M).group(1))
out = {}
for f in sorted(os.listdir(os.path.join(ROOT, "lh16", "h"))) + ["breakerphonespw-960.webp", "grimblephonespw-960.webp"]:
    if not f.endswith("spw-960.webp"):
        continue
    a = f[:-len("spw-960.webp")]
    d = FIGV.get(a, "h")
    p = os.path.join(ROOT, "lh16", d, f)
    if a in out or not os.path.exists(p):
        continue
    small = Image.open(p).convert("RGBA").getchannel("A").resize((32, 18), Image.BOX)
    bits = "".join("1" if v > 36 else "0" for v in small.tobytes())  # a seventh of a field is enough: fingers are wide
    out[a] = [d, base64.b64encode(int(bits, 2).to_bytes(72, "big")).decode()]
with open(os.path.join(HERE, "tapmask.json"), "w") as f:
    f.write("{\n" + ",\n".join(f"{json.dumps(k)}: {json.dumps(v)}" for k, v in out.items()) + "\n}\n")
print(len(out), "Hunters", " ".join(out))
