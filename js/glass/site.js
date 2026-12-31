/* Glass-UI home and Hunter pages. Page behaviour only: sign-up, consent and analytics stay in /assets/signup.min.js,
   the account and phone menu in /assets/topbar.js. */
(function () {
  var d = document, root = d.documentElement;
  root.classList.add("js");
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var two = function (n) { return (n < 10 ? "0" : "") + n; };
  // swipe left or right on an element: dir is +1 (next) or -1 (previous)
  var swipe = function (el, fn, both) { // both: up / down swipes count too (up = next)
    var x = null, y = 0;
    el.addEventListener("touchstart", function (e) { x = e.touches.length === 1 ? e.touches[0].clientX : null; y = e.touches[0].clientY; }, { passive: true });
    el.addEventListener("touchend", function (e) {
      if (x === null) return;
      var dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y; x = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) { el._swiped = Date.now(); fn(dx < 0 ? 1 : -1); }
      else if (both && Math.abs(dy) > 48 && Math.abs(dy) > Math.abs(dx) * 1.4) { el._swiped = Date.now(); fn(dy < 0 ? 1 : -1); }
    }, { passive: true });
  };

  // Back from the pre-glass page (site-trans-1206 QoL list): no dragging pictures out of the page (a ghost image
  // under the finger or mouse instead of a swipe), and on touch screens whatever is tappable dips the moment a finger
  // lands and springs back on release (the separate `scale` property, so it never fights an element's own transforms).
  d.addEventListener("dragstart", function (e) { if (e.target && e.target.closest && e.target.closest("img, svg, picture, video, canvas")) e.preventDefault(); });
  if (!calm && window.matchMedia && matchMedia("(hover: none)").matches && Element.prototype.animate) {
    var held = null, DIP = ".tile, .arrow, .expand, .btn, .qa summary, .lb-x";
    var up = function () { if (!held) return; held.animate([{ scale: held.style.scale || 0.96 }, { scale: 1 }], { duration: 260, easing: "cubic-bezier(.2,1.4,.4,1)" }); held.style.scale = ""; held = null; };
    addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "touch") return; var el = e.target.closest(DIP); if (!el) return;
      held = el; el.style.scale = el.matches(".arrow, .expand, .lb-x") ? "0.9" : "0.96";
      el.animate([{ scale: 1 }, { scale: el.style.scale }], { duration: 70, easing: "ease-out" });
    }, { passive: true });
    ["pointerup", "pointercancel"].forEach(function (t) { addEventListener(t, up, { passive: true }); });
    addEventListener("scroll", function () { if (held) up(); }, { passive: true }); // a scroll, not a tap: let go at once
  }

  // on the Hunter pages the shared top bar's "Hunters" link goes to the Hunter list
  if (d.body.getAttribute("data-sec") === "hunters") d.querySelectorAll('header a[href="/#hunters"]').forEach(function (a) { a.href = "/hunters/"; a.setAttribute("aria-current", "page"); });

  // Discord invite (same link the live site uses)
  var DISCORD_URL = "https://discord.gg/nbeBaU7xt";
  d.querySelectorAll(".js-discord").forEach(function (a) { a.href = DISCORD_URL; a.hidden = false; });

  // Reveal on scroll
  var rs = d.querySelectorAll("[data-r]");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    rs.forEach(function (el) { io.observe(el); });
  } else rs.forEach(function (el) { el.classList.add("in"); });
  // Owner 12-25 "a red flash each time" when scrolling /hunters/ on a phone: once the page is up, the cards further down
  // load and decode one after another, so each picture is ready before it scrolls into view.
  var late = [].slice.call(d.querySelectorAll('.card-art img[loading="lazy"]'));
  if (late.length) window.addEventListener("load", function () {
    (function next() {
      var im = late.shift(); if (!im) return;
      im.loading = "eager"; im.decoding = "sync";
      (im.decode ? im.decode() : Promise.resolve()).then(next, next);
    })();
  });

  // Roster stage: a diamond, the arrows or a swipe picks the Hunter; the button goes to the Hunter page
  var stage = d.getElementById("stage"), data = window.BOKI_HUNTERS, step = null, railKey = null, stageNow = null;
  if (stage && data) {
    // Owner 12-28 "albert needs to be zoomed out, especially on mobile": a Hunter too wide for a phone has a second, smaller painting for it (L.ph)
    if (window.matchMedia && matchMedia("(max-width: 899px)").matches) data.forEach(function (L) { for (var k in L.ph) L[k] = L.ph[k]; });
    var img = d.getElementById("st-img"), box = stage.querySelector(".stage-art"), tiles = [].slice.call(d.querySelectorAll(".rail .tile")), cur = 0, tok = 0;
    // how tall the stage is (0 square, 1 the tallest phone): the crop table in site.css moves each Hunter with it
    var tall = function () { var w = box.clientWidth; if (w) box.style.setProperty("--tall", Math.max(0, Math.min(1, (box.clientHeight / w - 1) / 0.395)).toFixed(3)); };
    tall(); window.addEventListener("resize", tall);
    tiles.forEach(function (t, n) { if (t.classList.contains("on")) cur = n; });
    // The picture and its light/effect canvas (extras.js) live in one .pic box, and only that box moves (slide, drag, push-in),
    // so the picture, the light and the effects can never be a frame apart (owner 12-26 "the character shadows in when moving
    // between characters": they used to be separate elements with two animations kept in step by a timer).
    var slot = d.createElement("div"); slot.className = "pic"; img.parentNode.insertBefore(slot, img); slot.appendChild(img);
    // The Hunter's own figure (picture x cut-out with real transparency, tools/glass-site/bakefig.py) is a second image in the same box,
    // ABOVE the light (extras.js draws the light between the picture and the figure). Owner 12-27 "the character models glitch on my wide
    // screen": the light used to be cut around the Hunter by a big CSS mask that the browser could redraw late; now nothing can cover
    // a Hunter. It takes the picture's own sizes, so the browser picks the same file size for both, and moves with its box.
    var fig = function (L, im) { var f = new Image(); f.className = "hfig"; f.alt = ""; f.setAttribute("aria-hidden", "true"); f.loading = "eager"; f.decoding = "sync"; f.sizes = im.sizes; f.srcset = L.fset; f.src = L.fsrc; f.style.objectPosition = im.style.objectPosition; return f; };
    var mine = slot.appendChild(fig(data[cur], img));
    // Albert's mist flows (owner 12-27): a looping picture in the same box and size, above his figure, so it slides with him. Eases in once loaded.
    var mist = function (L, bx) {
      var o = bx.querySelector(".hmist"); if (o) o.remove(); if (calm || !L.mset) return;
      var f = fig({ fset: L.mset, fsrc: L.msrc }, img); f.className = "hfig hmist"; f.decoding = "async";
      if (!f.complete) { f.style.opacity = 0; f.style.transition = "opacity .5s"; f.onload = function () { f.style.opacity = 1; }; }
      bx.appendChild(f);
    };
    // Every Hunter has one living thing (owner 12-27; js/glass/live.js): Kael's dark fire, Meeko's sun, Vex's barrels. Its canvas joins the
    // picture's box like the mist, already drawn, so it is there from the first frame of a slide and leaves with its Hunter. Where the moving
    // part leaves its painted spot, the stage uses a base picture without it (L.lset/L.lfset): swapped in once, when the part can be drawn.
    var LV = !calm && window.BOKI_LIVE, lvArt = function (L) { return (/([a-z]+)spw-/.exec(L.src) || [])[1]; };
    var lvAdd = function (L, bx, im, soft) { if (LV && (L.on || !L.lset)) LV.attach(lvArt(L), bx, im, soft); };
    var lvArm = function (L) { // resolves when this Hunter's part can be drawn; from then on L names the base pictures
      if (!LV || !L.lv) return Promise.resolve();
      var late = 0, go = LV.load(lvArt(L)).then(function (ok) { if (ok && L.lset && !late) { L.on = 1; L.set = L.lset; L.src = L.lsrc; L.fset = L.lfset; L.fsrc = L.lfsrc; } else if (ok && late) delete warm[data.indexOf(L)]; /* came too late for this visit: the next look loads the pair */ });
      return Promise.race([go, new Promise(function (r) { setTimeout(function () { late = !L.on; r(); }, 2500); })]); // a slow line never holds the switch for the effect
    };
    mist(data[cur], slot);
    // Click a Hunter and they get angry (owner 12-28 "really good", 12-29 "do it for all of them", 12-29 "on and off"): the face changes and the
    // picture goes into a second colour scheme and stays there, face and colours, until the next click, while everything that moves keeps moving. js/glass/live.js draws the Hunter; the second backdrop is a picture
    // over the first one, faded in step with it. Numbers and pictures: RXB, made by tools/glass-site/angry/. They load once the Hunter rests on the stage and the stage is on screen.
    // Reduced motion (or no WebGL): only the backdrop's colours fade over and back, on a click and on the next one.
    var RXB = "r1/", rxAll = null, rx = null, rxT = 0, rxSee = !window.IntersectionObserver, rxNew = function () {
      clearTimeout(rxT); if (!rxSee) return; // (not before the stage itself is on screen)
      if (rx && !rx.el.isConnected) rx = null;
      rxT = setTimeout(function () { idle(function () { rxLoad(); }); }, 350);
    };
    var rxLoad = function () { // resolves with this Hunter's reaction once it can play
      var i = shown, L = data[i], id = lvArt(L), my = rx; if (busy || cur !== i || dragged) return Promise.resolve(null);
      if (my && my.i === i && my.el.isConnected) { if (my.live !== false || !slot.querySelector(".hlive")) return my.p; my.el.remove(); }
      my = rx = { i: i, id: id, el: new Image(), at: 0 };
      rxAll = rxAll || fetch("/fx1/" + RXB + "react.json").then(function (r) { if (!r.ok) throw 0; return r.json(); }); rxAll.catch(function () { rxAll = null; });
      var e = my.el; e.className = "rx"; e.alt = ""; e.setAttribute("aria-hidden", "true"); e.decoding = "async"; e.style.opacity = 0;
      img.insertAdjacentElement("afterend", e); // above the backdrop, under the light, the figure and its moving parts
      return (my.p = rxAll.then(function (all) {
        var c = all[id], f = "/fx1/" + RXB + id + "spw-"; if (!c || !e.isConnected) throw 0; my.light = c.light;
        e.sizes = img.sizes; e.srcset = [960, 1600, 2400].map(function (w) { return f + w + ".webp " + w + "w"; }).join(", "); e.src = f + "1600.webp"; e.style.objectPosition = img.style.objectPosition;
        return Promise.all([dec(e), LV && slot.querySelector(".hlive") ? LV.angry(id, c, [1, 2, 3, "g"].map(function (n) { return RXB + id + "-" + n + ".webp"; })) : false]);
      }).then(function (ok) { my.live = ok[1]; return my; }).catch(function () { e.remove(); if (rx === my) rx = null; return null; }));
    };
    var rxOff = function () { if (rx && rx.at) { if (LV && rx.live) LV.calm(rx.id); else { rx.held = false; rx.el.style.opacity = 0; } } }; // another Hunter is picked: back to normal on the way out
    var rxGo = function () {
      var t = performance.now(), i = cur;
      rxLoad().then(function (r) {
        if (!r || r !== rx || busy || cur !== i || performance.now() - t > 1500) return;
        dec(r.el).catch(function () {}).then(function () { // unpacked right before it shows, so the first frame is on time
          if (r !== rx || cur !== i) return;
          var e = r.el, k = 0;
          var l = img.rxl && img.rxl.r === r ? img.rxl : (img.rxl = [r.light, 0]); l.r = r; // the light and the particles around them lean over too (extras.js reads this off the picture)
          if (r.live && (k = LV.react(r.id, function (a) { e.style.opacity = a.toFixed(3); l[1] = a; }))) { r.at = k === 1 ? Infinity : performance.now() + 700; return; } // at: after now = the reaction is still showing (colours on, or fading out), so it leaves with its Hunter
          r.held = !r.held; r.at = r.held ? Infinity : performance.now() + 700;
          e.style.setProperty("transition", "opacity " + (r.held ? .4 : .6) + "s ease", "important"); e.style.opacity = r.held ? 1 : 0; // (important: reduced motion switches other transitions off, a soft fade is what it asks for)
        });
      });
    };
    // is the Hunter under this point? Asked of the drawn picture itself: a finger-sized spot, shrunk to 3 x 3 pixels
    var rxHit = function (x, y) {
      var c = slot.querySelector(".hlive"), t = d.createElement("canvas"), g = t.getContext("2d", { willReadFrequently: true }), r, k, n, a, w = 12; t.width = t.height = 3;
      try {
        if (c && c.width) { r = c.getBoundingClientRect(); k = c.width / r.width; g.drawImage(c, (x - r.left - w) * k, (y - r.top - w) * k, 2 * w * k, 2 * w * k, 0, 0, 3, 3); }
        else { // the still figure covers its box (object-fit), placed by object-position
          r = mine.getBoundingClientRect(); k = Math.max(r.width / 2400, r.height / 1350); a = getComputedStyle(mine).objectPosition.split(" ");
          n = 3 / (2 * w); g.imageSmoothingQuality = "high"; g.drawImage(mine, (r.left + (r.width - 2400 * k) * parseFloat(a[0]) / 100 - x + w) * n, (r.top + (r.height - 1350 * k) * parseFloat(a[1]) / 100 - y + w) * n, 2400 * k * n, 1350 * k * n);
        }
        a = g.getImageData(0, 0, 3, 3).data; for (n = 3; n < 36; n += 4) if (a[n] > 110) return true;
      } catch (e) {}
      return false;
    };
    var rxDown = null;
    box.addEventListener("pointerdown", function (e) { rxDown = e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; }, { passive: true });
    box.addEventListener("click", function (e) { // a click or a tap; never a swipe, a drag, a long press or the end of a scroll
      var p = rxDown; rxDown = null;
      if (!p || e.target.closest("a, button") || busy || cur !== shown || e.timeStamp - p.t > 500 || Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y) > 12 || (box._swiped && Date.now() - box._swiped < 500)) return;
      if (rxHit(e.clientX, e.clientY)) { e.preventDefault(); rxGo(); } // (beside the Hunter a mouse click still opens the full picture)
    });
    // the keyboard's way: Tab reaches the Hunter, Enter does the same as a click
    var rxKey = d.createElement("button"); rxKey.type = "button"; rxKey.className = "rx-key"; rxKey.setAttribute("aria-label", "Poke the Hunter"); box.appendChild(rxKey); rxKey.addEventListener("click", rxGo);
    if (!rxSee) new IntersectionObserver(function (a) { rxSee = a[a.length - 1].isIntersecting; if (rxSee) rxNew(); }, { threshold: .2 }).observe(box);
    var set = function (id, v) { d.getElementById(id).textContent = v; };
    // Owner 12-06 "when doing the transitions it flashes and is bad - take the transition behavior from before": the switch
    // works like the pre-glass slider again. The name slab no longer blinks off (its wipe restarted from empty on every
    // switch: a 120 ms hole in the acid block); name, counter and kit change together with the art, the moment the new
    // picture (already decoded, so it never paints blank) starts sliding in; a pick that comes in mid-slide never cuts the
    // slide under way: it hurries to its end and the newest pick follows from there (in-between Hunters are skipped);
    // the neighbours' pictures load ahead so the next press doesn't wait for the network.
    // cur: the picked Hunter (diamonds, arrows, the viewer read it). shown: the one on the stage.
    var shown = cur, busy = false, dragged = 0, peers = [], chain = false, wantDir = 1, hurry = function () {}, idle = window.requestIdleCallback || function (f) { return setTimeout(f, 200); };
    var paint = function (i) {
      var h = data[i];
      stage.style.setProperty("--hc", h.color);
      set("st-name", h.name); set("st-style", h.style); set("st-no", two(i + 1));
      var tl = d.getElementById("st-title"), sp = d.createElement("span"), em = d.createElement("em");
      tl.textContent = h.title + " "; sp.className = "h-role"; sp.textContent = "· "; em.textContent = h.role; var rf = h.role.toLowerCase(); em.className = "r-" + (rf === "gunslinger" || rf === "sniper" ? "marksman" : rf); sp.appendChild(em); tl.appendChild(sp);
      d.getElementById("st-link").href = "hunters/" + h.id + "/"; d.getElementById("st-soon").hidden = !h.soon;
    };
    // A picture loaded ahead is also HELD (pair): let go, the browser may drop it, and the new box slid in empty for a moment (owner 12-28 "flash")
    var pair = {}, warm = {}, ready = {}, ahead = function (i) { // load a Hunter's stage picture (the size this window uses) before it is needed
      i = (i + data.length) % data.length; if (warm[i]) return warm[i];
      var L = data[i], early = LV && L.lv && !L.on && LV.has(lvArt(L)) && L.lset ? [[L.lset, L.lsrc], [L.lfset, L.lfsrc]] : [[L.set, L.src], [L.fset, L.fsrc]];
      early = early.map(function (q) { var e = new Image(); e.sizes = img.sizes; e.srcset = q[0]; e.src = q[1]; return e; }); // the still pictures travel beside the moving parts, not after them
      return (warm[i] = lvArm(L).then(function () {
        var get = function (more) { var p = new Image(), f = fig(L, img); p.sizes = img.sizes; p.srcset = L.set; p.src = L.src; return Promise.all([dec(p), dec(f)]).then(function () { pair[i] = [p, f]; }, function () { if (more) return new Promise(function (r) { setTimeout(r, 700); }).then(function () { return get(more - 1); }); delete warm[i]; }); };
        return get(2); // a file that failed to come is asked for again; the old Hunter stays until then
      }).catch(function () {}).then(function () { early = null; ready[i] = true; }));
    };
    var dec = function (e) { return e.decode ? e.decode() : e.complete ? Promise.resolve() : new Promise(function (r) { e.onload = e.onerror = r; }); };
    var fresh = function (i) { return ahead(i).then(function () { return pair[(i + data.length) % data.length] && Promise.all(pair[(i + data.length) % data.length].map(dec)).catch(function () {}); }); }; // unpacked again right before the switch
    // The leaving picture's copy is made and loaded while the stage rests: put in cold, it was an empty shape for a frame (owner 12-27)
    var spare = null, copy = function () {
      spare = img.cloneNode(false); spare.removeAttribute("id"); spare.alt = ""; spare.loading = "eager"; spare.decoding = "sync"; spare.f = mine.cloneNode(false);
      var c = spare; c.up = c.decode ? Promise.all([c.decode(), c.f.decode()]).catch(function () {}).then(function () { c.up = 0; }) : 0;
    };
    // While a finger drags or a picked Hunter is still on its way, nothing else may ask for its files: on 4G they would share the line with the one being waited for
    var swiping = function () { return !!(drag && drag.ax === 1) || busy || cur !== shown || peers.length > 0; }, lineFree = function () { return new Promise(function (ok) { (function look() { if (swiping()) setTimeout(look, 200); else ok(); })(); }); };
    var land = function () { idle(function () { ahead(shown + 1); ahead(shown - 1); }); if (!calm) copy(); };
    var setImg = function (h, i) {
      var q = pair[i]; // the very pictures that were loaded and unpacked ahead go on the page: nothing is asked for again, so nothing can be missing (owner 12-28 "flash")
      if (q && q[0].naturalWidth && q[1].naturalWidth && q[0] !== img && img.replaceWith) {
        img.removeAttribute("id"); q[0].id = "st-img"; q[0].width = 1600; q[0].height = 893; q[0].style.objectPosition = img.style.objectPosition; img.replaceWith(q[0]); mine.replaceWith(q[1]); img = q[0]; mine = q[1];
      } else { img.srcset = h.set; img.src = h.src; mine.srcset = h.fset; mine.src = h.fsrc; }
      img.loading = "eager"; img.decoding = "sync"; img.alt = data[i].alt; img.setAttribute("data-full", h.full); mist(h, slot); [].forEach.call(slot.querySelectorAll(".hlive, .hold, .rx"), function (e) { e.remove(); }); lvAdd(h, slot, img); // the figure and its living part change in the same step as its picture
    };
    var run = function () {
      if (busy || cur === shown) return;
      var i = cur, dir = wantDir, h = data[i], my = ++tok, oi = null;
      if (!calm && !dragged) { if (!spare || spare.srcset !== img.srcset) copy(); oi = spare; spare = null; }
      Promise.all([fresh(i), oi && !(oi.complete && oi.f.complete) && oi.up]).then(function () {
        if (my !== tok || busy) return;
        if (cur !== i) return run(); // picked on while it loaded: go straight to the newest
        busy = true; if (dragged) setTimeout(function () { paint(i); }, DUR / 2); else paint(i); // a swipe: the name changes as the picture crosses the middle, not 240 ms before it lands
        var old = null, quick = chain, done = function () {
          if (!busy || my !== tok) return;
          busy = false; shown = i; hurry = function () {};
          slot.classList.remove("slide-in"); // at rest: effects joining this box later must not replay the slide
          if (old) old.remove();
          chain = cur !== shown; if (chain) run(); else { land(); rxNew(); }
        };
        if (dragged) { // the finger already slid it in: once the settle ends, put the picture under the neighbour copy, then drop the copies
          var gd = dragged; dragged = null;
          return setTimeout(function () {
            setImg(h, i); slot.style.transition = "none"; slot.style.transform = ""; // back to rest (under the neighbour copy, which shows the same picture and keeps its light until it goes)
            var fin = function () { requestAnimationFrame(function () { requestAnimationFrame(function () { /* the picture and its light have painted under the copy */ peers.forEach(function (p) { p.remove(); }); peers = []; slot.style.transition = ""; done(); }); }); };
            (img.decode ? Promise.all([img.decode(), mine.decode()]) : Promise.reject()).then(fin, fin);
          }, gd);
        }
        if (!calm) {
          old = d.createElement("div"); old.className = "pic slide-out"; old.setAttribute("aria-hidden", "true"); old.appendChild(oi); if (rx && rx.at > performance.now() && rx.el.parentNode === slot) old.appendChild(rx.el); /* a reaction still running leaves with its Hunter */ oi.rxl = img.rxl; img.rxl = null; old.appendChild(oi.f); mist(data[shown], old);
          old.style.setProperty("--sd", dir > 0 ? "-100%" : "100%"); slot.parentNode.insertBefore(old, slot.nextSibling);
          if (slot.querySelector(".hlive")) lvAdd(data[shown], old, oi); // once it is on the page: before that it has no size and its moving part stayed empty for a frame
        }
        setImg(h, i);
        slot.style.setProperty("--sd", dir > 0 ? "100%" : "-100%");
        slot.classList.remove("swap", "slide-in"); void slot.offsetWidth; slot.classList.add(calm ? "swap" : "slide-in");
        if (window.HFX_SYNC) window.HFX_SYNC(); // the effects move to their pictures now, so they start (and hurry) together
        var anims = slot.getAnimations ? slot.getAnimations().concat(old && old.getAnimations ? old.getAnimations() : []) : [];
        hurry = function () { var all = anims; [slot, old].forEach(function (e) { if (e && e.getAnimations) all = all.concat(e.getAnimations({ subtree: true }).filter(function (a) { return all.indexOf(a) < 0; })); }); /* the effects in them keep pace */ all.forEach(function (a) { try { a.updatePlaybackRate ? a.updatePlaybackRate(2.5) : (a.playbackRate = 2.5); } catch (e) {} }); };
        if (quick) hurry();
        if (anims[0]) anims[0].finished.then(done, done);
        setTimeout(done, calm ? 480 : 760); // (no Web Animations: the slide's own length)
      });
    };
    var show = function (i, move, dir) {
      i = (i + data.length) % data.length;
      if (i === cur) return;
      wantDir = dir || (i > cur ? 1 : -1);
      cur = i; rxOff();
      tiles.forEach(function (t, n) { t.classList.toggle("on", n === i); t.setAttribute("aria-pressed", n === i ? "true" : "false"); });
      if (busy) hurry(); else run();
      // keep the picked diamond in view on the phone strip, without scrolling the page
      // the strip steps one diamond per press and lands on its start edge (the snap points)
      var rl = d.getElementById("h-pick");
      if (move && tiles[i] && rl.scrollWidth > rl.clientWidth) rl.scrollTo({ left: rl.scrollLeft + tiles[i].parentNode.getBoundingClientRect().left - rl.getBoundingClientRect().left - (parseFloat(getComputedStyle(rl).scrollPaddingLeft) || 0), behavior: calm ? "auto" : "smooth" });
    };
    // The moving figures and both neighbours are about 1 MB on a phone. Nobody at the top of the page sees them, so they are asked for at the
    // visitor's first move (a touch, scroll, key or mouse move), when the stage is on screen, as the opening ends, or (no opening) once
    // the page has been in and quiet for 2.5 s, whichever is first; never while the page itself is still loading (site-perf-1228).
    var soon = new Promise(function (ok) {
      var ev = ["scroll", "wheel", "touchstart", "pointermove", "pointerdown", "keydown"], go = function () { ev.forEach(function (e) { removeEventListener(e, go, true); }); if (d.readyState === "complete") ok(); else addEventListener("load", ok); };
      ev.forEach(function (e) { addEventListener(e, go, { capture: true, passive: true }); });
      if (window.IntersectionObserver) { var io = new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting && !d.documentElement.classList.contains("ld-on")) { io.disconnect(); go(); } }); io.observe(stage); } else go();
      var root = d.documentElement; // behind the opening: as its doors have opened, so a quick first swipe finds the neighbours in
      if (root.classList.contains("ld-on") && window.MutationObserver) { var mo = new MutationObserver(function () { if (!root.classList.contains("ld-on")) { mo.disconnect(); go(); } }); mo.observe(root, { attributes: true, attributeFilter: ["class"] }); }
      else addEventListener("load", function () { setTimeout(go, 2500); });
    });
    if (!calm) soon.then(function () { ahead(cur + 1).then(lineFree).then(function () { return ahead(cur); }).then(lineFree).then(function () { ahead(cur - 1); }); }); // the next Hunter first (a swipe can come at once), then the one on the stage, then the one before
    // The first Hunter is on the page as the plain painting; its part joins at rest from the painted pose (soft) with the base picture under it
    // With the base goes a copy of the painted figure that fades off it, so nothing on the page can jump at that moment.
    var lvWake = function () {
      if (swiping()) return setTimeout(lvWake, 400);
      var i = shown, L = data[i];
      ahead(i).then(function () {
        if (cur !== i || busy || slot.querySelector(".hlive") || !LV.has(lvArt(L))) return;
        if (dragged || peers.length) return setTimeout(lvWake, 800);
        if (L.on) {
          var hold = mine.cloneNode(false); hold.className = "hfig hold"; slot.appendChild(hold);
          img.srcset = L.set; img.src = L.src; mine.srcset = L.fset; mine.src = L.fsrc;
          setTimeout(function () { hold.style.opacity = 0; setTimeout(function () { hold.remove(); }, 900); }, 60);
        }
        lvAdd(L, slot, img, true); copy(); rxNew();
      });
    };
    if (LV) { LV.look(stage); soon.then(function () { return ahead(cur + 1); }).then(function () { setTimeout(lvWake, 60); }); } else addEventListener("load", rxNew);
    step = function (dir) { show(cur + dir, true, dir); return [data[cur].full, data[cur].alt]; };
    stageNow = function () { return [data[cur].full, data[cur].alt]; };
    d.getElementById("h-prev").addEventListener("click", function () { show(cur - 1, true, -1); });
    d.getElementById("h-next").addEventListener("click", function () { show(cur + 1, true, 1); });
    // Owner 12-06 "the swipe on phone is laggy": a sideways drag on the stage moves the picture with the finger (transform only, one
    // rAF write per frame, passive listeners; touch-action: pan-y in site.css leaves vertical scroll to the browser, which also
    // means no cancel mid-drag). The axis is decided after 8 px; a vertical one is never touched. The neighbours sit beside it
    // (their phone-size files are already warm, see ahead). On release, past 25% of the width or a flick: ease the rest of the way
    // (DUR) from where the finger left it and step the Hunter; else spring back. Not with two fingers or a pinch-zoomed page.
    var DUR = calm ? 0 : 240, drag = null, springT = 0;
    var peer = function (i, first) { // first: the promise of the neighbour the finger is pulling in; the other one waits for it
      var p = new Image(), w = d.createElement("div"); w.className = "pic"; w.setAttribute("aria-hidden", "true"); p.alt = ""; p.loading = "eager"; p.decoding = "sync";
      var L = data[i]; p.style.objectPosition = img.style.objectPosition; w.style.pointerEvents = "none"; /* a finger must never land on a copy: removed mid-touch, its events stop reaching the box */
      var fill = function () { p.sizes = img.sizes; p.srcset = L.set; p.src = L.src; w.appendChild(p); w.appendChild(fig(L, img)); mist(L, w); lvAdd(L, w, p); };
      if (ready[i]) { fill(); slot.parentNode.appendChild(w); } else { slot.parentNode.appendChild(w); w.style.visibility = "hidden"; (first || Promise.resolve()).then(function () { return ahead(i); }).then(function () { if (w.parentNode) { fill(); w.style.visibility = ""; } }); } /* not decoded yet (cold load): never a half-drawn neighbour in the drag, and its pictures are named only once it is known which pair it uses (asking before fetched both pairs) */
      return w;
    };
    var gap = function () { return parseFloat(getComputedStyle(slot).scale) || 1; }; // how much bigger than its box the picture is drawn (phones: 1); a transform is scaled with the box, so put() divides by it
    var put = function (x, ms, w) { // x px from rest for the stage picture; the neighbours follow a width either side
      var els = [slot].concat(peers), k = gap(), off = [0, -w, w];
      els.forEach(function (el, n) { el.style.transition = ms ? "transform " + ms + "ms cubic-bezier(.22,.8,.25,1)" : "none"; el.style.transform = "translate3d(" + (x / k + off[n]) + "px,0,0)"; });
    };
    var rest = function () { peers.forEach(function (p) { p.remove(); }); peers = []; slot.style.transition = slot.style.transform = ""; };
    var lift = function (cancel) {
      var g = drag; drag = null;
      if (!g || g.ax !== 1) return;
      if (g.late) { // started during a slide: no drag, the pick queues behind it (show hurries the slide), as the old swipe did
        if (!cancel && Math.abs(g.dx) > 48) { var m = g.dx < 0 ? 1 : -1; box._swiped = Date.now(); show(cur + m, true, m); }
        return;
      }
      cancelAnimationFrame(g.f);
      var s = g.s, a = s[s.length - 1], b = s[0], n;
      for (n = 0; n < s.length; n++) if (a[0] - s[n][0] < 120) { b = s[n]; break; }
      var v = a[0] > b[0] ? (a[1] - b[1]) / (a[0] - b[0]) : 0, dx = g.dx;
      if (!cancel && (Math.abs(dx) > g.w * 0.25 || (Math.abs(v) > 0.45 && Math.abs(dx) > 24 && v * dx > 0))) {
        var dir = dx < 0 ? 1 : -1; box._swiped = Date.now(); dragged = DUR + 20; put((dir > 0 ? -g.w : g.w) * gap(), DUR, g.w);
        if (typeof poke === "function") poke();
        show(cur + dir, true, dir);
      } else { put(0, calm ? 0 : 200, g.w); springT = setTimeout(rest, 220); }
    };
    box.addEventListener("touchstart", function (e) {
      drag = null; ahead(cur + 1).then(function () { ahead(cur - 1); }); // the neighbours are decoded before the finger needs them
      if (e.touches.length !== 1 || (window.visualViewport && visualViewport.scale > 1.01)) return;
      var p = e.touches[0]; drag = { x: p.clientX, y: p.clientY, w: box.clientWidth, ax: 0, dx: 0, f: 0, s: [[performance.now(), 0]], late: busy || cur !== shown };
    }, { passive: true });
    box.addEventListener("touchmove", function (e) {
      var g = drag; if (!g) return;
      if (e.touches.length !== 1) return lift(true);
      var p = e.touches[0], dx = p.clientX - g.x, dy = p.clientY - g.y;
      if (!g.ax) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) >= Math.abs(dx)) { g.ax = 2; return; }
        g.ax = 1; if (g.late) { g.dx = dx; return; }
        clearTimeout(springT); rest(); var pull = ahead(dx > 0 ? cur - 1 : cur + 1); peers = [peer(cur - 1 < 0 ? data.length - 1 : cur - 1, pull), peer((cur + 1) % data.length, pull)];
      }
      if (g.ax !== 1) return;
      if (g.late) { g.dx = dx; return; }
      g.dx = dx; g.s.push([performance.now(), dx]); if (g.s.length > 8) g.s.shift();
      if (!g.f) g.f = requestAnimationFrame(function () { g.f = 0; if (drag === g) put(g.dx, 0, g.w); });
    }, { passive: true });
    box.addEventListener("touchend", function () { lift(false); }, { passive: true });
    box.addEventListener("touchcancel", function () { lift(true); }, { passive: true });
    // Owner 12-05 round 2: "the stop on the scroll shakes a bit, needs to be more smooth. i also liked the earlier affect of
    // it scrolling with you, want that back too". The 1 s stop (wheel/keys/touch swallowed + scrollTo snaps: the shake) is
    // gone; the sticky hold is back, on phones too. The stage sticks, centred under the nav, while .pin-run (PIN_HOLD of a
    // screen, 75svh in site.css) scrolls past, then lets go. Plain CSS sticky: every input (wheel, trackpad, keys, touch)
    // scrolls natively, nothing is prevented or snapped. JS only measures the stage height (--sh) and eases --pin-p 0 -> 1
    // (splash push-in + text settle). svh units: the phone address bar showing/hiding never moves the pinned stage.
    // Off with reduced motion or when the stage doesn't fit the small viewport under the nav. Scroll never changes the
    // Hunter.
    var pin = d.getElementById("st-pin"), PIN_HOLD = 0, pinOn = false, pinStart = 0, pinTop = 0, pinLen = 1, pinRaf = 0, pinStopAt = 0, pinTopM = 0;
    var svh = d.createElement("i");
    svh.style.cssText = "position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
    var pinScroll = function () {
      pinRaf = 0; if (!pinOn || !PIN_HOLD) return;
      var p = Math.min(1, Math.max(0, (scrollY - pinStart) / pinLen));
      stage.style.setProperty("--pin-p", (1 - (1 - p) * (1 - p)).toFixed(3)); // ease-out
    };
    var pinFit = function () {
      var nav = parseFloat(getComputedStyle(root).getPropertyValue("--nav")) || 72, vh = svh.offsetHeight || innerHeight, sh = stage.offsetHeight;
      // Owner 12-25: no sliding ride any more; only the short stop at the Hunters, the first time you scroll down to them on a
      // page load (a refresh arms it again; owner 12-26: it never stopped on his phone). Every window size, small phones too.
      pinOn = !calm;
      if (!pinOn) return;
      pin.style.setProperty("--sh", sh + "px");
      pinTop = Math.max(nav, (vh - sh) / 2); pinLen = vh * PIN_HOLD;
      pinStart = pin.getBoundingClientRect().top + scrollY - pinTop;
      // Owner 12-06 r4 "the stop should be at this level, i think its early": the stop is the whole Hunter section framed in
      // the window: the stage (counter, name, splash) at the top and the roster + ALL HUNTERS button at the bottom edge.
      // Span = stage top .. button bottom; spare room splits above/below (never enough above to show the heading before
      // it), a span taller than the window crops a little off both ends (24 px at most). The ride above is unchanged: the
      // stage rides pinned, lets go at pinStart + pinLen, then scrolls on up to this framing.
      var stTop = pin.getBoundingClientRect().top + scrollY, btn = d.querySelector("#hunters .all-h a"), mk = d.querySelector("#hunters .mark");
      if (btn) {
        // Owner 12-06 r5: a window that only just fits (1440x790: the button bottom 1 px off the edge) keeps an 8 px margin
        // under the button so it reads as fully on screen; phones keep the r4 framing (already cropped).
        var span = btn.getBoundingClientRect().bottom + scrollY - stTop - pinLen, spare = vh - span - (innerWidth > 700 ? 8 : 0); // the hold (pin-run) has scrolled past by then
        var gap = mk ? stTop - (mk.getBoundingClientRect().bottom + scrollY) : 24;
        pinTopM = spare >= 0 ? Math.max(0, Math.min(spare / 2, gap - 6)) : Math.max(spare / 2, -24);
      } else pinTopM = pinTop;
      if (sh + nav + 16 > vh) pinTopM = nav; // the stage does not fit under the bar (a phone with its browser bars showing): the stage top is framed under it
      pinStopAt = pinStart + pinTop - pinTopM;
      pinScroll();
    };
    // Owner 12-06 r5: at the stop the ALL HUNTERS button sits in the bottom 8% of the window, which the reveal above skips
    // (rootMargin -8%), so it stayed at opacity 0 and the stop looked cut off. Reveal it as soon as any of it is on screen.
    var allH = d.querySelector("#hunters .all-h");
    if (allH && "IntersectionObserver" in window) {
      var allIo = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { allH.classList.add("in"); io.unobserve(allH); allIo.disconnect(); }
      });
      allIo.observe(allH);
    }
    if (pin) {
      d.body.appendChild(svh); pinFit();
      addEventListener("scroll", function () { if (!pinRaf) pinRaf = requestAnimationFrame(pinScroll); }, { passive: true });
      addEventListener("resize", pinFit); addEventListener("load", pinFit);
      if (d.fonts) d.fonts.ready.then(pinFit);
    }
    stage._pin = { hold: PIN_HOLD, on: function () { return pinOn; }, top: function () { return pinTop; }, len: function () { return pinLen; }, start: function () { return pinStart; } }; // read by the browser checks
    // Owner 12-27: "the scrolling sucks", "turn smooth scroll off": the stop at the Hunters (it took over wheel, keys and touch near the
    // section and held the page for 0.5 s with overflow hidden) is gone. Every input scrolls natively.
    // Owner 12-27: "turn off the auto scroll on the website for the hunters": the roster only moves by hand (arrows, diamonds, keys, swipes).
    // Left / Right step the Hunters whenever the roster (stage or diamond rail) is at least 40% on screen: no click or
    // focus needed first. Up, Down, Space and Page keys are left to the page (the pin above is plain sticky).
    var rEl = d.getElementById("h-pick"), rVis = {}, rOn = !("IntersectionObserver" in window);
    if (!rOn) {
      var rIo = new IntersectionObserver(function (es) {
        es.forEach(function (x) { rVis[x.target.id] = x.intersectionRatio >= 0.4; });
        rOn = !!(rVis.stage || rVis["h-pick"]);
      }, { threshold: [0, 0.4, 0.7, 1] });
      rIo.observe(stage); rIo.observe(rEl);
    }
    railKey = function (e) {
      if (typeof poke === "function" && (e.key === "ArrowRight" || e.key === "ArrowLeft") && rOn) poke();
      if (e.key === "Enter" && rOn) { // the Abilities button says Enter (owner 12-27): it opens the Hunter on the stage, unless another link or button has the focus
        var f = d.activeElement, ft = f && f.classList && f.classList.contains("tile");
        if (f && f !== d.body && (ft ? tiles[cur] !== f : /^(A|BUTTON|SUMMARY)$/.test(f.tagName) && !f.classList.contains("rail-go"))) return false;
        e.preventDefault(); d.getElementById("st-link").click(); return true;
      }
      if (!rOn || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return false;
      var n = e.key === "ArrowRight" ? 1 : -1, t = d.activeElement, on = t && t.classList && t.classList.contains("tile");
      e.preventDefault(); show(cur + n, true, n);
      if (on) tiles[cur].focus({ preventScroll: true }); // a focused diamond keeps focus on the picked one
      return true;
    };
    // Sideways scrolling over the roster browses it too: a trackpad swipe left or right, or Shift + wheel. One Hunter
    // per swipe (a flung swipe's coasting tail is swallowed). Plain up/down wheel is left alone for the page.
    var wAcc = 0, wLast = 0, wUsed = false, wSgn = 0;
    var rWheel = function (e) {
      var dx = e.deltaX || (e.shiftKey ? e.deltaY : 0);
      if (!dx || Math.abs(dx) < Math.abs(e.shiftKey ? 0 : e.deltaY)) return;
      e.preventDefault(); // and not the browser's back/forward swipe
      var now = Date.now(), v = dx * (e.deltaMode === 1 ? 32 : 1), sg = v > 0 ? 1 : -1;
      if (now - wLast > 220 || sg !== wSgn) { wAcc = 0; wUsed = false; }
      wSgn = sg; wLast = now; if (wUsed) return;
      wAcc += v;
      if (Math.abs(wAcc) > 40) { wUsed = true; show(cur + sg, true, sg); }
    };
    stage.addEventListener("wheel", rWheel, { passive: false }); rEl.parentNode.addEventListener("wheel", rWheel, { passive: false });
    [].slice.call(d.querySelectorAll(".rail-go")).forEach(function (b) {
      b.addEventListener("click", function () { var n = b.classList.contains("next") ? 1 : -1; show(cur + n, true, n); });
    });
    stage._cur = function () { return cur; }; // read by the browser checks
    // the phone diamond strip shows a one-time nudge (a little way along and back) the first time it is fully on screen, so
    // it reads as scrollable (pre-glass behaviour)
    if (!calm && "IntersectionObserver" in window) {
      var nIo = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting || rEl.scrollWidth <= rEl.clientWidth + 4) return;
        nIo.disconnect();
        setTimeout(function () { if (rEl.scrollLeft > 4) return; rEl.scrollTo({ left: 90, behavior: "smooth" }); setTimeout(function () { rEl.scrollTo({ left: 0, behavior: "smooth" }); }, 650); }, 500);
      }, { threshold: 0.9 });
      nIo.observe(rEl);
    }
    tiles.forEach(function (t, i) {
      t.setAttribute("role", "button"); t.setAttribute("aria-pressed", i === cur ? "true" : "false");
      t.addEventListener("click", function (e) { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); show(i, false); });
    });
  }

  // Full-art viewer: "View full art", or (mouse only) a click on the art; the arrows,
  // keys, wheel and swipes browse the Hunters. Owner 12-06 "view full art needs to be fixed too - we lost a lot of the qol stuff
  // on the previous page": back to the pre-glass viewer's manners. It fades in and out (220 ms) instead of popping; it
  // opens at once on the picture already on screen and sharpens to the full-size file when that has loaded, and a new
  // Hunter's art replaces the old only once decoded (never a blank or a half-drawn frame); the page under it keeps its
  // place (no scrollbar jump); the phone back button / browser Back closes it instead of leaving the page; the arrows never
  // close it; Esc, the X and a click or tap anywhere else do.
  // Owner 12-22 "i want to be able to scroll while the photos are expanded ... i just cant scroll from the ability side":
  // a Hunter page browses the roster in the viewer too (its .h-art carries the list), and the wheel / trackpad and up-down
  // swipes step as well, on both. Closing on another Hunter goes to that Hunter's page, so picture and abilities match;
  // browser Back returns to the page the viewer was opened from.
  var lb = null, pic, last, lbTok = 0, lbT = 0, lbHist = false;
  var hArt = !step && d.querySelector(".h-art[data-roster]"), ros = hArt ? JSON.parse(hArt.getAttribute("data-roster")) : null;
  var home = ros ? +hArt.getAttribute("data-at") : 0, at = home;
  var lbStep = step || (ros && function (n) {
    at = (at + n + ros.length) % ros.length;
    new Image().src = ros[(at + n + ros.length) % ros.length][1]; // the next one is ready before it is asked for
    return [ros[at][1], ros[at][2]];
  });
  var lbPut = function (src, alt, dir, low) { // show src once decoded; low: a sharper file follows (no slide for that one)
    var my = ++lbTok, im = new Image(); im.src = src;
    var put = function () {
      if (my !== lbTok || !lb || lb.hidden) return;
      pic.src = src; pic.alt = alt || "";
      if (dir) { pic.style.setProperty("--ld", dir > 0 ? "48px" : "-48px"); pic.classList.remove("in"); void pic.offsetWidth; pic.classList.add("in"); }
    };
    (im.decode ? im.decode() : Promise.reject()).then(put, put);
  };
  var go = function (n) {
    if (!lbStep || !lb || lb.hidden || !lb.classList.contains("show")) return;
    var r = lbStep(n); lbPut(r[0], r[1], n);
  };
  var close = function (fromPop) {
    if (!lb || lb.hidden || !lb.classList.contains("show")) return;
    if (ros && at !== home && !fromPop) { // the viewer stays up until the other Hunter's page takes over
      var to = "../" + ros[at][0] + "/"; if (lbHist) location.replace(to); else location.href = to;
      return;
    }
    lbTok++; lb.classList.remove("show");
    clearTimeout(lbT); lbT = setTimeout(function () { lb.hidden = true; pic.removeAttribute("src"); root.classList.remove("lb-open"); }, calm ? 0 : 220);
    if (lbHist && !fromPop) { lbHist = false; history.back(); }
    lbHist = false;
    if (last) last.focus({ preventScroll: true });
  };
  var open = function (art, from) {
    if (!lb) {
      lb = d.createElement("div"); lb.className = "lb"; lb.hidden = true;
      lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true"); lb.setAttribute("aria-label", "Full-size art");
      lb.innerHTML = '<img alt="" draggable="false"><button class="lb-x" type="button" aria-label="Close">&times;</button>' +
        (lbStep ? '<button class="arrow lb-prev" type="button" aria-label="Previous Hunter"><span class="cap">&larr;</span></button><button class="arrow lb-next" type="button" aria-label="Next Hunter"><span class="cap">&rarr;</span></button>' : "");
      pic = lb.querySelector("img"); d.body.appendChild(lb);
      lb.addEventListener("click", function (e) {
        var a = e.target.closest(".arrow");
        if (a) { e.stopPropagation(); return go(a.classList.contains("lb-next") ? 1 : -1); }
        if (!lb._swiped || Date.now() - lb._swiped > 500) close();
      });
      swipe(lb, go, true);
      var wLast = 0, wStep = 0;
      lb.addEventListener("wheel", function (e) { // one Hunter per flick; a mouse wheel kept turning goes on at a calm pace
        if (e.ctrlKey || !lbStep) return;
        e.preventDefault();
        var v = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY, now = Date.now(), fresh = now - wLast > 150;
        if (e.deltaMode) v *= 40;
        wLast = now;
        if (Math.abs(v) < 4 || now - wStep < 350 || !(fresh || (Math.abs(v) >= 80 && now - wStep > 450))) return;
        wStep = now; go(v > 0 ? 1 : -1);
      }, { passive: false });
      addEventListener("pagehide", function () { lb.classList.remove("show"); lb.hidden = true; root.classList.remove("lb-open"); lbHist = false; at = home; }); // coming Back finds the page, not the viewer
      addEventListener("popstate", function () { if (lb && !lb.hidden && lb.classList.contains("show")) { lbHist = false; close(true); } });
    }
    clearTimeout(lbT);
    var r = art.id === "st-img" && stageNow ? stageNow() : [art.getAttribute("data-full"), art.alt];
    last = from; lbTok++; at = home;
    // the picture on screen first (already decoded: no blank), then the full-size file over it when it has loaded
    pic.removeAttribute("src"); pic.classList.remove("in");
    if (art.complete && art.naturalWidth && (art.currentSrc || art.src) && r[0] === art.getAttribute("data-full")) pic.src = art.currentSrc || art.src;
    pic.alt = r[1] || "";
    lb.hidden = false; root.classList.add("lb-open");
    if (!lbHist && history.pushState) { try { history.pushState({ bokiLb: 1 }, ""); lbHist = true; } catch (e) {} }
    void lb.offsetWidth; lb.classList.add("show");
    lbPut(r[0], r[1], 0);
    lb.querySelector(".lb-x").focus({ preventScroll: true });
  };
  d.addEventListener("touchstart", function () {}, { passive: true }); // iOS Safari only applies :active (the pressed look) to a page that listens for touches
  // FAQ (owner 12-26 "opening an FAQ thing on PC or mobile should close the other one"; 12-29 "opening different FAQ parts moves my
  // screen"): one question open at a time and the question you pressed stays exactly where it was. The toggle is done here, in the
  // click itself (default prevented), so the answer that closes above it and the scroll that puts it back happen before the next
  // paint. Near the end of the page the page gets too short to scroll back (the browser clamps the scroll): then the list gets
  // just the missing height as padding, and gives it back as soon as that end of the page is out of view.
  var qa = d.querySelector(".qa"), qaPad = 0;
  if (qa) {
    var qaDoc = d.documentElement;
    addEventListener("scroll", function () {
      if (qaPad && scrollY + innerHeight <= qaDoc.scrollHeight - qaPad) { qaPad = 0; qa.style.paddingBottom = ""; }
    }, { passive: true });
    qa.addEventListener("click", function (e) {
      var sm = e.target.closest("summary"), me = sm && sm.parentNode; if (!me || me.parentNode !== qa) return;
      e.preventDefault();
      var y = sm.getBoundingClientRect().top;
      if (!me.open) [].forEach.call(qa.querySelectorAll("details[open]"), function (o) { o.open = false; });
      me.open = !me.open;
      var dy = sm.getBoundingClientRect().top - y; // what the page did to it (the closing answer above, or a clamped scroll)
      if (!dy) return;
      var to = scrollY + dy, need = to + innerHeight - qaDoc.scrollHeight;
      if (need > 0) { qaPad += Math.ceil(need); qa.style.paddingBottom = qaPad + "px"; }
      scrollTo({ top: to, behavior: "instant" });
    });
  }

  // Owner 12-06 "i sometimes press on the full image instead of dragging by accident on mobile. make it contained to that one
  // box top right": on touch / pen only the "View full art" chip opens the viewer; a tap on the art does nothing. A mouse
  // click on the art still opens it (deliberate on desktop).
  var lastPt = "mouse";
  d.addEventListener("pointerdown", function (e) { lastPt = e.pointerType || "mouse"; }, { passive: true, capture: true });
  d.addEventListener("click", function (e) {
    if (e.defaultPrevented) return; // that click was for the Hunter (the reaction)
    var b = e.target.closest(".expand");
    if (!b && lastPt !== "mouse") return;
    var art = b ? b.parentNode.querySelector("img[data-zoom]") : e.target.closest("img[data-zoom]");
    if (!art) { var sa = e.target.closest(".stage-art"); if (sa && !e.target.closest("button, a")) art = sa.querySelector("img[data-zoom]"); } // a click anywhere on the splash (mouse)
    if (!art) return;
    var box = art.closest(".stage-art");
    if (box && box._swiped && Date.now() - box._swiped < 500) return;
    open(art, b || art);
  });

  // Owner 12-06 "let me swipe anywhere on the hunter page on mobile ... not just on the photo (as long as they show at least
  // 30% on the page)": on a touch screen a sideways swipe anywhere on the page steps the Hunter while the Hunter area (home:
  // the stage; a Hunter page: its top section) shows at least 30% (of itself, or of the screen when it is taller than the
  // screen). Same switch as before: home = the stage's step (its slide), a Hunter page = the prev/next link the arrow keys use.
  // Passive listeners, nothing is prevented: vertical scrolling is never touched. A swipe counts when it ends with |dx| > 40 px
  // and |dx| > 1.5 |dy| and the page did not scroll during it. Not counted when it starts on a form field, a slider, an open
  // menu or dialog, the full-art viewer, anything that scrolls sideways (the diamond rail), the home splash (it has its own
  // swipe), or when a link was held down (long press); not with two fingers or a pinch-zoomed page.
  var zone = stage || d.querySelector(".h-roster"), zPn = d.querySelector(".pn");
  if (zone && (step || zPn)) {
    var zx = null, zy = 0, zt = 0, zs = 0, zLink = false;
    var zSide = function (el) { // does el (or an ancestor) scroll sideways?
      for (; el && el !== d.body && el.nodeType === 1; el = el.parentElement) {
        if (el.scrollWidth > el.clientWidth + 1) { var o = getComputedStyle(el).overflowX; if (o === "auto" || o === "scroll") return true; }
      }
      return false;
    };
    var zSeen = function () { // the Hunter area's share on screen: of itself, or of the screen when it is taller than that
      var r = zone.getBoundingClientRect(), vh = innerHeight, h = Math.min(r.height, vh);
      return h > 0 ? Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) / h : 0;
    };
    addEventListener("touchstart", function (e) {
      zx = null;
      var t = e.target;
      if (e.touches.length !== 1 || !t || !t.closest || (lb && !lb.hidden) || (window.visualViewport && visualViewport.scale > 1.01)) return;
      if (t.closest('input,textarea,select,label,[contenteditable],[role="slider"],[role="dialog"],dialog,.lb,.show,.stage-art') || zSide(t) || zSeen() < 0.3) return;
      zx = e.touches[0].clientX; zy = e.touches[0].clientY; zt = Date.now(); zs = scrollY; zLink = !!t.closest("a");
    }, { passive: true });
    addEventListener("touchend", function (e) {
      if (zx === null) return;
      var p = e.changedTouches[0], dx = p.clientX - zx, dy = p.clientY - zy; zx = null;
      if (Math.abs(dx) <= 40 || Math.abs(dx) <= Math.abs(dy) * 1.5 || Math.abs(scrollY - zs) > 8 || (zLink && Date.now() - zt > 450)) return;
      var n = dx < 0 ? 1 : -1;
      if (step) { if (typeof poke === "function") poke(); step(n); return; }
      var a = zPn.querySelector('a[data-key="' + (n > 0 ? "ArrowRight" : "ArrowLeft") + '"]');
      if (a) location.href = a.href;
    }, { passive: true });
    addEventListener("touchcancel", function () { zx = null; }, { passive: true });
  }

  // Keys: the viewer first; otherwise, on a Hunter page, the arrows step through the roster and Esc goes back to the list
  d.addEventListener("keydown", function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ""))) return;
    if (lb && !lb.hidden) {
      if (e.key === "Escape") close();
      else if (lbStep && /^Arrow/.test(e.key)) { e.preventDefault(); go(e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1); }
      return;
    }
    if (railKey && railKey(e)) return;
    var a = d.querySelector('.pn a[data-key="' + e.key + '"]') || (e.key === "Escape" && d.querySelector(".pn a:last-child"));
    if (a) { e.preventDefault(); location.href = a.href; }
  });

  // Gameplay clip: loads as you get near, plays only while on screen; reduced motion keeps the still picture
  var sec = d.getElementById("trailer"), v = sec && sec.querySelector("video");
  if (v && calm) v.remove();
  else if (v && "IntersectionObserver" in window) {
    var near = false, vis = false;
    var sync = function () { if (!near) return; if (vis) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); };
    var once = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      once.disconnect(); near = true;
      v.src = innerWidth * (window.devicePixelRatio || 1) > 1500 ? "/assets/video/drop.mp4?v=2" : "/assets/video/drop-720.mp4?v=2"; sync(); // 1080p only where the screen has the pixels
    }, { rootMargin: "100% 0px" });
    once.observe(sec);
    new IntersectionObserver(function (es) { vis = es[0].isIntersecting; sync(); }, { threshold: 0.05 }).observe(sec);
    v.addEventListener("playing", function () { sec.classList.add("live"); }, { once: true });
    v.addEventListener("timeupdate", function () { v.classList.toggle("dip", v.duration - v.currentTime < 0.6); }); // the loop dissolves through the still
  }

  // The rare egg hops when pressed
  d.addEventListener("pointerdown", function (e) {
    var egg = e.target.closest && e.target.closest(".rare-egg");
    if (!egg) return;
    egg.classList.remove("pop"); void egg.getBoundingClientRect(); egg.classList.add("pop");
  });
  d.addEventListener("animationend", function (e) { if (e.animationName === "egg-pop") e.target.classList.remove("pop"); });

  // Boki wall, spaced out (owner 12-06 "orderly but more spaced out", rows offset by half a cell above the phone breakpoint, even rows on phones): the Boki in a grid with a "+N more" tile into the Bokidex
  // in the last spot, a few still-hidden silhouettes mixed in, each on its own slow bob. Same data file the Bokidex uses.
  var wall = d.getElementById("wall");
  if (wall) fetch("/assets/boki.json").then(function (r) { return r.json(); }).then(function (data) {
    var cols0 = 0;
    function draw() {
      var cols = innerWidth < 600 ? 3 : innerWidth < 1000 ? 4 : 6, rows = cols === 3 ? 5 : cols === 4 ? 4 : 3, pts = [];
      if (cols === cols0) return; cols0 = cols;
      for (var r = 0; r < rows; r++) for (var c = 0, odd = cols > 3 ? r % 2 * .5 : 0; c < cols - odd * 2; c++) pts.push([c + .5 + odd, r + .5]);
      var seed = 11, rnd = function () { seed = seed * 16807 % 2147483647; return seed / 2147483647; }, n = pts.length - 1, ns = cols > 3 ? 3 : 2, step = Math.floor(n / ns), ri = 0, si = 0;
      var rev = data.revealed.slice(0, n - ns), sil = data.hidden.filter(function (b, i) { return i % 5 < 2; }).slice(0, ns);
      var out = pts.slice(0, n).map(function (q, k) {
        var b = k % step === step - 1 && si < ns ? { sil: sil[si++].sil, stage: 2 } : rev[ri++], s = 1;
        var st = "--x:" + ((q[0]) / cols * 100).toFixed(1) + "%;--y:" + ((q[1]) / rows * 100).toFixed(1) + "%;--s:" + s + ";--t:" + (3 + rnd() * 2.5).toFixed(2) + "s;--dl:-" + (rnd() * 5).toFixed(2) + "s";
        return b.sil ? '<figure class="bk sil" style="' + st + '"><img src="/assets/img/boki-sil/' + b.sil + '-240.webp" width="240" height="240" alt="" loading="lazy" decoding="async"></figure>'
          : '<figure class="bk" data-id="' + b.id + '" role="button" tabindex="0" aria-haspopup="dialog" aria-label="' + b.name + '" style="' + st + '"><img src="/assets/img/boki-front/' + b.id + '-480.webp?v=' + (b.v || 1) + '" width="480" height="480" alt="' + b.name + '" loading="lazy" decoding="async"><figcaption>' + b.name + '</figcaption></figure>';
      });
      var q = pts[n];
      out.push('<a class="bk-more" style="--x:' + (q[0] / cols * 100).toFixed(1) + '%;--y:' + (q[1] / rows * 100).toFixed(1) + '%" href="/bokidex/" aria-label="See all ' + data.total + ' Boki in the Bokidex"><span class="bk-more-box"><span class="bk-more-n">+' + (data.total - n) + '</span><span class="bk-more-t">more</span></span></a>');
      wall.innerHTML = out.join("");
    }
    draw();
    var t; addEventListener("resize", function () { clearTimeout(t); t = setTimeout(draw, 150); });
  }).catch(function () { wall.hidden = true; });
})();

/* ---------- Bubblisk (ported from the pre-glass home, 342b4d80 assets/site.js): WebGL warp, grab + throw, bounces off the FAQ's edges,
   pops his bubble and blows a new one. ---------- */
(function () {
  const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wrap = document.getElementById("bub"); if (!wrap) return;
  const btn = wrap.querySelector(".bub"), burst = wrap.querySelector(".bub-burst");
  const BC = [0.176, 0.566], BR = 0.129, MOUTH = [0.27, 0.52], HEAD = [0.33, 0.42];
  let bub = { s: 1, a: 1, o: BC }; // bubble scale, alpha, scale origin (texture space)
  let anim = null; // { t0, dur, from, to, origin, ease }
  const tween = (to, dur, origin, ease) => { anim = { t0: performance.now(), dur, from: { s: bub.s, a: bub.a }, to, origin, ease }; bub.o = origin; };
  let busy = false, gl = null;
  btn.addEventListener("click", () => {
    if (busy) return; busy = true;
    const r = wrap.offsetWidth * BR;
    let html = `<span class="ring" style="width:${(r * 1.6).toFixed(0)}px;height:${(r * 1.6).toFixed(0)}px;margin:${(-r * .8).toFixed(0)}px 0 0 ${(-r * .8).toFixed(0)}px"></span>`;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4, d = r * (1.1 + Math.random() * 0.9), s = Math.max(4, r * (0.12 + Math.random() * 0.14));
      html += `<i style="--s:${s.toFixed(1)}px;--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d + r * 0.4).toFixed(1)}px;animation-delay:${(Math.random() * 60).toFixed(0)}ms"></i>`;
    }
    burst.innerHTML = html; setTimeout(() => { burst.innerHTML = ""; }, 900);
    if (gl) { // swell, then burst
      tween({ s: 1.14, a: 1 }, 110, BC, (k) => k);
      setTimeout(() => tween({ s: 1.4, a: 0 }, 150, BC, (k) => k), 110);
      setTimeout(() => { bub = { s: 0.05, a: 0.6, o: MOUTH }; tween({ s: 1, a: 1 }, 1000, MOUTH, (k) => 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2)); }, 1500);
      setTimeout(() => { busy = false; }, 2600);
    } else {
      wrap.classList.remove("grow"); wrap.classList.add("pop");
      setTimeout(() => { wrap.classList.remove("pop"); wrap.classList.add("grow"); }, 1500);
      setTimeout(() => { wrap.classList.remove("grow"); busy = false; }, 2600);
    }
  });
  if (calm) return; // reduced motion: the still picture (the pop still works)

  // ---- the living version: every pixel is pulled through a warp (WebGL), so the painting itself moves
  const cv = document.createElement("canvas"); cv.className = "bub-gl";
  document.addEventListener("boki-lite", () => { // lite switched on mid-visit: back to the still picture
    lite = true; ready = false; gl = null; cv.remove(); wrap.classList.remove("gl"); wrap.style.transform = ""; const hd = wrap.querySelector(".bub-grab"); if (hd) hd.remove();
    btn.style.translate = ""; burst.style.translate = "";
  });
  // Not while the page loads (the drawing context alone cost its first second 0.35 s on a phone, site-perf-1228) and never under a moving hand
  // (it held a scrolling page for 0.2 s even on a fast computer, site-perf-1231): in a quiet moment, in small steps. Till then he is the still painting.
  let ready = false, lite = false;
  const breathe = () => new Promise((ok) => setTimeout(ok, 0));
  const begin = async () => {
  if (lite) return;
  gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return;
  await breathe(); if (!gl) return;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); return p; };
  const E1 = [0.4365, 0.372, 0.0615, 0.0635], E2 = [0.228, 0.393, 0.021, 0.057]; // the big eye and the side eye (center, radii)
  // where each part of him moves to: head after the pointer (and turning), body breathing and hopping, tail swaying
  const MOVE = `
    uniform vec2 uOff; uniform float uT, uBreath, uLean, uTurn, uHop, uSquash, uSwim, uPh;
    vec2 move(vec2 p) {
      vec2 h = p - vec2(${HEAD[0]}, ${HEAD[1]});
      float wh = exp(-dot(h, h) / (2.0 * 0.19 * 0.19));
      vec2 d = uOff * wh;
      d.x += -uTurn * h.x * 0.45 * wh;                                         // the head narrows as it turns
      vec2 b = p - vec2(0.55, 0.48); float wb = exp(-dot(b, b) / (2.0 * 0.26 * 0.26));
      d.y += (p.y - 0.70) * uBreath * wb; d.x += (p.x - 0.55) * uBreath * 0.5 * wb;
      float wt = smoothstep(0.6, 0.86, p.y) * smoothstep(0.5, 0.78, p.x);
      d.x += sin(uPh + p.y * 6.0) * (0.016 + 0.03 * uSwim) * wt; d.y += cos(uPh * 0.8 + p.x * 5.0) * (0.008 + 0.016 * uSwim) * wt;
      float wsb = smoothstep(0.22, 0.4, p.x) * smoothstep(0.1, 0.35, p.y) * smoothstep(0.95, 0.8, p.y);   // swimming: a wave runs down his body
      d.y += sin(uPh * 1.4 - p.x * 9.0) * 0.016 * uSwim * wsb;
      d.x += uLean * (0.72 - p.y) * 0.4;
      d.y += (p.y - 0.70) * uSquash; d.x -= (p.x - 0.55) * uSquash * 0.6;     // squash and stretch
      d.y -= uHop;                                                               // and hop
      return d;
    }`;
  const quadV = `attribute vec2 a; varying vec2 v; void main() { v = a; gl_Position = vec4(a.x * 2.0 - 1.0, 1.0 - a.y * 2.0, 0.0, 1.0); }`;
  const baseP = prog(quadV, `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 v; uniform sampler2D tex; uniform vec2 uLook; uniform float uBlink, uWide;
    ${MOVE}
    vec2 eye(vec2 uv, vec4 e, float s) {                    // the iris slides toward the look, and widens when startled
      vec2 q = (uv - e.xy) / e.zw; float w = exp(-dot(q, q) / (2.0 * 0.5 * 0.5));
      uv -= uLook * e.zw * 0.42 * s * w;
      uv = e.xy + (uv - e.xy) * (1.0 - 0.2 * uWide * w);
      return uv;
    }
    vec4 lid(vec2 uv, vec4 e, vec2 skinAt, vec4 c) {         // the lids close: the upper one down, the lower one up a little
      vec2 q = (uv - e.xy) / e.zw; float r = dot(q, q);
      if (r > 0.98 || uBlink <= 0.0) return c;
      float shut = 0.32 + 0.22 * (1.0 - q.x * q.x);                 // where they meet: a curve just below the middle
      float up = mix(-1.05, shut, uBlink), lo = mix(1.05, shut, uBlink);
      float inUp = step(q.y, up), inLo = step(lo, q.y);
      if (inUp + inLo < 0.5) return c;
      vec4 skin = texture2D(tex, skinAt);
      float shade = inUp > 0.5 ? 1.02 - 0.16 * smoothstep(-1.0, up, q.y) : 0.9;   // rounded: lighter at the top, darker at the lash
      vec4 l = vec4(skin.rgb * shade, skin.a);
      float lash = inUp > 0.5 ? smoothstep(0.16, 0.0, up - q.y) : smoothstep(0.1, 0.0, q.y - lo) * 0.5;
      l = mix(l, vec4(0.27, 0.14, 0.35, 1.0) * skin.a, lash * 0.9);
      return mix(c, l, smoothstep(0.98, 0.84, r));
    }
    void main() {
      vec2 body = v - move(v);                                // where this pixel is on his body
      vec2 uv = eye(body, vec4(${E1.join(", ")}), 1.0);       // then the irises look around inside the eyes
      uv = eye(uv, vec4(${E2.join(", ")}), 0.6);
      vec4 c = texture2D(tex, uv);
      if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) c = vec4(0.0);
      c = lid(body, vec4(${E1.join(", ")}), vec2(${E1[0]}, ${(E1[1] - E1[3] * 1.35).toFixed(4)}), c);
      c = lid(body, vec4(${E2.join(", ")}), vec2(${(E2[0] + 0.03).toFixed(4)}, ${(E2[1] - E2[3] * 1.2).toFixed(4)}), c);
      gl_FragColor = c;
    }`);
  const bubP = prog(`attribute vec2 a; varying vec2 v; uniform mediump vec2 uC; uniform mediump float uR; uniform vec2 uO; uniform float uS; ${MOVE}
    void main() { vec2 c = uO + (uC - uO) * uS; vec2 m = move(vec2(${MOUTH[0]}, ${MOUTH[1]}));
      vec2 q = c + m + (a * 2.0 - 1.0) * uR * uS; v = uC + (a * 2.0 - 1.0) * uR;
      gl_Position = vec4(q.x * 2.0 - 1.0, 1.0 - q.y * 2.0, 0.0, 1.0); }`,
    `precision mediump float; varying vec2 v; uniform sampler2D tex; uniform mediump vec2 uC; uniform mediump float uR; uniform float uA;
     void main() { float d = length(v - uC) / uR; vec4 c = texture2D(tex, v); gl_FragColor = c * uA * (1.0 - smoothstep(0.96, 1.0, d)); }`);
  // the graphics chip compiles by itself; asking for the result early would hold the page until it is done
  const par = gl.getExtension("KHR_parallel_shader_compile"), until = performance.now() + 4000;
  while (par && gl && !gl.isContextLost() && performance.now() < until && ![baseP, bubP].every((p) => gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR))) await new Promise((ok) => setTimeout(ok, 16));
  if (!gl) return;
  if (![baseP, bubP].every((p) => gl.getProgramParameter(p, gl.LINK_STATUS))) { gl = null; return; }
  await breathe(); if (!gl) return;
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const texOf = (img) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  // unpacked off the main thread where the browser can, so nothing hitches while the page scrolls towards him
  const plain = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const load = (src) => (window.createImageBitmap && window.fetch ? fetch(src).then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: "premultiply" })).catch(() => plain(src)) : plain(src));
  const baseImg = wrap.querySelector(".bub-base"), fullImg = btn.querySelector("img");
  let tBase, tFull;
  nearby.then(() => Promise.all([load(baseImg.currentSrc || baseImg.src), load(fullImg.currentSrc || fullImg.src)])).then(async ([b, f]) => {
    if (!gl) return;
    tBase = texOf(b); await breathe(); if (!gl) return;
    tFull = texOf(f); await breathe(); if (!gl) return;
    ready = true; wrap.insertBefore(cv, wrap.firstChild); wrap.classList.add("gl"); size(); loop();
  }).catch(() => { gl = null; });
  const size = () => { const w = wrap.offsetWidth, dpr = Math.min(2, devicePixelRatio || 1); cv.width = cv.height = Math.round(w * dpr); };
  addEventListener("resize", size);
  let px = null, py = null, lastMove = -1e9, finger = false, lastFlee = 0;
  const track = (e) => { if (e.pointerType === "touch") return; px = e.clientX; py = e.clientY; lastMove = performance.now(); };
  addEventListener("pointermove", track, { passive: true }); addEventListener("pointerdown", track, { passive: true });
  // phones: follow the finger itself, even while it scrolls the page, and forget it the moment it lifts
  const touch = (e) => {
    const p = e.touches[0]; if (!p || drag) return;
    if (e.type === "touchstart" && !btn.hidden) { // the mini-game: land right on the bubble and it pops before he can dodge
      const b = btn.getBoundingClientRect(), r = Math.max(b.width, b.height) / 2 + 10, cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      if (Math.hypot(p.clientX - cx, p.clientY - cy) < r) { finger = false; px = py = null; btn.click(); return; }
    }
    px = p.clientX; py = p.clientY; lastMove = performance.now(); finger = true;
  };
  const lift = (e) => { if (!e.touches.length && !drag) { finger = false; px = py = null; } };
  addEventListener("touchstart", touch, { passive: true }); addEventListener("touchmove", touch, { passive: true });
  addEventListener("touchend", lift, { passive: true }); addEventListener("touchcancel", lift, { passive: true });
  // his little brain: where to look, when to blink, when to hop
  let ox = 0, oy = 0, lean = 0, turn = 0, lx = 0, ly = 0, ex = 0, vis = false, t = 0, last = 0, bph = 0;
  let blinkAt = 1.5, blinkK = -1, double = false, hopK = -1, nextHop = 0, wide = 0, glance = { x: 0, y: 0, until: 0 };
  // swimming: in the FAQ he leaves his spot and loops around the pointer, then swims home
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches, faqSec = document.getElementById("faq"), home = wrap.parentNode;
  let sx = 0, sy = 0, vx = 0, vy = 0, swim = 0, ph = 0, tilt = 0, fl = 1, flT = 1, flee = null, wT = Math.random() * 50, calmUntil = 0, dirHold = 0, lastDir = 0;
  btn.addEventListener("click", () => { wide = 1; hopK = 0; blinkK = -1; });
  // Catch him and you can drag him around and fling him. He trails your hand like he's underwater, keeps the throw,
  // bounces off the edges of the FAQ, wobbles upright and swims home.
  let drag = null, flungUntil = 0, spin = 0, spinV = 0, pvx = 0, pvy = 0;
  const grab = (x, y, id) => {
    drag = { id, x0: x, y0: y, sx0: sx, sy0: sy, x, y, t: performance.now(), hist: [[performance.now(), x, y]] }; pvx = pvy = 0;
    flee = null; finger = false; px = x; py = y; lastMove = performance.now();
    wide = 1; blinkK = -1; wrap.classList.add("held"); loop();
  };
  const dragTo = (x, y) => {
    const now = performance.now(), dt = Math.max(1, now - drag.t) / 1000, a = 1 - Math.exp(-dt * 18);
    pvx += ((x - drag.x) / dt - pvx) * a; pvy += ((y - drag.y) / dt - pvy) * a; // the hand's speed, smoothed
    drag.x = x; drag.y = y; drag.t = now; px = x; py = y; lastMove = now;
    drag.hist.push([now, x, y]); while (drag.hist.length > 2 && now - drag.hist[1][0] > 120) drag.hist.shift();
  };
  const drop = () => {
    if (!drag) return;
    // The throw is the hand's own speed over its last ~0.1 s of moves (not the per-frame smoothed pvx, which lost most of the
    // flick on phones and slow frames). A hand that stopped before letting go doesn't throw: full speed if the last move was
    // under 70 ms ago, fading to nothing at 170 ms (the old cut-off was a hard 80 ms, so a slightly late lift dropped him dead).
    const now = performance.now(), hs = drag.hist, a = hs[hs.length - 1], b = hs.find((h) => a[0] - h[0] <= 110) || hs[0];
    const span = Math.max(16, a[0] - b[0]) / 1000, keep = Math.max(0, Math.min(1, 1 - (now - drag.t - 70) / 100));
    const cap = 2600, kx = Math.max(-cap, Math.min(cap, (a[1] - b[1]) / span * keep)), ky = Math.max(-cap, Math.min(cap, (a[2] - b[2]) / span * keep));
    vx = kx; vy = ky; spinV += kx * 0.25; flungUntil = performance.now() + 2200; calmUntil = flungUntil + 600;
    if (Math.hypot(kx, ky) > 600) hopK = 0;
    drag = null; wrap.classList.remove("held");
  };
  // an invisible round handle on his body (the rest of him lets clicks through to the FAQ). Mouse and finger alike.
  const handle = document.createElement("span"); handle.className = "bub-grab"; handle.setAttribute("aria-hidden", "true"); wrap.insertBefore(handle, btn);
  handle.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !ready || drag) return;
    e.preventDefault(); try { handle.setPointerCapture(e.pointerId); } catch (er) {}
    grab(e.clientX, e.clientY, e.pointerId);
  });
  handle.addEventListener("pointermove", (e) => { if (drag && e.pointerId === drag.id) dragTo(e.clientX, e.clientY); });
  const up = (e) => { if (drag && e.pointerId === drag.id) { drop(); if (e.pointerType === "touch") px = py = null; } };
  handle.addEventListener("pointerup", up); handle.addEventListener("pointercancel", up); handle.addEventListener("lostpointercapture", up);
  new IntersectionObserver(([en]) => { vis = en.isIntersecting; if (vis && ready) loop(); }, { rootMargin: "100px" }).observe(wrap);
  const U = {}; const loc = (p, n) => (U[n + p.__id] ||= gl.getUniformLocation(p, n)); baseP.__id = "b"; bubP.__id = "u";
  let raf = 0;
  function loop() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0; if (!vis || !ready) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now; t += dt;
    const r = wrap.getBoundingClientRect(), hx = r.left + r.width * HEAD[0], hy = r.top + r.height * HEAD[1];
    let tx, ty, near = 0, dirx, diry;
    if (px !== null && now - lastMove < 5000) {
      const dx = px - hx, dy = py - hy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 380);
      dirx = dx / d * k; diry = dy / d * k; near = Math.max(0, 1 - d / 300);
    } else { // idle: glances around now and then
      if (t > glance.until) glance = { x: Math.random() * 2 - 1, y: Math.random() * 1.4 - 0.7, until: t + 1.2 + Math.random() * 2 };
      dirx = glance.x * 0.7; diry = glance.y * 0.6;
    }
    // He floats gently in a small area around his spot. Bring the cursor close and he turns and darts to the far
    // side of that area, then settles and floats again. Kept small and slow so he never twitches.
    const hr = home.getBoundingClientRect(), AX = Math.min(80, hr.width * 0.3), AY = Math.min(46, hr.height * 0.17);
    wT += dt;
    let gx = (Math.sin(wT * 0.21) * 0.8 + Math.sin(wT * 0.47 + 1.7) * 0.2) * AX, gy = (Math.cos(wT * 0.29) * 0.75 + Math.sin(wT * 0.61) * 0.25) * AY;
    if (drag || now < flungUntil) { /* held or just thrown: no dodging */ }
    else if (finger && px !== null) { // phones: a wider sense of the finger, a bigger escape, and he keeps clear while it stays
      const vw = innerWidth, R = Math.max(95, hr.width * 0.85);
      const bx = hr.left + hr.width / 2 + sx, by = hr.top + hr.height / 2 + sy;
      const hx0 = hr.left + hr.width / 2, hy0 = hr.top + hr.height / 2;
      if (Math.hypot(bx - px, by - py) < R && now - lastFlee > 300) {
        // the open spot farthest from the finger that keeps him on screen
        const minX = Math.max(-Math.min(150, hr.left - 120), 10 - hr.left), maxX = vw - 10 - hr.right, minY = -46, maxY = 46;
        let best = null, bd = -1;
        for (const cx of [minX, (minX + maxX) / 2, maxX, minX * 0.5]) for (const cy of [minY, 0, maxY]) {
          const d = Math.hypot(hx0 + cx - px, hy0 + cy - py); if (d > bd) { bd = d; best = { x: cx, y: cy }; }
        }
        flee = { x: best.x, y: best.y, until: now + 1300 }; lastFlee = now;
        flT = best.x > sx ? -1 : 1; // face where he's going (his art faces left)
      } else if (flee && Math.hypot(hx0 + flee.x - px, hy0 + flee.y - py) > R) flee.until = Math.max(flee.until, now + 250); // finger still around: stay away
    } else if (px !== null && now > calmUntil) {
      const hx0 = hr.left + hr.width / 2, hy0 = hr.top + hr.height / 2, bx = hx0 + sx, by = hy0 + sy;
      const ddx = bx - px, ddy = by - py, dd = Math.hypot(ddx, ddy) || 1;
      if (flee) { // already stepped aside: he stays there while the cursor is still around, so he never darts back and forth under it
        if (now - lastMove < 6000 && Math.hypot(hx0 - px, hy0 - py) < hr.width * 0.85) flee.until = Math.max(flee.until, now + 300);
      } else if (now - lastMove < 2000 && now - lastFlee > 3000 && dd < hr.width * 0.5 && dd > hr.width * 0.22) {
        // the cursor is coming close (not already on him): one step to the far side of his area, away from it
        const side = px < bx ? 1 : -1;
        flee = { x: side * AX * 1.35, y: Math.max(-AY, Math.min(AY, sy + (ddy > 0 ? 1 : -1) * AY * 0.8)), until: now + 1300 }; lastFlee = now;
        flT = side > 0 ? -1 : 1; // turn to face where he's going (his art faces left)
      }
    }
    if (flee) { if (now > flee.until) { flee = null; calmUntil = now + 900; } else { gx = flee.x; gy = flee.y; } }
    if (drag) { // he trails the hand, a little behind, like he's underwater
      const txx = drag.sx0 + drag.x - drag.x0, tyy = drag.sy0 + drag.y - drag.y0;
      vx += ((txx - sx) * 70 - vx * 12) * dt; vy += ((tyy - sy) * 70 - vy * 12) * dt;
    } else {
      const thrown = now < flungUntil, k = flee ? (finger ? 22 : 14) : thrown ? 1.6 : 3, c = flee ? (finger ? 9 : 7.6) : thrown ? 1.1 : 3.4; // thrown: he carries the throw, then drifts home
      vx += ((gx - sx) * k - vx * c) * dt; vy += ((gy - sy) * k - vy * c) * dt;
    }
    sx += vx * dt; sy += vy * dt;
    if (!drag) { // bounce off the edges of the FAQ (it clips anything outside) and the screen
      const fr = faqSec.getBoundingClientRect(), cx0 = hr.left + hr.width / 2, cy0 = hr.top + hr.height / 2, mx = hr.width * 0.32, my = hr.height * 0.36; // his body (the grab handle) just meets the edge
      const L = Math.max(fr.left, 0) + mx - cx0, R = Math.min(fr.right, innerWidth) - mx - cx0, T = fr.top + my - cy0, B = fr.bottom - my - cy0; // top and bottom are the FAQ only, so he scrolls away with it instead of riding the screen edge over the questions
      if (L < R) { if (sx < L) { sx = L; vx = Math.abs(vx) * 0.55; spinV -= vy * 0.1; } else if (sx > R) { sx = R; vx = -Math.abs(vx) * 0.55; spinV += vy * 0.1; } }
      if (T < B) { if (sy < T) { sy = T; vy = Math.abs(vy) * 0.55; } else if (sy > B) { sy = B; vy = -Math.abs(vy) * 0.55; } }
    }
    // a wobble that settles him upright again
    spinV += (-spin * 14 - spinV * 2.6) * dt; spin += spinV * dt;
    const sp = Math.hypot(vx, vy);
    swim += (Math.min(1, 0.2 + sp / 300) - swim) * (1 - Math.exp(-dt * 4));
    ph += dt * (1.6 + swim * 5);
    if (drag || now < flungUntil) { const d = vx > 40 ? -1 : vx < -40 ? 1 : 0; if (d) flT = d; } // face the way he's moving
    else if (!flee) { // while floating, only turn once he's clearly been heading one way for a moment
      const d = vx > 6 ? -1 : vx < -6 ? 1 : 0;
      if (d && d === lastDir) dirHold += dt; else dirHold = 0;
      lastDir = d; if (d && dirHold > 0.7) flT = d;
    }
    fl += (flT - fl) * (1 - Math.exp(-dt * (flee ? 12 : 5)));
    tilt += ((Math.max(-1, Math.min(1, vy / 300)) * 10 * -fl + (drag ? Math.max(-22, Math.min(22, pvx / 45)) : 0)) - tilt) * (1 - Math.exp(-dt * (drag ? 10 : 4)));
    if (drag) { wide = Math.max(wide, 0.6); pvx *= Math.exp(-dt * 6); pvy *= Math.exp(-dt * 6); } // eyes wide while held; the hand's speed fades if it stops
    const edge = 1 - Math.abs(fl);
    wrap.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) rotate(${(tilt + Math.max(-60, Math.min(60, spin))).toFixed(2)}deg) scale(${(fl * (1 - 0.06 * edge) || 0.001).toFixed(3)}, ${(1 + 0.08 * edge).toFixed(3)})`;
    if (fl < 0) dirx = -dirx; // look the right way while mirrored
    tx = dirx * 0.045; ty = diry * 0.035;
    const f = 1 - Math.exp(-dt * 7), fe = 1 - Math.exp(-dt * 16);
    ox += (tx - ox) * f; oy += (ty - oy) * f; lean += (dirx * 0.07 - lean) * f; turn += (dirx * 0.5 - turn) * f;
    lx += (dirx - lx) * fe; ly += (diry - ly) * fe;                 // the eyes get there first
    ex += (near - ex) * (1 - Math.exp(-dt * 3));
    // blink every few seconds, sometimes twice
    if (blinkK < 0 && t > blinkAt) { blinkK = 0; double = Math.random() < 0.25; }
    let blink = 0;
    if (blinkK >= 0) { blinkK += dt / 0.17; blink = Math.sin(Math.min(1, blinkK) * Math.PI);
      if (blinkK >= 1) { if (double) { double = false; blinkK = -0.6; } else { blinkK = -1; blinkAt = t + 2 + Math.random() * 3.5; } } }
    else if (blinkK > -1 && blinkK < 0) { blinkK += dt / 0.17; if (blinkK >= 0) blinkK = 0; }
    // excited hops when you're close

    let hop = 0, squash = 0;
    if (hopK >= 0) { hopK += dt / 0.5; const k = hopK;
      if (k < 0.18) squash = 0.05 * Math.sin(k / 0.18 * Math.PI);                 // crouch
      else if (k < 0.82) { const a = (k - 0.18) / 0.64; hop = 0.05 * Math.sin(a * Math.PI); squash = -0.03 * Math.sin(a * Math.PI); } // up, stretched
      else if (k < 1) squash = 0.04 * Math.sin((k - 0.82) / 0.18 * Math.PI);        // land
      if (hopK >= 1) { hopK = -1; nextHop = t + 0.35 + Math.random() * 0.9; } }
    wide *= Math.exp(-dt * 2.2);
    bph += dt * (2.2 + ex * 1.5); // his breathing speeds up when you're close. The phase is added up frame by frame: multiplying the
    const breath = Math.sin(bph) * (0.010 + ex * 0.004); // clock by a changing speed made him shudder whenever the cursor moved near him
    if (anim) { const k = Math.min(1, (now - anim.t0) / anim.dur), e = anim.ease(k);
      bub.s = anim.from.s + (anim.to.s - anim.from.s) * e; bub.a = anim.from.a + (anim.to.a - anim.from.a) * Math.min(1, k); if (k >= 1) anim = null; }
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const set = (p) => { gl.uniform2f(loc(p, "uOff"), ox, oy); gl.uniform1f(loc(p, "uT"), t); gl.uniform1f(loc(p, "uBreath"), breath); gl.uniform1f(loc(p, "uLean"), lean);
      gl.uniform1f(loc(p, "uTurn"), turn * 0.12); gl.uniform1f(loc(p, "uHop"), hop); gl.uniform1f(loc(p, "uSquash"), squash);
      gl.uniform1f(loc(p, "uSwim"), swim); gl.uniform1f(loc(p, "uPh"), ph); };
    gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.useProgram(baseP); set(baseP);
    gl.uniform2f(loc(baseP, "uLook"), lx, ly); gl.uniform1f(loc(baseP, "uBlink"), blink); gl.uniform1f(loc(baseP, "uWide"), wide);
    let al = gl.getAttribLocation(baseP, "a"); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, tBase); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (bub.a > 0.01) {
      gl.useProgram(bubP); set(bubP);
      gl.uniform2f(loc(bubP, "uC"), BC[0], BC[1]); gl.uniform2f(loc(bubP, "uO"), bub.o[0], bub.o[1]); gl.uniform1f(loc(bubP, "uS"), bub.s); gl.uniform1f(loc(bubP, "uR"), BR); gl.uniform1f(loc(bubP, "uA"), bub.a);
      al = gl.getAttribLocation(bubP, "a"); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, tFull); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // the tap target and the burst ride along with his mouth
    const h = [MOUTH[0] - HEAD[0], MOUTH[1] - HEAD[1]], wh = Math.exp(-(h[0] ** 2 + h[1] ** 2) / (2 * 0.19 * 0.19));
    const mx = ox * wh - turn * 0.12 * h[0] * 0.45 * wh + lean * (0.72 - MOUTH[1]) * 0.4, my = oy * wh - hop;
    btn.style.translate = `${(mx * 100).toFixed(2)}% ${(my * 100).toFixed(2)}%`; burst.style.translate = `${(mx * r.width).toFixed(1)}px ${(my * r.height).toFixed(1)}px`;
    raf = requestAnimationFrame(frame);
  }
  };
  let touched = 0, begun = false;
  const hands = ["scroll", "wheel", "touchstart", "touchmove", "pointerdown", "keydown"], hand = () => { touched = performance.now(); };
  hands.forEach((e) => addEventListener(e, hand, { capture: true, passive: true }));
  const quiet = () => {
    if (begun) return;
    const wait = document.documentElement.classList.contains("ld-on") ? 900 : touched + 900 - performance.now(); // the opening plays, or a hand is on the page
    if (touched && wait > 0 || wait === 900) return setTimeout(quiet, Math.max(100, wait));
    begun = true; hands.forEach((e) => removeEventListener(e, hand, true)); begin();
  };
  const nearby = new Promise((ok) => new IntersectionObserver(([en], o) => { if (en.isIntersecting) { o.disconnect(); ok(); } }, { rootMargin: "800px 0px" }).observe(wrap));
  const settle = () => setTimeout(quiet, 2500);
  if (document.readyState === "complete") settle(); else addEventListener("load", settle);
})();
