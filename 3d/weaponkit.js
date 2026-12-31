// weaponkit.js: the Weapon On/Off switch of the Model Room hunters page (12-27, owner: "some have no weapon, some do, some are off - be consistent").
// Every Hunter item the build marks with x.w = {mats, nodes, grow, add} gets:
//   * its weapon meshes found (by material name, or by the name of the mesh or anything above it) and tagged, so one switch shows or hides all of them;
//   * the weapon pieces the Meshy body lacks (Kael's sword, Gil's swordfish, Grimble's gun, Motley's cards) hung on the same bone the game hangs them on,
//     seated by the build's 4x4 (weapons_build.py repeats WardenProps.carry / WardenGunProp: right-hand bone, place, turn, size);
//   * Lace's bow grown 1.5x about its grip, as warden_native.json "weapon_grow" does in the game.
// Who holds what: weapon_sets.py. Nothing to take off (Cinder, Tenzo, Sparkle; Vex's arm is the barrel; w.fixed, Grimble's gun behind his hip, always shows): the switch is not shown (owner 12-28).
// Tested on every model in a real browser by weapon_browser.py (room3d-check --weapons).
//   const wk = weaponKit(THREE, buttonEl);  await wk.prepare(gltf, item, loadPiece);  wk.tick(clipName);  wk.follow(camera) before each render;  wk.drop(entry)
// loadPiece(file) -> Promise<gltf scene root> (the page decrypts + parses + gameLooks it).
const KEY = "boki-room-weapon";
export function weaponKit(THREE, btn) {
  let on = true; try { on = localStorage.getItem(KEY) !== "0"; } catch (e) {}
  const entries = new Set(); let shown = null;   // shown: the entry whose button state is on screen (null = none / a Boki)
  // does `o`, or anything above it, have a name that passes? GLTFLoader makes a node with two materials a Group: the name is on the group, not on its meshes
  const under = (o, ok) => { for (let p = o; p; p = p.parent) if (ok(p.name)) return true; return false; };
  const GUN_HAND = /(^|[_ ])(shot|shoot|fire|aim|dr_|attack|lmb|blast)/i;   // Grimble draws the gun while he aims or fires, otherwise it rides his hip (WardenGunProp)

  function paint() {
    if (!btn) return;
    const has = !!shown && shown.has;   // line-up (shown === true) and models with a weapon
    btn.hidden = shown === null || !has;
    btn.setAttribute("aria-pressed", String(on)); btn.textContent = "Weapon: " + (on ? "On" : "Off");
  }
  function setVis(e) {
    const v = on || e.fixed;
    e.meshes.forEach(m => { m.visible = v; });
    e.pieces.forEach(p => { p.holder.visible = v && p.socket === e.socket; });
  }
  // Motley's cards, as scripts/heroes/warden_orbits.gd _deal draws them while he stands: fanned round the outer side of his hand, faces to the camera
  const V = () => new THREE.Vector3(), side = V(), top = V(), back = V(), hand = V(), away = V(), at = V(), to = V(), x = V(), y = V(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  function deal(e, camera) {
    if (camera) camera.matrixWorld.extractBasis(side, top, back); else { side.set(-1, 0, 0); top.set(0, 1, 0); back.set(0, 0, -1); }   // (no camera yet: the page's front view)
    const t = performance.now() / 1000, W = Math.PI * 2;
    for (const f of e.fans) {
      e.scene.updateWorldMatrix(true, false); f.bone.updateWorldMatrix(true, false); f.bone.getWorldPosition(hand).addScaledVector(back, 0.25 * f.k);
      e.scene.getWorldQuaternion(qs); away.fromArray(f.out).applyQuaternion(qs);
      const across = away.dot(side), way = Math.atan2(0.2, across / Math.sqrt(across * across + 0.05)) + 0.16 * Math.sin(W * 0.12 * t), half = (f.cards.length - 1) / 2;
      f.cards.forEach((c, i) => {
        const turn = way - (f.slots[i] - half) * f.step * Math.PI / 180, bob = 0.025 * f.k * Math.sin(W * 0.5 * t + i * 2.1);
        at.copy(hand).addScaledVector(side, Math.cos(turn) * f.far * f.k).addScaledVector(top, Math.sin(turn) * f.far * f.k + bob);
        if (camera) to.setFromMatrixPosition(camera.matrixWorld).sub(at).normalize(); else to.copy(back);
        const tip = Math.min(Math.asin(Math.max(-1, Math.min(1, to.y))), f.pitch * Math.PI / 180), flat = Math.hypot(to.x, to.z) || 1;
        to.set(to.x / flat * Math.cos(tip), Math.sin(tip), to.z / flat * Math.cos(tip)); x.set(0, 1, 0).cross(to).normalize(); y.copy(to).cross(x);
        q.setFromRotationMatrix(m4.makeBasis(x, y, to)).multiply(new THREE.Quaternion().setFromAxisAngle(Z, f.lean[i] + 0.07 * Math.sin(W * 0.65 * t + i * 2.1)));
        c.position.copy(e.scene.worldToLocal(at)); c.quaternion.copy(qs).invert().multiply(q); c.scale.setScalar(f.k);
      });
    }
  }
  const api = {
    follow(camera) { entries.forEach(e => { if (e.fans.length && on && e.scene.visible) deal(e, camera); }); },
    get on() { return on; },
    set(v) { on = !!v; try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) {} entries.forEach(setVis); paint(); },
    // which model the button speaks for: an entry (a model), "lineup" (all heroes, always enabled) or null (a Boki: button hidden)
    show(entry) {
      shown = entry === "lineup" ? { has: true } : entry;
      paint();
    },
    drop(e) { if (e) entries.delete(e); },
    tick(clipName) {   // Grimble's gun: hip at rest, hand while he aims / fires
      entries.forEach(e => {
        if (!e.hasSockets) return;
        const s = clipName && GUN_HAND.test(clipName) ? "hand" : "hip";
        if (s !== e.socket) { e.socket = s; setVis(e); }
      });
    },
    async prepare(g, x, loadPiece) {
      const w = x && x.w, e = { scene: g.scene, has: !!w && !w.fixed, fixed: !!(w && w.fixed), meshes: [], pieces: [], fans: [], socket: "hip", hasSockets: false };
      if (!w) return e;
      const mats = new Set(w.mats || []), nodes = new Set(w.nodes || []);
      g.scene.traverse(o => {
        if (!o.isMesh) return;
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        if (under(o, n => nodes.has(n)) || ms.some(m => m && mats.has(m.name))) e.meshes.push(o);
      });
      if (!e.meshes.length && !(w.add || []).length) e.has = false;   // nothing found: no dead button (the check reports it)
      // grow: {mesh, k, grip:[x,y,z] in the mesh's bind space}: a point p goes to grip + k (p - grip) (WardenWeaponGrow)
      if (w.grow) for (const gr of [].concat(w.grow)) {
        const k = gr.k, c = gr.grip, done = new Set();   // (the parts of one mesh may share their points: grow those once)
        g.scene.traverse(o => {
          if (!o.isMesh || !under(o, n => n === gr.mesh)) return;
          const pa = o.geometry.attributes.position;
          if (!done.has(pa)) { done.add(pa); for (let i = 0; i < pa.count; i++) pa.setXYZ(i, c[0] + k * (pa.getX(i) - c[0]), c[1] + k * (pa.getY(i) - c[1]), c[2] + k * (pa.getZ(i) - c[2])); }
          pa.needsUpdate = true; o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere();
        });
      }
      for (const p of w.add || []) {
        const bone = g.scene.getObjectByName(p.bone); if (!bone) continue;
        let sc; try { sc = await loadPiece(p.f); } catch (err) { continue; }
        const holder = new THREE.Group(); holder.name = "weapon_" + p.name;
        if (p.fan) {   // loose things that float round the hand: they follow its place, not its turn
          holder.add(sc); g.scene.add(holder);
          const cards = []; sc.traverse(o => { if (/^weapon(_\d+)?$/.test(o.name)) cards.push(o); });
          e.fans.push({ ...p.fan, bone, holder, cards }); e.pieces.push({ holder, socket: null }); deal(e, null); continue;
        }
        holder.matrixAutoUpdate = false;
        holder.matrix.fromArray(p.m); holder.matrixWorldNeedsUpdate = true; holder.add(sc); bone.add(holder);
        e.pieces.push({ holder, socket: p.socket || null });
        if (p.socket) { e.hasSockets = true; }
      }
      if (e.hasSockets) e.pieces.forEach(p => { if (!p.socket) p.socket = "hip"; });
      else e.socket = null;
      entries.add(e); setVis(e);
      return e;
    },
  };
  if (btn) btn.onclick = () => api.set(!on);
  return api;
}
