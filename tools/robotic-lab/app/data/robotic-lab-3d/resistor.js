/* NEXORA · 1/4 W axial resistor 3D model.
 * Generic 1/4 W axial film resistor proportions: 6.3 × 2.3 mm ceramic body,
 * 0.55 mm tinned leads, 4-band colour code read from the body end
 * (220 Ω 5 % = red · red · brown · gold), overall lead-to-lead length 50 mm.
 * Body and lead lengths are the generic 1/4 W outline; band widths, the
 * band-to-band gaps and the toleranced lead length are visual approximations.
 * See 3D-MODELS-NOTICE.md. This builder owns only 3D geometry — no 2D
 * registry or teaching pin is mutated.
 */
(function () {
  "use strict";
  var K = window.NXLearn && window.NXLearn.models3d;
  if (!K || typeof K.register !== "function") return;

  K.register("resistor", function () {
    var m = K.createModel("1/4 W axial lead resistor: 6.3 × 2.3 mm ceramic body on 0.55 mm tinned leads, 50 mm lead-to-lead so it spans four breadboard sockets. The value is carried by the four printed bands — 220 Ω 5 % reads red, red, brown (×10), gold (±5 %). A resistor has no polarity, so both leads are interchangeable.", [
      { label: "Body", value: "6.3 × 2.3 mm (1/4 W)" },
      { label: "Leads", value: "Ø0.55 mm · 50 mm overall" },
      { label: "Value", value: "220 Ω ±5 % (default)" },
      { label: "Code", value: "red · red · brown · gold" },
      { label: "Polarity", value: "none — fits either way round" }
    ]);
    var BODY = [0, 0, 4], LEAD_A = [-6, 0, 0], LEAD_B = [6, 0, 0];
    var CERAMIC = "#d5bd87", CERAMIC_LOW = "#b79c62", TIN = "#b9c1c8";
    var ref = "R1", role = "resistor";
    function tag(mesh) { mesh.ref = ref; mesh.role = role; return mesh; }
    function lathe(profile, axis, x, y, z, color, off, segments) {
      return tag(K.addLathe(m, profile, axis, x, y, z, color, { edge: false, explode: off || BODY, segments: segments || 22 }));
    }
    function cyl(radius, length, axis, x, y, z, color, off, segments) {
      return tag(K.addCylinder(m, radius, length, axis, x, y, z, color, { edge: false, explode: off || BODY, segments: segments || 12 }));
    }
    function label(name, x, y, z, off, extra) {
      var opts = { explode: off || BODY };
      Object.keys(extra || {}).forEach(function (k) { opts[k] = extra[k]; });
      K.addLabel(m, name, [x, y, z], opts);
    }

    /* ---- leads: formed straight, 0.55 mm tinned wire -------------------- */
    role = "lead";
    cyl(0.275, 22.0, "x", -14.0, 0, 0, TIN, LEAD_A, 10);
    cyl(0.275, 22.0, "x", 14.0, 0, 0, TIN, LEAD_B, 10);

    /* ---- body: a real revolved silhouette, shoulders tapering into the
       leads instead of a hard cylinder end. Open ends are capped with a
       Ø0.6 mm land so the lead never leaves a hole in the package. */
    role = "body";
    lathe([[-3.15, 0], [-3.15, 0.3], [-2.95, 0.95], [-2.68, 1.135]], "x", 0, 0, 0, CERAMIC, BODY);
    lathe([[2.68, 1.135], [2.95, 0.95], [3.15, 0.3], [3.15, 0]], "x", 0, 0, 0, CERAMIC, BODY);

    /* ---- 4-band code, 220 Ω ±5 % ---------------------------------------
       The ink is the body's own surface, not a raised sleeve: the barrel is
       built as coloured segments on the real band layout — three value bands
       0.6 mm wide on a 0.8 mm pitch, then the tolerance band after the usual
       wide clear gap — so the code stays legible at any zoom. */
    var R = 1.135;
    function ink(from, to, color) { return lathe([[from, R], [to, R]], "x", 0, 0, 0, color, BODY); }
    ink(-2.68, -2.60, CERAMIC_LOW);
    ink(-2.60, -2.00, "#d5342b");
    ink(-2.00, -1.90, CERAMIC);
    ink(-1.90, -1.30, "#d5342b");
    ink(-1.30, -1.20, CERAMIC);
    ink(-1.20, -0.60, "#6b3d17");
    ink(-0.60, 2.05, CERAMIC);
    ink(2.05, 2.65, "#c9a227");
    ink(2.65, 2.68, CERAMIC_LOW);

    /* ---- teaching labels ------------------------------------------------ */
    role = "resistor";
    label("220 Ω ±5 % · red red brown gold", 0, 0, 1.3, BODY, { dx: -46, dy: -20 });
    label("Ceramic body Ø2.3 × 6.3 mm", -2.0, 0, -1.2, BODY, { dx: -34, dy: 18 });
    label("Tinned lead Ø0.55 mm", -14.0, 0, 0, LEAD_A, { dx: -20, dy: -18 });
    label("Lead A", -25, 0, 0, LEAD_A, { pin: true, dx: -66, dy: 8 });
    label("Lead B", 25, 0, 0, LEAD_B, { pin: true, dx: 16, dy: 8 });
    return m;
  });
})();
