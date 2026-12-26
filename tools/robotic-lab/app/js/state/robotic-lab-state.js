/* ============================================================
   NEXORA · State / Robotic Lab
   Circuits (components + wires + sketch), selection, history.
   Persisted with IndexedDB (localStorage fallback) so the lab is fully offline-capable.
   ============================================================ */

(function () {
  "use strict";

  var KEY = "nexora-roboticlab-v1";
  var DEFAULT_LAB_SETTINGS = {
    /* Fault mode is deliberately opt-out: this is an educational lab, so
       students can build a controlled bad circuit and learn from the
       simulator's diagnostics. Turning it off restores preventive wiring
       guards for normal project work. */
    faultMode: true,
    /* The UI and AI can use this shared preference to choose concise or
       detailed explanations without inventing a separate per-feature flag. */
    advancedGuidance: true
  };

  var STARTER_SKETCH =
    "// Blink an LED on pin 13.\n" +
    "// Wire: D13 → resistor → LED anode, LED cathode → GND\n\n" +
    "int led = 13;\n\n" +
    "void setup() {\n" +
    "  pinMode(led, OUTPUT);\n" +
    "  Serial.begin(9600);\n" +
    "  Serial.println(\"NEXORA sim ready\");\n" +
    "}\n\n" +
    "void loop() {\n" +
    "  digitalWrite(led, HIGH);\n" +
    "  Serial.println(\"LED on\");\n" +
    "  delay(700);\n" +
    "  digitalWrite(led, LOW);\n" +
    "  Serial.println(\"LED off\");\n" +
    "  delay(700);\n" +
    "}\n";

  function uid(p) { return p + "-" + Math.random().toString(36).slice(2, 9); }

  /* Wire colour is presentation-only, but it is persisted and can arrive
     from AI, imports, or an older local project. Keep the state boundary
     deliberately narrow: accept CSS hex colours (including the short form),
     canonicalise them to lower-case six/eight-digit hex, and reject everything
     else. */
  var DEFAULT_WIRE_COLOR = "#6a63ff";
  function normalizeWireColor(color) {
    if (typeof color !== "string") return null;
    var value = color.trim().toLowerCase();
    var m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(value);
    if (!m) return null;
    if (m[1].length === 3 || m[1].length === 4) {
      return "#" + m[1].split("").map(function (ch) { return ch + ch; }).join("");
    }
    return value;
  }

  function migrateWireColors(circuits) {
    var changed = false;
    (circuits || []).forEach(function (c) {
      (c.wires || []).forEach(function (w) {
        var clean = normalizeWireColor(w && w.color) || DEFAULT_WIRE_COLOR;
        if (!w || w.color !== clean) { if (w) w.color = clean; changed = true; }
      });
    });
    return changed;
  }

  function structurallyValidCircuits(circuits) {
    if (!Array.isArray(circuits) || !circuits.length) return false;
    return circuits.every(function (c) {
      if (!c || !c.id || !Array.isArray(c.components) || !Array.isArray(c.wires)) return false;
      var ids = {};
      for (var i = 0; i < c.components.length; i++) {
        var comp = c.components[i];
        if (!comp || !comp.id || !comp.type || ids[comp.id]) return false;
        ids[comp.id] = true;
      }
      return c.wires.every(function (w) {
        return w && w.a && w.b && ids[w.a.comp] && ids[w.b.comp] && w.a.pin && w.b.pin;
      });
    });
  }

  function starterCircuit() {
    var ard = uid("c"), led = uid("c"), res = uid("c");
    return {
      id: uid("ck"),
      name: "LED Experiment",
      updated: Date.now(),
      code: STARTER_SKETCH,
      components: [
        { id: ard, type: "arduino-uno", x: 120, y: 300, rot: 0, props: {}, state: {} },
        { id: res, type: "resistor", x: 520, y: 210, rot: 0, props: { ohms: "220" }, state: {} },
        { id: led, type: "led", x: 660, y: 160, rot: 0, props: { color: "Red", vf: 2 }, state: {} }
      ],
      wires: [
        { id: uid("w"), a: { comp: ard, pin: "D13" }, b: { comp: res, pin: "1" }, color: "#ffc94d" },
        { id: uid("w"), a: { comp: res, pin: "2" }, b: { comp: led, pin: "A" }, color: "#ff6b81" },
        { id: uid("w"), a: { comp: led, pin: "K" }, b: { comp: ard, pin: "GND" }, color: "#8d94a3" }
      ]
    };
  }

  var state = {
    circuits: [],
    activeId: null,
    selection: [],
    historyRevision: 0, // session-local; never a durable operation ledger
    undoStack: [],
    redoStack: [],
    favorites: [],
    recent: [],
    usage: {},
    labSettings: Object.assign({}, DEFAULT_LAB_SETTINGS)
  };

  function load() {
    var p = null;
    if (window.NXOfflineStore && typeof window.NXOfflineStore.readSync === "function") {
      p = window.NXOfflineStore.readSync(KEY);
    } else {
      try {
        var raw = localStorage.getItem(KEY);
        p = raw ? JSON.parse(raw) : null;
      } catch (e) {}
    }
    if (p) {
      try {
        if (p && structurallyValidCircuits(p.circuits)) {
           state.circuits = p.circuits;
           var migratedColors = migrateWireColors(state.circuits);
           state.activeId = p.circuits.some(function (c) { return c.id === p.activeId; })
             ? p.activeId : p.circuits[0].id;
          state.favorites = Array.isArray(p.favorites) ? p.favorites : [];
          state.recent = Array.isArray(p.recent) ? p.recent : [];
          state.usage = p.usage && typeof p.usage === "object" ? p.usage : {};
          state.labSettings = Object.assign({}, DEFAULT_LAB_SETTINGS,
            p.labSettings && typeof p.labSettings === "object" ? p.labSettings : {});
           if (migratedColors) save();
           return;
        }
      } catch (e) {}
    }
    var c = starterCircuit();
    state.circuits = [c];
    state.activeId = c.id;
    save();
  }

  function save() {
    var payload = {
      circuits: state.circuits,
      activeId: state.activeId,
      favorites: state.favorites,
      recent: state.recent,
      usage: state.usage,
      labSettings: state.labSettings
    };
    if (window.NXOfflineStore && typeof window.NXOfflineStore.write === "function") {
      return window.NXOfflineStore.write(KEY, payload).then(function (saved) { return saved === true; }, function () { return false; });
    }
    try { localStorage.setItem(KEY, JSON.stringify(payload)); return Promise.resolve(true); }
    catch (e) { return Promise.resolve(false); }
  }

  function current() {
    return state.circuits.filter(function (c) { return c.id === state.activeId; })[0];
  }

  function snapshot() {
    var c = current();
    return JSON.stringify({ components: c.components, wires: c.wires });
  }

  /* A routed path, normalised to [[x, y], ...] or rejected.

     Accepts either [[x,y],...] or [{x,y},...] so a caller cannot get it
     wrong. Rejects anything that is not a short list of finite numbers,
     because this value arrives from a saved project file as well as
     from the router, and a bad coordinate would poison every path
     computed from it.

     The two END points keep full precision so a wire attaches to its
     terminal with no gap; interior turns are rounded to three decimals,
     which keeps a saved project compact and diffable without moving
     anything a user could see. */
  function normalizeRoute(pts) {
    if (!pts || pts.length < 2 || pts.length > 16) return null;
    var out = [];
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var x = Array.isArray(p) ? p[0] : (p && p.x);
      var y = Array.isArray(p) ? p[1] : (p && p.y);
      x = +x; y = +y;
      if (!isFinite(x) || !isFinite(y)) return null;
      var isEnd = (i === 0 || i === pts.length - 1);
      out.push(isEnd ? [x, y] : [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
    }
    return out;
  }

  var API = {
    state: state,
    load: load,
    save: save,
    uid: uid,
    normalizeWireColor: normalizeWireColor,
    current: current,
    lastConnectionError: "",

    isFavorite: function (type) { return state.favorites.indexOf(type) !== -1; },
    toggleFavorite: function (type) {
      var i = state.favorites.indexOf(type);
      if (i === -1) state.favorites.unshift(type);
      else state.favorites.splice(i, 1);
      save();
      return i === -1;
    },
    touchRecent: function (type) {
      state.recent = state.recent.filter(function (x) { return x !== type; });
      state.recent.unshift(type);
      if (state.recent.length > 18) state.recent.length = 18;
      state.usage[type] = (state.usage[type] || 0) + 1;
      save();
    },

    /* ---------- lab preferences ---------- */
    labSettings: function () { return Object.assign({}, state.labSettings); },
    setting: function (key) { return state.labSettings[key]; },
    setSetting: function (key, value) {
      if (!Object.prototype.hasOwnProperty.call(DEFAULT_LAB_SETTINGS, key)) return false;
      var next = !!value;
      if (state.labSettings[key] === next) return false;
      state.labSettings[key] = next;
      save();
      return true;
    },
    toggleSetting: function (key) {
      if (!Object.prototype.hasOwnProperty.call(DEFAULT_LAB_SETTINGS, key)) return false;
      return API.setSetting(key, !state.labSettings[key]);
    },

    /* ---------- history ---------- */
    /* Every mutating operation calls `mark()` instead of pushHistory()
       directly, so a multi-component action (rotate selection, delete
       selection, duplicate selection) records ONE undo step instead of
       one per component — which used to make a single Ctrl+Z restore
       only the last of them. */
    _txDepth: 0,
    mark: function () {
      if (API._txDepth > 0) return;
      API.pushHistory();
    },
    transaction: function (fn) {
      var outer = API._txDepth === 0;
      var before = outer ? snapshot() : null;
      var redo = outer ? state.redoStack.slice() : null;
      if (outer) API.pushHistory();
      API._txDepth += 1;
      try {
        return fn();
      } finally {
        API._txDepth -= 1;
        /* A transaction that changed nothing — a refused wire, a connection
           that already existed, a step that only read the canvas — must not
           leave a no-op entry behind: the next Undo (Ctrl+Z, or Back in a
           guided build) would appear to do nothing while the caller's
           bookkeeping moved one step back. The redo stack it cleared is
           put back for the same reason. */
        if (outer && state.undoStack.length && state.undoStack[state.undoStack.length - 1] === before && snapshot() === before) {
          state.undoStack.pop();
          if (!state.redoStack.length && redo.length) Array.prototype.push.apply(state.redoStack, redo);
        }
      }
    },
    pushHistory: function () {
      state.historyRevision += 1;
      state.undoStack.push(snapshot());
      if (state.undoStack.length > 60) state.undoStack.shift();
      state.redoStack.length = 0;
    },
    undo: function () {
      if (!state.undoStack.length) return false;
      state.historyRevision += 1;
      var c = current();
      state.redoStack.push(snapshot());
      var prev = JSON.parse(state.undoStack.pop());
      c.components = prev.components;
      c.wires = prev.wires;
      save();
      return true;
    },
    redo: function () {
      if (!state.redoStack.length) return false;
      state.historyRevision += 1;
      var c = current();
      state.undoStack.push(snapshot());
      var next = JSON.parse(state.redoStack.pop());
      c.components = next.components;
      c.wires = next.wires;
      save();
      return true;
    },
    canUndo: function () { return state.undoStack.length > 0; },
    canRedo: function () { return state.redoStack.length > 0; },

    /* ---------- circuit CRUD ---------- */
    newCircuit: function (name) {
      var c = {
        id: uid("ck"), name: name || "Untitled circuit", updated: Date.now(),
        code: STARTER_SKETCH, components: [], wires: []
      };
      state.circuits.push(c);
      state.activeId = c.id;
      state.historyRevision += 1;
      state.undoStack.length = 0;
      save();
      return c;
    },
    openCircuit: function (id) {
      state.activeId = id;
      state.selection = [];
      state.historyRevision += 1;
      state.undoStack.length = 0;
      state.redoStack.length = 0;
      save();
    },
    renameCircuit: function (id, name) {
      var c = state.circuits.filter(function (x) { return x.id === id; })[0];
      if (c) { c.name = name; c.updated = Date.now(); save(); }
    },
    duplicateCircuit: function (id) {
      var c = state.circuits.filter(function (x) { return x.id === id; })[0];
      if (!c) return null;
      var copy = JSON.parse(JSON.stringify(c));
      copy.id = uid("ck");
      copy.name = c.name + " copy";
      copy.updated = Date.now();
      /* re-id components + wires so the clone is independent */
      var map = {};
      copy.components.forEach(function (comp) {
        var nid = uid("c");
        map[comp.id] = nid;
        comp.id = nid;
      });
      copy.wires.forEach(function (w) {
        w.id = uid("w");
        w.a.comp = map[w.a.comp] || w.a.comp;
        w.b.comp = map[w.b.comp] || w.b.comp;
      });
      state.circuits.push(copy);
      state.activeId = copy.id;
      save();
      return copy;
    },
    deleteCircuit: function (id) {
      state.circuits = state.circuits.filter(function (c) { return c.id !== id; });
      if (!state.circuits.length) API.newCircuit("Untitled circuit");
      if (state.activeId === id) state.activeId = state.circuits[0].id;
      save();
    },

    /* ---------- component + wire operations ---------- */
    addComponent: function (type, x, y) {
      var lib = window.NXData.rlComponents;
      var c = current();
      var comp = {
        id: uid("c"), type: type, x: Math.round(x), y: Math.round(y), rot: 0,
        props: lib.defaults(type), state: {}
      };
      API.mark();
      c.components.push(comp);
      c.updated = Date.now();
      API.touchRecent(type);
      save();
      return comp;
    },
    removeComponent: function (id) {
      var c = current();
      API.mark();
      c.components = c.components.filter(function (x) { return x.id !== id; });
      c.wires = c.wires.filter(function (w) { return w.a.comp !== id && w.b.comp !== id; });
      state.selection = state.selection.filter(function (s) { return s !== id; });
      save();
    },
    duplicateComponent: function (id) {
      var c = current();
      var src = c.components.filter(function (x) { return x.id === id; })[0];
      if (!src) return null;
      API.mark();
      var copy = JSON.parse(JSON.stringify(src));
      copy.id = uid("c");
      copy.x += 30; copy.y += 30;
      copy.state = {};
      c.components.push(copy);
      save();
      return copy;
    },
    copySelection: function (ids) {
      var c = current();
      var selected = {};
      (ids || []).forEach(function (id) { selected[id] = true; });
      return {
        components: c.components.filter(function (x) { return selected[x.id]; }).map(function (x) { return JSON.parse(JSON.stringify(x)); }),
        wires: c.wires.filter(function (w) { return selected[w.a.comp] && selected[w.b.comp]; }).map(function (w) { return JSON.parse(JSON.stringify(w)); })
      };
    },
    pasteSelection: function (payload, dx, dy) {
      if (!payload || !payload.components || !payload.components.length) return [];
      var c = current();
      var map = {};
      var made = [];
      API.mark();
      payload.components.forEach(function (src) {
        var copy = JSON.parse(JSON.stringify(src));
        var old = copy.id;
        copy.id = uid("c");
        map[old] = copy.id;
        copy.x += dx == null ? 30 : dx;
        copy.y += dy == null ? 30 : dy;
        copy.state = {};
        c.components.push(copy);
        made.push(copy.id);
        state.usage[copy.type] = (state.usage[copy.type] || 0) + 1;
      });
      (payload.wires || []).forEach(function (src) {
        if (!map[src.a.comp] || !map[src.b.comp]) return;
        var copy = JSON.parse(JSON.stringify(src));
        copy.id = uid("w");
        copy.a.comp = map[src.a.comp];
        copy.b.comp = map[src.b.comp];
        c.wires.push(copy);
      });
      c.updated = Date.now();
      state.selection = made;
      save();
      return made;
    },
    moveComponent: function (id, x, y) {
      var comp = API.component(id);
      if (comp) { comp.x = Math.round(x); comp.y = Math.round(y); }
    },
    rotateComponent: function (id, delta) {
      var comp = API.component(id);
      if (!comp) return;
      API.mark();
      comp.rot = ((comp.rot || 0) + delta + 360) % 360;
      save();
    },
    component: function (id) {
      var c = current();
      return c ? c.components.filter(function (x) { return x.id === id; })[0] : null;
    },
    setProp: function (id, key, value) {
      var comp = API.component(id);
      if (!comp) return;
      comp.props[key] = value;
      save();
    },

    connectionIssue: function (a, b) {
      var lib = window.NXData.rlComponents;
      var ca = API.component(a && a.comp), cb = API.component(b && b.comp);
      if (!ca || !cb) return "One of the selected components no longer exists.";
      var da = lib.get(ca.type), db = lib.get(cb.type);
      var pa = da && da.pins.filter(function (p) { return p.id === a.pin; })[0];
      var pb = db && db.pins.filter(function (p) { return p.id === b.pin; })[0];
      if (!pa || !pb) return "One of the selected pins is not defined for this component.";
      if (a.comp === b.comp && a.pin === b.pin) return "A pin cannot be wired to itself.";
      if (!state.labSettings.faultMode &&
          ((pa.type === "power" && pb.type === "gnd") || (pa.type === "gnd" && pb.type === "power"))) {
        return "Directly connecting a power pin to ground would create a short circuit. Add the intended load or circuit path instead.";
      }
      return "";
    },
    addWire: function (a, b, color) {
      var c = current();
      API.lastConnectionError = API.connectionIssue(a, b);
      if (API.lastConnectionError) return null;
      var exists = c.wires.some(function (w) {
        return (w.a.comp === a.comp && w.a.pin === a.pin && w.b.comp === b.comp && w.b.pin === b.pin) ||
               (w.a.comp === b.comp && w.a.pin === b.pin && w.b.comp === a.comp && w.b.pin === a.pin);
      });
      if (exists) { API.lastConnectionError = "Those pins are already connected."; return null; }
      API.mark();
      var wire = { id: uid("w"), a: a, b: b, color: normalizeWireColor(color) || DEFAULT_WIRE_COLOR };
      c.wires.push(wire);
      c.updated = Date.now();
      save();
      return wire;
    },
    removeWire: function (id) {
      var c = current();
      API.mark();
      c.wires = c.wires.filter(function (w) { return w.id !== id; });
      save();
    },

    /* ---------- wire property editing ----------
       A wire's saved shape is `{ id, a, b, color }`, and projects
       exported before this change carry exactly those four keys. Every
       accessor below therefore treats the newer keys as optional and
       falls back to the default rather than assuming they are present —
       an old project must keep loading, and a new property must never
       be written into a payload as `undefined`.

       Colour and thickness are VISUAL ONLY. Nothing in this file and
       nothing in the simulator reads them; the electrical model builds
       its union-find from `a`/`b` alone. That separation is deliberate
       and should stay that way. */
    wireById: function (id) {
      var c = current();
      return c ? c.wires.filter(function (w) { return w.id === id; })[0] || null : null;
    },
    wireColor: function (w) {
      return normalizeWireColor(w && w.color) || DEFAULT_WIRE_COLOR;
    },
    /* Thickness is a discrete style, not a millimetre gauge, so it
       survives a schema change without reinterpreting old numbers. */
    wireThickness: function (w) {
      var t = w && w.thickness;
      return t === "thin" || t === "thick" ? t : "medium";
    },
    setWireColor: function (id, color) {
      var w = API.wireById(id);
      var next = normalizeWireColor(color);
      if (!w || !next || w.color === next) return false;
      API.mark();
      w.color = next;
      save();
      return true;
    },
    setWireThickness: function (id, t) {
      var w = API.wireById(id);
      if (!w) return false;
      var next = t === "thin" || t === "thick" ? t : "medium";
      if (API.wireThickness(w) === next && w.thickness === next) return false;
      API.mark();
      /* `medium` is the default, so store it by DELETING the key: that
         keeps a re-saved project byte-identical to one that never
         customised thickness, and keeps exports diffable. */
      if (next === "medium") delete w.thickness;
      else w.thickness = next;
      save();
      return true;
    },
    /* Move ONE end of a wire to a different terminal — this is what
       dragging an endpoint does. Validated with the same
       `connectionIssue` rules as a fresh connection, so an endpoint can
       never be dropped somewhere a new wire would have been refused,
       and it cannot land on the pin the other end already occupies. */
    setWireEnd: function (id, end, target) {
      var w = API.wireById(id);
      if (!w || (end !== "a" && end !== "b")) return false;
      var other = end === "a" ? w.b : w.a;
      if (other.comp === target.comp && other.pin === target.pin) {
        API.lastConnectionError = "A pin cannot be wired to itself.";
        return false;
      }
      var issue = API.connectionIssue(target, other);
      if (issue) { API.lastConnectionError = issue; return false; }
      var dup = current().wires.some(function (x) {
        if (x.id === id) return false;
        var xa = x.a, xb = x.b;
        return (xa.comp === target.comp && xa.pin === target.pin &&
                xb.comp === other.comp && xb.pin === other.pin) ||
               (xb.comp === target.comp && xb.pin === target.pin &&
                xa.comp === other.comp && xa.pin === other.pin);
      });
      if (dup) { API.lastConnectionError = "Those pins are already connected."; return false; }
      if (w[end].comp === target.comp && w[end].pin === target.pin) return false;
      API.mark();
      w[end] = { comp: target.comp, pin: target.pin };
      save();
      return true;
    },

    /* ---------- routed paths (Smart Rewire) ----------
       A wire may carry a `route`: the skeleton the router chose for it,
       as [[x, y], ...] from one terminal to the other. It is purely
       PRESENTATIONAL — nothing in this file, and nothing in the
       simulator, reads it. The electrical model is built from `a`/`b`
       alone, so a routed wire is the same connection it always was.

       Absent is the normal case and means "draw the default draped
       curve". Every accessor therefore tolerates a wire that has never
       been routed, which is what keeps a project saved before this
       feature existed loading unchanged. */
    wireRoute: function (w) {
      return (w && w.route) || null;
    },
    setWireRoute: function (id, pts) {
      var w = API.wireById(id);
      if (!w) return false;
      var clean = normalizeRoute(pts);
      if (!clean) {
        if (!w.route) return false;
        API.mark();
        delete w.route;
        save();
        return true;
      }
      API.mark();
      w.route = clean;
      save();
      return true;
    },
    /* Drop a wire's route. Called when its endpoints move: a skeleton is
       absolute canvas coordinates, so after a component is dragged the
       old points describe a path the wire no longer takes. Falling back
       to the draped curve is always valid, and the user can route again. */
    clearWireRoute: function (id) {
      var w = API.wireById(id);
      if (!w || !w.route) return false;
      delete w.route;
      return true;
    },
    setCode: function (code) {
      var c = current();
      if (c) {
        if (c.code !== code) state.historyRevision += 1;
        c.code = code;
        c.updated = Date.now();
      }
    },
    exportProject: function () {
      var c = current();
      return {
        schema: "nexora.robotic-lab.project",
        version: 1,
        exportedAt: new Date().toISOString(),
        project: JSON.parse(JSON.stringify(c))
      };
    },
    importProject: function (payload) {
      var lib = window.NXData.rlComponents;
      var data = typeof payload === "string" ? JSON.parse(payload) : payload;
      var src = data && data.project ? data.project : data;
      if (!src || !Array.isArray(src.components) || !Array.isArray(src.wires)) {
        throw new Error("This file is not a valid NEXORA Robotic Lab project.");
      }
      var compIds = {};
      var components = src.components.map(function (raw) {
        if (!raw || !raw.id || !lib.get(raw.type)) throw new Error("Project contains an unknown component type.");
        if (compIds[raw.id]) throw new Error("Project contains duplicate component IDs.");
        compIds[raw.id] = raw.type;
        var defaults = lib.defaults(raw.type);
        return {
          id: raw.id, type: raw.type,
          x: Number.isFinite(+raw.x) ? +raw.x : 0,
          y: Number.isFinite(+raw.y) ? +raw.y : 0,
          rot: Number.isFinite(+raw.rot) ? ((+raw.rot % 360) + 360) % 360 : 0,
          props: Object.assign(defaults, raw.props && typeof raw.props === "object" ? raw.props : {}),
          /* Simulation state is transient. Carrying it across an import
             meant an exported relay could arrive already "engaged" and a
             display could arrive holding another project's text. */
          state: {}
        };
      });
      var wirePairs = {};
      var wireIds = {};
      var wires = src.wires.map(function (w) {
        if (!w || !w.a || !w.b || !compIds[w.a.comp] || !compIds[w.b.comp]) throw new Error("Project contains a wire with a missing component.");
        var da = lib.get(compIds[w.a.comp]), db = lib.get(compIds[w.b.comp]);
        if (!da.pins.some(function (p) { return p.id === w.a.pin; }) || !db.pins.some(function (p) { return p.id === w.b.pin; })) {
          throw new Error("Project contains a wire connected to an unknown pin.");
        }
        if (w.a.comp === w.b.comp && w.a.pin === w.b.pin) {
          throw new Error("Project contains a pin wired to itself.");
        }
        if (w.id && wireIds[w.id]) throw new Error("Project contains duplicate wire IDs.");
        if (w.id) wireIds[w.id] = true;
        var left = w.a.comp + "\u0000" + w.a.pin;
        var right = w.b.comp + "\u0000" + w.b.pin;
        var pair = left < right ? left + "\u0001" + right : right + "\u0001" + left;
        if (wirePairs[pair]) throw new Error("Project contains duplicate wires between the same pins.");
        wirePairs[pair] = true;
        if (!state.labSettings.faultMode) {
          var pa = da.pins.filter(function (p) { return p.id === w.a.pin; })[0];
          var pb = db.pins.filter(function (p) { return p.id === w.b.pin; })[0];
          if ((pa.type === "power" && pb.type === "gnd") || (pa.type === "gnd" && pb.type === "power")) {
            throw new Error("Project contains a direct power-to-ground short while Fault Mode is off.");
          }
        }
        /* Rebuild the wire key by key rather than spreading `w`, so a
           project file cannot smuggle arbitrary keys — or an `undefined`
           thickness — into live state. Thickness is only carried when it
           is one of the three known values, which is also what makes a
           project saved before thickness existed import unchanged. */
        var out = { id: w.id || uid("w"), a: { comp: w.a.comp, pin: w.a.pin }, b: { comp: w.b.comp, pin: w.b.pin }, color: normalizeWireColor(w.color) || DEFAULT_WIRE_COLOR };
        if (w.thickness === "thin" || w.thickness === "thick") out.thickness = w.thickness;
        /* A routed path rides along when it is well formed. A file
           written before routing existed simply has no `route`, and one
           carrying a malformed route imports the wire UNROUTED rather
           than failing the whole project — the connection is the thing
           that matters, the path is decoration. */
        var rt = normalizeRoute(w.route);
        if (rt) out.route = rt;
        return out;
      });
      var c = {
        id: uid("ck"),
        name: String(src.name || "Imported project").slice(0, 120),
        updated: Date.now(),
        code: typeof src.code === "string" ? src.code : STARTER_SKETCH,
        components: components,
        wires: wires
      };
      state.circuits.push(c);
      state.activeId = c.id;
      state.selection = [];
      state.historyRevision += 1;
      state.undoStack.length = 0;
      state.redoStack.length = 0;
      save();
      return c;
    },
    clearCircuit: function () {
      var c = current();
      API.mark();
      c.components = [];
      c.wires = [];
      state.selection = [];
      save();
    }
  };

  window.NXApp = window.NXApp || {};
  window.NXApp.RoboticLabState = API;
})();
