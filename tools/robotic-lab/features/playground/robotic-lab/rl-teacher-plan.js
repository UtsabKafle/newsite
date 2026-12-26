/* Teacher lessons are validated data. This module never edits a circuit. */
(function () {
  "use strict";
  var app = window.NXApp = window.NXApp || {};
  var T = app.RLTeacher = {};
  T.copy = function (value) { return JSON.parse(JSON.stringify(value)); };
  T.bridge = function () { return app.roboticLabBridge; };
  T.state = function () { return app.RoboticLabState; };
  T.adapter = function () { return app.aiActions && app.aiActions.adapters.get("robotic-lab"); };
  T.library = function () { return window.NXData && window.NXData.rlComponents; };
  T.freePosition = function (part, existing) {
    var lib = T.library(), def = lib.get(part.componentType), x = part.x, y = part.y;
    var occupied = existing.map(function (c) {
      var d = lib.get(c.type), rotated = (c.rot || 0) % 180;
      return { x: c.x, y: c.y, w: rotated ? d.h : d.w, h: rotated ? d.w : d.h };
    });
    function overlaps() { return occupied.some(function (r) {
      return x < r.x + r.w + 40 && x + def.w + 40 > r.x && y < r.y + r.h + 40 && y + def.h + 40 > r.y;
    }); }
    var attempts = 0;
    while (overlaps() && attempts++ < 120) { x += 80; if (attempts % 12 === 0) { x = 100; y += def.h + 60; } }
    if (overlaps()) throw new Error("Make room on the canvas for " + part.displayName);
    return { x: x, y: y };
  };
  T.events = function (type, detail) {
    document.dispatchEvent(new CustomEvent("rlteacher:" + type, { detail: detail || {} }));
  };
  T.snapshot = function () {
    var snap = T.bridge().snapshot();
    snap.code = T.bridge().getCode();
    return snap;
  };
  T.fingerprint = function (snap) {
    return JSON.stringify({ activeId: snap.activeId, components: snap.components.map(function (c) {
      return { id: c.id, type: c.type, x: c.x, y: c.y, rot: c.rot, props: c.props };
    }), wires: snap.wires, code: snap.code });
  };
  T.fromCanvas = function () {
    var snap = T.snapshot(), current = T.state().current(), roles = Object.create(null);
    var parts = snap.components.map(function (c, i) {
      roles[c.id] = "part-" + i;
      var def = T.library().get(c.type);
      return { role: roles[c.id], componentType: c.type, displayName: def.name,
        x: c.x, y: c.y, rot: c.rot, props: c.props,
        purpose: def.desc || "Place this part and identify its terminals." };
    });
    return T.normalize({ projectName: current.name, source: "canvas", parts: parts,
      connections: snap.wires.map(function (w) {
        return { from: { role: roles[w.a.comp], terminal: w.a.pin },
          to: { role: roles[w.b.comp], terminal: w.b.pin }, color: w.color,
          why: "Rebuild this connection from your project, then check both terminals." };
      }), code: { sketch: snap.code }, simulate: !!snap.code.trim() });
  };
  T.resolve = function (input) {
    input = input || {};
    var sources = [!!input.replayCanvas, !!input.project, !!input.parts, !!input.components].filter(Boolean).length;
    if (sources !== 1) throw new Error("Choose exactly one lesson source: current circuit, example, or custom plan.");
    if (input.replayCanvas) return T.fromCanvas();
    if (input.project) {
      var starter = (T.starters || []).find(function (p) { return p.projectId === input.project || p.projectName.toLowerCase() === String(input.project).toLowerCase(); });
      if (starter) return T.normalize(starter);
      var ai = app.aiActions;
      if (!ai || !ai.projectDefinitions) throw new Error("Choose a known example or teach the current circuit.");
      var found = ai.projectDefinitions.find(input.project);
      if (!found.ok) throw new Error(found.reason || "Choose a known example or teach the current circuit.");
      var planned = ai.projectPlanner.plan(found.definition);
      if (!planned.ok) throw new Error(planned.errors.join(" "));
      planned.source = "example";
      planned.objectives = found.definition.objectives;
      planned.difficulty = found.definition.difficulty;
      planned.expectedBehavior = found.definition.purpose;
      // Template terminal ids (D2) are wiring labels, not Arduino Uno constants.
      // Convert only generated pin declarations, leaving custom sketches intact.
      if (planned.code) planned.code.sketch = planned.code.sketch.replace(
        /^(\s*const\s+(?:int|uint8_t|byte)\s+\w+\s*=\s*)D(\d+)(\s*;)/gm, "$1$2$3");
      return T.normalize(planned);
    }
    if (input.parts) return T.normalize(input);
    if (input.components) {
      return T.normalize({ projectName: input.name || "Project from Ask", source: "ask",
        parts: input.components.map(function (c) {
          return { role: c.ref, componentType: c.type, props: c.props || {}, x: c.x, y: c.y,
            purpose: c.purpose || "Place this component and identify its terminals." };
        }), connections: input.connections || [], code: input.code ? { sketch: input.code } : null,
        simulate: !!input.code });
    }
    throw new Error("Choose a project for the lesson.");
  };
  T.normalize = function (raw) {
    var p = T.copy(raw), lib = T.library(), roles = Object.create(null), boxes = [];
    if (!lib || !p.parts || !p.parts.length) throw new Error("This project needs at least one component.");
    if (p.parts.length > 120 || (p.connections || []).length > 300) throw new Error("This lesson is too large (120 parts / 300 wires maximum).");
    p.projectName = String(p.projectName || "Circuit lesson").slice(0, 80);
    p.parts.forEach(function (part, i) {
      var role = String(part.role || ""), def = lib.get(part.componentType);
      if (!role || /^(?:__proto__|prototype|constructor)$/.test(role) || roles[role]) throw new Error("Each part needs a unique role.");
      if (!def) throw new Error("Unavailable component: " + part.componentType);
      roles[role] = part; part.role = role; part.displayName = def.name;
      part.props = part.props || {};
      var defaults = lib.defaults(part.componentType);
      Object.keys(part.props).forEach(function (key) {
        if (!Object.prototype.hasOwnProperty.call(defaults, key)) throw new Error(def.name + ": unknown setting " + key);
        var value = part.props[key];
        if (!["string", "number", "boolean"].includes(typeof value) || (typeof value === "number" && !Number.isFinite(value))) {
          throw new Error(def.name + ": invalid value for " + key);
        }
      });
      part.rot = Number(part.rot || 0);
      if (![0, 90, 180, 270].includes(part.rot)) throw new Error("Rotation must be 0, 90, 180, or 270 degrees.");
      var w = part.rot % 180 ? def.h : def.w, h = part.rot % 180 ? def.w : def.h;
      part.width = w; part.height = h;
      var x = Number.isFinite(part.x) ? part.x : 100 + (i % 3) * 320;
      var y = Number.isFinite(part.y) ? part.y : 100 + Math.floor(i / 3) * 260;
      function overlaps() { return boxes.some(function (b) {
        return x < b.x + b.w + 40 && x + w + 40 > b.x && y < b.y + b.h + 40 && y + h + 40 > b.y;
      }); }
      var tries = 0;
      while (overlaps() && tries++ < 120) { x += 80; if (tries % 12 === 0) { x = 100; y += h + 60; } }
      if (overlaps()) throw new Error("Could not find a clear position for " + def.name);
      part.x = x; part.y = y; boxes.push({ x: x, y: y, w: w, h: h });
    });
    var seen = Object.create(null);
    p.connections = (p.connections || []).map(function (c, i) {
      function end(e) {
        var role = e && (e.role || e.component), part = roles[role];
        if (!part) throw new Error("Wire " + (i + 1) + " references an unknown component.");
        var pin = e.terminal;
        if (!lib.get(part.componentType).pins.some(function (t) { return t.id === pin; })) {
          throw new Error(part.displayName + " has no terminal " + pin);
        }
        return { role: role, terminal: pin };
      }
      var from = end(c.from), to = end(c.to);
      var key = [from.role + ":" + from.terminal, to.role + ":" + to.terminal].sort().join("|");
      if (from.role === to.role && from.terminal === to.terminal) throw new Error("A terminal cannot connect to itself.");
      if (seen[key]) throw new Error("Duplicate wire: " + key);
      seen[key] = true;
      var color = c.color || (/GND|^K$|^-$/.test(to.terminal) ? "#64748b" : /5V|3V3|VCC|VIN/.test(from.terminal) ? "#ff453a" : "#2f7bf2");
      if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error("Wire colors must be six-digit hex values.");
      return { from: from, to: to, color: color, why: c.why || "Join these two terminals to complete this connection.",
        label: roles[from.role].displayName + " · " + from.terminal + " → " + roles[to.role].displayName + " · " + to.terminal };
    });
    if (p.code && typeof p.code.sketch !== "string") throw new Error("The sketch must be text.");
    p.ok = true;
    return p;
  };
  T.stepsFor = function (p) {
    var steps = [];
    p.parts.forEach(function (part) {
      steps.push({ kind: "component", phase: "Place components", part: part, label: "Place " + part.displayName,
        why: part.purpose || "Identify this part and leave room to reach its terminals." });
      var defaults = T.library().defaults(part.componentType), props = {};
      Object.keys(part.props).forEach(function (key) {
        if (JSON.stringify(defaults[key]) !== JSON.stringify(part.props[key])) props[key] = part.props[key];
      });
      if (Object.keys(props).length || part.rot) steps.push({ kind: "configure", phase: "Place components", part: part, props: props,
        label: "Set up " + part.displayName, why: "Use the orientation and settings this project requires: " +
          Object.keys(props).map(function (key) { return key + " = " + props[key]; }).join(", ") + (part.rot ? " · rotate " + part.rot + "°" : "") });
    });
    p.connections.forEach(function (c) { steps.push({ kind: "wire", phase: "Connect wires", connection: c,
      label: "Connect " + c.label, why: c.why }); });
    steps.push({ kind: "validate", phase: "Check the circuit", label: "Check every connection", why: "Verify the lesson connections and read the simulator's diagnostics before running." });
    if (p.code && p.code.sketch.trim()) {
      steps.push({ kind: "code", phase: "Load the sketch", label: "Load the matching sketch", why: p.code.note || "Check the pin declarations, setup(), and loop() against the circuit you just built." });
      steps.push({ kind: "simulate", phase: "Try the circuit", label: "Run and observe", why: "Run the real simulator. Read the serial monitor and change sensor values to test the behavior." });
    }
    return steps;
  };
})();
