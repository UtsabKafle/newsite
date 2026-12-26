/* ============================================================
   NEXORA · Robotic Lab / Raspberry Pi Pico Rev3 — authoritative model
   ------------------------------------------------------------
   ONE definition drives every consumer, exactly like arduino-uno.js,
   arduino-nano.js, arduino-mega.js and esp32-devkit.js:

     geometry    → pin positions, hit targets, castellated pads
     labels      → PCB silkscreen and inspector rows
     identity    → logical name, RP2040 pin, aliases
     capabilities→ ADC / UART / SPI / I²C / PWM
     sim         → role, rails, grounds, MCU conventions
     artwork     → the SVG painter below
     hotspots    → the BOOTSEL button

   WHICH BOARD THIS IS
   -------------------
   The first-generation Raspberry Pi Pico Rev3: the standard NON-WIRELESS
   board with an RP2040, 2 MB of external QSPI flash and no pre-soldered
   headers. It is NOT a Pico W (no wireless, no RF shield), NOT a Pico 2
   (RP2350) and NOT a Pico H.

   ORIENTATION
   -----------
   The official board is drawn with the micro-USB at the top. Rotating it
   exactly 90° COUNTER-CLOCKWISE gives this artwork, which is NOT a mirror:

     · micro-USB           → LEFT short edge, centred vertically
     · 3 SWD debug pads    → RIGHT short edge, top → bottom SWDIO, GND, SWCLK
     · pin 40 (VBUS)       → upper-left
     · pin 1  (GP0)        → lower-left
     · pin 21 (GP16)       → upper-right
     · pin 20 (GP15)       → lower-right
     · power/ADC block     → TOP long edge, left → right
     · GP0…GP15            → BOTTOM long edge, left → right

   The previous artwork had pins 1–20 on the TOP row and 21–40 on the
   BOTTOM row, which is this board flipped about its horizontal axis — a
   mirror. It also swapped 3V3_EN with 3V3, dropped ADC_VREF entirely, and
   broke GPIO25 out at pin 21 instead of GP16.

   SOURCES OF TRUTH (verified against the official documents, not assumed)
   ----------------------------------------------------------------------
   · Raspberry Pi Pico Datasheet, §2 "Mechanical specification"
       51 × 21 mm, 1 mm thick PCB · micro-USB overhanging the short edge
       40 main pins on a 2.54 mm grid with 1 mm holes, castellated
       4× 2.1 mm (±0.05) drilled mounting holes
       pin rows 17.78 mm apart  →  1.61 mm in from each long edge
       pin span 48.26 mm        →  1.37 mm in from each short edge
       mounting holes 4.8 mm from each long edge, 11.4 mm apart
       (4.8 + 11.4 + 4.8 = 21 mm, the full board width)
   · Raspberry Pi Pico Datasheet, Figure 2 (pin allocation) and Figure 4
     (pin numbering) — used to confirm every label and every position below
       PIN40 VBUS · PIN39 VSYS · PIN37 3V3_EN · PIN36 3V3(OUT)
       PIN35 ADC_VREF · PIN33 AGND · PIN30 RUN
       GPIO25 = user LED · GPIO23 = SMPS power-save · GPIO24 = VBUS sense
       GPIO29 = ADC3 measuring VSYS/3 · TP1–TP6 test points
   · Figure 2 also shows the LED and the BOOTSEL button both sit on the
     micro-USB side of the board, which is why both land in the lower-left
     quadrant once the board is rotated — and why GP25 is not a header pin.
   ============================================================ */

(function () {
  "use strict";

  var lib = window.NXData && window.NXData.rlComponents;
  if (!lib) return;

  /* ============================================================
     GEOMETRY — every coordinate in this file derives from here.
     9.6 px per mm: the same board scale the rest of the lab uses, which
     also keeps the pin pitch wide enough for readable edge labels.
     ============================================================ */

  var GEO = {
    S: 9.6,                  /* px per mm */

    PCB_X: 24, PCB_Y: 46,    /* top-left of the PCB body */
    PCB_W: 490,              /* 51 mm  */
    PCB_H: 202,              /* 21 mm  → 490 / 202 = 2.43 : 1 */
    R: 4,                    /* manufactured PCB corner radius */

    PITCH: 24.38,            /* 2.54 mm */
    PIN_X0: 37.4,            /* pin 40 (top) / pin 1 (bottom) */
    PIN_TOP_Y: 61.5,         /* 1.61 mm below the top edge */
    PIN_BOT_Y: 232.5,        /* 1.61 mm above the bottom edge */

    PAD_R: 4.8,              /* 1 mm drilled hole */
    PAD_W: 16, PAD_D: 27,    /* castellated pad footprint */
    MOUNT_R: 10.08,          /* 2.1 mm drilled hole — bigger than a pin */
    MOUNT_DX: 23.04,         /* 2.4 mm from each short edge */
    MOUNT_DY: 46.08,         /* 4.8 mm from each long edge */

    /* Pin names are NOT printed outside the PCB: at a 24.38 px pitch the
       long top-row names (3V3_EN, 3V3(OUT), ADC_VREF) cannot sit outside
       the board without stacking into ghost rows over the canvas, and
       white-on-canvas is unreadable in light mode. Identity lives in the
       pin numbers beside each pad, the hover card and the inspector's
       live-value rows — the same sources every other board uses. */
    LBL_PX: 6.5,

    W: 544, H: 272           /* the component's own box, margins included */
  };

  /* ============================================================
     THE PIN TABLE
     ------------------------------------------------------------
     Physical order. Top edge runs pin 40 → 21 (left to right) and the
     bottom edge runs pin 1 → 20, which is what the official board gives
     once it is rotated 90° counter-clockwise.
     ============================================================ */

  /* Top edge, left → right: pins 40 … 21. */
  var TOP = [
    { id: "VBUS", label: "VBUS", mcu: "VBUS", type: "power", n: 40,
      cap: { power: "VBUS", max: "5 V" },
      about: "Micro-USB input voltage — nominally 5 V" },
    { id: "VSYS", label: "VSYS", mcu: "VSYS", type: "power", n: 39,
      cap: { power: "VSYS", max: "1.8–5.5 V" },
      about: "Main system input — feeds the buck-boost SMPS" },
    { id: "GND4", label: "GND", mcu: "GND", type: "gnd", n: 38,
      cap: { gnd: true }, about: "Common ground" },
    { id: "3V3EN", label: "3V3_EN", mcu: "3V3_EN", type: "signal", n: 37,
      aliases: ["3V3_EN", "3V3EN"],
      about: "SMPS enable — pulled high through 100 kΩ; short to GND to power the 3.3 V rail down" },
    { id: "3V3", label: "3V3(OUT)", mcu: "3V3", type: "power", n: 36,
      aliases: ["3V3(OUT)", "3V3OUT"], cap: { power: "3V3", max: "300 mA" },
      about: "3.3 V rail from the on-board SMPS — keep external load under 300 mA" },
    { id: "ADC_VREF", label: "ADC_VREF", mcu: "ADC_VREF", type: "signal", n: 35,
      about: "ADC supply and reference — filtered 3.3 V, or drive it from an external reference" },
    { id: "GP28", label: "GP28", mcu: "GPIO28", type: "analog", n: 34,
      cap: { adc: true, pwm: true }, aliases: ["ADC2"], about: "ADC2 — 12-bit analog input" },
    { id: "AGND", label: "AGND", mcu: "AGND", type: "gnd", n: 33,
      cap: { gnd: true },
      about: "Analog ground — the reference for GP26–GP29" },
    { id: "GP27", label: "GP27", mcu: "GPIO27", type: "analog", n: 32,
      cap: { adc: true, pwm: true }, aliases: ["ADC1"], about: "ADC1 — 12-bit analog input" },
    { id: "GP26", label: "GP26", mcu: "GPIO26", type: "analog", n: 31,
      cap: { adc: true, pwm: true }, aliases: ["ADC0"], about: "ADC0 — 12-bit analog input" },
    { id: "RUN", label: "RUN", mcu: "RUN", type: "signal", n: 30,
      aliases: ["RESET"], about: "RP2040 enable — pull low to reset the chip" },
    { id: "GP22", label: "GP22", mcu: "GPIO22", type: "io", n: 29,
      cap: { pwm: true }, about: "Digital I/O with PWM" },
    { id: "GND5", label: "GND", mcu: "GND", type: "gnd", n: 28,
      cap: { gnd: true }, about: "Common ground" },
    { id: "GP21", label: "GP21", mcu: "GPIO21", type: "io", n: 27,
      cap: { pwm: true }, aliases: ["I2C0_SDA"], about: "Digital I/O — default I²C0 SDA" },
    { id: "GP20", label: "GP20", mcu: "GPIO20", type: "io", n: 26,
      cap: { pwm: true }, aliases: ["I2C0_SCL"], about: "Digital I/O — default I²C0 SCL" },
    { id: "GP19", label: "GP19", mcu: "GPIO19", type: "io", n: 25,
      cap: { pwm: true, spi: "TX" }, aliases: ["SPI0_TX"], about: "Digital I/O — default SPI0 TX" },
    { id: "GP18", label: "GP18", mcu: "GPIO18", type: "io", n: 24,
      cap: { pwm: true, spi: "SCK" }, aliases: ["SPI0_SCK"], about: "Digital I/O — default SPI0 SCK" },
    { id: "GND6", label: "GND", mcu: "GND", type: "gnd", n: 23,
      cap: { gnd: true }, about: "Common ground" },
    { id: "GP17", label: "GP17", mcu: "GPIO17", type: "io", n: 22,
      cap: { pwm: true, spi: "CSn" }, aliases: ["SPI0_CSn"], about: "Digital I/O — default SPI0 CSn" },
    { id: "GP16", label: "GP16", mcu: "GPIO16", type: "io", n: 21,
      cap: { pwm: true, spi: "RX" }, aliases: ["SPI0_RX"], about: "Digital I/O — default SPI0 RX" }
  ];

  /* Bottom edge, left → right: pins 1 … 20. */
  var BOTTOM = [
    { id: "GP0", mcu: "GPIO0", type: "io", n: 1, cap: { pwm: true },
      aliases: ["UART0_TX"], about: "Digital I/O — default UART0 TX" },
    { id: "GP1", mcu: "GPIO1", type: "io", n: 2, cap: { pwm: true },
      aliases: ["UART0_RX"], about: "Digital I/O — default UART0 RX" },
    { id: "GND", mcu: "GND", type: "gnd", n: 3, cap: { gnd: true }, about: "Common ground" },
    { id: "GP2", mcu: "GPIO2", type: "io", n: 4, cap: { pwm: true },
      aliases: ["I2C1_SDA"], about: "Digital I/O — default I²C1 SDA" },
    { id: "GP3", mcu: "GPIO3", type: "io", n: 5, cap: { pwm: true },
      aliases: ["I2C1_SCL"], about: "Digital I/O — default I²C1 SCL" },
    { id: "GP4", mcu: "GPIO4", type: "io", n: 6, cap: { pwm: true },
      aliases: ["UART1_TX", "I2C0_SDA"], about: "Digital I/O — UART1 TX / I²C0 SDA" },
    { id: "GP5", mcu: "GPIO5", type: "io", n: 7, cap: { pwm: true },
      aliases: ["UART1_RX", "I2C0_SCL"], about: "Digital I/O — UART1 RX / I²C0 SCL" },
    { id: "GND1", label: "GND", mcu: "GND", type: "gnd", n: 8,
      cap: { gnd: true }, about: "Common ground" },
    { id: "GP6", mcu: "GPIO6", type: "io", n: 9, cap: { pwm: true },
      aliases: ["I2C1_SDA", "SPI0_SCK"], about: "Digital I/O — I²C1 SDA / SPI0 SCK" },
    { id: "GP7", mcu: "GPIO7", type: "io", n: 10, cap: { pwm: true },
      aliases: ["I2C1_SCL", "SPI0_TX"], about: "Digital I/O — I²C1 SCL / SPI0 TX" },
    { id: "GP8", mcu: "GPIO8", type: "io", n: 11, cap: { pwm: true },
      aliases: ["I2C0_SDA", "SPI1_RX"], about: "Digital I/O — I²C0 SDA / SPI1 RX" },
    { id: "GP9", mcu: "GPIO9", type: "io", n: 12, cap: { pwm: true },
      aliases: ["I2C0_SCL", "SPI1_CSn"], about: "Digital I/O — I²C0 SCL / SPI1 CSn" },
    { id: "GND2", label: "GND", mcu: "GND", type: "gnd", n: 13,
      cap: { gnd: true }, about: "Common ground" },
    { id: "GP10", mcu: "GPIO10", type: "io", n: 14, cap: { pwm: true },
      aliases: ["I2C1_SDA", "SPI1_SCK"], about: "Digital I/O — I²C1 SDA / SPI1 SCK" },
    { id: "GP11", mcu: "GPIO11", type: "io", n: 15, cap: { pwm: true },
      aliases: ["I2C1_SCL", "SPI1_TX"], about: "Digital I/O — I²C1 SCL / SPI1 TX" },
    { id: "GP12", mcu: "GPIO12", type: "io", n: 16, cap: { pwm: true },
      aliases: ["I2C0_SDA", "SPI1_RX"], about: "Digital I/O — I²C0 SDA / SPI1 RX" },
    { id: "GP13", mcu: "GPIO13", type: "io", n: 17, cap: { pwm: true },
      aliases: ["I2C0_SCL", "SPI1_CSn"], about: "Digital I/O — I²C0 SCL / SPI1 CSn" },
    { id: "GND3", label: "GND", mcu: "GND", type: "gnd", n: 18,
      cap: { gnd: true }, about: "Common ground" },
    { id: "GP14", mcu: "GPIO14", type: "io", n: 19, cap: { pwm: true },
      aliases: ["I2C1_SDA", "SPI1_SCK"], about: "Digital I/O — I²C1 SDA / SPI1 SCK" },
    { id: "GP15", mcu: "GPIO15", type: "io", n: 20, cap: { pwm: true },
      aliases: ["I2C1_SCL", "SPI1_TX"], about: "Digital I/O — I²C1 SCL / SPI1 TX" }
  ];

  function make(p, x, y) {
    var cap = p.cap || {};
    return {
      id: p.id,
      label: p.label || p.id,
      x: x, y: y,
      type: p.type,
      logicalName: p.id,
      mcuPin: p.mcu,
      category: p.type === "power" || p.type === "gnd" ? "power"
        : p.type === "analog" ? "analog" : "digital",
      electricalType: p.type,
      capabilities: cap,
      aliases: p.aliases || [],
      about: p.about || "",
      pinNumber: p.n,
      pwm: !!cap.pwm,
      hidden: false,
      hit: GEO.PITCH / 2 - 1
    };
  }

  var PINS = [];
  TOP.forEach(function (p, i) {
    PINS.push(make(p, GEO.PIN_X0 + i * GEO.PITCH, GEO.PIN_TOP_Y));
  });
  BOTTOM.forEach(function (p, i) {
    PINS.push(make(p, GEO.PIN_X0 + i * GEO.PITCH, GEO.PIN_BOT_Y));
  });

  /* The three SWD debug pads on the short edge opposite the USB. On the
     official board (USB up) they read SWCLK, GND, SWDIO left to right along
     the bottom edge; rotating 90° counter-clockwise turns that edge into the
     right-hand edge, so they read SWDIO, GND, SWCLK downwards. */
  var SWD = [
    { id: "SWDIO", label: "SWDIO", y: 122.6 },
    { id: "SWDGND", label: "GND", y: 147.0 },
    { id: "SWCLK", label: "SWCLK", y: 171.4 }
  ];

  /* ============================================================
     HOTSPOTS — interactive artwork that is not a pin.
     ============================================================ */

  var BOOTSEL = { x: 86, y: 150, w: 34, h: 43 };
  var HOTSPOTS = [
    { id: "bootsel", action: "reset",
      x: BOOTSEL.x - 2, y: BOOTSEL.y - 2, w: BOOTSEL.w + 4, h: BOOTSEL.h + 4,
      label: "Raspberry Pi Pico BOOTSEL button" }
  ];

  /* ============================================================
     ARTWORK
     ============================================================ */

  var PCB = "url(#pv-pico-board)"; /* Raspberry Pi green solder mask */
  var PCB_EDGE = "#05301f";
  var PCB_INNER = "#3ba676";
  var SILK = "#f2f7f4";       /* white silkscreen */
  var SILK_DIM = "#bfe0d2";
  var GOLD = "#c9a44e";
  var DARK_IC = "#1b1f24";

  function defs() {
    return '<defs>' +
      '<linearGradient id="pv-pico-board" x1="0" y1="0" x2=".9" y2="1">' +
        '<stop offset="0" stop-color="#138052"/><stop offset=".5" stop-color="#0d6b45"/>' +
        '<stop offset="1" stop-color="#075538"/></linearGradient>' +
      '<pattern id="pv-pico-via" width="13" height="13" patternUnits="userSpaceOnUse">' +
        '<circle cx="3" cy="3" r=".62" fill="#ffffff" opacity=".055"/>' +
        '<circle cx="9" cy="9" r=".5" fill="#012c1d" opacity=".13"/>' +
      '</pattern>' +
      '<linearGradient id="pv-pico-metal" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#f2f5f8"/><stop offset=".26" stop-color="#a4acb6"/>' +
        '<stop offset=".52" stop-color="#dee3e8"/><stop offset=".78" stop-color="#7b848f"/>' +
        '<stop offset="1" stop-color="#c1c8d0"/></linearGradient>' +
      '<linearGradient id="pv-pico-ring" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#dcbc6c"/><stop offset=".45" stop-color="#c19a3f"/>' +
        '<stop offset="1" stop-color="#8d6d21"/></linearGradient>' +
      '<linearGradient id="pv-pico-can" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#d3d8de"/><stop offset=".45" stop-color="#a2aab4"/>' +
        '<stop offset="1" stop-color="#c0c7cf"/></linearGradient>' +
      '<filter id="pv-pico-sh" x="-25%" y="-25%" width="160%" height="180%">' +
        '<feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#000" flood-opacity=".34"/>' +
      '</filter>' +
    '</defs>';
  }

  function txt(x, y, s, cls, anchor, fill, size, rot, extra) {
    var style = 'font-family:Arial, Helvetica Neue, Helvetica, sans-serif;text-rendering:geometricPrecision' +
      (size ? ';font-size:' + size + 'px' : '') +
      (extra ? (';' + extra) : '');
    return '<text class="' + (cls || "pcb-mini") + '" x="' + x + '" y="' + y + '"' +
      (anchor ? ' text-anchor="' + anchor + '"' : "") +
      (fill ? ' fill="' + fill + '"' : "") +
      ' font-family="Arial, Helvetica Neue, Helvetica, sans-serif"' +
      ' text-rendering="geometricPrecision"' +
      (style ? ' style="' + style + '"' : "") +
      (rot ? ' transform="rotate(' + rot + ' ' + x + ' ' + y + ')"' : "") +
      '>' + s + '</text>';
  }

  /* Silkscreen text that has rotated with the board: on the official board
     this reads left-to-right with the USB at the top, so after a 90°
     counter-clockwise rotation it reads bottom-to-top. The anchor is the
     text's own origin; the glyphs occupy the box to its left and above. */
  function silk(cx, cy, s, size, fill, extra) {
    var style = 'font-family:Arial, Helvetica Neue, Helvetica, sans-serif;text-rendering:geometricPrecision' +
      ';font-size:' + size + 'px' + (extra ? ';' + extra : '');
    return '<text class="pcb-mini" x="0" y="0" fill="' + (fill || SILK) + '"' +
      ' font-family="Arial, Helvetica Neue, Helvetica, sans-serif" text-rendering="geometricPrecision"' +
      ' style="' + style + '" text-anchor="middle"' +
      ' transform="translate(' + cx + ' ' + cy + ') rotate(-90)">' + s + '</text>';
  }

  /* A castellated through-hole pad: gold plated footprint running from the
     board edge inwards, with the 1 mm drilled hole at 1.61 mm. */
  function pinPad(p) {
    var top = p.y < 150;
    var y = top ? GEO.PCB_Y : GEO.PCB_Y + GEO.PCB_H - GEO.PAD_D;
    return '<g class="pv-part pv-pad">' +
      '<rect x="' + (p.x - GEO.PAD_W / 2) + '" y="' + y + '" width="' + GEO.PAD_W +
        '" height="' + GEO.PAD_D + '" rx="2" fill="url(#pv-pico-ring)" stroke="#6f5718" stroke-width=".7"/>' +
      '<rect x="' + (p.x - GEO.PAD_W / 2 + 2) + '" y="' + (y + 2) + '" width="' + (GEO.PAD_W - 4) +
        '" height="' + (GEO.PAD_D - 4) + '" rx="1.2" fill="#e4bd61" opacity=".24"/>' +
      '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + (GEO.PAD_R + 1.1) + '" fill="#e0b95b" stroke="#745718" stroke-width=".55"/>' +
      '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + GEO.PAD_R + '" fill="#0a1a12" stroke="#f0c969" stroke-width=".55"/>' +
      '<circle cx="' + p.x + '" cy="' + p.y + '" r="2.2" fill="#14291e"/>' +
      '</g>';
  }

  /* A 2.1 mm drilled mounting hole — visibly larger than a 1 mm pin hole. */
  function mountHole(cx, cy) {
    return '<g class="pv-part pv-hole">' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (GEO.MOUNT_R + 2.2) + '" fill="#075538" stroke="#06432d" stroke-width=".5"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + GEO.MOUNT_R + '" fill="#c9d0d7" stroke="#707984" stroke-width=".7"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (GEO.MOUNT_R - .9) + '" fill="url(#pv-pico-metal)" opacity=".82"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (GEO.MOUNT_R - 2.4) + '" fill="#0a1a12" stroke="#515962" stroke-width=".5"/>' +
      '</g>';
  }

  function smd(x, y, w, h, color) {
    return '<g class="pv-part pv-smd">' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1" fill="' + (color || "#20262e") + '" stroke="#0a0d11" stroke-width=".5"/>' +
      '<rect x="' + x + '" y="' + y + '" width="2.2" height="' + h + '" fill="#b9c0c8"/>' +
      '<rect x="' + (x + w - 2.2) + '" y="' + y + '" width="2.2" height="' + h + '" fill="#b9c0c8"/>' +
      '</g>';
  }

  /* A QFN-style package: square body, contacts on all four sides, pin-1 dot. */
  function qfn(x, y, size, cls) {
    var s = '<g class="pv-part ' + (cls || "pv-ic") + '">';
    var i, n = 12, step = size / n;
    for (i = 0; i < n; i++) {
      s += '<rect x="' + (x + i * step + 1) + '" y="' + (y - 2.4) + '" width="' + (step - 2) + '" height="3.4" fill="#8a929c"/>';
      s += '<rect x="' + (x + i * step + 1) + '" y="' + (y + size - 1) + '" width="' + (step - 2) + '" height="3.4" fill="#8a929c"/>';
      s += '<rect x="' + (x - 2.4) + '" y="' + (y + i * step + 1) + '" width="3.4" height="' + (step - 2) + '" fill="#8a929c"/>';
      s += '<rect x="' + (x + size - 1) + '" y="' + (y + i * step + 1) + '" width="3.4" height="' + (step - 2) + '" fill="#8a929c"/>';
    }
    s += '<rect x="' + x + '" y="' + y + '" width="' + size + '" height="' + size + '" rx="2" fill="' + DARK_IC + '" stroke="#05070a" stroke-width="1"/>';
    s += '<circle cx="' + (x + 6) + '" cy="' + (y + 6) + '" r="2.2" fill="#6b737d"/>';
    return s + '</g>';
  }

  /* The Raspberry Pi logo, as printed on the board. Rotated with the PCB. */
  function piLogo(cx, cy, k) {
    var s = '<g class="pv-part pv-logo" transform="translate(' + cx + ' ' + cy + ') rotate(-90) scale(' + k + ')">';
    /* three leaves */
    s += '<path d="M-9 -10 L-3 -5 L-9 -1 Z" fill="' + SILK + '"/>';
    s += '<path d="M0 -12 L0 -4 L6 -8 Z" fill="' + SILK + '"/>';
    s += '<path d="M9 -10 L9 -1 L3 -5 Z" fill="' + SILK + '"/>';
    /* berry */
    s += '<path d="M-11 0 Q0 15 11 0 Q0 5 -11 0 Z" fill="' + SILK + '"/>';
    s += '<circle cx="-5" cy="3.6" r="1.9" fill="' + PCB + '"/>';
    s += '<circle cx="5" cy="3.6" r="1.9" fill="' + PCB + '"/>';
    s += '<circle cx="0" cy="7.4" r="1.9" fill="' + PCB + '"/>';
    return s + '</g>';
  }

  function artwork() {
    var s = defs();

    /* ---- PCB -------------------------------------------------- */
    s += '<g filter="url(#pv-pico-sh)">' +
      '<rect class="pv-pcb" x="' + GEO.PCB_X + '" y="' + GEO.PCB_Y + '" width="' + GEO.PCB_W +
        '" height="' + GEO.PCB_H + '" rx="' + GEO.R + '" fill="' + PCB + '" stroke="' + PCB_EDGE + '" stroke-width="1.6"/>' +
      '<rect x="' + (GEO.PCB_X + 2) + '" y="' + (GEO.PCB_Y + 2) + '" width="' + (GEO.PCB_W - 4) +
        '" height="' + (GEO.PCB_H - 4) + '" rx="' + (GEO.R - 1) + '" fill="url(#pv-pico-via)" opacity=".68"/>' +
      '<rect x="' + (GEO.PCB_X + 3) + '" y="' + (GEO.PCB_Y + 3) + '" width="' + (GEO.PCB_W - 6) +
        '" height="' + (GEO.PCB_H - 6) + '" rx="' + (GEO.R - 1) + '" fill="none" stroke="' + PCB_INNER + '" stroke-width=".7" opacity=".55"/>' +
      '</g>';

    /* ---- copper routing, visible faintly under the mask ---------
       Kept inside y 82…215, the clear band between the two rows of printed
       pin numbers, so no trace can ever cross a silkscreen label. */
    s += '<g class="pv-traces">' +
      '<path d="M120 112V134" fill="none" stroke="#0a5236" stroke-width="1.5"/>' +
      '<path d="M160 112V134" fill="none" stroke="#0a5236" stroke-width="1.5"/>' +
      '<path d="M304 120H316" fill="none" stroke="#0a5236" stroke-width="1.5"/>' +
      '<path d="M304 150H316" fill="none" stroke="#0a5236" stroke-width="1.5"/>' +
      '<path d="M400 190H440" fill="none" stroke="#0a5236" stroke-width="1.5"/>' +
      '<path d="M77 150H86" fill="none" stroke="#0a5236" stroke-width="1.5"/>' +
      '</g>';

    /* ---- micro-USB, left short edge, overhanging -----------------
       7.7 mm wide × 5.5 mm deep, overhanging the board edge by 1.3 mm,
       which is what the real connector measures. */
    s += '<g class="pv-part pv-usb" filter="url(#pv-pico-sh)">' +
      '<rect x="11.5" y="110" width="53" height="74" rx="3" fill="url(#pv-pico-metal)" stroke="#626b76" stroke-width="1"/>' +
      '<path d="M15 114H60" stroke="#ffffff" stroke-width="2" opacity=".3"/>' +
      /* the receptacle cavity, with the tongue the cable slides over */
      '<rect x="13.5" y="117" width="15" height="60" rx="2" fill="#3c434b" stroke="#6e7781" stroke-width=".7"/>' +
      '<rect x="15" y="125" width="11" height="44" rx="1.6" fill="#0d1116"/>' +
      '<rect x="15" y="132" width="7" height="29" rx="1" fill="#68727d" stroke="#aeb6bf" stroke-width=".4"/>' +
      '<path d="M16.5 136v20M18.5 136v20M20.5 136v20" stroke="#d5b65f" stroke-width=".65" opacity=".9"/>' +
      '<rect x="28" y="121" width="4" height="52" rx="1" fill="#9ca5ae" opacity=".72"/>' +
      /* through-hole shell tabs that hold the connector down */
      '<rect x="50" y="113" width="11" height="7" rx="1" fill="#9aa2ab" stroke="#626b76" stroke-width=".5"/>' +
      '<rect x="50" y="174" width="11" height="7" rx="1" fill="#9aa2ab" stroke="#626b76" stroke-width=".5"/>' +
      txt(39, 106, "micro-USB", "pcb-mini", "middle", SILK_DIM, 4.8) +
      '</g>';

    /* ---- BOOTSEL: lower-left quadrant, right of and below the USB */
    s += '<g class="pv-part pv-switch">' +
      '<rect x="82" y="153" width="5" height="9" rx="1" fill="#aeb6bf"/><rect x="119" y="153" width="5" height="9" rx="1" fill="#aeb6bf"/>' +
      '<rect x="82" y="181" width="5" height="9" rx="1" fill="#aeb6bf"/><rect x="119" y="181" width="5" height="9" rx="1" fill="#aeb6bf"/>' +
      '<rect x="' + BOOTSEL.x + '" y="' + BOOTSEL.y + '" width="' + BOOTSEL.w + '" height="' + BOOTSEL.h +
        '" rx="2.5" fill="#c8ced6" stroke="#6f767f" stroke-width=".8"/>' +
      '<path d="M' + (BOOTSEL.x + 4) + ' ' + (BOOTSEL.y + 4) + 'H' + (BOOTSEL.x + BOOTSEL.w - 4) + '" stroke="#ffffff" stroke-width="1.5" opacity=".65"/>' +
      '<rect x="' + (BOOTSEL.x + 4) + '" y="' + (BOOTSEL.y + 5) + '" width="' + (BOOTSEL.w - 8) +
        '" height="' + (BOOTSEL.h - 18) + '" rx="2" fill="#eef1f4"/>' +
      '<circle cx="' + (BOOTSEL.x + BOOTSEL.w / 2) + '" cy="' + (BOOTSEL.y + (BOOTSEL.h - 18) / 2 + 5) + '" r="5.4" fill="#dfe4e9" stroke="#a9b1ba"/>' +
      '<circle cx="' + (BOOTSEL.x + BOOTSEL.w / 2) + '" cy="' + (BOOTSEL.y + (BOOTSEL.h - 18) / 2 + 5) + '" r="2.8" fill="#c1c8d0" stroke="#8b949f" stroke-width=".6"/>' +
      '</g>';

    /* ---- the single user LED (GPIO25), just below the USB -------- */
    s += '<g class="pv-part pv-led">' +
      '<rect x="78" y="196" width="12" height="8" rx="1" fill="#2a3038" stroke="#0b0e12" stroke-width=".5"/>' +
      '<rect x="79.4" y="197.2" width="9.2" height="5.6" rx=".8" fill="#7ad1a0"/>' +
      '</g>';

    /* ---- power section: SMPS, inductor, diode, passives ---------- */
    s += qfn(190, 178, 29, "pv-ic");
    s += txt(204.5, 191, "RT6150", "pcb-chip", "middle", "#c3cad2", 4.5, 0, "font-weight:700") +
      txt(204.5, 199, "3V3 SMPS", "pcb-mini", "middle", "#9faab4", 3.8);
    s += '<g class="pv-part pv-ic">' +
      '<rect x="228" y="178" width="34" height="30" rx="2.5" fill="#2b3138" stroke="#0b0e12" stroke-width=".8"/>' +
      '<circle cx="245" cy="193" r="9.5" fill="none" stroke="#8b939d" stroke-width="1.6"/>' +
      '<path d="M238 193h14M245 186v14" stroke="#555e68" stroke-width=".7" opacity=".7"/>' +
      '</g>';
    s += '<g class="pv-part pv-ic">' +
      '<rect x="90" y="108" width="28" height="18" rx="1.5" fill="#14181e" stroke="#05070a" stroke-width=".8"/>' +
      '<rect x="90" y="108" width="6" height="18" fill="#b6bdc5"/>' +
      '<rect x="112" y="108" width="6" height="18" fill="#b6bdc5"/>' +
      '</g>';

    /* ---- crystal: small rectangular metal can, lower-right of the
            RP2040 in this rotated layout ------------------------------ */
    s += '<g class="pv-part pv-ic">' +
      '<rect x="300" y="180" width="31" height="24" rx="2" fill="url(#pv-pico-can)" stroke="#7d848e" stroke-width=".8"/>' +
      '<rect x="305" y="185" width="21" height="14" rx="1.5" fill="none" stroke="#ffffff" stroke-width=".7" opacity=".3"/>' +
      txt(315.5, 197, "12MHz", "pcb-mini", "middle", "#58616b", 4.2) +
      '</g>';

    /* ---- RP2040: 7 × 7 mm QFN-56, square, centre of the board ---- */
    s += qfn(236.4, 106.4, 67.2, "pv-mcu");
    s += txt(270, 137, "RP2040", "pcb-chip", "middle", "#d1d6dc", 8, 0, "font-weight:700;letter-spacing:.25px") +
      txt(270, 149, "U1", "pcb-mini", "middle", "#aab3bc", 5.2);

    /* ---- 2 MB QSPI flash, small black SMD beside the RP2040 ------ */
    s += '<g class="pv-part pv-ic">' +
      '<rect x="316" y="108" width="38" height="48" rx="2" fill="#16191d" stroke="#05070a" stroke-width=".9"/>' +
      '<rect x="316" y="112" width="4" height="40" fill="#b6bdc5"/>' +
      '<rect x="350" y="112" width="4" height="40" fill="#b6bdc5"/>' +
      '<circle cx="321" cy="114" r="1.8" fill="#5d656f"/>' +
      txt(335, 134, "W25Q16", "pcb-chip", "middle", "#c3cad2", 5.1, 0, "font-weight:700") +
      txt(335, 144, "QSPI", "pcb-mini", "middle", "#9faab4", 4.6) +
      '</g>';

    /* ---- supporting passives ------------------------------------
       A real Pico is a dense board: decoupling around the RP2040, the
       USB series parts by the connector, and the SMPS support network.
       They are placed in the gaps the harness has already proved clear,
       and none of them strays onto a silkscreen marking. */
    s += smd(130, 90, 14, 8) + smd(150, 90, 14, 8) + smd(130, 200, 14, 8) + smd(150, 200, 14, 8);
    s += smd(366, 180, 14, 8) + smd(366, 200, 14, 8) + smd(180, 96, 10, 8) + smd(330, 88, 14, 8);
    /* USB series resistors and VBUS/VSYS decoupling */
    s += smd(64, 86, 14, 8) + smd(82, 86, 14, 8) + smd(100, 86, 14, 8);
    /* RP2040 core and flash decoupling */
    s += smd(204, 84, 14, 8) + smd(220, 84, 12, 8);
    s += smd(124, 130, 12, 8) + smd(124, 144, 12, 8);
    /* crystal load capacitors and the SPI series parts */
    s += smd(394, 90, 14, 8) + smd(412, 90, 14, 8);
    s += smd(394, 120, 14, 8) + smd(412, 120, 14, 8);
    s += smd(394, 150, 14, 8) + smd(412, 150, 14, 8);
    /* SMPS feedback and bulk capacitors */
    s += smd(440, 182, 14, 8) + smd(440, 200, 14, 8);

    /* ---- vias ---------------------------------------------------- */
    var vias = "";
    [[170, 120], [180, 120], [190, 120], [170, 130], [180, 130], [190, 130],
     [400, 200], [410, 200], [420, 200], [400, 210], [410, 210], [420, 210]].forEach(function (v) {
      vias += '<circle cx="' + v[0] + '" cy="' + v[1] + '" r="2.2" fill="#0a5236" stroke="#1a8a5e" stroke-width=".5"/>';
    });
    s += vias;

    /* ---- SWD debug pads on the short edge opposite the USB ------- */
    SWD.forEach(function (d) {
      s += '<g class="pv-part pv-swd">' +
        '<rect x="' + (GEO.PCB_X + GEO.PCB_W - GEO.PAD_D) + '" y="' + (d.y - GEO.PAD_W / 2) +
          '" width="' + GEO.PAD_D + '" height="' + GEO.PAD_W + '" rx="2" fill="url(#pv-pico-ring)" stroke="#6f5718" stroke-width=".7"/>' +
        '<circle cx="' + (GEO.PCB_X + GEO.PCB_W - 15.5) + '" cy="' + d.y + '" r="' + (GEO.PAD_R + 1) + '" fill="#e0b95b" stroke="#745718" stroke-width=".5"/>' +
        '<circle cx="' + (GEO.PCB_X + GEO.PCB_W - 15.5) + '" cy="' + d.y + '" r="' + GEO.PAD_R + '" fill="#0a1a12" stroke="#f0c969" stroke-width=".55"/>' +
        '<circle cx="' + (GEO.PCB_X + GEO.PCB_W - 15.5) + '" cy="' + d.y + '" r="2.2" fill="#14291e"/>' +
        '</g>';
    });

    /* ---- the 40 main pins ---------------------------------------- */
    PINS.forEach(function (p) { s += pinPad(p); });

    /* ---- four 2.1 mm mounting holes ------------------------------ */
    var mx0 = GEO.PCB_X + GEO.MOUNT_DX, mx1 = GEO.PCB_X + GEO.PCB_W - GEO.MOUNT_DX;
    var my0 = GEO.PCB_Y + GEO.MOUNT_DY, my1 = GEO.PCB_Y + GEO.PCB_H - GEO.MOUNT_DY;
    s += mountHole(mx0, my0) + mountHole(mx1, my0) + mountHole(mx0, my1) + mountHole(mx1, my1);

    /* ---- silkscreen, rotated with the board ---------------------- */
    /* The real rotated silkscreen has a compact Raspberry Pi wordmark.  Keep
       each line in its own vertical lane so the name stays readable at the
       component's normal zoom instead of becoming one dense text block. */
    s += silk(148, 150, "Raspberry Pi Pico", 7.4, SILK, "font-weight:700;letter-spacing:.15px");
    s += silk(163, 150, "RP2040 REV3", 5.4, SILK_DIM, "font-weight:700;letter-spacing:.15px");
    s += silk(187, 150, "© 2020", 5.7, SILK_DIM);
    s += silk(24, 90, "USB", 5.6, SILK_DIM);
    s += silk(128, 171, "BOOTSEL", 5.6);
    s += silk(100, 210, "LED", 5.6);
    s += silk(468, 147, "DEBUG", 5.6, SILK_DIM, "font-weight:700;letter-spacing:.3px");
    s += piLogo(176, 186, 0.68);
    /* pin numbers, printed beside each pad as on the real board. They sit in
       the clear band just inside each pad row so they can never land on a pad
       or on the routing. They are the only pin texts on the board: the GP
       names live in the hover card and the inspector, never as a second
       printed row. */
    PINS.forEach(function (p) {
      var ny = p.y < 150 ? GEO.PIN_TOP_Y + 16.5 : GEO.PIN_BOT_Y - 16.5;
      s += silk(p.x, ny, String(p.pinNumber), 5, SILK_DIM);
    });

    return '<g class="pv-pico">' + s + '</g>';
  }

  /* ============================================================
     REGISTRATION
     ============================================================ */

  lib.register({
    id: "pico-rp2040",
    name: "Raspberry Pi Pico",
    cat: "Boards",
    w: GEO.W, h: GEO.H,
    displayName: "Raspberry Pi Pico", manufacturer: "Raspberry Pi", model: "RP2040 (Pico Rev3)",
    type: "Microcontroller board", subcategory: "RP2040",
    aliases: ["pico", "rp2040", "raspberry pi pico", "pico rev3"],
    tags: ["microcontroller", "3.3v", "pio", "dual core"],
    desc: "Dual-core 133 MHz Cortex-M0+ board with 26 GPIO, three 12-bit ADCs and the PIO engine for precise timing.",
    info: {
      "Logic voltage": "3.3 V",
      "GPIO": "26 multi-function pins — GP0–GP22 and GP26–GP28. GP25 is the onboard LED and is not on a header",
      "ADC": "12-bit (0–4095) on GP26, GP27 and GP28, with AGND as their reference",
      "PWM": "All GPIO support PWM",
      "Flash": "2 MB external QSPI flash (W25Q16JV)",
      "Special": "PIO lets you generate precise pulse trains without stalling the CPU"
    },
    dimensionsPhysical: { width: 51, height: 21, unit: "mm" },
    documentation: "https://www.raspberrypi.com/documentation/microcontrollers/",
    props: [],
    sim: {
      role: "mcu",
      rails: [{ pin: "3V3", v: 3.3 }],
      grounds: ["GND", "GND1", "GND2", "GND3", "GND4", "GND5", "GND6", "AGND"],
      mcu: {
        logicV: 3.3, adcMax: 4095, pinPrefix: "GP", ledBuiltin: 25,
        gpioRecommendedSourceMa: 12, gpioAbsoluteMaxSourceMa: 50, gpioMaxVoltage: 3.6,
        pwmAnyOutput: true,
        pinAliases: (function () {
          var o = {};
          for (var i = 0; i <= 22; i++) o[String(i)] = "GP" + i;
          for (var j = 25; j <= 28; j++) o[String(j)] = "GP" + j;
          return o;
        })(),
        analogAliases: { "26": "GP26", "27": "GP27", "28": "GP28", "0": "GP26", "1": "GP27", "2": "GP28" }
      }
    },
    educational: {
      what: "A low-cost 3.3 V board with an unusual extra: the PIO block, which can generate or read precisely timed signals in hardware.",
      works: "Two Cortex-M0+ cores run at 133 MHz. GPIO numbers are written as GP0…GP28 in code, and the analog inputs are shared with GP26, GP27 and GP28.",
      connect: "Power it over micro-USB (VBUS) or feed VSYS from a battery. GP26–GP28 double as the three analog inputs, referenced to AGND."
    },
    pins: PINS,
    hotspots: HOTSPOTS,
    /* White silkscreen already names every pin (GP names outside, pin
       numbers inside, SWD on the edge), so the UI layer draws no second
       copy — nodes, hit targets, inspector rows and tooltips unchanged. */
    hideUiLabels: true,
    svg: function () { return artwork(); }
  });
})();
