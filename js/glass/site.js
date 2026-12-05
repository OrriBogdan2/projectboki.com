/* Glass-UI home and Hunter pages. Page behaviour only: sign-up, consent and analytics stay in /assets/signup.min.js,
   the account and phone menu in /assets/topbar.js. */
(function () {
  var d = document, root = d.documentElement;
  root.classList.add("js");
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var two = function (n) { return (n < 10 ? "0" : "") + n; };
  // swipe left or right on an element: dir is +1 (next) or -1 (previous)
  var swipe = function (el, fn) {
    var x = null, y = 0;
    el.addEventListener("touchstart", function (e) { x = e.touches.length === 1 ? e.touches[0].clientX : null; y = e.touches[0].clientY; }, { passive: true });
    el.addEventListener("touchend", function (e) {
      if (x === null) return;
      var dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y; x = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) { el._swiped = Date.now(); fn(dx < 0 ? 1 : -1); }
    }, { passive: true });
  };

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

  // Roster stage: a diamond, the arrows or a swipe picks the Hunter; the button goes to the Hunter page
  var stage = d.getElementById("stage"), data = window.BOKI_HUNTERS, step = null;
  if (stage && data) {
    var img = d.getElementById("st-img"), tiles = [].slice.call(d.querySelectorAll(".rail .tile")), cur = 0, tok = 0;
    tiles.forEach(function (t, n) { if (t.classList.contains("on")) cur = n; });
    var set = function (id, v) { d.getElementById(id).textContent = v; };
    var show = function (i, move) {
      i = (i + data.length) % data.length;
      if (i === cur) return;
      cur = i; var h = data[i], my = ++tok;
      tiles.forEach(function (t, n) { t.classList.toggle("on", n === i); t.setAttribute("aria-pressed", n === i ? "true" : "false"); });
      stage.style.setProperty("--hc", h.color);
      set("st-name", h.name); set("st-style", h.style); set("st-no", two(i + 1));
      var t = h.title.indexOf("The ") === 0 ? "the " + h.title.slice(4) : h.title, tl = d.getElementById("st-title");
      tl.textContent = ", " + t; var em = d.createElement("em"); em.textContent = h.role; tl.insertBefore(em, tl.firstChild);
      d.getElementById("st-link").href = "hunters/" + h.id + "/";
      // her rule: no cross-fades. The slab wipes on again and the new art slides in with a hard edge.
      var bd = d.querySelector("#st-slab .bd"); bd.style.animation = "none"; void bd.offsetWidth; bd.style.animation = "";
      var pre = new Image();
      var swap = function () {
        if (my !== tok) return;
        img.srcset = h.set; img.src = h.src; img.alt = h.alt; img.setAttribute("data-full", h.full); img.style.objectPosition = h.fx + "% 30%";
        img.classList.remove("swap"); void img.offsetWidth; img.classList.add("swap");
      };
      pre.onload = pre.onerror = swap;
      pre.sizes = img.sizes; pre.srcset = h.set; pre.src = h.src;
      // keep the picked diamond in view on the phone strip, without scrolling the page
      var rail = d.getElementById("h-pick");
      if (move && tiles[i] && rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: tiles[i].parentNode.offsetLeft - (rail.clientWidth - tiles[i].offsetWidth) / 2, behavior: calm ? "auto" : "smooth" });
    };
    step = function (dir) { show(cur + dir, true); return [data[cur].full, data[cur].alt]; };
    d.getElementById("h-prev").addEventListener("click", function () { show(cur - 1, true); });
    d.getElementById("h-next").addEventListener("click", function () { show(cur + 1, true); });
    swipe(stage.querySelector(".stage-art"), function (n) { show(cur + n, true); });
    tiles.forEach(function (t, i) {
      t.setAttribute("role", "button"); t.setAttribute("aria-pressed", i === cur ? "true" : "false");
      t.addEventListener("click", function (e) { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); show(i, false); });
      t.addEventListener("keydown", function (e) {
        var n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -1;
        if (n < 0 || n >= tiles.length) return;
        e.preventDefault(); tiles[n].focus(); show(n, true);
      });
    });
  }

  // Full-art viewer: "View full art" or a click on the art; on the home page the arrows and swipes browse the Hunters
  var lb = null, pic, last;
  var go = function (n) { if (!step) return; var r = step(n); pic.src = r[0]; pic.alt = r[1]; };
  var close = function () { lb.hidden = true; pic.removeAttribute("src"); root.classList.remove("lb-open"); if (last) last.focus({ preventScroll: true }); };
  var open = function (art, from) {
    if (!lb) {
      lb = d.createElement("div"); lb.className = "lb"; lb.hidden = true;
      lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true"); lb.setAttribute("aria-label", "Full-size art");
      lb.innerHTML = '<img alt=""><button class="lb-x" type="button" aria-label="Close">&times;</button>' +
        (step ? '<button class="arrow lb-prev" type="button" aria-label="Previous Hunter"><span class="cap">&larr;</span></button><button class="arrow lb-next" type="button" aria-label="Next Hunter"><span class="cap">&rarr;</span></button>' : "");
      pic = lb.querySelector("img"); d.body.appendChild(lb);
      lb.addEventListener("click", function (e) {
        var a = e.target.closest(".arrow");
        if (a) return go(a.classList.contains("lb-next") ? 1 : -1);
        if (!lb._swiped || Date.now() - lb._swiped > 500) close();
      });
      swipe(lb, go);
    }
    last = from; pic.src = art.getAttribute("data-full"); pic.alt = art.alt;
    lb.hidden = false; root.classList.add("lb-open");
    lb.querySelector(".lb-x").focus({ preventScroll: true });
  };
  d.addEventListener("click", function (e) {
    var b = e.target.closest(".expand"), art = b ? b.parentNode.querySelector("img[data-zoom]") : e.target.closest("img[data-zoom]");
    if (!art) return;
    var box = art.closest(".stage-art");
    if (box && box._swiped && Date.now() - box._swiped < 500) return;
    open(art, b || art);
  });

  // Keys: the viewer first; otherwise, on a Hunter page, the arrows step through the roster and Esc goes back to the list
  d.addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ""))) return;
    if (lb && !lb.hidden) {
      if (e.key === "Escape") close();
      else if (step && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); go(e.key === "ArrowRight" ? 1 : -1); }
      return;
    }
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
  }

  // The rare egg hops when pressed
  d.addEventListener("pointerdown", function (e) {
    var egg = e.target.closest && e.target.closest(".rare-egg");
    if (!egg) return;
    egg.classList.remove("pop"); void egg.getBoundingClientRect(); egg.classList.add("pop");
  });
  d.addEventListener("animationend", function (e) { if (e.animationName === "egg-pop") e.target.classList.remove("pop"); });

  // Bubblisk in the FAQ: tap his bubble, it pops into droplets, and he blows a new one
  var bub = d.getElementById("bub");
  if (bub) {
    var btn = bub.querySelector(".bub"), burst = bub.querySelector(".bub-burst"), busy = false;
    btn.addEventListener("click", function () {
      if (busy) return; busy = true;
      var r = bub.offsetWidth * 0.129, px = function (n) { return n.toFixed(1) + "px"; };
      var out = '<span class="ring" style="width:' + px(r * 1.6) + ";height:" + px(r * 1.6) + ";margin:" + px(-r * 0.8) + " 0 0 " + px(-r * 0.8) + '"></span>';
      for (var i = 0; i < 12; i++) {
        var a = (i / 12) * Math.PI * 2 + Math.random() * 0.4, far = r * (1.1 + Math.random() * 0.9), size = Math.max(4, r * (0.12 + Math.random() * 0.14));
        out += '<i style="--s:' + px(size) + ";--dx:" + px(Math.cos(a) * far) + ";--dy:" + px(Math.sin(a) * far + r * 0.4) + ";animation-delay:" + Math.round(Math.random() * 60) + 'ms"></i>';
      }
      burst.innerHTML = out; setTimeout(function () { burst.innerHTML = ""; }, 900);
      bub.classList.remove("grow"); bub.classList.add("pop");
      setTimeout(function () { bub.classList.remove("pop"); bub.classList.add("grow"); }, 1500);
      setTimeout(function () { bub.classList.remove("grow"); busy = false; }, 2600);
    });
  }

  // Boki wall: the revealed Boki plus a few still hidden, from the same data file the live site and the Bokidex use
  var wall = d.getElementById("wall");
  if (wall) fetch("/assets/boki.json").then(function (r) { return r.json(); }).then(function (data) {
    var n = innerWidth >= 1000 ? 18 : 12, hid = innerWidth >= 1000 ? 4 : 3, out = [];
    var rev = (data.revealed || []).slice(0, n - hid), sil = (data.hidden || []).slice(0, hid);
    rev.forEach(function (b) {
      out.push('<figure class="bk"><img src="/assets/img/boki-front/' + b.id + '-480.webp?v=' + (b.v || 1) + '" width="480" height="480" alt="' + b.name + '" loading="lazy" decoding="async"><figcaption>' + b.name + "</figcaption></figure>");
    });
    sil.forEach(function (b) {
      out.push('<figure class="bk sil"><img src="/assets/img/boki-sil/' + b.sil + '-240.webp" width="240" height="240" alt="" loading="lazy" decoding="async"></figure>');
    });
    // hidden ones are mixed in, not stacked at the end
    var mix = [], step = Math.floor(rev.length / (sil.length + 1)) || 1, s = 0;
    for (var i = 0; i < rev.length; i++) { mix.push(out[i]); if ((i + 1) % step === 0 && s < sil.length) { mix.push(out[rev.length + s]); s++; } }
    while (s < sil.length) { mix.push(out[rev.length + s]); s++; }
    wall.innerHTML = mix.join("");
  }).catch(function () { wall.hidden = true; });
})();
