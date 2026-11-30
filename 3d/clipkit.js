// clipkit.js: the clip picker shared by /3d and /3d/v95 (11-28). Imported as an ES module; "three" comes from each page's importmap.
// A hunter's GAME slots (idle, walk, run, jump, attack, crouch, lmb ... from content/rules/warden_native.json on main) are buttons labelled
// slot + the real clip name; a slot the hunter has no clip for shows "missing" in red; kit moves (kmoves rows) and every clip in the file follow.
// The slot list is data (spec.sl), so a new slot in the game data shows up with no change here.
//   const kit = clipKit(THREE, el);  kit.set(scene, animations, spec, extraClips);  kit.update(dt) every frame;  kit.clear();
//   spec = {sl:[[slot, clip|null, ok]], ar: crouch_arms_from|null, ro: arm_roots|null, km:[[id, clip, ok, {then,hold,hold_from,rate,fade,upper,body}]]}
const LOOPING = new Set(["idle", "walk", "run", "crouch", "glide", "stomp", "lmb_hold", "downed"]);   // held / cycling in game; the rest are one-shots
const CSS = `.ck{display:flex;flex-direction:column;gap:8px}.ck h4{margin:2px 0 0;font-size:12px;font-weight:700;color:var(--muted,#888);letter-spacing:.04em;text-transform:uppercase}
.ck .row{display:flex;flex-wrap:wrap;gap:6px;max-height:170px;overflow:auto}
.ck button{font:inherit;font-size:13px;background:transparent;color:var(--fg,#eee);border:1px solid var(--line,#555);border-radius:7px;padding:4px 9px;cursor:pointer;text-align:left}
.ck button small{display:block;font-size:11px;color:var(--muted,#999)}
.ck button[aria-pressed="true"]{background:var(--accent,#9b8cff);border-color:var(--accent,#9b8cff);color:#1d1a29}.ck button[aria-pressed="true"] small{color:#1d1a29}
.ck button.miss{color:#e5484d;border-color:#e5484d;border-style:dashed;cursor:not-allowed;opacity:.9}.ck button.miss small{color:#e5484d}
.ck .ctl{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;font-size:13px;color:var(--muted,#999)}.ck .ctl input[type=range]{width:min(140px,40vw);accent-color:var(--accent,#9b8cff)}
.ck .st{font-size:12px;color:var(--muted,#999);min-height:1.2em}.ck .empty{margin:0;font-size:13px;color:var(--muted,#999)}
.ck details summary{cursor:pointer;font-size:12px;font-weight:700;color:var(--muted,#888);letter-spacing:.04em;text-transform:uppercase}`;

export function clipKit(THREE, root) {
  if (!document.getElementById("ck-css")) { const s = document.createElement("style"); s.id = "ck-css"; s.textContent = CSS; document.head.appendChild(s); }
  let mixer = null, scene = null, byName = new Map(), spec = null, action = null, paused = false, speed = 1, cur = null, merged = new Map(), btns = [];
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
    const loopAll = loopEl.checked, one = !(opts.loop || loopAll);
    const prev = action; action = mixer.clipAction(clip); action.reset();
    action.timeScale = opts.rate || 1; action.enabled = true;
    action.setLoop(one ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); action.clampWhenFinished = opts.hold !== false;
    cur = { clip, hold_from: !loopAll && opts.hold_from ? opts.hold_from : 0, then: !loopAll ? opts.then : null, one };
    action.play(); if (prev && prev !== action) { prev.crossFadeTo(action, opts.fade || 0.15, false); }
    paused = false; playBtn.textContent = "Pause"; mark(label); status(opts.note || (label + ": " + clip.duration.toFixed(2) + " s, " + clip.tracks.length + " tracks" + (one ? ", once (as the game plays it)" : ", looping")));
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
  const slotsBox = el("div"), movesBox = el("div"), allBox = el("details");
  const ctl = el("div", "ctl"), playBtn = el("button", "", "Pause"), spd = el("input"), spv = el("span", "", "1.0x"), loopL = el("label"), loopEl = el("input"), st = el("div", "st");
  playBtn.type = "button"; spd.type = "range"; spd.min = "0.1"; spd.max = "2"; spd.step = "0.1"; spd.value = "1"; loopEl.type = "checkbox"; loopEl.checked = true;
  loopL.append(loopEl, " Loop (off = as the game plays it)"); const sl = el("label", "", "Speed "); sl.append(spd); ctl.append(playBtn, sl, spv, loopL);
  playBtn.onclick = () => { paused = !paused; playBtn.textContent = paused ? "Play" : "Pause"; };
  spd.oninput = () => { speed = +spd.value; spv.textContent = speed.toFixed(1) + "x"; };
  loopEl.onchange = () => { if (cur && btns.length) { const b = btns.find(x => x.getAttribute("aria-pressed") === "true"); if (b) b.click(); } };
  root.append(slotsBox, movesBox, allBox, ctl, st);
  // empty the picker (and say why); the controls stay
  api.message = txt => { stop(); scene = null; slotsBox.innerHTML = movesBox.innerHTML = allBox.innerHTML = ""; if (txt) slotsBox.append(el("p", "empty", txt)); status(""); };

  function btn(box, slotLabel, clipName, ok, onclick, key) {
    const b = el("button"); b.type = "button"; b.dataset.clip = key; b.append(document.createTextNode(slotLabel));
    const sm = el("small", "", ok ? clipName : clipName ? clipName + " (not in the file)" : ""); if (!ok) { b.classList.add("miss"); b.title = "No clip for this slot"; b.lastChild.textContent = slotLabel + ": missing"; sm.textContent = clipName ? clipName + " not in the file" : ""; b.setAttribute("aria-disabled", "true"); }
    else { b.title = clipName; b.onclick = onclick; }
    if (sm.textContent) b.append(sm); box.appendChild(b); btns.push(b);
  }

  api.set = (sc, anims, sp, extra) => {
    stop(); scene = sc; spec = sp && sp.sl ? sp : null; byName = new Map();
    for (const c of (anims || [])) if (!byName.has(c.name)) byName.set(c.name, c);
    for (const c of (extra || [])) if (!byName.has(c.name)) byName.set(c.name, c);
    slotsBox.innerHTML = movesBox.innerHTML = allBox.innerHTML = ""; btns = [];
    if (!byName.size) { slotsBox.append(el("p", "empty", "This model has no animations yet.")); status(""); return; }
    mixer = new THREE.AnimationMixer(scene);
    mixer.addEventListener("finished", () => { if (cur && cur.then) { const t = clipOf(cur.then), c = cur; cur = null; if (t) { const a = mixer.clipAction(t); a.reset(); a.setLoop(THREE.LoopRepeat, Infinity); a.play(); action.crossFadeTo(a, 0.15, false); action = a; } } });
    if (spec) {
      slotsBox.append(el("h4", "", "Game slots (" + spec.sl.filter(s => s[2]).length + " of " + spec.sl.length + " have a clip)"));
      const row = el("div", "row"); slotsBox.append(row);
      for (const [slot, clip, ok] of spec.sl) btn(row, slot, clip, ok, () => playSlot(slot, clip), "slot:" + slot);
      if (spec.km && spec.km.length) {
        movesBox.append(el("h4", "", "Kit moves (" + spec.km.filter(k => k[2]).length + " clips)")); const r2 = el("div", "row"); movesBox.append(r2);
        for (const [id, clip, ok, o] of spec.km) btn(r2, id, clip, ok, () => playMove(id, clip, o || {}), "move:" + id);
      }
    }
    const sum = el("summary", "", "All clips in the file (" + byName.size + ")"); allBox.append(sum); const r3 = el("div", "row"); allBox.append(r3);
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
