#!/usr/bin/env python3
"""The Hunters' spoken lines on the site (owner 12-28 "a little voice icon to hear them, and then if you click them an easter egg").

    python3 tools/glass-site/voices.py GAME_SOUNDS LINES_JSON [SUSU_SOUNDS]

GAME_SOUNDS is the game's audio/lines folder, LINES_JSON its content/rules/hunter_lines.json: a clip is the game's own
recording with the game's own words, made small (mono MP3, every browser plays it) and brought to one loudness by gain
alone. Writes assets/voice/<hunter>-<n>.<hash>.mp3 and tools/glass-site/voices.json, which build.py puts on the pages;
then run build.py. n: 1 the pick line (the sound icon says this one), 2 the ultimate, 3 a line of character, 4 what a
Hunter says to somebody who taps too fast.

A Hunter who is not in LINES has no icon and says nothing. Not here now: Albert (his voice is being redone, 12-28).
Only Kael's lines may say "Rhaegar": the script refuses it anywhere else.
"""
import hashlib
import json
import os
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "assets", "voice")
LOUD = -19.0  # LUFS of the mono file (the middle of the game's lines); both speakers together play it 3 dB louder
PEAK = -1.2

LINES = {  # site id: (id in the game, pick, ultimate, character, tapped too fast)
    "sparkle": ("mage", "pick_1", "ult_1", "start_2", "start_1"),
    "hollis": ("hollis", "pick_1", "ult_1", "start_2", "down_1"),
    "vex": ("gunslinger", "pick_1", "ult_1", "start_2", "revive_1"),
    "neve": ("rimewright", "pick_1", "ult_1", "start_1", "kill_3"),
    "kael": ("juggernaut", "pick_1", "ult_1", "kill_1", "down_1"),
    "meeko": ("tender", "pick_1", "ult_1", "start_1", "down_1"),
    "tenzo": ("dolm", "pick_1", "ult_1", "kill_2", "start_2"),
    "cinder": ("ashwick", "pick_1", "ult_1", "kill_1", "dash_1"),
    "gil": ("gil", "pick_1", "ult_1", "start_1", "down_1"),
    "motley": ("ostra", "pick_1", "ult_1", "round_1", "ult_1"),  # his other lines are being rewritten: the ultimate is also his answer to fast taps
    "kessa": ("kessa", "pick_1", "ult_1", "loss_1", "dash_1"),
    "grimble": ("dredge", "pick_1", "ult_1", "kill_1", "down_1"),
    "lace": ("archer", "pick_1", "ult_1", "start_1", "e_1"),
    "sable": ("thief", "pick_1", "ult_1", "start_1", "loss_1"),
}
# Susu's lines are her own recordings and not in the game's folder yet. Her ultimate ("Welcome to Candy World!") waits for the
# owner's choice of version: her second line stands in for it.
SUSU = (("ooh_cake_time", "Ooh, cake time!"), ("was_that_too_much", "Mmm, was that too much?"), ("they_loved_it", "They loved it!"), ("woah_its_all_sticky", "Woah, it's all sticky!"))


def ff(*a):
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-y", *a], capture_output=True, text=True, check=True).stderr


def level(path):
    s = ff("-i", path, "-af", "ebur128=peak=sample", "-f", "null", "-").rsplit("Summary:", 1)[1]
    return float(re.search(r"I:\s+(\S+) LUFS", s).group(1)), float(re.search(r"Peak:\s+(\S+) dBFS", s).group(1))


def shape(path):
    """length, first sound and loudest moment in ms, for the figure's reaction"""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"], capture_output=True, check=True).stdout
    v = memoryview(raw).cast("h")
    rms = [(sum(x * x for x in v[i:i + 160]) / 160) ** 0.5 for i in range(0, len(v) - 160, 80)]  # 20 ms windows, 10 ms apart
    top = max(rms)
    return round(len(v) / 8), next(i for i, r in enumerate(rms) if r > top * 0.1) * 10, rms.index(top) * 10


def clip(src, name, words):
    assert "rhaegar" not in words.lower() or name.startswith("kael-"), f"{name}: only Kael says Rhaegar"
    loud, peak = level(src)
    tmp = os.path.join(OUT, name + ".tmp.mp3")
    ff("-i", src, "-af", f"volume={min(LOUD - loud, PEAK - peak):.2f}dB", "-ac", "1", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "64k", "-map_metadata", "-1", "-id3v2_version", "0", tmp)
    f = f"{name}.{hashlib.md5(open(tmp, 'rb').read()).hexdigest()[:8]}.mp3"
    os.replace(tmp, os.path.join(OUT, f))
    ms, on, top = shape(os.path.join(OUT, f))
    return dict(f=f, t=words.replace(". ... ", "... "), ms=ms, on=on, top=top)


def main():
    sounds, rules = sys.argv[1], json.load(open(sys.argv[2]))["lines"]
    os.makedirs(OUT, exist_ok=True)
    jobs = {}  # clip name -> (sound, words); a sound a Hunter says twice is one clip
    for hid, (gid, *parts) in LINES.items():
        for n, p in enumerate(parts, 1):
            moment, k = p.rsplit("_", 1)
            jobs[hid, n] = os.path.join(sounds, f"{gid}_{p}.ogg"), rules[gid][moment][int(k) - 1]
    if len(sys.argv) > 3:
        jobs.update({("susu", n): (os.path.join(sys.argv[3], f + ".wav"), w) for n, (f, w) in enumerate(SUSU, 1)})
    first = {}
    for (hid, n), (src, words) in jobs.items():
        first.setdefault((src, words), f"{hid}-{n}")
    with ThreadPoolExecutor(16) as pool:
        made = dict(zip(first, pool.map(lambda j: clip(j[0], first[j], j[1]), first)))
    rows = {}
    for (hid, n), j in jobs.items():
        rows.setdefault(hid, []).append(made[j])
    used = {r["f"] for v in rows.values() for r in v}
    for f in os.listdir(OUT):
        if f not in used:
            os.remove(os.path.join(OUT, f))
    with open(os.path.join(ROOT, "tools", "glass-site", "voices.json"), "w") as o:
        json.dump(rows, o, indent=1, ensure_ascii=False)
        o.write("\n")
    print(len(rows), "Hunters,", len(used), "clips,", sum(os.path.getsize(os.path.join(OUT, f)) for f in used) // 1024, "KB")


main()
