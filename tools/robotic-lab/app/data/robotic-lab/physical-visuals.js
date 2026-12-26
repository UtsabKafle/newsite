/* ============================================================
   NEXORA · Robotic Lab / High-detail physical visuals
   ------------------------------------------------------------
   This module upgrades the component library's SVG artwork only.
   Pin definitions, electrical models, properties, and simulation
   behavior remain owned by components.js and are not duplicated.

   Design goals:
     · recognizable package shapes and real-world proportions
     · meaningful physical details: polarity, headers, labels,
       mounting holes, leads, terminals, ICs and connectors
     · crisp vector artwork at every canvas zoom level
     · pin artwork aligned to the exact simulation pin geometry
   ============================================================ */

(function () {
  "use strict";

  var lib = window.NXData && window.NXData.rlComponents;
  if (!lib) return;

  function patch(id, painter) {
    var d = lib.get(id);
    if (d) d.svg = painter;
  }

  function materialDefs(prefix) {
    return (
      '<defs>' +
        '<linearGradient id="' + prefix + '-metal" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#f3f5f7"/><stop offset=".22" stop-color="#9ca5b1"/>' +
          '<stop offset=".5" stop-color="#d8dde3"/><stop offset=".78" stop-color="#747e8b"/>' +
          '<stop offset="1" stop-color="#c5cbd2"/>' +
        '</linearGradient>' +
        '<linearGradient id="' + prefix + '-black" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#343a43"/><stop offset=".5" stop-color="#171b21"/>' +
          '<stop offset="1" stop-color="#080a0d"/>' +
        '</linearGradient>' +
        '<linearGradient id="' + prefix + '-glass" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#ffffff" stop-opacity=".72"/>' +
          '<stop offset=".42" stop-color="#ffffff" stop-opacity=".08"/>' +
          '<stop offset="1" stop-color="#000000" stop-opacity=".2"/>' +
        '</linearGradient>' +
        '<filter id="' + prefix + '-shadow" x="-30%" y="-30%" width="160%" height="180%">' +
          '<feDropShadow dx="0" dy="2" stdDeviation="2.4" flood-color="#000" flood-opacity=".35"/>' +
        '</filter>' +
      '</defs>'
    );
  }

  function screw(x, y) {
    return (
      '<g class="pv-fastener">' +
        '<circle cx="' + x + '" cy="' + y + '" r="5.2" fill="#d6dbe1" stroke="#717984" stroke-width="1"/>' +
        '<circle cx="' + x + '" cy="' + y + '" r="3.3" fill="#9ca4af"/>' +
        '<path d="M' + (x - 2.4) + ' ' + y + 'h4.8M' + x + ' ' + (y - 2.4) + 'v4.8" stroke="#5f6670" stroke-width=".8"/>' +
      '</g>'
    );
  }

  function solderPad(x, y, r) {
    r = r || 4.7;
    return (
      '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#d8b24b" stroke="#775d16" stroke-width=".8"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.43) + '" fill="#17202a"/>'
    );
  }

  function smd(x, y, w, h, color) {
    return (
      '<g class="pv-smd"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h +
      '" rx="1" fill="' + (color || "#20262d") + '" stroke="#080b0e" stroke-width=".6"/>' +
      '<rect x="' + x + '" y="' + y + '" width="2" height="' + h + '" fill="#b8bec7"/>' +
      '<rect x="' + (x + w - 2) + '" y="' + y + '" width="2" height="' + h + '" fill="#b8bec7"/></g>'
    );
  }

  /* ============================================================
     Arduino Uno R3
     ------------------------------------------------------------
     The Uno owns its artwork in arduino-uno.js — it is no longer
     patched from here. Its pin geometry, silkscreen and component
     placement must agree with its electrical model, and the only
     way to guarantee that is to keep the painter beside the model.
     ============================================================ */

  /* ============================================================
     Breadboard: a real half-size 400 tie-point board.

     Every socket is read straight out of the model's pin array, so the
     artwork cannot disagree with the electrical list about how many
     columns, rows or rail holes exist. The model owns the geometry; this
     painter only decides what the moulded ABS looks like.
     ============================================================ */

  patch("breadboard", function () {
    var d = lib.get("breadboard");
    var G = d.geom;
    var W = G.W, BODY = G.H, BOX = d.h;
    var EDGE = BOX - BODY;            /* the moulded side band */
    var P = G.PITCH;
    var SOCK = 6;                     /* 1 mm square opening at 6 px/mm */
    var ROWS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];

    var rowY = {}, rail = {};
    ROWS.forEach(function (r) {
      var hit = d.pins.filter(function (p) { return p.id === r + "0"; })[0];
      if (hit) rowY[r] = hit.y;
    });
    ["TP", "TN", "BP", "BN"].forEach(function (n) {
      rail[n] = d.pins.filter(function (p) {
        return new RegExp("^" + n + "\\d+$").test(p.id);
      }).sort(function (a, b) { return a.x - b.x; });
    });

    var CH = (rowY.E + rowY.F) / 2;   /* the DIP trough centre */
    var TROUGH = 25;                  /* visibly wider than the 15.24 row pitch */

    /* A recessed square socket: moulded rim, dark interior, and the faintest
       glint of the nickel-plated phosphor-bronze clip underneath. */
    function socket(x, y, cls) {
      var h = SOCK / 2;
      return '<g class="' + cls + '">' +
        '<rect x="' + (x - h - 0.6) + '" y="' + (y - h - 0.6) + '" width="' + (SOCK + 1.2) + '" height="' + (SOCK + 1.2) +
          '" rx="1.4" fill="#ffffff" opacity=".5"/>' +
        '<rect x="' + (x - h) + '" y="' + (y - h) + '" width="' + SOCK + '" height="' + SOCK +
          '" rx="1" fill="#2f343b"/>' +
        '<rect x="' + (x - h + 1) + '" y="' + (y - h + 1) + '" width="' + (SOCK - 2) + '" height="' + (SOCK - 2) +
          '" rx=".6" fill="#1b1f24"/>' +
        '<rect x="' + (x - 1.7) + '" y="' + (y + 0.7) + '" width="3.4" height="1.1" rx=".5" fill="#98a1ab" opacity=".55"/>' +
        '</g>';
    }

    /* ---- sockets, straight from the model ---------------------- */
    var terminal = "", railHoles = "";
    d.pins.forEach(function (p) {
      if (/^[A-J]\d+$/.test(p.id)) terminal += socket(p.x, p.y, "pv-bb-hole");
      else railHoles += socket(p.x, p.y, "pv-bb-railhole");
    });

    /* ---- moulded seams either side of the terminal field --------
       Most half-size boards snap their distribution strips on here, so a
       shallow seam is realistic. It is a mould line, not an electrical break. */
    var seams =
      '<line x1="6" y1="' + (G.RAIL_TN + 12) + '" x2="' + (W - 6) + '" y2="' + (G.RAIL_TN + 12) + '" stroke="#dcd7cb" stroke-width="1"/>' +
      '<line x1="6" y1="' + (G.RAIL_BP - 12) + '" x2="' + (W - 6) + '" y2="' + (G.RAIL_BP - 12) + '" stroke="#dcd7cb" stroke-width="1"/>';

    /* ---- printed rail guides: ink on the plastic, never a wire --- */
    var guides =
      '<g class="pv-bb-rails" fill="none" stroke-width="1.5" stroke-linecap="round">' +
        '<path d="M14 ' + (G.RAIL_TP - 9) + 'H' + (W - 14) + '" stroke="#cf4a52"/>' +
        '<path d="M14 ' + (G.RAIL_TN - 9) + 'H' + (W - 14) + '" stroke="#3a6fce"/>' +
        '<path d="M14 ' + (G.RAIL_BP - 9) + 'H' + (W - 14) + '" stroke="#cf4a52"/>' +
        '<path d="M14 ' + (G.RAIL_BN - 9) + 'H' + (W - 14) + '" stroke="#3a6fce"/>' +
      '</g>';

    var syms = "";
    [["TP", "+", "#cf4a52"], ["TN", "−", "#3a6fce"],
     ["BP", "+", "#cf4a52"], ["BN", "−", "#3a6fce"]].forEach(function (s) {
      var y = rail[s[0]][0].y + 3.4;
      syms += '<text class="pv-bb-sym" style="font-size:9px" x="46" y="' + y + '" text-anchor="middle" fill="' + s[2] + '">' + s[1] + '</text>';
      syms += '<text class="pv-bb-sym" style="font-size:9px" x="' + (W - 46) + '" y="' + y + '" text-anchor="middle" fill="' + s[2] + '">' + s[1] + '</text>';
    });

    /* ---- reference printing ------------------------------------- */
    var labels = "";
    ROWS.forEach(function (r) {
      labels += '<text class="pv-bb-letter" style="font-size:7px" x="15" y="' + (rowY[r] + 2.6) + '">' + r + '</text>';
      labels += '<text class="pv-bb-letter" style="font-size:7px" x="' + (W - 15) + '" y="' + (rowY[r] + 2.6) + '" text-anchor="end">' + r + '</text>';
    });
    /* every fifth column and the last, printed the way real boards do it:
       1, 5, 10, 15, 20, 25, 30 — not 1, 6, 11, 16 … */
    var numY = (rowY.A + rail.TN[0].y) / 2 + 2.6;
    var numY2 = (rowY.J + rail.BP[0].y) / 2 + 2.6;
    d.pins.filter(function (p) { return /^A\d+$/.test(p.id); })
      .sort(function (a, b) { return a.x - b.x; })
      .forEach(function (p, i) {
        if (i !== 0 && i !== 29 && (i - 4) % 5 !== 0) return;
        labels += '<text class="pv-bb-num" style="font-size:6.5px" x="' + p.x + '" y="' + numY + '" text-anchor="middle">' + (i + 1) + '</text>';
        labels += '<text class="pv-bb-num" style="font-size:6.5px" x="' + p.x + '" y="' + numY2 + '" text-anchor="middle">' + (i + 1) + '</text>';
      });

    return (
      '<defs>' +
        '<linearGradient id="pv-bb-face" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#fbf9f4"/><stop offset=".45" stop-color="#f2efe7"/>' +
          '<stop offset="1" stop-color="#e7e3d9"/></linearGradient>' +
        '<filter id="pv-bb-sh" x="-8%" y="-14%" width="116%" height="132%">' +
          '<feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#2a2a26" flood-opacity=".22"/>' +
        '</filter>' +
      '</defs>' +
      /* the moulded side wall, then the top face sitting on it */
      '<rect x="0" y="' + EDGE + '" width="' + W + '" height="' + BODY + '" rx="7" fill="#cfcabd" stroke="#b3ad9e" stroke-width="1"/>' +
      '<g filter="url(#pv-bb-sh)">' +
        '<rect class="pv-pcb" x="0" y="0" width="' + W + '" height="' + BODY + '" rx="7" fill="url(#pv-bb-face)" stroke="#c9c4b6" stroke-width="1.2"/>' +
      '</g>' +
      /* a shallow moulded recess around each functional area */
      '<rect x="7" y="' + (G.RAIL_TP - 15) + '" width="' + (W - 14) + '" height="' + (G.RAIL_TN - G.RAIL_TP + 30) + '" rx="4" fill="#e9e5db" opacity=".55"/>' +
      '<rect x="7" y="' + (rowY.A - 12) + '" width="' + (W - 14) + '" height="' + (rowY.J - rowY.A + 24) + '" rx="4" fill="#e6e2d7" opacity=".5"/>' +
      '<rect x="7" y="' + (G.RAIL_BP - 15) + '" width="' + (W - 14) + '" height="' + (G.RAIL_BN - G.RAIL_BP + 30) + '" rx="4" fill="#e9e5db" opacity=".55"/>' +
      /* the DIP trough: a moulded groove, shadowed along its top lip and
         catching light along the bottom, so it reads as a recess */
      '<rect x="7" y="' + (CH - TROUGH / 2) + '" width="' + (W - 14) + '" height="' + TROUGH + '" rx="3" fill="#cfcabd"/>' +
      '<rect x="7" y="' + (CH - TROUGH / 2) + '" width="' + (W - 14) + '" height="4" rx="2" fill="#a9a493" opacity=".75"/>' +
      '<rect x="7" y="' + (CH + TROUGH / 2 - 3) + '" width="' + (W - 14) + '" height="3" rx="1.5" fill="#fbf9f4" opacity=".8"/>' +
      seams + guides + syms +
      terminal + railHoles + labels
    );
  });

  /* ============================================================
     Through-hole LED: lens, internal die, anvil, bond wire,
     long anode lead, cathode flat and polarity labels.
     ============================================================ */

  var LED_COLORS = {
    Red: "#ff3c38", Green: "#39d353", Blue: "#3b82f6",
    Yellow: "#ffd60a", White: "#f4f6ff", Orange: "#ff9f0a"
  };

  patch("led", function (c) {
    var color = LED_COLORS[(c.props && c.props.color) || "Red"] || "#ff3c38";
    var st = c.state || {};
    var on = !!st.on;
    var br = Math.max(0, Math.min(1, st.brightness || 0));
    var op = on ? 0.72 + br * 0.28 : 0.42;
    return (
      materialDefs("pv-led") +
      (on ?
        '<circle cx="32" cy="34" r="42" fill="' + color + '" opacity="' + (0.1 + br * 0.2) + '"/>' +
        '<circle cx="32" cy="34" r="29" fill="' + color + '" opacity="' + (0.12 + br * 0.28) + '"/>' : "") +
      /* two formed through-hole leads: the anode reaches the lower pin */
      '<path d="M22 58V98" stroke="url(#pv-led-metal)" stroke-width="2.8"/>' +
      '<path d="M42 58V90" stroke="url(#pv-led-metal)" stroke-width="2.8"/>' +
      '<path d="M21 67V96" stroke="#ffffff" stroke-opacity=".34" stroke-width=".7"/>' +
      '<path d="M41 67V88" stroke="#ffffff" stroke-opacity=".28" stroke-width=".7"/>' +
      /* internal lead frame, anvil, post, die and bond wire */
      '<path d="M21 58V41l10-7v24Z" fill="#9da6af" stroke="#636b74" stroke-width=".8"/>' +
      '<path d="M37 58V31l13 8v19Z" fill="#858e98" stroke="#59616b" stroke-width=".8"/>' +
      '<rect x="26" y="33" width="8" height="6" rx=".8" fill="' + color + '"/>' +
      '<path d="M30 35Q39 19 47 37" fill="none" stroke="#dbe0e5" stroke-width=".9"/>' +
      /* translucent 5 mm epoxy package with a moulded collar */
      '<path d="M14 58V31C14 18 22 10 32 10s18 8 18 21v27Z" fill="' + color + '" fill-opacity="' + op + '" stroke="#00000066" stroke-width="1.2"/>' +
      '<rect x="11" y="54" width="42" height="9" rx="3" fill="' + color + '" fill-opacity="' + (on ? .88 : .48) + '" stroke="#00000055"/>' +
      /* cathode flat and optical highlight */
      '<path d="M50 27V59" stroke="#1b2027" stroke-opacity=".6" stroke-width="3"/>' +
      '<path d="M20 20q4-8 11-9" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".52"/>' +
      '<ellipse cx="23" cy="27" rx="4" ry="8" fill="#fff" opacity=".18"/>'
      /* The terminal names, the value and the state line are drawn by the
         UI layer (component-ui.js), not into the artwork — printed here
         they could not be restyled and read as part of the package. */
    );
  });

  /* ============================================================
     Axial resistor: formed leads, ceramic body, realistic bands,
     body highlight, tolerance band and readable value.
     ============================================================ */

  patch("resistor", function (c) {
    var v = Math.max(1, parseInt((c.props && c.props.ohms) || "220", 10));
    var colors = ["#151515", "#6b3d17", "#d83a31", "#ed7628", "#f0d33a", "#39a94f", "#397dd1", "#7850a4", "#8e949b", "#f1f1e8"];
    var digits = String(v);
    var d1 = +digits[0];
    var d2 = digits.length > 1 ? +digits[1] : 0;
    var mult = Math.max(0, digits.length - 2);
    var shown = v >= 1000000 ? (v / 1000000) + "MΩ" : v >= 1000 ? (v / 1000) + "kΩ" : v + "Ω";
    return (
      materialDefs("pv-r") +
      '<g filter="url(#pv-r-shadow)">' +
        '<path d="M4 15H20q5 0 7-4" fill="none" stroke="url(#pv-r-metal)" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M69 11q2 4 7 4h16" fill="none" stroke="url(#pv-r-metal)" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M25 8q3-5 8-5h30q6 0 9 6v12q-3 6-9 6H33q-6 0-9-6V9Z" fill="#d9c18c" stroke="#92784a" stroke-width="1.1"/>' +
        '<path d="M31 6H64" stroke="#fff6d2" stroke-width="2.2" stroke-linecap="round" opacity=".5"/>' +
        '<path d="M27 21q4 4 9 4h27q5 0 7-4" fill="none" stroke="#8c7042" opacity=".35"/>' +
        '<rect x="32" y="3" width="5.2" height="24" fill="' + colors[d1] + '"/>' +
        '<rect x="42" y="3" width="5.2" height="24" fill="' + colors[d2] + '"/>' +
        '<rect x="52" y="3" width="5.2" height="24" fill="' + colors[mult] + '"/>' +
        '<rect x="64" y="3" width="3.8" height="24" fill="#c9a227"/>' +
        '<path d="M32 5h35" stroke="#fff" stroke-width=".8" opacity=".22"/>' +
      '</g>'
    );
  });

  /* ============================================================
     Tactile switch: 6mm package, metal frame, actuator and four
     bent gull-wing legs that match the simulated contact pairs.
     ============================================================ */

  patch("pushbutton", function (c) {
    var down = !!((c.state && c.state.pressed) || (c.props && c.props.pressed));
    return (
      materialDefs("pv-btn") +
      '<g filter="url(#pv-btn-shadow)">' +
        /* four formed leads */
        '<path d="M12 14H21M12 62H21M55 14H64M55 62H64" stroke="url(#pv-btn-metal)" stroke-width="3.5" stroke-linecap="round"/>' +
        '<path d="M12 14v10M12 52v10M64 14v10M64 52v10" stroke="#8f98a4" stroke-width="2"/>' +
        /* steel retention frame */
        '<rect x="19" y="13" width="38" height="50" rx="4" fill="url(#pv-btn-metal)" stroke="#6e7681"/>' +
        '<path d="M19 25h38M19 51h38" stroke="#6e7681" opacity=".8"/>' +
        /* black plastic switch body */
        '<rect x="23" y="18" width="30" height="40" rx="3" fill="url(#pv-btn-black)"/>' +
        '<rect x="26" y="22" width="24" height="32" rx="3" fill="#343a43"/>' +
        /* plunger */
        '<circle cx="38" cy="' + (down ? 39 : 36) + '" r="' + (down ? 9.5 : 11.5) + '" fill="#bfc5cd" stroke="#747d88" stroke-width="1.4"/>' +
        '<circle cx="34" cy="' + (down ? 36 : 33) + '" r="3.5" fill="#fff" opacity=".45"/>' +
      '</g>' +
      (down ? '<circle cx="38" cy="38" r="25" fill="#2fd2f2" opacity=".1"/>' : "")
    );
  });

  /* ============================================================
     Potentiometer: blue trimmer package, brass screw/wiper,
     molded markings and three exact terminals.
     ============================================================ */

  patch("potentiometer", function (c) {
    var pos = Math.max(0, Math.min(100, +(c.props && c.props.position) || 0));
    var angle = -135 + pos * 2.7;
    var ohms = String((c.props && c.props.ohms) || "10000");
    var code = ohms === "1000" ? "102" : ohms === "100000" ? "104" : "103";
    return (
      materialDefs("pv-pot") +
      '<g filter="url(#pv-pot-shadow)">' +
        '<path d="M16 59v25M42 58v26M68 59v25" stroke="url(#pv-pot-metal)" stroke-width="3"/>' +
        '<path d="M10 25Q10 12 23 12h38q13 0 13 13v36q0 8-8 8H18q-8 0-8-8Z" fill="#2366aa" stroke="#154878" stroke-width="1.5"/>' +
        '<path d="M14 20Q17 16 24 16h36q7 0 10 4" fill="none" stroke="#60a0df" stroke-width="2" opacity=".6"/>' +
        '<circle cx="42" cy="37" r="25" fill="#1e5791" stroke="#123b65" stroke-width="1.5"/>' +
        '<circle cx="42" cy="37" r="19" fill="#d0d5db" stroke="#717985" stroke-width="1.5"/>' +
        '<circle cx="42" cy="37" r="14" fill="url(#pv-pot-metal)"/>' +
        '<g transform="rotate(' + angle + ' 42 37)">' +
          '<rect x="40" y="23" width="4" height="19" rx="1.2" fill="#4c535d"/>' +
          '<rect x="41" y="23" width="1" height="18" fill="#f6f7f8" opacity=".7"/>' +
        '</g>' +
        '<text class="pcb-mini" x="42" y="64" text-anchor="middle" fill="#d9eaff">' + code + '</text>' +
      '</g>'
    );
  });

  /* ============================================================
     Piezo buzzer + RGB LED
     ============================================================ */

  patch("buzzer", function (c) {
    var st = c.state || {};
    return (
      materialDefs("pv-bz") +
      (st.on ?
        '<circle cx="33" cy="32" r="38" fill="none" stroke="#2fd2f2" stroke-width="1.4" opacity=".28"/>' +
        '<circle cx="33" cy="32" r="45" fill="none" stroke="#2fd2f2" stroke-width="1" opacity=".14"/>' : "") +
      '<g filter="url(#pv-bz-shadow)">' +
        '<path d="M22 53v21M44 53v21" stroke="url(#pv-bz-metal)" stroke-width="2.7"/>' +
        '<ellipse cx="33" cy="50" rx="28" ry="9" fill="#07090c"/>' +
        '<path d="M5 23q0-15 14-17h28q14 2 14 17v27q-6 9-28 9T5 50Z" fill="url(#pv-bz-black)" stroke="#030405" stroke-width="1.5"/>' +
        '<ellipse cx="33" cy="22" rx="22" ry="15" fill="#2a3038"/>' +
        '<circle cx="33" cy="22" r="5.2" fill="#080a0d" stroke="#454d57"/>' +
        '<path d="M14 14q5-7 13-8" fill="none" stroke="#fff" stroke-width="2" opacity=".16"/>' +
        '<text class="pcb-mini" x="12" y="18" text-anchor="middle" fill="#e8ecf1">+</text>' +
        '<text class="pcb-mini" x="54" y="18" text-anchor="middle" fill="#9aa4ae">−</text>' +
        '<text class="cmp-mini" x="33" y="47" text-anchor="middle" fill="#a8b0bb">5V PIEZO</text>' +
      '</g>'
    );
  });

  patch("rgb-led", function (c) {
    var st = c.state || {};
    var r = st.r || 0, g = st.g || 0, b = st.b || 0;
    var lit = r + g + b > 12;
    var col = "rgb(" + r + "," + g + "," + b + ")";
    return (
      materialDefs("pv-rgb") +
      (lit ? '<circle cx="33" cy="31" r="35" fill="' + col + '" opacity=".32"/>' : "") +
      '<path d="M12 46v40M26 42v44M40 46v40M54 46v40" stroke="url(#pv-rgb-metal)" stroke-width="2.5"/>' +
      /* internal RGB dies and common anvil — the common cathode sits on the longest lead */
      '<path d="M22 44V30h8v14M36 44V26h11v18" fill="#919aa5" stroke="#555d67" stroke-width=".7"/>' +
      '<rect x="21" y="27" width="4" height="4" fill="#ff443d"/><rect x="29" y="24" width="4" height="4" fill="#39d353"/>' +
      '<rect x="37" y="28" width="4" height="4" fill="#3b82f6"/>' +
      '<path d="M23 28q4-9 7-2M31 25q4-8 8 4" fill="none" stroke="#e6eaee" stroke-width=".6"/>' +
      '<path d="M15 47V27q0-19 18-19t18 19v20Z" fill="' + (lit ? col : "#dce2ea") + '" fill-opacity="' + (lit ? .88 : .38) + '" stroke="#00000055"/>' +
      '<rect x="12" y="44" width="42" height="8" rx="2.5" fill="' + (lit ? col : "#dce2ea") + '" fill-opacity="' + (lit ? .8 : .42) + '" stroke="#00000055"/>' +
      '<path d="M19 17q4-7 10-7" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".5"/>'
    );
  });

  /* ============================================================
     HC-SR04 ultrasonic module: transducer mesh, crystal,
     comparator IC, trim pot, SMD passives and labelled header.
     ============================================================ */

  patch("ultrasonic", function (c) {
    var dist = (c.props && c.props.distance) || 25;
    var active = c.state && c.state.active;
    var mesh = function (cx) {
      var s = '';
      for (var i = -12; i <= 12; i += 6) {
        s += '<line x1="' + (cx - 16) + '" y1="' + (30 + i) + '" x2="' + (cx + 16) + '" y2="' + (30 + i) + '" stroke="#545d66" stroke-width=".7"/>';
      }
      for (var j = -12; j <= 12; j += 6) {
        s += '<line x1="' + (cx + j) + '" y1="14" x2="' + (cx + j) + '" y2="46" stroke="#545d66" stroke-width=".7"/>';
      }
      return s;
    };
    return (
      materialDefs("pv-us") +
      '<g filter="url(#pv-us-shadow)">' +
        '<rect x="0" y="2" width="132" height="62" rx="4" fill="#1956ad" stroke="#0d3778" stroke-width="1.5"/>' +
        '<path d="M4 6H128" stroke="#4c8ddd" opacity=".7"/>' +
        /* left transmitter */
        '<circle cx="33" cy="30" r="25" fill="url(#pv-us-metal)" stroke="#59626d" stroke-width="1.4"/>' +
        '<circle cx="33" cy="30" r="19" fill="#7e8792" stroke="#4a525b"/>' + mesh(33) +
        '<circle cx="33" cy="30" r="5" fill="#3d444c"/>' +
        /* right receiver */
        '<circle cx="99" cy="30" r="25" fill="url(#pv-us-metal)" stroke="#59626d" stroke-width="1.4"/>' +
        '<circle cx="99" cy="30" r="19" fill="#7e8792" stroke="#4a525b"/>' + mesh(99) +
        '<circle cx="99" cy="30" r="5" fill="#3d444c"/>' +
        /* oscillator + logic IC + trim */
        '<rect x="59" y="8" width="14" height="26" rx="6" fill="url(#pv-us-metal)" stroke="#6e7680"/>' +
        '<text class="pcb-mini" x="66" y="23" text-anchor="middle" transform="rotate(-90 66 23)">4.000</text>' +
        '<rect x="57" y="39" width="19" height="14" rx="1.5" fill="url(#pv-us-black)"/>' +
        '<text class="pcb-mini" x="66" y="49" text-anchor="middle">LM324</text>' +
        smd(4, 50, 12, 5) + smd(116, 50, 12, 5) +
      '</g>' +
      /* header at exact simulation pin locations */
      '<rect x="23" y="61" width="82" height="12" rx="2" fill="#11171d"/>' +
      solderPad(30, 70, 3.5) + solderPad(54, 70, 3.5) + solderPad(78, 70, 3.5) + solderPad(102, 70, 3.5) +
      '<text class="cmp-lbl" x="30" y="84" text-anchor="middle">VCC</text>' +
      '<text class="cmp-lbl" x="54" y="84" text-anchor="middle">TRIG</text>' +
      '<text class="cmp-lbl" x="78" y="84" text-anchor="middle">ECHO</text>' +
      '<text class="cmp-lbl" x="102" y="84" text-anchor="middle">GND</text>' +
      '<text class="cmp-mini" x="66" y="-5" text-anchor="middle">HC-SR04 · ' + dist + ' cm</text>' +
      (active ?
        '<g class="pv-sonar" fill="none" stroke="#2fd2f2" stroke-width="1.5" opacity=".75">' +
          '<path d="M19 3q14-11 28 0"/><path d="M14-3q19-16 38 0"/><path d="M9-9q24-21 48 0"/>' +
        '</g>' : "")
    );
  });

  /* ============================================================
     SG90 micro servo: mounting ears, screw holes, cable colors,
     gearbox boss and detailed horn with bore holes.
     ============================================================ */

  patch("servo", function (c) {
    var st = c.state || {};
    var angle = st.angle != null ? st.angle : ((c.props && +c.props.angle) || 90);
    return (
      materialDefs("pv-srv") +
      /* actual brown/red/orange cable bundle from exact pins */
      '<path d="M8 88C18 88 20 83 30 83" stroke="#68472f" stroke-width="3.2" fill="none"/>' +
      '<path d="M8 74C18 74 20 76 30 76" stroke="#d3453f" stroke-width="3.2" fill="none"/>' +
      '<path d="M8 60C18 60 20 69 30 69" stroke="#e89a3f" stroke-width="3.2" fill="none"/>' +
      '<g filter="url(#pv-srv-shadow)">' +
        /* mounting ears */
        '<path d="M17 43H31V34H91V43H105v18H91v35H31V61H17Z" fill="#1f75d6" stroke="#104e96" stroke-width="1.5"/>' +
        '<rect x="18" y="47" width="18" height="10" rx="3" fill="#236fc5"/>' +
        '<rect x="86" y="47" width="18" height="10" rx="3" fill="#236fc5"/>' +
        '<circle cx="24" cy="52" r="3.2" fill="#d5dbe2" stroke="#66707c"/>' +
        '<circle cx="98" cy="52" r="3.2" fill="#d5dbe2" stroke="#66707c"/>' +
        /* molded body details */
        '<rect x="32" y="35" width="58" height="60" rx="3" fill="#2178de"/>' +
        '<path d="M35 39H87M35 90H87" stroke="#64a8ec" opacity=".5"/>' +
        '<rect x="34" y="62" width="54" height="27" rx="2" fill="#1b67bd"/>' +
        '<text class="pcb-name" x="61" y="75" text-anchor="middle" style="font-size:10px">SG90</text>' +
        '<text class="pcb-mini" x="61" y="85" text-anchor="middle" fill="#dceeff">MICRO SERVO · 9g</text>' +
        /* gearbox cap and output spline */
        '<path d="M34 35V20q0-10 10-10h34q10 0 10 10v15Z" fill="#165fae" stroke="#104b89"/>' +
        '<circle cx="61" cy="26" r="18" fill="#d7dde4" stroke="#66717d" stroke-width="1.5"/>' +
        '<circle cx="61" cy="26" r="8" fill="#aeb7c2" stroke="#68727e"/>' +
        '<circle cx="61" cy="26" r="3.5" fill="#535c67"/>' +
        /* servo horn rotates with simulated angle */
        '<g transform="rotate(' + (angle - 90) + ' 61 26)">' +
          '<path d="M57 27V-7q0-4 4-4t4 4v34Z" fill="#f1f3f6" stroke="#a6adb7" stroke-width="1"/>' +
          '<circle cx="61" cy="-5" r="2.4" fill="#717984"/>' +
          '<circle cx="61" cy="3" r="2" fill="#717984"/>' +
          '<circle cx="61" cy="10" r="1.7" fill="#717984"/>' +
          '<circle cx="61" cy="17" r="1.5" fill="#717984"/>' +
        '</g>' +
      '</g>' +
      '<text class="cmp-mini" x="61" y="108" text-anchor="middle">ANGLE ' + Math.round(angle) + '°</text>' +
      '<text class="cmp-mini" x="5" y="59" text-anchor="end">SIG</text>' +
      '<text class="cmp-mini" x="5" y="73" text-anchor="end">5V</text>' +
      '<text class="cmp-mini" x="5" y="87" text-anchor="end">GND</text>'
    );
  });

  /* ============================================================
     16x2 I2C LCD: PCB, mounting holes, bezel, pixel cells,
     contrast pot, backpack IC and exact I2C header.
     ============================================================ */

  patch("lcd1602", function (c) {
    var st = c.state || {};
    var on = st.power !== false;
    var line1 = String(st.line1 || "").padEnd(16, " ").slice(0, 16);
    var line2 = String(st.line2 || "").padEnd(16, " ").slice(0, 16);
    var chars = "";
    [line1, line2].forEach(function (line, row) {
      for (var i = 0; i < 16; i++) {
        var x = 22 + i * 9.2;
        var y = 35 + row * 22;
        chars += '<rect x="' + (x - 3.7) + '" y="' + (y - 12) + '" width="7.8" height="15" rx=".8" fill="#0b4a23" opacity=".15"/>';
        if (line[i] !== " ") chars += '<text class="lcd-txt pv-lcd-char" x="' + x + '" y="' + y + '" text-anchor="middle">' + line[i] + '</text>';
      }
    });
    return (
      materialDefs("pv-lcd") +
      '<g filter="url(#pv-lcd-shadow)">' +
        '<rect x="0" y="0" width="190" height="96" rx="4" fill="#106541" stroke="#073f29" stroke-width="1.5"/>' +
        '<g>' + screw(10, 10) + screw(180, 10) + screw(10, 86) + screw(180, 86) + '</g>' +
        /* metal bezel */
        '<rect x="13" y="10" width="164" height="62" rx="3" fill="#9ba5ae" stroke="#616a74"/>' +
        '<rect x="17" y="14" width="156" height="54" rx="2" fill="#123c2b" stroke="#33463d"/>' +
        '<rect x="20" y="18" width="150" height="46" rx="1" fill="' + (on ? "#43bd68" : "#315b42") + '"/>' +
        '<path d="M21 19H169" stroke="#9ce8ae" opacity=".42"/>' +
        chars +
        /* I2C backpack detail */
        '<rect x="108" y="75" width="58" height="16" rx="2" fill="#164f9c" stroke="#0d3670"/>' +
        '<rect x="123" y="78" width="23" height="10" rx="1" fill="url(#pv-lcd-black)"/>' +
        '<text class="pcb-mini" x="134" y="82" text-anchor="middle">PCF8574</text>' +
        '<circle cx="112" cy="83" r="5" fill="#2864a5" stroke="#0e3769"/>' +
        '<path d="M109 83h6" stroke="#d6dbe1" stroke-width="1.3"/>' +
      '</g>' +
      /* exact I2C pins */
      '<rect x="12" y="94" width="87" height="11" rx="2" fill="#11171d"/>' +
      solderPad(22, 102, 3.5) + solderPad(44, 102, 3.5) + solderPad(66, 102, 3.5) + solderPad(88, 102, 3.5) +
      '<text class="cmp-lbl" x="22" y="114" text-anchor="middle">GND</text><text class="cmp-lbl" x="44" y="114" text-anchor="middle">VCC</text>' +
      '<text class="cmp-lbl" x="66" y="114" text-anchor="middle">SDA</text><text class="cmp-lbl" x="88" y="114" text-anchor="middle">SCL</text>' +
      '<text class="pcb-mini" x="134" y="91" text-anchor="middle">1602A · I²C</text>'
    );
  });

  /* ============================================================
     DC motor: steel can, stamped end cap, vents, shaft, brush
     terminals and visible rotating shaft marker.
     ============================================================ */

  patch("dc-motor", function (c) {
    var st = c.state || {};
    var running = !!st.on;
    return (
      materialDefs("pv-mtr") +
      '<g filter="url(#pv-mtr-shadow)">' +
        /* shaft and bearing */
        '<rect x="0" y="37" width="24" height="10" rx="3" fill="url(#pv-mtr-metal)" stroke="#616975"/>' +
        '<circle cx="25" cy="42" r="13" fill="#858e99" stroke="#58606a"/>' +
        '<circle cx="25" cy="42" r="6" fill="#545c66"/>' +
        /* stamped can */
        '<path d="M25 12H76q12 0 12 12v36q0 12-12 12H25Z" fill="url(#pv-mtr-metal)" stroke="#626b76" stroke-width="1.4"/>' +
        '<path d="M34 15h39q10 0 11 9" fill="none" stroke="#fff" stroke-width="2" opacity=".45"/>' +
        '<path d="M35 67h41" stroke="#5a626c" opacity=".45"/>' +
        /* ventilation slots */
        '<path d="M42 23v12M51 21v14M60 21v14M69 23v12" stroke="#59616b" stroke-width="2.5" stroke-linecap="round"/>' +
        '<path d="M42 49v12M51 49v14M60 49v14M69 49v12" stroke="#59616b" stroke-width="2.5" stroke-linecap="round"/>' +
        /* nylon rear cap and terminals */
        '<path d="M87 21h15q8 0 8 8v26q0 8-8 8H87Z" fill="#323944" stroke="#1b2027"/>' +
        '<rect x="99" y="25" width="8" height="12" rx="1" fill="#c2a54c"/>' +
        '<rect x="99" y="47" width="8" height="12" rx="1" fill="#c2a54c"/>' +
        '<line x1="107" y1="30" x2="112" y2="30" stroke="#d64848" stroke-width="3"/>' +
        '<line x1="107" y1="54" x2="112" y2="54" stroke="#343941" stroke-width="3"/>' +
      '</g>' +
      /* rotating marker on shaft */
      '<g class="pv-motor-shaft">' +
        (running ? '<animateTransform attributeName="transform" type="rotate" from="0 14 42" to="360 14 42" dur="' + (st.rpmDur || .8) + 's" repeatCount="indefinite"/>' : "") +
        '<path d="M14 37v10" stroke="#242a32" stroke-width="2"/>' +
      '</g>' +
      '<text class="cmp-mini" x="62" y="83" text-anchor="middle">130 DC · ' + (running ? (st.dir < 0 ? "CCW" : "CW") + " RUN" : "STOPPED") + '</text>' +
      '<text class="cmp-lbl" x="105" y="18" text-anchor="middle" fill="#d85b5b">+</text>'
    );
  });

  /* ============================================================
     TMP36 and LDR: recognizable TO-92 package and CdS cell.
     ============================================================ */

  patch("temp-sensor", function (c) {
    var t = (c.props && c.props.temp) != null ? c.props.temp : 24;
    return (
      materialDefs("pv-tmp") +
      '<path d="M18 46v28M42 48v26M66 46v28" stroke="url(#pv-tmp-metal)" stroke-width="2.5"/>' +
      '<g filter="url(#pv-tmp-shadow)">' +
        '<path d="M22 47V25Q22 7 42 7t20 18v22Z" fill="url(#pv-tmp-black)" stroke="#050607" stroke-width="1.2"/>' +
        '<rect x="21" y="42" width="42" height="8" rx="1.5" fill="#111419"/>' +
        '<path d="M28 18q5-7 12-7" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".16"/>' +
        '<text class="pcb-mini" x="42" y="29" text-anchor="middle" fill="#c7cdd5">TMP36</text>' +
        '<text class="pcb-mini" x="42" y="39" text-anchor="middle" fill="#7f8893">GT9Z</text>' +
      '</g>' +
      '<text class="cmp-mini" x="42" y="-3" text-anchor="middle">' + t + ' °C · ' + (500 + t * 10) + ' mV</text>' +
      /* 24 px between pins: these names are 16–22 px wide at 9 px */
      '<text class="cmp-lbl" x="18" y="87" text-anchor="middle">+Vs</text><text class="cmp-lbl" x="42" y="87" text-anchor="middle">Vout</text>' +
      '<text class="cmp-lbl" x="66" y="87" text-anchor="middle">GND</text>'
    );
  });

  patch("ldr", function (c) {
    var light = Math.max(0, Math.min(100, +(c.props && c.props.light) || 0));
    return (
      materialDefs("pv-ldr") +
      '<path d="M17 48v26M37 48v26" stroke="url(#pv-ldr-metal)" stroke-width="2.5"/>' +
      '<g filter="url(#pv-ldr-shadow)">' +
        '<circle cx="27" cy="28" r="23" fill="#d9c690" stroke="#8f7e51" stroke-width="1.5"/>' +
        '<circle cx="27" cy="28" r="19" fill="#e9dcae" stroke="#b8a477"/>' +
        /* cadmium-sulfide serpentine track */
        '<path d="M13 18h7v5H34v5H20v5h14v5h-7v7" fill="none" stroke="#755c2c" stroke-width="2.3" stroke-linejoin="round"/>' +
        '<path d="M14 13q7-8 15-7" fill="none" stroke="#fff" stroke-width="2" opacity=".42"/>' +
        '<circle cx="27" cy="28" r="19" fill="#ffd60a" opacity="' + (light / 300) + '"/>' +
      '</g>' +
      '<text class="cmp-mini" x="27" y="-3" text-anchor="middle">' + light + '% LIGHT</text>' +
      '<text class="cmp-mini" x="27" y="87" text-anchor="middle">' + Math.round(1 + Math.pow(1 - light / 100, 2) * 199) + ' kΩ</text>'
    );
  });

  /* ============================================================
     IR obstacle module: emitter/receiver pair, LM393, trimmer,
     indicator LEDs, SMD passives and labelled 3-pin header.
     ============================================================ */

  patch("ir-sensor", function (c) {
    var detected = !!((c.state && c.state.detect) || (c.props && c.props.detect));
    return (
      materialDefs("pv-ir") +
      '<g filter="url(#pv-ir-shadow)">' +
        '<rect x="0" y="0" width="96" height="51" rx="4" fill="#18538b" stroke="#0b365f" stroke-width="1.5"/>' +
        '<path d="M4 5H92" stroke="#4f8fc6" opacity=".6"/>' +
        /* dark receiver and clear emitter */
        '<path d="M10 31V20q0-10 10-10t10 10v11Z" fill="#131820" stroke="#050709"/>' +
        '<ellipse cx="17" cy="17" rx="3" ry="5" fill="#96343d" opacity=".5"/>' +
        '<path d="M35 31V20q0-10 10-10t10 10v11Z" fill="#e7e9ed" fill-opacity=".72" stroke="#939ba5"/>' +
        '<ellipse cx="42" cy="17" rx="3" ry="5" fill="#fff" opacity=".55"/>' +
        /* blue 3296 trimmer */
        '<rect x="62" y="7" width="25" height="23" rx="3" fill="#2465a8" stroke="#123d6a"/>' +
        '<circle cx="74.5" cy="18.5" r="7" fill="#d7dbe1" stroke="#777e87"/>' +
        '<path d="M70 18.5h9" stroke="#4f5761" stroke-width="1.5"/>' +
        /* comparator + indicator */
        '<rect x="59" y="34" width="19" height="12" rx="1.5" fill="url(#pv-ir-black)"/>' +
        '<text class="pcb-mini" x="68.5" y="43" text-anchor="middle">LM393</text>' +
        '<rect x="82" y="36" width="8" height="6" rx="1" fill="' + (detected ? "#40e58e" : "#263950") + '"/>' +
        smd(34, 37, 12, 5) + smd(17, 37, 10, 5) +
      '</g>' +
      '<rect x="17" y="48" width="62" height="10" rx="2" fill="#10171d"/>' +
      solderPad(26, 56, 3.4) + solderPad(48, 56, 3.4) + solderPad(70, 56, 3.4) +
      '<text class="cmp-lbl" x="26" y="69" text-anchor="middle">VCC</text><text class="cmp-lbl" x="48" y="69" text-anchor="middle">GND</text>' +
      '<text class="cmp-lbl" x="70" y="69" text-anchor="middle">OUT</text>' +
      '<text class="cmp-mini" x="48" y="-4" text-anchor="middle">' + (detected ? "OBJECT DETECTED · OUT LOW" : "CLEAR · OUT HIGH") + '</text>'
    );
  });

  /* ============================================================
     9V battery: PP3 proportions, folded steel snap terminals,
     crimped top, wrapped label and polarity.
     ============================================================ */

  patch("battery", function (c) {
    var volts = (c.props && c.props.volts) || "9";
    return (
      materialDefs("pv-bat") +
      '<g filter="url(#pv-bat-shadow)">' +
        '<path d="M8 14Q8 5 17 5h42q9 0 9 9v74q0 6-6 6H14q-6 0-6-6Z" fill="#20252c" stroke="#0c0f13" stroke-width="1.5"/>' +
        '<path d="M9 15h58" stroke="#555d67" stroke-width="2"/>' +
        '<path d="M11 20h54v43H11Z" fill="#d8464c"/>' +
        '<path d="M11 63h54v22H11Z" fill="#2b3139"/>' +
        '<path d="M15 24h46" stroke="#f67878" stroke-width="2" opacity=".7"/>' +
        '<text x="38" y="46" text-anchor="middle" font-family="var(--font-display)" font-size="21" font-weight="700" fill="#fff">' + volts + 'V</text>' +
        '<text class="pcb-mini" x="38" y="61" text-anchor="middle" fill="#fff">ALKALINE · PP3</text>' +
        '<text class="pcb-mini" x="38" y="77" text-anchor="middle" fill="#aeb6c1">6LR61</text>' +
        /* snap cap */
        '<rect x="10" y="0" width="56" height="13" rx="4" fill="url(#pv-bat-metal)" stroke="#68717c"/>' +
        '<circle cx="24" cy="4" r="8" fill="url(#pv-bat-metal)" stroke="#6d7580"/>' +
        '<circle cx="24" cy="4" r="3.5" fill="#747d88"/>' +
        '<circle cx="52" cy="4" r="6.5" fill="#717a85" stroke="#4e5660"/>' +
        '<circle cx="52" cy="4" r="3" fill="#c5cbd2"/>' +
      '</g>' +
      /* exact simulation pin lead-out */
      '<path d="M24 12v88M52 11v89" stroke="url(#pv-bat-metal)" stroke-width="2.2" opacity=".72"/>' +
      '<text class="cmp-lbl" x="24" y="112" text-anchor="middle" fill="#df5b5b">+</text>' +
      '<text class="cmp-lbl" x="52" y="112" text-anchor="middle">−</text>'
    );
  });

  /* ============================================================
     Regulated supply: physical dual binding posts, polarity,
     voltage display, power indicator and exact V+/GND sockets.
     ============================================================ */

  patch("power-rail", function (c) {
    var volts = (c.props && c.props.volts) || "5";
    return (
      materialDefs("pv-psu") +
      '<g filter="url(#pv-psu-shadow)">' +
        '<path d="M8 4H62q6 0 6 6v42q0 6-6 6H8q-6 0-6-6V10q0-6 6-6Z" fill="url(#pv-psu-black)" stroke="#080a0d" stroke-width="1.4"/>' +
        '<path d="M7 8h56" stroke="#59616c" stroke-width="1" opacity=".75"/>' +
        '<rect x="10" y="11" width="50" height="17" rx="2" fill="#08120e" stroke="#304139"/>' +
        '<text x="35" y="24" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="600" fill="#54e89b">' + volts + '.00 V</text>' +
        '<circle cx="8" cy="35" r="2.5" fill="#3dd68c"/>' +
        '<text class="pcb-mini" x="14" y="38" fill="#9aa4ae">REGULATED OUTPUT</text>' +
        /* red / black 4 mm binding posts */
        '<circle cx="18" cy="50" r="9" fill="#4d1518" stroke="#1b090a"/>' +
        '<circle cx="18" cy="50" r="6.2" fill="#cf3f46" stroke="#792329"/>' +
        '<circle cx="18" cy="50" r="2.4" fill="url(#pv-psu-metal)"/>' +
        '<circle cx="52" cy="50" r="9" fill="#080a0d" stroke="#000"/>' +
        '<circle cx="52" cy="50" r="6.2" fill="#292f37" stroke="#0e1115"/>' +
        '<circle cx="52" cy="50" r="2.4" fill="url(#pv-psu-metal)"/>' +
      '</g>' +
      '<path d="M18 56v6M52 56v6" stroke="url(#pv-psu-metal)" stroke-width="2.5"/>' +
      '<text class="cmp-lbl" x="18" y="73" text-anchor="middle" fill="#df5b5b">V+</text>' +
      '<text class="cmp-lbl" x="52" y="73" text-anchor="middle">GND</text>'
    );
  });

})();
