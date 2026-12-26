/* ============================================================
   NEXORA AI · Robotic Lab adapter
   ------------------------------------------------------------
   The only thing in the framework that knows Robotic Lab exists.

   Two sources, both already public and already the lab's own:
     · window.NXApp.roboticLabBridge  — the control surface the lab
       controller publishes for itself (canvas, repaint, Smart Rewire,
       run/stop, diagnostics).
     · window.NXApp.RoboticLabState   — the circuit state module, which
       already validates every connection through `connectionIssue()`
       and already wraps multi-step work in one undo step through
       `transaction()`.

   Reusing both is the point: this adapter adds an AI-shaped vocabulary
   on top of behaviour that already existed, and duplicates none of it.

   It never touches SVG, DOM nodes or canvas pixels. There is no
   operation here that can move a wiring point: endpoints are only ever
   created, replaced wholesale, or removed — never nudged.

   Namespace: window.NXApp.aiActions.adapters (name "robotic-lab")
   ============================================================ */
(function () {
  "use strict";

  window.NXApp = window.NXApp || {};
  var ai = (window.NXApp.aiActions = window.NXApp.aiActions || {});

  function B() { return window.NXApp.roboticLabBridge || null; }
  function S() { return window.NXApp.RoboticLabState || null; }
  function LIB() { return (window.NXData && window.NXData.rlComponents) || null; }

  function bridgeCall(method, args, fallback) {
    var b = B();
    if (!b || typeof b[method] !== "function") return fallback;
    try {
      var out = b[method].apply(b, args || []);
      return out === undefined ? fallback : out;
    } catch (e) {
      return fallback;
    }
  }

  var adapter = {
    name: "robotic-lab",

    available: function () {
      var b = B();
      if (!b || typeof b.available !== "function") return false;
      try { return !!b.available(); } catch (e) { return false; }
    },

    /* ---------- component library ---------- */
    library: function () { return LIB(); },

    componentTypes: function () {
      var lib = LIB();
      if (!lib) return [];
      return lib.list().map(function (d) {
        return {
          type: d.id,
          name: d.name,
          category: d.cat,
          terminals: d.pins.length,
          simulation: d.simulationSupport || null
        };
      });
    },

    /* Compact, machine-readable catalog of what the lab's library ACTUALLY
       offers, grouped by category — the context that lets the AI say
       "available" or "not available" from real data instead of inventing
       hardware, AND wire a part it places in the same call: terminal ids
       travel with every entry, because a fresh build has no canvas to copy
       them from and a guessed pin is a failed action.

       Contract (Phase 1A):
       * one line per category: "Category: id — Name (terminals: A, K); …"
         (the parenthetical is omitted when a part declares no pins, so
         pin-less entries read exactly as before)
       * ids are the exact registry type ids actions accept; terminal ids
         are the exact strings `connections` accept
       * bounded: at most `maxComponents` (default 120) entries, and the
         result is hard-capped at `maxChars` (default 6000) — a category
         that would overflow is truncated with an explicit marker, never
         silently dropped
       * "" when the library is not loaded — the ABSENCE is the signal that
         availability is UNKNOWN, which the Robotic AI engine's prompt says
         explicitly. An empty string is never mistaken for an empty library. */
    catalogContext: function (opts) {
      opts = opts || {};
      var maxComponents = opts.maxComponents > 0 ? opts.maxComponents : 120;
      var maxChars = opts.maxChars > 0 ? opts.maxChars : 6000;
      var lib = LIB();
      if (!lib || typeof lib.list !== "function") return "";

      var byCat = {};
      lib.list().forEach(function (d) {
        if (!d || !d.id) return;
        var cat = d.cat || "Other";
        (byCat[cat] = byCat[cat] || []).push(d);
      });

      var total = 0;
      var available = lib.list().filter(function (d) { return d && d.id; }).length;
      var lines = [];
      var used = 0;
      // Leave room for an explicit completeness marker. Never cut a pin or id.
      var room = Math.max(0, maxChars - 220);
      Object.keys(byCat).sort().forEach(function (cat) {
        byCat[cat].forEach(function (d) {
          if (total >= maxComponents) return;
          var pins = ((d && d.pins) || []).map(function (p) { return p && p.id; })
            .filter(function (id) { return !!id; });
          var line = cat + ": " + d.id + " — " + String(d.name || d.id) +
            (pins.length ? " (terminals: " + pins.join(", ") + ")" : "");
          if (used + line.length + 1 > room) return;
          lines.push(line);
          used += line.length + 1;
          total += 1;
        });
      });

      var marker = total < available
        ? "PARTIAL catalog: " + total + "/" + available + " components. Omitted parts are UNKNOWN, not unavailable. Use robotics.search_library to check the full library."
        : "COMPLETE catalog: " + total + "/" + available + " components.";
      return (marker + "\n" + lines.join("\n")).slice(0, maxChars);
    },

    /* Search the library the same way the parts panel does, so "an LED"
       resolves to a real type id rather than a guess. */
    searchTypes: function (query) {
      var lib = LIB();
      if (!lib) return [];
      return lib.search(query).map(function (d) {
        return { type: d.id, name: d.name, category: d.cat };
      });
    },

    hasType: function (type) {
      var lib = LIB();
      return !!(lib && lib.get(type));
    },

    defaultsFor: function (type) {
      var lib = LIB();
      return lib ? lib.defaults(type) : {};
    },

    /* ---------- read ---------- */
    getCanvasState: function () {
      var s = S();
      if (!s) return null;
      var c = s.current();
      if (!c) return null;
      return { circuit: c.name, componentCount: c.components.length, wireCount: c.wires.length };
    },

    getComponents: function () { return bridgeCall("getComponents", [], []); },
    getComponent: function (id) { return bridgeCall("getComponent", [id], null); },
    getTerminals: function (id) { return bridgeCall("getTerminals", [id], null); },
    getWires: function () { return bridgeCall("getWires", [], []); },
    getCode: function () { return bridgeCall("getCode", [], ""); },
    getSimulationState: function () { return bridgeCall("getSimulationState", [], null); },

    /* Full diagnostics, including the simulator's own warnings. */
    inspectCircuit: function () { return bridgeCall("inspect", [], null); },

    /* Terminal lookup by component id + pin id, using the lab's own
       definitions. Returns null rather than guessing. */
    findTerminal: function (compId, pinId) {
      var comp = bridgeCall("getComponent", [compId], null);
      if (!comp) return null;
      return comp.terminals.filter(function (t) { return t.id === pinId; })[0] || null;
    },

    /* Why a connection would be refused, or "" when it is fine. Delegates
       to the lab's own electrical rules — the same ones a manual wire
       goes through, so an AI wire can never be legal where a hand-drawn
       one would be refused. */
    connectionIssue: function (a, b) {
      var s = S();
      if (!s) return "Robotic Lab is not available.";
      try { return s.connectionIssue(a, b) || ""; } catch (e) { return "Connection could not be checked."; }
    },

    /* Is this exact connection already present? Used to avoid duplicating
       a wire the circuit already has. */
    wireExists: function (a, b) {
      return adapter.getWires().some(function (w) {
        return (w.a.comp === a.comp && w.a.pin === a.pin && w.b.comp === b.comp && w.b.pin === b.pin) ||
               (w.a.comp === b.comp && w.a.pin === b.pin && w.b.comp === a.comp && w.b.pin === a.pin);
      });
    },

    /* ---------- write ----------
       Mutations repaint by default so a caller cannot forget to; pass
       `{ silent: true }` when building several things at once and call
       `refresh()` once at the end. */

    createComponent: function (type, x, y, opts) {
      var s = S();
      if (!s) return null;
      if (!adapter.hasType(type)) return null;
      var comp = s.addComponent(type, x, y);
      if (!opts || !opts.silent) adapter.refresh();
      return comp;
    },

    removeComponent: function (id, opts) {
      var s = S();
      if (!s || !s.component(id)) return false;
      s.removeComponent(id);
      if (!opts || !opts.silent) adapter.refresh();
      return true;
    },

    /* One undo step, because a drag is not what is happening here. */
    moveComponent: function (id, x, y, opts) {
      var s = S();
      if (!s || !s.component(id)) return false;
      s.transaction(function () { s.moveComponent(id, x, y); });
      /* Stored Smart Rewire paths are absolute canvas coordinates. Manual
         dragging repairs them on release; AI moves must do the same before
         the repaint or a routed wire remains attached to the old position. */
      bridgeCall("refreshRoutes", [], false);
      if (!opts || !opts.silent) adapter.refresh();
      return true;
    },

    /* Returns the created wire, or null. On refusal, `lastError()` says
       why — the adapter never invents a reason. */
    createWire: function (a, b, color, opts) {
      var s = S();
      if (!s) return null;
      var wire = s.addWire(a, b, color);
      if (!wire) return null;
      if (!opts || !opts.silent) adapter.refresh();
      return wire;
    },

    normalizeWireColor: function (color) {
      /* Plain names the model naturally sends ("red") resolve to hex first,
         so a schema that accepts short strings plus per-action validation
         never refuses a conventional color. Unknown values fall through to
         the hex check below and yield null (a clear error, never a guess). */
      if (typeof color === "string") {
        var named = {
          red: "#ff0000", power: "#ff0000",
          black: "#000000", dark: "#3a3f4a", ground: "#3a3f4a",
          white: "#ffffff", yellow: "#ffff00", green: "#008000",
          blue: "#0000ff", orange: "#ffa500", purple: "#800080",
          gray: "#808080", grey: "#808080", brown: "#a52a2a",
          pink: "#ffc0cb", cyan: "#00ffff"
        };
        var hit = named[color.trim().toLowerCase()];
        if (hit) return hit;
      }
      var s = S();
      if (s && typeof s.normalizeWireColor === "function") return s.normalizeWireColor(color);
      if (typeof color !== "string") return null;
      var value = color.trim().toLowerCase();
      var m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(value);
      if (!m) return null;
      return (m[1].length === 3 || m[1].length === 4) ? "#" + m[1].split("").map(function (ch) { return ch + ch; }).join("") : value;
    },

    removeWire: function (id, opts) {
      var s = S();
      if (!s || !s.wireById(id)) return false;
      s.removeWire(id);
      if (!opts || !opts.silent) adapter.refresh();
      return true;
    },

    /* Move ONE end of an existing wire to a different terminal. Validated
       by the lab with the same rules as a fresh connection. */
    updateWire: function (id, end, target, opts) {
      var s = S();
      if (!s) return false;
      var ok = s.setWireEnd(id, end, target);
      if (!opts || !opts.silent) adapter.refresh();
      return !!ok;
    },

    /* Smart Rewire. Returns { ok, changed, reason } unchanged from the
       lab, so a caller can report "already optimized" honestly. */
    autoRouteWires: function () { return bridgeCall("smartRoute", [], { ok: false, reason: "unavailable" }); },

    setWireColor: function (id, color, opts) {
      var s = S();
      if (!s) return false;
      var ok = s.setWireColor(id, color);
      if (!opts || !opts.silent) adapter.refresh();
      return !!ok;
    },

    setCode: function (code) { return bridgeCall("setCode", [code], false); },

    /* ---------- runtime ---------- */
    refresh: function () { return bridgeCall("refresh", [], false); },
    run: function () { return bridgeCall("run", [], false); },
    stop: function () { return bridgeCall("stop", [], false); },
    /* Phase 4 — pause / resume / single-step, exactly the runtime
       methods the toolbar uses. Each returns whether it actually
       did something (false when the lab is unavailable or the
       simulation is in the wrong state, e.g. pausing a stopped
       run). A `reset` operation is deliberately NOT offered: the
       simulator has no distinct reset — start() already restarts. */
    pause: function () { return bridgeCall("pause", [], false); },
    resume: function () { return bridgeCall("resume", [], false); },
    stepSimulation: function () { return bridgeCall("step", [], false); },

    /* Compact, model-facing simulation context for user-turn AI
       requests: status, board, pins, sensors, actuators,
       diagnostics, recent events and serial output — JSON, bounded
       to ~3.5k chars. "" when the lab or simulator is unavailable.
       Pure read: never solves, steps or mutates. */
    simulationContext: function () {
      var snap = null;
      try {
        snap = bridgeCall("getSimulationState", [{ compact: true }], null);
        /* Older bridges ignore the options argument and return the
           full snapshot — project it down on this side. */
        var NX = (typeof window !== "undefined" ? window.NXSim : null) || {};
        if (snap && typeof NX.slimSimulation === "function") snap = NX.slimSimulation(snap);
        if (!snap || typeof snap !== "object") return "";
        if (typeof NX.fitSimulation === "function") snap = NX.fitSimulation(snap, 3500);
        var text = JSON.stringify(snap);
        /* fitSimulation guarantees the budget; this is a last-resort
           guard that can only trigger if the reader failed to load. */
        return text.length > 4000 ? "" : text;
      } catch (e) { return ""; }
    },

    /* The reason the last connection was refused, straight from the lab. */
    lastError: function () {
      var s = S();
      return (s && s.lastConnectionError) || "";
    },

    /* ---------- undo ----------
       Delegates to the lab's own history, then repaints so the canvas
       matches the restored state. */
    canUndo: function () {
      var s = S();
      return !!(s && typeof s.canUndo === "function" && s.canUndo());
    },

    undo: function () {
      var s = S();
      if (!s || typeof s.undo !== "function") return false;
      var ok = s.undo();
      if (ok) adapter.refresh();
      return !!ok;
    },

    /* Apply a definition's default properties (an LED's colour, a
       resistor's value) to a placed component. Silently ignores unknown
       keys rather than writing junk into the project. */
    setProps: function (id, props, opts) {
      var s = S();
      if (!s || !s.component(id) || !props) return false;
      var applied = false;
      Object.keys(props).forEach(function (key) {
        if (props[key] === undefined || props[key] === null) return;
        s.setProp(id, key, props[key]);
        applied = true;
      });
      if (applied && (!opts || !opts.silent)) adapter.refresh();
      return applied;
    },

    /* ---------- project lifecycle ----------
       A project boundary is its own operation, never a side effect of
       placing parts. `createProject` leans on the lab's existing circuit
       system, which already switches the active circuit and PRESERVES the
       previous one — nothing is overwritten, so there is nothing to
       restore if the build fails. */

    createProject: function (name) {
      var s = S();
      if (!s || typeof s.newCircuit !== "function") return null;
      var circuit = s.newCircuit(String(name || "Untitled project"));
      adapter.refresh();
      return circuit ? { id: circuit.id, name: circuit.name } : null;
    },

    activeProject: function () {
      var s = S();
      if (!s) return null;
      var c = s.current();
      if (!c) return null;
      return {
        id: c.id,
        name: c.name,
        componentCount: (c.components || []).length,
        wireCount: (c.wires || []).length
      };
    },

    listProjects: function () {
      var s = S();
      if (!s || !s.state || !s.state.circuits) return [];
      return s.state.circuits.map(function (c) {
        return {
          id: c.id,
          name: c.name,
          active: c.id === s.state.activeId,
          componentCount: (c.components || []).length,
          wireCount: (c.wires || []).length
        };
      });
    },

    openProject: function (id) {
      var s = S();
      if (!s || typeof s.openCircuit !== "function") return false;
      var exists = (s.state.circuits || []).some(function (c) { return c.id === id; });
      if (!exists) return false;
      s.openCircuit(id);
      adapter.refresh();
      return true;
    },

    /* Undo a project that was just created because its build failed.
       The previous project was never touched, so switching back and
       dropping the new one restores the learner's workspace exactly. */
    discardProject: function (id, fallbackId) {
      var s = S();
      if (!s || !s.state || !s.state.circuits) return false;
      var remaining = s.state.circuits.filter(function (c) { return c.id !== id; });
      if (!remaining.length) return false;
      s.state.circuits = remaining;
      var target = remaining.some(function (c) { return c.id === fallbackId; })
        ? fallbackId
        : remaining[0].id;
      s.openCircuit(target);
      adapter.refresh();
      return true;
    },

    /* ---------- transaction support ----------
       Snapshot/restore for rollback; `transaction` for ONE undo step
       across a whole multi-wire action. */
    // Native Robotics history covers canvas only, never sketch or project CRUD.
    undoCovers: function (before, after) {
      function outsideCanvas(snap) {
        var copy = Object.assign({}, snap);
        delete copy.components;
        delete copy.wires;
        return JSON.stringify(copy);
      }
      return outsideCanvas(before) === outsideCanvas(after);
    },
    // Read the existing history head; no alternate undo stack is created.
    // Identity + head/depth detects no-op manual entries and project switches
    // that a canvas-only comparison would miss.
    historyCheckpoint: function () {
      var s = S();
      if (!s || !s.state || !Array.isArray(s.state.undoStack) || !Array.isArray(s.state.redoStack)) return null;
      // Canonical state has a monotonic revision. Keep its receipt compact:
      // executor results must not retain another canvas-sized history head.
      if (typeof s.state.historyRevision === "number") {
        return JSON.stringify({ project: s.state.activeId, revision: s.state.historyRevision });
      }
      var h = s.state.undoStack;
      return JSON.stringify({ project: s.state.activeId, depth: h.length,
        head: h.length ? h[h.length - 1] : null, redo: s.state.redoStack.length });
    },
    snapshot: function () { return bridgeCall("snapshot", [], null); },
    restore: function (snap, options) { return bridgeCall("restore", [snap, options], false); },

    transaction: function (fn) {
      var s = S();
      if (!s || typeof s.transaction !== "function") return fn();
      return s.transaction(fn);
    },

    /* ---------- domain lookups ----------
       Small, read-only helpers that turn the lab's own definitions into
       the vocabulary the actions need. They read; they never mutate. */

    /* The controller board, found the same way the simulator finds it:
       the component whose definition declares `sim.role === "mcu"`. Not
       a hardcoded Arduino type, so a Nano or a Pico works unchanged. */
    findMcu: function () {
      var lib = LIB();
      if (!lib) return null;
      return adapter.getComponents().filter(function (c) {
        var d = lib.get(c.type);
        return !!(d && d.sim && d.sim.role === "mcu");
      })[0] || null;
    },

    /* Components other than the controller. */
    peripheralComponents: function () {
      var mcu = adapter.findMcu();
      return adapter.getComponents().filter(function (c) { return !mcu || c.id !== mcu.id; });
    },

    terminalsByType: function (compId, type) {
      var comp = adapter.getComponent(compId);
      if (!comp) return [];
      return comp.terminals.filter(function (t) { return t.type === type; });
    },

    /* Is anything wired to this terminal already? */
    isTerminalConnected: function (compId, pinId) {
      return adapter.getWires().some(function (w) {
        return (w.a.comp === compId && w.a.pin === pinId) ||
               (w.b.comp === compId && w.b.pin === pinId);
      });
    },

    /* Every terminal of a type that nothing is wired to. */
    freeTerminalsByType: function (compId, type) {
      return adapter.terminalsByType(compId, type).filter(function (t) {
        return !adapter.isTerminalConnected(compId, t.id);
      });
    },

    /* Resolve a component reference from a model. Accepts, in order:
         · an existing component id
         · a component TYPE, when exactly one instance is on the canvas
       Anything else is refused with a reason. It never picks "the most
       likely" part, because wiring the wrong LED is a silent failure the
       learner would only notice from a broken circuit. */
    resolveComponent: function (ref) {
      var key = String(ref == null ? "" : ref).trim();
      if (!key) return { ok: false, reason: "No component was named." };

      var comps = adapter.getComponents();

      var byId = comps.filter(function (c) { return c.id === key; })[0];
      if (byId) return { ok: true, component: byId };

      var byType = comps.filter(function (c) { return c.type === key; });
      if (byType.length === 1) return { ok: true, component: byType[0] };
      if (byType.length > 1) {
        return {
          ok: false,
          reason: "There are " + byType.length + ' components of type "' + key +
                  '" on the canvas. Name one by its id: ' +
                  byType.map(function (c) { return c.id; }).join(", ")
        };
      }

      var byName = comps.filter(function (c) { return c.name === key; });
      if (byName.length === 1) return { ok: true, component: byName[0] };
      if (byName.length > 1) {
        return { ok: false, reason: 'More than one component is called "' + key + '". Use a component id.' };
      }

      return { ok: false, reason: 'There is no component "' + key + '" on the canvas.' };
    },

    /* Resolve a { component, terminal } endpoint in one step, so every
       wire action validates ids and pins the same way. */
    resolveEndpoint: function (endpoint) {
      if (!endpoint || !endpoint.component) {
        return { ok: false, reason: "An endpoint needs both a component and a terminal." };
      }
      var comp = adapter.resolveComponent(endpoint.component);
      if (!comp.ok) return { ok: false, reason: comp.reason };

      var terminalId = String(endpoint.terminal || "").trim();
      if (!terminalId) {
        return { ok: false, reason: 'No terminal was named on "' + comp.component.id + '".' };
      }
      var term = adapter.findTerminal(comp.component.id, terminalId);
      if (!term) {
        var available = comp.component.terminals.map(function (t) { return t.id; });
        return {
          ok: false,
          reason: 'There is no terminal "' + terminalId + '" on ' + comp.component.name + " (" +
                  comp.component.id + "). Its terminals are: " + available.join(", ")
        };
      }
      return { ok: true, component: comp.component, terminal: term };
    },

    /* ---------- geometry helpers (read-only) ----------
       Used by the planner to lay new components out without overlapping
       what is already on the canvas. Reads existing positions only. */
    boundingBox: function () {
      var comps = adapter.getComponents();
      if (!comps.length) return null;
      var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      comps.forEach(function (c) {
        minX = Math.min(minX, c.x);
        minY = Math.min(minY, c.y);
        maxX = Math.max(maxX, c.x);
        maxY = Math.max(maxY, c.y);
      });
      return { minX: minX, minY: minY, maxX: maxX, maxY: maxY };
    },

    /* A free spot to the right of everything already placed. */
    freeSpot: function (width, height) {
      var box = adapter.boundingBox();
      if (!box) return { x: 120, y: 120 };
      return { x: box.maxX + 80, y: box.minY + 40 };
    }
  };

  ai.adapters.register(adapter);
})();
