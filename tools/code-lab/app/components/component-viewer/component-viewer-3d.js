/* ============================================================
   NEXORA · Learning component 3D inspection screen
   ------------------------------------------------------------
   Volumetric software 3D renderer used by Learn → Explore.

   IMPORTANT UX RULE:
   3D is mounted directly into Learn → Explore, never a dialog/overlay.
   Clicking the 3D tab keeps the same component URL and replaces the
   Explore viewer with a dedicated inspection workspace.

   Components without a supported geometry builder are reported as
   "3D MODEL: NOT READY" instead of showing a flat fake model.

   READING THE MODEL
   -----------------
   The viewer never authors teaching copy and never reads the 2D
   registry directly. A model may tag a label with its own pin `id`,
   a capability `kind`, an optional `sub` disambiguator (three pins are
   printed GND) and the `normal` of the surface the name is printed on.
   Everything else the UI shows for a pin — type, function, example —
   is looked up from the component definition the 2D workspace already
   uses, so 3D and 2D cannot disagree about what a pin does. A model
   with no tags still renders; it simply shows names only.

   LABEL HONESTY
   -------------
   A name is only drawn while the surface it belongs to faces the
   camera, so pin names never appear to float on top of a board you are
   looking at from underneath. Names that would collide are cascaded
   instead of stacking into one grey smear, and the crowd at rest zoom
   is handled by zoom gating plus hover, not by silently dropping
   names.
   ============================================================ */

(function () {
  "use strict";

  window.NXLearn = window.NXLearn || {};

  /* `dialog` is retained as the internal variable name so the rendering
     code below stays compact; it now references the routed viewer host
     element, NOT an HTMLDialogElement. */
  var dialog = null;
  var canvas = null;
  var glCanvas = null;
  var ctx = null;
  var glRenderer = null;
  var resizeObserver = null;
  var current = null;
  var model = null;
  var raf = 0;
  var drag = null;
  var inertia = null;
  var mountOptions = null;
  var eventRoot = null;
  var viewportEl = null;
  var view = freshView();
  /* Pin label under the pointer (hover) plus the label anchors projected
     by the last frame, so hit-testing matches what is on screen. */
  var hoverPin = null;
  var hoverSeen = 0;
  var pinHinted = false;
  var labelHits = [];
  var press = null;
  /* Model capability flags, resolved once per mount. */
  var hasPins = false;
  var hasParts = false;
  /* How many terminals the model names, and whether any of them carries a
     real capability bucket. A two-pin part needs neither zoom nor a legend
     to be read; a 32-pin board header needs both. */
  var pinTotal = 0;
  var hasKinds = false;
  var kindCounts = {};
  var hiddenKinds = {};
  var shadeCache = {};
  var ringUntil = 0;
  /* Pins whose printed surface faced the camera in the last frame, or -1
     when the labels are switched off. Drives the honest read-out hint. */
  var pinsFacing = -1;
  var longPress = 0;
  var hintTimer = 0;
  var modelFailureReason = null;
  var modelFailureKind = null;
  var activeTouches = {};
  var pinch = null;
  var handlingFailure = false;

  /* Pin pills only appear on their own once the stagger has room. A header
     of this size is past that point: below PIN_AUTO_ZOOM it shows anchor
     dots and answers with names on hover, while a small model keeps all of
     its names at rest, because they already fit. */
  var PIN_AUTO_ZOOM = 1.5;
  var PIN_REST_MAX = 6;
  var ZOOM_MIN = 0.45, ZOOM_MAX = 3.2;
  var LONG_PRESS_MS = 480;

  var NOT_READY_DEFAULT_REASON = "Use the 2D view to continue exploring this component.";
  var NOT_READY_BUILDER_REASON = "The 3D model builder failed while preparing this component. Return to the 2D view and reopen Explore; if it repeats, report this component.";
  var NOT_READY_MALFORMED_REASON = "The 3D model data is malformed or incomplete, so it was not rendered. Return to the 2D view and reopen Explore; if it repeats, report this component.";
  var NOT_READY_CANVAS_REASON = "This browser could not provide a usable 2D canvas context for 3D rendering. Reload Explore or use the 2D view instead.";
  var NOT_READY_RENDER_REASON = "The 3D renderer could not draw this model safely. Return to the 2D view and reopen Explore; if it repeats, report this component.";

  var LEGEND = [
    { key: "power", name: "Power" },
    { key: "gnd", name: "Ground" },
    { key: "digital", name: "Digital" },
    { key: "pwm", name: "PWM" },
    { key: "analog", name: "Analog" },
    { key: "serial", name: "Serial" },
    { key: "other", name: "Other" }
  ];
  /* Same buckets, names and colour language as the 2D pin explorer, so a
     pin keeps its identity when the workspace switches mode. */
  var KIND_COLOR = {
    power: "#ff8b7d", gnd: "#c3cdd4", digital: "#6ee7c4",
    pwm: "#ffc94d", analog: "#8fb8ff", serial: "#c9a6ff", other: "#cbd5e1"
  };
  var FOCUS_COLOR = "#ffd166";
  var PART_COLOR = "#2fd2f2";

  function freshView() {
    return {
      yaw: -34 * Math.PI / 180,
      pitch: 52 * Math.PI / 180,
      zoom: 1,
      panX: 0,
      panY: 0,
      interaction: "rotate",
      exploded: false,
      labels: true,
      focus: null,
      autoRotate: false
    };
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function rad(d) { return d * Math.PI / 180; }
  function reduced() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }

  function viewerMarkup() {
    return '' +
      '<div class="cv3d-window cv3d-page-window">' +
        '<header class="cv3d-head">' +
          '<button type="button" class="cv3d-back" data-cv3d="close" aria-label="Back to 2D component view">' +
            '<span aria-hidden="true">←</span><span>Back to 2D</span>' +
          '</button>' +
          '<div class="cv3d-heading">' +
            '<span class="micro">3D component inspection</span>' +
            '<h2 id="cv3d-title">Component</h2>' +
          '</div>' +
          '<div class="cv3d-head-actions">' +
            '<span class="cv3d-status" data-cv3d-status>Interactive 3D</span>' +
          '</div>' +
        '</header>' +
        '<div class="cv3d-main">' +
          '<section class="cv3d-viewport-wrap" aria-label="Interactive 3D component model">' +
            '<div class="cv3d-viewport" data-cv3d-viewport tabindex="0" role="group" aria-label="Interactive 3D component model" aria-describedby="cv3d-keys">' +
              '<canvas class="cv3d-gl-canvas" data-cv3d-gl-canvas aria-hidden="true"></canvas>' +
              '<canvas class="cv3d-canvas" data-cv3d-canvas aria-hidden="true"></canvas>' +
              '<div class="cv3d-hover" data-cv3d-hover hidden aria-hidden="true"></div>' +
              '<div class="cv3d-readout" data-cv3d-readout aria-hidden="true"></div>' +
              '<div class="cv3d-empty" data-cv3d-empty hidden></div>' +
              '<div class="cv3d-orbit-note" id="cv3d-keys">Drag or arrow keys to rotate · wheel or +/− to zoom · Shift-drag to pan · hover a pin for its name</div>' +
            '</div>' +
            '<div class="cv3d-legend" data-cv3d-legend role="group" aria-label="Pin categories shown in 3D" hidden></div>' +
            '<div class="cv3d-toolbar" role="toolbar" aria-label="3D view controls">' +
              '<div class="cv3d-tool-group">' +
                '<button type="button" class="cv3d-tool is-active" data-cv3d="rotate" title="Drag rotates the model (R)">Rotate</button>' +
                '<button type="button" class="cv3d-tool" data-cv3d="pan" title="Drag moves the view (P)">Pan</button>' +
                '<button type="button" class="cv3d-tool" data-cv3d="fit" title="Fit the complete model in the viewport (F)">Fit</button>' +
                '<button type="button" class="cv3d-tool" data-cv3d="reset" title="Reset the camera (Home)">Reset</button>' +
                '<button type="button" class="cv3d-tool cv3d-sheet-toggle" data-cv3d="sheet" aria-expanded="false" aria-controls="cv3d-info">Details</button>' +
              '</div>' +
              '<div class="cv3d-tool-group cv3d-views" aria-label="Preset views">' +
                '<button type="button" class="cv3d-tool" data-view="front">Front</button>' +
                '<button type="button" class="cv3d-tool" data-view="back">Back</button>' +
                '<button type="button" class="cv3d-tool" data-view="left">Left</button>' +
                '<button type="button" class="cv3d-tool" data-view="right">Right</button>' +
                '<button type="button" class="cv3d-tool" data-view="top">Top</button>' +
                '<button type="button" class="cv3d-tool" data-view="bottom">Bottom</button>' +
              '</div>' +
              '<div class="cv3d-tool-group">' +
                '<button type="button" class="cv3d-tool" data-cv3d="explode" aria-pressed="false" title="Separate the assemblies (E)">Exploded</button>' +
                '<button type="button" class="cv3d-tool is-active" data-cv3d="labels" aria-pressed="true" title="Show the printed names (L)">Labels</button>' +
                '<button type="button" class="cv3d-tool" data-cv3d="auto" aria-pressed="false" title="Slowly orbit the model (A)">Auto orbit</button>' +
                '<button type="button" class="cv3d-tool" data-cv3d="shortcuts" aria-expanded="false">Keys</button>' +
              '</div>' +
            '</div>' +
            '<div class="cv3d-keys" data-cv3d-shortcuts hidden>' +
              '<span><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> rotate <i>Shift = 15°</i></span>' +
              '<span><kbd>+</kbd><kbd>−</kbd> zoom <i>wheel too</i></span>' +
              '<span><kbd>0</kbd>/<kbd>Home</kbd> reset camera</span>' +
              '<span><kbd>R</kbd>/<kbd>P</kbd> rotate · pan</span>' +
              '<span><kbd>F</kbd> fit · <kbd>A</kbd> auto orbit</span>' +
              '<span><kbd>E</kbd> exploded</span>' +
              '<span><kbd>L</kbd> labels</span>' +
              '<span><kbd>,</kbd><kbd>.</kbd> previous · next pin</span>' +
              '<span><kbd>Esc</kbd> clear selection</span>' +
            '</div>' +
          '</section>' +
          '<aside class="cv3d-info" data-cv3d-info id="cv3d-info" aria-label="Component information"></aside>' +
        '</div>' +
        '</div>';
  }

  function finiteNumber(n) { return typeof n === "number" && isFinite(n); }

  function finiteTriple(value) {
    return Array.isArray(value) && value.length === 3 && value.every(finiteNumber);
  }

  /* Builders are authored data, not trusted renderer input. Validate the
     complete shape the painter consumes before finishModel mutates it and
     once more after it has calculated the model radius. */
  function validModelShape(m, finished) {
    if (!m || typeof m !== "object" || !Array.isArray(m.meshes) || !m.meshes.length || !Array.isArray(m.labels)) return false;
    if (finished && (!finiteNumber(m.radius) || m.radius <= 0)) return false;
    if (m.dimensions != null && (!Array.isArray(m.dimensions) || !m.dimensions.every(function (d) {
      return d && typeof d === "object";
    }))) return false;

    for (var i = 0; i < m.meshes.length; i++) {
      var mesh = m.meshes[i];
      if (!mesh || !Array.isArray(mesh.vertices) || mesh.vertices.length < 3 ||
          !Array.isArray(mesh.faces) || !mesh.faces.length || !finiteTriple(mesh.explode)) return false;
      if (mesh.alpha != null && !finiteNumber(mesh.alpha)) return false;
      for (var v = 0; v < mesh.vertices.length; v++) {
        if (!finiteTriple(mesh.vertices[v])) return false;
      }
      for (var f = 0; f < mesh.faces.length; f++) {
        var face = mesh.faces[f];
        if (!face || !Array.isArray(face.idx) || face.idx.length < 3) return false;
        if (face.alpha != null && !finiteNumber(face.alpha)) return false;
        for (var n = 0; n < face.idx.length; n++) {
          if (!Number.isInteger(face.idx[n]) || face.idx[n] < 0 || face.idx[n] >= mesh.vertices.length) return false;
        }
      }
    }

    for (var l = 0; l < m.labels.length; l++) {
      var label = m.labels[l];
      if (!label || typeof label !== "object" || typeof label.name !== "string" || !label.name || !finiteTriple(label.point)) return false;
      if (label.normal != null && !finiteTriple(label.normal)) return false;
      if (label.explode != null && !finiteTriple(label.explode)) return false;
      if (label.dx != null && !finiteNumber(label.dx)) return false;
      if (label.dy != null && !finiteNumber(label.dy)) return false;
    }
    return true;
  }

  function builderErrorReason(error) {
    var detail = error && error.message ? String(error.message).replace(/\s+/g, " ").slice(0, 120) : "";
    return NOT_READY_BUILDER_REASON + (detail ? " Details: " + detail : "");
  }

  function buildModelResult(c) {
    if (!c || !c.id) {
      return { model: null, reason: "This component is missing the data needed to build a 3D model. " + NOT_READY_DEFAULT_REASON, kind: "missing" };
    }
    var reg = window.NXLearn && window.NXLearn.models3d;
    var builder = null;
    try { builder = reg && typeof reg.get === "function" ? reg.get(c.id) : null; } catch (error0) {
      return { model: null, reason: builderErrorReason(error0), kind: "builder" };
    }
    if (typeof builder !== "function") {
      return { model: null, reason: "A supported 3D model builder is not available for this component yet. " + NOT_READY_DEFAULT_REASON, kind: "missing" };
    }
    if (!reg || typeof reg.finishModel !== "function") {
      return { model: null, reason: "The 3D model tools are unavailable for this component. Reload Explore or use the 2D view instead.", kind: "tools" };
    }

    var built;
    try {
      built = builder(c);
    } catch (error) {
      return { model: null, reason: builderErrorReason(error), kind: "builder" };
    }
    if (!validModelShape(built, false)) {
      return { model: null, reason: NOT_READY_MALFORMED_REASON, kind: "malformed" };
    }

    var finished;
    try {
      finished = reg.finishModel(built);
    } catch (error2) {
      return { model: null, reason: NOT_READY_MALFORMED_REASON, kind: "malformed" };
    }
    if (!validModelShape(finished, true)) {
      return { model: null, reason: NOT_READY_MALFORMED_REASON, kind: "malformed" };
    }
    return { model: finished, reason: null, kind: null };
  }

  function usableCanvasContext(candidate) {
    if (!candidate) return false;
    var methods = [
      "setTransform", "clearRect", "createRadialGradient", "fillRect", "save", "restore",
      "translate", "scale", "beginPath", "moveTo", "lineTo", "closePath", "fill", "stroke",
      "arc", "arcTo", "measureText", "fillText"
    ];
    for (var i = 0; i < methods.length; i++) {
      if (typeof candidate[methods[i]] !== "function") return false;
    }
    return true;
  }

  function renderNotReadyCard() {
    if (!dialog) return;
    var status = dialog.querySelector("[data-cv3d-status]");
    var empty = dialog.querySelector("[data-cv3d-empty]");
    var summary = modelFailureKind === "missing"
      ? "This component does not yet have a technically meaningful 3D model."
      : "The 3D workspace could not prepare a technically meaningful model.";
    if (status) status.textContent = "3D MODEL: NOT READY";
    if (canvas) canvas.hidden = true;
    if (!empty) return;
    empty.hidden = false;
    empty.innerHTML =
      '<div class="cv3d-empty-card">' +
        '<span class="cv3d-empty-kicker">3D MODEL: NOT READY</span>' +
        '<h3>' + esc(current && current.name) + '</h3>' +
        '<p>' + summary + ' NEXORA will not substitute the 2D artwork as a fake 3D surface.</p>' +
        '<p><b>Next step:</b> ' + esc(modelFailureReason || NOT_READY_DEFAULT_REASON) + '</p>' +
      '</div>';
  }

  function setNotReady(reason, kind) {
    model = null;
    modelFailureReason = reason || NOT_READY_DEFAULT_REASON;
    modelFailureKind = kind || "render";
    drag = null;
    inertia = null;
    press = null;
    activeTouches = {};
    pinch = null;
    if (longPress) { window.clearTimeout(longPress); longPress = 0; }
    hoverPin = null;
    hoverSeen = 0;
    pinHinted = false;
    labelHits = [];
    pinsFacing = -1;
    hasPins = false;
    hasParts = false;
    pinTotal = 0;
    hasKinds = false;
    kindCounts = {};
    if (glRenderer && typeof glRenderer.destroy === "function") {
      try { glRenderer.destroy(); } catch (e) { /* optional enhancement */ }
      glRenderer = null;
    }
    if (glCanvas) glCanvas.hidden = true;
    if (!dialog || handlingFailure) return;
    handlingFailure = true;
    try {
      renderNotReadyCard();
      renderLegend();
      renderInfo();
      renderFocusCard();
      updateHoverCard();
      syncControls();
    } finally {
      handlingFailure = false;
    }
  }

  function detachPreviousViewer() {
    drag = null;
    inertia = null;
    activeTouches = {};
    pinch = null;
    if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
    if (hintTimer) { window.clearTimeout(hintTimer); hintTimer = 0; }
    if (longPress) { window.clearTimeout(longPress); longPress = 0; }
    press = null;
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    /* The no-ResizeObserver fallback above adds one window listener per
       mount; drop it here so switching 2D/3D cannot stack them. Guarded:
       only a DOM window has removeEventListener. */
    if (typeof window.removeEventListener === "function") {
      window.removeEventListener("resize", requestRender);
    }
    if (eventRoot) eventRoot.removeEventListener("click", onDialogClick);
    if (viewportEl) {
      viewportEl.removeEventListener("pointerdown", onPointerDown);
      viewportEl.removeEventListener("pointermove", onPointerMove);
      viewportEl.removeEventListener("pointerup", onPointerUp);
      viewportEl.removeEventListener("pointercancel", onPointerUp);
      viewportEl.removeEventListener("pointerleave", onPointerLeave);
      viewportEl.removeEventListener("wheel", onWheel);
      viewportEl.removeEventListener("keydown", onKeyDown);
      viewportEl.removeEventListener("contextmenu", onContextMenu);
    }
    hoverPin = null;
    hoverSeen = 0;
    pinHinted = false;
    labelHits = [];
    kindCounts = {};
    hiddenKinds = {};
    shadeCache = {};
    hasPins = false;
    hasParts = false;
    pinTotal = 0;
    hasKinds = false;
    explodeView = null;
    model = null;
    modelFailureReason = null;
    modelFailureKind = null;
    if (glRenderer && typeof glRenderer.destroy === "function") {
      try { glRenderer.destroy(); } catch (e) { /* optional enhancement */ }
    }
    glRenderer = null;
    if (dialog) dialog.classList.remove("cv3d-page-host", "cv3d-inline-host", "cv3d-embed");
    eventRoot = null;
    viewportEl = null;
    mountOptions = null;
    dialog = null;
    canvas = null;
    glCanvas = null;
    ctx = null;
  }

  function mount(host, component, options) {
    if (!host || !component) return null;
    detachPreviousViewer();

    dialog = host;
    mountOptions = options || {};
    dialog.classList.add("cv3d-page-host", "cv3d-inline-host");
    /* Embedded in the Explore workspace (inline mode), the section head
       owns the title and the 2D/3D switch, so the viewer's own head
       would only duplicate chrome. Standalone mounts keep it. */
    if (mountOptions.inline) dialog.classList.add("cv3d-embed");
    dialog.innerHTML = viewerMarkup();

    current = component;
    view = freshView();
    hiddenKinds = {};
    shadeCache = {};
    modelFailureReason = null;
    modelFailureKind = null;
    var buildResult = buildModelResult(component);
    model = buildResult.model;
    modelFailureReason = buildResult.reason;
    modelFailureKind = buildResult.kind;

    glCanvas = dialog.querySelector("[data-cv3d-gl-canvas]");
    if (glCanvas && window.NXLearn.component3dWebGL && typeof window.NXLearn.component3dWebGL.create === "function") {
      try { glRenderer = window.NXLearn.component3dWebGL.create(glCanvas); } catch (error0) { glRenderer = null; }
    }
    canvas = dialog.querySelector("[data-cv3d-canvas]");
    ctx = null;
    if (canvas && typeof canvas.getContext === "function") {
      try { ctx = canvas.getContext("2d", { alpha: true }); } catch (error) { ctx = null; }
    }
    if (model && !usableCanvasContext(ctx)) {
      model = null;
      modelFailureReason = NOT_READY_CANVAS_REASON;
      modelFailureKind = "canvas";
    }

    hasPins = !!(model && model.labels.some(function (l) { return l.pin; }));
    hasParts = !!(model && model.labels.some(function (l) { return !l.pin; }));
    pinTotal = hasPins ? model.labels.filter(function (l) { return l.pin; }).length : 0;
    hasKinds = !!(model && model.labels.some(function (l) { return declaredKind(l); }));
    kindCounts = countKinds(model);

    dialog.querySelector("#cv3d-title").textContent = component.name;
    if (model) {
      dialog.querySelector("[data-cv3d-status]").textContent = "Interactive volumetric 3D";
      if (glRenderer) dialog.querySelector("[data-cv3d-status]").textContent = "WebGL depth · Interactive 3D";
      dialog.querySelector("[data-cv3d-empty]").hidden = true;
      if (canvas) canvas.hidden = false;
      if (glCanvas) glCanvas.hidden = !glRenderer;
    } else {
      setNotReady(modelFailureReason, modelFailureKind);
    }

    eventRoot = dialog.querySelector(".cv3d-window");
    eventRoot.addEventListener("click", onDialogClick);
    viewportEl = dialog.querySelector("[data-cv3d-viewport]");
    viewportEl.addEventListener("pointerdown", onPointerDown);
    viewportEl.addEventListener("pointermove", onPointerMove);
    viewportEl.addEventListener("pointerup", onPointerUp);
    viewportEl.addEventListener("pointercancel", onPointerUp);
    viewportEl.addEventListener("pointerleave", onPointerLeave);
    viewportEl.addEventListener("wheel", onWheel, { passive: false });
    viewportEl.addEventListener("keydown", onKeyDown);
    viewportEl.addEventListener("contextmenu", onContextMenu);

    if (window.ResizeObserver) {
      resizeObserver = new ResizeObserver(function () { requestRender(); });
      resizeObserver.observe(viewportEl);
    } else {
      window.addEventListener("resize", requestRender, { once: true });
    }

    renderLegend();
    renderInfo();
    renderFocusCard();
    syncControls();
    updateHoverCard();
    requestRender();
    /* Keyboard entry without a click: the viewport is the workspace's
       primary surface once the 3D tab is active. */
    if (typeof viewportEl.focus === "function") {
      try { viewportEl.focus({ preventScroll: true }); } catch (e) { viewportEl.focus(); }
    }
    return { component: component, hasModel: !!model };
  }

  /* There is no separate 3D screen anymore: without a host, land on the
     component's Explore page, where the 3D workspace is one switch away. */
  function open(component, host, options) {
    if (!component) return null;
    if (host) return mount(host, component, options || {});
    var path = "learn/explore/" + encodeURIComponent(component.id);
    if (window.NXApp && NXApp.router && typeof NXApp.router.go === "function") NXApp.router.go(path);
    else window.location.hash = "#/" + path;
    return null;
  }

  function close() {
    drag = null;
    if (mountOptions && typeof mountOptions.onClose === "function") {
      var fn = mountOptions.onClose;
      detachPreviousViewer();
      fn(current);
      return;
    }
    if (!current) return;
    var path = "learn/explore/" + encodeURIComponent(current.id);
    if (window.NXApp && NXApp.router && typeof NXApp.router.go === "function") NXApp.router.go(path);
    else window.location.hash = "#/" + path;
  }

  /* ============================================================
     Panel content — everything is read from the component the 2D
     workspace already owns. Nothing here writes to it.
     ============================================================ */

  var KIND_NAMES = {
    power: "Power", gnd: "Ground", digital: "Digital I/O",
    pwm: "PWM", analog: "Analog", serial: "Serial", other: "Terminal"
  };

  function kindName(kind) { return KIND_NAMES[kind] || "Terminal"; }

  /* The bridged component owns the authoritative palette; a model's own
     tag is only the fallback for a mount without one. Null means the model
     declared no capability at all — which is not the same as "other", and
     is what decides whether a category filter is worth showing. */
  function declaredKind(label) {
    if (!label.pin) return null;
    if (current && current.pins) {
      for (var i = 0; i < current.pins.length; i++) {
        if (current.pins[i].id === label.id && current.pins[i].kind) return current.pins[i].kind;
      }
    }
    return label.kind || null;
  }

  function kindFor(label) {
    if (!label.pin) return null;
    return declaredKind(label) || "other";
  }

  /* Names are gated only where they would have to fight for room. */
  function pinNamesVisible() {
    return view.zoom >= PIN_AUTO_ZOOM || pinTotal <= PIN_REST_MAX;
  }

  function pinInfoFor(label) {
    if (!label || !label.id || !current || !current.pinInfo) return null;
    var pi = current.pinInfo;
    return Object.prototype.hasOwnProperty.call(pi, label.id) ? pi[label.id] : null;
  }

  function countKinds(m) {
    var counts = {};
    if (!m) return counts;
    m.labels.forEach(function (l) {
      if (!l.pin) return;
      var k = kindFor(l);
      counts[k] = (counts[k] || 0) + 1;
    });
    return counts;
  }

  function pinLabels() {
    return model ? model.labels.filter(function (l) { return l.pin; }) : [];
  }

  function foundLabelFor(focus) {
    if (!focus || !model) return null;
    var match = null;
    model.labels.forEach(function (l) {
      if (match) return;
      if (focus.type === "pin" && l.pin && (l.id || l.name) === focus.id) match = l;
      if (focus.type === "part" && !l.pin && l.name === focus.name) match = l;
    });
    return match;
  }

  function renderLegend() {
    var el = dialog.querySelector("[data-cv3d-legend]");
    if (!el) return;
    /* The legend is a capability filter. A model that declares no
       capabilities has nothing to filter, so it gets no legend instead of
       one grey bucket that would mislabel its terminals as "Other". */
    if (!hasPins || !hasKinds) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false;
    var items = LEGEND.filter(function (k) { return kindCounts[k.key]; }).map(function (k) {
      var on = !hiddenKinds[k.key];
      return '<button type="button" class="cv3d-legend-item" data-cv3d-pin-kind="' + k.key + '" aria-pressed="' + on +
        '" aria-label="' + (on ? "Hide " : "Show ") + k.name + ' pins (' + kindCounts[k.key] + ')" title="' +
        (on ? "Hide " : "Show ") + k.name + ' pins">' +
        '<i aria-hidden="true" style="background:' + KIND_COLOR[k.key] + '"></i>' +
        '<span aria-hidden="true">' + k.name + '</span><b aria-hidden="true">' + kindCounts[k.key] + '</b></button>';
    });
    el.innerHTML = items.join("") +
      (Object.keys(hiddenKinds).length
        ? '<button type="button" class="cv3d-legend-all" data-cv3d-pin-kind="all">Show all</button>'
        : '');
  }

  function renderInfo() {
    var el = dialog.querySelector("[data-cv3d-info]");
    if (!el) return;
    if (!current) { el.innerHTML = ""; return; }
    var dim = model && model.dimensions ? model.dimensions : null;
    var pins = pinLabels();
    var parts = model ? model.labels.filter(function (l) { return !l.pin; }) : [];
    el.innerHTML =
      '<button type="button" class="cv3d-sheet-close" data-cv3d="sheet-close" aria-label="Close details">✕</button>' +
      '<div class="cv3d-info-section">' +
        '<span class="micro">Component information</span>' +
        '<h3>' + esc(current.name) + '</h3>' +
        '<span class="badge">' + esc(current.category || "Component") + '</span>' +
        '<p class="cv3d-purpose">' + esc(current.purpose || current.whatItDoes || "") + '</p>' +
      '</div>' +
      (dim ? '<div class="cv3d-info-section"><h4>Model dimensions</h4>' +
        '<div class="cv3d-dims">' + dim.map(function (x) {
          return '<div><span>' + esc(x.label) + '</span><b>' + esc(x.value) + '</b></div>';
        }).join("") + '</div></div>' : '') +
      '<div class="cv3d-focus" data-cv3d-focus hidden></div>' +
      '<div class="cv3d-info-section"><h4>Inspection</h4>' +
        '<p>Drag to rotate, wheel or <b>+</b>/<b>−</b> to zoom, Shift-drag to pan. Hovering a pin names it; clicking one keeps its details here and <kbd>,</kbd>/<kbd>.</kbd> walks the headers. The category legend decides which pins the model shows, and exploded mode separates assemblies that really are separate — boards, sockets, cans — instead of stacking copies of the 2D artwork.</p>' +
      '</div>' +
      (parts.length ? '<div class="cv3d-info-section"><h4>Board parts</h4><div class="cv3d-parts">' +
        parts.map(function (l) {
          var on = view.focus && view.focus.type === "part" && view.focus.name === l.name;
          return '<button type="button" data-cv3d="part" data-part="' + esc(l.name) + '"' + (on ? ' class="is-sel"' : '') + '>' + esc(l.name) + '</button>';
        }).join("") + '</div></div>' : '') +
      (pins.length ? '<div class="cv3d-info-section" data-cv3d-pin-list><h4>Pins in this model <span>' + pins.length + '</span></h4>' +
        '<div class="cv3d-pins">' +
        pins.map(function (l) {
          var k = kindFor(l);
          var on = view.focus && view.focus.type === "pin" && view.focus.id === (l.id || l.name);
          return '<button type="button" data-cv3d="pin" data-pin-id="' + esc(l.id || l.name) + '" title="' + esc(l.name + (l.sub ? " · " + l.sub : "")) + '"' +
            (on ? ' class="is-sel"' : '') + ' style="--k:' + KIND_COLOR[k] + '">' + esc(l.name) + '</button>';
        }).join("") +
        '</div></div>' : '') +
      (model && model.note ? '<div class="cv3d-info-note">' + esc(model.note) + '</div>' : '') +
      '<div class="cv3d-info-note">This view models the part on its own. Wiring, simulated state and the lab canvas are not drawn here, and the model never claims more detail than the geometry above can show.</div>';
  }

  function renderFocusCard() {
    var el = dialog.querySelector("[data-cv3d-focus]");
    if (!el) return;
    var label = foundLabelFor(view.focus);
    if (!label) {
      el.hidden = true;
      el.innerHTML = "";
      return;
    }
    var info = label.pin ? pinInfoFor(label) : null;
    var kind = label.pin ? kindFor(label) : null;
    var color = label.pin ? KIND_COLOR[kind] : PART_COLOR;
    el.hidden = false;
    el.innerHTML =
      '<div class="cv3d-focus-head">' +
        '<span class="micro">Selected ' + (label.pin ? "pin" : "part") + '</span>' +
        '<span class="cv3d-focus-actions">' +
          '<button type="button" data-cv3d="zoom-focus" title="Centre this in the viewport">Centre</button>' +
          '<button type="button" data-cv3d="clear-focus" aria-label="Clear selection">✕</button>' +
        '</span>' +
      '</div>' +
      '<h4 style="--k:' + color + '">' + esc(label.name) + (label.sub ? ' <i>' + esc(label.sub) + '</i>' : '') + '</h4>' +
      '<div class="cv3d-focus-meta">' +
        (kind ? '<span class="cv3d-kind-chip" style="--k:' + KIND_COLOR[kind] + '">' + esc(kindName(kind)) + '</span>' : '') +
        (label.pin && label.id && label.id !== label.name ? '<span class="cv3d-id">lab id ' + esc(label.id) + '</span>' : '') +
      '</div>' +
      /* Only the text is a live region: the buttons above must stay plain
         controls, not part of an announcement. */
      (info ? '<div class="cv3d-focus-body" aria-live="polite">' +
          '<p class="cv3d-focus-type">' + esc(info.type) + '</p>' +
          '<p>' + esc(info.fn) + '</p>' +
          (info.use ? '<p><b>Use it for:</b> ' + esc(info.use) + '</p>' : '') +
          (info.ex ? '<code>' + esc(info.ex) + '</code>' : '') +
        '</div>' : '<p class="cv3d-focus-body">No 2D teaching note is registered for this label, so none is invented here.</p>');
  }

  function updateHoverCard() {
    var el = dialog.querySelector("[data-cv3d-hover]");
    if (!el) return;
    if (!hoverPin) {
      if (!el.hidden) {
        el.hidden = true;
        el.innerHTML = "";
      }
      return;
    }
    var kind = kindFor(hoverPin);
    var info = pinInfoFor(hoverPin);
    var focused = view.focus && view.focus.type === "pin" && view.focus.id === (hoverPin.id || hoverPin.name);
    el.hidden = false;
    el.innerHTML =
      '<span class="cv3d-hover-kind" style="--k:' + KIND_COLOR[kind] + '">' + esc(kindName(kind)) + '</span>' +
      '<b>' + esc(hoverPin.name) + '</b>' +
      (hoverPin.sub ? '<span class="cv3d-hover-sub">' + esc(hoverPin.sub) + '</span>' : '') +
      (info ? '<p>' + esc(info.fn) + '</p>' : '') +
      '<span class="cv3d-hover-hint">' +
        (focused ? "Kept open — press Esc to release"
                 : "Click or long-press to keep this open" + (pinNamesVisible() ? "" : " · zoom in for names")) +
      '</span>';
  }

  function syncReadout() {
    var el = dialog.querySelector("[data-cv3d-readout]");
    if (!el) return;
    var yaw = ((view.yaw * 180 / Math.PI) % 360 + 360) % 360;
    var pitch = view.pitch * 180 / Math.PI;
    el.textContent = "Yaw " + yaw.toFixed(0) + "° · Pitch " + pitch.toFixed(0) + "° · Zoom " + view.zoom.toFixed(1) + "×" +
      (view.exploded ? " · Exploded" : "") +
      (view.autoRotate ? " · Auto orbit" : "") +
      (hasPins && view.labels && pinsFacing === 0 ? " · names face the other side" : "");
  }

  /* Ask for the pin names without measuring text in the browser: a third
     different pin hovered while the header is held back pulses the hint
     that zoom reveals the whole header. Never fires on a small model,
     where every name is already on screen. */
  function pulseHint() {
    var note = dialog.querySelector(".cv3d-orbit-note");
    if (!note || pinHinted) return;
    pinHinted = true;
    note.classList.add("is-hinting");
    if (hintTimer) window.clearTimeout(hintTimer);
    hintTimer = window.setTimeout(function () {
      note.classList.remove("is-hinting");
      hintTimer = 0;
    }, 2600);
  }

  /* ============================================================
     Controls
     ============================================================ */

  function onDialogClick(e) {
    var legend = e.target.closest("[data-cv3d-pin-kind]");
    if (legend) {
      toggleKind(legend.dataset.cv3dPinKind);
      return;
    }
    var focusBtn = e.target.closest('[data-cv3d="pin"], [data-cv3d="part"]');
    if (focusBtn) {
      if (focusBtn.dataset.cv3d === "pin") setFocus({ type: "pin", id: focusBtn.dataset.pinId });
      else setFocus({ type: "part", name: focusBtn.dataset.part });
      return;
    }
    var ctl = e.target.closest("[data-cv3d]");
    var preset = e.target.closest("[data-view]");
    if (ctl) {
      var action = ctl.dataset.cv3d;
      if (action === "close") { close(); return; }
      if (action === "sheet" || action === "sheet-close") {
        toggleSheet(action === "sheet" ? undefined : false);
        return;
      }
      if (action === "shortcuts") {
        var keys = dialog.querySelector("[data-cv3d-shortcuts]");
        if (keys) keys.hidden = !keys.hidden;
        ctl.setAttribute("aria-expanded", String(keys && !keys.hidden));
        return;
      }
      if (action === "clear-focus") { setFocus(null); return; }
      if (action === "zoom-focus") { zoomToFocus(); return; }
      if (!model) return;
      if (action === "rotate" || action === "pan") view.interaction = action;
      if (action === "reset") { stopInertia(); view = freshView(); }
      if (action === "fit") { stopInertia(); fitModel(); }
      if (action === "explode") toggleExplode();
      if (action === "auto") view.autoRotate = !view.autoRotate;
      if (action === "labels") {
        view.labels = !view.labels;
        if (!view.labels) setHoverPin(null);
      }
      syncControls();
      renderInfo();
      renderFocusCard();
      requestRender();
      return;
    }
    if (preset && model) {
      setPreset(preset.dataset.view);
      requestRender();
    }
  }

  /* Exploding lifts assemblies apart, so the assembly grows. Fit it back
     into the viewport instead of letting the parts leave the frame — the
     whole point of exploding is seeing the parts. */
  function fitExploded() {
    if (!model || !canvas) return;
    var box = measure();
    var keepZoom = view.zoom, keepX = view.panX, keepY = view.panY;
    view.zoom = 1; view.panX = 0; view.panY = 0;
    var cam = solveCamera(box);
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    model.meshes.forEach(function (mesh) {
      mesh.vertices.forEach(function (v) {
        var p = project([v[0] + mesh.explode[0], v[1] + mesh.explode[1], v[2] + mesh.explode[2]], box, cam);
        if (!isFinite(p.x) || !isFinite(p.y)) return;
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      });
    });
    view.zoom = keepZoom; view.panX = keepX; view.panY = keepY;
    var w = maxX - minX, h = maxY - minY;
    if (!isFinite(w) || w <= 0 || h <= 0) return;
    /* Projected at zoom 1, the bbox above is in pxPerMm units, so the same
       number is the scale the view has to reach to fill 90 % of the frame. */
    view.zoom = zoomForScale(Math.min(box.w * 0.9 / w, box.h * 0.9 / h));
    view.panX = 0;
    view.panY = 0;
  }

  /* Fit the complete assembly without changing its current yaw, pitch or
     exploded state. This is deliberately separate from Reset: students often
     want to keep a useful rear/top angle while recovering a model that was
     panned or zoomed too far. */
  function fitModel() {
    if (!model || !canvas) return;
    var box = measure();
    view.zoom = 1;
    view.panX = 0;
    view.panY = 0;
    var cam = solveCamera(box);
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    model.meshes.forEach(function (mesh) {
      var off = view.exploded ? mesh.explode : ZERO;
      mesh.vertices.forEach(function (v) {
        var s = project([v[0] + off[0], v[1] + off[1], v[2] + off[2]], box, cam);
        if (!isFinite(s.x) || !isFinite(s.y)) return;
        minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
        minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
      });
    });
    var w = maxX - minX, h = maxY - minY;
    if (!isFinite(w) || !isFinite(h) || w <= 0 || h <= 0) return;
    view.zoom = zoomForScale(Math.min(box.w * 0.9 / w, box.h * 0.9 / h));
  }

  var explodeView = null;

  function toggleExplode() {
    if (!view.exploded) {
      explodeView = { zoom: view.zoom, panX: view.panX, panY: view.panY };
      view.exploded = true;
      fitExploded();
    } else {
      view.exploded = false;
      if (explodeView) {
        view.zoom = explodeView.zoom;
        view.panX = explodeView.panX;
        view.panY = explodeView.panY;
        explodeView = null;
      }
    }
  }

  function toggleKind(kind) {
    if (kind === "all") hiddenKinds = {};
    else if (hiddenKinds[kind]) delete hiddenKinds[kind];
    else hiddenKinds[kind] = true;
    if (hoverPin && hiddenKinds[kindFor(hoverPin)]) setHoverPin(null);
    renderLegend();
    requestRender();
  }

  function toggleSheet(force) {
    var panel = dialog.querySelector("[data-cv3d-info]");
    var toggle = dialog.querySelector('[data-cv3d="sheet"]');
    if (!panel) return;
    var open = typeof force === "boolean" ? force : !panel.classList.contains("is-open");
    panel.classList.toggle("is-open", open);
    if (toggle) toggle.setAttribute("aria-expanded", String(open));
  }

  /* Nudge the camera so a named label is comfortably on screen. Pan only:
     selecting a pin must not change how big the board is. */
  function revealLabel(label) {
    if (!label || !canvas || !model) return;
    var box = measure();
    var cam = solveCamera(box);
    var s = project(label.point, box, cam);
    if (!isFinite(s.x) || !isFinite(s.y)) return;
    var padX = Math.min(130, box.w * 0.2);
    var padY = Math.min(100, box.h * 0.2);
    if (s.x < padX) view.panX += padX - s.x;
    if (s.x > box.w - padX) view.panX -= s.x - (box.w - padX);
    if (s.y < padY) view.panY += padY - s.y;
    if (s.y > box.h - padY) view.panY -= s.y - (box.h - padY);
  }

  function setFocus(next) {
    var same = JSON.stringify(view.focus) === JSON.stringify(next);
    view.focus = same ? null : next;
    if (view.focus) {
      ringUntil = now() + (reduced() ? 0 : 900);
      revealLabel(foundLabelFor(view.focus));
    }
    /* The card lives inside the panel, so the panel is rebuilt first. */
    renderInfo();
    renderFocusCard();
    requestRender();
  }

  function zoomToFocus() {
    var label = foundLabelFor(view.focus);
    if (!label || !canvas || !model) return;
    stopInertia();
    var box = measure();
    view.zoom = clamp(Math.max(view.zoom, 2.4), ZOOM_MIN, ZOOM_MAX);
    var cam = solveCamera(box);
    var s = project(label.point, box, cam);
    if (isFinite(s.x) && isFinite(s.y) && !view.exploded) {
      view.panX += box.w / 2 - s.x;
      view.panY += box.h / 2 - s.y;
    }
    syncControls();
    requestRender();
  }

  function setPreset(name) {
    stopInertia();
    view.autoRotate = false;
    view.panX = 0;
    view.panY = 0;
    if (name === "front") { view.yaw = 0; view.pitch = 0; }
    if (name === "back") { view.yaw = Math.PI; view.pitch = 0; }
    if (name === "left") { view.yaw = -Math.PI / 2; view.pitch = 0; }
    if (name === "right") { view.yaw = Math.PI / 2; view.pitch = 0; }
    if (name === "top") { view.yaw = 0; view.pitch = rad(89); }
    if (name === "bottom") { view.yaw = 0; view.pitch = rad(-89); }
    syncControls();
  }

  function syncControls() {
    if (!dialog) return;
    dialog.querySelectorAll('[data-cv3d="rotate"], [data-cv3d="pan"]').forEach(function (b) {
      b.classList.toggle("is-active", b.dataset.cv3d === view.interaction);
    });
    var explode = dialog.querySelector('[data-cv3d="explode"]');
    var labels = dialog.querySelector('[data-cv3d="labels"]');
    var auto = dialog.querySelector('[data-cv3d="auto"]');
    if (explode) {
      explode.classList.toggle("is-active", view.exploded);
      explode.setAttribute("aria-pressed", String(view.exploded));
    }
    if (labels) {
      labels.classList.toggle("is-active", view.labels);
      labels.setAttribute("aria-pressed", String(view.labels));
    }
    if (auto) {
      auto.classList.toggle("is-active", view.autoRotate);
      auto.setAttribute("aria-pressed", String(view.autoRotate));
    }
    if (viewportEl) viewportEl.classList.toggle("is-pan", view.interaction === "pan");
  }

  /* ============================================================
     Pointer, keyboard and inertia
     ============================================================ */

  function clearLongPress() {
    if (longPress) { window.clearTimeout(longPress); longPress = 0; }
  }

  function capturePointer(e) {
    if (!e.currentTarget || typeof e.currentTarget.setPointerCapture !== "function") return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (error) { /* optional on older pointer implementations */ }
  }

  function touchCount() { return Object.keys(activeTouches).length; }

  function beginPinch() {
    var ids = Object.keys(activeTouches);
    if (ids.length < 2) return;
    var a = activeTouches[ids[0]], b = activeTouches[ids[1]];
    pinch = {
      ids: [ids[0], ids[1]],
      distance: Math.hypot(a.x - b.x, a.y - b.y),
      zoom: view.zoom
    };
    drag = null;
    press = null;
    clearLongPress();
    stopInertia();
    if (viewportEl) viewportEl.classList.remove("is-dragging");
  }

  function updatePinch() {
    if (!pinch) return false;
    var a = activeTouches[pinch.ids[0]], b = activeTouches[pinch.ids[1]];
    if (!a || !b) return false;
    var distance = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch.distance <= 0) {
      if (distance > 0) pinch.distance = distance;
      return true;
    }
    view.zoom = clamp(pinch.zoom * distance / pinch.distance, ZOOM_MIN, ZOOM_MAX);
    requestRender();
    return true;
  }

  function resumeTouchDrag() {
    var ids = Object.keys(activeTouches);
    if (!ids.length) {
      drag = null;
      if (viewportEl) viewportEl.classList.remove("is-dragging");
      return;
    }
    var touch = activeTouches[ids[0]];
    drag = {
      id: touch.id,
      x: touch.x,
      y: touch.y,
      yaw: view.yaw,
      pitch: view.pitch,
      panX: view.panX,
      panY: view.panY,
      pan: view.interaction === "pan",
      lastX: touch.x,
      lastY: touch.y,
      lastT: now(),
      vx: 0,
      vy: 0
    };
    if (viewportEl) viewportEl.classList.add("is-dragging");
  }

  function onPointerDown(e) {
    if (!model || (e.button != null && e.button !== 0)) return;
    if (view.autoRotate) { view.autoRotate = false; syncControls(); }
    var isTouch = e.pointerType === "touch";
    if (isTouch) {
      activeTouches[e.pointerId] = { id: e.pointerId, x: e.clientX, y: e.clientY };
      capturePointer(e);
      if (touchCount() >= 2) {
        beginPinch();
        return;
      }
    }
    /* A drag owns the pointer: drop any pin hover so a label never stays lit
       while the model turns under it. */
    setHoverPin(null);
    if (isTouch) {
      var touch = { x: e.clientX, y: e.clientY, at: now() };
      touch.id = e.pointerId;
      clearLongPress();
      longPress = window.setTimeout(function () {
        longPress = 0;
        var r = canvas.getBoundingClientRect();
        var hit = pickPin(e.clientX - r.left, e.clientY - r.top);
        if (hit) { setFocus({ type: "pin", id: hit.id || hit.name }); }
      }, LONG_PRESS_MS);
      press = touch;
    }
    stopInertia();
    var usePan = view.interaction === "pan" || e.shiftKey;
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      yaw: view.yaw,
      pitch: view.pitch,
      panX: view.panX,
      panY: view.panY,
      pan: usePan,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: now(),
      vx: 0,
      vy: 0
    };
    if (!isTouch) capturePointer(e);
    if (e.currentTarget && e.currentTarget.classList) e.currentTarget.classList.add("is-dragging");
  }

  function onPointerMove(e) {
    if (!model) return;
    if (activeTouches[e.pointerId]) {
      activeTouches[e.pointerId].x = e.clientX;
      activeTouches[e.pointerId].y = e.clientY;
      if (pinch && updatePinch()) return;
    }
    if (pinch) return;
    if (press && press.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10 && longPress) {
      clearLongPress();
    }
    if (!drag || drag.id !== e.pointerId) { updateHover(e); return; }
    var dx = e.clientX - drag.x;
    var dy = e.clientY - drag.y;
    if (drag.pan) {
      view.panX = drag.panX + dx;
      view.panY = drag.panY + dy;
    } else {
      view.yaw = drag.yaw + dx * 0.009;
      view.pitch = clamp(drag.pitch + dy * 0.0075, rad(-89), rad(89));
    }
    var t = now();
    var dt = Math.max(8, t - drag.lastT);
    drag.vx = (e.clientX - drag.lastX) / dt;
    drag.vy = (e.clientY - drag.lastY) / dt;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.lastT = t;
    requestRender();
  }

  function onPointerUp(e) {
    var wasTouch = activeTouches[e.pointerId] != null || e.pointerType === "touch";
    if (wasTouch) delete activeTouches[e.pointerId];
    if (pinch) {
      var stillPinching = activeTouches[pinch.ids[0]] && activeTouches[pinch.ids[1]];
      if (!stillPinching) {
        pinch = null;
        press = null;
        clearLongPress();
        resumeTouchDrag();
      }
      return;
    }
    clearLongPress();
    press = null;
    if (!drag || drag.id !== e.pointerId) return;
    var finished = drag;
    drag = null;
    if (e.currentTarget && e.currentTarget.classList) e.currentTarget.classList.remove("is-dragging");
    /* Release inertia: a flick keeps turning for a moment, then stops.
       The speed is capped because px per millisecond read straight off two
       pointer events is not a physical velocity. Skipped for reduced motion. */
    if (!reduced() && !finished.pan && (Math.abs(finished.vx) > 0.05 || Math.abs(finished.vy) > 0.05)) {
      inertia = {
        vx: clamp(finished.vx, -2, 2),
        vy: clamp(finished.vy, -2, 2),
        at: now(),
        frames: 0
      };
      requestRender();
    }
  }

  function stopInertia() { inertia = null; }

  function stepInertia() {
    if (!inertia) return false;
    var t = now();
    /* At least one step of decay per frame, and a hard frame budget: a
       stalled clock (or a headless frame pump) must never spin here. */
    var dt = clamp(t - inertia.at, 1, 48);
    inertia.at = t;
    inertia.frames++;
    /* Same degrees-per-pixel as the drag itself, so the flick is the drag
       continuing rather than a second, faster gesture. */
    view.yaw += inertia.vx * 0.009 * dt;
    view.pitch = clamp(view.pitch + inertia.vy * 0.0075 * dt, rad(-89), rad(89));
    var decay = Math.pow(0.86, dt / 16);
    inertia.vx *= decay;
    inertia.vy *= decay;
    if ((Math.abs(inertia.vx) < 0.02 && Math.abs(inertia.vy) < 0.02) || inertia.frames > 60) inertia = null;
    return true;
  }

  function stepAutoRotate() {
    if (!view.autoRotate || reduced()) return false;
    view.yaw += 0.0045;
    return true;
  }

  function onWheel(e) {
    if (!model) return;
    e.preventDefault();
    if (view.autoRotate) { view.autoRotate = false; syncControls(); }
    view.zoom = clamp(view.zoom * (e.deltaY < 0 ? 1.1 : 0.9), ZOOM_MIN, ZOOM_MAX);
    requestRender();
  }

  function onContextMenu(e) {
    /* Right-click means "this pin", not the browser menu. */
    if (!model || !hoverPin) return;
    e.preventDefault();
    setFocus({ type: "pin", id: hoverPin.id || hoverPin.name });
  }

  /* Keyboard parity with the pointer: arrows rotate the way a drag does,
     +/- zoom, 0 resets zoom and pan, Home resets the camera, F fits, A auto
     orbits, R/P pick the drag mode, E/L toggle the two overlays, Escape clears
     a selection. */
  function onKeyDown(e) {
    if (!model || e.altKey || e.ctrlKey || e.metaKey) return;
    var step = e.shiftKey ? 15 : 5;
    var handled = true;
    if (e.key === "ArrowLeft") view.yaw -= rad(step);
    else if (e.key === "ArrowRight") view.yaw += rad(step);
    else if (e.key === "ArrowUp") view.pitch = clamp(view.pitch - rad(step), rad(-89), rad(89));
    else if (e.key === "ArrowDown") view.pitch = clamp(view.pitch + rad(step), rad(-89), rad(89));
    else if (e.key === "+" || e.key === "=") view.zoom = clamp(view.zoom * 1.1, ZOOM_MIN, ZOOM_MAX);
    else if (e.key === "-" || e.key === "_") view.zoom = clamp(view.zoom * 0.9, ZOOM_MIN, ZOOM_MAX);
    else if (e.key === "0") { stopInertia(); view.zoom = 1; view.panX = 0; view.panY = 0; }
    else if (e.key === "Home") { stopInertia(); view = freshView(); syncControls(); }
    else if (e.key === "f" || e.key === "F") { stopInertia(); fitModel(); syncControls(); }
    else if (e.key === "a" || e.key === "A") { view.autoRotate = !view.autoRotate; syncControls(); }
    else if (e.key === "Escape") {
      var sheet = dialog.querySelector("[data-cv3d-info]");
      if (sheet && sheet.classList.contains("is-open")) { toggleSheet(false); handled = true; }
      else if (view.focus) setFocus(null);
      else handled = false;
    }
    else if (e.key === "r" || e.key === "R") { view.interaction = "rotate"; view.autoRotate = false; syncControls(); }
    else if (e.key === "p" || e.key === "P") { view.interaction = "pan"; syncControls(); }
    else if (e.key === "e" || e.key === "E") { toggleExplode(); syncControls(); renderInfo(); }
    else if (e.key === "l" || e.key === "L") { view.labels = !view.labels; if (!view.labels) setHoverPin(null); syncControls(); }
    /* Pin walking is on , and . rather than Tab: hijacking Tab would trap
       the keyboard inside the canvas. */
    else if (e.key === "," || e.key === "<") handled = cycleFocus(-1);
    else if (e.key === "." || e.key === ">") handled = cycleFocus(1);
    else handled = false;
    if (!handled) return;
    e.preventDefault();
    requestRender();
  }

  /* Walk the model's pins in header order, revealing each one. Returns
     false when there is nothing to walk, so the key stays the browser's. */
  function cycleFocus(dir) {
    var pins = pinLabels();
    if (!pins.length) return false;
    var at = -1;
    if (view.focus && view.focus.type === "pin") {
      for (var i = 0; i < pins.length; i++) {
        if ((pins[i].id || pins[i].name) === view.focus.id) { at = i; break; }
      }
    }
    var next = at < 0 ? (dir > 0 ? 0 : pins.length - 1) : (at + dir + pins.length) % pins.length;
    var label = pins[next];
    setFocus({ type: "pin", id: label.id || label.name });
    return true;
  }

  /* Nearest drawn pin within reach of the pointer, biased to the side of
     the board facing the camera so a hidden pin never wins a tie. */
  function pickPin(px, py) {
    var best = null, bestScore = 16 * 16;
    labelHits.forEach(function (h) {
      var d = (h.x - px) * (h.x - px) + (h.y - py) * (h.y - py);
      if (d > bestScore) return;
      var score = d + Math.max(0, h.depth) * 6;
      if (score <= bestScore) { bestScore = score; best = h.label; }
    });
    return best;
  }

  function setHoverPin(next) {
    if (next === hoverPin) return;
    hoverPin = next;
    if (next) {
      hoverSeen++;
      if (hoverSeen === 3 && !pinNamesVisible()) pulseHint();
    }
    updateHoverCard();
    requestRender();
  }

  function updateHover(e) {
    if (!model || !canvas || !view.labels || drag) { setHoverPin(null); return; }
    var r = canvas.getBoundingClientRect();
    var hit = pickPin(e.clientX - r.left, e.clientY - r.top);
    if (hit && hiddenKinds[kindFor(hit)]) hit = null;
    setHoverPin(hit);
  }

  function onPointerLeave() {
    if (longPress) { window.clearTimeout(longPress); longPress = 0; }
    press = null;
    setHoverPin(null);
  }

  /* ============================================================
     Camera — one perspective solve behind every projection, so the
     on-screen size of a millimetre is available to the UI and the
     pills cannot drift away from the geometry they name.
     ============================================================ */

  /* The zoom→scale law in one place. Above 1× the model also gains a little
     perspective presence (capped), which makes the on-screen size slightly
     super-linear — anything that solves for a target size has to use this
     function rather than assume scale ∝ zoom. */
  function zoomBoost(z) { return clamp(Math.cbrt(z), 1, 1.6); }
  function scaleFactor(z) { return z * zoomBoost(z); }
  function zoomForScale(target) {
    var lo = ZOOM_MIN, hi = ZOOM_MAX;
    for (var i = 0; i < 24; i++) {
      var mid = (lo + hi) / 2;
      if (scaleFactor(mid) < target) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function solveCamera(box) {
    var r = model.radius || 30;
    /* Focal length as a multiple of the orbit distance: 1 = flat-ish
       orthographic look, 0 = fisheye. 1.28 keeps boards reading as
       objects without stretching the far edge of a 68 mm PCB. */
    var f = 1.28;
    var camDist = r * 4.6;
    var pxPerMm = Math.min(box.w, box.h) * 0.46 / r;
    if (box.w < 560) pxPerMm *= 0.86;
    return {
      r: r,
      f: f,
      camToObj: Math.max(1, camDist / view.zoom),
      scale: pxPerMm * scaleFactor(view.zoom)
    };
  }

  function rotatePoint(p) {
    var cy = Math.cos(view.yaw), sy = Math.sin(view.yaw);
    var cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    var x1 = p[0] * cy - p[1] * sy;
    var y1 = p[0] * sy + p[1] * cy;
    var z1 = p[2];
    return [x1, y1 * cp - z1 * sp, y1 * sp + z1 * cp];
  }

  function project(p, box, cam) {
    cam = cam || solveCamera(box);
    var q = rotatePoint(p);
    var persp = cam.f / Math.max(0.22, cam.f + q[1] / cam.camToObj);
    return {
      x: box.w / 2 + view.panX + q[0] * cam.scale * persp,
      y: box.h / 2 + view.panY - q[2] * cam.scale * persp,
      depth: q[1],
      persp: persp,
      rotated: q
    };
  }

  function requestRender() {
    if (!dialog || !model || !document.documentElement.contains(dialog)) return;
    if (raf) return;
    raf = window.requestAnimationFrame(function () {
      raf = 0;
      render();
    });
  }

  function measure() {
    if (!canvas || typeof canvas.getBoundingClientRect !== "function") throw new Error("3D canvas has no measurable viewport");
    var rect = canvas.getBoundingClientRect();
    if (!rect || !finiteNumber(rect.width) || !finiteNumber(rect.height)) throw new Error("3D canvas has invalid dimensions");
    return {
      w: Math.max(1, Math.round(rect.width)),
      h: Math.max(1, Math.round(rect.height))
    };
  }

  function resizeCanvas() {
    var box = measure();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pw = Math.round(box.w * dpr);
    var ph = Math.round(box.h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    box.dpr = dpr;
    return box;
  }

  function render() {
    if (!ctx || !model) return;
    try {
      var spinning = stepInertia();
      var autoRotating = stepAutoRotate();
      var box = resizeCanvas();
      ctx.clearRect(0, 0, box.w, box.h);

      drawBackdrop(box);

      var cam = solveCamera(box);
      var useWebGL = false;
      if (glRenderer) {
        try {
          glRenderer.resize(box.w, box.h, box.dpr);
          useWebGL = glRenderer.render(model, view, {
            exploded: view.exploded,
            clearColor: [0, 0, 0, 0]
          });
        } catch (webglError) { useWebGL = false; }
        if (!useWebGL) {
          try { glRenderer.destroy(); } catch (destroyError) { /* best effort */ }
          glRenderer = null;
          if (glCanvas) glCanvas.hidden = true;
          var status = dialog.querySelector("[data-cv3d-status]");
          if (status) status.textContent = "Canvas fallback · Interactive 3D";
        }
      }

      if (!useWebGL) {
        var faces = [];
        model.meshes.forEach(function (mesh) {
          var off = view.exploded ? mesh.explode : ZERO;
          var projected = mesh.vertices.map(function (v) {
            return project([v[0] + off[0], v[1] + off[1], v[2] + off[2]], box, cam);
          });
          mesh.faces.forEach(function (face) {
            var idx = face.idx;
            var depth = -Infinity;
            idx.forEach(function (i) { if (projected[i].depth > depth) depth = projected[i].depth; });
            /* Painter key = the face's FARTHEST vertex, never its average. */
            faces.push({
              idx: idx,
              projected: projected,
              rotated: projected.map(function (p) { return p.rotated; }),
              depth: depth,
              color: face.color || mesh.color,
              alpha: face.alpha == null ? (mesh.alpha == null ? 1 : mesh.alpha) : face.alpha,
              edge: mesh.edge !== false
            });
          });
        });

        faces.sort(function (a, b) { return b.depth - a.depth; });

        /* Canvas fallback keeps its contact shadow and painter ordering. */
        drawContactShadow(faces, box);
        faces.forEach(drawFace);
      }

      if (view.labels) drawCallouts(box, cam);
      else pinsFacing = -1;
      syncReadout();

      if (spinning || inertia || autoRotating || (view.autoRotate && !reduced())) requestRender();
    } catch (error) {
      setNotReady(NOT_READY_RENDER_REASON, "render");
    }
  }

  function drawBackdrop(box) {
    var grad = ctx.createRadialGradient(box.w * 0.5, box.h * 0.58, 20, box.w * 0.5, box.h * 0.58, Math.max(box.w, box.h) * 0.55);
    grad.addColorStop(0, "rgba(106,99,255,0.10)");
    grad.addColorStop(0.55, "rgba(47,210,242,0.035)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, box.w, box.h);

    ctx.save();
    ctx.strokeStyle = "rgba(148,163,184,0.10)";
    ctx.lineWidth = 1;
    var gap = 36;
    var ox = (box.w / 2 + view.panX) % gap;
    var oy = (box.h / 2 + view.panY) % gap;
    for (var x = ox; x < box.w; x += gap) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, box.h); ctx.stroke();
    }
    for (var y = oy; y < box.h; y += gap) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(box.w, y); ctx.stroke();
    }
    ctx.restore();
  }

  function drawContactShadow(faces, box) {
    if (!faces.length) return;
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    faces.forEach(function (face) {
      face.idx.forEach(function (i) {
        var p = face.projected[i];
        if (!isFinite(p.x) || !isFinite(p.y)) return;
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      });
    });
    if (!isFinite(minX) || maxX - minX < 4) return;
    var cx = (minX + maxX) / 2;
    var cy = (minY + maxY) / 2 + (maxY - minY) * 0.04;
    var rx = (maxX - minX) * 0.54, ry = (maxY - minY) * 0.34;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(Math.max(8, rx), Math.max(6, ry));
    var g = ctx.createRadialGradient(0, 0, 0.15, 0, 0, 1);
    g.addColorStop(0, "rgba(2,6,23,0.34)");
    g.addColorStop(0.62, "rgba(2,6,23,0.14)");
    g.addColorStop(1, "rgba(2,6,23,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFace(face) {
    if (!face.idx.length || !face.alpha) return;
    var pts = face.idx.map(function (i) { return face.projected[i]; });
    if (!pts.every(function (p) { return isFinite(p.x) && isFinite(p.y); })) return;

    var a = face.rotated[face.idx[0]];
    var b = face.rotated[face.idx[Math.min(1, face.idx.length - 1)]];
    var c = face.rotated[face.idx[Math.min(2, face.idx.length - 1)]];
    var normal = normalize(cross(sub(b, a), sub(c, a)));
    var light = LIGHT;
    var lambert = Math.max(0, dot(normal, light));
    var shade = 0.62 + lambert * 0.42;

    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.globalAlpha = face.alpha;
    ctx.fillStyle = shadeOf(face.color, shade);
    ctx.fill();
    if (face.edge) {
      /* A dark warm edge so stacked parts separate; wide coverage keeps
         the outline hairlined on big faces instead of doubling their
         apparent thickness. */
      ctx.strokeStyle = face.alpha < 1 ? "rgba(2,6,23,0.16)" : "rgba(2,6,23,0.34)";
      ctx.lineWidth = Math.min(1.1, 46 / Math.max(46, Math.sqrt(Math.abs(polyArea(pts))) * 3.2));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function polyArea(pts) {
    var s = 0;
    for (var i = 0; i < pts.length; i++) {
      var a = pts[i], b = pts[(i + 1) % pts.length];
      s += a.x * b.y - b.x * a.y;
    }
    return s / 2;
  }

  var LIGHT = normalize([-0.45, -0.85, 0.9]);
  var PIN_FONT = "600 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  var PART_FONT = "600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

  function shadeOf(color, shade) {
    var bucket = Math.round(shade * 50);
    var key = color + "|" + bucket;
    if (shadeCache[key] == null) shadeCache[key] = shadeColor(color, bucket / 50);
    return shadeCache[key];
  }

  /* How visible is the surface a label is printed on? Null normal (a
     model that does not tag one) keeps roughly the old behaviour. */
  function facingAlpha(label) {
    if (!label.normal) return 0.82;
    var d = rotatePoint(normalize(label.normal))[1];
    if (d > 0.06) return 0;                       /* surface faces away */
    return clamp(0.35 - d * 0.9, 0.35, 0.92);
  }

  function isFocusedLabel(l, hovered) {
    if (hovered) return true;
    if (!view.focus) return false;
    if (view.focus.type === "pin") return l.pin && (l.id || l.name) === view.focus.id;
    return !l.pin && l.name === view.focus.name;
  }

  function drawCallouts(box, cam) {
    var labels = model.labels || [];
    labelHits = [];
    if (!labels.length) return;
    var modelRect = projectedModelRect(box, cam);
    /* Pin pills are wider than the on-screen pin pitch of a board header, so
       there they only appear once zoomed in, while a model that can seat its
       few names at rest shows them at rest. Hovering names a pin at any
       zoom, the legend filters whole categories, and every pin anchor is
       recorded so the hover test uses the drawn positions. */
    var showPins = pinNamesVisible();
    ctx.save();
    ctx.textBaseline = "middle";

    /* Pass 1: anchors. Drawn under every pill so a name never covers the
       socket it belongs to. */
    var drawn = labels.map(function (l) {
      var p = [l.point[0], l.point[1], l.point[2]];
      if (view.exploded && l.explode) {
        p[0] += l.explode[0]; p[1] += l.explode[1]; p[2] += l.explode[2];
      }
      var s = project(p, box, cam);
      return { label: l, s: s, alpha: facingAlpha(l) };
    }).filter(function (d) {
      return isFinite(d.s.x) && isFinite(d.s.y) &&
        d.s.x > -140 && d.s.x < box.w + 140 && d.s.y > -80 && d.s.y < box.h + 80;
    });

    pinsFacing = 0;
    drawn.forEach(function (d) {
      var l = d.label;
      if (!l.pin) return;
      var hot = l === hoverPin;
      if (hiddenKinds[kindFor(l)] && !hot) return;
      if (d.alpha > 0.02) pinsFacing++;
      /* Every pin on screen is a hover target, pills or not: the rest zoom
         shows a row of sockets and answers with a name. */
      labelHits.push({ label: l, x: d.s.x, y: d.s.y, depth: d.s.depth, facing: d.alpha });
      if (showPins || hot || isFocusedLabel(l, hot)) return;
      drawDot(d.s.x, d.s.y, hot ? 3.2 : 1.7, KIND_COLOR[kindFor(l)] || KIND_COLOR.other, hot);
    });

    /* Pass 2: pills. Each one is placed against the pills already placed,
       so a crowded header cascades instead of stacking. */
    var placed = [];
    /* Seat order: the name the user asked for, then every pin (the primary
       reading of a board), then the part callouts, which have their own list
       in the panel and can afford to move. */
    var rank = function (d) {
      if (isFocusedLabel(d.label, d.label === hoverPin)) return 0;
      return d.label.pin ? 1 : 2;
    };
    drawn.sort(function (a, b) { return rank(a) - rank(b); });
    drawn.forEach(function (d) {
      drawPill(d, box, placed, showPins, modelRect);
    });

    ctx.restore();
  }

  function projectedModelRect(box, cam) {
    var bounds = model && model.bounds;
    if (!bounds || !bounds.min || !bounds.max) return null;
    var min = bounds.min.slice(), max = bounds.max.slice();
    if (view.exploded && model.meshes) {
      /* The kit bounds describe the assembled model. Expand by the largest
         authored explode vector so a callout remains outside the separated
         assembly without walking every triangle a second time. */
      model.meshes.forEach(function (mesh) {
        var off = mesh && mesh.explode;
        if (!off) return;
        for (var axis = 0; axis < 3; axis++) {
          var amount = Math.abs(Number(off[axis]) || 0);
          min[axis] -= amount;
          max[axis] += amount;
        }
      });
    }
    var corners = [];
    for (var ix = 0; ix < 2; ix++) for (var iy = 0; iy < 2; iy++) for (var iz = 0; iz < 2; iz++) {
      corners.push(project([
        ix ? max[0] : min[0],
        iy ? max[1] : min[1],
        iz ? max[2] : min[2]
      ], box, cam));
    }
    var left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    corners.forEach(function (point) {
      if (!isFinite(point.x) || !isFinite(point.y)) return;
      left = Math.min(left, point.x);
      top = Math.min(top, point.y);
      right = Math.max(right, point.x);
      bottom = Math.max(bottom, point.y);
    });
    if (!isFinite(left) || right <= left || bottom <= top) return null;
    return { x: left - 5, y: top - 5, w: right - left + 10, h: bottom - top + 10 };
  }

  function drawPill(d, box, placed, showPins, modelRect) {
    var l = d.label;
    var hovered = l === hoverPin;
    var focused = isFocusedLabel(l, hovered) && !hovered;
    var kind = kindFor(l);
    if (l.pin && hiddenKinds[kind] && !hovered && !focused) return;

    var isPin = !!l.pin;
    var alpha = d.alpha;
    /* Naming a pin the user pointed at is always answerable — the pill is
       just held back from reading as print, because it is not. */
    if (hovered || focused) alpha = Math.max(alpha, 0.85);
    if (alpha <= 0.02) return;
    /* A crowded header keeps to anchor dots at rest zoom: the pills are
       wider than the 2.54 mm pitch. A hover or a selection always names its
       pin, whatever the zoom. */
    if (isPin && !hovered && !focused && !showPins) return;
    var color = isPin ? (KIND_COLOR[kind] || KIND_COLOR.other) : PART_COLOR;
    ctx.font = isPin ? PIN_FONT : PART_FONT;
    var text = l.name;
    var sub = (hovered || focused) && l.sub ? l.sub : "";
    var tw = ctx.measureText(text).width;
    var sw = sub ? ctx.measureText(sub).width : 0;
    var rise = isPin ? 10 : 11;
    var w = tw + (sw ? sw + 14 : 0) + 25;
    var h = rise * 2;

    var sc = isPin ? clamp(view.zoom, 1, 1.7) : 1;
    var baseX = d.s.x + (l.dx == null ? 14 : l.dx) * sc;
    var baseY = d.s.y + (l.dy == null ? -14 : l.dy) * sc;
    /* Seat search. The labelled spot comes first; after that the pill may
       cascade into further rows (a 32-pin header has to stagger) and slide
       sideways, including to the far side of its own leader when the anchor
       is hard against a viewport edge. The grid is sorted by how far it
       moves, so the quietest seat wins and the search stops at the first
       free one. */
    var row = h + 4;
    var offsets = [[0, 0]];
    for (var r = 1; r <= 8; r++) offsets.push([0, -r * row], [0, r * row]);
    [0.55, 1.05, 1.6].forEach(function (k) {
      for (r = 1; r <= 4; r++) {
        offsets.push([w * k, -r * row], [-w * k, r * row]);
        offsets.push([w * k, r * row], [-w * k, -r * row]);
        offsets.push([w * k, 0], [-w * k, 0]);
      }
    });
    offsets.push([-(w + 26), 0], [-(w + 26), -row], [-(w + 26), row], [w + 26, 0]);
    offsets.sort(function (a, b) {
      return (Math.abs(a[1]) * 0.35 + Math.abs(a[0]) * 0.12) - (Math.abs(b[1]) * 0.35 + Math.abs(b[0]) * 0.12);
    });
    var best = null;
    for (var i = 0; i < offsets.length; i++) {
      var tx = clamp(baseX + offsets[i][0], 8, Math.max(8, box.w - w - 8));
      var ty = clamp(baseY + offsets[i][1], rise + 6, Math.max(rise + 6, box.h - rise - 6));
      var rect = { x: tx - 4, y: ty - rise, w: w, h: h };
      var overlap = 0;
      for (var j = 0; j < placed.length; j++) overlap += rectOverlap(rect, placed[j]);
      /* Part callouts are explanatory overlays, not printed board ink. Penalise
         seats over the projected assembly so they move outside the PCB and do
         not cover the Arduino/CAD typography. Pin pills stay near their
         sockets and intentionally do not use this obstacle. */
      var modelOverlap = !isPin && modelRect ? rectOverlap(rect, modelRect) : 0;
      var score = overlap * 12 + modelOverlap * 30 + Math.abs(offsets[i][1]) * 0.35 + Math.abs(offsets[i][0]) * 0.12;
      if (!best || score < best.score) best = { x: tx, y: ty, rect: rect, overlap: overlap, score: score };
      if (overlap <= 0) break;
    }
    if (!best) return;
    placed.push(best.rect);
    /* A pill that could not find clear space is still drawn, just quietly:
       information is not removed to make a layout tidy. */
    var crowd = best.overlap > 0 ? 0.62 : 1;

    ctx.globalAlpha = clamp(alpha * crowd, 0.18, 1);
    ctx.strokeStyle = color;
    ctx.lineWidth = hovered || focused ? 1.8 : 1;

    /* Leader: from the printed socket to the nearest pill edge. */
    var lx = clamp(d.s.x, best.rect.x, best.rect.x + best.rect.w);
    var ly = clamp(d.s.y, best.rect.y, best.rect.y + best.rect.h);
    if (Math.hypot(lx - d.s.x, ly - d.s.y) > 8) {
      ctx.globalAlpha = clamp(alpha * crowd * 0.7, 0.12, 1);
      ctx.beginPath();
      ctx.moveTo(d.s.x, d.s.y);
      ctx.lineTo(lx, ly);
      ctx.stroke();
      ctx.globalAlpha = clamp(alpha * crowd, 0.18, 1);
    }

    if (hovered || focused) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
    }
    ctx.fillStyle = "rgba(3,7,18,0.82)";
    roundRect(ctx, best.rect.x, best.rect.y, best.rect.w, best.rect.h, 5);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hovered || focused ? color : hexAlpha(color, 0.42);
    ctx.lineWidth = hovered || focused ? 1.5 : 1;
    ctx.stroke();

    ctx.fillStyle = isPin ? color : "#d7f5ff";
    ctx.fillText(text, best.rect.x + 9, best.y);
    if (sub) {
      ctx.fillStyle = "rgba(226,232,240,0.72)";
      ctx.fillText(sub, best.rect.x + 9 + tw + 8, best.y);
    }
    ctx.globalAlpha = 1;

    /* Anchor dot + focus ring on top of its own pill. */
    drawDot(d.s.x, d.s.y, isPin ? 2.8 : 3.4, isPin ? color : PART_COLOR, hovered || focused);
    if (focused && ringUntil > now()) {
      var age = 1 - (ringUntil - now()) / 900;
      ctx.globalAlpha = clamp(0.8 - age * 0.7, 0, 1);
      ctx.strokeStyle = FOCUS_COLOR;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(d.s.x, d.s.y, 5 + age * 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function rectOverlap(a, b) {
    var ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    if (ox <= 0) return 0;
    var oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (oy <= 0) return 0;
    return ox * oy;
  }

  /* Canvas anchor marker. Named drawDot, not dot: the vector helper below is
     hoisted over any earlier function of the same name. */
  function drawDot(x, y, r, color, glow) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
    }
    ctx.fillStyle = color;
    ctx.fill();
    ctx.shadowBlur = 0;
    if (!glow) {
      ctx.strokeStyle = "rgba(3,7,18,0.55)";
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  function roundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  /* ============================================================
     Geometry + models (moved out)
     ------------------------------------------------------------
     Volumetric primitives and the eight per-component builders now
     live in data/robotic-lab-3d/ (_kit.js + one file per model),
     mirroring how the 2D library splits data/robotic-lab/. This
     file keeps the renderer, the mount/UI shell, and the dispatch.
     ============================================================ */

  /* Zero vector for the render loop. The kit exposes its own copy;
     this local fallback keeps the renderer working even if the kit
     failed to load. */
  var ZERO = (window.NXLearn && window.NXLearn.models3d && window.NXLearn.models3d.ZERO) || [0, 0, 0];

  function buildModel(c) {
    return buildModelResult(c).model;
  }

  /* ============================================================
     Small vector/color helpers
     ============================================================ */

  function sub(a,b) { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
  function cross(a,b) { return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
  function dot(a,b) { return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; }
  function normalize(a) {
    var l = Math.hypot(a[0],a[1],a[2]) || 1;
    return [a[0]/l,a[1]/l,a[2]/l];
  }

  function hexAlpha(hex, a) {
    var c = parseColor(hex);
    return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
  }

  function shadeColor(hex, factor) {
    var c = parseColor(hex);
    var r = clamp(Math.round(c[0] * factor), 0, 255);
    var g = clamp(Math.round(c[1] * factor), 0, 255);
    var b = clamp(Math.round(c[2] * factor), 0, 255);
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function parseColor(hex) {
    if (!hex || hex[0] !== "#") return [150,160,170];
    var h = hex.slice(1);
    if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
    var n = parseInt(h,16);
    return [(n>>16)&255,(n>>8)&255,n&255];
  }

  window.NXLearn.component3d = {
    open: open,
    close: close,
    mount: mount,
    unmount: detachPreviousViewer,
    /* Read-only snapshot of the live camera, hover and filter state, for
       tests and diagnostics. Nothing here can change the view. */
    viewState: function () {
      return {
        yaw: view.yaw, pitch: view.pitch, zoom: view.zoom,
        panX: view.panX, panY: view.panY,
        exploded: view.exploded, labels: view.labels, autoRotate: view.autoRotate,
        renderMode: glRenderer ? "webgl2" : "canvas",
        interaction: view.interaction,
        hoverPin: hoverPin ? hoverPin.name : null,
        hoverKind: hoverPin ? kindFor(hoverPin) : null,
        focus: view.focus ? { type: view.focus.type, key: view.focus.id || view.focus.name } : null,
        hiddenKinds: Object.keys(hiddenKinds),
        pins: labelHits.map(function (h) {
          return { name: h.label.name, x: h.x, y: h.y, depth: h.depth, facing: h.facing };
        })
      };
    },
    buildModel: buildModel,
    hasModel: function (id) {
      var reg = window.NXLearn && window.NXLearn.models3d;
      return !!(reg && typeof reg.has === "function" && reg.has(id));
    }
  };
})();
