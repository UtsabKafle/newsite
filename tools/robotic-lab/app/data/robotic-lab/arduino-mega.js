/* ============================================================
   NEXORA · Robotic Lab / Arduino Mega 2560 Rev3 — authoritative model
   ------------------------------------------------------------
   ONE definition drives every consumer:

     geometry    → pin positions, hit targets, header pads, holes
     labels      → PCB silkscreen and inspector rows
     identity    → logical name, MCU port, aliases
     capabilities→ PWM / SPI / UART / I²C / ADC
     sim         → role, rails, grounds, internal conductors
     artwork     → the SVG painter below
     hotspots    → the interactive reset button

   The simulator reads the same `pins` array the renderer draws from, so a
   visible pin can never sit somewhere its wire does not.

   SOURCES OF TRUTH (verified against official Arduino material)
   ------------------------------------------------------------
   · Official pinout  https://content.arduino.cc/assets/Pinout-Mega2560rev3_latest.pdf
       The drawing is vertical with the USB at the top.  Its RIGHT column runs
       D21/SCL, D20/SDA, AREF, GND, ~D13 … ~D0, then D14/TX3 … D21/SCL, so with
       the USB on the left the top edge reads
         SCL SDA AREF GND D13 D12 … D1 D0 D14 D15 … D21
       The 32 extra pins sit in TWO columns on the short edge: the inner column
       carries the even numbers 22…52 and the outer column the odd 23…53.
       The left column is the power header (NC, IOREF, RESET, +3V3, +5V, GND,
       GND, VIN) followed by A0…A15.
       MCU ports verified from the same drawing — they are NOT the Uno's:
         D0=PE0 · D1=PE1 · D2=PE4 · D3=PE5 · D4=PG5 · D5=PE3 · D6=PH3 · D7=PH4
         D8=PH5 · D9=PH6 · D10=PB4 · D11=PB5 · D12=PB6 · D13=PB7
         D14=PJ1(TX3) · D15=PJ0(RX3) · D16=PH1(TX2) · D17=PH0(RX2)
         D18=PD3(TX1) · D19=PD2(RX1) · D20=PD1(SDA) · D21=PD0(SCL)
         D22…D29 = PA0…PA7 · D30…D37 = PC7…PC0 · D38=PD7 · D39…D41 = PG2…PG0
         D42…D49 = PL7…PL0 · D50=PB3 · D51=PB2 · D52=PB1 · D53=PB0
         A0…A7 = PF0…PF7 · A8…A15 = PK0…PK7
   · Official schematic  https://content.arduino.cc/assets/MEGA2560_Rev3e_sch.pdf
       IC2 1870_LD1117S50CTR — the 5 V regulator.  NOT the Uno's NCP1117.
       IC5 LP2985-33DBVR   — the 3.3 V regulator
       IC3 ATMEGA2560-15AU — TQFP-100
       IC4 ATMEGA16U2-MU   — USB bridge · IC6 PMV48XP power mux
       Y1 + X1 CSTCE16M0V53-R0 — two 16 MHz ceramic resonators
       MSMF050-2 500 mA polyfuse · M7 diode · two ICSP headers (ICSP, ICSP1)
   · Official board photograph (store product A000067)
       Confirms the top edge order, the 2-column D22…D53 header with even
       numbers inner and odd outer, the USB-B connector, the barrel jack and
       the "DIGITAL" / "POWER" / "ANALOG IN" / "COMMUNICATION" silkscreen.
   ============================================================ */

(function () {
  "use strict";

  var lib = window.NXData && window.NXData.rlComponents;
  if (!lib) return;

  /* ============================================================
     GEOMETRY — every coordinate in this file derives from here.
     ============================================================ */

  var GEO = {
    W: 610, H: 320,          /* real board 101.6 × 53.3 mm at 6 px/mm */
    PITCH: 15.24,            /* 2.54 mm header pitch */
    R: 5,                    /* corner radius */

    TOP_Y: 9, TOP_X0: 40,    /* the 26-pin communication + digital row */

    RIGHT_XI: 556,           /* inner column: the even numbers 22…52 */
    RIGHT_XO: 571.24,        /* outer column: the odd numbers 23…53 */
    RIGHT_Y0: 40,
    RIGHT_ROWS: 16,
    RIGHT_GND_Y: 283.8,      /* the lone ground below the pair */

    BOT_Y: 311,              /* power + analog row, near the lower long edge */
    PWR_X0: 40,
    ANA_X0: 180,

    LABEL_TOP_Y: 21.5,
    LABEL_BOT_Y: 298,
    LABEL_PX: 4.6,          /* sized to clear at the 2.54 mm header pitch, as on the Nano */

    HOLE_R: 5.5
  };

  /* ============================================================
     THE PIN TABLE
     ============================================================ */

  /* Top edge — USB on the left. */
  var TOP = [
    { id: "SCL", label: "SCL", mcu: "PD0", type: "signal", cap: { i2c: "SCL" },
      aliases: ["D21"], about: "I²C clock — the same net as D21" },
    { id: "SDA", label: "SDA", mcu: "PD1", type: "signal", cap: { i2c: "SDA" },
      aliases: ["D20"], about: "I²C data — the same net as D20" },
    { id: "AREF", label: "AREF", mcu: "AREF", type: "analog", cap: { aref: true },
      about: "Analog reference input for the ADC" },
    { id: "GND", label: "GND", mcu: "GND", type: "gnd", cap: { gnd: true },
      about: "Common ground" },

    { id: "D13", label: "13", mcu: "PB7", type: "signal", cap: { pwm: true, spi: "SCK", led: "L" },
      about: "Onboard L LED" },
    { id: "D12", label: "12", mcu: "PB6", type: "signal", cap: { pwm: true } },
    { id: "D11", label: "11", mcu: "PB5", type: "signal", cap: { pwm: true } },
    { id: "D10", label: "10", mcu: "PB4", type: "signal", cap: { pwm: true } },
    { id: "D9",  label: "9",  mcu: "PH6", type: "signal", cap: { pwm: true } },
    { id: "D8",  label: "8",  mcu: "PH5", type: "signal", cap: { pwm: true } },
    { id: "D7",  label: "7",  mcu: "PH4", type: "signal", cap: { pwm: true } },
    { id: "D6",  label: "6",  mcu: "PH3", type: "signal", cap: { pwm: true } },
    { id: "D5",  label: "5",  mcu: "PE3", type: "signal", cap: { pwm: true } },
    { id: "D4",  label: "4",  mcu: "PG5", type: "signal", cap: { pwm: true } },
    { id: "D3",  label: "3",  mcu: "PE5", type: "signal", cap: { pwm: true, interrupt: "INT5" } },
    { id: "D2",  label: "2",  mcu: "PE4", type: "signal", cap: { pwm: true, interrupt: "INT4" } },
    { id: "D1",  label: "1",  mcu: "PE1", type: "signal", cap: { uart: "TX0" },
      aliases: ["TX"], about: "Serial0 transmit — to the ATmega16U2" },
    { id: "D0",  label: "0",  mcu: "PE0", type: "signal", cap: { uart: "RX0" },
      aliases: ["RX"], about: "Serial0 receive — from the ATmega16U2" },

    { id: "D14", label: "14", mcu: "PJ1", type: "signal", cap: { uart: "TX3" } },
    { id: "D15", label: "15", mcu: "PJ0", type: "signal", cap: { uart: "RX3" } },
    { id: "D16", label: "16", mcu: "PH1", type: "signal", cap: { uart: "TX2" } },
    { id: "D17", label: "17", mcu: "PH0", type: "signal", cap: { uart: "RX2" } },
    { id: "D18", label: "18", mcu: "PD3", type: "signal", cap: { uart: "TX1" } },
    { id: "D19", label: "19", mcu: "PD2", type: "signal", cap: { uart: "RX1" } },
    { id: "D20", label: "20", mcu: "PD1", type: "signal", cap: { i2c: "SDA" },
      aliases: ["SDA"], about: "I²C data — the same net as the SDA header pin" },
    { id: "D21", label: "21", mcu: "PD0", type: "signal", cap: { i2c: "SCL" },
      aliases: ["SCL"], about: "I²C clock — the same net as the SCL header pin" }
  ];

  /* Right edge, inner column — the even numbers. */
  var RIGHT_EVEN = [
    { id: "D22", mcu: "PA0", type: "signal" }, { id: "D24", mcu: "PA2", type: "signal" },
    { id: "D26", mcu: "PA4", type: "signal" }, { id: "D28", mcu: "PA6", type: "signal" },
    { id: "D30", mcu: "PC7", type: "signal" }, { id: "D32", mcu: "PC5", type: "signal" },
    { id: "D34", mcu: "PC3", type: "signal" }, { id: "D36", mcu: "PC1", type: "signal" },
    { id: "D38", mcu: "PD7", type: "signal" }, { id: "D40", mcu: "PG1", type: "signal" },
    { id: "D42", mcu: "PL7", type: "signal" }, { id: "D44", mcu: "PL5", type: "signal", pwm: true },
    { id: "D46", mcu: "PL3", type: "signal", pwm: true }, { id: "D48", mcu: "PL1", type: "signal" },
    { id: "D50", mcu: "PB3", type: "signal", spi: "MISO" },
    { id: "D52", mcu: "PB1", type: "signal", spi: "SCK" }
  ];

  /* Right edge, outer column — the odd numbers. */
  var RIGHT_ODD = [
    { id: "D23", mcu: "PA1", type: "signal" }, { id: "D25", mcu: "PA3", type: "signal" },
    { id: "D27", mcu: "PA5", type: "signal" }, { id: "D29", mcu: "PA7", type: "signal" },
    { id: "D31", mcu: "PC6", type: "signal" }, { id: "D33", mcu: "PC4", type: "signal" },
    { id: "D35", mcu: "PC2", type: "signal" }, { id: "D37", mcu: "PC0", type: "signal" },
    { id: "D39", mcu: "PG2", type: "signal" }, { id: "D41", mcu: "PG0", type: "signal" },
    { id: "D43", mcu: "PL6", type: "signal" }, { id: "D45", mcu: "PL4", type: "signal", pwm: true },
    { id: "D47", mcu: "PL2", type: "signal" }, { id: "D49", mcu: "PL0", type: "signal" },
    { id: "D51", mcu: "PB2", type: "signal", spi: "MOSI" },
    { id: "D53", mcu: "PB0", type: "signal", spi: "SS" }
  ];

  /* Bottom edge — the power header, then the analog inputs. */
  var POWER = [
    { id: "NC", label: "NC", mcu: "NC", type: "nc", hidden: true,
      about: "Not connected on the Mega 2560 Rev3 — occupies a header slot" },
    { id: "IOREF", mcu: "IOREF", type: "power", cap: { power: "IOREF" },
      about: "Logic-level reference for shields (5 V on this board)" },
    { id: "RESET", label: "RESET", mcu: "RESET", type: "signal", cap: { reset: true },
      aliases: ["RST"], about: "Active-low reset — the same signal the reset button drives" },
    { id: "3V3", label: "3V3", mcu: "3V3", type: "power", cap: { power: "3V3", max: "50 mA" },
      about: "3.3 V rail from the LP2985 regulator" },
    { id: "5V", label: "5V", mcu: "5V", type: "power", cap: { power: "5V" },
      about: "Regulated 5 V rail" },
    { id: "GND1", label: "GND", mcu: "GND", type: "gnd", cap: { gnd: true }, about: "Common ground" },
    { id: "GND2", label: "GND", mcu: "GND", type: "gnd", cap: { gnd: true }, about: "Common ground" },
    { id: "VIN", mcu: "VIN", type: "power", cap: { power: "VIN", max: "7–12 V" },
      about: "External supply input — feeds the LD1117 regulator" }
  ];

  var ANALOG = [
    { id: "A0", mcu: "PF0" }, { id: "A1", mcu: "PF1" }, { id: "A2", mcu: "PF2" },
    { id: "A3", mcu: "PF3" }, { id: "A4", mcu: "PF4" }, { id: "A5", mcu: "PF5" },
    { id: "A6", mcu: "PF6" }, { id: "A7", mcu: "PF7" }, { id: "A8", mcu: "PK0" },
    { id: "A9", mcu: "PK1" }, { id: "A10", mcu: "PK2" }, { id: "A11", mcu: "PK3" },
    { id: "A12", mcu: "PK4" }, { id: "A13", mcu: "PK5" }, { id: "A14", mcu: "PK6" },
    { id: "A15", mcu: "PK7" }
  ];

  function make(p, x, y) {
    var cap = p.cap || {};
    if (p.pwm) cap.pwm = true;
    if (p.spi) cap.spi = p.spi;
    if (/^A\d+$/.test(p.id)) cap.adc = true;
    var defType = p.type || (/^A\d+$/.test(p.id) ? "analog" : "signal");
    var cat = p.type === "power" || p.type === "gnd" ? "power"
      : (/^A\d+$/.test(p.id) || p.id === "AREF") ? "analog"
      : p.type === "nc" ? "nc"
      : "digital";
    /* GND pins share the "GND" silkscreen label, as on the real board.
       RESET reads "RESET", 3V3 reads "3V3" — not the abbreviated forms. */
    var label = p.label;
    if (!label) {
      if (p.type === "gnd") label = "GND";
      else if (p.type === "power") label = p.id;
      else label = p.id;
    }
    return {
      id: p.id,
      label: label,
      x: x, y: y,
      type: defType,
      logicalName: p.id,
      mcuPin: p.mcu,
      category: cat,
      electricalType: defType,
      capabilities: cap,
      aliases: p.aliases || [],
      about: p.about || "",
      pwm: !!cap.pwm,
      hidden: !!p.hidden,
      hit: GEO.PITCH / 2 - 1
    };
  }

  var PINS = [];
  TOP.forEach(function (p, i) { PINS.push(make(p, GEO.TOP_X0 + i * GEO.PITCH, GEO.TOP_Y)); });
  RIGHT_EVEN.forEach(function (p, i) { PINS.push(make(p, GEO.RIGHT_XI, GEO.RIGHT_Y0 + i * GEO.PITCH)); });
  RIGHT_ODD.forEach(function (p, i) { PINS.push(make(p, GEO.RIGHT_XO, GEO.RIGHT_Y0 + i * GEO.PITCH)); });
  PINS.push(make({ id: "GND3", label: "GND", mcu: "GND", type: "gnd",
    about: "Common ground" }, GEO.RIGHT_XI, GEO.RIGHT_GND_Y));
  POWER.forEach(function (p, i) { PINS.push(make(p, GEO.PWR_X0 + i * GEO.PITCH, GEO.BOT_Y)); });
  ANALOG.forEach(function (p, i) { PINS.push(make(p, GEO.ANA_X0 + i * GEO.PITCH, GEO.BOT_Y)); });

  /* ============================================================
     HOTSPOTS — interactive artwork that is not a pin.
     ============================================================ */

  var RESET_BTN = { x: 155, y: 55, w: 22, h: 22 };
  var HOTSPOTS = [
    { id: "reset", action: "reset",
      x: RESET_BTN.x - 2, y: RESET_BTN.y - 2, w: RESET_BTN.w + 4, h: RESET_BTN.h + 4,
      label: "Arduino Mega 2560 reset button" }
  ];

  /* ============================================================
     ARTWORK
     ============================================================ */

  var PCB = "#176fa5";        /* Arduino blue solder mask */
  var PCB_D = "#0b416c";
  var PCB_L = "#4a98c8";
  var SILK = "#e9f6f7";

  function defs(p) {
    return (
      "<defs>" +
        '<linearGradient id="' + p + '-metal" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#f3f5f7"/><stop offset=".24" stop-color="#9aa3ae"/>' +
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
        '<pattern id="' + p + '-via" width="10" height="10" patternUnits="userSpaceOnUse">' +
          '<circle cx="2" cy="2" r=".6" fill="#ffffff" opacity=".05"/>' +
          '<circle cx="7" cy="7" r=".5" fill="#000000" opacity=".07"/>' +
        "</pattern>" +
        '<filter id="' + p + '-sh" x="-30%" y="-30%" width="160%" height="170%">' +
          '<feDropShadow dx="0" dy="1.3" stdDeviation="1.3" flood-color="#000" flood-opacity=".32"/>' +
        "</filter>" +
      "</defs>"
    );
  }

  function txt(x, y, s, cls, anchor, extra) {
    return '<text class="' + cls + '" x="' + x + '" y="' + y +
      '" text-anchor="' + (anchor || "middle") + '" font-family="Arial, Helvetica Neue, Helvetica, sans-serif" ' +
      'text-rendering="geometricPrecision"' + (extra || "") + ">" + s + "</text>";
  }

  function mount(x, y) {
    var r = GEO.HOLE_R;
    return '<g class="pv-part pv-mount">' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r + 1) + '" fill="#c8ced6"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r + 0.2) + '" fill="#8b929c"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r - 1.5) + '" fill="#0a1c22"/>' +
      "</g>";
  }

  function smd(x, y, w, h, color) {
    return '<g class="pv-part pv-smd">' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h +
        '" rx=".8" fill="' + (color || "#20262d") + '" stroke="#0a0d11" stroke-width=".45"/>' +
      '<rect x="' + x + '" y="' + y + '" width="1.5" height="' + h + '" fill="#b9bfc8"/>' +
      '<rect x="' + (x + w - 1.5) + '" y="' + y + '" width="1.5" height="' + h + '" fill="#b9bfc8"/>' +
      "</g>";
  }

  /* ATmega2560-15AU: TQFP-100, 25 pads per side. */
  function tqfp100(cx, cy, size, p) {
    var half = size / 2, pad = 3.6, n = 25, step = size / n;
    var pads = "";
    for (var i = 0; i < n; i++) {
      var o = -half + i * step + step / 2 - pad / 2;
      pads += '<rect x="' + (cx + o) + '" y="' + (cy - half - pad) + '" width="' + pad + '" height="' + pad + '"/>';
      pads += '<rect x="' + (cx + o) + '" y="' + (cy + half) + '" width="' + pad + '" height="' + pad + '"/>';
      pads += '<rect x="' + (cx - half - pad) + '" y="' + (cy + o) + '" width="' + pad + '" height="' + pad + '"/>';
      pads += '<rect x="' + (cx + half) + '" y="' + (cy + o) + '" width="' + pad + '" height="' + pad + '"/>';
    }
    return '<g class="pv-part pv-mcu" filter="url(#' + p + '-sh)">' +
      '<g fill="#c3c9d1">' + pads + "</g>" +
      '<rect x="' + (cx - half) + '" y="' + (cy - half) + '" width="' + size + '" height="' + size +
        '" rx="2" fill="url(#' + p + '-black)" stroke="#04060a" stroke-width=".8"/>' +
      '<circle cx="' + (cx - half + 6) + '" cy="' + (cy - half + 6) + '" r="2.4" fill="#767e87"/>' +
      txt(cx, cy + 2, "ATMEGA2560", "pcb-mega-chip", "middle") +
      txt(cx, cy + 9.5, "2560-15AU", "pcb-mega-chip", "middle") +
      txt(cx, cy + 17, "IC3", "pcb-ref", "middle") +
      "</g>";
  }

  /* QFN-32 style USB bridge. */
  function qfn(cx, cy, size, p, part) {
    var half = size / 2, pad = 3.2, n = 8, step = size / n;
    var pads = "";
    for (var i = 0; i < n; i++) {
      var o = -half + i * step + step / 2 - pad / 2;
      pads += '<rect x="' + (cx + o) + '" y="' + (cy - half - pad) + '" width="' + pad + '" height="' + pad + '"/>';
      pads += '<rect x="' + (cx + o) + '" y="' + (cy + half) + '" width="' + pad + '" height="' + pad + '"/>';
      pads += '<rect x="' + (cx - half - pad) + '" y="' + (cy + o) + '" width="' + pad + '" height="' + pad + '"/>';
      pads += '<rect x="' + (cx + half) + '" y="' + (cy + o) + '" width="' + pad + '" height="' + pad + '"/>';
    }
    return '<g class="pv-part pv-16u2" filter="url(#' + p + '-sh)">' +
      '<g fill="#c3c9d1">' + pads + "</g>" +
      '<rect x="' + (cx - half) + '" y="' + (cy - half) + '" width="' + size + '" height="' + size +
        '" rx="1.5" fill="url(#' + p + '-black)" stroke="#04060a" stroke-width=".7"/>' +
      '<rect x="' + (cx - half + 3) + '" y="' + (cy - half + 3) + '" width="' + (size - 6) +
        '" height="' + (size - 6) + '" rx="1" fill="#242a31"/>' +
      '<circle cx="' + (cx - half + 5) + '" cy="' + (cy - half + 5) + '" r="1.6" fill="#7d848e"/>' +
      txt(cx, cy - 2, "16U2", "pcb-mega-chip", "middle") +
      txt(cx, cy + 5, "MU", "pcb-ref", "middle") +
      txt(cx, cy + size / 2 + 9, part, "pcb-ref", "middle") +
      "</g>";
  }

  /* 2 × 3 ICSP header, three-pin rows along y. */
  function icsp(x, y, p, refdes) {
    var pw = 11;
    var pads = "";
    for (var c = 0; c < 2; c++) {
      for (var r = 0; r < 3; r++) {
        pads += '<circle cx="' + (x + c * pw) + '" cy="' + (y + r * pw) + '" r="2.7" fill="#c6a24a" stroke="#6d5720" stroke-width=".5"/>' +
                '<circle cx="' + (x + c * pw) + '" cy="' + (y + r * pw) + '" r="1.2" fill="#14181d"/>';
      }
    }
    return '<g class="pv-part pv-icsp" filter="url(#' + p + '-sh)">' +
      '<rect x="' + (x - 4.5) + '" y="' + (y - 4.5) + '" width="' + (pw + 9) + '" height="' + (3 * pw + 9) +
        '" rx="1.6" fill="#10161c" stroke="#2b3640" stroke-width=".7"/>' + pads +
      txt(x + pw / 2, y + 3 * pw + 10, "ICSP", "pcb-mini", "middle") +
      txt(x + pw / 2, y - 9, refdes, "pcb-ref", "middle") +
      "</g>";
  }

  /* SOT-223 regulator. */
  function sot223(x, y, w, h, p, part, refdes) {
    var leadW = 3.4, gap = (w - 3 * leadW) / 4, leads = "";
    for (var i = 0; i < 3; i++) {
      leads += '<rect x="' + (x + gap + i * (leadW + gap)) + '" y="' + (y + h) +
        '" width="' + leadW + '" height="5.5" fill="#c3c9d1" stroke="#7d848e" stroke-width=".4"/>';
    }
    return '<g class="pv-part pv-reg" filter="url(#' + p + '-sh)">' +
      '<rect x="' + x + '" y="' + (y - 5) + '" width="' + w + '" height="6" rx="1" ' +
        'fill="url(#' + p + '-metal)" stroke="#767d87" stroke-width=".5"/>' + leads +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1.5" ' +
        'fill="url(#' + p + '-black)" stroke="#04060a" stroke-width=".7"/>' +
      txt(x + w / 2, y + h / 2 + 2.6, part, "pcb-mega-chip", "middle") +
      txt(x + w / 2, y + h + 13, refdes, "pcb-ref", "middle") +
      "</g>";
  }

  /* ============================================================
     THE PAINTER
     ============================================================ */

  function svg() {
    var p = "pv-mega";
    var s = defs(p);

    /* ---- board ---- */
    s += '<g filter="url(#' + p + '-sh)">' +
      /* Rounded on the USB side with the characteristic clipped lower-right
         corners of the full-size Mega PCB. */
      '<path d="M12 0H598Q610 0 610 12V308L598 320H12Q0 320 0 308V12Q0 0 12 0Z" ' +
        'fill="url(#' + p + '-board)" stroke="' + PCB_D + '" stroke-width="1.6"/>' +
      '<path d="M13 2H597Q608 2 608 13V307L597 318H13Q2 318 2 307V13Q2 2 13 2Z" ' +
        'fill="none" stroke="' + PCB_L + '" stroke-width=".7" opacity=".58"/>' +
      '<path d="M12 0H598Q610 0 610 12V308L598 320H12Q0 320 0 308V12Q0 0 12 0Z" ' +
        'fill="url(#' + p + '-via)" stroke="none"/>' +
      "</g>";

    /* ---- copper routing ------------------------------------------
       Representative paths only, each inside a band that carries no
       silkscreen: a trace through a pin name reads worse than none. */
    s += '<g class="pv-traces" fill="none" stroke-linecap="round">' +
      '<path d="M92 78H112" stroke="#d8b24b" stroke-width="1.6" opacity=".55"/>' +
      '<path d="M92 96H112" stroke="#d8b24b" stroke-width="1.4" opacity=".5"/>' +
      '<path d="M92 114H112" stroke="#d8b24b" stroke-width="1.4" opacity=".5"/>' +
      '<path d="M152 100H176V140H250" stroke="#d8b24b" stroke-width="1.2" opacity=".42"/>' +
      '<path d="M180 240H250" stroke="#2fbfa0" stroke-width="2" opacity=".42"/>' +
      '<path d="M400 165H440" stroke="#9fd8de" stroke-width="1" opacity=".4"/>' +
      "</g>";

    /* ---- mounting holes ---- */
    s += '<g class="pv-mounts">' +
      mount(22, 22) + mount(GEO.W - 22, 22) + mount(22, GEO.H - 22) + mount(GEO.W - 22, GEO.H - 22) +
      "</g>";

    /* ---- header housings, drawn before the pads ---- */
    var hx = 20;
    s += '<g class="pv-housing">' +
      /* top: the 26-pin communication + digital row */
      '<rect x="' + (GEO.TOP_X0 - 9) + '" y="' + (GEO.TOP_Y - hx / 2) + '" width="' +
        (25 * GEO.PITCH + 18) + '" height="' + hx + '" rx="2" fill="#0e141a" opacity=".95"/>' +
      /* right: the two-column D22…D53 block */
      '<rect x="' + (GEO.RIGHT_XI - 9) + '" y="' + (GEO.RIGHT_Y0 - hx / 2) + '" width="' +
        (GEO.RIGHT_XO - GEO.RIGHT_XI + 18) + '" height="' + (15 * GEO.PITCH + 18) +
        '" rx="2" fill="#0e141a" opacity=".95"/>' +
      /* bottom: power then analog */
      '<rect x="' + (GEO.PWR_X0 - 9) + '" y="' + (GEO.BOT_Y - hx / 2) + '" width="' +
        (6 * GEO.PITCH + 18) + '" height="' + hx + '" rx="2" fill="#0e141a" opacity=".95"/>' +
      '<rect x="' + (GEO.ANA_X0 - 9) + '" y="' + (GEO.BOT_Y - hx / 2) + '" width="' +
        (15 * GEO.PITCH + 18) + '" height="' + hx + '" rx="2" fill="#0e141a" opacity=".95"/>' +
      "</g>";

    /* ---- USB Type-B (left end, upper) ---- */
    s += '<g class="pv-part pv-usb" filter="url(#' + p + '-sh)">' +
      '<rect x="-16" y="52" width="102" height="82" rx="3" fill="url(#' + p + '-metal)" stroke="#5f6771" stroke-width="1.3"/>' +
      '<rect x="-16" y="52" width="102" height="11" fill="#ffffff" opacity=".16"/>' +
      '<rect x="-8" y="64" width="78" height="58" rx="2" fill="#6e7680" stroke="#4a525b" stroke-width="1"/>' +
      '<rect x="-2" y="70" width="66" height="46" rx="1.5" fill="#e7e2d9"/>' +
      '<rect x="6" y="80" width="50" height="26" rx="1" fill="#f6f3ee"/>' +
      '<g fill="#b9bfc7" stroke="#7b828c" stroke-width=".6">' +
        '<rect x="4" y="46" width="10" height="9"/><rect x="4" y="131" width="10" height="9"/>' +
        '<rect x="70" y="46" width="10" height="9"/><rect x="70" y="131" width="10" height="9"/>' +
      "</g>" +
      txt(35, 152, "USB-B", "pcb-mini", "middle") +
      "</g>";

    /* ---- DC barrel jack (left end, lower) ---- */
    s += '<g class="pv-part pv-jack" filter="url(#' + p + '-sh)">' +
      '<rect x="-10" y="182" width="100" height="62" rx="5" fill="url(#' + p + '-jack)" stroke="#04060a" stroke-width="1.4"/>' +
      '<rect x="-10" y="182" width="100" height="7" fill="#ffffff" opacity=".1"/>' +
      '<circle cx="20" cy="213" r="16" fill="#0a0d11" stroke="#39414b" stroke-width="1.2"/>' +
      '<circle cx="20" cy="213" r="7" fill="#8f97a2"/>' +
      '<circle cx="20" cy="213" r="3" fill="#1b1f25"/>' +
      txt(45, 258, "POWER JACK", "pcb-mini", "middle") +
      "</g>";

    /* ---- ATmega16U2 + its 16 MHz resonator ---- */
    s += qfn(130, 74, 36, p, "ATmega16U2");
    s += '<g class="pv-part pv-xtal">' +
      '<rect x="112" y="104" width="30" height="16" rx="8" fill="url(#' + p + '-metal)" stroke="#6f7782" stroke-width=".7"/>' +
      txt(127, 114, "16MHz", "pcb-ref", "middle", ' fill="#39424c"') +
      "</g>";

    /* ---- reset button ---- */
    s += '<g class="pv-part pv-reset" filter="url(#' + p + '-sh)">' +
      '<rect x="' + RESET_BTN.x + '" y="' + RESET_BTN.y + '" width="' + RESET_BTN.w + '" height="' + RESET_BTN.h +
        '" rx="1.6" fill="#c9ced6" stroke="#8b929c" stroke-width=".7"/>' +
      '<circle cx="' + (RESET_BTN.x + 11) + '" cy="' + (RESET_BTN.y + 11) + '" r="6.6" fill="#e9ebee" stroke="#9aa1aa" stroke-width=".8"/>' +
      '<circle cx="' + (RESET_BTN.x + 11) + '" cy="' + (RESET_BTN.y + 11) + '" r="3.3" fill="#d3d7dc"/>' +
      txt(166, 49, "RESET", "pcb-ref", "middle") +
      "</g>";

    /* ---- 5 V regulator: LD1117S50CTR ---- */
    s += sot223(200, 55, 42, 22, p, "LD1117S50", "IC2");
    /* ---- 3.3 V regulator: LP2985-33DBVR (SOT-23-5) ---- */
    s += '<g class="pv-part pv-reg3">' +
      '<rect x="258" y="58" width="26" height="15" rx="1.2" fill="url(#' + p + '-black)" stroke="#04060a" stroke-width=".6"/>' +
      '<g fill="#c3c9d1">' +
        '<rect x="261" y="73" width="3.4" height="5"/><rect x="269" y="73" width="3.4" height="5"/>' +
        '<rect x="277" y="73" width="3.4" height="5"/>' +
        '<rect x="261" y="53" width="3.4" height="5"/><rect x="269" y="53" width="3.4" height="5"/>' +
      "</g>" +
      txt(271, 68, "33", "pcb-mega-chip", "middle") +
      txt(271, 89, "LP2985", "pcb-ref", "middle") +
      "</g>";

    /* ---- the ATmega2560 in TQFP-100, between the header rows ---- */
    s += tqfp100(342, 172, 88, p);

    /* ---- 16 MHz resonator for the 2560 ---- */
    s += '<g class="pv-part pv-xtal2">' +
      '<rect x="398" y="150" width="34" height="18" rx="9" fill="url(#' + p + '-metal)" stroke="#6f7782" stroke-width=".7"/>' +
      txt(415, 162, "16MHz", "pcb-ref", "middle", ' fill="#39424c"') +
      txt(415, 180, "Y1", "pcb-ref", "middle") +
      "</g>";

    /* ---- the two ICSP headers ---- */
    s += icsp(444, 62, p, "ICSP1");
    s += icsp(492, 62, p, "ICSP2");

    /* ---- electrolytics ---- */
    s += '<g class="pv-part pv-cap">' +
      '<circle cx="122" cy="200" r="17" fill="url(#' + p + '-cap)" stroke="#4d545d" stroke-width="1"/>' +
      '<path d="M109 192h26M122 183v26" stroke="#3f464e" stroke-width="1.4" opacity=".8"/>' +
      txt(122, 226, "47u", "pcb-ref", "middle") +
      "</g>";
    s += '<g class="pv-part pv-cap">' +
      '<circle cx="166" cy="200" r="17" fill="url(#' + p + '-cap)" stroke="#4d545d" stroke-width="1"/>' +
      '<path d="M153 192h26M166 183v26" stroke="#3f464e" stroke-width="1.4" opacity=".8"/>' +
      txt(166, 226, "47u", "pcb-ref", "middle") +
      "</g>";

    /* ---- power section: M7 diode, 500 mA polyfuse, PMV48XP mux ---- */
    s += '<g class="pv-part pv-m7">' +
      '<rect x="200" y="196" width="22" height="13" rx="2" fill="#181d23" stroke="#05070a" stroke-width=".6"/>' +
      '<rect x="200" y="196" width="4" height="13" fill="#c8ced6"/>' +
      txt(211, 220, "M7", "pcb-ref", "middle") + "</g>";
    s += '<g class="pv-part pv-fuse">' +
      '<rect x="232" y="192" width="11" height="21" rx="2" fill="#cfb43f" stroke="#8b7622" stroke-width=".6"/>' +
      txt(237.5, 204, "F1", "pcb-ref", "middle", ' fill="#6b561a"') + "</g>";
    s += '<g class="pv-part pv-mux">' +
      '<rect x="256" y="196" width="22" height="16" rx="1.5" fill="#181d23" stroke="#05070a" stroke-width=".6"/>' +
      txt(267, 221, "Q1", "pcb-ref", "middle") + "</g>";

    /* ---- SMD passives ---- */
    s += smd(112, 132, 14, 6) + smd(112, 144, 14, 6) +
         smd(196, 92, 14, 6) + smd(216, 92, 14, 6) +
         smd(398, 200, 14, 6) + smd(418, 200, 14, 6) +
         smd(300, 240, 14, 6) + smd(322, 240, 14, 6);

    /* ---- status LEDs ---- */
    function led(x, color, label, cls) {
      return '<g class="pv-part pv-led">' +
        '<circle cx="' + (x + 5.5) + '" cy="265" r="7" fill="' + color + '" opacity=".1"/>' +
        '<rect x="' + (x - 2) + '" y="263" width="2" height="4" rx=".5" fill="#c3c9d1" stroke="#7d848e" stroke-width=".3"/>' +
        '<rect x="' + x + '" y="262" width="11" height="6" rx="1" fill="' + color +
          '" class="' + (cls || "") + '" stroke="#0a0d11" stroke-width=".4"/>' +
        '<rect x="' + (x + 1.4) + '" y="263" width="8" height="2.4" rx=".7" fill="#ffffff" opacity=".32"/>' +
        '<rect x="' + (x + 11) + '" y="263" width="2" height="4" rx=".5" fill="#c3c9d1" stroke="#7d848e" stroke-width=".3"/>' +
        txt(x + 5.5, 277, label, "pcb-ref", "middle") + "</g>";
    }
    s += led(300, "#43e08f", "ON") + led(320, "#ffc94d", "L", "led-l") +
         led(340, "#e4a841", "TX") + led(360, "#e4a841", "RX");

    /* ---- silkscreen -------------------------------------------
       The open upper-middle band carries the physical Arduino infinity
       mark, wordmark and Mega model box. Header legends remain in their
       own bands so no branding or reference text collides with a pin name. */
    s += '<g class="pv-silkscreen">' +
      '<g class="pv-arduino-mark" fill="none" stroke="' + SILK + '" stroke-width="3.8" stroke-linecap="round">' +
        '<circle cx="325" cy="70" r="14"/><circle cx="355" cy="70" r="14"/>' +
        '<path d="M318 70h14M325 63v14M348 70h14"/>' +
      '</g>' +
      txt(340, 102, "ARDUINO", "pcb-name", "middle", ' fill="' + SILK + '"') +
      '<rect x="300" y="106" width="80" height="16" rx="2" fill="none" stroke="' + SILK + '" stroke-width="1.5"/>' +
      txt(340, 119, "MEGA 2560", "pcb-name-sm", "middle", ' fill="' + SILK + '"') +
      txt(470, 268, "REV3 · A000067", "pcb-ref", "middle", ' fill="' + SILK + '"') +
      txt(250, 40, "DIGITAL (PWM~)", "pcb-mini", "middle") +
      txt(150, 40, "COMMUNICATION", "pcb-mini", "middle") +
      txt(86, 291, "POWER", "pcb-mini", "middle") +
      txt(300, 291, "ANALOG IN", "pcb-mini", "middle") +
      txt(532, 160, "DIGITAL", "pcb-mini", "middle", ' transform="rotate(-90 532 160)"') +
      "</g>";

    /* ---- header pads + labels, from the SAME pin array the
            simulator wires against ---- */
    var pads = "";
    var labels = "";
    PINS.forEach(function (pin) {
      pads += '<g class="pv-part pv-pad">' +
        /* Black header moulding and gold socket contact, kept centred on the
           same pin locations consumed by the simulator. */
        '<rect x="' + (pin.x - 5.4) + '" y="' + (pin.y - 6.4) + '" width="10.8" height="12.8" rx="1.3" fill="#0a0f14" stroke="#28323c" stroke-width=".7"/>' +
        '<rect x="' + (pin.x - 2.7) + '" y="' + (pin.y - 3.2) + '" width="5.4" height="6.4" rx=".7" fill="#c6a24a"/>' +
        '<rect x="' + (pin.x - 1.2) + '" y="' + (pin.y - 1.8) + '" width="2.4" height="3.6" rx=".4" fill="#14181d"/>' +
        "</g>";

      /* Silkscreen position mirrors the real board: names below the top row,
         above the bottom row, and to the outside of each right-hand column. */
      var lx = pin.x, ly, anchor = "middle";
      if (pin.y === GEO.TOP_Y) {
        ly = GEO.LABEL_TOP_Y;
      } else if (pin.y === GEO.BOT_Y) {
        ly = GEO.LABEL_BOT_Y;
      } else if (pin.x === GEO.RIGHT_XI) {
        lx = pin.x - 13;
      } else {
        lx = pin.x + 13;
      }
      if (pin.y !== GEO.TOP_Y && pin.y !== GEO.BOT_Y) ly = pin.y + 2;

      labels += '<text class="pcb-lbl pv-pin-label" font-family="Arial, Helvetica Neue, Helvetica, sans-serif" text-rendering="geometricPrecision" x="' + lx + '" y="' + ly +
        '" text-anchor="' + anchor + '" style="font-size:' + GEO.LABEL_PX + 'px">' + pin.label + "</text>";
    });
    s += pads + labels;

    return '<g class="pv-mega">' + s + "</g>";
  }

  /* ============================================================
     REGISTRATION
     ============================================================ */

  lib.register({
    id: "arduino-mega",
    name: "Arduino Mega 2560",
    cat: "Boards",
    w: GEO.W, h: GEO.H,
    desc: "The big Arduino: 54 digital I/O, 16 analog inputs, four hardware serial ports and 256 KB of flash.",
    displayName: "Arduino Mega 2560 Rev3", manufacturer: "Arduino", model: "Mega 2560 Rev3 (A000067)",
    type: "Microcontroller board", subcategory: "Arduino",
    aliases: ["mega", "mega2560", "arduino mega", "a000067"],
    tags: ["microcontroller", "avr", "many pins", "uart", "large"],
    dimensionsPhysical: { width: 101.6, height: 53.3, unit: "mm" },
    documentation: "https://docs.arduino.cc/hardware/mega-2560/",
    datasheet: "https://docs.arduino.cc/resources/datasheets/A000067-datasheet.pdf",

    info: {
      "Microcontroller": "ATmega2560-15AU (TQFP-100)",
      "USB interface": "ATmega16U2-MU",
      "USB connector": "USB-B",
      "Clock": "16 MHz ceramic resonator (CSTCE16M0V53-R0)",
      "Digital pins": "54 (D0–D53, PWM on 2–13 and 44–46)",
      "Analog pins": "16 (A0–A15, 10-bit / 0–1023)",
      "Serial ports": "4 — Serial on D0/D1 · Serial1 D19/D18 · Serial2 D17/D16 · Serial3 D15/D14",
      "SPI": "D50 MISO · D51 MOSI · D52 SCK · D53 SS",
      "I²C": "D20 SDA · D21 SCL (also on the SDA/SCL pins beside AREF)",
      "Logic voltage": "5 V (3.3 V rail limited to 50 mA)",
      "Power": "USB 5 V · VIN 7–12 V · 5 V regulator LD1117S50CTR · 3.3 V LP2985"
    },

    props: [],

    sim: {
      role: "mcu",
      rails: [{ pin: "5V", v: 5 }, { pin: "3V3", v: 3.3 }],
      grounds: ["GND", "GND1", "GND2", "GND3"],
      mcu: {
        logicV: 5, adcMax: 1023, pinPrefix: "D", ledBuiltin: 13,
        gpioRecommendedSourceMa: 20, gpioAbsoluteMaxSourceMa: 40, gpioMaxVoltage: 5.5,
        analogAliases: (function () {
          var o = {};
          for (var i = 0; i < 16; i++) o[String(i)] = "A" + i;
          return o;
        })()
      }
    },

    /* Internal conductors. The R3 added dedicated SDA/SCL header pins beside
       AREF; they are the same copper as D20/D21, so wiring to either must
       land on one net. */
    strips: function () {
      return [["SDA", "D20"], ["SCL", "D21"]];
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
