/* Disposable SVG overlays. They never change the circuit or its geometry. */
(function () {
  "use strict";
  var T = window.NXApp.RLTeacher, NS = "http://www.w3.org/2000/svg";
  var jobs = new Map();
  function element(tag, attrs, text) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (key) { n.setAttribute(key, attrs[key]); });
    if (text) n.textContent = text;
    return n;
  }
  function layer(root) {
    var vp = root.querySelector("#rl-viewport");
    if (!vp) return null;
    var overlay = vp.querySelector("[data-rlteacher-overlay]");
    if (!overlay) { overlay = element("g", { "data-rlteacher-overlay": "", "pointer-events": "none", "aria-hidden": "true" }); vp.appendChild(overlay); }
    return overlay;
  }
  function clear(root) {
    var job = jobs.get(root);
    if (job) { job.forEach(function (cancel) { cancel(); }); jobs.delete(root); }
    root.querySelectorAll("[data-rlteacher-overlay]").forEach(function (n) { n.remove(); });
    root.querySelectorAll("[data-rlteacher-hidden]").forEach(function (n) {
      n.style.opacity = n.getAttribute("data-rlteacher-hidden"); n.removeAttribute("data-rlteacher-hidden");
    });
  }
  function motion(node, frames, duration, root) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return new Promise(function (resolve) {
      var finished = false, animation = null, timer;
      function done() { if (finished) return; finished = true; clearTimeout(timer); if (animation) animation.cancel(); resolve(); }
      var list = jobs.get(root) || []; list.push(done); jobs.set(root, list);
      if (!reduced && node.animate) animation = node.animate(frames, { duration: duration, fill: "forwards", easing: "ease-in-out" });
      // Keep a visible highlight for reduced motion and animation-less browsers.
      timer = setTimeout(done, reduced ? 220 : duration);
    });
  }
  function pin(root, end, label) {
    var terms = T.bridge().getTerminals(end.comp) || [], t = terms.find(function (p) { return p.id === end.pin; });
    if (!t) return;
    var overlay = layer(root);
    overlay.appendChild(element("circle", { cx: t.x, cy: t.y, r: 11, class: "rlteacher-pin" }));
    overlay.appendChild(element("text", { x: t.x + 15, y: t.y - 13, class: "rlteacher-pin-label" }, label || end.pin));
  }
  function showComponent(root, id) {
    var comp = Array.from(root.querySelectorAll("#rl-components > g[data-comp]")).find(function (n) { return n.getAttribute("data-comp") === id; });
    if (!comp) return null;
    var box = comp.getBBox(), copy = comp.cloneNode(true), wrap = element("g", { class: "rlteacher-demo" });
    copy.querySelectorAll("[id]").forEach(function (n) { n.removeAttribute("id"); });
    copy.removeAttribute("id"); wrap.appendChild(copy); layer(root).appendChild(wrap);
    comp.setAttribute("data-rlteacher-hidden", comp.style.opacity); comp.style.opacity = "0";
    return { actual: comp, wrap: wrap, box: box };
  }
  function hints(root, step, roles, mode) {
    clear(root);
    if (!step || mode === "quiz") return;
    var overlay = layer(root);
    if (!overlay) return;
    if (step.kind === "component") {
      var p = step.part, spot;
      try { spot = T.freePosition(p, T.adapter().getComponents()); } catch (e) { return; }
      overlay.appendChild(element("rect", { x: spot.x - 8, y: spot.y - 8, width: p.width + 16, height: p.height + 16, rx: 12, class: "rlteacher-ghost" }));
      overlay.appendChild(element("text", { x: spot.x, y: spot.y - 20, class: "rlteacher-pin-label" }, "Next: " + p.displayName));
    } else if (step.kind === "wire") {
      var c = step.connection;
      if (roles[c.from.role] && roles[c.to.role]) {
        pin(root, { comp: roles[c.from.role], pin: c.from.terminal }, "1 · " + c.from.terminal);
        pin(root, { comp: roles[c.to.role], pin: c.to.terminal }, "2 · " + c.to.terminal);
      }
    } else if (step.kind === "configure") {
      var id = roles[step.part.role], c2 = T.bridge().getComponent(id);
      if (c2) overlay.appendChild(element("rect", { x: c2.x - 10, y: c2.y - 10, width: step.part.width + 20, height: step.part.height + 20, rx: 12, class: "rlteacher-ghost" }));
    }
  }
  async function animate(root, result, speed) {
    clear(root);
    if (!result || !layer(root)) return;
    var duration = Math.round(1400 / (speed || 1));
    try {
      if (result.kind === "component" || result.kind === "configure") {
        var shown = showComponent(root, result.id);
        if (!shown) return;
        var dx = -60, dy = -60;
        if (result.kind === "component") {
          var info = T.bridge().getComponent(result.id);
          var card = Array.from(root.querySelectorAll("[data-part]")).find(function (n) { return n.getAttribute("data-part") === info.type; });
          var vp = root.querySelector("#rl-viewport"), rect = card && card.getBoundingClientRect();
          if (rect && rect.top >= 0 && rect.bottom < window.innerHeight) {
            var at = new DOMPoint(rect.x + rect.width / 2, rect.y + rect.height / 2).matrixTransform(vp.getScreenCTM().inverse());
            dx = at.x - info.x - shown.box.width / 2; dy = at.y - info.y - shown.box.height / 2;
          }
        }
        await motion(shown.wrap, [{ opacity: 0.35, transform: "translate(" + dx + "px," + dy + "px)" }, { opacity: 1, transform: "translate(0,0)" }], duration, root);
      } else if (result.kind === "wire") {
        pin(root, result.from, "From · " + result.from.pin); pin(root, result.to, "To · " + result.to.pin);
        var group = Array.from(root.querySelectorAll("#rl-wires > g[data-wire]")).find(function (n) { return n.getAttribute("data-wire") === result.id; });
        var path = group && group.querySelector(".rl-wire");
        if (!path) return;
        var copy = path.cloneNode(false), length = path.getTotalLength();
        copy.removeAttribute("class"); copy.removeAttribute("id"); copy.classList.add("rlteacher-wire");
        copy.setAttribute("fill", "none"); copy.setAttribute("stroke", path.getAttribute("stroke") || "#6a63ff");
        copy.setAttribute("stroke-width", 5); copy.style.strokeDasharray = String(length); copy.style.strokeDashoffset = "0";
        layer(root).appendChild(copy);
        path.setAttribute("data-rlteacher-hidden", path.style.opacity); path.style.opacity = "0";
        await motion(copy, [{ strokeDashoffset: length }, { strokeDashoffset: 0 }], duration + 300, root);
      } else {
        var overlay = layer(root), text = element("text", { x: 100, y: 60, class: "rlteacher-pin-label" }, result.label);
        overlay.appendChild(text); await motion(text, [{ opacity: 0.4 }, { opacity: 1 }], 700 / speed, root);
      }
    } finally { clear(root); }
  }
  function focus(step, roles) {
    var b = T.bridge(), points = [];
    if (!step || !b.focusTeachingStep) return;
    if (step.kind === "wire") [step.connection.from, step.connection.to].forEach(function (end) {
      var t = (b.getTerminals(roles[end.role]) || []).find(function (p) { return p.id === end.terminal; }); if (t) points.push(t);
    });
    else if (step.part) {
      var c = roles[step.part.role] && b.getComponent(roles[step.part.role]);
      var spot = c || T.freePosition(step.part, T.adapter().getComponents());
      points = [{ x: spot.x, y: spot.y }, { x: spot.x + step.part.width, y: spot.y + step.part.height }];
    }
    if (!points.length) return;
    var xs = points.map(function (p) { return p.x; }), ys = points.map(function (p) { return p.y; });
    b.focusTeachingStep({ x: Math.min.apply(null, xs) - 70, y: Math.min.apply(null, ys) - 70,
      w: Math.max(240, Math.max.apply(null, xs) - Math.min.apply(null, xs) + 140),
      h: Math.max(200, Math.max.apply(null, ys) - Math.min.apply(null, ys) + 140) });
  }
  T.effects = { clear: clear, hints: hints, animate: animate, focus: focus };
})();
