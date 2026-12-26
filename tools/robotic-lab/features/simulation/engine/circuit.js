/* ============================================================
   NEXORA · Simulation / Circuit graph
   ------------------------------------------------------------
   Turns {components, wires} into an electrical model:

     nodes  — pins fused by wires AND by internal conductors
              (breadboard strips)
     edges  — conductive elements between nodes
              (resistors, closed switches, pot halves, coils…)
     diodes — directional elements handled by the solver, which
              promotes them to edges once they are forward biased
     sources— fixed-voltage nodes (supplies, driven MCU pins)

   Nothing here knows about pixels: geometry lives in the
   component definitions, connectivity lives here.

   Component definitions can describe their conduction
   declaratively, so new hardware needs no engine edits:

     sim: {
       resistance: function (c) { return 220; },  // two-terminal
       terminals:  ["1", "2"],                    // default
       diode:      { a: "A", k: "K", vf: 0.7 },   // directional
       outputs:    [{ pin: "OUT", v: function (c) { … } }],
       supply:     { vcc: "VCC", gnd: "GND", min: 3 }
     }

   `resistance` may return Infinity/NaN/null for "no connection"
   (open switch, unlit phototransistor, …).
   ============================================================ */

(function () {
  "use strict";

  function key(compId, pinId) { return compId + ":" + pinId; }

  /* ---------- Binary min-heap ------------------------------------
     The old solver sorted the whole frontier on every relaxation.
     With a 288-pin breadboard that is ~10^6 comparisons per spread,
     and spread() runs several times per frame — the single biggest
     reason large circuits felt sluggish. A heap makes it
     O(E log V).                                                   */

  function MinHeap() { this.a = []; }

  MinHeap.prototype.size = function () { return this.a.length; };

  MinHeap.prototype.push = function (node, d) {
    var a = this.a;
    a.push({ n: node, d: d });
    var i = a.length - 1;
    while (i > 0) {
      var p = (i - 1) >> 1;
      if (a[p].d <= a[i].d) break;
      var t = a[p]; a[p] = a[i]; a[i] = t;
      i = p;
    }
  };

  MinHeap.prototype.pop = function () {
    var a = this.a;
    var top = a[0];
    var last = a.pop();
    if (a.length) {
      a[0] = last;
      var n = a.length;
      var i = 0;
      for (;;) {
        var l = 2 * i + 1;
        var r = l + 1;
        var m = i;
        if (l < n && a[l].d < a[m].d) m = l;
        if (r < n && a[r].d < a[m].d) m = r;
        if (m === i) break;
        var t = a[m]; a[m] = a[i]; a[i] = t;
        i = m;
      }
    }
    return top;
  };

  /* ---------- Circuit ------------------------------------------- */

  function Circuit(components, wires) {
    this.components = components || [];
    this.wires = wires || [];
    this.parent = {};
    this.edges = [];
    this.diodes = [];
    this.sources = [];
    this.byId = {};
    this._adj = null;
    var self = this;
    this.components.forEach(function (c) { self.byId[c.id] = c; });
    this.build();
  }

  Circuit.prototype.find = function (k) {
    if (this.parent[k] === undefined) { this.parent[k] = k; return k; }
    while (this.parent[k] !== k) {
      this.parent[k] = this.parent[this.parent[k]];
      k = this.parent[k];
    }
    return k;
  };

  Circuit.prototype.union = function (a, b) {
    var ra = this.find(a);
    var rb = this.find(b);
    if (ra !== rb) this.parent[rb] = ra;
  };

  Circuit.prototype.node = function (compId, pinId) {
    return this.find(key(compId, pinId));
  };

  Circuit.prototype.nodeCount = function () {
    return Object.keys(this.parent).length;
  };

  /* ---------- Build the model ---------- */

  Circuit.prototype.build = function () {
    var self = this;
    var lib = window.NXData.rlComponents;

    /* every pin starts as its own node */
    this.components.forEach(function (c) {
      var d = lib.get(c.type);
      if (!d) return;
      d.pins.forEach(function (p) { self.find(key(c.id, p.id)); });
    });

    /* internal conductors — breadboard strips. Definitions historically put
       these on the component, while newer definitions keep electrical
       metadata under sim. Accept both forms. A declaration can occur in
       both places, so de-duplicate pin pairs before unioning them. */
    this.components.forEach(function (c) {
      var d = lib.get(c.type);
      if (!d) return;
      var sim = d.sim || {};
      var seen = {};
      var declarations = [d.strips, sim.strips];

      declarations.forEach(function (declaration) {
        if (!declaration) return;
        var groups = typeof declaration === "function" ? declaration(c) : declaration;
        if (!Array.isArray(groups)) return;
        groups.forEach(function (group) {
          if (!Array.isArray(group) || group.length < 2) return;
          for (var i = 1; i < group.length; i++) {
            var a = group[0];
            var b = group[i];
            if (a === undefined || b === undefined || a === b) continue;
            var pair = String(a) < String(b) ? String(a) + "\u0000" + String(b) : String(b) + "\u0000" + String(a);
            if (seen[pair]) continue;
            seen[pair] = true;
            self.union(key(c.id, a), key(c.id, b));
          }
        });
      });
    });

    /* wires */
    this.wires.forEach(function (w) {
      self.union(key(w.a.comp, w.a.pin), key(w.b.comp, w.b.pin));
    });

    /* conductive + directional elements, and fixed sources */
    this.components.forEach(function (c) { self.addElements(c); });
  };

  /* One directional element from a declarative spec. */
  Circuit.prototype.pushDiode = function (c, dd) {
    var vf = typeof dd.vf === "function" ? dd.vf(c) : (+dd.vf || 0.7);
    var zener = dd.zener ? (typeof dd.zener === "function" ? dd.zener(c) : +dd.zener) : 0;
    this.diodes.push({
      a: this.node(c.id, dd.a),
      k: this.node(c.id, dd.k),
      vf: vf,
      zener: zener,
      rOn: dd.rOn || 18,
      comp: c.id,
      kind: dd.kind || "rectifier",
      channel: dd.channel || null,
      label: dd.label || null,
      /* `conduct:false` keeps a part out of the conduction solver —
         used when its own behaviour model already accounts for the
         forward path. */
      conduct: dd.conduct !== false
    });
  };

  Circuit.prototype.addElements = function (c) {    var lib = window.NXData.rlComponents;
    var d = lib.get(c.type);
    if (!d || !d.sim) return;
    var role = d.sim.role;
    var sim = d.sim;
    var P = c.props || {};
    var n = (pin) => this.node(c.id, pin);

    /* ============================================================
       Declarative conduction. Any definition with `sim.resistance`
       or `sim.diode` is handled here, which is why new two-terminal
       hardware needs no changes in this file.
       ============================================================ */

    if (typeof sim.resistance === "function") {
      var t = sim.terminals || ["1", "2"];
      var r = sim.resistance(c);
      if (r !== null && r !== undefined && isFinite(r)) {
        this.edges.push({
          a: n(t[0]), b: n(t[1]), r: Math.max(0, +r),
          comp: c.id, kind: sim.edgeKind || role || "passive"
        });
      }
    }

    /* Declarative fixed voltage source: a solar panel, a LiPo cell, a
       regulator output used as a rail. `sim.sources` covers modules
       with more than one output (a breadboard supply has 5 V and 3V3). */
    if (sim.source || sim.sources) {
      var list = sim.sources || [sim.source];
      list.forEach((sp) => {
        var sv = typeof sp.v === "function" ? sp.v(c) : sp.v;
        if (sv === null || sv === undefined || !isFinite(sv)) return;
        this.sources.push({ node: n(sp.pin), v: Math.max(0, +sv), comp: c.id });
      });
      if (sim.ground) {
        this.sources.push({ node: n(sim.ground), v: 0, comp: c.id, ground: true });
      }
      return;
    }

    /* One directional element (diode, LED) … */
    if (sim.diode) this.pushDiode(c, sim.diode);

    /* … or several on the same package, as in a 7-segment display
       where every segment is its own diode to a shared common. */
    if (sim.diodes) sim.diodes.forEach((dd) => this.pushDiode(c, dd));

    if (sim.resistance || sim.diode || sim.diodes) return;

    /* ============================================================
       Legacy roles with bespoke wiring.
       ============================================================ */

    switch (role) {
      case "resistor":
        this.edges.push({ a: n("1"), b: n("2"), r: +P.ohms || 220, comp: c.id, kind: "resistor" });
        break;

      case "pot": {
        var total = +P.ohms || 10000;
        var pos = Math.max(0, Math.min(100, +P.position || 0)) / 100;
        /* a real pot has a small end-to-end track resistance that the
           wiper taps; modelling both halves keeps the divider honest
           at the extremes (0 % and 100 % are not open circuits) */
        this.edges.push({ a: n("1"), b: n("W"), r: Math.max(1, total * pos), comp: c.id, kind: "pot" });
        this.edges.push({ a: n("W"), b: n("3"), r: Math.max(1, total * (1 - pos)), comp: c.id, kind: "pot" });
        break;
      }

      case "ldr": {
        var light = Math.max(0, Math.min(100, +P.light || 0));
        /* 1 kΩ (bright) … 200 kΩ (dark), log-ish */
        var rl = 1000 + Math.pow(1 - light / 100, 2) * 199000;
        this.edges.push({ a: n("1"), b: n("2"), r: rl, comp: c.id, kind: "ldr" });
        break;
      }

      case "button": {
        /* real tactile switch: legs are joined in pairs, pressing bridges them */
        this.union(key(c.id, "1a"), key(c.id, "1b"));
        this.union(key(c.id, "2a"), key(c.id, "2b"));
        var pressed = (c.state && c.state.pressed) || P.pressed;
        if (pressed) {
          this.edges.push({ a: this.node(c.id, "1a"), b: this.node(c.id, "2a"), r: 0.2, comp: c.id, kind: "switch" });
        }
        break;
      }

      case "buzzer":
        this.edges.push({ a: n("+"), b: n("-"), r: 120, comp: c.id, kind: "buzzer" });
        break;

      case "motor":
        this.edges.push({ a: n("1"), b: n("2"), r: 40, comp: c.id, kind: "motor" });
        break;

      case "led": {
        /* rOn is the LED's dynamic resistance. It only becomes an edge
           once forward biased, so it completes the current path for
           anything in series with it without changing the brightness
           calculation (which uses the supply-side and return-side
           resistances, neither of which this edge sits on).
           Real forward voltage depends on colour: blue/white/green need
           more than red. The stored vf prop stays for backwards
           compatibility, but never drops below the colour's typical Vf. */
        var colorVf = { Red: 2, Orange: 2, Yellow: 2, Green: 2.2, Blue: 3, White: 3 }[(P["color"] || "Red")] || 2;
        this.diodes.push({
          a: n("A"), k: n("K"), vf: Math.max(+P.vf || 2, colorVf), rOn: 25,
          comp: c.id, kind: "led", conduct: true
        });
        break;
      }

      case "rgb":
        ["R", "G", "B"].forEach((ch) => {
          this.diodes.push({
            a: n(ch), k: n("K"), vf: ch === "R" ? 2 : 3, rOn: 25,
            comp: c.id, kind: "rgb", channel: ch, conduct: true
          });
        });
        break;

      case "battery":
        this.sources.push({ node: n("+"), v: +P.volts || 9, comp: c.id });
        this.sources.push({ node: n("-"), v: 0, comp: c.id, ground: true });
        break;

      case "supply":
        this.sources.push({ node: n("V"), v: +P.volts || 5, comp: c.id });
        this.sources.push({ node: n("G"), v: 0, comp: c.id, ground: true });
        break;

      case "ground":
        this.sources.push({ node: n("GND"), v: 0, comp: c.id, ground: true });
        break;

      case "mcu": {
        /* Board supply rails and ground pins. `sim.rails` /
           `sim.grounds` let other boards declare their own
           (ESP32 = 3V3 only, Mega = 5V + 3V3 + three grounds). */
        var self = this;
        var pinIds = {};
        (d.pins || []).forEach(function (p) { pinIds[p.id] = true; });

        (d.sim.rails || [{ pin: "5V", v: 5 }, { pin: "3V3", v: 3.3 }]).forEach(function (rail) {
          if (!pinIds[rail.pin]) return;
          self.sources.push({ node: self.node(c.id, rail.pin), v: rail.v, comp: c.id, mcu: true, rail: true });
        });

        (d.sim.grounds || ["GND", "GND1", "GND2"]).forEach(function (g) {
          if (!pinIds[g]) return;
          self.sources.push({ node: self.node(c.id, g), v: 0, comp: c.id, ground: true });
        });
        break;
      }

      case "temp":
      case "ir":
      case "pir":
      case "joystick":
      case "soil":
      case "sound":
      case "encoder":
      case "dht11":
      case "ultrasonic":
      case "lcd":
      case "tm1637":
      case "oled":
      case "matrix":
      case "neopixel":
      case "motor-driver":
      case "capacitor":
      case "stepper":
      case "shift-register":
        /* Powered modules and pin-level parts. Any outputs are
           published by the simulator's module pass once supply is
           solved, and contacts by the switch pass — so there is
           nothing to add to the static graph here. */
        break;

      case "relay":
        /* coil only — the COM/NO/NC contact is closed by the switch
           pass in the solver, which removes the old one-tick lag */
        this.edges.push({ a: n("VCC"), b: n("GND"), r: 72, comp: c.id, kind: "relay-coil" });
        break;

      case "keypad": {
        var keyMap = {
          "1": ["R1", "C1"], "2": ["R1", "C2"], "3": ["R1", "C3"], "A": ["R1", "C4"],
          "4": ["R2", "C1"], "5": ["R2", "C2"], "6": ["R2", "C3"], "B": ["R2", "C4"],
          "7": ["R3", "C1"], "8": ["R3", "C2"], "9": ["R3", "C3"], "C": ["R3", "C4"],
          "*": ["R4", "C1"], "0": ["R4", "C2"], "#": ["R4", "C3"], "D": ["R4", "C4"]
        };
        var selected = keyMap[String(P.key || "None")];
        if (selected) this.edges.push({ a: n(selected[0]), b: n(selected[1]), r: 0.2, comp: c.id, kind: "keypad" });
        break;
      }

      case "limit-switch": {
        /* Real microswitch is SPDT: COM joins NO while pressed,
           COM joins NC when released. */
        var pressed = !!(P.pressed || (c.state && c.state.pressed));
        if (pressed) {
          this.edges.push({ a: n("COM"), b: n("NO"), r: 0.05, comp: c.id, kind: "switch" });
        } else {
          this.edges.push({ a: n("COM"), b: n("NC"), r: 0.05, comp: c.id, kind: "switch" });
        }
        break;
      }

      default:
        break;
    }
  };

  /* ---------- Graph queries ---------- */

  /* Dijkstra over conductive edges → { node: minResistance } */
  Circuit.prototype.spread = function (startNodes) {
    var dist = {};
    var adj = this.adjacency();
    var heap = new MinHeap();
    var i;

    for (i = 0; i < startNodes.length; i++) {
      var s = startNodes[i];
      if (dist[s] === undefined) { dist[s] = 0; heap.push(s, 0); }
    }

    while (heap.size()) {
      var cur = heap.pop();
      if (cur.d > dist[cur.n]) continue;
      var list = adj[cur.n];
      if (!list) continue;
      for (i = 0; i < list.length; i++) {
        var e = list[i];
        var nd = cur.d + e.r;
        if (dist[e.to] === undefined || nd < dist[e.to]) {
          dist[e.to] = nd;
          heap.push(e.to, nd);
        }
      }
    }
    return dist;
  };

  Circuit.prototype.adjacency = function () {
    if (this._adj) return this._adj;
    var adj = {};
    this.edges.forEach(function (e) {
      if (e.a === e.b) return;
      if (!isFinite(e.r)) return;
      (adj[e.a] = adj[e.a] || []).push({ to: e.b, r: e.r });
      (adj[e.b] = adj[e.b] || []).push({ to: e.a, r: e.r });
    });
    this._adj = adj;
    return adj;
  };

  /* Solve the linear resistive graph with fixed-voltage sources.  The
     shortest-path maps from spread() are still useful for reachability and
     approximate current diagnostics, but they are not circuit physics: two
     parallel 1 kΩ branches must behave as 500 Ω, not as the single shortest
     1 kΩ branch.  This nodal solve supplies accurate node voltages while
     retaining the existing declarative device and diode passes. */
  Circuit.prototype.solveVoltages = function (sources) {
    var self = this;
    var nodes = Object.keys(this.parent);

    /* Fixed nodes: grounds always win, so a wired-together 5V/GND short
       cannot drag the whole ground reference up to 5 V (the diagnostics
       pass reports the conflicting sources separately). Other conflicts
       keep the legacy highest-rail behaviour. */
    var fixed = {};
    var groundLocked = {};
    (sources || []).forEach(function (src) {
      if (!src || src.node === undefined) return;
      var node = self.find(src.node);
      if (src.ground || src.v <= 0) groundLocked[node] = true;
    });
    (sources || []).forEach(function (src) {
      if (!src || src.node === undefined) return;
      var node = self.find(src.node);
      if (groundLocked[node]) { fixed[node] = 0; return; }
      var value = +src.v;
      if (!isFinite(value)) return;
      if (fixed[node] === undefined || value > fixed[node]) fixed[node] = value;
    });
    Object.keys(groundLocked).forEach(function (n) { fixed[n] = 0; });

    /* Conducting diodes become branches (a vf drop across rOn) instead
       of plain resistors, so node voltages at diode terminals stay
       honest — an LED anode reads ~vf, not I*rOn. The same edges still
       exist for the shortest-path maps. */
    var branches = [];
    this.edges.forEach(function (e) { if (e && e.kind === "diode-on") branches.push(e); });

    /* Only nodes reachable from a fixed source can have a solved
       voltage; floating islands are excluded from the matrix instead
       of inflating the elimination with singular rows. */
    var adj = {};
    this.edges.forEach(function (e) {
      if (!e || e.a === e.b) return;
      (adj[e.a] = adj[e.a] || []).push(e.b);
      (adj[e.b] = adj[e.b] || []).push(e.a);
    });
    var reachable = {};
    var stack = Object.keys(fixed);
    stack.forEach(function (n) { reachable[n] = true; });
    while (stack.length) {
      var curNode = stack.pop();
      var list = adj[curNode] || [];
      for (var li = 0; li < list.length; li++) {
        if (!reachable[list[li]]) { reachable[list[li]] = true; stack.push(list[li]); }
      }
    }

    var unknown = nodes.filter(function (n) { return fixed[n] === undefined && reachable[n]; });
    var index = {};
    unknown.forEach(function (n, i) { index[n] = i; });
    var N = unknown.length;
    var M = N + branches.length;
    var A = [], b = [];
    for (var row = 0; row < M; row++) {
      A[row] = [];
      for (var col = 0; col < M; col++) A[row][col] = 0;
      b[row] = 0;
    }

    this.edges.forEach(function (edge) {
      if (!edge || edge.a === edge.b || edge.kind === "diode-on" || !isFinite(edge.r)) return;
      var conductance = 1 / Math.max(0.000001, +edge.r);
      var ia = index[edge.a], ib = index[edge.b];
      if (ia !== undefined) A[ia][ia] += conductance;
      if (ib !== undefined) A[ib][ib] += conductance;
      if (ia !== undefined && ib !== undefined) {
        A[ia][ib] -= conductance;
        A[ib][ia] -= conductance;
      } else if (ia !== undefined && fixed[edge.b] !== undefined) {
        b[ia] += conductance * fixed[edge.b];
      } else if (ib !== undefined && fixed[edge.a] !== undefined) {
        b[ib] += conductance * fixed[edge.a];
      }
    });

    branches.forEach(function (e, bi) {
      var rIdx = N + bi;
      var m = e.breakdown ? -1 : 1;
      var drop = e.breakdown ? (+e.zener || 0) : (+e.vf || 0.7);
      function stamp(node, coeff) {
        if (node === undefined) return;
        var idx = index[node];
        if (idx !== undefined) A[rIdx][idx] += coeff;
        else if (fixed[node] !== undefined) b[rIdx] -= coeff * fixed[node];
      }
      stamp(e.a, m);
      stamp(e.k, -m);
      A[rIdx][rIdx] += -m * (+e.r || 0);
      b[rIdx] += drop;
      if (index[e.a] !== undefined) A[index[e.a]][rIdx] += 1;
      if (index[e.k] !== undefined) A[index[e.k]][rIdx] -= 1;
    });

    /* Gaussian elimination with partial pivoting. Singular rows are
       floating islands and are intentionally left unresolved. */
    for (var k = 0; k < M; k++) {
      var pivot = k;
      for (var p = k + 1; p < M; p++) {
        if (Math.abs(A[p][k]) > Math.abs(A[pivot][k])) pivot = p;
      }
      if (Math.abs(A[pivot][k]) < 1e-12) continue;
      if (pivot !== k) {
        var tr = A[k]; A[k] = A[pivot]; A[pivot] = tr;
        var tb = b[k]; b[k] = b[pivot]; b[pivot] = tb;
      }
      for (var r = k + 1; r < M; r++) {
        var factor = A[r][k] / A[k][k];
        if (Math.abs(factor) < 1e-15) continue;
        for (var c = k; c < M; c++) A[r][c] -= factor * A[k][c];
        b[r] -= factor * b[k];
      }
    }

    var vals = new Array(M);
    for (var x = M - 1; x >= 0; x--) {
      if (Math.abs(A[x][x]) < 1e-12) continue;
      var sum = b[x];
      for (var y = x + 1; y < M; y++) {
        sum -= A[x][y] * (vals[y] === undefined ? 0 : vals[y]);
      }
      var value2 = sum / A[x][x];
      if (isFinite(value2)) vals[x] = value2;
    }

    var solved = {};
    Object.keys(fixed).forEach(function (n) { solved[n] = fixed[n]; });
    unknown.forEach(function (n, i) { if (vals[i] !== undefined) solved[n] = vals[i]; });
    branches.forEach(function (e, bi) {
      e.current = vals[N + bi] === undefined ? undefined : vals[N + bi];
    });
    return solved;
  };
  /* Kept for callers that mutate edges directly */
  Circuit.prototype.buildAdj = function () {
    this._adj = null;
    return this.adjacency();
  };

  Circuit.prototype.groundNodes = function () {
    var out = [];
    this.sources.forEach(function (s) { if (s.ground) out.push(s.node); });
    return out;
  };

  /* ---------- Topological ("soft") connectivity -----------------
     Every element — resistor, motor, LED, diode — passes current in
     the forward direction, so for the question "can this node reach
     ground at all?" the *type* of element in the way does not
     matter, only whether one exists.

     The solver needs this to bias a series diode correctly. In
     `battery → diode → resistor → LED → ground` the diode's cathode
     has no resistive path to ground (the LED is not an edge until it
     lights), so the resistance map reports it as floating and the
     diode would never turn on. Reachability answers it without
     polluting any resistance value.                                */

  Circuit.prototype.softAdjacency = function (exclude) {
    if (!exclude && this._soft) return this._soft;
    var adj = {};
    function add(a, b) {
      if (a === b || a === undefined || b === undefined) return;
      (adj[a] = adj[a] || []).push(b);
      (adj[b] = adj[b] || []).push(a);
    }
    this.edges.forEach(function (e) { add(e.a, e.b); });
    this.diodes.forEach(function (d) {
      /* A diode must not count as its own path: otherwise a reverse
         biased diode would "reach supply through itself" and look
         forward biased. */
      if (d === exclude) return;
      add(d.a, d.k);
    });
    if (!exclude) this._soft = adj;
    return adj;
  };

  Circuit.prototype.softReachesAny = function (from, targets, exclude) {
    if (from === undefined || from === null) return false;
    var adj = this.softAdjacency(exclude);
    var seen = {};
    var stack = [from];
    seen[from] = true;
    while (stack.length) {
      var n = stack.pop();
      if (targets[n]) return true;
      var list = adj[n];
      if (!list) continue;
      for (var i = 0; i < list.length; i++) {
        if (!seen[list[i]]) { seen[list[i]] = true; stack.push(list[i]); }
      }
    }
    return false;
  };

  Circuit.prototype.reachesGround = function (node, exclude) {
    var gnds = {};
    var any = false;
    this.groundNodes().forEach(function (g) { gnds[g] = true; any = true; });
    if (!any) return false;
    return this.softReachesAny(node, gnds, exclude);
  };

  Circuit.prototype.reachesSupply = function (node, exclude) {
    var srcs = {};
    var any = false;
    this.sources.forEach(function (s) {
      if (s.ground || s.v <= 0) return;
      srcs[s.node] = true;
      any = true;
    });
    if (!any) return false;
    return this.softReachesAny(node, srcs, exclude);
  };

  Circuit.prototype.supplySources = function () {
    return this.sources.filter(function (s) { return !s.ground && s.v > 0; });
  };

  window.NXSim = window.NXSim || {};
  window.NXSim.Circuit = Circuit;
  window.NXSim.pinKey = key;
  window.NXSim.MinHeap = MinHeap;
})();
