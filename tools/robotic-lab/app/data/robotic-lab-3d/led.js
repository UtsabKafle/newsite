/* NEXORA · 5 mm through-hole LED 3D model.
 * Generic T-1¾ (5 mm) package proportions: 5.0 mm epoxy lens on a 5.9 mm
 * flanged base, 8.6 mm total body height, cathode flat milled into the flange
 * rim, 2.54 mm lead pitch, and 27/25 mm anode/cathode leads. Inside the epoxy:
 * anode post, die, bond wire and cathode anvil, i.e. the parts the lab teaches
 * polarity from. Package heights and the epoxy's translucency are visual
 * approximations of the generic T-1¾ outline; no vendor drawing was used.
 * See 3D-MODELS-NOTICE.md. This builder owns only 3D geometry — no 2D registry
 * or teaching pin is mutated.
 */
(function () {
  "use strict";
  var K = window.NXLearn && window.NXLearn.models3d;
  if (!K || typeof K.register !== "function") return;

  K.register("led", function () {
    var m = K.createModel("Generic 5 mm through-hole LED: flanged epoxy lens with a hemispherical dome, the cathode flat milled into the flange rim, and a formed lead frame — anode post, die, bond wire, cathode anvil — inside the package. The anode is the longer lead, 2.54 mm from the cathode.", [
      { label: "Lens", value: "5.0 mm (T-1¾) · flange 5.9 mm" },
      { label: "Body height", value: "8.6 mm" },
      { label: "Lead pitch", value: "2.54 mm" },
      { label: "Leads", value: "anode 27 mm · cathode 25 mm" },
      { label: "Cathode flat", value: "chord on the flange rim" }
    ]);
    var LENS = [0, 0, 13], FRAME = [0, 0, 5], LEAD = [0, 0, -6];
    var EPOXY = "#cf443e", EPOXY_DARK = "#a93833";
    var METAL = "#c3cad2", ANVIL = "#d6dce2", TIN = "#b9c1c8";
    var ref = "LED", role = "led";
    function tag(mesh) { mesh.ref = ref; mesh.role = role; return mesh; }
    function box(sx, sy, sz, x, y, z, color, off) { return tag(K.addBox(m, sx, sy, sz, x, y, z, color, { edge: false, explode: off || FRAME })); }
    function cyl(radius, length, axis, x, y, z, color, off, segments) {
      return tag(K.addCylinder(m, radius, length, axis, x, y, z, color, { edge: false, explode: off || FRAME, segments: segments || 20 }));
    }
    function lathe(profile, axis, x, y, z, color, off, extra) {
      var opts = { edge: false, explode: off || FRAME, segments: 24 };
      Object.keys(extra || {}).forEach(function (k) { opts[k] = extra[k]; });
      return tag(K.addLathe(m, profile, axis, x, y, z, color, opts));
    }
    function quad(vertices, color, off) { return tag(K.addMesh(m, vertices, [[0, 1, 2, 3]], color, { edge: false, explode: off || FRAME })); }
    function label(name, x, y, z, off, extra) {
      var opts = { explode: off || FRAME };
      Object.keys(extra || {}).forEach(function (k) { opts[k] = extra[k]; });
      K.addLabel(m, name, [x, y, z], opts);
    }

    /* ---- leads: real 2.54 mm pitch, anode the longer leg ---------------- */
    role = "lead";
    cyl(0.25, 27.0, "z", -1.27, 0, -13.5, TIN, LEAD, 10);
    cyl(0.25, 25.0, "z", 1.27, 0, -12.5, TIN, LEAD, 10);

    /* ---- flange: Ø5.9 mm collar with the cathode flat in its rim ---------
       The flat is genuine geometry, not a sticker: the perimeter runs the long
       way round the circle and closes on a straight wall at x = +2.45 mm, which
       is the 0.5 mm flat every T-1¾ datasheet dimension shows. */
    role = "flange";
    var R = 2.95, FLAT_X = 2.45, H = 0.9;
    var half = Math.acos(FLAT_X / R);
    var poly = [], steps = 22, i, j;
    for (i = 0; i <= steps; i++) {
      var a = half + (Math.PI * 2 - 2 * half) * (i / steps);
      poly.push([R * Math.cos(a), R * Math.sin(a)]);
    }
    var verts = [], cx = 0, cy = 0;
    poly.forEach(function (p) {
      verts.push([p[0], p[1], 0], [p[0], p[1], H]);
      cx += p[0] / poly.length; cy += p[1] / poly.length;
    });
    var centre = verts.length;
    verts.push([cx, cy, 0], [cx, cy, H]);
    var faces = [];
    for (i = 0; i < poly.length; i++) {
      j = (i + 1) % poly.length;
      var b = i * 2, d = j * 2;
      faces.push([b, d, d + 1, b + 1], [centre, d, b], [centre + 1, b + 1, d + 1]);
    }
    tag(K.addMesh(m, verts, faces, EPOXY_DARK, { edge: false, explode: LENS }));

    /* ---- lens: Ø5.0 mm barrel closed by a real hemispherical dome -------- */
    role = "lens";
    var profile = [[H, 0], [H, 2.5], [6.1, 2.5]], t;
    for (t = 15; t <= 90; t += 15) {
      var rad = (t * Math.PI) / 180;
      profile.push([6.1 + 2.5 * Math.sin(rad), 2.5 * Math.cos(rad)]);
    }
    lathe(profile, "z", 0, 0, 0, EPOXY, LENS, { alpha: 0.88 });

    /* ---- lead frame inside the package ---------------------------------- */
    role = "anode-post";
    box(1.5, 1.0, 2.6, -1.27, 0, 2.2, METAL, FRAME);
    role = "die";
    box(0.85, 0.85, 0.3, -1.27, 0, 3.65, "#6d2220", FRAME);
    role = "bond-wire";
    quad([[-1.27, -0.07, 3.8], [1.27, -0.07, 1.72], [1.27, 0.07, 1.72], [-1.27, 0.07, 3.8]], "#e6dfb4", FRAME);
    role = "cathode-anvil";
    box(2.2, 1.8, 0.8, 1.27, 0, 1.3, ANVIL, FRAME);
    box(2.6, 2.0, 0.25, 1.27, 0, 0.95, METAL, FRAME);

    /* ---- teaching labels -------------------------------------------------- */
    role = "led";
    label("Epoxy lens", 0, 0, 9.0, LENS, { dx: -26, dy: -16 });
    label("Anode post + die", -1.27, 0, 3.7, FRAME, { dx: -78, dy: -6 });
    label("Cathode anvil", 1.27, 0, 1.7, FRAME, { dx: 44, dy: 8 });
    label("Bond wire", 0, 0, 2.8, FRAME, { dx: 16, dy: -20 });
    label("Cathode flat (K)", FLAT_X, 0, H / 2, LENS, { dx: 44, dy: 16 });
    label("Flange Ø5.9 mm", -2.6, 0, 0.5, LENS, { dx: -64, dy: -8 });
    label("Anode (+)", -1.27, 0, -27, LEAD, { pin: true, dx: -76, dy: 10 });
    label("Cathode (−)", 1.27, 0, -25, LEAD, { pin: true, dx: 16, dy: 10 });
    return m;
  });
})();
