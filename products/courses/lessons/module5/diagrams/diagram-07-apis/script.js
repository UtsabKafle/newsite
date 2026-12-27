(function () {
  'use strict';
  var D = {"slug":"diagram-07-apis","title":"APIs — How Apps Talk","desc":"How apps communicate with each other","chapterKey":"m5c7","layout":"","nodes":[{"id":"app","name":"Your App","role":"The application that needs data or functionality from external services","how":"Your app sends requests to APIs to retrieve data, trigger actions, or integrate with external services without knowing their internal implementation. Your app makes HTTP requests to API endpoints with authentication (API keys, OAuth tokens). Requests include method, headers, and body. The app handles responses (typically JSON) and processes data for the user. Error handling and rate limiting are critical. APIs let your app leverage existing services instead of building everything from scratch — accelerating development enormously. Your app consumes APIs to access features and data built by others.","analogy":"Like ordering food from a restaurant menu — you get what you want without entering the kitchen","fact":"Google alone provides over 200 different APIs for developers","mistake":"Your app doesn't need to know how an API works internally — it only needs to follow the API contract."},{"id":"gateway","name":"API Gateway","role":"The central entry point that routes requests to the appropriate backend services","how":"The API gateway sits between apps and services, handling routing, authentication, rate limiting, and request transformation as a single entry point. The gateway receives all API calls, validates API keys/JWTs, enforces rate limits, routes to appropriate microservices, aggregates responses, handles cross-cutting concerns (logging, caching, CORS), and transforms requests/responses. A gateway simplifies client code by providing a single endpoint and centralizes security, monitoring, and traffic management. API gateways manage, secure, and route all API traffic from a single entry point.","analogy":"Like a hotel front desk that directs guests to their rooms, restaurants, or services","fact":"Enterprise API gateways can process over 1 million requests per second","mistake":"An API gateway is not just a reverse proxy — it handles auth, throttling, logging, and transformation."},{"id":"auth","name":"Auth Service","role":"Validates identities and authorizes access to protected API resources","how":"The auth service verifies that requests come from authenticated users and have permission to access the requested resources. The auth service validates API keys, JWT tokens, or OAuth 2.0 tokens. It checks token signatures, expiration, and scopes. It may call external identity providers (Auth0, Okta) or validate against a local user database. Auth services protect API resources from unauthorized access and ensure users can only access permitted data. Auth services validate identity and enforce access control for API resources.","analogy":"Like a security guard checking IDs before allowing entry to a building","fact":"OAuth 2.0 is used by over 80% of major web APIs for authorization","mistake":"Never validate auth tokens on the client — always enforce authentication server-side."},{"id":"data","name":"Data Service","role":"Internal service that handles database operations and data management","how":"Data services encapsulate database access logic, providing a clean API for creating, reading, updating, and deleting data without exposing database details. Data services use ORMs or query builders to interact with databases. They implement CRUD operations, data validation, pagination, filtering, and caching. They expose REST or GraphQL endpoints for other services to consume. Data services abstract database complexity and provide consistent, secure data access to the rest of the application. Data services provide a clean API layer over database operations for other services to use.","analogy":"Like a bank teller who handles all the behind-the-counter transactions for customers","fact":"Well-designed data services can be reused across multiple applications in an organization","mistake":"Data services should not contain business logic — keep them focused on data access only."},{"id":"external","name":"External API","role":"Third-party services that provide additional functionality like payments, maps, or email","how":"External APIs are services built by other companies that your app can integrate with for specialized functionality — Stripe for payments, Google Maps for location, Twilio for SMS. Your app sends authenticated HTTP requests to external API endpoints. Responses are parsed and integrated into your app's functionality. Webhooks allow external services to push events to your app in real-time when something happens. External APIs let apps add powerful capabilities without building them from scratch — payment processing, maps, AI, and more. External APIs enable apps to integrate specialized third-party services seamlessly.","analogy":"Like plugging into the electrical grid instead of generating your own power","fact":"Stripe processes billions of dollars in transactions every year through its API","mistake":"External APIs can change or go down — always implement graceful degradation and monitor for breaking changes."},{"id":"client","name":"Client App","role":"The end-user application that ultimately consumes the API output","how":"The client app — web browser, mobile app, or desktop app — receives API responses and presents the data to users in a meaningful, interactive way. The client app calls APIs to fetch data, submits user input via POST/PUT requests, handles loading/error states, and renders the UI. Modern apps may use GraphQL to request exactly the data needed, reducing over-fetching. The client app is where all API data ultimately reaches users — without clients, APIs would have no purpose. Client apps are the consumers of API data, presenting it to users through intuitive interfaces.","analogy":"Like a store display that presents products (data) to customers in an attractive, organized way","fact":"The average mobile app communicates with 5-10 different APIs","mistake":"Client apps should handle API errors gracefully — show user-friendly messages instead of raw error codes."}],"conns":[["app","gateway"],["gateway","auth"],["auth","data"],["data","external"],["external","client"]],"quiz":[{"q":"What is the primary purpose of an API?","opts":["To render web pages","To let applications communicate and share data or functionality","To store database records","To compile code"],"a":1,"why":"The correct answer is \"To let applications communicate and share data or functionality\"."},{"q":"What does an API gateway do?","opts":["Only load balances traffic","Routes requests, handles auth, rate limiting, and transformation","Replaces the need for a database","Compiles API code"],"a":1,"why":"The correct answer is \"Routes requests, handles auth, rate limiting, and transformation\"."},{"q":"Why should auth validation happen server-side?","opts":["It's faster on the server","Client-side validation is insecure and can be bypassed","Server doesn't need auth","Auth is always optional"],"a":1,"why":"The correct answer is \"Client-side validation is insecure and can be bypassed\"."},{"q":"What is the benefit of using external APIs?","opts":["They're always free","They let apps add specialized functionality without building it from scratch","They replace the need for a frontend","They eliminate the need for servers"],"a":1,"why":"The correct answer is \"They let apps add specialized functionality without building it from scratch\"."},{"q":"What is a webhook in the context of APIs?","opts":["A type of database","A way for external services to push real-time events to your app","A frontend framework","A CSS styling method"],"a":1,"why":"The correct answer is \"A way for external services to push real-time events to your app\"."},{"q":"How many APIs might a typical mobile app communicate with?","opts":["0-1","10-20","5-10","Over 100"],"a":2,"why":"The correct answer is \"5-10\"."}]};

  var NS = 'http://www.w3.org/2000/svg';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduceMotion = false;
  try { reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  var state = {
    playing: false, speed: 1, t: 0, step: 0, selected: null,
    explored: {}, answered: 0, correct: 0,
    zoom: 1, panX: 0, panY: 0,
    pos: {}, edges: [], words: [], raf: 0, last: 0, stepClock: 0,
    suppressClick: false
  };
  var els = {};

  function svgEl(tag, attrs) {
    var el = document.createElementNS(NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] !== undefined && attrs[k] !== null) el.setAttribute(k, attrs[k]); });
    return el;
  }

  function wrapText(str, max, maxLines) {
    str = String(str || '').replace(/\s+/g, ' ').trim();
    if (!str) return [];
    var words = str.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (w.length > max) {
        if (cur) { lines.push(cur); cur = ''; }
        while (w.length > max) { lines.push(w.slice(0, max - 1) + '-'); w = w.slice(max - 1); }
        cur = w;
        continue;
      }
      if (!cur) cur = w;
      else if ((cur + ' ' + w).length <= max) cur += ' ' + w;
      else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      lines[maxLines - 1] = last.length >= max ? last.slice(0, max - 2) + '…' : last + '…';
    }
    return lines;
  }

  function isChain(nodes, conns) {
    if (!conns || conns.length !== nodes.length - 1) return false;
    for (var i = 0; i < conns.length; i++) {
      if (conns[i][0] !== nodes[i].id || conns[i][1] !== nodes[i + 1].id) return false;
    }
    return true;
  }

  function computePositions() {
    var nodes = D.nodes, conns = D.conns || [], pos = {}, kind = D.layout || '';
    if (!kind) {
      if (isChain(nodes, conns)) kind = nodes.length > 5 ? 'grid' : 'flow';
      else if (nodes.length > 5) kind = 'grid';
      else {
        var out = {};
        conns.forEach(function (c) { out[c[0]] = (out[c[0]] || 0) + 1; });
        var maxOut = 0;
        Object.keys(out).forEach(function (k) { if (out[k] > maxOut) maxOut = out[k]; });
        kind = maxOut >= Math.max(2, nodes.length - 2) ? 'hub' : 'flow';
      }
    }
    var w = 170, h = 86, n = nodes.length;
    if (kind === 'hub' && n >= 4) {
      pos[nodes[0].id] = { x: 500, y: 280, w: 190, h: 94, index: 0 };
      var rest = nodes.slice(1), rx = 330, ry = 165;
      rest.forEach(function (nd, i) {
        var ang = -Math.PI / 2 + i * 2 * Math.PI / rest.length;
        pos[nd.id] = { x: 500 + Math.cos(ang) * rx, y: 280 + Math.sin(ang) * ry, w: w, h: h, index: i + 1 };
      });
    } else if (kind === 'cycle' && n >= 3) {
      nodes.forEach(function (nd, i) {
        var ang = -Math.PI / 2 + i * 2 * Math.PI / n;
        pos[nd.id] = { x: 500 + Math.cos(ang) * 330, y: 280 + Math.sin(ang) * 160, w: w, h: h, index: i };
      });
    } else if ((kind === 'grid' || n > 5) && n >= 4) {
      var cols = n <= 4 ? 2 : Math.ceil(n / 2);
      var row1 = nodes.slice(0, cols), row2 = nodes.slice(cols);
      function rowXs(count, snakeRightToLeft) {
        var xs = [], margin = 150, span = 700;
        if (count === 1) return [500];
        for (var j = 0; j < count; j++) xs.push(margin + j * span / (count - 1));
        if (snakeRightToLeft) xs.reverse();
        return xs;
      }
      var xs1 = rowXs(row1.length, false), xs2 = rowXs(row2.length, true);
      row1.forEach(function (nd, i) { pos[nd.id] = { x: xs1[i], y: 170, w: w, h: h, index: i }; });
      row2.forEach(function (nd, i) { pos[nd.id] = { x: xs2[i], y: 390, w: w, h: h, index: cols + i }; });
    } else {
      var spacing = n <= 4 ? 245 : 198;
      nodes.forEach(function (nd, i) {
        pos[nd.id] = { x: 500 + (i - (n - 1) / 2) * spacing, y: 280, w: w, h: h, index: i };
      });
    }
    return pos;
  }

  function boundaryPoint(from, to) {
    var dx = to.x - from.x, dy = to.y - from.y;
    var hw = from.w / 2 + 4, hh = from.h / 2 + 4;
    var scale = 1 / Math.max(Math.abs(dx) / hw, Math.abs(dy) / hh, 0.0001);
    return { x: from.x + dx * scale, y: from.y + dy * scale };
  }

  function edgePath(a, b) {
    var s = boundaryPoint(a, b), e = boundaryPoint(b, a);
    var dx = e.x - s.x, dy = e.y - s.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
    var mx = (s.x + e.x) / 2, my = (s.y + e.y) / 2;
    var bend = Math.min(46, len * 0.16);
    var cx = mx - dy / len * bend, cy = my + dx / len * bend;
    return 'M' + s.x.toFixed(1) + ',' + s.y.toFixed(1) + ' Q' + cx.toFixed(1) + ',' + cy.toFixed(1) + ' ' + e.x.toFixed(1) + ',' + e.y.toFixed(1);
  }

  function buildDiagram() {
    var vp = els.viewport;
    while (vp.firstChild) vp.removeChild(vp.firstChild);
    state.pos = computePositions();
    state.edges = [];
    var conns = D.conns && D.conns.length ? D.conns : D.nodes.slice(1).map(function (n, i) { return [D.nodes[i].id, n.id]; });
    conns.forEach(function (pair) {
      var a = state.pos[pair[0]], b = state.pos[pair[1]];
      if (!a || !b) return;
      var path = svgEl('path', { d: edgePath(a, b), class: 'ed-edge', 'marker-end': 'url(#ed-arrow)' });
      vp.appendChild(path);
      var dot = svgEl('circle', { r: 4.5, class: 'ed-dot', cx: 0, cy: 0 });
      vp.appendChild(dot);
      var len = 0;
      try { len = path.getTotalLength(); } catch (e) { len = 0; }
      state.edges.push({ from: pair[0], to: pair[1], path: path, dot: dot, len: len });
    });
    D.nodes.forEach(function (nd, i) {
      var p = state.pos[nd.id];
      if (!p) return;
      var g = svgEl('g', { class: 'ed-node', 'data-id': nd.id, tabindex: '0', role: 'button', 'aria-label': nd.name + ': ' + nd.role });
      g.appendChild(svgEl('rect', { x: p.x - p.w / 2, y: p.y - p.h / 2, width: p.w, height: p.h, rx: 16 }));
      var bx = p.x - p.w / 2 + 23;
      g.appendChild(svgEl('circle', { cx: bx, cy: p.y, r: 12, class: 'ed-badge-bg' }));
      var num = svgEl('text', { x: bx, y: p.y + 4, 'text-anchor': 'middle', 'font-size': '11', class: 'ed-badge-num' });
      num.textContent = String(i + 1);
      g.appendChild(num);
      var tx = p.x - p.w / 2 + 42;
      var nameLines = wrapText(nd.name, 15, 2);
      var roleLines = wrapText(nd.role, 22, 2);
      var lhName = 17, lhRole = 13.5;
      var total = nameLines.length * lhName + (roleLines.length ? 4 + roleLines.length * lhRole : 0);
      var startY = p.y - total / 2 + 12.5;
      var nameEl = svgEl('text', { x: tx, 'text-anchor': 'start', class: 'ed-name', 'font-size': '14' });
      nameLines.forEach(function (line, li) {
        var ts = svgEl('tspan', { x: tx, y: startY + li * lhName });
        ts.textContent = line;
        nameEl.appendChild(ts);
      });
      g.appendChild(nameEl);
      roleLines.forEach(function (line, li) {
        var rt = svgEl('text', { x: tx, y: startY + nameLines.length * lhName + 2 + li * lhRole, 'text-anchor': 'start', class: 'ed-role', 'font-size': '10.5' });
        rt.textContent = line;
        g.appendChild(rt);
      });
      g.addEventListener('click', function () {
        if (state.suppressClick) { state.suppressClick = false; return; }
        selectNode(nd.id, false);
      });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectNode(nd.id, false); }
      });
      vp.appendChild(g);
    });
    applyView();
  }

  function applyView() {
    var cx = 500, cy = 280;
    els.viewport.setAttribute('transform', 'translate(' + (cx + state.panX).toFixed(1) + ' ' + (cy + state.panY).toFixed(1) + ') scale(' + state.zoom.toFixed(3) + ') translate(' + (-cx) + ' ' + (-cy) + ')');
    els.zoomVal.textContent = Math.round(state.zoom * 100) + '%';
  }

  function zoomAt(factor, mx, my) {
    var nz = Math.max(0.6, Math.min(2.6, state.zoom * factor));
    if (Math.abs(nz - state.zoom) < 0.001) return;
    var cx = 500, cy = 280, ratio = nz / state.zoom;
    state.panX = (mx - cx) - (mx - cx - state.panX) * ratio;
    state.panY = (my - cy) - (my - cy - state.panY) * ratio;
    state.zoom = nz;
    applyView();
  }

  function setupZoomPan() {
    els.zoomIn.addEventListener('click', function () { zoomAt(1.22, 500, 280); });
    els.zoomOut.addEventListener('click', function () { zoomAt(0.82, 500, 280); });
    els.zoomReset.addEventListener('click', function () { state.zoom = 1; state.panX = 0; state.panY = 0; applyView(); });
    els.svg.addEventListener('wheel', function (e) {
      e.preventDefault();
      var rect = els.svg.getBoundingClientRect();
      var mx = (e.clientX - rect.left) / rect.width * 1000;
      var my = (e.clientY - rect.top) / rect.height * 560;
      zoomAt(e.deltaY < 0 ? 1.12 : 0.89, mx, my);
    }, { passive: false });
    var drag = null;
    els.svg.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (e.target && e.target.closest && e.target.closest('.ed-node')) return;
      drag = { x: e.clientX, y: e.clientY, panX: state.panX, panY: state.panY };
      els.svg.classList.add('is-dragging');
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var rect = els.svg.getBoundingClientRect();
      state.panX = drag.panX + (e.clientX - drag.x) * (1000 / rect.width);
      state.panY = drag.panY + (e.clientY - drag.y) * (560 / rect.height);
      applyView();
    });
    window.addEventListener('pointerup', function () {
      if (!drag) return;
      drag = null;
      els.svg.classList.remove('is-dragging');
    });
  }

  function renderInfo(nd) {
    var box = els.info;
    box.innerHTML = '';
    var h = document.createElement('h2');
    h.textContent = nd.name;
    box.appendChild(h);
    if (nd.role) {
      var role = document.createElement('p');
      role.className = 'ed-role';
      role.textContent = nd.role;
      box.appendChild(role);
    }
    var rows = [
      ['How it works', nd.how],
      ['Analogy', nd.analogy],
      ['Did you know', nd.fact],
      ['Common mistake', nd.mistake]
    ].filter(function (r) { return r[1] && String(r[1]).trim(); });
    if (!rows.length) return;
    var dl = document.createElement('dl');
    rows.forEach(function (r) {
      var wrap = document.createElement('div');
      var dt = document.createElement('dt');
      dt.textContent = r[0];
      var dd = document.createElement('dd');
      dd.textContent = r[1];
      wrap.appendChild(dt);
      wrap.appendChild(dd);
      dl.appendChild(wrap);
    });
    box.appendChild(dl);
  }

  function updateExplore() {
    var n = D.nodes.length;
    var ex = Object.keys(state.explored).filter(function (k) { return state.explored[k]; }).length;
    els.exploreCount.textContent = 'Explored ' + ex + ' of ' + n + ' parts';
    els.exploreMeter.style.width = Math.round(ex / n * 100) + '%';
  }

  function selectNode(id, fromStep) {
    var idx = -1;
    D.nodes.forEach(function (n, i) { if (n.id === id) idx = i; });
    if (idx < 0) return;
    state.selected = id;
    state.step = idx;
    state.explored[id] = true;
    state.stepClock = 0;
    $$('.ed-node', els.viewport).forEach(function (g) {
      g.classList.toggle('is-active', g.getAttribute('data-id') === id);
    });
    state.edges.forEach(function (edge) {
      edge.path.classList.toggle('is-hot', edge.from === id || edge.to === id);
    });
    renderInfo(D.nodes[idx]);
    updateExplore();
    if (!fromStep) updateStepUI();
  }

  function updateStepUI() {
    var n = D.nodes.length, nd = D.nodes[state.step];
    els.stepCount.textContent = (state.step + 1) + ' / ' + n;
    els.prev.disabled = state.step === 0;
    els.next.disabled = state.step === n - 1;
    $$('button', els.steps).forEach(function (b, i) { b.classList.toggle('is-active', i === state.step); });
    els.caption.innerHTML = '';
    var strong = document.createElement('strong');
    strong.textContent = (state.step + 1) + '. ' + nd.name;
    els.caption.appendChild(strong);
    els.caption.appendChild(document.createTextNode(' — ' + nd.role));
  }

  function setStep(i) {
    if (state.playing) pause();
    var n = D.nodes.length;
    var next = Math.max(0, Math.min(n - 1, i));
    selectNode(D.nodes[next].id, true);
    updateStepUI();
  }

  function hideDots() {
    state.edges.forEach(function (edge) { edge.dot.style.opacity = '0'; });
  }

  function pause() {
    state.playing = false;
    els.play.textContent = 'Play';
    els.play.setAttribute('aria-pressed', 'false');
    hideDots();
    updateStepUI();
  }

  function frame(ts) {
    if (!state.playing) return;
    if (!state.last) state.last = ts;
    var dt = Math.min((ts - state.last) / 1000, 0.08);
    state.last = ts;
    state.t += dt * state.speed;
    state.stepClock += dt * state.speed;
    if (state.stepClock > 2.4) {
      state.stepClock = 0;
      var next = (state.step + 1) % D.nodes.length;
      selectNode(D.nodes[next].id, true);
      updateStepUI();
    }
    state.edges.forEach(function (edge, i) {
      if (!edge.len) return;
      var p = (state.t * 0.33 + i * 0.17) % 1;
      var pt = edge.path.getPointAtLength(p * edge.len);
      edge.dot.setAttribute('cx', pt.x.toFixed(1));
      edge.dot.setAttribute('cy', pt.y.toFixed(1));
      edge.dot.style.opacity = '1';
    });
    state.raf = requestAnimationFrame(frame);
  }

  function togglePlay() {
    if (state.playing) { pause(); return; }
    state.playing = true;
    state.last = 0;
    state.stepClock = 0;
    els.play.textContent = 'Pause';
    els.play.setAttribute('aria-pressed', 'true');
    updateStepUI();
    state.raf = requestAnimationFrame(frame);
  }

  function setupTour() {
    els.steps.innerHTML = '';
    D.nodes.forEach(function (nd, i) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = '<span class="n">' + (i + 1) + '</span><span></span>';
      b.lastChild.textContent = nd.name;
      b.addEventListener('click', function () { setStep(i); });
      li.appendChild(b);
      els.steps.appendChild(li);
    });
    els.play.addEventListener('click', togglePlay);
    els.prev.addEventListener('click', function () { setStep(state.step - 1); });
    els.next.addEventListener('click', function () { setStep(state.step + 1); });
    els.speed.addEventListener('input', function () {
      state.speed = parseFloat(this.value) || 1;
      els.speedVal.textContent = (state.speed === Math.floor(state.speed) ? state.speed.toFixed(0) : state.speed.toFixed(2).replace(/0$/, '')) + '×';
    });
    updateStepUI();
  }

  function markChapter() {
    if (!D.chapterKey) return false;
    try {
      var prog = JSON.parse(localStorage.getItem('consica-progress') || '{}') || {};
      if (!prog[D.chapterKey]) {
        prog[D.chapterKey] = 1;
        localStorage.setItem('consica-progress', JSON.stringify(prog));
      }
      return true;
    } catch (e) { return false; }
  }

  function updateQuizUI() {
    var total = D.quiz.length;
    els.quizScore.textContent = state.correct + ' of ' + total + ' correct';
    els.quizMeter.style.width = Math.round(state.answered / total * 100) + '%';
    if (state.answered >= total) showQuizResult();
  }

  function showQuizResult() {
    var total = D.quiz.length, allRight = state.correct === total;
    var saved = markChapter();
    els.result.innerHTML = '';
    var h = document.createElement('h3');
    h.textContent = allRight ? 'Challenge complete: ' + total + ' of ' + total : 'You scored ' + state.correct + ' of ' + total;
    var p = document.createElement('p');
    p.textContent = allRight
      ? 'You explored the diagram and answered every question correctly.' + (saved ? ' This chapter is marked complete.' : '')
      : 'Review the tour above, then try again to improve your score.' + (saved ? ' This chapter is marked complete.' : '');
    var acts = document.createElement('div');
    acts.className = 'acts';
    var retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'ed-btn ghost';
    retry.textContent = 'Try again';
    retry.addEventListener('click', resetQuiz);
    acts.appendChild(retry);
    els.result.appendChild(h);
    els.result.appendChild(p);
    els.result.appendChild(acts);
    els.result.hidden = false;
  }

  function resetQuiz() {
    state.answered = 0;
    state.correct = 0;
    els.result.hidden = true;
    $$('.ed-q', els.quiz).forEach(function (qEl) {
      qEl.classList.remove('is-locked');
      $$('label', qEl).forEach(function (l) {
        l.classList.remove('is-right', 'is-wrong');
        var input = $('input', l);
        if (input) input.disabled = false;
      });
      var why = $('.why', qEl);
      if (why) { why.hidden = true; why.textContent = ''; }
    });
    updateQuizUI();
  }

  function setupQuiz() {
    if (!D.quiz || !D.quiz.length) { els.quizWrap.hidden = true; return; }
    els.quiz.innerHTML = '';
    D.quiz.forEach(function (q, qi) {
      var qEl = document.createElement('div');
      qEl.className = 'ed-q';
      var p = document.createElement('p');
      p.className = 'q-text';
      p.id = 'ed-q-' + qi;
      p.textContent = (qi + 1) + '. ' + q.q;
      qEl.appendChild(p);
      var opts = document.createElement('div');
      opts.className = 'q-opts';
      opts.setAttribute('role', 'radiogroup');
      opts.setAttribute('aria-labelledby', p.id);
      var labels = [];
      q.opts.forEach(function (opt, oi) {
        var label = document.createElement('label');
        var input = document.createElement('input');
        input.type = 'radio';
        input.name = 'ed-q-' + qi;
        input.value = String(oi);
        var span = document.createElement('span');
        span.textContent = opt;
        label.appendChild(input);
        label.appendChild(span);
        input.addEventListener('change', function () {
          if (qEl.classList.contains('is-locked')) return;
          qEl.classList.add('is-locked');
          labels.forEach(function (l, li) {
            var inp = $('input', l);
            if (inp) inp.disabled = true;
            if (li === q.a) l.classList.add('is-right');
            if (li === oi && oi !== q.a) l.classList.add('is-wrong');
          });
          var why = $('.why', qEl);
          why.hidden = false;
          why.textContent = (oi === q.a ? 'Correct. ' : 'Not quite. The answer is “' + q.opts[q.a] + '”. ') + (q.why || '');
          state.answered += 1;
          if (oi === q.a) state.correct += 1;
          updateQuizUI();
        });
        labels.push(label);
        opts.appendChild(label);
      });
      qEl.appendChild(opts);
      var why = document.createElement('p');
      why.className = 'why';
      why.hidden = true;
      qEl.appendChild(why);
      els.quiz.appendChild(qEl);
    });
    updateQuizUI();
  }

  function loadTheme() {
    var t = null;
    try { t = localStorage.getItem('consica-theme'); } catch (e) {}
    if (t !== 'light' && t !== 'dark') {
      try { t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch (e) { t = 'light'; }
    }
    return t;
  }

  function applyTheme(t, save) {
    document.documentElement.setAttribute('data-theme', t);
    els.theme.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    els.theme.setAttribute('title', t === 'dark' ? 'Light theme' : 'Dark theme');
    if (save) { try { localStorage.setItem('consica-theme', t); } catch (e) {} }
  }

  function setup() {
    els = {
      svg: $('#diagram'), viewport: $('#viewport'), theme: $('#theme-toggle'),
      play: $('#play'), prev: $('#prev'), next: $('#next'), stepCount: $('#step-count'),
      speed: $('#speed'), speedVal: $('#speed-val'), zoomIn: $('#zoom-in'), zoomOut: $('#zoom-out'),
      zoomReset: $('#zoom-reset'), zoomVal: $('#zoom-val'), caption: $('#caption'),
      info: $('#info'), steps: $('#steps'), exploreCount: $('#explore-count'), exploreMeter: $('#explore-meter'),
      quizWrap: $('#quiz-section'), quiz: $('#quiz'), quizScore: $('#quiz-score'), quizMeter: $('#quiz-meter'),
      result: $('#quiz-result'), splash: $('#splash'), error: $('#error'), errorText: $('#error-text')
    };
    applyTheme(loadTheme(), false);
    els.theme.addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      applyTheme(cur === 'dark' ? 'light' : 'dark', true);
    });
    setupZoomPan();
    buildDiagram();
    setupTour();
    setupQuiz();
    selectNode(D.nodes[0].id, false);
    updateStepUI();
    els.splash.hidden = true;
    if (reduceMotion) els.speed.value = '1';
  }

  function showError(e) {
    if (els.splash) els.splash.hidden = true;
    if (els.error) {
      els.error.hidden = false;
      els.errorText.textContent = 'The diagram could not start. Reload the page to try again.';
    }
    try { console.error('Diagram error:', e); } catch (err) {}
  }

  function init() {
    try { setup(); } catch (e) { showError(e); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
