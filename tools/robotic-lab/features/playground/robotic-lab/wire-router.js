/* ============================================================
   NEXORA · Robotic Lab · Wire router
   ------------------------------------------------------------
   Chooses a PATH for each wire. It never chooses a CONNECTION.

   A wire's identity is its two terminals, and that is all this module
   is allowed to reason about: it receives endpoints and terminal
   facings, and returns a skeleton of straight runs joined by corners.
   It cannot move a terminal, cannot reorder an endpoint, and has no
   access to colour, thickness, net membership or the simulator — the
   separation is structural, not a convention, so "rewire the path,
   never the connection" holds by construction.

   Pure geometry: no DOM, no state, no globals beyond the one export.
   That is what lets it be driven from node in the drill suite.

   The seam with wire-geometry.js: this module decides WHERE the wire
   goes (a list of points); wire-geometry.js decides what that looks
   like (a rounded `d` string). Neither knows the other's job.

   ------------------------------------------------------------------
   WHY THE SMOOTH CURVE IS A CANDIDATE

   The caller passes the wire's CURRENT drawn curve, sampled, as
   `smooth`. It competes with every orthogonal route on equal terms,
   and when it wins the wire is left exactly as it was.

   That is not a nicety, it is what stops the tool making things worse.
   An orthogonal Z-route is the right shape for wires that run side by
   side, but it is the WRONG shape for two wires whose endpoints are in
   reversed order (A top-left to bottom-right, B bottom-left to
   top-right). There is no lane choice that fixes that: if the two
   turning x-coordinates differ, the wires lie on top of each other
   along one of the shared rows; if they are equal, they lie on top of
   each other along the shared column. Either way the result is a merged
   run that reads as ONE wire, which is strictly worse than the clean
   single-point crossing the draped curve already produces.

   So crossings and overlaps are costed differently — an overlap is ten
   times worse — and the smooth curve is always available to fall back
   to. The router can then only ever adopt a route that genuinely
   improves the picture, which is also what makes "press it twice and
   nothing moves" true rather than hopeful.

   Determinism is a requirement, not a nicety. Everything here is a
   pure function of the endpoints, the obstacles and the wire ORDER,
   with ties broken towards the smaller change. No randomness, and no
   iteration over object keys whose order the engine does not promise.
   ============================================================ */
(function () {
  "use strict";

  var R = {};

  var LEAD = 15;        /* how far a wire runs along its terminal normal */
  var CLEARANCE = 10;   /* minimum separation between parallel lanes      */
  var RADIUS = 8;       /* corner rounding, handed to wire-geometry       */
  var CROSS_IGNORE = 12; /* ignore conflicts this close to an endpoint    */

  /* Cost weights. Ordered exactly as the brief prioritises: a
     component collision outweighs any number of crossings, an overlap
     outweighs a crossing, a crossing outweighs any amount of length. */
  var W_HIT = 1e6;
  var W_OVERLAP = 1e5;
  var W_CROSS = 1e4;
  var W_BEND = 30;
  var W_LEN = 0.02;

  /* ---------- small vector helpers -------------------------------- */

  function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
  function len(a, b) { var d = sub(a, b); return Math.sqrt(d.x * d.x + d.y * d.y); }

  /* Is this facing axis-aligned enough to route orthogonally? A
     terminal that faces diagonally has no "outward" run to build on, so
     its wire keeps the draped curve and this module returns null. */
  function axisOf(d) {
    if (!d) return null;
    if (Math.abs(d.x) >= 0.9) return "h";
    if (Math.abs(d.y) >= 0.9) return "v";
    return null;
  }

  /* ---------- segment intersection -------------------------------- */

  function orient(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  /* Do two segments properly cross? Touching at a shared endpoint is
     not a crossing — two wires leaving the same terminal share a point
     by design, and counting that would make every bundle "cross". */
  function segsCross(p1, p2, p3, p4) {
    var d1 = orient(p3, p4, p1), d2 = orient(p3, p4, p2);
    var d3 = orient(p1, p2, p3), d4 = orient(p1, p2, p4);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
           ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }

  /* Do two collinear segments overlap along their shared line?

     This is the defect a crossing test cannot see, and it is the worse
     of the two: two wires that turn at the same place lie ON TOP of
     each other for the whole shared run, so they read as one wire and
     one of them becomes unselectable. A collinear overlap produces no
     sign change, so `segsCross` returns false and the defect would
     score as "no conflict at all". */
  function segsOverlap(p1, p2, p3, p4) {
    var eps = 1e-6;
    if (Math.abs(orient(p1, p2, p3)) > eps || Math.abs(orient(p1, p2, p4)) > eps) return false;
    var horizontal = Math.abs(p2.x - p1.x) >= Math.abs(p2.y - p1.y);
    var at = function (p) { return horizontal ? p.x : p.y; };
    var a1 = at(p1), a2 = at(p2), b1 = at(p3), b2 = at(p4);
    var lo = Math.max(Math.min(a1, a2), Math.min(b1, b2));
    var hi = Math.min(Math.max(a1, a2), Math.max(b1, b2));
    /* a real shared length, not a single touching point */
    return hi - lo > 0.5;
  }

  /* Conflicts between two polylines, split by kind. Conflicts within
     CROSS_IGNORE of either wire's own ends are ignored: wires sharing a
     terminal, and wires leaving a dense header, all converge there
     legitimately and there is nothing to fix. */
  function conflict(A, B) {
    var out = { cross: 0, overlap: 0 }, i, j;
    for (i = 1; i < A.length; i++) {
      for (j = 1; j < B.length; j++) {
        var p = A[i - 1], q = A[i], r = B[j - 1], s = B[j];
        var ov = segsOverlap(p, q, r, s);
        var cr = ov ? false : segsCross(p, q, r, s);
        if (!ov && !cr) continue;
        var mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
        if (nearEnd(A, mx, my) || nearEnd(B, mx, my)) continue;
        if (ov) out.overlap++; else out.cross++;
      }
    }
    return out;
  }

  function nearEnd(poly, x, y) {
    var a = poly[0], b = poly[poly.length - 1];
    var dx1 = x - a.x, dy1 = y - a.y, dx2 = x - b.x, dy2 = y - b.y;
    return (dx1 * dx1 + dy1 * dy1) < CROSS_IGNORE * CROSS_IGNORE ||
           (dx2 * dx2 + dy2 * dy2) < CROSS_IGNORE * CROSS_IGNORE;
  }

  function bbox(poly) {
    var b = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
    for (var i = 0; i < poly.length; i++) {
      if (poly[i].x < b.x1) b.x1 = poly[i].x;
      if (poly[i].y < b.y1) b.y1 = poly[i].y;
      if (poly[i].x > b.x2) b.x2 = poly[i].x;
      if (poly[i].y > b.y2) b.y2 = poly[i].y;
    }
    return b;
  }

  /* Two polylines can only conflict if their boxes overlap (with a
     margin for the endpoint-ignore radius). This is what keeps the
     router linear-ish instead of quadratic on a busy canvas: a wire on
     one side of the bench is never compared against one on the other. */
  function boxesNear(a, b) {
    return !(a.x2 + CROSS_IGNORE < b.x1 || b.x2 + CROSS_IGNORE < a.x1 ||
             a.y2 + CROSS_IGNORE < b.y1 || b.y2 + CROSS_IGNORE < a.y1);
  }

  /* ---------- obstacles ------------------------------------------- */

  /* Does a segment pass through the interior of a box?

     `allowInside` says one of this segment's ends is the wire's own
     TERMINAL, which is allowed to sit inside a component footprint — a
     pin is drawn on the part, so the first few units of every wire are
     "inside" something by definition. It must not be granted to
     interior turn points: doing that excused an entire run because its
     corner happened to land in the box, which is exactly the
     pass-through this test exists to catch. */
  function segHitsBox(p, q, box, allowInside) {
    var pad = 2;
    var x1 = box.x + pad, y1 = box.y + pad;
    var x2 = box.x + box.w - pad, y2 = box.y + box.h - pad;
    if (x2 <= x1 || y2 <= y1) return false;

    var inside = function (pt) { return pt.x > x1 && pt.x < x2 && pt.y > y1 && pt.y < y2; };
    if (allowInside && (inside(p) || inside(q))) return false;

    var e = [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }];
    for (var k = 0; k < 4; k++) {
      if (segsCross(p, q, e[k], e[(k + 1) % 4])) return true;
    }
    return false;
  }

  /* How many runs of `poly` cross a component they have no business
     crossing.

     Boxes belonging to the wire's OWN endpoints are skipped: a wire
     connecting two pins of one board legitimately lives over that
     board, and the lab draws wires under their parts on purpose so the
     parts stay readable. Only an unrelated part in the way is a defect,
     and that is the case a detour should fix. */
  function obstacleHits(poly, boxes, ownComps) {
    if (!boxes || !boxes.length) return 0;
    var n = 0;
    var termA = poly[0], termB = poly[poly.length - 1];
    for (var i = 1; i < poly.length; i++) {
      var p = poly[i - 1], q = poly[i];
      var atTerminal = (p === termA || q === termA || p === termB || q === termB);
      for (var b = 0; b < boxes.length; b++) {
        if (ownComps && boxes[b].comp != null &&
            (boxes[b].comp === ownComps[0] || boxes[b].comp === ownComps[1])) continue;
        if (segHitsBox(p, q, boxes[b], atTerminal)) n++;
      }
    }
    return n;
  }

  /* ---------- skeleton construction -------------------------------- */

  /* Where the wire becomes free to turn, leaving `p` along its own
     facing.

     The sign matters and is the same rule wire-geometry.js uses for the
     draped curve: lead OUTWARD when the far end is off in that
     direction, but lead INWARD when the far end is behind the terminal.
     Without this, a terminal facing away from its partner gets a lead
     pointing backwards — the path runs 15 units the wrong way and
     doubles back past its own endpoint, which reads as a loop. */
  function leadPoint(p, d, other, lead) {
    var dot = (other.x - p.x) * d.x + (other.y - p.y) * d.y;
    var sign = dot >= 0 ? 1 : -1;
    return { x: p.x + d.x * lead * sign, y: p.y + d.y * lead * sign };
  }

  /* Build the orthogonal skeleton for one wire at a given lane.

     The lane is the coordinate of the run that connects the two ends:
     for a horizontal pair it is an x, for a vertical pair a y. The wire
     always leaves its terminal along that terminal's own facing first,
     so the last few units into every pin are straight and head-on —
     which is what makes a routed wire still read as plugged in. */
  function skeleton(a, b, lane, lead) {
    var A = { x: a.x, y: a.y }, B = { x: b.x, y: b.y };
    var da = { x: a.dx, y: a.dy }, db = { x: b.dx, y: b.dy };
    var ka = axisOf(da), kb = axisOf(db);
    if (!ka || !kb) return null;

    var A1 = leadPoint(A, da, B, lead), B1 = leadPoint(B, db, A, lead);
    var pts = [A, A1];

    if (ka === "h" && kb === "h") {
      var Lx = lane == null ? (A1.x + B1.x) / 2 : lane;
      pts.push({ x: Lx, y: A1.y });
      pts.push({ x: Lx, y: B1.y });
    } else if (ka === "v" && kb === "v") {
      var Ly = lane == null ? (A1.y + B1.y) / 2 : lane;
      pts.push({ x: A1.x, y: Ly });
      pts.push({ x: B1.x, y: Ly });
    } else if (ka === "h" && kb === "v") {
      pts.push({ x: B1.x, y: A1.y });
    } else {
      pts.push({ x: A1.x, y: B1.y });
    }
    pts.push(B1);
    pts.push(B);
    return pts;
  }

  /* A route that steps off the direct line and comes back — the shape
     needed when the direct line is blocked, or when two wires would
     otherwise have to lie on top of each other.

     `off` is how far outside the corridor the excursion runs, measured
     from the nearer edge; `sign` picks the side. The excursion is placed
     between the two ends, at fixed fractions, so the result is stable. */
  function dogleg(a, b, sign, off, lead) {
    var A = { x: a.x, y: a.y }, B = { x: b.x, y: b.y };
    var da = { x: a.dx, y: a.dy }, db = { x: b.dx, y: b.dy };
    var ka = axisOf(da), kb = axisOf(db);
    if (!ka || !kb || ka !== kb) return null;
    var A1 = leadPoint(A, da, B, lead), B1 = leadPoint(B, db, A, lead);

    if (ka === "h") {
      var y1 = A1.y, y2 = B1.y;
      var Dy = sign > 0 ? Math.max(y1, y2) + off : Math.min(y1, y2) - off;
      var span = B1.x - A1.x;
      if (Math.abs(span) < 1e-6) return null;
      var xa = A1.x + span * 0.34, xb = A1.x + span * 0.66;
      return [A, A1, { x: xa, y: y1 }, { x: xa, y: Dy },
              { x: xb, y: Dy }, { x: xb, y: y2 }, B1, B];
    }

    var x1 = A1.x, x2 = B1.x;
    var Dx = sign > 0 ? Math.max(x1, x2) + off : Math.min(x1, x2) - off;
    var vspan = B1.y - A1.y;
    if (Math.abs(vspan) < 1e-6) return null;
    var ya = A1.y + vspan * 0.34, yb = A1.y + vspan * 0.66;
    return [A, A1, { x: x1, y: ya }, { x: Dx, y: ya },
            { x: Dx, y: yb }, { x: x2, y: yb }, B1, B];
  }

  /* A route that goes around a component instead of through it.

     Only meaningful for a near-straight run: when the two lead points
     sit on the same line the lane has no effect at all (both turns land
     at the same coordinate, so the path collapses to a straight segment
     whatever the lane is) and leaving the line is the only way to miss a
     part in the way. That case is common on a bench — two parts level
     with each other and a board sitting between them. */
  function detour(a, b, box, up, lead, margin) {
    var A = { x: a.x, y: a.y }, B = { x: b.x, y: b.y };
    var da = { x: a.dx, y: a.dy }, db = { x: b.dx, y: b.dy };
    var ka = axisOf(da), kb = axisOf(db);
    if (!ka || !kb || ka !== kb) return null;
    var A1 = leadPoint(A, da, B, lead), B1 = leadPoint(B, db, A, lead);

    if (ka === "h") {
      var Y = A1.y;
      var Dy = up ? box.y - margin : box.y + box.h + margin;
      var right = B1.x >= A1.x;
      var x1 = right ? box.x - margin : box.x + box.w + margin;
      var x2 = right ? box.x + box.w + margin : box.x - margin;
      /* the excursion has to sit BETWEEN the ends, or it is not a
         detour — it is a loop out and back */
      if (right && (x1 <= A1.x || x2 >= B1.x)) return null;
      if (!right && (x1 >= A1.x || x2 <= B1.x)) return null;
      return [A, A1, { x: x1, y: Y }, { x: x1, y: Dy },
              { x: x2, y: Dy }, { x: x2, y: Y }, B1, B];
    }

    var X = A1.x;
    var Dx = up ? box.x - margin : box.x + box.w + margin;
    var down = B1.y >= A1.y;
    var y1 = down ? box.y - margin : box.y + box.h + margin;
    var y2 = down ? box.y + box.h + margin : box.y - margin;
    if (down && (y1 <= A1.y || y2 >= B1.y)) return null;
    if (!down && (y1 >= A1.y || y2 <= B1.y)) return null;
    return [A, A1, { x: X, y: y1 }, { x: Dx, y: y1 },
            { x: Dx, y: y2 }, { x: X, y: y2 }, B1, B];
  }

  /* Which lane axis does this wire use? null when it has no lane (an
     L-shaped route is fully determined by the two ends). */
  function laneAxis(a, b) {
    var ka = axisOf({ x: a.dx, y: a.dy }), kb = axisOf({ x: b.dx, y: b.dy });
    if (ka === "h" && kb === "h") return "x";
    if (ka === "v" && kb === "v") return "y";
    return null;
  }

  function defaultLane(a, b, lead) {
    var ax = laneAxis(a, b);
    if (!ax) return null;
    var A = { x: a.x, y: a.y }, B = { x: b.x, y: b.y };
    var A1 = leadPoint(A, { x: a.dx, y: a.dy }, B, lead);
    var B1 = leadPoint(B, { x: b.dx, y: b.dy }, A, lead);
    return ax === "x" ? (A1.x + B1.x) / 2 : (A1.y + B1.y) / 2;
  }

  function pathLength(poly) {
    var t = 0;
    for (var i = 1; i < poly.length; i++) t += len(poly[i - 1], poly[i]);
    return t;
  }

  /* A polyline is only usable if every coordinate is a real number.

     This guard is not paranoia: a malformed `smooth` polyline made
     every cost comparison return false (NaN is never less than
     anything), so the fallback candidate could never win and the router
     silently adopted a route that was worse than the curve it replaced.
     A bad input must degrade to "no candidate", never to "no guard". */
  function usable(poly) {
    if (!poly || poly.length < 2) return false;
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i];
      if (!p || !isFinite(p.x) || !isFinite(p.y)) return false;
    }
    return true;
  }

  /* Corners actually present after collinear runs are dropped. Counted
     the same way the renderer simplifies, so the cost reflects what is
     drawn rather than what was proposed. */
  function cornerCount(poly) {
    var n = 0;
    for (var i = 1; i < poly.length - 1; i++) {
      var a = poly[i - 1], b = poly[i], c = poly[i + 1];
      var cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      if (Math.abs(cross) > 1e-6) n++;
    }
    return n;
  }

  /* ---------- the optimiser --------------------------------------- */

  /* Snap a diagonal facing to its dominant axis — routing input only.
     The renderer keeps the true facing, and the exported builders
     (skeleton/dogleg/detour) still return null for diagonals, so their
     unit behaviour is unchanged. Unknown (zero) facings pass through
     untouched and keep the old drape fallback. Without this, any
     rotated terminal kept the draped curve forever and Smart Rewire
     silently skipped it. */
  function snapEnd(e) {
    if (!e || e.dx == null || e.dy == null) return e;
    if (Math.abs(e.dx) >= 0.9 || Math.abs(e.dy) >= 0.9) return e;
    if (Math.abs(e.dx) < 1e-9 && Math.abs(e.dy) < 1e-9) return e;
    if (Math.abs(e.dx) >= Math.abs(e.dy)) {
      return { comp: e.comp, x: e.x, y: e.y, dx: e.dx < 0 ? -1 : 1, dy: 0 };
    }
    return { comp: e.comp, x: e.x, y: e.y, dx: 0, dy: e.dy < 0 ? -1 : 1 };
  }

  /* wires: [{ id, a:{x,y,dx,dy}, b:{x,y,dx,dy}, smooth?: [{x,y},...] }]
     opts:  { lead, clearance, obstacles:[{x,y,w,h}], maxLanes }

     Returns { routes: {id: points}, changed, crossingsBefore,
               crossingsAfter, overlapsBefore, overlapsAfter,
               leftover: [ids still conflicting], passes,
               clearanceUsed, considered } */
  R.optimize = function (wires, opts) {
    opts = opts || {};
    var lead = opts.lead == null ? LEAD : opts.lead;
    var clear = opts.clearance == null ? CLEARANCE : opts.clearance;
    var boxes = opts.obstacles || [];
    var maxLanes = opts.maxLanes == null ? 2 : opts.maxLanes;

    var list = (wires || []).filter(function (w) { return w && w.a && w.b; });
    /* A wire whose two ends are the same point has no path to choose. */
    list = list.filter(function (w) { return !(w.a.x === w.b.x && w.a.y === w.b.y); });

    /* Diagonal facings snap to their dominant axis (see snapEnd): routing
       input only, so previously-skipped rotated terminals now route. */
    list = list.map(function (w) {
      return { id: w.id, a: snapEnd(w.a), b: snapEnd(w.b), smooth: w.smooth };
    });

    var n = list.length;

    /* One full pipeline at a scaled clearance — see the adaptive loop
       after runOnce. The `clear` parameter shadows the option, so every
       lane offset, dogleg excursion and detour margin scales together
       with no other change. */
    function runOnce(list, boxes, lead, clear, maxLanes) {
      var i, k;

    /* --- lanes, spread so a bundle runs in parallel ---------------- */
    var lanes = [];
    for (i = 0; i < n; i++) lanes.push(defaultLane(list[i].a, list[i].b, lead));
    spreadLanes(list, lanes, clear, lead);

    /* --- candidate set per wire ------------------------------------
       Deterministic and bounded: the current drawn curve, the default
       lane, a few lane offsets, and an excursion to each side. */
    var ownComps = [];
    var cands = [];
    for (i = 0; i < n; i++) {
      var w = list[i], set = [];
      /* the two components this wire is allowed to live over */
      ownComps.push([w.a.comp, w.b.comp]);
      if (usable(w.smooth)) set.push({ pts: w.smooth, smooth: true });
      var z = skeleton(w.a, w.b, lanes[i], lead);
      if (z) set.push({ pts: z, lane: lanes[i] });
      if (lanes[i] != null) {
        for (k = 1; k <= maxLanes; k++) {
          var zp = skeleton(w.a, w.b, lanes[i] + k * clear, lead);
          if (zp) set.push({ pts: zp, lane: lanes[i] + k * clear });
          var zm = skeleton(w.a, w.b, lanes[i] - k * clear, lead);
          if (zm) set.push({ pts: zm, lane: lanes[i] - k * clear });
        }
      }
      var du = dogleg(w.a, w.b, 1, clear * 2, lead);
      if (du) set.push({ pts: du });
      var dd = dogleg(w.a, w.b, -1, clear * 2, lead);
      if (dd) set.push({ pts: dd });
      if (boxes.length) {
        for (k = 0; k < boxes.length; k++) {
          var d1 = detour(w.a, w.b, boxes[k], true, lead, clear);
          if (d1) set.push({ pts: d1 });
          var d2 = detour(w.a, w.b, boxes[k], false, lead, clear);
          if (d2) set.push({ pts: d2 });
        }
      }
      cands.push(set);
    }

    /* --- baseline = what the user sees right now ------------------- */
    var current = [];
    for (i = 0; i < n; i++) {
      current.push(cands[i].length && cands[i][0].smooth ? cands[i][0].pts
                 : (cands[i][1] ? cands[i][1].pts : null));
    }
    var beforeStats = countAll(current);

    /* --- choose ----------------------------------------------------
       Each wire keeps the candidate with the lowest cost against the
       others' current choices. Passes repeat in the same wire order
       until a full pass changes nothing (capped), so an early wire can
       still move out of the way once a later wire has settled — one
       pass alone can leave exactly that standoff in place. Every
       adoption strictly improves, so the sequence terminates; the cap
       is a backstop, not the mechanism. Deterministic throughout:
       same inputs, same order, same result. */
    var chosen = current.slice();
    var bboxes = current.map(function (p) { return p ? bbox(p) : null; });
    var passes = 0, moved = true;
    var MAX_PASSES = 8;

    while (moved && passes < MAX_PASSES) {
      moved = false;
      passes++;
      for (i = 0; i < n; i++) {
        if (!cands[i].length) continue;
        var best = null, bestCost = Infinity;
        for (k = 0; k < cands[i].length; k++) {
          var c = cands[i][k];
          var cost = costOf(c.pts, chosen, bboxes, i, boxes, ownComps[i]);
          /* Strictly better only, and ties keep the EARLIER candidate.
             The earlier candidate is the smooth curve or the default
             lane, so a wire that is already fine is never nudged. */
          if (cost < bestCost - 1e-9) { bestCost = cost; best = c; }
        }
        if (best && best.pts !== chosen[i]) {
          chosen[i] = best.pts;
          bboxes[i] = bbox(best.pts);
          moved = true;
        }
      }
    }

    var afterStats = countAll(chosen);

    /* Wires still carrying the defects that matter — overlaps and runs
       through unrelated parts. Plain crossings are tolerated by design
       (the cost model prices them cheapest), so they are not leftovers. */
    var leftover = [];
    for (i = 0; i < n; i++) {
      if (!chosen[i]) continue;
      var bad = 0;
      for (var j = 0; j < n; j++) {
        if (j === i || !chosen[j]) continue;
        if (!boxesNear(bboxes[i], bboxes[j])) continue;
        var cc = conflict(chosen[i], chosen[j]);
        bad += cc.overlap;
      }
      if (obstacleHits(chosen[i], boxes, ownComps[i]) > 0) bad++;
      if (bad > 0) leftover.push(list[i].id);
    }

    var routes = {};
    var changed = 0;
    for (i = 0; i < n; i++) {
      var pick = null;
      for (k = 0; k < cands[i].length; k++) {
        if (cands[i][k].pts === chosen[i]) { pick = cands[i][k]; break; }
      }
      /* A wire that chose its own drawn curve keeps NO route: the
         renderer falls back to the draped geometry, which is what it
         was already drawing. */
      if (!pick || pick.smooth) continue;
      routes[list[i].id] = chosen[i];
      changed++;
    }

    return {
      routes: routes,
      changed: changed,
      considered: n,
      crossingsBefore: beforeStats.cross,
      crossingsAfter: afterStats.cross,
      overlapsBefore: beforeStats.overlap,
      overlapsAfter: afterStats.overlap,
      leftover: leftover,
      passes: passes,
      clearanceUsed: clear
    };
    }

    function betterResult(a, b) {
      if (a.overlapsAfter !== b.overlapsAfter) return a.overlapsAfter < b.overlapsAfter;
      return a.crossingsAfter < b.crossingsAfter;
    }

    /* --- adaptive clearance --------------------------------------
       Dense canvases defeat any single lane spacing: run the pipeline
       at widening clearances and keep the genuinely better picture
       (fewer overlaps, then fewer crossings; ties keep the tighter
       spacing). Early exit the moment nothing conflicts, so the common
       case costs exactly one run. */
    var scales = [1, 1.6, 2.5];
    var best = null;
    for (var s = 0; s < scales.length; s++) {
      var attempt = runOnce(list, boxes, lead, clear * scales[s], maxLanes);
      if (!best || betterResult(attempt, best)) best = attempt;
      if (best.overlapsAfter === 0 && best.crossingsAfter === 0) break;
    }
    return best;
  };

  /* Total conflicts across a set of polylines. */
  function countAll(polys) {
    var out = { cross: 0, overlap: 0 };
    var boxes = polys.map(function (p) { return p ? bbox(p) : null; });
    for (var i = 0; i < polys.length; i++) {
      if (!polys[i]) continue;
      for (var j = i + 1; j < polys.length; j++) {
        if (!polys[j]) continue;
        if (!boxesNear(boxes[i], boxes[j])) continue;
        var c = conflict(polys[i], polys[j]);
        out.cross += c.cross;
        out.overlap += c.overlap;
      }
    }
    return out;
  }

  /* Lower is better. `skip` is the index of the wire being scored, so a
     candidate is never compared against its own current shape. */
  function costOf(poly, chosen, bboxes, skip, boxes, ownComps) {
    var myBox = bbox(poly);
    var cross = 0, overlap = 0;
    for (var i = 0; i < chosen.length; i++) {
      if (i === skip || !chosen[i]) continue;
      if (!boxesNear(myBox, bboxes[i])) continue;
      var c = conflict(poly, chosen[i]);
      cross += c.cross;
      overlap += c.overlap;
    }
    return obstacleHits(poly, boxes, ownComps) * W_HIT +
           overlap * W_OVERLAP +
           cross * W_CROSS +
           cornerCount(poly) * W_BEND +
           pathLength(poly) * W_LEN;
  }

  /* Push apart the lanes of wires that share a corridor.

     Two wires share a corridor when the runs they would occupy overlap
     along the travel axis. Only those get separated: a wire on the far
     side of the canvas must not be shoved sideways because an unrelated
     wire happens to have a similar lane number. */
  function spreadLanes(list, lanes, clear, lead) {
    var groups = { x: [], y: [] };
    var i;
    for (i = 0; i < list.length; i++) {
      if (lanes[i] == null) continue;
      var ax = laneAxis(list[i].a, list[i].b);
      if (ax) groups[ax].push(i);
    }

    ["x", "y"].forEach(function (ax) {
      var idx = groups[ax];
      if (idx.length < 2) return;

      var items = idx.map(function (k2) {
        var w = list[k2];
        var A1 = leadPoint({ x: w.a.x, y: w.a.y }, { x: w.a.dx, y: w.a.dy }, { x: w.b.x, y: w.b.y }, lead);
        var B1 = leadPoint({ x: w.b.x, y: w.b.y }, { x: w.b.dx, y: w.b.dy }, { x: w.a.x, y: w.a.y }, lead);
        var lo = ax === "x" ? Math.min(A1.y, B1.y) : Math.min(A1.x, B1.x);
        var hi = ax === "x" ? Math.max(A1.y, B1.y) : Math.max(A1.x, B1.x);
        return { k: k2, lo: lo, hi: hi, lane: lanes[k2] };
      });

      /* Stable order: by lane, then by index, so the result never
         depends on sort stability for equal lanes. */
      items.sort(function (p, q) {
        if (p.lane !== q.lane) return p.lane - q.lane;
        return p.k - q.k;
      });

      for (var a = 0; a < items.length; a++) {
        for (var b = a + 1; b < items.length; b++) {
          var A = items[a], B = items[b];
          if (B.lo > A.hi || A.lo > B.hi) continue;   /* different corridor */
          var want = A.lane + clear * (b - a);
          if (B.lane < want - 1e-9) B.lane = want;
        }
      }

      for (var m = 0; m < items.length; m++) lanes[items[m].k] = items[m].lane;
    });
  }

  /* Exposed for the drill suite and for callers that want one wire. */
  R.skeleton = skeleton;
  R.dogleg = dogleg;
  R.detour = detour;
  R.defaultLane = defaultLane;
  R.conflict = conflict;
  R.cornerCount = cornerCount;
  R.pathLength = pathLength;
  R.obstacleHits = obstacleHits;
  R.CLEARANCE = CLEARANCE;
  R.LEAD = LEAD;
  R.RADIUS = RADIUS;

  window.NXWireRoute = R;
  if (typeof module !== "undefined" && module.exports) module.exports = R;
})();
