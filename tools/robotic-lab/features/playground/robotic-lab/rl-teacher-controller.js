/* One committed action per step, with independent lesson checkpoints. */
(function () {
  "use strict";
  var T = window.NXApp.RLTeacher, app = window.NXApp;
  var KEY = "nexora-rlteacher-session-v2";
  function sessionKey() { var user = window.NXData && window.NXData.user; return "nexora-rlteacher-sessions-v3:" + encodeURIComponent(user && user.id != null ? user.id : "guest"); }
  function savedLibrary() {
    try {
      var data = JSON.parse(localStorage.getItem(sessionKey()));
      if (data && data.version === 3 && data.sessions) return data;
      var legacy = JSON.parse(localStorage.getItem(KEY));
      var state = T.state();
      var user = window.NXData && window.NXData.user;
      // Old saves had no account owner. Only adopt them anonymously; never
      // attribute another browser user's old lesson to a signed-in account.
      if ((!user || user.id == null) && legacy && legacy.version === 2 && state && state.state.circuits.some(function (c) { return c.id === legacy.lessonId; })) {
        var migrated = { version: 3, lastId: legacy.lessonId, sessions: {} };
        migrated.sessions[legacy.lessonId] = legacy;
        localStorage.setItem(sessionKey(), JSON.stringify(migrated)); localStorage.removeItem(KEY);
        return migrated;
      }
    } catch (e) { /* An unreadable old save never replaces the live circuit. */ }
    return { version: 3, sessions: {} };
  }
  T.saved = function (id) { var library = savedLibrary(); return library.sessions[id || library.lastId] || null; };
  T.sessions = function () {
    var library = savedLibrary();
    return Object.keys(library.sessions).map(function (id) { return library.sessions[id]; }).sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
  };
  /* Rename a saved lesson (display name only — checkpoints, wiring and
     verification are untouched, so resume keeps working). The teaching
     circuit keeps step when it still exists. */
  T.renameSession = function (id, name) {
    var title = String(name || "").trim().slice(0, 80);
    if (!title) return { ok: false, error: "Enter a lesson name." };
    try {
      var library = savedLibrary();
      var saved = library.sessions[id];
      if (!saved) return { ok: false, error: "Lesson not found." };
      saved.planned = saved.planned || {};
      saved.planned.projectName = title;
      saved.updatedAt = Date.now();
      localStorage.setItem(sessionKey(), JSON.stringify(library));
      try {
        var st = T.state();
        var circuits = st && st.state.circuits.filter(function (c) { return c.id === id; });
        if (circuits && circuits.length && st.renameCircuit) st.renameCircuit(id, title);
      } catch (e2) { /* the circuit may be gone; the lesson rename still stands */ }
      return { ok: true };
    } catch (e) { return { ok: false, error: "Could not rename the saved lesson." }; }
  };
  /* Delete a saved lesson. The teaching circuit in My circuits is left
     alone — practice work is never destroyed implicitly. If the deleted
     lesson is currently running, its director is stopped too, otherwise
     its next step would silently re-save it. */
  T.deleteSession = function (id) {
    try {
      var library = savedLibrary();
      if (!library.sessions[id]) return { ok: false, error: "Lesson not found." };
      delete library.sessions[id];
      if (library.lastId === id) library.lastId = null;
      localStorage.setItem(sessionKey(), JSON.stringify(library));
      if (current && current.status && current.status().lessonId === id) T.stop();
      return { ok: true };
    } catch (e) { return { ok: false, error: "Could not delete the saved lesson." }; }
  };
  T.create = function (planned, resume) {
    var a = T.adapter(), b = T.bridge(), state = T.state();
    if (!a || !a.available() || !b) throw new Error("Open Robotic Lab before starting a lesson.");
    var steps = T.stepsFor(planned), listeners = [], destroyed = false, autoTimer = null;
    var lesson, base, records, index, byRole, expected, result, message = "", storageWarning = "";
    var busy = false, playing = false, mode = "watch", speed = 1;
    var answers = resume && resume.answers || {}, hints = resume && resume.hints || {};
    var verification = resume && resume.verification || { status: "unverified", message: "Behavior has not been tested yet." };
    var verifiedAt = resume && resume.verifiedAt || null;
    function workspaceGuard() {
      var ai = app.aiActions;
      if (ai && ((ai.loop && ai.loop.active("ws:robotic-lab")) || (ai.operations && ai.operations.isUndoing("robotic-lab")))) throw new Error("Another operation is working on this circuit. Wait for it to finish before continuing the lesson.");
    }
    function stopRuntime() { var sim = b.getSimulationState(); if (sim.running || sim.status === "running" || sim.status === "paused") a.stop(); }
    if (resume) {
      lesson = resume.lessonId;
      if (state.state.activeId !== lesson || T.fingerprint(T.snapshot()) !== T.fingerprint(resume.expected)) {
        throw new Error("The saved lesson circuit has changed or is not open. Open its circuit before resuming, or start a new lesson to preserve your edits.");
      }
      base = resume.base; records = resume.records; index = resume.index;
      byRole = resume.byRole; expected = resume.expected; result = resume.result;
      mode = resume.mode || "watch"; speed = resume.speed || 1;
    } else {
      workspaceGuard();
      stopRuntime();
      // Preserve an unsaved sketch before switching to the teaching circuit.
      if (state.current().code !== b.getCode()) { state.setCode(b.getCode()); state.save(); }
      var created = a.createProject(planned.projectName + " · lesson");
      if (!created) throw new Error("Could not create a teaching circuit.");
      lesson = created.id; a.setCode(""); a.refresh();
      base = T.snapshot(); records = []; index = 0; byRole = {}; expected = base; result = null;
    }
    function status() {
      var check = verification;
      if (verifiedAt && T.fingerprint(T.snapshot()) !== verifiedAt) check = { status: "unverified", message: "The circuit or sketch changed after the last test. Check behavior again." };
      return { index: index, total: steps.length, current: steps[index] || null,
        done: index === steps.length, busy: busy, playing: playing, mode: mode, speed: speed,
        message: message, storageWarning: storageWarning, result: result, projectName: planned.projectName,
        lessonId: lesson, canBack: index > 0 && !busy, canNext: index < steps.length && !busy,
        learning: T.stepLearning && T.stepLearning(steps[index]), answered: answers[index] === true,
        hintLevel: hints[index] || 0, verification: check };
    }
    function emit(type) { var s = status(); listeners.slice().forEach(function (fn) { fn(s); }); T.events(type || "change", s); }
    function persist() {
      var data = { version: 2, planned: planned, lessonId: lesson, base: base, records: records,
        index: index, byRole: byRole, expected: expected, result: result, mode: mode, speed: speed,
        answers: answers, hints: hints, verification: verification, verifiedAt: verifiedAt, updatedAt: Date.now() };
      try {
        var library = savedLibrary(); library.sessions[lesson] = data; library.lastId = lesson;
        var older = Object.keys(library.sessions).filter(function (id) { return id !== lesson; }).sort(function (a, b) { return (library.sessions[a].updatedAt || 0) - (library.sessions[b].updatedAt || 0); });
        while (older.length > 4) delete library.sessions[older.shift()];
        var text = JSON.stringify(library);
        while (text.length > 3500000 && older.length) { delete library.sessions[older.shift()]; text = JSON.stringify(library); }
        if (text.length > 3500000) throw new Error("large session");
        localStorage.setItem(sessionKey(), text); storageWarning = "";
      } catch (e) { storageWarning = "Progress works in this tab, but could not be saved for reload."; }
    }
    function guard(allowChanges) {
      workspaceGuard();
      if (destroyed || !b.available()) throw new Error("This lesson is no longer attached to Robotic Lab.");
      if (state.state.activeId !== lesson) throw new Error("Return to the lesson circuit before continuing.");
      if (!allowChanges && T.fingerprint(T.snapshot()) !== T.fingerprint(expected)) {
        throw new Error("The circuit changed outside this lesson. Switch to Build with me to verify your changes, or use Restart to return to an empty lesson circuit.");
      }
    }
    function endpoint(end) {
      if (!byRole[end.role]) throw new Error("Place both components before connecting their terminals.");
      return { comp: byRole[end.role], pin: end.terminal };
    }
    function verifyWire(connection) {
      var from = endpoint(connection.from), to = endpoint(connection.to);
      if (a.wireExists(from, to)) return true;
      if (!window.NXSim || !window.NXSim.Circuit) return false;
      var actual = new window.NXSim.Circuit(state.current().components, state.current().wires);
      if (actual.node(from.comp, from.pin) !== actual.node(to.comp, to.pin)) return false;
      // Breadboard strips/junctions are equivalent; merging distinct planned
      // nets (for example signal and ground) is not an equivalent solution.
      var edges = planned.connections.filter(function (c) { return byRole[c.from.role] && byRole[c.to.role]; });
      var reference = new window.NXSim.Circuit(planned.parts.filter(function (p) { return byRole[p.role]; }).map(function (p) { return state.component(byRole[p.role]); }), edges.map(function (c) { return { a: endpoint(c.from), b: endpoint(c.to) }; }));
      var networks = Object.create(null);
      return edges.every(function (c) { return [c.from, c.to].every(function (end) {
        var ep = endpoint(end), live = actual.node(ep.comp, ep.pin), expectedNet = reference.node(ep.comp, ep.pin);
        if (networks[live] !== undefined && networks[live] !== expectedNet) return false;
        networks[live] = expectedNet; return true;
      }); });
    }
    function verifyAll() {
      planned.parts.forEach(function (p) {
        var c = a.getComponent(byRole[p.role]);
        if (!c || c.type !== p.componentType) throw new Error("Missing component: " + p.displayName);
        Object.keys(p.props).forEach(function (key) {
          if (JSON.stringify(c.props[key]) !== JSON.stringify(p.props[key])) throw new Error(p.displayName + ": check " + key);
        });
        if ((c.rot || 0) !== (p.rot || 0)) throw new Error(p.displayName + ": check its orientation.");
      });
      planned.connections.forEach(function (c) { if (!verifyWire(c)) throw new Error("Missing connection: " + c.label); });
      return (a.inspectCircuit() || {}).warnings || [];
    }
    function student(step) {
      var part = step.part;
      if (step.kind === "component") {
        var used = Object.keys(byRole).map(function (role) { return byRole[role]; });
        var hits = a.getComponents().filter(function (c) { return c.type === part.componentType && !used.includes(c.id); });
        if (hits.length !== 1) throw new Error(hits.length ? "More than one unassigned " + part.displayName + " is on the canvas. Keep one for this step." : "Add " + part.displayName + " to the canvas, then click Check my step.");
        byRole[part.role] = hits[0].id;
        return { kind: "component", id: hits[0].id, label: step.label };
      }
      if (step.kind === "configure") {
        var c = a.getComponent(byRole[part.role]);
        if (!c || (c.rot || 0) !== part.rot || Object.keys(step.props).some(function (key) {
          return JSON.stringify(c.props[key]) !== JSON.stringify(step.props[key]);
        })) throw new Error("Set the required properties and orientation in the Inspector, then check again.");
        return { kind: "configure", id: c.id, label: step.label };
      }
      if (!verifyWire(step.connection)) throw new Error("Connect " + step.connection.label + ". Both exact endpoints, or an equivalent electrical path, must match. Check the highlighted pins and keep signal and ground separate.");
      var ea = endpoint(step.connection.from), eb = endpoint(step.connection.to);
      var wire = a.getWires().find(function (w) { return (w.a.comp === ea.comp && w.a.pin === ea.pin && w.b.comp === eb.comp && w.b.pin === eb.pin) ||
        (w.b.comp === ea.comp && w.b.pin === ea.pin && w.a.comp === eb.comp && w.a.pin === eb.pin); });
      return { kind: "wire", id: wire ? wire.id : null, from: ea, to: eb, label: wire ? step.label : "Verified an electrically equivalent path · " + step.connection.label };
    }
    function execute(step) {
      var comp, endA, endB, wire;
      switch (step.kind) {
        case "component":
          // Practice can place earlier parts elsewhere. Check their real footprints.
          var spot = T.freePosition(step.part, a.getComponents());
          comp = a.createComponent(step.part.componentType, spot.x, spot.y, { silent: true });
          if (!comp) throw new Error("Could not place " + step.part.displayName);
          byRole[step.part.role] = comp.id;
          return { kind: step.kind, id: comp.id, label: step.label };
        case "configure":
          var id = byRole[step.part.role], c = state.component(id);
          if (!c) throw new Error("The component is missing.");
          if (step.part.rot !== (c.rot || 0)) state.rotateComponent(id, step.part.rot - (c.rot || 0));
          if (Object.keys(step.props).length && !a.setProps(id, step.props, { silent: true })) throw new Error("Could not apply the component settings.");
          return { kind: step.kind, id: id, label: step.label };
        case "wire":
          endA = endpoint(step.connection.from); endB = endpoint(step.connection.to);
          var issue = a.connectionIssue(endA, endB);
          if (issue) throw new Error(issue);
          if (a.wireExists(endA, endB)) throw new Error("This wire already exists. Use Build with me to verify it.");
          wire = a.createWire(endA, endB, step.connection.color, { silent: true });
          if (!wire) throw new Error(a.lastError() || "The connection was refused.");
          return { kind: step.kind, id: wire.id, from: endA, to: endB, label: step.label };
        case "validate":
          var warnings = verifyAll();
          return { kind: step.kind, label: warnings.length ? "Connections checked · " + warnings.length + " diagnostic notes" : "All lesson connections verified", warnings: warnings };
        case "code":
          if (a.getCode() !== planned.code.sketch && !a.setCode(planned.code.sketch)) throw new Error("Could not load the sketch.");
          return { kind: step.kind, label: "Sketch loaded · " + planned.code.sketch.split("\n").length + " lines" };
        case "simulate":
          var issues = verifyAll();
          var fatal = issues.filter(function (w) { return w.level === "error" || w.level === "danger"; });
          if (fatal.length) throw new Error("Resolve these circuit errors before running: " + fatal.map(function (w) { return w.message; }).join(" "));
          if (!a.run()) throw new Error("The simulator did not start. Read the serial monitor, correct the sketch, and try Run again.");
          var simState = b.getSimulationState();
          if (simState && (simState.status === "error" || simState.lastError)) throw new Error(simState.lastError || "The simulation reported an error.");
          verification = T.checkBehavior ? T.checkBehavior(planned, T.snapshot(), byRole) : { status: "unverified", message: "Observe the output to check this circuit's behavior." };
          verifiedAt = T.fingerprint(T.snapshot());
          return { kind: step.kind, label: "Simulation started. Watch the circuit and serial monitor." };
      }
      throw new Error("Unsupported teaching action.");
    }
    function pause() { playing = false; clearTimeout(autoTimer); autoTimer = null; emit(); }
    async function next(fromAuto) {
      if (busy || index >= steps.length || destroyed) return status();
      if (!fromAuto) { playing = false; clearTimeout(autoTimer); }
      var step = steps[index], practice = mode !== "watch" && ["component", "configure", "wire"].includes(step.kind);
      var before, rolesBefore = T.copy(byRole), committed = false;
      try {
        if (mode === "quiz" && T.stepLearning && T.stepLearning(step) && !answers[index]) throw new Error("Choose a prediction before trying this step. A hint is available if you need it.");
        // At Run, permit sketch corrections; verify the required wiring again.
        guard(practice || step.kind === "simulate"); stopRuntime();
        before = practice ? T.copy(expected) : T.snapshot();
        busy = true; message = ""; emit();
        if (practice) result = student(step);
        else a.transaction(function () {
          try { result = execute(step); }
          catch (e) { b.restore(before); throw e; }
        });
        // Paint the real circuit before animating its visible SVG nodes.
        a.refresh(); state.save();
        expected = T.snapshot();
        records[index] = { before: before, rolesBefore: rolesBefore, result: T.copy(result) };
        records.length = index + 1; index++; committed = true; persist(); emit();
        if (T.effects) await T.effects.animate(b.root, result, speed);
      } catch (err) {
        playing = false; message = err.message || String(err);
        if (!committed) {
          byRole = rolesBefore;
          // A practice mismatch must leave the student's attempt in place.
          if (before && !practice) { b.restore(before); expected = T.snapshot(); }
        }
      } finally { busy = false; if (!destroyed) { persist(); emit(); } }
      return status();
    }
    var d = {
      planned: planned, steps: steps, status: status, roleIds: function () { return T.copy(byRole); },
      on: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; },
      next: next, confirmStudentStep: function () { return next(false); }, pause: pause,
      prev: function () {
        if (busy || !index) return;
        pause();
        try {
          guard(mode !== "watch"); stopRuntime(); var r = records[index - 1];
          a.transaction(function () { if (!b.restore(r.before)) throw new Error("Could not restore this step."); });
          byRole = T.copy(r.rolesBefore); index--; records.length = index;
          verification = { status: "unverified", message: "A previous step was restored. Check behavior after rebuilding." }; verifiedAt = null;
          expected = T.snapshot(); result = index ? records[index - 1].result : null; message = "";
          state.save(); persist(); if (T.effects) T.effects.clear(b.root);
        } catch (e) { message = e.message; }
        emit();
      },
      restart: function () {
        if (busy) return;
        pause();
        try {
          if (state.state.activeId !== lesson) throw new Error("Open the lesson circuit before restarting.");
          stopRuntime(); a.transaction(function () { if (!b.restore(base)) throw new Error("Could not reset the lesson."); });
          index = 0; records = []; byRole = {}; expected = T.snapshot(); result = null; message = "";
          answers = {}; hints = {}; verifiedAt = null; verification = { status: "unverified", message: "Behavior has not been tested yet." };
          state.save(); persist(); if (T.effects) T.effects.clear(b.root);
        } catch (e) { message = e.message; }
        emit();
      },
      replay: async function () {
        if (busy || !result) return;
        busy = true; emit();
        try { guard(true); if (T.effects) await T.effects.animate(b.root, result, speed); }
        catch (e) { message = e.message; }
        finally { busy = false; emit(); }
      },
      setMode: function (value) { if (busy) return; pause(); mode = ["watch", "do", "quiz"].includes(value) ? value : "watch"; message = ""; persist(); emit(); },
      answer: function (choice) {
        if (busy || !steps[index] || !T.stepLearning) return;
        var question = T.stepLearning(steps[index]);
        if (!question) return;
        answers[index] = Number(choice) === question.answer;
        message = answers[index] ? "" : "Try again. " + steps[index].why;
        persist(); emit();
      },
      hint: function () { if (busy) return; hints[index] = Math.min(2, (hints[index] || 0) + 1); persist(); emit(); },
      testBehavior: function () {
        if (busy) return;
        try { guard(true); verifyAll(); verification = T.checkBehavior(planned, T.snapshot(), byRole); verifiedAt = T.fingerprint(T.snapshot()); expected = T.snapshot(); message = ""; persist(); }
        catch (e) { message = e.message; }
        emit();
      },
      setSpeed: function (value) { speed = [0.5, 1, 2].includes(Number(value)) ? Number(value) : 1; persist(); emit(); },
      play: function () {
        if (busy || mode !== "watch" || index === steps.length) return;
        playing = true; emit();
        async function loop() {
          if (!playing || destroyed) return;
          // Running requires an explicit click, even during auto demonstration.
          if (steps[index] && steps[index].kind === "simulate") { pause(); return; }
          await next(true);
          if (playing && index < steps.length) autoTimer = setTimeout(loop, 1200 / speed);
          else { playing = false; emit(); }
        }
        autoTimer = setTimeout(loop, 400);
      },
      destroy: function () { destroyed = true; playing = false; clearTimeout(autoTimer); if (T.effects) T.effects.clear(b.root); listeners = []; }
    };
    persist(); return d;
  };
  var current = null;
  T.start = function (input, options) {
    try {
      var plan = T.resolve(input);
      var preflight = T.preflight && T.preflight(plan);
      if (preflight && !preflight.ok) throw new Error(preflight.message);
      if (current && current.status().busy) throw new Error("Wait for the current step to finish.");
      var next = T.create(plan);
      if (current) current.destroy();
      current = next;
      if (options && options.mode) current.setMode(options.mode);
      T.events("session", { director: current });
      return { ok: true, director: current };
    } catch (e) { return { ok: false, error: e.message }; }
  };
  T.resume = function (id) {
    try {
      var saved = T.saved(id); if (!saved) throw new Error("No saved lesson was found.");
      if (current && current.status().busy) throw new Error("Wait for the current step to finish.");
      var next = T.create(T.normalize(saved.planned), saved);
      if (current) current.destroy();
      current = next; T.events("session", { director: current });
      return { ok: true, director: current };
    } catch (e) { return { ok: false, error: e.message }; }
  };
  T.get = function () { return current; };
  T.stop = function () { if (current) current.destroy(); current = null; };
  app.RLBuildSteps = { version: "2.0.0", start: T.start, get: T.get, stop: T.stop,
    savedProgress: T.saved, resolvePlan: T.resolve, planToSteps: T.stepsFor };
})();
