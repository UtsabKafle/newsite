/* NEXORA · 6 mm tactile push button 3D model.
 * Generic 6 mm tactile switch proportions: 6.0 × 6.0 mm black housing on a
 * steel retention frame, Ø3.5 mm round plunger, four formed terminals on the
 * standard 4.5 × 6.5 mm pitch, internally joined in two pairs (1-3 and 2-4).
 * The 1.5 mm formed terminal step and the resulting 7.0 mm height above the
 * mounting plane are representative of the through-hole 6 mm family, not a
 * single vendor drawing. See 3D-MODELS-NOTICE.md. This builder owns only 3D
 * geometry — no 2D registry or teaching pin is mutated.
 */
(function () {
  "use strict";
  var K = window.NXLearn && window.NXLearn.models3d;
  if (!K || typeof K.register !== "function") return;

  K.register("pushbutton", function () {
    var m = K.createModel("6 mm tactile push button: momentary SPST switch with a black nylon housing, steel retention cover, Ø3.5 mm plunger and four formed through-hole terminals. The terminals are internally joined as 1-3 and 2-4, so a jumper only has to reach one leg of each pair.", [
      { label: "Housing", value: "6.0 × 6.0 mm" },
      { label: "Plunger", value: "Ø3.5 mm" },
      { label: "Terminal pitch", value: "4.5 × 6.5 mm" },
      { label: "Contacts", value: "SPST momentary · joined 1-3, 2-4" },
      { label: "Height", value: "7.0 mm above the board" }
    ]);
    var BASE = [0, 0, -2], COVER = [0, 0, 8], PLUNGER = [0, 0, 12], LEGS = [0, 0, -6];
    var BLACK = "#20262d", BLACK_TOP = "#2b323c", STEEL = "#9aa3ae", STEEL_DARK = "#77808b";
    var PLUNGE = "#bfc5cd", LEG = "#b7bec5";
    var ref = "SW1", role = "pushbutton";
    function tag(mesh) { mesh.ref = ref; mesh.role = role; return mesh; }
    function box(sx, sy, sz, x, y, z, color, off) { return tag(K.addBox(m, sx, sy, sz, x, y, z, color, { edge: false, explode: off || BASE })); }
    function cyl(radius, length, axis, x, y, z, color, off, segments) {
      return tag(K.addCylinder(m, radius, length, axis, x, y, z, color, { edge: false, explode: off || BASE, segments: segments || 22 }));
    }
    function label(name, x, y, z, off, extra) {
      var opts = { explode: off || BASE };
      Object.keys(extra || {}).forEach(function (k) { opts[k] = extra[k]; });
      K.addLabel(m, name, [x, y, z], opts);
    }

    /* ---- four formed terminals on a 4.5 × 6.5 mm pitch -------------------
       Corner ordering matches the 2D lab part and its contact pairs: legs 1
       and 3 share the left side, legs 2 and 4 the right. */
    role = "terminal";
    [[-1, 1, "1"], [-1, -1, "3"], [1, 1, "2"], [1, -1, "4"]].forEach(function (leg) {
      var x = leg[0] * 3.25, y = leg[1] * 2.25;
      box(0.55, 0.35, 0.22, leg[0] * 3.02, y, 0.7, LEG, LEGS);
      box(0.22, 0.35, 2.2, x, y, -0.4, LEG, LEGS);
      label(leg[2], x, y, -1.5, LEGS, { pin: true, dx: leg[0] * -30 + leg[1] * 6, dy: -14 });
    });

    /* ---- black nylon housing -------------------------------------------- */
    role = "housing";
    box(6.0, 6.0, 3.0, 0, 0, 1.5, BLACK, BASE);
    box(5.7, 5.7, 0.2, 0, 0, 3.0, BLACK_TOP, BASE);
    role = "mould-feature";
    box(5.2, 0.25, 0.12, 0, -2.9, 0.6, "#171c22", BASE);
    box(5.2, 0.25, 0.12, 0, 2.9, 0.6, "#171c22", BASE);

    /* ---- steel retention cover: a top plate with the plunger opening and
       four tabs bent down over the housing sides ------------------------- */
    role = "cover";
    var T = 0.35, TOP = 3.175;
    box(6.2, 1.35, T, 0, -2.425, TOP, STEEL, COVER);
    box(6.2, 1.35, T, 0, 2.425, TOP, STEEL, COVER);
    box(1.35, 3.5, T, -2.425, 0, TOP, STEEL, COVER);
    box(1.35, 3.5, T, 2.425, 0, TOP, STEEL, COVER);
    [[-1, 1], [-1, -1], [1, 1], [1, -1]].forEach(function (tab) {
      box(1.2, 0.22, 2.0, tab[1] * 1.9, tab[0] * 3.02, 2.35, STEEL_DARK, COVER);
    });

    /* ---- plunger through the cover opening ------------------------------- */
    role = "plunger";
    cyl(1.75, 2.4, "z", 0, 0, 4.3, PLUNGE, PLUNGER, 24);
    cyl(1.75, 0.18, "z", 0, 0, 5.44, "#a9b0b8", PLUNGER, 24);

    /* ---- teaching labels -------------------------------------------------- */
    role = "pushbutton";
    label("Plunger Ø3.5 mm", 0, 0, 5.6, PLUNGER, { dx: -22, dy: -14 });
    label("Steel cover", 2.6, 0, 3.35, COVER, { dx: 34, dy: -12 });
    label("6 × 6 mm housing", -3.0, 0, 1.6, BASE, { dx: -66, dy: 12 });
    label("Terminals 4.5 / 6.5 mm", 3.25, -2.25, -1.1, LEGS, { dx: 22, dy: 14 });
    return m;
  });
})();
