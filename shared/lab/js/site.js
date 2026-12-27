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
    const y = scrollY, moved = y - lastY; lastY = y; bar.toggleAttribute('data-moved', y > 4);
    if (y < 80 || moved < -3) bar.removeAttribute('data-away');
    else if (moved > 3 && !bar.contains(document.activeElement) && !$('[aria-expanded=true]', bar)) bar.setAttribute('data-away', '');
  }, { passive: true });

  // ---- The products menu.
  const shut = (but) => drops.forEach((b) => { if (b === but) return; b.setAttribute('aria-expanded', 'false'); document.getElementById(b.getAttribute('aria-controls')).hidden = true; });
  drops.forEach((b) => b.addEventListener('click', () => {
    const box = document.getElementById(b.getAttribute('aria-controls')), open = box.hidden; shut(b); closeFind();
    b.setAttribute('aria-expanded', String(open)); box.hidden = !open;
    if (open) { const r = b.getBoundingClientRect(), half = box.offsetWidth / 2; box.style.left = `${Math.min(innerWidth - half - 16, Math.max(half + 16, r.left + r.width / 2))}px`; }
  }));

  // ---- Search: every page, chapter, tool and model. The list is fetched the first time it is opened.
  const input = $('input', find), results = $('.find-res', find), tabs = $$('.find-tabs button', find), veil = $('.find-veil'), findButton = $('.find-open'), said = $('[role=status]', find);
  let list = null, tab = 'All', at = 0;
  const TONE = { Products: 'blue', AI: 'pink', Academy: 'amber', Tools: 'green', Company: 'plain' };
  const home = (h) => (/^https?:|^lab\./.test(h) ? 'AI' : /^products\/(courses|academy)/.test(h) ? 'Academy' : /^tools\//.test(h) ? 'Tools' : /^products\//.test(h) ? 'Products' : 'Company');
  const light = (i) => { const a = $$('a', results); if (!a.length) return; at = (i + a.length) % a.length; a.forEach((x, n) => x.classList.toggle('on', n === at)); a[at].scrollIntoView?.({ block: 'nearest' }); };
  // The letters that match are marked, as text, never as markup.
  const marked = (name, words) => {
    const box = document.createElement('span'), low = name.toLowerCase(), hit = new Uint8Array(name.length);
    for (const w of words) for (let i = low.indexOf(w); i > -1; i = low.indexOf(w, i + w.length)) hit.fill(1, i, i + w.length);
    for (let i = 0, j; i < name.length; i = j) { for (j = i + 1; j < name.length && hit[j] === hit[i];) j++; const t = name.slice(i, j); if (hit[i]) { const m = document.createElement('mark'); m.textContent = t; box.append(m); } else box.append(t); }
    return box;
  };
  const look = () => {
    results.replaceChildren(); if (!list) return; const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const from = list.filter((x) => (tab === 'All' ? words.length || x.in === 'Products' || x.href === 'products/academy.html' || x.href === 'lab.html' : x.in === tab));
    const hits = from.map((x) => { const n = x.name.toLowerCase(), all = `${n} ${x.kind.toLowerCase()}`; return words.every((w) => all.includes(w)) ? { ...x, rank: !words.length ? 0 : n.startsWith(words[0]) ? 0 : n.includes(words[0]) ? 1 : 2 } : null; }).filter(Boolean).sort((a, b) => a.rank - b.rank).slice(0, words.length ? 24 : 10);
    for (const h of hits) {
      const a = document.createElement('a'), s = document.createElement('small'); a.href = /^https?:/.test(h.href) ? h.href : root + h.href; a.className = `tone-${TONE[h.in]}`; s.textContent = h.kind;
      const t = marked(h.name, words); t.append(s); a.append(t); a.insertAdjacentHTML('beforeend', ARROW); a.addEventListener('pointermove', () => { const i = $$('a', results).indexOf(a); if (i !== at) light(i); }); a.addEventListener('focus', () => light($$('a', results).indexOf(a))); a.addEventListener('click', () => closeFind()); results.append(a);
    }
    if (hits.length) light(0); else { const p = document.createElement('p'); p.textContent = 'Nothing matches that.'; results.append(p); }
    results.scrollTop = 0; said.textContent = words.length ? `${hits.length} found` : '';
  };
  const ARROW = '<svg class="ic arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const pick = (b) => { tab = b.dataset.in; tabs.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); look(); };
  function closeFind(back) { if (find.hidden) return; find.hidden = veil.hidden = true; findButton.setAttribute('aria-expanded', 'false'); if (back) findButton.focus(); }
  const openFind = () => {
    shut(); if (menu.open) menu.open = false; bar.removeAttribute('data-away');
    find.hidden = veil.hidden = false; findButton.setAttribute('aria-expanded', 'true'); input.focus(); input.select(); look();
    if (!list) { const s = document.createElement('script'); s.src = `${root}shared/lab/js/search.js`; s.onload = () => { list = (window.CONSICA_PAGES || []).map(([name, kind, href]) => ({ name, kind, href, in: home(href) })); look(); }; document.head.append(s); }
  };
  findButton.addEventListener('click', openFind); veil.addEventListener('click', () => closeFind());
  $('.find-shut', find).addEventListener('click', () => closeFind(true));
  tabs.forEach((b) => b.addEventListener('click', () => { pick(b); input.focus(); })); input.addEventListener('input', look);
  find.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && document.activeElement === input) { e.preventDefault(); $$('a', results)[at]?.click(); return; }
    if (document.activeElement !== input && !results.contains(document.activeElement)) return;
    const wide = getComputedStyle(results).gridTemplateColumns.split(' ').length > 1 ? 2 : 1, step = { ArrowDown: wide, ArrowUp: -wide }[e.key]; if (!step) return;
    e.preventDefault(); const n = $$('a', results).length, to = at + step; light(to >= n ? (at === n - 1 ? 0 : n - 1) : to < 0 ? (at ? 0 : n - 1) : to); if (results.contains(document.activeElement)) $$('a', results)[at].focus();
  });
  document.addEventListener('focusin', (e) => { if (!find.hidden && !find.contains(e.target)) closeFind(); });
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if ((e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); openFind(); }
  });

  // ---- Phone menu: takes the screen, keeps the focus, gives both back.
  menu.addEventListener('toggle', () => {
    page.toggleAttribute('data-menu', menu.open); $('summary', menu).setAttribute('aria-label', menu.open ? 'Close menu' : 'Open menu');
    for (const el of [$('main'), $('.foot')]) if (el) el.inert = menu.open; if (menu.open) closeFind();
  });
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) menu.open = false; });
  matchMedia('(min-width: 901px)').addEventListener('change', (e) => { if (e.matches) menu.open = false; });
  document.addEventListener('click', (e) => { if (!e.target.closest('.drop,[aria-controls^=drop-]')) shut(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return; const b = drops.find((x) => x.getAttribute('aria-expanded') === 'true'); shut(); b?.focus();
    if (!find.hidden) closeFind(true); else if (menu.open) { menu.open = false; $('summary', menu).focus(); }
  });

  // ---- Contact form: validates fields and opens the visitor's own mail app with the message filled in.
  const form = $('#contact-form');
  if (form) {
    const note = $('#form-note');
    const fieldError = (name, msg) => {
      const input = form.elements[name], err = $('#' + name + '-err');
      input?.closest('.field')?.classList.toggle('is-invalid', !!msg);
      input?.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (err) err.textContent = msg || '';
    };
    ['name', 'email', 'message'].forEach((name) => {
      form.elements[name]?.addEventListener('input', () => {
        fieldError(name, '');
        if (note) { note.textContent = ''; note.removeAttribute('data-state'); }
      });
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = (n) => (form.elements[n]?.value || '').trim();
      const name = v('name'), email = v('email'), subject = v('subject'), message = v('message');
      const invalid = [];
      fieldError('name', ''); fieldError('email', ''); fieldError('message', '');
      if (!name) { fieldError('name', 'Enter your name.'); invalid.push('name'); }
      if (!email) { fieldError('email', 'Enter your email address.'); invalid.push('email'); }
      else if (!/^\S+@\S+\.\S+$/.test(email)) { fieldError('email', 'Enter a valid email address.'); invalid.push('email'); }
      if (!message) { fieldError('message', 'Write a message.'); invalid.push('message'); }
      if (invalid.length) {
        if (note) { note.dataset.state = 'error'; note.textContent = 'Please fix the highlighted fields.'; }
        form.elements[invalid[0]].focus();
        return;
      }
      const mailSubject = subject || `Message from ${name}`;
      location.href = `mailto:info@consicalabs.com?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(`${message}\n\n${name}\n${email}`)}`;
      if (note) {
        note.removeAttribute('data-state');
        note.textContent = 'Opening your mail app. If nothing happens, email info@consicalabs.com directly.';
      }
    });
  }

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

  // ---- Releases: each ball is printed in dots, lit from the top left, and drops into place when it is first seen.
  const shelf = $('.bl'), balls = $$('.ball', shelf || document.createElement('i'));
  if (shelf) {
    const INK = { dark: { pink: ['#FFD9E0', '#F0647F', '#7A2140'], amber: ['#FFEFC4', '#EBA53A', '#7C4A12'], blue: ['#DCE6FF', '#5F85F0', '#22397F'], green: ['#DDF3DF', '#5DB37A', '#1F5436'] }, light: { pink: ['#FFE3E8', '#E4506E', '#6B1C3C'], amber: ['#FFF0C9', '#E39A2C', '#7A430C'], blue: ['#E2EAFF', '#4468D8', '#1A2C6B'], green: ['#E1F4E1', '#479A64', '#1B4A30'] } };
    const print = () => balls.forEach((b, i) => {
      const c = $('canvas', b) || document.createElement('canvas'), n = Math.max(4, Math.round(b.clientWidth / 2)), g = c.getContext('2d'); if (!g || !b.clientWidth) return;
      const [hi, mid, low] = INK[isDark() ? 'dark' : 'light'][/tone-(\w+)/.exec(b.closest('.bl-set').className)[1]]; c.width = c.height = n; b.style.setProperty('--i', i);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const u = (x + .5) / n * 2 - 1, v = (y + .5) / n * 2 - 1, r = u * u + v * v; if (r > 1) continue;
        const z = Math.sqrt(1 - r), lit = -.5 * u - .62 * v + .6 * z, dot = order[(y & 7) * 8 + (x & 7)];
        g.fillStyle = lit > .84 + dot * .16 ? hi : lit < -.32 + dot * .72 ? low : mid; g.fillRect(x, y, 1, 1);
      }
      if (!c.parentNode) { b.append(c); b.classList.add('drawn'); }
    });
    print(); let again = 0; addEventListener('resize', () => { clearTimeout(again); again = setTimeout(print, 150); });
    new MutationObserver(print).observe(page, { attributes: true, attributeFilter: ['data-theme'] });
    if (!calm.matches && 'IntersectionObserver' in window && shelf.getBoundingClientRect().top > innerHeight) {
      shelf.classList.add('wait'); const see = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { shelf.classList.remove('wait'); see.disconnect(); } }, { threshold: .15 }); see.observe(shelf);
    }
  }

  // ---- Home: the islands drift together once they are drawn, then each product is lit once, in turn. Pointing at one lights it.
  const sea = $('.ar-sea');
  if (sea) {
    const all = $$('.ar [data-isle]'), names = $$('.ar-tabs a').map((a) => a.dataset.isle); let tour = 0;
    const light = (name) => all.forEach((el) => el.classList.toggle('on', el.dataset.isle === name));
    for (const el of all) {
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'touch') return; clearTimeout(tour); light(el.dataset.isle); });
      el.addEventListener('pointerleave', () => light()); el.addEventListener('focus', () => { clearTimeout(tour); light(el.dataset.isle); }); el.addEventListener('blur', () => light());
    }
    if (!calm.matches) {
      const drawn = $$('.ar-isle canvas'), next = (i) => { light(names[i]); if (i < names.length) tour = setTimeout(next, 1100, i + 1); };
      let gone = false; const go = () => { if (gone) return; gone = true; watch.disconnect(); requestAnimationFrame(() => sea.classList.remove('far')); tour = setTimeout(next, 2200, 0); };
      const ready = () => { if (drawn.every((c) => c.hasAttribute('data-ready'))) go(); }, watch = new MutationObserver(ready);
      sea.classList.add('far'); drawn.forEach((c) => watch.observe(c, { attributes: true, attributeFilter: ['data-ready'] })); setTimeout(go, 3000); ready();
    }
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
