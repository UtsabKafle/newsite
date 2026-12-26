/* NEXORA · 400-point solderless breadboard 3D model.
 * Half-size breadboard proportions: 84 × 54 mm moulding on the standard
 * 2.54 mm (0.1 in) grid — 30 numbered columns of five sockets either side of a
 * 7.62 mm DIP channel, plus four 25-socket power rails sharing the same grid.
 * Socket positions are read straight from the lab's own geometry (two spare
 * columns left, three right of the rail block, rows A–E above the channel and
 * F–J below, exactly like the 2D board), so the 3D part cannot disagree with
 * the wiring model about where a hole is.
 *
 * The top face is one mesh of 2 mm tiles with a per-face colour, the same
 * technique the Uno board uses for its slices: the renderer sorts whole faces
 * by their average depth, so a single 84 × 54 quad would swallow the printed
 * reference and the recessed moulding tones. Body thickness and socket rim
 * sizes are visual approximations of the moulded ABS family.
 * See 3D-MODELS-NOTICE.md. This builder owns only 3D geometry — no 2D registry
 * or teaching pin is mutated.
 */
(function () {
  "use strict";
  var K = window.NXLearn && window.NXLearn.models3d;
  if (!K || typeof K.register !== "function") return;

  K.register("breadboard", function () {
    var m = K.createModel("Half-size 400-point solderless breadboard: every column is two independent five-socket strips either side of the DIP channel, the four power rails are continuous 25-socket strips, and no rail touches another rail or any terminal strip. Sockets sit on a true 2.54 mm grid, so a DIP IC straddles the channel one pin per socket.", [
      { label: "Size", value: "84 × 54 mm" },
      { label: "Tie points", value: "400 · 300 terminal + 100 rail" },
      { label: "Terminal strips", value: "60 × 5 sockets (A–E, F–J)" },
      { label: "Power rails", value: "four continuous 25-socket rails" },
      { label: "Pitch", value: "2.54 mm · centre channel 7.62 mm" }
    ]);
    var BODY = [0, 0, -5], PLATE = [0, 0, 3], INK = [0, 0, 4], SOCKET = [0, 0, 5];
    var ABS = "#ddd8cb", FACE = "#f4f1e8", FIELD_FACE = "#eae6dc", GROOVE = "#cfcabd";
    var SEAM = "#dcd7cb", RIM = "#f8f5ee", HOLE = "#2f343b", INK_COL = "#3b3a36";
    var RED = "#b8414a", BLUE = "#3a6fce";
    var ref = "BB1", role = "breadboard";
    var W = 84, D = 54, PITCH = 2.54, COLS = 30, RAIL_N = 25, TOP = 0.6;
    var COL_X0 = -((COLS - 1) * PITCH) / 2;          /* -36.83 mm, column 1 */
    var RAIL_X0 = COL_X0 + 2 * PITCH;                /* two spare columns left */
    var ROW_A = 13.97, ROW_F = -3.81;                /* 7.62 mm DIP channel */
    var RAIL_TP = 22.86, RAIL_TN = 20.32;            /* + outward, − inward */
    var ROWS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
    function tag(mesh) { mesh.ref = ref; mesh.role = role; return mesh; }
    function box(sx, sy, sz, x, y, z, color, off) { return tag(K.addBox(m, sx, sy, sz, x, y, z, color, { edge: false, explode: off || BODY })); }
    function text(str, x, y, z, height, color, off) {
      K.addText(m, str, x, y, z, height, {
        axis: "z", color: color, edge: false, explode: off || INK,
        onMesh: function (mesh) { mesh.ref = ref; mesh.role = "print"; }
      });
    }
    function label(name, x, y, z, off, extra) {
      var opts = { explode: off || BODY };
      Object.keys(extra || {}).forEach(function (k) { opts[k] = extra[k]; });
      K.addLabel(m, name, [x, y, z], opts);
    }

    /* ---- moulding: body plus a tiled top face ---------------------------- */
    role = "moulding";
    box(W, D, 7.9, 0, 0, -3.355, ABS, BODY);
    role = "top-face";
    (function surface() {
      /* 2 mm tiles, each drawn a hair oversized so neighbouring quads overlap:
         coplanar faces of one colour, so the overlap only hides the canvas
         anti-aliasing seam that shared edges would otherwise leave. */
      var nx = 42, ny = 27, dx = W / nx, dy = D / ny, pad = 0.06, verts = [], faces = [], i, j;
      function tone(cy) {
        var ay = Math.abs(cy);
        if (ay < 3.85) return GROOVE;                /* DIP trough */
        if (ay > 18.4 || ay < 15.3) return FIELD_FACE;
        return FACE;
      }
      for (i = 0; i < nx; i++) {
        for (j = 0; j < ny; j++) {
          var x0 = -W / 2 + i * dx - pad, x1 = -W / 2 + (i + 1) * dx + pad;
          var y0 = -D / 2 + j * dy - pad, y1 = -D / 2 + (j + 1) * dy + pad;
          var base = verts.length;
          verts.push([x0, y0, TOP], [x1, y0, TOP], [x1, y1, TOP], [x0, y1, TOP]);
          faces.push({ idx: [base, base + 1, base + 2, base + 3], color: tone(-D / 2 + (j + 0.5) * dy) });
        }
      }
      tag(K.addMesh(m, verts, faces, FACE, { edge: false, explode: PLATE }));
    })();
    /* the trough reads as a groove through its two shaded lips and the seam
       lines the moulding carries beside the rails */
    role = "trough";
    box(78.6, 0.3, 0.06, 0, 3.7, TOP + 0.03, "#a9a493", PLATE);
    box(78.6, 0.3, 0.06, 0, -3.7, TOP + 0.03, "#fbf9f4", PLATE);
    role = "seam";
    box(78.6, 0.35, 0.05, 0, 16.9, TOP + 0.025, SEAM, PLATE);
    box(78.6, 0.35, 0.05, 0, -16.9, TOP + 0.025, SEAM, PLATE);

    /* ---- sockets ---------------------------------------------------------
       Every tie point is a moulded rim with a dark nickel-clip opening: the
       rim plate sits on the moulding and the opening plate on top of it,
       which is what makes 400 real holes visible instead of a printed grid. */
    function socket(sx, sy) {
      box(1.7, 1.7, 0.10, sx, sy, TOP + 0.46, RIM, SOCKET);
      box(1.2, 1.2, 0.14, sx, sy, TOP + 0.57, HOLE, SOCKET);
    }
    role = "terminal-socket";
    var c, r, x;
    for (c = 0; c < COLS; c++) {
      x = COL_X0 + c * PITCH;
      for (r = 0; r < 5; r++) {
        socket(x, ROW_A - r * PITCH);
        socket(x, ROW_F - r * PITCH);
      }
    }
    role = "rail-socket";
    for (c = 0; c < RAIL_N; c++) {
      x = RAIL_X0 + c * PITCH;
      [RAIL_TP, RAIL_TN, -RAIL_TN, -RAIL_TP].forEach(function (ry) { socket(x, ry); });
    }

    /* ---- printed reference the plastic carries --------------------------
       Row letters down both ends, every fifth column number, and the rail
       polarity marks — the same printing the 2D board draws. The ink sits
       0.3 mm proud of the moulding so the face sort can never swallow it,
       which is invisible at any inspection zoom. */
    role = "print";
    var INK_Z = TOP + 0.3;
    ROWS.forEach(function (letter, i) {
      var ly = i < 5 ? ROW_A - i * PITCH : ROW_F - (i - 5) * PITCH;
      text(letter, 40.4, ly, INK_Z, 2.4, INK_COL, INK);
      text(letter, -40.4, ly, INK_Z, 2.4, INK_COL, INK);
    });
    for (c = 0; c < COLS; c++) {
      if (c !== 0 && c !== 29 && (c - 4) % 5 !== 0) continue;
      text(String(c + 1), COL_X0 + c * PITCH, 17.5, INK_Z, 2.2, INK_COL, INK);
      text(String(c + 1), COL_X0 + c * PITCH, -17.5, INK_Z, 2.2, INK_COL, INK);
    }
    role = "rail-print";
    text("+", -34.33, RAIL_TP - 0.57, INK_Z, 2.6, RED, INK);
    text("+", 34.33, RAIL_TP - 0.57, INK_Z, 2.6, RED, INK);
    text("+", -34.33, -RAIL_TN - 0.57, INK_Z, 2.6, RED, INK);
    text("+", 34.33, -RAIL_TN - 0.57, INK_Z, 2.6, RED, INK);
    text("\u2212", -34.33, RAIL_TN - 0.57, INK_Z, 2.6, BLUE, INK);
    text("\u2212", 34.33, RAIL_TN - 0.57, INK_Z, 2.6, BLUE, INK);
    text("\u2212", -34.33, -RAIL_TP - 0.57, INK_Z, 2.6, BLUE, INK);
    text("\u2212", 34.33, -RAIL_TP - 0.57, INK_Z, 2.6, BLUE, INK);

    /* ---- teaching labels -------------------------------------------------- */
    role = "breadboard";
    label("+ power rail · 25 sockets", -31.75, RAIL_TP, 1.4, INK, { dx: -44, dy: -14 });
    label("− ground rail · 25 sockets", -31.75, RAIL_TN, 1.4, INK, { dx: -50, dy: 16 });
    label("Terminal field · 30 columns", 0, ROW_A + 2.3, 1.4, INK, { dx: -64, dy: 10 });
    label("Centre channel 7.62 mm", 0, 0, 1.4, INK, { dx: 22, dy: 10 });
    label("60 strips × 5 sockets · 2.54 mm pitch", 0, ROW_F - 2.5, 1.4, INK, { dx: -34, dy: -18 });
    return m;
  });
})();
