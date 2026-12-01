/* Boki Model Room gate (/3d, /3d/boki/, /3d/v95/). Google sign-in replaces the old room password.
   The room data stays AES-GCM encrypted at rest. The admin auth API hands the master key only to a valid owner/admin/team
   session (GET /api/admin/3d-key, same Bearer token the admin pages keep in localStorage `boki_admin_token`). The key is
   imported as a non-extractable CryptoKey and never stored; nothing about it is written to localStorage or logged.
   Signed out: a "Sign in with Google" button (popup, so the visitor stays on this page). Signed in but not on the list: a clear
   message and a way to switch account.
   Use: RoomGate.start({ onKey: async function (cryptoKey) { ...decrypt manifest, boot the page... } });
   The page supplies #gmsg (status line), #gbtn (button holder) and #err (error line) inside its lock box. */
(function () {
  "use strict";
  var API = "https://87-99-130-182.sslip.io/api", TK = "boki_admin_token";
  try {   /* ?api= override for local testing only, same rule as the top bar and /admin/ */
    var qa = new URLSearchParams(location.search).get("api");
    if (qa && /^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(location.href) && /\/api$/.test(qa)) API = qa;
  } catch (e) {}
  function tok(v) { try { if (v === undefined) return localStorage.getItem(TK) || ""; if (v) localStorage.setItem(TK, v); else localStorage.removeItem(TK); } catch (e) {} return ""; }
  function $(id) { return document.getElementById(id); }
  function call(path, opts) {
    opts = opts || {}; var hd = { "Content-Type": "application/json" }, t = tok(); if (t) hd.Authorization = "Bearer " + t;
    return fetch(API + path, { method: opts.method || "GET", headers: hd, cache: "no-store", body: opts.body ? JSON.stringify(opts.body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); });
  }
  function b64(t) { return Uint8Array.from(atob(t), function (c) { return c.charCodeAt(0); }); }
  function say(msg, err) { var m = $("gmsg"), e = $("err"); if (m) m.textContent = msg || ""; if (e) e.textContent = err || ""; }
  function clearBtn() { var b = $("gbtn"); if (b) b.textContent = ""; return b; }

  var cfgP = null, gisP = null;
  function loadGis() {
    if (window.google && google.accounts) return Promise.resolve();
    return gisP = gisP || new Promise(function (ok, no) {
      var s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.defer = true;
      s.onload = function () { ok(); }; s.onerror = function () { gisP = null; no(new Error("Google sign-in did not load")); }; document.head.appendChild(s);
    });
  }

  function start(opts) {
    try { localStorage.removeItem("bmr"); } catch (e) {}   /* the old "remember password" copy; the password is retired */
    var busy = false;

    function signedOut(msg) {
      say(msg || "Sign in with Google to open the Model Room. It is open to the admin and team accounts.", "");
      var holder = clearBtn(); if (!holder) return;
      cfgP = cfgP || call("/config").catch(function () { return {}; });
      Promise.all([cfgP, loadGis()]).then(function (a) {
        var cfg = a[0];
        if (!cfg || !cfg.google_client_id) { say(msg || "Sign-in is not available right now.", "Sign-in is not available right now."); return; }
        google.accounts.id.initialize({ client_id: cfg.google_client_id, ux_mode: "popup", callback: function (resp) {
          say("Signing you in…", "");
          call("/signin/google", { method: "POST", body: { credential: resp.credential } }).then(function (r) {
            if (r.ok && r.token) { tok(r.token); open(); } else signedOut("Google sign-in was not accepted. Try again.");
          }, function () { signedOut("Could not reach the sign-in service. Try again."); });
        } });
        google.accounts.id.renderButton(holder, { theme: "filled_black", size: "large", shape: "pill", width: 280, text: "signin_with" });
      }).catch(function (e) { say(msg || "Sign in with Google to open the Model Room.", String(e && e.message || e)); });
    }

    function notAllowed(who) {
      say((who ? "Signed in as " + who + ", but this" : "This") + " account is not on the admin or team list, so it cannot open the Model Room.", "");
      var holder = clearBtn(); if (!holder) return;
      var b = document.createElement("button"); b.type = "button"; b.textContent = "Use a different Google account";
      b.onclick = function () { tok(""); try { if (window.google && google.accounts) google.accounts.id.disableAutoSelect(); } catch (e) {} signedOut(); };
      holder.appendChild(b);
    }

    function open() {
      if (busy) return; busy = true; clearBtn(); say("Checking your sign-in…", "");
      if (!tok()) { busy = false; signedOut(); return; }
      call("/admin/3d-key").then(function (j) {
        if (j._status === 401) { tok(""); busy = false; signedOut("Your sign-in expired. Sign in again."); return; }
        if (j._status === 403) { busy = false; call("/me").then(function (m) { notAllowed(m && m.user && (m.user.email || m.user.display)); }, function () { notAllowed(""); }); return; }
        if (j._status === 503) { busy = false; say("", "The Model Room key is not set up on the server yet."); return; }
        if (!j.ok || typeof j.key !== "string") { busy = false; say("", "Could not open the Model Room (" + (j.error || j._status || "no answer") + "). Reload to retry."); return; }
        return crypto.subtle.importKey("raw", b64(j.key), { name: "AES-GCM" }, false, ["decrypt"]).then(function (ck) { j.key = null; return opts.onKey(ck); })
          .then(function () { busy = false; say("", ""); }, function (x) { busy = false; say("", "The room failed to load: " + (x && x.message || x)); });
      }, function () { busy = false; say("", "Could not reach the sign-in service. Reload to retry."); });
    }

    open();
  }
  window.RoomGate = { start: start };
})();
