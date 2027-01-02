// Search bar for every admin page (owner 01-01: "a search bar as well in the general UI so people can find stuff easily").
// The list it searches is /admin/search-index.json, written by tools/admin/build.py from the pages themselves. That script also puts this file on every admin page.
// Where it sits: [data-admin-search] if the page has one, else a bar above the page. It only appears after sign-in. Rows marked admin-only are left out for team members.
(function () {
  'use strict';
  const INDEX = document.currentScript.dataset.index, CR = !!document.getElementById('sidenav');   // CR = the Control Room itself: tabs open without a page load
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9#]+/g, ' ').trim();
  const ICON = {Page: 'M4 4h16v16H4zM4 9h16', Section: 'M4 6h16M4 12h10M4 18h13', Link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1', Resources: 'M4 5h16v14H4zM4 15l4.5-4.5 4 4 2.5-2.5 5 5', Font: 'M5 19L12 5l7 14M8 14h8', Film: 'M4 5h16v14H4zM10 9l5 3-5 3z', Boki: 'M12 21c4 0 6.5-3 6.5-7S15.500 3 12 3 5.500 10 5.500 14 8 21 12 21z'};
  const BONUS = {Logo: 12, Page: 10, Hunter: 9, Resources: 8, Colour: 5, Font: 5, Film: 5, Screenshot: 5, Boki: 4, Link: 3, Section: 0};
  const CSS = `
.as{position:relative;flex:1 1 260px;max-width:440px;min-width:0;font:14px/1.4 -apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,Helvetica,Arial,sans-serif;text-align:left;letter-spacing:0;
--sf:var(--surface,#211d1a);--sf2:var(--surface2,#2c2723);--tx:var(--ink,#f3eee8);--mu:var(--muted,#b5aba1);--ln:var(--line2,#4a423b);--ac:var(--accent,#e2b3a2)}
.as *{box-sizing:border-box}
.as.own{margin:12px auto;padding:0 14px;max-width:560px}
.as .as-in{width:100%;height:36px;min-height:0;margin:0;padding:0 36px;border:1px solid var(--ln);border-radius:8px;background:var(--sf);color:var(--tx);font:inherit;-webkit-appearance:none;appearance:none}
.as .as-in::placeholder{color:var(--mu);opacity:1}
.as .as-in::-webkit-search-cancel-button{display:none}
.as .as-in:focus{outline:2px solid var(--ac);outline-offset:0;border-color:var(--ac)}
.as-gl{position:absolute;left:11px;top:10px;width:16px;height:16px;stroke:var(--mu);fill:none;stroke-width:2;stroke-linecap:round;pointer-events:none}
.as-k{position:absolute;right:8px;top:7px;min-width:22px;height:22px;display:grid;place-items:center;border:1px solid var(--ln);border-radius:5px;color:var(--mu);font-size:13px;line-height:1;pointer-events:none}
.as.has .as-k,.as.open .as-k{display:none}
.as .as-x{display:none;position:absolute;right:0;top:0;width:36px;height:36px;min-height:0;padding:0;border:0;background:none;color:var(--mu);font-size:15px;cursor:pointer}.as.has .as-x{display:block}
.as-p{display:none;position:absolute;z-index:70;top:calc(100% + 6px);left:0;width:max(100%,min(560px,calc(100vw - 32px)));max-height:min(64dvh,560px);overflow-y:auto;overscroll-behavior:contain;padding:6px;border:1px solid var(--ln);border-radius:12px;background:var(--sf);color:var(--tx);box-shadow:0 12px 32px rgba(0,0,0,.28)}
.as.open .as-p{display:block}
.as-r{display:flex;align-items:center;border-radius:8px}.as-r.on{background:var(--sf2);box-shadow:inset 3px 0 0 var(--ac)}
.as-r a{color:inherit;text-decoration:none}
.as-r .as-a{flex:1 1 auto;min-width:0;display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:10px;align-items:center;padding:6px 8px;min-height:48px}
.as-t{width:44px;height:36px;border-radius:6px;overflow:hidden;display:grid;place-items:center;background:var(--sf2)}.as-t img{width:100%;height:100%;object-fit:cover;display:block}.as-t img.fit{object-fit:contain;padding:2px}.as-t svg{width:18px;height:18px;stroke:var(--mu);fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.as-n{min-width:0}.as-n b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.as-n span{display:block;font-size:13px;color:var(--mu);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.as-c{font-size:13px;color:var(--mu);white-space:nowrap}
.as-r .as-d{flex:none;width:44px;height:44px;display:grid;place-items:center;border-radius:8px}.as-d svg{width:18px;height:18px;stroke:var(--ac);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.as-d:hover{background:var(--sf2)}
.as-m{padding:8px 10px;font-size:13px;color:var(--mu)}.as-m b{color:var(--tx)}.as-m a{color:var(--ac)}
.topbar:has(.as.open){z-index:25}
@media (max-width:899px){.topbar{flex-wrap:wrap}.topbar .as{order:9;flex:1 0 100%;max-width:none}.as .as-in{height:44px;font-size:16px}.as-gl{top:14px}.as .as-x{width:44px;height:44px}.as-k{display:none}.as-p{width:100%;max-height:54dvh}}`;

  let rows = null, loading = null, role = null, box, inp, pan, shown = [], at = 0;

  // ---------------------------------------------------------------- what this person may open
  const admin = () => role === 'owner' || role === 'admin';
  function mayOpen(e) {
    if (e.a && !admin()) return false;
    if (CR && e.tab && typeof ENDPOINT !== 'undefined' && !ENDPOINT[e.tab] && !e.own) return false;   // the Control Room's own list of tabs for this role has the last word
    return true;
  }
  function load() {
    return loading || (loading = fetch(INDEX).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(j => {
      const all = j.rows;
      // a tab that was added after the last build is still found
      if (CR && typeof SECTIONS !== 'undefined') for (const s of SECTIONS) if (!all.some(e => e.k === 'Page' && e.tab === s[0])) all.push({t: s[1], k: 'Page', h: s[4] || '/admin/#' + s[0], tab: s[0]});
      rows = all.filter(mayOpen); rows.forEach((e, n) => { e.n = n; e.T = norm(e.t); e.tw = e.T.split(' '); e.qw = norm(e.q).split(' ').filter(Boolean); e.dw = norm(e.d).split(' ').filter(Boolean); });
    }).catch(() => { loading = null; rows = null; }));
  }

  // ---------------------------------------------------------------- matching
  function dist(a, b, max) {   // letters wrong, missing, extra or swapped
    if (Math.abs(a.length - b.length) > max) return 9;
    let p2 = [], p = Array.from({length: b.length + 1}, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const c = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) {
        c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
        low = Math.min(low, c[j]);
      }
      if (low > max) return 9; p2 = p; p = c;
    }
    return p[b.length];
  }
  function word(tok, w, loose) {
    if (w === tok) return 100; if (w.startsWith(tok)) return 88 - Math.min(18, w.length - tok.length);
    if (tok.length >= 3 && w.includes(tok)) return 52;
    if (!loose || tok.length < 4) return 0;
    const max = tok.length > 6 ? 2 : 1; let d = dist(tok, w, max); if (w.length > tok.length) d = Math.min(d, dist(tok, w.slice(0, tok.length), max));
    return d <= max ? 42 - 10 * d : 0;
  }
  function find(q) {
    const toks = norm(q).split(' ').filter(Boolean); if (!toks.length || !rows) return [];
    const run = loose => rows.map(e => {
      let sum = 0;
      for (const t of toks) {
        let b = 0; for (const w of e.tw) b = Math.max(b, word(t, w, loose)); for (const w of e.qw) b = Math.max(b, .75 * word(t, w, loose)); for (const w of e.dw) b = Math.max(b, .35 * word(t, w, false));
        if (!b) return null; sum += b;
      }
      return {e, s: sum / toks.length + (BONUS[e.k] || 0) + (e.T.startsWith(toks.join(' ')) ? 12 : 0) + (e.T === toks.join(' ') ? 20 : 0) + (e.b && toks.some(t => e.b.startsWith(t)) ? 30 : 0)};
    }).filter(Boolean).sort((x, y) => y.s - x.s || x.e.n - y.e.n).map(x => x.e);
    const hit = run(false); return hit.length ? hit : run(true);   // spelling mistakes only count when nothing matches as typed
  }

  // ---------------------------------------------------------------- drawing
  const href = e => CR ? e.h.replace(/^\/admin\/(?=#)/, '') : e.h;
  const thumb = e => e.c ? `<span class="as-t" style="background:${esc(e.c)}"></span>` : e.p ? `<span class="as-t"><img src="${esc(e.p)}" alt=""${e.k === 'Logo' || e.k === 'Boki' ? ' class="fit"' : ''}></span>` : `<span class="as-t"><svg viewBox="0 0 24 24"><path d="${ICON[e.k] || ICON.Page}"/></svg></span>`;
  function draw() {
    const q = inp.value.trim(); box.classList.toggle('has', !!inp.value);
    if (!rows) { pan.innerHTML = `<div class="as-m">${loading ? 'Loading' : 'Search could not load. Close it and try again.'}</div>`; shown = []; return aria(); }
    const all = q ? find(q) : rows.filter(e => e.top), max = innerWidth < 720 ? 8 : 12; shown = all.slice(0, max); at = 0;
    pan.innerHTML = (q ? '' : '<div class="as-m">Often needed</div>') + shown.map((e, i) => `<div class="as-r" id="as-o${i}" role="option" data-i="${i}"><a class="as-a" tabindex="-1" href="${esc(href(e))}"${/^https?:/.test(e.h) ? ' target="_blank" rel="noopener"' : ''}>${thumb(e)}<span class="as-n"><b>${esc(e.t)}</b>${e.d ? `<span>${esc(e.d)}</span>` : ''}</span><span class="as-c">${esc(e.k)}</span></a>${
      e.f ? `<a class="as-d" tabindex="-1" href="${esc(e.f)}" download="${esc(e.dl)}" title="Download" aria-label="Download ${esc(e.t)}"><svg viewBox="0 0 24 24"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg></a>` : ''}</div>`).join('')
      + (all.length > max ? `<div class="as-m">${all.length - max} more. Type more letters to narrow it down.</div>` : '')
      + (q && !all.length ? `<div class="as-m"><b>Nothing found for "${esc(q)}".</b><br>Try one short word, or look through <a href="${CR ? '' : '/admin/'}#resources">Resources</a> and <a href="${CR ? '' : '/admin/'}#links">Links</a>.</div>` : '');
    pan.scrollTop = 0; aria();
  }
  function aria() {
    pan.querySelectorAll('.as-r').forEach((r, i) => { r.classList.toggle('on', i === at); r.setAttribute('aria-selected', i === at); });
    const on = box.classList.contains('open') && shown.length; if (on) inp.setAttribute('aria-activedescendant', 'as-o' + at); else inp.removeAttribute('aria-activedescendant');
    inp.setAttribute('aria-expanded', String(box.classList.contains('open')));
  }
  function open() { if (box.classList.contains('open')) return; box.classList.add('open'); const l = rows ? null : load(); draw(); if (l) l.then(() => box.classList.contains('open') && draw()); }
  function close() { box.classList.remove('open'); aria(); }
  function picked(e, ev) {   // a click or Enter on a result
    close(); inp.blur();
    if (ev && (ev.ctrlKey || ev.metaKey || ev.shiftKey)) return;
    inp.value = ''; box.classList.remove('has');
    if (CR && e.h.startsWith('/admin/#') && e.h.slice(7) === location.hash) scrollTo(0, 0);
  }

  function mount() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    box = document.createElement('div'); box.className = 'as'; box.setAttribute('role', 'search');
    box.innerHTML = `<svg class="as-gl" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg><input class="as-in" type="search" placeholder="Search" title="Press / or Ctrl+K" aria-label="Search the admin" role="combobox" aria-expanded="false" aria-controls="as-p" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"><span class="as-k" aria-hidden="true">/</span><button type="button" class="as-x" aria-label="Clear" tabindex="-1">✕</button><div class="as-p" id="as-p" role="listbox" aria-label="Results"></div>`;
    inp = box.querySelector('input'); pan = box.querySelector('.as-p');
    const slot = document.querySelector('[data-admin-search]'); if (slot) slot.replaceWith(box); else { box.classList.add('own'); document.getElementById('app').prepend(box); }
    inp.addEventListener('focus', open); inp.addEventListener('click', open); inp.addEventListener('input', () => { open(); draw(); });
    for (const k of ['keyup', 'keypress']) inp.addEventListener(k, e => e.stopPropagation());
    inp.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') return;
      e.stopPropagation();   // the page's own keys stay quiet while someone types here
      if (e.isComposing) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!box.classList.contains('open')) return open(); if (!shown.length) return; at = (at + (e.key === 'ArrowDown' ? 1 : shown.length - 1)) % shown.length; aria(); pan.querySelectorAll('.as-r')[at].scrollIntoView({block: 'nearest'}); }
      else if (e.key === 'Enter') { e.preventDefault(); const r = box.classList.contains('open') && pan.querySelectorAll('.as-r .as-a')[at]; if (r) r.click(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); inp.blur(); }
    });
    box.querySelector('.as-x').onclick = () => { inp.value = ''; inp.focus(); open(); draw(); };
    pan.addEventListener('mousemove', e => { const r = e.target.closest('.as-r'); if (r && +r.dataset.i !== at) { at = +r.dataset.i; aria(); } });
    pan.addEventListener('mousedown', e => e.preventDefault());   // keep the cursor in the box until the click lands
    pan.addEventListener('click', e => { const a = e.target.closest('a'); if (!a || a.classList.contains('as-d')) return; const r = a.closest('.as-r'); if (r) picked(shown[+r.dataset.i], e); else close(); });
    document.addEventListener('pointerdown', e => { if (!box.contains(e.target)) close(); });
    addEventListener('keydown', e => {
      const t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''));
      const k = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k', s = e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (!(k || s) || !box.offsetParent && getComputedStyle(box).position !== 'fixed') return;
      e.preventDefault(); inp.focus(); inp.select(); open();
    });
    (window.requestIdleCallback || setTimeout)(() => load());
  }

  // ---------------------------------------------------------------- only after sign-in
  async function who() {
    if (CR) return typeof me !== 'undefined' && me ? me.role : null;
    const Q = new URLSearchParams(location.search), A = Q.get('api'), local = !!(A && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/api$/.test(A));   // ?api= only for local testing, as on the other admin pages
    let t = null; try { t = (local && Q.get('token')) || localStorage.getItem('boki_admin_token'); } catch (e) {}
    try { const r = await fetch((local ? A : 'https://87-99-130-182.sslip.io/api') + '/me', {headers: {Accept: 'application/json', Authorization: 'Bearer ' + t}}); return ((await r.json()).user || {}).role || null; } catch (e) { return 'team'; }   // not known: show only what everyone may open
  }
  const app = document.getElementById('app'); if (!app) return;
  let busy = false;
  const check = async () => {
    if (busy || app.hidden || app.classList.contains('hide')) return; busy = true;
    const r = await who(); busy = false; if (!r) return;
    if (!box) { role = r; mount(); } else if (r !== role) { role = r; rows = null; loading = null; }   // somebody else signed in
  };
  new MutationObserver(check).observe(app, {attributes: true, attributeFilter: ['class', 'hidden']}); check();
})();
