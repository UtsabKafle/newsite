/* Consica Labs shared behaviour: theme, floating nav, circle menu, reveal, contact form. No dependencies. */
(function () {
  var root = document.documentElement;
  var KEY = 'consica-theme';

  function theme() {
    return root.getAttribute('data-theme') || 'light';
  }
  function setTheme(next) {
    root.setAttribute('data-theme', next);
    root.classList.remove('light', 'dark');
    root.classList.add(next);
    try { localStorage.setItem(KEY, next); } catch (e) { /* storage blocked */ }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#0d1513' : '#f4fbf8');
  }
  document.querySelectorAll('.theme-btn').forEach(function (b) {
    b.addEventListener('click', function () { setTheme(theme() === 'dark' ? 'light' : 'dark'); });
  });

  var nav = document.querySelector('.nav');
  function onScroll() { if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 12); }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  var burger = document.querySelector('.burger');
  function menu(open) {
    root.classList.toggle('menu-open', open);
    if (burger) {
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    var m = document.getElementById('menu');
    if (m) { if (open) m.removeAttribute('inert'); else m.setAttribute('inert', ''); }
  }
  if (burger) {
    menu(false);
    burger.addEventListener('click', function () { menu(!root.classList.contains('menu-open')); });
    document.querySelectorAll('.menu a').forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') menu(false); });
  }

  /* reveal on scroll */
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

  /* contact form: opens the visitor's mail app with the message filled in */
  var form = document.getElementById('contact-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var note = document.getElementById('form-note');
      var name = form.elements.name.value.trim();
      var email = form.elements.email.value.trim();
      var message = form.elements.message.value.trim();
      if (!name || !/^\S+@\S+\.\S+$/.test(email) || !message) {
        if (note) note.textContent = 'Fill in every field with a valid email.';
        return;
      }
      var body = message + '\n\n' + name + '\n' + email;
      window.location.href = 'mailto:info@consicalabs.com?subject=' + encodeURIComponent('Message from ' + name) + '&body=' + encodeURIComponent(body);
      if (note) note.textContent = 'Opening your mail app.';
      form.reset();
    });
  }
})();
