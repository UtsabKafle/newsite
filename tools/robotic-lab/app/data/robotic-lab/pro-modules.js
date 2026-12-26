/* ============================================================
   NEXORA · Robotic Lab / Module library
   ------------------------------------------------------------
   Breakout modules: sensors, displays, drivers, motors and power
   supplies. Every module declares its supply pins and, where it
   drives a signal back into the circuit, its outputs — so the
   solver publishes them on the first solve instead of one tick
   late, and unpowered modules stay silent.

   Artwork uses the shared kit from pro-components.js.
   ============================================================ */

(function () {
  "use strict";

  var K = window.NXData && window.NXData.rlKit;
  var lib = window.NXData && window.NXData.rlComponents;
  if (!K || !lib) return;

  var add = K.add;
  var defs = K.defs;
  var hole = K.hole;
  var pad = K.pad;
  var smd = K.smd;
  var header = K.header;
  var t = K.t;
  var icBody = K.icBody;

  /* a plain breakout board: PCB, four plated holes, silkscreen edge */
  function board(p, w, h, fill, stroke, holes) {
    return defs(p) +
      '<g filter="url(#' + p + '-sh)">' +
        '<rect x="0" y="0" width="' + w + '" height="' + h + '" rx="4" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.4"/>' +
        '<path d="M4 5H' + (w - 4) + 'V' + (h - 5) + 'H4Z" fill="none" stroke="#ffffff" stroke-width=".7" opacity=".16"/>' +
      '</g>' +
      (holes === false ? "" : hole(11, 11, 3.4) + hole(w - 11, 11, 3.4) + hole(11, h - 11, 3.4) + hole(w - 11, h - 11, 3.4));
  }

  function supply(vcc, gnd, min, max) {
    var s = { vcc: vcc, gnd: gnd };
    if (min != null) s.min = min;
    if (max != null) s.max = max;
    return s;
  }

  /* ============================================================
     SENSORS
     ============================================================ */

  add({
    id: "dht22",
    name: "DHT22 Temp + Humidity",
    cat: "Sensors",
    displayName: "DHT22 / AM2302 Sensor", manufacturer: "Aosong", model: "DHT22 (AM2302)",
    type: "Digital temperature and humidity sensor", subcategory: "Environmental",
    aliases: ["dht22", "am2302", "humidity sensor", "temperature humidity"], tags: ["temperature", "humidity", "digital", "one wire"],
    w: 104, h: 96,
    desc: "Higher-accuracy version of the DHT11: wider range, finer resolution and a proper capacitor on the module.",
    info: {
      "Supply": "3.3–6 V (5 V typical)",
      "Pins": "VCC, DATA, GND",
      "Temperature": "−40 to 80 °C, ±0.5 °C",
      "Humidity": "0–100 %RH, ±2–5 %RH",
      "Protocol": "Single-wire, needs a 10 kΩ pull-up and 2 s between reads"
    },
    datasheet: "https://www.sparkfun.com/datasheets/Sensors/Temperature/DHT22.pdf",
    props: [
      { key: "temp", label: "Temperature", type: "range", value: 23, unit: "°C", min: -40, max: 80, step: 0.5 },
      { key: "humidity", label: "Humidity", type: "range", value: 48, unit: "%", min: 0, max: 100, step: 1 }
    ],
    sim: { role: "dht22", supply: supply("VCC", "GND") },
    educational: {
      what: "A calibrated digital sensor that reports both temperature and relative humidity over a single data wire.",
      works: "Inside, a capacitive humidity element and a thermistor are read by a small chip that sends the numbers as a timed digital pulse train. Because it is digital there is nothing to calibrate in software.",
      connect: "VCC to 5 V, GND to ground, DATA to any digital pin with a 10 kΩ pull-up to VCC. Read it at most once every two seconds or it returns stale values."
    },
    pins: [
      { id: "VCC", x: 24, y: 90, label: "VCC", type: "power" },
      { id: "DATA", x: 52, y: 90, label: "DATA", type: "signal" },
      { id: "GND", x: 80, y: 90, label: "GND", type: "gnd" }
    ],
    svg: function (c) {
      var tm = +((c.props && c.props.temp) != null ? c.props.temp : 23);
      var hu = +((c.props && c.props.humidity) != null ? c.props.humidity : 48);
      var grid = "";
      for (var r = 0; r < 5; r++) for (var col = 0; col < 6; col++) grid += '<rect x="' + (30 + col * 8) + '" y="' + (18 + r * 8) + '" width="5" height="5" rx="1" fill="#173d65" opacity=".8"/>';
      return board("pv-dht22", 104, 96, "#1a4b90", "#0e3365") +
        '<g filter="url(#pv-dht22-sh)">' +
          '<rect x="22" y="12" width="60" height="54" rx="3" fill="#2a72bc" stroke="#174d86"/>' + grid +
        '</g>' +
        t(52, 78, "DHT22", "pcb-mini", "middle", "#d9e9fb") +
        smd(78, 22, 12, 6) + smd(78, 34, 12, 6) +
        '<rect x="84" y="48" width="10" height="14" rx="2" fill="#b9c0c8"/>' +
        header(24, 90, 28, ["VCC", "DATA", "GND"], { labelDy: 16 }) +
        t(52, -3, tm + " °C · " + hu + " %RH", "cmp-mini", "middle");
    }
  });

  add({
    id: "ds18b20",
    name: "DS18B20 Temp Probe",
    cat: "Sensors",
    displayName: "DS18B20 Waterproof Probe", manufacturer: "Analog Devices", model: "DS18B20",
    type: "1-Wire digital temperature sensor", subcategory: "Temperature",
    aliases: ["ds18b20", "waterproof temperature", "one wire temp", "probe"], tags: ["temperature", "waterproof", "1-wire", "digital"],
    w: 96, h: 106,
    desc: "Sealed stainless temperature probe on a cable. Several can share one data wire because each has a unique address.",
    info: {
      "Supply": "3.0–5.5 V",
      "Pins": "GND (black), DATA (yellow), VCC (red)",
      "Range": "−55 to 125 °C, ±0.5 °C from −10 to 85 °C",
      "Resolution": "9–12 bit, selectable",
      "Cable": "About 1 m, waterproof to the tip"
    },
    datasheet: "https://www.analog.com/media/en/technical-documentation/data-sheets/DS18B20.pdf",
    props: [{ key: "temp", label: "Temperature", type: "range", value: 25, unit: "°C", min: -55, max: 125, step: 0.5 }],
    sim: { role: "ds18b20", supply: supply("VCC", "GND") },
    educational: {
      what: "A temperature sensor sealed in a stainless tube so it can be dropped into water, soil or a liquid-cooled loop.",
      works: "The 1-Wire bus lets many sensors share a single data wire. Each device has a factory address, so the library asks them one at a time and reads a 12-bit temperature.",
      connect: "Red to 5 V, black to ground, yellow to a digital pin with a 4.7 kΩ pull-up. A 750 ms conversion takes place before each read."
    },
    pins: [
      { id: "GND", x: 20, y: 100, label: "GND", type: "gnd" },
      { id: "DATA", x: 48, y: 100, label: "DATA", type: "signal" },
      { id: "VCC", x: 76, y: 100, label: "VCC", type: "power" }
    ],
    svg: function (c) {
      var tm = +((c.props && c.props.temp) != null ? c.props.temp : 25);
      return defs("pv-ds18") +
        /* stainless probe on a cable */
        '<path d="M34 6C34 6 30 34 30 56v14a8 8 0 0 0 16 0V56c0-22-4-50-4-50Z" fill="url(#pv-ds18-metal)" stroke="#6d757f" stroke-width="1.2"/>' +
        '<path d="M36 12v46" stroke="#fff" stroke-width="1.6" opacity=".35"/>' +
        '<path d="M48 20q22 6 22 26" fill="none" stroke="#22262c" stroke-width="4"/>' +
        '<path d="M48 20q22 6 22 26" fill="none" stroke="#3a4048" stroke-width="2"/>' +
        board("pv-ds18b", 96, 106, "#166a3f", "#0a4a2a", false) +
        t(48, 84, "DS18B20", "pcb-mini", "middle", "#d3ecd9") +
        smd(20, 70, 12, 6) +
        header(20, 100, 28, ["GND", "DATA", "VCC"], { labelDy: -6 }) +
        t(48, -3, tm.toFixed(1) + " °C", "cmp-mini", "middle");
    }
  });

  add({
    id: "thermistor-ntc",
    name: "NTC Thermistor",
    cat: "Sensors",
    displayName: "10 kΩ NTC Thermistor", model: "NTC 10D-9",
    type: "Thermally sensitive resistor", subcategory: "Temperature",
    aliases: ["thermistor", "ntc", "10k thermistor"], tags: ["temperature", "resistance", "analog", "divider"],
    w: 58, h: 80,
    desc: "Resistor whose value falls as it warms. Cheap and fast, but needs a divider and a little maths.",
    info: {
      "Nominal": "10 kΩ at 25 °C",
      "Beta (β)": "≈3950 K",
      "Range": "−50 to 150 °C",
      "Reading": "analogRead() through a divider with a fixed 10 kΩ"
    },
    props: [{ key: "temp", label: "Temperature", type: "range", value: 25, unit: "°C", min: -20, max: 120, step: 1 }],
    sim: {
      role: "thermistor",
      edgeKind: "thermistor",
      terminals: ["1", "2"],
      resistance: function (c) {
        var tk = (+((c.props && c.props.temp) != null ? c.props.temp : 25)) + 273.15;
        /* β-equation around 25 °C */
        return 10000 * Math.exp(3950 * (1 / tk - 1 / 298.15));
      }
    },
    educational: {
      what: "A resistor that changes value with temperature. Heating it frees charge carriers, so its resistance drops.",
      works: "In a divider with a fixed 10 kΩ resistor, the midpoint voltage rises as the thermistor warms. The sketch converts that voltage back into a temperature with the β-equation.",
      connect: "One leg to 5 V, the other to both a fixed 10 kΩ resistor to ground and an analog pin. It has no polarity."
    },
    pins: [
      { id: "1", x: 19, y: 74, label: "A", type: "passive" },
      { id: "2", x: 39, y: 74, label: "B", type: "passive" }
    ],
    svg: function (c) {
      var tm = +((c.props && c.props.temp) != null ? c.props.temp : 25);
      var warm = Math.max(0, Math.min(1, (tm + 20) / 140));
      return defs("pv-ntc") +
        '<path d="M19 52v22M39 52v22" stroke="url(#pv-ntc-metal)" stroke-width="2.4"/>' +
        '<g filter="url(#pv-ntc-sh)">' +
          '<circle cx="29" cy="32" r="21" fill="#1d2128" stroke="#0a0c10" stroke-width="1.4"/>' +
          '<circle cx="29" cy="32" r="15" fill="#2a3038"/>' +
          '<path d="M17 22q6-6 13-5" fill="none" stroke="#fff" stroke-width="2" opacity=".18"/>' +
          '<circle cx="29" cy="32" r="21" fill="#ff7b4d" opacity="' + (warm * 0.34) + '"/>' +
        '</g>' +
        t(29, 36, "NTC", "pcb-mini", "middle", "#c3cad2") +
        t(29, -3, tm + " °C", "cmp-mini", "middle") +
        t(29, 88, Math.round(10000 * Math.exp(3950 * (1 / (tm + 273.15) - 1 / 298.15)) / 100) / 10 + " kΩ", "cmp-mini", "middle");
    }
  });

  function analogDigitalSensor(cfg) {
    add({
      id: cfg.id,
      name: cfg.name,
      cat: "Sensors",
      displayName: cfg.displayName,
      manufacturer: cfg.manufacturer || "Generic / educational module",
      model: cfg.model,
      type: cfg.type,
      subcategory: cfg.sub,
      aliases: cfg.aliases,
      tags: cfg.tags,
      w: cfg.w, h: cfg.h,
      desc: cfg.desc,
      info: cfg.info,
      datasheet: cfg.datasheet,
      documentation: cfg.documentation,
      props: cfg.props,
      sim: {
        role: cfg.role,
        supply: supply("VCC", "GND"),
        outputs: cfg.outputs
      },
      educational: cfg.educational,
      pins: cfg.pins,
      svg: cfg.svg
    });
  }

  /* ---- environmental fire source ----
     This is a stimulus, not an electrical part: it deliberately has no
     terminals. Nearby flame sensors receive its intensity through the
     simulator's spatial environment pass, making fire-alarm projects
     testable without manually faking the sensor reading. */
  add({
    id: "fire-source",
    name: "Fire / Lighter",
    cat: "Environment",
    displayName: "Virtual Flame Source",
    manufacturer: "NEXORA Simulation",
    model: "ENV-FIRE-1",
    type: "Spatial infrared flame stimulus",
    subcategory: "Environmental stimulus",
    aliases: ["fire", "lighter", "flame source", "candle", "heat source"],
    tags: ["fire", "flame", "lighter", "infrared", "environment", "stimulus"],
    w: 82, h: 104,
    desc: "A controllable virtual flame that stimulates nearby flame sensors according to intensity, range, and canvas distance.",
    info: {
      "Purpose": "Tests flame detectors and fire-alarm circuits",
      "Interaction": "Move it closer to or farther from a flame sensor",
      "Range model": "Linear infrared falloff inside the selected range",
      "Electrical pins": "None â€” this is an environmental source",
      "Safety": "Simulation only; not a certified fire-behaviour or life-safety model"
    },
    props: [
      { key: "lit", label: "Flame lit", type: "bool", value: true },
      { key: "intensity", label: "Flame intensity", type: "range", value: 100, unit: "%", min: 0, max: 100, step: 1 },
      { key: "range", label: "Detection range", type: "range", value: 30, unit: " cm", min: 5, max: 60, step: 1 }
    ],
    sim: { role: "fire-source" },
    educational: {
      what: "A virtual infrared source representing a lighter or small flame. It exists so a detector can react to an external event rather than only to a property slider.",
      works: "The simulator measures canvas distance from this source to every flame sensor. A lit source contributes less infrared level as distance increases, down to zero at its configured range.",
      connect: "Do not wire it. Place it near a flame sensor, turn the flame on, and adjust intensity, range, or distance. Real flame detection varies with angle, ambient infrared, smoke, and sensor calibration."
    },
    pins: [],
    svg: function (c) {
      var lit = !(c.props && c.props.lit === false);
      var intensity = Math.max(0, Math.min(100, +(c.props && c.props.intensity) || 0));
      var glow = lit ? (0.2 + intensity / 160).toFixed(2) : "0";
      return defs("pv-fire-source") +
        '<g filter="url(#pv-fire-source-sh)">' +
          '<rect x="18" y="58" width="46" height="42" rx="8" fill="#d64b38" stroke="#7e211b" stroke-width="1.6"/>' +
          '<rect x="26" y="50" width="30" height="14" rx="3" fill="#68717d" stroke="#303741"/>' +
          '<circle cx="48" cy="57" r="5" fill="#252b32" stroke="#9da6ae"/>' +
          '<ellipse cx="41" cy="37" rx="23" ry="28" fill="#ff8a32" opacity="' + glow + '"/>' +
          '<path d="M41 57C20 46 31 34 37 27c5-6 4-14 4-18 13 10 22 22 17 34-3 8-9 13-17 14Z" fill="' + (lit ? "#ff642f" : "#69717c") + '" stroke="' + (lit ? "#d43b20" : "#414852") + '"/>' +
          '<path d="M42 53c-10-7-3-15 2-20 6 6 9 14 5 19-2 2-4 3-7 1Z" fill="' + (lit ? "#ffd34d" : "#8c939b") + '"/>' +
        '</g>' +
        t(41, 96, lit ? "FIRE " + intensity + "%" : "FLAME OFF", "pcb-mini", "middle", "#ffffff");
    }
  });

  /* ---- flame sensor ---- */
  analogDigitalSensor({
    id: "flame-sensor",
    name: "Flame Sensor",
    cat: "Sensors",
    displayName: "Flame / IR Fire Sensor", model: "YG1006",
    type: "Infrared flame detector", sub: "Environmental",
    aliases: ["flame", "fire sensor", "ir flame"], tags: ["flame", "fire", "infrared", "safety"],
    w: 100, h: 84,
    desc: "Detects the infrared light a flame emits. Reports both a continuous analog level and a threshold digital output.",
    info: {
      "Pins": "AO, DO, GND, VCC",
      "Detects": "Flame or any strong 760–1100 nm infrared source",
      "Range": "About 20 cm for a lighter flame",
      "Adjustments": "Onboard potentiometer sets the digital threshold",
      "Warning": "Never use this as the only fire protection — it is a detector, not a certified alarm"
    },
    props: [
      { key: "level", label: "IR level", type: "range", value: 15, unit: "%", min: 0, max: 100, step: 1 },
      { key: "threshold", label: "Threshold", type: "range", value: 50, unit: "%", min: 0, max: 100, step: 1 }
    ],
    role: "flame",
    outputs: [
      { pin: "AO", v: function (c) {
        var level = c.state && c.state.environmentLevel != null ? c.state.environmentLevel : +(c.props && c.props.level) || 0;
        return (Math.max(0, Math.min(100, level)) / 100) * 5;
      } },
      {
        pin: "DO",
        v: function (c) {
          var sensed = c.state && c.state.environmentLevel != null ? c.state.environmentLevel : +(c.props && c.props.level) || 0;
          var l = Math.max(0, Math.min(100, sensed));
          var th = Math.max(0, Math.min(100, +(c.props && c.props.threshold) || 0));
          return l >= th ? 0 : 5;   /* active LOW when flame is seen */
        }
      }
    ],
    educational: {
      what: "An infrared photodiode tuned to the flicker frequency of a flame, with a comparator that gives a clean digital output.",
      works: "The photodiode output rises when flame light reaches it. The analog output follows the light level, and a comparator with a trimmer turns that into a HIGH/LOW signal.",
      connect: "VCC to 5 V, GND to ground, AO to an analog pin for the level, DO to a digital pin for the threshold. Keep it out of direct sunlight — sunlight also contains infrared."
    },
    pins: [
      { id: "AO", x: 20, y: 78, label: "AO", type: "analog" },
      { id: "DO", x: 40, y: 78, label: "DO", type: "signal" },
      { id: "GND", x: 60, y: 78, label: "GND", type: "gnd" },
      { id: "VCC", x: 80, y: 78, label: "VCC", type: "power" }
    ],
    svg: function (c) {
      var sensed = c.state && c.state.environmentLevel != null ? c.state.environmentLevel : +(c.props && c.props.level) || 0;
      var lvl = Math.max(0, Math.min(100, sensed));
      var th = Math.max(0, Math.min(100, +(c.props && c.props.threshold) || 0));
      var lit = lvl >= th;
      return board("pv-flame", 100, 84, "#1b4b7a", "#0c2f52") +
        '<g filter="url(#pv-flame-sh)">' +
          '<path d="M20 20V42q0 8 8 8t8-8V20Z" fill="#111820" stroke="#050709"/>' +
          '<ellipse cx="28" cy="24" rx="6" ry="8" fill="#8d3a2f" opacity=".55"/>' +
          '<rect x="46" y="14" width="34" height="30" rx="3" fill="#2567ab" stroke="#123d6d"/>' +
          '<circle cx="63" cy="29" r="8" fill="#d7dce1" stroke="#727b86"/><path d="M57 29h12" stroke="#505862"/>' +
          '<rect x="84" y="20" width="9" height="6" rx="1" fill="' + (lit ? "#ff6b3d" : "#26354a") + '"/>' +
        '</g>' +
        smd(46, 52, 14, 6) + smd(66, 52, 12, 6) +
        t(50, 70, "FLAME · " + lvl + "%", "pcb-mini", "middle", "#d6e9ff") +
        header(20, 78, 20, ["AO", "DO", "GND", "VCC"], { labelDy: 16 });
    }
  });

  /* ---- MQ-2 gas sensor ---- */
  analogDigitalSensor({
    id: "mq2-gas",
    name: "Gas Sensor (MQ-2)",
    cat: "Sensors",
    displayName: "MQ-2 Combustible Gas Sensor", model: "MQ-2",
    type: "Semiconductor gas sensor", sub: "Environmental",
    aliases: ["mq2", "gas sensor", "smoke sensor", "lpg"], tags: ["gas", "smoke", "analog", "safety"],
    w: 110, h: 96,
    desc: "Heated tin-dioxide sensor that responds to LPG, methane, propane, hydrogen and smoke.",
    info: {
      "Pins": "AO, DO, GND, VCC",
      "Detects": "Combustible gas and smoke",
      "Warm-up": "24–48 hours for stable readings; a few minutes to respond",
      "Heater": "Draws about 150 mA at 5 V",
      "Adjustments": "Trimmer sets the digital threshold"
    },
    props: [
      { key: "level", label: "Gas concentration", type: "range", value: 8, unit: "%", min: 0, max: 100, step: 1 },
      { key: "threshold", label: "Alarm threshold", type: "range", value: 35, unit: "%", min: 0, max: 100, step: 1 }
    ],
    role: "gas",
    outputs: [
      { pin: "AO", v: function (c) { return (Math.max(0, Math.min(100, +(c.props && c.props.level) || 0)) / 100) * 5; } },
      {
        pin: "DO",
        v: function (c) {
          var l = Math.max(0, Math.min(100, +(c.props && c.props.level) || 0));
          var th = Math.max(0, Math.min(100, +(c.props && c.props.threshold) || 0));
          return l >= th ? 0 : 5;
        }
      }
    ],
    educational: {
      what: "A small heated sensor that changes resistance when combustible gas touches its surface.",
      works: "Tin dioxide on a heated ceramic bead adsorbs oxygen; reducing gases remove some of it and the resistance drops. A load resistor turns that into a voltage you can read.",
      connect: "VCC to 5 V, GND to ground, AO to an analog pin. It needs a long warm-up before readings mean anything, and it draws enough current that you should not power it from a GPIO."
    },
    pins: [
      { id: "AO", x: 22, y: 90, label: "AO", type: "analog" },
      { id: "DO", x: 44, y: 90, label: "DO", type: "signal" },
      { id: "GND", x: 66, y: 90, label: "GND", type: "gnd" },
      { id: "VCC", x: 88, y: 90, label: "VCC", type: "power" }
    ],
    svg: function (c) {
      var lvl = Math.max(0, Math.min(100, +(c.props && c.props.level) || 0));
      var th = Math.max(0, Math.min(100, +(c.props && c.props.threshold) || 0));
      var lit = lvl >= th;
      var mesh = "";
      for (var i = 0; i < 7; i++) mesh += '<path d="M' + (40 + i * 3) + ' 20v34" stroke="#9aa3ae" stroke-width=".8"/>';
      return board("pv-mq2", 110, 96, "#1c5a86", "#0e3b5c") +
        '<g filter="url(#pv-mq2-sh)">' +
          '<circle cx="52" cy="38" r="21" fill="#7d858f" stroke="#525a64" stroke-width="1.4"/>' +
          '<circle cx="52" cy="38" r="17" fill="#5f6771"/>' + mesh +
          '<circle cx="52" cy="38" r="21" fill="none" stroke="#c6ccd3" stroke-width="1" opacity=".5"/>' +
          '<path d="M52 17v-6M52 65v6M31 38h-6M73 38h6" stroke="#9aa3ae" stroke-width="1.4"/>' +
          '<rect x="82" y="20" width="22" height="20" rx="3" fill="#2465a8" stroke="#123d6a"/>' +
          '<circle cx="93" cy="30" r="6.5" fill="#d7dbe1" stroke="#777e87"/><path d="M89 30h8" stroke="#4f5761" stroke-width="1.4"/>' +
          '<rect x="84" y="48" width="9" height="6" rx="1" fill="' + (lit ? "#ff6b3d" : "#26354a") + '"/>' +
        '</g>' +
        t(55, 76, "MQ-2 · " + lvl + "%", "pcb-mini", "middle", "#d6e9ff") +
        header(22, 90, 22, ["AO", "DO", "GND", "VCC"], { labelDy: 16 });
    }
  });

  /* ---- water level ---- */
  analogDigitalSensor({
    id: "water-level",
    name: "Water Level Sensor",
    cat: "Sensors",
    displayName: "Rain / Water Level Sensor", model: "Water level module",
    type: "Conductive liquid level sensor", sub: "Environmental",
    aliases: ["water level", "liquid sensor", "water sensor"], tags: ["water", "level", "analog", "corrosion"],
    w: 96, h: 100,
    desc: "Exposed conductive traces report how deeply they are submerged. Simple, cheap, and it corrodes if left powered in water.",
    info: {
      "Pins": "SIG, VCC, GND",
      "Output": "Analog voltage rises with the water line",
      "Supply": "3.3–5 V",
      "Note": "Only power it while taking a reading to slow corrosion"
    },
    props: [{ key: "level", label: "Water level", type: "range", value: 35, unit: "%", min: 0, max: 100, step: 1 }],
    role: "water",
    outputs: [{ pin: "SIG", v: function (c) { return (Math.max(0, Math.min(100, +(c.props && c.props.level) || 0)) / 100) * 5; } }],
    educational: {
      what: "A row of exposed traces on a board. Water bridges more of them as the level rises, so the resistance to the sense pin drops.",
      works: "The traces form a variable resistor with the water. The board turns that into a voltage, and your sketch maps it to a percentage.",
      connect: "SIG to an analog pin, VCC to 5 V, GND to ground. Power it from a GPIO instead of 5 V so you can switch it off between readings — that greatly extends its life."
    },
    pins: [
      { id: "SIG", x: 22, y: 94, label: "SIG", type: "analog" },
      { id: "VCC", x: 48, y: 94, label: "VCC", type: "power" },
      { id: "GND", x: 74, y: 94, label: "GND", type: "gnd" }
    ],
    svg: function (c) {
      var lvl = Math.max(0, Math.min(100, +(c.props && c.props.level) || 0));
      var traces = "";
      for (var i = 0; i < 8; i++) {
        var y = 14 + i * 7;
        traces += '<path d="M18 ' + y + 'h44" stroke="#c9922f" stroke-width="2.6"/>' +
          '<path d="M66 ' + y + 'h14" stroke="#c9922f" stroke-width="2.6"/>';
      }
      var waterH = 60 * (lvl / 100);
      return defs("pv-wl") +
        board("pv-wlb", 96, 100, "#164f7a", "#0b3453", false) +
        '<g filter="url(#pv-wl-sh)"><rect x="14" y="6" width="70" height="72" rx="3" fill="#12324a" stroke="#08202f" stroke-width="1.2"/></g>' +
        traces +
        (lvl > 0 ? '<rect x="15" y="' + (77 - waterH) + '" width="68" height="' + waterH + '" fill="#2f9fd2" opacity=".42"/>' : "") +
        t(48, -7, "LEVEL " + lvl + "%", "pcb-mini", "middle", "#d6e9ff") +
        smd(20, 84, 12, 5) +
        header(22, 94, 26, ["SIG", "VCC", "GND"], { labelDy: -7 });
    }
  });

  /* ---- rain sensor ---- */
  analogDigitalSensor({
    id: "rain-sensor",
    name: "Rain Sensor",
    cat: "Sensors",
    displayName: "Rain / Raindrop Sensor", model: "LM393 rain module",
    type: "Conductive rain detector", sub: "Environmental",
    aliases: ["rain sensor", "raindrop", "moisture rain"], tags: ["rain", "water", "analog", "digital"],
    w: 96, h: 88,
    desc: "Two-part module: an exposed grid plate and a comparator board. Water bridging the grid lowers the resistance.",
    info: {
      "Pins": "AO, DO, GND, VCC",
      "Output": "Analog level plus a threshold digital output",
      "Supply": "3.3–5 V",
      "Adjustments": "Trimmer sets the digital sensitivity"
    },
    props: [
      { key: "wetness", label: "Wetness", type: "range", value: 20, unit: "%", min: 0, max: 100, step: 1 },
      { key: "threshold", label: "Threshold", type: "range", value: 45, unit: "%", min: 0, max: 100, step: 1 }
    ],
    role: "rain",
    outputs: [
      { pin: "AO", v: function (c) { return (Math.max(0, Math.min(100, +(c.props && c.props.wetness) || 0)) / 100) * 5; } },
      {
        pin: "DO",
        v: function (c) {
          var w = Math.max(0, Math.min(100, +(c.props && c.props.wetness) || 0));
          var th = Math.max(0, Math.min(100, +(c.props && c.props.threshold) || 0));
          return w >= th ? 0 : 5;
        }
      }
    ],
    educational: {
      what: "A grid of exposed tracks that rain shorts together, plus a board that turns the resulting resistance into readable signals.",
      works: "Clean water is a poor conductor but enough to change the resistance between the grid tracks measurably. The comparator board converts that into an analog level and a digital threshold.",
      connect: "The plate plugs into the comparator board, which needs VCC, GND and whichever output you use. Mount the plate at an angle so water runs off and does not pool."
    },
    pins: [
      { id: "AO", x: 20, y: 82, label: "AO", type: "analog" },
      { id: "DO", x: 40, y: 82, label: "DO", type: "signal" },
      { id: "GND", x: 60, y: 82, label: "GND", type: "gnd" },
      { id: "VCC", x: 80, y: 82, label: "VCC", type: "power" }
    ],
    svg: function (c) {
      var wet = Math.max(0, Math.min(100, +(c.props && c.props.wetness) || 0));
      var th = Math.max(0, Math.min(100, +(c.props && c.props.threshold) || 0));
      var lit = wet >= th;
      var grid = "";
      for (var i = 0; i < 9; i++) grid += '<path d="M' + (12 + i * 6) + ' 14v32" stroke="#c9922f" stroke-width="2.2"/>';
      return board("pv-rain", 96, 88, "#155f8c", "#0a3a58") +
        '<g filter="url(#pv-rain-sh)">' +
          '<rect x="10" y="12" width="58" height="36" rx="2" fill="#0d2c42" stroke="#061b29"/>' + grid +
          (wet > 0 ? '<rect x="11" y="13" width="56" height="34" fill="#2f9fd2" opacity="' + (wet / 240) + '"/>' : "") +
          '<rect x="72" y="14" width="18" height="32" rx="2" fill="#2465a8" stroke="#123d6a"/>' +
          '<circle cx="81" cy="30" r="7" fill="#d7dbe1" stroke="#777e87"/><path d="M76 30h10" stroke="#4f5761" stroke-width="1.4"/>' +
          '<rect x="74" y="52" width="9" height="6" rx="1" fill="' + (lit ? "#40e58e" : "#26354a") + '"/>' +
        '</g>' +
        t(48, 68, "RAIN " + wet + "%", "pcb-mini", "middle", "#d6e9ff") +
        header(20, 82, 20, ["AO", "DO", "GND", "VCC"], { labelDy: 16 });
    }
  });

  /* ---- vibration switch ---- */
  analogDigitalSensor({
    id: "vibration-sw420",
    name: "Vibration Sensor (SW-420)",
    cat: "Sensors",
    displayName: "SW-420 Vibration Switch", model: "SW-420",
    type: "Vibration / shock detector", sub: "Motion",
    aliases: ["sw420", "vibration", "shock sensor", "tilt vibration"], tags: ["vibration", "shock", "digital", "movement"],
    w: 96, h: 80,
    desc: "Spring-and-ball switch that chatters when the board is knocked or shaken. Outputs a digital pulse train during movement.",
    info: {
      "Pins": "DO, GND, VCC",
      "Output": "Digital, toggles while vibrating",
      "Supply": "3.3–5 V",
      "Adjustments": "Trimmer sets the sensitivity",
      "Note": "The output is noisy — count edges rather than sampling the level"
    },
    props: [
      { key: "vibration", label: "Vibration level", type: "range", value: 0, unit: "%", min: 0, max: 100, step: 1 },
      { key: "threshold", label: "Threshold", type: "range", value: 25, unit: "%", min: 0, max: 100, step: 1 }
    ],
    role: "vibration",
    outputs: [{
      pin: "DO",
      v: function (c) {
        var v = Math.max(0, Math.min(100, +(c.props && c.props.vibration) || 0));
        var th = Math.max(0, Math.min(100, +(c.props && c.props.threshold) || 0));
        return v >= th ? 0 : 5;
      }
    }],
    educational: {
      what: "A tiny metal ball inside a spring cage. Any knock makes the ball touch the spring and close the contact for a moment.",
      works: "The contacts open and close many times per knock, producing a burst of pulses. Firmware counts those pulses over a window to judge how violent the movement is.",
      connect: "DO to a digital pin, VCC to 5 V, GND to ground. Because the signal bounces, either count interrupts or debounce in software."
    },
    pins: [
      { id: "DO", x: 26, y: 74, label: "DO", type: "signal" },
      { id: "GND", x: 48, y: 74, label: "GND", type: "gnd" },
      { id: "VCC", x: 70, y: 74, label: "VCC", type: "power" }
    ],
    svg: function (c) {
      var v = Math.max(0, Math.min(100, +(c.props && c.props.vibration) || 0));
      var th = Math.max(0, Math.min(100, +(c.props && c.props.threshold) || 0));
      var active = v >= th;
      return board("pv-vib", 96, 80, "#1c4f7c", "#0d3152") +
        '<g filter="url(#pv-vib-sh)">' +
          '<rect x="14" y="16" width="42" height="26" rx="3" fill="#c9ced5" opacity=".5" stroke="#8b939d"/>' +
          '<path d="M18 22h34M18 28h34M18 34h34" stroke="#8f98a3" stroke-width="1.6"/>' +
          '<circle cx="35" cy="28" r="' + (active ? 4.5 : 6) + '" fill="url(#pv-vib-metal)" stroke="#69727c"/>' +
          '<rect x="66" y="16" width="20" height="26" rx="3" fill="#2465a8" stroke="#123d6a"/>' +
          '<circle cx="76" cy="29" r="6.5" fill="#d7dbe1" stroke="#777e87"/><path d="M71 29h10" stroke="#4f5761" stroke-width="1.4"/>' +
          '<rect x="68" y="48" width="9" height="6" rx="1" fill="' + (active ? "#ffc94d" : "#26354a") + '"/>' +
        '</g>' +
        t(48, 62, active ? "VIBRATION" : "STILL", "pcb-mini", "middle", "#d6e9ff") +
        header(26, 74, 22, ["DO", "GND", "VCC"], { labelDy: 16 });
    }
  });

  /* ---- hall sensor ---- */
  analogDigitalSensor({
    id: "hall-a3144",
    name: "Hall Sensor (A3144)",
    cat: "Sensors",
    displayName: "A3144 Hall Effect Switch", manufacturer: "Allegro", model: "A3144",
    type: "Magnetic hall-effect switch", sub: "Motion",
    aliases: ["a3144", "hall effect", "magnetic sensor", "magnet sensor"], tags: ["magnet", "rpm", "digital", "speed"],
    w: 92, h: 78,
    desc: "Latching-free hall switch that pulls its output LOW when a magnet comes near. The standard part for measuring wheel speed.",
    info: {
      "Pins": "VCC, GND, OUT",
      "Output": "Open-collector, active LOW in a magnetic field",
      "Supply": "4.5–24 V (works at 5 V)",
      "Operate point": "About 35 gauss",
      "Use": "RPM sensing, end stops, door sensors"
    },
    datasheet: "https://www.allegromicro.com/~/media/Files/Datasheets/A3141-2-3-4-Datasheet.ashx",
    props: [{ key: "magnet", label: "Magnet nearby", type: "bool", value: false }],
    role: "hall",
    outputs: [{ pin: "OUT", v: function (c) { return c.props && c.props.magnet ? 0 : 5; } }],
    educational: {
      what: "A switch with no moving parts that responds to a magnetic field. Put a magnet on a wheel and it counts revolutions.",
      works: "A hall element produces a small voltage when a magnetic field passes through it; an internal comparator and Schmitt trigger turn that into a clean digital output.",
      connect: "VCC to 5 V, GND to ground, OUT to a digital pin with INPUT_PULLUP. On an Arduino use an interrupt pin so you never miss a pulse."
    },
    pins: [
      { id: "VCC", x: 24, y: 72, label: "VCC", type: "power" },
      { id: "GND", x: 46, y: 72, label: "GND", type: "gnd" },
      { id: "OUT", x: 68, y: 72, label: "OUT", type: "signal" }
    ],
    svg: function (c) {
      var on = !!(c.props && c.props.magnet);
      return board("pv-hall", 92, 78, "#154a78", "#0a2f50") +
        '<g filter="url(#pv-hall-sh)">' +
          '<path d="M30 44V26q0-12 11-12t11 12v18Z" fill="#1a1f26" stroke="#050709" stroke-width="1.2"/>' +
          '<path d="M34 30h14" stroke="#6b7480" stroke-width="1"/>' +
          t(41, 42, "A3144", "pcb-mini", "middle", "#c3cad2") +
          '<rect x="62" y="22" width="18" height="22" rx="3" fill="#2465a8" stroke="#123d6a"/>' +
          '<circle cx="71" cy="33" r="6.5" fill="#d7dbe1" stroke="#777e87"/><path d="M66 33h10" stroke="#4f5761" stroke-width="1.4"/>' +
          '<rect x="64" y="50" width="9" height="6" rx="1" fill="' + (on ? "#40e58e" : "#26354a") + '"/>' +
        '</g>' +
        (on ? '<path d="M12 20a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z" fill="#d3453f"/><path d="M12 20v16" stroke="#7c1f1c" stroke-width="1.2"/>' : "") +
        t(46, -7, on ? "FIELD DETECTED" : "NO FIELD", "pcb-mini", "middle", "#d6e9ff") +
        header(24, 72, 22, ["VCC", "GND", "OUT"], { labelDy: -6 });
    }
  });

  /* ---- capacitive touch ---- */
  analogDigitalSensor({
    id: "touch-ttp223",
    name: "Touch Sensor (TTP223)",
    cat: "Sensors",
    displayName: "TTP223 Capacitive Touch Button", model: "TTP223",
    type: "Capacitive touch switch", sub: "Input",
    aliases: ["ttp223", "touch sensor", "capacitive touch", "touch button"], tags: ["touch", "capacitive", "digital", "input"],
    w: 84, h: 72,
    desc: "Touch pad that senses your finger through a plastic panel — no moving parts to wear out.",
    info: {
      "Pins": "VCC, GND, SIG",
      "Output": "Digital, HIGH while touched (or LOW on the A version)",
      "Supply": "2.0–5.5 V",
      "Pad": "Senses through up to a few millimetres of non-metal",
      "Note": "Needs a stable supply — noise makes it trigger randomly"
    },
    props: [{ key: "touched", label: "Touched", type: "bool", value: false }],
    role: "touch",
    outputs: [{ pin: "SIG", v: function (c) { return c.props && c.props.touched ? 5 : 0; } }],
    educational: {
      what: "A pad that detects your finger by measuring a tiny change in capacitance, with no mechanical contacts at all.",
      works: "Your finger adds a few picofarads to the pad. The chip measures how long the pad takes to charge and flips its output when the value changes enough.",
      connect: "VCC to 5 V, GND to ground, SIG to a digital pin. Keep the wiring short — long leads add capacitance and cause false triggers."
    },
    pins: [
      { id: "VCC", x: 22, y: 66, label: "VCC", type: "power" },
      { id: "GND", x: 42, y: 66, label: "GND", type: "gnd" },
      { id: "SIG", x: 62, y: 66, label: "SIG", type: "signal" }
    ],
    svg: function (c) {
      var on = !!(c.props && c.props.touched);
      return board("pv-touch", 84, 72, "#1b4d78", "#0c3050") +
        '<g filter="url(#pv-touch-sh)">' +
          '<circle cx="38" cy="30" r="17" fill="#2f7fc4" stroke="#12406e" stroke-width="1.2"/>' +
          '<circle cx="38" cy="30" r="11" fill="' + (on ? "#7fe3ff" : "#1d5a92") + '" stroke="#12406e"/>' +
          '<path d="M30 24q4-5 10-5" fill="none" stroke="#fff" stroke-width="2" opacity=".3"/>' +
        '</g>' +
        t(38, 52, on ? "TOUCHED" : "IDLE", "pcb-mini", "middle", "#d6e9ff") +
        smd(60, 20, 12, 6) +
        header(22, 66, 20, ["VCC", "GND", "SIG"], { labelDy: 15 });
    }
  });

  /* ---- TCRT5000 line follower ---- */
  analogDigitalSensor({
    id: "tcrt5000",
    name: "IR Line Sensor (TCRT5000)",
    cat: "Sensors",
    displayName: "TCRT5000 Reflective IR Sensor", model: "TCRT5000",
    type: "Reflective optical sensor", sub: "Distance",
    aliases: ["tcrt5000", "line follower", "ir line sensor", "reflectance"], tags: ["line following", "reflective", "analog", "digital"],
    w: 96, h: 76,
    desc: "Infrared emitter and phototransistor in one package, aimed at the ground. The workhorse of line-following robots.",
    info: {
      "Pins": "AO, DO, GND, VCC",
      "Sensing": "Reflected infrared from 0.2–15 mm",
      "Output": "Analog level plus a threshold digital output",
      "Adjustments": "Trimmer sets the black/white threshold",
      "Use": "Line following, edge detection, encoder stripes"
    },
    props: [
      { key: "reflectance", label: "Surface reflectance", type: "range", value: 20, unit: "%", min: 0, max: 100, step: 1 },
      { key: "threshold", label: "Threshold", type: "range", value: 45, unit: "%", min: 0, max: 100, step: 1 }
    ],
    role: "reflectance",
    outputs: [
      { pin: "AO", v: function (c) { return (Math.max(0, Math.min(100, +(c.props && c.props.reflectance) || 0)) / 100) * 5; } },
      {
        pin: "DO",
        v: function (c) {
          var r = Math.max(0, Math.min(100, +(c.props && c.props.reflectance) || 0));
          var th = Math.max(0, Math.min(100, +(c.props && c.props.threshold) || 0));
          return r >= th ? 0 : 5;
        }
      }
    ],
    educational: {
      what: "An infrared LED and a phototransistor side by side, both pointing down. It reports how much light bounces back.",
      works: "White surfaces reflect a lot of infrared, black surfaces reflect almost none. The phototransistor converts the reflection into a current, which becomes a voltage.",
      connect: "VCC to 5 V, GND to ground, AO to an analog pin for a continuous reading or DO to a digital pin for a simple black/white decision. Mount it 3–5 mm above the surface."
    },
    pins: [
      { id: "AO", x: 20, y: 70, label: "AO", type: "analog" },
      { id: "DO", x: 40, y: 70, label: "DO", type: "signal" },
      { id: "GND", x: 60, y: 70, label: "GND", type: "gnd" },
      { id: "VCC", x: 80, y: 70, label: "VCC", type: "power" }
    ],
    svg: function (c) {
      var ref = Math.max(0, Math.min(100, +(c.props && c.props.reflectance) || 0));
      var th = Math.max(0, Math.min(100, +(c.props && c.props.threshold) || 0));
      var on = ref >= th;
      return board("pv-tcrt", 96, 76, "#15496f", "#0a2c48") +
        '<g filter="url(#pv-tcrt-sh)">' +
          '<path d="M24 42V24q0-9 9-9t9 9v18Z" fill="#131820" stroke="#050709"/>' +
          '<ellipse cx="33" cy="22" rx="3" ry="5" fill="#96343d" opacity=".5"/>' +
          '<path d="M50 42V24q0-9 9-9t9 9v18Z" fill="#e7e9ed" fill-opacity=".72" stroke="#939ba5"/>' +
          '<ellipse cx="59" cy="22" rx="3" ry="5" fill="#fff" opacity=".55"/>' +
          '<rect x="74" y="16" width="16" height="22" rx="3" fill="#2465a8" stroke="#123d6a"/>' +
          '<circle cx="82" cy="27" r="6" fill="#d7dbe1" stroke="#777e87"/><path d="M77 27h9" stroke="#4f5761" stroke-width="1.3"/>' +
          '<rect x="76" y="44" width="8" height="6" rx="1" fill="' + (on ? "#40e58e" : "#26354a") + '"/>' +
        '</g>' +
        t(48, 60, on ? "ON LINE" : "OFF LINE", "pcb-mini", "middle", "#d6e9ff") +
        header(20, 70, 20, ["AO", "DO", "GND", "VCC"], { labelDy: 15 });
    }
  });

  /* ---- MPU6050 ---- */
  analogDigitalSensor({
    id: "mpu6050",
    name: "IMU 6-Axis (MPU6050)",
    cat: "Sensors",
    displayName: "MPU-6050 Accelerometer + Gyroscope", manufacturer: "InvenSense", model: "MPU-6050",
    type: "6-axis inertial measurement unit", sub: "Motion",
    aliases: ["mpu6050", "imu", "accelerometer", "gyroscope", "6 axis"], tags: ["acceleration", "rotation", "i2c", "balance"],
    w: 108, h: 92,
    desc: "Three-axis accelerometer plus three-axis gyroscope on one I²C chip — the sensor behind self-balancing robots and gesture detection.",
    info: {
      "Pins": "VCC, GND, SCL, SDA, INT",
      "Interface": "I²C, address 0x68",
      "Accelerometer": "±2/4/8/16 g selectable",
      "Gyroscope": "±250/500/1000/2000 °/s selectable",
      "Also has": "An onboard temperature sensor"
    },
    datasheet: "https://invensense.tdk.com/wp-content/uploads/2015/02/MPU-6000-Datasheet1.pdf",
    props: [
      { key: "ax", label: "Accel X", type: "range", value: 0, unit: "g", min: -2, max: 2, step: 0.05 },
      { key: "ay", label: "Accel Y", type: "range", value: 0, unit: "g", min: -2, max: 2, step: 0.05 },
      { key: "az", label: "Accel Z", type: "range", value: 1, unit: "g", min: -2, max: 2, step: 0.05 },
      { key: "gx", label: "Gyro X", type: "range", value: 0, unit: "°/s", min: -500, max: 500, step: 5 },
      { key: "gy", label: "Gyro Y", type: "range", value: 0, unit: "°/s", min: -500, max: 500, step: 5 },
      { key: "gz", label: "Gyro Z", type: "range", value: 0, unit: "°/s", min: -500, max: 500, step: 5 },
      { key: "temp", label: "Chip temperature", type: "range", value: 28, unit: "°C", min: -20, max: 80, step: 1 }
    ],
    role: "mpu6050",
    outputs: [],
    educational: {
      what: "A combined motion sensor: three accelerometers measure tilt and linear acceleration, three gyroscopes measure rotation rate.",
      works: "Tiny micromachined structures flex under acceleration and the chip converts that into digital numbers over I²C. Neither sensor is perfect on its own, so most projects fuse them into a stable angle estimate.",
      connect: "VCC to 5 V (the breakout has a regulator), GND to ground, SDA to A4 and SCL to A5 on an Uno. On a 3.3 V board connect it directly — do not add pull-ups to 5 V."
    },
    pins: [
      { id: "VCC", x: 22, y: 86, label: "VCC", type: "power" },
      { id: "GND", x: 42, y: 86, label: "GND", type: "gnd" },
      { id: "SCL", x: 62, y: 86, label: "SCL", type: "signal" },
      { id: "SDA", x: 82, y: 86, label: "SDA", type: "signal" }
    ],
    svg: function (c) {
      var p = c.props || {};
      return board("pv-mpu", 108, 92, "#14507f", "#0a3455") +
        '<g filter="url(#pv-mpu-sh)">' +
          '<rect x="30" y="16" width="46" height="46" rx="3" fill="url(#pv-mpu-black)" stroke="#05070a"/>' +
          t(53, 34, "MPU", "pcb-mini", "middle", "#c3cad2") +
          t(53, 44, "6050", "pcb-mini", "middle", "#c3cad2") +
          '<path d="M36 24h34" stroke="#8d959f" stroke-width="1" opacity=".5"/>' +
        '</g>' +
        smd(20, 26, 8, 5) + smd(20, 36, 8, 5) + smd(84, 26, 8, 5) + smd(84, 36, 8, 5) +
        '<circle cx="88" cy="60" r="4" fill="#40e58e"/>' +
        t(54, 74, "AZ " + (+(p.az) || 0).toFixed(2) + " g", "pcb-mini", "middle", "#d6e9ff") +
        header(22, 86, 20, ["VCC", "GND", "SCL", "SDA"], { labelDy: 16 });
    }
  });

  /* ---- BH1750 ---- */
  analogDigitalSensor({
    id: "bh1750",
    name: "Light Sensor (BH1750)",
    cat: "Sensors",
    displayName: "BH1750 Digital Light Sensor", manufacturer: "ROHM", model: "BH1750FVI",
    type: "Digital ambient light sensor", sub: "Light",
    aliases: ["bh1750", "lux sensor", "light sensor", "illuminance"], tags: ["light", "lux", "i2c", "digital"],
    w: 100, h: 80,
    desc: "Digital lux meter with a response close to the human eye. Reads a real illuminance value over I²C instead of an arbitrary analog number.",
    info: {
      "Pins": "VCC, GND, SCL, SDA",
      "Interface": "I²C, address 0x23",
      "Range": "1–65535 lux",
      "Accuracy": "±20 % (close to the photopic curve)",
      "Use": "Automatic lighting, solar tracking, screen brightness"
    },
    datasheet: "https://www.mouser.com/datasheet/2/348/bh1750fvi-e-186247.pdf",
    props: [{ key: "lux", label: "Illuminance", type: "range", value: 320, unit: "lx", min: 0, max: 20000, step: 10 }],
    role: "bh1750",
    outputs: [],
    educational: {
      what: "A calibrated light meter on a chip. It returns a number in lux that already accounts for how the eye responds to different colours.",
      works: "A photodiode current is integrated by an internal ADC with a built-in optical filter. The chip averages over a measurement window, so it is far less noisy than a plain photoresistor.",
      connect: "VCC to 3.3 V or 5 V (check the breakout), GND to ground, SDA to A4 and SCL to A5 on an Uno. No calibration is needed."
    },
    pins: [
      { id: "VCC", x: 24, y: 74, label: "VCC", type: "power" },
      { id: "GND", x: 44, y: 74, label: "GND", type: "gnd" },
      { id: "SCL", x: 64, y: 74, label: "SCL", type: "signal" },
      { id: "SDA", x: 84, y: 74, label: "SDA", type: "signal" }
    ],
    svg: function (c) {
      var lux = +((c.props && c.props.lux) != null ? c.props.lux : 320);
      var glow = Math.min(1, lux / 12000);
      return board("pv-bh", 100, 80, "#1a4c74", "#0c3050") +
        '<g filter="url(#pv-bh-sh)">' +
          '<rect x="26" y="14" width="34" height="34" rx="3" fill="url(#pv-bh-black)"/>' +
          '<rect x="32" y="20" width="22" height="22" rx="2" fill="#1d2430"/>' +
          '<rect x="32" y="20" width="22" height="22" rx="2" fill="#ffd60a" opacity="' + (glow * 0.6) + '"/>' +
          t(43, 42, "BH", "pcb-mini", "middle", "#c3cad2") +
        '</g>' +
        smd(68, 20, 12, 6) + smd(68, 32, 12, 6) +
        t(50, 62, Math.round(lux) + " lx", "pcb-mini", "middle", "#d6e9ff") +
        header(24, 74, 20, ["VCC", "GND", "SCL", "SDA"], { labelDy: 15 });
    }
  });

  /* ============================================================
     DISPLAYS
     ============================================================ */

  var SEG_MAP = { 0: "abcdef", 1: "bc", 2: "abdeg", 3: "abcdg", 4: "bcfg", 5: "acdfg", 6: "acdefg", 7: "abc", 8: "abcdefg", 9: "abcdfg" };

  add({
    id: "seven-seg",
    name: "7-Segment Display",
    cat: "Displays",
    displayName: "Single 7-Segment Display", model: "Common cathode 0.56\"",
    type: "LED segment display", subcategory: "Displays",
    aliases: ["7 segment", "seven segment", "digit display"], tags: ["display", "digit", "led", "common cathode"],
    w: 110, h: 132,
    desc: "One digit built from eight individual LEDs sharing a common cathode. Each segment needs its own resistor.",
    info: {
      "Pins": "a–g, dp plus two common cathodes",
      "Type": "Common cathode (COM to ground)",
      "Segments": "8 LEDs: 7 bars + decimal point",
      "Forward voltage": "≈1.9 V per segment",
      "Resistors": "One per segment — they are separate LEDs"
    },
    props: [{ key: "digit", label: "Shown digit", type: "select", options: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "off"], value: "8" }],
    sim: {
      role: "seven-seg",
      /* each segment is its own diode to the shared cathode */
      diodes: ["a", "b", "c", "d", "e", "f", "g"].map(function (seg) {
        return { a: seg, k: "COM", vf: 1.9, rOn: 20, kind: "led", channel: seg };
      }).concat([{ a: "dp", k: "COM", vf: 1.9, rOn: 20, kind: "led", channel: "dp" }]),
      /* the two cathode pins are internally the same node */
      strips: function () { return [["COM", "COM1"]]; }
    },
    educational: {
      what: "Seven bar-shaped LEDs plus a dot, wired so that lighting different combinations draws any digit.",
      works: "The segments share a common cathode. Driving a segment anode HIGH lights it, so each segment needs its own current-limiting resistor — they do not share one.",
      connect: "COM and COM1 to ground, then each segment through a 220 Ω resistor to a digital pin. Eight pins per digit adds up fast, which is why shift registers and driver chips exist."
    },
    pins: [
      { id: "a", x: 12, y: 126, label: "a", type: "passive" },
      { id: "b", x: 24, y: 126, label: "b", type: "passive" },
      { id: "c", x: 36, y: 126, label: "c", type: "passive" },
      { id: "d", x: 48, y: 126, label: "d", type: "passive" },
      { id: "e", x: 60, y: 126, label: "e", type: "passive" },
      { id: "f", x: 72, y: 126, label: "f", type: "passive" },
      { id: "g", x: 84, y: 126, label: "g", type: "passive" },
      { id: "dp", x: 96, y: 126, label: "dp", type: "passive" },
      { id: "COM", x: 40, y: 10, label: "COM", type: "gnd" },
      { id: "COM1", x: 70, y: 10, label: "COM", type: "gnd" }
    ],
    svg: function (c) {
      var seg = (c.state && c.state.seg) || {};
      var digit = String((c.props && c.props.digit) || "8");
      /* if the sketch is driving segments, that wins over the manual prop */
      var lit = Object.keys(seg).length ? null : (SEG_MAP[digit] || "") + (digit === "off" ? "" : "");
      function on(name) {
        if (lit !== null) return lit.indexOf(name) !== -1;
        return (seg[name] || 0) > 0.05;
      }
      function bar(name, x, y, w, h) {
        var a = on(name);
        return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="2.5" fill="' +
          (a ? "#ff4d4d" : "#2a1717") + '"' + (a ? ' filter="url(#pv-seg-glow)"' : "") + '/>';
      }
      return defs("pv-seg") +
        '<filter id="pv-seg-glow" x="-60%" y="-60%" width="220%" height="220%">' +
          '<feDropShadow dx="0" dy="0" stdDeviation="3" flood-color="#ff4d4d" flood-opacity=".8"/></filter>' +
        '<g filter="url(#pv-seg-sh)">' +
          '<rect x="4" y="4" width="102" height="118" rx="4" fill="#111417" stroke="#050709" stroke-width="1.4"/>' +
          '<rect x="10" y="10" width="90" height="106" rx="3" fill="#1b1f24"/>' +
        '</g>' +
        bar("a", 22, 20, 60, 9) + bar("b", 84, 32, 9, 36) + bar("c", 84, 74, 9, 36) +
        bar("d", 22, 112, 60, 9) + bar("e", 12, 74, 9, 36) + bar("f", 12, 32, 9, 36) +
        bar("g", 22, 66, 60, 9) +
        '<circle cx="98" cy="118" r="5" fill="' + (on("dp") ? "#ff4d4d" : "#2a1717") + '"/>' +
        header(12, 126, 12, ["a", "b", "c", "d", "e", "f", "g", "dp"], { labelDy: 0, names: false, r: 2.6 }) +
        t(55, -3, "7-SEGMENT · COMMON CATHODE", "cmp-mini", "middle");
    }
  });

  add({
    id: "max7219-matrix",
    name: "8×8 LED Matrix (MAX7219)",
    cat: "Displays",
    displayName: "MAX7219 8×8 Dot Matrix", manufacturer: "Maxim", model: "MAX7219",
    type: "LED matrix display", subcategory: "Displays",
    aliases: ["max7219", "led matrix", "8x8 matrix", "dot matrix"], tags: ["display", "matrix", "spi", "dots"],
    w: 148, h: 152,
    desc: "64 LEDs driven by a single chip over three wires. The classic way to show icons, scrolling text or a level meter.",
    info: {
      "Pins": "VCC, GND, DIN, CS, CLK",
      "Interface": "SPI-like, three wires",
      "LEDs": "64 (8 × 8), each individually addressable",
      "Brightness": "16 levels via PWM",
      "Chainable": "DOUT feeds the DIN of the next module"
    },
    datasheet: "https://www.analog.com/media/en/technical-documentation/data-sheets/MAX7219-MAX7221.pdf",
    props: [],
    sim: { role: "matrix", supply: supply("VCC", "GND") },
    educational: {
      what: "A grid of 64 LEDs with a driver chip that handles the multiplexing, so your sketch only sends three bytes to change the picture.",
      works: "The chip scans one row at a time at high speed, and persistence of vision makes the whole grid look continuously lit. You send it row bitmaps over a simple three-wire interface.",
      connect: "VCC to 5 V, GND to ground, DIN/CS/CLK to three digital pins. It draws up to 1 A with every LED on, so power it from the supply rather than the board's regulator."
    },
    pins: [
      { id: "VCC", x: 24, y: 146, label: "VCC", type: "power" },
      { id: "GND", x: 46, y: 146, label: "GND", type: "gnd" },
      { id: "DIN", x: 68, y: 146, label: "DIN", type: "signal" },
      { id: "CS", x: 90, y: 146, label: "CS", type: "signal" },
      { id: "CLK", x: 112, y: 146, label: "CLK", type: "signal" }
    ],
    svg: function (c) {
      var rows = (c.state && c.state.rows) || [];
      var dots = "";
      for (var r = 0; r < 8; r++) {
        var bits = rows[r] || 0;
        for (var col = 0; col < 8; col++) {
          var lit = (bits >> (7 - col)) & 1;
          dots += '<circle cx="' + (26 + col * 13) + '" cy="' + (22 + r * 13) + '" r="5" fill="' +
            (lit ? "#ff4d4d" : "#241616") + '"/>';
        }
      }
      return board("pv-mx", 148, 152, "#123a5c", "#08243c") +
        '<g filter="url(#pv-mx-sh)"><rect x="16" y="12" width="116" height="116" rx="3" fill="#0a0c0f" stroke="#050709" stroke-width="1.4"/></g>' +
        dots +
        icBody(24, 132, 44, 14, "MAX7219", null, 0) +
        smd(78, 132, 14, 6) + smd(98, 132, 14, 6) +
        t(74, -4, "8×8 DOT MATRIX", "cmp-mini", "middle") +
        header(24, 146, 22, ["VCC", "GND", "DIN", "CS", "CLK"], { labelDy: 0, names: false, r: 3 });
    }
  });

  add({
    id: "neopixel-strip",
    name: "NeoPixel Strip (8)",
    cat: "Displays",
    displayName: "WS2812B Addressable LED Strip", manufacturer: "Worldsemi", model: "WS2812B · 8 pixels",
    type: "Addressable RGB LED strip", subcategory: "Displays",
    aliases: ["neopixel", "ws2812", "addressable led", "rgb strip"], tags: ["rgb", "addressable", "strip", "colour"],
    w: 200, h: 76,
    desc: "Eight individually addressable RGB LEDs on one data line. Each pixel takes 24 bits, and the chain can be as long as you like.",
    info: {
      "Pins": "5V, DIN, DOUT, GND",
      "Pixels": "8 on this strip (chains are usually 30–144 per metre)",
      "Data": "800 kHz single-wire, 24 bits per pixel",
      "Current": "Up to 60 mA per pixel at full white",
      "Timing": "Needs precise timing — the PIO or a dedicated library handles it"
    },
    datasheet: "https://cdn-shop.adafruit.com/datasheets/WS2812B.pdf",
    props: [],
    sim: { role: "neopixel", supply: supply("5V", "GND", 3.5) },
    educational: {
      what: "LEDs with a tiny driver inside each one. You send a colour stream down a single wire and every pixel takes the first 24 bits it sees, then passes the rest on.",
      works: "Each pixel latches its own colour and re-transmits the remainder, so the strip needs only one data pin no matter how long it is. The data rate is fixed at 800 kHz, which needs tight timing.",
      connect: "5 V and GND to a supply that can deliver the current, DIN to a digital pin (through a 330 Ω resistor), DOUT to the next strip. Add a large capacitor across the supply near the first pixel."
    },
    pins: [
      { id: "5V", x: 20, y: 70, label: "5V", type: "power" },
      { id: "DIN", x: 50, y: 70, label: "DIN", type: "signal" },
      { id: "DOUT", x: 140, y: 70, label: "DOUT", type: "signal" },
      { id: "GND", x: 170, y: 70, label: "GND", type: "gnd" }
    ],
    svg: function (c) {
      var px = (c.state && c.state.pixels) || [];
      var bright = (c.state && c.state.brightness != null) ? c.state.brightness : 1;
      var s = board("pv-np", 200, 76, "#0f2b1c", "#071a10");
      for (var i = 0; i < 8; i++) {
        var p = px[i] || [0, 0, 0];
        var col = "rgb(" + Math.round(p[0] * bright) + "," + Math.round(p[1] * bright) + "," + Math.round(p[2] * bright) + ")";
        var lit = (p[0] + p[1] + p[2]) * bright > 12;
        s += '<rect x="' + (18 + i * 21) + '" y="18" width="18" height="18" rx="3" fill="#1c1f24" stroke="#050709"/>' +
          (lit ? '<rect x="' + (16 + i * 21) + '" y="16" width="22" height="22" rx="5" fill="' + col + '" opacity=".3"/>' : "") +
          '<rect x="' + (21 + i * 21) + '" y="21" width="12" height="12" rx="2" fill="' + (lit ? col : "#2b3038") + '"/>';
      }
      s += t(100, 50, "WS2812B × 8", "pcb-mini", "middle", "#9fe0bd");
      s += header(20, 70, 30, ["5V", "DIN"], { labelDy: 0, names: false, r: 3.2 });
      s += header(140, 70, 30, ["DOUT", "GND"], { labelDy: 0, names: false, r: 3.2 });
      s += '<text class="cmp-lbl" x="50" y="84" text-anchor="middle">DIN</text>' +
        '<text class="cmp-lbl" x="140" y="84" text-anchor="middle">DOUT</text>' +
        '<text class="cmp-lbl" x="170" y="84" text-anchor="middle">GND</text>';
      return s;
    }
  });

  /* ============================================================
     DRIVERS
     ============================================================ */

  add({
    id: "shift-74hc595",
    name: "Shift Register (74HC595)",
    cat: "Drivers",
    displayName: "74HC595 8-bit Shift Register", manufacturer: "Nexperia", model: "74HC595",
    type: "Serial-in parallel-out shift register", subcategory: "Logic",
    aliases: ["74hc595", "shift register", "595", "serial to parallel"], tags: ["shift register", "expand pins", "latch", "spi"],
    w: 178, h: 122,
    desc: "Turns three Arduino pins into eight outputs. Chain them and you get 16, 24 or more outputs from the same three wires.",
    info: {
      "Pins": "DS (data), SHCP (clock), STCP (latch), OE, MR",
      "Outputs": "Q0–Q7, each able to source about 35 mA",
      "Supply": "2–6 V",
      "Cascade": "Q7S feeds the next chip's DS",
      "Key idea": "Data shifts in; the latch copies it to the outputs all at once"
    },
    datasheet: "https://assets.nexperia.com/documents/data-sheet/74HC_HCT595.pdf",
    props: [],
    sim: {
      role: "shift-register",
      latchPin: "STCP",
      supply: supply("VCC", "GND", 2),
      outputs: [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) {
        return {
          pin: "Q" + i,
          v: function (c) {
            var bits = (c.state && c.state.bits) || 0;
            /* Q0 is QA, the first bit shifted in — the MSB of the byte */
            return ((bits >> (7 - i)) & 1) ? 5 : 0;
          }
        };
      })
    },
    educational: {
      what: "A chip that takes bits in one at a time on a single data line and puts them out on eight separate pins.",
      works: "Each clock pulse shifts the whole register along by one and reads the new bit into the first position. The latch pin then copies the shift register to the outputs, so all eight change together without glitching.",
      connect: "DS, SHCP and STCP to three digital pins, VCC and GND to the supply, OE and MR to ground (or to pins if you want to blank and reset it). Chain Q7S to the next chip's DS."
    },
    pins: (function () {
      var p = [
        { id: "DS", x: 14, y: 116, label: "DS", type: "signal" },
        { id: "SHCP", x: 38, y: 116, label: "SHCP", type: "signal" },
        { id: "STCP", x: 62, y: 116, label: "STCP", type: "signal" },
        { id: "OE", x: 86, y: 116, label: "OE", type: "signal" },
        { id: "MR", x: 110, y: 116, label: "MR", type: "signal" },
        { id: "VCC", x: 134, y: 116, label: "VCC", type: "power" },
        { id: "GND", x: 158, y: 116, label: "GND", type: "gnd" }
      ];
      for (var i = 0; i < 8; i++) p.push({ id: "Q" + i, x: 20 + i * 18, y: 6, label: "Q" + i, type: "passive" });
      return p;
    })(),
    svg: function (c) {
      var bits = (c.state && c.state.bits) || 0;
      var powered = !(c.state && c.state.powered === false);
      var s = board("pv-595", 168, 122, "#1b4a7c", "#0b2c4d", false);
      s += icBody(48, 36, 74, 42, "74HC595", "8-BIT SHIFT", 16);
      s += t(85, 24, "SHIFT REGISTER", "pcb-mini", "middle", "#d6e9ff");
      for (var i = 0; i < 8; i++) {
        var lit = (bits >> (7 - i)) & 1;
        s += '<circle cx="' + (20 + i * 18) + '" cy="24" r="5" fill="' + (lit && powered ? "#40e58e" : "#1d3a2c") + '" stroke="#0b2418"/>';
      }
      s += smd(24, 92, 12, 6) + smd(130, 92, 12, 6) + smd(24, 104, 12, 6) + smd(130, 104, 12, 6);
      s += header(14, 116, 24, ["DS", "SHCP", "STCP", "OE", "MR", "VCC", "GND"], { labelDy: 16 });
      s += header(20, 6, 18, ["Q0", "Q1", "Q2", "Q3", "Q4", "Q5", "Q6", "Q7"], { labelDy: -8 });
      s += t(85, 34, "OUT 0x" + ("0" + (bits & 255).toString(16).toUpperCase()).slice(-2), "pcb-mini", "middle", "#9fe0bd");
      return s;
    }
  });

  add({
    id: "l293d",
    name: "L293D Motor Shield Chip",
    cat: "Drivers",
    displayName: "L293D Dual H-Bridge", manufacturer: "STMicroelectronics", model: "L293D",
    type: "Dual H-bridge motor driver", subcategory: "Motor Drivers",
    aliases: ["l293d", "l293", "h bridge", "motor driver"], tags: ["dc motor", "h-bridge", "dip", "driver"],
    w: 244, h: 132,
    desc: "The classic DIP motor driver. Two full H-bridges with built-in flyback diodes, handling about 600 mA per channel.",
    info: {
      "Motor supply": "VCC2, 4.5–36 V",
      "Logic supply": "VCC1, 5 V",
      "Current": "600 mA continuous per channel, 1.2 A peak",
      "Channels": "Two, each with an enable pin",
      "Built-in": "Flyback diodes, so no external ones needed",
      "Drop": "About 2.6 V lost across the bridge — more than a modern MOSFET driver"
    },
    datasheet: "https://www.ti.com/lit/ds/symlink/l293.pdf",
    props: [
      { key: "enaJumper", label: "Enable 1 held high", type: "bool", value: true },
      { key: "enbJumper", label: "Enable 2 held high", type: "bool", value: true }
    ],
    sim: {
      role: "motor-driver",
      driverPins: {
        vmot: "VCC2", logic: "VCC1", gnd: "GND",
        a: { in1: "IN1", in2: "IN2", en: "EN1", out1: "OUT1", out2: "OUT2" },
        b: { in1: "IN3", in2: "IN4", en: "EN2", out1: "OUT3", out2: "OUT4" },
        drop: 2.6, logicMin: 4.5, aJumper: "enaJumper", bJumper: "enbJumper"
      }
    },
    educational: {
      what: "An H-bridge on a chip: four switches per channel that can connect a motor to the supply either way round, or brake it.",
      works: "Two enable pins switch each bridge on, and two logic inputs per channel choose the direction. Internal diodes absorb the voltage spike the motor produces when it stops.",
      connect: "VCC1 to 5 V, VCC2 to the motor supply, both grounds to a common ground. Motor between OUT1 and OUT2, control pins to the Arduino. It drops more voltage than a MOSFET driver, so it suits small motors."
    },
    pins: (function () {
      var p = [
        { id: "EN1", x: 18, y: 126, label: "EN1", type: "signal" },
        { id: "IN1", x: 44, y: 126, label: "IN1", type: "signal" },
        { id: "IN2", x: 70, y: 126, label: "IN2", type: "signal" },
        { id: "VCC1", x: 96, y: 126, label: "VCC1", type: "power" },
        { id: "VCC2", x: 122, y: 126, label: "VCC2", type: "power" },
        { id: "IN3", x: 148, y: 126, label: "IN3", type: "signal" },
        { id: "IN4", x: 174, y: 126, label: "IN4", type: "signal" },
        { id: "EN2", x: 200, y: 126, label: "EN2", type: "signal" },
        { id: "GND", x: 226, y: 126, label: "GND", type: "gnd" },
        { id: "OUT1", x: 18, y: 6, label: "OUT1", type: "passive" },
        { id: "OUT2", x: 44, y: 6, label: "OUT2", type: "passive" },
        { id: "OUT3", x: 148, y: 6, label: "OUT3", type: "passive" },
        { id: "OUT4", x: 174, y: 6, label: "OUT4", type: "passive" }
      ];
      return p;
    })(),
    svg: function (c) {
      var st = c.state || {};
      var s = board("pv-l293", 244, 132, "#154b70", "#0a2f4a", false);
      s += icBody(60, 34, 116, 56, "L293D", "DUAL H-BRIDGE · 600 mA", 16);
      s += t(118, 26, "H-BRIDGE DRIVER", "pcb-mini", "middle", "#d6e9ff");
      s += t(52, 46, "A " + (st.channelA || "—"), "pcb-mini", "middle", "#9fe0bd");
      s += t(184, 46, "B " + (st.channelB || "—"), "pcb-mini", "middle", "#9fe0bd");
      s += t(118, 104, "1.2 A peak · flyback diodes built in", "pcb-mini", "middle", "#9dbdd6");
      s += smd(20, 90, 12, 6) + smd(204, 90, 12, 6);
      /* one uniform 26 px pitch across the control row so every pin
         name has room, and the whole row is labelled */
      s += header(18, 126, 26, ["EN1", "IN1", "IN2", "VCC1", "VCC2", "IN3", "IN4", "EN2", "GND"], { labelDy: 16 });
      s += header(18, 6, 26, ["OUT1", "OUT2"], { labelDy: -8 });
      s += header(148, 6, 26, ["OUT3", "OUT4"], { labelDy: -8 });
      return s;
    }
  });

  add({
    id: "tb6612",
    name: "Motor Driver (TB6612FNG)",
    cat: "Drivers",
    displayName: "TB6612FNG Dual Motor Driver", manufacturer: "Toshiba", model: "TB6612FNG",
    type: "Dual MOSFET H-bridge module", subcategory: "Motor Drivers",
    aliases: ["tb6612", "tb6612fng", "mosfet driver", "pololu driver"], tags: ["dc motor", "mosfet", "low drop", "h-bridge"],
    w: 224, h: 150,
    desc: "Modern MOSFET H-bridge: 1.2 A per channel with only about 0.5 V of loss, so motors get nearly the full battery voltage.",
    info: {
      "Motor supply": "VM, 2.5–13.5 V",
      "Logic supply": "VCC, 2.7–5.5 V",
      "Current": "1.2 A continuous per channel, 3.2 A peak",
      "Drop": "≈0.5 V — far better than an L293D",
      "Standby": "STBY must be pulled high or the bridges stay off"
    },
    datasheet: "https://toshiba.semicon-storage.com/info/TB6612FNG_datasheet_en_20141001.pdf",
    props: [{ key: "enaJumper", label: "PWMA tied high", type: "bool", value: true }, { key: "enbJumper", label: "PWMB tied high", type: "bool", value: true }],
    sim: {
      role: "motor-driver",
      driverPins: {
        vmot: "VM", logic: "VCC", gnd: "GND", standby: "STBY",
        a: { in1: "AIN1", in2: "AIN2", en: "PWMA", out1: "AO1", out2: "AO2" },
        b: { in1: "BIN1", in2: "BIN2", en: "PWMB", out1: "BO1", out2: "BO2" },
        drop: 0.5, logicMin: 2.7, aJumper: "enaJumper", bJumper: "enbJumper"
      }
    },
    educational: {
      what: "A small breakout that drives two motors efficiently. Because it uses MOSFETs it wastes far less energy as heat than an L293D.",
      works: "Each channel has a direction pin pair and a PWM pin. The PWM pin sets the speed, so you get smooth speed control as well as direction. STBY must be high for anything to happen.",
      connect: "VM to the battery, VCC to 5 V or 3.3 V, all grounds common. STBY to a pin or to VCC. Motor between AO1 and AO2. Keep the motor supply wires short and add a capacitor across VM."
    },
    pins: [
      { id: "AIN1", x: 18, y: 144, label: "AIN1", type: "signal" },
      { id: "AIN2", x: 40, y: 144, label: "AIN2", type: "signal" },
      { id: "PWMA", x: 62, y: 144, label: "PWMA", type: "signal" },
      { id: "BIN1", x: 122, y: 144, label: "BIN1", type: "signal" },
      { id: "BIN2", x: 144, y: 144, label: "BIN2", type: "signal" },
      { id: "PWMB", x: 166, y: 144, label: "PWMB", type: "signal" },
      { id: "AO1", x: 18, y: 6, label: "AO1", type: "passive" },
      { id: "AO2", x: 40, y: 6, label: "AO2", type: "passive" },
      { id: "BO1", x: 140, y: 6, label: "BO1", type: "passive" },
      { id: "BO2", x: 162, y: 6, label: "BO2", type: "passive" },
      { id: "VM", x: 90, y: 144, label: "VM", type: "power" },
      { id: "VCC", x: 108, y: 144, label: "VCC", type: "power" },
      { id: "STBY", x: 188, y: 144, label: "STBY", type: "signal" },
      { id: "GND", x: 214, y: 144, label: "GND", type: "gnd" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var s = board("pv-tb", 224, 150, "#1d5b86", "#0c3550", false);
      s += icBody(66, 40, 92, 48, "TB6612FNG", "MOSFET H-BRIDGE", 12);
      s += t(112, 32, "1.2 A PER CHANNEL · 0.5 V DROP", "pcb-mini", "middle", "#d6e9ff");
      s += t(46, 56, "A " + (st.channelA || "—"), "pcb-mini", "middle", "#9fe0bd");
      s += t(178, 56, "B " + (st.channelB || "—"), "pcb-mini", "middle", "#9fe0bd");
      s += smd(24, 96, 12, 6) + smd(188, 96, 12, 6) + smd(24, 108, 12, 6) + smd(188, 108, 12, 6);
      s += '<circle cx="112" cy="102" r="4" fill="' + (st.powered ? "#40e58e" : "#25402f") + '"/>';
      s += header(18, 144, 22, ["AIN1", "AIN2", "PWMA"], { labelDy: 0, names: false, r: 3.2 });
      s += header(122, 144, 22, ["BIN1", "BIN2", "PWMB"], { labelDy: 0, names: false, r: 3.2 });
      s += header(90, 144, 18, ["VM", "VCC"], { labelDy: 0, names: false, r: 3.2 });
      s += pad(188, 144, 3.2) + pad(214, 144, 3.2);
      s += header(18, 6, 22, ["AO1", "AO2"], { labelDy: -8 });
      s += header(140, 6, 22, ["BO1", "BO2"], { labelDy: -8 });
      s += t(188, 130, "STBY", "cmp-lbl", "middle") + t(214, 130, "GND", "cmp-lbl", "middle");
      return s;
    }
  });

  add({
    id: "pca9685",
    name: "Servo Driver (PCA9685)",
    cat: "Drivers",
    displayName: "PCA9685 16-Channel PWM Driver", manufacturer: "NXP", model: "PCA9685",
    type: "16-channel I²C PWM driver", subcategory: "Motor Drivers",
    aliases: ["pca9685", "servo driver", "16 channel pwm", "servo board"], tags: ["servo", "i2c", "pwm", "16 channels"],
    w: 268, h: 150,
    desc: "Drives up to 16 servos (or LEDs, or anything PWM-controlled) from just two Arduino pins over I²C.",
    info: {
      "Pins": "VCC (logic), GND, SDA, SCL, OE, V+ (servo power)",
      "Outputs": "16 channels, 12-bit resolution",
      "PWM frequency": "About 50 Hz for servos, up to 1.6 kHz",
      "Power": "Servos need their own 5–6 V supply on V+",
      "Address": "0x40 by default, six solder jumpers allow up to 62 boards"
    },
    datasheet: "https://www.nxp.com/docs/en/data-sheet/PCA9685.pdf",
    props: [],
    sim: {
      role: "servo-driver",
      supply: supply("VCC", "GND", 2.7)
    },
    educational: {
      what: "A chip that generates 16 independent PWM signals, so one board can control a whole robot arm without using up Arduino pins.",
      works: "It contains its own clock and 16 comparators. Your sketch sends channel and pulse-width values over I²C, and the chip holds those signals continuously without any CPU time.",
      connect: "VCC and GND to the Arduino's 5 V and ground, SDA to A4, SCL to A5. Servos connect to the 3-pin headers and need a separate 5–6 V supply on V+ — never power 16 servos from the Arduino's regulator."
    },
    pins: (function () {
      var p = [
        { id: "VCC", x: 30, y: 144, label: "VCC", type: "power" },
        { id: "GND", x: 52, y: 144, label: "GND", type: "gnd" },
        { id: "SDA", x: 74, y: 144, label: "SDA", type: "signal" },
        { id: "SCL", x: 96, y: 144, label: "SCL", type: "signal" },
        { id: "OE", x: 118, y: 144, label: "OE", type: "signal" }
      ];
      for (var i = 0; i < 16; i++) {
        var row = i < 8 ? 0 : 1;
        var col = i % 8;
        p.push({
          id: "CH" + i,
          x: 40 + col * 27,
          y: row === 0 ? 22 : 66,
          label: "CH" + i,
          type: "servo-out"
        });
      }
      return p;
    })(),
    svg: function (c) {
      var ch = (c.state && c.state.channels) || {};
      var s = board("pv-pca", 268, 150, "#1b3f6e", "#0c2447");
      s += icBody(104, 96, 60, 30, "PCA9685", "16-CH PWM", 0);
      s += t(134, 136, "I²C · 0x40", "pcb-mini", "middle", "#9fc4e8");
      for (var i = 0; i < 16; i++) {
        var row = i < 8 ? 0 : 1;
        var col = i % 8;
        var x = 40 + col * 27, y = row === 0 ? 22 : 66;
        var active = ch["CH" + i] != null;
        s += '<rect x="' + (x - 10) + '" y="' + (y - 12) + '" width="20" height="24" rx="2" fill="#101820" stroke="#050a0e"/>' +
          '<rect x="' + (x - 8) + '" y="' + (y - 10) + '" width="16" height="20" rx="1.5" fill="' + (active ? "#8a3f2a" : "#2b3038") + '"/>' +
          pad(x, y, 3) +
          t(x, y + 20, "CH" + i, "pcb-mini", "middle", "#8fb4d8");
      }
      s += smd(30, 96, 12, 6) + smd(30, 108, 12, 6) + smd(226, 96, 12, 6) + smd(226, 108, 12, 6);
      s += header(30, 144, 22, ["VCC", "GND", "SDA", "SCL", "OE"], { labelDy: 0, names: false, r: 3.2 });
      s += t(30, 158, "VCC", "cmp-lbl", "middle") + t(52, 158, "GND", "cmp-lbl", "middle") +
        t(74, 158, "SDA", "cmp-lbl", "middle") + t(96, 158, "SCL", "cmp-lbl", "middle") + t(118, 158, "OE", "cmp-lbl", "middle");
      s += t(134, 8, "16-CHANNEL SERVO DRIVER", "pcb-mini", "middle", "#cfe0f2");
      return s;
    }
  });

  /* ============================================================
     MOTORS
     ============================================================ */

  add({
    id: "gear-motor",
    name: "Geared DC Motor (TT)",
    cat: "Motors",
    displayName: "TT Gear Motor", model: "Yellow TT 1:48",
    type: "Geared DC motor", subcategory: "DC Motors",
    aliases: ["tt motor", "gear motor", "yellow motor", "robot wheel motor"], tags: ["motor", "gearbox", "wheel", "robot"],
    w: 130, h: 92,
    desc: "The small yellow gearbox motor every robot kit uses. Slow, strong and cheap, with a shaft that takes a push-fit wheel.",
    info: {
      "Voltage": "3–6 V (6 V nominal)",
      "Speed": "About 200 rpm at 6 V",
      "Stall current": "≈1.2 A — needs a driver, never a GPIO",
      "Torque": "≈0.8 kg·cm at 6 V",
      "Gear ratio": "1:48"
    },
    spec: { volts: 6, rpm: 200 },
    props: [],
    sim: { role: "motor" },
    educational: {
      what: "A DC motor with a plastic gearbox bolted on. The gears trade speed for torque, which is exactly what a wheel needs.",
      works: "The motor spins fast and weakly; the 1:48 gearbox reduces that speed by 48 times and multiplies the torque by roughly the same amount.",
      connect: "Two terminals with no polarity requirement — swap them to reverse the direction. Always through a driver board, and add a 100 nF capacitor across the terminals to cut electrical noise."
    },
    pins: [
      { id: "1", x: 118, y: 30, label: "M1", type: "passive" },
      { id: "2", x: 118, y: 58, label: "M2", type: "passive" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var on = !!st.on;
      return defs("pv-tt") +
        '<g filter="url(#pv-tt-sh)">' +
          '<path d="M8 20h58v52H8q-8 0-8-8V28q0-8 8-8Z" fill="#d8a319" stroke="#a2740c" stroke-width="1.4"/>' +
          '<path d="M14 26h44v40H14Z" fill="#e8b52a"/>' +
          '<path d="M18 30h36" stroke="#fff3c4" stroke-width="2" opacity=".5"/>' +
          /* gearbox boss + output shaft */
          '<circle cx="78" cy="46" r="22" fill="#c9961a" stroke="#96700e"/>' +
          '<circle cx="78" cy="46" r="15" fill="#b8860f"/>' +
          '<rect x="72" y="30" width="12" height="32" rx="2" fill="url(#pv-tt-metal)" stroke="#6d757f"/>' +
          '<path d="M75 33v26" stroke="#fff" stroke-width="1.4" opacity=".45"/>' +
          /* rear cap + terminals */
          '<rect x="-10" y="30" width="18" height="32" rx="3" fill="#3a4048" stroke="#1c2026"/>' +
          '<line x1="0" y1="38" x2="10" y2="38" stroke="#d64848" stroke-width="3"/>' +
          '<line x1="0" y1="54" x2="10" y2="54" stroke="#343941" stroke-width="3"/>' +
        '</g>' +
        '<line x1="108" y1="30" x2="118" y2="30" stroke="#d64848" stroke-width="3"/>' +
        '<line x1="108" y1="58" x2="118" y2="58" stroke="#343941" stroke-width="3"/>' +
        t(65, 88, on ? ("RUNNING " + (st.rpm || 0) + " rpm · " + (st.dir < 0 ? "CCW" : "CW")) : "STOPPED", "cmp-mini", "middle") +
        '<text class="cmp-lbl" x="118" y="24" text-anchor="middle" fill="#d85b5b">M1</text>' +
        '<text class="cmp-lbl" x="118" y="70" text-anchor="middle">M2</text>';
    }
  });

  add({
    id: "solenoid",
    name: "Solenoid",
    cat: "Motors",
    displayName: "12 V Push Solenoid", model: "JF-0530B",
    type: "Linear solenoid actuator", subcategory: "Actuators",
    aliases: ["solenoid", "linear actuator", "push pull", "lock"], tags: ["actuator", "linear", "coil", "flyback"],
    w: 118, h: 78,
    desc: "Coil that pushes a metal plunger when energised. Fast, strong and short-throw — used for locks, valves and sorting gates.",
    info: {
      "Voltage": "12 V nominal (works weakly at 5 V)",
      "Current": "≈0.6 A when energised",
      "Throw": "About 5 mm",
      "Critical": "Needs a flyback diode across the coil",
      "Driver": "Always through a transistor or MOSFET relay"
    },
    spec: { volts: 12, needsFlyback: true },
    props: [],
    sim: {
      role: "coil",
      edgeKind: "solenoid",
      terminals: ["1", "2"],
      resistance: function () { return 20; }
    },
    educational: {
      what: "A coil that pulls a steel plunger in when current flows. Unlike a motor it moves in a straight line and only to one position.",
      works: "Current in the coil creates a magnetic field that yanks the plunger in against a spring. When the current stops, the spring pushes it back out.",
      connect: "Drive it with a MOSFET and a flyback diode across the coil — when the current is cut the coil generates a large reverse voltage that would otherwise destroy the transistor. Never connect it to a GPIO."
    },
    pins: [
      { id: "1", x: 10, y: 72, label: "+", type: "passive" },
      { id: "2", x: 34, y: 72, label: "−", type: "passive" }
    ],
    svg: function (c) {
      var on = !!(c.state && c.state.on);
      var coils = "";
      for (var i = 0; i < 5; i++) coils += '<rect x="' + (36 + i * 10) + '" y="18" width="6" height="36" rx="3" fill="#b8702c" opacity=".85"/>';
      return defs("pv-sol") +
        '<path d="M10 60v12M34 60v12" stroke="url(#pv-sol-metal)" stroke-width="2.6"/>' +
        '<g filter="url(#pv-sol-sh)">' +
          '<rect x="30" y="14" width="64" height="44" rx="4" fill="#2b3038" stroke="#12151a"/>' + coils +
          '<rect x="94" y="26" width="20" height="20" rx="2" fill="#4a525c" stroke="#232830"/>' +
          '<rect x="' + (on ? 112 : 104) + '" y="32" width="12" height="8" rx="2" fill="url(#pv-sol-metal)" stroke="#6d757f"/>' +
          '<path d="M34 20h56" stroke="#fff" stroke-width="1.4" opacity=".14"/>' +
        '</g>' +
        (on ? '<circle cx="62" cy="36" r="34" fill="#2fd2f2" opacity=".1"/>' : "") +
        t(62, -4, on ? "ENERGISED · PLUNGER IN" : "RELEASED", "cmp-mini", "middle") +
        '<text class="cmp-lbl" x="10" y="86" text-anchor="middle">+</text>' +
        '<text class="cmp-lbl" x="34" y="86" text-anchor="middle">−</text>';
    }
  });

  add({
    id: "vibration-motor",
    name: "Vibration Motor",
    cat: "Motors",
    displayName: "Coin Vibration Motor", model: "1027 flat motor",
    type: "Eccentric mass DC motor", subcategory: "Actuators",
    aliases: ["vibration motor", "haptic motor", "coin motor", "buzzer motor"], tags: ["haptic", "feedback", "motor", "wearable"],
    w: 96, h: 84,
    desc: "Flat coin motor with an off-centre weight. Spins a tiny mass to produce a buzz you can feel — haptic feedback without a speaker.",
    info: {
      "Voltage": "2.5–4 V (runs happily at 3.3 V)",
      "Current": "≈70 mA",
      "Speed": "About 11000 rpm",
      "Polarity": "Swap the leads to reverse rotation (it still vibrates)",
      "Driver": "A transistor is recommended above 20 mA"
    },
    spec: { volts: 3.5, rpm: 11000 },
    props: [],
    sim: { role: "motor" },
    educational: {
      what: "A pancake motor with a weight glued off-centre to its shaft. Because the mass is unbalanced, spinning it shakes the whole assembly.",
      works: "The off-centre weight produces a rotating force, which the case feels as vibration. The faster it spins, the stronger the buzz.",
      connect: "Through a transistor if you want full strength — an Arduino pin can just about drive it but it exceeds the pin's comfortable rating. Add a diode across it if you switch it often."
    },
    pins: [
      { id: "1", x: 22, y: 78, label: "+", type: "passive" },
      { id: "2", x: 44, y: 78, label: "−", type: "passive" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var on = !!st.on;
      return defs("pv-vm") +
        '<path d="M22 62v16M44 62v16" stroke="url(#pv-vm-metal)" stroke-width="2.4"/>' +
        '<g filter="url(#pv-vm-sh)">' +
          '<circle cx="48" cy="38" r="26" fill="url(#pv-vm-metal)" stroke="#69727c" stroke-width="1.5"/>' +
          '<circle cx="48" cy="38" r="19" fill="#b9c0c8" stroke="#8b939d"/>' +
          '<circle cx="48" cy="38" r="6" fill="#7c858f"/>' +
          '<g class="pv-vm-weight">' +
            (on ? '<animateTransform attributeName="transform" type="rotate" from="0 48 38" to="360 48 38" dur="' + (st.rpmDur || .3) + 's" repeatCount="indefinite"/>' : "") +
            '<path d="M48 38a14 14 0 0 1 12 7l-7 4a6 6 0 0 0-5-3Z" fill="#4a525c" stroke="#262c33"/>' +
          '</g>' +
        '</g>' +
        t(48, -4, on ? "VIBRATING" : "IDLE", "cmp-mini", "middle") +
        '<text class="cmp-lbl" x="22" y="82" text-anchor="middle">+</text>' +
        '<text class="cmp-lbl" x="44" y="82" text-anchor="middle">−</text>';
    }
  });

  /* ============================================================
     POWER
     ============================================================ */

  add({
    id: "regulator-7805",
    name: "Regulator (7805)",
    cat: "Power",
    displayName: "L7805 5 V Regulator", manufacturer: "STMicroelectronics", model: "L7805CV",
    type: "Linear voltage regulator", subcategory: "Power supplies",
    aliases: ["7805", "lm7805", "5v regulator", "voltage regulator"], tags: ["regulator", "linear", "5v", "power"],
    w: 108, h: 96,
    desc: "Takes any input between about 7 V and 35 V and holds a steady 5 V out. Simple and quiet, but it burns the difference as heat.",
    info: {
      "Input": "7–35 V (needs ~2 V of headroom)",
      "Output": "5 V, up to 1 A with a heatsink",
      "Dropout": "About 2 V — below that the output follows the input",
      "Heat": "Dumps (Vin − 5 V) × current as heat",
      "Pins": "1 = input, 2 = ground, 3 = output (flat face forward)"
    },
    datasheet: "https://www.st.com/resource/en/datasheet/l78.pdf",
    props: [{ key: "vout", label: "Output voltage", type: "select", unit: "V", options: ["5"], value: "5" }],
    sim: {
      role: "regulator",
      supply: supply("IN", "GND", 5.5),
      outputs: [{
        pin: "OUT",
        v: function (c, sim) {
          var vin = sim.voltageAt(sim.circuit.node(c.id, "IN"));
          var want = +((c.props && c.props.vout) || 5);
          if (vin === null) return 0;
          /* a linear regulator cannot exceed its input minus dropout */
          return Math.max(0, Math.min(want, vin - 1.5));
        }
      }]
    },
    educational: {
      what: "A three-terminal chip that holds a constant output voltage no matter how the input or the load changes.",
      works: "It compares the output against an internal reference and adjusts a pass transistor to correct any difference. The unused voltage becomes heat, which is why it needs a heatsink at higher currents.",
      connect: "Input to your battery or adapter, ground to common ground, output to the 5 V rail. Put a 0.33 µF capacitor on the input and a 0.1 µF on the output to keep it stable."
    },
    pins: [
      { id: "IN", x: 24, y: 90, label: "IN", type: "power" },
      { id: "GND", x: 54, y: 90, label: "GND", type: "gnd" },
      { id: "OUT", x: 84, y: 90, label: "OUT", type: "power" }
    ],
    svg: function (c) {
      var vin = (c.state && c.state.vin) != null ? c.state.vin : null;
      var drop = c.state && c.state.dropout;
      return board("pv-7805", 108, 96, "#1a3d2c", "#0b2418") +
        '<g filter="url(#pv-7805-sh)">' +
          '<path d="M30 20h48v42H30Z" fill="url(#pv-7805-black)" stroke="#05070a" stroke-width="1.2"/>' +
          '<rect x="24" y="12" width="60" height="10" rx="2" fill="url(#pv-7805-metal)" stroke="#6d757f"/>' +
          '<path d="M36 26h36" stroke="#8d959f" stroke-width="1" opacity=".5"/>' +
          t(54, 42, "L7805", "pcb-mini", "middle", "#dbe2ea") +
          t(54, 54, "CV", "pcb-mini", "middle", "#98a2ae") +
        '</g>' +
        '<circle cx="88" cy="26" r="4" fill="' + (drop ? "#ffc94d" : "#40e58e") + '"/>' +
        smd(20, 70, 12, 5) + smd(76, 70, 12, 5) +
        t(54, 70, vin !== null ? ("IN " + vin.toFixed(1) + " V" + (drop ? " · DROPOUT" : "")) : "LINEAR REGULATOR", "pcb-mini", "middle", drop ? "#ffd98a" : "#cfe8d8") +
        header(24, 90, 30, ["IN", "GND", "OUT"], { labelDy: 15 });
    }
  });

  add({
    id: "boost-converter",
    name: "Boost Converter",
    cat: "Power",
    displayName: "MT3608 Step-Up Module", manufacturer: "Aerosemi", model: "MT3608",
    type: "Step-up (boost) DC-DC converter", subcategory: "Power supplies",
    aliases: ["boost converter", "step up", "mt3608", "dc dc"], tags: ["boost", "switching", "efficient", "adjustable"],
    w: 122, h: 90,
    desc: "Raises a low voltage to a higher one. Feed it 3.7 V from a LiPo and get 9 V or 12 V for a motor, at over 90 % efficiency.",
    info: {
      "Input": "2–24 V",
      "Output": "Adjustable up to 28 V (set by the trimmer)",
      "Current": "Up to 2 A input, about 1 A output at 12 V from 5 V",
      "Efficiency": "≈93 %",
      "Warning": "Set the output with a multimeter before connecting your load"
    },
    props: [{ key: "vout", label: "Output setting", type: "select", unit: "V", options: ["5", "9", "12", "24"], value: "9" }],
    sim: {
      role: "boost",
      supply: supply("VIN", "GND", 2),
      outputs: [{
        pin: "VOUT",
        v: function (c, sim) {
          var vin = sim.voltageAt(sim.circuit.node(c.id, "VIN"));
          if (vin === null) return 0;
          var want = +((c.props && c.props.vout) || 9);
          /* a boost converter cannot go below its input (minus a diode drop) */
          return Math.max(0, Math.max(vin - 0.4, want));
        }
      }]
    },
    educational: {
      what: "A switching converter that turns a low voltage into a higher one — something a linear regulator can never do.",
      works: "It rapidly switches an inductor to ground, storing energy in the magnetic field, then releases it into the output capacitor at a higher voltage. Because it switches rather than burns off excess, it stays cool.",
      connect: "VIN to the battery, GND common with everything else, VOUT to your load. Adjust the trimmer with a multimeter on the output before wiring anything up."
    },
    pins: [
      { id: "VIN", x: 24, y: 84, label: "VIN", type: "power" },
      { id: "GND", x: 52, y: 84, label: "GND", type: "gnd" },
      { id: "VOUT", x: 80, y: 84, label: "VOUT", type: "power" }
    ],
    svg: function (c) {
      var want = (c.props && c.props.vout) || "9";
      return board("pv-boost", 122, 90, "#1c3b66", "#0d2340") +
        '<g filter="url(#pv-boost-sh)">' +
          /* inductor */
          '<path d="M20 46a6 10 0 0 1 12 0 6 10 0 0 1 12 0 6 10 0 0 1 12 0 6 10 0 0 1 12 0" fill="none" stroke="#b8702c" stroke-width="3"/>' +
          icBody(84, 26, 30, 24, "MT3608", null, 0) +
          '<rect x="20" y="20" width="20" height="20" rx="3" fill="#2465a8" stroke="#123d6a"/>' +
          '<circle cx="30" cy="30" r="6" fill="#d7dbe1" stroke="#777e87"/><path d="M25 30h10" stroke="#4f5761" stroke-width="1.4"/>' +
        '</g>' +
        '<circle cx="30" cy="52" r="14" fill="#2b3038" stroke="#12151a"/>' +
        '<circle cx="30" cy="52" r="14" fill="none" stroke="#c9922f" stroke-width="2.4"/>' +
        smd(84, 56, 14, 6) + smd(104, 30, 12, 6) +
        t(61, 70, "BOOST · OUT " + want + " V", "pcb-mini", "middle", "#cfe0f2") +
        header(24, 84, 28, ["VIN", "GND", "VOUT"], { labelDy: 15 });
    }
  });

  add({
    id: "solar-panel",
    name: "Solar Panel",
    cat: "Power",
    displayName: "6 V Solar Panel", model: "6 V 1 W polycrystalline",
    type: "Photovoltaic source", subcategory: "Power supplies",
    aliases: ["solar panel", "solar cell", "photovoltaic", "pv panel"], tags: ["solar", "energy harvesting", "renewable", "outdoor"],
    w: 150, h: 106,
    desc: "Six-volt photovoltaic panel. Its output collapses under load, so it charges a battery rather than driving a motor directly.",
    info: {
      "Open circuit": "≈7.2 V in full sun",
      "Rated": "6 V at 1 W (≈170 mA)",
      "Output": "Falls sharply as current rises",
      "Use": "Charging a battery through a charge controller",
      "Note": "Never connect a panel straight to a LiPo — use a charger module"
    },
    props: [{ key: "irradiance", label: "Sunlight", type: "range", value: 70, unit: "%", min: 0, max: 100, step: 1 }],
    sim: {
      role: "solar",
      source: {
        pin: "V+",
        v: function (c) {
          var ir = Math.max(0, Math.min(100, +(c.props && c.props.irradiance) || 0)) / 100;
          /* open-circuit voltage falls off quickly in shade */
          return 7.2 * (0.35 + 0.65 * ir) * (ir > 0 ? 1 : 0);
        }
      },
      ground: "V-"
    },
    educational: {
      what: "Silicon cells that convert light directly into electricity. The more light lands on them, the more current they can supply.",
      works: "Photons knock electrons loose inside the silicon junction and the built-in field pushes them one way, producing a voltage. Current scales with light; voltage barely changes.",
      connect: "V+ and V− into a charge controller or a boost module, never directly to a battery. If you want to measure it, put a load resistor across it — an unloaded panel always reads its open-circuit voltage."
    },
    pins: [
      { id: "V+", x: 30, y: 100, label: "V+", type: "power" },
      { id: "V-", x: 120, y: 100, label: "V−", type: "gnd" }
    ],
    svg: function (c) {
      var ir = Math.max(0, Math.min(100, +(c.props && c.props.irradiance) || 0));
      var cells = "";
      for (var r = 0; r < 3; r++) for (var col = 0; col < 4; col++) {
        cells += '<rect x="' + (14 + col * 31) + '" y="' + (14 + r * 25) + '" width="28" height="22" rx="1.5" fill="#12325e" stroke="#2b4f80"/>' +
          '<path d="M' + (17 + col * 31) + ' ' + (17 + r * 25) + 'h22" stroke="#4a6f9f" stroke-width="1" opacity=".6"/>';
      }
      return defs("pv-solar") +
        '<g filter="url(#pv-solar-sh)">' +
          '<rect x="6" y="6" width="138" height="90" rx="4" fill="#0d2444" stroke="#6d757f" stroke-width="2"/>' +
          cells +
          '<rect x="6" y="6" width="138" height="90" rx="4" fill="#ffd60a" opacity="' + (ir / 420) + '"/>' +
          '<path d="M8 8h134" stroke="#fff" stroke-width="2" opacity=".28"/>' +
        '</g>' +
        t(75, -3, "6 V · 1 W · " + ir + "% SUN", "cmp-mini", "middle") +
        '<path d="M30 96v6M120 96v6" stroke="url(#pv-solar-metal)" stroke-width="2.6"/>' +
        '<text class="cmp-lbl" x="30" y="114" text-anchor="middle" fill="#d85b5b">V+</text>' +
        '<text class="cmp-lbl" x="120" y="114" text-anchor="middle">V−</text>';
    }
  });

  add({
    id: "lipo-battery",
    name: "LiPo Battery",
    cat: "Power",
    displayName: "1S LiPo Cell", model: "3.7 V 1000 mAh",
    type: "Lithium polymer cell", subcategory: "Batteries",
    aliases: ["lipo", "lithium", "3.7v battery", "single cell"], tags: ["battery", "lithium", "rechargeable", "lightweight"],
    w: 116, h: 88,
    desc: "Single lithium-polymer cell: 3.7 V nominal, 4.2 V full, and enough current for a small robot. Needs proper charging and protection.",
    info: {
      "Nominal": "3.7 V",
      "Full / empty": "4.2 V / 3.0 V — never discharge below 3 V",
      "Capacity": "1000 mAh",
      "Discharge": "Several amps, limited by the connector",
      "Safety": "Never short it, puncture it, or charge it without a LiPo charger"
    },
    props: [{ key: "volts", label: "Terminal voltage", type: "select", unit: "V", options: ["3.0", "3.7", "4.2"], value: "3.7" }],
    sim: {
      role: "lipo",
      source: { pin: "+", v: function (c) { return +(c.props && c.props.volts) || 3.7; } },
      ground: "-"
    },
    educational: {
      what: "A rechargeable cell with very high energy density. It holds 3.7 V for most of its discharge and delivers a lot of current for its size.",
      works: "Lithium ions move between the electrodes as it charges and discharges. The chemistry has no memory effect but is damaged by over-discharge and is a fire risk if punctured or shorted.",
      connect: "Red to your circuit's positive rail, black to common ground. Add a fuse and never leave it charging unattended. Most boards need a boost or buck converter to use it properly."
    },
    pins: [
      { id: "+", x: 28, y: 82, label: "+", type: "power" },
      { id: "-", x: 76, y: 82, label: "−", type: "gnd" }
    ],
    svg: function (c) {
      var v = (c.props && c.props.volts) || "3.7";
      var pct = v === "4.2" ? 100 : v === "3.7" ? 55 : 12;
      return defs("pv-lipo") +
        '<g filter="url(#pv-lipo-sh)">' +
          '<rect x="6" y="6" width="104" height="66" rx="5" fill="#1d2229" stroke="#0a0d11" stroke-width="1.5"/>' +
          '<rect x="10" y="10" width="96" height="58" rx="4" fill="#2a3038"/>' +
          '<rect x="14" y="14" width="88" height="30" rx="3" fill="#1a5fb4"/>' +
          t(58, 34, v + " V", "pcb-name", "middle", "#fff") +
          '<rect x="14" y="48" width="88" height="16" rx="3" fill="#111519"/>' +
          '<rect x="16" y="50" width="' + (84 * pct / 100) + '" height="12" rx="2" fill="#40e58e"/>' +
          '<path d="M18 18h80" stroke="#7fb6f0" stroke-width="1.6" opacity=".5"/>' +
        '</g>' +
        '<path d="M28 72v8M76 72v8" stroke="url(#pv-lipo-metal)" stroke-width="3"/>' +
        t(58, 82, "LiPo " + pct + "% · 1000 mAh", "pcb-mini", "middle", "#c9d0d8") +
        '<text class="cmp-lbl" x="28" y="96" text-anchor="middle" fill="#df5b5b">+</text>' +
        '<text class="cmp-lbl" x="76" y="96" text-anchor="middle">−</text>';
    }
  });

  add({
    id: "breadboard-psu",
    name: "Breadboard Power Supply",
    cat: "Power",
    displayName: "MB102 Breadboard Power Module", model: "MB102",
    type: "Dual-rail breadboard supply", subcategory: "Power supplies",
    aliases: ["mb102", "breadboard power", "power module", "breadboard supply"], tags: ["power", "breadboard", "3.3v", "5v"],
    w: 156, h: 82,
    desc: "Clips onto a breadboard's power rails and provides a regulated 3.3 V or 5 V rail from a barrel jack or USB.",
    info: {
      "Input": "6.5–12 V DC barrel jack, or 5 V USB",
      "Outputs": "Two independent rails, each switchable to 3.3 V or 5 V",
      "Current": "About 700 mA total",
      "Note": "It cannot supply motor current — use a separate motor supply"
    },
    props: [
      { key: "volts", label: "5V rail", type: "select", unit: "V", options: ["3.3", "5"], value: "5" },
      { key: "volts2", label: "3V3 rail", type: "select", unit: "V", options: ["3.3", "5"], value: "5" }
    ],
    sim: {
      role: "breadboard-psu",
      sources: [
        { pin: "5V", v: function (c) { return +(c.props && c.props.volts) === 3.3 ? 3.3 : 5; } },
        {
          pin: "3V3",
          v: function (c) {
            /* Older circuits only have `volts` — use it for both rails
               so they keep working. New circuits set each rail separately. */
            var v2 = c.props && c.props.volts2;
            if (v2 == null) v2 = c.props && c.props.volts;
            return +v2 === 3.3 ? 3.3 : 5;
          }
        }
      ],
      ground: "GND"
    },
    educational: {
      what: "A small board that plugs onto the breadboard rails and gives you a proper regulated supply instead of stealing it from the Arduino.",
      works: "A barrel jack or USB feeds a regulator; two switches choose 3.3 V or 5 V for the top and bottom rails independently.",
      connect: "Push it onto the breadboard so its pins land on the rail rows, then feed it from a 9 V adapter. Keep the jumpers in the right position or the rails stay disconnected."
    },
    pins: [
      { id: "5V", x: 30, y: 76, label: "5V", type: "power" },
      { id: "GND", x: 66, y: 76, label: "GND", type: "gnd" },
      { id: "3V3", x: 126, y: 76, label: "3V3", type: "power" }
    ],
    svg: function (c) {
      var v = (c.props && c.props.volts) || "5";
      var v2 = (c.props && c.props.volts2 != null) ? c.props.volts2 : v;
      var title = v === v2 ? ("MB102 · " + v + " V RAIL") : ("MB102 · " + v + " V / " + v2 + " V");
      return board("pv-mb", 156, 82, "#153f2c", "#082418", false) +
        '<g filter="url(#pv-mb-sh)">' +
          '<rect x="60" y="10" width="40" height="30" rx="3" fill="#1b1f26" stroke="#05070a"/>' +
          '<circle cx="80" cy="25" r="8" fill="#07090b" stroke="#3e454e"/><circle cx="80" cy="25" r="3" fill="#9098a3"/>' +
          icBody(14, 14, 30, 20, "AMS1117", null, 0) +
          icBody(112, 14, 30, 20, "AMS1117", null, 0) +
          '<rect x="52" y="46" width="20" height="12" rx="2" fill="#3a4048"/><path d="M56 52h12" stroke="#c9ced5" stroke-width="2"/>' +
          '<rect x="84" y="46" width="20" height="12" rx="2" fill="#3a4048"/><path d="M88 52h12" stroke="#c9ced5" stroke-width="2"/>' +
          '<circle cx="140" cy="26" r="4" fill="#40e58e"/>' +
        '</g>' +
        t(78, 40, title, "pcb-mini", "middle", "#cfe8d8") +
        '<path d="M30 66v10M66 66v10M126 66v10" stroke="url(#pv-mb-metal)" stroke-width="3"/>' +
        header(30, 76, 36, ["5V", "GND"], { labelDy: 0, names: false, r: 3.2 }) +
        pad(126, 76, 3.2) +
        '<text class="cmp-lbl" x="30" y="90" text-anchor="middle">5V</text>' +
        '<text class="cmp-lbl" x="66" y="90" text-anchor="middle">GND</text>' +
        '<text class="cmp-lbl" x="126" y="90" text-anchor="middle">3V3</text>';
    }
  });

})();
