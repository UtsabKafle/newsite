/* ============================================================
   NEXORA · Robotic Lab / Pin tooltip
   ------------------------------------------------------------
   ONE tooltip for the whole canvas, owned by ONE piece of state.

   Visibility is DERIVED from that state. There is no bare `tooltipVisible`
   flag, no per-pin DOM node, and no way for two tooltips to coexist.

     TIP = {
       el, comp, pin, anchor, focused, timer
     }

   It is an HTML overlay rather than an <g> inside the component, for three
   reasons:
     · it does not inherit the component's rotation, so its text stays
       screen-readable however the part is turned;
     · it sits above every SVG layer without z-index fights;
     · it can be `pointer-events: none`, so the pointer can NEVER be trapped
       inside it. That single property removes the whole class of sticky
       hover bugs a hovering popover normally creates.

   Entry and exit are bound with `pointerenter` / `pointerleave` on the pin's
   own hit area. Those do not bubble and do not fire when the pointer merely
   crosses into a child of the pin, which is the usual source of hover
   flicker. They are captured at the canvas, because a non-bubbling event
   still reaches ancestors on the capture pass.

   This module is deliberately dependency-free apart from the canvas it is
   given and a `rows` callback, so a test can drive the real state machine.
   ============================================================ */

(function () {
  "use strict";

  var GAP = 10;          /* clearance between the pin and the tooltip */
  var EDGE = 4;          /* keep this far inside the canvas */
  var TOUCH_MS = 2500;   /* a tap peeks; it never becomes permanent */

  function create(opts) {
    var canvas = opts.canvas;
    var wrap = opts.wrap || (canvas && canvas.parentNode);
    var rowsFor = opts.rows;

    var TIP = {
      el: null, comp: null, pin: null, anchor: null, focused: false, timer: 0
    };

    function el() {
      if (TIP.el && TIP.el.parentNode) return TIP.el;
      if (!wrap) return null;
      var d = document.createElement("div");
      d.className = "rl-tip";
      d.setAttribute("role", "tooltip");
      d.hidden = true;                 /* a <div>, so `hidden` genuinely works */
      wrap.appendChild(d);
      TIP.el = d;
      return d;
    }

    function clearTimer() {
      if (TIP.timer) { window.clearTimeout(TIP.timer); TIP.timer = 0; }
    }

    /* The single way to close it. Every path — leave, drag, wire, delete,
       view change, Escape, blur, cancel — comes through here, so nothing can
       be left behind and no callback can outlive its owner. */
    function hide() {
      clearTimer();
      TIP.comp = null; TIP.pin = null; TIP.anchor = null; TIP.focused = false;
      if (TIP.el) TIP.el.hidden = true;
    }

    function place(anchor) {
      var d = TIP.el, a = anchor || TIP.anchor;
      if (!d || !a || !a.getBoundingClientRect || !d.parentNode) return;
      var ar = a.getBoundingClientRect();
      var wr = d.parentNode.getBoundingClientRect();
      var tw = d.offsetWidth, th = d.offsetHeight;
      /* above the pin by default, flipped below when there is no room, and
         clamped inside the canvas — never over the pin it describes */
      var x = ar.left - wr.left + ar.width / 2 - tw / 2;
      var y = ar.top - wr.top - th - GAP;
      if (y < EDGE) y = ar.bottom - wr.top + GAP;
      x = Math.max(EDGE, Math.min(x, wr.width - tw - EDGE));
      y = Math.max(EDGE, Math.min(y, wr.height - th - EDGE));
      d.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
    }

    /* Replaces the previous owner wholesale: the content always belongs to
       exactly one pin, and stale metadata from a previous pin is impossible. */
    function show(compId, pinId, anchor) {
      var rows = rowsFor ? rowsFor(compId, pinId) : null;
      if (!rows || !rows.length) { hide(); return; }
      var d = el();
      if (!d) return;
      clearTimer();
      TIP.comp = compId; TIP.pin = pinId; TIP.anchor = anchor || null;
      d.innerHTML = "";
      rows.forEach(function (r, i) {
        var line = document.createElement("div");
        line.className = "rl-tip-line" + (i === 0 ? " is-title" : "");
        line.textContent = r;
        d.appendChild(line);
      });
      d.hidden = false;
      place(anchor);
    }

    function owns(compId, pinId) {
      if (!TIP.el || TIP.el.hidden) return false;
      if (compId == null) return true;
      return TIP.comp === compId && (pinId == null || TIP.pin === pinId);
    }

    function groupOf(e) {
      return e.target && e.target.closest ? e.target.closest(".rl-pingroup") : null;
    }

    function attach() {
      if (!canvas) return;

      canvas.addEventListener("pointerenter", function (e) {
        if (e.pointerType === "touch") return;      /* touch has no hover */
        var pg = groupOf(e);
        if (!pg) return;
        show(pg.dataset.comp, pg.dataset.pin, pg);
      }, true);

      canvas.addEventListener("pointerleave", function (e) {
        if (e.pointerType === "touch") return;
        var pg = groupOf(e);
        if (!pg) return;
        if (!owns(pg.dataset.comp, pg.dataset.pin)) return;
        hide();
      }, true);

      /* Global safety net. If an element-specific leave is ever missed — a
         repaint mid-hover, a fast flick, a dropped event — any pointer move
         that is not over the owning pin closes the tooltip. One containment
         test, and only while something is showing. */
      canvas.addEventListener("pointermove", function (e) {
        if (!owns(null, null)) return;
        if (TIP.focused) return;                    /* keyboard owns it */
        var pg = groupOf(e);
        if (pg && pg.dataset.comp === TIP.comp && pg.dataset.pin === TIP.pin) return;
        hide();
      });

      /* Keyboard: a pin is focusable and shows the same information. Without
         this the pin details would be mouse-only. */
      canvas.addEventListener("focusin", function (e) {
        var pg = groupOf(e);
        if (!pg) return;
        show(pg.dataset.comp, pg.dataset.pin, pg);
        TIP.focused = true;
      });

      canvas.addEventListener("focusout", function (e) {
        var pg = groupOf(e);
        if (pg && owns(pg.dataset.comp, pg.dataset.pin)) hide();
      });

      /* Touch has no hover, so a tap peeks and auto-dismisses. It can never
         become a permanent popup over the canvas. */
      canvas.addEventListener("pointerdown", function (e) {
        if (e.pointerType !== "touch") return;
        var pg = groupOf(e);
        if (!pg) { hide(); return; }
        show(pg.dataset.comp, pg.dataset.pin, pg);
        clearTimer();
        TIP.timer = window.setTimeout(function () {
          TIP.timer = 0;
          if (owns(pg.dataset.comp, pg.dataset.pin)) hide();
        }, TOUCH_MS);
      }, true);

      canvas.addEventListener("pointercancel", hide);
      window.addEventListener("blur", hide);
      document.addEventListener("nx:navigate", hide);
    }

    return {
      show: show,
      hide: hide,
      owns: owns,
      place: place,
      attach: attach,
      state: TIP,
      reposition: function () { if (owns(null, null)) place(TIP.anchor); }
    };
  }

  window.NXPinTip = { create: create };
})();
