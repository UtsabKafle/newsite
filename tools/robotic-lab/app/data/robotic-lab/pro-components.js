/* ============================================================
   NEXORA · Robotic Lab / Professional component library
   ------------------------------------------------------------
   The hardware students actually find in a robotics kit: extra
   boards, discrete parts, environmental and motion sensors,
   displays, motor drivers and power modules.

   Each definition owns FOUR things, exactly like components.js:
     svg(c)   realistic 2D vector artwork in local coordinates
     pins     geometry that matches the artwork and the real part
     props    editable properties that drive the simulation
     sim      electrical role, described declaratively wherever
              possible so the engine needs no new code

   Declarative hooks understood by the engine:
     sim.resistance(c) -> ohms      two-terminal element
     sim.diode / sim.diodes         directional element(s)
     sim.source + sim.ground        fixed voltage source
     sim.supply + sim.outputs       powered module that drives pins
     sim.switch                     voltage-controlled contact
     sim.fuse                       self-blowing overcurrent part
     sim.mcu                        pin naming, logic level, ADC
     sim.driverPins                 H-bridge pin mapping
   ============================================================ */

(function () {
  "use strict";

  var lib = window.NXData && window.NXData.rlComponents;
  if (!lib) return;

  function add(d) {
    if (!d || !d.id || lib.get(d.id)) return;
    lib.register(d);
  }

  /* ---------- shared artwork helpers -------------------------- */

  function defs(p) {
    return '<defs>' +
      '<linearGradient id="' + p + '-metal" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#f5f7f9"/><stop offset=".22" stop-color="#a2abb6"/>' +
        '<stop offset=".52" stop-color="#dde2e7"/><stop offset=".8" stop-color="#77818d"/>' +
        '<stop offset="1" stop-color="#c6ccd3"/></linearGradient>' +
      '<linearGradient id="' + p + '-black" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#3a404a"/><stop offset=".5" stop-color="#191d23"/>' +
        '<stop offset="1" stop-color="#080a0d"/></linearGradient>' +
      '<linearGradient id="' + p + '-glass" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#ffffff" stop-opacity=".72"/>' +
        '<stop offset=".45" stop-color="#ffffff" stop-opacity=".06"/>' +
        '<stop offset="1" stop-color="#000000" stop-opacity=".22"/></linearGradient>' +
      '<filter id="' + p + '-sh" x="-25%" y="-25%" width="160%" height="180%">' +
        '<feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#000" flood-opacity=".34"/>' +
      '</filter>' +
    '</defs>';
  }

  function hole(x, y, r) {
    r = r || 4.4;
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#d9b24d" stroke="#6d571a" stroke-width=".8"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.5) + '" fill="#0d151c"/>';
  }

  function pad(x, y, r) {
    r = r || 4.2;
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#d6ad42" stroke="#755a16" stroke-width=".8"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.43) + '" fill="#17202a"/>';
  }

  function smd(x, y, w, h, color) {
    return '<g><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1" fill="' + (color || "#20262e") + '" stroke="#080b0e" stroke-width=".55"/>' +
      '<rect x="' + x + '" y="' + y + '" width="2" height="' + h + '" fill="#b9c0c8"/>' +
      '<rect x="' + (x + w - 2) + '" y="' + y + '" width="2" height="' + h + '" fill="#b9c0c8"/></g>';
  }

  function screw(x, y) {
    return '<circle cx="' + x + '" cy="' + y + '" r="5" fill="#d6dbe1" stroke="#717984" stroke-width="1"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="3.1" fill="#9ca4af"/>' +
      '<path d="M' + (x - 2.3) + ' ' + y + 'h4.6M' + x + ' ' + (y - 2.3) + 'v4.6" stroke="#5f6670" stroke-width=".8"/>';
  }

  /* a single-row header strip: dark rail, gold pads, printed names */
  function header(x0, y, pitch, names, opts) {
    opts = opts || {};
    var w = pitch * (names.length - 1) + 18;
    var s = '<rect x="' + (x0 - 9) + '" y="' + (y - (opts.h || 11) / 2) + '" width="' + w + '" height="' + (opts.h || 11) + '" rx="2" fill="#0f151b"/>';
    names.forEach(function (n, i) { s += pad(x0 + i * pitch, y, opts.r || 3.1); });
    if (opts.names !== false) {
      s += names.map(function (n, i) {
        return '<text class="cmp-lbl" x="' + (x0 + i * pitch) + '" y="' + (y + (opts.labelDy || 15)) + '" text-anchor="middle">' + n + '</text>';
      }).join('');
    }
    return s;
  }

  function t(x, y, s, cls, anchor, fill) {
    return '<text class="' + (cls || "cmp-mini") + '" x="' + x + '" y="' + y + '"' +
      (anchor ? ' text-anchor="' + anchor + '"' : "") + (fill ? ' fill="' + fill + '"' : "") + '>' + s + '</text>';
  }

  function labels(list, y, cls) {
    return list.map(function (p) {
      return '<text class="' + (cls || 'cmp-lbl') + '" x="' + p[0] + '" y="' + y + '" text-anchor="middle">' + p[1] + '</text>';
    }).join('');
  }

  /* a black DIP / SMD IC body with legs */
  function icBody(x, y, w, h, name, sub, legs) {
    var s = '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" fill="#14181e" stroke="#05070a" stroke-width="1"/>';
    if (legs) {
      for (var i = 0; i < legs; i++) {
        var lx = x + 6 + i * ((w - 12) / (legs - 1));
        s += '<rect x="' + (lx - 1.6) + '" y="' + (y - 4) + '" width="3.2" height="5" fill="#b6bdc5"/>';
        s += '<rect x="' + (lx - 1.6) + '" y="' + (y + h - 1) + '" width="3.2" height="5" fill="#b6bdc5"/>';
      }
    }
    s += '<circle cx="' + (x + 6) + '" cy="' + (y + 6) + '" r="2" fill="#5d656f"/>';
    s += t(x + w / 2, y + h / 2 + (sub ? 0 : 3), name, "pcb-mini", "middle", "#dbe2ea");
    if (sub) s += t(x + w / 2, y + h / 2 + 10, sub, "pcb-mini", "middle", "#98a2ae");
    return s;
  }

  /* a two-row dev-board header layout */
  function rows(y0, dy, pitch, x0, rows) {
    var s = "";
    rows.forEach(function (r, ri) {
      s += header(x0, y0 + ri * dy, pitch, r, { labelDy: 4 });
    });
    return s;
  }

  /* ============================================================
     BOARDS — every board declares its own pin naming, logic level
     and ADC width so a sketch written for a Nano still means the
     same thing on a Mega.
     ============================================================ */

  /* Every microcontroller board lives in its own module, so that a board's
     pin table, geometry, electrical model and artwork stay together instead
     of drifting apart:

       arduino-uno.js    Arduino UNO R3
       arduino-nano.js   Arduino Nano
       arduino-mega.js   Arduino Mega 2560 Rev3
       esp32-devkit.js   DOIT ESP32 DevKit V1 (30-pin)
       pico-rp2040.js    Raspberry Pi Pico Rev3 (RP2040)

     Each registers through the same public API as every part below. */



  /* ============================================================
     BASIC — discrete parts
     ============================================================ */

  add({
    id: "ceramic-cap",
    name: "Ceramic Capacitor",
    cat: "Basic",
    displayName: "Ceramic Disc Capacitor", model: "100 nF (104)",
    type: "Non-polarized capacitor", subcategory: "Capacitors",
    aliases: ["100nf", "104 capacitor", "decoupling cap", "bypass cap"], tags: ["capacitance", "non-polarized", "decoupling"],
    w: 52, h: 76,
    desc: "Small non-polarized capacitor. Across a supply it absorbs fast noise spikes — the standard 100 nF decoupling part.",
    info: {
      "Polarity": "None — fits either way round",
      "Typical value": "100 nF marked 104",
      "Use": "Decoupling, signal filtering, timing",
      "Simulation": "DC steady state: a charged capacitor blocks current"
    },
    props: [{ key: "nf", label: "Capacitance", type: "select", unit: "nF", options: ["10", "22", "47", "100", "220", "470"], value: "100" }],
    sim: {
      role: "ceramic-cap",
      edgeKind: "capacitor",
      /* At DC a capacitor is an open circuit. A very large resistance
         keeps the pin graph connected (so a node behind a capacitor
         reads the voltage it has charged to) without passing any
         meaningful current. */
      resistance: function () { return 1e8; }
    },
    educational: {
      what: "Two metal plates separated by ceramic. It stores charge and passes changing signals while blocking steady current.",
      works: "Charge builds up on the plates until the voltage across them matches the supply; after that no current flows. When the voltage changes, the capacitor resists the change by sourcing or sinking current.",
      connect: "Place it directly between the supply pin and ground, as close to the chip as possible. It has no polarity."
    },
    pins: [
      { id: "1", x: 16, y: 70, label: "1", type: "passive",
        about: "Non-polarized terminal" },
      { id: "2", x: 36, y: 70, label: "2", type: "passive",
        about: "Non-polarized terminal" }
    ],
    meta: function (c) {
      return (c.props && c.props.nf || "100") + " nF";
    },
    svg: function (c) {
      /* A realistic radial ceramic disc: thin warm-orange disc with
         two parallel leads, matte ceramic surface. The 104 code is
         the only physical marking. Value text is UI, not hardware. */
      return defs("pv-cc") +
        '<path d="M16 48v22M36 48v22" stroke="url(#pv-cc-metal)" stroke-width="2.2"/>' +
        '<g filter="url(#pv-cc-sh)">' +
          /* the disc — thinner and more realistic than before */
          '<ellipse cx="26" cy="34" rx="18" ry="16" fill="#d9a441" stroke="#a2762a" stroke-width="1"/>' +
          '<ellipse cx="26" cy="32" rx="14" ry="12" fill="#e8bd63"/>' +
          /* ceramic matte highlight */
          '<path d="M16 26q5-5 12-5" fill="none" stroke="#fff3cf" stroke-width="1.8" opacity=".5"/>' +
          /* shadow under the disc */
          '<ellipse cx="26" cy="46" rx="16" ry="5" fill="#8a6320" opacity=".45"/>' +
          /* physical marking: 104 only */
          t(26, 36, "104", "pcb-mini", "middle", "#4a3408") +
        '</g>';
    }
  });

  add({
    id: "inductor",
    name: "Inductor",
    cat: "Basic",
    displayName: "Axial Inductor", model: "100 µH",
    type: "Inductor", subcategory: "Inductors",
    aliases: ["choke", "coil", "100uh"], tags: ["inductance", "coil", "filter", "energy storage"],
    w: 96, h: 34,
    desc: "Coil of wire that resists changes in current. Used in filters, boost converters and to smooth motor current.",
    info: {
      "Polarity": "None",
      "DC behaviour": "Acts as a short — only the wire resistance matters",
      "Use": "Filters, switching regulators, suppressing current spikes",
      "Note": "Its stored energy can spike a circuit when current is interrupted"
    },
    props: [
      { key: "uh", label: "Inductance", type: "select", unit: "µH", options: ["10", "100", "470", "1000"], value: "100" },
      { key: "dcr", label: "DC resistance", type: "number", unit: "Ω", value: 1, min: 0.1, max: 50, step: 0.1 }
    ],
    sim: {
      role: "inductor",
      edgeKind: "inductor",
      resistance: function (c) { return Math.max(0.05, +(c.props && c.props.dcr) || 1); }
    },
    educational: {
      what: "A coil that stores energy in a magnetic field. It passes steady current easily but opposes any change in it.",
      works: "Current through the coil builds a magnetic field; the field collapses when the current stops and pushes a voltage spike back into the circuit. That is why motors and relays need a flyback diode.",
      connect: "Place it in series with the load for filtering, or between a supply and a switch for a boost converter."
    },
    pins: [
      { id: "1", x: 4, y: 17, label: "1", type: "passive",
        about: "Non-polarized terminal" },
      { id: "2", x: 92, y: 17, label: "2", type: "passive",
        about: "Non-polarized terminal" }
    ],
    meta: function (c) {
      return (c.props && c.props.uh || "100") + " µH";
    },
    svg: function (c) {
      /* A realistic axial molded inductor: dark body with two silver
         leads, no exposed windings. Value text is UI, not hardware. */
      return defs("pv-inductor") +
        '<path d="M4 17h28M68 17h24" stroke="url(#pv-inductor-metal)" stroke-width="2.4" stroke-linecap="round"/>' +
        '<g filter="url(#pv-inductor-sh)">' +
          /* dark green/charcoal molded body */
          '<rect x="30" y="8" width="40" height="18" rx="3" fill="#2d4a2d" stroke="#1a2e1a" stroke-width="1"/>' +
          /* body highlight */
          '<path d="M32 10h36" stroke="#fff" stroke-width="1" opacity=".12"/>' +
          /* manufacturer-style bands */
          '<rect x="38" y="8" width="3" height="18" fill="#1a2e1a" opacity=".6"/>' +
          '<rect x="46" y="8" width="3" height="18" fill="#1a2e1a" opacity=".6"/>' +
          '<rect x="54" y="8" width="3" height="18" fill="#1a2e1a" opacity=".6"/>' +
        '</g>';
    }
  });

  add({
    id: "transistor-bc547",
    name: "NPN Transistor (BC547B)",
    cat: "Basic",
    displayName: "BC547B NPN Transistor", manufacturer: "onsemi", model: "BC547B",
    type: "Bipolar junction transistor", subcategory: "Transistors",
    aliases: ["bc547", "bc547b", "npn", "transistor", "2n2222"], tags: ["switch", "amplifier", "current gain", "low side"],
    w: 70, h: 86,
    desc: "Small-signal NPN transistor. A tiny base current lets a much larger collector current flow — the classic way to switch a load a pin cannot drive.",
    info: {
      "Pins": "1 = collector, 2 = base, 3 = emitter (flat face forward)",
      "Gain (hFE)": "≈200–450 (BC547B grade)",
      "Max current": "100 mA continuous",
      "Base turn-on": "About 0.6–0.7 V; always use a series resistor",
      "Typical base resistor": "1 kΩ for a few tens of milliamps"
    },
    datasheet: "https://www.onsemi.com/pdf/datasheet/bc550-d.pdf",
    /* No props: protection must be real topology (a series resistor in the
       circuit), which the solver already checks — a checkbox cannot protect
       hardware, so it must not imply that it does. */
    props: [],
    sim: {
      role: "transistor",
      /* The base-emitter junction conducts above ~0.6 V. This is closer
         to real Vbe than the old 1.2 V threshold. The collector-emitter
         path closes through the switch pass when the base is driven. */
      switch: { control: "B", threshold: 0.6, a: "C", b: "E", rOn: 0.9 }
    },
    educational: {
      what: "A three-legged semiconductor that works as a current-controlled switch or amplifier.",
      works: "A small current into the base opens a much larger path from collector to emitter. The ratio between them is the gain, so 1 mA of base current can control 100 mA or more.",
      connect: "Emitter to ground, load between the positive supply and the collector, and the control pin through a 1 kΩ resistor to the base. Without that resistor the base clamps the pin and both parts can be damaged."
    },
    pins: [
      { id: "C", x: 20, y: 78, label: "C", type: "passive",
        about: "Collector — pin 1, leftmost with flat face toward viewer" },
      { id: "B", x: 35, y: 78, label: "B", type: "passive",
        about: "Base — pin 2, centre" },
      { id: "E", x: 50, y: 78, label: "E", type: "passive",
        about: "Emitter — pin 3, rightmost with flat face toward viewer" }
    ],
    meta: function (c) {
      var st = c.state || {};
      if (st.closed) return "SATURATION";
      /* The solver does not report forward-active vs cutoff separately
         in this simplified model; cutoff is the default state. */
      return "CUTOFF";
    },
    svg: function (c) {
      /* Realistic TO-92: flat front face, rounded rear, three straight
         silver leads. The BC547B marking is subtle physical text.
         No state text in the artwork — that belongs to the UI layer. */
      return defs("pv-bc") +
        '<path d="M20 58v20M35 58v20M50 58v20" stroke="url(#pv-bc-metal)" stroke-width="2.4"/>' +
        '<g filter="url(#pv-bc-sh)">' +
          /* TO-92 body: flat face toward viewer */
          '<path d="M14 58V30q0-16 21-16t21 16v28Z" fill="#1c1f24" stroke="#05070a" stroke-width="1.3"/>' +
          /* flat face highlight */
          '<path d="M18 22q6-8 14-8" fill="none" stroke="#fff" stroke-width="2" opacity=".14"/>' +
          /* subtle seam line */
          '<path d="M22 34h26" stroke="#6b7480" stroke-width="1" opacity=".4"/>' +
          /* physical marking */
          t(35, 44, "BC547B", "pcb-mini", "middle", "#c3cad2") +
        '</g>';
    }
  });

  add({
    id: "mosfet-irf540n",
    name: "N-MOSFET (IRF540N)",
    cat: "Basic",
    displayName: "IRF540N Power MOSFET", manufacturer: "Infineon", model: "IRF540N",
    type: "N-channel MOSFET", subcategory: "Transistors",
    aliases: ["irf540", "mosfet", "n channel", "power switch"], tags: ["switch", "high current", "power", "pwm"],
    w: 78, h: 92,
    desc: "Power MOSFET that switches high currents with almost no voltage drop. Driven from a gate voltage rather than a current.",
    info: {
      "Pins": "1 = gate, 2 = drain, 3 = source",
      "Rds(on)": "44 mΩ at Vgs = 10 V",
      "Max current": "33 A (with heatsink)",
      "Max voltage": "100 V drain-source",
      "Gate threshold": "2–4 V — not logic-level; needs strong gate drive"
    },
    datasheet: "https://www.infineon.com/dgdl/irf540n.pdf",
    /* No props, for the same reason as the BC547 above: gate drive safety
       comes from a real series resistor and pull-down in the circuit. */
    props: [],
    sim: {
      role: "mosfet",
      /* The threshold is where conduction BEGINS, not where it is full.
         The old 4 V threshold was treated as an on/off boundary; 2.5 V
         is closer to the datasheet minimum and still requires a strong
         drive to reach low RDS(on). */
      switch: { control: "G", threshold: 2.5, a: "D", b: "S", rOn: 0.06 },
      /* The intrinsic body diode: anode = source, cathode = drain.
         It conducts when drain falls below source by ~0.7 V. */
      diodes: [{ a: "S", k: "D", vf: 0.7, rOn: 0.8 }]
    },
    educational: {
      what: "A voltage-controlled switch for large currents. Unlike a transistor it draws almost no gate current.",
      works: "A gate voltage above the threshold opens a low-resistance channel from drain to source. Because the gate is capacitive, a series resistor is still used to limit the inrush when switching fast.",
      connect: "Source to ground, load between the positive supply and the drain, and the gate through a 100 Ω resistor to the control pin. Add a 10 kΩ pull-down so it stays off when the pin is floating."
    },
    pins: [
      { id: "G", x: 24, y: 84, label: "G", type: "passive",
        about: "Gate — pin 1, insulated voltage-control terminal" },
      { id: "D", x: 39, y: 84, label: "D", type: "passive",
        about: "Drain — pin 2, electrically connected to the metal tab" },
      { id: "S", x: 54, y: 84, label: "S", type: "passive",
        about: "Source — pin 3" }
    ],
    meta: function (c) {
      var st = c.state || {};
      if (st.closed) return "ENHANCED";
      return "CUTOFF";
    },
    svg: function (c) {
      /* Realistic TO-220AB: black molded body with exposed silver metal
         mounting tab above it, circular mounting hole, three flat leads.
         The tab is electrically connected to drain. No state text in the
         artwork — that belongs to the UI layer. */
      return defs("pv-fet") +
        '<path d="M24 62v22M39 62v22M54 62v22" stroke="url(#pv-fet-metal)" stroke-width="2.6"/>' +
        '<g filter="url(#pv-fet-sh)">' +
          /* metal tab extends above the black body */
          '<rect x="20" y="8" width="38" height="22" rx="2" fill="url(#pv-fet-metal)" stroke="#5a626b" stroke-width=".8"/>' +
          /* mounting hole */
          '<circle cx="39" cy="19" r="5" fill="#0e1117" stroke="#5a626b" stroke-width=".6"/>' +
          /* black plastic body */
          '<rect x="16" y="26" width="46" height="36" rx="3" fill="url(#pv-fet-black)" stroke="#05070a" stroke-width="1.3"/>' +
          /* body seam */
          '<path d="M16 42h46" stroke="#7d8691" stroke-width="1" opacity=".4"/>' +
          /* physical marking */
          t(39, 48, "IRF540N", "pcb-mini", "middle", "#c3cad2") +
        '</g>';
    }
  });

  function spst(id, name, cat, w, h, desc, info, props, extra) {
    var d = {
      id: id, name: name, cat: cat, w: w, h: h, desc: desc, info: info, props: props,
      sim: {
        role: "switch",
        edgeKind: "switch",
        terminals: ["1", "2"],
        resistance: function (c) { return c.props && c.props.closed ? 0.05 : Infinity; }
      },
      pins: [
        { id: "1", x: 14, y: h - 12, label: "A", type: "passive" },
        { id: "2", x: w - 14, y: h - 12, label: "B", type: "passive" }
      ]
    };
    Object.keys(extra || {}).forEach(function (k) { d[k] = extra[k]; });
    return d;
  }

  add(spst(
    "slide-switch", "Slide Switch", "Basic", 92, 62,
    "Single-pole single-throw slide switch. Latching — it stays where you put it, unlike a push button.",
    { "Type": "SPST, latching", "Contacts": "2", "Use": "Power on/off, mode selection", "Rating": "Typically 0.5 A at 50 V DC" },
    [{ key: "closed", label: "Closed (on)", type: "bool", value: false }],
    {
      aliases: ["spst", "on off switch", "latching switch"], tags: ["switch", "latching", "power", "spst"],
      educational: {
        what: "A latching switch: once you slide it, it stays in that position and keeps the circuit connected or broken.",
        works: "A metal slider bridges two fixed contacts. Because it latches, the state is remembered without any power.",
        connect: "Wire it in series with the supply you want to interrupt. It has no polarity."
      },
      svg: function (c) {
        var on = !!(c.props && c.props.closed);
        return defs("pv-sw") +
          '<path d="M14 50v-14M78 50v-14" stroke="url(#pv-sw-metal)" stroke-width="2.6"/>' +
          '<g filter="url(#pv-sw-sh)">' +
            '<rect x="8" y="14" width="76" height="26" rx="4" fill="#20252c" stroke="#0b0e12" stroke-width="1.2"/>' +
            '<rect x="12" y="18" width="68" height="18" rx="3" fill="#2c323a"/>' +
            '<rect x="' + (on ? 46 : 16) + '" y="15" width="26" height="24" rx="3" fill="' + (on ? "#3dd68c" : "#8d94a3") + '" stroke="#0a0d11"/>' +
            '<path d="M' + (on ? 50 : 20) + ' 21h18" stroke="#fff" stroke-width="1" opacity=".3"/>' +
          '</g>' +
          t(46, 54, on ? "CLOSED" : "OPEN", "cmp-mini", "middle") +
          '<text class="cmp-lbl" x="14" y="' + (46) + '" text-anchor="middle">1</text>' +
          '<text class="cmp-lbl" x="78" y="' + (46) + '" text-anchor="middle">2</text>';
      }
    }
  ));

  add(spst(
    "tilt-switch", "Tilt Switch", "Basic", 66, 84,
    "Ball-in-cage tilt sensor. The contacts close when the switch is tilted past its threshold.",
    { "Type": "SPST, non-latching", "Angle": "Closes around 20–45° of tilt", "Use": "Orientation, tamper detection" },
    [{ key: "tilted", label: "Tilted", type: "bool", value: false }],
    {
      aliases: ["tilt sensor", "ball switch", "orientation sensor"], tags: ["tilt", "orientation", "switch", "spst"],
      sim: {
        role: "switch", edgeKind: "switch", terminals: ["1", "2"],
        resistance: function (c) { return c.props && c.props.tilted ? 0.05 : Infinity; }
      },
      educational: {
        what: "A tiny metal ball inside a tube. Tilt the tube and the ball rolls onto both contacts, closing the circuit.",
        works: "Gravity moves the ball. Because it is a mechanical contact it can bounce, so sketches normally debounce the reading.",
        connect: "Treat it exactly like a push button — use INPUT_PULLUP and read it as a digital input."
      },
      svg: function (c) {
        var on = !!(c.props && c.props.tilted);
        return defs("pv-tilt") +
          '<path d="M14 74V36M52 74V36" stroke="url(#pv-tilt-metal)" stroke-width="2.4"/>' +
          '<g filter="url(#pv-tilt-sh)">' +
            '<rect x="12" y="12" width="42" height="60" rx="6" fill="#c9ced5" opacity=".35" stroke="#8b939d"/>' +
            '<path d="M16 18h34v48H16Z" fill="#dfe4e9" opacity=".5"/>' +
            '<circle cx="' + (on ? 24 : 33) + '" cy="' + (on ? 60 : 34) + '" r="9" fill="url(#pv-tilt-metal)" stroke="#69727c"/>' +
            '<path d="M18 66h12M40 66h8" stroke="#5f6772" stroke-width="2.6"/>' +
          '</g>' +
          t(33, -7, on ? "TILTED · CLOSED" : "UPRIGHT · OPEN", "cmp-mini", "middle") +
          '<text class="cmp-lbl" x="14" y="' + (86) + '" text-anchor="middle">1</text>' +
          '<text class="cmp-lbl" x="52" y="' + (86) + '" text-anchor="middle">2</text>';
      }
    }
  ));

  add(spst(
    "reed-switch", "Reed Switch", "Basic", 96, 54,
    "Glass reed capsule that closes when a magnet comes near. Sealed, so it works in damp or dusty places.",
    { "Type": "SPST, magnetically operated", "Contacts": "Normally open", "Use": "Door/window sensors, RPM counting", "Note": "Current rating is low — signal only" },
    [{ key: "magnet", label: "Magnet present", type: "bool", value: false }],
    {
      aliases: ["reed relay", "magnetic switch", "door sensor"], tags: ["reed", "magnet", "switch", "spst"],
      sim: {
        role: "reed", edgeKind: "switch", terminals: ["1", "2"],
        resistance: function (c) { return c.props && c.props.magnet ? 0.05 : Infinity; }
      },
      educational: {
        what: "Two flexible metal reeds sealed in glass. A magnet makes them attract and touch, closing the circuit with no physical contact from outside.",
        works: "The magnetic field magnetises the reeds, and their overlapping tips pull together. Because the contacts are sealed, dirt and moisture cannot stop them working.",
        connect: "One side to a pin with INPUT_PULLUP, the other to ground. It cannot switch a motor directly — use it to trigger a transistor or relay."
      },
      svg: function (c) {
        var on = !!(c.props && c.props.magnet);
        return defs("pv-reed") +
          '<path d="M8 27h14M74 27h14" stroke="url(#pv-reed-metal)" stroke-width="2.6"/>' +
          '<g filter="url(#pv-reed-sh)">' +
            '<rect x="20" y="17" width="56" height="20" rx="9" fill="#dfe7ee" opacity=".55" stroke="#a3adb8"/>' +
            '<path d="M24 27h18M54 27h18" stroke="#8f98a3" stroke-width="2.6"/>' +
            '<path d="M' + (on ? "42 27h12" : "43 22l9 5-9 5") + '" stroke="' + (on ? "#3dd68c" : "#9aa3ae") + '" stroke-width="2.6" fill="none"/>' +
          '</g>' +
          (on ? '<path d="M88 12a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z" fill="#d3453f"/><path d="M88 12v14" stroke="#7c1f1c" stroke-width="1"/>' : "") +
          t(48, -7, on ? "MAGNET · CLOSED" : "NO MAGNET · OPEN", "cmp-mini", "middle") +
          '<text class="cmp-lbl" x="8" y="' + (46) + '" text-anchor="middle">1</text>' +
          '<text class="cmp-lbl" x="88" y="' + (46) + '" text-anchor="middle">2</text>';
      }
    }
  ));

  add(spst(
    "limit-switch", "Limit Switch", "Basic", 104, 78,
    "Mechanical switch with a lever arm, used to detect when a moving part reaches the end of its travel.",
    { "Type": "SPDT, lever actuated (COM + NO + NC)", "Contacts": "COM + NO (and often NC)", "Use": "End stops, homing, safety cut-outs", "Note": "Wire to the NC contact for fail-safe behaviour" },
    [{ key: "pressed", label: "Lever pressed", type: "bool", value: false }],
    {
      aliases: ["end stop", "microswitch", "homing switch"], tags: ["limit", "endstop", "switch", "spst", "spdt"],
      pins: [
        { id: "COM", x: 22, y: 66, label: "COM", type: "passive",
          about: "Common — joined to NC when released, to NO when pressed" },
        { id: "NO", x: 52, y: 66, label: "NO", type: "passive",
          about: "Normally open — joined to COM only while the lever is pressed" },
        { id: "NC", x: 82, y: 66, label: "NC", type: "passive",
          about: "Normally closed — joined to COM when the lever is released" },
        /* Legacy SPST pin names — hidden so old circuits keep loading,
           but new wiring uses COM/NO/NC. */
        { id: "1", x: 22, y: 66, label: "", type: "passive", hidden: 1 },
        { id: "2", x: 52, y: 66, label: "", type: "passive", hidden: 1 }
      ],
      strips: function () { return [["COM", "1"], ["NO", "2"]]; },
      sim: {
        role: "limit-switch",
        edgeKind: "switch"
      },
      educational: {
        what: "A robust mechanical switch with a lever. A moving carriage hits the lever and closes the contacts.",
        works: "The lever pivots and presses a snap-action contact inside. Snap action means it changes state cleanly instead of hovering in between.",
        connect: "Wire between a pin and ground, with INPUT_PULLUP on the pin. On a real machine, wire the normally-closed contact in series with the motor supply so a broken wire stops the motor too."
      },
      svg: function (c) {
        var on = !!(c.props && c.props.pressed);
        return defs("pv-lim") +
          '<path d="M22 66v-18M52 66v-18M82 66v-18" stroke="url(#pv-lim-metal)" stroke-width="2.4"/>' +
          '<g filter="url(#pv-lim-sh)">' +
            '<rect x="12" y="18" width="80" height="34" rx="4" fill="#1d4f8c" stroke="#0c3160" stroke-width="1.2"/>' +
            hole(20, 26, 3.4) + hole(84, 26, 3.4) + hole(20, 44, 3.4) + hole(84, 44, 3.4) +
            '<rect x="26" y="28" width="52" height="15" rx="2" fill="#b4bac1" stroke="#6f767f"/>' +
            '<g transform="rotate(' + (on ? 26 : 0) + ' 92 24)">' +
              '<path d="M52 24h44" stroke="url(#pv-lim-metal)" stroke-width="4.5" stroke-linecap="round"/>' +
              '<circle cx="92" cy="24" r="5" fill="#9aa3ae" stroke="#666e78"/>' +
            '</g>' +
            '<circle cx="26" cy="24" r="4.5" fill="#c8ced6" stroke="#6b737d"/>' +
          '</g>' +
          t(52, -7, on ? "TRIGGERED" : "RELEASED", "cmp-mini", "middle") +
          '<text class="cmp-lbl" x="22" y="' + (76) + '" text-anchor="middle">COM</text>' +
          '<text class="cmp-lbl" x="52" y="' + (76) + '" text-anchor="middle">NO</text>' +
          '<text class="cmp-lbl" x="82" y="' + (76) + '" text-anchor="middle">NC</text>';
      }
    }
  ));

  add({
    id: "zener-diode",
    name: "Zener Diode",
    cat: "Basic",
    displayName: "Zener Diode (1N4733A)", manufacturer: "onsemi", model: "1N4733A · 5.1 V",
    type: "Voltage reference diode", subcategory: "Diodes",
    aliases: ["zener", "1n4733", "5v1 zener", "voltage reference"], tags: ["regulator", "clamp", "reference", "breakdown"],
    w: 112, h: 40,
    desc: "Diode that also conducts in reverse once the voltage reaches its Zener value, holding that voltage steady. Used to clamp or reference a rail.",
    info: {
      "Polarity": "Band = cathode (K)",
      "Forward drop": "About 0.7 V like any silicon diode",
      "Reverse": "Conducts at the Zener voltage, about 5.1 V here",
      "Power": "1 W — needs a series resistor to limit current",
      "Use": "Voltage reference, over-voltage clamp, level shifting"
    },
    props: [{ key: "vz", label: "Zener voltage", type: "select", unit: "V", options: ["3.3", "5.1", "6.2", "9.1", "12"], value: "5.1" }],
    sim: {
      role: "zener",
      diode: {
        a: "A", k: "K", vf: 0.7, rOn: 12, kind: "zener",
        zener: function (c) { return +(c.props && c.props.vz) || 5.1; }
      }
    },
    educational: {
      what: "A diode with a carefully chosen reverse breakdown voltage. Past that point it holds the voltage almost constant.",
      works: "In reverse and below the Zener voltage it blocks. Above it, the junction breaks down in a controlled way and starts conducting, clamping the voltage to roughly the Zener value.",
      connect: "Always in series with a resistor: supply → resistor → cathode, anode → ground. Without the resistor it will overheat and fail."
    },
    pins: [
      { id: "A", x: 4, y: 20, label: "Anode", type: "passive" },
      { id: "K", x: 108, y: 20, label: "Cathode", type: "passive" }
    ],
    svg: function (c) {
      var vz = (c.props && c.props.vz) || "5.1";
      var st = c.state || {};
      var on = st.forward || st.breakdown;
      return defs("pv-zen") +
        (on ? '<rect x="20" y="4" width="72" height="32" rx="10" fill="#2fd2f2" opacity=".14"/>' : "") +
        '<path d="M4 20H33M79 20H108" stroke="url(#pv-zen-metal)" stroke-width="2.6" stroke-linecap="round"/>' +
        '<g filter="url(#pv-zen-sh)">' +
          '<rect x="31" y="9" width="50" height="22" rx="8" fill="#161a20" stroke="#050709"/>' +
          '<path d="M36 12H75" stroke="#515963" stroke-width="2" opacity=".45"/>' +
          /* Z-shaped band marks a zener, not a plain rectifier */
          '<path d="M66 9h7v22h-7" fill="#c6cbd1"/>' +
          '<path d="M64 12h4v7h-8v7h4" fill="none" stroke="#8d959f" stroke-width="1.6"/>' +
          t(49, 23, "1N4733", "pcb-mini", "middle", "#c5cbd3") +
        '</g>' +
        t(56, -6, vz + " V ZENER", "cmp-mini", "middle") +
        t(56, 40, st.breakdown ? "REVERSE BREAKDOWN" : on ? "FORWARD" : "BLOCKING", "cmp-mini", "middle") +
        '<text class="cmp-lbl" x="4" y="36" text-anchor="middle">A</text>' +
        '<text class="cmp-lbl" x="108" y="36" text-anchor="middle">K</text>';
    }
  });

  add({
    id: "fuse",
    name: "Fuse",
    cat: "Basic",
    displayName: "Glass Cartridge Fuse", model: "5 × 20 mm",
    type: "Overcurrent protection", subcategory: "Protection",
    aliases: ["fuse", "protection", "overcurrent"], tags: ["safety", "protection", "current limit"],
    w: 96, h: 38,
    desc: "Sacrificial wire that melts when the current exceeds its rating, protecting the rest of the circuit. Once blown it must be replaced.",
    info: {
      "Ratings": "0.5 A typical for a small robot build",
      "Behaviour": "Blows once; it does not reset",
      "Placement": "In series with the supply, before anything else",
      "Note": "A fuse protects wiring, not components — choose the rating from the wire, not the load"
    },
    props: [{ key: "rating", label: "Rating", type: "select", unit: "A", options: ["0.25", "0.5", "1", "2", "5"], value: "0.5" }],
    sim: {
      role: "fuse",
      edgeKind: "fuse",
      terminals: ["1", "2"],
      fuse: { a: "1", b: "2", rating: function (c) { return +(c.props && c.props.rating) || 0.5; } },
      resistance: function (c) { return c.state && c.state.blown ? Infinity : 0.05; }
    },
    educational: {
      what: "A deliberate weak point in the circuit. If too much current flows, the fuse fails first and everything else survives.",
      works: "The element is sized so its rated current warms it but does not melt it. A short circuit pushes far more current through, the element melts and the circuit opens.",
      connect: "In series with the positive supply, as close to the source as possible. If it blows, find the fault before fitting a new one."
    },
    pins: [
      { id: "1", x: 6, y: 19, label: "A", type: "passive" },
      { id: "2", x: 90, y: 19, label: "B", type: "passive" }
    ],
    svg: function (c) {
      var blown = !!(c.state && c.state.blown);
      var rating = (c.props && c.props.rating) || "0.5";
      return defs("pv-fuse") +
        '<path d="M6 19h12M78 19h12" stroke="url(#pv-fuse-metal)" stroke-width="3"/>' +
        '<g filter="url(#pv-fuse-sh)">' +
          '<rect x="16" y="8" width="64" height="22" rx="10" fill="#dfe7ee" opacity=".55" stroke="#a3adb8"/>' +
          '<rect x="12" y="11" width="10" height="16" rx="3" fill="url(#pv-fuse-metal)" stroke="#6b737d"/>' +
          '<rect x="74" y="11" width="10" height="16" rx="3" fill="url(#pv-fuse-metal)" stroke="#6b737d"/>' +
          (blown
            ? '<path d="M24 19h14M58 19h14" stroke="#6b737d" stroke-width="2.2"/>' +
              '<path d="M40 19q5-6 9 0" fill="none" stroke="#c9ccd1" stroke-width="1.6"/>'
            : '<path d="M24 19h48" stroke="#c9922f" stroke-width="2.2"/>') +
        '</g>' +
        t(48, -6, rating + " A" + (blown ? " · BLOWN" : ""), "cmp-mini", "middle", blown ? "#d3453f" : null) +
        '<text class="cmp-lbl" x="6" y="34" text-anchor="middle">1</text>' +
        '<text class="cmp-lbl" x="90" y="34" text-anchor="middle">2</text>';
    }
  });

  /* ============================================================
     Shared artwork kit, so sibling registry files (pro-modules.js)
     draw with exactly the same materials and proportions.
     ============================================================ */
  window.NXData = window.NXData || {};
  window.NXData.rlKit = {
    defs: defs, hole: hole, pad: pad, smd: smd, screw: screw,
    header: header, t: t, icBody: icBody, add: add
  };

})();
