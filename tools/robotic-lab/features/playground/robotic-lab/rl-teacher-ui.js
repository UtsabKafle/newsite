(function () {
  "use strict";
  var T = window.NXApp.RLTeacher;
  function esc(value) { return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  }); }
  function button(action, text, disabled, cls) {
    return '<button type="button" class="rlteacher-button ' + (cls || "") + '" data-teacher="' + action + '"' + (disabled ? " disabled" : "") + '>' + esc(text) + '</button>';
  }
  function icon(n) { return '<svg class="icon" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  T.mount = function (root) {
    if (root.__rlteacher) return;
    /* The teacher lives inline in the Mentor side-tab pane, so the
       old Steps toolbar button is gone — the tab itself is the entry point.
       Older cached markup without that pane falls back to the floating card. */
    /* The teacher lives inline in the Mentor side-tab pane. Older
       cached markup without that pane falls back to the floating card. */
    var teacherHost = root.querySelector("#rl-teacher-host");
    var panel = document.createElement("section"); panel.id = "rlbs-panel"; panel.className = "rlteacher-panel";
    panel.hidden = true; panel.setAttribute("aria-label", "Mentor");
    if (teacherHost) teacherHost.appendChild(panel); else root.appendChild(panel);
    var ui = { root: root, panel: panel, director: T.get(), preview: null, error: "", camera: true, restartArmed: false, mode: "watch", search: "", openDetails: {}, menuOpen: false, savedMenu: null, renaming: null, deleteArmed: null };
    root.__rlteacher = ui;
    function select(d) {
      if (ui.off) ui.off();
      ui.director = d; ui.preview = null; ui.error = "";
      ui.off = d.on(render); render(); panel.scrollTop = 0;
    }
    function header(title) {
      /* In tab mode the Inspector/Chat tabs already navigate away, so the
         × is redundant chrome — it only stays for the floating fallback
         card, which has no tabs to go back to. */
      return '<div class="rlteacher-head"><span class="rlteacher-mark" aria-hidden="true">' + icon("sparkles") +
        '</span><div><small>MENTOR</small><h2>' + esc(title) +
        '</h2></div>' + (isTabMode() ? '' : '<button type="button" data-teacher="close" aria-label="Close teacher">×</button>') + '</div>';
    }
    /* Pinned bottom card on every Mentor view: the custom-lesson hint
       never scrolls away. Open state persists through ui.openDetails. */
    function helpCard() {
      return '<details class="rlteacher-help" data-teacher-detail="custom-help"><summary>Want a custom lesson?</summary>' +
        '<p>In Chat, ask <b>“Teach me to build [project] step by step.”</b> A plan opens here before anything is placed.</p></details>';
    }
    function choices() {
      var saved = T.saved(), ai = window.NXApp.aiActions;
      var names = ai && ai.projectDefinitions ? ai.projectDefinitions.names() : [];
      /* No header card on the landing view: the tab itself already says
         Mentor, so the MENTOR / Learn by building banner is redundant. */
      var h = '<div class="rlteacher-content rlteacher-landing">';
      h += '<p class="rlteacher-intro">One component or wire at a time.</p>';
      h += '<button type="button" class="rlteacher-cta" data-teacher="canvas">' +
        '<span class="rlteacher-cta-play" aria-hidden="true">' + icon("play") + "</span>" +
        '<span class="rlteacher-cta-text"><b>Teach this project</b>' +
        "<small>Rebuild it step by step</small></span>" +
        '<span class="rlteacher-cta-go" aria-hidden="true">' + icon("chevron-right") + "</span></button>";
      h += '<p class="rlteacher-note">' + icon("info") +
        '<span>Creates a separate lesson. Your original stays in My circuits.</span></p>';
      if (T.pending) {
        h += '<button type="button" class="rlteacher-button" data-teacher="ask">Open plan from Chat: ' +
          esc(T.pending.projectName) + "</button>";
      }
      var examples = (T.starters || []).map(function (p) { return { id: p.projectId, name: p.projectName, level: p.difficulty, note: p.expectedBehavior }; })
        .concat(names.map(function (n) { var found = ai.projectDefinitions.find(n); var d = found.definition || {}; return { id: n, name: n, level: d.difficulty || "Guided", note: d.purpose || "Explore a circuit step by step." }; }));
      h += '<div class="rlteacher-section">' + icon("folder") + '<b>Explore lessons</b></div><div class="rlteacher-filters"><label class="rlteacher-label">Search lessons<input type="search" data-teacher-search data-teacher-focus="search" value="' + esc(ui.search) + '" placeholder="LED, sensors, servo…"></label>';
      var filtered = examples.filter(function (p) { return (p.name + " " + p.note).toLowerCase().includes(ui.search.toLowerCase()); });
      /* A page-rendered dropdown, not a native <select>: native option
         popups are drawn by the browser outside the page and break inside
         fullscreen elements, while this list lives in the panel and works
         everywhere. Options reuse the example cards, so picking one flows
         through the same preview path as before. */
      var lessonCount = filtered.length === 1 ? "1 lesson" : filtered.length + " lessons";
      h += '<div class="rlteacher-label rlteacher-dropdown">Example lessons<button type="button" class="rlteacher-select" data-teacher="example-menu" data-teacher-focus="example" aria-haspopup="listbox" aria-expanded="' + (!!ui.menuOpen) + '"' + (filtered.length ? "" : " disabled") + '><span>Choose a lesson… · ' + lessonCount + '</span></button>';
      if (ui.menuOpen && filtered.length) {
        h += '<div class="rlteacher-options" role="listbox" aria-label="Example lessons">' + filtered.map(function (p) {
          return '<button type="button" role="option" aria-selected="false" class="rlteacher-option" data-teacher="example" data-project="' + esc(p.id) + '" title="' + esc(p.note) + '"><span>' + esc(p.name) + '</span><small>' + esc(p.level) + '</small></button>';
        }).join("") + '</div>';
      }
      h += '</div></div>';
      if (!filtered.length) h += '<p role="status">No matching lessons. Try a component name or teach the current circuit.</p>';
      var sessions = T.sessions ? T.sessions() : saved ? [saved] : [];
      if (sessions.length) {
        h += '<div class="rlteacher-section"><b>Your saved lessons</b></div><div class="rlteacher-saved-list" role="list">';
        h += sessions.map(function (session) {
          var total = T.stepsFor(session.planned).length;
          var completed = Math.max(0, Math.min(total, Number(session.index) || 0));
          var percent = total ? Math.round(completed / total * 100) : 0;
          var sid = esc(session.lessonId);
          /* Inline rename replaces the row while editing — no popup
             dialog needed inside the narrow pane. */
          if (ui.renaming === session.lessonId) {
            return '<div class="rlteacher-saved-row" role="listitem" data-session="' + sid + '"><div class="rlteacher-rename">' +
              '<label>Lesson name<input data-teacher-rename-input data-teacher-focus="rename" value="' + esc(session.planned.projectName) + '" maxlength="80"></label>' +
              '<span class="rlteacher-rename-actions"><button type="button" class="rlteacher-button primary" data-teacher="rename-save" data-session="' + sid + '">Save</button>' +
              '<button type="button" class="rlteacher-button" data-teacher="rename-cancel">Cancel</button></span></div></div>';
          }
          var row = '<div class="rlteacher-saved-row" role="listitem">' +
            '<button type="button" class="rlteacher-resume" data-teacher="resume" data-session="' + sid + '">' +
            '<span class="rlteacher-resume-art" aria-hidden="true">' + icon("graduation-cap") + '</span>' +
            '<span class="rlteacher-resume-text"><b>' + esc(session.planned.projectName) + '</b><small>' + completed + '/' + total + ' steps · Resume</small>' +
            '<span class="rlteacher-resume-progress" aria-hidden="true"><i style="width:' + percent + '%"></i></span></span>' +
            '<span class="rlteacher-resume-go" aria-hidden="true">' + icon("chevron-right") + '</span></button>' +
            '<button type="button" class="rlteacher-dots" data-teacher="saved-menu" data-session="' + sid + '" data-teacher-focus="saved-menu" aria-haspopup="menu" aria-expanded="' + (ui.savedMenu === session.lessonId) + '" aria-label="Lesson options"><svg class="icon" aria-hidden="true"><use href="#i-more"/></svg></button>';
          return row + '</div>';
        }).join("");
        h += '</div>';
      }
      if (T.get()) h += button("continue", "Continue open lesson");
      h += helpCard();
      /* One shared option menu, rendered at content level instead of inside
         a lesson row: a popup nested in a row can be clipped or painted
         under sibling cards, while here it floats above everything. */
      if (ui.savedMenu) {
        h += '<span class="rlteacher-menu" data-saved-menu-pop role="menu" aria-label="Lesson options">' +
          '<button type="button" role="menuitem" data-teacher="resume" data-session="' + esc(ui.savedMenu) + '">View</button>' +
          '<button type="button" role="menuitem" data-teacher="rename" data-session="' + esc(ui.savedMenu) + '">Rename</button>' +
          '<button type="button" role="menuitem" data-teacher="delete" data-session="' + esc(ui.savedMenu) + '">' + (ui.deleteArmed === ui.savedMenu ? "Confirm delete" : "Delete") + '</button></span>';
      }
      return h + "</div>";
    }
    function preview() {
      var p = ui.preview;
      var info = T.lessonInfo(p), check = T.preflight(p);
      return header(p.projectName) + '<div class="rlteacher-content"><span class="rlteacher-badge">LESSON PREVIEW</span>' +
        '<p>' + esc(info.difficulty) + ' · ' + p.parts.length + ' components · ' + p.connections.length + ' wires · ' + T.stepsFor(p).length + ' steps</p>' +
        '<h3>What you will learn</h3><ul class="rlteacher-parts">' + info.objectives.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join("") + '</ul><div class="rlteacher-observe"><b>Expected behavior</b><p>' + esc(info.expected) + '</p></div>' +
        modeChoices(ui.mode, false) +
        '<details class="rlteacher-preview-parts"><summary>Components and prerequisites</summary><small>' + esc(info.prerequisites) + '</small><ul class="rlteacher-parts">' + p.parts.map(function (part) { return '<li>' + esc(part.displayName) + '</li>'; }).join("") + '</ul></details>' +
        '<p class="rlteacher-feedback" role="status">' + esc(check.message) + '</p>' +
        '<small>Start creates a separate teaching circuit. Use Next to perform each action.</small>' +
        '</div><div class="rlteacher-preview-actions">' + button("start", "Start lesson", !check.ok, "primary") + button("choose", "Choose another project") + '</div>' + helpCard();
    }
    function modeChoices(selected, disabled) {
      return '<div class="rlteacher-modes" role="group" aria-label="Learning mode">' + [["watch", "Watch", "See a worked example"], ["do", "Build with me", "Try each step with hints"], ["quiz", "Challenge", "Predict, build, and test"]].map(function (m) {
        return '<button type="button" class="rlteacher-mode' + (selected === m[0] ? ' selected' : '') + '" data-teacher="mode-' + m[0] + '" aria-pressed="' + (selected === m[0]) + '"' + (disabled ? ' disabled' : '') + '><b>' + m[1] + '</b><small>' + m[2] + '</small></button>';
      }).join("") + '</div>';
    }
    function lesson() {
      var d = ui.director, s = d.status(), cur = s.busy && s.result ? s.result : s.current;
      var label = cur ? cur.label : s.verification.status === "passed" ? "Behavior checked" : "Assembly steps complete";
      var why = s.busy ? "Watch this action finish before moving on." : s.current ? s.mode === "quiz" && !s.hintLevel ? "Use the project goal to decide what belongs in this step. Predict first, then build your answer." : s.current.why : s.verification.message;
      var h = header(s.projectName) + '<div class="rlteacher-progress" role="progressbar" aria-label="Lesson progress" aria-valuenow="' + s.index + '" aria-valuemin="0" aria-valuemax="' + s.total + '"><i style="width:' + (s.index / s.total * 100) + '%"></i></div>';
      h += '<div class="rlteacher-current"><small role="status" aria-live="polite">' + (s.busy ? "DEMONSTRATING" : s.done ? "ASSEMBLY COMPLETE · " + (s.verification.status === "passed" ? "BEHAVIOR CHECKED" : "BEHAVIOR " + s.verification.status.toUpperCase()) : "STEP " + (s.index + 1) + " / " + s.total) +
        (s.current && !s.busy ? " · " + esc(s.current.phase) : "") + '</small><h3>' + esc(label) + '</h3><p>' + esc(why) + '</p>';
      if (s.result && !s.busy) h += '<div class="rlteacher-result">✓ ' + esc(s.result.label) + '</div>';
      if (s.current && s.learning && !s.busy) {
        h += '<div class="rlteacher-observe"><b>What to look for</b><p>' + esc(s.learning.observe) + '</p></div>';
        if (s.mode === "quiz" || s.mode === "do") {
          h += '<fieldset class="rlteacher-prediction"><legend>Predict before you build</legend><p>' + esc(s.learning.question) + '</p>' + s.learning.options.map(function (option, i) {
            return '<button type="button" class="rlteacher-button" data-teacher="answer" data-answer="' + i + '"' + (s.answered ? ' disabled' : '') + '>' + esc(option) + '</button>';
          }).join("") + (s.answered ? '<small role="status">Correct — try the step on the canvas.</small>' : '') + '</fieldset>';
          h += button("hint", s.hintLevel >= 2 ? "Pins highlighted" : s.hintLevel ? "Show exact pins" : "Give me a hint", s.hintLevel >= 2);
          if (s.hintLevel) h += '<p class="rlteacher-feedback">' + esc(s.current.why) + '</p>';
        }
      }
      if (s.current && s.current.kind === "code" && d.planned.code) {
        h += '<div class="rlteacher-code"><b>Understand the sketch</b>' + T.codeSections(d.planned.code.sketch).map(function (section, i) {
          return '<details data-teacher-detail="code-' + i + '"><summary>' + esc(section.title) + '</summary><p>' + esc(section.note) + '</p><pre><code>' + esc(section.code) + '</code></pre></details>';
        }).join("") + '</div>';
      }
      if (s.result && s.result.warnings && s.result.warnings.length) h += '<ul class="rlteacher-notes">' + s.result.warnings.map(function (w) {
        return '<li>' + esc(w.componentName ? w.componentName + ': ' : '') + esc(w.message) + '</li>';
      }).join("") + '</ul>';
      if (s.message) h += '<p class="rlteacher-feedback" role="status">' + esc(s.message) + '</p>';
      if (s.storageWarning) h += '<small>' + esc(s.storageWarning) + '</small>';
      if (s.done && d.planned.code && d.planned.code.sketch) h += button("test", "Check behavior again", s.busy);
      h += '</div><div class="rlteacher-controls">' + button("back", "Back", !s.canBack) +
        button("next", s.current && s.current.kind === "simulate" ? "Run simulation" : s.mode === "watch" ? "Next step" : "Check my step", !s.canNext || (s.mode === "quiz" && s.learning && !s.answered), "primary") +
        '</div>';
      h += '<details class="rlteacher-options" data-teacher-detail="settings"><summary>Lesson settings and replay</summary>' + modeChoices(s.mode, s.busy) + '<div class="rlteacher-controls-secondary">' + button("replay", "Replay last", s.busy || !s.index) + button("auto", s.playing ? "Pause auto-play" : "Auto-play", s.mode !== "watch" || (s.busy && !s.playing) || s.done) + '</div>';
      h += '<div class="rlteacher-settings"><label>Speed<select data-teacher-speed data-teacher-focus="speed">' + [0.5, 1, 2].map(function (v) {
          return '<option value="' + v + '"' + (v === s.speed ? " selected" : "") + '>' + v + '×</option>';
        }).join("") + '</select></label><label class="rlteacher-camera"><input type="checkbox" data-teacher-camera data-teacher-focus="camera"' + (ui.camera ? " checked" : "") + '> Follow the active step</label></div></details>';
      h += '<details class="rlteacher-timeline" data-teacher-detail="timeline"><summary>Lesson steps · ' + s.index + ' completed</summary><ol>' + d.steps.map(function (step, i) {
        return '<li class="' + (i < s.index ? "done" : i === s.index ? "current" : "") + '">' + esc(step.label) + '</li>';
      }).join("") + '</ol></details>';
      h += '<div class="rlteacher-bottom">' + button("restart", ui.restartArmed ? "Confirm restart" : "Restart lesson", s.busy) + button("choose", "New lesson", s.busy) + '</div>' + helpCard();
      return h;
    }
    /* The shared lesson menu floats at content level: anchored over its
       ⋮ button with real geometry, so row cards and the scrolling list
       can never clip or cover it. Zero-geometry environments (tests)
       keep it unpositioned but fully interactive. */
    function positionSavedMenu() {
      var menu = panel.querySelector("[data-saved-menu-pop]");
      if (!menu || !ui.savedMenu) return;
      var btn = null;
      Array.prototype.forEach.call(panel.querySelectorAll('[data-teacher="saved-menu"]'), function (b) {
        if (b.getAttribute("data-session") === ui.savedMenu) btn = b;
      });
      var content = panel.querySelector(".rlteacher-content");
      if (!btn || !content) return;
      try {
        var r = btn.getBoundingClientRect(), cr = content.getBoundingClientRect(), pr = panel.getBoundingClientRect();
        if (!r.height && !r.width) return;
        var need = 150;
        var below = pr.bottom - r.bottom, above = r.top - pr.top;
        if (below < need && above >= need) menu.style.top = Math.max(0, r.top - cr.top - need - 4) + "px";
        else menu.style.top = (r.bottom - cr.top + 4) + "px";
        menu.style.right = Math.max(0, cr.right - r.right) + "px";
      } catch (e) {}
    }
    function render() {
      if (!document.body.contains(root) || panel.hidden) return;
      var active = document.activeElement, focus = panel.contains(active) && (active.getAttribute("data-teacher-focus") || active.getAttribute("data-teacher"));
      var selection = active && active.selectionStart;
      panel.querySelectorAll("[data-teacher-detail]").forEach(function (el) { ui.openDetails[el.getAttribute("data-teacher-detail")] = el.open; });
      panel.innerHTML = ui.preview ? preview() : ui.director ? lesson() : choices();
      panel.querySelectorAll("[data-teacher-detail]").forEach(function (el) { el.open = !!ui.openDetails[el.getAttribute("data-teacher-detail")]; });
      if (ui.error) panel.insertAdjacentHTML("beforeend", '<p class="rlteacher-error" role="alert">' + esc(ui.error) + '</p>');
      positionSavedMenu();
      if (focus) {
        var f = Array.from(panel.querySelectorAll("[data-teacher], [data-teacher-focus]")).find(function (n) { return (n.getAttribute("data-teacher-focus") || n.getAttribute("data-teacher")) === focus; });
        if (f && !f.disabled) { f.focus({ preventScroll: true }); if (typeof selection === "number" && f.setSelectionRange) f.setSelectionRange(selection, selection); }
      }
      if (ui.director && !ui.preview) {
        var s = ui.director.status();
        if (!s.busy) {
          T.effects.hints(root, s.current, ui.director.roleIds(), s.mode === "watch" || s.hintLevel >= 2 ? "watch" : "quiz");
          var cameraKey = s.lessonId + ":" + s.index;
          if (ui.camera && ui.focusedStep !== cameraKey && T.effects.focus) {
            T.effects.focus(s.current, ui.director.roleIds()); ui.focusedStep = cameraKey;
          }
        }
      }
    }
    function open() {
      panel.hidden = false;
      if (isTabMode()) switchToTeacherTab();
      if (T.get() && T.get() !== ui.director) select(T.get());
      render();
    }
    function close() {
      if (ui.director) ui.director.pause();
      T.effects.clear(root);
      if (isTabMode()) switchToInspectorTab();
      else panel.hidden = true;
    }
    function isTabMode() { return !!(teacherHost && root.querySelector('[data-side-tab="teacher"]')); }
    function switchToTeacherTab() {
      var btn = root.querySelector('[data-side-tab="teacher"]');
      if (btn && !btn.classList.contains("is-active")) btn.click();
    }
    function switchToInspectorTab() {
      var btn = root.querySelector('[data-side-tab="inspector"]');
      if (btn && !btn.classList.contains("is-active")) btn.click();
    }
    function doRenameSave(sessionId) {
      var field = panel.querySelector("[data-teacher-rename-input]");
      var saved = T.renameSession(sessionId, field ? field.value : "");
      if (!saved.ok) throw new Error(saved.error);
      ui.renaming = null;
    }
    panel.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        if (ui.savedMenu) { ev.preventDefault(); ui.savedMenu = null; ui.deleteArmed = null; render(); return; }
        if (ui.renaming) { ev.preventDefault(); ui.renaming = null; ui.deleteArmed = null; render(); return; }
        ev.preventDefault(); close(); return;
      }
      if (ev.key === "Enter" && ev.target.hasAttribute("data-teacher-rename-input")) {
        ev.preventDefault();
        var row = ev.target.closest("[data-session]");
        try { ui.error = ""; doRenameSave(row && row.getAttribute("data-session")); }
        catch (e) { ui.error = e.message; }
        render();
      }
    });
    panel.addEventListener("click", function (ev) {
      var target = ev.target.closest("[data-teacher]"); if (!target || target.disabled) return;
      var action = target.getAttribute("data-teacher"), d = ui.director; ui.error = "";
      /* The custom lesson dropdown lives in the panel, so any other panel
         click dismisses it; the toggle branch below reopens it. */
      if (action === "example-menu") ui.menuOpen = !ui.menuOpen;
      else ui.menuOpen = false;
      /* Same rule for the per-lesson ⋮ menus, except the delete branch
         reopens its own menu to ask for confirmation. */
      if (action === "saved-menu") {
        var sid = target.getAttribute("data-session");
        ui.savedMenu = ui.savedMenu === sid ? null : sid;
        ui.deleteArmed = null;
      } else if (action !== "delete") ui.savedMenu = null;
      try {
        if (action === "close") return close();
        if (["canvas", "example", "ask"].includes(action) && d) d.pause();
        if (action.indexOf("mode-") === 0) { ui.mode = action.slice(5); if (d) d.setMode(ui.mode); }
        if (action === "canvas") { ui.preview = T.fromCanvas(); ui.director = null; }
        if (action === "example") { ui.preview = T.resolve({ project: target.getAttribute("data-project") }); ui.director = null; }
        if (action === "ask") { ui.preview = T.pending; ui.director = null; }
        if (action === "choose") { if (d) d.pause(); ui.director = null; ui.preview = null; T.effects.clear(root); }
        if (action === "continue") select(T.get());
        if (action === "start") {
          var started = T.start(ui.preview, { mode: ui.mode }); if (!started.ok) throw new Error(started.error); select(started.director);
        }
        if (action === "resume") {
          var saved = T.saved(target.getAttribute("data-session")), st = T.state(), circuit = saved && st.state.circuits.find(function (c) { return c.id === saved.lessonId; });
          if (!circuit) throw new Error("The saved teaching circuit no longer exists. Start a new lesson.");
          // Compare saved circuit data before switching, so edited projects are never overwritten.
          var snap = { activeId: circuit.id, components: circuit.components, wires: circuit.wires, code: circuit.code };
          if (T.fingerprint(snap) !== T.fingerprint(saved.expected)) throw new Error("This lesson was edited after saving. Teach this project again to preserve those edits.");
          T.adapter().openProject(saved.lessonId); T.adapter().setCode(circuit.code);
          var resumed = T.resume(saved.lessonId); if (!resumed.ok) throw new Error(resumed.error); select(resumed.director);
        }
        if (action === "rename") { ui.renaming = target.getAttribute("data-session"); ui.deleteArmed = null; }
        if (action === "rename-cancel") { ui.renaming = null; }
        if (action === "rename-save") { doRenameSave(target.getAttribute("data-session")); }
        if (action === "delete") {
          var delId = target.getAttribute("data-session");
          /* Two-step confirm, like lesson restart: first click arms it. */
          if (ui.deleteArmed !== delId) { ui.deleteArmed = delId; ui.savedMenu = delId; }
          else {
            var was = T.get();
            var removed = T.deleteSession(delId);
            if (!removed.ok) throw new Error(removed.error);
            ui.deleteArmed = null; ui.savedMenu = null;
            /* A deleted lesson that was running must not linger: its next
               step would silently re-save it. */
            if (was && T.get() !== was) { ui.director = null; if (T.effects) T.effects.clear(root); }
          }
        }
        if (action === "next" && d) { ui.restartArmed = false; d.next(); }
        if (action === "answer" && d) d.answer(target.getAttribute("data-answer"));
        if (action === "hint" && d) d.hint();
        if (action === "test" && d) d.testBehavior();
        if (action === "back" && d) d.prev();
        if (action === "replay" && d) d.replay();
        if (action === "auto" && d) { if (d.status().playing) d.pause(); else d.play(); }
        if (action === "restart" && d) { if (ui.restartArmed) { ui.restartArmed = false; d.restart(); } else ui.restartArmed = true; }
      } catch (e) { ui.error = e.message; }
      render();
      if (["canvas", "example", "ask", "choose", "start", "resume"].includes(action)) panel.scrollTop = 0;
    });
    panel.addEventListener("change", function (ev) {
      if (ev.target.hasAttribute("data-teacher-camera")) { ui.camera = ev.target.checked; ui.focusedStep = null; render(); }
      if (ui.director && ev.target.hasAttribute("data-teacher-mode")) ui.director.setMode(ev.target.value);
      if (ui.director && ev.target.hasAttribute("data-teacher-speed")) ui.director.setSpeed(Number(ev.target.value));
    });
    panel.addEventListener("input", function (ev) { if (ev.target.hasAttribute("data-teacher-search")) { ui.search = ev.target.value; render(); } });
    function requested(ev) { ui.preview = ev.detail.planned; if (ui.director) ui.director.pause(); ui.director = null; open(); }
    /* A direct click on the Mentor tab renders the content — the pane
       starts hidden until the tab or an Ask teaching plan opens it. */
    function onTeacherTab(ev) {
      if (!ev || !ev.detail) return;
      if (ev.detail.tab !== "teacher") {
        panel.hidden = true;
        var director = ui.director || T.get(); if (director) director.pause();
        T.effects.clear(root); return;
      }
      if (!document.body.contains(root)) return;
      panel.hidden = false;
      if (T.get() && T.get() !== ui.director && !ui.preview) select(T.get());
      render();
    }
    document.addEventListener("rlteacher:tab", onTeacherTab);
    document.addEventListener("rlteacher:request", requested);
    var refreshQueued = false;
    function edited(ev) {
      if (panel.hidden || !ui.director || panel.contains(ev.target) || refreshQueued) return;
      refreshQueued = true;
      Promise.resolve().then(function () { refreshQueued = false; if (ui.director && !ui.director.status().busy) render(); });
    }
    ["input", "change", "pointerup"].forEach(function (name) { root.addEventListener(name, edited); });
    ui.dispose = function () { if (ui.off) ui.off(); document.removeEventListener("rlteacher:request", requested); document.removeEventListener("rlteacher:tab", onTeacherTab); ["input", "change", "pointerup"].forEach(function (name) { root.removeEventListener(name, edited); }); T.stop(); T.effects.clear(root); };
    ui.open = open; ui.render = render;
  };
})();
