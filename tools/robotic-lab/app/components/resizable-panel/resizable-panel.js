/* ============================================================
   NEXORA · Component / Resizable panels + workspace tabs
   Generic splitter used by both labs. Sizes persist per key.
   ============================================================ */

(function () {
  "use strict";

  function store(key, val) {
    try { localStorage.setItem("nx-split-" + key, String(val)); } catch (e) {}
  }
  function read(key) {
    try {
      var v = localStorage.getItem("nx-split-" + key);
      return v ? parseFloat(v) : null;
    } catch (e) { return null; }
  }

  /* Attach a drag handle that resizes a CSS custom property on `target`.
     opts: { prop, axis:'x'|'y', min, max, invert, key } */
  function attach(handle, target, opts) {
    var prop = opts.prop;
    var axis = opts.axis || "x";
    var min = opts.min || 120;
    var max = opts.max || 900;
    var dragging = false;

    var saved = opts.key ? read(opts.key) : null;
    if (saved) target.style.setProperty(prop, saved + "px");

    function move(e) {
      if (!dragging) return;
      var rect = target.getBoundingClientRect();
      var point = axis === "x" ? (e.touches ? e.touches[0].clientX : e.clientX)
                               : (e.touches ? e.touches[0].clientY : e.clientY);
      var size = axis === "x"
        ? (opts.invert ? rect.right - point : point - rect.left)
        : (opts.invert ? rect.bottom - point : point - rect.top);
      size = Math.max(min, Math.min(max, size));
      target.style.setProperty(prop, size + "px");
      if (opts.key) store(opts.key, Math.round(size));
      if (opts.onResize) opts.onResize(size);
    }

    function stop() {
      if (!dragging) return;
      dragging = false;
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    }

    function start(e) {
      dragging = true;
      document.body.style.userSelect = "none";
      document.body.style.cursor = axis === "x" ? "col-resize" : "row-resize";
      e.preventDefault();
    }

    handle.addEventListener("mousedown", start);
    handle.addEventListener("touchstart", start, { passive: false });
    document.addEventListener("mousemove", move);
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("mouseup", stop);
    document.addEventListener("touchend", stop);

    /* Keyboard access */
    handle.setAttribute("tabindex", "0");
    handle.setAttribute("role", "separator");
    handle.addEventListener("keydown", function (e) {
      var cur = parseFloat(getComputedStyle(target).getPropertyValue(prop)) || min;
      var delta = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -24
                : e.key === "ArrowRight" || e.key === "ArrowDown" ? 24 : 0;
      if (!delta) return;
      e.preventDefault();
      var next = Math.max(min, Math.min(max, cur + (opts.invert ? -delta : delta)));
      target.style.setProperty(prop, next + "px");
      if (opts.key) store(opts.key, Math.round(next));
      if (opts.onResize) opts.onResize(next);
    });
  }

  /* Simple tab group: buttons [data-tab] control panes [data-pane] */
  function tabs(root, onChange) {
    var btns = root.querySelectorAll("[data-tab]");
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        var name = b.dataset.tab;
        btns.forEach(function (x) {
          var on = x === b;
          x.classList.toggle("is-active", on);
          x.setAttribute("aria-selected", String(on));
        });
        root.querySelectorAll("[data-pane]").forEach(function (p) {
          p.classList.toggle("is-active", p.dataset.pane === name);
        });
        if (onChange) onChange(name);
      });
    });
  }

  window.NXApp = window.NXApp || {};
  window.NXApp.Panels = { attach: attach, tabs: tabs };
})();
