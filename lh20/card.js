(function () {
  "use strict";

  var wall = document.getElementById("wall");
  if (!wall || window.BCARD) return;

  var root = document.documentElement;
  var body = document.body;
  var warm = null;
  var large = null;
  var ahead = null;
  var aheadTimer = 0;
  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var mouse = window.matchMedia("(hover: hover) and (pointer: fine)"); // the light and the tilt belong to a mouse only
  var stateKey = "__bcdPrintV2";

  var data = null;
  var request = null;
  var active = null;
  var queued = null;
  var ticket = 0;
  var serial = 0;
  var visited = new Set();
  var remembered = new Map();

  var colors = {
    normal: "#a9b0bd",
    fire: "#ff8456",
    water: "#5ca3ff",
    grass: "#6cd07c",
    spore: "#d08ec3",
    electric: "#ffd84a",
    ice: "#86e0f2",
    rock: "#c0ad85",
    psychic: "#ff7fc4",
    flying: "#9db4ff",
    dragon: "#8d83ff",
    ghost: "#bcebdf",
    dark: "#9a9aff",
    poison: "#c779f2",
    bug: "#b4d23a",
    steel: "#a5bccb",
    fairy: "#ffa8d3",
    crystal: "#55e0cf",
    sound: "#ff8d96"
  };

  /*
   * Deep ink, middle distance, sky light, moon, engraving.
   * The first element determines the landscape.
   */

  var palettes = {
    ice:      ["#151d50", "#28658c", "#86d7de", "#d2f7ef", "ice"],
    fire:     ["#360f2d", "#923344", "#ee7950", "#ffe0a6", "fire"],
    water:    ["#131d54", "#236b99", "#55bac7", "#c2f4ef", "water"],
    grass:    ["#102e37", "#236451", "#72aa73", "#d9ebad", "grass"],
    spore:    ["#2d193e", "#71416f", "#bf7f9f", "#f6d0df", "spore"],
    electric: ["#292043", "#6e4951", "#c79148", "#fff2be", "electric"],
    rock:     ["#22233d", "#52536a", "#a27d71", "#f0d6bb", "rock"],
    psychic:  ["#2b164b", "#753a80", "#cf6a9f", "#fbd7e7", "psychic"],
    flying:   ["#182550", "#4569a0", "#8aaacf", "#dce8fc", "flying"],
    dragon:   ["#241745", "#54408c", "#9289de", "#e3dcff", "dragon"],
    ghost:    ["#151b3c", "#315775", "#80bbb7", "#d6f4dd", "ghost"],
    dark:     ["#130e2e", "#362653", "#6c6299", "#d4caef", "dark"],
    poison:   ["#2b133f", "#62317e", "#b268ba", "#f1ceef", "poison"],
    bug:      ["#172d32", "#465d40", "#98a94d", "#edf2b5", "bug"],
    steel:    ["#19243a", "#435978", "#91a7b7", "#dbe6eb", "steel"],
    fairy:    ["#391f49", "#814568", "#d98aa8", "#ffe2e5", "fairy"],
    crystal:  ["#102c46", "#296b81", "#60c6bb", "#d1fff1", "crystal"],
    sound:    ["#2c153e", "#773955", "#d46c78", "#ffe1dc", "sound"],
    normal:   ["#211b40", "#4e4977", "#8e89ad", "#e5ddeb", "normal"]
  };

  var individual = {
    pinguin:    ["#101d50", "#215a83", "#79c7d7", "#d5f9eb", "ice"],
    pyrraven:   ["#330f2c", "#8a293c", "#dc603b", "#ffdaa0", "fire"],
    dribbara:   ["#102747", "#176b86", "#5fc3b9", "#d8f5d5", "pond"],
    selenwhale: ["#171742", "#35467c", "#778dcb", "#e3e5ff", "lunar"],
    cairnback:  ["#102b31", "#205b57", "#50a58a", "#c2e8c0", "rock"],
    hivara:     ["#351629", "#814322", "#d98931", "#ffe098", "bug"]
  };

  var glyphs = {
    normal: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8",
    fire: "M13 2c2 7-5 7-3 12-3-1-3-4-3-5-8 12 10 18 13 7 1-5-3-8-3-8 0 3-1 4-2 4 1-4 0-7-2-10Z",
    water: "M12 2C9 7 4 11 4 15a8 8 0 0 0 16 0c0-4-5-8-8-13ZM8 15q0 3 3 4",
    grass: "M21 3C8 3 3 8 5 17c9 4 16-2 16-14ZM3 21 15 9M9 15v-5M12 12h5",
    spore: "M2 13c0-13 20-13 20 0ZM9 13l-2 8h10l-2-8M8 8h.1M15 7h.1M13 10h.1",
    electric: "M14 2 4 14h7l-1 8 10-13h-7Z",
    ice: "M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-2-1-4M18 19l-1-4 4-2M3 13l4 2-1 4M18 5l-1 4 4 2",
    rock: "M3 9 10 3l9 2 3 9-7 7H6L2 15ZM3 9l8 3 8-7M11 12l4 9M11 12l-5 9",
    psychic: "M2 12Q12-3 22 12 12 27 2 12ZM12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8",
    flying: "M3 20C4 7 9 3 22 3c-3 7-7 8-12 10 3 0 5 0 7-1-3 5-8 7-14 8ZM3 20 15 8",
    dragon: "M3 19 6 8l5 2 5-8 1 6 5 3-5 2-2 7-5-3-7 2ZM11 10l-2 5 6 5M16 8l-3 4",
    ghost: "M4 21V10Q4 2 12 2t8 8v11l-4-3-4 3-4-3ZM9 10v2M15 10v2",
    dark: "M19 17A9 9 0 0 1 9 3a9 9 0 1 0 10 14ZM17 3v7M13.5 6.5h7",
    poison: "M6 15C0 9 5 3 12 3s12 6 6 12v4H6ZM9 19v2M15 19v2M8 10l2 2M16 10l-2 2M12 14v1",
    bug: "M12 5v16M7 8c-6 3-4 12 5 13 9-1 11-10 5-13ZM7 8q5-6 10 0M9 5 6 2M15 5l3-3M4 11 1 9M20 11l3-2M4 16l-3 2M20 16l3 2",
    steel: "M12 2 21 7v10l-9 5-9-5V7ZM12 7l5 3v4l-5 3-5-3v-4Z",
    fairy: "M12 3c0 8-9 2-9 8 0 3 4 3 6 3-4 6 2 8 3 3 1 5 7 3 3-3 2 0 6 0 6-3 0-6-9 0-9-8ZM12 9v6",
    crystal: "M12 2 20 8l-2 9-6 5-6-5-2-9ZM4 8h16M12 2 9 8l3 14 3-14Z",
    sound: "M3 10v4M7 6v12M12 2v20M17 7v10M21 10v4"
  };

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[c];
    });
  }

  function own(obj, key) {
    return !!obj && Object.prototype.hasOwnProperty.call(obj, key);
  }

  function clamp(value, lo, hi) {
    return Math.max(lo, Math.min(hi, value));
  }

  function px(value) {
    return value + "px";
  }

  function translate(x, y) {
    return "translate3d(" + px(x) + "," + px(y) + ",0)";
  }

  function node(markup) {
    var box = document.createElement("div");
    box.innerHTML = markup.trim();
    return box.firstElementChild;
  }

  function svg(view, contents, extra) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
      view + '" aria-hidden="true" focusable="false" ' +
      (extra || "") + ">" + contents + "</svg>";
  }

  function path(d, color, opacity) {
    return '<path d="' + d + '" fill="' + color + '"' +
      (opacity == null ? "" : ' opacity="' + opacity + '"') + "/>";
  }

  function line(d, color, width, opacity) {
    return '<path d="' + d + '" fill="none" stroke="' +
      (color || "currentColor") + '" stroke-width="' + (width || 1) +
      '" stroke-linecap="round" stroke-linejoin="round"' +
      (opacity == null ? "" : ' opacity="' + opacity + '"') + "/>";
  }

  function stroke(d, width) {
    return line(d, "currentColor", width || 1.6);
  }

  function circle(x, y, r, color, opacity) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r +
      '" fill="' + color + '" opacity="' +
      (opacity == null ? 1 : opacity) + '"/>';
  }

  function ring(x, y, r, color, width, opacity) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r +
      '" fill="none" stroke="' + color + '" stroke-width="' + width +
      '" opacity="' + opacity + '"/>';
  }

  function group(x, y, contents, extra) {
    return '<g transform="translate(' + x + " " + y + ")" +
      (extra ? " " + extra : "") + '">' + contents + "</g>";
  }

  function star(x, y, r) {
    return group(x, y,
      path("M0-10Q1-1 7 0 1 1 0 10-1 1-7 0-1-1 0-10Z", "currentColor"),
      "scale(" + r / 10 + ")");
  }

  function seeded(seed) {
    var n = seed | 0;
    return function () {
      n = (Math.imul(n, 1664525) + 1013904223) | 0;
      return (n >>> 0) / 4294967296;
    };
  }

  function palette(id, card) {
    var type = card.types && card.types[0];
    if (own(individual, id)) return individual[id];
    return own(palettes, type) ? palettes[type] : palettes.normal;
  }

  function src(id, size, version) {
    return "/assets/img/boki-front/" + encodeURIComponent(id) +
      "-" + size + ".webp?v=" + encodeURIComponent(version || "");
  }

  function getData() {
    if (data) return Promise.resolve(data);
    if (request) return request;

    request = fetch("/assets/boki-cards.json", {
      credentials: "same-origin"
    }).then(function (response) {
      if (!response.ok) throw new Error("Boki data unavailable");
      return response.json();
    }).then(function (result) {
      if (!result || typeof result !== "object" || Array.isArray(result)) {
        throw new Error("Invalid Boki data");
      }
      data = result;
      return data;
    }).catch(function (error) {
      request = null;
      throw error;
    });

    return request;
  }

  function publicCard(card) {
    return !!card &&
      !card.classList.contains("sil") &&
      !card.hidden &&
      card.getAttribute("aria-hidden") !== "true";
  }

  function findCard(id) {
    var cards = wall.querySelectorAll(".bk[data-id]");
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].dataset.id === id) return cards[i];
    }
    return null;
  }

  function available() {
    var result = [];
    wall.querySelectorAll(".bk[data-id]").forEach(function (card) {
      var id = card.dataset.id;
      if (publicCard(card) && own(data, id) && result.indexOf(id) < 0) {
        result.push(id);
      }
    });
    return result;
  }

  /* A card laid out while the finger was still down. */
  function takeAhead(id, dealt) {
    var found = ahead && ahead.id === id && ahead.dealt === dealt ? ahead.pack : null;
    clearTimeout(aheadTimer);
    ahead = null;
    return found;
  }

  function markCard(card) {
    if (!card) return;

    var id = card.dataset.id;
    var existing = card.querySelector(".bcd-mark");

    if (!publicCard(card) || !visited.has(id) || !own(data, id)) {
      if (existing) existing.remove();
      return;
    }

    var host = card.querySelector(".bk-c") || card;
    if (existing && existing.parentNode === host) return;
    if (existing) existing.remove();

    var mark = document.createElement("span");
    var type = data[id].types && data[id].types[0];
    mark.className = "bcd-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.style.setProperty("--bcd-mark-color",
      own(colors, type) ? colors[type] : colors.normal);
    host.appendChild(mark);
  }

  function markVisited(id) {
    visited.add(id);
    markCard(findCard(id));
  }

  function refreshMarks() {
    if (!visited.size) return;
    wall.querySelectorAll(".bk[data-id]").forEach(markCard);
  }

  /*
   * The dark shape, his soft shadow and the line of light are each painted once on a small canvas.
   * Nothing in the card needs a filter, a blend or a moving mask while it flies.
   */
  function stamp(pack, url, p, hint) {
    var picture = new Image();

    function tint(fill) {
      var sheet = document.createElement("canvas");
      var c = sheet.getContext("2d");
      sheet.width = sheet.height = 480;
      c.drawImage(picture, 0, 0, 480, 480);
      c.globalCompositeOperation = "source-in";
      c.fillStyle = typeof fill === "string" ? fill : fill(c);
      c.fillRect(0, 0, 480, 480);
      return sheet;
    }

    function draw() {
      var ink = pack.querySelector(".bcd-ink").getContext("2d");
      var cast = pack.querySelector(".bcd-cast").getContext("2d");
      var band = pack.querySelector(".bcd-band").getContext("2d");
      var night = tint(function (c) {
        var g = c.createLinearGradient(0, 40, 0, 460);
        g.addColorStop(0, "#1b1638");
        g.addColorStop(.55, "#0f0c26");
        g.addColorStop(1, "#090817");
        return g;
      });
      var moon = tint(p[3]);

      /* A moonlit edge on the upper left, then the night, then the faintest hint of who it is. */
      ink.shadowColor = p[3];
      ink.shadowBlur = 16;
      ink.globalAlpha = .8;
      ink.drawImage(moon, -3, -3.5);
      ink.shadowBlur = 0;
      ink.shadowColor = "transparent";
      ink.globalAlpha = .95;
      ink.drawImage(moon, -2, -3);
      ink.globalAlpha = 1;
      ink.drawImage(night, 0, 0);
      /* Dark Boki get a stronger hint than pale ones, so every face is found equally late. */
      ink.globalCompositeOperation = "lighter";
      ink.globalAlpha = hint || .13;
      ink.drawImage(picture, 0, 0, 480, 480);

      cast.shadowColor = "#07071c80";
      cast.shadowBlur = 5;
      cast.shadowOffsetX = 600;
      cast.shadowOffsetY = 3;
      cast.drawImage(night, -600, 0, 240, 240);

      /* A thin line of moonlight in a wide, faint glow, gone before both ends. */
      function light(height, strength) {
        var g = band.createRadialGradient(0, 0, 0, 0, 0, 240);
        g.addColorStop(0, "#fffaf0");
        g.addColorStop(.35, p[3] + "b0");
        g.addColorStop(.7, p[3] + "30");
        g.addColorStop(1, p[3] + "00");
        band.setTransform(1, 0, 0, height / 240, 240, 55);
        band.globalAlpha = strength;
        band.fillStyle = g;
        band.fillRect(-240, -240, 480, 480);
      }
      light(54, .34);
      light(16, .5);
      light(4, 1);
    }

    picture.src = url;
    if (picture.complete && picture.naturalWidth) draw();
    else picture.onload = draw;
  }

  /*
   * The big picture replaces the wall's picture only while nothing moves: just before the colour is printed,
   * or after it. It is always decoded first.
   */
  function sharpen(s, pack, id, card) {
    var large = new Image();
    var ready = false;

    large.src = src(id, 960, card.v);

    pack.bcdSharp = function () {
      if (!ready || !pack.isConnected || s.closing || pack !== s.pack) return;
      pack.bcdSharp = null;
      pack.querySelector(".bcd-art").src = large.src;
    };

    function arrived() {
      ready = true;
      if (pack.bcdStill && pack.bcdSharp) pack.bcdSharp();
    }

    if (large.decode) large.decode().then(arrived).catch(function () {});
    else large.onload = arrived;
  }

  /* Celestial engraving. The gold dial has a second ring of facets. */

  function engravedDial(legend) {
    var ink = "currentColor";
    var result =
      ring(180, 180, 125, ink, .85, .85) +
      ring(180, 180, 135, ink, .65, .6) +
      ring(180, 180, 145, ink, .8, .49) +
      '<circle cx="180" cy="180" r="157" fill="none" stroke="currentColor"' +
      ' stroke-width=".7" opacity=".52" stroke-dasharray="1 5"/>';

    var fine = "";
    var medium = "";
    var bold = "";
    var facets = "";

    for (var i = 0; i < 72; i++) {
      var a = i * Math.PI / 36;
      var length = i % 6 === 0 ? 28 : (i % 3 === 0 ? 16 : 6);
      var x1 = (180 + 130 * Math.sin(a)).toFixed(2);
      var y1 = (180 - 130 * Math.cos(a)).toFixed(2);
      var x2 = (180 + (130 + length) * Math.sin(a)).toFixed(2);
      var y2 = (180 - (130 + length) * Math.cos(a)).toFixed(2);
      var piece = "M" + x1 + " " + y1 + "L" + x2 + " " + y2;

      if (i % 6 === 0) {
        bold += piece;
        facets += '<g transform="rotate(' + i * 5 + ' 180 180)">' +
          path("M180 14l3 7-3 7-3-7Z", ink, .93) +
          (legend ?
            path("M180 32l4 6-4 6-4-6Z", ink, .9) +
            line("M162 34Q180 7 198 34", ink, .8, .72) : "") +
          "</g>";
      } else if (i % 3 === 0) {
        medium += piece;
        facets += circle(
          (180 + 151 * Math.sin(a)).toFixed(2),
          (180 - 151 * Math.cos(a)).toFixed(2),
          1.5, ink, .9
        );
      } else {
        fine += piece;
      }
    }

    result += line(fine, ink, .6, .62) +
      line(medium, ink, .85, .78) +
      line(bold, ink, 1.2, .87) + facets;

    if (legend) {
      result += ring(180, 180, 164, ink, .85, .68);
      result += ring(180, 180, 119, ink, 1.2, .88);
      for (var j = 0; j < 24; j++) {
        result += '<g transform="rotate(' + j * 15 + ' 180 180)">' +
          line("M164 55 180 46 196 55", ink, .8, .78) +
          path("M180 10l2 4-2 4-2-4Z", ink, .85) +
          "</g>";
      }
    }

    return svg("0 0 360 360", result);
  }

  var silverDial = engravedDial(false);
  var goldDial = engravedDial(true);

  function starField(num) {
    var random = seeded(num * 217 + 93);
    var result = "";

    for (var i = 0; i < 60; i++) {
      result += circle(
        (12 + random() * 336).toFixed(1),
        (9 + random() * 315).toFixed(1),
        (.3 + random() * .85).toFixed(1),
        "currentColor",
        (.17 + random() * .53).toFixed(2)
      );
    }

    result += '<g opacity=".87">' +
      star(38, 74, 5) + star(318, 117, 5.5) +
      star(67, 164, 3.6) + star(285, 44, 3) +
      "</g>";

    return svg("0 0 360 540", result, 'preserveAspectRatio="none"');
  }

  /*
   * Two separate cut-paper landscapes.
   * They register against the same moon and the same foreground plinth,
   * but have different contours, ornaments and points of focus.
   */

  function landscape(p, num) {
    var deep = p[0];
    var mid = p[1];
    var light = p[2];
    var moon = p[3];
    var theme = p[4];
    var dark = "#0e112b";
    var far = "";
    var near = "";
    var random = seeded(num * 133 + 71);
    var i, j, x, y, h, a, d, shape;

    function rand(lo, hi) {
      return Math.round(lo + random() * (hi - lo));
    }

    function ridge(base, amplitude, step) {
      var points = "M-15 410V" + base;
      for (var k = -15; k <= 390; k += step) {
        points += "L" + k + " " + rand(base - amplitude, base);
      }
      return points + "V410Z";
    }

    function ripples(top, count, color) {
      var result = "";
      for (var k = 0; k < count; k++) {
        result += line(
          "M" + rand(-5, 356) + " " + rand(top, top + 64) +
          "l" + rand(8, 50) + " -1",
          color, (.4 + random()).toFixed(1), .43
        );
      }
      return result;
    }

    function pine(x0, y0, height, color) {
      return group(x0, y0,
        path("M0 0L-6 14-3 13-10 25-6 24-14 36-3 34-3 42H3V34L14 36 6 24 10 25 3 13 6 14Z", color),
        "scale(" + height / 42 + ")");
    }

    function shard(x0, y0, width, height, angle, crystal) {
      var result =
        path("M-18 0-13-76 0-100 16-71 19 0Z", mid, .97) +
        path("M-18 0-13-76 0-100-1-62Z", moon, .82) +
        path("M-1-62 0-100 16-71 19 0Z", light, .83) +
        path("M-18 0-1-62 19 0Z", deep, .85) +
        line("M-13-76-1-62 16-71M-1-62 0 0", moon, .8, .68);

      if (crystal) {
        result += line("M-12-58-6-72M7-60 9-40", moon, 1.5, .85);
      }

      return group(x0, y0, result,
        "rotate(" + angle + ") scale(" + width / 37 + " " + height / 100 + ")");
    }

    function hex(x0, y0, radius, opacity) {
      var points = "";
      for (var k = 0; k < 6; k++) {
        var angle = Math.PI / 3 * k + Math.PI / 6;
        points += (k ? "L" : "M") +
          (x0 + radius * Math.cos(angle)).toFixed(1) + " " +
          (y0 + radius * Math.sin(angle)).toFixed(1);
      }

      return '<path d="' + points + 'Z" fill="' + deep +
        '" fill-opacity=".34" stroke="' + moon +
        '" stroke-width="1.1" opacity="' + opacity + '"/>';
    }

    function clouds(y0, color, opacity) {
      return group(0, y0, path(
        "M-14 67Q-8 17 30 37 35 0 68 22 86-3 111 25" +
        "Q146 6 169 44 197 15 221 30 245-12 278 18" +
        "Q310-5 315 28 353 5 377 33V146H-14Z",
        color, opacity
      ));
    }

    function wave(y0, color, highlight, flip) {
      var bodyShape =
        path(
          "M-20 31Q19-11 58 9 79 19 75 38 64 24 47 32" +
          "Q36 50 85 51 116 47 146 22 178 4 207 21" +
          "Q230 37 267 24 316-10 355 3 378 10 390 32V180H-20Z",
          color
        ) +
        path(
          "M-17 32Q20-8 58 9 79 19 75 38 63 21 47 32" +
          "Q60 14 41 13 18 13-17 32Z" +
          "M115 42Q181-3 208 22 177 11 155 27Z",
          highlight, .76
        ) +
        line("M-8 49Q26 30 39 42T94 61Q143 52 160 39M234 41Q276 46 310 22T377 20",
          highlight, 1.5, .58);

      return group(flip ? 360 : 0, y0, bodyShape, flip ? "scale(-1 1)" : "");
    }

    function leaf(x0, y0, angle, scale, color) {
      return group(x0, y0,
        path("M0 0C-41-33-23-93 1-135 30-89 32-44 0 0Z", color) +
        path("M0 0Q10-74 1-135 27-74 0 0Z", light, .51) +
        line("M0-4Q-4-66 1-127M0-32-13-54M0-57 12-82M-1-78-10-96",
          moon, 1.1, .45),
        "rotate(" + angle + ") scale(" + scale + ")");
    }

    function mushroom(x0, y0, scale) {
      return group(x0, y0,
        path("M-9 0Q-3-35-10-74H12Q4-31 14 0Z", light, .88) +
        path("M-6 0Q2-34-2-70H7Q3-34 10 0Z", deep, .54) +
        path("M-42-66Q-36-106-5-110 30-113 44-70 24-55 0-60-22-54-42-66Z", mid) +
        path("M-42-66Q-36-106-5-110 20-108 33-87-4-100-42-66Z", light, .77) +
        path("M-42-66Q0-79 44-70 26-57 0-60-25-55-42-66Z", moon, .61) +
        circle(-13, -91, 5.5, moon, .88) +
        circle(13, -82, 4, moon, .86) +
        circle(24, -76, 2.2, moon, .88) +
        circle(-25, -78, 3, moon, .82),
        "scale(" + scale + ")");
    }

    function gear(x0, y0, radius, angle) {
      var teeth = "";
      for (var k = 0; k < 12; k++) {
        teeth += '<g transform="rotate(' + k * 30 + ')">' +
          path("M-6-46-5-56H5L6-46Z", mid) +
          line("M-5-55H5", moon, 1, .74) +
          "</g>";
      }
      return group(x0, y0,
        teeth + circle(0, 0, 47, mid) +
        ring(0, 0, 44, light, 1.5, .9) +
        circle(0, 0, 32, deep) +
        line("M-33 0H33M0-33V33M-23-23 23 23M-23 23 23-23", mid, 7) +
        circle(0, 0, 12, light) +
        circle(0, 0, 6, deep),
        "rotate(" + angle + ") scale(" + radius / 56 + ")");
    }

    function lantern(x0, y0, scale) {
      return group(x0, y0,
        line("M0 0V-65", moon, 1, .66) +
        path("M-9 3-13 10-9 29 0 34 9 29 13 10 9 3Z", light) +
        path("M-4 4-7 10-4 28 0 31 5 28 7 10 4 4Z", moon) +
        path("M-13 3-7-3H7L13 3ZM-8 29H8L4 35H-4Z", deep) +
        line("M0 35V45", moon, 1, .8),
        "scale(" + scale + ")");
    }

    function flower(x0, y0, scale) {
      return group(x0, y0,
        line("M0 0Q-4-15 0-27", light, 1.8, .89) +
        path("M0-12Q-14-13-12-21-2-21 0-12ZM-1-7Q9-15 12-10 8-4-1-7Z", mid) +
        path("M0-24Q-13-22-10-31-6-35-3-30Q-3-42 4-38 9-35 5-30Q15-35 13-26 8-21 0-24Z", moon, .86) +
        circle(1, -28, 3, light),
        "scale(" + scale + ")");
    }

    if (theme === "ice") {
      far += path(
        "M-10 75Q61 137 119 60T235 63Q293 97 372 27" +
        "L372 85Q301 155 229 102T118 104Q57 161-10 106Z",
        light, .38
      );
      far += path(
        "M-10 96Q59 145 115 92T225 87Q299 135 372 53" +
        "L372 77Q294 159 223 104T111 112Q57 162-10 107Z",
        moon, .42
      );

      far += path(
        "M-10 212 24 184 46 201 86 146 117 188 133 167 175 215" +
        " 215 176 236 201 283 142 321 188 344 169 373 202V410H-10Z",
        mid, .88
      );

      far += path(
        "M43 205 86 146 117 188 103 178 96 187 85 165 76 181 69 176Z" +
        "M246 191 283 142 321 188 297 170 289 176 281 162 273 175 264 171Z",
        moon, .86
      );

      for (i = 0; i < 16; i++) {
        x = i < 8 ? i * 11 - 6 : 282 + (i - 8) * 12;
        far += pine(x, rand(199, 248), rand(38, 79), deep);
      }

      near += path(
        "M-10 266Q56 247 111 277T228 264Q307 237 375 269V410H-10Z",
        light, .91
      );
      near += path(
        "M-10 284Q70 255 134 285T269 273Q330 258 375 286V410H-10Z",
        moon, .78
      );

      for (i = 0; i < 10; i++) {
        x = i < 5 ? rand(4, 78) : rand(283, 359);
        near += shard(x, rand(282, 330), rand(17, 37), rand(48, 119),
          i < 5 ? rand(-28, 13) : rand(-13, 28), false);
      }

      near += path("M-10 318 55 283 105 310 159 295 222 318 276 297 372 306V410H-10Z", mid);
      near += ripples(279, 18, moon);

      for (i = 0; i < 25; i++) {
        far += circle(rand(0, 360), rand(47, 237), (.5 + random() * 1.4).toFixed(1), moon, .72);
      }

    } else if (theme === "fire") {
      far += path(
        "M-10 249 19 212 48 200 76 138 83 142 92 135 110 143" +
        " 148 227 183 208 213 244 247 197 278 122 296 127 310 121" +
        " 352 212 373 229V410H-10Z",
        mid
      );

      far += path(
        "M52 199 76 138 83 142 92 135 110 143 128 184" +
        " 104 158 98 177 88 151 78 161 70 151Z" +
        "M248 199 278 122 296 127 310 121 340 188" +
        " 312 151 303 161 296 139 286 148 278 137Z",
        light
      );

      far += line("M88 145 82 167 91 180 76 204 81 223M296 134 290 152 302 172 294 196 301 214", moon, 2, .92);
      far += path(
        "M59 133Q42 115 57 100 42 78 69 72 94 62 101 87" +
        " 125 96 110 112 118 136 94 135Z" +
        "M276 118Q250 109 260 90 243 76 265 65 284 52 300 68" +
        " 327 60 330 79 348 104 309 116Z",
        deep, .8
      );

      near += path(
        "M-10 187 19 202 34 246 64 218 94 271 130 277 175 310" +
        " 237 276 279 245 303 204 321 217 343 177 372 165V410H-10Z",
        deep
      );

      near += path(
        "M-10 227 19 247 43 283 84 301 133 317 202 313 252 299" +
        " 304 262 335 220 372 205V410H-10Z", dark, .86
      );

      for (i = 0; i < 12; i++) {
        x = i < 6 ? rand(9, 81) : rand(279, 355);
        y = rand(208, 283);
        near += group(x, y,
          path("M0 29C-10 13 9 12 4 0 18 12 7 22 10 28Z", light, .86) +
          path("M3 28Q-2 20 8 13L7 28Z", moon, .78)
        );
      }

      near += line("M0 300l42 9 37-10 20 11 34-6 38 14M360 292l-52 13-24-8-22 15-30 2M65 311l-12 14 16 9M292 307l14 26", light, 2.2, .9);

      for (i = 0; i < 30; i++) {
        far += line("M" + rand(0, 360) + " " + rand(80, 256) + "l3-7",
          i % 2 ? moon : light, 1.5, .8);
      }

    } else if (theme === "water" || theme === "pond" || theme === "lunar") {
      if (theme === "lunar") {
        far += clouds(119, light, .51);
        far += clouds(163, mid, .84);
        far += line("M0 168Q44 138 83 162T161 177M220 164Q272 134 306 155T370 137",
          moon, 1.4, .69);
        far += ring(53, 98, 23, moon, 1, .74) +
          circle(60, 92, 20, mid, .9);
      } else {
        far += path(
          "M-10 182Q43 148 78 196T146 219Q183 192 216 210" +
          "T280 194Q323 160 374 176V410H-10Z",
          mid, .72
        );
        far += path(
          "M-10 202Q43 187 71 225T136 237Q192 220 233 241" +
          " 290 201 374 202V410H-10Z", deep, .83
        );
      }

      if (theme === "pond") {
        near += path("M-10 246Q57 237 125 254T217 246Q294 235 374 246V410H-10Z", mid);
        near += path("M-10 276Q72 262 147 275T272 270Q316 261 374 267V410H-10Z", light, .58);
        near += ripples(249, 39, moon);

        for (i = 0; i < 12; i++) {
          x = i < 6 ? rand(-5, 91) : rand(269, 365);
          y = rand(255, 314);
          shape =
            path("M-23 0Q-20-8 0-8 15-8 23-2L1 0 22 3Q12 9-5 7T-23 0Z", deep) +
            line("M-18-3Q-6-8 14-5", light, 1.2, .85);
          if (i % 3 === 0) {
            shape += path("M0-3Q-12-4-12-14L-3-9Q-4-15 0-20 6-15 4-8L13-13Q12-4 0-3Z", moon);
          }
          near += group(x, y, shape);
        }

        for (i = 0; i < 25; i++) {
          far += line("M" + rand(0, 360) + " " + rand(65, 228) + "l-3 10", moon, .9, .45);
        }
      } else {
        far += wave(187, mid, light, false);
        near += wave(223, deep, light, true);
        near += wave(257, mid, moon, false);
        near += wave(293, deep, light, true);
        near += ripples(267, 19, moon);
      }

    } else if (theme === "grass") {
      far += path("M-10 209Q71 128 155 211T375 173V410H-10Z", mid, .8);
      far += path("M-10 245Q77 193 157 239T375 213V410H-10Z", deep, .88);

      for (i = 0; i < 14; i++) {
        x = i < 7 ? rand(5, 92) : rand(271, 358);
        a = i < 7 ? rand(-39, 29) : rand(-29, 39);
        far += leaf(x, rand(253, 299), a, (.65 + random() * .63).toFixed(2),
          i % 2 ? mid : deep);
      }

      near += path("M-10 287Q64 231 161 285T375 254V410H-10Z", mid);
      for (i = 0; i < 15; i++) {
        x = i < 8 ? rand(-5, 103) : rand(261, 368);
        near += leaf(x, rand(298, 353), rand(-49, 49),
          (.42 + random() * .47).toFixed(2), deep);
      }

      for (i = 0; i < 14; i++) {
        near += flower(rand(0, 360), rand(299, 334), (.5 + random() * .6).toFixed(2));
      }

    } else if (theme === "spore") {
      far += path(ridge(235, 46, 19), mid, .85);
      far += path(ridge(267, 35, 13), deep);

      far += mushroom(38, 258, 1.29);
      far += mushroom(88, 259, .76);
      far += mushroom(325, 258, 1.45);
      far += mushroom(269, 261, .63);

      near += path("M-10 282Q40 248 113 279T239 276Q319 248 375 279V410H-10Z", mid);
      near += mushroom(61, 317, 1.06);
      near += mushroom(12, 331, .64);
      near += mushroom(286, 310, .91);
      near += mushroom(344, 328, .63);

      for (i = 0; i < 35; i++) {
        far += circle(rand(0, 360), rand(80, 258), rand(1, 3), moon, .52);
      }

    } else if (theme === "electric") {
      far += clouds(50, deep, .92);
      far += clouds(94, mid, .92);
      far += path(
        "M-5 111Q31 120 61 97 86 94 107 117 129 103 149 124" +
        " 207 100 246 118 276 96 305 113 337 95 375 105V153" +
        "Q314 138 271 161T189 144Q115 175 62 145T-5 156Z", deep, .9
      );

      var bolt =
        "M78 106 54 164 76 157 34 247 92 147 69 154 96 106Z" +
        "M293 95 274 149 297 141 277 218 321 126 296 135 315 95Z";
      far += path(bolt, moon);
      far += line("M63 155 37 178 46 187 25 205M298 166 326 181 319 198 340 210",
        moon, 2, .9);

      far += path(ridge(266, 59, 24), mid, .89);
      near += path(ridge(301, 68, 17), deep);
      near += path(ridge(325, 39, 12), dark, .85);

      for (i = 0; i < 9; i++) {
        x = rand(0, 360);
        near += line("M" + x + " 305l-7 12 13-4-9 17", light, 1.8, .8);
      }

    } else if (theme === "rock") {
      far += path(ridge(217, 50, 16), mid, .77);
      far += path(ridge(253, 44, 14), deep, .92);

      var pillars = [
        [9, 152, 32, 135],
        [48, 177, 28, 111],
        [83, 210, 23, 81],
        [257, 210, 22, 83],
        [288, 172, 28, 118],
        [326, 139, 33, 149]
      ];

      pillars.forEach(function (v) {
        var w = v[2];
        var height = v[3];

        far += group(v[0], v[1],
          path("M0 8L5 0 " + (w - 3) + " 3 " + w + " " + height + "H-3Z", deep) +
          path("M5 0L" + (w - 3) + " 3 " + (w - 7) + " 10 0 8Z", light, .7) +
          path("M0 8L5 0 7 " + height + "H-3Z", mid, .65) +
          line("M9 19v24l10-10-10-7 9-7v25M13 54l6 7-6 7-5-7Z", light, 1.45, .94)
        );
      });

      far += path("M-5 155 7 141 84 163 86 181 11 164Z", deep);
      far += path("M279 171 351 132 372 148 286 190Z", deep);
      far += line("M7 142 84 164M281 172 351 133", light, 2, .79);

      near += path(ridge(288, 23, 12), mid);
      near += path(ridge(322, 37, 13), deep);

      for (i = 0; i < 22; i++) {
        near += group(rand(0, 360), rand(276, 327),
          path("M-10 0-6-7 4-9 12-2 8 3-5 4Z", dark, .89) +
          path("M-10 0-6-7 4-9 8-5-3-3Z", light, .55)
        );
      }

    } else if (theme === "psychic") {
      for (i = 0; i < 7; i++) {
        far += '<ellipse cx="180" cy="167" rx="' + (104 + i * 13) +
          '" ry="' + (34 + i * 7) + '" transform="rotate(' +
          (-35 + i * 12) + ' 180 167)" fill="none" stroke="' +
          (i % 2 ? moon : light) + '" stroke-width="' +
          (i % 2 ? 1.2 : 2.2) + '" opacity=".68"/>';
      }

      far += circle(47, 102, 9, moon, .8);
      far += ring(47, 102, 17, moon, 1, .67);
      far += circle(312, 227, 12, light, .93);
      far += ring(312, 227, 21, moon, 1.4, .76);

      near += path("M-10 257Q60 176 132 265T235 259Q301 174 375 244V410H-10Z", mid, .86);
      near += path("M-10 289Q57 208 136 292T243 286Q317 218 375 281V410H-10Z", deep);
      near += line("M-10 289Q57 208 136 292T243 286Q317 218 375 281", light, 2, .75);

      for (i = 0; i < 6; i++) {
        x = i < 3 ? 20 + i * 26 : 289 + (i - 3) * 27;
        near += ring(x, rand(249, 306), rand(10, 26), moon, 1.1, .66);
      }

    } else if (theme === "flying") {
      far += clouds(107, light, .7);
      far += clouds(143, mid, .88);
      far += clouds(188, light, .95);
      near += clouds(225, moon, .82);
      near += clouds(255, mid, .96);
      near += clouds(284, deep, .97);

      far += line(
        "M-12 97Q34 78 81 90T177 82M221 116Q295 89 374 115" +
        "M-12 137Q50 117 75 131T134 143M249 149Q318 121 374 137",
        moon, 1.6, .85
      );

      for (i = 0; i < 8; i++) {
        x = i < 4 ? rand(4, 95) : rand(270, 355);
        y = rand(126, 251);
        far += group(x, y,
          path("M0 0Q-5-18-23-12-7-9 0 0Q7-14 21-13 8-20 0 0Z", deep, .9)
        );
      }

    } else if (theme === "dragon") {
      far += path(
        "M-10 230 14 203 34 149 50 178 63 134 76 155 102 91" +
        " 129 176 148 159 182 222 207 174 232 190 267 106" +
        " 279 143 296 117 317 172 335 139 375 210V410H-10Z", mid
      );

      far += path(
        "M63 134 76 155 102 91 118 150 98 125 91 157 83 150 70 183Z" +
        "M251 148 267 106 279 143 296 117 317 172 295 150 284 172 266 137Z",
        light, .81
      );

      near += path(
        "M-10 208 19 184 42 224 70 180 97 230 115 219 150 270" +
        " 196 244 226 257 267 198 279 223 307 179 330 209 375 170V410H-10Z", deep
      );

      for (i = 0; i < 5; i++) {
        d = "M-18 " + (212 + i * 22);
        for (j = 0; j < 12; j++) {
          d += "q18 27 36 0";
        }
        near += line(d, i % 2 ? light : mid, 1.65, .69);
      }

      near += path(ridge(328, 42, 24), mid, .82);

    } else if (theme === "ghost") {
      far += path(ridge(244, 48, 17), mid, .74);
      far += path(ridge(271, 39, 13), deep, .84);

      for (i = 0; i < 8; i++) {
        x = i < 4 ? rand(-10, 85) : rand(269, 366);
        y = rand(76, 167);
        far += group(x, y,
          path(
            "M0 0C42 24-21 70 14 111Q46 151 10 186" +
            " 23 153-11 135-7 100-25 51 29 36 0 0Z",
            i % 2 ? moon : light, .35
          ) +
          line("M0 0Q29 28 4 64T12 127Q30 153 10 186", moon, 1, .72)
        );
      }

      near += path(
        "M-10 259Q55 210 88 257T166 259Q223 224 255 265T375 246V410H-10Z",
        light, .49
      );
      near += path(
        "M-10 295Q56 239 132 283T221 287Q308 238 375 285V410H-10Z",
        mid, .78
      );
      near += line("M-10 290Q56 234 132 278T221 282Q308 233 375 280", moon, 1.4, .58);
      near += path(ridge(327, 24, 19), deep);

    } else if (theme === "dark") {
      far += path(
        "M-10 212 27 154 46 170 60 109 86 211 107 146 137 216" +
        " 162 183 199 224 235 159 264 206 292 115 309 167 331 128 375 191V410H-10Z",
        mid, .68
      );
      near += path(
        "M-10 166 19 203 33 179 55 277 76 196 100 259 129 236" +
        " 167 303 217 267 239 215 258 242 296 183 313 241 337 161 375 189V410H-10Z",
        deep
      );

      for (i = 0; i < 11; i++) {
        x = i < 6 ? rand(0, 94) : rand(276, 360);
        y = rand(184, 282);
        near += group(x, y,
          path("M-13 0Q0-12 14 0 0 12-13 0Z", dark) +
          path("M-9 0Q0-7 9 0 0 7-9 0Z", light, .8) +
          path("M0-5 2 0 0 5-2 0Z", dark)
        );
      }

      near += path(ridge(324, 45, 14), dark, .93);

    } else if (theme === "poison") {
      far += path("M-10 221Q61 152 126 225T240 214Q316 161 375 207V410H-10Z", mid, .8);
      far += path(ridge(260, 40, 14), deep, .9);

      near += path("M-10 251Q57 237 119 256T223 253Q313 236 375 247V410H-10Z", mid);
      near += path("M-10 271Q78 281 148 267T264 272Q316 262 375 279V410H-10Z", light, .58);
      near += ripples(257, 27, moon);

      for (i = 0; i < 24; i++) {
        x = i < 12 ? rand(3, 92) : rand(271, 359);
        y = rand(154, 299);
        h = rand(3, 18);
        near += circle(x, y, h, mid, .71) +
          ring(x, y, h, moon, 1, .77) +
          circle(x - h * .3, y - h * .4, Math.max(1, h * .2), moon, .8);
      }

      near += path("M-10 310Q51 277 89 310T161 308Q220 279 276 310T375 298V410H-10Z", deep);

    } else if (theme === "bug") {
      for (i = 0; i < 8; i++) {
        for (j = 0; j < 10; j++) {
          x = j * 39.84 + (i % 2 ? 19.92 : 0);
          y = 57 + i * 34.5;
          if (x > 88 && x < 272 && y < 221) continue;
          far += hex(x, y, 23, (.35 + random() * .48).toFixed(2));
        }
      }

      near += path(
        "M-10 242 22 214 52 232 77 220 111 246 142 238" +
        " 180 261 217 241 257 249 293 218 324 230 375 198V410H-10Z",
        deep, .88
      );

      near += path(
        "M-10 283 34 258 68 274 101 253 136 271 170 254" +
        " 204 274 238 254 274 276 309 255 344 274 375 256V410H-10Z",
        mid, .89
      );

      for (i = 0; i < 10; i++) {
        near += hex(i * 40, 298 + (i % 2) * 15, 26, .79);
      }

      for (i = 0; i < 8; i++) {
        x = i < 4 ? i * 18 : 294 + (i - 4) * 18;
        near += group(x, rand(115, 229),
          path("M-2 0Q0 19-4 25Q0 35 4 25Q0 19 2 0Z", light, .87)
        );
      }

    } else if (theme === "steel") {
      far += gear(31, 151, 72, 12);
      far += gear(308, 165, 81, -15);
      far += gear(83, 226, 54, 8);
      far += gear(273, 239, 48, 17);

      for (i = 0; i < 2; i++) {
        x = i ? 325 : 15;
        far += group(x, 74,
          path("M-9 0H9V210H-9Z", deep) +
          line("M-7 0V210M7 0V210M-7 0 7 23-7 46 7 69-7 92 7 115-7 138 7 161-7 184 7 207", light, 1.3, .9)
        );
      }

      near += path("M-10 249H375V410H-10Z", deep);
      near += path("M-10 252H375V265H-10Z", mid);
      near += line("M-10 253H375M-10 266H375M-10 308H375", moon, 1.4, .59);

      for (i = 0; i < 12; i++) {
        near += line("M" + i * 34 + " 267l17 40 17-40", light, 3, .78);
        near += circle(i * 34, 259, 2.1, moon, .78);
      }

    } else if (theme === "fairy") {
      far += path("M-10 200Q65 151 129 205T231 205Q310 137 375 193V410H-10Z", mid);
      far += path("M-10 243Q68 197 145 241T260 226Q327 199 375 230V410H-10Z", deep);

      far += line("M-10 50Q79 139 183 84T375 45M-10 96Q86 159 177 115T375 86", moon, 1.3, .66);

      far += lantern(28, 123, .81);
      far += lantern(79, 141, .63);
      far += lantern(278, 119, .73);
      far += lantern(335, 96, 1.05);

      near += path("M-10 285Q55 233 127 284T234 282Q317 234 375 270V410H-10Z", mid);
      for (i = 0; i < 25; i++) {
        x = i < 13 ? rand(-4, 113) : rand(247, 366);
        near += flower(x, rand(268, 334), (.65 + random()).toFixed(2));
      }

      near += path("M-10 322Q77 289 156 320T375 309V410H-10Z", deep);

    } else if (theme === "crystal") {
      far += path(ridge(239, 49, 22), mid, .72);
      far += path(ridge(270, 42, 15), deep, .9);

      for (i = 0; i < 12; i++) {
        x = i < 6 ? rand(0, 104) : rand(252, 366);
        far += shard(x, rand(252, 292), rand(23, 49), rand(80, 192), rand(-22, 22), true);
      }

      near += path("M-10 285 27 241 70 286 143 258 184 298 207 267 253 289 309 251 375 273V410H-10Z", mid);
      for (i = 0; i < 10; i++) {
        x = i < 5 ? rand(3, 87) : rand(276, 358);
        near += shard(x, rand(310, 347), rand(18, 42), rand(49, 121), rand(-32, 32), true);
      }

      near += path(ridge(331, 29, 17), deep);

    } else if (theme === "sound") {
      far += path("M-10 236Q74 162 159 232T375 205V410H-10Z", mid, .68);

      for (i = 0; i < 10; i++) {
        y = 84 + i * 13;
        far += line(
          "M-10 " + y + "q47-45 95 0t95 0t95 0t100 0",
          i % 3 ? light : moon, i % 3 ? 1.15 : 2, .77
        );
      }

      for (i = 0; i < 31; i++) {
        x = i * 12;
        h = Math.round(24 + Math.abs(Math.sin(i * .59)) * 73);
        near += path(
          "M" + x + " 302v-" + h + "h7v" + h + "Z",
          i % 3 ? deep : mid, .93
        );
        near += line("M" + x + " " + (302 - h) + "h7", moon, 1.4, .86);
      }

      for (i = 0; i < 5; i++) {
        near += line("M-10 " + (253 + i * 13) + "q47-32 95 0t95 0t95 0t100 0",
          moon, 1.25, .75);
      }

      near += path("M-10 314Q63 272 152 314T375 291V410H-10Z", deep);

    } else {
      far += path("M-10 207Q80 150 170 213T375 186V410H-10Z", mid, .83);
      far += path("M-10 240Q75 192 168 247T375 215V410H-10Z", deep, .85);

      for (i = 0; i < 10; i++) {
        x = i < 5 ? rand(0, 87) : rand(276, 359);
        y = rand(172, 226);
        far += group(x, y,
          path("M-3 84-4 29-17 15-3 22-1 0 5 36 13 23 6 44 3 84Z", deep) +
          path("M-22 27Q-35 5-13 1-9-18 5-10 23-14 28 7 37 27 17 31 5 41-5 31Z", mid) +
          path("M-18 22Q-23 4-10 3-7-10 7-6 23-6 25 13L4 7Z", light, .53)
        );
      }

      near += path("M-10 268Q69 229 156 278T375 248V410H-10Z", light, .8);
      near += path("M-10 292Q71 260 171 293T375 275V410H-10Z", mid);

      for (i = 0; i < 20; i++) {
        near += flower(rand(0, 360), rand(266, 322), (.45 + random() * .75).toFixed(2));
      }

      near += path("M-10 320Q81 284 171 317T375 294V410H-10Z", deep);
    }

    near += path(
      "M-10 302 14 287 21 317 37 299 39 325 61 307 73 330" +
      " 110 324 152 336 210 329 243 332 277 318 304 325" +
      " 317 295 326 313 339 284 345 310 375 295V410H-10Z",
      dark, .88
    );

    return {
      far: svg("0 0 360 400", far, 'preserveAspectRatio="none"'),
      near: svg("0 0 360 400", near, 'preserveAspectRatio="none"')
    };
  }

  function corners() {
    var engraving =
      line("M2 33V12Q2 2 12 2H33M7 28V14Q7 7 14 7H28", "currentColor", .9) +
      path("M5 5 13 8 8 13Z", "currentColor") +
      path("M14 14 16 19 19 21 16 23 14 28 12 23 9 21 12 19Z",
        "currentColor", .85);

    var c = svg("0 0 36 36", engraving, 'class="bcd-corner"');

    return '<div class="bcd-corners" aria-hidden="true">' +
      c + c + c + c + "</div>" +
      '<div class="bcd-inlay"></div><div class="bcd-frame"></div>';
  }

  function typeMarkup(type) {
    var color = own(colors, type) ? colors[type] : colors.normal;
    var d = own(glyphs, type) ? glyphs[type] : glyphs.normal;

    return '<span class="bcd-type" style="--bcd-type:' + color + '">' +
      svg("0 0 24 24", stroke(d, 1.7)) + esc(type) + "</span>";
  }

  function tierText(tier) {
    if (!tier) return "";
    if (tier === "minor") return "Minor Legendary";
    if (tier === "major") return "Major Legendary";
    return String(tier);
  }

  function motes(p) {
    var points = [[10, 21], [85, 28], [8, 49], [87, 53]];
    var theme = p[4];

    return points.map(function (point, i) {
      var shape = star(10, 10, i % 2 ? 8 : 10);

      if (i % 2 === 0) {
        if (theme === "water" || theme === "pond" || theme === "poison") {
          shape = ring(10, 10, 6.5, "currentColor", 1.2, 1) +
            circle(8, 7, 1.5, "currentColor");
        } else if (theme === "fire") {
          shape = path("M9 19Q1 12 11 1Q8 10 15 12Q16 16 9 19Z", "currentColor");
        } else if (theme === "bug") {
          shape = stroke("M10 2 17 6v8l-7 4-7-4V6Z", 1.3);
        } else if (theme === "grass" || theme === "normal") {
          shape = path("M3 17Q0 5 17 2 19 16 3 17Z", "currentColor") +
            line("M3 17 13 6", p[1], 1);
        } else if (theme === "ice") {
          shape = stroke("M10 1V19M2 5 18 15M2 15 18 5", 1.2);
        } else if (theme === "electric") {
          shape = path("M12 1 3 12H9L8 19 17 8H11Z", "currentColor");
        } else if (theme === "crystal") {
          shape = stroke("M10 1 17 8 10 19 3 8ZM3 8H17M10 1V19", 1.2);
        }
      }

      return svg("0 0 20 20", shape,
        'class="bcd-mote" style="left:' + point[0] +
        "%;top:" + point[1] + '%"');
    }).join("");
  }

  function statsMarkup(card) {
    return Object.keys(card.stats || {}).map(function (key) {
      var value = card.stats[key];
      var meter = "";

      for (var i = 0; i < 12; i++) {
        meter += '<i' + (i < Number(value) ? ' class="bcd-full"' : "") + "></i>";
      }

      return '<div class="bcd-stat">' +
        '<span class="bcd-label">' + esc(key) + "</span>" +
        "<strong>" + esc(value) + "</strong>" +
        '<span class="bcd-meter" aria-hidden="true">' + meter + "</span>" +
        "</div>";
    }).join("");
  }

  function fact(label, value) {
    return '<div class="bcd-fact">' +
      '<span class="bcd-label">' + label + "</span>" +
      '<span class="bcd-value">' + esc(value) + "</span>" +
      "</div>";
  }

  var ruleStar = svg("0 0 32 22",
    path("M16 0 19 8 29 11 19 14 16 22 13 14 3 11 13 8Z", "currentColor") +
    circle(1, 11, 1, "currentColor") +
    circle(31, 11, 1, "currentColor"));

  var floor = svg("0 0 300 50",
    '<g fill="none" stroke="currentColor" stroke-width=".85">' +
    '<ellipse cx="150" cy="24" rx="130" ry="16" stroke-dasharray="70 15 22 7"/>' +
    '<ellipse cx="150" cy="24" rx="115" ry="12" opacity=".55"/>' +
    '<path d="M10 24h33M257 24h33M150 5v8M150 35v10"/>' +
    "</g>", 'preserveAspectRatio="none"');

  function createPack(id, dealt) {
    var card = data[id];
    var types = Array.isArray(card.types) ? card.types : [];
    var p = palette(id, card);
    var scene = landscape(p, card.num);
    var tier = tierText(card.tier);
    var image = esc(src(id, 480, card.v));
    var classes = "bcd-pack" +
      (dealt ? " bcd-dealt" : "") +
      (tier ? " bcd-legend" : "") +
      (p[4] === "dark" ? " bcd-eclipse" : "");

    var legend = tier ? "<span>" + esc(tier) + "</span>" : ruleStar;

    var pack = node(
      '<div class="' + classes + '">' +
        '<div class="bcd-book">' +

          '<div class="bcd-face bcd-cover">' +
            '<div class="bcd-rest">' +
              '<div class="bcd-tilt">' +

                '<div class="bcd-print" aria-hidden="true">' +
                  '<div class="bcd-sky"></div>' +
                  '<div class="bcd-pigment"></div>' +
                  '<div class="bcd-stars">' + starField(card.num) + "</div>" +
                  '<div class="bcd-orbit">' +
                    '<div class="bcd-disc"></div>' +
                    '<div class="bcd-dial">' +
                      (tier ? goldDial : silverDial) +
                    "</div>" +
                  "</div>" +
                  '<div class="bcd-land bcd-far">' + scene.far + "</div>" +
                  '<div class="bcd-land bcd-near">' + scene.near + "</div>" +
                  '<div class="bcd-floor">' + floor + "</div>" +
                  '<div class="bcd-veil"></div>' +
                  '<div class="bcd-sparks">' + motes(p) + "</div>" +
                  '<div class="bcd-shade"></div>' +
                  '<div class="bcd-sign"></div>' +
                  '<div class="bcd-grain"></div>' +
                  corners() +
                  (tier ?
                    '<div class="bcd-trace"><div class="bcd-comet"></div></div>' :
                    "") +
                "</div>" +

                '<div class="bcd-hero" aria-hidden="true">' +
                  '<div class="bcd-lift">' +
                    '<div class="bcd-breathe">' +
                      '<canvas class="bcd-cast" width="240" height="240"></canvas>' +
                      '<canvas class="bcd-ink" width="480" height="480"></canvas>' +
                      '<div class="bcd-wipe">' +
                        '<div class="bcd-colour">' +
                          '<img class="bcd-art" decoding="sync" alt="" draggable="false" src="' +
                            image + '">' +
                        "</div>" +
                      "</div>" +
                      '<div class="bcd-edge"><canvas class="bcd-band" width="480" height="110"></canvas></div>' +
                    "</div>" +
                  "</div>" +
                "</div>" +

                '<div class="bcd-lustre" aria-hidden="true">' +
                  '<div class="bcd-sheen"></div>' +
                  '<div class="bcd-touchlight"></div>' +
                "</div>" +

                '<div class="bcd-head">' +
                  '<span class="bcd-number"><small>#</small>' +
                    esc(card.num) + "</span>" +
                  '<div class="bcd-rule">' + legend + "</div>" +
                  '<span class="bcd-types">' +
                    types.map(typeMarkup).join("") +
                  "</span>" +
                "</div>" +
                '<div class="bcd-name"><span>' + esc(card.name) + "</span></div>" +
                '<div class="bcd-kind"><span>' + esc(card.kind) + " Boki</span></div>" +

              "</div>" +
            "</div>" +
          "</div>" +

          '<div class="bcd-face bcd-notes" aria-hidden="true">' +
            '<div class="bcd-paper"></div>' +
            '<div class="bcd-watermark">' + silverDial + "</div>" +
            '<div class="bcd-page">' +
              '<div class="bcd-copy">' +
                '<div class="bcd-title-group">' +
                  '<div class="bcd-script"><span>' + esc(card.name) + "</span></div>" +
                  '<div class="bcd-stage-label">Stage ' + esc(card.stage) +
                    " of " + esc(card.stages) + "</div>" +
                "</div>" +
                '<p class="bcd-story">' + esc(card.text) + "</p>" +
                '<div class="bcd-facts">' +
                  fact("Mood", card.mood) +
                  fact("Size", card.size) +
                  fact("Weight", card.weight) +
                "</div>" +
                '<div class="bcd-move">' +
                  '<span class="bcd-label">Move</span>' +
                  '<span class="bcd-move-name">' + esc(card.move) + "</span>" +
                "</div>" +
                '<div class="bcd-stats">' + statsMarkup(card) + "</div>" +
              "</div>" +
            "</div>" +
            corners() +
          "</div>" +

        "</div>" +
      "</div>"
    );

    pack.style.setProperty("--bcd-deep", p[0]);
    pack.style.setProperty("--bcd-mid", p[1]);
    pack.style.setProperty("--bcd-sky-light", p[2]);
    pack.style.setProperty("--bcd-moon", p[3]);
    stamp(pack, src(id, 480, card.v), p, card.hint);

    return pack;
  }

  var closeIcon = svg("0 0 24 24",
    stroke("M5 5l14 14M19 5 5 19", 2.1));

  var flipIcon = svg("0 0 32 32",
    '<g transform="rotate(12 16 16)">' +
    stroke("M11 5h10a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z", 1.65) +
    star(16, 16, 5) +
    "</g>" +
    stroke("M6 20Q1 16 5 10M2 11l3-2 2 4M26 12q5 4 1 10M30 21l-3 2-2-4", 1.55));

  var miniCorners = svg("0 0 60 73",
    line("M4 15V8Q4 4 8 4H17M43 4H52Q56 4 56 8V15M4 58V65Q4 69 8 69H17M43 69H52Q56 69 56 65V58",
      "currentColor", .8, .94) +
    path("M7 7 11 8 8 11ZM53 7 49 8 52 11ZM7 66 11 65 8 62ZM53 66 49 65 52 62Z", "currentColor"),
    'preserveAspectRatio="none"');

  function makeLayer() {
    return node(
      '<div class="bcd-layer" role="dialog" aria-modal="true">' +
        '<div class="bcd-dim"></div>' +
        '<div class="bcd-space">' +
          '<button class="bcd-btn bcd-close" type="button" aria-label="Close">' +
            closeIcon +
          "</button>" +
          '<div class="bcd-stage"></div>' +
          '<div class="bcd-controls">' +
            '<button class="bcd-btn bcd-neighbour bcd-prev" type="button"></button>' +
            '<button class="bcd-btn bcd-flip" type="button" aria-label="Story">' +
              '<span class="bcd-flip-medallion">' + flipIcon + "</span>" +
              '<span class="bcd-flip-word">Story</span>' +
            "</button>" +
            '<button class="bcd-btn bcd-neighbour bcd-next" type="button"></button>' +
          "</div>" +
        "</div>" +
      "</div>"
    );
  }

  function focusWithoutScroll(element) {
    if (!element || !element.focus) return;
    try {
      element.focus({ preventScroll: true });
    } catch (error) {
      element.focus();
    }
  }

  function saveProps(element, keys) {
    return keys.map(function (key) {
      return [
        key,
        element.style.getPropertyValue(key),
        element.style.getPropertyPriority(key)
      ];
    });
  }

  function restoreProps(element, saved) {
    saved.forEach(function (item) {
      if (item[1]) element.style.setProperty(item[0], item[1], item[2]);
      else element.style.removeProperty(item[0]);
    });
  }

  /*
   * Fix the document at its actual scroll offset.
   * The compensated width remains responsive through a rotation.
   */

  function lockPage(s) {
    s.bodyStyles = saveProps(body, ["width"]);
    s.rootStyles = saveProps(root, ["scroll-behavior"]);

    var originalWidth = root.clientWidth;

    root.classList.add("bcard-open");
    /* Once the night behind the card is solid the wall rests, so the phone draws one card and not fifteen. */
    s.restTimer = window.setTimeout(function () {
      if (s === active && !s.closing) root.classList.add("bcard-rest");
    }, 300);
    var gutter = Math.max(0, root.clientWidth - originalWidth);

    /* The page keeps its scroll place (html is locked in the CSS), so the site's top bar never jumps in. */
    if (gutter) {
      body.style.setProperty("width", "calc(100% - " + px(gutter) + ")", "important");
    }
  }

  function unlockPage(s) {
    restoreProps(body, s.bodyStyles);
    clearTimeout(s.restTimer);
    root.classList.remove("bcard-open", "bcard-rest");
    root.style.setProperty("scroll-behavior", "auto", "important");

    window.scrollTo(s.scrollX, s.scrollY);

    var target = findCard(s.openerId);

    if (!publicCard(target)) target = findCard(s.id);

    if (!publicCard(target)) {
      target = s.opener && s.opener.isConnected ? s.opener : null;
    }

    if (!target) {
      var ids = available();
      if (ids.length) target = findCard(ids[0]);
    }

    if (target) focusWithoutScroll(target);
    window.scrollTo(s.scrollX, s.scrollY);
    restoreProps(root, s.rootStyles);
  }

  function clearOrigin(s) {
    if (s.origin) {
      s.origin.classList.remove("bcd-origin", "bcd-still");
    }
    s.origin = null;
  }

  function setOrigin(s) {
    var next = findCard(s.id);
    if (!publicCard(next)) next = null;
    if (s.origin === next) return;

    clearOrigin(s);
    s.origin = next;

    if (next) {
      next.classList.add("bcd-still", "bcd-origin");
    }
  }

  function cleanOrigins() {
    wall.querySelectorAll(".bcd-origin,.bcd-still").forEach(function (card) {
      card.classList.remove("bcd-origin", "bcd-still");
    });
  }

  function miniature(button, id) {
    if (button.dataset.id === id) return;

    var card = data[id];
    var p = palette(id, card);

    button.dataset.id = id;
    button.setAttribute("aria-label", card.name);
    button.innerHTML =
      '<span class="bcd-mini' + (card.tier ? " bcd-mini-legend" : "") + '">' +
        '<span class="bcd-mini-sky"></span>' +
        '<img alt="" draggable="false" src="' +
          esc(src(id, 480, card.v)) + '">' +
        miniCorners +
      "</span>" +
      '<span class="bcd-neighbour-name"><span>' + esc(card.name) + "</span></span>";

    var mini = button.querySelector(".bcd-mini");
    mini.style.setProperty("--bcd-mini-deep", p[0]);
    mini.style.setProperty("--bcd-mini-midpoint", p[1]);
    mini.style.setProperty("--bcd-mini-light", p[2]);
  }

  function fitLine(container, selector, minimum) {
    var box = container.querySelector(selector);
    if (!box) return;

    var span = box.querySelector("span");
    if (!span) return;

    box.style.fontSize = "";
    span.style.display = "";
    span.style.transform = "";
    span.style.transformOrigin = "";

    var width = box.clientWidth;
    if (!width) return;

    var measured = span.offsetWidth;

    if (measured > width) {
      var size = parseFloat(getComputedStyle(box).fontSize);
      box.style.fontSize = px(Math.max(minimum || 13, size * width / measured * .975));

      measured = span.offsetWidth;

      if (measured > width) {
        span.style.display = "inline-block";
        span.style.transformOrigin = "50% 50%";
        span.style.transform = "scaleX(" + (width / measured * .98) + ")";
      }
    }
  }

  function updateNav(s) {
    var ids = available();
    var enabled = ids.length > 1;

    s.prev.hidden = !enabled;
    s.next.hidden = !enabled;
    s.layer.classList.toggle("bcd-no-neighbours", !enabled);

    if (!enabled) {
      if (document.activeElement === s.prev || document.activeElement === s.next) {
        focusWithoutScroll(s.close);
      }
      return;
    }

    var index = ids.indexOf(s.id);
    var before = index < 0 ? ids.length - 1 : (index + ids.length - 1) % ids.length;
    var after = index < 0 ? 0 : (index + 1) % ids.length;

    miniature(s.prev, ids[before]);
    miniature(s.next, ids[after]);

    fitLine(s.prev, ".bcd-neighbour-name", 13);
    fitLine(s.next, ".bcd-neighbour-name", 13);
  }

  function updateSides(s) {
    if (!s.pack) return;

    var back = !s.spread && s.turned;
    var page = s.pack.querySelector(".bcd-page");

    s.pack.classList.toggle("bcd-turned", back);
    s.pack.querySelector(".bcd-cover").setAttribute("aria-hidden", String(back));
    s.pack.querySelector(".bcd-notes").setAttribute(
      "aria-hidden", String(!s.spread && !back)
    );

    s.flip.hidden = s.spread;
    s.flip.setAttribute("aria-label", back ? "Front" : "Story");
    s.flip.querySelector(".bcd-flip-word").textContent = back ? "Front" : "Story";

    if (s.pack.classList.contains("bcd-scroll") && (s.spread || back)) {
      page.tabIndex = 0;
    } else {
      page.removeAttribute("tabindex");
    }
  }

  /*
   * Typesetting only happens on insertion, font readiness or resize.
   * The outer print never changes size to accommodate a longer story.
   */

  function fit(s) {
    var pack = s.pack;
    if (!pack || !pack.isConnected) return;

    var copy = pack.querySelector(".bcd-copy");
    var page = pack.querySelector(".bcd-page");
    var head = pack.querySelector(".bcd-head");
    var rule = pack.querySelector(".bcd-rule");
    var tier = rule.querySelector("span");

    pack.classList.remove(
      "bcd-compact", "bcd-tight", "bcd-small",
      "bcd-scroll", "bcd-tier-separate"
    );

    if (tier && tier.offsetWidth + 5 > rule.clientWidth) {
      pack.classList.add("bcd-tier-separate");
    }

    if (head.scrollWidth > head.clientWidth + 1) {
      pack.classList.add("bcd-tier-separate");
    }

    fitLine(pack, ".bcd-name", 18);
    fitLine(pack, ".bcd-kind", 13);
    fitLine(pack, ".bcd-script", 19);

    var size = s.spread ?
      clamp(Math.min(s.pageW * .055, s.h * .043), 15, 23) :
      clamp(Math.min(s.pageW * .057, s.h * .04), 16, 23);

    function applySize() {
      copy.style.setProperty("--bcd-copy-size", px(size));
    }

    function tooTall() {
      return copy.offsetHeight > page.clientHeight + 1;
    }

    applySize();

    if (tooTall()) {
      pack.classList.add("bcd-compact");
    }

    while (tooTall() && size > 15) {
      size = Math.max(15, size - .5);
      applySize();
    }

    if (tooTall()) {
      pack.classList.add("bcd-tight");
      fitLine(pack, ".bcd-script", 18);
    }

    if (tooTall()) {
      pack.classList.add("bcd-small");
      fitLine(pack, ".bcd-script", 17);
    }

    while (tooTall() && size > 13) {
      size = Math.max(13, size - .5);
      applySize();
    }

    if (tooTall()) {
      pack.classList.add("bcd-scroll");
      fitLine(pack, ".bcd-script", 17);
    }

    updateSides(s);
  }

  function sizeStage(s) {
    if (s !== active || s.closing) return;

    var sw = s.space.clientWidth;
    var sh = s.space.clientHeight;
    if (!sw || !sh) return;

    var desktop = window.innerWidth >= 900 && window.innerHeight >= 600;
    var landscapePhone = sw >= 485 && sw > sh * 1.21 && sh < 590;
    var spread = desktop || landscapePhone;

    var w, h, cw, pw, left, top, rail, navTop, navWidth, mini;
    var gap = desktop ? 11 : 7;

    if (spread) {
      rail = Math.floor(clamp(sw * .128, 82, 142));

      var usable = sw - rail * 2 - 18;
      var maxH = Math.min((sh - 27) / 1.12, desktop ? 720 : 470);

      if (desktop) {
        h = Math.floor(Math.min(maxH, (usable - gap) / 1.39));
        cw = Math.floor(h * .653);
        pw = Math.floor(Math.min(h * .79, usable - cw - gap));
      } else {
        h = Math.floor(Math.min(maxH, (usable - gap) / 1.47));
        cw = Math.floor(h * .66);
        pw = Math.floor(Math.min(h * 1.16, usable - cw - gap));
      }

      w = cw + gap + pw;
      left = Math.round((sw - w) / 2);
      top = Math.round((sh - h + h * .105) / 2);
      mini = Math.floor(clamp(rail * .56, 44, 80));
      navTop = 0;
      navWidth = sw;

    } else {
      rail = 0;
      mini = sh < 660 ? 46 : (sh < 735 ? 50 : 56);

      var controlsHeight = Math.ceil(mini * 1.22) + 36;
      var upperSpace = 65;
      var lowerSpace = controlsHeight + 11;

      h = Math.floor(Math.min(
        707,
        (sh - upperSpace - lowerSpace) / 1.112,
        (sw - 29) * 1.55
      ));

      if (h < 310) {
        mini = 40;
        controlsHeight = 82;
        lowerSpace = 86;
        h = Math.floor(Math.min(
          (sh - 54 - lowerSpace) / 1.105,
          (sw - 20) * 1.53
        ));
      }

      h = Math.max(150, h);
      w = Math.floor(Math.min(sw - 26, h * .665, 460));

      /* Allow a slightly wider note on unusually short portrait windows. */
      if (h < 440) w = Math.floor(Math.min(sw - 22, h * .72));

      cw = w;
      pw = w;
      left = Math.round((sw - w) / 2);

      var topReserve = upperSpace + h * .112;
      top = Math.round(topReserve +
        Math.max(0, sh - h - topReserve - lowerSpace) / 2);

      if (top + h + lowerSpace > sh) {
        top = Math.max(54 + h * .105, sh - h - lowerSpace);
      }

      navTop = Math.round(top + h + 10);
      navWidth = Math.min(sw - 4, w + 44, 470);
    }

    if (w < 1 || h < 1 || cw < 1 || pw < 1) return;

    var changed = s.spread !== spread;
    var oldW = s.w;
    var oldH = s.h;

    if (changed && document.activeElement === s.flip) {
      focusWithoutScroll(s.close);
    }

    s.spread = spread;
    s.w = w;
    s.h = h;
    s.coverW = cw;
    s.pageW = pw;
    s.layer.classList.toggle("bcd-spread", spread);

    if (spread) s.turned = false;

    var style = s.space.style;
    style.setProperty("--bcd-w", px(w));
    style.setProperty("--bcd-h", px(h));
    style.setProperty("--bcd-left", px(left));
    style.setProperty("--bcd-top", px(top));
    style.setProperty("--bcd-cover-w", px(cw));
    style.setProperty("--bcd-page-w", px(pw));
    style.setProperty("--bcd-u", px(Math.min(cw / 100, h / 139)));
    style.setProperty("--bcd-p", px(Math.min(pw / 100, h / 134)));
    style.setProperty("--bcd-nav-top", px(navTop));
    style.setProperty("--bcd-nav-w", px(navWidth));
    style.setProperty("--bcd-rail", px(rail));
    style.setProperty("--bcd-mini-w", px(mini));

    s.rect = s.stage.getBoundingClientRect();

    if (oldW && (oldW !== w || oldH !== h || changed)) {
      cancelFlight(s);
      resetDrag(s);
      removeRetiring(s);
      stopTrace(s);
      if (s.pointer) s.suppress = true;
      s.pointer = null;
    }

    updateSides(s);
    fit(s);
    setOrigin(s);
    updateNav(s);
  }

  /* All animation frames below contain only transform and opacity. */

  function run(element, frames, duration, easing, done, delay) {
    if (!element || !element.animate) {
      if (done) done();
      return null;
    }

    var animation = element.animate(frames, {
      duration: duration,
      delay: delay || 0,
      easing: easing || "ease",
      fill: "both"
    });

    animation.onfinish = function () {
      animation.onfinish = null;
      if (done) done();
      animation.cancel();
    };

    return animation;
  }

  function cancel(animation) {
    if (!animation) return;
    animation.onfinish = null;
    animation.cancel();
  }

  function cancelFlight(s) {
    cancel(s.flight);
    s.flight = null;
    if (s.pack) {
      s.pack.style.transform = "";
      s.pack.style.opacity = "";
    }
  }

  function fade(element, from, to, duration, done, delay) {
    return run(element,
      [{ opacity: from }, { opacity: to }],
      duration, "ease", done, delay);
  }

  function fadeTo(element, value, duration, done) {
    var current = Number(getComputedStyle(element).opacity);
    element.style.opacity = String(value);
    return fade(element, current, value, duration, done);
  }

  function removeRetiring(s) {
    cancel(s.retireAnimation);
    s.retireAnimation = null;
    if (s.retiring) s.retiring.remove();
    s.retiring = null;
  }

  function stopTrace(s) {
    cancel(s.trace);
    s.trace = null;
    clearTimeout(s.traceTimer);
    s.traceTimer = 0;
  }

  /*
   * A single moving spot is seen through a frame-shaped aperture.
   * The points are calculated once, including the four rounded corners.
   */

  function traceGold(s, pack) {
    if (s !== active || s.closing || s.reduced || pack !== s.pack) return;

    var spot = pack.querySelector(".bcd-comet");
    if (!spot || s.turned) return;

    var w = s.coverW;
    var h = s.h;
    var u = Math.min(w / 100, h / 139);
    var r = 4.5 * u;
    var inset = 1.2 * u;
    var adjustment = 3.1 * u;
    var points = [];
    var total = 0;

    function point(x, y) {
      var last = points[points.length - 1];
      if (last) total += Math.hypot(x - last.x, y - last.y);
      points.push({ x: x, y: y, length: total });
    }

    function arc(cx, cy, start) {
      for (var i = 1; i <= 5; i++) {
        var angle = (start + i * 18) * Math.PI / 180;
        point(cx + (r - inset) * Math.cos(angle),
          cy + (r - inset) * Math.sin(angle));
      }
    }

    point(w / 2, inset);
    point(w - r, inset);
    arc(w - r, r, -90);
    point(w - inset, h - r);
    arc(w - r, h - r, 0);
    point(r, h - inset);
    arc(r, h - r, 90);
    point(inset, r);
    arc(r, r, 180);
    point(w / 2, inset);

    var frames = points.map(function (p, i) {
      return {
        transform: translate(p.x - adjustment, p.y - adjustment),
        opacity: i === 0 || i === points.length - 1 ? 0 : 1,
        offset: p.length / total
      };
    });

    s.trace = run(spot, frames, 1450, "linear", function () {
      s.trace = null;
    });
  }

  function reveal(s, dealt) {
    var pack = s.pack;
    clearTimeout(s.revealTimer);
    stopTrace(s);

    if (s.reduced) {
      pack.classList.add("bcd-revealed");
      pack.bcdStill = true;
      return;
    }

    var duration = dealt ? 430 : 780;

    s.revealTimer = window.setTimeout(function () {
      if (s !== active || s.closing || pack !== s.pack) return;
      pack.classList.add("bcd-revealed");
      pack.bcdStill = true;
      if (pack.bcdSharp) window.setTimeout(function () { if (pack.bcdSharp) pack.bcdSharp(); }, 60);
    }, duration + 35);

    if (data[s.id].tier) {
      s.traceTimer = window.setTimeout(function () {
        traceGold(s, pack);
      }, duration + 40);
    }
  }

  function wallTransform(s, target, allowOffscreen) {
    if (!publicCard(target)) return null;

    var small = target.querySelector(".bk-c") || target;
    var r = small.getBoundingClientRect();
    var stage = s.stage.getBoundingClientRect();

    if (!r.width || !r.height) return null;

    if (!allowOffscreen &&
        (r.bottom < 0 || r.top > window.innerHeight ||
         r.right < 0 || r.left > window.innerWidth)) {
      return null;
    }

    var dx = r.left + r.width / 2 - stage.left - s.coverW / 2;
    var dy = r.top + r.height / 2 - stage.top - s.h / 2;
    var sx = r.width / s.coverW;
    var sy = r.height / s.h;

    return translate(dx, dy) + " scale(" + sx + "," + sy + ")";
  }

  function enter(s) {
    var initial = wallTransform(s, s.origin, false);
    var pack = s.pack;

    s.dimAnimation = fade(s.dim, 0, 1, s.reduced ? 150 : 240);
    s.closeAnimation = fade(s.close, 0, 1, s.reduced ? 150 : 230,
      null, s.reduced ? 0 : 90);
    s.controlsAnimation = fade(s.controls, 0, 1, s.reduced ? 150 : 265,
      null, s.reduced ? 0 : 225);

    if (s.reduced) {
      s.flight = fade(pack, 0, 1, 150);
      return;
    }

    if (s.spread) {
      s.notesAnimation = fade(pack.querySelector(".bcd-notes"),
        0, 1, 270, null, 205);
    }

    /* Never larger than life: a scale above one would make the browser paint the whole card a second time. */
    s.flight = run(pack, initial ? [
      { transform: initial, offset: 0 },
      { transform: "translate3d(0,-4px,0) scale(1)", offset: .84 },
      { transform: "translate3d(0,0,0) scale(1)", offset: 1 }
    ] : [
      { transform: "translate3d(0,24px,0) scale(.83)", opacity: 0 },
      { transform: "translate3d(0,0,0) scale(1)", opacity: 1 }
    ], 335, "cubic-bezier(.19,.74,.28,1)", function () {
      if (s.pack !== pack) return;
      s.flight = null;
      if (pack.bcdSharp && !s.closing) pack.bcdSharp();
    });
  }

  function cacheDepth(s) {
    var pack = s.pack;
    s.depth = {
      tilt: pack.querySelector(".bcd-tilt"),
      orbit: pack.querySelector(".bcd-orbit"),
      far: pack.querySelector(".bcd-far"),
      near: pack.querySelector(".bcd-near"),
      hero: pack.querySelector(".bcd-hero"),
      light: pack.querySelector(".bcd-touchlight")
    };
  }

  function resetLight(s) {
    if (s.lightFrame) cancelAnimationFrame(s.lightFrame);
    s.lightFrame = 0;

    if (!s.depth) return;

    s.pack.classList.remove("bcd-lit");

    Object.keys(s.depth).forEach(function (key) {
      s.depth[key].style.transform = "";
    });
  }

  /*
   * The stage rectangle is sampled at layout time, not during movement.
   * Only the six compositor transforms are written in a pointer frame.
   */

  function light(s, clientX, clientY) {
    if (!mouse.matches || s.reduced || s.closing || s.turned || !s.rect) return;

    var x = clientX - s.rect.left;
    var y = clientY - s.rect.top;

    if (x < -s.coverW * .11 || x > s.coverW * 1.11 ||
        y < -s.h * .115 || y > s.h) {
      resetLight(s);
      return;
    }

    s.lightX = clamp(x, 0, s.coverW);
    s.lightY = clamp(y, 0, s.h);

    if (s.lightFrame) return;

    s.lightFrame = requestAnimationFrame(function () {
      s.lightFrame = 0;

      if (s !== active || s.closing || s.reduced || s.turned) return;

      var xx = s.lightX - s.coverW / 2;
      var yy = s.lightY - s.h / 2;
      var nx = clamp(xx / (s.coverW / 2), -1, 1);
      var ny = clamp(yy / (s.h / 2), -1, 1);
      var depth = s.depth;
      var amount = s.spread ? .72 : 1;

      s.pack.classList.add("bcd-lit");

      depth.tilt.style.transform =
        "rotateX(" + (-ny * 7.3 * amount) + "deg) " +
        "rotateY(" + (nx * 8.1 * amount) + "deg)";

      depth.orbit.style.transform = translate(-nx * 15, -ny * 11);
      depth.far.style.transform = translate(-nx * 8.5, -ny * 6);
      depth.near.style.transform = translate(nx * 3.5, ny * 2.5);
      depth.hero.style.transform = translate(nx * 10, ny * 5.5);
      depth.light.style.transform = translate(xx, yy);
    });
  }

  function resetDrag(s) {
    cancel(s.snap);
    s.snap = null;
    if (s.pack) s.pack.style.transform = "";
    if (!s.closing) s.controls.style.opacity = "";
  }

  function snapBack(s) {
    if (!s.pack) return;

    var old = s.pack.style.transform;
    resetDrag(s);

    if (!old || s.reduced || s.closing) return;

    s.snap = run(s.pack, [
      { transform: old },
      { transform: "translate3d(0,0,0)" }
    ], 320, "cubic-bezier(.16,1,.3,1)");
  }

  function turn(s) {
    if (s !== active || s.closing || s.spread) return;

    var now = performance.now();
    if (now < s.turnAfter) return;

    s.turnAfter = now + (s.reduced ? 160 : 310);

    resetLight(s);
    stopTrace(s);
    snapBack(s);

    s.turned = !s.turned;
    updateSides(s);

    if (!s.turned) {
      s.pack.querySelector(".bcd-page").scrollTop = 0;
    }
  }

  function change(s, id, direction) {
    if (s !== active || s.closing || !own(data, id) || id === s.id) return;

    var target = findCard(id);
    if (target && !publicCard(target)) return;

    var now = performance.now();

    resetLight(s);
    stopTrace(s);
    clearTimeout(s.revealTimer);
    cancel(s.notesAnimation);

    var old = s.pack;
    var oldStyle = getComputedStyle(old);
    var oldTransform = oldStyle.transform;
    var oldOpacity = Number(oldStyle.opacity);

    cancel(s.flight);
    cancel(s.snap);
    s.flight = null;
    s.snap = null;
    removeRetiring(s);

    old.setAttribute("aria-hidden", "true");
    old.style.pointerEvents = "none";

    s.id = id;
    s.turned = false;
    s.pointer = null;
    s.turnAfter = now + (s.reduced ? 110 : 275);
    s.navAfter = now + 135;
    s.pack = takeAhead(id, true) || createPack(id, true);

    if (s.token) remembered.set(s.token, id);

    s.stage.appendChild(s.pack);
    s.layer.setAttribute("aria-label", data[id].name);

    cacheDepth(s);
    markVisited(id);
    setOrigin(s);
    updateNav(s);
    updateSides(s);
    fit(s);
    sharpen(s, s.pack, id, data[id]);
    reveal(s, true);

    s.retiring = old;

    function removeOld() {
      old.remove();
      if (s.retiring === old) s.retiring = null;
    }

    if (s.reduced) {
      s.retireAnimation = fade(old, oldOpacity, 0, 145, removeOld);
      s.flight = fade(s.pack, 0, 1, 165);
      return;
    }

    var d = direction || 1;

    s.retireAnimation = run(old, [
      {
        transform: oldTransform === "none" ?
          "translate3d(0,0,0)" : oldTransform,
        opacity: oldOpacity
      },
      {
        transform: "translate3d(" + (-d * 25) +
          "%,2%,0) rotate(" + (-d * 5) + "deg) scale(.91)",
        opacity: 0
      }
    ], 245, "cubic-bezier(.38,0,.55,1)", removeOld);

    var incoming = s.pack;

    s.flight = run(incoming, [
      {
        transform: "translate3d(" + (d * 29) +
          "%,3%,0) rotate(" + (d * 4.5) + "deg) scale(.91)",
        opacity: 0
      },
      {
        transform: "translate3d(0,0,0) rotate(0) scale(1)",
        opacity: 1
      }
    ], 305, "cubic-bezier(.16,.9,.28,1)", function () {
      if (s.pack === incoming) s.flight = null;
    });
  }

  function step(s, direction) {
    if (s !== active || s.closing || performance.now() < s.navAfter) return;

    var ids = available();

    if (ids.length < 2) {
      snapBack(s);
      return;
    }

    var index = ids.indexOf(s.id);
    if (index < 0) index = direction > 0 ? -1 : 0;

    change(s, ids[(index + direction + ids.length) % ids.length], direction);
  }

  function focusables(s) {
    var list = [s.close, s.prev, s.flip, s.next];

    if (s.pack.classList.contains("bcd-scroll") && (s.spread || s.turned)) {
      list.splice(1, 0, s.pack.querySelector(".bcd-page"));
    }

    return list.filter(function (element) {
      return !element.hidden && !(s.spread && element === s.flip);
    });
  }

  function bind(s) {
    function onClick(event) {
      if (s !== active || s.closing) return;

      if (s.suppress && event.detail !== 0) {
        s.suppress = false;
        return;
      }

      var target = event.target;
      var button = target.closest(".bcd-btn");

      if (button === s.close) {
        dismiss(false);
        return;
      }

      if (event.detail !== 0 && performance.now() < s.clickAfter) return;

      if (button === s.prev) {
        step(s, -1);
      } else if (button === s.next) {
        step(s, 1);
      } else if (button === s.flip) {
        turn(s);
      } else if (target.closest(".bcd-pack")) {
        if (target.closest(".bcd-scroll .bcd-page")) return;
        turn(s);
      } else if (!target.closest(".bcd-controls")) {
        dismiss(false);
      }
    }

    function down(event) {
      if (s !== active || s.closing ||
          !event.isPrimary || event.button !== 0) return;

      s.suppress = false;

      var button = event.target.closest(".bcd-btn");

      if (button) {
        var coming = (button === s.prev || button === s.next) && button.dataset.id;
        if (coming && own(data, coming)) {
          ahead = { id: coming, dealt: true, pack: createPack(coming, true) };
        }
        return;
      }

      if (event.target.closest(".bcd-scroll .bcd-page")) return;

      var card = !!event.target.closest(".bcd-pack");

      s.pointer = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        time: performance.now(),
        card: card,
        axis: "",
        moved: false,
        captured: false
      };

      if (card) light(s, event.clientX, event.clientY);
    }

    function move(event) {
      if (s !== active || s.closing || !event.isPrimary) return;

      var p = s.pointer;

      if (!p || p.id !== event.pointerId) {
        if (event.pointerType === "mouse" && !event.buttons) {
          light(s, event.clientX, event.clientY);
        }
        return;
      }

      var dx = event.clientX - p.x;
      var dy = event.clientY - p.y;
      var ax = Math.abs(dx);
      var ay = Math.abs(dy);

      if (Math.max(ax, ay) > 9) {
        p.moved = true;
        s.suppress = true;

        if (!p.captured) {
          try {
            s.layer.setPointerCapture(event.pointerId);
            p.captured = true;
          } catch (error) {}
        }
      }

      if (!p.axis) {
        if (dy > 46 && ay > ax * 1.18) {
          p.axis = "down";
        } else if (p.card && ax > 56 && ax > ay * 1.12) {
          p.axis = "side";
        }

        if (p.axis) {
          resetLight(s);
          cancelFlight(s);
          resetDrag(s);
        }
      }

      if (!p.axis) {
        if (p.card) light(s, event.clientX, event.clientY);
        return;
      }

      if (s.reduced) return;

      if (p.axis === "down") {
        var downDistance = clamp((dy - 46) * .63, 0, 145);
        s.pack.style.transform = translate(0, downDistance);
        s.controls.style.opacity = String(clamp(1 - downDistance / 24, 0, 1));
      } else {
        var sideDistance = Math.sign(dx) *
          clamp((ax - 56) * .48, 0, Math.min(96, s.coverW * .27));
        s.pack.style.transform = translate(sideDistance, 0);
      }
    }

    function end(event) {
      var p = s.pointer;
      if (!p || p.id !== event.pointerId) return;

      s.pointer = null;

      var dx = event.clientX - p.x;
      var dy = event.clientY - p.y;
      var dt = Math.max(1, performance.now() - p.time);
      var ax = Math.abs(dx);
      var ay = Math.abs(dy);

      if (p.moved || Math.max(ax, ay) > 9) s.suppress = true;

      if (event.pointerType !== "mouse" || p.axis) resetLight(s);

      if (event.type === "pointercancel") {
        snapBack(s);
        return;
      }

      if ((p.axis === "down" || !p.axis) &&
          dy > 0 && ay > ax * 1.14 &&
          (dy > Math.min(90, s.h * .17) || (dy > 46 && dy / dt > .55))) {
        dismiss(false);
        return;
      }

      if (p.card && (p.axis === "side" || !p.axis) &&
          ax > 56 && ax > ay * 1.08) {
        if (performance.now() >= s.navAfter && available().length > 1) {
          step(s, dx < 0 ? 1 : -1);
          return;
        }
      }

      snapBack(s);
    }

    function leave(event) {
      if (!s.pointer && event.pointerType === "mouse") resetLight(s);
    }

    function key(event) {
      if (s !== active) return;

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        dismiss(false);
        return;
      }

      if (event.key === "Tab") {
        var list = focusables(s);
        var index = list.indexOf(document.activeElement);
        var next = event.shiftKey ? index - 1 : index + 1;

        if (index === -1) next = event.shiftKey ? list.length - 1 : 0;

        event.preventDefault();
        focusWithoutScroll(list[(next + list.length) % list.length]);
        return;
      }

      if (s.closing) return;

      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        if (!event.repeat) step(s, event.key === "ArrowLeft" ? -1 : 1);
      }
    }

    function keepFocus(event) {
      if (s === active && !s.layer.contains(event.target)) {
        focusWithoutScroll(s.close);
      }
    }

    function resize() {
      if (s.resizeFrame || s !== active) return;

      s.resizeFrame = requestAnimationFrame(function () {
        s.resizeFrame = 0;
        if (s !== active) return;

        if (s.closing) {
          retargetHome(s);
          return;
        }

        resetLight(s);
        sizeStage(s);
      });
    }

    function motionChanged() {
      if (s !== active) return;

      s.reduced = motion.matches;
      s.layer.classList.toggle("bcd-reduced", s.reduced);
      resetLight(s);
      resetDrag(s);

      if (s.reduced) {
        stopTrace(s);
        clearTimeout(s.revealTimer);
        s.pack.classList.add("bcd-revealed");
        removeRetiring(s);

        if (s.closing) {
          completeVisualClose(s);
        } else {
          cancelFlight(s);
          cancel(s.notesAnimation);
        }
      }
    }

    s.layer.addEventListener("click", onClick);
    s.layer.addEventListener("pointerdown", down);
    s.layer.addEventListener("pointermove", move);
    s.layer.addEventListener("pointerup", end);
    s.layer.addEventListener("pointercancel", end);
    s.layer.addEventListener("pointerleave", leave);

    document.addEventListener("keydown", key, true);
    document.addEventListener("focusin", keepFocus, true);
    window.addEventListener("resize", resize);

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", resize);
    }

    if (window.ResizeObserver) {
      s.observer = new ResizeObserver(resize);
      s.observer.observe(s.space);
    }

    if (motion.addEventListener) {
      motion.addEventListener("change", motionChanged);
    } else {
      motion.addListener(motionChanged);
    }

    s.unbind = function () {
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("focusin", keepFocus, true);
      window.removeEventListener("resize", resize);

      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", resize);
      }

      if (s.observer) s.observer.disconnect();

      if (motion.removeEventListener) {
        motion.removeEventListener("change", motionChanged);
      } else {
        motion.removeListener(motionChanged);
      }

      if (s.resizeFrame) cancelAnimationFrame(s.resizeFrame);
      if (s.lightFrame) cancelAnimationFrame(s.lightFrame);

      s.layer.removeEventListener("click", onClick);
      s.layer.removeEventListener("pointerdown", down);
      s.layer.removeEventListener("pointermove", move);
      s.layer.removeEventListener("pointerup", end);
      s.layer.removeEventListener("pointercancel", end);
      s.layer.removeEventListener("pointerleave", leave);
    };
  }

  /*
   * One owned history entry per open session.
   * Browsing neighbours never pushes another entry.
   */

  function marker(state) {
    var value = state && state[stateKey];

    return value && typeof value === "object" &&
      typeof value.token === "string" &&
      typeof value.id === "string" ? value : null;
  }

  function currentMarker() {
    return marker(history.state);
  }

  function setRestoration(mode) {
    if (!("scrollRestoration" in history)) return;
    try {
      history.scrollRestoration = mode;
    } catch (error) {}
  }

  function pushEntry(s) {
    var token = "bcd-" + Date.now().toString(36) + "-" + (++serial);
    var entry = {};

    if (history.state && typeof history.state === "object") {
      Object.keys(history.state).forEach(function (key) {
        entry[key] = history.state[key];
      });
    }

    entry[stateKey] = {
      token: token,
      id: s.id,
      x: s.scrollX,
      y: s.scrollY,
      mode: s.restoreMode
    };

    try {
      setRestoration("manual");
      history.pushState(entry, "", location.href);
      s.token = token;
      remembered.set(token, s.id);
    } catch (error) {
      s.token = null;
      setRestoration(s.restoreMode);
    }
  }

  function show(id, opener, historyEntry) {
    if (!own(data, id)) return;

    var source = findCard(id);
    if (source && !publicCard(source)) return;

    if (active) {
      if (active.closing) {
        queued = { id: id, opener: opener, entry: historyEntry };
      } else {
        change(active, id, 1);
      }
      return;
    }

    var layer = makeLayer();
    var now = performance.now();
    var reduced = motion.matches;

    var s = {
      id: id,
      opener: opener || source || document.activeElement,
      openerId: source ? source.dataset.id : id,
      layer: layer,
      space: layer.querySelector(".bcd-space"),
      dim: layer.querySelector(".bcd-dim"),
      stage: layer.querySelector(".bcd-stage"),
      controls: layer.querySelector(".bcd-controls"),
      close: layer.querySelector(".bcd-close"),
      prev: layer.querySelector(".bcd-prev"),
      next: layer.querySelector(".bcd-next"),
      flip: layer.querySelector(".bcd-flip"),
      reduced: reduced,
      spread: false,
      turned: false,
      closing: false,
      token: historyEntry ? historyEntry.token : null,
      historyDone: false,
      animationDone: false,
      scrollX: historyEntry && Number.isFinite(historyEntry.x) ?
        historyEntry.x : window.pageXOffset,
      scrollY: historyEntry && Number.isFinite(historyEntry.y) ?
        historyEntry.y : window.pageYOffset,
      restoreMode: historyEntry && historyEntry.mode ?
        historyEntry.mode :
        ("scrollRestoration" in history ? history.scrollRestoration : "auto"),
      resizeFrame: 0,
      lightFrame: 0,
      pointer: null,
      suppress: false,
      turnAfter: now + (reduced ? 150 : 430),
      clickAfter: now + 265,
      navAfter: now + (reduced ? 140 : 275),
      homeGeneration: 0,
      traceTimer: 0,
      revealTimer: 0
    };

    active = s;

    if (historyEntry) {
      setRestoration("manual");
      remembered.set(historyEntry.token, id);
    } else {
      pushEntry(s);
    }

    lockPage(s);

    layer.classList.toggle("bcd-reduced", reduced);
    layer.setAttribute("aria-label", data[id].name);

    s.pack = takeAhead(id, false) || createPack(id, false);
    body.appendChild(layer);
    cacheDepth(s);
    markVisited(id);
    /* The stage is measured while it is still empty, so the card itself is styled and laid out once. */
    sizeStage(s);
    s.stage.appendChild(s.pack);
    fit(s);
    s.pack.querySelectorAll(".bcd-art").forEach(function (image) {
      image.src = image.getAttribute("src");
    });
    bind(s);

    enter(s);
    reveal(s, false);
    sharpen(s, s.pack, id, data[id]);

    focusWithoutScroll(s.close);

    if (document.fonts && document.fonts.ready && document.fonts.status !== "loaded") {
      document.fonts.ready.then(function () {
        if (active !== s || s.closing) return;
        fit(s);
        updateNav(s);
      });
    }
  }

  function finish(s) {
    if (s !== active || !s.historyDone || !s.animationDone) return;

    clearTimeout(s.historyTimer);
    clearTimeout(s.homeTimer);
    clearTimeout(s.revealTimer);
    stopTrace(s);
    cancel(s.homeAnimation);
    cancel(s.meltAnimation);
    cancel(s.originAnimation);
    cancel(s.flight);
    cancel(s.snap);

    s.unbind();
    cleanOrigins();
    s.layer.remove();
    active = null;

    unlockPage(s);
    setRestoration(s.restoreMode);

    var next = queued;
    queued = null;

    if (next) {
      var current = currentMarker();

      if (next.entry &&
          (!current || current.token !== next.entry.token)) {
        return;
      }

      open(next.id, findCard(next.id) || next.opener, next.entry);
    }
  }

  function completeVisualClose(s) {
    if (s !== active || s.animationDone) return;

    s.homeGeneration++;
    clearTimeout(s.homeTimer);
    cancel(s.homeAnimation);
    cancel(s.meltAnimation);
    cancel(s.originAnimation);

    s.pack.style.opacity = "0";
    s.dim.style.opacity = "0";
    s.controls.style.opacity = "0";
    s.close.style.opacity = "0";

    cleanOrigins();

    s.animationDone = true;
    finish(s);
  }

  /*
   * The original wall print fades back in underneath the last part
   * of the flight. No cloned wall card needs to replace the real one.
   */

  function homeFlight(s, remaining) {
    if (s !== active || !s.closing || s.animationDone) return;

    var pack = s.pack;
    var computed = getComputedStyle(pack);
    var startTransform = computed.transform;
    var startOpacity = Number(computed.opacity);
    var generation = ++s.homeGeneration;

    cancel(s.homeAnimation);
    cancel(s.meltAnimation);
    cancel(s.originAnimation);
    cancel(s.flight);
    cancel(s.snap);

    s.flight = null;
    s.snap = null;

    var destinationCard = findCard(s.id);
    if (!publicCard(destinationCard)) {
      destinationCard = findCard(s.openerId);
    }

    if (!publicCard(destinationCard)) destinationCard = null;

    if (s.origin !== destinationCard) {
      clearOrigin(s);
      s.origin = destinationCard;
    }

    if (destinationCard) {
      destinationCard.classList.add("bcd-still");
    }

    var destination = wallTransform(s, destinationCard, true);
    var duration = Math.max(70, remaining);
    var homeShare = duration > 180 ? .73 : .42;

    if (destinationCard) {
      destinationCard.classList.remove("bcd-origin");

      s.originAnimation = run(destinationCard, [
        { opacity: 0, offset: 0 },
        { opacity: 0, offset: homeShare },
        { opacity: 1, offset: 1 }
      ], duration, "linear");
    }

    function done() {
      if (s !== active || generation !== s.homeGeneration) return;
      completeVisualClose(s);
    }

    if (s.reduced) {
      s.homeAnimation = fade(pack, startOpacity, 0, duration, done);
      return;
    }

    s.homeAnimation = run(pack, [
      {
        transform: startTransform === "none" ?
          "translate3d(0,0,0) scale(1)" : startTransform
      },
      {
        transform: destination || "translate3d(0,32px,0) scale(.79)"
      }
    ], duration, "cubic-bezier(.48,.025,.3,1)", done);

    /* The card stays solid while it travels and only melts into the wall card when it is back in its place. */
    cancel(s.meltAnimation);
    s.meltAnimation = run(pack, [
      { opacity: startOpacity },
      { opacity: 0 }
    ], duration * (destination ? .24 : .7), "linear", null,
    duration * (destination ? .76 : .3));
  }

  function retargetHome(s) {
    if (s !== active || !s.closing || !s.homeStarted ||
        s.animationDone || s.reduced) return;

    var remaining = s.homeEnd - performance.now();

    if (remaining > 55) homeFlight(s, remaining);
    else completeVisualClose(s);
  }

  function consumeEntry(s, fromHistory) {
    var here = currentMarker();

    if (fromHistory || !s.token || !here || here.token !== s.token) {
      s.historyDone = true;
      finish(s);
      return;
    }

    try {
      history.back();
    } catch (error) {
      s.historyDone = true;
      finish(s);
      return;
    }

    /*
     * Never issue a second back. A delayed popstate may arrive after
     * the visible animation, especially during a browser gesture.
     */
    s.historyTimer = window.setTimeout(function () {
      if (s !== active || s.historyDone) return;
      var current = currentMarker();

      if (!current || current.token !== s.token) {
        s.historyDone = true;
        finish(s);
      } else {
        /*
         * A browser may decline traversal. Restore interaction rather
         * than leaving an invisible modal over the page. Retain the
         * owned entry, so the next close can consume it safely.
         */
        s.historyDone = true;
        finish(s);
      }
    }, 1800);
  }

  function dismiss(fromHistory) {
    ticket++;

    var s = active;

    if (!s) {
      queued = null;
      return;
    }

    if (s.closing) {
      if (fromHistory) {
        s.historyDone = true;
        finish(s);
      }
      return;
    }

    s.closing = true;
    clearTimeout(s.restTimer);
    root.classList.remove("bcard-rest");
    s.layer.classList.add("bcd-closing");
    s.pointer = null;

    resetLight(s);
    stopTrace(s);
    clearTimeout(s.revealTimer);
    removeRetiring(s);

    var current = getComputedStyle(s.pack);
    var heldTransform = current.transform;
    var heldOpacity = current.opacity;

    cancel(s.flight);
    cancel(s.snap);
    cancel(s.notesAnimation);
    cancel(s.dimAnimation);
    cancel(s.closeAnimation);
    cancel(s.controlsAnimation);

    s.pack.style.transform = heldTransform === "none" ? "" : heldTransform;
    s.pack.style.opacity = heldOpacity;

    fadeTo(s.controls, 0, s.reduced ? 85 : 95);
    fadeTo(s.close, 0, s.reduced ? 85 : 95);

    if (s.spread) {
      fadeTo(s.pack.querySelector(".bcd-notes"), 0, s.reduced ? 125 : 175);
    }

    var delay = s.reduced ? 0 : 100;
    var duration = s.reduced ? 150 : 375;

    fadeTo(s.dim, 0, delay + duration);

    if (!s.reduced) {
      /*
       * An interrupted ink reveal still flies home as the full-colour
       * front, never as a half-printed silhouette.
       */
      s.pack.classList.add("bcd-revealed");
    }

    s.homeTimer = window.setTimeout(function () {
      if (s !== active || s.animationDone) return;

      s.turned = false;
      updateSides(s);

      s.homeStarted = true;
      s.homeEnd = performance.now() + duration;

      homeFlight(s, duration);
    }, delay);

    consumeEntry(s, fromHistory);
  }

  function open(id, opener, historyEntry) {
    if (typeof id !== "string" || !id) return;

    var source = findCard(id);
    if (source && !publicCard(source)) return;

    if (active && active.closing) {
      queued = { id: id, opener: opener, entry: historyEntry || null };
      return;
    }

    var current = ++ticket;

    function ready() {
      if (current !== ticket || !own(data, id)) return;

      if (historyEntry) {
        var here = currentMarker();
        if (!here || here.token !== historyEntry.token) return;
      }

      var freshSource = findCard(id);

      if (freshSource && !publicCard(freshSource)) return;

      show(id, freshSource || opener, historyEntry);
    }

    if (data) {
      ready();
    } else {
      getData().then(ready).catch(function () {
        if (current === ticket && opener && opener.isConnected) {
          focusWithoutScroll(opener);
        }
      });
    }
  }

  /*
   * A single delegated activation handler survives every wall rebuild.
   * There are no wall pointer, touchmove or touchstart handlers.
   */

  function activate(event) {
    var target = event.target;
    if (!target || !target.closest) return;

    var card = target.closest(".bk[data-id]");
    if (!card || !wall.contains(card) || !publicCard(card)) return;

    if (event.type === "keydown") {
      if (event.key !== "Enter" &&
          event.key !== " " &&
          event.key !== "Spacebar") return;

      event.preventDefault();
      if (event.repeat) return;
    } else {
      if (event.button !== 0 || event.defaultPrevented) return;
    }

    if (active && !active.closing) return;

    var id = card.dataset.id;
    var here = currentMarker();

    open(id, card, here && !active ? here : null);
  }

  /*
   * A finger resting on a card already fetches his big picture and lays the card out of sight, so the tap itself
   * has almost nothing left to do. A swipe cancels it (the browser sends pointercancel when it starts to scroll).
   */
  wall.addEventListener("pointerdown", function (event) {
    var card = event.target.closest && event.target.closest(".bk[data-id]");
    if (!card || !data || active || !publicCard(card) || !own(data, card.dataset.id)) return;
    var id = card.dataset.id;

    clearTimeout(aheadTimer);
    ahead = null;
    aheadTimer = window.setTimeout(function () {
      if (active) return;
      large = new Image();
      large.src = src(id, 960, data[id].v);
      if (large.decode) large.decode().catch(function () {});
      ahead = { id: id, dealt: false, pack: createPack(id, false) };
      aheadTimer = window.setTimeout(function () { ahead = null; }, 1500);
    }, 45);
  }, { passive: true });

  window.addEventListener("pointercancel", function () {
    clearTimeout(aheadTimer);
    ahead = null;
  }, { passive: true });

  wall.addEventListener("click", activate);
  wall.addEventListener("keydown", activate);

  /*
   * Marks belong to IDs rather than to a particular set of wall nodes.
   * Ignore our own marker mutations to avoid an observer feedback loop.
   */

  if (window.MutationObserver) {
    var wallObserver = new MutationObserver(function (records) {
      var relevant = records.some(function (record) {
        var nodes = Array.prototype.slice.call(record.addedNodes)
          .concat(Array.prototype.slice.call(record.removedNodes));

        return nodes.some(function (item) {
          return item.nodeType === 1 && !item.classList.contains("bcd-mark");
        });
      });

      if (!relevant) return;

      refreshMarks();

      var s = active;
      if (!s || s.animationDone) return;

      if (s.closing) {
        if (s.homeStarted) retargetHome(s);
        else setOrigin(s);
      } else {
        setOrigin(s);
        updateNav(s);
      }
    });

    wallObserver.observe(wall, {
      childList: true,
      subtree: true
    });
  }

  window.addEventListener("popstate", function (event) {
    var entry = marker(event.state);
    var s = active;

    if (s) {
      if (s.closing) {
        if (entry && entry.token !== s.token) {
          queued = {
            id: remembered.get(entry.token) || entry.id,
            opener: findCard(entry.id),
            entry: entry
          };
        } else if (entry && entry.token === s.token) {
          /*
           * Forward can win a race with the return animation.
           * Finish this instance, then restore that owned entry.
           */
          queued = {
            id: remembered.get(entry.token) || entry.id,
            opener: findCard(entry.id),
            entry: entry
          };
        }

        s.historyDone = true;
        finish(s);
        return;
      }

      if (entry && entry.token === s.token) return;

      if (entry) {
        queued = {
          id: remembered.get(entry.token) || entry.id,
          opener: findCard(entry.id),
          entry: entry
        };
      }

      dismiss(true);
      return;
    }

    if (entry) {
      var id = remembered.get(entry.token) || entry.id;
      open(id, findCard(id), entry);
    } else {
      ticket++;
      queued = null;
    }
  });

  window.addEventListener("pageshow", function (event) {
    if (!event.persisted) return;

    refreshMarks();

    var entry = currentMarker();

    if (active && (!entry || entry.token !== active.token)) {
      dismiss(true);
    } else if (active && !active.closing) {
      resetLight(active);
      sizeStage(active);
    } else if (!active && entry) {
      var id = remembered.get(entry.token) || entry.id;
      open(id, findCard(id), entry);
    }
  });

  window.BCARD = {
    open: function (id) {
      var here = currentMarker();
      open(id, findCard(id), here && !active ? here : null);
    },
    close: function () {
      queued = null;
      dismiss(false);
    }
  };

  getData().catch(function () {
    /* Retry on a subsequent activation. */
  });

  /* The paper and paint of the card come from the site's own small textures: have them ready before the first tap. */
  (window.requestIdleCallback || window.setTimeout)(function () {
    warm = ["/lh17/paint_v", "/lh17/paint_b", (window.matchMedia("(max-aspect-ratio: 2/3)").matches ? "/lh17/dust" : "/css/glass/ui/dust"), "/css/glass/ui/paper", "/css/glass/ui/brush1"].map(function (name) {
      var image = new Image();
      image.src = name + ".webp";
      return image;
    });
  });

  var initialEntry = currentMarker();

  if (initialEntry) {
    open(initialEntry.id, findCard(initialEntry.id), initialEntry);
  }
}());