"""A new second face (faces/ID-face2.webp, box in faces/boxes.json) for the Hunters whose click picture is not baked by press9 or relight: Susu and Lace.

    python3 tools/glass-site/press9/face2.py [susu lisette]

The second colours are the live ones: what the click picture adds to the still is added to the new face too. Writes fx1/r1/ID-1/-2/-3.webp (Susu: susu17 as well) and the address in fx1/r1/react.json."""
import hashlib, json, os, shutil, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import press9 as P
from press9 import ROOT, load, blur, smooth

P.FACE.update(susu=(1572, 306, 64, 84), lisette=(1586, 292, 60, 78))
G = {"susu": "r1/susu17-g.webp", "lisette": "r1/lisette-g.webp"}


def bake(h):
    p = ROOT + "fx1/r1/react.json"; R = json.load(open(p)); t = open(ROOT + "js/glass/live.js", encoding="utf8").read(); i = t.index("var DATA = ") + 11; D, _ = json.JSONDecoder().raw_decode(t[i:])
    still = load(ROOT + f"lh16/{P.FIGV.get(h, 'h')}/{h}spw-2400.webp"); g = load(ROOT + "fx1/" + G[h]); x, y, w, hh = D[h]["g"]; full = still.copy(); k = g[..., 3:] / 255; s = full[y:y + hh, x:x + w]; s[..., :3] = s[..., :3] * (1 - k) + g[..., :3] * k
    own = np.zeros(still.shape[:2], np.float32); own[y:y + hh, x:x + w] = g[..., 3]  # hair that moves by itself is not part of the face
    tint = (full - still)[..., :3]; calm = np.stack([blur(tint[..., c], 9) for c in range(3)], -1)

    def turned(_, a):
        b = a.copy(); m = smooth(10, 34, blur(np.abs(a - still)[..., :3].max(2), 1))[..., None]; b[..., :3] = np.clip(a[..., :3] + tint * (1 - m) + calm * m, 0, 255); b[..., 3] = own; return b
    P.turned = turned; P.face(h, still, R[h]["rect"]); nm = R[h].get("nm", h)
    for n in "123":
        if nm != h: shutil.copy(ROOT + f"fx1/r1/{h}-{n}.webp", ROOT + f"fx1/r1/{nm}-{n}.webp")
    R[h]["q"] = "?v=" + hashlib.md5(b"".join(open(ROOT + f"fx1/r1/{h}-{n}.webp", "rb").read() for n in "123")).hexdigest()[:8]
    open(p, "w").write("{" + ",\n".join(f'"{a}":{json.dumps(z, separators=(",", ":"))}' for a, z in R.items()) + "\n}\n")
    d = D[h]; d["q"] = R[h]["q"]; u = t[i:]; b = u.index(f'"{h}":{{"base"') + len(h) + 3; _, m = json.JSONDecoder().raw_decode(u[b:]); u = u[:b] + json.dumps(d, separators=(",", ":"), ensure_ascii=False) + u[b + m:]; open(ROOT + "js/glass/live.js", "w", encoding="utf8").write(t[:i] + u); print(h, "done")  # the address in live.js


if __name__ == "__main__":
    for h in sys.argv[1:] or G: bake(h)
