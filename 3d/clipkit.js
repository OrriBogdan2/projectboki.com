// clipkit.js: the clip picker shared by /3d and /3d/v95 (11-28; regrouped 12-21). Imported as an ES module; "three" comes from each page's importmap.
// A hunter's GAME slots (idle, walk, run, jump, attack, crouch, lmb ... from content/rules/warden_native.json on main) are buttons labelled
// slot + the real clip name; a slot the hunter has no clip for shows "missing" in red; kit moves (kmoves rows) and every clip in the file follow.
// The slot list is data (spec.sl), so a new slot in the game data shows up with no change here.
// 12-21: only what the GAME plays is listed, in groups (spec.g from room_lib.spec_for: Idles, Movement, Emotes, Hit, then one group per ability
// "LMB - name" with every variant). Each clip says custom (a clip we made) or Meshy stock (spec.st names); spec.gap lists what the hunter lacks.
// The raw clip list of the file stays collapsed at the bottom, for models with no game data.
//   const kit = clipKit(THREE, el);  kit.set(scene, animations, spec, extraClips);  kit.update(dt) every frame;  kit.clear();
//   spec = {sl:[[slot, clip|null, ok]], ar: crouch_arms_from|null, ro: arm_roots|null, km:[[id, clip, ok, {then,hold,hold_from,rate,fade,upper,body}]]}
const LOOPING = new Set(["idle", "walk", "run", "crouch", "glide", "stomp", "lmb_hold", "downed"]);   // held / cycling in game; the rest are one-shots
const CSS = `.ck{display:flex;flex-direction:column;gap:16px}.ck h4{margin:0 0 8px;font-size:12px;font-weight:700;color:var(--muted,#888);letter-spacing:.04em;text-transform:uppercase}
.ck h4 em{font-style:normal;text-transform:none;letter-spacing:0;font-weight:500;margin-left:8px}
.ck .row{display:flex;flex-wrap:wrap;gap:8px}.ck .grp{display:block}.ck .grps{display:flex;flex-direction:column;gap:16px}
.ck button{font:inherit;font-size:13px;background:transparent;color:var(--fg,#eee);border:1px solid var(--line,#555);border-radius:7px;padding:5px 10px;cursor:pointer;text-align:left;min-height:40px;line-height:1.25}
.ck button small{display:block;font-size:11px;color:var(--muted,#999);margin-top:2px}
.ck button .tag{display:inline-block;margin-left:8px;padding:0 6px;border-radius:9px;font-size:10px;font-weight:700;letter-spacing:.03em;vertical-align:1px;background:rgba(155,140,255,.22);color:var(--accent,#9b8cff)}
.ck button .tag.stock{background:rgba(160,160,160,.2);color:var(--muted,#999)}
.ck button[aria-pressed="true"]{background:var(--accent,#9b8cff);border-color:var(--accent,#9b8cff);color:#1d1a29}.ck button[aria-pressed="true"] small{color:#1d1a29}
.ck button[aria-pressed="true"] .tag{background:rgba(29,26,41,.18);color:#1d1a29}
.ck button.miss{color:#e5484d;border-color:#e5484d;border-style:dashed;cursor:not-allowed;opacity:.9}.ck button.miss small{color:#e5484d}
.ck .ctl{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;font-size:13px;color:var(--muted,#999)}.ck .ctl input[type=range]{width:min(140px,40vw);accent-color:var(--accent,#9b8cff)}
.ck .ctl button{min-height:34px}.ck .seg{display:inline-flex;gap:0}.ck .seg button{border-radius:0;min-height:34px}.ck .seg button:first-child{border-radius:7px 0 0 7px}.ck .seg button:last-child{border-radius:0 7px 7px 0;border-left-width:0}
.ck .st{font-size:12px;color:var(--muted,#999);min-height:1.2em}.ck .empty{margin:0;font-size:13px;color:var(--muted,#999)}
.ck .gaps{border:1px solid var(--line,#555);border-radius:8px;padding:10px 12px}.ck .gaps ul{margin:8px 0 0;padding-left:18px;font-size:13px;color:#e5484d;display:flex;flex-direction:column;gap:4px}
.ck .gaps summary,.ck details summary{cursor:pointer;font-size:12px;font-weight:700;color:var(--muted,#888);letter-spacing:.04em;text-transform:uppercase}.ck details>.row{margin-top:8px}
.ck .ok{margin:0;font-size:13px;color:var(--muted,#999)}`;

export function clipKit(THREE, root) {
  if (!document.getElementById("ck-css")) { const s = document.createElement("style"); s.id = "ck-css"; s.textContent = CSS; document.head.appendChild(s); }
  let loopMode = "loop", lastBtn = null, mixer = null, scene = null, byName = new Map(), spec = null, action = null, paused = false, speed = 1, cur = null, merged = new Map(), btns = [];
  root.classList.add("ck");
  const api = { get paused() { return paused; }, get speed() { return speed; }, get playing() { return cur; } };
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };

  function stop() { if (mixer) { mixer.stopAllAction(); if (scene) mixer.uncacheRoot(scene); } mixer = null; action = null; cur = null; merged = new Map(); btns = []; }

  // The game's _arms_swapped: the state's clip with the arm bones' tracks (bones below arm_roots) taken from another slot's clip, time-scaled so
  // they cycle once per loop. A bone the source clip does not key keeps the state clip's track.
  function armsSwapped(base, arms, roots) {
    const key = base.name + "+" + arms.name; if (merged.has(key)) return merged.get(key);
    const bones = new Set();
    for (const r of roots) { const n = scene.getObjectByName(r) || scene.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(r)); if (n) n.traverse(o => bones.add(THREE.PropertyBinding.sanitizeNodeName(o.name))); }
    const k = base.duration / arms.duration, src = new Map(arms.tracks.map(t => [t.name, t]));
    const tracks = base.tracks.map(t => {
      const s = src.get(t.name);
      if (!s || !bones.has(t.name.split(".")[0])) return t;
      const c = s.clone(); for (let i = 0; i < c.times.length; i++) c.times[i] *= k; return c;
    });
    const c = new THREE.AnimationClip(base.name + "_arms", base.duration, tracks); merged.set(key, c); return c;
  }

  function mark(name) { btns.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.clip === name && !b.classList.contains("miss")))); }
  function status(t) { st.textContent = t; }

  // opts: {loop: force looping, then, hold, hold_from, rate, fade}
  function run(clip, label, opts = {}) {
    if (!mixer || !clip) return;
    const loopAll = loopMode === "loop", one = !loopAll;
    const prev = action; action = mixer.clipAction(clip); action.reset();
    action.timeScale = opts.rate || 1; action.enabled = true;
    action.setLoop(one ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); action.clampWhenFinished = opts.hold !== false;
    cur = { clip, hold_from: !loopAll && opts.hold_from ? opts.hold_from : 0, then: !loopAll ? opts.then : null, one };
    action.play(); if (prev && prev !== action) { prev.crossFadeTo(action, opts.fade || 0.15, false); }
    paused = false; playBtn.textContent = "Pause"; lastBtn = label; mark(label); status(opts.note || (label + ": " + clip.duration.toFixed(2) + " s, " + clip.tracks.length + " tracks" + (one ? ", plays once" : ", looping")));
  }
  const clipOf = n => byName.get(n);
  function playSlot(slot, clipName) {
    let c = clipOf(clipName); if (!c) return; let note = slot + ": " + clipName + " (" + c.duration.toFixed(2) + " s)";
    if (slot === "crouch" && spec.ar) {
      const from = spec.sl.find(s => s[0] === spec.ar), ac = from && clipOf(from[1]);
      if (ac) { c = armsSwapped(c, ac, spec.ro || ["LeftShoulder", "RightShoulder"]); note += ", arms from " + spec.ar + " (" + from[1] + ") as the game's crouch_arms_from"; }
    }
    run(c, "slot:" + slot, { loop: LOOPING.has(slot), note });
  }
  function playMove(id, clipName, o) {
    const c = clipOf(clipName); if (!c) return;
    const then = o.then && clipOf(o.then);
    run(c, "move:" + id, { hold: o.hold !== false && !o.upper, hold_from: o.hold_from, rate: o.rate, fade: o.fade, then: then ? o.then : null,
      note: id + ": " + clipName + " (" + c.duration.toFixed(2) + " s)" + (o.upper ? ", arms-only layer in game (shown full body)" : "") + (then ? ", then loops " + o.then : "") });
  }

  // controls (built once)
  root.innerHTML = "";
  const slotsBox = el("div", "grps"), gapBox = el("div"), allBox = el("details");
  const ctl = el("div", "ctl"), playBtn = el("button", "", "Pause"), replayBtn = el("button", "", "Replay"), spd = el("input"), spv = el("span", "", "1.0x"), st = el("div", "st");
  const seg = el("div", "seg"), loopB = el("button", "", "Loop"), onceB = el("button", "", "Play once");
  for (const b of [playBtn, replayBtn, loopB, onceB]) b.type = "button";
  spd.type = "range"; spd.min = "0.1"; spd.max = "2"; spd.step = "0.1"; spd.value = "1"; seg.append(loopB, onceB);
  const sl = el("label", "", "Speed "); sl.append(spd); ctl.append(playBtn, replayBtn, seg, sl, spv);
  const setMode = m => { loopMode = m; loopB.setAttribute("aria-pressed", String(m === "loop")); onceB.setAttribute("aria-pressed", String(m === "once")); replayBtn.click(); };
  playBtn.onclick = () => { paused = !paused; playBtn.textContent = paused ? "Play" : "Pause"; };
  replayBtn.onclick = () => { const b = btns.find(x => x.dataset.clip === lastBtn); if (b && !b.classList.contains("miss")) b.click(); };
  loopB.onclick = () => setMode("loop"); onceB.onclick = () => setMode("once"); loopB.setAttribute("aria-pressed", "true"); onceB.setAttribute("aria-pressed", "false");
  spd.oninput = () => { speed = +spd.value; spv.textContent = speed.toFixed(1) + "x"; };
  root.append(ctl, st, slotsBox, gapBox, allBox);
  // empty the picker (and say why); the controls stay
  api.message = txt => { stop(); scene = null; slotsBox.innerHTML = gapBox.innerHTML = allBox.innerHTML = ""; if (txt) slotsBox.append(el("p", "empty", txt)); status(""); };

  let stock = new Set();
  function btn(box, label, clipName, ok, onclick, key, tag) {
    const b = el("button"); b.type = "button"; b.dataset.clip = key; b.append(document.createTextNode(label));
    if (ok && tag !== null) { const t = el("span", "tag" + (stock.has(clipName) ? " stock" : ""), stock.has(clipName) ? "Meshy stock" : "custom"); b.append(t); }
    const sm = el("small", "", ok ? clipName : (clipName ? clipName + " is not in the files" : "missing"));
    if (!ok) { b.classList.add("miss"); b.title = "No clip for this"; b.setAttribute("aria-disabled", "true"); }
    else { b.title = clipName; b.onclick = onclick; }
    b.append(sm); box.appendChild(b); btns.push(b);
  }

  api.set = (sc, anims, sp, extra) => {
    stop(); scene = sc; spec = sp && sp.sl ? sp : null; byName = new Map(); stock = new Set(spec && spec.st || []);
    for (const c of (anims || [])) if (!byName.has(c.name)) byName.set(c.name, c);
    for (const c of (extra || [])) if (!byName.has(c.name)) byName.set(c.name, c);
    slotsBox.innerHTML = gapBox.innerHTML = allBox.innerHTML = ""; btns = [];
    if (!byName.size) { slotsBox.append(el("p", "empty", "This model has no animations yet.")); status(""); return; }
    mixer = new THREE.AnimationMixer(scene);
    mixer.addEventListener("finished", () => { if (cur && cur.then) { const t = clipOf(cur.then), c = cur; cur = null; if (t) { const a = mixer.clipAction(t); a.reset(); a.setLoop(THREE.LoopRepeat, Infinity); a.play(); action.crossFadeTo(a, 0.15, false); action = a; } } });
    if (spec) {
      const slot = new Map(spec.sl.map(s => [s[0], s])), move = new Map(spec.km.map(k => [k[0], k]));
      const groups = spec.g || [["Game slots", spec.sl.filter(s => s[1]).map(s => ["s", s[0], s[0]])], ["Kit moves", spec.km.map(k => ["m", k[0], k[0]])]];
      let n = 0;
      for (const [title, items] of groups) {
        if (!items.length) continue;
        const quiet = title.startsWith("No direct"), g = el(quiet ? "details" : "div", "grp"), h = el(quiet ? "summary" : "h4", "", title), row = el("div", "row"); g.append(h, row); slotsBox.append(g);   // the "no play() call found" group starts collapsed
        for (const [kind, id, label] of items) {
          if (kind === "s") { const [, clip, ok] = slot.get(id); btn(row, label, clip, ok, () => playSlot(id, clip), "slot:" + id); n += ok ? 1 : 0; }
          else { const [, clip, ok, o] = move.get(id); btn(row, label, clip, ok, () => playMove(id, clip, o || {}), "move:" + id); n += ok ? 1 : 0; }
        }
        h.append(el("em", "", items.length + (items.length === 1 ? " clip" : " clips")));
      }
      const gaps = spec.gap || [], gb = el("details", "gaps"); gb.open = gaps.length > 0;
      gb.append(el("summary", "", "Missing for this hunter (" + gaps.length + ")"));
      if (gaps.length) { const ul = el("ul"); for (const t of gaps) ul.append(el("li", "", t)); gb.append(ul); } else gb.append(el("p", "ok", "Nothing: every slot and ability has a clip."));
      gapBox.append(gb);
    }
    const sum = el("summary", "", (spec ? "Raw file list, includes clips the game never plays (" : "All clips in the file (") + byName.size + ")"); allBox.append(sum); const r3 = el("div", "row"); allBox.append(r3);
    for (const [n, c] of byName) { const b = el("button", "", n); b.type = "button"; b.title = c.duration.toFixed(2) + " s"; b.dataset.clip = "clip:" + n; b.onclick = () => run(c, "clip:" + n, { loop: true }); r3.append(b); btns.push(b); }
    if (!spec) allBox.open = true;
    const idle = spec && spec.sl.find(s => s[0] === "idle" && s[2]);
    if (idle) playSlot("idle", idle[1]); else { const n = byName.has("idle") ? "idle" : byName.keys().next().value; run(byName.get(n), "clip:" + n, { loop: true }); }
    mixer.update(0);
  };
  api.update = dt => { if (!mixer || paused) return; mixer.update(dt * speed); if (cur && cur.hold_from && action && action.time >= cur.clip.duration - 0.02) action.time = cur.hold_from; };
  return api;
}

// A borrowed clips-only glb (<art>_clips.glb: the kit moves keyed on the same skeleton) -> its AnimationClips. loader = the page's GLTFLoader.
export const loadClipFile = (loader, buf) => new Promise((res, rej) => loader.parse(buf, "", g => res(g.animations || []), rej));
