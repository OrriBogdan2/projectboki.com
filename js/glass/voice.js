/* The Hunters speak (owner 12-28 "a little voice icon to hear them, and then if you click them an easter egg reaction").
   The sound icon by the name says the Hunter's pick line; a tap on the Hunter (never a swipe or a drag) says the next of three, and
   three quick taps get the answer of somebody poked too much. One voice at a time, never a sound without a tap, and no sound file is
   fetched before the first one. Lines: tools/glass-site/voices.py. A Hunter without lines has no icon, but a tap is still told.
   Told to the page, once per tap that counts: document "boki:tap", detail { id, n, kind, ms, on, top, x, y, start } (HOOK.md of
   job site-voices-1228: the figure code answers it with a move). */
(function () {
  "use strict";
  var d = document, stage = d.getElementById("stage"), zone = stage || d.querySelector(".h-roster"); if (!zone) return;
  var row = zone.querySelector(".vo-row"), btn = row.querySelector(".vo"), say = row.querySelector(".vo-say"), all = window.BOKI_HUNTERS;
  var KIND = ["pick", "ult", "fun", "fast"], AC = window.AudioContext || window.webkitAudioContext, art = zone.querySelector(".stage-art, .h-art");
  // who is on show: { id, name, hit, say: [{f, t, ms, on, top}] }
  var who = function () { return stage ? all.filter(function (h) { return h.name === d.getElementById("st-name").textContent; })[0] : JSON.parse(row.getAttribute("data-who")); };
  var me = who(), next = 0, tok = 0, live = null, endT = 0, restT = 0, asked = false, ctx = null, files = {};

  // Web Audio, not an <audio> element: an iPhone does not let a page turn an <audio> element down, so nothing could fade.
  // The iPhone's mute switch: the icon is a clear wish to hear, so it plays like a video would; a tap on the Hunter alone is a surprise and
  // stays silent on a muted phone (the words still show) until the icon has been used once.
  var wake = function () {
    clearTimeout(restT);
    try { ctx = ctx || new AC(); if (navigator.audioSession) navigator.audioSession.type = asked ? "playback" : "ambient"; if (ctx.state !== "running") ctx.resume().catch(function () {}); } catch (e) { ctx = null; }
  };
  var load = function (f) {
    if (!files[f]) files[f] = fetch("/assets/voice/" + f, { priority: "high" }).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); });
    files[f].catch(function () { delete files[f]; }); // a lost connection: the next tap tries again
    return files[f];
  };
  var hush = function (ms) { // fades out whatever is said
    tok++; clearTimeout(endT); btn.setAttribute("aria-pressed", "false"); row.classList.remove("on", "wave");
    if (live) { var t = ctx.currentTime, g = live.g.gain; g.setValueAtTime(1, t); g.linearRampToValueAtTime(0, t + ms / 1000); live.s.stop(t + ms / 1000); live = null; }
    clearTimeout(restT); restT = setTimeout(function () { if (ctx) ctx.suspend(); }, 4000); // at rest the page holds no sound device
  };
  var speak = function (n) { // resolves when the voice starts (false: no sound came, the words show alone)
    var L = me.say[n]; hush(60); wake(); btn.setAttribute("aria-pressed", "true");
    var my = ++tok, begin = function (buf) {
      if (my !== tok) return false;
      say.textContent = "“" + L.t + "”"; say.classList.toggle("long", L.t.length > 47); row.classList.add("on");
      endT = setTimeout(function () { live = null; hush(0); }, L.ms + 350);
      if (!buf) return false;
      row.classList.add("wave"); live = { s: ctx.createBufferSource(), g: ctx.createGain() };
      live.s.buffer = buf; live.s.connect(live.g); live.g.connect(ctx.destination); live.s.start(); return true;
    };
    return (ctx ? load(L.f) : Promise.reject()).then(begin, function () { return begin(null); });
  };

  btn.addEventListener("click", function (e) {
    if (e.shiftKey) return poke(.5, .5, e.timeStamp); // the keyboard's way to the easter egg: Shift + Enter on the icon
    if (btn.getAttribute("aria-pressed") === "true") return hush(160);
    asked = true; next = next || 1; speak(0); // the first tap on the Hunter then says something else
  });

  // ---- a tap on the Hunter
  var quick = [], poke = function (x, y, now) { // (now: when the finger did it, a busy phone may tell us late)
    var L = me.say; quick = quick.filter(function (t) { return now - t < 1100; }); quick.push(now);
    if (quick.length === 2 || quick.length > 3) return; // the second quick tap lets the line go on, the third gets the answer, more change nothing
    var n = quick.length === 3 ? 3 : next; if (n < 3) next = (next + 1) % 3;
    var start = L ? speak(n) : Promise.resolve(false), l = L ? L[n] : { ms: 0, on: 0, top: 0 };
    d.dispatchEvent(new CustomEvent("boki:tap", { detail: { id: me.id, n: n + 1, kind: KIND[n], ms: l.ms, on: l.on, top: l.top, x: x, y: y, start: start } }));
    if (L && ctx) start.then(function () { load(L[next].f).catch(function () {}); }); // the next line is ready for the next tap
  };
  var down = null, moved = -900;
  zone.addEventListener("pointerdown", function (e) { down = e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; }, { passive: true });
  zone.addEventListener("click", function (e) {
    var p = down; down = null;
    if (!p || e.timeStamp - p.t > 500 || Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y) > 12 || e.timeStamp - moved < 900 || e.target.closest("a, button, .stage-info, .dos")) return;
    var r = art.querySelector(".pic:not(.slide-out) > img, .blend > img"), at = getComputedStyle(r).objectPosition.split(" "); r = r.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    // where in the painting: it covers its box (object-fit), placed by object-position; and is the Hunter there (tools/glass-site/tapmask.py)?
    var w = Math.max(r.width, r.height * 1600 / 893), h = w * 893 / 1600, x = (e.clientX - r.left - (r.width - w) * parseFloat(at[0]) / 100) / w, y = (e.clientY - r.top - (r.height - h) * parseFloat(at[1]) / 100) / h;
    var n = Math.floor(y * 18) * 32 + Math.floor(x * 32);
    if (atob(me.hit || "").charCodeAt(n >> 3) >> (7 - (n & 7)) & 1) poke(x, y, e.timeStamp);
  });

  // ---- another Hunter: the voice fades out the moment one is picked; icon and lines follow with the name
  if (stage) {
    new MutationObserver(function () { moved = performance.now(); next = 0; quick = []; if (btn.getAttribute("aria-pressed") === "true") hush(260); }).observe(d.getElementById("h-pick"), { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
    var dress = function () {
      me = who(); var off = !me.say || !AC;
      if (off && d.activeElement === btn) d.getElementById("st-link").focus({ preventScroll: true });
      btn.hidden = off; btn.setAttribute("aria-label", "Hear " + me.name);
    };
    new MutationObserver(dress).observe(d.getElementById("st-name"), { childList: true }); dress();
  } else btn.hidden = !me.say || !AC;
  d.addEventListener("visibilitychange", function () { if (d.hidden) hush(80); });
  addEventListener("pagehide", function () { hush(0); });
})();
