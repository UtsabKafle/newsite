/* ============================================================
   NEXORA · Robotic Lab / DOIT ESP32 DevKit V1 (30-pin) — authoritative model
   ------------------------------------------------------------
   ONE definition drives every consumer, exactly like arduino-uno.js,
   arduino-nano.js and arduino-mega.js:

     geometry    → pin positions, hit targets, header pads
     labels      → PCB silkscreen and inspector rows
     identity    → logical name, module pin, aliases
     capabilities→ ADC / UART / DAC / input-only
     sim         → role, rails, grounds, MCU conventions
     artwork     → the SVG painter below
     hotspots    → the interactive EN button

   WHY THIS BOARD IS PORTRAIT
   --------------------------
   The 30-pin DOIT board is the long, narrow one: 51.45 × 23.37 mm, an
   aspect of 2.20. It is NOT the 38-pin DevKitC, which is wider and has
   GPIO0 broken out as a normal header pin. On this board GPIO0 is wired
   to the BOOT button and never reaches a header.

   ORIENTATION (fixed, and the same in the artwork and the pin table)
   ----------------------------------------------------------------
     · micro-USB centred on the BOTTOM edge
     · ESP32-WROOM-32 antenna end at the TOP
     · two vertical header columns, 15 pins each, 30 total
     · left column top → bottom:
         EN  VP  VN  34  35  32  33  25  26  27  14  12  13  GND  VIN
     · right column top → bottom:
         23  22  TX0 RX0 21  19  18  5   TX2 RX2 4   2   15  GND  3V3

   THE ONE DELIBERATE DEVIATION FROM TRUE SCALE
   --------------------------------------------
   At a true 23.37 mm width the ESP32-WROOM-32 module (18 mm) leaves about
   0.2 mm between the header pads and the module edge — there is no room
   for silkscreen there at all. The brief for this artwork ranks "no text
   overlaps, nothing touching a pad" above cosmetic similarity to the real
   outline, and explicitly allows widening the PCB, so the carrier board is
   drawn ~15% wider than 23.37 mm (aspect 1.87 instead of 2.20). The module
   keeps its own true 18 × 25.5 mm proportions and sits centred between the
   label columns. Nothing else about the layout is faked.

   SOURCES OF TRUTH (verified, not assumed)
   ----------------------------------------
   · DOIT ESP32 DevKit V1 datasheet (cdn.espboards.net/boards/esp32doit-devkit-v1)
       51.45 × 23.37 mm · micro-USB · CP2102 USB-to-UART · two 15-pin rows
   · Espressif ESP32-WROOM-32 datasheet
       module 18 × 25.5 mm · PCB antenna at one end of the shield can
   · Pin order confirmed against the board silkscreen, USB at the bottom
       left : EN VP VN 34 35 32 33 25 26 27 14 12 13 GND VIN
       right: 23 22 TX0 RX0 21 19 18 5 TX2 RX2 4 2 15 GND 3V3
     GPIO34/35/36/39 are input-only. GPIO0 is NOT a header pin.
   ============================================================ */

(function () {
  "use strict";

  var lib = window.NXData && window.NXData.rlComponents;
  if (!lib) return;

  /* ============================================================
     GEOMETRY — every coordinate in this file derives from here.
     ============================================================ */

  var GEO = {
    W: 268, H: 500,          /* portrait carrier, aspect 1.87 */
    R: 16,                   /* corner radius */

    PITCH: 24.6,             /* 2.54 mm header pitch at this scale */
    COL_L: 30,               /* left header column axis */
    COL_R: 238,              /* right header column axis (W − 30) */
    PIN_TOP: 78,             /* first pin: EN / GPIO23 */
    PIN_BOT: 422.4,          /* 15th pin: VIN / 3V3 */

    PAD_R: 6.2,              /* plated through-hole outer radius */
    PAD_HOLE: 2.9,           /* drill */

    LBL_L: 45,               /* left silkscreen column centre  */
    LBL_R: 223,              /* right silkscreen column centre */
    LBL_PX: 6.4,

    MOD_X: 56, MOD_W: 156,   /* ESP32-WROOM-32 substrate */
    MOD_Y: 20, MOD_H: 221,   /* 156 / 221 = 0.706 = the real 18 / 25.5 */
    ANT_Y2: 70,              /* antenna section ends here */
    SHIELD_Y: 74,            /* RF shield starts here — never over the antenna */
    SHIELD_H: 167
  };

  /* ============================================================
     THE PIN TABLE
     ------------------------------------------------------------
     Order matters: it is the physical order on the board, so the
     renderer, the hit targets and the wire endpoints all agree.
     ============================================================ */

  /* Left column, top → bottom. */
  var LEFT = [
    { id: "EN", label: "EN", mcu: "EN", type: "signal",
      aliases: ["RST", "RESET"],
      about: "Chip enable — pull low to restart the module" },
    { id: "GPIO36", label: "VP", mcu: "SENSOR_VP", type: "analog",
      cap: { adc: true }, aliases: ["VP", "36"],
      about: "ADC1 channel 0 — input only, cannot drive anything" },
    { id: "GPIO39", label: "VN", mcu: "SENSOR_VN", type: "analog",
      cap: { adc: true }, aliases: ["VN", "39"],
      about: "ADC1 channel 3 — input only, cannot drive anything" },
    { id: "GPIO34", label: "34", mcu: "GPIO34", type: "analog",
      cap: { adc: true }, about: "ADC1 channel 6 — input only" },
    { id: "GPIO35", label: "35", mcu: "GPIO35", type: "analog",
      cap: { adc: true }, about: "ADC1 channel 7 — input only" },
    { id: "GPIO32", label: "32", mcu: "GPIO32", type: "analog",
      cap: { adc: true, pwm: true }, about: "ADC1 channel 4, touch, PWM" },
    { id: "GPIO33", label: "33", mcu: "GPIO33", type: "analog",
      cap: { adc: true, pwm: true }, about: "ADC1 channel 5, touch, PWM" },
    { id: "GPIO25", label: "25", mcu: "GPIO25", type: "io",
      cap: { pwm: true }, aliases: ["DAC1"], about: "DAC channel 1, PWM" },
    { id: "GPIO26", label: "26", mcu: "GPIO26", type: "io",
      cap: { pwm: true }, aliases: ["DAC2"], about: "DAC channel 2, PWM" },
    { id: "GPIO27", label: "27", mcu: "GPIO27", type: "io",
      cap: { pwm: true }, about: "Touch capable, PWM" },
    { id: "GPIO14", label: "14", mcu: "GPIO14", type: "io",
      cap: { pwm: true }, about: "HSPI SCK, touch, PWM" },
    { id: "GPIO12", label: "12", mcu: "GPIO12", type: "io",
      cap: { pwm: true }, about: "HSPI MISO — a strapping pin, so it must be low at boot" },
    { id: "GPIO13", label: "13", mcu: "GPIO13", type: "io",
      cap: { pwm: true }, about: "HSPI MOSI, touch, PWM" },
    { id: "GND", label: "GND", mcu: "GND", type: "gnd",
      cap: { gnd: true }, about: "Common ground" },
    { id: "VIN", label: "VIN", mcu: "VIN", type: "power",
      cap: { power: "VIN", max: "5 V" },
      about: "5 V input — feeds the onboard 3.3 V regulator" }
  ];

  /* Right column, top → bottom. */
  var RIGHT = [
    { id: "GPIO23", label: "23", mcu: "GPIO23", type: "io",
      cap: { pwm: true }, about: "VSPI MOSI, PWM" },
    { id: "GPIO22", label: "22", mcu: "GPIO22", type: "io",
      cap: { pwm: true }, about: "Default I²C SCL, PWM" },
    { id: "GPIO1", label: "TX0", mcu: "U0TXD", type: "signal",
      cap: { uart: "TX0" }, aliases: ["TX", "TX0"],
      about: "UART0 transmit — wired to the USB-UART chip" },
    { id: "GPIO3", label: "RX0", mcu: "U0RXD", type: "signal",
      cap: { uart: "RX0" }, aliases: ["RX", "RX0"],
      about: "UART0 receive — wired to the USB-UART chip" },
    { id: "GPIO21", label: "21", mcu: "GPIO21", type: "io",
      cap: { pwm: true }, about: "Default I²C SDA, PWM" },
    { id: "GPIO19", label: "19", mcu: "GPIO19", type: "io",
      cap: { pwm: true }, about: "VSPI MISO, PWM" },
    { id: "GPIO18", label: "18", mcu: "GPIO18", type: "io",
      cap: { pwm: true }, about: "VSPI SCK, PWM" },
    { id: "GPIO5", label: "5", mcu: "GPIO5", type: "io",
      cap: { pwm: true }, about: "VSPI CS — a strapping pin, so it outputs a PWM glitch at boot" },
    { id: "GPIO17", label: "TX2", mcu: "U2TXD", type: "signal",
      cap: { uart: "TX2" }, aliases: ["TX2"],
      about: "UART2 transmit" },
    { id: "GPIO16", label: "RX2", mcu: "U2RXD", type: "signal",
      cap: { uart: "RX2" }, aliases: ["RX2"],
      about: "UART2 receive" },
    { id: "GPIO4", label: "4", mcu: "GPIO4", type: "io",
      cap: { adc: true, pwm: true }, about: "ADC2 channel 0, touch, PWM" },
    { id: "GPIO2", label: "2", mcu: "GPIO2", type: "io",
      cap: { adc: true, pwm: true, led: "IO2" },
      about: "Onboard IO2 LED — also a strapping pin" },
    { id: "GPIO15", label: "15", mcu: "GPIO15", type: "io",
      cap: { adc: true, pwm: true }, about: "HSPI CS — a strapping pin, must be high at boot" },
    { id: "GND1", label: "GND", mcu: "GND", type: "gnd",
      cap: { gnd: true }, about: "Common ground" },
    { id: "3V3", label: "3V3", mcu: "3V3", type: "power",
      cap: { power: "3V3", max: "600 mA" },
      about: "Regulated 3.3 V rail — the ESP32 runs at 3.3 V, never 5 V" }
  ];

  function make(p, x, y) {
    var cap = p.cap || {};
    var cat = p.type === "power" || p.type === "gnd" ? "power"
      : p.type === "analog" ? "analog"
      : "digital";
    return {
      id: p.id,
      label: p.label,
      x: x, y: y,
      type: p.type,
      logicalName: p.id,
      mcuPin: p.mcu,
      category: cat,
      electricalType: p.type,
      capabilities: cap,
      aliases: p.aliases || [],
      about: p.about || "",
      pwm: !!cap.pwm,
      hidden: false,
      hit: GEO.PITCH / 2 - 1
    };
  }

  var PINS = [];
  LEFT.forEach(function (p, i) { PINS.push(make(p, GEO.COL_L, GEO.PIN_TOP + i * GEO.PITCH)); });
  RIGHT.forEach(function (p, i) { PINS.push(make(p, GEO.COL_R, GEO.PIN_TOP + i * GEO.PITCH)); });

  /* ============================================================
     HOTSPOTS — interactive artwork that is not a pin.
     The EN button routes through the same reset path every other
     board uses; BOOT is drawn but is deliberately not a hotspot,
     because nothing in the runtime consumes a "boot" action and a
     hotspot that does nothing is worse than no hotspot at all.
     ============================================================ */

  var EN_BTN = { x: 72, y: 432, w: 24, h: 24 };
  var BOOT_BTN = { x: 172, y: 432, w: 24, h: 24 };
  var HOTSPOTS = [
    { id: "en", action: "reset",
      x: EN_BTN.x - 2, y: EN_BTN.y - 2, w: EN_BTN.w + 4, h: EN_BTN.h + 4,
      label: "ESP32 EN / reset button" }
  ];

  /* ============================================================
     ARTWORK
     ============================================================ */

  /* The DOIT carrier is the familiar blue solder-mask board, not a
     generic charcoal card.  Keep the module darker so its metal RF can and
     the ENIG pads read as separate materials at a glance. */
  var PCB = "url(#esp-board)";
  var PCB_EDGE = "#062f4a";
  var PCB_BORDER = "#3b8cad";
  var SILK = "#f2f7f8";
  var SILK_DIM = "#b7d4dc";
  var MOD_PCB = "#10271f";    /* module substrate: near-black green */
  var COPPER = "#d3ad51";

  function defs() {
    return '<defs>' +
      /* blue FR-4 solder mask with a restrained satin variation */
      '<linearGradient id="esp-board" x1="0" y1="0" x2=".9" y2="1">' +
        '<stop offset="0" stop-color="#1b79a5"/><stop offset=".5" stop-color="#12658e"/>' +
        '<stop offset="1" stop-color="#0b4e76"/></linearGradient>' +
      '<pattern id="esp-via" width="14" height="14" patternUnits="userSpaceOnUse">' +
        '<circle cx="3" cy="3" r=".7" fill="#ffffff" opacity=".055"/>' +
        '<circle cx="10" cy="10" r=".55" fill="#001d31" opacity=".12"/>' +
      '</pattern>' +
      /* satin brushed metal — the RF shield. Opaque, never glassy. */
      '<linearGradient id="esp-shield" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#c6ccd3"/><stop offset=".28" stop-color="#959da7"/>' +
        '<stop offset=".52" stop-color="#b8bfc7"/><stop offset=".78" stop-color="#848c96"/>' +
        '<stop offset="1" stop-color="#a6adb6"/></linearGradient>' +
      /* connector shell — brighter, more specular than the shield */
      '<linearGradient id="esp-usb" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#f4f7fa"/><stop offset=".24" stop-color="#a3abb5"/>' +
        '<stop offset=".5" stop-color="#dfe4e9"/><stop offset=".76" stop-color="#79828d"/>' +
        '<stop offset="1" stop-color="#c0c7cf"/></linearGradient>' +
      /* plated annular ring — metallic, no LED-style bloom */
      '<linearGradient id="esp-ring" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#dcbc6c"/><stop offset=".45" stop-color="#c19a3f"/>' +
        '<stop offset="1" stop-color="#8d6d21"/></linearGradient>' +
      '<filter id="esp-sh" x="-25%" y="-25%" width="160%" height="180%">' +
        '<feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#000" flood-opacity=".34"/>' +
      '</filter>' +
    '</defs>';
  }

  /* A plated through-hole: copper ring, dark drill. Identical diameter and
     spacing at every one of the 30 positions. */
  function pad(x, y) {
    return '<g class="pv-part pv-pad">' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + GEO.PAD_R + '" fill="url(#esp-ring)" stroke="#6f5718" stroke-width=".8"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + GEO.PAD_HOLE + '" fill="#080d12"/>' +
      '</g>';
  }

  function txt(x, y, s, cls, anchor, fill, size, extra) {
    var style = 'font-family:Arial, Helvetica Neue, Helvetica, sans-serif;text-rendering:geometricPrecision' +
      (size ? ';font-size:' + size + 'px' : '') +
      (extra ? (';' + extra) : '');
    return '<text class="' + (cls || "pcb-mini") + '" x="' + x + '" y="' + y + '"' +
      (anchor ? ' text-anchor="' + anchor + '"' : "") +
      (fill ? ' fill="' + fill + '"' : "") +
      ' font-family="Arial, Helvetica Neue, Helvetica, sans-serif"' +
      ' text-rendering="geometricPrecision"' +
      (style ? ' style="' + style + '"' : "") + '>' + s + '</text>';
  }

  /* Dark header carriers make the 30 plated holes read as a real pair of
     through-hole header rows.  They are deliberately not pv-part groups:
     the interactive pad itself remains the only hit geometry. */
  function headerRail(x) {
    var out = '<g class="pv-header-rail">' +
      '<rect x="' + (x - 6.8) + '" y="' + (GEO.PIN_TOP - 9) + '" width="13.6" height="' +
        (GEO.PIN_BOT - GEO.PIN_TOP + 18) + '" rx="2.2" fill="#082e45" stroke="#0a2130" stroke-width=".8"/>';
    for (var i = 0; i < 15; i++) {
      var y = GEO.PIN_TOP + i * GEO.PITCH;
      out += '<rect x="' + (x - 6.1) + '" y="' + (y - 6.1) + '" width="12.2" height="12.2" rx="1.2" fill="#0a1b28" stroke="#2b7896" stroke-width=".45"/>';
    }
    return out + '</g>';
  }

  /* Four small plated mounting holes are part of the carrier silhouette;
     leaving the blue keep-out ring visible gives the board a manufactured
     edge instead of a floating rounded rectangle. */
  function mountHole(x, y) {
    return '<g class="pv-part pv-mount">' +
      '<circle cx="' + x + '" cy="' + y + '" r="7.2" fill="#0a4161" stroke="#06324b" stroke-width=".7"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="5.1" fill="url(#esp-ring)" stroke="#73551a" stroke-width=".6"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="3.1" fill="#07131d"/>' +
      '</g>';
  }

  /* A restrained Espressif leaf/wordmark for the WROOM shield.  The logo is
     kept as vector artwork so it remains crisp at both board zooms. */
  function espressifMark(x, y) {
    return '<g class="pv-logo">' +
      '<path d="M' + x + ' ' + (y + 8) + 'C' + (x + 3) + ' ' + (y - 1) + ' ' + (x + 13) + ' ' + (y - 4) + ' ' + (x + 21) + ' ' + y +
        'C' + (x + 17) + ' ' + (y + 8) + ' ' + (x + 9) + ' ' + (y + 12) + ' ' + x + ' ' + (y + 8) + 'Z" fill="#4f5963"/>' +
      '<path d="M' + (x + 4) + ' ' + (y + 7) + 'L' + (x + 17) + ' ' + (y + 1) + 'M' + (x + 8) + ' ' + (y + 8) + 'L' + (x + 18) + ' ' + (y + 5) +
        '" fill="none" stroke="#c2c8ce" stroke-width=".8" opacity=".8"/>' +
      txt(x + 27, y + 8, "Espressif", "pcb-brand", "start", "#4d5660", 7.2) +
      '</g>';
  }

  /* DOIT's carrier wordmark gets the quiet open band below the RF module;
     this is more legible than hiding all identity on the metal can. */
  function doitMark(cx, cy) {
    return '<g class="pv-logo" fill="none" stroke="' + SILK + '" stroke-width="2.1" stroke-linecap="round">' +
      '<circle cx="' + (cx - 24) + '" cy="' + cy + '" r="7"/><circle cx="' + (cx - 8) + '" cy="' + cy + '" r="7"/>' +
      '<path d="M' + (cx - 31) + ' ' + cy + 'h14M' + (cx - 24) + ' ' + (cy - 7) + 'v14M' + (cx - 15) + ' ' + cy + 'h14"/>' +
      '</g>' +
      txt(cx + 17, cy + 6, "DOIT", "pcb-brand", "middle", SILK, 15, "font-weight:700;letter-spacing:1px") +
      txt(cx, cy + 22, "ESP32 DEVKIT V1", "pcb-mini", "middle", SILK_DIM, 6.4, "font-weight:700;letter-spacing:.45px") +
      txt(cx, cy + 32, "30-PIN  •  3.3 V", "pcb-mini", "middle", SILK_DIM, 5.1);
  }

  /* An SMD passive: dark body with bright metallised end caps. */
  function smd(x, y, w, h) {
    return '<g class="pv-part pv-smd">' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1" fill="#20262e" stroke="#080b0e" stroke-width=".55"/>' +
      '<rect x="' + x + '" y="' + y + '" width="2.4" height="' + h + '" fill="#b9c0c8"/>' +
      '<rect x="' + (x + w - 2.4) + '" y="' + y + '" width="2.4" height="' + h + '" fill="#b9c0c8"/>' +
      '</g>';
  }

  /* A tiny SMD indicator LED. Deliberately small — these are 0603 parts,
     not panel lamps, so they must never dominate the board. */
  function led(x, y, w, h, colour) {
    return '<g class="pv-part pv-led">' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1" fill="#2a3038" stroke="#0b0e12" stroke-width=".5"/>' +
      '<rect x="' + (x + 1.4) + '" y="' + (y + 1.2) + '" width="' + (w - 2.8) + '" height="' + (h - 2.4) + '" rx=".8" fill="' + colour + '"/>' +
      '</g>';
  }

  /* A small SMD tactile switch: metal shell, dark actuator, printed name
     inside the package so the marking never overhangs the body. */
  function button(x, y, w, h, name) {
    return '<g class="pv-part pv-switch">' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="2.5" fill="#b4bac1" stroke="#6f767f" stroke-width=".8"/>' +
      '<rect x="' + (x + 3.4) + '" y="' + (y + 3) + '" width="' + (w - 6.8) + '" height="' + (h - 12) + '" rx="2" fill="#3a4048"/>' +
      '<circle cx="' + (x + w / 2) + '" cy="' + (y + (h - 12) / 2 + 3) + '" r="3.4" fill="#5c646e"/>' +
      txt(x + w / 2, y + h - 3.4, name, "pcb-lbl pv-pin-label", "middle", SILK, GEO.LBL_PX) +
      '</g>';
  }

  /* The ESP32-WROOM-32: substrate, exposed PCB antenna at the top, opaque
     satin RF shield over the rest, castellations along both long edges.
     The shield is inset 6 px from the substrate so the castellated contact
     row stays visible down both edges, as it is on the real module. */
  function module() {
    var mx = GEO.MOD_X, mw = GEO.MOD_W, my = GEO.MOD_Y;
    var sx = mx + 6, sw = mw - 12;

    var cast = "";
    for (var i = 0; i < 12; i++) {
      var cy = my + 84 + i * 13;
      cast += '<rect x="' + mx + '" y="' + cy + '" width="4" height="7" rx=".6" fill="#c8a24a" stroke="#795d1e" stroke-width=".45"/>';
      cast += '<rect x="' + (mx + mw - 4) + '" y="' + cy + '" width="4" height="7" rx=".6" fill="#c8a24a" stroke="#795d1e" stroke-width=".45"/>';
      cast += '<rect x="' + (mx + 1) + '" y="' + (cy + 1) + '" width="2" height="2" fill="#f2d276" opacity=".72"/>';
      cast += '<rect x="' + (mx + mw - 3) + '" y="' + (cy + 1) + '" width="2" height="2" fill="#f2d276" opacity=".72"/>';
    }

    return '<g class="pv-part pv-module" filter="url(#esp-sh)">' +
        /* A. dark module PCB substrate */
        '<rect x="' + mx + '" y="' + my + '" width="' + mw + '" height="' + GEO.MOD_H + '" rx="3" fill="' + MOD_PCB + '" stroke="#050a08" stroke-width="1.1"/>' +
        cast +
      '</g>' +
      /* D. PCB antenna — exposed meander, never covered by the shield */
      '<g class="pv-antenna">' +
        '<rect x="' + (mx + 2) + '" y="' + (my + 3) + '" width="' + (mw - 4) + '" height="' + (GEO.ANT_Y2 - my - 3) + '" rx="2" fill="#16281f"/>' +
        '<path d="M' + (mx + 4) + ' ' + (my + 8) + 'H' + (mx + mw - 4) + '" fill="none" stroke="#2f684c" stroke-width="1" opacity=".65"/>' +
        '<path d="M74 66V30H94V62H114V30H134V62H154V30H174V62H194V66"' +
          ' fill="none" stroke="' + COPPER + '" stroke-width="2.4" stroke-linejoin="round" opacity=".92"/>' +
      '</g>' +
      /* B. opaque satin RF shield — no internal dies visible through it */
      '<g class="pv-shield">' +
        '<rect x="' + sx + '" y="' + GEO.SHIELD_Y + '" width="' + sw + '" height="' + GEO.SHIELD_H + '" rx="2.5" fill="url(#esp-shield)" stroke="#6d757f" stroke-width="1.1"/>' +
        '<path d="M' + (sx + 6) + ' ' + (GEO.SHIELD_Y + 6) + 'h' + (sw - 12) + 'v' + (GEO.SHIELD_H - 12) + 'h-' + (sw - 12) + 'Z" fill="none" stroke="#ffffff" stroke-width=".8" opacity=".22"/>' +
        '<circle cx="' + (sx + 8) + '" cy="' + (GEO.SHIELD_Y + 8) + '" r="1.6" fill="#656e77" opacity=".7"/>' +
        '<circle cx="' + (sx + sw - 8) + '" cy="' + (GEO.SHIELD_Y + GEO.SHIELD_H - 8) + '" r="1.6" fill="#656e77" opacity=".7"/>' +
        /* Laser-etched manufacturer and module markings on the can. */
        espressifMark(sx + 15, GEO.SHIELD_Y + 24) +
        txt(mx + mw / 2, GEO.SHIELD_Y + 72, "ESP32-WROOM-32", "pcb-chip", "middle", "#454d56", 8.2, "font-weight:700;letter-spacing:.25px") +
        txt(mx + mw / 2, GEO.SHIELD_Y + 84, "2.4 GHz  •  Wi-Fi + Bluetooth", "pcb-mini", "middle", "#59636d", 5.2) +
        txt(mx + mw / 2, GEO.SHIELD_Y + GEO.SHIELD_H - 20, "FCC / CE", "pcb-mini", "middle", "#59636d", 5.3) +
      '</g>';
  }

  function artwork() {
    var s = defs();

    /* ---- carrier board ---------------------------------------- */
    s += '<g filter="url(#esp-sh)">' +
      '<rect x="0" y="0" width="' + GEO.W + '" height="' + GEO.H + '" rx="' + GEO.R + '" fill="' + PCB + '" stroke="' + PCB_EDGE + '" stroke-width="1.6"/>' +
      '<rect x="3" y="3" width="' + (GEO.W - 6) + '" height="' + (GEO.H - 6) + '" rx="' + (GEO.R - 2) + '" fill="url(#esp-via)" opacity=".65"/>' +
      '<rect x="4" y="4" width="' + (GEO.W - 8) + '" height="' + (GEO.H - 8) + '" rx="' + (GEO.R - 3) + '" fill="none" stroke="' + PCB_BORDER + '" stroke-width=".8"/>' +
      '</g>';

    /* ---- mounting holes and header housings --------------------- */
    s += mountHole(14, 16) + mountHole(GEO.W - 14, 16) +
      mountHole(14, GEO.H - 16) + mountHole(GEO.W - 14, GEO.H - 16);
    s += headerRail(GEO.COL_L) + headerRail(GEO.COL_R);

    /* ---- module ---------------------------------------------- */
    s += module();

    /* ---- copper traces: module UART down to the USB-UART chip --
       These sit in the clear channel between the two label columns,
       so they can never cross a silkscreen label. */
    s += '<g class="pv-traces">' +
      '<path d="M78 241V350" fill="none" stroke="#1d3b33" stroke-width="1.6"/>' +
      '<path d="M86 241V350" fill="none" stroke="#1d3b33" stroke-width="1.6"/>' +
      '<path d="M94 241V350" fill="none" stroke="#1d3b33" stroke-width="1.6"/>' +
      '</g>';

    /* ---- manufacturer mark in the deliberately clear centre band */
    s += '<g class="pv-silkscreen">' +
      '<rect x="99" y="255" width="70" height="52" rx="3" fill="none" stroke="#b7d4dc" stroke-width=".75" opacity=".68"/>' +
      doitMark(134, 273) +
      '</g>';

    /* ---- supporting passives ---------------------------------
       Two small clusters at realistic 0402/0603 scale: the UART bridge's
       own decoupling next to the CP2102, the regulator's next to the
       AMS1117. Sizes vary so they read as discrete parts, not a dashed
       line, and neither cluster strays into the antenna keep-out. */
    s += smd(74, 316, 11, 6) + smd(90, 314, 9, 10) + smd(104, 317, 8, 5);
    s += smd(166, 316, 11, 6) + smd(182, 314, 9, 10) + smd(196, 317, 8, 5);

    /* ---- USB-UART bridge and 3.3 V regulator ------------------ */
    s += '<g class="pv-part pv-ic">' +
      '<rect x="68" y="348" width="42" height="42" rx="2.4" fill="#0e141a" stroke="#05070a" stroke-width=".9"/>' +
      '<g fill="#aeb7c1">' +
        '<rect x="72" y="345" width="4" height="4"/><rect x="82" y="345" width="4" height="4"/><rect x="92" y="345" width="4" height="4"/><rect x="102" y="345" width="4" height="4"/>' +
        '<rect x="72" y="389" width="4" height="4"/><rect x="82" y="389" width="4" height="4"/><rect x="92" y="389" width="4" height="4"/><rect x="102" y="389" width="4" height="4"/>' +
        '<rect x="65" y="355" width="4" height="4"/><rect x="65" y="365" width="4" height="4"/><rect x="65" y="375" width="4" height="4"/><rect x="65" y="385" width="4" height="4"/>' +
        '<rect x="109" y="355" width="4" height="4"/><rect x="109" y="365" width="4" height="4"/><rect x="109" y="375" width="4" height="4"/><rect x="109" y="385" width="4" height="4"/>' +
      '</g>' +
      '<circle cx="74" cy="354" r="1.7" fill="#5d656f"/>' +
      txt(89, 371, "CP2102", "pcb-chip", "middle", "#c3cad2", 6.6, "font-weight:700") +
      txt(89, 381, "USB-UART", "pcb-mini", "middle", "#9faab4", 4.8) +
      '</g>';
    s += '<g class="pv-part pv-ic">' +
      '<rect x="164" y="348" width="36" height="5" rx="1" fill="url(#esp-usb)" stroke="#69727c" stroke-width=".6"/>' +
      '<rect x="164" y="352" width="36" height="25" rx="2" fill="#151b21" stroke="#05070a" stroke-width=".9"/>' +
      '<rect x="169" y="377" width="6" height="6" fill="#b6bdc5"/><rect x="179" y="377" width="6" height="6" fill="#b6bdc5"/><rect x="189" y="377" width="6" height="6" fill="#b6bdc5"/>' +
      txt(182, 367, "AMS1117", "pcb-chip", "middle", "#c3cad2", 6.1, "font-weight:700") +
      txt(182, 388, "3V3 REG", "pcb-mini", "middle", SILK_DIM, 4.8) +
      '</g>';

    /* ---- indicators ------------------------------------------ */
    s += led(116, 419, 8, 6, "#40e58e");
    s += txt(127, 424, "PWR", "pcb-mini", "start", SILK, GEO.LBL_PX);
    s += led(116, 433, 8, 6, "#3b82f6");
    s += txt(127, 438, "IO2", "pcb-mini", "start", SILK, GEO.LBL_PX);

    /* ---- EN and BOOT ------------------------------------------ */
    s += button(EN_BTN.x, EN_BTN.y, EN_BTN.w, EN_BTN.h, "EN");
    s += button(BOOT_BTN.x, BOOT_BTN.y, BOOT_BTN.w, BOOT_BTN.h, "BOOT");

    /* ---- micro-USB, centred, projecting just past the edge ---- */
    s += '<g class="pv-part pv-usb" filter="url(#esp-sh)">' +
      '<rect x="111" y="460" width="46" height="42" rx="3" fill="url(#esp-usb)" stroke="#626b76" stroke-width="1"/>' +
      '<path d="M114 464H154" stroke="#ffffff" stroke-width="2" opacity=".28"/>' +
      '<rect x="114" y="481" width="40" height="18" rx="2.2" fill="#454d56" stroke="#767f89" stroke-width=".7"/>' +
      '<rect x="118" y="485" width="32" height="10" rx="1.6" fill="#0b1117"/>' +
      '<rect x="121" y="487" width="26" height="2" rx=".6" fill="#c2a64e" opacity=".88"/>' +
      '<rect x="106" y="468" width="5" height="10" rx="1" fill="#9aa2ab" stroke="#626b76" stroke-width=".5"/>' +
      '<rect x="157" y="468" width="5" height="10" rx="1" fill="#9aa2ab" stroke="#626b76" stroke-width=".5"/>' +
      txt(134, 456, "micro-USB", "pcb-mini", "middle", SILK_DIM, 4.8) +
      '</g>';

    /* ---- silkscreen ------------------------------------------- */
    s += txt(40, 486, "ESP32 DEVKIT V1", "pcb-lbl pv-pin-label", "start", SILK_DIM, GEO.LBL_PX);

    var labels = "";
    PINS.forEach(function (p) {
      var lx = p.x === GEO.COL_L ? GEO.LBL_L : GEO.LBL_R;
      labels += txt(lx, p.y + 2.2, p.label, "pcb-lbl pv-pin-label", "middle", SILK, GEO.LBL_PX);
    });
    s += labels;

    /* ---- header pads, drawn last so nothing covers them ------- */
    var pads = "";
    PINS.forEach(function (p) { pads += pad(p.x, p.y); });
    s += pads;

    return '<g class="pv-esp32">' + s + '</g>';
  }

  /* ============================================================
     REGISTRATION
     ============================================================ */

  lib.register({
    id: "esp32-devkit",
    name: "ESP32 DevKit",
    cat: "Boards",
    w: GEO.W, h: GEO.H,
    displayName: "ESP32 DevKit V1", manufacturer: "DOIT", model: "ESP32-WROOM-32 (30-pin)",
    type: "Microcontroller board", subcategory: "ESP32",
    aliases: ["esp32", "esp32 wroom", "devkit v1", "esp32 devkit v1", "doit esp32"],
    tags: ["microcontroller", "wifi", "bluetooth", "3.3v", "iot"],
    desc: "Dual-core 240 MHz board with built-in Wi-Fi and Bluetooth. Runs at 3.3 V, so its pins must never be fed 5 V.",
    info: {
      "Logic voltage": "3.3 V — 5 V on a pin will damage it",
      "GPIO": "25 GPIO on the headers; GPIO34–39 are input-only",
      "ADC": "12-bit (0–4095) on GPIO32–39 — ADC2 is unusable while Wi-Fi is on",
      "UART": "UART0 on TX0/RX0 goes to the USB chip; UART2 on TX2/RX2 is free",
      "Strapping": "GPIO0 (BOOT), GPIO2, GPIO5, GPIO12 and GPIO15 set the boot mode — GPIO0 is not a header pin",
      "Pin naming": "Sketches use the GPIO number, e.g. digitalWrite(2, HIGH)"
    },
    dimensionsPhysical: { width: 23.37, height: 51.45, unit: "mm" },
    documentation: "https://docs.espressif.com/projects/arduino-esp32/en/latest/",
    props: [],
    sim: {
      role: "mcu",
      rails: [{ pin: "3V3", v: 3.3 }],
      grounds: ["GND", "GND1"],
      mcu: {
        logicV: 3.3, adcMax: 4095, pinPrefix: "GPIO", ledBuiltin: 2,
        gpioRecommendedSourceMa: 12, gpioAbsoluteMaxSourceMa: 20, gpioMaxVoltage: 3.6,
        pwmAnyOutput: true,
        inputOnlyPins: ["GPIO34", "GPIO35", "GPIO36", "GPIO39"],
        pinAliases: {
          "0": "GPIO0", "1": "GPIO1", "2": "GPIO2", "3": "GPIO3", "4": "GPIO4", "5": "GPIO5",
          "12": "GPIO12", "13": "GPIO13", "14": "GPIO14", "15": "GPIO15", "16": "GPIO16",
          "17": "GPIO17", "18": "GPIO18", "19": "GPIO19", "21": "GPIO21", "22": "GPIO22",
          "23": "GPIO23", "25": "GPIO25", "26": "GPIO26", "27": "GPIO27", "32": "GPIO32",
          "33": "GPIO33", "34": "GPIO34", "35": "GPIO35", "36": "GPIO36", "39": "GPIO39",
          "VP": "GPIO36", "VN": "GPIO39"
        },
        analogAliases: {
          "32": "GPIO32", "33": "GPIO33", "34": "GPIO34", "35": "GPIO35",
          "36": "GPIO36", "39": "GPIO39", "VP": "GPIO36", "VN": "GPIO39"
        }
      }
    },
    educational: {
      what: "A 3.3 V board with Wi-Fi and Bluetooth built in — the usual choice for connected robotics projects.",
      works: "Two cores at 240 MHz run your sketch and the radio stack at the same time. Because it is 3.3 V, every sensor and module you attach must also be 3.3 V or use a level shifter.",
      connect: "Power it from the micro-USB socket. GPIO34–39 are input-only, so they cannot drive anything. Never connect 5 V to a GPIO."
    },
    pins: PINS,
    hotspots: HOTSPOTS,
    svg: function () { return artwork(); }
  });
})();
