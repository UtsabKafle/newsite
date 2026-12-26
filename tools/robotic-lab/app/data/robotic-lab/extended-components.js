/* ============================================================
   NEXORA · Robotic Lab / Extended physical component library
   ------------------------------------------------------------
   Familiar education-kit hardware rendered as high-detail 2D SVG.
   Every visual is aligned to the simulator pin geometry so the
   same labels and connector order students see here match the
   physical modules they will wire on a desk.
   ============================================================ */

(function () {
  "use strict";

  var lib = window.NXData && window.NXData.rlComponents;
  if (!lib) return;

  function add(d) {
    if (!d || !d.id || lib.get(d.id)) return;
    lib.register(d);
  }

  function metal(prefix) {
    return (
      '<defs>' +
        '<linearGradient id="' + prefix + '-metal" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#f5f7fa"/><stop offset=".2" stop-color="#a7afb9"/>' +
          '<stop offset=".52" stop-color="#e1e5ea"/><stop offset=".78" stop-color="#737d89"/>' +
          '<stop offset="1" stop-color="#c9cfd6"/>' +
        '</linearGradient>' +
        '<linearGradient id="' + prefix + '-black" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#3b414a"/><stop offset=".48" stop-color="#181c22"/>' +
          '<stop offset="1" stop-color="#07090c"/>' +
        '</linearGradient>' +
        '<filter id="' + prefix + '-shadow" x="-30%" y="-30%" width="170%" height="180%">' +
          '<feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#000" flood-opacity=".34"/>' +
        '</filter>' +
      '</defs>'
    );
  }

  function pad(x, y, r) {
    r = r || 4.4;
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#d6ad42" stroke="#755a16" stroke-width=".8"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r * .43) + '" fill="#17202a"/>';
  }

  function hole(x, y, r) {
    r = r || 4.4;
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#d9b24d" stroke="#6d571a" stroke-width=".8"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r * .52) + '" fill="#0d151c"/>';
  }

  function smd(x, y, w, h, color) {
    return '<g><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1" fill="' + (color || '#20262e') + '" stroke="#080b0e" stroke-width=".55"/>' +
      '<rect x="' + x + '" y="' + y + '" width="2" height="' + h + '" fill="#b9c0c8"/>' +
      '<rect x="' + (x + w - 2) + '" y="' + y + '" width="2" height="' + h + '" fill="#b9c0c8"/></g>';
  }

  function labels(list, y, cls) {
    return list.map(function (p) {
      return '<text class="' + (cls || 'cmp-lbl') + '" x="' + p[0] + '" y="' + y + '" text-anchor="middle">' + p[1] + '</text>';
    }).join('');
  }

  /* DHT11 module ------------------------------------------------ */
  add({
    id: "dht11",
    name: "DHT11 Temp + Humidity",
    cat: "Sensors",
    w: 100, h: 92,
    desc: "DHT11 digital temperature and humidity module with onboard pull-up resistor.",
    info: {
      "Supply": "3.3–5 V",
      "Pins": "VCC, DATA, GND",
      "Temperature": "0–50 °C (typ. ±2 °C)",
      "Humidity": "20–90 %RH (typ. ±5 %RH)",
      "Protocol": "Single-wire digital"
    },
    props: [
      { key: "temp", label: "Temperature", type: "range", value: 24, unit: "°C", min: 0, max: 50, step: 1 },
      { key: "humidity", label: "Humidity", type: "range", value: 55, unit: "%", min: 20, max: 90, step: 1 }
    ],
    sim: { role: "dht11", supply: { vcc: "VCC", gnd: "GND" } },
    pins: [
      { id: "VCC", x: 25, y: 86, label: "VCC", type: "power" },
      { id: "DATA", x: 50, y: 86, label: "DATA", type: "signal" },
      { id: "GND", x: 75, y: 86, label: "GND", type: "gnd" }
    ],
    svg: function (c) {
      var t = +((c.props && c.props.temp) != null ? c.props.temp : 24);
      var h = +((c.props && c.props.humidity) != null ? c.props.humidity : 55);
      return metal("pv-dht") +
        '<g filter="url(#pv-dht-shadow)">' +
          '<rect x="7" y="5" width="86" height="70" rx="5" fill="#1a4b90" stroke="#0e3365" stroke-width="1.4"/>' +
          '<rect x="20" y="10" width="60" height="51" rx="3" fill="#2a72bc" stroke="#174d86"/>' +
          '<g fill="#173d65" opacity=".8">' +
            [0,1,2,3].map(function (r) { return [0,1,2,3,4].map(function (col) { return '<rect x="' + (26 + col*10) + '" y="' + (16 + r*10) + '" width="6" height="6" rx="1"/>'; }).join(''); }).join('') +
          '</g>' +
          '<text class="pcb-mini" x="50" y="70" text-anchor="middle" fill="#d9e9fb">DHT11</text>' +
          smd(8, 16, 11, 5) + smd(81, 16, 10, 5) +
        '</g>' +
        '<rect x="17" y="76" width="66" height="10" rx="2" fill="#11171d"/>' +
        pad(25,86,3.4) + pad(50,86,3.4) + pad(75,86,3.4) +
        labels([[25,"VCC"],[50,"DATA"],[75,"GND"]], 101) +
        '<text class="cmp-mini" x="50" y="-3" text-anchor="middle">' + t + ' °C · ' + h + ' %RH</text>';
    }
  });

  /* HC-SR501 PIR ------------------------------------------------ */
  add({
    id: "pir-hcsr501",
    name: "PIR Motion Sensor (HC-SR501)",
    cat: "Sensors",
    w: 118, h: 98,
    desc: "HC-SR501 passive infrared motion sensor with Fresnel lens and digital output.",
    info: {
      "Supply": "5 V typical",
      "Pins": "VCC, OUT, GND",
      "Output": "HIGH when motion is detected",
      "Adjustments": "Sensitivity and delay trimmers"
    },
    props: [{ key: "motion", label: "Motion detected", type: "bool", value: false }],
    sim: {
      role: "pir",
      supply: { vcc: "VCC", gnd: "GND" },
      outputs: [{ pin: "OUT", v: function (c) { return c.props && c.props.motion ? 5 : 0; } }]
    },
    pins: [
      { id: "VCC", x: 39, y: 92, label: "VCC", type: "power" },
      { id: "OUT", x: 59, y: 92, label: "OUT", type: "signal" },
      { id: "GND", x: 79, y: 92, label: "GND", type: "gnd" }
    ],
    svg: function (c) {
      var motion = !!(c.props && c.props.motion);
      var facets = '';
      for (var i = 0; i < 12; i++) {
        var a = i * 30 * Math.PI / 180;
        var x1 = 59 + Math.cos(a) * 12, y1 = 38 + Math.sin(a) * 12;
        var x2 = 59 + Math.cos(a) * 28, y2 = 38 + Math.sin(a) * 28;
        facets += '<path d="M59 38L' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'L' + x2.toFixed(1) + ' ' + y2.toFixed(1) + 'Z" fill="#f4f5ef" opacity="' + (i%2 ? '.75' : '.92') + '"/>';
      }
      return metal("pv-pir") +
        '<g filter="url(#pv-pir-shadow)">' +
          '<rect x="8" y="15" width="102" height="69" rx="4" fill="#188261" stroke="#0b5b43" stroke-width="1.4"/>' +
          hole(17,24,4) + hole(101,24,4) + hole(17,75,4) + hole(101,75,4) +
          '<circle cx="59" cy="38" r="30" fill="#e4e6df" stroke="#adb2aa" stroke-width="1.1"/>' + facets +
          '<circle cx="59" cy="38" r="9" fill="#f8f9f4" opacity=".9"/>' +
          '<rect x="15" y="57" width="23" height="18" rx="2" fill="#e5ae2e" stroke="#9a741b"/>' +
          '<circle cx="26.5" cy="66" r="5.5" fill="#d9dde2" stroke="#737b85"/><path d="M22 66h9" stroke="#555c64"/>' +
          '<rect x="80" y="57" width="23" height="18" rx="2" fill="#e5ae2e" stroke="#9a741b"/>' +
          '<circle cx="91.5" cy="66" r="5.5" fill="#d9dde2" stroke="#737b85"/><path d="M87 66h9" stroke="#555c64"/>' +
          smd(42,67,16,7) + smd(61,67,14,7) +
          '<circle cx="101" cy="51" r="3.5" fill="' + (motion ? '#4df29c' : '#214d3f') + '"/>' +
        '</g>' +
        '<rect x="31" y="82" width="56" height="10" rx="2" fill="#11171d"/>' +
        pad(39,92,3.2) + pad(59,92,3.2) + pad(79,92,3.2) +
        labels([[39,"VCC"],[59,"OUT"],[79,"GND"]], 106) +
        '<text class="cmp-mini" x="59" y="9" text-anchor="middle">HC-SR501 · ' + (motion ? 'MOTION' : 'CLEAR') + '</text>';
    }
  });

  /* KY-023 joystick --------------------------------------------- */
  add({
    id: "joystick-ky023",
    name: "2-Axis Joystick (KY-023)",
    cat: "Sensors",
    w: 126, h: 108,
    desc: "Two-axis analog joystick module with an integrated push switch.",
    info: {
      "Pins": "GND, +5V, VRx, VRy, SW",
      "Outputs": "Two analog axes + active-low push switch",
      "Center": "About 2.5 V on VRx / VRy"
    },
    props: [
      { key: "x", label: "X axis", type: "range", value: 50, unit: "%", min: 0, max: 100, step: 1 },
      { key: "y", label: "Y axis", type: "range", value: 50, unit: "%", min: 0, max: 100, step: 1 },
      { key: "pressed", label: "Joystick pressed", type: "bool", value: false }
    ],
    sim: {
      role: "joystick",
      supply: { vcc: "VCC", gnd: "GND" },
      outputs: [
        { pin: "VRX", v: function (c) { return (Math.max(0, Math.min(100, +(c.props && c.props.x) || 0)) / 100) * 5; } },
        { pin: "VRY", v: function (c) { return (Math.max(0, Math.min(100, +(c.props && c.props.y) || 0)) / 100) * 5; } },
        { pin: "SW", v: function (c) { return c.props && c.props.pressed ? 0 : 5; } }
      ]
    },
    pins: [
      { id: "GND", x: 17, y: 101, label: "GND", type: "gnd" },
      { id: "VCC", x: 37, y: 101, label: "+5V", type: "power" },
      { id: "VRX", x: 57, y: 101, label: "VRx", type: "analog" },
      { id: "VRY", x: 77, y: 101, label: "VRy", type: "analog" },
      { id: "SW", x: 97, y: 101, label: "SW", type: "signal" }
    ],
    svg: function (c) {
      var x = +((c.props && c.props.x) != null ? c.props.x : 50);
      var y = +((c.props && c.props.y) != null ? c.props.y : 50);
      var pressed = !!(c.props && c.props.pressed);
      var dx = (x - 50) * .18, dy = (y - 50) * .14;
      return metal("pv-joy") +
        '<g filter="url(#pv-joy-shadow)">' +
          '<rect x="6" y="8" width="114" height="82" rx="4" fill="#15191f" stroke="#050709" stroke-width="1.4"/>' +
          hole(14,16,4) + hole(112,16,4) + hole(14,82,4) + hole(112,82,4) +
          '<rect x="36" y="20" width="54" height="54" rx="7" fill="url(#pv-joy-metal)" stroke="#777f88"/>' +
          '<circle cx="63" cy="47" r="20" fill="#14181d" stroke="#080a0d"/>' +
          '<g transform="translate(' + dx.toFixed(1) + ',' + dy.toFixed(1) + ')">' +
            '<rect x="58" y="18" width="10" height="34" rx="5" fill="#3d4249"/>' +
            '<ellipse cx="63" cy="19" rx="25" ry="13" fill="#20242a" stroke="#090b0e"/>' +
            '<ellipse cx="60" cy="16" rx="12" ry="5" fill="#434951" opacity=".55"/>' +
          '</g>' +
          '<rect x="94" y="34" width="18" height="24" rx="3" fill="#262c33" stroke="#0e1217"/>' +
          '<circle cx="103" cy="46" r="6" fill="' + (pressed ? '#9c3038' : '#c3424b') + '"/>' +
          '<text class="pcb-mini" x="103" y="69" text-anchor="middle">SW</text>' +
        '</g>' +
        '<rect x="10" y="90" width="94" height="11" rx="2" fill="#0f141a"/>' +
        [17,37,57,77,97].map(function (px) { return pad(px,101,3.2); }).join('') +
        labels([[17,"GND"],[37,"+5V"],[57,"VRx"],[77,"VRy"],[97,"SW"]], 115) +
        '<text class="cmp-mini" x="63" y="4" text-anchor="middle">KY-023 · X ' + x + '% · Y ' + y + '%</text>';
    }
  });

  /* Capacitive soil moisture module ---------------------------- */
  add({
    id: "soil-moisture",
    name: "Soil Moisture Sensor",
    cat: "Sensors",
    w: 92, h: 174,
    desc: "Capacitive soil moisture probe with a 3-pin analog interface, matching the common v1.2-style module.",
    info: {
      "Pins": "GND, VCC, AOUT",
      "Output": "Analog voltage varies with soil moisture",
      "Use": "Plant watering and soil monitoring",
      "Note": "Keep the electronics section above the soil line"
    },
    props: [
      { key: "moisture", label: "Soil moisture", type: "range", value: 45, unit: "%", min: 0, max: 100, step: 1 }
    ],
    sim: {
      role: "soil",
      supply: { vcc: "VCC", gnd: "GND" },
      outputs: [{
        pin: "AO",
        v: function (c) { return (Math.max(0, Math.min(100, +(c.props && c.props.moisture) || 0)) / 100) * 5; }
      }]
    },
    pins: [
      { id: "GND", x: 20, y: 168, label: "GND", type: "gnd" },
      { id: "VCC", x: 46, y: 168, label: "VCC", type: "power" },
      { id: "AO", x: 72, y: 168, label: "AOUT", type: "analog" }
    ],
    svg: function (c) {
      var m = +((c.props && c.props.moisture) != null ? c.props.moisture : 45);
      return metal("pv-soil") +
        '<g filter="url(#pv-soil-shadow)">' +
          '<path d="M12 7H74V126L63 155H23L12 126Z" fill="#1e5d84" stroke="#103d5a" stroke-width="1.5"/>' +
          '<path d="M26 16V126L31 143M60 16V126L55 143" fill="none" stroke="#d6b34e" stroke-width="8" stroke-linecap="round"/>' +
          '<path d="M26 17V124M60 17V124" stroke="#f5df82" stroke-width="2" opacity=".5"/>' +
          '<rect x="20" y="7" width="46" height="22" rx="2" fill="#16486a"/>' +
          '<circle cx="29" cy="18" r="4" fill="#38e48a" opacity="' + (.25 + m/135) + '"/>' +
          smd(39,14,17,7) +
          '<text class="pcb-mini" x="43" y="38" text-anchor="middle" fill="#dbe9f2">CAP SOIL</text>' +
        '</g>' +
        '<rect x="15" y="156" width="56" height="12" rx="2" fill="#10161c"/>' +
        [20,46,72].map(function (px) { return pad(px,168,3.1); }).join('') +
        labels([[20,"GND"],[46,"VCC"],[72,"AOUT"]], 183) +
        '<text class="cmp-mini" x="43" y="-3" text-anchor="middle">CAPACITIVE SOIL · ' + m + '%</text>';
    }
  });

  /* KY-038 sound module ---------------------------------------- */
  add({
    id: "sound-ky038",
    name: "Sound Sensor (KY-038)",
    cat: "Sensors",
    w: 108, h: 84,
    desc: "Electret microphone sound module with analog level and comparator digital output.",
    info: {
      "Pins": "AO, GND, VCC, DO",
      "Analog": "Sound envelope level",
      "Digital": "Comparator threshold output"
    },
    props: [
      { key: "level", label: "Sound level", type: "range", value: 20, unit: "%", min: 0, max: 100, step: 1 },
      { key: "threshold", label: "Threshold", type: "range", value: 55, unit: "%", min: 0, max: 100, step: 1 }
    ],
    sim: {
      role: "sound",
      supply: { vcc: "VCC", gnd: "GND", min: 3 },
      outputs: [
        {
          pin: "AO",
          v: function (c) { return (Math.max(0, Math.min(100, +(c.props && c.props.level) || 0)) / 100) * 5; }
        },
        {
          pin: "DO",
          v: function (c) {
            var l = Math.max(0, Math.min(100, +(c.props && c.props.level) || 0));
            var th = Math.max(0, Math.min(100, +(c.props && c.props.threshold) || 0));
            return l >= th ? 0 : 5;
          }
        }
      ]
    },
    pins: [
      { id: "AO", x: 18, y: 78, label: "AO", type: "analog" },
      { id: "GND", x: 40, y: 78, label: "GND", type: "gnd" },
      { id: "VCC", x: 62, y: 78, label: "VCC", type: "power" },
      { id: "DO", x: 84, y: 78, label: "DO", type: "signal" }
    ],
    svg: function (c) {
      var level = +((c.props && c.props.level) != null ? c.props.level : 20);
      var th = +((c.props && c.props.threshold) != null ? c.props.threshold : 55);
      return metal("pv-snd") +
        '<g filter="url(#pv-snd-shadow)">' +
          '<rect x="5" y="5" width="98" height="63" rx="4" fill="#1b5290" stroke="#0d3564" stroke-width="1.4"/>' +
          hole(13,13,3.5) + hole(95,13,3.5) +
          '<circle cx="27" cy="34" r="17" fill="url(#pv-snd-metal)" stroke="#737d87"/>' +
          '<circle cx="27" cy="34" r="11" fill="#22282f"/><g fill="#080a0c">' +
          [-7,-3,1,5].map(function (yy) { return [-7,-3,1,5].map(function (xx) { return '<circle cx="' + (27+xx) + '" cy="' + (34+yy) + '" r="1"/>'; }).join(''); }).join('') + '</g>' +
          '<rect x="49" y="12" width="24" height="23" rx="3" fill="#2567ab" stroke="#123d6d"/><circle cx="61" cy="23.5" r="7" fill="#d7dce1" stroke="#727b86"/><path d="M56 23.5h10" stroke="#505862"/>' +
          '<rect x="49" y="42" width="24" height="14" rx="2" fill="url(#pv-snd-black)"/><text class="pcb-mini" x="61" y="52" text-anchor="middle">LM393</text>' +
          '<circle cx="88" cy="22" r="4" fill="' + (level >= th ? '#4df29c' : '#223d52') + '"/>' +
          smd(79,42,13,5) +
        '</g>' +
        '<rect x="10" y="68" width="82" height="10" rx="2" fill="#0f151b"/>' +
        [18,40,62,84].map(function (px) { return pad(px,78,3.1); }).join('') +
        labels([[18,"AO"],[40,"GND"],[62,"VCC"],[84,"DO"]], 92) +
        '<text class="cmp-mini" x="54" y="-3" text-anchor="middle">KY-038 · LEVEL ' + level + '%</text>';
    }
  });

  /* 5V single channel relay ------------------------------------ */
  add({
    id: "relay-1ch",
    name: "5V Relay Module",
    cat: "Basic",
    w: 164, h: 90,
    desc: "Single-channel 5 V relay module with IN control and COM/NO/NC screw terminals.",
    info: {
      "Control": "VCC, GND, IN — active LOW: pull IN to GND to energise",
      "Contacts": "NC, COM, NO",
      "Relay": "SRD-05VDC style",
      "Important": "Real mains voltage requires supervision and proper isolation"
    },
    props: [],
    sim: {
      role: "relay",
      supply: { vcc: "VCC", gnd: "GND" },
      /* contacts are closed by the solver's switch pass, so COM→NO/NC
         is correct on the same tick as the input, not one tick later.
         Real modules energise on LOW (activeLow), not on HIGH. */
      switch: { control: "IN", activeLow: true, a: "COM", b: "NO", alt: "NC", rOn: 0.05, supply: "VCC", ground: "GND" }
    },
    pins: [
      { id: "VCC", x: 20, y: 84, label: "VCC", type: "power",
        about: "5 V module supply" },
      { id: "GND", x: 40, y: 84, label: "GND", type: "gnd", about: "Ground" },
      { id: "IN", x: 60, y: 84, label: "IN", type: "signal",
        about: "Relay control input" },
      { id: "NC", x: 112, y: 84, label: "NC", type: "passive",
        about: "Normally closed contact — joined to COM when idle" },
      { id: "COM", x: 132, y: 84, label: "COM", type: "passive",
        about: "Common relay contact" },
      { id: "NO", x: 152, y: 84, label: "NO", type: "passive",
        about: "Normally open contact — joined to COM when energised" }
    ],
    meta: function (c) {
      return (c.state && c.state.closed) ? "RELAY ACTIVE · COM ↔ NO"
                                         : "RELAY IDLE · COM ↔ NC";
    },
    svg: function (c) {
      /* The solver publishes the contact state as `state.closed` — reading
         `state.engaged` here meant the LED and the state line never moved. */
      var on = !!(c.state && c.state.closed);
      return metal("pv-relay") +
        '<g filter="url(#pv-relay-shadow)">' +
          '<rect x="4" y="6" width="156" height="67" rx="4" fill="#17539f" stroke="#0a2f5e" stroke-width="1.3"/>' +
          hole(12,14,3.5) + hole(152,14,3.5) + hole(12,65,3.5) + hole(152,65,3.5) +
          '<rect x="38" y="14" width="71" height="48" rx="4" fill="#0f67a9" stroke="#084778"/>' +
          '<text x="73.5" y="30" text-anchor="middle" font-family="var(--font-mono)" font-size="7" fill="#fff">SONGLE</text>' +
          '<text x="73.5" y="41" text-anchor="middle" font-family="var(--font-mono)" font-size="7" fill="#dcecff">SRD-05VDC-SL-C</text>' +
          '<text x="73.5" y="52" text-anchor="middle" font-family="var(--font-mono)" font-size="6" fill="#dcecff">10A 250VAC / 30VDC</text>' +
          /* driver stage: base resistor, NPN driver, flyback diode across
             the coil — the parts a real module actually carries */
          smd(118,26,13,5) +
          '<rect x="117" y="36" width="17" height="13" rx="2" fill="url(#pv-relay-black)"/>' +
          '<rect x="117" y="48" width="3.4" height="4" fill="#b6bdc5"/><rect x="124" y="48" width="3.4" height="4" fill="#b6bdc5"/><rect x="131" y="48" width="3.4" height="4" fill="#b6bdc5"/>' +
          '<text class="pcb-mini" x="125.5" y="45" text-anchor="middle" fill="#9aa3ad">S8050</text>' +
          '<rect x="138" y="38" width="14" height="8" rx="1.5" fill="#16191d" stroke="#05070a"/>' +
          '<rect x="147" y="38" width="3" height="8" fill="#c6cbd1"/>' +
          '<text class="pcb-mini" x="143" y="60" text-anchor="middle" fill="#cfe2ff">1N4148</text>' +
          '<rect x="13" y="18" width="18" height="24" rx="2" fill="url(#pv-relay-black)"/><text class="pcb-mini" x="22" y="33" text-anchor="middle">817C</text>' +
          '<circle cx="22" cy="53" r="4" fill="' + (on ? '#40e58e' : '#26354a') + '"/>' +
          smd(14,61,15,5) +
        '</g>' +
        /* control side: a moulded 3-pin header with its contacts inside */
        '<rect x="12" y="72" width="56" height="18" rx="2" fill="#101820" stroke="#060a0f"/>' +
        [20,40,60].map(function (px) {
          return '<rect x="' + (px - 4) + '" y="75" width="8" height="12" rx="1" fill="#080c11"/>' +
                 '<rect x="' + (px - 2.6) + '" y="78" width="5.2" height="6" rx=".6" fill="#c6a24a"/>';
        }).join('') +
        /* switching side: a moulded 3-way screw terminal block — a housing
           with screw openings, not three floating circles */
        '<rect x="102" y="73" width="58" height="17" rx="2" fill="#123253" stroke="#081f36"/>' +
        [112,132,152].map(function (px) {
          return '<circle cx="' + px + '" cy="84" r="6.4" fill="#0a1622" stroke="#3f6a99" stroke-width="1.1"/>' +
                 '<path d="M' + (px - 3.6) + ' 84h7.2" stroke="#7fa8cf" stroke-width="1.3" stroke-linecap="round"/>';
        }).join('') +
        labels([[20,"VCC"],[40,"GND"],[60,"IN"],[112,"NC"],[132,"COM"],[152,"NO"]], 101);
    }
  });

  /* 28BYJ-48 + ULN2003 driver ---------------------------------- */
  add({
    id: "stepper-28byj48",
    name: "Stepper 28BYJ-48 + ULN2003",
    cat: "Motors",
    w: 210, h: 126,
    desc: "28BYJ-48 geared 5 V stepper motor with ULN2003 driver board and four control inputs.",
    info: {
      "Supply": "5 V",
      "Inputs": "IN1–IN4",
      "Motor": "28BYJ-48 geared unipolar stepper",
      "Driver": "ULN2003 Darlington array"
    },
    props: [],
    sim: { role: "stepper", supply: { vcc: "VCC", gnd: "GND" } },
    pins: [
      { id: "IN1", x: 112, y: 120, label: "IN1", type: "signal" },
      { id: "IN2", x: 130, y: 120, label: "IN2", type: "signal" },
      { id: "IN3", x: 148, y: 120, label: "IN3", type: "signal" },
      { id: "IN4", x: 166, y: 120, label: "IN4", type: "signal" },
      { id: "VCC", x: 184, y: 120, label: "+5V", type: "power" },
      { id: "GND", x: 202, y: 120, label: "GND", type: "gnd" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var phase = st.phase || 0;
      var active = st.activeInputs || [0,0,0,0];
      return metal("pv-step") +
        '<g filter="url(#pv-step-shadow)">' +
          '<circle cx="53" cy="55" r="42" fill="url(#pv-step-metal)" stroke="#757e88" stroke-width="1.6"/>' +
          '<circle cx="53" cy="55" r="29" fill="#c3c9d0" stroke="#9098a2"/>' +
          '<circle cx="53" cy="55" r="9" fill="#7c858f"/>' +
          '<g transform="rotate(' + phase + ' 53 55)"><path d="M53 46v18M44 55h18" stroke="#424850" stroke-width="2"/></g>' +
          '<rect x="31" y="92" width="44" height="18" rx="3" fill="#1a4f9a" stroke="#0c3370"/>' +
          '<text class="pcb-mini" x="53" y="103" text-anchor="middle" fill="#fff">28BYJ-48 5V</text>' +
          '<path d="M78 77C101 90 103 86 118 76" fill="none" stroke="#e04b47" stroke-width="2"/><path d="M78 81C101 95 103 91 118 81" fill="none" stroke="#e9c12f" stroke-width="2"/><path d="M78 85C101 100 103 96 118 86" fill="none" stroke="#e58b2f" stroke-width="2"/><path d="M78 89C101 104 103 101 118 91" fill="none" stroke="#4a67d6" stroke-width="2"/><path d="M78 93C101 108 103 106 118 96" fill="none" stroke="#e7e7e7" stroke-width="2"/>' +
          '<rect x="115" y="14" width="90" height="92" rx="4" fill="#1b814c" stroke="#0c5934" stroke-width="1.4"/>' +
          hole(123,22,3.5) + hole(197,22,3.5) + hole(123,98,3.5) + hole(197,98,3.5) +
          '<rect x="138" y="31" width="43" height="18" rx="2" fill="url(#pv-step-black)"/><text class="pcb-mini" x="159.5" y="43" text-anchor="middle">ULN2003A</text>' +
          '<rect x="133" y="60" width="54" height="17" rx="3" fill="#f5f6f5" stroke="#bdc3c8"/><text class="pcb-mini" x="160" y="71" text-anchor="middle" fill="#444">MOTOR</text>' +
          active.map(function (v,i) { return '<circle cx="' + (134+i*17) + '" cy="88" r="5" fill="' + (v ? '#f13e3e' : '#274d36') + '"/><text class="pcb-mini" x="' + (134+i*17) + '" y="101" text-anchor="middle">' + (i+1) + '</text>'; }).join('') +
        '</g>' +
        '<rect x="105" y="109" width="103" height="11" rx="2" fill="#10161b"/>' +
        [112,130,148,166,184,202].map(function (px) { return pad(px,120,3); }).join('') +
        labels([[112,"IN1"],[130,"IN2"],[148,"IN3"],[166,"IN4"],[184,"+5V"],[202,"GND"]], 135) +
        '<text class="cmp-mini" x="105" y="-2" text-anchor="middle">28BYJ-48 · ULN2003</text>';
    }
  });

  /* TM1637 4-digit display ------------------------------------- */
  add({
    id: "tm1637",
    name: "4-Digit Display (TM1637)",
    cat: "Displays",
    w: 166, h: 86,
    desc: "Four-digit seven-segment LED display module with TM1637 two-wire interface.",
    info: {
      "Pins": "CLK, DIO, VCC, GND",
      "Supply": "3.3–5 V",
      "Display": "4 digits with center colon"
    },
    props: [{ key: "value", label: "Display value", type: "number", value: 1234, min: 0, max: 9999, step: 1 }],
    sim: { role: "tm1637", supply: { vcc: "VCC", gnd: "GND" } },
    pins: [
      { id: "CLK", x: 20, y: 80, label: "CLK", type: "signal" },
      { id: "DIO", x: 40, y: 80, label: "DIO", type: "signal" },
      { id: "VCC", x: 60, y: 80, label: "VCC", type: "power" },
      { id: "GND", x: 80, y: 80, label: "GND", type: "gnd" }
    ],
    svg: function (c) {
      var raw = (c.state && c.state.value != null) ? c.state.value : ((c.props && c.props.value) || 0);
      var value = String(Math.max(0, Math.min(9999, +raw || 0))).padStart(4, '0');
      var powered = !(c.state && c.state.power === false);
      var map = {0:'abcdef',1:'bc',2:'abdeg',3:'abcdg',4:'bcfg',5:'acdfg',6:'acdefg',7:'abc',8:'abcdefg',9:'abcdfg'};
      function digit(ch, ox) {
        var segs = map[ch] || '';
        var on = powered ? '#ff4d4d' : '#351c1c', off = '#2a1717';
        function r(name,x,y,w,h) { return '<rect x="' + (ox+x) + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="2" fill="' + (segs.indexOf(name)>=0?on:off) + '"/>'; }
        return r('a',4,12,22,4)+r('b',26,16,4,18)+r('c',26,39,4,18)+r('d',4,57,22,4)+r('e',0,39,4,18)+r('f',0,16,4,18)+r('g',4,34,22,4);
      }
      return metal("pv-tm") +
        '<g filter="url(#pv-tm-shadow)">' +
          '<rect x="4" y="5" width="158" height="65" rx="4" fill="#1765aa" stroke="#0b4477" stroke-width="1.4"/>' +
          hole(13,13,3.6)+hole(153,13,3.6)+hole(13,62,3.6)+hole(153,62,3.6)+
          '<rect x="31" y="8" width="118" height="56" rx="3" fill="#101214" stroke="#050607"/>' +
          digit(value[0],37)+digit(value[1],68)+digit(value[2],103)+digit(value[3],134) +
          '<circle cx="99" cy="29" r="2.3" fill="' + (powered?'#ff4d4d':'#2a1717') + '"/><circle cx="99" cy="43" r="2.3" fill="' + (powered?'#ff4d4d':'#2a1717') + '"/>' +
          '<text class="pcb-mini" x="18" y="43" text-anchor="middle" fill="#d9edff">TM1637</text>' +
        '</g>' +
        '<rect x="12" y="70" width="76" height="10" rx="2" fill="#10161b"/>' +
        [20,40,60,80].map(function(px){return pad(px,80,3.1);}).join('') +
        labels([[20,"CLK"],[40,"DIO"],[60,"VCC"],[80,"GND"]], 94);
    }
  });

  /* SSD1306 OLED ------------------------------------------------ */
  add({
    id: "oled-ssd1306",
    name: "OLED 0.96\" (SSD1306)",
    cat: "Displays",
    w: 150, h: 100,
    desc: "0.96-inch 128×64 monochrome OLED module using the SSD1306 I²C controller.",
    info: {
      "Pins": "GND, VCC, SCL, SDA",
      "Interface": "I²C",
      "Resolution": "128×64 pixels"
    },
    props: [],
    sim: { role: "oled", supply: { vcc: "VCC", gnd: "GND" } },
    pins: [
      { id: "GND", x: 34, y: 94, label: "GND", type: "gnd" },
      { id: "VCC", x: 56, y: 94, label: "VCC", type: "power" },
      { id: "SCL", x: 78, y: 94, label: "SCL", type: "signal" },
      { id: "SDA", x: 100, y: 94, label: "SDA", type: "signal" }
    ],
    svg: function (c) {
      var powered = !(c.state && c.state.power === false);
      var lines = (c.state && c.state.lines) || [];
      function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]; }); }
      var hasContent = powered && lines.length && String(lines[0] || lines.join("")).trim() !== "";
      var screen = hasContent
        ? '<text x="75" y="34" text-anchor="middle" font-family="var(--font-mono)" font-size="8" fill="#78d9ff">' + esc(String(lines[0] || "").slice(0, 21)) + '</text><text x="75" y="50" text-anchor="middle" font-family="var(--font-mono)" font-size="8" fill="#bdeeff">' + esc(String(lines[1] || "").slice(0, 21)) + '</text>'
        : (powered ? '<text x="75" y="37" text-anchor="middle" font-family="var(--font-display)" font-size="12" font-weight="700" fill="#78d9ff">NEXORA</text><text x="75" y="53" text-anchor="middle" font-family="var(--font-mono)" font-size="8" fill="#bdeeff">SSD1306 · 128×64</text>' : '');
      return metal("pv-oled") +
        '<g filter="url(#pv-oled-shadow)">' +
          '<rect x="4" y="4" width="142" height="78" rx="4" fill="#154d92" stroke="#0a3569" stroke-width="1.4"/>' +
          hole(13,13,3.6)+hole(137,13,3.6)+hole(13,73,3.6)+hole(137,73,3.6)+
          '<rect x="25" y="14" width="100" height="54" rx="2" fill="#05070a" stroke="#26303c"/>' +
          screen +
          smd(126,28,12,6)+smd(126,40,12,6)+
        '</g>' +
        '<rect x="25" y="82" width="84" height="12" rx="2" fill="#10161b"/>' +
        [34,56,78,100].map(function(px){return pad(px,94,3.2);}).join('') +
        labels([[34,"GND"],[56,"VCC"],[78,"SCL"],[100,"SDA"]], 108);
    }
  });

  /* 4x4 membrane keypad ---------------------------------------- */
  add({
    id: "keypad-4x4",
    name: "4×4 Matrix Keypad",
    cat: "Basic",
    w: 156, h: 190,
    desc: "16-key membrane matrix keypad with four row and four column connections.",
    info: {
      "Pins": "R1–R4, C1–C4",
      "Scanning": "Drive rows and read columns (or vice versa)",
      "Keys": "0–9, A–D, *, #"
    },
    props: [{ key: "key", label: "Pressed key", type: "select", options: ["None","1","2","3","A","4","5","6","B","7","8","9","C","*","0","#","D"], value: "None" }],
    sim: { role: "keypad" },
    pins: [
      { id: "R1", x: 18, y: 184, label: "R1", type: "signal", about: "Matrix row 1" },
      { id: "R2", x: 36, y: 184, label: "R2", type: "signal", about: "Matrix row 2" },
      { id: "R3", x: 54, y: 184, label: "R3", type: "signal", about: "Matrix row 3" },
      { id: "R4", x: 72, y: 184, label: "R4", type: "signal", about: "Matrix row 4" },
      { id: "C1", x: 90, y: 184, label: "C1", type: "signal", about: "Matrix column 1" },
      { id: "C2", x: 108, y: 184, label: "C2", type: "signal", about: "Matrix column 2" },
      { id: "C3", x: 126, y: 184, label: "C3", type: "signal", about: "Matrix column 3" },
      { id: "C4", x: 144, y: 184, label: "C4", type: "signal", about: "Matrix column 4" }
    ],
    /* No key is a two-wire switch of its own: each one joins its row to its
       column while pressed, and the engine's matrix map does exactly that. */
    meta: function (c) {
      var k = String((c.props && c.props.key) || "None");
      return k === "None" ? "NO KEY PRESSED" : "KEY " + k;
    },
    svg: function (c) {
      var pressed = String((c.props && c.props.key) || 'None');
      var keys = [["1","2","3","A"],["4","5","6","B"],["7","8","9","C"],["*","0","#","D"]];
      var out = metal("pv-key") + '<g filter="url(#pv-key-shadow)"><rect x="8" y="6" width="140" height="160" rx="8" fill="#15181d" stroke="#06080b" stroke-width="1.5"/><rect x="15" y="13" width="126" height="146" rx="5" fill="#23272e"/>';
      keys.forEach(function(row,r){ row.forEach(function(k,col){
        var x=20+col*30, y=18+r*33 + (pressed===k ? 2.5 : 0);   /* the key depresses */
        var on=pressed===k;
        out += '<rect x="'+x+'" y="'+y+'" width="25" height="27" rx="5" fill="'+(on?'#4f5bd5':'#3b4048')+'" stroke="'+(on?'#8a92ff':'#1a1d22')+'"/>';
        /* a soft shadow under the cap only while it is up, so the travel reads */
        if(!on) out += '<rect x="'+x+'" y="'+(y+27)+'" width="25" height="2.5" rx="1.2" fill="#0b0e12" opacity=".7"/>';
        out += '<text x="'+(x+12.5)+'" y="'+(y+18)+'" text-anchor="middle" font-family="var(--font-display)" font-size="12" font-weight="700" fill="#f2f4f8">'+k+'</text>'; }); });
      out += '</g><path d="M78 166V176" stroke="#d9d9d9" stroke-width="18" opacity=".22"/>' +
        /* eight moulded header contacts, not eight floating circles */
        '<rect x="10" y="176" width="140" height="14" rx="2" fill="#10161b" stroke="#05080c"/>' +
        [18,36,54,72,90,108,126,144].map(function(px){
          return '<rect x="'+(px-3.4)+'" y="178" width="6.8" height="10" rx="1" fill="#080c11"/>' +
                 '<rect x="'+(px-2.2)+'" y="180" width="4.4" height="6" rx=".6" fill="#c6a24a"/>';
        }).join('') +
        labels([[18,"R1"],[36,"R2"],[54,"R3"],[72,"R4"],[90,"C1"],[108,"C2"],[126,"C3"],[144,"C4"]], 201);
      return out;
    }
  });

  /* KY-040 rotary encoder -------------------------------------- */
  add({
    id: "rotary-encoder",
    name: "Rotary Encoder (KY-040)",
    cat: "Basic",
    w: 120, h: 105,
    desc: "Incremental rotary encoder module with push switch and quadrature CLK/DT outputs.",
    info: {
      "Pins": "CLK, DT, SW, +, GND",
      "Signals": "Quadrature digital outputs",
      "Button": "Shaft push switch"
    },
    props: [
      { key: "position", label: "Position", type: "range", value: 0, min: -20, max: 20, step: 1 },
      { key: "pressed", label: "Shaft pressed", type: "bool", value: false }
    ],
    sim: {
      role: "encoder",
      supply: { vcc: "VCC", gnd: "GND" },
      outputs: [
        {
          pin: "CLK",
          v: function (c) { return [0, 1, 1, 0][(((Math.round(+(c.props && c.props.position) || 0) % 4) + 4) % 4)] ? 5 : 0; }
        },
        {
          pin: "DT",
          v: function (c) { return [0, 0, 1, 1][(((Math.round(+(c.props && c.props.position) || 0) % 4) + 4) % 4)] ? 5 : 0; }
        },
        { pin: "SW", v: function (c) { return c.props && c.props.pressed ? 0 : 5; } }
      ]
    },
    pins: [
      { id: "CLK", x: 18, y: 99, label: "CLK", type: "signal",
        about: "Encoder clock / A output" },
      { id: "DT", x: 38, y: 99, label: "DT", type: "signal",
        about: "Encoder data / B output" },
      { id: "SW", x: 58, y: 99, label: "SW", type: "signal",
        about: "Shaft push switch — pulled low when pressed" },
      { id: "VCC", x: 78, y: 99, label: "+", type: "power",
        about: "Module supply, 3.3–5 V" },
      { id: "GND", x: 98, y: 99, label: "GND", type: "gnd", about: "Ground" }
    ],
    /* Digital and incremental, never an analog resistance: the position only
       selects which quadrature phase CLK and DT are in. */
    meta: function (c) {
      return "POSITION " + Math.round(+((c.props && c.props.position) || 0));
    },
    svg: function (c) {
      var pos = +((c.props && c.props.position) || 0), pressed = !!(c.props && c.props.pressed);
      return metal("pv-enc") +
        '<g filter="url(#pv-enc-shadow)">' +
          '<rect x="5" y="8" width="110" height="78" rx="4" fill="#1d5ba0" stroke="#0e3b72" stroke-width="1.4"/>' +
          hole(13,16,3.5)+hole(107,16,3.5)+hole(13,78,3.5)+hole(107,78,3.5)+
          '<rect x="33" y="27" width="54" height="40" rx="5" fill="url(#pv-enc-metal)" stroke="#747c85"/>' +
          '<circle cx="60" cy="47" r="20" fill="#939ba4" stroke="#5f6770"/>' +
          '<g transform="rotate(' + (pos*18) + ' 60 47)"><circle cx="60" cy="47" r="13" fill="#343941"/><path d="M60 34v12" stroke="#d9dde2" stroke-width="3" stroke-linecap="round"/></g>' +
          /* the shaft travels a little when it is pushed — pressing is a
             separate action from rotating, and it has to look like one */
          '<rect x="55" y="' + (pressed ? 10 : 7) + '" width="10" height="27" rx="3" fill="#6f7780"/>' +
          '<ellipse cx="60" cy="' + (pressed ? 11 : 8) + '" rx="9" ry="4" fill="' + (pressed ? '#585f68' : '#8c949d') + '"/>' +
          smd(91,36,12,5)+smd(91,48,12,5)+
          '<text class="pcb-mini" x="60" y="78" text-anchor="middle" fill="#d6e9ff">KY-040</text>' +
        '</g>' +
        '<rect x="10" y="86" width="96" height="13" rx="2" fill="#10161b" stroke="#05080c"/>' +
        [18,38,58,78,98].map(function(px){
          return '<rect x="'+(px-3.4)+'" y="88" width="6.8" height="9" rx="1" fill="#080c11"/>' +
                 '<rect x="'+(px-2.2)+'" y="90" width="4.4" height="5.4" rx=".6" fill="#c6a24a"/>';
        }).join('') +
        labels([[18,"CLK"],[38,"DT"],[58,"SW"],[78,"+"],[98,"GND"]], 113);
    }
  });

  /* Axial rectifier diode -------------------------------------- */
  add({
    id: "diode-1n4007",
    name: "Rectifier Diode (1N4007)",
    cat: "Basic",
    w: 112, h: 38,
    desc: "General-purpose silicon rectifier diode. The silver band marks the cathode.",
    info: {
      "Polarity": "Band = cathode (K)",
      "Forward drop": "About 0.7 V",
      "Reverse rating": "1N4007 family up to 1000 V"
    },
    props: [],
    sim: {
      role: "rectifier",
      diode: { a: "A", k: "K", vf: 0.7, kind: "rectifier" }
    },
    pins: [
      { id: "A", x: 4, y: 19, label: "A", type: "passive",
        about: "Anode — 1N4007 anode, conventional current flows in here" },
      { id: "K", x: 108, y: 19, label: "K", type: "passive",
        about: "Cathode — band-marked, current flows out here" }
    ],
    svg: function () {
      return metal("pv-diode") +
        '<path d="M4 19H33M79 19H108" stroke="url(#pv-diode-metal)" stroke-width="2.6" stroke-linecap="round"/>' +
        '<g filter="url(#pv-diode-shadow)"><rect x="31" y="8" width="50" height="22" rx="8" fill="#161a20" stroke="#050709"/>' +
        '<path d="M36 11H75" stroke="#515963" stroke-width="2" opacity=".45"/><rect x="68" y="8" width="7" height="22" fill="#c6cbd1"/>' +
        '<text class="pcb-mini" x="49" y="22" text-anchor="middle" fill="#c5cbd3">1N4007</text></g>';
    }
  });

  /* Electrolytic capacitor ------------------------------------- */
  add({
    id: "electrolytic-cap",
    name: "Electrolytic Capacitor",
    cat: "Basic",
    w: 66, h: 92,
    desc: "Polarized electrolytic capacitor. The stripe marks the negative lead.",
    info: {
      "Polarity": "Stripe = negative (−); longer lead = positive (+)",
      "Use": "Filtering, smoothing, energy storage",
      "Simulation": "DC steady-state only; charging transient is not modeled"
    },
    props: [{ key: "uf", label: "Capacitance", type: "select", options: ["10","47","100","470","1000"], value: "100", unit: "µF" }],
    sim: {
      role: "capacitor",
      /* A polarized part. The terminals are NOT interchangeable, and the
         engine has to be told the real pair — they are "+" and "-" here,
         not the default "1"/"2". Without `resistance` this component
         contributed no edge at all and was electrically inert. */
      terminals: ["+", "-"],
      edgeKind: "capacitor",
      polarized: true,
      ratedVoltage: 25,
      capacitance: function (c) { return (+(c.props && c.props.uf) || 100) * 1e-6; },
      /* At DC a capacitor is an open circuit; a very large resistance keeps
         the pin graph connected without passing meaningful current. */
      resistance: function () { return 1e8; }
    },
    pins: [
      { id: "+", x: 22, y: 86, label: "+", type: "passive",
        about: "Positive terminal — the longer lead" },
      { id: "-", x: 44, y: 86, label: "−", type: "passive",
        about: "Negative terminal — the striped side, 100 µF / 25 V" }
    ],
    meta: function (c) {
      return ((c.props && c.props.uf) || "100") + " µF · 25 V";
    },
    svg: function (c) {
      var uf = (c.props && c.props.uf) || '100';
      return metal("pv-cap") +
        '<path d="M22 52V86M44 55V86" stroke="url(#pv-cap-metal)" stroke-width="2.6"/>' +
        '<g filter="url(#pv-cap-shadow)"><ellipse cx="33" cy="16" rx="22" ry="8" fill="#454b54" stroke="#22272e"/>' +
        '<rect x="11" y="16" width="44" height="40" fill="#2a3038" stroke="#15191f"/><ellipse cx="33" cy="56" rx="22" ry="8" fill="#1d2229" stroke="#111419"/>' +
        '<path d="M42 16H54V56H42Z" fill="#d5d8dc" opacity=".86"/><text x="47" y="38" transform="rotate(-90 47 38)" text-anchor="middle" font-family="var(--font-mono)" font-size="7" fill="#333">− − −</text>' +
        '<text class="pcb-mini" x="29" y="32" text-anchor="middle" fill="#e8edf3">' + uf + 'µF</text><text class="pcb-mini" x="29" y="43" text-anchor="middle" fill="#aeb7c1">25V</text></g>';
    }
  });
})();
