/* ============================================================
   NEXORA · 3D models / Geometry kit + model registry
   ------------------------------------------------------------
   Volumetric primitives (addBox/addBeveledBox/addCylinder/addLathe/addTube/
   addText/addLabel/...) and the tiny registry every model file
   registers itself on:

     window.NXLearn.models3d.register(id, builderFn)

   Mirrors the 2D library contract (data/robotic-lab): one guarded
   IIFE per file, skip-if-registered, nothing here knows any single
   component. The viewer only dispatches through this registry.
   Load order: this file first, then the model files, then the
   component-viewer-3d.js renderer that consumes them.

   AXIS CONVENTION (shared by every builder)
   -----------------------------------------
   z is up (the camera looks from -y). Boards therefore lie in the
   x/y plane with their component side facing +z, and a part that
   stands on its leads grows along +z. Explosion offsets are given
   per mesh in millimetres.

   WINDING
   -------
   Every helper emits outward-facing quads: a lathe/profile only
   needs its `along` values to increase, and a tube reads outer and
   inner radii. The renderer lights faces from the face normal, so a
   wrongly wound mesh shows up immediately as a dark plate.
   ============================================================ */
(function () {
  "use strict";
  var REG = {};
  var ZERO = [0, 0, 0];

  function createModel(note, dimensions) {
    return { meshes: [], labels: [], note: note || "", dimensions: dimensions || null, radius: 30 };
  }

  function addMesh(m, vertices, faces, color, opts) {
    opts = opts || {};
    var mesh = {
      vertices: vertices,
      faces: faces.map(function (f) { return typeof f[0] === "number" ? { idx: f } : f; }),
      color: color,
      alpha: opts.alpha == null ? 1 : opts.alpha,
      edge: opts.edge !== false,
      explode: opts.explode || ZERO
    };
    if (opts.onMesh) opts.onMesh(mesh);
    m.meshes.push(mesh);
    return mesh;
  }

  function addBox(m, sx, sy, sz, x, y, z, color, opts) {
    var hx = sx / 2, hy = sy / 2, hz = sz / 2;
    var v = [
      [x-hx,y-hy,z-hz], [x+hx,y-hy,z-hz], [x+hx,y+hy,z-hz], [x-hx,y+hy,z-hz],
      [x-hx,y-hy,z+hz], [x+hx,y-hy,z+hz], [x+hx,y+hy,z+hz], [x-hx,y+hy,z+hz]
    ];
    return addMesh(m, v, [
      [0,1,2,3], [4,7,6,5], [0,4,5,1], [1,5,6,2], [2,6,7,3], [3,7,4,0]
    ], color, opts);
  }

  /* A low-poly chamfered box for moulded housings. The bevel is a real
     silhouette change rather than a renderer-only effect, so USB plastic,
     header shrouds and IC packages keep their soft manufactured edges when
     the camera turns. The outer bounds remain exactly sx × sy × sz. */
  function addBeveledBox(m, sx, sy, sz, bevel, x, y, z, color, opts) {
    var b = Math.max(0, Math.min(Number(bevel) || 0, sx / 2 - 0.001, sy / 2 - 0.001));
    if (b < 0.001) return addBox(m, sx, sy, sz, x, y, z, color, opts);
    var hx = sx / 2, hy = sy / 2, hz = sz / 2;
    var ring = [
      [-hx + b, -hy], [hx - b, -hy], [hx, -hy + b], [hx, hy - b],
      [hx - b, hy], [-hx + b, hy], [-hx, hy - b], [-hx, -hy + b]
    ];
    var v = [];
    ring.forEach(function (p) { v.push([x + p[0], y + p[1], z - hz]); });
    ring.forEach(function (p) { v.push([x + p[0], y + p[1], z + hz]); });
    var faces = [[0,1,2,3,4,5,6,7], [8,15,14,13,12,11,10,9]];
    for (var i = 0; i < ring.length; i++) {
      var next = (i + 1) % ring.length;
      faces.push([i, next, 8 + next, 8 + i]);
    }
    return addMesh(m, v, faces, color, opts);
  }

  function addCylinder(m, radius, length, axis, x, y, z, color, opts) {
    opts = opts || {};
    var seg = opts.segments || 18;
    var verts = [];
    var i;
    for (i = 0; i < seg; i++) {
      var a = Math.PI * 2 * i / seg;
      var c = Math.cos(a) * radius;
      var s = Math.sin(a) * radius;
      verts.push(axisPoint(axis, -length/2, c, s, x, y, z));
      verts.push(axisPoint(axis, length/2, c, s, x, y, z));
    }
    var faces = [];
    for (i = 0; i < seg; i++) {
      var n = (i + 1) % seg;
      faces.push([i*2, n*2, n*2+1, i*2+1]);
    }
    var capA = [], capB = [];
    for (i = 0; i < seg; i++) { capA.push(i*2); capB.unshift(i*2+1); }
    faces.push(capA, capB);
    return addMesh(m, verts, faces, color, opts);
  }

  /* Solid of revolution: `profile` is a list of [along, radius] pairs
     with increasing `along`, and a radius of 0 closes that end with a
     pole. This is how the library builds real package silhouettes —
     trimmed resistor bodies, LED lenses, servo bosses, transducer cans —
     instead of stacking cylinders. */
  function addLathe(m, profile, axis, x, y, z, color, opts) {
    opts = opts || {};
    var seg = opts.segments || 24;
    var verts = [], faces = [], rings = [], k, i;
    for (k = 0; k < profile.length; k++) {
      var along = profile[k][0];
      var r = Math.max(0, profile[k][1]);
      var base = verts.length;
      if (r < 1e-6) {
        verts.push(axisPoint(axis, along, 0, 0, x, y, z));
        rings.push({ base: base, n: 1 });
      } else {
        for (i = 0; i < seg; i++) {
          var a = Math.PI * 2 * i / seg;
          verts.push(axisPoint(axis, along, Math.cos(a) * r, Math.sin(a) * r, x, y, z));
        }
        rings.push({ base: base, n: seg });
      }
    }
    for (k = 0; k < rings.length - 1; k++) {
      var A = rings[k], B = rings[k + 1];
      if (A.n === 1 && B.n === 1) continue;
      if (A.n === 1) {
        for (i = 0; i < seg; i++) faces.push([A.base, B.base + (i + 1) % seg, B.base + i]);
      } else if (B.n === 1) {
        for (i = 0; i < seg; i++) faces.push([A.base + i, A.base + (i + 1) % seg, B.base]);
      } else {
        for (i = 0; i < seg; i++) {
          var j = (i + 1) % seg;
          faces.push([A.base + i, A.base + j, B.base + j, B.base + i]);
        }
      }
    }
    return addMesh(m, verts, faces, color, opts);
  }

  /* Genuine open tube: two annuli and an inside wall, never capped with
     a disk. Used for real through-holes, connector shells and rolled
     transducer rims, so a viewer can look straight through them. */
  function addTube(m, x, y, z, outer, inner, length, axis, color, opts) {
    opts = opts || {};
    var n = opts.segments || 24;
    var vertices = [], faces = [];
    function at(a, r, t) {
      return axis === "x" ? [x + t, y + r * Math.cos(a), z + r * Math.sin(a)]
           : (axis === "y" ? [x + r * Math.cos(a), y + t, z + r * Math.sin(a)]
                           : [x + r * Math.cos(a), y + r * Math.sin(a), z + t]);
    }
    var i;
    for (i = 0; i < n; i++) {
      var a = i * 2 * Math.PI / n;
      vertices.push(at(a, outer, -length/2), at(a, outer, length/2), at(a, inner, -length/2), at(a, inner, length/2));
    }
    for (i = 0; i < n; i++) {
      var j = (i + 1) % n, u = i * 4, v = j * 4;
      faces.push([u, v, v+1, u+1], [u+2, u+3, v+3, v+2], [u+1, v+1, v+3, u+3], [u, v, v+2, u+2]);
    }
    return addMesh(m, vertices, faces, color, opts);
  }

  /* 3 × 5 vector font. Same glyph grid and cell footprint the Uno R3
     board printing uses, so raised silkscreen, moulded markings and
     printed codes all share one letterform across the library. */
  var FONT = {
    'A':['010','101','111','101','101'], 'B':['110','101','110','101','110'],
    'C':['011','100','100','100','011'], 'D':['110','101','101','101','110'],
    'E':['111','100','110','100','111'], 'F':['111','100','110','100','100'],
    'G':['011','100','101','101','011'], 'H':['101','101','111','101','101'],
    'I':['111','010','010','010','111'], 'J':['001','001','001','101','010'],
    'K':['101','101','110','101','101'], 'L':['100','100','100','100','111'],
    'M':['101','111','111','101','101'], 'N':['101','111','111','111','101'],
    'O':['010','101','101','101','010'], 'P':['110','101','110','100','100'],
    'Q':['010','101','101','111','011'], 'R':['110','101','110','101','101'],
    'S':['011','100','010','001','110'], 'T':['111','010','010','010','010'],
    'U':['101','101','101','101','111'], 'V':['101','101','101','101','010'],
    'W':['101','101','111','111','101'], 'X':['101','101','010','101','101'],
    'Y':['101','101','010','010','010'], 'Z':['111','001','010','100','111'],
    '0':['111','101','101','101','111'], '1':['010','110','010','010','111'],
    '2':['110','001','010','100','111'], '3':['110','001','010','001','110'],
    '4':['101','101','111','001','001'], '5':['111','100','110','001','110'],
    '6':['011','100','111','101','111'], '7':['111','001','010','010','010'],
    '8':['111','101','111','101','111'], '9':['111','101','111','001','110'],
    '-':['000','000','111','000','000'], '\u2212':['000','000','111','000','000'],
    '.':['000','000','000','000','010'], ':':['000','010','000','010','000'],
    '+':['000','010','111','010','000'], '(':['001','010','010','010','001'],
    ')':['100','010','010','010','100'], '~':['010','101','000','000','000'],
    '/':['001','001','010','100','100'], ',':['000','000','000','010','100']
  };

  /* Raised vector text, one quad per lit font cell, laid out centred on
     the anchor point. `axis` picks the plane the text lies in and which
     way it reads:
       "z" → flat in x/y, readable from above (board silkscreen)
       "y" → upright in x/z, readable from -y (front face of a case)
       "x" → upright in y/z, readable from -x (left face of a case)
     `flip: true` mirrors the plane so the same string reads correctly
     from the opposite side, which is what back-face printing needs. */
  function addText(m, str, x, y, z, height, opts) {
    opts = opts || {};
    var axis = opts.axis || "z";
    var size = height / 5;
    var gap = opts.gap == null ? 1 : opts.gap;
    var step = size * (3 + gap);
    var thickness = (opts.thickness == null ? 0.92 : opts.thickness) * size;
    var text = String(str == null ? "" : str).toUpperCase();
    var width = text.length * step - size * gap;
    var start = opts.align === "left" ? 0 : -width / 2;
    var U, V;
    if (axis === "y") { U = [opts.flip ? -1 : 1, 0, 0]; V = [0, 0, 1]; }
    else if (axis === "x") { U = [0, opts.flip ? 1 : -1, 0]; V = [0, 0, 1]; }
    else { U = [opts.flip ? -1 : 1, 0, 0]; V = [0, 1, 0]; }
    var origin = [x, y, z];
    var made = [];
    var ci, ri, col, glyph, du, dv;
    for (ci = 0; ci < text.length; ci++) {
      glyph = FONT[text.charAt(ci)];
      if (!glyph) continue;
      for (ri = 0; ri < 5; ri++) {
        for (col = 0; col < 3; col++) {
          if (glyph[ri].charAt(col) !== '1') continue;
          du = start + ci * step + col * size;
          dv = (2 - ri) * size;
          var p0 = [origin[0] + U[0]*du + V[0]*dv, origin[1] + U[1]*du + V[1]*dv, origin[2] + U[2]*du + V[2]*dv];
          var p1 = [p0[0] + U[0]*thickness, p0[1] + U[1]*thickness, p0[2] + U[2]*thickness];
          var p2 = [p1[0] + V[0]*thickness, p1[1] + V[1]*thickness, p1[2] + V[2]*thickness];
          var p3 = [p0[0] + V[0]*thickness, p0[1] + V[1]*thickness, p0[2] + V[2]*thickness];
          made.push(addMesh(m, [p0, p1, p2, p3], [[0, 1, 2, 3]], opts.color || "#e0eeea", opts));
        }
      }
    }
    return made;
  }

  function axisPoint(axis, along, a, b, x, y, z) {
    if (axis === "x") return [x + along, y + a, z + b];
    if (axis === "y") return [x + a, y + along, z + b];
    return [x + a, y + b, z + along];
  }

  /* A label is a name plus everything the viewer needs to present it
     honestly. Every field below is optional, so the seven non-board
     models keep working exactly as they did; the board models opt in.

       normal — outward direction the labelled surface faces, in the
                model's own axes. The viewer fades a label out as its
                surface turns away from the camera, so a name never
                floats on top of geometry it is really behind.
       id     — the component's own pin id. The VIEWER looks the teaching
                copy up from it; a model never reads the 2D registry.
       kind   — capability bucket, used for the label colour and legend.
                Authored here because it is a property of the physical
                pin; the viewer prefers the bridged lab kind when the
                component supplies one.
       sub    — short disambiguator for repeated names (three GND pins).
       part   — anatomy id, for board-part labels. */
  function addLabel(m, name, point, opts) {
    opts = opts || {};
    var l = {
      name: name,
      point: point,
      pin: !!opts.pin,
      dx: opts.dx,
      dy: opts.dy,
      explode: opts.explode || ZERO
    };
    if (opts.normal) l.normal = opts.normal;
    if (opts.id) l.id = opts.id;
    if (opts.kind) l.kind = opts.kind;
    if (opts.sub) l.sub = opts.sub;
    if (opts.part) l.part = opts.part;
    m.labels.push(l);
  }

  /* Rotate a mesh's vertices in place around an axis through a pivot.
     The servo horn uses this to follow the simulated angle, so a 3D
     model can show the same state the 2D artwork shows. */
  function rotateMesh(mesh, axis, angle, px, py, pz) {
    var c = Math.cos(angle), s = Math.sin(angle);
    mesh.vertices.forEach(function (v) {
      var dx = v[0] - px, dy = v[1] - py, dz = v[2] - pz;
      if (axis === "z") { v[0] = px + dx*c - dy*s; v[1] = py + dx*s + dy*c; }
      else if (axis === "y") { v[0] = px + dx*c + dz*s; v[2] = pz - dx*s + dz*c; }
      else { v[1] = py + dy*c - dz*s; v[2] = pz + dy*s + dz*c; }
    });
    return mesh;
  }

  function finishModel(m) {
    var min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    m.meshes.forEach(function (mesh) {
      mesh.vertices.forEach(function (v) {
        for (var i = 0; i < 3; i++) { min[i] = Math.min(min[i], v[i]); max[i] = Math.max(max[i], v[i]); }
      });
    });
    var cx = (min[0] + max[0]) / 2, cy = (min[1] + max[1]) / 2, cz = (min[2] + max[2]) / 2;
    var r = 1;
    m.meshes.forEach(function (mesh) {
      mesh.vertices.forEach(function (v) {
        r = Math.max(r, Math.hypot(v[0]-cx, v[1]-cy, v[2]-cz));
      });
    });
    /* Center the geometry around the origin so every model opens cleanly. */
    m.meshes.forEach(function (mesh) {
      mesh.vertices.forEach(function (v) { v[0]-=cx; v[1]-=cy; v[2]-=cz; });
    });
    m.labels.forEach(function (l) { l.point[0]-=cx; l.point[1]-=cy; l.point[2]-=cz; });
    /* Keep the centred scene bounds available to the label compositor. The
       Canvas/WebGL geometry still owns the model pixels, but part callouts
       need a cheap projected obstacle so a pill does not sit on top of the
       board's own printed text. */
    m.bounds = {
      min: [min[0] - cx, min[1] - cy, min[2] - cz],
      max: [max[0] - cx, max[1] - cy, max[2] - cz]
    };
    m.radius = r;
    return m;
  }

  window.NXLearn = window.NXLearn || {};
  window.NXLearn.models3d = {
    register: function (id, fn) {
      if (!id || typeof fn !== "function") throw new Error("3D model requires an id and builder");
      if (REG[id]) return REG[id];
      REG[id] = fn;
      return fn;
    },
    get: function (id) { return REG[id] || null; },
    has: function (id) { return !!REG[id]; },
    ids: function () { return Object.keys(REG); },
    ZERO: ZERO,
    FONT: FONT,
    addMesh: addMesh,
    addBox: addBox,
    addBeveledBox: addBeveledBox,
    addCylinder: addCylinder,
    addLathe: addLathe,
    addTube: addTube,
    addText: addText,
    addLabel: addLabel,
    rotateMesh: rotateMesh,
    createModel: createModel,
    finishModel: finishModel
  };
})();
