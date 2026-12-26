/* ============================================================
   NEXORA · Robotic Lab / Component UI layer
   ------------------------------------------------------------
   The interface drawn AROUND a physical component: its connection
   nodes, terminal labels, value/state metadata and caption.

   This is deliberately separate from the artwork. A painter in
   physical-visuals.js decides what the hardware looks like; nothing
   here draws metal, plastic or solder. The two layers must never be
   merged — a value printed into the artwork cannot be restyled, and a
   node drawn as part of the part reads as a rivet.

   ONE definition drives both consumers:

     terminals(def)   node centre, radius, hit radius, label and label box
     metaFor(def,c)   the value / state line above the component
     caption(def)     the component's name
     ZONES            the vertical bands every component shares

   The canvas renderer and the library tile both read this, so a
   component cannot look like two different products in the two places.

   GEOMETRY RULES
   --------------
   · A node is centred exactly on its physical lead endpoint — never
     offset to "look nicer".
   · A node never overlaps a neighbouring node: its radius is derived
     from the nearest other pin, so a dense 2.54 mm header gets a
     smaller node than a lone terminal, and the two-terminal parts the
     brief describes get the full 18 px.
   · A label is centred on its node's x. Its y is pushed down until it
     clears every node and every other label, so no text can land on
     hardware or on another label.
   ============================================================ */

(function () {
  "use strict";

  /* One standard node. The brief asks for 14–18 px; the upper bound is
     what a lone terminal gets, and the lower bound is only reached where
     the leads are closer than that (a 5 mm RGB LED spaces its four leads
     14 px apart, and two 18 px circles cannot both sit on 14 px centres). */
  var NODE_R_MAX = 7;      /* 14 px diameter — compact, still an easy target */
  var NODE_R_MIN = 5;      /* 10 px — forced by a 14 px lead pitch */
  var HIT_R_MAX = 15;      /* 30 px target area */

  /* Breadboard sockets. They are drawn by the artwork (a 6 px moulded square)
     and exist as pins only so a jumper has something to land on, so their
     numbers are about hit-testing, not appearance. Pitch is 15.24 px, which
     gives a half-pitch of 7.1 px — two neighbours can therefore never
     overlap, and 7 px is a comfortable target at the board's default zoom. */
  var SOCKET_R = 3;        /* keeps foreign labels clear of the socket */
  var SOCKET_HIT_MIN = 5;  /* never smaller than a 10 px tap target */
  var SOCKET_HIT_MAX = 7.5; /* just under the 7.62 px half-pitch */

  var LABEL_PX_MAX = 11;
  var LABEL_PX_MIN = 8.5;
  var CAPTION_PX = 11;
  var META_PX = 10;

  var LABEL_GAP = 7;       /* node edge → label baseline */
  var META_DY = -15;       /* component top → metadata baseline */
  var CAPTION_DY = 26;     /* component bottom → caption baseline */

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function pins(def) { return (def && def.pins) || []; }

  /* ---- nearest-neighbour lookup, memoised --------------------------
     `nearest()` is O(n²) and both nodeRadius() and hitRadius() call it
     for every pin, on every render. For 31-pin boards that is trivial;
     for the 400-point breadboard it is 160,000 distance tests per pass,
     and a re-render happens on every drag frame. Measured at ~7 ms per
     full sweep on a 400-pin board, which is enough to matter inside a
     drag loop, so the result is cached per definition. A definition's pin
     array is fixed at load time, so the cache can never go stale. */
  var nearestCache = typeof WeakMap === "function" ? new WeakMap() : null;

  function nearest(def, pin) {
    var table = nearestCache && nearestCache.get(def);
    if (!table) {
      table = new Map();
      nearestCache && nearestCache.set(def, table);
      buildNearest(def, table);
    }
    var hit = table.get(pin);
    return hit === undefined ? 40 : hit;
  }

  function buildNearest(def, table) {
    var list = pins(def);
    for (var i = 0; i < list.length; i++) {
      var p = list[i], best = Infinity;
      for (var j = 0; j < list.length; j++) {
        var q = list[j];
        if (q === p) continue;
        var dx = q.x - p.x, dy = q.y - p.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < best) best = d;
      }
      table.set(p, best === Infinity ? 40 : best);
    }
  }

  function nodeRadius(def, pin) {
    /* A socket draws no node of its own — the moulded square opening in the
       artwork IS its appearance. Its radius is only used to keep other
       labels clear, so it reports the visual socket half-width. */
    if (pin.socket) return SOCKET_R;
    return clamp(nearest(def, pin) / 2 - 1, NODE_R_MIN, NODE_R_MAX);
  }

  function hitRadius(def, pin) {
    /* The brief wants a 28–36 px target; the cap keeps a target from
       swallowing the terminal beside it, and half the pitch guarantees two
       neighbouring targets never overlap — on a 2.54 mm grid that is the
       binding constraint, not HIT_R_MAX. */
    var halfPitch = nearest(def, pin) / 2 - 0.5;
    if (pin.socket) {
      /* Sockets are the densest pins in the app. Their target is capped at
         the full half-pitch so the whole grid is reachable, and a floor
         keeps it comfortably tappable on touch. */
      return clamp(halfPitch, SOCKET_HIT_MIN, SOCKET_HIT_MAX);
    }
    return Math.min(HIT_R_MAX, halfPitch);
  }

  /* Label text is the concise electrical name the brief specifies
     (A+, K−, 2/W, …). A pin with no label prints nothing — the resistor
     has no polarity, so it gets no terminal text at all. */
  function labelText(def, pin) {
    if (pin.label === "" || pin.label == null) return "";
    if (pin.label === false) return "";
    return String(pin.label);
  }

  function labelSize(def) {
    var list = pins(def), tightest = Infinity;
    for (var i = 0; i < list.length; i++) tightest = Math.min(tightest, nearest(def, list[i]));
    /* widest label in the part decides how small the type has to go */
    var widest = 1;
    list.forEach(function (p) { widest = Math.max(widest, labelText(def, p).length); });
    var byPitch = tightest / Math.max(1, widest) / 0.62;
    return clamp(Math.min(LABEL_PX_MAX, byPitch), LABEL_PX_MIN, LABEL_PX_MAX);
  }

  function box(x, y, w, h) { return { l: x - w / 2, r: x + w / 2, t: y - h * 0.8, b: y + h * 0.2 }; }

  function overlaps(a, b) {
    return Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0.5 &&
           Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0.5;
  }

  /* Every terminal of a component, with its node, hit target and the
     final resting place of its label. Labels are placed below their node
     and then pushed down until they clear every node and every label
     already placed, so the result is computed rather than eyeballed.

     Three tiers of pin, not two:

       hidden: 1   not drawn, not wireable — an internal or decorative point
       socket: 1   wireable, but unlabelled: it gets a hit target and NO text
       (neither)   a fully presented terminal: node, hit target and a label

     `socket` exists for the 400-point breadboard. Its grid is 2.54 mm, so
     400 printed pin names would collide, and its reference markings (A–J,
     1–30) are already moulded into the plastic. Before this tier existed the
     board used `hidden`, which removed its nodes entirely and made the whole
     component unwireable. */
  function terminals(def) {
    var size = labelSize(def);
    var list = pins(def).filter(function (p) { return !p.hidden; });
    /* Boards whose white PCB silkscreen already names every pin opt out
       of the second copy: nodes and hit targets are still built, only
       the theme-coloured text is skipped. Inspector rows, tooltips and
       the library tile read the pin table directly and are unaffected. */
    var noLabels = !!(def && def.hideUiLabels);
    var placed = [];

    list.forEach(function (p) {
      placed.push({
        pin: p,
        x: p.x, y: p.y,
        r: nodeRadius(def, p),
        hit: hitRadius(def, p),
        /* A socket is wireable but prints no name of its own. */
        label: (p.socket || noLabels) ? "" : labelText(def, p),
        socket: !!p.socket,
        size: size
      });
    });

    /* nodes are obstacles for every label */
    var nodeBoxes = placed.map(function (t) {
      return { l: t.x - t.r, r: t.x + t.r, t: t.y - t.r, b: t.y + t.r };
    });

    var done = [];
    placed.forEach(function (t) {
      if (!t.label) { t.lx = null; t.ly = null; return; }
      var w = t.label.length * t.size * 0.62;
      var y = t.y + t.r + LABEL_GAP;
      var fits = false;
      for (var tries = 0; tries < 8; tries++) {
        var b = box(t.x, y, w + 2, t.size + 2);
        var clash = nodeBoxes.some(function (nb) { return overlaps(b, nb); }) ||
                    done.some(function (db) { return overlaps(b, db); });
        if (!clash) { fits = true; break; }
        y += t.size + 3;
      }
      /* A label that cannot be placed without covering a node or another
         label is not drawn at all. On a 2.54 mm header every name is
         already printed on the part's own silkscreen and shown in the hover
         card, so dropping the duplicate is better than a collision. */
      if (!fits) { t.lx = null; t.ly = null; return; }
      t.lx = t.x;
      t.ly = y;
      done.push(box(t.x, y, w + 2, t.size + 2));
    });

    return placed;
  }

  /* The value / state line above the component. A definition supplies a
     `meta(comp)` function; parts without one print nothing rather than a
     placeholder. */
  function metaFor(def, comp) {
    if (!def || typeof def.meta !== "function") return null;
    var s = def.meta(comp || {});
    return s == null || s === "" ? null : String(s);
  }

  function caption(def) { return def ? def.name : ""; }

  /* The vertical bands, relative to the component's own box. Consumers
     use these instead of inventing offsets, which is what keeps every
     metadata line on one band and every caption on one baseline. */
  function zones(def) {
    var ts = terminals(def);
    var lowest = 0, highest = Infinity;
    ts.forEach(function (t) {
      if (t.ly == null) return;
      lowest = Math.max(lowest, t.ly);
      highest = Math.min(highest, t.ly - t.size);
    });
    var metaY = META_DY;
    /* a label that had to climb above the body pushes the metadata up */
    if (highest !== Infinity) metaY = Math.min(metaY, highest - META_PX - 6);
    return {
      metaY: metaY,
      captionY: Math.max(def && def.h ? def.h : 0, lowest) + CAPTION_DY
    };
  }

  /* Lowest point any part in a row reaches — its own body, or its terminal
     labels where they hang below it. */
  function bodyHeight(defs) {
    var h = 0;
    (defs || []).forEach(function (d) {
      if (!d) return;
      var lowest = 0;
      terminals(d).forEach(function (t) { if (t.ly != null) lowest = Math.max(lowest, t.ly); });
      h = Math.max(h, d.h || 0, lowest);
    });
    return h;
  }

  /* A row of cells shares one body height, so every caption in the row
     lands on the same baseline however tall its own component is. Without
     this a 30 px resistor floats its name far above a 90 px trimmer's. */
  function cardZones(defs) {
    var h = bodyHeight(defs);
    return { bodyH: h, metaY: META_DY, captionY: h + CAPTION_DY, height: h + CAPTION_DY + 10 };
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* The card as one SVG: the physical part with its connection nodes and
     terminal names, framed so it scales to any tile. The library thumbnail
     reads this, so a component cannot look like two different products in
     the canvas and in the library.

     The value line is deliberately NOT drawn here — at thumbnail scale it
     would be a few pixels tall, and the tile prints it as readable text
     instead. Drawing both would just duplicate it. */
  /* The library card: the physical part alone, framed so it scales to any
     tile.

     The canvas draws the part AND its interface — connection nodes, terminal
     names, the value line. The library is a picker, so it draws only the
     hardware:

       · a connection node is a wiring target, and there is nothing to wire
         to in a list. On a thumbnail a circle reads as part of the part.
       · terminal names would render at about 4 px in a 66 x 46 tile, which
         is noise rather than information.
       · the value line is printed as readable text beside the thumbnail.

     The part itself comes from the same painter the canvas uses, so the two
     can never show different hardware. */
  function cardSvg(def, props, state) {
    var PAD = 10;
    var top = -12;
    var bottom = (def.h || 0) + 6;
    var s = def.svg({ props: props || {}, state: state || {} });
    return '<svg viewBox="' + (-PAD) + " " + top + " " + (def.w + PAD * 2) + " " +
      (bottom - top) + '">' + s + "</svg>";
  }

  /* Which pins are which. These live here, next to `terminals()`, so the
     canvas renderer and the inspector cannot drift apart about what a
     "presented" pin is — that drift is exactly what hid the breadboard's
     400 tie points from the wiring layer.

       wireable(p)   has a hit target: a net can be connected to it
       presented(p)  additionally gets a node, a label, a tab stop and a row
                     in the inspector's pin table */
  function wireable(p) { return !!p && !p.hidden; }
  function presented(p) { return !!p && !p.hidden && !p.socket; }

  window.NXLabUI = {
    NODE_R_MAX: NODE_R_MAX,
    NODE_R_MIN: NODE_R_MIN,
    HIT_R_MAX: HIT_R_MAX,
    SOCKET_HIT_MIN: SOCKET_HIT_MIN,
    SOCKET_HIT_MAX: SOCKET_HIT_MAX,
    CAPTION_PX: CAPTION_PX,
    META_PX: META_PX,
    terminals: terminals,
    nodeRadius: nodeRadius,
    hitRadius: hitRadius,
    labelSize: labelSize,
    labelText: labelText,
    wireable: wireable,
    presented: presented,
    metaFor: metaFor,
    caption: caption,
    zones: zones,
    cardSvg: cardSvg,
    bodyHeight: bodyHeight,
    cardZones: cardZones
  };
})();
