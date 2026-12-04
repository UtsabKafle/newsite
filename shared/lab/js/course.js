/* Academy behaviour: progress, chapter reader, vocabulary cards, interactive quiz. No dependencies. */
(function () {
  var KEY = 'consica-progress';
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* storage blocked */ } }
  var done = load();
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- progress on module pages and the chapter switcher ---------- */
  function paint() {
    $$('[data-ch]').forEach(function (el) { el.classList.toggle('is-done', !!done[el.getAttribute('data-ch')]); });
    $$('[data-prog]').forEach(function (box) {
      var id = box.getAttribute('data-prog'), total = +box.getAttribute('data-total');
      var n = 0; for (var i = 1; i <= total; i++) if (done[id + 'c' + i]) n++;
      var pct = Math.round(n / total * 100);
      var out = $('[data-prog-n]', box); if (out) out.textContent = pct + '%';
      var m = $('.meter', box); if (m) m.style.setProperty('--w', pct + '%');
    });
    $$('[data-start]').forEach(function (a) {
      var id = a.getAttribute('data-start');
      var rows = $$('.chrow[data-ch^="' + id + 'c"] .chrow-main');
      var next = rows.filter(function (r) { return !done[r.parentNode.getAttribute('data-ch')]; })[0];
      var n = rows.filter(function (r) { return done[r.parentNode.getAttribute('data-ch')]; }).length;
      if (n && next) { a.setAttribute('href', next.getAttribute('href')); a.firstChild.textContent = 'Continue with chapter ' + (rows.indexOf(next) + 1) + ' '; }
      else if (n && !next) { a.firstChild.textContent = 'Review chapter 1 '; }
    });
    var btn = $('[data-mark]');
    if (btn) {
      var is = !!done[btn.getAttribute('data-mark')];
      btn.classList.toggle('is-done', is);
      $('span', btn).textContent = is ? 'Completed' : 'Mark complete';
    }
  }
  function mark(id, v) { if (v) done[id] = 1; else delete done[id]; save(done); paint(); }
  var markBtn = $('[data-mark]');
  if (markBtn) markBtn.addEventListener('click', function () { var id = markBtn.getAttribute('data-mark'); mark(id, !done[id]); });
  $$('[data-complete]').forEach(function (a) { a.addEventListener('click', function () { done[a.getAttribute('data-complete')] = 1; save(done); }); });
  paint();

  var article = $('.ch-body');
  if (!article) return;

  /* ---------- mark a chapter complete once its quiz has been answered ---------- */

  /* ---------- table of contents: scroll spy, collapsed on phones ---------- */
  var links = $$('[data-spy]');
  if (window.innerWidth < 1000) $$('.ch-box').forEach(function (d) { d.removeAttribute('open'); });
  if ('IntersectionObserver' in window && links.length) {
    var seen = {};
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) { seen[e.target.id] = e.isIntersecting; });
      var first = links.filter(function (l) { return seen[l.getAttribute('data-spy')]; })[0];
      if (first) links.forEach(function (l) { l.classList.toggle('is-on', l === first); });
    }, { rootMargin: '-90px 0px -55% 0px' });
    links.forEach(function (l) { var s = document.getElementById(l.getAttribute('data-spy')); if (s) spy.observe(s); });
  }

  /* ---------- vocabulary: click to jump, hover or focus for the definition ---------- */
  var defs = {};
  $$('.vocab-table tbody tr').forEach(function (tr) {
    var id = (tr.id || '').replace(/^vocab-/, ''), td = tr.querySelectorAll('td');
    if (id && td.length > 1) defs[id] = { term: td[0].textContent.trim(), text: td[1].textContent.trim() };
  });
  window.scrollToVocabulary = function (id) {
    var row = document.getElementById('vocab-' + id);
    if (!row) return;
    row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    row.classList.add('is-hit');
    setTimeout(function () { row.classList.remove('is-hit'); }, 1800);
  };
  var tip = document.createElement('div');
  tip.className = 'vtip'; tip.setAttribute('role', 'tooltip');
  document.body.appendChild(tip);
  function showTip(el) {
    var m = (el.getAttribute('onclick') || '').match(/scrollToVocabulary\('([^']+)'\)/);
    var d = m && defs[m[1]];
    if (!d || el.closest('.vocab-table')) return;
    tip.innerHTML = '<b></b><span></span>';
    tip.firstChild.textContent = d.term; tip.lastChild.textContent = d.text;
    var r = el.getBoundingClientRect();
    tip.style.left = Math.max(12, Math.min(r.left, window.innerWidth - 332)) + 'px';
    tip.style.top = '0px';
    var h = tip.offsetHeight;
    tip.style.top = (r.top - h - 10 > 70 ? r.top - h - 10 : r.bottom + 10) + 'px';
    tip.classList.add('is-on');
  }
  function hideTip() { tip.classList.remove('is-on'); }
  $$('.vocab', article).forEach(function (el) {
    el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button');
    el.addEventListener('mouseenter', function () { showTip(el); });
    el.addEventListener('focus', function () { showTip(el); });
    el.addEventListener('mouseleave', hideTip);
    el.addEventListener('blur', hideTip);
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter') el.click(); });
  });
  window.addEventListener('scroll', hideTip, { passive: true });

  /* ---------- quiz: pick an answer to see right or wrong, with a running score ---------- */
  var qs = $$('.kb-check', article);
  if (qs.length) {
    var panel = qs[0].parentNode;
    var bar = document.createElement('div');
    bar.className = 'qbar';
    bar.innerHTML = '<span class="qbar-score"></span><span class="qbar-meter meter"><i></i></span><button class="btn btn-tonal" type="button"></button>';
    panel.parentNode.insertBefore(bar, panel);
    var score = $('.qbar-score', bar), meter = $('.meter', bar), toggle = $('button', bar);
    var legacyBtn = $('#reveal-answers-btn');
    if (legacyBtn && legacyBtn.parentNode) legacyBtn.parentNode.removeChild(legacyBtn);
    var norm = function (s) { return s.replace(/\s+/g, ' ').trim().toLowerCase(); };
    var state = qs.map(function () { return null; });
    var revealed = false;
    var update = function () {
      var answered = state.filter(function (s) { return s !== null; }).length;
      var right = state.filter(function (s) { return s === true; }).length;
      score.textContent = answered ? right + ' of ' + qs.length + ' correct' : qs.length + ' questions';
      meter.style.setProperty('--w', (answered / qs.length * 100) + '%');
      toggle.textContent = revealed ? 'Hide answers' : 'Show answers';
      if (answered === qs.length && article.getAttribute('data-chapter')) { var id = article.getAttribute('data-chapter'); if (!done[id]) mark(id, true); }
    };
    qs.forEach(function (q, i) {
      var ans = $('.kb-answer', q);
      var correct = ans ? norm(ans.textContent.replace(/^\s*answer:?/i, '')) : '';
      $$('label', q).forEach(function (l) {
        var input = $('input', l);
        input.addEventListener('change', function () {
          if (q.classList.contains('is-locked')) return;
          q.classList.add('is-locked');
          var ok = norm(l.textContent) === correct;
          state[i] = ok;
          $$('label', q).forEach(function (o) {
            var good = norm(o.textContent) === correct;
            o.classList.toggle('is-right', good);
            if (o === l && !ok) o.classList.add('is-wrong');
            $('input', o).disabled = true;
          });
          update();
        });
      });
    });
    toggle.addEventListener('click', function () {
      revealed = !revealed;
      $$('.kb-answer', article).forEach(function (a) { a.classList.toggle('revealed', revealed); });
      update();
    });
    update();
  }
})();
