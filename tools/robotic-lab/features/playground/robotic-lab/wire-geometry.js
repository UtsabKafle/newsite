/* ============================================================
   NEXORA · Robotic Lab · Wire geometry
   ------------------------------------------------------------
   Pure geometry for wire routing. No DOM, no globals, no state.

   Everything here is a function of the two endpoints and the
   direction each terminal faces, which makes it testable in node
   and keeps the renderer free of routing arithmetic.

   The model: a wire is a real jumper lead, not a line. It leaves
   its terminal travelling along the terminal's outward normal, has
   a belly proportional to its arc span, and arrives at the far
   terminal travelling *backwards* along that terminal's normal —
   so it always approaches a pin head-on instead of clipping the
   corner of the part it lands on.

   The JS is written in the ES5 style the rest of the lab uses
   (no arrow functions, no `const`), because it ships unbundled to
   the same browsers as the rest of `nexora/`.
   ============================================================ */
(function () {
  "use strict";

  var G = {};

  /* A terminal closer than this fraction of the part's shorter side to
     an edge is considered to be ON that edge. Calibrated against every
     shipped part: LED 15/84 = 0.179, resistor 4/30 = 0.133, UNO digital
     pins 30/61 = 0.492 are deep, so they are handled by the cardinal
     rule further down. */
  var EDGE_FRAC = 0.2;

  /* How far the wire travels along the terminal normal before it is
     free to curve, in canvas units. Probed at 14/15 turns during
     development; it is a constant rather than a function of zoom
     because the whole wire lives inside the zoomed viewport group. */
  var LEAD_LEN = 15;

  /* Arrowhead test tolerance for run lengths, in canvas units. Half a
     breadboard pitch, so a row of tie points still reads as a straight
     run rather than a string of independent points. */
  var RUN_EPS = 7.5;

  var FLAT = { x: 1, y: 0 };

  /* ---------- terminal facing ------------------------------------ */

  /* Which way a terminal points, as a unit vector in the component's
     own (unrotated) frame. `pin` is optional: pass just a def to ask
     about the component as a whole.

     Two rules, in order:

       1. Edge proximity. A terminal sits in the 2.54 mm hole it was
          drilled for, so if it is near one edge of the body that edge
          is the one it faces. This handles every part with leads —
          resistor, pushbutton, servo, motor, battery, rails.

       2. Cardinal rule. Parts like the UNO draw their header pins a
          third of the way in from the board edge, so rule 1 finds
          nothing. For a part at least as wide as it is tall, the left
          half faces left and the right half faces right; for a taller
          part, the top half faces up and the bottom half faces down.

     The result is the outward sense only — the caller is responsible
     for rotating it if the component is placed rotated. */
  G.faceOf = function (def, pin) {
    if (!def) return { x: FLAT.x, y: FLAT.y };
    if (!pin) {
      /* A whole component: the direction a cable would leave its body.
         Wider than tall leaves sideways, taller than wide leaves up. */
      return def.w >= def.h ? { x: 1, y: 0 } : { x: 0, y: -1 };
    }

    var w = def.w, h = def.h;
    if (!w || !h) return { x: FLAT.x, y: FLAT.y };

    var dl = pin.x, dr = w - pin.x, dt = pin.y, db = h - pin.y;
    var min = Math.min(dl, dr, dt, db);
    var thresh = Math.min(w, h) * EDGE_FRAC;

    if (min <= thresh) {
      if (min === dl) return { x: -1, y: 0 };
      if (min === dr) return { x: 1, y: 0 };
      if (min === dt) return { x: 0, y: -1 };
      return { x: 0, y: 1 };
    }

    /* Interior terminal: split by whichever axis has more room, i.e.
       leave towards the nearer half of the longer span. */
    if (w >= h) return pin.x < w / 2 ? { x: -1, y: 0 } : { x: 1, y: 0 };
    return pin.y < h / 2 ? { x: 0, y: -1 } : { x: 0, y: 1 };
  };

  /* Rotate an unrotated-frame direction into world space. Matches the
     rotation the renderer already applies to a component
     (`rotate(rot, w/2, h/2)`), and matches pinPos(). */
  G.rotateDir = function (dir, rotDeg) {
    var a = ((rotDeg || 0) * Math.PI) / 180;
    if (!a) return { x: dir.x, y: dir.y };
    var c = Math.cos(a), s = Math.sin(a);
    var x = dir.x * c - dir.y * s;
    var y = dir.x * s + dir.y * c;
    /* Snap near-axis results so an axis-aligned wire stays exactly
       axis-aligned after a 90/180/270 degree rotation, instead of
       picking up 1e-16 of the other component and rendering a
       hairline kink. */
    if (Math.abs(x) < 1e-9) x = 0;
    if (Math.abs(y) < 1e-9) y = 0;
    return { x: x, y: y };
  };

  /* ---------- cardinal / run classification ---------------------- */

  function isCardinal(dir) {
    return (dir.x === 0 && dir.y !== 0) || (dir.y === 0 && dir.x !== 0);
  }

  /* Two terminals in the same place with the same direction, and that
     direction axis-aligned: pin headers look exactly like this. The
     wire should be a dead-straight run between them, so no lead is
     laid down at all. */
  function isCollinearRun(pa, pb, da, db) {
    if (!isCardinal(da)) return false;
    var col = da.x !== 0
      ? Math.abs(pa.y - pb.y) <= RUN_EPS && da.y === 0
      : Math.abs(pa.x - pb.x) <= RUN_EPS && da.x === 0;
    if (!col) return false;
    /* the two ends must leave in the same sense, not opposite */
    if (da.x * db.x + da.y * db.y < 0) return false;
    return true;
  }

  /* True when the line from a to b sets off in the same general
     direction as `dir` (i.e. the wire would be running "into" the
     terminal rather than away from it). Used to decide the sign of a
     lead, not to route. */
  function leavesOutward(pa, pb, dir) {
    return (pb.x - pa.x) * dir.x + (pb.y - pa.y) * dir.y;
  }

  G.isCollinearRun = isCollinearRun;

  /* ---------- path ------------------------------------------------ */

  /* The control point for a cubic Bezier that starts at `p`, leaves
     along `dir`, and should bend towards `target`.

     `sign` is +1 to lead outward (a normal terminal) or -1 to lead
     inward (a terminal that is being approached broadside, where the
     wire should tuck into the part rather than bulge out of it).

     `along` is the projection of the chord onto `dir`: the lead is
     capped at 45% of it so the two bezier handles can never overshoot
     each other and make the curve loop on itself. */
  function control(p, dir, target, sign, along) {
    if (dir.x === 0 && dir.y === 0) {
      return { x: p.x + (target.x - p.x) * 0.5, y: p.y + (target.y - p.y) * 0.5 };
    }
    var len = LEAD_LEN;
    if (along > 0) len = Math.min(len, along * 0.45);
    return { x: p.x + dir.x * len * sign, y: p.y + dir.y * len * sign };
  }

  /* Build the `d` attribute for one wire.

     pa, pb  endpoint positions in canvas units
     da, db  unit vectors: which way each terminal faces
     opts.slack  overrides the computed belly (used by the drag ghost,
                 which should look taut because nothing is attached yet)

     Returns the `d` string. */
  /* The four control points of the curve that is ACTUALLY DRAWN, with the
     gravity slack already folded in. Every consumer of the geometry — the
     visible stroke, the interaction band, the junction dots — must build
     from this one function, or two of them will disagree about where the
     wire is. `wirePath` and `hitPath` both do.

     `straight` is true for the two degenerate cases (same pin, or a
     collinear run along a header) where the drawn shape is a plain line. */
  function drape(pa, pb, da, db, opts) {
    da = da || FLAT;
    db = db || FLAT;
    opts = opts || {};

    var dx = pb.x - pa.x, dy = pb.y - pa.y;
    var dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 0.5 || isCollinearRun(pa, pb, da, db)) {
      return { p0: pa, c0: pa, c1: pb, p1: pb, straight: true, dist: dist };
    }

    var alongA = dx * da.x + dy * da.y;
    var alongB = (pa.x - pb.x) * db.x + (pa.y - pb.y) * db.y;

    /* Lead outward when the far end is off to that side. When it is
       behind the terminal, lead *into* the part instead — that is how
       a real lead bends back on itself, and it stops the curve from
       bowing out over the body it just left. */
    var ca = control(pa, da, pb, alongA >= 0 ? 1 : -1, alongA);
    var cb = control(pb, db, pa, alongB >= 0 ? 1 : -1, alongB);

    /* Gravity: the belly of a laid-down lead hangs, it does not arc
       symmetric. `slack` scales with the arc but saturates, so a metre
       of wire does not drape off the canvas. */
    var slack = opts.slack != null ? opts.slack : G.slackFor(dist);

    return {
      p0: pa,
      c0: { x: ca.x, y: ca.y + slack },
      c1: { x: cb.x, y: cb.y + slack },
      p1: pb,
      straight: false,
      dist: dist
    };
  }

  /* Build the `d` attribute for one wire.

     pa, pb  endpoint positions in canvas units
     da, db  unit vectors: which way each terminal faces
     opts.slack  overrides the computed belly (used by the drag ghost,
                 which should look taut because nothing is attached yet)

     Returns the `d` string. */
  G.wirePath = function (pa, pb, da, db, opts) {
    var c = drape(pa, pb, da, db, opts);
    if (c.straight) {
      return "M" + c.p0.x + " " + c.p0.y + " L " + c.p1.x + " " + c.p1.y;
    }
    return "M" + c.p0.x + " " + c.p0.y +
           " C " + c.c0.x + " " + c.c0.y +
           " " + c.c1.x + " " + c.c1.y +
           " " + c.p1.x + " " + c.p1.y;
  };

  /* Belly depth for a given arc span. Deliberately restrained: this is
     a jumper sitting on a bench, not a cable being lifted. */
  G.slackFor = function (dist) {
    if (!dist || dist < 1) return 0;
    return Math.min(44, 8 + dist * 0.14);
  };

  /* The sub-curve between t0 and t1, EXACTLY.

     Two rounds of the de Casteljau recurrence: split at t1, keep the left
     part, split that at t0/t1, keep the right part. The result is the same
     curve, just re-parameterised — no sampling, no approximation, so a
     trimmed path cannot drift away from the path it was trimmed from. */
  function splitCubic(p0, c0, c1, p1, t0, t1) {
    function lerp(a, b, t) {
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    /* Split [A,B] at t, returning both halves. */
    function split(A, B, C, D, t) {
      var ab = lerp(A, B, t), bc = lerp(B, C, t), cd = lerp(C, D, t);
      var abc = lerp(ab, bc, t), bcd = lerp(bc, cd, t);
      var m = lerp(abc, bcd, t);
      return [{ p0: A, c0: ab, c1: abc, p1: m },
              { p0: m, c0: bcd, c1: cd, p1: D }];
    }
    /* Scale t0 into the left half produced by splitting at t1. */
    var k = t1 <= 1e-9 ? 0 : t0 / t1;
    var left = split(p0, c0, c1, p1, t1)[0];
    return split(left.p0, left.c0, left.c1, left.p1, k)[1];
  }

  /* The dashed wire drawn while the user is dragging from a pin. Same
     routing, but computed against the cursor rather than a terminal,
     and slightly taut so it reads as "not attached yet". */
  G.ghostPath = function (from, da, pt) {
    var dx = pt.x - from.x, dy = pt.y - from.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 0.5) return "";
    var along = dx * da.x + dy * da.y;
    var sign = along >= 0 ? 1 : -1;
    var ca = control(from, da, pt, sign, along);
    var slack = G.slackFor(dist) * 0.5;
    return "M" + from.x + " " + from.y +
           " C " + ca.x + " " + (ca.y + slack) +
           " " + pt.x + " " + pt.y +
           " " + pt.x + " " + pt.y;
  };

  /* ---------- measurement helpers --------------------------------- */

  /* Middle of the rendered curve, used to place a junction dot ON the
     wire rather than on the chord between its ends. For a cubic Bezier
     with control points c1/c2 this is the exact t=0.5 point. */
  G.midPoint = function (pa, pb, ca, cb) {
    return {
      x: (pa.x + 3 * ca.x + 3 * cb.x + pb.x) / 8,
      y: (pa.y + 3 * ca.y + 3 * cb.y + pb.y) / 8
    };
  };

  /* Point at parameter t along a cubic, for sampling/hit helpers. */
  G.pointAt = function (pa, ca, cb, pb, t) {
    var mt = 1 - t;
    var a = mt * mt * mt, b = 3 * mt * mt * t, c = 3 * mt * t * t, d = t * t * t;
    return {
      x: a * pa.x + b * ca.x + c * cb.x + d * pb.x,
      y: a * pa.y + b * ca.y + c * cb.y + d * pb.y
    };
  };

  /* Direction a wire arrives at its endpoint, i.e. the tangent of the
     curve at t=1 pointing outwards. Used for the ARROW indicator and
     for deciding which side a label should sit on. */
  G.endTangent = function (pa, ca, cb, pb) {
    var x = pb.x - cb.x, y = pb.y - cb.y;
    var m = Math.sqrt(x * x + y * y);
    if (m < 1e-9) return { x: 1, y: 0 };
    return { x: x / m, y: y / m };
  };

  /* The curve's shape, reported rather than emitted.

     `straight` says whether the drawn form is a plain line (same pin, or
     a collinear run of header pins) so callers can style it differently.

     `ca`/`cb` are the handles WITHOUT the gravity slack folded in — the
     geometric skeleton, not the draped wire. Anything that needs the
     curve as drawn (the band, junction placement, tangents at the ends)
     must use drape()/wirePath() instead, or it will be working against a
     curve that is up to `slackFor()` units away from the one on screen. */
  G.controls = function (pa, pb, da, db) {
    da = da || FLAT;
    db = db || FLAT;
    var dx = pb.x - pa.x, dy = pb.y - pa.y;
    if (isCollinearRun(pa, pb, da, db)) {
      return { ca: { x: pa.x, y: pa.y }, cb: { x: pb.x, y: pb.y }, straight: true };
    }
    var alongA = dx * da.x + dy * da.y;
    var alongB = (pa.x - pb.x) * db.x + (pa.y - pb.y) * db.y;
    return {
      ca: control(pa, da, pb, alongA >= 0 ? 1 : -1, alongA),
      cb: control(pb, db, pa, alongB >= 0 ? 1 : -1, alongB),
      straight: false
    };
  };

  /* ---------- interaction geometry ---------------------------------

     The band that receives a click is NOT the same shape as the wire
     that is drawn. A wire's interaction band is 16 units wide, and it
     has to sit above the components to beat their hit rectangles — but
     then it also beats the TERMINAL the wire lands on, and a pin you
     have already wired becomes impossible to wire again.

     So the band is pulled back from both ends by the terminal's own hit
     radius. The wire is still selectable along its whole visible length;
     only the last few units, where it is covered by the terminal anyway,
     are left to the terminal. This mirrors what `LEAD_LEN` already does
     for the visible stroke.

     Built from drape(), i.e. from the curve that is actually drawn, so
     the band can never wander off the wire it belongs to. Trimming is
     measured as ARC LENGTH along that curve, not as a fraction of the
     straight-line chord — using the chord here is what made an earlier
     version of this bow away from the wire.

     Returns a `d` string, or the untrimmed path when the wire is too
     short to trim (trimming both ends would invert it). */
  G.hitPath = function (pa, pb, da, db, opts) {
    opts = opts || {};
    var trimA = opts.trimA != null ? opts.trimA : 0;
    var trimB = opts.trimB != null ? opts.trimB : 0;
    var c = drape(pa, pb, da, db, opts);
    if (trimA <= 0 && trimB <= 0 || c.dist < 0.5) {
      return G.wirePath(pa, pb, da, db, opts);
    }

    var at = function (t) { return G.pointAt(c.p0, c.c0, c.c1, c.p1, t); };

    /* Arc length by walking the curve. 64 segments is ample: the longest
       wire on the canvas is a few hundred units, so the error is well
       under a unit — far smaller than the band's own 16-unit width. */
    var N = 64, cum = [0], prev = at(0);
    for (var i = 1; i <= N; i++) {
      var q = at(i / N);
      cum.push(cum[i - 1] + Math.sqrt((q.x - prev.x) * (q.x - prev.x) + (q.y - prev.y) * (q.y - prev.y)));
      prev = q;
    }
    var total = cum[N];
    if (total < 1e-6) return G.wirePath(pa, pb, da, db, opts);

    /* Never trim away more than 40% from each end: past that the band
       stops being a usable target and the two trims would meet. */
    var maxTrim = total * 0.4;
    if (trimA > maxTrim) trimA = maxTrim;
    if (trimB > maxTrim) trimB = maxTrim;
    if (trimA + trimB >= total) return G.wirePath(pa, pb, da, db, opts);

    /* Arc length -> curve parameter, by inverting the table above. */
    var tAtLen = function (len) {
      for (var k = 1; k <= N; k++) {
        if (cum[k] >= len) {
          var span = cum[k] - cum[k - 1];
          var f = span < 1e-9 ? 0 : (len - cum[k - 1]) / span;
          return (k - 1 + f) / N;
        }
      }
      return 1;
    };

    var tA = tAtLen(trimA), tB = tAtLen(total - trimB);

    /* Take the sub-curve EXACTLY, by De Casteljau. Approximating it by
       hanging new handles off the end tangents does not work: those
       handles are `LEAD_LEN` (15) long by construction, and a segment
       length derived from the whole sub-arc overshoots them badly — an
       early version of this drifted up to 89 units off a 400-unit wire,
       which is 5x the band's own width. Splitting the control polygon is
       exact, so the band is the drawn curve by definition. */
    var sub = splitCubic(c.p0, c.c0, c.c1, c.p1, tA, tB);

    return "M" + sub.p0.x + " " + sub.p0.y +
           " C " + sub.c0.x + " " + sub.c0.y +
           " " + sub.c1.x + " " + sub.c1.y +
           " " + sub.p1.x + " " + sub.p1.y;
  };

  /* ---------- routed paths (rounded polylines) ----------------------

     A ROUTED wire is one the user has explicitly tidied with the Smart
     Rewire tool. Instead of the gravity-draped curve above, it follows a
     skeleton of straight runs joined by rounded corners — the shape a
     jumper takes when it is laid into a channel rather than dropped.

     The skeleton is chosen by wire-router.js; everything about turning a
     skeleton into a `d` string lives here, so the router never has to
     know what a bezier is and the geometry never has to know what a lane
     is. That is the seam the two modules share. */

  /* Drop points that sit on the straight line between their neighbours.
     A skeleton arrives with redundant vertices whenever a turn lands at
     the same coordinate as an end (a straight run, a degenerate Z), and
     rounding a collinear vertex would put a spurious bulge in a wire
     that should read as a single straight run.

     A vertex is kept when the two runs meeting there actually turn:
     non-collinear (`cross` != 0) and not doubling back (`dot` >= 0). The
     test is `>= 0`, not `> 0`, because a RIGHT ANGLE has a dot product of
     exactly zero — using `> 0` silently deleted every 90-degree corner,
     which is the one shape an orthogonal router makes most of. */
  function simplify(pts) {
    if (!pts || pts.length < 3) return (pts || []).slice();
    var out = [pts[0]];
    for (var i = 1; i < pts.length - 1; i++) {
      var a = out[out.length - 1], b = pts[i], c = pts[i + 1];
      var cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      var sameWay = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y);
      if (Math.abs(cross) > 1e-6 && sameWay >= 0) out.push(b);
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  function segLen(a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /* Walk a polyline and return the sub-polyline between two arc-length
     offsets, with interpolated endpoints. Used to pull the interaction
     band back from a terminal exactly as hitPath() does for a curve. */
  function trimPolyline(pts, from, to) {
    var i, segs = [], total = 0;
    for (i = 1; i < pts.length; i++) {
      var L = segLen(pts[i - 1], pts[i]);
      segs.push(L);
      total += L;
    }
    if (total < 1e-6) return pts.slice();

    var at = function (len) {
      var run = 0;
      for (var k = 0; k < segs.length; k++) {
        if (run + segs[k] >= len || k === segs.length - 1) {
          var f = segs[k] < 1e-9 ? 0 : (len - run) / segs[k];
          if (f < 0) f = 0;
          if (f > 1) f = 1;
          return { x: pts[k].x + (pts[k + 1].x - pts[k].x) * f,
                   y: pts[k].y + (pts[k + 1].y - pts[k].y) * f };
        }
        run += segs[k];
      }
      return pts[pts.length - 1];
    };

    var start = at(from), end = at(to);
    var out = [start];
    var run2 = 0;
    for (i = 0; i < segs.length; i++) {
      run2 += segs[i];
      if (run2 > from && run2 < to) out.push(pts[i + 1]);
    }
    out.push(end);
    return out;
  }

  /* `d` for a skeleton, with every interior corner rounded.

     `radius` is clamped to half of the shorter adjacent run, so a short
     run can never be over-rounded into a bulge, and a corner between two
     very short runs simply stays sharp rather than inverting. */
  G.polyPath = function (pts, radius, opts) {
    opts = opts || {};
    if (!pts || pts.length < 2) return "";
    var list = simplify(pts);

    if (opts.trimA || opts.trimB) {
      var t = 0, i;
      for (i = 1; i < list.length; i++) t += segLen(list[i - 1], list[i]);
      var a = opts.trimA || 0, b = opts.trimB || 0;
      var maxTrim = t * 0.4;
      if (a > maxTrim) a = maxTrim;
      if (b > maxTrim) b = maxTrim;
      if (a + b < t) list = simplify(trimPolyline(list, a, t - b));
      if (list.length < 2) list = simplify(pts);
    }

    if (list.length < 2) return "";
    var r = radius == null ? 8 : radius;
    var d = "M" + list[0].x + " " + list[0].y;
    for (i = 1; i < list.length - 1; i++) {
      var prev = list[i - 1], cur = list[i], next = list[i + 1];
      var lin = segLen(prev, cur), lout = segLen(cur, next);
      if (lin < 1e-6 || lout < 1e-6) continue;
      var inx = (cur.x - prev.x) / lin, iny = (cur.y - prev.y) / lin;
      var outx = (next.x - cur.x) / lout, outy = (next.y - cur.y) / lout;
      var rr = Math.min(r, lin / 2, lout / 2);
      if (rr < 0.5) { d += " L " + cur.x + " " + cur.y; continue; }
      var p1 = { x: cur.x - inx * rr, y: cur.y - iny * rr };
      var p2 = { x: cur.x + outx * rr, y: cur.y + outy * rr };
      d += " L " + p1.x + " " + p1.y + " Q " + cur.x + " " + cur.y + " " + p2.x + " " + p2.y;
    }
    var last = list[list.length - 1];
    d += " L " + last.x + " " + last.y;
    return d;
  };

  /* Sample a skeleton as a dense point list, for crossing tests and for
     the offline drift check that proves a routed band follows its wire. */
  G.polySamples = function (pts, n) {
    if (!pts || pts.length < 2) return [];
    var out = [], total = 0, i;
    for (i = 1; i < pts.length; i++) total += segLen(pts[i - 1], pts[i]);
    if (total < 1e-6) return [pts[0]];
    var step = total / Math.max(1, n || 64);
    var idx = 1, run = 0, cur = pts[0], seg = segLen(pts[0], pts[1]);
    out.push(pts[0]);
    for (var s = 1; s <= (n || 64); s++) {
      var want = step * s;
      while (idx < pts.length && run + seg < want) {
        run += seg;
        idx++;
        if (idx < pts.length) seg = segLen(pts[idx - 1], pts[idx]);
      }
      if (idx >= pts.length) { out.push(pts[pts.length - 1]); break; }
      var f = seg < 1e-9 ? 0 : (want - run) / seg;
      out.push({ x: pts[idx - 1].x + (pts[idx].x - pts[idx - 1].x) * f,
                 y: pts[idx - 1].y + (pts[idx].y - pts[idx - 1].y) * f });
    }
    return out;
  };

  /* The DRAWN curve for one wire, sampled into a polyline.

     The router works only in polylines, so this is how the wire's
     current shape is handed to it — and it is deliberately built from
     drape(), i.e. from the curve that is on screen including its slack,
     not from the un-draped skeleton. The router scores the shape the
     user can actually see. */
  G.samples = function (pa, pb, da, db, n) {
    var c = drape(pa, pb, da, db);
    var count = Math.max(2, n || 24);
    if (c.straight) return [c.p0, c.p1];
    var out = [];
    for (var i = 0; i <= count; i++) {
      out.push(G.pointAt(c.p0, c.c0, c.c1, c.p1, i / count));
    }
    return out;
  };

  window.NXWireGeom = G;
  if (typeof module !== "undefined" && module.exports) module.exports = G;
})();
