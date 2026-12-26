/* NEXORA · HC-SR04 ultrasonic distance module 3D model.
 * HC-SR04 proportions: 45 × 20 × 1.6 mm blue PCB, two 40 kHz transducer cans
 * (Ø16.2 mm, 11.6 mm deep) set 22.8 mm apart on the front face, the 4.000 MHz
 * crystal, LM324 comparator, sensitivity trimmer and SMD passives on the rear
 * face, and a four-pin VCC · TRIG · ECHO · GND header on the 2.54 mm pitch.
 * The header is drawn as a right-angle block whose pin tips leave the board
 * edge, matching the wiring geometry the 2D lab artwork exposes; can depth,
 * trimmers and passive placement are visual approximations. See
 * 3D-MODELS-NOTICE.md. This builder owns only 3D geometry — no 2D registry or
 * teaching pin is mutated.
 */
(function () {
  "use strict";
  var K = window.NXLearn && window.NXLearn.models3d;
  if (!K || typeof K.register !== "function") return;

  K.register("ultrasonic", function () {
    var m = K.createModel("HC-SR04 ultrasonic distance sensor: a transmitter and a receiver transducer sit on the front of the board, driven by an oscillator and a comparator amplifier on the back. Trigger it with a 10 µs pulse and time the echo — the simulator's cm reading is what pulseIn() would return.", [
      { label: "PCB", value: "45 × 20 × 1.6 mm" },
      { label: "Transducers", value: "2 × Ø16.2 mm · 40 kHz" },
      { label: "Can spacing", value: "22.8 mm centre-to-centre" },
      { label: "Header", value: "4-pin · 2.54 mm pitch" },
      { label: "Supply", value: "5 V · range 2–400 cm" }
    ]);
    var BOARD = [0, 3, 0], CANS = [-2, -10, 2], REAR = [0, 8, -2], HEAD = [0, 3, -7];
    var BLUE = "#1956ad", BLUE_DARK = "#134486", SILK = "#e8eef8";
    var METAL = "#b3bcc6", METAL_DARK = "#7d8791", MESH = "#4b535c";
    var LEAD_GOLD = "#c9a44b", BLACK = "#14181e", GOLD = "#c9944a";
    var ref = "US1", role = "ultrasonic";
    function tag(mesh) { mesh.ref = ref; mesh.role = role; return mesh; }
    function box(sx, sy, sz, x, y, z, color, off) { return tag(K.addBox(m, sx, sy, sz, x, y, z, color, { edge: false, explode: off || BOARD })); }
    function cyl(radius, length, axis, x, y, z, color, off, segments) {
      return tag(K.addCylinder(m, radius, length, axis, x, y, z, color, { edge: false, explode: off || BOARD, segments: segments || 24 }));
    }
    function lathe(profile, axis, x, y, z, color, off, segments) {
      return tag(K.addLathe(m, profile, axis, x, y, z, color, { edge: false, explode: off || BOARD, segments: segments || 26 }));
    }
    function label(name, x, y, z, off, extra) {
      var opts = { explode: off || BOARD };
      Object.keys(extra || {}).forEach(function (k) { opts[k] = extra[k]; });
      K.addLabel(m, name, [x, y, z], opts);
    }

    /* ---- board: 45 × 20 mm, 1.6 mm FR4 -------------------------------- */
    role = "pcb";
    box(45.0, 1.6, 20.0, 0, 0, 0, BLUE, BOARD);
    role = "silkscreen";
    K.addText(m, "HC-SR04", 0, -0.83, -8.85, 1.5, { axis: "y", color: SILK, edge: false, explode: BOARD });

    /* ---- transducer cans on the front face ----------------------------
       A real revolved can: rolled rim, straight barrel, and a face that
       closes on a Ø12.8 mm diaphragm with the mesh recessed behind it. */
    [-11.4, 11.4].forEach(function (cx, side) {
      role = side === 0 ? "transmitter" : "receiver";
      lathe([
        [-0.8, 8.1], [-2.2, 8.1], [-2.2, 8.0], [-11.8, 8.0],
        [-12.2, 7.4], [-12.4, 6.4], [-12.4, 0]
      ], "y", cx, 0, 0, METAL, CANS);
      role = side === 0 ? "transmitter-mesh" : "receiver-mesh";
      cyl(6.2, 0.12, "y", cx, -12.46, 0, METAL_DARK, CANS, 26);
      cyl(6.2, 0.1, "y", cx, -12.52, 0, MESH, CANS, 26);
      cyl(1.4, 0.14, "y", cx, -12.58, 0, "#333a42", CANS, 16);
    });
    K.addText(m, "T", -11.4, -12.62, 0.6, 1.4, { axis: "y", color: SILK, edge: false, explode: CANS });
    K.addText(m, "R", 11.4, -12.62, 0.6, 1.4, { axis: "y", color: SILK, edge: false, explode: CANS });

    /* ---- rear face: oscillator crystal, comparator, trimmer, passives --- */
    role = "crystal";
    cyl(1.6, 8.0, "z", 0, 2.4, 4.5, METAL, REAR, 20);
    cyl(1.45, 0.4, "z", 0, 2.4, 0.3, METAL_DARK, REAR, 20);
    K.addText(m, "4000", 0, 4.05, 4.5, 0.9, { axis: "y", flip: true, color: "#5c646d", edge: false, explode: REAR });
    role = "comparator";
    box(8.65, 1.5, 3.9, 0, 1.55, -4.5, BLACK, REAR);
    box(8.9, 0.5, 0.5, 0, 1.35, -3.0, "#8d949c", REAR);
    box(8.9, 0.5, 0.5, 0, 1.35, -6.0, "#8d949c", REAR);
    K.addText(m, "LM324", 0, 2.33, -4.5, 0.9, { axis: "y", flip: true, color: "#9aa3ac", edge: false, explode: REAR });
    role = "trimmer";
    box(4.0, 2.6, 4.5, -7.6, 2.1, -5.4, "#2465a8", REAR);
    cyl(1.3, 0.3, "y", -7.6, 3.5, -5.4, "#d7dbe1", REAR, 18);
    box(2.0, 0.25, 0.35, -7.6, 3.6, -5.4, "#4f5761", REAR);
    role = "smd";
    [[-20.0, 7.0], [20.0, 7.0], [-20.0, -7.4], [20.0, -7.4]].forEach(function (p) {
      box(2.2, 0.5, 1.3, p[0], 1.05, p[1], "#20262d", REAR);
      box(0.4, 0.55, 1.3, p[0] - 0.9, 1.05, p[1], "#b8bec7", REAR);
      box(0.4, 0.55, 1.3, p[0] + 0.9, 1.05, p[1], "#b8bec7", REAR);
    });

    /* ---- four-pin header on the 2.54 mm pitch -------------------------- */
    role = "header";
    box(11.6, 2.5, 2.6, 0, 2.05, -8.7, BLACK, HEAD);
    var pins = ["VCC", "TRIG", "ECHO", "GND"];
    pins.forEach(function (name, i) {
      var x = -3.81 + i * 2.54;
      role = "header-pin";
      box(0.64, 0.64, 6.5, x, 2.05, -13.25, LEAD_GOLD, HEAD);
      role = "solder-pad";
      cyl(0.85, 0.12, "y", x, 0.86, -8.7, GOLD, HEAD, 12);
      role = "header";
      label(name, x, 2.05, -16.5, HEAD, { pin: true, dx: i < 2 ? -34 : 12, dy: (i % 2 ? 12 : -6) });
    });

    /* ---- teaching labels ------------------------------------------------ */
    role = "ultrasonic";
    label("Transmitter (T) · 40 kHz", -11.4, -12.6, 8.0, CANS, { dx: -70, dy: -10 });
    label("Receiver (R) · 40 kHz", 11.4, -12.6, 8.0, CANS, { dx: 24, dy: -10 });
    label("4.000 MHz crystal", 0, 3.4, 4.5, REAR, { dx: 30, dy: -4 });
    label("LM324 comparator", 0, 3.0, -4.5, REAR, { dx: 34, dy: 12 });
    label("Sensitivity trimmer", -7.6, 4.2, -5.4, REAR, { dx: -64, dy: -8 });
    label("SMD passives", -20.0, 2.6, 7.0, REAR, { dx: -46, dy: -12 });
    label("PCB 45 × 20 × 1.6 mm", 0, -0.85, 8.0, BOARD, { dx: -6, dy: 16 });
    label("4-pin header · 2.54 mm", 4.4, 2.05, -8.7, HEAD, { dx: 26, dy: 12 });
    return m;
  });
})();
