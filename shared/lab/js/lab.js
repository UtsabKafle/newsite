/* Consica Labs shared behaviour: theme, sticky bar, mega menus, bottom sheet, reveal, contact form. No dependencies. */
(function () {
  var root = document.documentElement;
  var KEY = 'consica-theme';
  var COLORS = { light: '#f5f8ff', dark: '#0b1017' };

  /* ---------- theme ---------- */
  function currentTheme() { return root.getAttribute('data-theme') || 'light'; }
  function favicon(next) {
    /* the SVG favicon follows the OS theme; when the visitor picks the other one, point at the matching tile */
    var link = document.getElementById('fav');
    if (!link) return;
    var base = link.getAttribute('href').replace(/[^/]*$/, '');
    var osDark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
    link.setAttribute('href', base + (next === (osDark ? 'dark' : 'light') ? 'favicon.svg' : 'tile-' + next + '.svg'));
  }
  function setTheme(next) {
    root.setAttribute('data-theme', next);
    root.classList.remove('light', 'dark');
    root.classList.add(next);
    try { localStorage.setItem(KEY, next); } catch (e) { /* storage blocked */ }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', COLORS[next]);
    favicon(next);
  }
  document.querySelectorAll('.theme-btn').forEach(function (b) {
    b.addEventListener('click', function () { setTheme(currentTheme() === 'dark' ? 'light' : 'dark'); syncSeg(); });
  });
  function syncSeg() {
    var t = currentTheme();
    document.querySelectorAll('[data-theme-set]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-theme-set') === t)); });
  }
  document.querySelectorAll('[data-theme-set]').forEach(function (b) {
    b.addEventListener('click', function () { setTheme(b.getAttribute('data-theme-set')); syncSeg(); });
  });
  syncSeg();
  favicon(currentTheme());

  /* ---------- top bar: always sticky, condenses once the page scrolls, thin reading progress line ---------- */
  var bar = document.querySelector('.bar');
  var prog = bar && bar.querySelector('.bar-prog');
  var ticking = false;
  function onScroll() {
    ticking = false;
    if (!bar) return;
    var y = window.scrollY;
    bar.classList.toggle('is-stuck', y > 12);
    if (prog) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      prog.style.setProperty('--p', max > 0 ? Math.min(1, y / max).toFixed(4) : 0);
    }
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ---------- mega menus ---------- */
  var dds = Array.prototype.slice.call(document.querySelectorAll('.dd-btn'));
  function closeDd(except) {
    dds.forEach(function (b) {
      if (b === except) return;
      b.setAttribute('aria-expanded', 'false');
      var p = document.getElementById(b.getAttribute('aria-controls'));
      if (p) p.hidden = true;
    });
  }
  dds.forEach(function (b) {
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = b.getAttribute('aria-expanded') === 'true';
      closeDd(b);
      b.setAttribute('aria-expanded', String(!open));
      var p = document.getElementById(b.getAttribute('aria-controls'));
      if (p) p.hidden = open;
    });
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.mega')) closeDd(null); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeDd(null); sheet(false); } });

  /* ---------- phone bottom sheet ---------- */
  var menuBtn = document.querySelector('.menu-btn');
  var sheetEl = document.getElementById('sheet');
  var scrim = document.querySelector('.scrim');
  function sheet(open) {
    if (!sheetEl) return;
    root.classList.toggle('sheet-open', open);
    sheetEl.toggleAttribute('inert', !open);
    if (menuBtn) menuBtn.setAttribute('aria-expanded', String(open));
    if (open) { var f = sheetEl.querySelector('a,summary'); if (f) f.focus({ preventScroll: true }); }
  }
  if (menuBtn) menuBtn.addEventListener('click', function () { sheet(!root.classList.contains('sheet-open')); });
  if (scrim) scrim.addEventListener('click', function () { sheet(false); });
  if (sheetEl) sheetEl.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { sheet(false); }); });
  window.addEventListener('resize', function () { if (window.innerWidth > 1020) sheet(false); });

  /* ---------- reveal on scroll ---------- */
  var items = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && items.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- legacy lesson pages ---------- */
  var legacy = document.querySelectorAll('.reveal');
  if (legacy.length) {
    if ('IntersectionObserver' in window) {
      var lio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-visible'); lio.unobserve(en.target); } });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
      legacy.forEach(function (el) { lio.observe(el); });
    } else {
      legacy.forEach(function (el) { el.classList.add('is-visible'); });
    }
  }

  /* ---------- contact form: opens the visitor's mail app with the message filled in ---------- */
  var form = document.getElementById('contact-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var note = document.getElementById('form-note');
      var name = form.elements.name.value.trim();
      var email = form.elements.email.value.trim();
      var message = form.elements.message.value.trim();
      var topic = form.elements.topic ? form.elements.topic.value : 'Message';
      if (!name || !/^\S+@\S+\.\S+$/.test(email) || !message) {
        if (note) note.textContent = 'Fill in every field with a valid email.';
        return;
      }
      var body = message + '\n\n' + name + '\n' + email;
      window.location.href = 'mailto:info@consicalabs.com?subject=' + encodeURIComponent(topic + ' from ' + name) + '&body=' + encodeURIComponent(body);
      if (note) note.textContent = 'Opening your mail app.';
      form.reset();
    });
  }
})();
