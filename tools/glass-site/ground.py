#!/usr/bin/env python3
"""Cuts the page ground (css/glass/ui/ground_hq.webp, 3200 px shown 2200 px wide) to the middle strip narrow screens show. Run after changing it.
Widths are in the tile's own pixels: 1400 -> 962.5 css px, 720 -> 495 css px (site.css). Even margins, so it sits on the same pixels."""
import os
from PIL import Image
UI = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "css", "glass", "ui")
im = Image.open(os.path.join(UI, "ground_hq.webp")).convert("RGB"); W, H = im.size
for tag, w in (("m", 1400), ("s", 720)):
    x = (W - w) // 2; im.crop((x, 0, x + w, H)).save(os.path.join(UI, f"ground_hq-{tag}.webp"), quality=90, method=6)
    print(tag, os.path.getsize(os.path.join(UI, f"ground_hq-{tag}.webp")))
