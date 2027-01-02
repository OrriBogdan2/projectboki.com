// Resources tab of the Control Room (owner 01-01: "a resource area with the project boki logo and other stuff for people to easily access").
// It only draws. WHAT it shows is /admin/resources.json, written by tools/admin/build.py from the files that are on the website: add things there, not here.
(function () {
  'use strict';
  const SITE = 'https://projectboki.com';   // a copied link always goes to the live site, also when this runs on a test server
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
  const size = b => b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
  const facts = f => [f.w ? `${f.w} x ${f.h}` : '', f.s ? `${f.s} s` : '', f.fmt, size(f.b)].filter(Boolean).join(', ');
  const full = u => u[0] === '/' ? SITE + u : u;
  const copyB = (text, label, cls) => `<button type="button" class="rs-b${cls ? ' ' + cls : ''}" data-copy="${esc(text)}">${esc(label)}</button>`;
  const downB = (f, label) => `<a class="rs-b go" href="${esc(f.f)}" download="${esc(f.dl)}">${esc(label)}</a>`;

  function pic(i) {
    if (i.color) return `<div class="rs-pic" style="background:${esc(i.color)}"></div>`;
    if (i.font) return `<div class="rs-pic rs-font" style="font-family:'${esc(i.font)}';font-weight:${i.wt || 400};font-style:${i.it ? 'italic' : 'normal'}"><span>Project Boki</span><small>Aa Bb Cc 123</small></div>`;
    if (i.video) return `<div class="rs-pic"><video controls preload="none" playsinline poster="${esc(i.pv)}" src="${esc(i.f)}"></video></div>`;
    return i.pv ? `<div class="rs-pic ${esc(i.bg || '')}"><img src="${esc(i.pv)}" alt="${esc(i.t)}" loading="lazy" decoding="async"></div>` : '';
  }
  function item(i) {
    const ext = i.href && /^https?:/.test(i.href);
    let btn = '', fact = '';
    if (i.color) { fact = `<code>${esc(i.color)}</code> <code>rgb(${esc(i.rgb)})</code>`; btn = copyB(i.color, 'Copy ' + i.color, 'go') + copyB(`rgb(${i.rgb})`, 'Copy RGB'); }
    else if (i.f) { fact = esc(facts(i)); btn = downB(i, 'Download') + copyB(full(i.f), 'Copy link'); }
    else if (i.href) { fact = esc(i.href.replace(/^https?:\/\//, '')); btn = `<a class="rs-b go" href="${esc(i.href.replace(/^\/admin\/(?=#)/, ''))}"${ext ? ' target="_blank" rel="noopener"' : ''}>Open</a>` + copyB(full(i.href), 'Copy link'); }
    const more = (i.more || []).map(m => m.href ? `<a href="${esc(m.href)}">${esc(m.t)}</a>` : `<a href="${esc(m.f)}" download="${esc(m.dl)}">${esc(m.t)}</a> <span>${esc(facts(m))}</span>`).map(x => `<div>${x}</div>`).join('');
    return `<div class="card rs-i" data-spot="${esc(i.id)}">${pic(i)}<b>${esc(i.t)}</b>${i.d ? `<span class="d">${esc(i.d)}</span>` : ''}<span class="rs-f">${fact}</span><div class="rs-bs">${btn}</div>${more ? `<div class="rs-more">${more}</div>` : ''}</div>`;
  }
  let gotFonts = false;
  function fonts(list) {   // the samples are drawn in the real fonts, loaded only when this tab is opened
    if (gotFonts) return; gotFonts = true;
    const F = list.groups.flatMap(g => g.items).filter(i => i.font), goo = F.filter(i => i.href), own = F.filter(i => i.f);
    if (goo.length) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?' + goo.map(i => `family=${i.font.replace(/ /g, '+')}:${i.it ? 'ital,wght@1,' : 'wght@'}${i.wt}`).join('&') + '&display=swap'; document.head.append(l); }
    if (own.length) { const s = document.createElement('style'); s.textContent = own.map(i => `@font-face{font-family:'${i.font}';src:url('${i.f}');font-display:swap}`).join(''); document.head.append(s); }
  }
  window.BokiResources = {
    html(list, admin) {
      fonts(list);
      const G = list.groups.map(g => ({...g, items: g.items.filter(i => admin || !i.a)})).filter(g => g.items.length);
      return `<p class="leadline">Logos, pictures, colours and links for anyone on the team. The files are already public on the website, so you can share them.</p>` +
        (G.length > 1 ? `<div class="chips rs-jump">${G.map(g => `<a class="chip" href="#resources/${esc(g.id)}">${esc(g.t)} <span class="n">${g.items.length}</span></a>`).join('')}</div>` : '') +
        G.map(g => `<section data-spot="${esc(g.id)}"><h2 class="lk-h">${esc(g.t)}</h2>${g.d ? `<div class="small muted">${esc(g.d)}</div>` : ''}<div class="rs-grid ${esc(g.k || '')}">${g.items.map(item).join('')}</div></section>`).join('');
    },
  };

  async function put(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.append(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} t.remove(); return ok;
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('.rs-b[data-copy]'); if (!b || b.dataset.was) return;
    const ok = await put(b.dataset.copy); b.dataset.was = b.textContent; b.style.minWidth = b.offsetWidth + 'px';
    b.textContent = ok ? 'Copied' : 'Could not copy'; b.setAttribute('aria-live', 'polite');
    setTimeout(() => { b.textContent = b.dataset.was; delete b.dataset.was; b.style.minWidth = ''; }, 1600);
  });
})();
