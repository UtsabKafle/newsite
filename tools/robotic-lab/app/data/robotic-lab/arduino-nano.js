/* ============================================================
   NEXORA · Robotic Lab / Arduino Nano (classic) — authoritative model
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
   · Official pinout  https://content.arduino.cc/assets/Pinout-NANO_latest.pdf
       Left column  (top→bottom): D13 +3V3 AREF A0 A1 A2 A3 A4 A5 A6 A7 +5V RESET GND VIN
       Right column (top→bottom): D12 ~D11 ~D10 ~D9 D8 D7 ~D6 ~D5 D4 ~D3 D2 GND RESET D0/RX D1/TX
       A0-A5 carry a digital alias (D14-D19); A6 and A7 are ADC[6]/ADC[7] only.
       D7 and D8 carry NO PWM marker.
       The USB connector is at the TOP of that drawing, so with the USB on the
       left the DIGITAL row is the upper edge and the ANALOG/POWER row the
       lower edge — the same convention this simulator already uses for the Uno.
   · Official schematic  https://content.arduino.cc/assets/NanoV3.3_sch.pdf
       IC1 FT232RL (USB bridge) · IC2 LM1117IMPX-5.0 (5 V regulator)
       IC3 328P-MUR = ATmega328P in TQFP-32 · X1 16 MHz crystal
       J1 USB-MiniB · SW1 reset · F1 500 mA polyfuse · D1 M7 protection diode
       D2 PWR LED · D3 L LED · D4/D5 TX/RX LEDs on the FT232RL's CBUS0/CBUS1
       3V3 comes from the FT232RL's own 3V3OUT (pin 17), 50 mA — the classic
       Nano has NO separate 3.3 V regulator.
   · Official board photograph (store product A000005, front)
       Confirms the row order above, the TQFP-32 package, the Mini-B connector
       and that there is no barrel jack and no ICSP header on the top side.

   WHAT THIS BOARD DELIBERATELY DOES NOT HAVE
   ------------------------------------------
   No barrel jack, no ATmega16U2, no duplicated SDA/SCL header, no ICSP block,
   no second 3.3 V regulator.  The FT232RL and the ICSP header both live on the
   UNDERSIDE of a real Nano; the FT232RL is drawn here because the
   USB → FT232RL → UART → ATmega328P path is the whole point of the board,
   and the ICSP is not drawn because a top-down view does not show it.
   ============================================================ */

(function () {
  "use strict";

  var lib = window.NXData && window.NXData.rlComponents;
  if (!lib) return;

  /* ============================================================
     GEOMETRY — every coordinate in this file derives from here.
     ============================================================ */

  var GEO = {
    W: 270, H: 108,          /* real board 45 × 18 mm → aspect 2.5 */
    PITCH: 15.24,            /* 2.54 mm header pitch at this board scale */
    R: 3,                    /* corner radius */

    /* The two rows are 6 × 2.54 mm apart — the 0.6 in DIP spacing that lets
       the board straddle a breadboard centre channel. Centred on 18 mm, that
       puts each row 1.38 mm in from its long edge. */
    TOP_Y: 8.28,             /* digital header row, near the upper long edge */
    BOT_Y: 99.72,            /* analog + power header row, near the lower edge */
    X0: 28.5,                /* first pin; the USB connector owns the end */

    /* Silkscreen sits *inside* the board on both rows, as on the real part:
       below the digital pads and above the analog pads. */
    LABEL_TOP_Y: 21.5,
    LABEL_BOT_Y: 86.5,
    LABEL_PX: 5.6,           /* the real silkscreen is ~1 mm on an 18 mm board */

    HOLE_R: 4                /* plain corner holes, unplated */
  };

  /* ============================================================
     THE PIN TABLE
     ------------------------------------------------------------
     Order is the physical order on the board, so the renderer, the
     hit targets and the wire endpoints all agree. `cap` is the
     capability set the tooltip, the inspector and validation read.
     ============================================================ */

  /* Digital header — the upper edge, USB on the left. */
  var DIGITAL = [
    { id: "D12", label: "D12", mcu: "PB4", cap: { spi: "MISO" } },
    { id: "D11", label: "D11", mcu: "PB3", cap: { pwm: true, spi: "MOSI" } },
    { id: "D10", label: "D10", mcu: "PB2", cap: { pwm: true, spi: "SS" } },
    { id: "D9",  label: "D9",  mcu: "PB1", cap: { pwm: true, timer: "Timer1" } },
    { id: "D8",  label: "D8",  mcu: "PB0", cap: {} },
    { id: "D7",  label: "D7",  mcu: "PD7", cap: {} },
    { id: "D6",  label: "D6",  mcu: "PD6", cap: { pwm: true, timer: "Timer0" } },
    { id: "D5",  label: "D5",  mcu: "PD5", cap: { pwm: true, timer: "Timer0" } },
    { id: "D4",  label: "D4",  mcu: "PD4", cap: {} },
    { id: "D3",  label: "D3",  mcu: "PD3", cap: { pwm: true, interrupt: "INT1", timer: "Timer2" } },
    { id: "D2",  label: "D2",  mcu: "PD2", cap: { interrupt: "INT0" } },
    { id: "GND1", label: "GND", mcu: "GND", type: "gnd", cap: { gnd: true },
      about: "Common ground — the same net as the other GND pin" },
    { id: "RST1", label: "RST", mcu: "PC6", type: "signal", cap: { reset: true },
      about: "Active-low reset — the same signal as the other RST pin" },
    { id: "D0",  label: "D0",  mcu: "PD0", cap: { uart: "RX" },
      aliases: ["RX"], about: "Serial receive — from the FT232RL's TXD" },
    { id: "D1",  label: "D1",  mcu: "PD1", cap: { uart: "TX" },
      aliases: ["TX"], about: "Serial transmit — to the FT232RL's RXD" }
  ];

  /* Analog + power header — the lower edge, USB on the left. */
  var ANALOG = [
    { id: "D13", label: "D13", mcu: "PB5", cap: { spi: "SCK", led: "L" },
      about: "Onboard L LED" },
    { id: "3V3", label: "3V3", mcu: "3V3", type: "power", cap: { power: "3V3", max: "50 mA" },
      about: "3.3 V rail — supplied by the FT232RL's own regulator" },
    { id: "AREF", label: "AREF", mcu: "AREF", type: "analog", cap: { aref: true },
      about: "Analog reference input for the ADC" },
    { id: "A0", label: "A0", mcu: "PC0", type: "analog", cap: { adc: true, digital: "D14" } },
    { id: "A1", label: "A1", mcu: "PC1", type: "analog", cap: { adc: true, digital: "D15" } },
    { id: "A2", label: "A2", mcu: "PC2", type: "analog", cap: { adc: true, digital: "D16" } },
    { id: "A3", label: "A3", mcu: "PC3", type: "analog", cap: { adc: true, digital: "D17" } },
    { id: "A4", label: "A4", mcu: "PC4", type: "analog", cap: { adc: true, digital: "D18", i2c: "SDA" },
      aliases: ["SDA"], about: "I²C data — there is no separate SDA header pin on a Nano" },
    { id: "A5", label: "A5", mcu: "PC5", type: "analog", cap: { adc: true, digital: "D19", i2c: "SCL" },
      aliases: ["SCL"], about: "I²C clock — there is no separate SCL header pin on a Nano" },
    { id: "A6", label: "A6", mcu: "ADC6", type: "analog", cap: { adc: true },
      about: "Analog input only — this pin has no digital driver" },
    { id: "A7", label: "A7", mcu: "ADC7", type: "analog", cap: { adc: true },
      about: "Analog input only — this pin has no digital driver" },
    { id: "5V", label: "5V", mcu: "5V", type: "power", cap: { power: "5V" },
      about: "Regulated 5 V rail" },
    { id: "RST", label: "RST", mcu: "PC6", type: "signal", cap: { reset: true },
      about: "Active-low reset — the same signal as the other RST pin" },
    { id: "GND", label: "GND", mcu: "GND", type: "gnd", cap: { gnd: true },
      about: "Common ground — the same net as the other GND pin" },
    { id: "VIN", label: "VIN", mcu: "VIN", type: "power", cap: { power: "VIN", max: "7–12 V" },
      about: "External supply input — feeds the LM1117 regulator" }
  ];

  function place(list, y) {
    return list.map(function (p, i) {
      return {
        id: p.id,
        label: p.label,
        x: GEO.X0 + i * GEO.PITCH,
        y: y,
        type: p.type || (/^A\d$/.test(p.id) ? "analog" : "io"),
        /* identity */
        logicalName: p.id,
        mcuPin: p.mcu,
        category: p.type === "power" ? "power" : p.type === "gnd" ? "power" :
          (/^A\d$/.test(p.id) ? "analog" : p.id === "AREF" ? "power" : "digital"),
        electricalType: p.type || (/^A\d$/.test(p.id) ? "analog" : "io"),
        capabilities: p.cap || {},
        aliases: p.aliases || [],
        about: p.about || "",
        /* PWM mirrors the capability so anything reading the historical
           `pwm` flag keeps working. */
        pwm: !!(p.cap && p.cap.pwm),
        /* Half the pitch less a margin: the largest radius that cannot
           reach the neighbouring pin. */
        hit: GEO.PITCH / 2 - 1
      };
    });
  }

  var PINS = []
    .concat(place(DIGITAL, GEO.TOP_Y))
    .concat(place(ANALOG, GEO.BOT_Y));

  /* ============================================================
     HOTSPOTS — interactive artwork that is not a pin.
     ============================================================ */

  var RESET_BTN = { x: 162, y: 50, w: 21, h: 21 };
  var HOTSPOTS = [
    { id: "reset", action: "reset",
      x: RESET_BTN.x - 2, y: RESET_BTN.y - 2, w: RESET_BTN.w + 4, h: RESET_BTN.h + 4,
      label: "Arduino Nano reset button" }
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
          '<feDropShadow dx="0" dy="1.2" stdDeviation="1.2" flood-color="#000" flood-opacity=".32"/>' +
        "</filter>" +
      "</defs>"
    );
  }

  function txt(x, y, s, cls, anchor, extra) {
    return '<text class="' + cls + '" x="' + x + '" y="' + y +
      '" text-anchor="' + (anchor || "middle") + '" font-family="Arial, Helvetica Neue, Helvetica, sans-serif" ' +
      'text-rendering="geometricPrecision"' + (extra || "") + ">" + s + "</text>";
  }

  /* A plain unplated corner hole, as on the real board. */
  function hole(x, y) {
    var r = GEO.HOLE_R;
    return '<g class="pv-part pv-hole">' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r + 0.6) + '" fill="' + PCB_D + '"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#eef2f4"/>' +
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

  /* ATmega328P-AU: TQFP-32, pads on all four sides. */
  function tqfp(cx, cy, size, p) {
    var body = size, half = size / 2, pad = 3.4, n = 8;
    var step = size / (n + 1);
    var pads = "";
    for (var i = 1; i <= n; i++) {
      var o = -half + i * step;
      pads += '<rect x="' + (cx + o - pad / 2) + '" y="' + (cy - half - pad) + '" width="' + pad + '" height="' + pad + '"/>';
      pads += '<rect x="' + (cx + o - pad / 2) + '" y="' + (cy + half) + '" width="' + pad + '" height="' + pad + '"/>';
      pads += '<rect x="' + (cx - half - pad) + '" y="' + (cy + o - pad / 2) + '" width="' + pad + '" height="' + pad + '"/>';
      pads += '<rect x="' + (cx + half) + '" y="' + (cy + o - pad / 2) + '" width="' + pad + '" height="' + pad + '"/>';
    }
    return '<g class="pv-part pv-mcu" filter="url(#' + p + '-sh)">' +
      '<g fill="#c3c9d1">' + pads + "</g>" +
      '<rect x="' + (cx - half) + '" y="' + (cy - half) + '" width="' + body + '" height="' + body +
        '" rx="1.5" fill="url(#' + p + '-black)" stroke="#04060a" stroke-width=".7"/>' +
      '<circle cx="' + (cx - half + 4) + '" cy="' + (cy - half + 4) + '" r="1.6" fill="#767e87"/>' +
      txt(cx, cy + 1.6, "ATMEGA328P", "pcb-nano-chip", "middle") +
      txt(cx, cy + 8.2, "IC3", "pcb-ref", "middle") +
      "</g>";
  }

  /* FT232RL: SSOP-28, 14 pads per long side. */
  function ssop(x, y, w, h, p, part, refdes) {
    var n = 14, step = w / n, pads = "";
    for (var i = 0; i < n; i++) {
      var px = x + i * step + step / 2 - 1;
      pads += '<rect x="' + px + '" y="' + (y - 2.6) + '" width="2" height="2.6"/>';
      pads += '<rect x="' + px + '" y="' + (y + h) + '" width="2" height="2.6"/>';
    }
    return '<g class="pv-part pv-ft232" filter="url(#' + p + '-sh)">' +
      '<g fill="#c3c9d1">' + pads + "</g>" +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h +
        '" rx="1.2" fill="url(#' + p + '-black)" stroke="#04060a" stroke-width=".6"/>' +
      '<circle cx="' + (x + 4) + '" cy="' + (y + 4) + '" r="1.4" fill="#767e87"/>' +
      txt(x + w / 2, y + h / 2 + 1.2, part, "pcb-nano-chip", "middle") +
      txt(x + w / 2, y + h - 3.2, refdes, "pcb-ref", "middle") +
      "</g>";
  }

  /* ============================================================
     THE PAINTER
     ============================================================ */

  function svg() {
    var p = "pv-nano";
    var s = defs(p);

    /* ---- board ---- */
    s += '<g filter="url(#' + p + '-sh)">' +
      /* The Nano is a rounded, narrow PCB rather than a generic rectangle. */
      '<path d="M10 0H260Q270 0 270 10V98Q270 108 260 108H10Q0 108 0 98V10Q0 0 10 0Z" ' +
        'fill="url(#' + p + '-board)" stroke="' + PCB_D + '" stroke-width="1.4"/>' +
      '<path d="M11 1H259Q269 1 269 11V97Q269 107 259 107H11Q1 107 1 97V11Q1 1 11 1Z" ' +
        'fill="none" stroke="' + PCB_L + '" stroke-width=".6" opacity=".58"/>' +
      '<path d="M10 0H260Q270 0 270 10V98Q270 108 260 108H10Q0 108 0 98V10Q0 0 10 0Z" ' +
        'fill="url(#' + p + '-via)" stroke="none"/>' +
      "</g>";

    /* ---- copper routing ------------------------------------------
       Only the paths the board actually depends on, and every one of
       them runs through a band that carries no silkscreen: a trace
       through a pin name reads worse than no trace at all. */
    s += '<g class="pv-traces" fill="none" stroke-linecap="round">' +
      /* USB VBUS and data into the FT232RL */
      '<path d="M38 44H46" stroke="#d8b24b" stroke-width="1.4" opacity=".55"/>' +
      '<path d="M38 54H46" stroke="#d8b24b" stroke-width="1.2" opacity=".5"/>' +
      '<path d="M38 64H46" stroke="#d8b24b" stroke-width="1.2" opacity=".5"/>' +
      /* FT232RL UART across to the 328P */
      '<path d="M102 46H107V54H108" stroke="#d8b24b" stroke-width="1" opacity=".45"/>' +
      /* 5 V rail along the lower band */
      '<path d="M46 90H156" stroke="#2fbfa0" stroke-width="1.8" opacity=".4"/>' +
      /* crystal into the MCU */
      '<path d="M162 40H156" stroke="#9fd8de" stroke-width="1" opacity=".4"/>' +
      "</g>";

    /* ---- corner holes (the real board has no plated mounting holes) ---- */
    s += '<g class="pv-holes">' +
      hole(13, 9) + hole(GEO.W - 13, 9) + hole(13, GEO.H - 9) + hole(GEO.W - 13, GEO.H - 9) +
      "</g>";

    /* ---- Mini-B USB connector (board end, overhanging the edge) ----
       Real part: 7.7 mm wide × 6 mm deep → 46 × 36 px at this scale. */
    s += '<g class="pv-part pv-usb" filter="url(#' + p + '-sh)">' +
      '<rect x="-6" y="34" width="46" height="40" rx="1.6" fill="url(#' + p + '-metal)" stroke="#5f6771" stroke-width="1"/>' +
      '<rect x="-6" y="34" width="46" height="5" fill="#ffffff" opacity=".16"/>' +
      /* the trapezoidal Mini-B shell opening */
      '<path d="M0 42h30l3 3v18l-3 3H0Z" fill="#6e7680" stroke="#4a525b" stroke-width=".8"/>' +
      '<path d="M3 46h25l2 2v12l-2 2H3Z" fill="#e7e2d9"/>' +
      '<path d="M7 50h18l1 1v6l-1 1H7Z" fill="#f6f3ee"/>' +
      /* the five signal legs, as on the real SMD connector */
      '<g fill="#c3c9d1" stroke="#7d848e" stroke-width=".3">' +
        '<rect x="33" y="40" width="5" height="3"/>' +
        '<rect x="33" y="46" width="5" height="3"/>' +
        '<rect x="33" y="52" width="5" height="3"/>' +
        '<rect x="33" y="58" width="5" height="3"/>' +
        '<rect x="33" y="64" width="5" height="3"/>' +
      "</g>" +
      txt(18, 78, "MINI-B", "pcb-ref", "middle") +
      "</g>";

    /* ---- FT232RL USB bridge ----
       On a real Nano this sits on the underside; it is drawn here because
       the USB → FT232RL → UART path is the point of the board. */
    s += ssop(48, 30, 54, 28, p, "FT232RL", "IC1");

    /* ---- ATmega328P in TQFP-32, between the two header rows ---- */
    s += tqfp(134, 52, 40, p);

    /* ---- 16 MHz crystal (2-terminal, unlike the Uno's resonator) ---- */
    s += '<g class="pv-part pv-xtal" filter="url(#' + p + '-sh)">' +
      '<rect x="162" y="32" width="19" height="15" rx="2" fill="url(#' + p + '-metal)" stroke="#6f7782" stroke-width=".7"/>' +
      '<rect x="165" y="35" width="13" height="9" rx="1" fill="#c9ced5"/>' +
      txt(171.5, 42, "16MHz", "pcb-ref", "middle", ' fill="#39424c"') +
      "</g>";

    /* ---- reset button (SMD tactile switch) ---- */
    s += '<g class="pv-part pv-reset" filter="url(#' + p + '-sh)">' +
      '<rect x="162" y="50" width="21" height="21" rx="1.6" fill="#c9ced6" stroke="#8b929c" stroke-width=".7"/>' +
      '<circle cx="172.5" cy="60.5" r="6.4" fill="#e9ebee" stroke="#9aa1aa" stroke-width=".8"/>' +
      '<circle cx="172.5" cy="60.5" r="3.2" fill="#d3d7dc"/>' +
      txt(172.5, 77, "RST", "pcb-ref", "middle") +
      "</g>";

    /* ---- 5 V regulator: LM1117IMPX-5.0 in SOT-223 ---- */
    var rx = 190, ry = 30, rw = 39, rh = 21;
    var rleads = "";
    for (var i = 0; i < 3; i++) {
      rleads += '<rect x="' + (rx + 6 + i * 12) + '" y="' + (ry + rh) + '" width="4" height="4" ' +
        'fill="#c3c9d1" stroke="#7d848e" stroke-width=".3"/>';
    }
    s += '<g class="pv-part pv-reg" filter="url(#' + p + '-sh)">' +
      '<rect x="' + rx + '" y="' + (ry - 3.4) + '" width="' + rw + '" height="4" rx=".8" ' +
        'fill="url(#' + p + '-metal)" stroke="#767d87" stroke-width=".4"/>' + rleads +
      '<rect x="' + rx + '" y="' + ry + '" width="' + rw + '" height="' + rh + '" rx="1.2" ' +
        'fill="url(#' + p + '-black)" stroke="#04060a" stroke-width=".6"/>' +
      txt(rx + rw / 2, ry + rh / 2 + 1.6, "LM1117", "pcb-nano-chip", "middle") +
      txt(rx + rw / 2, ry + rh - 3.1, "IC2", "pcb-ref", "middle") +
      "</g>";

    /* ---- M7 protection diode + 500 mA polyfuse ---- */
    s += '<g class="pv-part pv-m7">' +
      '<rect x="238" y="30" width="14" height="9" rx="1.4" fill="#181d23" stroke="#05070a" stroke-width=".5"/>' +
      '<rect x="238" y="30" width="3" height="9" fill="#c8ced6"/>' +
      txt(245, 35.5, "M7", "pcb-ref", "middle", ' fill="#8f97a2"') + "</g>";
    s += '<g class="pv-part pv-fuse">' +
      '<rect x="232" y="42" width="9" height="16" rx="1.6" fill="#cfb43f" stroke="#8b7622" stroke-width=".5"/>' +
      /* the refdes goes inside the part: below it there is only the pin-name
         band, and beside it only the RX LED */
      txt(236.5, 52, "F1", "pcb-ref", "middle", ' fill="#6b561a"') + "</g>";

    /* ---- status LEDs: PWR, L, TX, RX ----
       TX and RX are driven by the FT232RL's CBUS0/CBUS1, not by the 328P. */
    function led(x, color, label, cls) {
      return '<g class="pv-part pv-led">' +
        '<circle cx="' + (x + 4.5) + '" cy="62.5" r="6" fill="' + color + '" opacity=".1"/>' +
        '<rect x="' + (x - 2) + '" y="61" width="2" height="3" rx=".4" fill="#c3c9d1" stroke="#7d848e" stroke-width=".3"/>' +
        '<rect x="' + x + '" y="60" width="9" height="5" rx=".8" fill="' + color +
          '" class="' + (cls || "") + '" stroke="#0a0d11" stroke-width=".35"/>' +
        '<rect x="' + (x + 1.2) + '" y="61" width="6.6" height="2" rx=".6" fill="#ffffff" opacity=".32"/>' +
        '<rect x="' + (x + 9) + '" y="61" width="2" height="3" rx=".4" fill="#c3c9d1" stroke="#7d848e" stroke-width=".3"/>' +
        txt(x + 4.5, 74, label, "pcb-ref", "middle") + "</g>";
    }
    s += led(190, "#43e08f", "PWR") +
         led(206, "#ffc94d", "L", "led-l") +
         led(222, "#e4a841", "TX") +
         led(238, "#e4a841", "RX");

    /* ---- SMD passives ---- */
    s += smd(52, 64, 12, 5) + smd(70, 64, 12, 5) + smd(96, 64, 10, 5);

    /* ---- silkscreen -------------------------------------------
       The compact lower band carries the Arduino infinity mark, wordmark and
       board code. It clears the controller, status LEDs and both pin-name
       rows, which is where the real Nano keeps its sparse branding. */
    s += '<g class="pv-silkscreen">' +
      '<g class="pv-arduino-mark" fill="none" stroke="' + SILK + '" stroke-width="1.8" stroke-linecap="round">' +
        '<circle cx="34" cy="76" r="3.5"/><circle cx="44" cy="76" r="3.5"/>' +
        '<path d="M32 76h4M34 74v4M42 76h4"/>' +
      '</g>' +
      txt(90, 79, "ARDUINO", "pcb-nano-title", "middle", ' fill="' + SILK + '"') +
      txt(258, 79, "NANO", "pcb-nano-title", "middle", ' fill="' + SILK + '"') +
      txt(52, 79, "A000005", "pcb-ref", "middle", ' fill="' + SILK + '"') +
      "</g>";

    /* ---- header pads + labels, from the SAME pin array the
            simulator wires against ---- */
    var pads = "";
    var labels = "";
    PINS.forEach(function (pin) {
      pads += '<g class="pv-part pv-pad">' +
        /* Female header sockets: black moulding, gold contact and a dark
           bore. Their centres remain the exact simulator pin coordinates. */
        '<rect x="' + (pin.x - 5.4) + '" y="' + (pin.y - 6.4) + '" width="10.8" height="12.8" rx="1.3" fill="#0a0f14" stroke="#28323c" stroke-width=".7"/>' +
        '<rect x="' + (pin.x - 2.7) + '" y="' + (pin.y - 3.2) + '" width="5.4" height="6.4" rx=".7" fill="#c6a24a"/>' +
        '<rect x="' + (pin.x - 1.2) + '" y="' + (pin.y - 1.8) + '" width="2.4" height="3.6" rx=".4" fill="#14181d"/>' +
        "</g>";

      /* Silkscreen inside the board on both rows, exactly like the real
         part. The size is inline rather than in a stylesheet so the offline
         layout guard, which re-derives every label box from the markup,
         measures the same face the browser paints. */
      labels += '<text class="pcb-lbl pv-pin-label" font-family="Arial, Helvetica Neue, Helvetica, sans-serif" text-rendering="geometricPrecision" x="' + pin.x + '" y="' +
        (pin.y < GEO.H / 2 ? GEO.LABEL_TOP_Y : GEO.LABEL_BOT_Y) +
        '" text-anchor="middle" style="font-size:' + GEO.LABEL_PX + 'px">' + pin.label + "</text>";
    });
    s += pads + labels;

    /* One wrapper gives the board a stable hook for its own styling. */
    return '<g class="pv-nano">' + s + "</g>";
  }

  /* ============================================================
     REGISTRATION
     ============================================================ */

  lib.register({
    id: "arduino-nano",
    name: "Arduino Nano",
    cat: "Boards",
    w: GEO.W, h: GEO.H,
    desc: "Breadboard-sized classic Nano — ATmega328P, 14 digital I/O (6 PWM), 8 analog inputs, 5 V logic.",
    displayName: "Arduino Nano", manufacturer: "Arduino", model: "Nano (A000005)",
    type: "Microcontroller board", subcategory: "Arduino",
    aliases: ["nano", "arduino nano", "nano v3", "a000005"], tags: ["microcontroller", "avr", "breadboard", "mini"],
    dimensionsPhysical: { width: 45, height: 18, unit: "mm" },
    documentation: "https://docs.arduino.cc/hardware/nano/",
    datasheet: "https://docs.arduino.cc/resources/datasheets/A000005-datasheet.pdf",

    info: {
      "Microcontroller": "ATmega328P-AU (TQFP-32)",
      "USB interface": "FT232RL (on the underside of the real board)",
      "USB connector": "Mini-B",
      "Clock": "16 MHz crystal",
      "Digital pins": "14 (D0–D13, PWM on 3, 5, 6, 9, 10, 11)",
      "Analog pins": "8 (A0–A7, 10-bit / 0–1023)",
      "Serial buses": "UART on D0/D1 · SPI on D10–D13 · I²C on A4/A5",
      "Logic voltage": "5 V",
      "3.3 V rail": "From the FT232RL's own regulator — 50 mA maximum",
      "Power": "USB 5 V · VIN 7–12 V · 5 V regulator LM1117IMPX-5.0",
      "Analog-only": "A6 and A7 have no digital driver"
    },

    props: [],

    sim: {
      role: "mcu",
      rails: [{ pin: "5V", v: 5 }, { pin: "3V3", v: 3.3 }],
      grounds: ["GND", "GND1"],
      mcu: {
        logicV: 5, adcMax: 1023, pinPrefix: "D", ledBuiltin: 13,
        gpioRecommendedSourceMa: 20, gpioAbsoluteMaxSourceMa: 40, gpioMaxVoltage: 5.5,
        /* A6/A7 are ADC-only — no digital driver, so they cannot be outputs. */
        inputOnlyPins: ["A6", "A7"],
        /* analogRead(0) means A0 — without this map the sketch would read
           digital pin D0 instead. A6/A7 are reachable the same way. */
        analogAliases: { "0": "A0", "1": "A1", "2": "A2", "3": "A3",
                         "4": "A4", "5": "A5", "6": "A6", "7": "A7" }
      }
    },

    /* Internal conductors. The two RST header pins are one signal on the
       real board, and nothing else models that, so they are unioned here.
       The two GND pins are already the same reference through `sim.grounds`. */
    strips: function () {
      return [["RST", "RST1"]];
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
