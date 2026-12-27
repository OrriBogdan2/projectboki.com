// weaponkit.js: the Weapon On/Off switch of the Model Room hunters page (12-27, owner: "some have no weapon, some do, some are off - be consistent").
// Every Hunter item the build marks with x.w = {mats, nodes, grow, add} gets:
//   * its weapon meshes found (by mesh/material name) and tagged, so one switch shows or hides all of them;
//   * the weapon pieces the Meshy body lacks (Kael's sword, Gil's swordfish, Grimble's gun) hung on the same bone the game hangs them on,
//     seated by the build's 4x4 (weapons_build.py repeats WardenProps.carry / WardenGunProp: right-hand bone, place, turn, size);
//   * Lace's bow grown 1.5x about its grip, as warden_native.json "weapon_grow" does in the game.
// A hunter with no x.w truly has no weapon: the switch stays visible, greyed, "Weapon: none".
//   const wk = weaponKit(THREE, buttonEl);  await wk.prepare(gltf, item, loadPiece);  wk.tick(clipName);  wk.drop(entry)
// loadPiece(file) -> Promise<gltf scene root> (the page decrypts + parses + gameLooks it).
const KEY = "boki-room-weapon";
export function weaponKit(THREE, btn) {
  let on = true; try { on = localStorage.getItem(KEY) !== "0"; } catch (e) {}
  const entries = new Set(); let shown = null;   // shown: the entry whose button state is on screen (null = none / a Boki)
  const GUN_HAND = /(^|[_ ])(shot|shoot|fire|aim|dr_|attack|lmb|blast)/i;   // Grimble draws the gun while he aims or fires, otherwise it rides his hip (WardenGunProp)

  function paint() {
    if (!btn) return;
    const has = !shown || shown.has;   // line-up (shown === true) and models with a weapon
    btn.disabled = !has; btn.setAttribute("aria-disabled", String(!has));
    btn.setAttribute("aria-pressed", String(has && on));
    btn.textContent = has ? "Weapon: " + (on ? "On" : "Off") : "Weapon: none";
    btn.title = has ? "Show or hide the weapon (remembered)" : "This Hunter has no weapon in the game";
  }
  function setVis(e) {
    e.meshes.forEach(m => { m.visible = on; });
    e.pieces.forEach(p => { p.holder.visible = on && p.socket === e.socket; });
  }
  const api = {
    get on() { return on; },
    set(v) { on = !!v; try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) {} entries.forEach(setVis); paint(); },
    // which model the button speaks for: an entry (a model), "lineup" (all heroes, always enabled) or null (a Boki: button hidden)
    show(entry) {
      shown = entry === "lineup" ? { has: true } : entry;
      if (btn) btn.hidden = entry === null;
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
      const w = x && x.w, e = { scene: g.scene, has: !!w, meshes: [], pieces: [], socket: "hip", hasSockets: false };
      if (!w) return e;
      const mats = new Set(w.mats || []), nodes = new Set(w.nodes || []);
      g.scene.traverse(o => {
        if (!o.isMesh) return;
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        if (nodes.has(o.name) || ms.some(m => m && mats.has(m.name))) e.meshes.push(o);
      });
      // grow: {mesh, k, grip:[x,y,z] in the mesh's bind space}: a point p goes to grip + k (p - grip) (WardenWeaponGrow)
      if (w.grow) for (const gr of [].concat(w.grow)) {
        const mesh = e.meshes.find(m => m.name === gr.mesh) || (() => { let f = null; g.scene.traverse(o => { if (o.isMesh && o.name === gr.mesh) f = o; }); return f; })();
        if (!mesh) continue;
        const pa = mesh.geometry.attributes.position, k = gr.k, c = gr.grip;
        for (let i = 0; i < pa.count; i++) pa.setXYZ(i, c[0] + k * (pa.getX(i) - c[0]), c[1] + k * (pa.getY(i) - c[1]), c[2] + k * (pa.getZ(i) - c[2]));
        pa.needsUpdate = true; mesh.geometry.computeBoundingBox(); mesh.geometry.computeBoundingSphere();
      }
      for (const p of w.add || []) {
        const bone = g.scene.getObjectByName(p.bone); if (!bone) continue;
        let sc; try { sc = await loadPiece(p.f); } catch (err) { continue; }
        const holder = new THREE.Group(); holder.name = "weapon_" + p.name; holder.matrixAutoUpdate = false;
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
  if (btn) btn.onclick = () => { if (!btn.disabled) api.set(!on); };
  return api;
}
