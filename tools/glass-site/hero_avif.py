#!/usr/bin/env python3
"""Smaller copies of the first-screen painting for browsers that read AVIF (nearly all): about 40% fewer bytes, same picture to the eye
(over 43 dB against the WebP). The WebP files stay for the rest. Run after changing assets/img/key/hero-ice-*.webp."""
import glob, os
from PIL import Image
K = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "img", "key")
for n in ("p-800", "p-1170", "960", "1600", "2560"):
    s = os.path.join(K, f"hero-ice-{n}.webp"); o = s[:-4] + "avif"
    Image.open(s).convert("RGB").save(o, "AVIF", quality=80, speed=2, subsampling="4:2:0")
    print(n, os.path.getsize(s) // 1024, "->", os.path.getsize(o) // 1024, "KB")
