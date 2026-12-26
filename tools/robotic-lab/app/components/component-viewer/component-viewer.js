/* ============================================================
   NEXORA · Component / Learning component viewer
   ------------------------------------------------------------
   Reads the LEARNING library (data/learn/components.js) for
   teaching content. The 2D artwork and pin geometry for the
   shared components arrive via the lab bridge
   (features/learn/data/components-lab-bridge.js), which swaps in
   the Robotic Lab drawings at load — so what you inspect here is
   the same art the lab wires up. Simulation behaviour still lives
   only in the lab; this file never writes to it.
   Provides: 2D clickable view · integrated 3D inspection workspace ·
   pin explorer · recognition quiz · circuit demo.
   ============================================================ */

(function () {
  "use strict";

  function ic(n) { return '<svg class="icon" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }

  /* Teaching display names for pin colour buckets (also used by the
     pin-detail fallback for lab-bridged terminals). */
  var KIND_NAMES = {
    power: "Power", gnd: "Ground", analog: "Analog",
    digital: "Digital I/O", pwm: "PWM", serial: "Serial", other: "Terminal"
  };

  /* Same buckets, names and colour language as the 3D inspector, so a
     pin keeps its identity when the workspace switches mode. */
  var KIND_COLOR = {
    power: "#ff8b7d", gnd: "#c3cdd4", digital: "#6ee7c4",
    pwm: "#ffc94d", analog: "#8fb8ff", serial: "#c9a6ff", other: "#cbd5e1"
  };
  var LEGEND = [
    { key: "power", name: "Power" },
    { key: "gnd", name: "Ground" },
    { key: "digital", name: "Digital" },
    { key: "pwm", name: "PWM" },
    { key: "analog", name: "Analog" },
    { key: "serial", name: "Serial" },
    { key: "other", name: "Other" }
  ];

  function lib() { return window.NXLearn.components; }

  /* Free-canvas view state (per mount): pan in screen px, zoom factor,
     rotation in degrees. Pure helpers below keep the math testable. */
  var PANZOOM_MIN = 0.4, PANZOOM_MAX = 3.5, ROT_STEP = 15;
  var PAN_KEY_STEP = 24, PAN_KEY_STEP_BIG = 96, DRAG_THRESHOLD_PX = 5;

  function clampZoom(z) { return Math.min(PANZOOM_MAX, Math.max(PANZOOM_MIN, z)); }
  function freshPanView() { return { x: 0, y: 0, z: 1, r: 0 }; }
  function viewTransform(v) {
    return "translate(" + v.x + "px, " + v.y + "px) rotate(" + v.r + "deg) scale(" + v.z + ")";
  }
  function panBy(v, dx, dy) { return { x: v.x + dx, y: v.y + dy, z: v.z, r: v.r }; }
  function rotateBy(v, deg) {
    var r = (v.r + deg) % 360;
    if (r > 180) r -= 360;
    if (r <= -180) r += 360;
    return { x: v.x, y: v.y, z: v.z, r: r };
  }
  /* Zoom keeping the stage point (px,py) — measured from the stage
     centre in screen px — fixed under the cursor. Rotation is carried
     through untouched; the anchor math is exact for r = 0 and a close,
     stable approximation otherwise. */
  function zoomAt(v, factor, px, py) {
    var z2 = clampZoom(v.z * factor);
    var k = v.z ? z2 / v.z : 1;
    return { x: px - (px - v.x) * k, y: py - (py - v.y) * k, z: z2, r: v.r };
  }

  /* ---------- shared free canvas -----------------------------------
     One drag / wheel / pinch / keyboard / double-click engine drives
     both the 2D viewer stage and the quiz stage, so the two canvases
     behave identically. Owns its view state; callers mutate through
     getView/setView/reset and ask consumedClick() before treating a
     click as an answer — a drag that moved is a pan, never a click. */
  function attachCanvas(host, sel) {
    var stage = host.querySelector(sel.stage);
    var viewG = host.querySelector(sel.view);
    var zoomEl = sel.zoom ? host.querySelector(sel.zoom) : null;
    var hitSel = sel.hit || "";
    var view = freshPanView();
    var pointers = {};
    var pinchBase = null;
    var downAt = null;
    var dragging = false;
    var suppressClick = false;

    function apply() {
      if (viewG) {
        viewG.style.transform = viewTransform(view);
        viewG.style.transformOrigin = "center";
      }
      if (zoomEl) zoomEl.textContent = Math.round(view.z * 100) + "%";
      /* 3D-parity readout stays in sync for wheel/pinch/keyboard zooms too. */
      var ro = null;
      try { ro = host.querySelector("[data-readout]"); } catch (e) { ro = null; }
      if (ro) {
        try { ro.textContent = "Zoom " + Math.round(view.z * 100) + "% · Rotate " + Math.round(view.r) + "°"; }
        catch (e2) { /* stub DOM */ }
      }
    }
    function pointerCount() { return Object.keys(pointers).length; }
    function capturePointer(e) {
      try { if (stage.setPointerCapture) stage.setPointerCapture(e.pointerId); }
      catch (err) { /* older browsers: pointerup still fires on release */ }
    }
    function onDown(e) {
      if (!stage) return;
      capturePointer(e);
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (pointerCount() === 2) {
        var ids = Object.keys(pointers);
        var a = pointers[ids[0]], b = pointers[ids[1]];
        pinchBase = {
          d: Math.hypot(a.x - b.x, a.y - b.y),
          mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2,
          view: { x: view.x, y: view.y, z: view.z, r: view.r }
        };
        downAt = null;
        dragging = false;
      } else if (pointerCount() === 1) {
        downAt = { x: e.clientX, y: e.clientY };
      }
    }
    function onMove(e) {
      if (pointers[e.pointerId] === undefined) return;
      var prev = pointers[e.pointerId];
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (pinchBase && pointerCount() >= 2) {
        var ids = Object.keys(pointers);
        var a = pointers[ids[0]], b = pointers[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y);
        var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (pinchBase.d > 0 && d > 0) {
          var r = stage.getBoundingClientRect();
          var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          var zoomed = zoomAt(pinchBase.view, d / pinchBase.d, pinchBase.mx - cx, pinchBase.my - cy);
          view = { x: zoomed.x + (mx - pinchBase.mx), y: zoomed.y + (my - pinchBase.my), z: zoomed.z, r: zoomed.r };
          apply();
        }
        suppressClick = true;
        return;
      }
      if (downAt) {
        var dx = e.clientX - downAt.x, dy = e.clientY - downAt.y;
        if (!dragging && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
          dragging = true;
          suppressClick = true;
          stage.classList.add("is-panning");
        }
        if (dragging) {
          view = panBy(view, e.clientX - prev.x, e.clientY - prev.y);
          apply();
        }
      }
    }
    function onUp(e) {
      delete pointers[e.pointerId];
      if (pointerCount() < 2) pinchBase = null;
      if (pointerCount() === 0) {
        downAt = null;
        dragging = false;
        if (stage) stage.classList.remove("is-panning");
      }
    }
    function onWheel(e) {
      if (typeof e.preventDefault === "function") e.preventDefault();
      var f = Math.exp(-(e.deltaY || 0) * 0.0016);
      if (f === 1) return;
      var r = stage.getBoundingClientRect();
      view = zoomAt(view, f,
        e.clientX - (r.left + r.width / 2),
        e.clientY - (r.top + r.height / 2));
      apply();
    }
    function onDblClick(e) {
      if (hitSel && e.target && e.target.closest && e.target.closest(hitSel)) return;
      var r = stage.getBoundingClientRect();
      var target = Math.abs(view.z - 1) < 0.15 ? 2 : 1;
      if (view.z === target) return;
      view = zoomAt(view, target / view.z,
        e.clientX - (r.left + r.width / 2),
        e.clientY - (r.top + r.height / 2));
      apply();
    }
    function onKeys(e) {
      var tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      var step = e.shiftKey ? PAN_KEY_STEP_BIG : PAN_KEY_STEP;
      var k = e.key, nv = null;
      if (k === "+" || k === "=") nv = { x: view.x, y: view.y, z: clampZoom(view.z * 1.25), r: view.r };
      else if (k === "-" || k === "_") nv = { x: view.x, y: view.y, z: clampZoom(view.z / 1.25), r: view.r };
      else if (k === "0") nv = freshPanView();
      else if (k === "ArrowLeft") nv = panBy(view, -step, 0);
      else if (k === "ArrowRight") nv = panBy(view, step, 0);
      else if (k === "ArrowUp") nv = panBy(view, 0, -step);
      else if (k === "ArrowDown") nv = panBy(view, 0, step);
      else if (k === "r") nv = rotateBy(view, ROT_STEP);
      else if (k === "R") nv = rotateBy(view, -ROT_STEP);
      else return;
      if (typeof e.preventDefault === "function") e.preventDefault();
      view = nv;
      apply();
    }
    function destroy() {
      if (!stage) return;
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerup", onUp);
      stage.removeEventListener("pointercancel", onUp);
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("dblclick", onDblClick);
      stage.removeEventListener("keydown", onKeys);
    }
    if (stage) {
      stage.addEventListener("pointerdown", onDown);
      stage.addEventListener("pointermove", onMove);
      stage.addEventListener("pointerup", onUp);
      stage.addEventListener("pointercancel", onUp);
      stage.addEventListener("wheel", onWheel, { passive: false });
      stage.addEventListener("dblclick", onDblClick);
      stage.addEventListener("keydown", onKeys);
    }
    apply();
    return {
      getView: function () { return { x: view.x, y: view.y, z: view.z, r: view.r }; },
      setView: function (v) {
        view = { x: v.x, y: v.y, z: clampZoom(v.z), r: v.r };
        apply();
      },
      reset: function () { view = freshPanView(); apply(); },
      consumedClick: function () {
        if (suppressClick) { suppressClick = false; return true; }
        return false;
      },
      destroy: destroy
    };
  }

  /* ============================================================
     Main viewer: 2D / 3D toggle + info panel
     ============================================================ */

  function mountViewer(host, id, opts) {
    var c = lib().get(id);
    if (!c) { host.innerHTML = '<p class="cv-empty">Component not found.</p>'; return null; }
    opts = opts || {};

    host.innerHTML =
      '<div class="cv">' +
        '<div class="cv-bar">' +
          '<div class="cv-modes" role="tablist">' +
            '<button class="cv-mode is-active" data-mode="2d" role="tab">2D</button>' +
            '<button class="cv-mode" data-mode="3d" role="tab" aria-label="Open 3D inspection view">3D</button>' +
          "</div>" +
          '<span class="cv-title">' + esc(c.name) + "</span>" +
          '<div class="cv-tools">' +
            '<button class="cv-tool" data-t="labels" title="Toggle labels (L)">' + ic("file") + "Labels</button>" +
            '<button class="cv-tool" data-t="zoom-out" title="Zoom out">−</button>' +
            '<span class="cv-zoom">100%</span>' +
            '<button class="cv-tool" data-t="zoom-in" title="Zoom in">+</button>' +
            '<button class="cv-tool" data-t="rot-ccw" title="Rotate counter-clockwise">↺</button>' +
            '<button class="cv-tool" data-t="rot-cw" title="Rotate clockwise">↻</button>' +
            '<button class="cv-tool" data-t="reset" title="Reset view (0)">' + ic("repeat") + "</button>" +
            '<button class="cv-tool" data-t="shortcuts" title="Keyboard shortcuts" aria-expanded="false">Keys</button>' +
          "</div>" +
        "</div>" +

        '<div class="cv-stage-wrap">' +
          '<div class="cv-stage cv-2d" data-stage="2d" tabindex="0" role="region" aria-label="Component canvas. Drag to move, scroll to zoom, arrow keys to move, plus and minus to zoom.">' +
            '<svg class="cv-svg" viewBox="' + (-c.w * 0.08) + " " + (-c.h * 0.12) + " " +
              (c.w * 1.16) + " " + (c.h * 1.3) + '" role="img" aria-label="' + esc(c.name) + '">' +
              '<g class="cv-view">' +
              '<g class="cv-art">' + c.svg2d() + "</g>" +
              '<g class="cv-hotspots"></g>' +
              '<g class="cv-pinspots"></g>' +
              "</g>" +
            "</svg>" +
            '<div class="cv-hover" data-hover hidden></div>' +
            '<div class="cv-readout" data-readout aria-hidden="true"></div>' +
            '<div class="cv-orbit-note">Drag to move · wheel or +/− to zoom · hover a pin for its name · click to keep details · , / . walks pins</div>' +
          "</div>" +
          '<div class="cv-legend" data-legend role="group" aria-label="Pin categories"></div>' +
          '<div class="cv-keys" data-shortcuts hidden>' +
            '<span><kbd>+</kbd><kbd>−</kbd> zoom</span>' +
            '<span><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> move</span>' +
            '<span><kbd>R</kbd> rotate</span>' +
            '<span><kbd>0</kbd> reset</span>' +
            '<span><kbd>L</kbd> labels</span>' +
            '<span><kbd>,</kbd><kbd>.</kbd> previous · next pin</span>' +
            '<span><kbd>Esc</kbd> clear selection</span>' +
          "</div>" +
        "</div>" +

        '<div class="cv-info" data-info></div>' +
      "</div>";

    var svg = host.querySelector(".cv-svg");
    var hotG = host.querySelector(".cv-hotspots");
    var pinG = host.querySelector(".cv-pinspots");
    var info = host.querySelector("[data-info]");
    var showLabels = true;
    var selected = null;
    /* 3D-parity state: persistent focus card, kind filter, shortcuts. */
    var focus = null;
    var hiddenKinds = {};
    var canvas = attachCanvas(host, {
      stage: ".cv-stage", view: ".cv-view", zoom: ".cv-zoom", hit: ".cv-hot,.cv-pin"
    });

    function kindFor(p) { return (p && p.kind) || "other"; }
    function partById(pid) {
      var ps = c.parts || [];
      for (var i = 0; i < ps.length; i++) if (ps[i].id === pid) return ps[i];
      return null;
    }
    function pinById(pid) {
      var ps = c.pins || [];
      for (var j = 0; j < ps.length; j++) if (ps[j].id === pid) return ps[j];
      return null;
    }
    function pinDetail(pid) {
      var pi = (c.pinInfo || {})[pid];
      if (pi) return pi;
      var p = pinById(pid);
      if (p && (p.label || p.note)) {
        return { type: KIND_NAMES[p.kind] || "Terminal", __title: p.label || pid, fn: p.note || "" };
      }
      return null;
    }
    function countKinds() {
      var counts = {};
      (c.pins || []).forEach(function (p) {
        if (p.x === undefined) return;
        var k = kindFor(p);
        counts[k] = (counts[k] || 0) + 1;
      });
      return counts;
    }

    /* ---------- hotspots ---------- */
    (c.parts || []).forEach(function (p) {
      var g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", "cv-hot");
      g.setAttribute("data-part", p.id);
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", p.name);
      g.innerHTML =
        '<rect x="' + p.x + '" y="' + p.y + '" width="' + p.w + '" height="' + p.h +
        '" rx="6" class="cv-hot-rect"/>' +
        '<text class="cv-hot-label" x="' + (p.x + p.w / 2) + '" y="' + (p.y - 6) + '" text-anchor="middle">' +
        esc(p.name) + "</text>";
      hotG.appendChild(g);
    });

    /* ---------- pin dots ---------- */
    (c.pins || []).forEach(function (p) {
      if (p.x === undefined) return;
      var g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", "cv-pin " + (p.kind || ""));
      g.setAttribute("data-pin", p.id);
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", "Pin " + p.id);
      g.innerHTML = '<circle cx="' + p.x + '" cy="' + p.y + '" r="11" class="cv-pin-dot"/>';
      pinG.appendChild(g);
    });

    /* ---------- info panel (3D parity: persistent overview + focus card + lists) ---------- */
    function overviewHTML() {
      /* The provenance line can be long (it names every document checked and
         what could not be retrieved), so the row shows its first sentence and
         keeps the whole note in the tooltip. */
      var sourceLine = String(c.source || "").trim();
      var stop = sourceLine.indexOf(". ");
      if (stop !== -1) sourceLine = sourceLine.slice(0, stop + 1);
      if (sourceLine.length > 118) sourceLine = sourceLine.slice(0, 115).replace(/[\s,;]+$/, "") + "…";
      /* Only cards with something to say are rendered: an empty box reads as a
         loading failure, and this rail exists to inform. Each card carries its
         own name so the host's icon and colour mapping stays stable even when
         one is absent (see features/learn/explore/explore.js). */
      var cards = [
        { key: "what", title: "What it does", text: c.whatItDoes },
        { key: "works", title: "How it works", text: c.howItWorks },
        { key: "appearance", title: "Physical appearance", text: c.appearance },
        { key: "connect", title: "How to connect", text: c.connect }
      ].filter(function (card) {
        return card.text !== undefined && card.text !== null && String(card.text).trim() !== "";
      });
      var lede = c.purpose && String(c.purpose).trim()
        ? "<p class=\"cv-purpose\">" + esc(c.purpose) + "</p>"
        : "";
      return '<div class="cv-info-head"><b>' + esc(c.name) + "</b>" +
        '<span class="badge">' + esc(c.category) + "</span></div>" +
        lede +
        (cards.length ? '<div class="cv-grid">' +
          cards.map(function (card) {
            return '<div data-card="' + card.key + '"><h5>' + card.title + "</h5><p>" + esc(card.text) + "</p></div>";
          }).join("") +
        "</div>" : "") +
        (c.electrical ? '<div class="cv-specs"><h5>' + ic("file") + "Technical characteristics</h5>" +
          Object.keys(c.electrical).map(function (k) {
            return '<div class="cv-spec"><span>' + esc(k) + "</span><b>" + esc(c.electrical[k]) + "</b></div>";
          }).join("") + "</div>" : "") +
        (c.pins && c.pins.length && c.pins[0].label ? '<div class="cv-specs"><h5>Pins</h5>' +
          c.pins.map(function (p) {
            return '<div class="cv-spec"><span>' + esc(p.label) + "</span><b>" + esc(p.note) + "</b></div>";
          }).join("") + "</div>" : "") +
        /* Where the facts came from. Only a plain http(s) link is ever emitted,
           and only when the definition carries one. */
        (c.source || (c.sourceUrl && /^https?:\/\/[^\s"'<>]+$/i.test(c.sourceUrl))
          ? '<div class="cv-specs"><h5>' + ic("file") + "Reference</h5>" +
            (c.source ? '<div class="cv-spec" title="' + esc(c.source) + '"><span>Source</span><b>' + esc(sourceLine) + "</b></div>" : "") +
            (c.sourceUrl && /^https?:\/\/[^\s"'<>]+$/i.test(c.sourceUrl)
              ? '<div class="cv-spec"><span>Datasheet</span><b><a href="' + esc(c.sourceUrl) + '" target="_blank" rel="noopener noreferrer">Open source ↗</a></b></div>'
              : "") +
          "</div>" : "") +
        (c.anatomy && c.anatomy.length ? '<div class="cv-list"><h5>Anatomy</h5><ul>' +
          c.anatomy.map(function (p) {
            return "<li><b>" + esc(p.name) + ".</b> " +
              esc([p.what, p.does, p.why].filter(Boolean).join(" ")) + "</li>";
          }).join("") + "</ul></div>" : "") +
        (c.mistakes ? '<div class="cv-list warn"><h5>' + ic("zap") + "Common mistakes</h5><ul>" +
          c.mistakes.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul></div>" : "") +
        (c.safety ? '<div class="cv-list safety"><h5>' + ic("shield") + "Safety</h5><p>" + esc(c.safety) + "</p></div>" : "") +
        (c.realWorld ? '<div class="cv-list"><h5>' + ic("globe") + "Real-world use</h5><ul>" +
          c.realWorld.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul></div>" : "") +
        (c.example ? '<div class="cv-example"><h5>Beginner example</h5><pre><code>' +
          window.NXApp.CodeEditor.highlight(c.example, "cpp") + "</code></pre></div>" : "") +
        '<div class="cv-cta"><button class="le-btn primary" data-open-lab>' + ic("chip") +
        "Try in Robotic Lab</button></div>";
    }

    /* Related components render dead last in the rail (after the
       closing note), so discovery never splits the learning flow. */
    function relatedHTML() {
      if (!c.related) return "";
      return '<div class="cv-related"><h5>Related components</h5><div class="chip-row">' +
        c.related.map(function (r) {
          var rc = lib().get(r);
          return rc ? '<a class="skill-tag" href="#/learn/explore/' + r + '">' + esc(rc.name) + "</a>" : "";
        }).join("") + "</div></div>";
    }

    /* Pin detail docks inside the Pin reference section, directly above
       the pin buttons — it never floats above the rail. Part detail
       keeps the legacy top card (Board parts has no such dock yet). */
    function pinFocusHTML() {
      if (!focus || focus.type !== "pin") return "";
      var pi = pinDetail(focus.id);
      if (!pi) return "";
      var pin = pinById(focus.id);
      var kind = pin ? kindFor(pin) : "other";
      return '<div class="cv-focus cv-focus-inline" data-focus style="--k:' + KIND_COLOR[kind] + '">' +
        '<div class="cv-focus-head"><span class="micro">Selected pin</span>' +
        '<span class="cv-focus-actions"><button type="button" data-back>Clear ✕</button></span></div>' +
        '<h4>' + esc(pi.__title || ("Pin " + String(focus.id).replace(/^GND[12]$/, "GND"))) + "</h4>" +
        '<div class="cv-focus-meta"><span class="cv-kind-chip" style="--k:' + KIND_COLOR[kind] + '">' +
          esc(KIND_NAMES[kind] || pi.type || "Terminal") + "</span></div>" +
        '<div class="cv-focus-body" aria-live="polite">' +
        '<p class="cv-focus-type">' + esc(pi.type) + "</p>" +
        '<p>' + esc(pi.fn) + "</p>" +
        (pi.use ? "<p><b>Use it for:</b> " + esc(pi.use) + "</p>" : "") +
        (pi.ex ? "<code>" + esc(pi.ex) + "</code>" : "") +
        "</div></div>";
    }

    function focusHTML() {
      if (!focus) return "";
      if (focus.type === "pin") return "";
      if (focus.type === "part") {
        var p = partById(focus.id);
        if (!p) return "";
        return '<div class="cv-focus" data-focus style="--k:var(--accent-2)">' +
          '<div class="cv-focus-head"><span class="micro">Selected part</span>' +
          '<span class="cv-focus-actions"><button type="button" data-back>Clear ✕</button></span></div>' +
          '<h4>' + esc(p.name) + "</h4>" +
          '<div class="cv-focus-meta"><span class="cv-kind-chip">Part</span></div>' +
          '<div class="cv-focus-body" aria-live="polite">' +
          '<div class="cv-grid">' +
            '<div><h5>What is it?</h5><p>' + esc(p.what) + "</p></div>" +
            '<div><h5>What does it do?</h5><p>' + esc(p.does) + "</p></div>" +
            '<div><h5>Why it matters</h5><p>' + esc(p.why) + "</p></div>" +
          "</div>" +
          (p.connected ? '<div class="cv-list"><h5>' + ic("network") + "Connected to</h5><ul>" +
            p.connected.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>" : "") +
          "</div></div>";
      }
      /* Pin focus renders inside Pin reference (pinFocusHTML), so a
         part-less pin focus leaves no top card. Unknown focus kinds
         (e.g. stale ids) must not resurrect the old floating card. */
      return "";
    }

    function listsHTML() {
      var out = "";
      if (c.parts && c.parts.length) {
        out += '<div class="cv-info-section"><h4>' + ic("grid") + "Board parts <span>" + c.parts.length + "</span></h4>" +
          '<div class="cv-parts">' +
          c.parts.map(function (p) {
            var on = focus && focus.type === "part" && focus.id === p.id;
            return '<button type="button" data-focus-part="' + esc(p.id) + '"' +
              (on ? ' class="is-sel"' : "") + ">" + esc(p.name) + "</button>";
          }).join("") + "</div></div>";
      }
      var pins = (c.pins || []).filter(function (p) { return p.x !== undefined; });
      if (pins.length) {
        out += '<div class="cv-info-section"><h4>' + ic("chip") + "Pin reference <span>" + pins.length + "</span></h4>" +
          pinFocusHTML() +
          '<div class="cv-pins">' +
          pins.map(function (p) {
            var k = kindFor(p);
            var on = focus && focus.type === "pin" && focus.id === p.id;
            return '<button type="button" data-focus-pin="' + esc(p.id) + '"' +
              (on ? ' class="is-sel"' : "") + ' style="--k:' + KIND_COLOR[k] + '" title="' +
              esc(p.label || p.id) + '">' + esc(p.id.replace(/^GND[12]$/, "GND")) + "</button>";
          }).join("") + "</div></div>";
      }
      return out;
    }

    function renderInfo() {
      if (!info) return;
      info.innerHTML = focusHTML() +
        '<div class="cv-overview">' + overviewHTML() + "</div>" +
        listsHTML() +
        '<div class="cv-info-note">This view shows the part on its own. Wiring and simulated state live in the Robotic Lab.</div>' +
        relatedHTML();
    }

    function showOverview() {
      selected = null;
      focus = null;
      try {
        host.querySelectorAll(".cv-hot").forEach(function (h) { h.classList.remove("is-sel"); });
        host.querySelectorAll(".cv-pin").forEach(function (n) { n.classList.remove("is-sel"); });
      } catch (e) { /* stub DOM */ }
      renderInfo();
    }

    function showPart(pid) {
      var p = partById(pid);
      if (!p) return;
      selected = pid;
      focus = { type: "part", id: pid };
      try {
        host.querySelectorAll(".cv-hot").forEach(function (h) {
          h.classList.toggle("is-sel", h.dataset && h.dataset.part === pid);
        });
        host.querySelectorAll(".cv-pin").forEach(function (n) { n.classList.remove("is-sel"); });
      } catch (e) { /* stub DOM */ }
      renderInfo();
    }

    function showPin(pid) {
      var pi = pinDetail(pid);
      if (!pi) return;
      focus = { type: "pin", id: pid };
      try {
        host.querySelectorAll(".cv-pin").forEach(function (n) {
          n.classList.toggle("is-sel", n.dataset && n.dataset.pin === pid);
        });
        host.querySelectorAll(".cv-hot").forEach(function (h) { h.classList.remove("is-sel"); });
      } catch (e) { /* stub DOM */ }
      renderInfo();
    }

    /* ---------- 3D-parity chrome: legend, hover, readout ---------- */
    function renderLegend() {
      var el = null;
      try { el = host.querySelector("[data-legend]"); } catch (e) { el = null; }
      if (!el) return;
      var counts = countKinds();
      var keys = LEGEND.filter(function (k) { return counts[k.key]; });
      if (!keys.length) { el.innerHTML = ""; el.hidden = true; return; }
      el.hidden = false;
      el.innerHTML = keys.map(function (k) {
        var on = !hiddenKinds[k.key];
        return '<button type="button" class="cv-legend-item" data-cv-kind="' + k.key + '" aria-pressed="' + on + '"' +
          ' aria-label="' + (on ? "Hide " : "Show ") + k.name + " pins (" + counts[k.key] + ')" title="' +
          (on ? "Hide " : "Show ") + k.name + ' pins">' +
          '<i aria-hidden="true" style="background:' + KIND_COLOR[k.key] + '"></i>' +
          "<span>" + k.name + "</span><b>" + counts[k.key] + "</b></button>";
      }).join("") +
        (Object.keys(hiddenKinds).length
          ? '<button type="button" class="cv-legend-all" data-cv-kind="all">Show all</button>'
          : "");
    }

    function applyKindFilter() {
      var nodes = [];
      try { nodes = host.querySelectorAll(".cv-pin"); } catch (e) { nodes = []; }
      (nodes || []).forEach(function (n) {
        var pid = n.dataset && n.dataset.pin;
        var p = pid ? pinById(pid) : null;
        var k = p ? kindFor(p) : "other";
        var hide = !!hiddenKinds[k];
        try {
          n.classList.toggle("is-dim", hide);
          if (n.style) n.style.opacity = hide ? "0.18" : "";
        } catch (e) { /* stub DOM */ }
      });
    }

    function toggleKind(kind) {
      if (kind === "all") hiddenKinds = {};
      else if (hiddenKinds[kind]) delete hiddenKinds[kind];
      else hiddenKinds[kind] = true;
      renderLegend();
      applyKindFilter();
    }

    function syncReadout() {
      var el = null;
      try { el = host.querySelector("[data-readout]"); } catch (e) { el = null; }
      if (!el) return;
      var v = null;
      try { v = canvas.getView(); } catch (e) { v = null; }
      if (!v) return;
      el.textContent = "Zoom " + Math.round(v.z * 100) + "% · Rotate " + Math.round(v.r) + "°";
    }

    function updateHover(html) {
      var el = null;
      try { el = host.querySelector("[data-hover]"); } catch (e) { el = null; }
      if (!el) return;
      if (!html) {
        el.hidden = true;
        try { el.innerHTML = ""; } catch (e) { /* stub */ }
        return;
      }
      el.hidden = false;
      try { el.innerHTML = html; } catch (e) { /* stub */ }
    }

    function hoverHTMLForPin(pid) {
      var p = pinById(pid);
      var pi = pinDetail(pid);
      var k = p ? kindFor(p) : "other";
      return '<span class="cv-hover-kind" style="--k:' + KIND_COLOR[k] + '">' +
        esc(KIND_NAMES[k] || "Terminal") + "</span>" +
        "<b>" + esc((pi && pi.__title) || (p && p.label) || ("Pin " + pid)) + "</b>" +
        (pi && pi.fn ? "<p>" + esc(pi.fn) + "</p>" : "") +
        '<span class="cv-hover-hint">Click to keep details open · , / . walks pins</span>';
    }

    function hoverHTMLForPart(pid) {
      var p = partById(pid);
      if (!p) return "";
      return '<span class="cv-hover-kind">Part</span><b>' + esc(p.name) + "</b>" +
        (p.does ? "<p>" + esc(p.does) + "</p>" : "") +
        '<span class="cv-hover-hint">Click to keep details open</span>';
    }

    function cycleFocus(dir) {
      var pins = (c.pins || []).filter(function (p) { return p.x !== undefined; });
      if (!pins.length) return false;
      var at = -1;
      if (focus && focus.type === "pin") {
        for (var i = 0; i < pins.length; i++) if (pins[i].id === focus.id) { at = i; break; }
      }
      var next = at < 0 ? (dir > 0 ? 0 : pins.length - 1) : (at + dir + pins.length) % pins.length;
      showPin(pins[next].id);
      return true;
    }

    /* ---------- interactions ---------- */
    if (typeof host._nxComponentViewerCleanup === "function") {
      host._nxComponentViewerCleanup();
    }

    function onViewerClick(e) {
      if (canvas.consumedClick()) return;
      var mode = e.target.closest(".cv-mode");
      var tool = e.target.closest(".cv-tool");
      var legend = e.target.closest("[data-cv-kind]");
      var focusPin = e.target.closest("[data-focus-pin]");
      var focusPart = e.target.closest("[data-focus-part]");
      var hot = e.target.closest(".cv-hot");
      var pin = e.target.closest(".cv-pin");
      var back = e.target.closest("[data-back]");
      var lab = e.target.closest("[data-open-lab]");

      if (legend) { toggleKind(legend.dataset.cvKind); return; }
      if (focusPin) { showPin(focusPin.dataset.focusPin); return; }
      if (focusPart) { showPart(focusPart.dataset.focusPart); return; }
      if (mode) {
        if (mode.dataset.mode === "3d") {
          /* Explore owns the view switch. Keep the same route and replace only
             the Explore workspace so 3D never behaves like a popup/window. */
          if (typeof opts.on3D === "function") {
            opts.on3D(c);
          } else if (window.NXLearn.component3d && typeof window.NXLearn.component3d.mount === "function") {
            window.NXLearn.component3d.mount(host, c, {
              onClose: function () { mountViewer(host, c.id, opts); }
            });
          }
          return;
        }
        host.querySelectorAll(".cv-mode").forEach(function (m) {
          m.classList.toggle("is-active", m.dataset.mode === "2d");
        });
        return;
      }
      if (tool) {
        var t = tool.dataset.t;
        /* Button zooms keep the centre fixed, so pan is untouched and
           only the factor changes (zoomAt is for cursor-anchored zoom). */
        var v0 = canvas.getView();
        if (t === "zoom-in") canvas.setView({ x: v0.x, y: v0.y, z: clampZoom(v0.z * 1.25), r: v0.r });
        if (t === "zoom-out") canvas.setView({ x: v0.x, y: v0.y, z: clampZoom(v0.z / 1.25), r: v0.r });
        if (t === "rot-cw") canvas.setView(rotateBy(v0, ROT_STEP));
        if (t === "rot-ccw") canvas.setView(rotateBy(v0, -ROT_STEP));
        if (t === "reset") canvas.reset();
        if (t === "labels") {
          showLabels = !showLabels;
          var cv = null;
          try { cv = host.querySelector(".cv"); } catch (err) { cv = null; }
          if (cv) cv.classList.toggle("hide-labels", !showLabels);
          try { tool.classList.toggle("is-on", showLabels); } catch (err2) { /* stub */ }
        }
        if (t === "shortcuts") {
          var keys = null;
          try { keys = host.querySelector("[data-shortcuts]"); } catch (err3) { keys = null; }
          if (keys) {
            keys.hidden = !keys.hidden;
            try { tool.setAttribute("aria-expanded", String(!keys.hidden)); } catch (err4) { /* stub */ }
          }
        }
        syncReadout();
        return;
      }
      if (back) { showOverview(); return; }
      if (lab) { window.NXApp.router.go("playground/robotic-lab"); return; }
      if (pin) { showPin(pin.dataset.pin); return; }
      if (hot) { showPart(hot.dataset.part); return; }
    }

    function onViewerKeydown(e) {
      if (e.key === "Escape") {
        if (focus) { e.preventDefault(); showOverview(); }
        return;
      }
      if (e.key === "," || e.key === "<") { e.preventDefault(); cycleFocus(-1); return; }
      if (e.key === "." || e.key === ">") { e.preventDefault(); cycleFocus(1); return; }
      if (e.key === "l" || e.key === "L") {
        var lbl = null;
        try { lbl = host.querySelector('[data-t="labels"]'); } catch (err) { lbl = null; }
        if (lbl) {
          showLabels = !showLabels;
          var cvEl = null;
          try { cvEl = host.querySelector(".cv"); } catch (err2) { cvEl = null; }
          if (cvEl) cvEl.classList.toggle("hide-labels", !showLabels);
          try { lbl.classList.toggle("is-on", showLabels); } catch (err3) { /* stub */ }
        }
        return;
      }
      if (e.key !== "Enter" && e.key !== " ") return;
      var hot = e.target.closest(".cv-hot");
      var pin = e.target.closest(".cv-pin");
      if (hot) { e.preventDefault(); showPart(hot.dataset.part); }
      if (pin) { e.preventDefault(); showPin(pin.dataset.pin); }
    }

    function onViewerHover(e) {
      var pin = e.target && e.target.closest ? e.target.closest(".cv-pin") : null;
      var hot = !pin && e.target && e.target.closest ? e.target.closest(".cv-hot") : null;
      if (pin && pin.dataset) updateHover(hoverHTMLForPin(pin.dataset.pin));
      else if (hot && hot.dataset) updateHover(hoverHTMLForPart(hot.dataset.part));
      else updateHover(null);
    }

    host.addEventListener("click", onViewerClick);
    host.addEventListener("keydown", onViewerKeydown);
    host.addEventListener("mouseover", onViewerHover);
    host.addEventListener("mouseout", onViewerHover);
    host._nxComponentViewerCleanup = function () {
      host.removeEventListener("click", onViewerClick);
      host.removeEventListener("keydown", onViewerKeydown);
      host.removeEventListener("mouseover", onViewerHover);
      host.removeEventListener("mouseout", onViewerHover);
      canvas.destroy();
      host._nxComponentViewerCleanup = null;
    };

    var labelsBtn = null;
    try { labelsBtn = host.querySelector('[data-t="labels"]'); } catch (e) { labelsBtn = null; }
    if (labelsBtn) try { labelsBtn.classList.add("is-on"); } catch (e2) { /* stub */ }
    renderLegend();
    showOverview();
    syncReadout();

    return { showPart: showPart, showPin: showPin, reset: showOverview };
  }

  /* ============================================================
     Pin explorer — table + board highlight
     ============================================================ */

  function mountPins(host, id) {
    var c = lib().get(id);
    if (!c || !c.pinInfo) { host.innerHTML = ""; return; }

    var groups = { power: [], digital: [], pwm: [], analog: [], gnd: [], serial: [], other: [] };
    c.pins.forEach(function (p) { (groups[p.kind] || groups.other).push(p); });

    host.innerHTML =
      '<div class="pe">' +
        '<div class="pe-legend">' +
          ['<span class="pe-k power">Power</span>', '<span class="pe-k gnd">Ground</span>',
           '<span class="pe-k digital">Digital</span>', '<span class="pe-k pwm">PWM</span>',
           '<span class="pe-k analog">Analog</span>', '<span class="pe-k serial">Serial</span>'].join("") +
        "</div>" +
        '<div class="pe-body">' +
          '<div class="pe-list">' +
            Object.keys(groups).filter(function (g) { return groups[g].length; }).map(function (g) {
              return '<div class="pe-group"><h5>' + g.toUpperCase() + "</h5>" +
                groups[g].map(function (p) {
                  return '<button class="pe-pin ' + p.kind + '" data-pin="' + p.id + '">' +
                    esc(p.id.replace(/^GND[12]$/, "GND")) + "</button>";
                }).join("") + "</div>";
            }).join("") +
          "</div>" +
          '<div class="pe-detail" data-detail>' +
            '<p class="cv-empty">Select a pin to see its type, function and a code example.</p>' +
          "</div>" +
        "</div>" +
      "</div>";

    host.addEventListener("click", function (e) {
      var b = e.target.closest("[data-pin]");
      if (!b) return;
      var pid = b.dataset.pin;
      var pi = c.pinInfo[pid];
      host.querySelectorAll(".pe-pin").forEach(function (x) { x.classList.toggle("is-sel", x === b); });
      host.querySelector("[data-detail]").innerHTML =
        '<div class="pe-d-head"><b>' + esc(pid.replace(/^GND[12]$/, "GND")) + "</b>" +
        '<span class="badge badge-accent">' + esc(pi.type) + "</span></div>" +
        '<div class="cv-grid">' +
          '<div><h5>Function</h5><p>' + esc(pi.fn) + "</p></div>" +
          '<div><h5>Common use</h5><p>' + esc(pi.use) + "</p></div>" +
        "</div>" +
        '<div class="cv-example"><pre><code>' +
        window.NXApp.CodeEditor.highlight(pi.ex, "cpp") + "</code></pre></div>";
    });
  }

  /* ============================================================
     Recognition quiz — click the right part
     ============================================================ */

  /* Answerable quiz tasks for a component: part tasks need a live
     hotspot region, pin tasks need a live pin dot (or an accepted
     alternate). Pure function — also used by tests. */
  function quizTasks(c) {
    if (!c) return [];
    var partIds = {}, pinIds = {};
    (c.parts || []).forEach(function (p) { if (p && p.id) partIds[p.id] = true; });
    (c.pins || []).forEach(function (p) {
      if (p && p.id && p.x !== undefined) pinIds[p.id] = true;
    });
    var out = [];
    (c.recognize || []).forEach(function (t) {
      if (t && t.part && partIds[t.part]) out.push(t);
    });
    (c.findPin || []).forEach(function (f) {
      if (!f) return;
      var ok = !!pinIds[f.pin];
      if (!ok && f.alt) {
        ok = f.alt.some(function (a) { return !!pinIds[a]; });
      }
      if (ok) out.push({ q: f.q, pin: f.pin, alt: f.alt });
    });
    return out;
  }

  function mountRecognizer(host, id) {
    var c = lib().get(id);
    if (!c) return 0;
    /* Only tasks with a live clickable target survive: part rectangles
       belong to the artwork, so after the lab bridge swaps the drawings
       only pin targets (exact lab geometry) remain answerable. */
    var tasks = quizTasks(c);
    if (!tasks.length) {
      /* Clear: the host may hold another component's quiz from an
         earlier mount (Explore switches components in place). */
      host.innerHTML = "";
      return 0;
    }

    var i = 0, score = 0, done = false;

    host.innerHTML =
      '<div class="rq">' +
        '<div class="rq-head"><span class="rq-count"></span><span class="rq-score"></span></div>' +
        '<p class="rq-q"></p>' +
        '<div class="rq-tools" role="toolbar" aria-label="Canvas controls">' +
          '<button class="rq-tool" type="button" data-rq="zoom-out" title="Zoom out">−</button>' +
          '<span class="rq-zoom">100%</span>' +
          '<button class="rq-tool" type="button" data-rq="zoom-in" title="Zoom in">+</button>' +
          '<button class="rq-tool" type="button" data-rq="rot-ccw" title="Rotate counter-clockwise">↺</button>' +
          '<button class="rq-tool" type="button" data-rq="rot-cw" title="Rotate clockwise">↻</button>' +
          '<button class="rq-tool" type="button" data-rq="reset" title="Reset view">Reset</button>' +
        "</div>" +
        '<div class="rq-stage" tabindex="0" role="region" aria-label="Quiz canvas. Drag to move, scroll to zoom, arrow keys to move."><svg class="rq-svg" viewBox="' + (-c.w * 0.08) + " " + (-c.h * 0.12) +
          " " + (c.w * 1.16) + " " + (c.h * 1.3) + '">' + '<g class="rq-view">' + c.svg2d() +
          '<g class="rq-targets"></g></g></svg></div>' +
        '<p class="rq-feedback"></p>' +
      "</div>";

    var canvas = attachCanvas(host, {
      stage: ".rq-stage", view: ".rq-view", zoom: ".rq-zoom", hit: ".rq-target"
    });

    var targets = host.querySelector(".rq-targets");
    (c.parts || []).forEach(function (p) {
      targets.insertAdjacentHTML("beforeend",
        '<rect class="rq-target" data-part="' + p.id + '" x="' + p.x + '" y="' + p.y +
        '" width="' + p.w + '" height="' + p.h + '" rx="6"/>');
    });
    (c.pins || []).forEach(function (p) {
      if (p.x === undefined) return;
      targets.insertAdjacentHTML("beforeend",
        '<circle class="rq-target rq-pin" data-pin="' + p.id + '" cx="' + p.x + '" cy="' + p.y + '" r="13"/>');
    });

    function render() {
      var t = tasks[i];
      host.querySelector(".rq-count").textContent = "Question " + (i + 1) + " of " + tasks.length;
      host.querySelector(".rq-score").textContent = "Score " + score + "/" + tasks.length;
      host.querySelector(".rq-q").textContent = t.q;
      host.querySelector(".rq-feedback").textContent = "";
      host.querySelector(".rq-feedback").className = "rq-feedback";
      host.querySelectorAll(".rq-target").forEach(function (x) { x.classList.remove("hit", "miss"); });
    }

    if (typeof host._nxCanvasCleanup === "function") host._nxCanvasCleanup();

    function onQuizClick(e) {
      if (canvas.consumedClick()) return;
      var rt = e.target.closest("[data-rq]");
      if (rt) {
        var v = canvas.getView(), t = rt.dataset.rq;
        if (t === "zoom-in") canvas.setView({ x: v.x, y: v.y, z: clampZoom(v.z * 1.25), r: v.r });
        else if (t === "zoom-out") canvas.setView({ x: v.x, y: v.y, z: clampZoom(v.z / 1.25), r: v.r });
        else if (t === "rot-cw") canvas.setView(rotateBy(v, ROT_STEP));
        else if (t === "rot-ccw") canvas.setView(rotateBy(v, -ROT_STEP));
        else if (t === "reset") canvas.reset();
        return;
      }
      if (done) return;
      var el = e.target.closest(".rq-target");
      if (!el) return;
      var t = tasks[i];
      var chosen = el.dataset.part || el.dataset.pin;
      var want = t.part || t.pin;
      var ok = chosen === want || (t.alt && t.alt.indexOf(chosen) !== -1);
      var fb = host.querySelector(".rq-feedback");

      el.classList.add(ok ? "hit" : "miss");
      if (ok) {
        score += 1;
        fb.textContent = "Correct.";
        fb.className = "rq-feedback good";
      } else {
        fb.textContent = "Not that one — try again, or look at the highlighted answer.";
        fb.className = "rq-feedback bad";
        var right = host.querySelector('[data-part="' + want + '"], [data-pin="' + want + '"]');
        if (right) right.classList.add("hit");
      }
      host.querySelector(".rq-score").textContent = "Score " + score + "/" + tasks.length;

      window.setTimeout(function () {
        i += 1;
        if (i >= tasks.length) {
          done = true;
          host.querySelector(".rq-q").textContent =
            "Finished — " + score + " of " + tasks.length + " correct.";
          host.querySelector(".rq-feedback").textContent =
            score === tasks.length
              ? "You can identify every part of this component."
              : "Review the parts above and try again to reinforce it.";
        } else render();
      }, ok ? 750 : 1600);
    }

    host.addEventListener("click", onQuizClick);
    host._nxCanvasCleanup = function () {
      host.removeEventListener("click", onQuizClick);
      canvas.destroy();
      host._nxCanvasCleanup = null;
    };

    render();

    return tasks.length;
  }

  /* ============================================================
     Circuit demo — conceptual, honest, interactive
     ============================================================ */

  var CIRCUITS = {
    "led-blink": {
      title: "LED on a digital pin",
      steps: ["Pin 13 goes HIGH (5V)", "Current flows through the 220Ω resistor",
              "Current passes anode → cathode, the LED lights", "Current returns to GND, completing the loop"],
      faults: [
        { id: "ok", label: "Correct circuit", note: "Resistor in series, LED the right way round.", lit: true },
        { id: "reversed", label: "LED reversed", note: "Current cannot pass cathode → anode, so the LED stays dark. Not damaged — just backwards.", lit: false },
        { id: "noresistor", label: "No resistor", note: "Current is limited only by the LED. It would exceed 20mA and burn out almost immediately.", lit: "danger" },
        { id: "noground", label: "No ground connection", note: "The loop is incomplete, so no current flows at all.", lit: false }
      ]
    }
  };

  function mountCircuit(host, id) {
    var cfg = CIRCUITS[id];
    if (!cfg) return;
    var state = "ok";
    var running = false;

    host.innerHTML =
      '<div class="cd">' +
        '<div class="cd-bar">' +
          '<b>' + esc(cfg.title) + "</b>" +
          '<div class="cd-faults">' + cfg.faults.map(function (f) {
            return '<button class="cd-fault' + (f.id === "ok" ? " is-active" : "") +
              '" data-f="' + f.id + '">' + esc(f.label) + "</button>";
          }).join("") + "</div>" +
          '<button class="le-btn primary" data-run>' + ic("play") + "Run</button>" +
        "</div>" +
        '<div class="cd-stage">' +
          '<svg viewBox="0 0 560 240" class="cd-svg">' +
            '<rect x="14" y="60" width="120" height="130" rx="10" fill="#0a7581" stroke="#054a54" stroke-width="2"/>' +
            '<text class="lc-mini" x="74" y="130" text-anchor="middle" fill="#dff3f5">ARDUINO</text>' +
            '<circle cx="134" cy="92" r="7" fill="#c8a44e"/><text class="lc-mini" x="150" y="96">D13</text>' +
            '<circle cx="134" cy="168" r="7" fill="#98a1ae"/><text class="lc-mini" x="150" y="172">GND</text>' +
            '<path class="cd-wire cd-w1" d="M134 92H240" fill="none" stroke="#ffc94d" stroke-width="4"/>' +
            '<g class="cd-res"><rect x="240" y="78" width="76" height="28" rx="12" fill="#dcc492" stroke="#96794b" stroke-width="2"/>' +
            '<rect x="256" y="78" width="7" height="28" fill="#d83a31"/><rect x="270" y="78" width="7" height="28" fill="#d83a31"/>' +
            '<rect x="284" y="78" width="7" height="28" fill="#6b3d17"/>' +
            '<text class="lc-mini" x="278" y="70" text-anchor="middle">220Ω</text></g>' +
            '<path class="cd-wire cd-w2" d="M316 92H400" fill="none" stroke="#ff6b81" stroke-width="4"/>' +
            '<g class="cd-led" transform="translate(400,60)">' +
              '<circle class="cd-glow" cx="30" cy="32" r="34" fill="#ff3b30" opacity="0"/>' +
              '<path class="cd-bulb" d="M12 52V30C12 16 20 6 30 6s18 10 18 24v22Z" fill="#ff3b30" fill-opacity=".4" stroke="#00000066" stroke-width="1.6"/>' +
              '<rect x="9" y="50" width="42" height="8" rx="3" fill="#ff3b30" fill-opacity=".45" stroke="#00000055"/>' +
              '<path d="M20 58v34M40 58v26" stroke="#b6bec7" stroke-width="4"/>' +
              '<text class="lc-mini" x="18" y="106" text-anchor="middle">+</text>' +
              '<text class="lc-mini" x="42" y="98" text-anchor="middle">−</text>' +
            "</g>" +
            '<path class="cd-wire cd-w3" d="M440 168H134" fill="none" stroke="#98a1ae" stroke-width="4"/>' +
            '<path class="cd-wire cd-w4" d="M440 146v22" fill="none" stroke="#98a1ae" stroke-width="4"/>' +
          "</svg>" +
        "</div>" +
        '<div class="cd-readout"><div class="cd-steps"></div><p class="cd-note"></p></div>' +
      "</div>";

    var svg = host.querySelector(".cd-svg");

    function paint() {
      var f = cfg.faults.filter(function (x) { return x.id === state; })[0];
      var glow = svg.querySelector(".cd-glow");
      var bulb = svg.querySelector(".cd-bulb");
      var res = svg.querySelector(".cd-res");
      var w3 = svg.querySelector(".cd-w3");

      res.style.display = state === "noresistor" ? "none" : "";
      svg.querySelector(".cd-w2").setAttribute("d", state === "noresistor" ? "M134 92H400" : "M316 92H400");
      w3.style.opacity = state === "noground" ? "0.15" : "1";
      w3.setAttribute("stroke-dasharray", state === "noground" ? "8 8" : "none");

      var lit = running && f.lit === true;
      glow.setAttribute("opacity", lit ? "0.45" : "0");
      bulb.setAttribute("fill-opacity", lit ? "0.95" : "0.4");
      svg.classList.toggle("is-danger", running && f.lit === "danger");
      svg.classList.toggle("is-flowing", running && f.lit === true);

      host.querySelector(".cd-note").textContent = f.note;
      host.querySelector(".cd-note").className = "cd-note " +
        (f.lit === true ? "good" : f.lit === "danger" ? "bad" : "warn");

      host.querySelector(".cd-steps").innerHTML = (f.lit === true && running)
        ? cfg.steps.map(function (s, k) {
            return '<div class="cd-step" style="animation-delay:' + (k * 0.18) + 's">' +
              ic("arrow-right") + esc(s) + "</div>";
          }).join("")
        : "";
    }

    host.addEventListener("click", function (e) {
      var f = e.target.closest("[data-f]");
      var r = e.target.closest("[data-run]");
      if (f) {
        state = f.dataset.f;
        host.querySelectorAll(".cd-fault").forEach(function (x) {
          x.classList.toggle("is-active", x === f);
        });
        paint();
      }
      if (r) {
        running = !running;
        r.innerHTML = running ? ic("close") + "Stop" : ic("play") + "Run";
        paint();
      }
    });

    paint();
  }

  window.NXLearn = window.NXLearn || {};
  window.NXLearn.viewer = {
    mountViewer: mountViewer,
    quizTasks: quizTasks,
    panzoom: {
      MIN: PANZOOM_MIN,
      MAX: PANZOOM_MAX,
      ROT_STEP: ROT_STEP,
      clampZoom: clampZoom,
      fresh: freshPanView,
      viewTransform: viewTransform,
      panBy: panBy,
      rotateBy: rotateBy,
      zoomAt: zoomAt
    },
    unmountViewer: function (host) {
      if (host && typeof host._nxComponentViewerCleanup === "function") host._nxComponentViewerCleanup();
    },
    mountPins: mountPins,
    mountRecognizer: mountRecognizer,
    mountCircuit: mountCircuit
  };
})();
