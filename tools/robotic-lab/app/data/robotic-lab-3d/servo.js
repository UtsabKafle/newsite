/* NEXORA · SG90 micro servo 3D model.
 * SG90 (9 g class) proportions: 22.8 × 12.0 × 22.5 mm body, 32.5 mm mounting
 * flange with Ø2.2 mm holes 27.5 mm apart, gearbox boss and splined output
 * shaft on the standard 5.2 mm offset, single-arm horn, and the brown / red /
 * orange three-wire lead on a 2.54 mm-pitch connector. The horn follows the
 * component's simulated angle exactly like the 2D artwork. Horn hole marking,
 * lead length and connector body are visual approximations. See
 * 3D-MODELS-NOTICE.md. This builder owns only 3D geometry — no 2D registry or
 * teaching pin is mutated.
 */
(function () {
  "use strict";
  var K = window.NXLearn && window.NXLearn.models3d;
  if (!K || typeof K.register !== "function") return;

  K.register("servo", function (c) {
    var m = K.createModel("SG90 micro servo: positional motor with an integrated gearbox, driven by a 50 Hz pulse on the signal wire. Mounting flange holes take the two screws that hold it to a bracket, and the white horn is the arm that actually moves — here turned to the angle the simulator reports.", [
      { label: "Body", value: "22.8 × 12.0 × 22.5 mm" },
      { label: "Flange", value: "32.5 mm · holes Ø2.2 at 27.5 mm" },
      { label: "Output", value: "splined shaft, 5.2 mm offset" },
      { label: "Travel", value: "0–180° positional" },
      { label: "Lead", value: "brown GND · red 5 V · orange signal" }
    ]);
    var SHELL = [0, 0, -2], HORN = [0, 0, 14], SHAFT = [0, 0, 8], LEAD = [0, 0, -8];
    var BLUE = "#2178de", BLUE_DARK = "#1c67c1", BLUE_TOP = "#2b86e0";
    var METAL = "#d7dde4", METAL_DARK = "#aeb7c2", HORN_WHITE = "#f1f3f6";
    var BROWN = "#6b4a2f", RED = "#d3453f", ORANGE = "#e89a3f";
    var SHAFT_X = 5.2;
    var ref = "M1", role = "servo";
    function tag(mesh) { mesh.ref = ref; mesh.role = role; return mesh; }
    function box(sx, sy, sz, x, y, z, color, off) { return tag(K.addBox(m, sx, sy, sz, x, y, z, color, { edge: false, explode: off || SHELL })); }
    function cyl(radius, length, axis, x, y, z, color, off, segments) {
      return tag(K.addCylinder(m, radius, length, axis, x, y, z, color, { edge: false, explode: off || SHELL, segments: segments || 24 }));
    }
    function tube(outer, inner, length, axis, x, y, z, color, off, segments) {
      return tag(K.addTube(m, x, y, z, outer, inner, length, axis, color, { edge: false, explode: off || SHELL, segments: segments || 20 }));
    }
    function label(name, x, y, z, off, extra) {
      var opts = { explode: off || SHELL };
      Object.keys(extra || {}).forEach(function (k) { opts[k] = extra[k]; });
      K.addLabel(m, name, [x, y, z], opts);
    }

    /* ---- body: lower case plus the lighter gearbox section --------------- */
    role = "body";
    box(22.8, 12.0, 17.0, 0, 0, 8.5, BLUE, SHELL);
    role = "gearbox-case";
    box(22.8, 12.0, 5.5, 0, 0, 19.75, BLUE_TOP, SHELL);
    role = "stamp";
    K.addText(m, "SG90", 0, -6.03, 8.0, 2.0, { axis: "y", color: "#dbe8f7", edge: false, explode: SHELL });
    role = "mould-line";
    box(22.4, 0.3, 0.5, 0, -6.0, 12.5, BLUE_DARK, SHELL);
    box(22.4, 0.3, 0.5, 0, 6.0, 12.5, BLUE_DARK, SHELL);

    /* ---- mounting flange: 32.5 mm overall, Ø2.2 holes 27.5 mm apart ------ */
    role = "mounting-ear";
    box(4.85, 12.0, 2.5, -13.825, 0, 16.25, BLUE_DARK, SHELL);
    box(4.85, 12.0, 2.5, 13.825, 0, 16.25, BLUE_DARK, SHELL);
    [-13.75, 13.75].forEach(function (x) {
      /* a genuine open Ø2.2 mm through-hole, with the moulded boss around it */
      tube(1.85, 1.1, 2.9, "z", x, 0, 16.25, BLUE_DARK, SHELL);
    });

    /* ---- gearbox boss and splined output shaft --------------------------- */
    role = "output-boss";
    cyl(6.3, 1.8, "z", SHAFT_X, 0, 23.4, METAL, SHAFT, 26);
    cyl(3.0, 1.5, "z", SHAFT_X, 0, 25.05, METAL_DARK, SHAFT, 22);
    role = "output-spline";
    cyl(2.45, 1.2, "z", SHAFT_X, 0, 26.4, METAL, SHAFT, 22);
    cyl(1.0, 0.12, "z", SHAFT_X, 0, 27.06, "#5b636d", SHAFT, 14);

    /* ---- single-arm horn, turned to the simulated angle ------------------
       Built pointing along +x at 90°, then rotated about the shaft axis by
       (angle − 90)° — the same relationship the 2D painter uses. */
    role = "horn";
    var horn = [];
    horn.push(cyl(4.0, 2.5, "z", SHAFT_X, 0, 27.65, HORN_WHITE, HORN, 24));
    horn.push(box(14.2, 7.0, 2.5, SHAFT_X + 10.9, 0, 27.65, HORN_WHITE, HORN));
    horn.push(cyl(1.6, 0.7, "z", SHAFT_X, 0, 28.6, HORN_WHITE, HORN, 16));
    [7.0, 10.0, 13.0, 16.0].forEach(function (d) {
      horn.push(cyl(0.9, 0.18, "z", SHAFT_X + d, 0, 28.94, "#8d949c", HORN, 14));
    });
    var angle = null;
    if (c && c.state && typeof c.state.angle === "number" && isFinite(c.state.angle)) angle = c.state.angle;
    else if (c && c.props && isFinite(+c.props.angle)) angle = +c.props.angle;
    if (angle != null) {
      var sweep = (Math.max(0, Math.min(180, angle)) - 90) * Math.PI / 180;
      horn.forEach(function (mesh) { K.rotateMesh(mesh, "z", sweep, SHAFT_X, 0, 0); });
    }

    /* ---- three-wire lead and its 2.54 mm-pitch connector ---------------- */
    role = "lead";
    var WIRE_Z = [5.0, 7.0, 9.0], WIRE_Y = [-1.7, 0, 1.7], WIRE_C = [BROWN, RED, ORANGE];
    WIRE_C.forEach(function (col, i) {
      cyl(0.85, 10.6, "x", -16.7, WIRE_Y[i], WIRE_Z[i], col, LEAD, 10);
      cyl(0.85, WIRE_Z[i] + 4.2, "z", -22.0, WIRE_Y[i], (WIRE_Z[i] - 4.2) / 2, col, LEAD, 10);
    });
    role = "connector";
    box(7.5, 4.9, 2.8, -25.75, 0, -5.6, "#14181e", LEAD);
    box(1.0, 4.9, 2.8, -29.0, 0, -5.6, "#0d1116", LEAD);
    [-1.27, 0, 1.27].forEach(function (y) {
      tube(0.55, 0.35, 0.4, "x", -29.4, y, -5.6, "#c9ced6", LEAD, 12);
    });

    /* ---- teaching labels -------------------------------------------------- */
    role = "servo";
    label("Single-arm horn", SHAFT_X + 12.0, 0, 29.6, HORN, { dx: -4, dy: -18 });
    label("Output spline Ø4.9 mm", SHAFT_X, 0, 27.0, SHAFT, { dx: 40, dy: -6 });
    label("Gearbox boss", SHAFT_X - 5.6, 0, 23.4, SHAFT, { dx: -84, dy: -12 });
    label("Mounting flange 32.5 mm", -13.75, 0, 16.25, SHELL, { dx: -74, dy: 14 });
    label("Hole Ø2.2 mm · 27.5 mm apart", 13.75, 0, 16.25, SHELL, { dx: 18, dy: 16 });
    label("Body 22.8 × 12 × 22.5 mm", 0, -6.0, 4.0, SHELL, { dx: -8, dy: 18 });
    label("Brown GND · red 5 V · orange signal", -22.0, 0, -4.2, LEAD, { dx: -60, dy: -14 });
    label("GND", -29.4, -1.27, -5.6, LEAD, { pin: true, dx: -34, dy: 12 });
    label("5V", -29.4, 0, -5.6, LEAD, { pin: true, dx: -6, dy: 16 });
    label("SIG", -29.4, 1.27, -5.6, LEAD, { pin: true, dx: 12, dy: 12 });
    return m;
  });
})();
