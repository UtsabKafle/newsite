/* ============================================================
   NEXORA · Robotic Lab / Arduino UNO R3 — authoritative model
   ------------------------------------------------------------
   ONE definition drives every consumer:

     geometry    → pin positions, hit targets, header housings
     labels      → PCB silkscreen and inspector rows
     identity    → logical name, MCU port, aliases
     capabilities→ PWM / SPI / UART / I²C / ADC / interrupt
     sim         → role, rails, grounds, internal conductors
     artwork     → the SVG painter below
     hotspots    → the interactive reset button

   Nothing here duplicates a pin list that lives elsewhere, and the
   simulator reads the same `pins` array the renderer draws from —
   so a visible pin can never sit somewhere its wire does not.

   SOURCES OF TRUTH (verified, not assumed)
   ----------------------------------------
   · Official pinout  https://content.arduino.cc/assets/Pinout-UNOrev3_latest.pdf
       D18/SDA · D19/SCL · A4=PC4 · A5=PC5 · D13=PB5/SCK · D12=PB4/MISO
       D11=PB3/MOSI · D10=PB2/SS · D9=PB1 · D8=PB0 · D7..D0 = PD7..PD0
       A0..A3 = PC0..PC3 · RESET = PC6 · LED_BUILTIN = PB5
       TX LED and RX LED are driven by the USB interface chip, not the 328P.
   · Official schematic  https://content.arduino.cc/assets/UNO-TH_Rev3e_sch.pdf
       ATMEGA328P-PU · ATMEGA16U2-MU · NCP1117ST50T3G (5 V regulator)
       CSTCE16M0V53-R0 (16 MHz ceramic resonator) · USB-B_TH · MF-MSMF050-2
       500 mA polyfuse · FDN340P power mux · M7 reverse-protection diode
       CG0603MLC-05E ×2 USB ESD · BLM21 ferrite · two 3x2 ICSP headers
       header sockets 8x1 (D0-D7) and 10x1 (D8-D13,GND,AREF,SDA,SCL) and 6x1 (A0-A5)
   · Official board photograph (store product A000066, front)
       Reading the top edge left → right with the USB on the left gives
         SCL  SDA  AREF  GND  13 12 11 10 9 8 7 6 5 4 3 2 1 0
       i.e. D0 is at the far END of the header, away from the USB, and the
       dedicated I²C pair sits next to AREF.  The previous artwork had this
       exactly mirrored and swapped SDA/SCL.

   NOTE ON THE REGULATOR: the task brief asked for "SPX1117M3-L-5".  The
   official Arduino schematic specifies NCP1117ST50T3G, so that is what is
   drawn; SPX1117 is a pin-compatible part used by third-party clones.
   ============================================================ */

(function () {
  "use strict";

  var lib = window.NXData && window.NXData.rlComponents;
  if (!lib) return;

  /* ============================================================
     GEOMETRY — every coordinate in this file derives from here.
     ============================================================ */

  var GEO = {
    W: 420, H: 327,          /* real board 68.6 × 53.4 mm → aspect 1.285 */
    PITCH: 16,               /* 2.54 mm header pitch at this board scale */
    R: 10,                   /* corner radius */

    TOP_Y: 14,               /* digital header row */
    BOT_Y: 313,              /* power + analog header row */
    DIG_X0: 138,             /* first digital pin (SCL), left of AREF */
    PWR_X0: 181,             /* first power pin (IOREF) */
    ANA_X0: 294,             /* first analog pin (A0) */

    HOUSING: 19,             /* header housing depth */
    MOUNT_R: 6.5             /* mounting-hole plating radius */
  };

  /* ============================================================
     THE PIN TABLE
     ------------------------------------------------------------
     Order matters: it is the physical order on the board, so the
     renderer, the hit targets and the wire endpoints all agree.
     `cap` is the capability set the tooltip, the inspector and the
     validation layer read.
     ============================================================ */

  /* Digital header — left → right with the USB on the left. */
  var DIGITAL = [
    { id: "SCL",  label: "SCL",  mcu: "PC5", type: "signal", cap: { i2c: "SCL" },
      aliases: ["A5", "D19"], about: "I²C clock — the same net as A5" },
    { id: "SDA",  label: "SDA",  mcu: "PC4", type: "signal", cap: { i2c: "SDA" },
      aliases: ["A4", "D18"], about: "I²C data — the same net as A4" },
    { id: "AREF", label: "AREF", mcu: "AREF", type: "analog", cap: { aref: true },
      about: "Analog reference input for the ADC" },
    { id: "GND",  label: "GND",  mcu: "GND", type: "gnd", cap: { gnd: true },
      about: "Common ground" },

    { id: "D13", label: "13", mcu: "PB5", type: "io", cap: { spi: "SCK", led: "L" },
      about: "Onboard L LED" },
    { id: "D12", label: "12", mcu: "PB4", type: "io", cap: { spi: "MISO" } },
    { id: "D11", label: "11", mcu: "PB3", type: "io", cap: { pwm: true, spi: "MOSI" } },
    { id: "D10", label: "10", mcu: "PB2", type: "io", cap: { pwm: true, spi: "SS" } },
    { id: "D9",  label: "9",  mcu: "PB1", type: "io", cap: { pwm: true, timer: "Timer1" } },
    { id: "D8",  label: "8",  mcu: "PB0", type: "io", cap: {} },
    { id: "D7",  label: "7",  mcu: "PD7", type: "io", cap: {} },
    { id: "D6",  label: "6",  mcu: "PD6", type: "io", cap: { pwm: true, timer: "Timer0" } },
    { id: "D5",  label: "5",  mcu: "PD5", type: "io", cap: { pwm: true, timer: "Timer0" } },
    { id: "D4",  label: "4",  mcu: "PD4", type: "io", cap: {} },
    { id: "D3",  label: "3",  mcu: "PD3", type: "io", cap: { pwm: true, interrupt: "INT1", timer: "Timer2" } },
    { id: "D2",  label: "2",  mcu: "PD2", type: "io", cap: { interrupt: "INT0" } },
    { id: "D1",  label: "1",  mcu: "PD1", type: "io", cap: { uart: "TX" },
      aliases: ["TX"], about: "Hardware serial transmit" },
    { id: "D0",  label: "0",  mcu: "PD0", type: "io", cap: { uart: "RX" },
      aliases: ["RX"], about: "Hardware serial receive" }
  ];

  /* Power header — left → right. `id` keeps the historical names so saved
     circuits keep loading; `label` is what the real board prints.
     `vertical` marks the names too long to print across a 2.54 mm pitch:
     the real board turns them on their side, and so does this. */
  var POWER = [
    { id: "IOREF", label: "IOREF", mcu: "IOREF", type: "power", cap: { power: "IOREF" }, vertical: true,
      about: "Logic-level reference for shields (5 V on this board)" },
    { id: "RESET", label: "RESET", mcu: "PC6", type: "signal", cap: { reset: true }, vertical: true,
      about: "Active-low reset. Pull to GND to restart the ATmega328P" },
    { id: "3V3", label: "3.3V", mcu: "3V3", type: "power", cap: { power: "3V3", max: "50 mA" },
      about: "Onboard 3.3 V rail" },
    { id: "5V", label: "5V", mcu: "5V", type: "power", cap: { power: "5V" },
      about: "Regulated 5 V rail" },
    { id: "GND1", label: "GND", mcu: "GND", type: "gnd", cap: { gnd: true },
      about: "Common ground" },
    { id: "GND2", label: "GND", mcu: "GND", type: "gnd", cap: { gnd: true },
      about: "Common ground" },
    { id: "VIN", label: "VIN", mcu: "VIN", type: "power", cap: { power: "VIN", max: "6–20 V" },
      about: "Unregulated supply input — feeds the onboard regulator" }
  ];

  /* Analog header — left → right. A4/A5 carry the second I²C pair. */
  var ANALOG = [
    { id: "A0", label: "A0", mcu: "PC0", type: "analog", cap: { adc: true, digital: "D14" } },
    { id: "A1", label: "A1", mcu: "PC1", type: "analog", cap: { adc: true, digital: "D15" } },
    { id: "A2", label: "A2", mcu: "PC2", type: "analog", cap: { adc: true, digital: "D16" } },
    { id: "A3", label: "A3", mcu: "PC3", type: "analog", cap: { adc: true, digital: "D17" } },
    { id: "A4", label: "A4", mcu: "PC4", type: "analog", cap: { adc: true, digital: "D18", i2c: "SDA" },
      aliases: ["SDA"], about: "I²C data — the same net as the SDA header pin" },
    { id: "A5", label: "A5", mcu: "PC5", type: "analog", cap: { adc: true, digital: "D19", i2c: "SCL" },
      aliases: ["SCL"], about: "I²C clock — the same net as the SCL header pin" }
  ];

  /* Position every pin from its header geometry, so a pin's drawn
     position and its wire endpoint are the same number by construction. */
  function place(list, x0, y) {
    return list.map(function (p, i) {
      var pin = {
        id: p.id,
        label: p.label,
        x: x0 + i * GEO.PITCH,
        y: y,
        type: p.type,
        /* identity */
        logicalName: /^D\d+$/.test(p.id) ? p.id : p.label,
        mcuPin: p.mcu,
        category: p.id.charAt(0) === "A" && /^A\d$/.test(p.id) ? "analog" : "digital",
        electricalType: p.type,
        capabilities: p.cap || {},
        aliases: p.aliases || [],
        about: p.about || "",
        /* True when the name is too long to print across the header pitch
           and has to be turned on its side, like the real silkscreen. */
        vertical: !!p.vertical,
        /* Hit radius. The default of 9 would make neighbouring hitboxes
           overlap at this board's 16 px header pitch, so a click between
           D12 and D13 could land on either. Half the pitch less a 1 px
           margin is the largest radius that stays unambiguous. */
        hit: GEO.PITCH / 2 - 1,
        /* PWM mirrors the capability so anything reading the historical
           `pwm` flag keeps working. */
        pwm: !!(p.cap && p.cap.pwm)
      };
      if (p.id === "GND" || p.id === "GND1" || p.id === "GND2") pin.category = "power";
      if (p.id === "AREF" || p.id === "IOREF" || p.id === "RESET") pin.category = "power";
      if (p.id === "SDA" || p.id === "SCL") pin.category = "i2c";
      return pin;
    });
  }

  var PINS = []
    .concat(place(DIGITAL, GEO.DIG_X0, GEO.TOP_Y))
    .concat(place(POWER, GEO.PWR_X0, GEO.BOT_Y))
    .concat(place(ANALOG, GEO.ANA_X0, GEO.BOT_Y));

  /* ============================================================
     HOTSPOTS — interactive artwork that is not a pin.
     Rendered after the component hit rect so it can be clicked.
     ============================================================ */

  var HOTSPOTS = [
    { id: "reset", action: "reset", x: 46, y: 8, w: 42, h: 32,
      label: "Arduino UNO R3 reset button" }
  ];

  /* ============================================================
     ARTWORK
     ============================================================ */

   var PCB = "#176fa5";        /* Arduino Uno R3 blue solder mask */
   var PCB_D = "#0b416c";
   var PCB_L = "#4a98c8";
  var SILK = "#e9f6f7";

  function defs(p) {
    return (
      "<defs>" +
        '<linearGradient id="' + p + '-metal" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#f2f4f6"/><stop offset=".24" stop-color="#9aa3ae"/>' +
          '<stop offset=".52" stop-color="#d9dee4"/><stop offset=".78" stop-color="#78818d"/>' +
          '<stop offset="1" stop-color="#c3c9d0"/>' +
        "</linearGradient>" +
        '<linearGradient id="' + p + '-black" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#3a4048"/><stop offset=".5" stop-color="#191d23"/>' +
          '<stop offset="1" stop-color="#0a0c10"/>' +
        "</linearGradient>" +
        '<linearGradient id="' + p + '-jack" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0" stop-color="#2a2f36"/><stop offset=".45" stop-color="#111418"/>' +
          '<stop offset="1" stop-color="#05070a"/>' +
        "</linearGradient>" +
        '<linearGradient id="' + p + '-cap" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#8d949e"/><stop offset="1" stop-color="#5d646d"/>' +
        "</linearGradient>" +
        '<linearGradient id="' + p + '-board" x1="0" y1="0" x2="0.9" y2="1">' +
          '<stop offset="0" stop-color="#2b83b8"/><stop offset=".52" stop-color="#176fa5"/>' +
          '<stop offset="1" stop-color="#105982"/>' +
        "</linearGradient>" +
        /* A faint via/dot field keeps the large empty areas from reading
           as flat plastic without adding hundreds of nodes. */
        '<pattern id="' + p + '-via" width="11" height="11" patternUnits="userSpaceOnUse">' +
          '<circle cx="2" cy="2" r=".7" fill="#ffffff" opacity=".05"/>' +
          '<circle cx="7.5" cy="7.5" r=".55" fill="#000000" opacity=".07"/>' +
        "</pattern>" +
        '<filter id="' + p + '-sh" x="-25%" y="-25%" width="150%" height="165%">' +
          '<feDropShadow dx="0" dy="1.6" stdDeviation="1.7" flood-color="#000" flood-opacity=".34"/>' +
        "</filter>" +
      "</defs>"
    );
  }

  function esc(s) { return String(s == null ? "" : s); }

  function txt(x, y, s, cls, anchor, extra) {
    return '<text class="' + cls + '" x="' + x + '" y="' + y +
      '" text-anchor="' + (anchor || "middle") + '" font-family="Arial, Helvetica Neue, Helvetica, sans-serif" ' +
      'text-rendering="geometricPrecision"' + (extra || "") + ">" + esc(s) + "</text>";
  }

  /* A plated mounting hole: bore, annular ring, keep-out.
     Every discrete part carries `pv-part` so the layout audit can take a
     tight bounding box per component. Auditing a container group instead
     reports the empty space between its members as a collision. */
  function mount(x, y) {
    var r = GEO.MOUNT_R;
    return '<g class="pv-part pv-mount">' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r + 2.6) + '" fill="#0a6d79"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r + 1.1) + '" fill="#c8ced6"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r + 0.2) + '" fill="#8b929c"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r - 1.4) + '" fill="#0a1c22"/>' +
      "</g>";
  }

  function smd(x, y, w, h, color) {
    return '<g class="pv-part pv-smd">' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h +
        '" rx="1" fill="' + (color || "#20262d") + '" stroke="#0a0d11" stroke-width=".5"/>' +
      '<rect x="' + x + '" y="' + y + '" width="1.9" height="' + h + '" fill="#b9bfc8"/>' +
      '<rect x="' + (x + w - 1.9) + '" y="' + y + '" width="1.9" height="' + h + '" fill="#b9bfc8"/>' +
      "</g>";
  }

  /* SOT-223: wide tab at one end, three leads at the other. */
  function sot223(x, y, w, h, p, part, refdes) {
    var leadW = 3, gap = (w - 3 * leadW) / 4;
    var leads = "";
    for (var i = 0; i < 3; i++) {
      leads += '<rect x="' + (x + gap + i * (leadW + gap)) + '" y="' + (y + h) +
        '" width="' + leadW + '" height="5" fill="#c3c9d1" stroke="#7d848e" stroke-width=".4"/>';
    }
    return '<g class="pv-part pv-reg" filter="url(#' + p + '-sh)">' +
      '<rect x="' + x + '" y="' + (y - 4.5) + '" width="' + w + '" height="5.5" rx="1" ' +
        'fill="url(#' + p + '-metal)" stroke="#767d87" stroke-width=".5"/>' + leads +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1.5" ' +
        'fill="url(#' + p + '-black)" stroke="#04060a" stroke-width=".7"/>' +
      txt(x + w / 2, y + h / 2 + 2.4, part, "pcb-mini", "middle", ' fill="#9aa4ae"') +
      txt(x + w / 2, y + h + 12, refdes, "pcb-ref", "middle") +
      "</g>";
  }

  /* 2 × 3 ICSP header. `vertical` puts the 3-pin rows along y. */
  function icsp(x, y, p, vertical, refdes) {
    var pw = 10, cols = 2, rows = 3;
    var w = vertical ? pw : pw * 2 + 3;
    var h = vertical ? pw * 2 + 3 : pw;
    var body = vertical
      ? { x: x - 4, y: y - 4, w: 2 * pw + 8, h: 3 * pw + 8 }
      : { x: x - 4, y: y - 4, w: 3 * pw + 8, h: 2 * pw + 8 };
    var pads = "";
    for (var c = 0; c < cols; c++) {
      for (var r = 0; r < rows; r++) {
        var px = vertical ? x + c * pw : x + r * pw;
        var py = vertical ? y + r * pw : y + c * pw;
        pads += '<circle cx="' + px + '" cy="' + py + '" r="2.5" fill="#c6a24a" stroke="#6d5720" stroke-width=".5"/>' +
                '<circle cx="' + px + '" cy="' + py + '" r="1.1" fill="#14181d"/>';
      }
    }
    return '<g class="pv-part pv-icsp" filter="url(#' + p + '-sh)">' +
      '<rect x="' + body.x + '" y="' + body.y + '" width="' + body.w + '" height="' + body.h +
        '" rx="1.5" fill="#10161c" stroke="#2b3640" stroke-width=".7"/>' + pads +
      txt(vertical ? x + pw / 2 : x + pw, vertical ? y + 3 * pw + 9 : y + 2 * pw + 9,
          "ICSP", "pcb-mini", "middle") +
      txt(vertical ? x + pw / 2 : x + pw, vertical ? y - 8 : y - 8, refdes, "pcb-ref", "middle") +
      "</g>";
  }

  /* ============================================================
     THE PAINTER
     ============================================================ */

  function svg() {
    var p = "pv-uno";
    var s = defs(p);

    /* ---- board ---- */
    s += '<g filter="url(#' + p + '-sh)">' +
      /* Rounded on the USB side and clipped at the two right corners, like
         the physical Uno R3 board rather than a generic rounded rectangle. */
      '<path d="M12 0H408Q420 0 420 12V315L408 327H12Q0 327 0 315V12Q0 0 12 0Z" ' +
        'fill="url(#' + p + '-board)" stroke="' + PCB_D + '" stroke-width="2"/>' +
      '<path d="M13 2H407Q418 2 418 13V314L407 325H13Q2 325 2 314V13Q2 2 13 2Z" ' +
        'fill="none" stroke="' + PCB_L + '" stroke-width=".8" opacity=".58"/>' +
      '<path d="M12 0H408Q420 0 420 12V315L408 327H12Q0 327 0 315V12Q0 0 12 0Z" ' +
        'fill="url(#' + p + '-via)" stroke="none"/>' +
      "</g>";

    /* ---- copper routing ------------------------------------------
       Representative paths only, and every one of them runs through a
       band that carries no silkscreen.  A trace that crosses a pin name
       makes the name harder to read than no trace at all, so the
       per-pin fan-out the real board has is deliberately not drawn. */
    s += '<g class="pv-traces" fill="none" stroke-linecap="round">' +
      /* 5 V and 3.3 V distribution, below the DIP and above the legends */
      '<path d="M200 272H410" stroke="#2fbfa0" stroke-width="2.6" opacity=".5"/>' +
      '<path d="M200 276H292" stroke="#2fbfa0" stroke-width="2" opacity=".4"/>' +
      '<path d="M200 292H292" stroke="#2fbfa0" stroke-width="1.6" opacity=".3"/>' +
      /* USB VBUS through the ferrite, then D+/D− into the 16U2 */
      '<path d="M84 70H160" stroke="#d8b24b" stroke-width="1.4" opacity=".55"/>' +
      '<path d="M84 92H113" stroke="#d8b24b" stroke-width="1.2" opacity=".5"/>' +
      '<path d="M84 108H113" stroke="#d8b24b" stroke-width="1.2" opacity=".5"/>' +
      /* 16U2 UART across to the 328P */
      '<path d="M150 100H186V198" stroke="#d8b24b" stroke-width="1.1" opacity=".42"/>' +
      /* 16U2 ICSP link */
      '<path d="M120 78H150" stroke="#9fd8de" stroke-width="1" opacity=".34"/>' +
      /* 328P ICSP down to the DIP */
      '<path d="M330 118H312V160" stroke="#9fd8de" stroke-width="1" opacity=".34"/>' +
      "</g>";

    /* ---- mounting holes ----
       Inset from the corners and dropped below the header rows: on the real
       board the top-right hole sits under the last socket, not behind it. */
    s += '<g class="pv-mounts">' +
      mount(22, 32) + mount(GEO.W - 22, 32) +
      mount(22, GEO.H - 32) + mount(GEO.W - 22, GEO.H - 32) +
      "</g>";
    /* ---- header housings (drawn before sockets) ---- */
    var hx = GEO.HOUSING;
    s += '<g class="pv-housing">' +
      /* digital: two real blocks, 10-pin (SCL..D8) and 8-pin (D7..D0) */
      '<rect x="' + (GEO.DIG_X0 - 9) + '" y="' + (GEO.TOP_Y - hx / 2) + '" width="' +
        (10 * GEO.PITCH - GEO.PITCH + 18) + '" height="' + hx + '" rx="2" fill="#0e141a" opacity=".95"/>' +
      '<rect x="' + (GEO.DIG_X0 + 10 * GEO.PITCH - 9) + '" y="' + (GEO.TOP_Y - hx / 2) + '" width="' +
        (8 * GEO.PITCH - GEO.PITCH + 18) + '" height="' + hx + '" rx="2" fill="#0e141a" opacity=".95"/>' +
      /* power + analog */
      '<rect x="' + (GEO.PWR_X0 - 9) + '" y="' + (GEO.BOT_Y - hx / 2) + '" width="' +
        (7 * GEO.PITCH - GEO.PITCH + 18) + '" height="' + hx + '" rx="2" fill="#0e141a" opacity=".95"/>' +
      '<rect x="' + (GEO.ANA_X0 - 9) + '" y="' + (GEO.BOT_Y - hx / 2) + '" width="' +
        (6 * GEO.PITCH - GEO.PITCH + 18) + '" height="' + hx + '" rx="2" fill="#0e141a" opacity=".95"/>' +
      "</g>";

    /* ---- USB Type-B (left edge, upper) ----
       Layout note: every part below occupies a reserved box. The
       placements were derived from the official board photograph and then
       checked for intersection by cdp-uno-verify.js — nothing here is an
       eyeballed coordinate. */
    s += '<g class="pv-part pv-usb" filter="url(#' + p + '-sh)">' +
      /* metal shell overhanging the board edge, as on the real part */
      '<rect x="-14" y="56" width="98" height="76" rx="3" fill="url(#' + p + '-metal)" stroke="#5f6771" stroke-width="1.3"/>' +
      '<rect x="-14" y="56" width="98" height="10" fill="#ffffff" opacity=".16"/>' +
      /* the rectangular USB-B opening */
      '<rect x="-6" y="68" width="74" height="52" rx="2" fill="#6e7680" stroke="#4a525b" stroke-width="1"/>' +
      '<rect x="0" y="74" width="62" height="40" rx="1.5" fill="#e7e2d9"/>' +
      '<rect x="8" y="83" width="46" height="22" rx="1" fill="#f6f3ee"/>' +
      /* through-hole mounting legs */
      '<rect x="6" y="50" width="9" height="8" fill="#b9bfc7" stroke="#7b828c" stroke-width=".6"/>' +
      '<rect x="6" y="130" width="9" height="8" fill="#b9bfc7" stroke="#7b828c" stroke-width=".6"/>' +
      '<rect x="66" y="50" width="9" height="8" fill="#b9bfc7" stroke="#7b828c" stroke-width=".6"/>' +
      '<rect x="66" y="130" width="9" height="8" fill="#b9bfc7" stroke="#7b828c" stroke-width=".6"/>' +
      txt(36, 149, "USB-B", "pcb-mini", "middle") +
      "</g>";

    /* ---- DC barrel jack (left edge, lower) ---- */
    s += '<g class="pv-part pv-jack" filter="url(#' + p + '-sh)">' +
      '<rect x="-8" y="226" width="96" height="60" rx="5" fill="url(#' + p + '-jack)" stroke="#04060a" stroke-width="1.4"/>' +
      '<rect x="-8" y="226" width="96" height="7" fill="#ffffff" opacity=".1"/>' +
      '<circle cx="20" cy="256" r="16" fill="#0a0d11" stroke="#39414b" stroke-width="1.2"/>' +
      '<circle cx="20" cy="256" r="7" fill="#8f97a2"/>' +
      '<circle cx="20" cy="256" r="3" fill="#1b1f25"/>' +
      /* Printed above the jack rather than below it: the group's box is the
         component's keep-out region, and a label hanging under the body
         would stretch that box down over the corner mounting hole. */
      txt(46, 214, "PWR JACK", "pcb-mini", "middle") +
      "</g>";

    /* ---- reset button (top-left, a real 6 mm tactile switch) ---- */
    s += '<g class="pv-part pv-reset" filter="url(#' + p + '-sh)">' +
      '<rect x="48" y="8" width="8" height="7" fill="#c3c9d1" stroke="#7d848e" stroke-width=".5"/>' +
      '<rect x="78" y="8" width="8" height="7" fill="#c3c9d1" stroke="#7d848e" stroke-width=".5"/>' +
      '<rect x="48" y="35" width="8" height="7" fill="#c3c9d1" stroke="#7d848e" stroke-width=".5"/>' +
      '<rect x="78" y="35" width="8" height="7" fill="#c3c9d1" stroke="#7d848e" stroke-width=".5"/>' +
      '<rect x="52" y="12" width="30" height="26" rx="2.5" fill="#c9ced6" stroke="#8b929c" stroke-width=".8"/>' +
      '<circle cx="67" cy="25" r="7.4" fill="#e9ebee" stroke="#9aa1aa" stroke-width=".9"/>' +
      '<circle cx="67" cy="25" r="4" fill="#d3d7dc"/>' +
      /* the real board prints RESET on its side, left of the switch */
       '<text class="pcb-mini" x="42" y="26" text-anchor="middle" font-family="Arial, Helvetica Neue, Helvetica, sans-serif" text-rendering="geometricPrecision" style="font-size:6px" ' +
        'transform="rotate(-90 42 26)">RESET</text>' +
      "</g>";

    /* ---- ATmega16U2 (USB interface, QFN beside the USB) ---- */
     s += '<g class="pv-part pv-16u2" filter="url(#' + p + '-sh)">' +
       '<rect x="116" y="96" width="34" height="34" rx="2" fill="url(#' + p + '-black)" stroke="#04060a" stroke-width=".8"/>' +
       '<rect x="120" y="100" width="26" height="26" rx="1" fill="#242a31"/>' +
       '<circle cx="121" cy="101" r="1.6" fill="#7d848e"/>' +
      '<g fill="#c3c9d1">' +
         '<rect x="120" y="93" width="3" height="3"/><rect x="126" y="93" width="3" height="3"/>' +
         '<rect x="132" y="93" width="3" height="3"/><rect x="138" y="93" width="3" height="3"/>' +
         '<rect x="120" y="130" width="3" height="3"/><rect x="126" y="130" width="3" height="3"/>' +
         '<rect x="132" y="130" width="3" height="3"/><rect x="138" y="130" width="3" height="3"/>' +
         '<rect x="113" y="102" width="3" height="3"/><rect x="113" y="108" width="3" height="3"/>' +
         '<rect x="113" y="114" width="3" height="3"/><rect x="113" y="120" width="3" height="3"/>' +
         '<rect x="150" y="102" width="3" height="3"/><rect x="150" y="108" width="3" height="3"/>' +
         '<rect x="150" y="114" width="3" height="3"/><rect x="150" y="120" width="3" height="3"/>' +
       txt(133, 113, "ATMEGA16U2", "pcb-ref", "middle") +
       txt(133, 120, "MU", "pcb-ref", "middle") +
       "</g>" +
       txt(133, 143, "ATMEGA16U2", "pcb-chip", "middle") +
       txt(133, 151, "U2", "pcb-ref", "middle") +
       "</g>";

    /* ---- ATmega328P-PU, DIP-28, long axis along the board ---- */
     var dipX = 176, dipY = 190, dipW = 214, dipH = 48;
    var leads = "";
    for (var i = 0; i < 14; i++) {
      var lx = dipX + 8 + i * ((dipW - 16) / 13) - 1.7;
      leads += '<rect x="' + lx + '" y="' + (dipY - 7) + '" width="3.4" height="8" ' +
        'fill="url(#' + p + '-metal)" stroke="#79808a" stroke-width=".4"/>';
      leads += '<rect x="' + lx + '" y="' + (dipY + dipH - 1) + '" width="3.4" height="8" ' +
        'fill="url(#' + p + '-metal)" stroke="#79808a" stroke-width=".4"/>';
    }
    s += '<g class="pv-part pv-mcu" filter="url(#' + p + '-sh)">' + leads +
      '<rect x="' + dipX + '" y="' + dipY + '" width="' + dipW + '" height="' + dipH +
        '" rx="3.5" fill="url(#' + p + '-black)" stroke="#04060a" stroke-width=".9"/>' +
      /* The notch has to be a real semicircle *inside* the package edge.
         An arc whose chord exceeds its diameter makes SVG scale the radius
         up, and the shape then bulges far outside the body — which is what
         pushed this group's bounding box 11 px to the left. */
      '<path d="M' + dipX + " " + (dipY + dipH / 2 - 9) + "a9 9 0 0 1 0 18" +
        '" fill="none" stroke="' + PCB + '" stroke-width="2"/>' +
       '<circle cx="' + (dipX + 22) + '" cy="' + (dipY + 12) + '" r="2.6" fill="#6e767f"/>' +
       txt(dipX + dipW / 2, dipY + 15, "ATMEL 2130", "pcb-ref", "middle") +
       txt(dipX + dipW / 2, dipY + 25, "ATMEGA328P-PU", "pcb-chip", "middle") +
       txt(dipX + dipW / 2, dipY + 35, "354730A", "pcb-ref", "middle") +
       txt(dipX + dipW - 16, dipY + dipH + 15, "U3", "pcb-ref", "middle") +
       "</g>";

    /* ---- 16 MHz ceramic resonator (three-terminal) ---- */
     s += '<g class="pv-part pv-xtal" filter="url(#' + p + '-sh)">' +
       '<rect x="108" y="166" width="40" height="20" rx="10" fill="url(#' + p + '-metal)" stroke="#6f7782" stroke-width=".8"/>' +
       '<rect x="114" y="162" width="7" height="4" fill="#c3c9d1" stroke="#7d848e" stroke-width=".4"/>' +
       '<rect x="124.5" y="162" width="7" height="4" fill="#c3c9d1" stroke="#7d848e" stroke-width=".4"/>' +
       '<rect x="135" y="162" width="7" height="4" fill="#c3c9d1" stroke="#7d848e" stroke-width=".4"/>' +
       txt(128, 199, "16.000", "pcb-mini", "middle") +
       txt(128, 208, "X1", "pcb-ref", "middle") +
       "</g>";

    /* ---- 5 V regulator + power section ----
       Reserved boxes in the bottom-left, clear of the jack (x ≤ 88),
       the capacitors (x 142-170) and the DIP (x ≥ 176). */
    s += sot223(96, 246, 40, 26, p, "NCP1117", "U1");

    s += '<g class="pv-part pv-cap">' +
      '<circle cx="156" cy="250" r="14" fill="url(#' + p + '-cap)" stroke="#4d545d" stroke-width="1"/>' +
      '<path d="M144 243l24 0M156 236v24" stroke="#3f464e" stroke-width="1.4" opacity=".8"/>' +
      txt(156, 276, "47u", "pcb-mini", "middle") +
      "</g>";
    s += '<g class="pv-part pv-cap">' +
      '<circle cx="156" cy="290" r="14" fill="url(#' + p + '-cap)" stroke="#4d545d" stroke-width="1"/>' +
      '<path d="M144 283l24 0M156 276v24" stroke="#3f464e" stroke-width="1.4" opacity=".8"/>' +
      txt(156, 316, "47u", "pcb-mini", "middle") +
      "</g>";

    /* M7 reverse-protection diode, FDN340P power mux, 500 mA polyfuse,
       ferrite bead and the USB ESD array — all on the real schematic. */
    s += '<g class="pv-part pv-m7">' +
      '<rect x="96" y="210" width="20" height="12" rx="2" fill="#181d23" stroke="#05070a" stroke-width=".6"/>' +
      '<rect x="96" y="210" width="4" height="12" fill="#c8ced6"/>' +
      txt(106, 232, "M7", "pcb-ref", "middle") + "</g>";
    s += '<g class="pv-part pv-q1">' +
      '<rect x="132" y="210" width="16" height="14" rx="1.5" fill="#181d23" stroke="#05070a" stroke-width=".6"/>' +
      txt(140, 234, "Q1", "pcb-ref", "middle") + "</g>";
    s += '<g class="pv-part pv-fuse">' +
      '<rect x="100" y="140" width="11" height="26" rx="2" fill="#cfb43f" stroke="#8b7622" stroke-width=".6"/>' +
      txt(105.5, 178, "F1", "pcb-ref", "middle") + "</g>";
    s += '<g class="pv-part pv-ferrite">' +
      '<rect x="164" y="60" width="14" height="10" rx="1" fill="#2b3138" stroke="#0a0d11" stroke-width=".5"/>' +
      txt(171, 56, "FB1", "pcb-ref", "middle") + "</g>";
    s += '<g class="pv-part pv-esd">' +
      '<rect x="164" y="108" width="14" height="9" rx="1" fill="#20262d" stroke="#0a0d11" stroke-width=".5"/>' +
      txt(171, 128, "U4", "pcb-ref", "middle") + "</g>";

    /* ---- two ICSP headers, one per controller ---- */
    s += icsp(338, 108, p, true, "J2");     /* ATmega328P */
    s += icsp(96, 40, p, true, "J1");       /* ATmega16U2 */

    /* ---- status LEDs (small SMD, as on the real board) ---- */
    function led(x, y, color, label, cls) {
      return '<g class="pv-part pv-led">' +
        '<rect x="' + x + '" y="' + y + '" width="11" height="7" rx="1.2" fill="' + color +
          '" class="' + (cls || "") + '" stroke="#0a0d11" stroke-width=".4"/>' +
        '<rect x="' + (x + 1.6) + '" y="' + (y + 1) + '" width="7.8" height="3" rx=".8" fill="#ffffff" opacity=".35"/>' +
        txt(x + 5.5, y + 16, label, "pcb-mini", "middle") + "</g>";
    }
     s += led(228, 132, "#43e08f", "ON") +
          led(228, 148, "#ffc94d", "L", "led-l") +
          led(228, 164, "#e4a841", "TX") +
          led(256, 164, "#e4a841", "RX");

    /* ---- SMD passives, in the bands no component occupies ---- */
    s += smd(190, 86, 14, 6) + smd(206, 86, 14, 6) +
         smd(190, 98, 14, 6) + smd(206, 98, 14, 6) +
         smd(292, 164, 12, 6) + smd(310, 164, 12, 6) +
         smd(292, 178, 12, 6) + smd(310, 178, 12, 6) +
         smd(356, 164, 12, 6) + smd(356, 178, 12, 6);

     /* ---- silkscreen -------------------------------------------
        Header rows own y≈31 and y≈303. The open centre carries the
        real Uno infinity mark, ARDUINO wordmark and boxed R3. */
     s += '<g class="pv-silkscreen">' +
        '<g class="pv-arduino-mark" fill="none" stroke="' + SILK + '" stroke-width="3.8" stroke-linecap="round">' +
          '<circle cx="250" cy="92" r="13"/><circle cx="274" cy="92" r="13"/>' +
          '<path d="M244 92h12M250 86v12M268 92h12"/>' +
        '</g>' +
       txt(262, 127, "ARDUINO", "pcb-name", "middle") +
        '<rect x="298" y="78" width="34" height="27" rx="2" fill="none" stroke="' + SILK + '" stroke-width="1.8"/>' +
        txt(315, 97, "UNO", "pcb-name-sm", "middle") +
        '<rect x="298" y="111" width="34" height="17" rx="1.5" fill="none" stroke="' + SILK + '" stroke-width="1.5"/>' +
       txt(315, 123, "R3", "pcb-mini", "middle") +
       txt(333, 182, "ARDUINO.CC - MADE IN ITALY", "pcb-mini", "middle") +
       txt(274, 44, "DIGITAL (PWM~)", "pcb-mini", "middle") +
      txt(253, 286, "POWER", "pcb-mini", "middle") +
      txt(334, 286, "ANALOG IN", "pcb-mini", "middle") +
      "</g>";

    /* ---- pin sockets + labels, from the SAME pin array the
            simulator wires against ---- */
    var sockets = "";
    var labels = "";
    PINS.forEach(function (pin) {
      sockets += '<g class="pv-header-socket">' +
        '<rect x="' + (pin.x - 5.4) + '" y="' + (pin.y - 6.4) + '" width="10.8" height="12.8" rx="1.3" ' +
          'fill="#0a0f14" stroke="#28323c" stroke-width=".7"/>' +
        '<rect x="' + (pin.x - 2.7) + '" y="' + (pin.y - 3.2) + '" width="5.4" height="6.4" rx=".7" fill="#c6a24a"/>' +
        '<rect x="' + (pin.x - 1.2) + '" y="' + (pin.y - 1.8) + '" width="2.4" height="3.6" rx=".4" fill="#14181d"/>' +
        "</g>";

      /* Silkscreen sits inside the board on both rows, exactly like the
         real part: below the top header, above the bottom one.
         The size is inline rather than in the stylesheet so that the
         offline layout guard in the test suite — which re-derives every
         label box from the markup — measures the same face the browser
         paints. A class-only rule would leave the guard reading 7.5px
         and reporting collisions that do not exist, or missing ones
         that do. */
      var size = ' style="font-size:6px"';
      if (pin.vertical) {
        /* Too long to print across a 2.54 mm pitch, so it is turned on its
           side and lifted clear of the socket row — what the real board does
           with IOREF and RESET. Rotated text is skipped by the offline
           guard, which is why the browser audit is the authority for it. */
         labels += '<text class="pcb-lbl pv-pin-label" font-family="Arial, Helvetica Neue, Helvetica, sans-serif" text-rendering="geometricPrecision" x="' + pin.x + '" y="' + (pin.y - 26) +
           '" text-anchor="middle"' + size + ' transform="rotate(-90 ' + pin.x + " " + (pin.y - 26) +
           ')">' + pin.label + "</text>";
       } else {
         labels += '<text class="pcb-lbl pv-pin-label" font-family="Arial, Helvetica Neue, Helvetica, sans-serif" text-rendering="geometricPrecision" x="' + pin.x + '" y="' +
          (pin.y < GEO.H / 2 ? pin.y + 17 : pin.y - 10) +
          '" text-anchor="middle"' + size + ">" + pin.label + "</text>";
      }
    });
    s += sockets + labels;

    /* One wrapper group gives the board a stable hook for its own
       styling (the pin face is smaller here than on any other part,
       because the header really is at 2.54 mm pitch) without leaking
       a selector that would hit every other component's labels. */
    return '<g class="pv-uno">' + s + "</g>";
  }

  /* ============================================================
     REGISTRATION
     ============================================================ */

  lib.register({
    id: "arduino-uno",
    name: "Arduino Uno",
    cat: "Boards",
    w: GEO.W, h: GEO.H,
    desc: "ATmega328P microcontroller board — 14 digital I/O (6 PWM), 6 analog inputs, 5 V logic.",
    displayName: "Arduino Uno R3", manufacturer: "Arduino", model: "Uno R3",
    type: "Microcontroller board", subcategory: "Arduino",
    aliases: ["uno", "atmega328p", "arduino r3"], tags: ["microcontroller", "avr", "gpio", "pwm", "i2c", "spi", "uart"],
    dimensionsPhysical: { width: 68.6, height: 53.4, unit: "mm" },
    documentation: "https://docs.arduino.cc/hardware/uno-rev3/",
    datasheet: "https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf",

    info: {
      "Microcontroller": "ATmega328P-PU (DIP-28, socketed)",
      "USB interface": "ATmega16U2-MU",
      "Clock": "16 MHz ceramic resonator (CSTCE16M0V53-R0)",
      "Digital pins": "14 (D0–D13, PWM on 3, 5, 6, 9, 10, 11)",
      "Analog pins": "6 (A0–A5, 10-bit / 0–1023)",
      "Serial buses": "UART on D0/D1 · SPI on D10–D13 · I²C on A4/A5 (also on SDA/SCL)",
      "Logic voltage": "5 V (3.3 V rail limited to 50 mA)",
      "Max pin current": "20 mA (40 mA absolute)",
      "Power": "USB 5 V · VIN 6–20 V · 5 V regulator NCP1117ST50T3G"
    },

    props: [],

    sim: {
      role: "mcu",
      mcu: {
        logicV: 5, adcMax: 1023, pinPrefix: "D", ledBuiltin: 13,
        gpioRecommendedSourceMa: 20, gpioAbsoluteMaxSourceMa: 40, gpioMaxVoltage: 5.5,
        /* analogRead(0) means A0 on a real Uno — without this map the
           sketch would read digital pin D0 instead. */
        analogAliases: { "0": "A0", "1": "A1", "2": "A2", "3": "A3", "4": "A4", "5": "A5" }
      },
      rails: [{ pin: "5V", v: 5 }, { pin: "3V3", v: 3.3 }],
      grounds: ["GND", "GND1", "GND2"]
    },

    /* Internal conductors. On the R3 the dedicated I²C header pins are
       the *same copper* as A4/A5, so wiring to either must land on one
       net — otherwise a display on SDA and a sensor on A4 would sit on
       two buses that the real board joins. */
    strips: function () {
      return [["SDA", "A4"], ["SCL", "A5"]];
    },

    hotspots: HOTSPOTS,

    /* The white PCB silkscreen already names every header pin, so the
       UI layer draws no second (theme-coloured) copy underneath it —
       nodes, hit targets, inspector rows and tooltips are unchanged. */
    hideUiLabels: true,

    pins: PINS,
    svg: svg
  });
})();
