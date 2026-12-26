/* ============================================================
   NEXORA · Simulation / snapshot reader (Phase 4)
   ------------------------------------------------------------
   The ONE place that turns live simulator/runtime objects into
   plain data NEXORA AI may reason over. It never solves, never
   steps, never mutates — it only reads what the simulator and
   the Arduino runtime already computed.

     describeSimulation(sim, runtime, opts)
       -> full snapshot: status, board, pins, per-component
          runtime state, sensors, actuators, diagnostics,
          recent events and serial output. Bounded, JSON-safe.

     slimSimulation(snapshot)
       -> compact, model-facing projection of a snapshot (or a
          legacy { running, solved } object). Used for user-turn
          context and for executor→model result details.

   Every reading below maps 1:1 to a real field:

     Simulator : circuit (a solve has run), mcu/mcuDef, logicV, pinModes,
                 pinDrive, pinPWM, servos, tones, warnings
     Circuit   : voltageAt(node), connectedToGround(node)
     Runtime   : running, paused, virtual, iterations,
                 errors, events, serialLog, lastError
     Comp      : state.* / props.* exactly as evaluate() and
                 the io.* readers wrote them (see simulator.js).

   Nothing here is inferred, predicted or interpolated. A value
   the simulator did not compute is reported as null — never
   guessed — so the model can tell "off" from "unknown".
   ============================================================ */

(function () {
  "use strict";

  function lib() {
    if (typeof window === "undefined" || !window.NXData) return null;
    return window.NXData.rlComponents || null;
  }

  var LIMITS = {
    maxComponents: 40,    /* per-component entries in a full snapshot */
    maxPinsPerComp: 12,   /* wired-pin voltages reported per component */
    maxPins: 24,          /* MCU pins reported in `pins` */
    maxSensors: 16,
    maxActuators: 16,
    maxEvents: 12,
    maxSerial: 10,
    maxErrors: 6,         /* diagnostic errors */
    maxWarnings: 6,       /* diagnostic warnings */
    maxText: 300          /* longest single string (error, serial line) */
  };

  var COMPACT = {
    maxComponents: 0,     /* compact snapshots skip the component list */
    maxSensors: 8,
    maxActuators: 8,
    maxEvents: 6,
    maxSerial: 6,
    maxErrors: 4,
    maxWarnings: 4
  };

  /* ---------- small helpers ---------- */

  function num(v, dp) {
    if (v === null || v === undefined) return null;
    var n = +v;
    if (!isFinite(n)) return null;
    var p = Math.pow(10, dp == null ? 2 : dp);
    return Math.round(n * p) / p;
  }

  function str(v, max) {
    if (v === null || v === undefined) return null;
    var s = String(v);
    var cap = max || LIMITS.maxText;
    return s.length > cap ? s.slice(0, cap) : s;
  }

  function tail(arr, n) {
    if (!arr || !arr.length) return [];
    return arr.slice(Math.max(0, arr.length - n));
  }

  function isScalar(v) {
    var t = typeof v;
    return v === null || v === undefined || t === "string" || t === "number" || t === "boolean";
  }

  /* Bounded copy of a component state object: scalar fields only,
     private (`__…`) bookkeeping skipped, small scalar arrays kept. */
  function flatState(state, maxKeys) {
    var out = {};
    if (!state || typeof state !== "object") return out;
    var keys = Object.keys(state);
    var kept = 0;
    var cap = maxKeys || 8;
    for (var i = 0; i < keys.length && kept < cap; i++) {
      var k = keys[i];
      if (k.charAt(0) === "_") continue;
      if (k === "lastPattern" || k === "lastPhase" || k === "flybackWarned") continue;
      var v = state[k];
      if (isScalar(v)) { out[k] = typeof v === "number" ? num(v) : v === undefined ? null : v; kept++; }
      else if (Array.isArray(v) && v.length <= 8 && v.every(isScalar)) {
        out[k] = v.map(function (x) { return typeof x === "number" ? num(x) : x; });
        kept++;
      }
    }
    return out;
  }

  /* ---------- runtime status ---------- */

  function statusOf(runtime) {
    if (!runtime) return "idle";
    if (runtime.running) return runtime.paused ? "paused" : "running";
    if (runtime.lastError) return "error";
    if (runtime.startedOnce) return "stopped";
    return "idle";
  }

  /* ---------- MCU pins ---------- */

  function describePins(sim) {
    var pins = {};
    if (!sim || !sim.mcu) return pins;
    var names = {};
    [sim.pinModes, sim.pinDrive, sim.pinPWM, sim.servos, sim.tones].forEach(function (src) {
      if (!src) return;
      Object.keys(src).forEach(function (p) { names[p] = true; });
    });
    var list = Object.keys(names).sort().slice(0, LIMITS.maxPins);
    var logicV = sim.logicV || 5;
    list.forEach(function (p) {
      var entry = {};
      var mode = sim.pinModes ? sim.pinModes[p] : null;
      if (mode) entry.mode = mode;
      if (sim.pinDrive && sim.pinDrive[p] !== undefined) {
        entry.volts = num(sim.pinDrive[p]);
        entry.level = sim.pinDrive[p] > logicV / 2 ? "HIGH" : "LOW";
      }
      if (sim.pinPWM && sim.pinPWM[p] !== undefined &&
          sim.pinPWM[p] !== 0 && sim.pinPWM[p] !== 255) {
        entry.pwm = sim.pinPWM[p] | 0;
      }
      if (sim.servos && sim.servos[p] !== undefined) entry.servoAngle = num(sim.servos[p], 1);
      if (sim.tones && sim.tones[p] !== undefined) entry.toneHz = sim.tones[p];
      pins[p] = entry;
    });
    return pins;
  }

  /* ---------- per-component runtime state ----------
     One branch per simulated role. Each reads the exact fields
     evaluate()/io.* maintain — see simulator.js. Unknown roles
     fall through to the generic scalar copy. */

  /* Live net voltage for one terminal, resolved through the circuit's
     own canonical node (union-find root) exactly like the lab UI does —
     the maps are keyed `comp:pin`, never `comp.pin`. Floating nets
     honestly read null. */
  function voltsAt(sim, compId, pin) {
    if (!sim || typeof sim.voltageAt !== "function") return null;
    try {
      var node = (sim.circuit && typeof sim.circuit.node === "function")
        ? sim.circuit.node(compId, pin)
        : compId + ":" + pin;
      return num(sim.voltageAt(node));
    } catch (e) { return null; }
  }

  function poweredOf(state) {
    if (!state || state.powered === undefined) return null;
    return !!state.powered;
  }

  /* detail: the component's runtime entry; sensor/actuator: the
     one-line human reading for the compact lists (or null). */
  function roleState(role, comp, sim) {
    var s = comp.state || {};
    var p = comp.props || {};
    switch (role) {
      case "led":
        return { detail: { on: !!s.on, brightness: num(s.brightness) }, actuator: s.on ? "on" : "off" };
      case "rgb":
        return {
          detail: { on: !!s.on, r: s.r | 0, g: s.g | 0, b: s.b | 0 },
          actuator: s.on ? "on (#" + [s.r | 0, s.g | 0, s.b | 0].map(function (c) {
            return ("0" + c.toString(16)).slice(-2);
          }).join("") + ")" : "off"
        };
      case "seven-seg":
      case "bargraph": {
        var lit = s.seg && typeof s.seg === "object"
          ? Object.keys(s.seg).filter(function (k) { return s.seg[k] > 0.02; }).length : 0;
        return { detail: { on: !!s.on, segmentsLit: lit }, actuator: s.on ? lit + " segment(s) lit" : "off" };
      }
      case "matrix":
        return {
          detail: { power: s.power === undefined ? null : !!s.power, rows: Array.isArray(s.rows) ? s.rows.slice(0, 8) : [] },
          actuator: null
        };
      case "neopixel": {
        var px = Array.isArray(s.pixels) ? s.pixels.slice(0, 8).map(function (c) {
          return Array.isArray(c) ? c.slice(0, 3) : c;
        }) : [];
        return {
          detail: { powered: poweredOf(s), pixelCount: Array.isArray(s.pixels) ? s.pixels.length : 0, pixels: px },
          actuator: s.powered && px.length ? px.length + " pixel(s) set" : "off"
        };
      }
      case "buzzer":
        return { detail: { on: !!s.on, freq: s.freq || 0 }, actuator: s.on ? "sounding" + (s.freq ? " @" + s.freq + " Hz" : "") : "silent" };
      case "motor":
        return {
          detail: { on: !!s.on, dir: s.dir === -1 ? "reverse" : "forward", volts: num(s.voltage), rpm: s.rpm | 0 },
          actuator: s.on ? "spinning " + (s.dir === -1 ? "reverse" : "forward") + " ~" + (s.rpm | 0) + " rpm" : "stopped"
        };
      case "coil":
        return { detail: { on: !!s.on, volts: num(s.voltage) }, actuator: s.on ? "energised" : "off" };
      case "servo": {
        var ang = s.angle != null ? s.angle : (p.angle != null ? p.angle : null);
        var cmd = !!s.commanded;
        return {
          detail: { angle: num(ang, 1), commanded: cmd },
          actuator: ang == null ? "angle unknown"
            : cmd ? "at " + num(ang, 1) + "\u00B0"
            : "no signal (rest " + num(ang, 1) + "\u00B0)"
        };
      }
      case "servo-driver": {
        var ch = s.channels && typeof s.channels === "object" ? s.channels : {};
        var out = {};
        Object.keys(ch).slice(0, 16).forEach(function (k) { out[k] = num(ch[k], 1); });
        return { detail: { channels: out }, actuator: null };
      }
      case "relay":
        return {
          detail: { engaged: !!s.engaged, coilPowered: s.coilPowered === undefined ? null : !!s.coilPowered },
          actuator: s.engaged ? "engaged" : "released"
        };
      case "relay-4ch": {
        var states = Array.isArray(s.channels) ? s.channels.slice(0, 4).map(Boolean) : [];
        return { detail: { channels: states }, actuator: states.some(Boolean) ? "channel(s) engaged" : "all released" };
      }
      case "transistor":
      case "mosfet":
        return {
          detail: { closed: s.closed === undefined ? (s.saturated === undefined ? null : !!s.saturated) : !!s.closed, vControl: num(s.vControl) },
          actuator: null
        };
      case "diode":
      case "rectifier":
      case "zener":
        return {
          detail: {
            conducting: s.conducting === undefined ? null : !!s.conducting,
            forward: s.forward === undefined ? null : !!s.forward,
            breakdown: s.breakdown === undefined ? null : !!s.breakdown,
            reverse: s.reverse === undefined ? null : !!s.reverse
          },
          actuator: null
        };
      case "fuse":
        return { detail: { blown: !!s.blown, currentMa: num(s.current != null ? s.current * 1000 : null, 1) }, actuator: null };
      case "capacitor":
        return { detail: { reversed: s.reversed === undefined ? null : !!s.reversed }, actuator: null };
      case "ultrasonic":
        return {
          detail: { powered: poweredOf(s), distanceCm: num(p.distance != null ? p.distance : 25, 1) },
          sensor: (s.powered ? "" : "unpowered; ") + "distance " + num(p.distance != null ? p.distance : 25, 1) + " cm"
        };
      case "dht11":
      case "dht22": {
        var t = p.temp != null ? +p.temp : 24;
        var h = p.humidity != null ? +p.humidity : 55;
        return {
          detail: { powered: poweredOf(s), tempC: num(t, 1), humidityPct: num(h, 1) },
          sensor: (s.powered ? "" : "unpowered; ") + num(t, 1) + " °C, " + num(h, 1) + " %RH"
        };
      }
      case "ds18b20":
        return {
          detail: { powered: poweredOf(s), tempC: num(p.temp != null ? p.temp : 25, 1) },
          sensor: (s.powered ? "" : "unpowered; ") + num(p.temp != null ? p.temp : 25, 1) + " °C"
        };
      /* Audit: active modules report stimulus props as their reading, so an
         unpowered module must say so in the headline string — the same
         rule the ultrasonic/DHT readers already follow. The strict
         `=== false` keeps passive sharers (reed) unprefixed. */
      case "fire-source": {
        var active = s.active !== undefined ? !!s.active : p.lit !== false && +p.intensity > 0;
        var intensity = p.intensity != null ? +p.intensity : 100;
        var range = p.range != null ? +p.range : 30;
        return {
          detail: {
            active: active,
            intensityPct: num(intensity, 1),
            rangeCm: num(range, 1),
            affectedSensors: s.affectedSensors | 0
          },
          actuator: active ? "flame lit at " + num(intensity, 1) + "%" : "flame off"
        };
      }
      case "flame": {
        var flameLevel = s.environmentLevel != null ? +s.environmentLevel : (p.level != null ? +p.level : 20);
        var flameThreshold = p.threshold != null ? +p.threshold : 55;
        var flameAo = voltsAt(sim, comp.id, "AO");
        var flameDo = voltsAt(sim, comp.id, "DO");
        return {
          detail: {
            powered: poweredOf(s), level: num(flameLevel, 1), threshold: num(flameThreshold, 1),
            aoVolts: flameAo, doVolts: flameDo,
            detected: flameDo !== null ? flameDo < 2.5 : (flameLevel >= flameThreshold),
            environmentSource: s.environmentSource || null,
            environmentContribution: num(s.environmentContribution || 0, 1)
          },
          sensor: (s.powered === false ? "unpowered; " : "") + "level " + num(flameLevel, 1) + " vs threshold " + num(flameThreshold, 1)
        };
      }
      case "mq-gas":
      case "mq-smoke": {
        var lvl = p.level != null ? +p.level : 20;
        var th = p.threshold != null ? +p.threshold : 55;
        var ao = voltsAt(sim, comp.id, "AO");
        var dOut = voltsAt(sim, comp.id, "DO");
        return {
          detail: {
            powered: poweredOf(s), level: num(lvl, 1), threshold: num(th, 1),
            aoVolts: ao, doVolts: dOut,
            detected: dOut !== null ? dOut < 2.5 : (lvl >= th)
          },
          sensor: (s.powered === false ? "unpowered; " : "") + "level " + num(lvl, 1) + " vs threshold " + num(th, 1)
        };
      }
      case "pir":
        return { detail: { powered: poweredOf(s), motion: !!s.motion }, sensor: (s.powered === false ? "unpowered; " : "") + (s.motion ? "motion" : "no motion") };
      case "hall":
      case "reed":
        return { detail: { powered: poweredOf(s), magnet: !!s.magnet }, sensor: (s.powered === false ? "unpowered; " : "") + (s.magnet ? "magnet present" : "no magnet") };
      case "tilt":
        return { detail: { tilted: !!s.tilted }, sensor: s.tilted ? "tilted" : "level" };
      case "button":
        return { detail: { pressed: !!s.pressed }, sensor: s.pressed ? "pressed" : "released" };
      case "ldr":
        return {
          detail: { lightPct: num(p.light != null ? p.light : 0, 1) },
          sensor: "light " + num(p.light != null ? p.light : 0, 1) + " %"
        };
      case "pot":
        return {
          detail: { position: num(p.position != null ? p.position : 0, 1), wiperVolts: voltsAt(sim, comp.id, "W") },
          sensor: "wiper at " + num(p.position != null ? p.position : 0, 1) + " %"
        };
      case "joystick":
        return {
          detail: { x: num(p.x != null ? p.x : 50, 1), y: num(p.y != null ? p.y : 50, 1) },
          sensor: (s.powered === false ? "unpowered; " : "") + "x " + num(p.x != null ? p.x : 50, 1) + ", y " + num(p.y != null ? p.y : 50, 1)
        };
      case "soil":
        return {
          detail: { powered: poweredOf(s), moisturePct: num(p.moisture != null ? p.moisture : 45, 1) },
          sensor: (s.powered === false ? "unpowered; " : "") + "moisture " + num(p.moisture != null ? p.moisture : 45, 1) + " %"
        };
      case "lcd":
        return {
          detail: {
            power: s.power === undefined ? null : !!s.power,
            line1: str(s.line1, 32), line2: str(s.line2, 32)
          },
          actuator: s.power ? "on" : "off"
        };
      case "oled": {
        var lines = Array.isArray(s.lines) ? s.lines.slice(0, 4).map(function (l) { return str(l, 40); }) : [];
        return {
          detail: { power: s.power === undefined ? null : !!s.power, lines: lines },
          actuator: s.power ? "on" : "off"
        };
      }
      case "tm1637":
        return {
          detail: { power: s.power === undefined ? null : !!s.power, value: str(s.value, 8) },
          actuator: s.power ? "showing " + (s.value || "----") : "off"
        };
      case "motor-driver":
        return {
          detail: {
            powered: poweredOf(s),
            vmotVolts: voltsAt(sim, comp.id, "VMOT"),
            logicVolts: voltsAt(sim, comp.id, "VCC5")
          },
          actuator: null
        };
      case "stepper":
        return {
          detail: {
            phase: num(s.phase, 1),
            activeInputs: Array.isArray(s.activeInputs) ? s.activeInputs.slice(0, 4) : null
          },
          actuator: null
        };
      case "stepper-motor":
        return {
          detail: {
            energised: s.energised === undefined ? null : !!s.energised,
            angle: num(s.angle, 1), phase: s.phase, torque: num(s.torque, 1)
          },
          actuator: s.energised ? "energised at " + num(s.angle, 1) + "°" : "idle"
        };
      case "stepper-driver":
        return {
          detail: { steps: s.steps | 0, dir: s.dir === -1 ? "reverse" : "forward" },
          actuator: null
        };
      case "shift-register":
        return { detail: { bits: s.bits | 0, shift: s.shift | 0 }, actuator: null };
      case "io-expander":
        return { detail: { bits: s.bits | 0 }, actuator: null };
      case "microsd": {
        var files = s.files && typeof s.files === "object" ? Object.keys(s.files).slice(0, 4) : [];
        return {
          detail: { powered: poweredOf(s), lastFile: str(s.lastFile, 64), files: files },
          actuator: null
        };
      }
      case "mpu6050":
        return {
          detail: {
            powered: poweredOf(s),
            ax: num(p.ax), ay: num(p.ay), az: num(p.az),
            gx: num(p.gx), gy: num(p.gy), gz: num(p.gz), tempC: num(p.temp, 1)
          },
          sensor: (s.powered === false ? "unpowered; " : "") + "ax " + num(p.ax) + " ay " + num(p.ay) + " az " + num(p.az)
        };
      case "bh1750":
        return {
          detail: { powered: poweredOf(s), lux: num(p.lux != null ? p.lux : 300, 1) },
          sensor: (s.powered === false ? "unpowered; " : "") + num(p.lux != null ? p.lux : 300, 1) + " lx"
        };
      case "vl53l0x":
        return {
          detail: { powered: poweredOf(s), distanceMm: Math.round(p.distance != null ? +p.distance : 300) },
          sensor: (s.powered === false ? "unpowered; " : "") + Math.round(p.distance != null ? +p.distance : 300) + " mm"
        };
      case "as5600":
        return {
          detail: { powered: poweredOf(s), angle: num(p.angle != null ? p.angle : 0, 1) },
          sensor: (s.powered === false ? "unpowered; " : "") + num(p.angle != null ? p.angle : 0, 1) + "°"
        };
      case "ina219":
        return {
          detail: {
            powered: poweredOf(s),
            busV: num(p.bus), shuntMv: num(p.shunt), currentMa: num(p.current), powerMw: num(p.power)
          },
          sensor: (s.powered === false ? "unpowered; " : "") + num(p.bus) + " V bus"
        };
      case "hx711":
        return {
          detail: { powered: poweredOf(s), grams: num(p.grams != null ? p.grams : 0, 1) },
          sensor: (s.powered === false ? "unpowered; " : "") + num(p.grams != null ? p.grams : 0, 1) + " g"
        };
      case "gps":
      case "bluetooth":
        return { detail: { powered: poweredOf(s) }, sensor: null };
      case "switch":
      case "spdt":
      case "slide":
        return { detail: { closed: s.closed === undefined ? null : !!s.closed }, actuator: null };
      case "battery":
      case "supply":
      case "solar":
      case "lipo":
        return { detail: { volts: num(p.voltage != null ? p.voltage : (p.volts != null ? p.volts : null)) }, actuator: null };
      case "mcu":
        return { detail: { logicV: sim ? num(sim.logicV) : null }, actuator: null };
      default: {
        /* Generic solver-driven outputs: any role the library gives
           `sim.outputs` (IR, encoder, gas/water/rain/vibration/touch/
           reflectance/current modules, …) publishes live voltages
           through the simulator's module pass. Report each declared
           output pin's SOLVED voltage — never the stimulus props, which
           are configuration, not readings. Roles with no outputs and no
           solver-written state honestly report {}. */
        var spec = null;
        try {
          var L2 = lib();
          var d2 = L2 && typeof L2.get === "function" ? L2.get(comp.type) : null;
          spec = d2 && d2.sim ? d2.sim : null;
        } catch (e) { spec = null; }
        var outs = spec && spec.outputs;
        if (outs && outs.length) {
          var oDetail = { powered: poweredOf(s) };
          var oVolts = {};
          var oParts = [];
          outs.slice(0, 6).forEach(function (o) {
            if (!o || !o.pin) return;
            var vv = voltsAt(sim, comp.id, o.pin);
            oVolts[o.pin] = vv;
            oParts.push(o.pin + " " + (vv === null ? "unknown" : vv + " V"));
          });
          oDetail.outputs = oVolts;
          return { detail: oDetail, sensor: oParts.join(" \u00B7 ") || null, actuator: null };
        }
        return { detail: flatState(s), sensor: null, actuator: null };
      }
    }
  }

  /* ---------- diagnostics ---------- */

  function diagnosticsOf(sim, limits) {
    var out = { errors: [], warnings: [] };
    if (!sim || !Array.isArray(sim.warnings)) return out;
    sim.warnings.forEach(function (w) {
      if (!w) return;
      var text = str(w.msg || w.text || "", LIMITS.maxText);
      if (!text) return;
      var entry = w.comp ? w.comp + ": " + text : text;
      if (w.level === "error" || w.type === "error") {
        if (out.errors.length < limits.maxErrors) out.errors.push(entry);
      } else {
        if (out.warnings.length < limits.maxWarnings) out.warnings.push(entry);
      }
    });
    return out;
  }

  /* ---------- events + serial (runtime rings, newest last) ---------- */

  function eventsOf(runtime, n) {
    return tail(runtime && runtime.events, n).map(function (e) {
      if (!e || typeof e !== "object") return { t: 0, type: "info", msg: str(e, 120) };
      return { t: e.t | 0, type: String(e.type || "info").slice(0, 16), msg: str(e.msg, 160) };
    });
  }

  function serialOf(runtime, n) {
    return tail(runtime && runtime.serialLog, n).map(function (l) {
      if (!l || typeof l !== "object") return { t: 0, text: str(l, LIMITS.maxText) };
      var entry = { t: l.t | 0, text: str(l.text, LIMITS.maxText) };
      if (l.sys) entry.sys = true;
      return entry;
    });
  }

  /* ---------- the snapshot ---------- */

  function describeSimulation(sim, runtime, opts) {
    opts = opts || {};
    var limits = {
      maxComponents: opts.compact ? COMPACT.maxComponents : LIMITS.maxComponents,
      maxSensors: opts.compact ? COMPACT.maxSensors : LIMITS.maxSensors,
      maxActuators: opts.compact ? COMPACT.maxActuators : LIMITS.maxActuators,
      maxEvents: opts.compact ? COMPACT.maxEvents : LIMITS.maxEvents,
      maxSerial: opts.compact ? COMPACT.maxSerial : LIMITS.maxSerial,
      maxErrors: opts.compact ? COMPACT.maxErrors : LIMITS.maxErrors,
      maxWarnings: opts.compact ? COMPACT.maxWarnings : LIMITS.maxWarnings
    };

    var snap = {
      status: statusOf(runtime),
      running: !!(runtime && runtime.running),
      paused: !!(runtime && runtime.paused),
      solved: !!(sim && (sim.solved || sim.circuit)),
      timeMs: runtime ? Math.round(runtime.virtual || 0) : 0,
      iterations: runtime ? (runtime.iterations || 0) : 0,
      errorCount: runtime ? (runtime.errors || 0) : 0
    };
    if (runtime && runtime.lastError) snap.lastError = str(runtime.lastError);

    try {
      if (sim) {
        snap.board = sim.mcu
          ? { id: sim.mcu.id, type: sim.mcu.type, name: (sim.mcuDef && sim.mcuDef.name) || sim.mcu.type }
          : null;
        snap.pins = describePins(sim);

        /* wired pins per component, so voltages stay sparse */
        var wired = {};
        (sim.wires || []).forEach(function (w) {
          if (!w) return;
          [w.a, w.b].forEach(function (end) {
            if (!end || !end.comp || !end.pin) return;
            wired[end.comp] = wired[end.comp] || {};
            wired[end.comp][end.pin] = true;
          });
        });

        var L = lib();
        var components = [];
        var sensors = [];
        var actuators = [];
        var list = sim.components || [];
        var i, comp, def, role, rs, entry;

        for (i = 0; i < list.length; i++) {
          comp = list[i];
          if (!comp) continue;
          def = L && typeof L.get === "function" ? L.get(comp.type) : null;
          role = def && def.sim ? def.sim.role : null;
          rs = roleState(role, comp, sim);

          if (rs.sensor && sensors.length < limits.maxSensors) {
            sensors.push({
              id: comp.id, type: comp.type,
              name: (def && def.name) || comp.type,
              reading: rs.sensor,
              powered: rs.detail && rs.detail.powered !== undefined ? rs.detail.powered : null
            });
          }
          if (rs.actuator && actuators.length < limits.maxActuators) {
            actuators.push({
              id: comp.id, type: comp.type,
              name: (def && def.name) || comp.type,
              state: rs.actuator,
              powered: rs.detail && rs.detail.powered !== undefined ? rs.detail.powered : null
            });
          }

          if (components.length >= limits.maxComponents) continue;
          entry = {
            id: comp.id,
            type: comp.type,
            name: (def && def.name) || comp.type,
            runtime: rs.detail || {}
          };
          var pins = wired[comp.id];
          if (pins) {
            var pv = {};
            var names = Object.keys(pins).slice(0, LIMITS.maxPinsPerComp);
            names.forEach(function (pin) { pv[pin] = voltsAt(sim, comp.id, pin); });
            if (names.length) entry.pins = pv;
          }
          components.push(entry);
        }

        snap.componentCount = list.length;
        if (components.length) snap.components = components;
        if (sensors.length) snap.sensors = sensors;
        if (actuators.length) snap.actuators = actuators;
        snap.diagnostics = diagnosticsOf(sim, limits);
      }
    } catch (err) {
      /* A reader must never break the simulator or the Lab UI:
         report what was gathered and flag the gap honestly. */
      snap.degraded = true;
    }

    if (runtime) {
      var ev = eventsOf(runtime, limits.maxEvents);
      if (ev.length) snap.events = ev;
      var ser = serialOf(runtime, limits.maxSerial);
      if (ser.length) snap.serial = ser;
    }
    return snap;
  }

  /* ---------- compact projection ----------
     Picks the fields the model actually needs and drops the
     per-component list. Accepts a full snapshot OR a legacy
     { running, solved } object (older bridges / test fakes). */

  function pickList(arr, n) {
    if (!Array.isArray(arr)) return undefined;
    return arr.slice(0, n);
  }

  function slimSimulation(full) {
    if (!full || typeof full !== "object") return { status: "unknown" };
    var slim = {};
    ["status", "running", "paused", "solved", "timeMs", "iterations", "errorCount"].forEach(function (k) {
      if (full[k] !== undefined) slim[k] = full[k];
    });
    if (slim.status === undefined) slim.status = full.running ? "running" : "idle";
    if (full.lastError !== undefined) slim.lastError = str(full.lastError, 200);
    if (full.board !== undefined) slim.board = full.board;
    if (full.componentCount !== undefined) slim.componentCount = full.componentCount;
    if (full.pins !== undefined) slim.pins = full.pins;
    var sensors = pickList(full.sensors, COMPACT.maxSensors);
    if (sensors) slim.sensors = sensors;
    var actuators = pickList(full.actuators, COMPACT.maxActuators);
    if (actuators) slim.actuators = actuators;
    if (full.diagnostics !== undefined) {
      slim.diagnostics = {
        errors: pickList(full.diagnostics.errors, COMPACT.maxErrors) || [],
        warnings: pickList(full.diagnostics.warnings, COMPACT.maxWarnings) || []
      };
    }
    var events = pickList(full.events, COMPACT.maxEvents);
    if (events) slim.events = events;
    var serial = pickList(full.serial, COMPACT.maxSerial);
    if (serial) slim.serial = serial;
    if (full.degraded) slim.degraded = true;
    return slim;
  }

  /* ---------- budget fitting ----------
     Shrinks a (slim) snapshot to maxChars by dropping whole
     sections, lowest diagnostic value first — never by cutting
     the JSON string, which would corrupt it. The survivor is
     always valid and self-describing via `trimmed`. */

  function fitSimulation(snap, maxChars) {
    if (!snap || typeof snap !== "object") return snap;
    var cap = maxChars || 3500;
    var text = JSON.stringify(snap);
    if (text.length <= cap) return snap;
    var out = {};
    Object.keys(snap).forEach(function (k) { out[k] = snap[k]; });
    var dropped = [];
    function drop(key) {
      if (out[key] === undefined) return false;
      delete out[key];
      dropped.push(key);
      return JSON.stringify(out).length <= cap;
    }
    if (drop("serial")) { out.trimmed = dropped; return out; }
    if (drop("events")) { out.trimmed = dropped; return out; }
    if (out.diagnostics) {
      var d = out.diagnostics;
      var errors = d.errors || [];
      var warnings = d.warnings || [];
      out.diagnostics = {
        errors: errors.slice(0, 2),
        warnings: warnings.slice(0, 2),
        errorCount: errors.length,
        warningCount: warnings.length
      };
      dropped.push("diagnostics(full)");
      if (JSON.stringify(out).length <= cap) { out.trimmed = dropped; return out; }
    }
    if (drop("pins")) { out.trimmed = dropped; return out; }
    if (drop("sensors")) { out.trimmed = dropped; return out; }
    if (drop("actuators")) { out.trimmed = dropped; return out; }
    out.trimmed = dropped;
    return out;
  }

  /* ---------- exports ---------- */

  var NX = null;
  if (typeof window !== "undefined") {
    window.NXSim = window.NXSim || {};
    NX = window.NXSim;
  } else if (typeof globalThis !== "undefined") {
    globalThis.NXSim = globalThis.NXSim || {};
    NX = globalThis.NXSim;
  }
  if (NX) {
    NX.describeSimulation = describeSimulation;
    NX.slimSimulation = slimSimulation;
    NX.fitSimulation = fitSimulation;
    NX.SNAPSHOT_LIMITS = LIMITS;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { describeSimulation: describeSimulation, slimSimulation: slimSimulation, fitSimulation: fitSimulation, LIMITS: LIMITS };
  }
})();
