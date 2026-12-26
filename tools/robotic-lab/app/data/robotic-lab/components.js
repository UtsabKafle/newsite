/* ============================================================
   NEXORA · Data / Robotic Lab component library
   ------------------------------------------------------------
   Each definition owns FOUR things (see spec §16):
     visual  → svg(c)  realistic 2D vector artwork, local coords
     pins    → pin geometry that MATCHES the artwork exactly
     props   → editable properties that drive the simulation
     sim     → electrical role + behaviour hooks

   Pin types:  power | gnd | io | analog | passive | signal
   Adding hardware = adding one object here. No engine edits.
   ============================================================ */

(function () {
  "use strict";

  var L = {}; /* id -> definition */

  function def(d) { L[d.id] = d; return d; }

  /* Shared SVG snippets --------------------------------------- */
  var LEAD = 'stroke="#b9c0cc" stroke-width="2.4" stroke-linecap="round"';
  var LEAD_D = 'stroke="#8d94a3" stroke-width="2.4" stroke-linecap="round"';

  /* ============================================================
     BOARDS
     ============================================================ */

  /* ============================================================
     BOARDS
     ------------------------------------------------------------
     The Arduino UNO R3 lives in its own module (arduino-uno.js) so
     that its pin table, geometry, electrical model and artwork stay
     in one place. It is registered through the same public API as
     every part below — nothing here is special-cased for it.
     ============================================================ */

  /* ============================================================
     BREADBOARD — real internal connectivity
     ============================================================ */

  var BB_COLS = 30;          /* numbered positions 1 … 30 */
  var BB_RAIL_N = 25;        /* sockets in each of the four power rails */
  var BB_PITCH = 15.24;      /* 2.54 mm at 6 px/mm */
  var BB_W = 504;            /* 84 mm */
  var BB_H = 324;            /* 54 mm  →  504 / 324 = 1.556 : 1 */
  var BB_BOX_H = BB_H + 16;  /* the drawn body plus the moulded side edge */
  var BB_X0 = (BB_W - (BB_COLS - 1) * BB_PITCH) / 2;
  /* The rails share the terminal grid: a breadboard is one moulding stamped by
     one tool, so its rail holes line up with the column lines rather than
     sitting half a pitch between them. 25 holes on a 30-column grid leaves two
     spare columns on the left and three on the right — the most even split
     available without breaking the grid. */
  var BB_RAIL_X0 = BB_X0 + 2 * BB_PITCH;
  var BB_ROW_A = 78.18;      /* top of the upper terminal field */
  var BB_ROW_F = 184.86;     /* row A + 7.62 mm, the DIP channel */
  var BB_RAIL_TP = 24.84;
  var BB_RAIL_TN = BB_RAIL_TP + BB_PITCH;
  var BB_RAIL_BP = BB_H - BB_RAIL_TP - BB_PITCH;
  var BB_RAIL_BN = BB_H - BB_RAIL_TP;
  var ROWS_T = ["A", "B", "C", "D", "E"];
  var ROWS_B = ["F", "G", "H", "I", "J"];

  /* Where the power rails run, as a fraction of the body, for the painters. */
  var BB_GEOM = {
    W: BB_W, H: BB_H, PITCH: BB_PITCH,
    COL_X0: BB_X0, RAIL_X0: BB_RAIL_X0,
    ROW_A: BB_ROW_A, ROW_F: BB_ROW_F,
    RAIL_TP: BB_RAIL_TP, RAIL_TN: BB_RAIL_TN,
    RAIL_BP: BB_RAIL_BP, RAIL_BN: BB_RAIL_BN,
    /* the trough runs the full width, centred on the gap between E and F */
    CHANNEL_Y: (BB_ROW_A + 4 * BB_PITCH + BB_ROW_F) / 2
  };

  def({
    id: "breadboard",
    name: "Breadboard (400 point)",
    cat: "Breadboards",
    w: BB_W,
    h: BB_BOX_H,
    /* Geometry the painters read, so the artwork cannot drift from the model:
       the body is 504 × 324, the component box adds the moulded side edge. */
    geom: BB_GEOM,
    bodyH: BB_H,
    desc: "Standard half-size solderless breadboard: 30 numbered columns of five sockets either side of a DIP channel, plus four 25-socket power rails. 400 tie points in total.",
    info: {
      "Tie points": "400 — 300 terminal + 100 power",
      "Terminal strips": "60 independent 5-socket strips: A–E and F–J never join",
      "Centre channel": "7.62 mm wide, so a DIP IC straddles it",
      "Power rails": "Four 25-socket rails, each one continuous strip",
      "Pitch": "2.54 mm (0.1 in) throughout",
      "Isolation": "No rail touches another rail or any terminal strip"
    },
    props: [],
    sim: { role: "breadboard" },
    /* Every one of the 400 sockets is a real tie point the user can wire to.
       They carry `socket: 1` rather than `hidden: 1`.

       `hidden` was inherited from the original 24-column board, where 48
       unmarked nodes on a decorative grid were defensible. At 400 points it
       silently disabled the whole component: component-ui.js:
       `terminals()` filters `!p.hidden`, so the board rendered ZERO
       interactive nodes and nothing could be plugged into it.

       `socket` is the deliberate middle tier — a socket IS wireable (it gets
       a hit target, so a jumper can land on it) but it is NOT a labelled
       terminal: no aria-button, no tabindex, no 400-row inspector list, and
       no pin-name printing. The reference printing on the plastic (A–J, 1–30)
       already names every position, and a 2.54 mm grid has no room for 400
       text labels. Un-hiding them instead would have produced 800 SVG nodes,
       a 7.1 px hit radius that overlaps its neighbour, and a 400-row pin
       table — see docs/deployment/OPS_HANDOVER.md. */
    pins: (function () {
      var p = [];
      var c, r, x;
      /* 30 numbered columns × 10 lettered rows = 300 terminal sockets.

         ID vs LABEL — read this before comparing a pin id to a printed
         number. `id` is 0-BASED (`c`), because `strips()` below builds its
         groups from the same 0-based index and the two MUST agree. `label`
         and `address` are 1-BASED (`c + 1`), because the plastic prints its
         columns 1–30 and a user counting sockets must get "column 5" for the
         fifth one.

         So the pin with id `A4` is the one printed `A5`. That looks like an
         off-by-one and is not: change the ids and the strips stop matching
         (the group would say `["A4",…]` while the pins say `["A5",…]`, and
         every strip silently matches nothing). The two numbering schemes
         are deliberate and must stay in step.

         Nothing currently reads `.address`; it is kept as the display
         spelling of `label`. Sockets never print a label anyway —
         `component-ui.js:terminals()` blanks it for `socket` pins, and the
         A–J / 1–30 printing on the board is artwork, not pin text. */
      for (c = 0; c < BB_COLS; c++) {
        x = BB_X0 + c * BB_PITCH;
        for (r = 0; r < 5; r++) {
          p.push({ id: ROWS_T[r] + c, x: x, y: BB_ROW_A + r * BB_PITCH,
                   type: "passive", label: ROWS_T[r] + (c + 1),
                   socket: 1, address: ROWS_T[r] + (c + 1) });
        }
        for (r = 0; r < 5; r++) {
          p.push({ id: ROWS_B[r] + c, x: x, y: BB_ROW_F + r * BB_PITCH,
                   type: "passive", label: ROWS_B[r] + (c + 1),
                   socket: 1, address: ROWS_B[r] + (c + 1) });
        }
      }
      /* four power rails × 25 sockets = 100 */
      for (c = 0; c < BB_RAIL_N; c++) {
        x = BB_RAIL_X0 + c * BB_PITCH;
        p.push({ id: "TP" + c, x: x, y: BB_RAIL_TP, type: "power", label: "+", socket: 1, address: "+" });
        p.push({ id: "TN" + c, x: x, y: BB_RAIL_TN, type: "power", label: "−", socket: 1, address: "−" });
        p.push({ id: "BP" + c, x: x, y: BB_RAIL_BP, type: "power", label: "+", socket: 1, address: "+" });
        p.push({ id: "BN" + c, x: x, y: BB_RAIL_BN, type: "power", label: "−", socket: 1, address: "−" });
      }
      return p;
    })(),
    /* Internal electrical groups.
       Each numbered column is TWO five-socket strips, one either side of the
       DIP channel, so A–E and F–J never join. Adjacent columns never join.
       Each rail is ONE continuous 25-socket strip — a 400-point board has no
       centre break — and no rail touches another rail or a terminal strip. */
    strips: function () {
      var groups = [];
      var c, i;
      for (c = 0; c < BB_COLS; c++) {
        groups.push(ROWS_T.map(function (row) { return row + c; }));
        groups.push(ROWS_B.map(function (row) { return row + c; }));
      }
      ["TP", "TN", "BP", "BN"].forEach(function (name) {
        var rail = [];
        for (i = 0; i < BB_RAIL_N; i++) rail.push(name + i);
        groups.push(rail);
      });
      return groups;
    },
    /* Simple fallback painter. physical-visuals.js upgrades it to the full
       moulded-ABS artwork, but this one reads the same pin array, so it can
       never disagree about the counts. */
    svg: function () {
      var s =
        '<rect x="0" y="0" width="' + BB_W + '" height="' + BB_H + '" rx="6" fill="#efece4" stroke="#bdb8aa" stroke-width="1.6"/>' +
        '<line x1="10" y1="' + (BB_RAIL_TP - 9) + '" x2="' + (BB_W - 10) + '" y2="' + (BB_RAIL_TP - 9) + '" stroke="#d24b52" stroke-width="1.4"/>' +
        '<line x1="10" y1="' + (BB_RAIL_TN - 9) + '" x2="' + (BB_W - 10) + '" y2="' + (BB_RAIL_TN - 9) + '" stroke="#3b6fd4" stroke-width="1.4"/>' +
        '<line x1="10" y1="' + (BB_RAIL_BP - 9) + '" x2="' + (BB_W - 10) + '" y2="' + (BB_RAIL_BP - 9) + '" stroke="#d24b52" stroke-width="1.4"/>' +
        '<line x1="10" y1="' + (BB_RAIL_BN - 9) + '" x2="' + (BB_W - 10) + '" y2="' + (BB_RAIL_BN - 9) + '" stroke="#3b6fd4" stroke-width="1.4"/>' +
        '<rect x="0" y="' + (BB_GEOM.CHANNEL_Y - 22.86) + '" width="' + BB_W + '" height="45.72" fill="#e2ded4"/>';
      L.breadboard.pins.forEach(function (p) {
        s += '<rect x="' + (p.x - 3) + '" y="' + (p.y - 3) + '" width="6" height="6" fill="#33373d"/>';
      });
      return s;
    }
  });

  /* ============================================================
     BASIC COMPONENTS
     ============================================================ */

  var LED_COLORS = { Red: "#ff3b30", Green: "#39d353", Blue: "#3b82f6", Yellow: "#ffd60a", White: "#f4f6ff", Orange: "#ff9f0a" };

  def({
    id: "led",
    name: "LED",
    cat: "Basic",
    w: 64, h: 104,
    desc: "Light-emitting diode. Current flows anode → cathode only. Always pair with a resistor.",
    info: {
      "Polarity": "Long leg = anode (+), flat side = cathode (−)",
      "Forward voltage": "≈2.0 V (red) / 3.0 V (blue, white)",
      "Typical current": "10–20 mA",
      "Needs": "Current-limiting resistor (e.g. 220 Ω on 5 V)"
    },
    props: [
      { key: "color", label: "Color", type: "select", options: Object.keys(LED_COLORS), value: "Red" },
      { key: "vf", label: "Forward voltage", type: "number", value: 2, unit: "V", min: 1.6, max: 3.4, step: 0.1 }
    ],
    sim: { role: "led" },
    /* UI layer: concise terminal names, with the prose in the tooltip. */
    pins: [
      { id: "A", x: 22, y: 98, label: "A+", type: "passive", about: "Anode — the long leg" },
      { id: "K", x: 42, y: 90, label: "K−", type: "passive", about: "Cathode — the flat side" }
    ],
    meta: function (c) { return (c.state && c.state.on) ? "ON" : "OFF"; },
    svg: function (c) {
      var col = LED_COLORS[(c.props && c.props.color) || "Red"] || "#ff3b30";
      var on = c.state && c.state.on;
      var br = c.state && c.state.brightness != null ? c.state.brightness : 0;
      var glow = on
        ? '<circle cx="27" cy="30" r="30" fill="' + col + '" opacity="' + (0.16 + br * 0.4) + '"/>' +
          '<circle cx="27" cy="30" r="19" fill="' + col + '" opacity="' + (0.3 + br * 0.55) + '"/>'
        : "";
      return (
        glow +
        /* leads: the anode is visibly longer, and each endpoint matches its
           actual wireable pin rather than sharing a common baseline. */
        '<line x1="22" y1="58" x2="22" y2="98" ' + LEAD + "/>" +
        '<line x1="42" y1="58" x2="42" y2="90" ' + LEAD_D + "/>" +
        /* realistic dome, collar and cathode flat */
        '<path d="M14 58V31C14 18 22 10 32 10s18 8 18 21v27Z" fill="' + col + '" opacity="' + (on ? 0.95 : 0.62) + '" stroke="#00000055"/>' +
        '<rect x="11" y="54" width="42" height="9" rx="3" fill="' + col + '" opacity="' + (on ? 0.9 : 0.55) + '" stroke="#00000055"/>' +
        '<path d="M50 27V59" stroke="#00000066" stroke-width="3"/>' +
        '<ellipse cx="24" cy="24" rx="7" ry="11" fill="#ffffff" opacity=".38"/>'
      );
    }
  });

  def({
    id: "resistor",
    name: "Resistor",
    cat: "Basic",
    w: 96, h: 30,
    desc: "Limits current. Colour bands encode the resistance value.",
    info: {
      "Common values": "220 Ω (LEDs), 1 kΩ, 10 kΩ (pull-ups)",
      "Ohm's law": "I = V / R",
      "Polarity": "None — fits either way round"
    },
    props: [
      { key: "ohms", label: "Resistance", type: "select", unit: "Ω",
        options: ["100", "220", "330", "470", "1000", "4700", "10000", "100000"], value: "220" }
    ],
    sim: { role: "resistor" },
    /* A resistor has no polarity, so its terminals carry no text at all. */
    pins: [
      { id: "1", x: 4, y: 15, label: "", type: "passive",
        about: "Either way round — a resistor has no polarity" },
      { id: "2", x: 92, y: 15, label: "", type: "passive",
        about: "Either way round — a resistor has no polarity" }
    ],
    meta: function (c) {
      var v = Math.max(1, parseInt((c.props && c.props.ohms) || "220", 10));
      var shown = v >= 1000000 ? (v / 1000000) + " MΩ" : v >= 1000 ? (v / 1000) + " kΩ" : v + " Ω";
      return shown + " ±5%";
    },
    svg: function (c) {
      var v = parseInt((c.props && c.props.ohms) || "220", 10);
      var digits = String(v);
      var BAND = ["#141414", "#7b4a12", "#d5342b", "#e2761b", "#ffd60a", "#39d353", "#3b82f6", "#8b5cf6", "#9ca3af", "#f5f5f5"];
      var d1 = +digits[0];
      var d2 = digits.length > 1 ? +digits[1] : 0;
      var mult = Math.max(0, digits.length - 2);
      return (
        '<line x1="4" y1="15" x2="26" y2="15" ' + LEAD + "/>" +
        '<line x1="70" y1="15" x2="92" y2="15" ' + LEAD + "/>" +
        '<rect x="24" y="4" width="48" height="22" rx="9" fill="#d8c39a" stroke="#a8916a"/>' +
        '<rect x="31" y="4" width="5" height="22" fill="' + BAND[d1] + '"/>' +
        '<rect x="40" y="4" width="5" height="22" fill="' + BAND[d2] + '"/>' +
        '<rect x="49" y="4" width="5" height="22" fill="' + BAND[mult] + '"/>' +
        '<rect x="62" y="4" width="4" height="22" fill="#c9a227"/>' +
        '<text class="cmp-val" x="48" y="-4" text-anchor="middle">' + (v >= 1000 ? v / 1000 + "k" : v) + "Ω</text>"
      );
    }
  });

  def({
    id: "pushbutton",
    name: "Push Button",
    cat: "Basic",
    w: 76, h: 76,
    desc: "Momentary tactile switch. Closes the circuit only while held.",
    info: {
      "Type": "SPST momentary, 4 legs (2 pairs internally joined)",
      "Wiring": "Use with a pull-down or INPUT_PULLUP",
      "Reads": "digitalRead() → HIGH / LOW"
    },
    props: [{ key: "pressed", label: "Pressed", type: "bool", value: false }],
    sim: { role: "button" },
    /* Four physical legs, numbered in reading order. The electrical pairs
       (1a with 1b, 2a with 2b) are stated in the tooltip rather than drawn
       as lines across the switch. */
    pins: [
      { id: "1a", x: 12, y: 14, label: "1", type: "passive",
        about: "Terminal 1 — internally joined to 3" },
      { id: "2a", x: 64, y: 14, label: "2", type: "passive",
        about: "Terminal 2 — internally joined to 4" },
      { id: "1b", x: 12, y: 62, label: "3", type: "passive",
        about: "Terminal 3 — internally joined to 1" },
      { id: "2b", x: 64, y: 62, label: "4", type: "passive",
        about: "Terminal 4 — internally joined to 2" }
    ],
    meta: function (c) {
      return ((c.state && c.state.pressed) || (c.props && c.props.pressed))
        ? "PRESSED" : "MOMENTARY";
    },
    svg: function (c) {
      var down = c.state && c.state.pressed;
      return (
        '<line x1="12" y1="14" x2="12" y2="62" ' + LEAD_D + ' opacity=".55"/>' +
        '<line x1="64" y1="14" x2="64" y2="62" ' + LEAD_D + ' opacity=".55"/>' +
        '<rect x="18" y="18" width="40" height="40" rx="3" fill="#1f242c" stroke="#0d1116"/>' +
        '<rect x="22" y="22" width="32" height="32" rx="2" fill="#2b323c"/>' +
        '<circle cx="38" cy="38" r="' + (down ? 10 : 12) + '" fill="' + (down ? "#8f2f36" : "#c2454e") + '" stroke="#00000055"/>' +
        '<circle cx="34" cy="34" r="3.4" fill="#ffffff" opacity="' + (down ? 0.12 : 0.3) + '"/>' +
        (down ? '<circle cx="38" cy="38" r="17" fill="#2fd2f2" opacity=".18"/>' : "") +
        '<text class="cmp-mini" x="38" y="72" text-anchor="middle">' + (down ? "PRESSED" : "press") + "</text>"
      );
    }
  });

  def({
    id: "potentiometer",
    name: "Potentiometer",
    cat: "Basic",
    w: 84, h: 90,
    desc: "Variable resistor / voltage divider. The wiper output changes with knob position.",
    info: {
      "Pins": "1 = GND, 2 = wiper (signal), 3 = 5 V",
      "Reads": "analogRead() → 0–1023",
      "Common": "10 kΩ linear"
    },
    props: [
      { key: "ohms", label: "Resistance", type: "select", unit: "Ω", options: ["1000", "10000", "100000"], value: "10000" },
      { key: "position", label: "Knob position", type: "range", value: 50, unit: "%", min: 0, max: 100, step: 1 }
    ],
    sim: { role: "pot" },
    pins: [
      { id: "1", x: 16, y: 84, label: "1", type: "passive",
        about: "One end of the track" },
      { id: "W", x: 42, y: 84, label: "2/W", type: "passive",
        about: "Wiper — terminal 2" },
      { id: "3", x: 68, y: 84, label: "3", type: "passive",
        about: "Other end of the track" }
    ],
    meta: function (c) {
      var ohms = +(c.props && c.props.ohms) || 10000;
      var pos = Math.max(0, Math.min(100, +(c.props && c.props.position) || 0));
      return (ohms / 1000) + " kΩ · " + pos + "%";
    },
    svg: function (c) {
      var pos = (c.props && +c.props.position) || 0;
      var ang = -135 + (pos / 100) * 270;
      return (
        '<line x1="16" y1="64" x2="16" y2="84" ' + LEAD + '/><line x1="42" y1="64" x2="42" y2="84" ' + LEAD + "/>" +
        '<line x1="68" y1="64" x2="68" y2="84" ' + LEAD + "/>" +
        '<rect x="10" y="44" width="64" height="22" rx="3" fill="#2a4f8a" stroke="#1b345c"/>' +
        '<circle cx="42" cy="34" r="26" fill="#38404b" stroke="#20262e" stroke-width="2"/>' +
        '<circle cx="42" cy="34" r="19" fill="#4a5563"/>' +
        '<g transform="rotate(' + ang + ' 42 34)"><rect x="40" y="16" width="4" height="18" rx="2" fill="#f2f5fa"/></g>' +
        '<text class="cmp-mini" x="42" y="8" text-anchor="middle">' + pos + "%</text>" +
        '<text class="cmp-lbl" x="16" y="96">1</text><text class="cmp-lbl" x="40" y="96">W</text><text class="cmp-lbl" x="66" y="96">3</text>'
      );
    }
  });

  def({
    id: "buzzer",
    name: "Piezo Buzzer",
    cat: "Basic",
    w: 66, h: 78,
    desc: "Piezo element that sounds when driven — use tone() or a digital HIGH.",
    info: { "Pins": "+ (long leg) and −", "Drive": "tone(pin, frequency)", "Voltage": "3–5 V" },
    props: [],
    sim: { role: "buzzer" },
    pins: [
      { id: "+", x: 22, y: 74, label: "+", type: "passive",
        about: "Positive supply" },
      { id: "-", x: 44, y: 74, label: "−", type: "passive",
        about: "Negative supply" }
    ],
    meta: function (c) {
      var st = c.state || {};
      return st.on ? ((st.freq || 1000) + " Hz · ON") : "OFF";
    },
    svg: function (c) {
      var on = c.state && c.state.on;
      return (
        (on ? '<circle cx="33" cy="32" r="34" fill="#2fd2f2" opacity=".14"/><circle cx="33" cy="32" r="42" fill="#2fd2f2" opacity=".07"/>' : "") +
        '<line x1="22" y1="58" x2="22" y2="74" ' + LEAD + '/><line x1="44" y1="58" x2="44" y2="74" ' + LEAD_D + "/>" +
        '<circle cx="33" cy="32" r="26" fill="#16191f" stroke="#0a0c10" stroke-width="2"/>' +
        '<circle cx="33" cy="32" r="19" fill="#1e222a"/>' +
        '<circle cx="33" cy="32" r="4" fill="#0a0c10"/>' +
        '<text class="cmp-lbl" x="19" y="14">+</text>' +
        (on ? '<text class="cmp-mini" x="33" y="-2" text-anchor="middle">' + (c.state.freq || 0) + " Hz</text>" : "")
      );
    }
  });

  def({
    id: "rgb-led",
    name: "RGB LED",
    cat: "Basic",
    w: 62, h: 90,
    desc: "Three LEDs in one package (common cathode). PWM each channel to mix colours.",
    info: { "Pins": "R, common cathode, G, B", "Control": "analogWrite() 0–255 per channel", "Needs": "One resistor per colour" },
    props: [],
    /* The brief keeps raw RGB values out of the default tile. */
    meta: function (c) {
      var st = c.state || {};
      return ((st.r || 0) + (st.g || 0) + (st.b || 0)) > 12 ? "ON" : "OFF";
    },
    sim: { role: "rgb" },
    pins: [
      { id: "R", x: 12, y: 86, label: "R", type: "passive",
        about: "Red channel anode" },
      { id: "K", x: 26, y: 86, label: "K−", type: "passive",
        about: "Common cathode" },
      { id: "G", x: 40, y: 86, label: "G", type: "passive",
        about: "Green channel anode" },
      { id: "B", x: 54, y: 86, label: "B", type: "passive",
        about: "Blue channel anode" }
    ],
    svg: function (c) {
      var s = c.state || {};
      var col = "rgb(" + (s.r || 0) + "," + (s.g || 0) + "," + (s.b || 0) + ")";
      var lit = (s.r || 0) + (s.g || 0) + (s.b || 0) > 12;
      return (
        (lit ? '<circle cx="33" cy="32" r="32" fill="' + col + '" opacity=".3"/>' : "") +
        '<line x1="12" y1="52" x2="12" y2="86" ' + LEAD + '/><line x1="26" y1="46" x2="26" y2="86" ' + LEAD_D + "/>" +
        '<line x1="40" y1="52" x2="40" y2="86" ' + LEAD + '/><line x1="54" y1="52" x2="54" y2="86" ' + LEAD + "/>" +
        '<path d="M16 50 L16 28 A17 17 0 0 1 50 28 L50 50 Z" fill="' + (lit ? col : "#cfd6e4") + '" opacity="' + (lit ? 0.95 : 0.5) + '" stroke="#00000044"/>' +
        '<rect x="13" y="48" width="40" height="7" rx="2.5" fill="' + (lit ? col : "#cfd6e4") + '" opacity="' + (lit ? 0.9 : 0.45) + '" stroke="#00000044"/>' +
        '<ellipse cx="26" cy="24" rx="6" ry="9" fill="#fff" opacity=".35"/>' +
        '<text class="cmp-lbl" x="9" y="98">R</text><text class="cmp-lbl" x="23" y="98">−</text>' +
        '<text class="cmp-lbl" x="37" y="98">G</text><text class="cmp-lbl" x="51" y="98">B</text>'
      );
    }
  });

  /* ============================================================
     SENSORS
     ============================================================ */

  def({
    id: "ultrasonic",
    name: "Ultrasonic HC-SR04",
    cat: "Sensors",
    w: 132, h: 76,
    desc: "Measures distance by timing an ultrasonic echo (2–400 cm).",
    info: {
      "Pins": "VCC, TRIG, ECHO, GND",
      "Supply": "5 V only — needs ~15 mA, will not run on 3.3 V",
      "Reading": "pulseIn(echo, HIGH) → µs; cm = µs / 58",
      "Range": "2 cm – 4 m"
    },
    props: [{ key: "distance", label: "Object distance", type: "range", value: 25, unit: "cm", min: 2, max: 200, step: 1 }],
    sim: { role: "ultrasonic", supply: { vcc: "VCC", gnd: "GND", min: 4.5, max: 5.5 } },
    pins: [
      { id: "VCC", x: 30, y: 70, label: "VCC", type: "power" },
      { id: "TRIG", x: 54, y: 70, label: "TRIG", type: "signal" },
      { id: "ECHO", x: 78, y: 70, label: "ECHO", type: "signal" },
      { id: "GND", x: 102, y: 70, label: "GND", type: "gnd" }
    ],
    svg: function (c) {
      var d = (c.props && c.props.distance) || 25;
      var active = c.state && c.state.active;
      return (
        '<rect x="0" y="2" width="132" height="62" rx="5" fill="#1f4fa8" stroke="#143a7d" stroke-width="1.5"/>' +
        '<circle cx="34" cy="30" r="24" fill="#9aa4b2" stroke="#5d6673" stroke-width="2"/>' +
        '<circle cx="34" cy="30" r="18" fill="#71797f"/><circle cx="34" cy="30" r="9" fill="#4a5158"/>' +
        '<text class="cmp-mini" x="34" y="34" text-anchor="middle" fill="#e7ecf5">T</text>' +
        '<circle cx="98" cy="30" r="24" fill="#9aa4b2" stroke="#5d6673" stroke-width="2"/>' +
        '<circle cx="98" cy="30" r="18" fill="#71797f"/><circle cx="98" cy="30" r="9" fill="#4a5158"/>' +
        '<text class="cmp-mini" x="98" y="34" text-anchor="middle" fill="#e7ecf5">R</text>' +
        '<rect x="60" y="12" width="12" height="30" rx="2" fill="#12306a"/>' +
        '<text class="pcb-mini" x="66" y="58" text-anchor="middle">HC-SR04</text>' +
        (active ? '<path d="M34 8 q14 -8 28 0" stroke="#2fd2f2" stroke-width="2" fill="none" opacity=".8"/>' : "") +
        '<text class="cmp-mini" x="66" y="-4" text-anchor="middle">' + d + " cm</text>" +
        '<rect x="24" y="62" width="80" height="10" rx="2" fill="#0d1b26"/>' +
        '<text class="cmp-lbl" x="34" y="82" text-anchor="middle">V</text>' +
        '<text class="cmp-lbl" x="54" y="82" text-anchor="middle">T</text>' +
        '<text class="cmp-lbl" x="74" y="82" text-anchor="middle">E</text>' +
        '<text class="cmp-lbl" x="94" y="82" text-anchor="middle">G</text>'
      );
    }
  });

  def({
    id: "ldr",
    name: "LDR (Photoresistor)",
    cat: "Sensors",
    w: 54, h: 78,
    desc: "Resistance falls as light increases. Use in a divider with a fixed resistor.",
    info: { "Dark": "≈200 kΩ", "Bright": "≈1 kΩ", "Reading": "analogRead() via divider" },
    props: [{ key: "light", label: "Light level", type: "range", value: 60, unit: "%", min: 0, max: 100, step: 1 }],
    sim: { role: "ldr" },
    pins: [
      { id: "1", x: 17, y: 74, label: "A", type: "passive" },
      { id: "2", x: 37, y: 74, label: "B", type: "passive" }
    ],
    svg: function (c) {
      var l = (c.props && +c.props.light) || 0;
      return (
        '<line x1="17" y1="52" x2="17" y2="74" ' + LEAD + '/><line x1="37" y1="52" x2="37" y2="74" ' + LEAD + "/>" +
        '<circle cx="27" cy="30" r="22" fill="#e8dcc0" stroke="#a89a78" stroke-width="2"/>' +
        '<path d="M12 30 q5 -9 10 0 q5 9 10 0 q5 -9 10 0" stroke="#3b2f1c" stroke-width="2.6" fill="none"/>' +
        '<path d="M12 38 q5 -9 10 0 q5 9 10 0 q5 -9 10 0" stroke="#3b2f1c" stroke-width="2.6" fill="none"/>' +
        '<circle cx="27" cy="30" r="22" fill="#ffd60a" opacity="' + (l / 260) + '"/>' +
        '<text class="cmp-mini" x="27" y="-2" text-anchor="middle">' + l + "% light</text>"
      );
    }
  });

  def({
    id: "ir-sensor",
    name: "IR Obstacle Sensor",
    cat: "Sensors",
    w: 96, h: 62,
    desc: "Reflective infrared detector — outputs LOW when an object is close.",
    info: { "Pins": "VCC, GND, OUT", "Output": "Digital LOW on detection", "Range": "2–30 cm (adjustable)" },
    props: [{ key: "detect", label: "Object detected", type: "bool", value: false }],
    sim: {
      role: "ir",
      supply: { vcc: "VCC", gnd: "GND" },
      /* active-LOW: the comparator pulls OUT to 0 V on detection */
      outputs: [{ pin: "OUT", v: function (c) { return c.props && c.props.detect ? 0 : 5; } }]
    },
    pins: [
      { id: "VCC", x: 26, y: 56, label: "VCC", type: "power" },
      { id: "GND", x: 48, y: 56, label: "GND", type: "gnd" },
      { id: "OUT", x: 70, y: 56, label: "OUT", type: "signal" }
    ],
    svg: function (c) {
      var d = c.state && c.state.detect;
      return (
        '<rect x="0" y="0" width="96" height="50" rx="4" fill="#123f6d" stroke="#0b2b4c" stroke-width="1.5"/>' +
        '<circle cx="22" cy="22" r="11" fill="#1b1f26" stroke="#000"/><circle cx="22" cy="22" r="6" fill="#2b3138"/>' +
        '<circle cx="48" cy="22" r="11" fill="#e8e8ea" stroke="#a9adb5"/><circle cx="48" cy="22" r="6" fill="#cfd3da"/>' +
        '<rect x="66" y="12" width="18" height="20" rx="2" fill="#1b3f6b" stroke="#0d2947"/>' +
        '<circle cx="75" cy="22" r="5" fill="' + (d ? "#3dd68c" : "#2a3b52") + '"/>' +
        '<text class="pcb-mini" x="48" y="44" text-anchor="middle">IR MODULE</text>' +
        '<text class="cmp-lbl" x="26" y="68" text-anchor="middle">V</text>' +
        '<text class="cmp-lbl" x="48" y="68" text-anchor="middle">G</text>' +
        '<text class="cmp-lbl" x="70" y="68" text-anchor="middle">O</text>'
      );
    }
  });

  def({
    id: "temp-sensor",
    name: "Temperature (TMP36)",
    cat: "Sensors",
    w: 84, h: 88,
    desc: "Analog temperature sensor — 10 mV per °C, 500 mV offset.",
    info: { "Pins": "+Vs, Vout, GND", "Formula": "°C = (mV − 500) / 10", "Range": "−40 to 125 °C" },
    props: [{ key: "temp", label: "Temperature", type: "range", value: 24, unit: "°C", min: -10, max: 60, step: 1 }],
    sim: {
      role: "temp",
      supply: { vcc: "V", gnd: "G", min: 2.7, max: 5.5 },
      outputs: [{
        pin: "OUT",
        v: function (c) {
          var t = +((c.props && c.props.temp) != null ? c.props.temp : 24);
          /* TMP36: Vout = 500 mV + 10 mV/°C */
          return Math.max(0, Math.min(5.5, 0.5 + t * 0.01));
        }
      }]
    },
    pins: [
      { id: "V", x: 18, y: 74, label: "+Vs", type: "power" },
      { id: "OUT", x: 42, y: 74, label: "Vout", type: "signal" },
      { id: "G", x: 66, y: 74, label: "GND", type: "gnd" }
    ],
    svg: function (c) {
      var t = (c.props && c.props.temp) != null ? c.props.temp : 24;
      return (
        '<line x1="14" y1="52" x2="14" y2="74" ' + LEAD + '/><line x1="28" y1="52" x2="28" y2="74" ' + LEAD + "/>" +
        '<line x1="42" y1="52" x2="42" y2="74" ' + LEAD + "/>" +
        '<path d="M8 52 L8 26 A20 20 0 0 1 48 26 L48 52 Z" fill="#15181d" stroke="#000"/>' +
        '<rect x="6" y="46" width="44" height="8" rx="2" fill="#15181d"/>' +
        '<text class="cmp-mini" x="28" y="38" text-anchor="middle" fill="#c9ced6">TMP36</text>' +
        '<text class="cmp-mini" x="28" y="-2" text-anchor="middle">' + t + " °C</text>"
      );
    }
  });

  /* ============================================================
     MOTORS
     ============================================================ */

  def({
    id: "servo",
    name: "Servo (SG90)",
    cat: "Motors",
    w: 118, h: 108,
    desc: "Positional servo — commanded to an angle between 0° and 180°.",
    info: {
      "Wires": "Brown = GND, Red = 5 V, Orange = signal",
      "Control": "Servo.attach(pin); Servo.write(angle)",
      "Torque": "≈1.8 kg·cm at 4.8 V"
    },
    props: [{ key: "angle", label: "Angle", type: "range", value: 90, unit: "°", min: 0, max: 180, step: 1 }],
    sim: { role: "servo" },
    pins: [
      { id: "GND", x: 8, y: 88, label: "GND", type: "gnd" },
      { id: "VCC", x: 8, y: 74, label: "5V", type: "power" },
      { id: "SIG", x: 8, y: 60, label: "SIG", type: "signal" }
    ],
    svg: function (c) {
      var a = (c.state && c.state.angle != null) ? c.state.angle : ((c.props && +c.props.angle) || 90);
      return (
        '<line x1="8" y1="60" x2="30" y2="60" stroke="#e8963c" stroke-width="3"/>' +
        '<line x1="8" y1="74" x2="30" y2="74" stroke="#d3453f" stroke-width="3"/>' +
        '<line x1="8" y1="88" x2="30" y2="88" stroke="#6b4a2f" stroke-width="3"/>' +
        '<rect x="30" y="34" width="62" height="62" rx="4" fill="#1e6fd9" stroke="#14509e" stroke-width="2"/>' +
        '<rect x="30" y="46" width="62" height="8" fill="#1a5fba" opacity=".7"/>' +
        '<rect x="20" y="42" width="12" height="16" rx="2" fill="#1e6fd9" stroke="#14509e"/>' +
        '<rect x="90" y="42" width="12" height="16" rx="2" fill="#1e6fd9" stroke="#14509e"/>' +
        '<circle cx="61" cy="26" r="17" fill="#2b3138" stroke="#181c22" stroke-width="2"/>' +
        '<g transform="rotate(' + (a - 90) + ' 61 26)">' +
          '<rect x="57" y="-6" width="8" height="34" rx="3" fill="#e9eef7" stroke="#b6bfcd"/>' +
          '<circle cx="61" cy="-2" r="3" fill="#9aa4b2"/>' +
        "</g>" +
        '<circle cx="61" cy="26" r="6" fill="#4b5563"/>' +
        '<text class="cmp-mini" x="61" y="88" text-anchor="middle" fill="#dbe6f7">SG90</text>' +
        '<text class="cmp-mini" x="61" y="106" text-anchor="middle">' + Math.round(a) + "°</text>"
      );
    }
  });

  def({
    id: "dc-motor",
    name: "DC Motor",
    cat: "Motors",
    w: 112, h: 84,
    desc: "Brushed DC motor — spins when voltage is applied; reverse polarity reverses direction.",
    info: { "Voltage": "3–6 V (hobby)", "Driver": "Use a transistor or H-bridge, never drive from a pin", "Pins": "Two terminals, no polarity requirement" },
    props: [],
    sim: { role: "motor" },
    pins: [
      { id: "1", x: 100, y: 30, label: "T1", type: "passive" },
      { id: "2", x: 100, y: 54, label: "T2", type: "passive" }
    ],
    svg: function (c) {
      var on = c.state && c.state.on;
      var spin = on ? '<animateTransform attributeName="transform" type="rotate" from="0 40 42" to="360 40 42" dur="' + (c.state.rpmDur || 0.9) + 's" repeatCount="indefinite"/>' : "";
      return (
        '<rect x="14" y="12" width="66" height="60" rx="12" fill="#aeb6c2" stroke="#79818e" stroke-width="2"/>' +
        '<rect x="14" y="12" width="66" height="60" rx="12" fill="url(#mtrGrad)" opacity=".5"/>' +
        '<circle cx="40" cy="42" r="20" fill="#8d95a2" stroke="#6d757f"/>' +
        '<g>' + '<rect x="38" y="22" width="4" height="40" rx="2" fill="#cfd6e0"/>' + spin + "</g>" +
        '<rect x="0" y="36" width="16" height="12" rx="3" fill="#5f6773"/>' +
        '<rect x="80" y="22" width="22" height="40" rx="3" fill="#37404d" stroke="#242b34"/>' +
        '<line x1="94" y1="30" x2="100" y2="30" stroke="#d3453f" stroke-width="3"/>' +
        '<line x1="94" y1="54" x2="100" y2="54" stroke="#2b3138" stroke-width="3"/>' +
        '<text class="cmp-mini" x="47" y="82" text-anchor="middle">' + (on ? "RUNNING" : "stopped") + "</text>"
      );
    }
  });

  /* ============================================================
     DISPLAYS
     ============================================================ */

  def({
    id: "lcd1602",
    name: "LCD 16×2 (I²C)",
    cat: "Displays",
    w: 190, h: 108,
    desc: "Character LCD, 16 columns × 2 rows, driven over I²C.",
    info: { "Pins": "GND, VCC, SDA, SCL", "I²C address": "0x27 (typical)", "Library": "LiquidCrystal_I2C" },
    props: [],
    sim: { role: "lcd", supply: { vcc: "VCC", gnd: "GND" } },
    pins: [
      { id: "GND", x: 22, y: 102, label: "GND", type: "gnd" },
      { id: "VCC", x: 44, y: 102, label: "VCC", type: "power" },
      { id: "SDA", x: 66, y: 102, label: "SDA", type: "signal" },
      { id: "SCL", x: 88, y: 102, label: "SCL", type: "signal" }
    ],
    svg: function (c) {
      var s = c.state || {};
      var l1 = (s.line1 || "").slice(0, 16);
      var l2 = (s.line2 || "").slice(0, 16);
      var lit = s.power !== false;
      return (
        '<rect x="0" y="0" width="190" height="96" rx="4" fill="#12603f" stroke="#0b4a30" stroke-width="1.5"/>' +
        '<rect x="10" y="10" width="170" height="62" rx="3" fill="' + (lit ? "#1f8f4e" : "#20402f") + '" stroke="#0a3a26"/>' +
        '<rect x="16" y="16" width="158" height="50" rx="2" fill="' + (lit ? "#25b45f" : "#24473a") + '"/>' +
        '<text class="lcd-txt" x="22" y="36">' + (l1 || "") + "</text>" +
        '<text class="lcd-txt" x="22" y="58">' + (l2 || "") + "</text>" +
        '<rect x="12" y="78" width="98" height="12" rx="2" fill="#0d1b26"/>' +
        '<text class="pcb-mini" x="150" y="88">1602 I2C</text>' +
        '<text class="cmp-lbl" x="22" y="112" text-anchor="middle">G</text>' +
        '<text class="cmp-lbl" x="44" y="112" text-anchor="middle">V</text>' +
        '<text class="cmp-lbl" x="66" y="112" text-anchor="middle">SDA</text>' +
        '<text class="cmp-lbl" x="88" y="112" text-anchor="middle">SCL</text>'
      );
    }
  });

  /* ============================================================
     POWER
     ============================================================ */

  def({
    id: "battery",
    name: "9V Battery",
    cat: "Power",
    w: 76, h: 108,
    desc: "Portable DC supply. Positive and negative terminals.",
    info: { "Voltage": "9 V", "Use": "Power the Arduino VIN or a motor rail", "Note": "Never reverse the polarity" },
    props: [{ key: "volts", label: "Voltage", type: "select", unit: "V", options: ["3.3", "5", "9", "12"], value: "9" }],
    sim: { role: "battery" },
    pins: [
      { id: "+", x: 24, y: 100, label: "+", type: "power" },
      { id: "-", x: 52, y: 100, label: "−", type: "gnd" }
    ],
    svg: function (c) {
      var v = (c.props && c.props.volts) || "9";
      return (
        '<rect x="6" y="4" width="64" height="86" rx="6" fill="#22262d" stroke="#12151a" stroke-width="2"/>' +
        '<rect x="10" y="10" width="56" height="42" rx="3" fill="#d24b52"/>' +
        '<text class="cmp-mini" x="38" y="36" text-anchor="middle" fill="#fff" style="font-size:15px">' + v + "V</text>" +
        '<rect x="10" y="56" width="56" height="28" rx="3" fill="#2f353e"/>' +
        '<text class="pcb-mini" x="38" y="74" text-anchor="middle">BATTERY</text>' +
        '<circle cx="24" cy="94" r="7" fill="#c9ccd1" stroke="#8a8f98"/>' +
        '<circle cx="52" cy="94" r="7" fill="#8a8f98" stroke="#666b73"/>' +
        '<text class="cmp-lbl" x="24" y="8" text-anchor="middle">+</text>'
      );
    }
  });

  def({
    id: "power-rail",
    name: "Power / Ground",
    cat: "Power",
    w: 70, h: 72,
    desc: "Fixed supply node — provides 5 V and a common ground reference.",
    info: { "5V": "Regulated supply", "GND": "0 V reference — every circuit needs a common ground" },
    props: [{ key: "volts", label: "Rail voltage", type: "select", unit: "V", options: ["3.3", "5"], value: "5" }],
    sim: { role: "supply" },
    pins: [
      { id: "V", x: 18, y: 62, label: "V+", type: "power" },
      { id: "G", x: 52, y: 62, label: "GND", type: "gnd" }
    ],
    svg: function (c) {
      var v = (c.props && c.props.volts) || "5";
      return (
        '<rect x="2" y="4" width="66" height="46" rx="6" fill="#1a1f27" stroke="#0d1116" stroke-width="1.5"/>' +
        '<line x1="18" y1="50" x2="18" y2="62" stroke="#d3453f" stroke-width="3"/>' +
        '<line x1="52" y1="50" x2="52" y2="62" stroke="#2b3138" stroke-width="3"/>' +
        '<text class="cmp-mini" x="18" y="24" text-anchor="middle" fill="#ff7b7b">' + v + "V</text>" +
        '<line x1="44" y1="20" x2="60" y2="20" stroke="#9aa4b2" stroke-width="2.4"/>' +
        '<line x1="47" y1="25" x2="57" y2="25" stroke="#9aa4b2" stroke-width="2.4"/>' +
        '<line x1="50" y1="30" x2="54" y2="30" stroke="#9aa4b2" stroke-width="2.4"/>' +
        '<text class="pcb-mini" x="35" y="44" text-anchor="middle">SUPPLY</text>'
      );
    }
  });

  /* ============================================================
     MOTOR DRIVERS + REFERENCES
     ============================================================ */

  def({
    id: "l298n",
    name: "L298N Dual H-Bridge",
    cat: "Drivers",
    w: 220, h: 156,
    desc: "Dual full-bridge motor-driver module for two brushed DC motors or one bipolar stepper motor.",
    info: {
      "Motor supply": "Use the motor rail appropriate for the connected motor; the L298 IC itself supports up to 46 V",
      "Logic supply": "5 V nominal logic supply",
      "Channels": "Two independently enabled full bridges",
      "Logic": "TTL-compatible IN1–IN4 with ENA / ENB",
      "Educational model": "Includes an approximate 1.8 V bridge drop under load"
    },
    props: [
      { key: "enaJumper", label: "ENA jumper installed", type: "bool", value: true },
      { key: "enbJumper", label: "ENB jumper installed", type: "bool", value: true }
    ],
    sim: { role: "motor-driver" },
    pins: [
      { id: "ENA", x: 24, y: 146, label: "ENA", type: "signal" },
      { id: "IN1", x: 50, y: 146, label: "IN1", type: "signal" },
      { id: "IN2", x: 76, y: 146, label: "IN2", type: "signal" },
      { id: "IN3", x: 144, y: 146, label: "IN3", type: "signal" },
      { id: "IN4", x: 170, y: 146, label: "IN4", type: "signal" },
      { id: "ENB", x: 196, y: 146, label: "ENB", type: "signal" },
      { id: "OUT1", x: 8, y: 42, label: "OUT1", type: "power" },
      { id: "OUT2", x: 8, y: 70, label: "OUT2", type: "power" },
      { id: "OUT3", x: 212, y: 42, label: "OUT3", type: "power" },
      { id: "OUT4", x: 212, y: 70, label: "OUT4", type: "power" },
      { id: "VMOT", x: 88, y: 8, label: "VS", type: "power" },
      { id: "GND", x: 110, y: 8, label: "GND", type: "gnd" },
      { id: "VCC5", x: 132, y: 8, label: "5V", type: "power" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var a = st.channelA || "STOP";
      var b = st.channelB || "STOP";
      var ja = !c.props || c.props.enaJumper !== false;
      var jb = !c.props || c.props.enbJumper !== false;
      function term(x, y, labels) {
        var out = '<rect x="' + x + '" y="' + y + '" width="40" height="48" rx="4" fill="#2c9a55" stroke="#176838" stroke-width="1.5"/>';
        for (var i = 0; i < labels.length; i++) {
          var yy = y + 13 + i * 21;
          out += '<circle cx="' + (x + 12) + '" cy="' + yy + '" r="7" fill="#cad0d8" stroke="#656d78"/>' +
            '<path d="M' + (x + 8) + ' ' + yy + 'h8" stroke="#666e78" stroke-width="1.2"/>' +
            '<text class="pcb-mini" x="' + (x + 23) + '" y="' + (yy + 3) + '" fill="#eef7f2">' + labels[i] + '</text>';
        }
        return out;
      }
      return (
        '<defs><linearGradient id="l298-heat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#727b87"/><stop offset=".5" stop-color="#313840"/><stop offset="1" stop-color="#11151a"/></linearGradient></defs>' +
        '<rect x="6" y="6" width="208" height="140" rx="8" fill="#b5272d" stroke="#7d151a" stroke-width="2"/>' +
        '<rect x="10" y="10" width="200" height="132" rx="6" fill="none" stroke="#d4494f" opacity=".55"/>' +
        '<circle cx="18" cy="18" r="5" fill="#731116" stroke="#d7b957"/><circle cx="202" cy="18" r="5" fill="#731116" stroke="#d7b957"/>' +
        '<circle cx="18" cy="132" r="5" fill="#731116" stroke="#d7b957"/><circle cx="202" cy="132" r="5" fill="#731116" stroke="#d7b957"/>' +
        term(14,31,["OUT1","OUT2"]) + term(166,31,["OUT3","OUT4"]) +
        '<g><rect x="74" y="38" width="72" height="68" rx="3" fill="url(#l298-heat)" stroke="#171b20"/>' +
          '<path d="M81 42v60M89 42v60M97 42v60M105 42v60M113 42v60M121 42v60M129 42v60M137 42v60" stroke="#8c949e" stroke-width="3" opacity=".62"/>' +
          '<rect x="90" y="70" width="40" height="26" rx="2" fill="#161a20" stroke="#050709"/>' +
          '<text class="pcb-mini" x="110" y="82" text-anchor="middle" fill="#e7eaee">L298N</text><text class="pcb-mini" x="110" y="91" text-anchor="middle" fill="#9fa8b2">DUAL H-BRIDGE</text></g>' +
        '<rect x="79" y="8" width="62" height="20" rx="3" fill="#2b9b56" stroke="#176838"/>' +
        '<circle cx="88" cy="18" r="5" fill="#cbd2da"/><circle cx="110" cy="18" r="5" fill="#cbd2da"/><circle cx="132" cy="18" r="5" fill="#cbd2da"/>' +
        '<text class="pcb-mini" x="88" y="35" text-anchor="middle" fill="#fff">VS</text><text class="pcb-mini" x="110" y="35" text-anchor="middle" fill="#fff">GND</text><text class="pcb-mini" x="132" y="35" text-anchor="middle" fill="#fff">5V</text>' +
        '<rect x="16" y="119" width="188" height="25" rx="3" fill="#15191e" stroke="#090b0e"/>' +
        [24,50,76,144,170,196].map(function (x) { return '<circle cx="' + x + '" cy="146" r="4" fill="#d0aa42" stroke="#705718"/>'; }).join("") +
        '<text class="pcb-mini" x="24" y="117" text-anchor="middle" fill="#f2f4f7">ENA</text><text class="pcb-mini" x="50" y="117" text-anchor="middle" fill="#f2f4f7">IN1</text><text class="pcb-mini" x="76" y="117" text-anchor="middle" fill="#f2f4f7">IN2</text>' +
        '<text class="pcb-mini" x="144" y="117" text-anchor="middle" fill="#f2f4f7">IN3</text><text class="pcb-mini" x="170" y="117" text-anchor="middle" fill="#f2f4f7">IN4</text><text class="pcb-mini" x="196" y="117" text-anchor="middle" fill="#f2f4f7">ENB</text>' +
        '<rect x="18" y="104" width="16" height="9" rx="1" fill="' + (ja ? '#e0c54a' : '#292f36') + '" stroke="#111"/><rect x="186" y="104" width="16" height="9" rx="1" fill="' + (jb ? '#e0c54a' : '#292f36') + '" stroke="#111"/>' +
        '<text class="cmp-mini" x="51" y="101" text-anchor="middle">A ' + a + '</text><text class="cmp-mini" x="169" y="101" text-anchor="middle">B ' + b + '</text>'
      );
    }
  });

  def({
    id: "ground",
    name: "Ground Reference",
    cat: "Power",
    w: 58, h: 72,
    desc: "Explicit 0 V reference node for educational schematics and test circuits.",
    info: {
      "Potential": "0 V reference",
      "Purpose": "Provides a common return/reference node",
      "Rule": "All powered modules that exchange signals need a common ground"
    },
    props: [],
    sim: { role: "ground" },
    pins: [{ id: "GND", x: 29, y: 8, label: "GND", type: "gnd" }],
    svg: function () {
      return '<path d="M29 8v24" stroke="#b8c0cb" stroke-width="2.6"/>' +
        '<path d="M10 32h38M16 42h26M22 52h14" stroke="#9ca5b1" stroke-width="3" stroke-linecap="round"/>' +
        '<text class="cmp-mini" x="29" y="69" text-anchor="middle">0 V · GND</text>';
    }
  });

  /* ---------- Public API ---------- */

  var CATS = ["Boards", "Breadboards", "Basic", "Sensors", "Motors", "Drivers", "Displays", "Power"];

  var META = {
    "arduino-uno": {
      displayName: "Arduino Uno R3", manufacturer: "Arduino", model: "Uno R3", type: "Microcontroller board", subcategory: "Arduino",
      aliases: ["uno", "atmega328p", "arduino r3"], tags: ["microcontroller", "avr", "gpio", "pwm", "i2c", "spi", "uart"],
      dimensionsPhysical: { width: 68.6, height: 53.4, unit: "mm" },
      documentation: "https://docs.arduino.cc/hardware/uno-rev3/",
      datasheet: "https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf"
    },
    breadboard: { displayName: "Half-size Breadboard", model: "Solderless breadboard", type: "Prototyping board", subcategory: "Breadboards", aliases: ["bread board", "prototype board"], tags: ["prototyping", "solderless", "rails", "tie points"] },
    led: { type: "Light-emitting diode", subcategory: "LEDs", aliases: ["red led", "green led", "blue led", "diode light"], tags: ["light", "indicator", "anode", "cathode", "pwm"] },
    resistor: { type: "Passive component", subcategory: "Resistors", aliases: ["220 ohm", "1k resistor", "10k resistor"], tags: ["resistance", "current limiting", "ohm"] },
    pushbutton: { displayName: "Push Button", type: "Momentary switch", subcategory: "Buttons", aliases: ["push button", "tact switch", "switch"], tags: ["input", "momentary", "digital"] },
    potentiometer: { type: "Variable resistor", subcategory: "Resistors", aliases: ["pot", "variable resistor", "rotary potentiometer"], tags: ["analog", "divider", "knob"] },
    buzzer: { type: "Buzzer", subcategory: "Sound", aliases: ["piezo", "active buzzer", "passive buzzer"], tags: ["tone", "sound", "frequency"] },
    "rgb-led": { displayName: "RGB LED", type: "RGB light-emitting diode", subcategory: "LEDs", aliases: ["rgb", "multicolor led"], tags: ["red", "green", "blue", "pwm"] },
    ultrasonic: { displayName: "HC-SR04 Ultrasonic Sensor", manufacturer: "Generic", model: "HC-SR04", type: "Distance sensor", subcategory: "Distance", aliases: ["hc-sr04", "ultrasonic", "sonar"], tags: ["distance", "trig", "echo", "sensor"] },
    ldr: { displayName: "LDR Photoresistor", type: "Light sensor", subcategory: "Light", aliases: ["photoresistor", "light dependent resistor"], tags: ["analog", "light", "sensor"] },
    "ir-sensor": { type: "IR obstacle sensor", subcategory: "Distance", aliases: ["infrared sensor", "obstacle sensor"], tags: ["digital", "proximity"] },
    "temp-sensor": { displayName: "TMP36 Temperature Sensor", manufacturer: "Analog Devices", model: "TMP36", type: "Analog temperature sensor", subcategory: "Temperature", aliases: ["tmp36", "temperature"], tags: ["analog", "sensor", "temperature"] },
    servo: { displayName: "SG90 Micro Servo", model: "SG90", type: "Positional servo", subcategory: "Servo Motors", aliases: ["sg90", "micro servo", "servo motor"], tags: ["pwm", "angle", "actuator", "0-180"] },
    "dc-motor": { displayName: "Brushed DC Motor", type: "DC motor", subcategory: "DC Motors", aliases: ["motor", "brushed motor"], tags: ["speed", "direction", "actuator"] },
    lcd1602: { displayName: "16×2 I²C LCD", model: "1602 + I2C backpack", type: "Character display", subcategory: "LCD", aliases: ["lcd", "16x2", "1602", "i2c lcd"], tags: ["display", "i2c", "text"] },
    battery: { displayName: "9V Battery", model: "PP3 / 6LR61", type: "DC source", subcategory: "Batteries", aliases: ["battery", "9 volt"], tags: ["power", "supply"] },
    "power-rail": { displayName: "Bench Power Supply", type: "Regulated DC source", subcategory: "Power supplies", aliases: ["power supply", "5v supply", "3.3v supply"], tags: ["power", "ground", "regulated"] },
    l298n: {
      displayName: "L298N Dual H-Bridge Module", manufacturer: "STMicroelectronics (L298 IC)", model: "L298N", type: "Dual H-bridge motor driver", subcategory: "Motor Drivers",
      aliases: ["l298", "l298n module", "h bridge", "motor driver"], tags: ["dc motor", "stepper", "ena", "enb", "in1", "in2", "in3", "in4"],
      documentation: "https://www.st.com/en/motor-drivers/l298.html", datasheet: "https://www.st.com/resource/en/datasheet/l298.pdf"
    },
    ground: { displayName: "Ground (0 V)", type: "Electrical reference", subcategory: "Power", aliases: ["gnd", "0v", "common ground"], tags: ["ground", "return", "reference"] },
    dht11: { manufacturer: "Generic", model: "DHT11", type: "Temperature and humidity sensor", subcategory: "Environmental", aliases: ["dht 11", "humidity sensor"], tags: ["temperature", "humidity", "digital"] },
    "pir-hcsr501": { model: "HC-SR501", type: "PIR motion sensor", subcategory: "Motion", aliases: ["pir", "hc-sr501", "motion sensor"], tags: ["motion", "infrared", "digital"] },
    "joystick-ky023": { model: "KY-023", type: "Analog joystick", subcategory: "Input", aliases: ["joystick", "thumbstick"], tags: ["analog", "x", "y", "switch"] },
    "soil-moisture": { type: "Soil moisture sensor", subcategory: "Environmental", aliases: ["moisture sensor"], tags: ["soil", "water", "analog"] },
    "sound-ky038": { model: "KY-038", type: "Sound sensor", subcategory: "Sound", aliases: ["microphone sensor", "sound module"], tags: ["microphone", "audio", "analog", "digital"] },
    "relay-1ch": { type: "1-channel relay module", subcategory: "Relays", aliases: ["relay", "one channel relay"], tags: ["switch", "com", "no", "nc"] },
    "stepper-28byj48": { model: "28BYJ-48", type: "Stepper motor", subcategory: "Stepper Motors", aliases: ["28byj48", "stepper"], tags: ["motor", "steps", "position"] },
    tm1637: { model: "TM1637", type: "4-digit 7-segment display", subcategory: "Displays", aliases: ["7 segment", "four digit"], tags: ["display", "clock", "dio"] },
    "oled-ssd1306": { model: "SSD1306", type: "OLED display", subcategory: "Displays", aliases: ["oled", "ssd1306"], tags: ["display", "i2c"] },
    "keypad-4x4": { type: "4×4 matrix keypad", subcategory: "Input", aliases: ["keypad", "matrix keypad"], tags: ["rows", "columns", "input"] },
    "rotary-encoder": { model: "KY-040", type: "Rotary encoder", subcategory: "Input", aliases: ["encoder", "ky-040"], tags: ["rotation", "clk", "dt", "switch"] },
    "diode-1n4007": { model: "1N4007", type: "Rectifier diode", subcategory: "Diodes", aliases: ["1n4007", "rectifier"], tags: ["diode", "anode", "cathode"] },
    "electrolytic-cap": { type: "Electrolytic capacitor", subcategory: "Capacitors", aliases: ["capacitor", "electrolytic"], tags: ["capacitance", "polarized", "filter"] }
  };

  function slug(v) { return String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }

  function normalize(d) {
    if (!d || d.__normalized) return d;
    var m = META[d.id] || {};
    Object.keys(m).forEach(function (k) {
      if (d[k] === undefined) d[k] = m[k];
    });
    d.displayName = d.displayName || d.name;
    d.category = d.category || slug(d.cat);
    d.subcategory = d.subcategory || d.cat;
    d.manufacturer = d.manufacturer || "Generic / educational module";
    d.model = d.model || d.displayName;
    d.type = d.type || (d.sim && d.sim.role ? d.sim.role.replace(/-/g, " ") : "electronic component");
    d.aliases = Array.isArray(d.aliases) ? d.aliases : [];
    d.tags = Array.isArray(d.tags) ? d.tags : [];
    d.dimensions = d.dimensions || { width: d.w, height: d.h, unit: "sim-px" };
    d.image = d.image || null;
    d["2dAsset"] = d["2dAsset"] || "inline-svg:" + d.id;
    d.electricalModel = d.electricalModel || (d.sim && d.sim.role) || "passive";
    d.simulationModel = d.simulationModel || (d.sim && d.sim.role) || "passive";
    /* One truthful contract shared by the component library, AI planner,
       and future breadboard/PCB exporters. A rendered definition is not
       automatically a fully executable device model. */
    d.simulationSupport = d.simulationSupport || {
      level: d.sim ? "modeled" : "visual-only",
      role: (d.sim && d.sim.role) || null,
      hasPins: (d.pins || []).length > 0,
      requiresPower: !!(d.sim && d.sim.supply),
      runtimeAware: !!(d.sim && (d.sim.outputs || d.sim.mcu || d.sim.uart || d.sim.role))
    };
    d.documentation = d.documentation || null;
    d.datasheet = d.datasheet || null;
    d.exampleCircuits = d.exampleCircuits || [];
    d.exampleCode = d.exampleCode || [];
    d.educational = d.educational || {
      what: d.desc,
      does: d.desc,
      works: (d.info && (d.info["Control"] || d.info["Protocol"] || d.info["Use"])) || "Inspect the pinout and live values to see how this component participates in the circuit.",
      connect: "Connect only the labeled pins shown in the pinout. Power pins require the specified supply and every powered module needs a common ground."
    };
    (d.pins || []).forEach(function (pin) {
      pin.name = pin.name || pin.label || pin.id;
      pin.signalType = pin.signalType || pin.type || "passive";
    });
    d.__normalized = true;
    return d;
  }

  function searchText(d) {
    var parts = [d.id, d.name, d.displayName, d.cat, d.category, d.subcategory, d.manufacturer, d.model, d.type, d.desc]
      .concat(d.aliases || [], d.tags || [], (d.pins || []).map(function (p) { return p.id + " " + (p.label || "") + " " + (p.type || ""); }));
    return parts.join(" ").toLowerCase();
  }

  Object.keys(L).forEach(function (k) { normalize(L[k]); });

  window.NXData = window.NXData || {};
  window.NXData.rlComponents = {
    all: L,
    cats: CATS,
    register: function (d) {
      if (!d || !d.id) throw new Error("Component definition requires an id");
      if (L[d.id]) return L[d.id];
      normalize(d);
      L[d.id] = d;
      if (CATS.indexOf(d.cat) === -1) CATS.push(d.cat);
      return d;
    },
    get: function (id) { return normalize(L[id]); },
    simulationSupport: function (id) {
      var d = normalize(L[id]);
      return d ? Object.assign({}, d.simulationSupport) : null;
    },
    list: function () {
      return Object.keys(L).map(function (k) { return normalize(L[k]); });
    },
    search: function (query) {
      var q = String(query || "").trim().toLowerCase();
      var out = this.list();
      if (!q) return out;
      var tokens = q.split(/\s+/).filter(Boolean);
      return out.filter(function (d) {
        var hay = searchText(d);
        return tokens.every(function (token) { return hay.indexOf(token) !== -1; });
      });
    },
    /* Default props for a fresh instance */
    defaults: function (id) {
      var d = normalize(L[id]), o = {};
      if (!d) return o;
      (d.props || []).forEach(function (p) { o[p.key] = p.value; });
      return o;
    }
  };
})();
