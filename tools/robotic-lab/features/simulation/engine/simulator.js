/* ============================================================
   NEXORA · Simulation / Simulator
   ------------------------------------------------------------
   Solves the circuit each tick and turns electrical results
   into component state + educational diagnostics.

     solve()  → node voltages, in ordered passes:
                  1. MCU pin drivers
                  2. powered modules publish their outputs
                  3. motor drivers publish bridge outputs
                  4. voltage-controlled switches close their contacts
                  5. diodes are promoted to edges once forward biased
                Each pass that changes the graph re-spreads, so a
                sensor's output is correct on the *first* solve
                instead of one tick late.
     evaluate → per-component behaviour (LED, servo, buzzer…)
     checks   → polarity, missing resistor, no common ground,
                shorted rails, pins that the board does not have…

   The MCU I/O surface (digitalWrite/analogRead/pulseIn…) is
   exposed here and consumed by runtime/arduino.js.
   ============================================================ */

(function () {
  "use strict";

  function lib() { return window.NXData.rlComponents; }

  function Simulator() {
    this.reset();
  }

  Simulator.prototype.reset = function () {
    this.components = [];
    this.wires = [];
    this.pinModes = {};   /* "D13" -> 'OUTPUT' | 'INPUT' | 'INPUT_PULLUP' */
    this.pinDrive = {};   /* "D13" -> volts (outputs only) */
    this.pinPWM = {};     /* "D13" -> 0..255 */
    this.runtimeWarnings = {};
    this.servos = {};     /* pin -> angle */
    this.tones = {};      /* pin -> freq */
    this.warnings = [];
    this.circuit = null;
    this.nodeVoltage = {};
    this.mcu = null;
    this.mcuDef = null;
    this.logicV = 5;
    this.adcMax = 1023;
    this.running = false;
    this.faultMode = true;
  };

  /* Called by the runtime before each run so a sketch that skips
     pinMode() cannot inherit state from the previous run. */
  Simulator.prototype.resetPins = function () {
    this.pinModes = {};
    this.pinDrive = {};
    this.pinPWM = {};
    this.runtimeWarnings = {};
    this.servos = {};
    this.tones = {};
  };

  Simulator.prototype.attach = function (components, wires) {
    this.components = components || [];
    this.wires = wires || [];
    this.circuit = null;      /* drop the previous circuit: node lookups
                                 must never resolve against a stale graph */
    this.nodeVoltage = {};

    /* any board with role "mcu" can be the controller, not just the Uno */
    var found = null;
    var boardCount = 0;
    for (var i = 0; i < this.components.length; i++) {
      var d = lib().get(this.components[i].type);
      if (d && d.sim && d.sim.role === "mcu") { boardCount++; if (!found) found = this.components[i]; }
    }
    this.mcu = found;
    if (boardCount > 1) {
      this.runtimeWarning("multi-mcu", "Multiple boards on the canvas — sketches drive only the first board (" + (((found && lib().get(found.type)) || {}).name || "the first board") + "); other boards provide power rails only.");
    }
    this.mcuDef = found ? lib().get(found.type) : null;

    var spec = (this.mcuDef && this.mcuDef.sim && this.mcuDef.sim.mcu) || {};
    this.logicV = +spec.logicV || 5;
    this.adcMax = +spec.adcMax || 1023;
    this.pinPrefix = spec.pinPrefix || "D";
    this.pinAliases = spec.pinAliases || null;
    this.analogAliases = spec.analogAliases || null;
  };

  /* ---------- Pin naming --------------------------------------- */

  Simulator.prototype.pinName = function (p) {
    if (typeof p === "string" && this.pinAliases && this.pinAliases[p] !== undefined) {
      return this.pinAliases[p];
    }
    if (typeof p === "number" && this.pinAliases && this.pinAliases[String(p)] !== undefined) {
      return this.pinAliases[String(p)];
    }
    var s = String(p);
    if (/^A\d+$/.test(s)) return s;
    if (/^\d+$/.test(s)) return this.pinPrefix + s;
    return s;
  };

  /* analogRead(0) means A0 on an Uno — map it the same way the
     real core does instead of reading digital pin 0. */
  Simulator.prototype.analogPinName = function (p) {
    var s = String(p);
    if (this.analogAliases && this.analogAliases[s] !== undefined) return this.analogAliases[s];
    return this.pinName(p);
  };

  Simulator.prototype.pinExists = function (pin) {
    if (!this.mcuDef) return false;
    return (this.mcuDef.pins || []).some(function (x) { return x.id === pin; });
  };

  Simulator.prototype.recordDamage = function (comp, reason) {
    if (!this.faultMode || !comp) return false;
    comp.state = comp.state || {};
    if (comp.state.damage) return false;
    comp.state.damage = { reason: String(reason || "Electrical fault") };
    return true;
  };

  Simulator.prototype.clearDamage = function () {
    this.components.forEach(function (comp) {
      if (comp && comp.state) delete comp.state.damage;
    });
  };

  Simulator.prototype.pinDefinition = function (pin) {
    if (!this.mcuDef) return null;
    var wanted = this.pinName(pin);
    return (this.mcuDef.pins || []).filter(function (x) { return x.id === wanted; })[0] || null;
  };

  /* Arduino boards only PWM on their timer-backed pins. ESP32 LEDC and
     RP2040 PWM can be routed to any output-capable GPIO, so those boards
     opt in through their MCU metadata. */
  Simulator.prototype.pinSupportsPWM = function (pin) {
    var spec = (this.mcuDef && this.mcuDef.sim && this.mcuDef.sim.mcu) || {};
    var canonical = this.pinName(pin);
    if ((spec.inputOnlyPins || []).indexOf(canonical) !== -1) return false;
    if (spec.pwmAnyOutput) return !!this.pinDefinition(canonical);
    var def = this.pinDefinition(canonical);
    return !!(def && def.cap && def.cap.pwm);
  };

  Simulator.prototype.runtimeWarning = function (key, message) {
    this.runtimeWarnings[key] = message;
  };

  Simulator.prototype.nodeOf = function (comp, pin) {
    return this.circuit ? this.circuit.node(comp.id, pin) : null;
  };

  /* Components of a role, optionally restricted to those sharing a
     node with one of the given MCU pins. Before the first solve there
     is no graph to compare against, so it degrades to "all of them"
     rather than silently dropping the call. */
  Simulator.prototype.modulesOf = function (role, pins) {
    var self = this;
    var C = this.circuit;
    var out = [];
    this.components.forEach(function (comp) {
      var d = lib().get(comp.type);
      if (!d || !d.sim || d.sim.role !== role) return;
      if (!pins || !pins.length || !self.mcu || !C) { out.push(comp); return; }
      var hit = pins.some(function (pc) {
        var target = C.node(self.mcu.id, self.pinName(pc));
        return (d.pins || []).some(function (p) { return C.node(comp.id, p.id) === target; });
      });
      if (hit) out.push(comp);
    });
    return out;
  };

  /* ---------- Build + solve ------------------------------------ */

  /* Pinless environmental sources affect sensors through space rather than
     through circuit nodes. Ten canvas pixels represent roughly one
     centimetre for this educational model. Multiple flames add infrared
     energy, capped at the sensor's 0..100 range; the property slider remains
     the ambient/manual baseline when no source is present. */
  Simulator.prototype.applyEnvironmentalStimuli = function () {
    var L = lib();
    var sources = [];
    var sensors = [];
    this.components.forEach(function (comp) {
      var def = L.get(comp.type);
      var role = def && def.sim && def.sim.role;
      comp.state = comp.state || {};
      if (role === "fire-source") sources.push({ comp: comp, def: def });
      if (role === "flame") sensors.push({ comp: comp, def: def });
    });

    sources.forEach(function (entry) {
      var props = entry.comp.props || {};
      entry.comp.state.active = props.lit !== false && +props.intensity > 0;
      entry.comp.state.intensity = Math.max(0, Math.min(100, +props.intensity || 0));
      entry.comp.state.rangeCm = Math.max(0, +props.range || 0);
      entry.comp.state.affectedSensors = 0;
    });

    sensors.forEach(function (sensorEntry) {
      var sensor = sensorEntry.comp;
      var sensorDef = sensorEntry.def;
      var baseline = Math.max(0, Math.min(100, +(sensor.props && sensor.props.level) || 0));
      var total = baseline;
      var strongest = null;
      var strongestContribution = 0;
      var sx = (+sensor.x || 0) + (+sensorDef.w || 0) / 2;
      var sy = (+sensor.y || 0) + (+sensorDef.h || 0) / 2;

      sources.forEach(function (sourceEntry) {
        var source = sourceEntry.comp;
        if (!source.state.active || source.state.rangeCm <= 0) return;
        var pxRange = source.state.rangeCm * 10;
        var fx = (+source.x || 0) + (+sourceEntry.def.w || 0) / 2;
        var fy = (+source.y || 0) + (+sourceEntry.def.h || 0) / 2;
        var dx = sx - fx;
        var dy = sy - fy;
        var distancePx = Math.sqrt(dx * dx + dy * dy);
        if (distancePx >= pxRange) return;
        var contribution = source.state.intensity * (1 - distancePx / pxRange);
        if (contribution <= 0) return;
        total += contribution;
        source.state.affectedSensors++;
        if (contribution > strongestContribution) {
          strongestContribution = contribution;
          strongest = source.id;
        }
      });

      sensor.state.environmentLevel = Math.max(0, Math.min(100, total));
      sensor.state.environmentSource = strongest;
      sensor.state.environmentContribution = Math.max(0, Math.min(100, total - baseline));
    });
  };

  Simulator.prototype.solve = function () {
    var self = this;
    var L = lib();
    this.applyEnvironmentalStimuli();
    this.warnings = Object.keys(this.runtimeWarnings).map(function (key) {
      return { comp: this.mcu && this.mcu.id, level: "warn", msg: this.runtimeWarnings[key] };
    }, this);
    var C = new window.NXSim.Circuit(this.components, this.wires);
    this.circuit = C;

    /* ---------- pass 1: MCU driven pins become sources ---------- */
    if (this.mcu) {
      Object.keys(this.pinDrive).forEach(function (pin) {
        if (self.pinModes[pin] !== "OUTPUT") return;
        var v = self.pinDrive[pin];
        var src = { node: C.node(self.mcu.id, pin), v: v, comp: self.mcu.id, mcu: true, pin: pin };
        /* an output driven LOW is a real sink, not a floating pin */
        if (v <= 0) src.ground = true;
        C.sources.push(src);
      });
      /* INPUT_PULLUP acts as a weak supply through 20k */
      Object.keys(this.pinModes).forEach(function (pin) {
        if (self.pinModes[pin] !== "INPUT_PULLUP") return;
        var pullNode = "PULLUP:" + pin;
        C.sources.push({ node: pullNode, v: self.logicV, comp: "pullup" });
        C.edges.push({ a: pullNode, b: C.node(self.mcu.id, pin), r: 20000, kind: "pullup" });
      });
    }

    function rebuildMaps() {
      C._adj = null;
      C._soft = null;   /* edge set may have changed */
      var gnds = C.groundNodes();
      self.rGnd = gnds.length ? C.spread(gnds) : {};
      self.hasGround = gnds.length > 0;

      var supplies = {};
      C.sources.forEach(function (src) {
        if (src.ground || src.v <= 0) return;
        (supplies[src.v] = supplies[src.v] || []).push(src.node);
      });

      self.power = {};
      Object.keys(supplies)
        .map(Number)
        .sort(function (a, b) { return b - a; })
        .forEach(function (v) {
          var map = C.spread(supplies[v]);
          Object.keys(map).forEach(function (node) {
            var cur = self.power[node];
            if (!cur || v > cur.v || (v === cur.v && map[node] < cur.r)) {
              self.power[node] = { v: v, r: map[node] };
            }
        });
      });
      /* Voltage is solved from the complete resistive network, including
         parallel branches. Keep `power`/`rGnd` as path-resistance maps for
         current and grounding diagnostics, but make voltageAt() consume the
         nodal result. */
      self.nodeVoltage = typeof C.solveVoltages === "function"
        ? C.solveVoltages(C.sources) : {};
    }

    rebuildMaps();

    /* ---------- pass 2: powered modules publish outputs ----------
       Done here (not in evaluate) so a sensor's output is present
       on the very first solve. Previously the powered flag came
       from the previous tick, so a sensor read as floating until
       the second evaluate and never worked while paused. */
    var moduleChanged = false;
    this.components.forEach(function (comp) {
      var d = L.get(comp.type);
      if (!d || !d.sim) return;
      var spec = d.sim;
      if (!spec.outputs && !spec.supply) return;
      comp.state = comp.state || {};

      var powered = true;
      if (spec.supply) {
        var vcc = self.voltageAt(C.node(comp.id, spec.supply.vcc));
        var gnd = spec.supply.gnd ? self.connectedToGround(C.node(comp.id, spec.supply.gnd)) : true;
        var min = spec.supply.min != null ? spec.supply.min : 3;
        var max = spec.supply.max;
        powered = vcc !== null && vcc >= min && gnd && (max == null || vcc <= max + 0.6);
        comp.state.supplyVoltage = vcc;
      }
      comp.state.powered = powered;
      if (!powered) return;

      (spec.outputs || []).forEach(function (o) {
        var v = typeof o.v === "function" ? o.v(comp, self) : o.v;
        if (v === null || v === undefined || !isFinite(v)) return;
        var src = { node: C.node(comp.id, o.pin), v: Math.max(0, +v), comp: comp.id, module: true };
        if (src.v <= 0) src.ground = true;
        C.sources.push(src);
        moduleChanged = true;
      });
    });
    if (moduleChanged) rebuildMaps();

    /* ---------- pass 3: motor drivers ----------
       Pin names come from `sim.driverPins`, so an L298N, an L293D and
       a TB6612FNG can all use the same model. */
    var driverChanged = false;
    this.components.forEach(function (comp) {
      var def = L.get(comp.type);
      if (!def || !def.sim || def.sim.role !== "motor-driver") return;
      var dp = def.sim.driverPins || {};
      var pVm = dp.vmot || "VMOT";
      var pLogic = dp.logic || "VCC5";
      var pGnd = dp.gnd || "GND";
      var chA = dp.a || { in1: "IN1", in2: "IN2", en: "ENA", out1: "OUT1", out2: "OUT2" };
      var chB = dp.b === null ? null : (dp.b || { in1: "IN3", in2: "IN4", en: "ENB", out1: "OUT3", out2: "OUT4" });
      var logicMin = dp.logicMin != null ? dp.logicMin : 4.5;
      var drop = dp.drop != null ? dp.drop : 1.8;

      comp.state = comp.state || {};
      var vmot = self.voltageAt(C.node(comp.id, pVm));
      var logic = self.voltageAt(C.node(comp.id, pLogic));
      var grounded = self.connectedToGround(C.node(comp.id, pGnd));
      /* STBY / enable pin, when the board has one */
      var standby = dp.standby;
      var awake = true;
      if (standby) {
        var vStby = self.voltageAt(C.node(comp.id, standby));
        awake = vStby !== null && vStby > 1.5;
      }
      var powered = grounded && awake && vmot !== null && vmot > 2 && logic !== null && logic >= logicMin;
      comp.state.powered = powered;
      if (!powered) {
        comp.state.channelA = "OFF";
        comp.state.channelB = "OFF";
        return;
      }

      function high(pin) {
        var v = self.voltageAt(C.node(comp.id, pin));
        return v !== null && v >= 2.3;
      }
      function enabled(pin, jumperKey) {
        if (!comp.props || comp.props[jumperKey] !== false) return true;
        return high(pin);
      }
      function drivePair(ch, jumperKey, stateKey) {
        if (!enabled(ch.en, jumperKey)) { comp.state[stateKey] = "DISABLED"; return; }
        var a = high(ch.in1);
        var b = high(ch.in2);
        var driveV = Math.max(0, vmot - drop);
        var v1 = a ? driveV : 0;
        var v2 = b ? driveV : 0;
        var s1 = { node: C.node(comp.id, ch.out1), v: v1, comp: comp.id, driver: true, channel: stateKey };
        var s2 = { node: C.node(comp.id, ch.out2), v: v2, comp: comp.id, driver: true, channel: stateKey };
        if (v1 <= 0) s1.ground = true;
        if (v2 <= 0) s2.ground = true;
        C.sources.push(s1, s2);
        driverChanged = true;
        comp.state[stateKey] = a === b ? "BRAKE" : a ? "FORWARD" : "REVERSE";
      }

      drivePair(chA, dp.aJumper || "enaJumper", "channelA");
      /* a single-channel board (BTS7960, DRV8871) simply omits `b` */
      if (chB) drivePair(chB, dp.bJumper || "enbJumper", "channelB");
    });
    if (driverChanged) rebuildMaps();

    /* ---------- pass 4: voltage-controlled switches ----------
       Relay contacts, BJTs and MOSFETs. Doing this here rather than
       reading last tick's state removes the one-tick contact lag.
       `sim.switches` (plural) is the same model applied per channel,
       which is how a 4-channel relay board is described. */
    var switchChanged = false;
    this.components.forEach(function (comp) {
      var def = L.get(comp.type);
      if (!def || !def.sim) return;
      var list = def.sim.switches || (def.sim.switch ? [def.sim.switch] : null);
      if (!list) return;
      comp.state = comp.state || {};

      list.forEach(function (sw, idx) {
        var vc = self.voltageAt(C.node(comp.id, sw.control));
        var on;
        if (sw.activeLow) {
          /* Opto-isolated relay boards energise when IN is pulled LOW. A
             floating input rides high on the module's pull-up, so it
             stays idle — exactly like the hardware. */
          on = vc !== null && vc <= 1.5;
        } else {
          on = vc !== null && vc >= (sw.threshold != null ? sw.threshold : 2.5);
        }

        if (sw.supply) {
          var sv = self.voltageAt(C.node(comp.id, sw.supply));
          var sg = self.connectedToGround(C.node(comp.id, sw.ground || "GND"));
          on = on && sv !== null && sv > (sw.supplyMin || 3) && sg;
        }

        if (list.length === 1) comp.state.closed = on;
        else {
          comp.state.channels = comp.state.channels || [];
          comp.state.channels[idx] = on;
        }

        var a = C.node(comp.id, sw.a);
        if (on) {
          C.edges.push({ a: a, b: C.node(comp.id, sw.b), r: sw.rOn != null ? sw.rOn : 0.5, comp: comp.id, kind: "switch" });
          switchChanged = true;
        } else if (sw.alt) {
          C.edges.push({ a: a, b: C.node(comp.id, sw.alt), r: sw.rOn != null ? sw.rOn : 0.5, comp: comp.id, kind: "switch" });
          switchChanged = true;
        }
      });
    });

    /* ---------- pass 4b: stepper drivers ----------
       A STEP/DIR driver energises the two motor coils from the step
       counter that `digitalWrite` maintains (see io below). The motor
       reads its own angle back from those coil voltages, so a sketch
       that steps the driver really does move the rotor. */
    this.components.forEach(function (comp) {
      var def = L.get(comp.type);
      if (!def || !def.sim || !def.sim.stepper) return;
      var sp = def.sim.stepper;
      comp.state = comp.state || {};

      var vmot = self.voltageAt(C.node(comp.id, sp.vmot || "VMOT"));
      var gndOk = self.connectedToGround(C.node(comp.id, sp.gnd || "GND"));
      var enPin = sp.enable;
      var enabled = true;
      if (enPin) {
        var ve = self.voltageAt(C.node(comp.id, enPin));
        enabled = ve === null || ve < 1.5;      /* EN is active LOW */
      }
      var powered = gndOk && vmot !== null && vmot > 4 && enabled;
      comp.state.powered = powered;
      comp.state.enabled = enabled;
      if (!powered) return;

      var driveV = Math.max(0, vmot - 1.2);
      var phase = ((comp.state.steps || 0) % 4 + 4) % 4;
      /* full-step, two coils on: A/B follow a quadrature pattern */
      var pattern = [[1, 1], [-1, 1], [-1, -1], [1, -1]][phase];
      var coilA = C.node(comp.id, sp.coils[0][0]);
      var coilB = C.node(comp.id, sp.coils[0][1]);
      var coilC = C.node(comp.id, sp.coils[1][0]);
      var coilD = C.node(comp.id, sp.coils[1][1]);

      function drive(node, positive, negative) {
        var hi = { node: node, v: driveV, comp: comp.id, stepper: true };
        var lo = { node: negative, v: 0, comp: comp.id, stepper: true, ground: true };
        var off = { node: node, v: 0, comp: comp.id, stepper: true, ground: true };
        if (positive) { C.sources.push(hi, lo); switchChanged = true; }
        else { C.sources.push(off); switchChanged = true; }
      }
      drive(coilA, pattern[0] > 0, coilB);
      drive(coilC, pattern[1] > 0, coilD);
      comp.state.phase = phase;
    });
    if (switchChanged) rebuildMaps();

    /* ---------- pass 5: diode conduction ----------
       Decided ONCE, from the map in which no diode is conducting.
       Re-testing after promoting a diode to an edge makes the test
       flip-flop: a conducting diode has almost no potential left
       across it, so it would immediately look reverse biased again
       and the solver would oscillate instead of settling.

       Two ways to decide:
         · both terminals have a solved potential → compare them
         · one is floating because the return path runs through a
           non-conducting element (an LED, another diode) → fall back
           to topology: powered anode + a cathode that can reach
           ground through *any* element means it conducts.          */
    var diodeChanged = false;
    C.diodes.forEach(function (d) {
      if (!d.conduct) return;
      var va = self.voltageAt(d.a);
      var vk = self.voltageAt(d.k);
      var forward;
      var breakdown = false;

      if (va !== null && vk !== null) {
        forward = (va - vk) > d.vf;
        breakdown = !!d.zener && (vk - va) > d.zener;
      } else if (d.zener && vk !== null && (vk - va) > d.zener) {
        breakdown = true;
        forward = true;
      } else {
        /* One terminal is floating in the resistance map because the
           return path runs through a non-conducting element. Fall
           back to topology: a powered anode plus a cathode that can
           reach ground through any element means it conducts. */
        forward = C.reachesSupply(d.a, d) && C.reachesGround(d.k, d) && (va === null || va > d.vf);
      }

      d.conducting = forward || breakdown;
      d.breakdown = breakdown;
      if (!d.conducting) return;

      d.edge = { a: d.a, b: d.k, r: d.rOn, comp: d.comp, kind: "diode-on", vf: d.vf, zener: d.zener, breakdown: !!d.breakdown };
      C.edges.push(d.edge);
      diodeChanged = true;
    });
    if (diodeChanged) rebuildMaps();

    /* Forward current is read off the *settled* map, after every
       conducting diode has become an edge — computing it inside the
       decision loop reported 0 for anything downstream of another
       diode, because that diode's edge did not exist yet. */
    C.diodes.forEach(function (d) {
      if (!d.conducting) { d.forwardCurrent = 0; return; }
      var p = self.power[d.a];
      var g = self.rGnd[d.k];
      if (!p || g === undefined) { d.forwardCurrent = 0; return; }
      var offset = d.breakdown ? d.zener : d.vf;
      d.forwardCurrent = (d.edge && isFinite(d.edge.current)) ? Math.abs(d.edge.current) : Math.max(0, (p.v - offset) / Math.max(0.5, p.r + g + d.rOn));
    });

    return C;
  };

  /* Node voltage from the divider between supply and ground paths */
  Simulator.prototype.voltageAt = function (node) {
    if (node === null || node === undefined) return null;
    if (this.nodeVoltage && Object.prototype.hasOwnProperty.call(this.nodeVoltage, node)) {
      return this.nodeVoltage[node];
    }
    var p = this.power ? this.power[node] : undefined;
    var g = this.rGnd ? this.rGnd[node] : undefined;
    if (p === undefined && g === undefined) return null;      /* floating */
    if (p === undefined) return 0;                            /* only ground */
    if (g === undefined) return p.v;                          /* only supply */
    var rp = Math.max(p.r, 0.001);
    var rg = Math.max(g, 0.001);
    return p.v * (rg / (rp + rg));
  };

  Simulator.prototype.connectedToGround = function (node) {
    /* A path through a 5 MΩ diode leakage, a 200 kΩ LDR or a 100 kΩ
       pull-down is not a ground return. Requiring a low resistance
       keeps "is it grounded?" honest. */
    var r = this.rGnd ? this.rGnd[node] : undefined;
    return r !== undefined && r < 100000;
  };

  /* ---------- Component evaluation ------------------------------ */

  Simulator.prototype.evaluate = function () {
    var self = this;
    var C = this.solve();
    var L = lib();
    var warn = function (compId, msg, level) {
      self.warnings.push({ comp: compId, msg: msg, level: level || "warn" });
    };

    if (!this.hasGround && this.components.length > 1) {
      warn(null, "No common ground in the circuit — add a GND connection so current has a return path.", "error");
    }

    /* Shorted rails: two different supply voltages on one node */
    var railMap = {};
    C.sources.forEach(function (s) {
      if (s.v <= 0 && !s.ground) return;
      var v = s.ground ? 0 : s.v;
      (railMap[s.node] = railMap[s.node] || []).push(v);
    });
    Object.keys(railMap).forEach(function (node) {
      var vs = railMap[node];
      if (vs.length < 2) return;
      var hi = Math.max.apply(null, vs);
      var lo = Math.min.apply(null, vs);
      if (hi - lo > 0.5) {
        warn(null, "Two different supply voltages (" + lo.toFixed(2) + " V and " + hi.toFixed(2) +
          " V) are wired together — that shorts two rails. Never tie 5 V to 3.3 V or a supply to ground.", "error");
      }
    });

    /* Directional parts. LEDs get brightness diagnostics; rectifier
       and zener diodes report which way they are conducting. */
    C.diodes.forEach(function (d) {
      var comp = C.byId[d.comp];
      if (!comp) return;
      comp.state = comp.state || {};

      if (comp.state.damage) {
        setLed(comp, d, 0, false);
        warn(d.comp, "This component is damaged in Fault Mode: " + comp.state.damage.reason +
          ". Use Simulation → Reset simulated damage after correcting the circuit.", "error");
        return;
      }

      if (d.kind === "rectifier" || d.kind === "zener") {
        comp.state.forward = !!d.conducting && !d.breakdown;
        comp.state.breakdown = !!d.breakdown;
        comp.state.conducting = !!d.conducting;
        comp.state.forwardCurrent = d.forwardCurrent || 0;
        var vAn = self.voltageAt(d.a);
        var vKa = self.voltageAt(d.k);
        comp.state.reverse = !d.conducting && vAn !== null && vKa !== null && (vKa - vAn) > d.vf;
        if (d.kind === "zener" && d.breakdown) {
          warn(d.comp, "This Zener is in reverse breakdown at " + (+d.zener).toFixed(1) +
            " V — that is its normal regulating mode, but it needs a series resistor to limit current.", "warn");
        }
        return;
      }

      var vA = self.power[d.a];
      var gK = self.rGnd[d.k];
      /* A diode is reverse biased when its cathode sits more positive
         than its anode — a direct comparison, because the leakage
         path means "is the anode unpowered?" is no longer reliable. */
      var vAnode = self.voltageAt(d.a);
      var vCathode = self.voltageAt(d.k);
      var reversed = vAnode !== null && vCathode !== null && (vCathode - vAnode) > d.vf;

      if (reversed) {
        setLed(comp, d, 0, false);
        warn(d.comp, (d.kind === "rgb" ? "An RGB channel" : "The LED") +
          " polarity looks reversed — the long leg (anode) must face the positive side.", "warn");
        return;
      }

      if (!vA || gK === undefined) {
        setLed(comp, d, 0, false);
        return;
      }

      var rExt = vA.r + gK;
      var drive = vA.v - d.vf;
      if (drive <= 0) {
        setLed(comp, d, 0, false);
        return;
      }

      var current = (d.edge && isFinite(d.edge.current)) ? Math.abs(d.edge.current) : drive / Math.max(rExt + d.rOn, 0.5); /* amps */
      if (rExt < 20) {
        warn(d.comp, "This " + (d.kind === "rgb" ? "RGB channel" : "LED") +
          " has no current-limiting resistor — on " + vA.v.toFixed(1) + " V it would draw ≈" +
          Math.round(current * 1000) + " mA and burn out. Add ~220 Ω in series.", "error");
        self.recordDamage(comp, "Overcurrent: no current-limiting resistor");
        current = Math.min(current, 0.05);
      } else if (current > 0.03) {
        warn(d.comp, "Current through the LED is ≈" + Math.round(current * 1000) +
          " mA — above the typical 20 mA rating. Use a larger resistor.", "warn");
      }

      setLed(comp, d, Math.min(1, current / 0.018), true);
    });

    function setLed(comp, d, brightness, on) {
      if (d.kind === "rgb") {
        var key = d.channel.toLowerCase();
        comp.state[key] = on ? Math.round(brightness * 255) : 0;
        comp.state.on = (comp.state.r || 0) + (comp.state.g || 0) + (comp.state.b || 0) > 12;
      } else if (d.channel) {
        /* addressable segments (7-segment displays, bar graphs) */
        comp.state.seg = comp.state.seg || {};
        comp.state.seg[d.channel] = on ? brightness : 0;
        comp.state.on = Object.keys(comp.state.seg).some(function (k) { return comp.state.seg[k] > 0.02; });
      } else {
        comp.state.on = on && brightness > 0.02;
        comp.state.brightness = brightness;
      }
    }

    /* Other components */
    this.components.forEach(function (comp) {
      var d = L.get(comp.type);
      if (!d || !d.sim) return;
      comp.state = comp.state || {};
      var role = d.sim.role;

      if (role === "buzzer") {
        var vp = self.voltageAt(C.node(comp.id, "+"));
        var grounded = self.connectedToGround(C.node(comp.id, "-"));
        var toneFreq = null;
        Object.keys(self.tones).forEach(function (pin) {
          if (self.mcu && C.node(self.mcu.id, pin) === C.node(comp.id, "+")) toneFreq = self.tones[pin];
        });
        comp.state.on = !!(grounded && ((vp !== null && vp > 2.5) || toneFreq));
        comp.state.freq = toneFreq || (comp.state.on ? 1000 : 0);
      }

      if (role === "motor") {
        var v1 = self.voltageAt(C.node(comp.id, "1"));
        var v2 = self.voltageAt(C.node(comp.id, "2"));
        var dv = (v1 || 0) - (v2 || 0);
        comp.state.on = Math.abs(dv) > 1.5;
        comp.state.dir = dv >= 0 ? 1 : -1;
        comp.state.voltage = Math.abs(dv);
        var rated = +((d.spec && d.spec.volts) || 6);
        comp.state.rpm = comp.state.on
          ? Math.round(Math.min(1.15, Math.abs(dv) / rated) * (+((d.spec && d.spec.rpm) || 9000)))
          : 0;
        comp.state.rpmDur = Math.max(0.25, 1.4 - Math.abs(dv) / 6);
        if (Math.abs(dv) > rated + 1.5) {
          warn(comp.id, "This motor is rated " + rated + " V but is receiving about " +
            Math.abs(dv).toFixed(1) + " V. Use a supply appropriate for its rating.", "warn");
        }
      }

      if (role === "coil") {
        /* solenoid, relay coil, speaker voice coil: a two-terminal
           inductive load that energises above its pull-in voltage */
        var k1 = self.voltageAt(C.node(comp.id, "1"));
        var k2 = self.voltageAt(C.node(comp.id, "2"));
        var kdv = (k1 || 0) - (k2 || 0);
        comp.state.on = Math.abs(kdv) > 1.5;
        comp.state.voltage = Math.abs(kdv);
        var rated = +((d.spec && d.spec.volts) || 5);
        if (Math.abs(kdv) > rated + 1.5) {
          warn(comp.id, d.name + " is rated " + rated + " V but is receiving about " +
            Math.abs(kdv).toFixed(1) + " V.", "warn");
        }
        if (comp.state.on && d.spec && d.spec.needsFlyback && self.running) {
          comp.state.flybackWarned = true;
        }
      }

      /* Fuse: blows once, and stays blown. */
      if (d.sim && d.sim.fuse && !comp.state.blown) {
        var fA = d.sim.fuse.a || "1";
        var fB = d.sim.fuse.b || "2";
        var fp = self.power[C.node(comp.id, fA)];
        var fg = self.rGnd[C.node(comp.id, fB)];
        var own = typeof d.sim.resistance === "function" ? Math.max(0, +d.sim.resistance(comp) || 0) : 0;
        var rating = typeof d.sim.fuse.rating === "function" ? d.sim.fuse.rating(comp) : (+d.sim.fuse.rating || 0.5);
        /* the fuse's own element resistance is part of the loop */
        var amps = (fp && fg !== undefined) ? Math.max(0, fp.v / Math.max(0.02, fp.r + fg + own)) : 0;
        comp.state.current = amps;
        if (amps > rating) {
          comp.state.blown = true;
          warn(comp.id, "Fuse blown — about " + Math.round(amps * 1000) + " mA flowed through a " +
            Math.round(rating * 1000) + " mA fuse. Find the short or overload before replacing it.", "error");
        }
      }

      if (role === "motor-driver") {
        /* Pin names come from the definition's driverPins map, so every
           H-bridge gets the same missing-supply diagnostics — not just
           the L298N, which declares no mapping and keeps its original
           wording below. */
        var dp = (d.sim && d.sim.driverPins) || {};
        var legacy = !d.sim.driverPins;
        var pVm = dp.vmot || "VMOT";
        var pLogic = dp.logic || "VCC5";
        var pGnd = dp.gnd || "GND";
        var logicMin = dp.logicMin != null ? dp.logicMin : 4.5;
        var vmot = self.voltageAt(C.node(comp.id, pVm));
        var logicV = self.voltageAt(C.node(comp.id, pLogic));
        var driverGnd = self.connectedToGround(C.node(comp.id, pGnd));
        if (self.running) {
          if (vmot === null || vmot < 2) {
            warn(comp.id, legacy
              ? "Motor supply (VS / VMOT) is missing. Connect the motor power rail before driving a motor."
              : "Motor supply (" + pVm + ") is missing. Connect the motor power rail before driving a motor.", "warn");
          }
          if (logicV === null || logicV < logicMin) {
            warn(comp.id, legacy
              ? "The L298 logic supply needs about 5 V on VCC5."
              : "The " + d.name + " logic supply needs at least " + logicMin + " V on " + pLogic + ".", "warn");
          } else if (legacy && logicV > 7) {
            warn(comp.id, "L298 logic supply exceeds the documented 7 V maximum. Use a regulated 5 V logic supply.", "error");
          }
          if (!driverGnd) warn(comp.id, "Motor driver ground is missing. The Arduino and motor supply must share a common ground.", "warn");
          if (dp.standby) {
            var stbyV = self.voltageAt(C.node(comp.id, dp.standby));
            if (stbyV !== null && stbyV <= 1.5) {
              warn(comp.id, d.name + " " + dp.standby + " is low — pull it high or the bridges stay off.", "warn");
            }
          }
        }
      }

      if (role === "stepper-driver" && self.running) {
        /* RESET and SLEEP must be tied high on real hardware. The solver
           stays lenient (warn, don't disable) so older circuits wired
           without them keep running. */
        var sp = (d.sim && d.sim.stepper) || {};
        var floating = ["rst", "slp"].map(function (k) { return sp[k]; }).filter(function (pin) {
          return pin && (d.pins || []).some(function (p) { return p.id === pin; }) &&
            self.voltageAt(C.node(comp.id, pin)) === null;
        });
        if (floating.length) {
          warn(comp.id, d.name + " has floating " + floating.join(" / ") +
            " — on real hardware RESET and SLEEP must be tied high or the driver stays off.", "warn");
        }
      }

      if (role === "servo") {
        var sigNode = C.node(comp.id, "SIG");
        var angle = null;
        Object.keys(self.servos).forEach(function (pin) {
          if (self.mcu && C.node(self.mcu.id, pin) === sigNode) angle = self.servos[pin];
        });
        /* A PCA9685 (or similar) drives the signal over I²C rather
           than from a GPIO, so its channel outputs count too. */
        if (angle === null) {
          self.components.forEach(function (drv) {
            var dd = L.get(drv.type);
            if (!dd || !dd.sim || dd.sim.role !== "servo-driver") return;
            if (!drv.state || !drv.state.channels) return;
            (dd.pins || []).forEach(function (p) {
              if (p.type !== "servo-out") return;
              if (C.node(drv.id, p.id) !== sigNode) return;
              var a = drv.state.channels[p.id];
              if (a != null) angle = a;
            });
          });
        }
        /* Whether a live signal is driving the shaft right now — the
           snapshot reader reports an uncommanded servo as resting, not
           as holding a position nothing ordered. */
        comp.state.commanded = angle !== null;
        if (angle !== null) {
          comp.state.angle = angle;
          comp.props.angle = angle;
        } else {
          comp.state.angle = comp.props.angle;
        }
        var powered = self.voltageAt(C.node(comp.id, "VCC"));
        var servoGnd = self.connectedToGround(C.node(comp.id, "GND"));
        if (angle !== null && (powered === null || powered < 4 || !servoGnd)) {
          warn(comp.id, "Servo signal received but its 5 V / GND wires aren't both connected — it can't move.", "warn");
        } else if (powered !== null && powered > 6.5) {
          warn(comp.id, "SG90 supply is about " + powered.toFixed(1) + " V — use a regulated 4.8–6 V supply for this educational model.", "error");
        }
      }

      if (role === "lcd" || role === "tm1637" || role === "oled" || role === "matrix") {
        /* both rails matter: an LCD with VCC but no ground is not on */
        var lv = self.voltageAt(C.node(comp.id, "VCC"));
        var lg = self.connectedToGround(C.node(comp.id, "GND"));
        comp.state.power = lv !== null && lv > 3 && lg;
      }

      if (role === "relay") {
        /* contact state is produced by the switch pass in solve() */
        var relayV = self.voltageAt(C.node(comp.id, "VCC"));
        var relayG = self.connectedToGround(C.node(comp.id, "GND"));
        comp.state.engaged = !!comp.state.closed;
        comp.state.coilPowered = !!(relayG && relayV !== null && relayV > 3.5);
      }

      if (role === "stepper") {
        var stepV = self.voltageAt(C.node(comp.id, "VCC"));
        var stepG = self.connectedToGround(C.node(comp.id, "GND"));
        var activeInputs = ["IN1", "IN2", "IN3", "IN4"].map(function (pin) {
          var vv = self.voltageAt(C.node(comp.id, pin));
          return vv !== null && vv > 2.5 ? 1 : 0;
        });
        var pattern = activeInputs.join("");
        if (stepV !== null && stepV > 3.5 && stepG && pattern !== "0000") {
          if (comp.state.lastPattern !== pattern) comp.state.phase = ((comp.state.phase || 0) + 11.25) % 360;
          comp.state.lastPattern = pattern;
        }
        comp.state.activeInputs = activeInputs;
      }

      if (role === "stepper-motor") {
        /* The coils are driven in a four-state pattern, so the rotor's
           *electrical* angle repeats every four steps. A real rotor
           keeps turning, so the position is integrated from each
           pattern transition rather than read from the phase. */
        var ca = (self.voltageAt(C.node(comp.id, "1")) || 0) - (self.voltageAt(C.node(comp.id, "2")) || 0);
        var cb = (self.voltageAt(C.node(comp.id, "3")) || 0) - (self.voltageAt(C.node(comp.id, "4")) || 0);
        var energised = Math.abs(ca) > 1 || Math.abs(cb) > 1;
        comp.state.energised = energised;
        comp.state.coilA = ca;
        comp.state.coilB = cb;
        comp.state.torque = Math.round(Math.hypot(ca, cb) / 12 * 40) / 10;

        var phase = null;
        if (Math.abs(ca) > 1 && Math.abs(cb) > 1) {
          if (ca > 0 && cb > 0) phase = 0;
          else if (ca < 0 && cb > 0) phase = 1;
          else if (ca < 0 && cb < 0) phase = 2;
          else phase = 3;
        }
        comp.state.phase = phase;

        var perStep = 360 / (+((d.spec && d.spec.steps) || 200));

        /* If a STEP/DIR driver is wired to these coils, take the
           position straight from its step counter. Integrating phase
           transitions instead would miss every step a sketch takes
           between two frames — `for (i=0;i<200;i++) step()` would
           otherwise look like no movement at all. */
        var driver = null;
        self.components.forEach(function (other) {
          if (driver || other === comp) return;
          var od = L.get(other.type);
          if (!od || !od.sim || !od.sim.stepper) return;
          var sp = od.sim.stepper;
          if (C.node(other.id, sp.coils[0][0]) === C.node(comp.id, "1") ||
              C.node(other.id, sp.coils[1][0]) === C.node(comp.id, "3")) driver = other;
        });

        if (driver) {
          comp.state.drivenBy = driver.id;
          comp.state.angle = (((driver.state.steps || 0) * perStep) % 360 + 360) % 360;
        } else if (phase !== null) {
          /* no recognisable driver: integrate the pattern transitions */
          comp.state.drivenBy = null;
          if (comp.state.lastPhase === undefined) {
            comp.state.lastPhase = phase;
            comp.state.angle = comp.state.angle || 0;
          } else if (phase !== comp.state.lastPhase) {
            var raw = (phase - comp.state.lastPhase + 4) % 4;
            var delta = raw === 3 ? -1 : raw;
            comp.state.angle = ((comp.state.angle || 0) + delta * perStep + 360) % 360;
            comp.state.lastPhase = phase;
          }
        }
        var stepV = Math.max(Math.abs(ca), Math.abs(cb));
        if (stepV > 15) warn(comp.id, "This stepper is being driven at " + stepV.toFixed(1) + " V — use a current-limited driver.", "warn");
      }

      if (role === "pir") comp.state.motion = !!comp.props.motion;
      if (role === "hall") comp.state.magnet = !!comp.props.magnet;
      if (role === "reed") comp.state.magnet = !!comp.props.magnet;
      if (role === "tilt") comp.state.tilted = !!comp.props.tilted;

      if (role === "transistor" || role === "mosfet") {
        var vg = self.voltageAt(C.node(comp.id, role === "mosfet" ? "G" : "B"));
        comp.state.saturated = !!comp.state.closed;
        comp.state.vControl = vg;
        if (role === "transistor" && vg !== null && vg > 2 && self.running) {
          var baseR = self.rGnd[C.node(comp.id, "B")];
          var baseP = self.power[C.node(comp.id, "B")];
          if (baseP && baseR !== undefined && (baseP.r + baseR) < 40) {
            warn(comp.id, "The transistor base is driven straight from a pin with no series resistor — " +
              "the base-emitter junction would clamp the pin. Add 1 kΩ in series.", "error");
          }
        }
      }

      if (role === "capacitor" && comp.props && comp.props.polarized !== false) {
        var vPlus = self.voltageAt(C.node(comp.id, "+"));
        var vMinus = self.voltageAt(C.node(comp.id, "-"));
        comp.state.reversed = vPlus !== null && vMinus !== null && vMinus - vPlus > 0.6;
        if (comp.state.reversed) {
          warn(comp.id, "This electrolytic capacitor is reverse-biased — it is polarized and can vent or fail. " +
            "The stripe marks the negative lead.", "error");
        }
      }

      if (role === "ultrasonic") {
        comp.state.powered = !!comp.state.powered;
      }

      if (role === "neopixel") {
        comp.state.powered = !!(comp.state.powered && (comp.state.pixels || []).length);
      }

      /* Generic powered-module supply diagnostics for anything that
         declares a supply and is not already covered above. */
      if (d.sim.supply && d.sim.supply.gnd && self.running) {
        var covered = {
          "motor-driver": 1, servo: 1, lcd: 1, tm1637: 1, oled: 1, matrix: 1,
          relay: 1, stepper: 1, neopixel: 1
        }[role];
        if (!covered) {
          var vccPin = d.sim.supply.vcc;
          var vcc = self.voltageAt(C.node(comp.id, vccPin));
          var gndOk = self.connectedToGround(C.node(comp.id, d.sim.supply.gnd));
          if (vcc === null || vcc < (d.sim.supply.min != null ? d.sim.supply.min : 3)) {
            warn(comp.id, d.name + " has no supply voltage — connect " + vccPin +
              " to the appropriate supply and " + d.sim.supply.gnd + " to ground.", "warn");
          } else if (!gndOk) {
            warn(comp.id, d.name + " is missing its ground connection.", "warn");
          }
        }
      }

      if (role === "button") {
        comp.state.pressed = !!(comp.state.pressed || comp.props.pressed);
      }
    });

    /* MCU sanity checks. Limits are declared by each board definition so
       3.3 V boards are not incorrectly diagnosed as 5 V Arduinos. */
    if (this.mcu) {
      var boardName = (this.mcuDef && this.mcuDef.name) || "the board";
      var mcuSpec = (this.mcuDef && this.mcuDef.sim && this.mcuDef.sim.mcu) || {};
      var recommendedSourceMa = +mcuSpec.gpioRecommendedSourceMa || 20;
      var absoluteMaxSourceMa = +mcuSpec.gpioAbsoluteMaxSourceMa || 40;
      var gpioMaxVoltage = +mcuSpec.gpioMaxVoltage || this.logicV;
      var inputOnlyPins = mcuSpec.inputOnlyPins || [];

      Object.keys(this.pinModes).forEach(function (pin) {
        if (!self.pinExists(pin)) {
          warn(self.mcu.id, "Pin " + pin + " does not exist on " + boardName +
            ". Check the pinout — writing to a missing pin does nothing on real hardware.", "error");
        }
        if (self.pinModes[pin] === "OUTPUT" && inputOnlyPins.indexOf(pin) !== -1) {
          warn(self.mcu.id, "Pin " + pin + " on " + boardName +
            " is input-only and cannot drive an LED, motor driver, or other output.", "error");
        }
      });

      (this.mcuDef.pins || []).forEach(function (pinDef) {
        if (!pinDef || /^(power|gnd)$/i.test(pinDef.type || "")) return;
        var pin = pinDef.id;
        if (self.pinModes[pin] === "OUTPUT") return;
        var voltage = self.voltageAt(C.node(self.mcu.id, pin));
        if (voltage !== null && voltage > gpioMaxVoltage + 0.1) {
          warn(self.mcu.id, "Pin " + pin + " is receiving " + voltage.toFixed(1) + " V, but " + boardName +
            " GPIO is limited to about " + gpioMaxVoltage.toFixed(1) + " V. Add a level shifter or voltage divider.", "error");
        }
      });

      Object.keys(this.pinDrive).forEach(function (pin) {
        if (self.pinModes[pin] && self.pinModes[pin] !== "OUTPUT") {
          warn(self.mcu.id, "Pin " + pin + " is written to but was configured as " +
            self.pinModes[pin] + " — call pinMode(" + pin.replace(/^[A-Za-z]+/, "") + ", OUTPUT).", "warn");
        }
        if (self.pinDrive[pin] <= 2.5) return;

        var node = C.node(self.mcu.id, pin);
        var rg = self.rGnd[node];
        if (rg === undefined) return;

        /* The driving pin is itself a source, so `power[node].r` is
           always 0 — the return path resistance is the only meaningful
           measure of how much current the pin is actually sourcing. */
        if (rg < 5) {
          warn(self.mcu.id, "Pin " + pin + " is driven HIGH but shorted straight to GND — this would damage the board.", "error");
          return;
        }
        var mA = Math.round((self.pinDrive[pin] / Math.max(rg, 0.5)) * 1000);
        if (mA > absoluteMaxSourceMa) {
          warn(self.mcu.id, "Pin " + pin + " is sourcing about " + mA +
            " mA. " + boardName + " GPIO should not exceed " + absoluteMaxSourceMa +
            " mA in this simulator — use a transistor or a driver.", "error");
        } else if (mA > recommendedSourceMa) {
          warn(self.mcu.id, "Pin " + pin + " is sourcing about " + mA +
            " mA, above the " + recommendedSourceMa + " mA recommended GPIO load for " + boardName +
            ". It may work briefly, but use a driver for anything continuous.", "warn");
        }
      });
    }

    /* Collapse duplicate diagnostics and cap how many one component can
       produce. A 7-segment display would otherwise report the same
       missing-resistor problem eight times, and a mis-wired motor driver
       can flood the checks panel with one warning per channel. */
    var seen = {};
    var perComp = {};
    this.warnings = this.warnings.filter(function (w) {
      var key = (w.comp || "-") + "|" + w.level + "|" + w.msg;
      if (seen[key]) return false;
      seen[key] = true;
      var ck = w.comp || "-";
      perComp[ck] = (perComp[ck] || 0) + 1;
      return perComp[ck] <= 3;
    });

    return this.warnings;
  };

  /* ---------- MCU I/O surface (used by the Arduino runtime) ------ */

  Simulator.prototype.io = function () {
    var self = this;

    /* A HIGH on a shift register's latch pin copies the staged byte
       to the outputs, exactly like a real 74HC595. A rising edge on a
       stepper driver's STEP pin advances the step counter, which is
       what actually turns the motor. */
    function recordWrite(pin, level) {
      if (self.circuit && self.mcu) {
        var pinNode = self.circuit.node(self.mcu.id, self.pinName(pin));
        self.components.forEach(function (comp) {
          var d = lib().get(comp.type);
          if (!d || !d.sim || !d.sim.stepper) return;
          var sp = d.sim.stepper;
          comp.state = comp.state || {};
          if (self.circuit.node(comp.id, sp.dir) === pinNode) {
            comp.state.dir = level ? 1 : -1;
          }
          if (self.circuit.node(comp.id, sp.step) === pinNode && level && !comp.state.__stepHigh) {
            comp.state.steps = (comp.state.steps || 0) + (comp.state.dir || 1);
          }
          if (self.circuit.node(comp.id, sp.step) === pinNode) comp.state.__stepHigh = !!level;
        });

        /* HC-SR04: remember a rising edge on TRIG so pulseIn() can only
           answer a real trigger pulse (see io.pulseIn). */
        self.modulesOf("ultrasonic", [pin]).forEach(function (comp) {
          comp.state = comp.state || {};
          if (self.circuit.node(comp.id, "TRIG") === pinNode) {
            if (level && !comp.state.__trigHigh) comp.state.__trigged = true;
            comp.state.__trigHigh = !!level;
          }
        });

        /* 74HC595 bit-banging: shift the data level in on each clock
           rising edge, stage Q0 first — the same convention shiftOut()
           and the latch copy below already use. */
        self.modulesOf("shift-register", [pin]).forEach(function (comp) {
          var d = lib().get(comp.type);
          var sd = (d && d.sim) || {};
          comp.state = comp.state || {};
          comp.state._stages = comp.state._stages || [0, 0, 0, 0, 0, 0, 0, 0];
          if (self.circuit.node(comp.id, sd.dataPin || "DS") === pinNode) {
            comp.state.__dataLevel = level ? 1 : 0;
          }
          if (self.circuit.node(comp.id, sd.clockPin || "SHCP") === pinNode) {
            if (level && !comp.state.__clockHigh) {
              for (var si = 7; si > 0; si--) comp.state._stages[si] = comp.state._stages[si - 1];
              comp.state._stages[0] = comp.state.__dataLevel || 0;
              var packed = 0;
              for (var sj = 0; sj < 8; sj++) packed |= (comp.state._stages[sj] & 1) << (7 - sj);
              comp.state.shift = packed;
            }
            comp.state.__clockHigh = !!level;
          }
        });
      }

      var latches = self.modulesOf("shift-register", self.circuit ? [pin] : []);
      latches.forEach(function (comp) {
        var d = lib().get(comp.type);
        var latchPin = (d.sim && d.sim.latchPin) || "STCP";
        var p = (d.pins || []).filter(function (x) { return x.id === latchPin; })[0];
        if (!p) return;
        /* with a solved graph, only latch the chip this pin really feeds */
        if (self.circuit && self.mcu) {
          var latchNode = self.circuit.node(comp.id, latchPin);
          if (latchNode !== self.circuit.node(self.mcu.id, self.pinName(pin))) return;
        }
        if (level) {
          comp.state = comp.state || {};
          comp.state.bits = comp.state.shift || 0;
        }
      });
    }

    function dhtTargets(pin) {
      var a = self.modulesOf("dht11", [pin]);
      var b = self.modulesOf("dht22", [pin]);
      return a.concat(b);
    }

    return {
      pinMode: function (p, mode) {
        self.pinModes[self.pinName(p)] = mode;
      },
      digitalWrite: function (p, val) {
        var pin = self.pinName(p);
        self.pinDrive[pin] = val ? self.logicV : 0;
        self.pinPWM[pin] = val ? 255 : 0;
        recordWrite(pin, val ? 1 : 0);
      },
      analogWrite: function (p, val) {
        var pin = self.pinName(p);
        var duty = Math.max(0, Math.min(255, val | 0));
        if (!self.pinSupportsPWM(pin)) {
          /* AVR Arduino cores treat analogWrite on a non-PWM digital pin as
             an ordinary HIGH/LOW write. Representing it as a fractional
             voltage made LEDs dim on pins that cannot physically PWM. */
          var level = duty >= 128 ? 255 : 0;
          self.pinPWM[pin] = level;
          self.pinDrive[pin] = level ? self.logicV : 0;
          if (!self.pinModes[pin]) self.pinModes[pin] = "OUTPUT";
          self.runtimeWarning("pwm:" + pin,
            "Pin " + pin + " does not provide hardware PWM on " +
            ((self.mcuDef && self.mcuDef.name) || "this board") +
            "; analogWrite() behaves as a digital " + (level ? "HIGH" : "LOW") + " output.");
          return;
        }
        self.pinPWM[pin] = duty;
        self.pinDrive[pin] = (duty / 255) * self.logicV;
        if (!self.pinModes[pin]) self.pinModes[pin] = "OUTPUT";
      },
      digitalRead: function (p) {
        var pin = self.pinName(p);
        if (!self.mcu || !self.circuit) return 0;
        var node = self.circuit.node(self.mcu.id, pin);
        var v = self.voltageAt(node);
        if (v === null) {
          if (self.pinModes[pin] === "INPUT_PULLUP") return 1;
          return 0;
        }
        return v > self.logicV * 0.5 ? 1 : 0;
      },
      analogRead: function (p) {
        var pin = self.analogPinName(p);
        if (!self.mcu || !self.circuit) return 0;
        var node = self.circuit.node(self.mcu.id, pin);
        var v = self.voltageAt(node);
        if (v === null) return 0;
        return Math.max(0, Math.min(self.adcMax, Math.round((v / self.logicV) * self.adcMax)));
      },
      pulseIn: function (p, state, timeout) {
        /* HC-SR04 echo: duration µs = distance(cm) × 58 */
        var pin = self.pinName(p);
        if (!self.mcu || !self.circuit) return 0;
        var node = self.circuit.node(self.mcu.id, pin);
        var found = 0;
        self.components.forEach(function (c) {
          if (c.type !== "ultrasonic") return;
          if (!c.state || !c.state.powered) return;
          if (self.circuit.node(c.id, "ECHO") !== node) return;
          if (!c.state.__trigged) return;
          c.state.__trigged = false;
          c.state.active = true;
          found = Math.round((+c.props.distance || 25) * 58);
        });
        return found;
      },
      shiftOut: function (dataPin, clockPin, bitOrder, value) {
        var targets = self.modulesOf("shift-register", [dataPin, clockPin]);
        if (!targets.length) targets = self.modulesOf("shift-register", []);
        var byte = (+value || 0) & 255;
        targets.forEach(function (comp) {
          comp.state = comp.state || {};
          comp.state.shift = byte;
          comp.state.shiftOrder = bitOrder === "LSBFIRST" ? "LSB" : "MSB";
          comp.state._stages = [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return (byte >> (7 - i)) & 1; });
        });
      },
      servoWrite: function (p, angle) {
        self.servos[self.pinName(p)] = Math.max(0, Math.min(180, angle));
      },
      servoAttach: function (p) {
        self.servos[self.pinName(p)] = self.servos[self.pinName(p)] || 90;
      },
      tone: function (p, freq) { self.tones[self.pinName(p)] = freq || 1000; },
      noTone: function (p) { delete self.tones[self.pinName(p)]; },

      lcdPrint: function (line1, line2) {
        self.components.forEach(function (c) {
          if (c.type !== "lcd1602") return;
          c.state = c.state || {};
          if (line1 !== undefined) c.state.line1 = line1;
          if (line2 !== undefined) c.state.line2 = line2;
        });
      },

      tmDisplay: function (clkPin, value) {
        var targets = self.modulesOf("tm1637", [clkPin]);
        if (!targets.length) targets = self.modulesOf("tm1637", []);
        targets.forEach(function (c) {
          c.state = c.state || {};
          c.state.value = value === null || value === undefined ? "" : String(Math.max(0, Math.min(9999, +value || 0))).padStart(4, "0");
        });
      },

      oledPrint: function (lines) {
        self.components.forEach(function (c) {
          var d = lib().get(c.type);
          if (!d || d.sim.role !== "oled") return;
          c.state = c.state || {};
          c.state.lines = lines.slice();
        });
      },

      matrixWrite: function (row, col, on) {
        var targets = self.modulesOf("matrix", []);
        targets.forEach(function (c) {
          c.state = c.state || {};
          c.state.rows = c.state.rows || [];
          for (var r = 0; r < 8; r++) c.state.rows[r] = c.state.rows[r] || 0;
          if (row < 0 || row > 7 || col < 0 || col > 7) return;
          if (on) c.state.rows[row] |= (1 << (7 - col));
          else c.state.rows[row] &= ~(1 << (7 - col));
        });
      },

      matrixRow: function (row, value) {
        var targets = self.modulesOf("matrix", []);
        targets.forEach(function (c) {
          c.state = c.state || {};
          c.state.rows = c.state.rows || [];
          if (row >= 0 && row < 8) c.state.rows[row] = value & 255;
        });
      },

      matrixClear: function () {
        var targets = self.modulesOf("matrix", []);
        targets.forEach(function (c) {
          c.state = c.state || {};
          c.state.rows = [0, 0, 0, 0, 0, 0, 0, 0];
        });
      },

      dhtRead: function (pin, kind) {
        var t = dhtTargets(pin);
        if (!t.length) t = dhtTargets();
        var c = t[0];
        if (!c || !c.state || !c.state.powered) return kind === "humidity" ? 0 : 0;
        return kind === "humidity"
          ? +((c.props && c.props.humidity) != null ? c.props.humidity : 55)
          : +((c.props && c.props.temp) != null ? c.props.temp : 24);
      },

      ds18b20Read: function (pin) {
        var t = self.modulesOf("ds18b20", [pin]);
        if (!t.length) t = self.modulesOf("ds18b20", []);
        var c = t[0];
        if (!c || !c.state || !c.state.powered) return -127;
        return +((c.props && c.props.temp) != null ? c.props.temp : 25);
      },

      neopixelShow: function (pin, buf) {
        var targets = self.modulesOf("neopixel", [pin]);
        if (!targets.length) targets = self.modulesOf("neopixel", []);
        targets.forEach(function (c) {
          c.state = c.state || {};
          c.state.pixels = buf.map(function (px) { return px.slice(); });
        });
      },

      neopixelBrightness: function (pin, level) {
        var targets = self.modulesOf("neopixel", [pin]);
        if (!targets.length) targets = self.modulesOf("neopixel", []);
        targets.forEach(function (c) {
          c.state = c.state || {};
          c.state.brightness = Math.max(0, Math.min(1, (+level || 0) / 255));
        });
      },

      /* PCA9685-style 16-channel servo driver */
      servoDriverSet: function (channel, angle) {
        self.modulesOf("servo-driver", []).forEach(function (c) {
          var d = lib().get(c.type);
          var key = "CH" + channel;
          if (!(d.pins || []).some(function (p) { return p.id === key; })) return;
          c.state = c.state || {};
          c.state.channels = c.state.channels || {};
          c.state.channels[key] = Math.max(0, Math.min(180, +angle || 0));
        });
      },

      mpuRead: function (axis) {
        var t = self.modulesOf("mpu6050", []);
        var c = t[0];
        if (!c || !c.state || !c.state.powered) return 0;
        var p = c.props || {};
        var v = { ax: p.ax, ay: p.ay, az: p.az, gx: p.gx, gy: p.gy, gz: p.gz, temp: p.temp }[axis];
        return +v || 0;
      },

      luxRead: function () {
        var t = self.modulesOf("bh1750", []);
        var c = t[0];
        if (!c || !c.state || !c.state.powered) return 0;
        return +((c.props && c.props.lux) != null ? c.props.lux : 300);
      },

      /* ---------- UART modules (Bluetooth, GPS) ----------
         A module whose TX pin is wired to the pin the sketch listens
         on feeds it text, so `SoftwareSerial.read()` returns something
         real instead of nothing. The stream is finite — a simulator
         that reported "data available" forever would spin any
         `while (port.available())` loop. */
      uartText: function (pin) {
        var found = null;
        self.components.forEach(function (comp) {
          if (found) return;
          var d = lib().get(comp.type);
          if (!d || !d.sim || !d.sim.uart) return;
          if (!comp.state || !comp.state.powered) return;
          if (!self.circuit || !self.mcu) { found = comp; return; }
          var target = self.circuit.node(self.mcu.id, self.pinName(pin));
          if (self.circuit.node(comp.id, d.sim.uart.tx) === target) found = comp;
        });
        if (!found) return "";
        var spec = lib().get(found.type).sim.uart;
        var lines = typeof spec.lines === "function" ? spec.lines(found) : (spec.lines || []);
        if (!lines.length) return "";
        found.state = found.state || {};
        var i = found.state.uartIndex || 0;
        if (i >= lines.length) return "";
        found.state.uartIndex = i + 1;
        return lines[i] + "\n";
      },

      /* ---------- microSD ---------- */
      sdWrite: function (name, text) {
        var t = self.modulesOf("microsd", []);
        var c = t[0];
        if (!c || !c.state || !c.state.powered) return false;
        c.state = c.state || {};
        c.state.files = c.state.files || {};
        c.state.files[name] = (c.state.files[name] || "") + text;
        c.state.lastFile = name;
        return true;
      },
      sdRead: function (name) {
        var t = self.modulesOf("microsd", []);
        var c = t[0];
        if (!c || !c.state || !c.state.files) return "";
        return c.state.files[name] || "";
      },

      /* ---------- I²C sensors ---------- */
      vl53Read: function () {
        var c = self.modulesOf("vl53l0x", [])[0];
        if (!c || !c.state || !c.state.powered) return 8190;
        return Math.max(0, Math.round(+((c.props && c.props.distance) != null ? c.props.distance : 300)));
      },
      as5600Angle: function () {
        var c = self.modulesOf("as5600", [])[0];
        if (!c || !c.state || !c.state.powered) return 0;
        return +((c.props && c.props.angle) != null ? c.props.angle : 0);
      },
      ina219Read: function (what) {
        var c = self.modulesOf("ina219", [])[0];
        if (!c || !c.state || !c.state.powered) return 0;
        var p = c.props || {};
        var v = { bus: p.bus, shunt: p.shunt, current: p.current, power: p.power }[what];
        return +v || 0;
      },
      hx711Read: function () {
        var c = self.modulesOf("hx711", [])[0];
        if (!c || !c.state || !c.state.powered) return 0;
        return Math.round(+((c.props && c.props.grams) != null ? c.props.grams : 0) * 214);
      },

      /* ---------- PCF8574 I²C port expander ---------- */
      pcfWrite: function (bits) {
        self.modulesOf("io-expander", []).forEach(function (c) {
          c.state = c.state || {};
          c.state.bits = bits & 255;
        });
      },
      pcfRead: function () {
        var c = self.modulesOf("io-expander", [])[0];
        return c && c.state ? (c.state.bits || 0) : 0;
      }
    };
  };

  window.NXSim = window.NXSim || {};
  window.NXSim.Simulator = Simulator;
})();
