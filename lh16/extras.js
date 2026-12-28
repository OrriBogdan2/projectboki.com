/* Two extras for the rest of the home page. No library.
   E: every Hunter's stage gets their own light and effect. F: the Boki wall becomes a wall of shining cards. */
(function () {
  "use strict";
  var d = document, calm = matchMedia("(prefers-reduced-motion: reduce)"), REC = /[?&]rec/.test(location.search); if (calm.matches && !REC) return;
  var rnd = Math.random, TAU = 6.2832, now = function () { return window.XT != null ? XT : performance.now() / 1000; };
  if (REC) { var sd = 5; rnd = function () { sd = sd * 16807 % 2147483647; return sd / 2147483647; }; }

  /* ---------- E ---------- */
  // glow colour, then effects: [kind, how many, colours]. x,y in the picture (0..1) where the effect is born, if it has a place.
  var FX = {
    sparkle: ["#57e6ff", ["bolt", 3, ["#c9fbff", "#6fe3ff"], .518, .752], ["mote", 9, ["#bff7ff", "#ff9be6"]]],
    susu: ["#ff7ab8", ["pill", 34, ["#ff8cc6", "#ffe07a", "#fff4e6", "#ff5fa2"]]],
    tenzo: ["#35c9c9", ["shard", 18, ["#5b7ea6", "#3d5a86", "#7ff0e6"]], ["mote", 18, ["#7ff0e6"]]],
    meeko: ["#ffb95c", ["petal", 30, ["#e9b3ff", "#ffc3e6", "#fff0f8"]], ["mote", 14, ["#ffe2a0"]]],
    kael: ["#d9241c", ["smoke", 34, ["#07030a", "#2a070b", "#6b1518", "#0b0408"]], ["ember", 34, ["#ff4a2e", "#ff8a5a"]]],
    motley: ["#8b46ff", ["smoke", 26, ["#1a0836", "#36106a", "#5a1fa8"]], ["mote", 30, ["#c79bff", "#7fe0d0"]]],
    lace: ["#d6302a", ["petal", 26, ["#d5232a", "#a80f1d", "#ff5a4a"]]],
    neve: ["#6fd9ff", ["snow", 52, ["#ffffff", "#c9f2ff"]]],
    vex: ["#ff8a3c", ["spark", 34, ["#ffd9a0", "#ff9a3c", "#ff6a1e"]]],
    gil: ["#7bd64a", ["bubble", 24, ["#c9ff9a", "#ffe45c"]]],
    cinder: ["#ff6a1a", ["ember", 90, ["#ffd27a", "#ff8a2a", "#ff4a12"]], ["smoke", 7, ["#2a0b05", "#401206"]]],
    grimble: ["#e6b53c", ["mote", 56, ["#ffe08a", "#fff3c0", "#d99a2a"]]],
    sable: ["#b79aff", ["smoke", 12, ["#120a26", "#2b1a52", "#43307a"]], ["mote", 14, ["#e6dcff"]]],
    albert: ["#e8963a", ["ember", 24, ["#ffd98a", "#ffae4a"]]],
    kessa: ["#4aa3ff", ["mote", 12, ["#d6efff"]]],
    hollis: ["#8a5cff", ["smoke", 12, ["#0d2c30", "#164a4c", "#2a1b52"]], ["mote", 26, ["#c9a2ff", "#7fe0d0"]]]
  };
  var st = d.getElementById("st-img"), H = window.BOKI_HUNTERS;
  if (st && H) (function () {
    var box = st.closest(".blend"), g, done = {}, vis = false, raf = 0, W = 0, HH = 0, k = 1, last = 0, t = 0, phone = innerWidth < 900, blob = {};
    // Every Hunter picture on the stage has its own light layer. Owner 12-26 "i still don't like how the effects turn off and on
    // when swiping": they never stop, fade or travel now. The wrapper (.hfw) moves with its picture; the canvas
    // inside moves back by the same amount, so every petal, ember and light stays where it is on the
    // stage and the pictures slide past it like windows. Three layers are enough: the one shown and a neighbour each side.
    // Owner 12-27 "the character models glitch on my wide screen": the light is NOT cut around the Hunter any more (that was a
    // big CSS mask, redrawn under the moving canvas, which a browser can draw late). The Hunter is their own image (site.js,
    // .hfig: picture x cut-out) lying ABOVE this layer in the same box, so no mask can ever put light on them.
    var pool = [0, 1, 2].map(function () { var c = d.createElement("canvas"); c.className = "hfx"; var w = d.createElement("div"); w.className = "hfw"; w.style.display = "none"; w.appendChild(c); box.appendChild(w); return { wr: w, cv: c, g: c.getContext("2d"), id: "", P: [], im: null, sig: "" }; });
    function soft(c) { if (blob[c]) return blob[c]; var b = d.createElement("canvas"); b.width = b.height = 64; var x = b.getContext("2d"), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, c); q.addColorStop(.35, c + "99"); q.addColorStop(1, c + "00"); x.fillStyle = q; x.fillRect(0, 0, 64, 64); return blob[c] = b; }
    function seed(p) { p.a = rnd(); p.b = rnd(); p.c = rnd(); p.e = rnd(); return p; }
    var key = function (u) { return (/([a-z]+)spw-/.exec(u) || [])[1]; }, who = {}; H.forEach(function (h) { who[key(h.src)] = h.id; });
    function fill(l, id) {
      l.id = id; l.P = []; FX[id].slice(1).forEach(function (e) { var n = phone && e[1] > 6 ? Math.round(e[1] * .55) : e[1]; for (var i = 0; i < n; i++) l.P.push(seed({ k: e[0], col: e[2][i % e[2].length], x: e[3], y: e[4], i: i })); });
    }
    // The window: the picture's own place with a soft edge outside it (desktop), so two lights blend where two pictures meet.
    function dress(l) {
      if (!W) return; var neg = /^\s*-/.test(l.im.parentNode.style.getPropertyValue("--sd")), sig = [W, neg].join(); if (l.sig === sig) return; l.sig = sig;
      l.wr.style.setProperty("--ex", ((neg ? -1 : 1) * (phone ? 0 : .18 * W / k)).toFixed(1) + "px");
    }
    // One layer per picture, and a layer never moves to another picture while both are up: moving it made phones redraw its cut-out late, so
    // the Hunter's outline flashed (owner 12-26). A second picture of the same Hunter gets the same particles, so nothing jumps.
    function sync() { // match the layers to the pictures that are there now, and move each one exactly as its picture moves
      var fresh = false, seeds = {}, ims = [].filter.call(box.getElementsByTagName("img"), function (im) { return !im.classList.contains("hfig") && FX[who[key(im.src)]]; }).sort(function (a, b) { return (b === st) - (a === st); });
      pool.forEach(function (l) { if (l.id) seeds[l.id] = l.P; if (l.im && ims.indexOf(l.im) < 0) l.im = null; });
      ims.forEach(function (im) {
        var id = who[key(im.src)], l = pool.filter(function (q) { return q.im === im; })[0] || pool.filter(function (q) { return !q.im; })[0]; if (!l) return;
        l.im = im; if (l.id !== id) { fill(l, id); if (seeds[id]) l.P = seeds[id]; fresh = true; }
      });
      pool.forEach(function (l) {
        var to = l.im ? l.im.parentNode : box, w = l.wr.style, c = l.cv.style; w.display = l.im ? "" : "none";
        if (!l.im) return;
        if (l.wr.parentNode !== to) { to.appendChild(l.wr); fresh = true; }
        if (fresh) c.setProperty("--is", 1 / (parseFloat(getComputedStyle(to).scale) || 1));
        dress(l); var x = /translate3d\((-?[\d.e-]+)px/.exec(to.style.transform); c.transition = to.style.transition; c.transform = x ? "translate3d(" + -x[1] + "px,0,0)" : ""; // a drag writes the picture's transform; the canvas takes the opposite in the same frame
        var fg = to.querySelector(".hfig"); if (fg && fg.complete && fg.naturalWidth) done[l.id] = 1; w.opacity = done[l.id] ? 1 : 0; if (!done[l.id] && fg) fg.onload = sync; // the light shows once their figure is there to lie over it
      });
      if (fresh && W) frame();
    }
    function size() { var r = box.getBoundingClientRect(); k = Math.min(devicePixelRatio || 1, phone ? 1.25 : 1.5, 1400 / (r.width || 1)); W = Math.round(r.width * k); HH = Math.round(r.height * k); pool.forEach(function (l) { if (l.cv.width !== W || l.cv.height !== HH) { l.cv.width = W; l.cv.height = HH; } }); }
    // the picture's place in the box, same rule as object-fit: cover. Always asked of that picture: on phones Kael and Motley have their own crop
    function fit(im) { var iw = im.naturalWidth || 1600, ih = im.naturalHeight || 893, s = Math.max(W / iw, HH / ih), o = getComputedStyle(im).objectPosition.split(" "); return [(W - iw * s) * parseFloat(o[0]) / 100, (HH - ih * s) * parseFloat(o[1]) / 100, iw * s, ih * s]; }
    function frame() { t = now(); pool.forEach(function (l) { if (l.im) draw(l); }); }
    function draw(l0) {
      var id = l0.id, P = l0.P; g = l0.g; var F = fit(l0.im), X = F[0], Y = F[1], w = F[2], h = F[3], hit = 0, u = w / 1600, f = FX[id], col = f[0];
      var px = function (v) { return X + v * w; }, py = function (v) { return Y + v * h; }, blur = function (c, x, y, r, a) { g.globalAlpha = Math.max(0, Math.min(1, a)); g.drawImage(soft(c), x - r, y - r, r * 2, r * 2); };
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, W, HH);
      var fl = id === "sparkle" ? 1.2 : .92 /* steady for everyone: the light never pulses or flashes (owner 12-26) */;
      // their light: a pool behind them that also tints the white beam, and a glow on the floor
      blur(col, px(.62), py(.52), 560 * u * (1 + .25 * hit), (.66 + .3 * hit) * fl); blur(col, px(.64), py(.98), 360 * u, (.6 + .3 * hit) * fl); g.globalCompositeOperation = "lighter"; blur(col, px(.62), py(.42), 330 * u, (.2 + .3 * hit) * fl);
      var add = id === "kael" || id === "motley" ? "source-over" : "lighter";
      P.forEach(function (p) {
        var K = p.k, l, x, y, r, a; g.globalCompositeOperation = add;
        if (K === "ember" || K === "spark" || K === "mote") {
          /* owner 12-28 "vex's background orange thing moves too quickly": every Hunter's background drifts slowly now; sparks took 1 to 2 s, now 8 to 16 */ var sp = K === "ember" ? .06 + .07 * p.a : K === "spark" ? .062 + .06 * p.a : .02 + .03 * p.a; l = (t * sp + p.b) % 1; var spread = K === "mote" ? .56 : .40;
          x = px(.62 + (p.c - .5) * spread * (1 + (K === "ember" ? l * .5 : 0)) + .02 * Math.sin(t * (.35 + p.e * .5) + p.a * 30)); y = py(K === "mote" ? .98 - l * .98 : 1.02 - l * (.7 + .5 * p.e)); r = (K === "mote" ? 7 + 10 * p.e : 6 + 14 * p.e * p.e) * u * (1 + .6 * hit);
          a = Math.sin(l * 3.14) * (.8 + .2 * Math.sin(t * 1.5 + p.a * 40)); if (K === "spark") { x += (p.c - .5) * l * .3 * w; y += l * l * .25 * h; }
          blur(p.col, x, y, r * 2.6, a * .75); g.globalAlpha = a; g.fillStyle = p.col; g.beginPath();
          if (K === "spark") { g.lineWidth = 2.2 * u; g.strokeStyle = p.col; g.moveTo(x, y); g.lineTo(x - (p.c - .5) * 60 * u, y + 34 * u * (1 - l)); g.stroke(); } else { g.arc(x, y, r * .32, 0, TAU); g.fill(); }
        } else if (K === "smoke") {
          g.globalCompositeOperation = "source-over"; l = (t * (.055 + .05 * p.a) + p.b) % 1; x = px(.62 + (p.c - .5) * (.34 + l * .42) + .03 * Math.sin(t * .5 + p.e * 9)); y = py(1.04 - l * (.55 + .5 * p.e)); r = (90 + 190 * l + 60 * p.a) * u; blur(p.col, x, y, r, Math.sin(l * 3.14) * (.85 + .15 * hit));
        } else if (K === "snow" || K === "petal" || K === "pill" || K === "shard" || K === "bubble") {
          var up = K === "bubble" || K === "shard" ? -1 : 1; l = (t * (K === "shard" ? .02 : K === "bubble" ? .04 + .035 * p.a : .03 + .035 * p.a) + p.b) % 1;
          x = px(.62 + (p.c - .5) * .62 + .018 * Math.sin(t * (.45 + .5 * p.e) + p.a * 30)); y = py(up > 0 ? -.04 + l * 1.08 : 1.04 - l * 1.1); a = Math.min(1, Math.sin(l * 3.14) * 2.2); g.globalCompositeOperation = K === "bubble" || K === "snow" ? "lighter" : "source-over"; g.globalAlpha = a * .95; g.fillStyle = g.strokeStyle = p.col;
          g.save(); g.translate(x, y); var z = u * (1 + .5 * hit);
          if (K === "snow") { r = (3 + 6 * p.e * p.e) * z; g.drawImage(soft(p.col), -r * 1.5, -r * 1.5, r * 3, r * 3); if (p.e > .72) { g.rotate(t * .4 + p.a * 6); g.lineWidth = 1.6 * z; g.beginPath(); for (var q = 0; q < 6; q++) { var an = q * TAU / 6; g.moveTo(0, 0); g.lineTo(Math.cos(an) * r * 1.7, Math.sin(an) * r * 1.7); } g.stroke(); } }
          else if (K === "bubble") { r = (6 + 18 * p.e * p.e) * z; g.lineWidth = 1.8 * z; g.globalAlpha = a * .8; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.globalAlpha = a * .16; g.fill(); g.globalAlpha = a; g.beginPath(); g.arc(-r * .35, -r * .38, r * .16, 0, TAU); g.fill(); }
          else { g.rotate(p.a * 6 + t * (.25 + .5 * p.b) * (p.c > .5 ? 1 : -1)); g.scale(1, K === "shard" ? 1 : .45 + .55 * Math.abs(Math.sin(t * (.5 + .5 * p.e) + p.b * 9))); r = (9 + 9 * p.e) * z; g.beginPath();
            if (K === "petal") { g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * .95, r, 0); g.quadraticCurveTo(0, r * .7, -r, 0); } else if (K === "pill") { g.lineCap = "round"; g.lineWidth = r * .52; g.moveTo(-r * .7, 0); g.lineTo(r * .7, 0); g.stroke(); g.beginPath(); } else { g.moveTo(-r, r * .2); g.lineTo(-r * .2, -r * .9); g.lineTo(r, -r * .1); g.lineTo(r * .1, r * .8); g.closePath(); }
            g.fill(); }
          g.restore();
        } else if (K === "bolt") {
          // Owner 12-28 "sparkle needs her lighting back": the same three bolts as 12-25 (same place, length, three strokes), but always lit. They used to
          // strike and go dark (he saw flashing); now each point of the bolt wanders smoothly between random places, so they crawl and never switch.
          var nz = function (n, sp) { var v = t * sp + n * 3.7, i = Math.floor(v), q = v - i, R = function (i) { var s = Math.sin(i * 127.1 + n * 311.7 + p.i * 74.7) * 43758.5453; return s - Math.floor(s) - .5; }; q = q * q * (3 - 2 * q); return R(i) * (1 - q) + R(i + 1) * q; };
          var rt = phone && p.i !== 1; // a phone crops close to her left hand: there two of the three run from her other hand, into the open side
          var x0 = px(rt ? .708 : p.x), y0 = py(rt ? .778 : p.y), an2 = (phone ? [-.3, 4.05, -.95] : [2.62, 3.32, 4.1])[p.i] + .5 * nz(40, .35), L = (270 + 120 * nz(41, .5)) * u, pts = [[x0, y0]], cx = Math.cos(an2), sy = Math.sin(an2);
          for (q = 1; q <= 9; q++) { var j = (nz(q, 5.5) * 64 + nz(q + 20, 13) * 22) * u; pts.push([x0 + cx * L * q / 9 - sy * j, y0 + sy * L * q / 9 + cx * j]); }
          a = .84 + .3 * nz(50, 4); g.lineJoin = "round"; g.lineCap = "round"; [[16, .16], [7, .38], [2.4, 1]].forEach(function (m, n) { g.globalAlpha = a * m[1]; g.strokeStyle = n === 2 ? "#ffffff" : p.col; g.lineWidth = m[0] * u; g.beginPath(); pts.forEach(function (o, i) { i ? g.lineTo(o[0], o[1]) : g.moveTo(o[0], o[1]); }); var o2 = pts[4], a3 = an2 + .8 + .5 * nz(30, 2), b3 = L * .14, c3 = nz(31, 6) * 40 * u; g.moveTo(o2[0], o2[1]); g.lineTo(o2[0] + Math.cos(a3) * b3 - Math.sin(a3) * c3, o2[1] + Math.sin(a3) * b3 + Math.cos(a3) * c3); g.lineTo(o2[0] + Math.cos(a3) * b3 * 2, o2[1] + Math.sin(a3) * b3 * 2); g.stroke(); });
          g.lineCap = "butt"; blur(p.col, x0, y0, 110 * u, a * .4);
        } else if (K === "slash") {
          ph = (t * .42 + p.i * .5) % 1; if (ph > .3) return; a = Math.sin(ph / .3 * 3.14); g.globalAlpha = a; g.strokeStyle = p.col; g.lineCap = "round"; for (q = 0; q < 3; q++) { g.lineWidth = (5 - q * 1.4) * u; g.beginPath(); g.arc(px(.72), py(.30 + .1 * p.i), (330 + q * 34) * u, 2.2 + ph * 2.2, 2.75 + ph * 2.9); g.stroke(); }
        } else if (K === "beam") {
          an2 = -1.57 + .85 * Math.sin(t * .42 + p.i * 2.1); g.save(); g.translate(px(.535), py(.06)); g.rotate(an2 + 3.14); var gr = g.createLinearGradient(0, 0, 900 * u, 0); gr.addColorStop(0, p.col + "aa"); gr.addColorStop(1, p.col + "00"); g.fillStyle = gr; g.globalAlpha = .38 + .3 * hit; g.beginPath(); g.moveTo(0, 0); g.lineTo(900 * u, -120 * u); g.lineTo(900 * u, 120 * u); g.closePath(); g.fill(); g.restore();
        }
      });
    }
    function loop(n) { raf = 0; if (!vis || d.hidden) return; raf = requestAnimationFrame(loop); if (n - last < (phone ? 30 : 15)) return; last = n; frame(); }
    function run() { size(); pool.forEach(function (l) { if (l.im) dress(l); }); if (!REC && !raf) raf = requestAnimationFrame(loop); if (REC && W) frame(); }
    window.HFX_SYNC = function () { if (W) sync(); }; // site.js calls it the moment a slide starts, so picture and effects start in the same frame
    window.HFX = function () { size(); frame(); };
    new MutationObserver(function (q) { if (q.some(function (x) { return x.target.tagName !== "CANVAS" && x.target.className !== "hfw"; })) sync(); }).observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "class", "style"] });
    new IntersectionObserver(function (e) { vis = e[0].isIntersecting; if (vis) { sync(); run(); } }, { rootMargin: "80px" }).observe(box);
    addEventListener("resize", function () { phone = innerWidth < 900; size(); pool.forEach(function (l) { if (l.im) dress(l); }); }); d.addEventListener("visibilitychange", function () { if (!d.hidden && vis) run(); });
  })();

  /* ---------- F ---------- */
  var wall = d.getElementById("wall");
  if (wall) (function () {
    var cards = [], TINT = [["#7a63e8", "#2f1c78"], ["#2fa6b8", "#123f66"], ["#d8577f", "#551646"], ["#d99a3e", "#5e2a1c"], ["#4c9d62", "#143f3f"], ["#5b86ea", "#1b2a74"]], on = null;
    function wrap() {
      cards = []; wall.classList.add("tcg");
      [].forEach.call(wall.querySelectorAll(".bk"), function (b, i) {
        if (b.querySelector(".bk-c")) { cards.push(b.firstChild); return; }
        var c = d.createElement("span"); c.className = "bk-c" + (b.classList.contains("sil") ? " sil" : ""); while (b.firstChild) c.appendChild(b.firstChild);
        var f = d.createElement("i"), s = d.createElement("i"); f.className = "foil"; s.className = "shine"; c.insertBefore(f, c.firstChild); c.appendChild(s); var q = TINT[(i * 5 + 1) % 6]; c.style.setProperty("--c1", c.classList.contains("sil") ? "#3a3266" : q[0]); c.style.setProperty("--c2", c.classList.contains("sil") ? "#1c1540" : q[1]); b.appendChild(c); cards.push(c);
      });
    }
    function tilt(c, x, y, o, sc) { var s = c.style; s.setProperty("--ry", (x - .5) * 38 + "deg"); s.setProperty("--rx", (.5 - y) * 32 + "deg"); s.setProperty("--px", x * 100 + "%"); s.setProperty("--py", y * 100 + "%"); s.setProperty("--o", o); s.setProperty("--sc", sc); }
    function off() { if (on) { tilt(on, .5, .5, 0, 1); on.parentNode.classList.remove("live"); on = null; } }
    new MutationObserver(function (m) { if (m.some(function (x) { return x.target === wall && x.addedNodes.length; })) { on = null; wrap(); } }).observe(wall, { childList: true }); if (wall.children.length) wrap();
    var at = function (b, e) { var r = b.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; }, tap = null, tapT = -1e9;
    wall.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") { if (on && on === tap) { var q = at(on.parentNode, e); tapT = performance.now(); on.style.transition = ""; tilt(on, q[0], q[1], 1, 1.2); } return; }
      var b = e.target.closest && e.target.closest(".bk"), c = b && b.querySelector(".bk-c"); if (!c) return off(); if (c !== on) { off(); on = c; b.classList.add("live"); }
      var r = b.getBoundingClientRect(); tilt(c, Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)), 1, 1.2);
    }, { passive: true });
    wall.addEventListener("pointerleave", function (e) { if (e.pointerType !== "touch") off(); });
    // a tap (or a click) picks a card up: it grows, tips toward the finger, swings once so the foil runs over it, and stays up; tap it again or
    // anywhere else to put it back. With the finger on a card that is up, it follows the finger (owner 12-25 7:01 PM)
    function put() { if (tap && on === tap) { tap.style.transition = ""; off(); } tap = null; }
    d.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("#wall .bk"), c = b && b.querySelector(".bk-c"), touch = e.pointerType ? e.pointerType !== "mouse" : matchMedia("(hover: none)").matches;
      if (!c || (c === tap && touch)) return put(); put(); off(); on = tap = c; tapT = performance.now(); b.classList.add("live"); var q = at(b, e);
      [[q[0], q[1]], [1 - q[0], .3], [q[0] < .5 ? .3 : .7, .4]].forEach(function (z, i) { setTimeout(function () { if (tap === c && on === c) { c.style.transition = "transform " + (i ? .55 : .22) + "s cubic-bezier(.2,.8,.2,1)"; tilt(c, z[0], z[1], 1, 1.2); if (i === 2 && !touch) setTimeout(function () { c.style.transition = ""; }, 560); } }, i * 420); });
    });
    // phones have no mouse: one card after another turns and shines by itself while the wall is on screen
    var seen = false, n = 0; if (matchMedia("(hover: none)").matches) { new IntersectionObserver(function (e) { seen = e[0].isIntersecting; if (!seen) off(); }, { threshold: .2 }).observe(wall);
      setInterval(function () { if (!seen || d.hidden || !cards.length || tap && performance.now() - tapT < 9000) return; tap = null; off(); on = cards[n = (n + 4) % cards.length]; on.parentNode.classList.add("live"); var c = on; [[.15, .3], [.85, .4], [.6, .8]].forEach(function (q, i) { setTimeout(function () { if (on === c) { c.style.transition = "transform .7s ease"; tilt(c, q[0], q[1], 1, 1.06); } }, i * 700); }); }, 2600); }
  })();
})();
