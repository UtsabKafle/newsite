/* NEXORA · 10 kΩ trimmer potentiometer 3D model.
 * Blue moulded trimmer proportions: 9.5 × 9.5 mm housing standing on three
 * 0.6 × 0.25 mm tinned leads on the standard 2.54 mm pitch, a recessed well
 * carrying the slotted adjustment rotor, and the "103" resistance code printed
 * on the housing side (103 = 10 kΩ, exactly what the 2D lab part prints).
 * Housing height, rotor diameter and lead length are representative of the
 * through-hole trimmer family rather than one vendor datasheet, and are sized
 * to the viewer's existing scale. See 3D-MODELS-NOTICE.md. This builder owns
 * only 3D geometry — no 2D registry or teaching pin is mutated.
 */
(function () {
  "use strict";
  var K = window.NXLearn && window.NXLearn.models3d;
  if (!K || typeof K.register !== "function") return;

  K.register("potentiometer", function (c) {
    var m = K.createModel("10 kΩ blue moulded trimmer: three-terminal variable resistor wired as a voltage divider. Lead 1 and lead 3 are the ends of the resistive track, the centre lead is the wiper, and the slotted rotor on top sets its position — the same 0-100 % knob the simulator exposes.", [
      { label: "Housing", value: "9.5 × 9.5 mm · code 103" },
      { label: "Value", value: "10 kΩ linear" },
      { label: "Leads", value: "Ø0.6 × 0.25 mm · 2.54 mm pitch" },
      { label: "Rotor", value: "Ø8.0 mm slotted adjustment" },
      { label: "Terminals", value: "1 track end · 2 wiper · 3 track end" }
    ]);
    var BODY = [0, 0, -2], ROTOR = [0, 0, 6], SLOT = [0, 0, 9], LEAD = [0, 0, -6];
    var BLUE = "#2366aa", BLUE_TOP = "#2f7fc4", WELL = "#16304f";
    var ROTOR_METAL = "#cfd5db", ROTOR_TOP = "#e4e8ec", SLOT_DARK = "#4c535d", INK = "#d9eaff";
    var ref = "RV1", role = "potentiometer";
    var pos = Math.max(0, Math.min(100, +((c && c.props && c.props.position) != null ? c.props.position : 50)));
    var angle = (-135 + pos * 2.7) * Math.PI / 180;
    function tag(mesh) { mesh.ref = ref; mesh.role = role; return mesh; }
    function box(sx, sy, sz, x, y, z, color, off) { return tag(K.addBox(m, sx, sy, sz, x, y, z, color, { edge: false, explode: off || BODY })); }
    function cyl(radius, length, axis, x, y, z, color, off, segments) {
      return tag(K.addCylinder(m, radius, length, axis, x, y, z, color, { edge: false, explode: off || BODY, segments: segments || 26 }));
    }
    function label(name, x, y, z, off, extra) {
      var opts = { explode: off || BODY };
      Object.keys(extra || {}).forEach(function (k) { opts[k] = extra[k]; });
      K.addLabel(m, name, [x, y, z], opts);
    }

    /* ---- three flat leads on the real 2.54 mm pitch ----------------------- */
    role = "lead";
    [-2.54, 0, 2.54].forEach(function (x) {
      box(0.6, 0.25, 7.5, x, 0, -3.75, "#c2c9d0", LEAD);
    });

    /* ---- blue moulded housing -------------------------------------------- */
    role = "housing";
    box(9.5, 9.5, 6.4, 0, 0, 3.2, BLUE, BODY);
    box(9.1, 9.1, 0.6, 0, 0, 6.7, BLUE_TOP, BODY);
    /* recessed rotor well: dark floor plus the moulded rim ring around it */
    role = "rotor-well";
    cyl(4.1, 0.1, "z", 0, 0, 6.92, WELL, BODY, 28);
    tag(K.addTube(m, 0, 0, 7.06, 4.55, 4.1, 0.16, "z", BLUE_TOP, { edge: false, explode: BODY, segments: 28 }));
    role = "code-print";
    K.addText(m, "103", 0, -4.77, 3.0, 1.7, { axis: "y", color: INK, edge: false, explode: BODY });

    /* ---- slotted adjustment rotor, following the simulated position ------ */
    role = "rotor";
    cyl(4.0, 1.1, "z", 0, 0, 7.5, ROTOR_METAL, ROTOR, 28);
    cyl(3.7, 0.15, "z", 0, 0, 8.12, ROTOR_TOP, ROTOR, 28);
    role = "slot";
    var slot = box(5.4, 0.95, 0.35, 0, 0, 7.95, SLOT_DARK, SLOT);
    K.rotateMesh(slot, "z", angle, 0, 0, 0);
    role = "index-mark";
    var mark = box(0.28, 3.3, 0.3, 0, 0, 7.98, "#f4f6f8", SLOT);
    K.rotateMesh(mark, "z", angle, 0, 0, 0);

    /* ---- teaching labels -------------------------------------------------- */
    role = "potentiometer";
    label("Slotted rotor · 0–100 %", 0, 0, 8.4, ROTOR, { dx: -18, dy: -18 });
    label("Blue housing 9.5 × 9.5 mm", -4.75, 0, 3.0, BODY, { dx: -74, dy: 16 });
    label("Code 103 = 10 kΩ", 4.75, 0, 4.4, BODY, { dx: 20, dy: -18 });
    label("1 · track end", -2.54, 0, -7.5, LEAD, { pin: true, dx: -62, dy: 10 });
    label("2 · wiper", 0, 0, -7.5, LEAD, { pin: true, dx: 2, dy: 18 });
    label("3 · track end", 2.54, 0, -7.5, LEAD, { pin: true, dx: 12, dy: 10 });
    return m;
  });
})();
