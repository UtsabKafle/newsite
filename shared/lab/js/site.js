/* Consica Labs: theme, header, search, phone menu, contact form, and what moves on the pages. No dependencies.
   Every page reads and links without this file. */
(() => {
  const page = document.documentElement, KEY = 'consica-theme';
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), root = page.dataset.root || '';
  const isDark = () => page.dataset.theme === 'dark';

  // ---- Theme. The first visit follows the device; a choice made here is kept.
  const sync = () => {
    $$('.theme-toggle').forEach((b) => b.setAttribute('aria-label', isDark() ? 'Switch to light theme' : 'Switch to dark theme'));
    $$('[data-mode]').forEach((b) => { const on = (b.dataset.mode === 'dark') === isDark(); b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    $('meta[name=theme-color]')?.setAttribute('content', isDark() ? '#0b0c10' : '#ffffff');
  };
  const show = (mode) => { page.dataset.theme = mode; page.classList.remove('light', 'dark'); page.classList.add(mode); sync(); };
  const keep = (mode) => { try { localStorage.setItem(KEY, mode); } catch { /* storage blocked */ } show(mode); };
  $$('.theme-toggle').forEach((b) => b.addEventListener('click', () => keep(isDark() ? 'light' : 'dark')));
  $$('[data-mode]').forEach((b) => {
    b.addEventListener('click', () => keep(b.dataset.mode));
    b.addEventListener('keydown', (e) => { if (!/^Arrow/.test(e.key)) return; e.preventDefault(); const o = $$('[data-mode]', b.parentNode).find((x) => x !== b); o.focus(); keep(o.dataset.mode); });
  });
  addEventListener('storage', (e) => { if (e.key === KEY && /^(light|dark)$/.test(e.newValue || '')) show(e.newValue); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => { let kept; try { kept = localStorage.getItem(KEY); } catch { /* storage blocked */ } if (!kept) show(e.matches ? 'dark' : 'light'); });
  sync();

  // ---- The header gets out of the way on the way down and comes back on the way up.
  const bar = $('.bar'), find = $('.find'), menu = $('.menu'), drops = $$('[aria-controls^=drop-]');
  let lastY = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY, moved = y - lastY; lastY = y;
    if (y < 80 || moved < -3) bar.removeAttribute('data-away');
    else if (moved > 3 && !bar.contains(document.activeElement) && !$('[aria-expanded=true]', bar)) bar.setAttribute('data-away', '');
  }, { passive: true });

  // ---- Products and Company.
  const shut = (but) => drops.forEach((b) => { if (b === but) return; b.setAttribute('aria-expanded', 'false'); document.getElementById(b.getAttribute('aria-controls')).hidden = true; });
  drops.forEach((b) => b.addEventListener('click', () => {
    const box = document.getElementById(b.getAttribute('aria-controls')), open = box.hidden; shut(b); closeFind();
    b.setAttribute('aria-expanded', String(open)); box.hidden = !open;
    if (open) { const r = b.getBoundingClientRect(), half = box.offsetWidth / 2; box.style.left = `${Math.min(innerWidth - half - 16, Math.max(half + 16, r.left + r.width / 2))}px`; }
  }));

  // ---- Search: every page and chapter. The list is fetched the first time it is opened.
  const input = $('input', find), results = $('.find-res', find), findButton = $('button', find);
  let list = null;
  const look = () => {
    const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean); results.replaceChildren(); results.hidden = !words.length || !list; if (results.hidden) return;
    const hits = list.map(([name, kind, href]) => { const n = name.toLowerCase(), all = `${n} ${kind.toLowerCase()}`; return words.every((w) => all.includes(w)) ? { name, kind, href, rank: n.startsWith(words[0]) ? 0 : n.includes(words[0]) ? 1 : 2 } : null; }).filter(Boolean).sort((a, b) => a.rank - b.rank).slice(0, 7);
    for (const h of hits) { const a = document.createElement('a'), s = document.createElement('small'); a.href = /^https?:/.test(h.href) ? h.href : root + h.href; a.textContent = h.name; s.textContent = h.kind; a.append(s); results.append(a); }
    if (!hits.length) { const p = document.createElement('p'); p.textContent = 'Nothing matches that.'; results.append(p); }
  };
  function closeFind(back) { if (!find.hasAttribute('data-open')) return; find.removeAttribute('data-open'); results.hidden = true; input.tabIndex = -1; findButton.setAttribute('aria-expanded', 'false'); findButton.setAttribute('aria-label', 'Search'); if (back) findButton.focus(); }
  findButton.addEventListener('click', () => {
    if (find.hasAttribute('data-open')) { if (input.value) { input.value = ''; look(); input.focus(); } else closeFind(true); return; }
    shut(); if (menu.open) menu.open = false;
    find.setAttribute('data-open', ''); input.tabIndex = 0; findButton.setAttribute('aria-expanded', 'true'); findButton.setAttribute('aria-label', 'Close search'); input.focus(); look();
    if (!list) { const s = document.createElement('script'); s.src = `${root}shared/lab/js/search.js`; s.onload = () => { list = window.CONSICA_PAGES || []; look(); }; document.head.append(s); }
  });
  input.addEventListener('input', look);
  find.addEventListener('keydown', (e) => {
    const links = $$('a', results), at = links.indexOf(document.activeElement);
    if (e.key === 'Enter' && document.activeElement === input && links[0]) { e.preventDefault(); links[0].click(); }
    if (!/^Arrow(Up|Down)$/.test(e.key) || !links.length) return; e.preventDefault();
    const to = at + (e.key === 'ArrowDown' ? 1 : -1); (to < 0 ? input : links[Math.min(to, links.length - 1)]).focus();
  });

  // ---- Phone menu: takes the screen, keeps the focus, gives both back.
  menu.addEventListener('toggle', () => {
    page.toggleAttribute('data-menu', menu.open); $('summary', menu).setAttribute('aria-label', menu.open ? 'Close menu' : 'Open menu');
    for (const el of [$('main'), $('.foot')]) if (el) el.inert = menu.open; if (menu.open) closeFind();
  });
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) menu.open = false; });
  matchMedia('(min-width: 901px)').addEventListener('change', (e) => { if (e.matches) menu.open = false; });
  document.addEventListener('click', (e) => { if (!e.target.closest('.drop,[aria-controls^=drop-]')) shut(); if (!e.target.closest('.find')) closeFind(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return; const b = drops.find((x) => x.getAttribute('aria-expanded') === 'true'); shut(); b?.focus();
    if (find.hasAttribute('data-open')) closeFind(true); else if (menu.open) { menu.open = false; $('summary', menu).focus(); }
  });

  // ---- Contact form: opens the visitor's own mail app with the message filled in.
  const form = $('#contact-form');
  form?.addEventListener('submit', (e) => {
    e.preventDefault(); const note = $('#form-note'), v = (n) => form.elements[n].value.trim(), name = v('name'), email = v('email'), message = v('message');
    if (!name || !/^\S+@\S+\.\S+$/.test(email) || !message) { note.textContent = 'Fill in every field with a valid email.'; form.elements[!name ? 'name' : !message && /^\S+@\S+\.\S+$/.test(email) ? 'message' : 'email'].focus(); return; }
    location.href = `mailto:info@consicalabs.com?subject=${encodeURIComponent(`Message from ${name}`)}&body=${encodeURIComponent(`${message}\n\n${name}\n${email}`)}`;
    note.textContent = 'Opening your mail app.'; form.reset();
  });

  // ---- Pictures on cards and lines hold still until you point at them.
  const wake = (el) => { const c = $('canvas[data-rest]', el); if (!c) return; const on = (v) => c.toggleAttribute('data-rest', !v); el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') on(true); }); el.addEventListener('pointerleave', () => on(false)); el.addEventListener('focusin', () => on(true)); el.addEventListener('focusout', () => on(false)); };

  // ---- Lines: the one you point at, or tab to, opens its picture. The first starts open.
  for (const box of $$('.pg-rows')) {
    const rows = $$('.pg-row', box), open = (l) => rows.forEach((o) => { o.classList.toggle('open', o === l); $('canvas', o)?.toggleAttribute('data-rest', o !== l); });
    rows.forEach((l) => { l.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') open(l); }); l.addEventListener('focusin', () => open(l)); }); open(rows[0]);
  }

  // ---- Cards: a tide of the card's own colour rises in printed dots under whatever you point at.
  const CELL = 7, bayer = (x, y) => { let v = 0; for (let b = 4, w = 1; b; b >>= 1, w *= 4) v += w * ((x & b ? 2 : 0) ^ (y & b ? 3 : 0)); return v; };
  const order = Float32Array.from({ length: 64 }, (_, i) => (bayer(i & 7, i >> 3) + .5) / 64);
  for (const card of $$('.mc')) {
    wake(card); const c = document.createElement('canvas'), f = c.getContext('2d'); if (!f) break; c.className = 'mc-tide'; c.setAttribute('aria-hidden', 'true'); c.width = c.height = 1; card.prepend(c);
    let level = 0, goal = 0, frame = 0, last = 0, fill = '';
    const paint = (now) => {
      frame = 0; const step = Math.min(.05, (now - last) / 1000) / .5; last = now; level = calm.matches ? goal : goal > level ? Math.min(goal, level + step) : Math.max(goal, level - step);
      const w = Math.max(1, Math.ceil(c.clientWidth / CELL)), h = Math.max(1, Math.ceil(c.clientHeight / CELL)); if (c.width !== w) c.width = w; if (c.height !== h) c.height = h;
      f.clearRect(0, 0, w, h); c.style.visibility = level ? 'visible' : 'hidden'; f.fillStyle = fill;
      if (level >= 1) f.fillRect(0, 0, w, h); else for (let y = 0; y < h; y++) { const far = (h - 1 - y) / h * .7; for (let x = 0; x < w; x++) if (far + order[(y & 7) * 8 + (x & 7)] * .3 < level) f.fillRect(x, y, 1, 1); }
      if (level !== goal) frame = requestAnimationFrame(paint); else if (!level) c.width = c.height = 1;
    };
    const to = (v) => { goal = v; fill = getComputedStyle(card).getPropertyValue('--tide').trim(); if (!frame) { last = performance.now(); frame = requestAnimationFrame(paint); } };
    card.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') to(1); }); card.addEventListener('pointerleave', () => to(0));
    card.addEventListener('focusin', () => to(1)); card.addEventListener('focusout', () => to(0));
  }

  // ---- What partners say: pick one.
  for (const box of $$('.qt')) {
    const tabs = $$('.qt-list button', box), says = $$('.qt-all > figure', box);
    const pick = (i, focus) => { tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; }); says.forEach((s, j) => s.classList.toggle('on', i === j)); if (focus) tabs[i].focus(); };
    tabs.forEach((t, i) => { t.addEventListener('click', () => pick(i)); t.addEventListener('keydown', (e) => { const go = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (go === undefined) return; e.preventDefault(); pick((go + tabs.length) % tabs.length, true); }); });
    pick(0);
  }

  // ---- Home: scrolling brings the islands together, then lays the bridges.
  const sea = $('.ar-sea');
  if (sea && !calm.matches) {
    const box = $('.ar'), pinned = matchMedia('(min-width: 1000px) and (min-height: 620px)'); let asked = 0, at = 0, goal = 0;
    const ease = (v) => v * v * (3 - 2 * v), cut = (v) => Math.max(0, Math.min(1, v));
    const set = (v) => { sea.style.setProperty('--j', ease(cut(v / .72)).toFixed(4)); sea.style.setProperty('--b', ease(cut((v - .6) / .4)).toFixed(4)); };
    const read = () => { const r = pinned.matches ? box.getBoundingClientRect() : sea.getBoundingClientRect(), h = innerHeight; return pinned.matches ? cut((bar.offsetHeight - r.top) / (r.height - h + bar.offsetHeight) * 1.12) : cut((h * .92 - r.top) / Math.min(r.height, h * .9)); };
    const step = () => { at += (goal - at) * .16; if (Math.abs(goal - at) < .001) at = goal; set(at); asked = at === goal ? 0 : requestAnimationFrame(step); };
    const wakeUp = () => { goal = read(); asked ||= requestAnimationFrame(step); };
    addEventListener('scroll', wakeUp, { passive: true }); addEventListener('resize', wakeUp); goal = at = read(); set(at);
  }

  // ---- Long pages: the index marks the part you are reading.
  const index = $$('.index a[href^="#"]'), places = index.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))));
  if (index.length) {
    let asked = 0;
    const mark = () => {
      asked = 0; const line = innerHeight * .34, end = innerHeight + scrollY >= page.scrollHeight - 4; let at = 0; places.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= line) at = i; }); if (end) at = index.length - 1;
      index.forEach((a, i) => { if (i !== at) return a.removeAttribute('aria-current'); if (a.hasAttribute('aria-current')) return; a.setAttribute('aria-current', 'true'); const rail = a.closest('.index'); if (rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: a.offsetLeft - rail.offsetLeft - 20, behavior: calm.matches ? 'auto' : 'smooth' }); });
    };
    addEventListener('scroll', () => { asked ||= requestAnimationFrame(mark); }, { passive: true }); mark();
  }
})();
