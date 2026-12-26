/* ============================================================
   NEXORA · Screen / Code Lab controller
   Language-aware multi-file IDE:
     · HTML / CSS / JS → sandboxed srcdoc preview
     · Python (.py)    → Pyodide execution → terminal output
   Depends on: ide-highlight.js, ide-editor.js, ide-python.js,
               code-lab-state.js, terminal.js, resizable-panel.js
   ============================================================ */

(function () {
  "use strict";

  /* ── Module-level refs ──────────────────────────────────── */
  var S   = null;   // CodeLabState
  var ed  = null;   // IDE editor instance
  var term = null;  // Terminal instance
  var msgHandler = null;
  var consoleCount = 0;
  var saveSequence = 0;

  /* ── SVG icon helper ────────────────────────────────────── */
  function ic(n, cls) {
    return '<svg class="icon ' + (cls || "") + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
  }

  function escapeHTML(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ── File helpers ───────────────────────────────────────── */
  function extOf(name) {
    var i = name.lastIndexOf(".");
    return i === -1 ? "" : name.slice(i + 1).toLowerCase();
  }

  function langOf(name) {
    var e = extOf(name);
    if (e === "html" || e === "htm" || e === "svg") return "html";
    if (e === "css")                                return "css";
    if (e === "js" || e === "mjs" || e === "json")  return "js";
    if (e === "py")                                 return "python";
    if (e === "ino" || e === "cpp" || e === "c" || e === "h") return "cpp";
    return "js";
  }

  function langLabel(lang) {
    var map = { html: "HTML", css: "CSS", js: "JS", json: "JSON",
                python: "Python", cpp: "C++", ino: "Arduino" };
    return map[lang] || lang.toUpperCase();
  }

  /* Asset path relative to the app index.html (nexora/app/) */
  var ASSET_BASE = "./assets/";

  function iconOf(name) {
    var e = extOf(name);
    if (e === "html" || e === "htm") return { i: "code",     c: "ft-html", asset: ASSET_BASE + "html5.svg" };
    if (e === "css")                 return { i: "layers",   c: "ft-css",  asset: ASSET_BASE + "css.svg" };
    if (e === "js" || e === "mjs")   return { i: "zap",      c: "ft-js",   asset: ASSET_BASE + "javascript.svg" };
    if (e === "py")                  return { i: "terminal", c: "ft-py",   asset: ASSET_BASE + "python.svg" };
    if (e === "json")                return { i: "file",     c: "ft-json" };
    if (e === "ino" || e === "cpp")  return { i: "cpu",      c: "ft-cpp",  asset: ASSET_BASE + "circuit.svg" };
    return { i: "file", c: "ft-md" };
  }

  function iconTag(m, size) {
    var sz = size || 13;
    if (m.asset) {
      return '<img class="asset-icon ' + m.c + '" src="' + m.asset +
        '" alt="" aria-hidden="true" width="' + sz + '" height="' + sz + '" />';
    }
    return '<svg class="icon ' + m.c + '" aria-hidden="true"><use href="#i-' + m.i + '"/></svg>';
  }

  /* ── Snippet library ─────────────────────────────────────── */
  var SNIPPETS = [
    /* ── HTML ── */
    { n: "HTML page",        d: "Full page boilerplate",    lang: "html",
      code: '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>My Page</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>Hello, World!</h1>\n  <script src="script.js"><\/script>\n</body>\n</html>\n' },
    { n: "Semantic layout",  d: "header / main / footer",   lang: "html",
      code: '<header>\n  <nav></nav>\n</header>\n<main>\n  <section>\n    <h2>Section</h2>\n    <p>Content here.</p>\n  </section>\n</main>\n<footer></footer>\n' },

    /* ── CSS ── */
    { n: "Flex centre",      d: "Center anything",          lang: "css",
      code: '.center {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n}\n' },
    { n: "CSS Grid",         d: "Responsive auto-columns",  lang: "css",
      code: '.grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));\n  gap: 1.5rem;\n}\n' },
    { n: "CSS Variables",    d: "Custom properties",        lang: "css",
      code: ':root {\n  --color-bg: #0a0a0a;\n  --color-text: #e8ecf8;\n  --radius: 12px;\n}\n\nbody {\n  background: var(--color-bg);\n  color: var(--color-text);\n}\n' },
    { n: "Card",             d: "Rounded card style",       lang: "css",
      code: '.card {\n  background: #fff;\n  border-radius: 16px;\n  padding: 1.5rem;\n  box-shadow: 0 4px 24px rgba(0,0,0,.08);\n}\n' },

    /* ── JavaScript ── */
    { n: "DOM ready",        d: "Wait for DOM load",        lang: "js",
      code: 'document.addEventListener("DOMContentLoaded", () => {\n  // your code here\n});\n' },
    { n: "Query + listen",   d: "Select & event",           lang: "js",
      code: 'document.querySelector("#btn").addEventListener("click", (e) => {\n  console.log("clicked", e.target);\n});\n' },
    { n: "Fetch JSON",       d: "Async request",            lang: "js",
      code: 'async function fetchData(url) {\n  const res = await fetch(url);\n  if (!res.ok) throw new Error(`HTTP ${res.status}`);\n  return res.json();\n}\n\nfetchData("https://api.example.com/data")\n  .then(data => console.log(data))\n  .catch(err => console.error(err));\n' },
    { n: "Array methods",    d: "map / filter / reduce",    lang: "js",
      code: 'const numbers = [1, 2, 3, 4, 5, 6];\n\nconst evens  = numbers.filter(n => n % 2 === 0);\nconst doubled = evens.map(n => n * 2);\nconst total  = doubled.reduce((sum, n) => sum + n, 0);\n\nconsole.log(evens, doubled, total);\n' },
    { n: "ES6 Class",        d: "Class with constructor",   lang: "js",
      code: 'class Animal {\n  constructor(name, sound) {\n    this.name = name;\n    this.sound = sound;\n  }\n\n  speak() {\n    return `${this.name} says ${this.sound}!`;\n  }\n}\n\nconst dog = new Animal("Dog", "woof");\nconsole.log(dog.speak());\n' },
    { n: "Local Storage",    d: "Save & load data",         lang: "js",
      code: '// Save\nlocalStorage.setItem("key", JSON.stringify({ value: 42 }));\n\n// Load\nconst data = JSON.parse(localStorage.getItem("key"));\nconsole.log(data);\n' },

    /* ── Python ── */
    { n: "Hello World",      d: "Python basics",            lang: "python",
      code: 'print("Hello, World!")\n\nname = input("What is your name? ")\nprint(f"Nice to meet you, {name}!")\n' },
    { n: "For loop",         d: "Loop + range",             lang: "python",
      code: 'for i in range(1, 11):\n    print(f"{i:2d} × {i:2d} = {i*i}")\n' },
    { n: "Functions",        d: "def + return",             lang: "python",
      code: 'def greet(name, greeting="Hello"):\n    """Return a greeting string."""\n    return f"{greeting}, {name}!"\n\nprint(greet("Alice"))\nprint(greet("Bob", "Hi"))\n' },
    { n: "List comprehension", d: "Compact list creation",  lang: "python",
      code: 'numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]\n\nevens   = [n for n in numbers if n % 2 == 0]\nsquares = [n ** 2 for n in numbers]\npairs   = [(x, y) for x in range(3) for y in range(3)]\n\nprint("Evens:", evens)\nprint("Squares:", squares)\nprint("Pairs:", pairs[:6])\n' },
    { n: "Class",            d: "Python class + methods",   lang: "python",
      code: 'class Rectangle:\n    def __init__(self, width, height):\n        self.width = width\n        self.height = height\n\n    def area(self):\n        return self.width * self.height\n\n    def perimeter(self):\n        return 2 * (self.width + self.height)\n\n    def __repr__(self):\n        return f"Rectangle({self.width}×{self.height})"\n\nr = Rectangle(8, 5)\nprint(r)\nprint("Area:", r.area())\nprint("Perimeter:", r.perimeter())\n' },
    { n: "Dictionary ops",   d: "Dict creation & iteration", lang: "python",
      code: 'scores = {"Alice": 95, "Bob": 82, "Carol": 91}\n\n# Add / update\nscores["Dave"] = 87\n\n# Iterate\nfor name, score in scores.items():\n    grade = "A" if score >= 90 else "B" if score >= 80 else "C"\n    print(f"{name}: {score} ({grade})")\n\n# Sorted\nranked = sorted(scores.items(), key=lambda x: x[1], reverse=True)\nprint("\\nRanking:", [n for n, _ in ranked])\n' },
    { n: "Exception handling", d: "try / except / finally",lang: "python",
      code: 'def safe_divide(a, b):\n    try:\n        result = a / b\n    except ZeroDivisionError:\n        print("Error: Cannot divide by zero")\n        return None\n    except TypeError as e:\n        print(f"Type error: {e}")\n        return None\n    else:\n        print(f"{a} / {b} = {result}")\n        return result\n    finally:\n        print("Division attempted")\n\nsafe_divide(10, 2)\nsafe_divide(10, 0)\n' },
    { n: "File I/O (mock)",  d: "Read / write simulation",  lang: "python",
      code: '# Simulated file I/O (browser sandbox)\ndata = "Name,Score\\nAlice,95\\nBob,82\\nCarol,91\\n"\nlines = data.strip().split("\\n")\nheader = lines[0].split(",")\nrows   = [line.split(",") for line in lines[1:]]\n\nprint("Header:", header)\nfor row in rows:\n    print(f"  {row[0]}: {row[1]}")\n' },
  ];

  /* ── Render helpers ─────────────────────────────────────── */

  function renderProjects(root) {
    var sel = root.querySelector("#cl-project");
    if (!sel || !S) return;
    sel.innerHTML = S.projects().map(function (p) {
      return '<option value="' + escapeHTML(p.id) + '"' +
        (p.id === S.state.activeProject ? " selected" : "") +
        ">" + escapeHTML(p.name) + "</option>";
    }).join("");
  }

  function renderTree(root) {
    if (!S) return;
    var p    = S.project();
    if (!p)  return;
    var body = root.querySelector("#cl-side-body");
    if (!body) return;

    var html = '<div class="cl-tree">';
    html += '<div class="cl-folder-label">' + ic("folder", "icon-sm") + escapeHTML(p.name) + "</div>";

    (p.folders || []).forEach(function (folder) {
      html += '<div class="cl-folder-label" style="padding-left:.9rem">' +
        ic("folder", "icon-sm") + escapeHTML(folder) + "</div>";
      (p.files || []).filter(function (f) { return f.folder === folder; })
        .forEach(function (f) { html += fileNode(f, true); });
    });

    (p.files || []).filter(function (f) { return !f.folder; })
      .forEach(function (f) { html += fileNode(f, false); });

    html += "</div>";
    body.innerHTML = html;
  }

  function fileNode(f, nested) {
    var m = iconOf(f.name);
    return (
      '<div class="cl-node' + (S.state.activeTab === f.id ? " is-active" : "") +
      '" data-file="' + escapeHTML(f.id) + '"' +
      (nested ? ' style="padding-left:1.4rem"' : "") +
      ' tabindex="0" role="button">' +
        iconTag(m, 13) +
        '<span class="fname">' + escapeHTML(f.name) + "</span>" +
        (S.isDirty(f.id) ? '<span class="fdot"></span>' : "") +
        '<span class="cl-node-actions">' +
          '<button class="ws-mini" data-act="rename" data-id="' + escapeHTML(f.id) +
            '" aria-label="Rename">' + ic("sliders", "icon-sm") + "</button>" +
          '<button class="ws-mini" data-act="delete" data-id="' + escapeHTML(f.id) +
            '" aria-label="Delete">' + ic("close", "icon-sm") + "</button>" +
        "</span>" +
      "</div>"
    );
  }

  function renderTabs(root) {
    var wrap = root.querySelector("#cl-tabs");
    if (!wrap || !S) return;
    if (!S.state.openTabs || !S.state.openTabs.length) {
      wrap.innerHTML = "";
      return;
    }
    wrap.innerHTML = S.state.openTabs.map(function (id) {
      var f = S.file(id);
      if (!f) return "";
      var m = iconOf(f.name);
      return (
        '<div class="ws-tab' + (S.state.activeTab === id ? " is-active" : "") +
        '" data-tab-id="' + escapeHTML(id) + '" role="tab">' +
          iconTag(m, 12) +
          "<span>" + escapeHTML(f.name) + "</span>" +
          (S.isDirty(id) ? '<span class="dirty"></span>' : "") +
          '<span class="ws-tab-close" data-close="' + escapeHTML(id) +
            '" role="button" aria-label="Close"><svg class="icon" aria-hidden="true"><use href="#i-close"/></svg></span>' +
        "</div>"
      );
    }).join("");
  }

  function renderProblems(root) {
    if (!S || !ed) return;
    var list  = S.lint() || [];
    var box   = root.querySelector("#cl-problems");
    var badge = root.querySelector("#cl-problem-count");
    if (!box || !badge) return;

    var errors = list.filter(function (p) { return p.level === "error"; }).length;
    badge.textContent = list.length || "";
    badge.classList.toggle("err", errors > 0);

    box.innerHTML = list.length
      ? list.map(function (p) {
          var icon = p.level === "error" ? "close" : p.level === "warn" ? "zap" : "lightbulb";
          return (
            '<div class="cl-problem ' + p.level +
            '" data-file="' + p.file + '" data-line="' + p.line + '">' +
              ic(icon) + "<span>" + p.msg + "</span>" +
              '<span class="where">' + p.file + ":" + p.line + "</span>" +
            "</div>"
          );
        }).join("")
      : '<div class="ws-empty">' + ic("check-circle") + "<span>No problems detected.</span></div>";

    var active = S.file(S.state.activeTab);
    if (active && typeof ed.setProblems === "function") {
      ed.setProblems(
        list.filter(function (p) { return p.file === active.name && p.level !== "info"; })
            .map(function (p) { return p.line; })
      );
    }
  }

  function renderSide(root, view) {
    var title = root.querySelector("#cl-side-title");
    var body  = root.querySelector("#cl-side-body");
    if (!title || !body) return;

    if (view === "files") {
      title.textContent = "Explorer";
      renderTree(root);
      return;
    }

    if (view === "search") {
      title.textContent = "Search";
      body.innerHTML =
        '<div class="cl-search-box"><input class="input" id="cl-q" type="search" ' +
        'placeholder="Search in project…" aria-label="Search in project" /></div>' +
        '<div id="cl-hits"></div>';
      var q = body.querySelector("#cl-q");
      q.addEventListener("input", function () {
        var term2 = q.value.trim();
        var hits  = body.querySelector("#cl-hits");
        if (!term2) { hits.innerHTML = ""; return; }
        var out = "";
        (S.project().files || []).forEach(function (f) {
          f.content.split("\n").forEach(function (ln, i) {
            if (ln.toLowerCase().indexOf(term2.toLowerCase()) !== -1) {
              var safe = ln.trim().replace(/</g, "&lt;").slice(0, 60);
              var mark = safe.replace(
                new RegExp("(" + term2.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"),
                "<mark>$1</mark>"
              );
              out += '<button class="cl-hit" data-open="' + f.id +
                '" data-line="' + (i + 1) + '"><b>' + f.name + ":" + (i + 1) +
                "</b><br>" + mark + "</button>";
            }
          });
        });
        hits.innerHTML = out || '<p class="ws-empty" style="padding:1rem">No matches.</p>';
      });
      q.focus();
      return;
    }

    if (view === "snippets") {
      title.textContent = "Snippets";

      /* Group by language */
      var groups = { html: [], css: [], js: [], python: [] };
      SNIPPETS.forEach(function (s, i) {
        var g = s.lang === "js" ? "js" : s.lang;
        if (groups[g]) groups[g].push({ s: s, i: i });
      });

      var html = "";
      var labels = {
        html: '<img class="asset-icon ft-html" src="./assets/html5.svg" alt="" width="12" height="12" /> HTML',
        css: '<img class="asset-icon ft-css" src="./assets/css.svg" alt="" width="12" height="12" /> CSS',
        js: '<img class="asset-icon ft-js" src="./assets/javascript.svg" alt="" width="12" height="12" /> JavaScript',
        python: '<img class="asset-icon ft-py" src="./assets/python.svg" alt="" width="12" height="12" /> Python'
      };
      Object.keys(groups).forEach(function (g) {
        if (!groups[g].length) return;
        html += '<div class="cl-snip-group">' + labels[g] + "</div>";
        groups[g].forEach(function (item) {
          html += '<button class="cl-snip" data-snip="' + item.i + '">' +
            "<b>" + item.s.n + "</b><span>" + item.s.d + "</span></button>";
        });
      });
      body.innerHTML = html;
      return;
    }

    /* Help / shortcuts */
    title.textContent = "Shortcuts";
    body.innerHTML =
      '<div class="cl-keys">' +
        "<div><span>Run</span><kbd>Ctrl/⌘ + Enter</kbd></div>" +
        "<div><span>Save</span><kbd>Ctrl/⌘ + S</kbd></div>" +
        "<div><span>Find / Replace</span><kbd>Ctrl/⌘ + F</kbd></div>" +
        "<div><span>Comment / Uncomment</span><kbd>Ctrl/⌘ + /</kbd></div>" +
        "<div><span>Indent</span><kbd>Tab</kbd></div>" +
        "<div><span>Outdent</span><kbd>Shift + Tab</kbd></div>" +
        "<div><span>Close tab</span><kbd>Ctrl/⌘ + W</kbd></div>" +
        "<div><span>New file</span><kbd>Ctrl/⌘ + N</kbd></div>" +
      "</div>" +
      '<p class="mono" style="margin-top:1rem;font-size:.68rem;color:var(--text-3);line-height:1.7">' +
      "Files persist in browser storage — Code Lab works fully offline.<br>" +
      "Python runs in real CPython via WebAssembly (Pyodide).</p>";
  }

  /* ── Editor file binding ────────────────────────────────── */

  function openFile(root, id) {
    var f = S.file(id);
    if (!f || !ed) return;
    S.openTab(id);
    var lang = langOf(f.name);
    // setLanguage repaints and invokes onChange with the previous editor
    // value. Capture the destination first so switching/restoring cannot
    // replace that file with the old document during the repaint.
    var content = f.content;
    ed.setLanguage(lang);
    ed.setValue(content);

    var langEl  = root.querySelector("#cl-lang");
    var nameEl  = root.querySelector("#cl-titlebar-file");
    if (langEl) langEl.textContent = langLabel(lang);
    if (nameEl) nameEl.textContent = f.name;

    /* Keep the morphing Run/Stop button in sync with the file type */
    updateRunButton(root);

    renderTabs(root);
    renderTree(root);
    renderProblems(root);
  }

  function openFileAt(root, id, line) {
    openFile(root, id);
    if (line && ed && typeof ed.gotoLine === "function") ed.gotoLine(line, 1);
  }

  function markSaved(root, saved) {
    var el = root.querySelector("#cl-saved");
    if (!el) return;
    el.textContent = saved ? "Saved" : "Unsaved";
    el.classList.toggle("warn", !saved);
    el.classList.toggle("ok",   saved);
    /* The title-bar dot carries the same state as the text, so the chip
       reads at a glance without parsing the word. */
    var dot = root.querySelector("#cl-saved-dot");
    if (dot) dot.style.background = saved ? "var(--success)" : "var(--warning)";
  }

  function saveProject(root) {
    var store = S, projectId = S.state.activeProject, sequence = ++saveSequence;
    markSaved(root, false);
    var label = root.querySelector("#cl-saved");
    if (label) label.textContent = "Saving…";
    var receipt;
    try { receipt = store.saveAll(); } catch (e) { receipt = false; }
    return Promise.resolve(receipt).then(function (saved) {
      if (S === store && S.state.activeProject === projectId && sequence === saveSequence && document.body.contains(root)) {
        var clean = !(S.hasUncommittedSave && S.hasUncommittedSave()) && !(S.project().files || []).some(function (f) { return S.isDirty(f.id); });
        markSaved(root, saved === true && clean);
        if (saved !== true && label) label.textContent = "Save failed — retry";
        renderTabs(root);
        renderTree(root);
      }
      return saved === true;
    }, function () {
      if (S === store && S.state.activeProject === projectId && sequence === saveSequence && document.body.contains(root)) {
        markSaved(root, false);
        if (label) label.textContent = "Save failed — retry";
      }
      return false;
    });
  }

  /* ── Run  ───────────────────────────────────────────────── */

  /* Live-output tracking for the morphing Run/Stop button (Robotic Lab
     parity): Python executing OR a built preview on screen. Refresh is
     deliberately not a third button — re-running IS refreshing here. */
  var pyRunning = false, previewActive = false;

  function runLive() { return pyRunning || previewActive; }

  function updateRunButton(root) {
    var btn = root.querySelector("#cl-run");
    if (!btn) return;
    var live = runLive();
    var f = S && S.state ? S.file(S.state.activeTab) : null;
    var lang = f ? langOf(f.name) : "js";
    var runText = lang === "python" ? "Run Python" : "Run";
    btn.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' +
      (live ? '<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>' : '<use href="#i-play"/>') +
      "</svg> " + (live ? "Stop" : runText);
    var label = live ? "Stop active program"
      : lang === "python" ? "Run Python (Ctrl/Cmd+Enter)" : "Run (preview HTML/CSS/JS) (Ctrl/Cmd+Enter)";
    btn.title = label;
    btn.setAttribute("aria-label", label);
    var cluster = root.querySelector(".rl-run-cluster");
    if (cluster) cluster.classList.toggle("is-live", live);
  }

  /* A Run command must always reveal its result. Selecting a panel tab alone
     is not enough after the learner has collapsed the bottom panel. Preview
     and Chat live in the fixed right panel; Console, Input and Problems in
     the fixed bottom panel — each tab is revealed in its own strip. */
  function revealOutputPanel(root, name) {
    var right = name === "preview" || name === "chat";
    var scope = root.querySelector(right ? "#cl-right" : "#cl-bottom");
    if (scope) {
      scope.classList.remove("is-collapsed");
      var tab = scope.querySelector('[data-tab="' + name + '"]');
      if (tab) tab.click();
    }
  }

  function run(root) {
    if (!S || !ed) return;

    /* Auto-save before running so f.content is always the latest */
    if (S.state.activeTab) {
      S.setContent(S.state.activeTab, ed.getValue());
      saveProject(root);
      renderTabs(root);
    }

    var f    = S.file(S.state.activeTab);
    var lang = f ? langOf(f.name) : "js";

    consoleCount = 0;
    var cntEl = root.querySelector("#cl-console-count");
    if (cntEl) cntEl.textContent = "0";

    if (lang === "python") {
      runPython(root, f ? f.content : ed.getValue());
    } else if (["html", "css", "js"].indexOf(lang) !== -1 && extOf(f ? f.name : "") !== "json") {
      runWeb(root);
    } else {
      revealOutputPanel(root, "console");
      if (term) term.error("'" + (f ? f.name : "This file") + "' has no configured runner. HTML, CSS, JavaScript, and Python are runnable in Code Lab.");
    }

    renderProblems(root);
  }

  /* Run HTML/CSS/JS project in sandboxed iframe */
  function runWeb(root) {
    var frame = root.querySelector("#cl-preview");
    if (!frame) return;
    if (term) { term.clear(); term.info("Building preview…"); }
    try {
      frame.srcdoc = S.buildPreview();
    } catch (err) {
      revealOutputPanel(root, "console");
      if (term) term.error("Preview could not be built: " + (err && err.message ? err.message : "unknown error"));
      return;
    }
    var warnings = S.previewWarnings && S.previewWarnings();
    if (term && warnings && warnings.length) warnings.forEach(function (message) { term.warn(message); });
    revealOutputPanel(root, "preview");
    previewActive = true;
    updateRunButton(root);
  }

  function queuedPythonInput(root) {
    var input = root.querySelector("#cl-stdin");
    if (!input || !input.value) return [];
    return input.value.replace(/\r\n?/g, "\n").split("\n");
  }

  /* Run Python file via Pyodide */
  function runPython(root, source) {
    var PY = window.NXApp && window.NXApp.IDEPython;
    if (!PY) {
      if (term) term.error("Python bridge not available.");
      return;
    }

    revealOutputPanel(root, "console");

    if (term) {
      term.clear();
      term.info("Running Python…");
    }

    updatePyChip(root);

    pyRunning = true;
    updateRunButton(root);

    PY.run(source, function (msg) {
      if (term) term.info(msg);
      updatePyChip(root);
    }, queuedPythonInput(root)).then(function (result) {
      pyRunning = false;
      updatePyChip(root);
      updateRunButton(root);
      if (!term) return;
      if (result.stopped) return;

      /* Print stdout — filter trailing empty lines caused by print()'s \n */
      if (result.out) {
        var outLines = result.out.split("\n");
        /* Trim one trailing empty string from the final \n */
        if (outLines.length && outLines[outLines.length - 1] === "") {
          outLines.pop();
        }
        outLines.forEach(function (line) { term.log(line); });
      }

      if (result.error) {
        /* Print error lines */
        result.error.split("\n").forEach(function (line) {
          if (line.trim()) term.error(line);
        });

        /* Try to extract the error line number and highlight it in the gutter */
        var lineMatch = result.error.match(/line (\d+)/i);
        if (lineMatch && ed && typeof ed.setProblems === "function") {
          ed.setProblems([parseInt(lineMatch[1], 10)]);
        }
      } else {
        /* Clear any old error gutter marks on a clean run */
        if (ed && typeof ed.setProblems === "function") ed.setProblems([]);
        if (!result.out) term.info("(No output)");
      }

      term.info("Finished in " + result.time + " ms.");
      consoleCount +=
        (result.out ? result.out.split("\n").filter(Boolean).length : 0) +
        (result.error ? 1 : 0);
      var cntEl = root.querySelector("#cl-console-count");
      if (cntEl) cntEl.textContent = consoleCount || "";
    }).catch(function (err) {
      pyRunning = false;
      updateRunButton(root);
      if (String(err && (err.message || err)) === "Python execution stopped.") return;
      if (term) term.error(String(err));
    });
  }

  function stoppedPreviewDoc() {
    var isLight = document.documentElement.getAttribute("data-theme") === "light";
    return '<!doctype html><body style="font:14px system-ui;color:' +
      (isLight ? '#64748b;background:#f8fafc' : '#888;background:#09090b') +
      ';display:grid;place-content:center;height:100vh;margin:0">' +
      'Preview stopped</body>';
  }

  function stop(root) {
    var PY = window.NXApp && window.NXApp.IDEPython;
    if (PY && typeof PY.stop === "function" && PY.stop()) {
      if (term) term.warn("Python execution stopped.");
      updatePyChip(root);
    } else {
      var frame = root.querySelector("#cl-preview");
      if (frame) {
        frame.srcdoc = stoppedPreviewDoc();
      }
      if (term) term.warn("Preview stopped.");
    }
    pyRunning = false;
    previewActive = false;
    updateRunButton(root);
  }

  /* ── Python chip ─────────────────────────────────────────── */
  function updatePyChip(root) {
    var PY   = window.NXApp && window.NXApp.IDEPython;
    var chip = root.querySelector("#cl-py-chip");
    var lbl  = root.querySelector("#cl-py-label");
    if (!chip || !PY) return;
    if (lbl) {
      lbl.textContent = PY.statusLabel();
    } else {
      chip.textContent = PY.statusLabel();
    }
    chip.className = "ws-chip" +
      (PY.ready()   ? " live"    : "") +
      (PY.loading() ? " loading" : "");
  }

  /* ── Mount ───────────────────────────────────────────────── */

  window.NXApp = window.NXApp || {};
  window.NXApp.screens = window.NXApp.screens || {};

  NXApp.screens.codeLab = function (root) {
    root = root.querySelector(".code-lab") || root;
    /* Grab state */
    S = window.NXApp.CodeLabState;
    if (!S) { console.error("CodeLabState not found"); return; }
    try { S.load(); } catch (e) { console.error("CodeLabState.load() failed:", e); }

    var railView = "files";

    /* Re-paint the "Preview stopped" srcdoc when the theme flips, so the
       panel never shows a stale palette (theme.js fires nexora:theme-change). */
    try {
      window.addEventListener("nexora:theme-change", function () {
        var frame = root.querySelector("#cl-preview");
        if (frame && frame.srcdoc.indexOf("Preview stopped") !== -1) {
          frame.srcdoc = stoppedPreviewDoc();
        }
      });
    } catch (e) { /* listener is best-effort */ }

    /* ── Editor ─────── */
    var editorEl = root.querySelector("#cl-editor");
    var Editor   = window.NXApp.IDEEditor || window.NXApp.CodeEditor;
    if (editorEl && Editor) {
      ed = Editor.create(editorEl, {
        // The editor's initial paint also emits onChange. Seed it from the
        // loaded file rather than blanking that file on every reload.
        value: S.file(S.state.activeTab) ? S.file(S.state.activeTab).content : "",
        language: "html",
        label: "Code Lab editor",
        onChange: function (v) {
          if (S.state.activeTab) {
            var prior = S.file(S.state.activeTab);
            var changed = !prior || prior.content !== v;
            S.setContent(S.state.activeTab, v);
            if (changed) markSaved(root, false);
            renderTabs(root);
          }
          if (ed && ed.cursor) {
            var c    = ed.cursor();
            var curEl = root.querySelector("#cl-cursor");
            if (curEl) curEl.textContent = "Ln " + c.line + ", Col " + c.col;
          }
        },
        onSave: function () { doSave(); },
        onRun:  function () { run(root); }
      });
    }

    /* ── NEXORA Code Lab control surface ─────────────────────
       The stable interface NEXORA AI drives. It is published here, beside
       the editor it controls, because only this controller knows how to
       keep the editor, the project state and the tab strip in step.

       `window.NXApp.codeLabBridge` is the neutral name.
       `window.NXApp.codeLabAI` is kept as an alias because the AI dock has
       called it that since the first integration. Both point at the SAME
       object, so there is one implementation and no competing copy.

       Nothing here runs AI output on its own: every method is a controlled
       operation that the AI action framework calls only after validating
       and authorising it. Insertion by a person clicking "Insert into Code
       Lab" still works exactly as before. */
    function findFile(idOrName) {
      if (!idOrName) return null;
      return S.file(idOrName) || S.fileByName(String(idOrName));
    }

    function fileInfo(f) {
      return {
        id: f.id,
        name: f.name,
        folder: f.folder || "",
        language: langOf(f.name),
        content: f.content
      };
    }

    /* An AI edit is a real change to the project, so it is persisted at
       once — a change that silently vanished on reload would be worse
       than one the learner has to undo. */
    function persist() {
      var saved = saveProject(root);
      renderTabs(root);
      renderTree(root);
      renderProblems(root);
      return saved;
    }

    /* Replace the whole editor value through the editor's own undoable
       insert, so Ctrl+Z walks back out of an AI change. Selecting the
       entire document first is what makes it a replace rather than an
       append, and it keeps the editor's history intact — setValue()
       would reset it. */
    function replaceEditorValue(code) {
      var ta = ed.textarea;
      ta.selectionStart = 0;
      ta.selectionEnd = ta.value.length;
      ed.insert(String(code == null ? "" : code));
    }

    /* Write a file's content. The ACTIVE file goes through the editor;
       any other file is updated in project state only. Returns the file
       info, or null when the file does not exist. */
    function writeFile(idOrName, content) {
      var f = findFile(idOrName);
      if (!f) return null;
      var text = String(content == null ? "" : content);
      if (f.id === S.state.activeTab && ed) {
        replaceEditorValue(text);
      } else {
        S.setContent(f.id, text);
      }
      persist();
      return fileInfo(f);
    }

    var bridge = {
      root: root,

      available: function () {
        return !!(document.body.contains(root) && S && ed);
      },

      /* ---------- read ---------- */
      getContext: function () {
        if (!bridge.available()) return null;
        var f = S.file(S.state.activeTab);
        var selected = bridge.getSelectedCode();

        /* Phase 1A context: instead of dumping every file's full content
           (which the transport cap then truncated, silently dropping later
           files), send the bounded digest — every file guaranteed present —
           plus a compact machine-readable inventory the AI uses to pick the
           right target file. The ACTIVE file is still sent in full below. */
        var projectContext = "";
        var projectFiles = "";
        try {
          if (typeof S.buildProjectDigest === "function") {
            projectContext = S.buildProjectDigest();
          } else {
            var p0 = S.project();
            projectContext = (p0 && p0.files ? p0.files : []).map(function (file) {
              return "FILE: " + file.name + "\n" + file.content;
            }).join("\n\n---\n\n");
          }
          if (typeof S.projectInventory === "function") {
            projectFiles = JSON.stringify(S.projectInventory());
          }
        } catch (e) { /* context is best-effort; never block the chat */ }

        var problems = S.lint().map(function (problem) {
          return problem.file + ":" + problem.line + " — " + problem.msg;
        }).join("\n");
        return {
          language: f ? langOf(f.name) : "text",
          filename: f ? f.name : "",
          code: f ? ed.getValue() : "",
          selected_code: selected,
          project_context: projectContext,
          project_files: projectFiles,
          error: problems
        };
      },

      /* ---------- dirty state (Phase 1A save-before-create foundation) --
         Project-level clean/dirty, read from the state module's own dirty
         map. The AI never sees or sets this; it exists so the IDE — and the
         future project-creation flow — can ask "save first?" before doing
         anything that would replace the project. */
      isDirty: function () {
        if (S && S.hasUncommittedSave && S.hasUncommittedSave()) return true;
        var p = S.project();
        return !!(p && p.files && p.files.some(function (f) { return S.isDirty(f.id); }));
      },

      dirtyFiles: function () {
        var p = S.project();
        return (p && p.files ? p.files : [])
          .filter(function (f) { return S.isDirty(f.id); })
          .map(function (f) { return f.folder ? f.folder + "/" + f.name : f.name; });
      },

      getProject: function () {
        var p = S.project();
        if (!p) return null;
        return {
          id: p.id,
          name: p.name,
          folders: (p.folders || []).slice(),
          files: (p.files || []).map(fileInfo),
          activeFileId: S.state.activeTab
        };
      },

      getFiles: function () {
        var p = S.project();
        return (p && p.files ? p.files : []).map(fileInfo);
      },

      getActiveFile: function () {
        var f = S.file(S.state.activeTab);
        return f ? fileInfo(f) : null;
      },

      getEditorState: function () {
        if (!ed) return null;
        var f = S.file(S.state.activeTab);
        var ta = ed.textarea;
        return {
          language: f ? langOf(f.name) : "text",
          filename: f ? f.name : "",
          cursor: ed.cursor(),
          selection: {
            start: ta ? ta.selectionStart : 0,
            end: ta ? ta.selectionEnd : 0,
            length: ta ? Math.max(0, ta.selectionEnd - ta.selectionStart) : 0
          },
          dirty: !!(f && S.isDirty(f.id)),
          canUndo: typeof ed.canUndo === "function" ? ed.canUndo() : false,
          canRedo: typeof ed.canRedo === "function" ? ed.canRedo() : false
        };
      },

      getCode: function () { return ed ? ed.getValue() : ""; },

      getSelectedCode: function () {
        if (!ed || !ed.textarea) return "";
        var ta = ed.textarea;
        if (ta.selectionEnd <= ta.selectionStart) return "";
        return ta.value.slice(ta.selectionStart, ta.selectionEnd);
      },

      getCursorPosition: function () { return ed ? ed.cursor() : null; },

      getErrors: function () { return (S.lint() || []).slice(); },

      /* Phase 5: which project file links to which — the SAME map the
         project digest is built from, exposed as data so the AI's
         HTML ↔ CSS ↔ JS relationship analysis reads real edges instead of
         re-parsing markup. `{}` when the state module predates it. */
      getReferences: function () {
        return typeof S.projectReferences === "function" ? (S.projectReferences() || {}) : {};
      },

      /* The terminal keeps no line buffer of its own, so read the rows it
         rendered. Bounded, because a runaway loop must not flood the AI. */
      getOutput: function () {
        try {
          if (!term || !term.el) return [];
          var rows = term.el.querySelectorAll(".nx-term-row");
          var out = [];
          for (var i = Math.max(0, rows.length - 60); i < rows.length; i++) {
            out.push(String(rows[i].textContent || "").replace(/\s+/g, " ").trim());
          }
          return out;
        } catch (e) { return []; }
      },

      /* ---------- write ---------- */
      insertCode: function (code) {
        if (!bridge.available() || !S.state.activeTab) return false;
        ed.insert(String(code == null ? "" : code));
        persist();
        ed.focus();
        return true;
      },

      /* Identical to insert at the editor level: `insert` splices between
         the selection bounds, so a selection is replaced and a bare cursor
         is inserted at. Exposed under both names because the brief asks
         for both operations explicitly. */
      replaceSelection: function (code) { return bridge.insertCode(code); },

      replaceCode: function (code) {
        if (!bridge.available() || !S.state.activeTab) return false;
        replaceEditorValue(code);
        persist();
        ed.focus();
        return true;
      },

      appendCode: function (code) {
        if (!bridge.available() || !S.state.activeTab) return false;
        var ta = ed.textarea;
        ta.selectionStart = ta.selectionEnd = ta.value.length;
        ed.insert("\n" + String(code == null ? "" : code));
        persist();
        ed.focus();
        return true;
      },

      /* Mirror of appendCode at the top of the file: one undoable insert
         at position 0, through the editor's own history. */
      prependCode: function (code) {
        if (!bridge.available() || !S.state.activeTab) return false;
        var ta = ed.textarea;
        ta.selectionStart = ta.selectionEnd = 0;
        ed.insert(String(code == null ? "" : code) + "\n");
        persist();
        ed.focus();
        return true;
      },

      writeFile: writeFile,

      createFile: function (name, content, folder) {
        if (!S) return null;
        /* `folder` is optional and LAST, so every existing two-argument
           caller (and older bundles) keeps working unchanged. */
        var dir = typeof folder === "string" ? folder : "";
        var f = S.addFile(String(name || "untitled.txt"), dir, content == null ? "" : String(content));
        if (!f) return null;
        renderTree(root);
        renderTabs(root);
        return fileInfo(f);
      },

      /* ---------- project lifecycle (Phase 1B) ----------
         A NEW project in the EXISTING multi-project model: the current
         project is preserved in the project list, never overwritten, so
         creation cannot silently destroy work. The save-first decision
         for a dirty project belongs to the IDE (the AI dock asks); this
         method is only the controlled mutation after that decision.
         `files` is the validated action input: [{name, folder?, content?}]. */
      createProject: function (name, files) {
        if (!S) return null;
        var created = S.newProject(String(name || "untitled"));
        if (!created) return null;
        var list = Array.isArray(files) ? files : [];
        if (list.length) {
          /* newProject seeds one index.html; a definition that names its
             own files replaces the seed before anything is persisted. */
          S.deleteFile(S.project().files[0].id);
          list.forEach(function (f) {
            S.addFile(String(f.name || ""), String(f.folder || ""), f.content == null ? "" : String(f.content));
          });
        }
        var first = S.project().files[0];
        if (first) openFile(root, first.id);
        persist();
        var p = S.project();
        return { id: p.id, name: p.name, files: p.files.map(fileInfo) };
      },

      /* The IDE's own save, exposed for the save-first decision. The AI
         never calls this directly; the dock does, when the USER picks
         "Save & Continue" on a dirty project. */
      saveAll: function () {
        if (!bridge.available()) return false;
        return persist();
      },

      deleteFile: function (idOrName) {
        var f = findFile(idOrName);
        if (!f) return false;
        S.deleteFile(f.id);
        renderTree(root);
        renderTabs(root);
        // Bind before Problems calls setProblems() -> paint() -> onChange.
        // Otherwise the old editor value overwrites the restored/next file.
        if (S.state.activeTab) openFile(root, S.state.activeTab);
        else renderProblems(root);
        return true;
      },

      openFile: function (idOrName) {
        var f = findFile(idOrName);
        if (!f) return false;
        openFile(root, f.id);
        return true;
      },

      formatCode: function () { return formatEditor(root); },

      run: function () { run(root); return true; },

      focus: function () { if (ed) ed.focus(); },

      undo: function () {
        if (ed && typeof ed.undo === "function") return ed.undo();
        return false;
      },

      canUndo: function () {
        return !!(ed && typeof ed.canUndo === "function" && ed.canUndo());
      },
      historyCheckpoint: function () {
        if (!ed || typeof ed.historyRevision !== "function") return null;
        return JSON.stringify({ project: S.state.activeProject, file: S.state.activeTab, revision: ed.historyRevision() });
      },

      /* ---------- transaction support ----------
         The AI action framework snapshots through these so a multi-file
         action that fails halfway leaves the project untouched. Phase 1B:
         the snapshot is PROJECT-AWARE — it also records which project was
         active and which projects existed, so undoing an operation that
         created a project switches back to the original and drops the
         created one, exactly like file-level restore drops created files.
         Old snapshots without these fields restore exactly as before. */
      snapshot: function () {
        var p = S.project();
        return {
          activeTab: S.state.activeTab,
          activeProject: S.state.activeProject,
          projectIds: S.projects().map(function (pr) { return pr.id; }),
          folders: p && p.folders ? p.folders.slice() : [],
          files: (p && p.files ? p.files : []).map(function (f) {
            return { id: f.id, name: f.name, folder: f.folder || "", content: f.content };
          })
        };
      },

      restore: function (snap, options) {
        if (!snap || !snap.files) return false;

        /* 1. Projects created after the snapshot are removed; the list the
              snapshot recorded is restored. */
        if (snap.projectIds && S.state.projects) {
          S.state.projects = S.state.projects.filter(function (pr) {
            return snap.projectIds.indexOf(pr.id) !== -1;
          });
          if (!S.state.projects.length) return false;
        }

        /* 2. Switch back to the project that was active before — the file
              restore below must run against THAT project, not whatever is
              active now. Unknown id (should not happen) falls back to the
              first remaining project. */
        if (snap.activeProject) {
          var stillThere = S.state.projects.some(function (pr) { return pr.id === snap.activeProject; });
          S.state.activeProject = stillThere ? snap.activeProject : S.state.projects[0].id;
        }
        var p = S.project();

        var known = {};
        // Restore the complete inventory, including deleted/renamed files.
        // Filtering surviving files silently lost deletions while saying undo
        // succeeded. Copy rather than alias the stored undo snapshot.
        p.files = snap.files.map(function (s) {
          known[s.id] = true;
          return { id: s.id, name: s.name, folder: s.folder || "", content: s.content };
        });
        if (Array.isArray(snap.folders)) p.folders = snap.folders.slice();
        S.state.openTabs = S.state.openTabs.filter(function (id) { return known[id]; });
        S.state.activeTab = known[snap.activeTab] ? snap.activeTab : (p.files[0] ? p.files[0].id : null);
        if (S.state.activeTab && S.state.openTabs.indexOf(S.state.activeTab) === -1) {
          S.state.openTabs.push(S.state.activeTab);
        }
        renderTree(root);
        renderTabs(root);
        // Bind before Problems calls setProblems() -> paint() -> onChange.
        // Otherwise the old editor value overwrites the restored/next file.
        if (S.state.activeTab) openFile(root, S.state.activeTab);
        else renderProblems(root);
        var saved = S.saveAll();
        return options && options.durable ? saved : true;
      }
    };

    window.NXApp.codeLabBridge = bridge;
    /* Alias retained for the existing AI dock integration. */
    window.NXApp.codeLabAI = bridge;

    /* ── Terminal ───── */
    var consoleEl = root.querySelector("#cl-console");
    var Terminal  = window.NXApp.Terminal;
    if (consoleEl && Terminal) {
      term = Terminal.create(consoleEl, { timestamps: true });
      term.info("Console ready · console.log() from JS · print() from Python");
    }

    /* ── JS iframe console bridge ── */
    msgHandler = function (e) {
      var preview = root.querySelector("#cl-preview");
      if (!preview || e.source !== preview.contentWindow || !e.data || e.data.__nx !== 1 ||
          typeof e.data.text !== "string" || ["log", "info", "warn", "error"].indexOf(e.data.kind) === -1) return;
      var k = e.data.kind;
      consoleCount++;
      var cntEl = root.querySelector("#cl-console-count");
      if (cntEl) cntEl.textContent = consoleCount;
      if (!term) return;
      if (k === "error") term.error(e.data.text);
      else if (k === "warn") term.warn(e.data.text);
      else term.log(e.data.text);
    };
    window.addEventListener("message", msgHandler);

    /* ── Learn lesson hand-off ── */
    try {
      var inbox = localStorage.getItem("nexora-codelab-inbox");
      if (inbox) {
        localStorage.removeItem("nexora-codelab-inbox");
        var ext0 = inbox.trim().startsWith("<") ? "html" : "js";
        var fin  = S.addFile("from-lesson." + ext0, "", inbox);
        S.openTab(fin.id);
      }
    } catch (_) {}

    /* ── Initial render ── */
    renderProjects(root);
    renderSide(root, "files");
    renderTabs(root);
    var p0 = S.project();
    if (S.state.activeTab) {
      openFile(root, S.state.activeTab);
    } else if (p0 && p0.files && p0.files[0]) {
      openFile(root, p0.files[0].id);
    }
    renderProblems(root);
    markSaved(root, true);
    updatePyChip(root);

    /* ── Online/offline chip ── */
    function net() {
      var el  = root.querySelector("#cl-net");
      var off = root.querySelector("#cl-offline");
      if (el)  el.textContent = navigator.onLine ? "Online · offline ready" : "Offline";
      if (off) off.classList.toggle("live", navigator.onLine);
    }
    net();
    window.addEventListener("online",  net);
    window.addEventListener("offline", net);

    /* ── Fullscreen toggle ── */
    var fsBtn = root.querySelector("#cl-fullscreen");
    function toggleFullscreen() {
      var isFull = root.classList.contains("is-fullscreen") || document.fullscreenElement === root;
      if (!isFull) {
        if (root.requestFullscreen) {
          root.requestFullscreen().catch(function () {
            root.classList.add("is-fullscreen");
          });
        } else {
          root.classList.add("is-fullscreen");
        }
        if (fsBtn) {
          fsBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-minimize"/></svg> Exit';
          fsBtn.title = "Exit full screen (Esc)";
        }
      } else {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(function () {});
        }
        root.classList.remove("is-fullscreen");
        if (fsBtn) {
          fsBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-maximize"/></svg> Fullscreen';
          fsBtn.title = "Full screen";
        }
      }
    }
    if (fsBtn) fsBtn.addEventListener("click", toggleFullscreen);

    var fsChange = function () {
      var isNow = document.fullscreenElement === root || root.classList.contains("is-fullscreen");
      if (!isNow) root.classList.remove("is-fullscreen");
      if (fsBtn) {
        fsBtn.innerHTML = isNow
          ? '<svg class="icon" aria-hidden="true"><use href="#i-minimize"/></svg> Exit'
          : '<svg class="icon" aria-hidden="true"><use href="#i-maximize"/></svg> Fullscreen';
        fsBtn.title = isNow ? "Exit full screen (Esc)" : "Full screen";
      }
    };
    document.addEventListener("fullscreenchange", fsChange);

    /* Clean up ALL listeners when navigating away */
    document.addEventListener("nx:navigate", function cleanup(ev) {
      if (ev.detail.name !== "playground/code-lab") {
        window.removeEventListener("message",          msgHandler);
        window.removeEventListener("online",           net);
        window.removeEventListener("offline",          net);
        document.removeEventListener("fullscreenchange", fsChange);
        document.removeEventListener("nx:navigate",    cleanup);
        /* The embedded chat stays bound to this fragment's pane: release focus
           so a torn-down composer cannot keep it, then drop the binding.
           The thread itself persists on window.NXApp.codeChat and rebinds to
           the fresh pane on the next visit. */
        releaseChat();
        /* Both names point at the same object, so they are dropped
           together: a stale bridge from a screen that has been replaced
           must never be drivable. */
        if (window.NXApp.codeLabBridge && window.NXApp.codeLabBridge.root === root) {
          delete window.NXApp.codeLabBridge;
        }
        if (window.NXApp.codeLabAI && window.NXApp.codeLabAI.root === root) {
          delete window.NXApp.codeLabAI;
        }
      }
    });

    /* ── Resizable panels (fixed positions) ──
       Preview | Chat live in the right panel, Console | Input | Problems in
       the bottom panel. Positions are fixed — there is no dock switcher —
       but both panels stay resizable through their splitters. */
    var P = window.NXApp.Panels;
    var centerWork = root.querySelector("#cl-center-work");
    var spLeft     = root.querySelector("#cl-split-left");
    var sideEl     = root.querySelector("#cl-side");
    var spBot      = root.querySelector("#cl-split-bottom");
    var botEl      = root.querySelector("#cl-bottom");
    var spRight    = root.querySelector("#cl-split-right");
    var rightEl    = root.querySelector("#cl-right");

    if (P && spLeft && sideEl) {
      P.attach(spLeft, sideEl, { prop: "--side-w", axis: "x", min: 160, max: 420, key: "cl-side" });
    }
    if (P && botEl) {
      /* Each strip notifies the same handler: switching TO Chat shows this
         lab's own embedded chat, switching anywhere else only drops focus. */
      P.tabs(botEl, setPanelTab);
      P.attach(spBot, botEl, { prop: "--bottom-h", axis: "y", min: 90, max: 560, invert: true, key: "cl-bottom" });
    }
    if (P && rightEl) {
      P.tabs(rightEl, setPanelTab);
      P.attach(spRight, rightEl, { prop: "--right-w", axis: "x", min: 280, max: 720, invert: true, key: "cl-right" });
    }

    /* ── Rail (activity bar) ── */
    root.querySelectorAll("[data-rail]").forEach(function (b) {
      b.addEventListener("click", function () {
        root.querySelectorAll("[data-rail]").forEach(function (x) {
          x.classList.toggle("is-active", x === b);
        });
        railView = b.dataset.rail;
        renderSide(root, railView);
      });
    });

    /* ── Side panel events ── */
    var sideBody = root.querySelector("#cl-side-body");
    if (sideBody) {
      sideBody.addEventListener("click", function (e) {
        var act = e.target.closest("[data-act]");
        if (act) {
          e.stopPropagation();
          var id = act.dataset.id;
          if (act.dataset.act === "delete") {
            var fDel = S.file(id);
            showConfirmDialog("Delete file",
              "Delete " + (fDel ? fDel.name : "this file") + "? This cannot be undone.",
              function (yes) {
                if (!yes) return;
                if (!S.deleteFile(id)) {
                  showAlertDialog("Delete file", "A project needs at least one file. Create another file before deleting this one.");
                  return;
                }
                renderTree(root);
                renderTabs(root);
                if (S.state.activeTab) openFile(root, S.state.activeTab);
                else if (ed) ed.setValue("");
              });
            return;
          } else {
            /* Inline rename */
            var node = act.closest(".cl-node");
            var fRen = S.file(id);
            if (!node || !fRen) return;
            var inp  = document.createElement("input");
            inp.className = "cl-rename";
            inp.value     = fRen.name;
            node.innerHTML = "";
            node.appendChild(inp);
            inp.focus();
            inp.select();
            var commit = function () {
              if (inp.value.trim() && !S.renameFile(id, inp.value.trim())) {
                showAlertDialog("Rename file", "Use a unique file name with letters, numbers, dots, hyphens, or underscores.");
              }
              renderTree(root);
              renderTabs(root);
              if (S.state.activeTab === id) openFile(root, id);
            };
            inp.addEventListener("blur", commit);
            inp.addEventListener("keydown", function (ev) {
              if (ev.key === "Enter")  commit();
              if (ev.key === "Escape") renderTree(root);
            });
          }
          return;
        }

        var node2 = e.target.closest("[data-file]");
        if (node2) { openFile(root, node2.dataset.file); return; }

        var hit = e.target.closest("[data-open]");
        if (hit) { openFileAt(root, hit.dataset.open, parseInt(hit.dataset.line, 10) || 1); return; }

        var snip = e.target.closest("[data-snip]");
        if (snip && ed) {
          var s    = SNIPPETS[+snip.dataset.snip];
          if (s)   ed.insert(s.code);
          ed.focus();
        }
      });
    }

    /* ── Tabs ── */
    var tabsEl = root.querySelector("#cl-tabs");
    if (tabsEl) {
      tabsEl.addEventListener("click", function (e) {
        var close = e.target.closest("[data-close]");
        if (close) {
          e.stopPropagation();
          S.closeTab(close.dataset.close);
          renderTabs(root);
          if (S.state.activeTab) openFile(root, S.state.activeTab);
          else if (ed) ed.setValue("");
          return;
        }
        var tab = e.target.closest("[data-tab-id]");
        if (tab) openFile(root, tab.dataset.tabId);
      });
    }

    /* ── Problems click-to-jump ── */
    var probEl = root.querySelector("#cl-problems");
    if (probEl) {
      probEl.addEventListener("click", function (e) {
        var row = e.target.closest("[data-file]");
        if (!row) return;
        var fj = S.fileByName(row.dataset.file);
        if (fj) openFileAt(root, fj.id, parseInt(row.dataset.line, 10) || 1);
      });
    }

    /* ── Toolbar ──
       `formatEditor` is a named function rather than an inline click
       handler so the AI action framework can call the SAME formatter the
       Format button uses. One implementation, two callers. */
    function formatEditor(root) {
      if (!ed) return false;
      var f    = S.file(S.state.activeTab);
      var lang = f ? langOf(f.name) : "js";
      var next;

      if (lang === "python") {
        /* Basic Python indentation normalizer */
        var lines = ed.getValue().split("\n");
        var depth = 0;
        next = lines.map(function (ln) {
          var trimmed = ln.trim();
          if (!trimmed) return "";
          if (/^(else|elif|except|finally|except\b)/.test(trimmed)) depth = Math.max(0, depth - 1);
          var result = "    ".repeat(depth) + trimmed;
          if (/:\s*$/.test(trimmed) && !/^(#|"""|\'\'\')/.test(trimmed)) depth++;
          return result;
        }).join("\n");
      } else {
        var dpt = 0;
        next = ed.getValue().split("\n").map(function (ln) {
          var t = ln.trim();
          if (/^[}\])]/.test(t) || /^<\//.test(t)) dpt = Math.max(0, dpt - 1);
          var res = "  ".repeat(dpt) + t;
          if (/[{([]$/.test(t) || /^<[a-zA-Z][^>]*[^/]>$/.test(t)) dpt++;
          return res;
        }).join("\n");
      }

      /* Through the editor's own undoable insert, so formatting is now a
         change the learner can Ctrl+Z out of. The button used to call
         setValue(), which silently wiped the editor's undo history. */
      if (next !== ed.getValue()) {
        replaceEditorValue(next);
        persist();
      }
      if (term) term.ok("Code formatted.");
      return true;
    }

    function doSave() {
      var projectId = S.state.activeProject, name = S.project().name;
      return persist().then(function (saved) {
        if (!term || S.state.activeProject !== projectId || !document.body.contains(root)) return saved;
        var clean = !(S.hasUncommittedSave && S.hasUncommittedSave()) && !(S.project().files || []).some(function (f) { return S.isDirty(f.id); });
        if (saved && clean) term.ok("Saved \"" + name + "\" to browser storage.");
        else if (!saved) term.error("Save failed. Changes remain in memory; retry before reloading.");
        else term.info("Earlier changes saved; newer edits are still unsaved.");
        return saved;
      });
    }

    /* File types the New-file dialog offers. This list is the whole feature:
       the picker, the created file name and the editor language all read
       it, so adding a type here adds it everywhere. */
    var NEWFILE_TYPES = [
      { ext: ".py", lang: "Python" },
      { ext: ".html", lang: "HTML" },
      { ext: ".css", lang: "CSS" },
      { ext: ".js", lang: "JavaScript" }
    ];

    function newFile() {
      showNewFileDialog();
    }

    /* The designed "Create new file" sheet: a bare name field, a custom
       extension picker (page-rendered listbox — a native select popup
       breaks inside element-fullscreen), an optional new-folder row, and
       Cancel/Create actions. Every control dispatches a real workspace
       action: S.validateFilePath for errors, S.addFolder + S.addFile for
       creation, then the same open + tree + terminal calls as before. */
    function showNewFileDialog() {
      var box = document.createElement("div");
      box.className = "cl-newfile";

      var fields = document.createElement("div");
      fields.className = "cl-newfile-fields";

      var nameField = document.createElement("label");
      nameField.className = "cl-newfile-field";
      var nameCaption = document.createElement("span");
      nameCaption.textContent = "File name";
      var nameInput = document.createElement("input");
      nameInput.className = "input";
      nameInput.type = "text";
      nameInput.value = "script";
      nameInput.placeholder = "e.g. main";
      nameInput.setAttribute("aria-label", "File name, without extension");
      nameInput.setAttribute("aria-describedby", "cl-newfile-preview cl-newfile-error");
      nameInput.autocomplete = "off";
      nameInput.spellcheck = false;
      nameField.appendChild(nameCaption);
      nameField.appendChild(nameInput);

      var extField = document.createElement("div");
      extField.className = "cl-newfile-field";
      var extCaption = document.createElement("span");
      extCaption.id = "cl-newfile-extlabel";
      extCaption.textContent = "Extension";
      var extWrap = document.createElement("div");
      extWrap.className = "cl-newfile-ext";
      var extBtn = document.createElement("button");
      extBtn.type = "button";
      extBtn.className = "cl-newfile-extbtn";
      extBtn.setAttribute("aria-haspopup", "listbox");
      extBtn.setAttribute("aria-expanded", "false");
      extBtn.setAttribute("aria-labelledby", "cl-newfile-extlabel cl-newfile-extvalue");
      extBtn.setAttribute("aria-controls", "cl-newfile-extlist");
      var extLabel = document.createElement("span");
      extLabel.id = "cl-newfile-extvalue";
      extLabel.textContent = NEWFILE_TYPES[0].ext;
      extBtn.appendChild(extLabel);
      var extLanguage = document.createElement("small");
      extLanguage.textContent = NEWFILE_TYPES[0].lang;
      extBtn.appendChild(extLanguage);
      extBtn.insertAdjacentHTML("beforeend", ic("chevron-down"));
      var extList = document.createElement("ul");
      extList.id = "cl-newfile-extlist";
      extList.className = "cl-newfile-extlist";
      extList.setAttribute("role", "listbox");
      extList.setAttribute("aria-label", "File extension");
      extList.hidden = true;
      // The browser's top layer escapes the dialog's rounded, scrolling
      // body and remains inside fullscreen. Older engines expand inline.
      var topLayer = typeof extList.showPopover === "function";
      if (topLayer) extList.setAttribute("popover", "manual");
      else extList.classList.add("cl-newfile-extlist-inline");
      var currentExt = NEWFILE_TYPES[0].ext;
      var options = NEWFILE_TYPES.map(function (t, i) {
        var li = document.createElement("li");
        li.className = "cl-newfile-extopt";
        li.setAttribute("role", "option");
        li.id = "cl-newfile-extopt-" + i;
        li.tabIndex = -1;
        li.setAttribute("aria-selected", i === 0 ? "true" : "false");
        var code = document.createElement("span");
        code.textContent = t.ext;
        var lang = document.createElement("small");
        lang.textContent = t.lang;
        li.appendChild(code);
        li.appendChild(lang);
        li.addEventListener("click", function () { chooseExt(i); extBtn.focus(); });
        extList.appendChild(li);
        return li;
      });
      function positionList() {
        if (!topLayer || extList.hidden) return;
        var rect = extBtn.getBoundingClientRect();
        var viewport = window.visualViewport;
        var top = viewport ? viewport.offsetTop : 0;
        var bottom = top + (viewport ? viewport.height : window.innerHeight);
        var left = viewport ? viewport.offsetLeft : 0;
        var viewportWidth = viewport ? viewport.width : window.innerWidth;
        var width = Math.min(Math.max(rect.width, 180), viewportWidth - 24);
        extList.style.width = width + "px";
        extList.style.left = Math.max(left + 12, Math.min(rect.left, left + viewportWidth - width - 12)) + "px";
        var height = Math.min(extList.scrollHeight + 2, 260);
        var below = bottom - rect.bottom - 12;
        var above = rect.top - top - 12;
        var down = below >= height || below >= above;
        var available = Math.max(40, down ? below : above);
        var listHeight = Math.min(height, available);
        extList.style.maxHeight = listHeight + "px";
        extList.style.top = (down ? rect.bottom + 6 : rect.top - listHeight - 6) + "px";
      }
      function openList() {
        extList.hidden = false;
        if (topLayer) extList.showPopover();
        positionList();
        extBtn.setAttribute("aria-expanded", "true");
        window.addEventListener("resize", positionList);
        window.addEventListener("scroll", positionList, true);
        if (window.visualViewport) window.visualViewport.addEventListener("resize", positionList);
        options[NEWFILE_TYPES.findIndex(function (type) { return type.ext === currentExt; })].focus();
      }
      function closeList() {
        if (topLayer && extList.matches(":popover-open")) extList.hidePopover();
        extList.hidden = true;
        extBtn.setAttribute("aria-expanded", "false");
        window.removeEventListener("resize", positionList);
        window.removeEventListener("scroll", positionList, true);
        if (window.visualViewport) window.visualViewport.removeEventListener("resize", positionList);
      }
      function chooseExt(i) {
        currentExt = NEWFILE_TYPES[i].ext;
        extLabel.textContent = currentExt;
        extLanguage.textContent = NEWFILE_TYPES[i].lang;
        options.forEach(function (li, j) { li.setAttribute("aria-selected", j === i ? "true" : "false"); });
        updatePreview();
        closeList();
      }
      extBtn.addEventListener("click", function () {
        if (extList.hidden) openList(); else closeList();
      });
      extBtn.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && !extList.hidden) {
          e.preventDefault(); e.stopPropagation(); closeList(); return;
        }
        if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          openList();
          var sel = options.findIndex(function (li) { return li.getAttribute("aria-selected") === "true"; });
          options[Math.max(0, sel)].focus();
        }
      });
      extList.addEventListener("keydown", function (e) {
        var at = options.indexOf(document.activeElement);
        if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
          e.preventDefault();
          e.stopPropagation();
          var next = e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : e.key === "ArrowDown" ? (at + 1) % options.length : (at - 1 + options.length) % options.length;
          options[next < 0 ? 0 : next].focus();
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          if (at !== -1) chooseExt(at);
          extBtn.focus();
        } else if (e.key === "Escape") {
          /* The dialog-level Escape handler must not fire: this Escape only
             closes the picker, not the dialog (see onDialogKey). */
          e.preventDefault();
          e.stopPropagation();
          closeList();
          extBtn.focus();
        } else if (e.key === "Tab") {
          closeList();
          extBtn.focus();
        }
      });
      extWrap.addEventListener("focusout", function (event) {
        if (!extWrap.contains(event.relatedTarget)) closeList();
      });
      extWrap.appendChild(extBtn);
      extWrap.appendChild(extList);
      extField.appendChild(extCaption);
      extField.appendChild(extWrap);
      fields.appendChild(nameField);
      fields.appendChild(extField);
      box.appendChild(fields);
      var preview = document.createElement("div");
      preview.className = "cl-newfile-preview";
      preview.id = "cl-newfile-preview";
      var previewCaption = document.createElement("span");
      previewCaption.textContent = "Will create";
      var previewPath = document.createElement("code");
      preview.appendChild(previewCaption);
      preview.appendChild(previewPath);
      box.appendChild(preview);

      /* "Create in new folder" reveals a folder field. The folder is
         registered with the real S.addFolder before the file is added,
         because the tree only renders folders the project knows. */
      var folderToggle = document.createElement("button");
      folderToggle.type = "button";
      folderToggle.className = "cl-newfile-folderrow";
      folderToggle.setAttribute("aria-pressed", "false");
      folderToggle.innerHTML = '<span class="cl-newfile-folderplus">' + ic("plus") + "</span>";
      var folderToggleText = document.createElement("span");
      folderToggleText.textContent = "Create in new folder";
      folderToggle.appendChild(folderToggleText);
      var folderWrap = document.createElement("label");
      folderWrap.className = "cl-newfile-field";
      folderWrap.hidden = true;
      var folderCaption = document.createElement("span");
      folderCaption.textContent = "Folder";
      var folderInput = document.createElement("input");
      folderInput.className = "input";
      folderInput.type = "text";
      folderInput.placeholder = "assets";
      folderInput.setAttribute("aria-label", "New folder name");
      folderInput.autocomplete = "off";
      folderInput.spellcheck = false;
      folderWrap.appendChild(folderCaption);
      folderWrap.appendChild(folderInput);
      folderToggle.addEventListener("click", function () {
        var on = folderToggle.getAttribute("aria-pressed") !== "true";
        folderToggle.setAttribute("aria-pressed", on ? "true" : "false");
        folderWrap.hidden = !on;
        updatePreview();
        if (on) folderInput.focus();
      });
      box.appendChild(folderToggle);
      box.appendChild(folderWrap);

      var error = document.createElement("p");
      error.className = "cl-newfile-error";
      error.id = "cl-newfile-error";
      error.setAttribute("role", "alert");
      error.hidden = true;
      box.appendChild(error);
      function fail(message) {
        error.textContent = message;
        error.hidden = false;
      }
      function updatePreview() {
        var resolved = resolveName(nameInput.value);
        var folder = folderToggle && folderToggle.getAttribute("aria-pressed") === "true" ? folderInput.value.trim() : "";
        previewPath.textContent = (folder ? folder.replace(/\/+$/, "") + "/" : "") + (resolved.ok ? resolved.name : "filename" + currentExt);
        previewPath.title = previewPath.textContent;
        error.hidden = true;
      }
      nameInput.addEventListener("input", updatePreview);
      folderInput.addEventListener("input", updatePreview);

      var foot = document.createElement("div");
      foot.className = "cl-newfile-foot";
      var spacer = document.createElement("span");
      spacer.className = "cl-newfile-spacer";
      var cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "ws-btn";
      cancel.textContent = "Cancel";
      cancel.addEventListener("click", closeDialog);
      var create = document.createElement("button");
      create.type = "button";
      create.className = "ws-btn primary";
      create.innerHTML = "<span>Create</span>" + ic("arrow-right");
      create.addEventListener("click", onCreate);
      foot.appendChild(folderToggle);
      foot.appendChild(spacer);
      foot.appendChild(cancel);
      foot.appendChild(create);
      box.appendChild(foot);

      /* The type picker owns the extension, so a typed suffix is never
         doubled: "script" + .py is script.py, and "script.py" stays
         script.py instead of becoming script.py.py. */
      function resolveName(raw) {
        var base = String(raw || "").trim();
        if (!base) return { ok: false, error: "Enter a file name." };
        var suffix = base.match(/\.[A-Za-z0-9]+$/);
        if (suffix && suffix[0].toLowerCase() === currentExt) return { ok: true, name: base };
        if (suffix) return { ok: true, name: base.slice(0, -suffix[0].length) + currentExt };
        return { ok: true, name: base + currentExt };
      }

      function onCreate() {
        var r = resolveName(nameInput.value);
        if (!r.ok) { fail(r.error); return; }
        var folder = folderToggle.getAttribute("aria-pressed") === "true" ? folderInput.value.trim() : "";
        if (folderToggle.getAttribute("aria-pressed") === "true" && !folder) {
          fail("Enter a folder name, or turn “Create in new folder” off.");
          folderInput.focus();
          return;
        }
        var check = S.validateFilePath(r.name, folder);
        if (!check.valid) { fail(check.error); return; }
        if (check.folder && S.project().folders.indexOf(check.folder) === -1) {
          S.addFolder(check.folder);
        }
        var nf = S.addFile(check.name, check.folder, "");
        if (!nf) {
          var again = S.validateFilePath(check.name, check.folder);
          fail(again.valid ? "That file could not be created." : again.error);
          return;
        }
        closeDialog();
        renderTree(root);
        openFile(root, nf.id);
        showWorkspaceView("editor");
        if (term) term.ok("Created " + check.path);
      }

      showDialog("Create new file", box, {
        hero: { icon: "file", subtitle: "Add a new file to your project" },
        onClose: closeList
      });
      updatePreview();
      /* Clicks elsewhere in the dialog dismiss an open picker. */
      if (dialogEl) dialogEl.addEventListener("click", function (e) {
        if (!e.target.closest(".cl-newfile-ext")) closeList();
      });
      nameInput.focus();
      nameInput.select();
      [nameInput, folderInput].forEach(function (inp) {
        inp.addEventListener("keydown", function (e) {
          if (e.key === "Enter") { e.preventDefault(); onCreate(); }
          e.stopPropagation();
        });
      });
    }

    function exportProject() {
      if (!S || typeof S.exportProject !== "function") return;
      var data = S.exportProject();
      var safeName = String(data.project.name || "code-lab-project").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "code-lab-project";
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = safeName + ".nexora-code-lab.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 0);
      if (term) term.ok("Exported " + data.project.name + " to a local project file.");
    }

    function importProjectFile(file) {
      if (!file || !S || typeof S.importProject !== "function") return;
      if (file.size > 2 * 1024 * 1024) {
        showAlertDialog("Import project", "Choose a Code Lab export smaller than 2 MB.");
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () { showAlertDialog("Import project", "The selected file could not be read."); };
      reader.onload = function () {
        var parsed;
        try { parsed = JSON.parse(String(reader.result || "")); }
        catch (e) { showAlertDialog("Import project", "The selected file is not valid JSON."); return; }
        var imported = S.importProject(parsed);
        if (!imported || !imported.ok) {
          showAlertDialog("Import project", imported && imported.error ? imported.error : "The project could not be imported.");
          return;
        }
        if (runLive()) stop(root);
        renderProjects(root);
        renderSide(root, "files");
        renderTabs(root);
        if (imported.project.files[0]) openFile(root, imported.project.files[0].id);
        saveProject(root);
        if (term) term.ok("Imported " + imported.project.name + " as a new local project.");
      };
      reader.readAsText(file);
    }

    function goToLine() {
      if (!ed || typeof ed.gotoLine !== "function") return;
      var current = ed.cursor ? ed.cursor() : { line: 1, col: 1 };
      showPromptDialog("Go to line", current.line + ":" + current.col, function (value) {
        if (value === null) return;
        var match = String(value || "").trim().match(/^(\d+)(?::(\d+))?$/);
        if (!match) {
          showAlertDialog("Go to line", "Enter a line number, optionally followed by a column, for example 24:8.");
          return;
        }
        showWorkspaceView("editor");
        var moved = ed.gotoLine(parseInt(match[1], 10), parseInt(match[2] || "1", 10));
        if (term) term.info("Moved to line " + moved.line + ", column " + moved.col + ".");
      });
    }

    function showSnapshotDialog() {
      var snapshots = S && typeof S.snapshots === "function" ? S.snapshots() : [];
      if (!snapshots.length) {
        showAlertDialog("Restore snapshot", "No restore snapshots exist for this project yet. Create one before a larger change.");
        return;
      }
      var list = document.createElement("div");
      list.className = "rl-dialog-list";
      snapshots.forEach(function (snapshot) {
        var row = document.createElement("div");
        row.className = "rl-dialog-row";
        var label = document.createElement("span");
        label.textContent = snapshot.label + " · " + snapshot.files + " file(s) · " + new Date(snapshot.created).toLocaleString();
        var restore = document.createElement("button");
        restore.type = "button";
        restore.className = "ws-btn";
        restore.textContent = "Restore";
        restore.addEventListener("click", function () {
          showConfirmDialog("Restore snapshot", "Restore '" + snapshot.label + "'? A safety snapshot of the current project will be created first.", function (yes) {
            if (!yes) return;
            S.createSnapshot("Before restore: " + snapshot.label);
            var restored = S.restoreSnapshot(snapshot.id);
            if (!restored) {
              showAlertDialog("Restore snapshot", "This snapshot is no longer available.");
              return;
            }
            if (runLive()) stop(root);
            renderProjects(root);
            renderSide(root, "files");
            renderTabs(root);
            if (S.state.activeTab) openFile(root, S.state.activeTab);
            saveProject(root);
            if (term) term.ok("Restored snapshot: " + snapshot.label + ".");
          });
        });
        row.appendChild(label);
        row.appendChild(restore);
        list.appendChild(row);
      });
      showDialog("Restore snapshot", list);
    }

    var bind = function (id, fn) {
      var el = root.querySelector(id);
      if (el) el.addEventListener("click", fn);
    };

    bind("#cl-run",    function () { if (runLive()) stop(root); else run(root); });
    bind("#cl-stop",   function () { stop(root); });
    bind("#cl-save",   doSave);
    bind("#cl-refresh", function () { if (!pyRunning) runWeb(root); });
    bind("#cl-clear",  function () {
      if (term) term.clear();
      consoleCount = 0;
      var cntEl = root.querySelector("#cl-console-count");
      if (cntEl) cntEl.textContent = "";
    });
    bind("#cl-find", function () {
      showWorkspaceView("editor");
      if (ed && typeof ed.find === "function") ed.find();
    });
    bind("#cl-goto", goToLine);
    bind("#cl-format", function () { showWorkspaceView("editor"); formatEditor(root); });
    bind("#cl-toggle-panel", function () {
      var bot = root.querySelector("#cl-bottom");
      if (bot) bot.classList.toggle("is-collapsed");
    });
    bind("#cl-popout", function () {
      var bot = root.querySelector("#cl-bottom");
      if (bot) bot.classList.toggle("is-collapsed");
    });
    bind("#cl-newfile",      newFile);
    bind("#cl-side-newfile", newFile);
    bind("#cl-export", exportProject);
    bind("#cl-import", function () {
      var picker = root.querySelector("#cl-import-file");
      if (picker) { picker.value = ""; picker.click(); }
    });
    var importPicker = root.querySelector("#cl-import-file");
    if (importPicker) {
      importPicker.addEventListener("change", function () {
        importProjectFile(importPicker.files && importPicker.files[0]);
      });
    }
    bind("#cl-snapshot", function () {
      showPromptDialog("Create restore snapshot", "Before major changes", function (label) {
        if (label === null) return;
        var snapshot = S.createSnapshot(label || "Manual snapshot");
        if (term) term.ok("Created restore snapshot: " + snapshot.label + ".");
      });
    });
    bind("#cl-restore-snapshot", showSnapshotDialog);
    bind("#cl-newfolder", function () {
      showPromptDialog("New folder", "assets", function (name) {
        if (!name || !name.trim()) return;
        if (!S.addFolder(name.trim())) {
          showAlertDialog("New folder", "Use a unique folder path with letters, numbers, dots, hyphens, underscores, and '/' only.");
          return;
        }
        renderSide(root, "files");
        if (term) term.ok("Created folder " + name.trim());
      });
    });
    bind("#cl-new-project", function () {
      showPromptDialog("New project", "project-" + (S.projects().length + 1), function (name) {
        if (!name || !name.trim()) return;
        var created = S.newProject(name.trim());
        if (!created) {
          showAlertDialog("New project", "Use a project name up to 80 characters with letters, numbers, spaces, dots, hyphens, or underscores.");
          return;
        }
        if (runLive()) stop(root);
        renderProjects(root);
        renderSide(root, "files");
        renderTabs(root);
        var pp = S.project();
        if (pp && pp.files && pp.files[0]) openFile(root, pp.files[0].id);
        showWorkspaceView("editor");
        if (term) term.ok("Project created: " + name.trim());
      });
    });

    var projSel = root.querySelector("#cl-project");
    if (projSel) {
      projSel.addEventListener("change", function (e) {
        switchProject(e.target.value);
      });
    }

    /* ================= Custom dialogs =================
       No browser alert/confirm/prompt anywhere: they cannot be styled,
       cannot be centred, and they block the page. These reuse the Robotic
       Lab's own dialog classes (.rl-dialog / .rl-dialog-backdrop) so both
       labs open the same window — and the backdrop is position:fixed, so it
       always lands in the middle of the viewport. */
    var dialogEl = null;

    function closeDialog() {
      if (dialogEl && dialogEl._onClose) dialogEl._onClose();
      if (dialogEl && dialogEl.parentNode) dialogEl.parentNode.removeChild(dialogEl);
      dialogEl = null;
      document.removeEventListener("keydown", onDialogKey, true);
    }

    function onDialogKey(e) {
      if (e.key === "Escape") {
        /* An open extension picker consumes its own Escape (it only closes
           the picker) — the dialog-level handler must stand down, even
           though it runs in the capture phase before the picker's own. */
        if (dialogEl && e.target && e.target.closest &&
            e.target.closest(".cl-newfile-ext") &&
            dialogEl.querySelector(".cl-newfile-extlist:not([hidden])")) return;
        e.stopPropagation(); closeDialog();
      }
    }

    /* `opts` is `true` for the wide product sheets, or an object:
       wide  — widen the box
       cls   — extra class names on the box (the command palette uses this
               for its own, narrower measure)
       hero  — { icon, subtitle } turns the header into the big
               icon + title + subtitle row, and swaps the Close button
               for the square X the design calls for. */
    function showDialog(title, bodyNode, opts) {
      closeDialog();
      var o = (opts && typeof opts === "object") ? opts : { wide: opts === true };
      var wrap = document.createElement("div");
      wrap.className = "rl-dialog-backdrop";
      wrap._onClose = o.onClose;
      var box = document.createElement("div");
      box.className = "rl-dialog" + (o.wide ? " rl-dialog-wide" : "") + (o.cls ? " " + o.cls : "");
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-label", title);

      var head = document.createElement("div");
      head.className = "rl-dialog-head";
      var h = document.createElement("b");
      h.textContent = title;
      var close = document.createElement("button");
      if (o.hero) {
        /* Hero header: icon tile, title, subtitle, then the square X. The
           body sits below it, so the title is not repeated in the body.
           hero.meta (HTML string or node) renders ahead of the X — the
           Quick-open sheet uses it for its "Esc to close" hint. */
        head.className = "rl-dialog-head rl-dialog-head-hero";
        var tile = document.createElement("span");
        tile.className = "rl-about-tile";
        tile.innerHTML = ic(o.hero.icon || "terminal");
        var titles = document.createElement("span");
        titles.className = "rl-about-titles";
        var big = document.createElement("b");
        big.textContent = title;
        titles.appendChild(big);
        if (o.hero.subtitle) {
          var sub = document.createElement("span");
          sub.textContent = o.hero.subtitle;
          titles.appendChild(sub);
        }
        head.appendChild(tile);
        head.appendChild(titles);
        if (o.hero.meta) {
          var meta = document.createElement("span");
          meta.className = "rl-sc-escape";
          if (typeof o.hero.meta === "string") meta.innerHTML = o.hero.meta;
          else meta.appendChild(o.hero.meta);
          head.appendChild(meta);
        }
        close.className = "rl-sc-x";
        close.innerHTML = ic("x");
        close.setAttribute("aria-label", "Close " + title);
      } else {
        close.className = "ws-mini";
        close.textContent = "Close";
      }
      close.type = "button";
      close.addEventListener("click", closeDialog);
      if (!o.hero) head.appendChild(h);
      head.appendChild(close);

      var body = document.createElement("div");
      body.className = "rl-dialog-body";
      body.appendChild(bodyNode);

      box.appendChild(head);
      box.appendChild(body);
      wrap.appendChild(box);
      wrap.addEventListener("click", function (e) { if (e.target === wrap) closeDialog(); });
      /* Mount inside the lab element itself. In fullscreen the lab paints
         as its own z-takeover stacking context, so anything mounted beside
         it (content root, body) is buried underneath and only "appears" on
         exit. Inside the lab the dialog paints above everything in every
         mode. */
      var dialogHost = root.querySelector(".code-lab") || root;
      dialogHost.appendChild(wrap);
      dialogEl = wrap;
      document.addEventListener("keydown", onDialogKey, true);
      close.focus();
    }

    function dialogText(text, cls) {
      var p = document.createElement("p");
      if (cls) p.className = cls;
      p.textContent = text;
      return p;
    }

    function dialogActions(buttons) {
      var row = document.createElement("div");
      row.className = "rl-dialog-actions";
      buttons.forEach(function (b) { row.appendChild(b); });
      return row;
    }

    function dialogButton(label, primary, onClick) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ws-btn" + (primary ? " primary" : "");
      b.textContent = label;
      b.addEventListener("click", onClick);
      return b;
    }

    function showAlertDialog(title, message) {
      var box = document.createElement("div");
      box.appendChild(dialogText(message));
      box.appendChild(dialogActions([dialogButton("OK", true, closeDialog)]));
      showDialog(title, box);
    }

    function showConfirmDialog(title, message, onConfirm) {
      var box = document.createElement("div");
      box.appendChild(dialogText(message));
      box.appendChild(dialogActions([
        dialogButton("No", false, function () { closeDialog(); onConfirm(false); }),
        dialogButton("Yes", true, function () { closeDialog(); onConfirm(true); })
      ]));
      showDialog(title, box);
    }

    function showPromptDialog(title, defaultValue, onConfirm) {
      var box = document.createElement("div");
      var inp = document.createElement("input");
      inp.className = "input";
      inp.type = "text";
      inp.value = defaultValue || "";
      inp.style.width = "100%";
      inp.style.marginBottom = "0.6rem";
      box.appendChild(inp);
      var ok = dialogButton("OK", true, function () { closeDialog(); onConfirm(inp.value); });
      box.appendChild(dialogActions([
        dialogButton("Cancel", false, function () { closeDialog(); onConfirm(null); }),
        ok
      ]));
      showDialog(title, box);
      setTimeout(function () { inp.focus(); inp.select(); }, 50);
      inp.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); ok.click(); }
        e.stopPropagation();
      });
    }

    /* ================= Chat panel =================
       The Ask button opens the Chat TAB — it must never open the floating
       NEXORA AI popup. Code Lab owns an INDEPENDENT embedded chat instance
       (pinned to the ide-ai engine; the model is shared with every surface,
       the thread, composer and send state are this lab's own). */
    var chatHost = root.querySelector("#cl-chat-host");
    var labChat = (window.NXApp && window.NXApp.codeChat) || null;

    /* Same chat across revisits: the lab fragment is rebuilt on every visit,
       so a stored instance is rebound to the fresh pane instead of spawning
       a second chat. */
    function chatAPI() {
      if (labChat && labChat.remountPanel && chatHost && !chatHost.firstElementChild) {
        try { labChat = labChat.remountPanel(chatHost); } catch (e) { labChat = null; }
      }
      if (!labChat && window.NXApp && window.NXApp.plugins.aiDockPanel && chatHost) {
        try {
          labChat = window.NXApp.plugins.aiDockPanel(chatHost, "ide-ai");
        } catch (e) { labChat = null; }
      }
      if (labChat && window.NXApp) {
        try { window.NXApp.codeChat = labChat; } catch (e) {}
      }
      return labChat;
    }

    function hostChat() {
      var ai = chatAPI();
      if (!ai || !ai.open) return false;
      try { ai.open(); } catch (e) { return false; }
      return true;
    }

    /* Leaving Chat hides the pane with its tab; the embedded instance stays
       put — thread, composer text and any in-flight loop persist for return.
       There is nothing to portal back. */
    function releaseChat() {
      try {
        if (document.activeElement && chatHost && chatHost.contains(document.activeElement)) {
          document.activeElement.blur();
        }
      } catch (e) {}
    }

    function setPanelTab(name) {
      showWorkspaceView(name === "chat" || name === "preview" ? "right" : "panel");
      if (name === "chat") {
        if (!hostChat()) {
          /* The dock script can lag a click by a frame. Retry once, then
             give up quietly. */
          setTimeout(hostChat, 300);
        }
      } else {
        releaseChat();
      }
    }

    /* Programmatic tab switch used by the menu bar and the Ask button. The
       real button is clicked in the strip that owns it (right for Preview
       and Chat, bottom for the rest) so Panels.tabs keeps the panes in step. */
    function showWorkspaceView(name) {
      if (window.innerWidth > 900) return;
      root.setAttribute("data-view", name);
      root.querySelectorAll("[data-view-btn]").forEach(function (button) {
        button.classList.toggle("is-active", button.getAttribute("data-view-btn") === name);
      });
    }

    function showPanelTab(name) {
      showWorkspaceView(name === "chat" || name === "preview" ? "right" : "panel");
      var right = name === "preview" || name === "chat";
      if (!right) {
        var bot = root.querySelector("#cl-bottom");
        if (bot) bot.classList.remove("is-collapsed");
      }
      var scope = root.querySelector(right ? "#cl-right" : "#cl-bottom");
      if (scope) {
        var tab = scope.querySelector('[data-tab="' + name + '"]');
        if (tab) { tab.click(); return; }
      }
      setPanelTab(name);
    }

    var askBtn = root.querySelector("#cl-ask");
    if (askBtn) {
      /* `data-ai-inline` tells the global dock handler to skip this button;
         the tab switch below is what opens the chat instead of the overlay. */
      askBtn.addEventListener("click", function () {
        showPanelTab("chat");
        var ai = chatAPI();
        if (ai && ai.showConversation) ai.showConversation();
      });
    }

    /* Autosave dropdown: the state dot + text keep being written by
       markSaved exactly as before — the menu only dispatches clicks to
       the real save controls, nothing is reimplemented. */
    var saveBtn = root.querySelector("#cl-autosave");
    var saveMenu = root.querySelector("#cl-save-menu");
    function closeSaveMenu(restoreFocus) {
      if (saveMenu) saveMenu.hidden = true;
      if (saveBtn) saveBtn.setAttribute("aria-expanded", "false");
      if (restoreFocus && saveBtn) saveBtn.focus();
    }
    if (saveBtn && saveMenu) {
      saveBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        closeMenus();
        var willOpen = saveMenu.hidden;
        saveMenu.hidden = !willOpen;
        saveBtn.setAttribute("aria-expanded", String(willOpen));
        if (willOpen) {
          saveMenu.style.top = window.innerWidth <= 640 ? (saveBtn.getBoundingClientRect().bottom + 6) + "px" : "";
          saveMenu.querySelector('[role="menuitem"]').focus();
        }
      });
      saveBtn.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault(); event.stopPropagation();
        if (saveMenu.hidden) saveBtn.click();
        var items = saveMenu.querySelectorAll('[role="menuitem"]');
        items[event.key === "ArrowUp" ? items.length - 1 : 0].focus();
      });
      saveMenu.addEventListener("keydown", function (event) {
        if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeSaveMenu(true); return; }
        if (event.key === "Tab") { closeSaveMenu(true); return; }
        if (["ArrowDown", "ArrowUp", "Home", "End"].indexOf(event.key) === -1) return;
        event.preventDefault(); event.stopPropagation();
        var items = Array.prototype.slice.call(saveMenu.querySelectorAll('[role="menuitem"]'));
        var index = items.indexOf(document.activeElement);
        items[event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
      });
      saveMenu.addEventListener("click", function (e) {
        var item = e.target.closest("[data-save-target]");
        if (!item) return;
        closeSaveMenu(true);
        var el = root.querySelector(item.getAttribute("data-save-target"));
        if (el && typeof el.click === "function") el.click();
      });
      document.addEventListener("click", function () { closeSaveMenu(); });
    }

    /* ================= menu bar =================
       Commands share the existing controls and explicit actions. Enablement
       is read from live state when a menu opens and again before dispatch. */
    var MENUS = [
      { label: "File", items: [
        { label: "New project…", target: "#cl-new-project" },
        { label: "Open project…", action: "open-project" },
        { sep: true },
        { label: "New file…", target: "#cl-newfile", keys: "Ctrl+N" },
        { label: "New folder…", target: "#cl-newfolder" },
        { label: "Quick open file…", action: "quick-open", keys: "Ctrl+P" },
        { label: "Close file", action: "close-file", keys: "Ctrl+W", enabled: function () { return !!S.state.activeTab; } },
        { sep: true },
        { label: "Save project", target: "#cl-save", keys: "Ctrl+S" },
        { label: "Create restore snapshot…", target: "#cl-snapshot" },
        { label: "Restore snapshot…", target: "#cl-restore-snapshot" },
        { sep: true },
        { label: "Import project copy…", target: "#cl-import" },
        { label: "Export active project…", target: "#cl-export" }
      ] },
      { label: "Edit", items: [
        { label: "Undo", action: "undo", keys: "Ctrl+Z", enabled: function () { return !!(ed && ed.canUndo()); } },
        { label: "Redo", action: "redo", keys: "Ctrl+Shift+Z", enabled: function () { return !!(ed && ed.canRedo()); } },
        { sep: true },
        { label: "Find…", target: "#cl-find", keys: "Ctrl+F" },
        { label: "Replace…", action: "replace", keys: "Ctrl+H" },
        { label: "Go to line…", target: "#cl-goto", keys: "Ctrl+G" },
        { sep: true },
        { label: "Tidy indentation", target: "#cl-format" }
      ] },
      { label: "View", items: [
        { label: "Command palette…", action: "command-palette", keys: "Ctrl+Shift+P" },
        { sep: true },
        { label: "Explorer", action: "rail-files" },
        { label: "Project search", action: "rail-search" },
        { label: "Snippets", action: "rail-snippets" },
        { sep: true },
        { label: "Full screen", target: "#cl-fullscreen" }
      ] },
      { label: "Run", items: [
        { label: "Run active file", action: "run", keys: "Ctrl+Enter", enabled: function () { return !runLive(); } },
        { label: "Stop active program", target: "#cl-stop", enabled: runLive },
        { sep: true },
        { label: "Refresh web preview", action: "refresh-preview", enabled: function () { return !pyRunning; } },
        { label: "Clear console", target: "#cl-clear" }
      ] },
      { label: "Window", items: [
        { label: "Preview", action: "tab-preview" },
        { label: "Chat", action: "tab-chat" },
        { sep: true },
        { label: "Console", action: "tab-console" },
        { label: "Queued Python input", action: "tab-input" },
        { label: "Problems", action: "tab-problems" },
        { sep: true },
        { label: "Show / hide output panel", target: "#cl-toggle-panel" }
      ] },
      { label: "Help", items: [
        { label: "Keyboard shortcuts…", action: "shortcuts" },
        { label: "About Code Lab…", action: "about" }
      ] }
    ];

    /* The real bindings, read off the actual key handler. */
    /* ---------- Keyboard shortcuts ----------
       Every row below is a binding that actually exists in this file's key
       handler or in the code-editor component. The sheet renders THIS array
       and nothing else, so it cannot advertise a shortcut the editor does
       not have — search and the category chips only ever filter this same
       array. */
    var SHORTCUTS = [
      { cat: "general", icon: "play", keys: ["Ctrl", "Enter"], desc: "Run the active file" },
      { cat: "file", icon: "download", keys: ["Ctrl", "S"], desc: "Save the project" },
      { cat: "navigation", icon: "search", keys: ["Ctrl", "F"], desc: "Find in the active file" },
      { cat: "navigation", icon: "refresh", keys: ["Ctrl", "H"], desc: "Find and replace" },
      { cat: "navigation", icon: "route", keys: ["Ctrl", "G"], desc: "Go to line" },
      { cat: "navigation", icon: "file", keys: ["Ctrl", "P"], desc: "Quick open a file" },
      { cat: "navigation", icon: "grid", keys: ["Ctrl", "Shift", "P"], desc: "Open the command palette" },
      { cat: "edit", icon: "message", keys: ["Ctrl", "/"], note: "in the editor", desc: "Comment or uncomment" },
      { cat: "edit", icon: "arrow-right", keys: ["Tab"], alt: ["Shift", "Tab"], note: "in the editor", desc: "Indent or outdent" },
      { cat: "edit", icon: "repeat", keys: ["Ctrl", "Z"], desc: "Undo" },
      { cat: "edit", icon: "redo", keys: ["Ctrl", "Shift", "Z"], alt: ["Ctrl", "Y"], desc: "Redo" },
      { cat: "edit", icon: "rows", keys: ["Alt", "Z"], note: "in the editor", desc: "Toggle word wrap" },
      { cat: "file", icon: "close", keys: ["Ctrl", "W"], desc: "Close the active tab" },
      { cat: "file", icon: "plus", keys: ["Ctrl", "N"], desc: "New file" }
    ];

    var SHORTCUT_CATS = [
      ["", "All"], ["general", "General"], ["navigation", "Navigation"],
      ["edit", "Edit"], ["file", "File"]
    ];

    /* Builds the searchable sheet. `items` is this lab's own SHORTCUTS, so
       the list on screen is the list the handler enforces. */
    function shortcutsSheet(items) {
      var sheet = document.createElement("div");
      sheet.className = "rl-sc rl-sc-print";

      var tools = document.createElement("div");
      tools.className = "rl-sc-tools";

      var search = document.createElement("div");
      search.className = "rl-sc-search";
      search.innerHTML = ic("search");
      var input = document.createElement("input");
      input.type = "search";
      input.placeholder = "Search shortcuts…";
      input.setAttribute("aria-label", "Search shortcuts");
      search.appendChild(input);
      tools.appendChild(search);

      var chips = document.createElement("div");
      chips.className = "rl-sc-chips";
      chips.setAttribute("role", "group");
      chips.setAttribute("aria-label", "Filter shortcuts by category");
      SHORTCUT_CATS.forEach(function (c) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "rl-sc-chip";
        b.textContent = c[1];
        b.dataset.cat = c[0];
        b.setAttribute("aria-pressed", "false");
        chips.appendChild(b);
      });
      tools.appendChild(chips);
      sheet.appendChild(tools);

      var table = document.createElement("div");
      table.className = "rl-sc-table";
      table.innerHTML = '<div class="rl-sc-head"><span>Shortcut</span><span>Description</span></div>';
      sheet.appendChild(table);

      var foot = document.createElement("div");
      foot.className = "rl-sc-foot";
      foot.innerHTML = '<span class="rl-sc-tip">' + ic("lightbulb") +
        '<span>Tip: open this sheet anytime with <kbd class="rl-sc-key">Ctrl</kbd>' +
        '<span class="rl-sc-sep">+</span><kbd class="rl-sc-key">K</kbd>' +
        '<span class="rl-sc-sep">then</span><kbd class="rl-sc-key">Ctrl</kbd>' +
        '<span class="rl-sc-sep">+</span><kbd class="rl-sc-key">S</kbd></span></span>';
      var pdf = document.createElement("button");
      pdf.type = "button";
      pdf.className = "ws-btn";
      pdf.innerHTML = ic("download") + "<span>Download as PDF</span>";
      /* The browser owns PDF generation: print this sheet only. */
      pdf.addEventListener("click", function () {
        document.body.classList.add("is-printing-shortcuts");
        var done = function () {
          document.body.classList.remove("is-printing-shortcuts");
          window.removeEventListener("afterprint", done);
        };
        window.addEventListener("afterprint", done);
        window.print();
        /* Safari and some Firefox builds never fire afterprint. */
        setTimeout(done, 1500);
      });
      foot.appendChild(pdf);
      sheet.appendChild(foot);

      var body = document.createElement("div");
      body.className = "rl-sc-body";
      table.appendChild(body);

      function keyRow(item) {
        var row = document.createElement("div");
        row.className = "rl-sc-row";
        var keys = document.createElement("div");
        keys.className = "rl-sc-keys";
        item.keys.forEach(function (k, i) {
          if (i) {
            var sep = document.createElement("span");
            sep.className = "rl-sc-sep";
            sep.textContent = "+";
            keys.appendChild(sep);
          }
          var kbd = document.createElement("kbd");
          kbd.className = "rl-sc-key";
          kbd.textContent = k;
          keys.appendChild(kbd);
        });
        (item.alt || []).forEach(function (k) {
          var or = document.createElement("span");
          or.className = "rl-sc-sep";
          or.textContent = "/";
          keys.appendChild(or);
          k.split(" ").forEach(function (part, j) {
            if (j) keys.appendChild(Object.assign(document.createElement("span"),
              { className: "rl-sc-sep", textContent: "+" }));
            var kbd = document.createElement("kbd");
            kbd.className = "rl-sc-key";
            kbd.textContent = part;
            keys.appendChild(kbd);
          });
        });
        if (item.note) {
          var note = document.createElement("span");
          note.className = "rl-sc-note";
          note.textContent = "(" + item.note + ")";
          keys.appendChild(note);
        }
        var desc = document.createElement("div");
        desc.className = "rl-sc-desc";
        desc.innerHTML = ic(item.icon || "chevron-right");
        var icon = desc.querySelector(".icon");
        if (icon) icon.setAttribute("data-cat", item.cat);
        var text = document.createElement("span");
        text.textContent = item.desc;
        desc.appendChild(text);
        row.appendChild(keys);
        row.appendChild(desc);
        return row;
      }

      function paint() {
        var q = input.value.trim().toLowerCase();
        var cat = chips.querySelector('[aria-pressed="true"]').dataset.cat;
        body.textContent = "";
        var shown = 0;
        items.forEach(function (item) {
          if (cat && item.cat !== cat) return;
          if (q) {
            /* Search the key tokens and the words of the description, so
               "undo", "ctrl z" and "Z" all find the row. */
            var hay = (item.keys.concat(item.alt || []).join(" ") + " " + item.desc + " " + item.cat).toLowerCase();
            if (hay.indexOf(q) === -1) return;
          }
          body.appendChild(keyRow(item));
          shown++;
        });
        if (!shown) {
          var none = document.createElement("p");
          none.className = "rl-sc-empty";
          none.textContent = q ? "No shortcut matches “" + input.value.trim() + "”." : "No shortcuts in this category.";
          body.appendChild(none);
        }
      }

      input.addEventListener("input", paint);
      chips.addEventListener("click", function (e) {
        var b = e.target.closest(".rl-sc-chip");
        if (!b) return;
        chips.querySelectorAll(".rl-sc-chip").forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        paint();
      });
      chips.querySelector('.rl-sc-chip[data-cat=""]').setAttribute("aria-pressed", "true");
      paint();

      /* Enter in the search box must not close the dialog or run something. */
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") e.preventDefault();
      });
      return sheet;
    }

    /* ---------- About window ----------
       Same sheet the Robotic Lab wears, with this lab's own facts. The
       version follows the account-screen convention (NEXORA_BUILD_VERSION,
       "1.0" fallback); the runtime and storage claims mirror the Python
       worker, the preview sandbox and the state store. */
    /* Who to credit, and where each site lives. One source, so both About
       windows can never drift apart. `what` is "portfolio" for a person and
       "website" for the publisher — the wording must follow the subject, not
       assume everything here is a person. */
    var PORTFOLIO = {
      consica: { url: "https://www.consicalabs.com/", label: "consicalabs.com", who: "Consica Labs Pvt. Ltd", what: "website", icon: "globe" },
      bikram: { url: "https://badhikari.com.np/", label: "badhikari.com.np", who: "Bikram Adhikari" },
      nikit: { url: "https://nikit.is-a.dev/", label: "nikit.is-a.dev", who: "Nikit Hamal" },
      utshav: { url: "https://utsabkafle.com.np/", label: "utsabkafle.com.np", who: "Utshav Kafle" }
    };

    /* An external link is a real anchor, not a click handler. The address stays
       off the card: the whole card is not a link, so a visible URL here would
       make a short control look like it opens something else. The icon is
       the whole target and carries its own name, hover text and focus ring. */
    function aboutLink(person) {
      var site = person.what === "website";
      return '<a class="rl-about-link" href="' + escapeHTML(person.url) + '" target="_blank" rel="noopener noreferrer"' +
        ' aria-label="' + escapeHTML(person.who + (site ? " website" : "’s online portfolio") + " (opens in a new tab)") + '"' +
        ' title="' + escapeHTML(person.who + (site ? " — " : "’s portfolio — ") + person.label) + '">' +
        ic(person.icon || "arrow-up-right") + "</a>";
    }

    /* One row per subject: a link sitting in a row that names two people
       reads as belonging to both, which is never what it is. */
    function aboutTeamBlock() {
      return "" +
        '<div class="rl-about-id"><span class="rl-about-idtile">' + ic("briefcase") +
          '</span><span class="rl-about-who"><b>Consica Labs Pvt. Ltd</b><small>Publisher</small></span>' +
          aboutLink(PORTFOLIO.consica) + "</div>" +
        '<div class="rl-about-id"><span class="rl-about-idtile">' + ic("award") +
          '</span><span class="rl-about-who"><b>Bikram Adhikari</b><small>Lead Developer</small></span>' +
          aboutLink(PORTFOLIO.bikram) + "</div>" +
        '<div class="rl-about-id"><span class="rl-about-idtile">' + ic("flask") +
          '</span><span class="rl-about-who"><b>Gaurav Rajbanshi</b><small>Simulation &amp; Testing</small></span></div>' +
        '<div class="rl-about-id"><span class="rl-about-idtile">' + ic("code") +
          '</span><span class="rl-about-who"><b>Nikit Hamal</b><small>Core Development Team</small></span>' +
          aboutLink(PORTFOLIO.nikit) + "</div>" +
        '<div class="rl-about-id"><span class="rl-about-idtile">' + ic("code") +
          '</span><span class="rl-about-who"><b>Utshav Kafle</b><small>Core Development Team</small></span>' +
          aboutLink(PORTFOLIO.utshav) + "</div>";
    }
    function aboutNode() {
      var version = "1.0";
      try {
        if (window.NEXORA_BUILD_VERSION) version = String(window.NEXORA_BUILD_VERSION);
      } catch (e) {}
      var box = document.createElement("div");
      box.className = "rl-about";
      box.innerHTML =
        '<div class="rl-about-head">' +
          '<span class="rl-about-tile">' + ic("code") + "</span>" +
          '<span class="rl-about-titles">' +
            "<b>NEXORA Code Lab</b>" +
            "<span>Write, run and debug HTML, CSS, JavaScript and Python in the browser.</span>" +
            '<span class="rl-about-badges">' +
              '<span class="rl-about-ver">v' + escapeHTML(version) + "</span>" +
              '<span class="rl-about-beta">' + ic("flask") + "Beta release</span>" +
            "</span>" +
          "</span>" +
        "</div>" +
        '<div class="rl-about-cols">' +
          '<section class="rl-about-sec">' +
            "<h4>" + ic("info") + "What this is</h4>" +
            "<p>An editor that runs what you write. Web files build into a sandboxed preview frame; " +
            "Python runs on CPython compiled to WebAssembly in a dedicated worker, so a long program " +
            "never freezes the editor. Console output, uncaught errors and input() calls are surfaced " +
            "in the output panel.</p>" +
            '<ul class="rl-about-list">' +
              "<li>" + ic("monitor-code") + "<span>HTML, CSS and JavaScript preview in a sandboxed frame</span></li>" +
              "<li>" + ic("terminal") + "<span>CPython on WebAssembly in a worker, with queued input</span></li>" +
              "<li>" + ic("alert-circle") + "<span>Console, runtime errors and lint problems in one panel</span></li>" +
              "<li>" + ic("folder") + "<span>Multi-file projects saved on this device</span></li>" +
              "<li>" + ic("download") + "<span>Export the project as a portable .nexora-code-lab.json file</span></li>" +
            "</ul>" +
            '<div class="rl-about-ai">' + ic("sparkles") +
              "<span>NEXORA AI can read the open project, explain it, or make a change you approve — " +
              "the chat lives in the panel's Chat tab.</span></div>" +
          "</section>" +
          '<section class="rl-about-sec">' +
            "<h4>" + ic("users") + "Who builds it</h4>" +
            aboutTeamBlock() +
            '<p class="rl-about-note">Beta release — features may change before the first stable version.</p>' +
          "</section>" +
        "</div>" +
        '<div class="rl-about-privacy">' + ic("lock") +
          "<span><b>Your projects stay on this device.</b>Files are saved locally (IndexedDB, with " +
          "localStorage as a fallback). The Python runtime is downloaded once from the Pyodide CDN and " +
          "cached for later offline runs. Only the requests you explicitly send to NEXORA AI leave " +
          "this device.</span></div>";
      return box;
    }

    function pickerNode(items, placeholder, onChoose) {
      var box = document.createElement("div");
      var input = document.createElement("input");
      var list = document.createElement("div");
      input.className = "input";
      input.type = "search";
      input.placeholder = placeholder;
      input.setAttribute("aria-label", placeholder);
      input.style.width = "100%";
      input.style.marginBottom = "0.65rem";
      list.className = "rl-dialog-list";
      box.appendChild(input);
      box.appendChild(list);

      function render() {
        var query = input.value.trim().toLowerCase();
        var matches = items.filter(function (item) { return !query || item.label.toLowerCase().indexOf(query) !== -1; });
        list.textContent = "";
        if (!matches.length) {
          list.appendChild(dialogText("No matching results.", "rl-dialog-lead"));
          return;
        }
        matches.forEach(function (item) {
          var button = document.createElement("button");
          button.type = "button";
          button.className = "ws-btn rl-command-item";
          button.textContent = item.label;
          button.addEventListener("click", function () { closeDialog(); onChoose(item); });
          list.appendChild(button);
        });
      }
      input.addEventListener("input", render);
      input.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
          var first = list.querySelector(".rl-command-item");
          if (first) { event.preventDefault(); first.click(); }
        }
      });
      render();
      setTimeout(function () { input.focus(); }, 50);
      return box;
    }

    /* One glyph per command, keyed by the menu item's own label. Both the
       menu and this palette read MENUS, and the keycaps come from each item's
       `keys` field — the same strings the key handler enforces — so the
       palette cannot advertise a command or a binding that does not exist. */
    var PALETTE_ICONS = {
      "New project…": "plus",
      "Open project…": "folder",
      "New file…": "file",
      "New folder…": "folder",
      "Quick open file…": "search",
      "Close file": "close",
      "Save project": "download",
      "Create restore snapshot…": "camera",
      "Restore snapshot…": "rotate-cw",
      "Import project copy…": "download",
      "Export active project…": "share",
      "Undo": "repeat",
      "Redo": "redo",
      "Find…": "search",
      "Replace…": "rows",
      "Go to line…": "route",
      "Tidy indentation": "rows",
      "Command palette…": "grid",
      "Explorer": "panel-left",
      "Project search": "search",
      "Snippets": "code",
      "Full screen": "maximize",
      "Run active file": "play",
      "Stop active program": "close",
      "Refresh web preview": "refresh",
      "Clear console": "trash",
      "Preview": "monitor-code",
      "Chat": "message",
      "Console": "terminal",
      "Queued Python input": "terminal",
      "Problems": "circle-alert",
      "Show / hide output panel": "panel-right",
      "Keyboard shortcuts…": "terminal",
      "About Code Lab…": "info"
    };

    /* The three commands offered above the list, all real menu items. */
    var PALETTE_SUGGESTED = ["New project…", "Open project…", "New file…"];

    /* Every enabled command in the menu, in menu order. */
    function paletteCommands() {
      var out = [];
      MENUS.forEach(function (menu) {
        menu.items.forEach(function (item) {
          if (item.sep || !(item.action || item.target)) return;
          if (!menuItemEnabled(item)) return;
          out.push({
            label: item.label,
            menu: menu.label,
            keys: item.keys ? String(item.keys).split("+") : [],
            item: item,
            icon: PALETTE_ICONS[item.label] || "chevron-right"
          });
        });
      });
      return out;
    }

    /* The designed palette: search field, a short suggested row, the full
       command list with real keycaps, and a footer that opens the real
       shortcuts sheet. Rows are single-line so the whole palette stays
       shorter than the window it floats over. */
    function commandPaletteNode() {
      var all = paletteCommands();
      var box = document.createElement("div");
      box.className = "cl-pal";

      /* Search field. Reuses the Quick-open search row so both sheets read
         as the same control. */
      var search = document.createElement("div");
      search.className = "cl-qo-search";
      search.innerHTML = ic("search");
      var input = document.createElement("input");
      input.type = "text";
      input.placeholder = "Type a command or search…";
      input.setAttribute("aria-label", "Search commands");
      input.setAttribute("role", "combobox");
      input.setAttribute("aria-expanded", "true");
      input.setAttribute("aria-controls", "cl-pal-list");
      input.setAttribute("aria-autocomplete", "list");
      input.autocomplete = "off";
      input.spellcheck = false;
      search.appendChild(input);
      var enter = document.createElement("span");
      enter.className = "cl-qo-keys";
      enter.innerHTML = '<kbd class="rl-sc-key">Enter</kbd>';
      search.appendChild(enter);
      box.appendChild(search);

      var list = document.createElement("div");
      list.className = "cl-pal-list";
      list.id = "cl-pal-list";
      list.setAttribute("role", "listbox");
      list.setAttribute("aria-label", "Commands");

      var sugWrap = document.createElement("div");
      sugWrap.className = "cl-pal-sug";
      box.appendChild(sugWrap);

      var head = document.createElement("div");
      head.className = "cl-pal-head";
      var headTitle = document.createElement("span");
      headTitle.textContent = "All commands";
      var headCount = document.createElement("span");
      headCount.className = "cl-pal-count";
      head.appendChild(headTitle);
      head.appendChild(headCount);
      box.appendChild(head);
      box.appendChild(list);

      var foot = document.createElement("div");
      foot.className = "cl-pal-foot";
      var tip = document.createElement("span");
      tip.className = "cl-pal-tip";
      tip.innerHTML = ic("chevron-right") +
        "<span>Use <kbd class=\"rl-sc-key\">↑</kbd><kbd class=\"rl-sc-key\">↓</kbd> to navigate," +
        "<kbd class=\"rl-sc-key\">Enter</kbd> to select</span>";
      var allKeys = document.createElement("button");
      allKeys.type = "button";
      allKeys.className = "cl-pal-viewall";
      allKeys.innerHTML = "<span>View all shortcuts</span>" + ic("arrow-up-right");
      allKeys.addEventListener("click", function () { dispatchItem({ action: "shortcuts" }); });
      foot.appendChild(tip);
      foot.appendChild(allKeys);
      box.appendChild(foot);

      var rows = [];
      var active = 0;

      function keycaps(keys) {
        var wrap = document.createElement("span");
        wrap.className = "cl-pal-keys";
        keys.forEach(function (k) {
          var kbd = document.createElement("kbd");
          kbd.className = "rl-sc-key";
          kbd.textContent = k;
          wrap.appendChild(kbd);
        });
        return wrap;
      }

      function tile(icon, cls) {
        var span = document.createElement("span");
        span.className = cls || "cl-pal-tile";
        span.innerHTML = ic(icon);
        return span;
      }

      function run(command) {
        closeDialog();
        dispatchItem(command.item);
      }

      function highlight(next) {
        if (!rows.length) { active = -1; input.removeAttribute("aria-activedescendant"); return; }
        active = Math.max(0, Math.min(next, rows.length - 1));
        rows.forEach(function (row, i) {
          var on = i === active;
          row.classList.toggle("is-active", on);
          row.setAttribute("aria-selected", on ? "true" : "false");
        });
        input.setAttribute("aria-activedescendant", rows[active].id);
        rows[active].scrollIntoView({ block: "nearest" });
      }

      function render() {
        var query = input.value.trim().toLowerCase();
        var matches = all.filter(function (c) {
          if (!query) return true;
          return (c.label + " " + c.menu + " " + c.keys.join(" ")).toLowerCase().indexOf(query) !== -1;
        });
        rows = [];
        list.textContent = "";
        headCount.textContent = matches.length + (matches.length === 1 ? " command" : " commands");

        /* Suggested cards only make sense before the user narrows the list. */
        sugWrap.textContent = "";
        if (!query) {
          var suggested = PALETTE_SUGGESTED.map(function (label) {
            return all.filter(function (c) { return c.label === label; })[0];
          }).filter(Boolean);
          if (suggested.length) {
            sugWrap.appendChild(sectionLabel("Suggested"));
            var grid = document.createElement("div");
            grid.className = "cl-pal-cards";
            suggested.forEach(function (command) {
              var card = document.createElement("button");
              card.type = "button";
              card.className = "cl-pal-card";
              card.appendChild(tile(command.icon));
              var name = document.createElement("span");
              name.className = "cl-pal-cardname";
              name.textContent = command.label.replace(/…$/, "");
              card.appendChild(name);
              /* Only a binding the key handler really enforces is shown. */
              if (command.keys.length) card.appendChild(keycaps(command.keys));
              card.addEventListener("click", function () { run(command); });
              grid.appendChild(card);
            });
            sugWrap.appendChild(grid);
          }
        }

        if (!matches.length) {
          var empty = document.createElement("p");
          empty.className = "cl-qo-empty";
          empty.textContent = "No matching commands.";
          list.appendChild(empty);
          highlight(-1);
          return;
        }
        matches.forEach(function (command, i) {
          var row = document.createElement("button");
          row.type = "button";
          row.className = "cl-pal-row";
          row.id = "cl-pal-row-" + i;
          row.setAttribute("role", "option");
          row.setAttribute("aria-selected", "false");
          row.appendChild(tile(command.icon));
          var names = document.createElement("span");
          names.className = "cl-pal-names";
          var name = document.createElement("b");
          name.textContent = command.label;
          /* The owning menu reads as context next to the command, so the
             right-hand edge stays free for the keycaps. */
          var menu = document.createElement("span");
          menu.className = "cl-pal-menu";
          menu.textContent = command.menu;
          names.appendChild(name);
          names.appendChild(menu);
          row.appendChild(names);
          if (command.keys.length) row.appendChild(keycaps(command.keys));
          row.addEventListener("click", function () { run(command); });
          row.addEventListener("mousemove", function () { highlight(i); });
          list.appendChild(row);
          rows.push(row);
        });
        highlight(query ? 0 : active);
      }

      input.addEventListener("input", function () { active = 0; render(); });
      input.addEventListener("keydown", function (event) {
        var key = event.key;
        if (key === "ArrowDown") { event.preventDefault(); highlight(active + 1); return; }
        if (key === "ArrowUp") { event.preventDefault(); highlight(active - 1); return; }
        if (key === "Home") { event.preventDefault(); highlight(0); return; }
        if (key === "End") { event.preventDefault(); highlight(rows.length - 1); return; }
        if (key === "Enter") {
          event.preventDefault();
          if (rows[active]) rows[active].click();
        }
      });

      render();
      setTimeout(function () { input.focus(); }, 50);
      return box;
    }

    function sectionLabel(text) {
      var span = document.createElement("div");
      span.className = "cl-pal-label";
      span.textContent = text;
      return span;
    }

    /* "Xm ago" labels for Quick open. Computed from the real lastOpened
       stamp the state touches on every open — never typed in. Files that
       predate the stamp (or were never opened) sort last and read "—". */
    function relTime(ts) {
      if (typeof ts !== "number" || !(ts > 0)) return "—";
      var d = Date.now() - ts;
      if (d < 0) d = 0;
      var m = Math.floor(d / 60000);
      if (m < 1) return "Just now";
      if (m < 60) return m + "m ago";
      var h = Math.floor(m / 60);
      if (h < 24) return h + "h ago";
      return Math.floor(h / 24) + "d ago";
    }

    /* The designed Quick-open sheet: search box, recency-ordered file
       cards with real type icons, project-relative paths and real open
       times, keyboard navigation, and a footer tip. The "View all files"
       action closes the sheet and reveals the full Explorer tree — the
       one navigation that always has somewhere to go. */
    function quickOpenNode() {
      var p = S.project();
      var box = document.createElement("div");
      box.className = "cl-qo";

      var search = document.createElement("div");
      search.className = "cl-qo-search";
      search.innerHTML = ic("search");
      var input = document.createElement("input");
      input.type = "search";
      input.placeholder = "Type a file name…";
      input.setAttribute("aria-label", "Type a file name");
      input.setAttribute("role", "combobox");
      input.setAttribute("aria-expanded", "true");
      input.setAttribute("aria-autocomplete", "list");
      input.autocomplete = "off";
      input.spellcheck = false;
      search.appendChild(input);
      var keys = document.createElement("span");
      keys.className = "cl-qo-keys";
      keys.innerHTML = '<kbd class="rl-sc-key">Ctrl</kbd><kbd class="rl-sc-key">P</kbd>';
      search.appendChild(keys);
      box.appendChild(search);

      var section = document.createElement("p");
      section.className = "cl-qo-section";
      box.appendChild(section);

      var list = document.createElement("div");
      list.className = "cl-qo-list";
      list.setAttribute("role", "listbox");
      list.setAttribute("aria-label", "Project files");
      box.appendChild(list);

      var foot = document.createElement("div");
      foot.className = "cl-qo-foot";
      foot.innerHTML = '<span class="rl-sc-tip">' + ic("sparkles") +
        '<span>Tip: Use <kbd class="rl-sc-key">↑</kbd> <kbd class="rl-sc-key">↓</kbd> to navigate, ' +
        '<kbd class="rl-sc-key">Enter</kbd> to open</span></span>';
      var viewAll = document.createElement("button");
      viewAll.type = "button";
      viewAll.className = "cl-qo-viewall";
      viewAll.innerHTML = "<span>View all files</span>" + ic("arrow-up-right");
      viewAll.addEventListener("click", function () { closeDialog(); showRail("files"); });
      foot.appendChild(viewAll);
      box.appendChild(foot);

      var rows = [];
      var active = -1;

      function ordered() {
        return (p.files || []).slice().sort(function (a, b) {
          return (b.lastOpened || 0) - (a.lastOpened || 0);
        });
      }

      function choose(f) {
        closeDialog();
        openFile(root, f.id);
        showWorkspaceView("editor");
      }

      function setActive(i) {
        active = i;
        rows.forEach(function (row, j) {
          row.classList.toggle("is-active", j === i);
          row.setAttribute("aria-selected", j === i ? "true" : "false");
        });
        if (rows[i]) {
          input.setAttribute("aria-activedescendant", rows[i].id);
          rows[i].scrollIntoView({ block: "nearest" });
        } else {
          input.removeAttribute("aria-activedescendant");
        }
      }

      function paint() {
        var q = input.value.trim().toLowerCase();
        var matches = ordered().filter(function (f) {
          if (!q) return true;
          var hay = (f.name + " " + (f.folder || "")).toLowerCase();
          return hay.indexOf(q) !== -1;
        });
        section.textContent = q ? matches.length + (matches.length === 1 ? " result" : " results") : "Recent files";
        list.textContent = "";
        rows = [];
        if (!matches.length) {
          var none = document.createElement("p");
          none.className = "cl-qo-empty";
          none.textContent = "No files match “" + input.value.trim() + "”.";
          list.appendChild(none);
          active = -1;
          input.removeAttribute("aria-activedescendant");
          return;
        }
        matches.forEach(function (f, i) {
          var row = document.createElement("button");
          row.type = "button";
          row.className = "cl-qo-row";
          row.id = "cl-qo-row-" + i;
          row.setAttribute("role", "option");
          row.setAttribute("aria-selected", "false");
          row._file = f;
          var icon = document.createElement("span");
          icon.className = "cl-qo-fileicon";
          icon.innerHTML = iconTag(iconOf(f.name), 26);
          var names = document.createElement("span");
          names.className = "cl-qo-names";
          var title = document.createElement("b");
          title.textContent = f.name;
          var where = document.createElement("small");
          /* Project-relative location: the lab lives in the browser, so a
             device path like /home/user/… would be invented. The folder —
             or the project name at root — is the honest address. */
          where.textContent = f.folder ? f.folder + "/" + f.name : p.name;
          names.appendChild(title);
          names.appendChild(where);
          var when = document.createElement("span");
          when.className = "cl-qo-when";
          when.innerHTML = ic("clock");
          var stamp = document.createElement("span");
          stamp.textContent = relTime(f.lastOpened);
          when.appendChild(stamp);
          var go = document.createElement("span");
          go.className = "cl-qo-go";
          go.innerHTML = ic("chevron-right");
          row.appendChild(icon);
          row.appendChild(names);
          row.appendChild(when);
          row.appendChild(go);
          row.addEventListener("click", function () { choose(f); });
          list.appendChild(row);
          rows.push(row);
        });
        setActive(0);
      }

      input.addEventListener("input", paint);
      input.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          if (!rows.length) return;
          e.preventDefault();
          e.stopPropagation();
          var next = e.key === "ArrowDown" ? active + 1 : active - 1;
          setActive((next + rows.length) % rows.length);
        } else if (e.key === "Enter") {
          var current = rows[Math.max(0, active)];
          if (current && current._file) {
            e.preventDefault();
            e.stopPropagation();
            choose(current._file);
          }
        }
      });
      paint();
      setTimeout(function () { input.focus(); }, 50);
      return box;
    }

    function showQuickOpen() {
      showDialog("Quick open", quickOpenNode(), {
        wide: true,
        hero: {
          icon: "zap",
          subtitle: "Search and open files in your project",
          meta: '<kbd class="rl-sc-key">Esc</kbd><span>to close</span>'
        }
      });
    }

    function showCommandPalette() {
      showDialog("Command palette", commandPaletteNode(), {
        cls: "cl-dialog-palette",
        hero: {
          icon: "grid",
          subtitle: "Quick actions to boost your workflow",
          meta: '<kbd class="rl-sc-key">Esc</kbd><span>to close</span>'
        }
      });
    }

    function closeActiveFile() {
      if (!S.state.activeTab) return;
      S.closeTab(S.state.activeTab);
      renderTabs(root);
      if (S.state.activeTab) openFile(root, S.state.activeTab);
      else if (ed) ed.setValue("");
    }

    function switchProject(id) {
      if (!S.projects().some(function (project) { return project.id === id; })) return;
      if (S.state.activeProject === id) return;
      if (runLive()) stop(root);
      S.openProject(id);
      renderProjects(root);
      railView = "files";
      renderSide(root, railView);
      renderTabs(root);
      if (S.state.activeTab) openFile(root, S.state.activeTab);
      showWorkspaceView("editor");
    }

    function showProjects() {
      var projects = S.projects().map(function (project) {
        return { id: project.id, label: project.name + (project.id === S.state.activeProject ? " (current)" : "") };
      });
      showDialog("Open project", pickerNode(projects, "Find a saved project", function (item) { switchProject(item.id); }));
    }

    function showRail(name) {
      showWorkspaceView("side");
      var rail = root.querySelector('[data-rail="' + name + '"]');
      if (rail) rail.click();
    }

    function openAction(action) {
      if (action === "open-project") { showProjects(); return; }
      if (action === "close-file") { closeActiveFile(); return; }
      if (action === "replace") { showWorkspaceView("editor"); if (ed && ed.replace) ed.replace(); return; }
      if (action === "run") { if (!runLive()) run(root); return; }
      if (action === "refresh-preview") { if (!pyRunning) runWeb(root); return; }
      if (action === "rail-files") { showRail("files"); return; }
      if (action === "rail-search") { showRail("search"); return; }
      if (action === "rail-snippets") { showRail("snippets"); return; }
      if (action === "command-palette") { showCommandPalette(); return; }
      if (action === "quick-open") { showQuickOpen(); return; }
      if (action === "tab-preview") { showPanelTab("preview"); return; }
      if (action === "tab-console") { showPanelTab("console"); return; }
      if (action === "tab-input") { showPanelTab("input"); return; }
      if (action === "tab-problems") { showPanelTab("problems"); return; }
      if (action === "tab-chat") { showPanelTab("chat"); return; }
      if (action === "undo") { showWorkspaceView("editor"); if (ed && ed.undo) { ed.undo(); ed.focus(); } return; }
      if (action === "redo") { showWorkspaceView("editor"); if (ed && ed.redo) { ed.redo(); ed.focus(); } return; }
      if (action === "shortcuts") {
        showDialog("Keyboard shortcuts", shortcutsSheet(SHORTCUTS), {
          wide: true,
          hero: { icon: "terminal", subtitle: "Speed up your workflow with these handy shortcuts." }
        });
        return;
      }
      if (action === "about") { showDialog("About Code Lab", aboutNode(), true); return; }
    }

    function menuItemEnabled(item) {
      if (item.enabled && !item.enabled()) return false;
      if (item.target) {
        var control = root.querySelector(item.target);
        return !!control && !control.disabled;
      }
      return true;
    }

    function dispatchItem(item) {
      if (!menuItemEnabled(item)) return;
      if (item.action) { openAction(item.action); return; }
      if (!item.target) return;
      var el = root.querySelector(item.target);
      if (!el) return;
      if (typeof el.click === "function") el.click();
    }

    var menubar = root.querySelector("#cl-menubar");
    var openMenu = null;

    function closeMenus(restoreFocus) {
      if (!openMenu) return;
      openMenu.panel.hidden = true;
      openMenu.btn.classList.remove("is-open");
      openMenu.btn.setAttribute("aria-expanded", "false");
      var trigger = openMenu.btn;
      openMenu = null;
      if (restoreFocus) trigger.focus();
    }

    function syncToggles(panel) {
      panel.querySelectorAll(".rl-menu-item").forEach(function (button) {
        button.disabled = !menuItemEnabled(button._menuCommand);
      });
      panel.querySelectorAll("[data-toggle-for]").forEach(function (item) {
        var el = root.querySelector(item.getAttribute("data-toggle-for"));
        var on = !!(el && el.classList.contains("is-on"));
        item.classList.toggle("is-on", on);
        item.setAttribute("aria-checked", String(on));
      });
    }

    function focusMenuItem(panel, last) {
      var items = panel.querySelectorAll(".rl-menu-item:not(:disabled)");
      if (items.length) items[last ? items.length - 1 : 0].focus();
    }

    if (menubar) {
      menubar.setAttribute("role", "menubar");
      MENUS.forEach(function (menu, menuIndex) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "rl-menu-btn";
        btn.textContent = menu.label;
        btn.id = "cl-menu-trigger-" + menuIndex;
        btn.setAttribute("role", "menuitem");
        btn.setAttribute("aria-haspopup", "menu");
        btn.setAttribute("aria-controls", "cl-menu-panel-" + menuIndex);
        btn.setAttribute("aria-expanded", "false");

        var panel = document.createElement("div");
        panel.className = "rl-menu-panel";
        panel.id = "cl-menu-panel-" + menuIndex;
        panel.setAttribute("role", "menu");
        panel.setAttribute("aria-labelledby", btn.id);
        panel.hidden = true;

        menu.items.forEach(function (item) {
          if (item.sep) {
            var sep = document.createElement("div");
            sep.className = "rl-menu-sep";
            sep.setAttribute("role", "separator");
            panel.appendChild(sep);
            return;
          }
          var b = document.createElement("button");
          b.type = "button";
          b.className = "rl-menu-item";
          b.setAttribute("role", item.toggle || item.setting ? "menuitemcheckbox" : "menuitem");
          b.tabIndex = -1;
          b._menuCommand = item;
          var lab = document.createElement("span");
          lab.textContent = item.label;
          b.appendChild(lab);
          if (item.keys) {
            var k = document.createElement("kbd");
            k.textContent = item.keys;
            b.appendChild(k);
          }
          if (item.toggle) b.setAttribute("data-toggle-for", item.toggle);
          b.addEventListener("click", function () {
            closeMenus(true);
            dispatchItem(item);
          });
          panel.appendChild(b);
        });

        btn.addEventListener("click", function (e) {
          e.stopPropagation();
          closeSaveMenu();
          var wasOpen = openMenu && openMenu.btn === btn;
          closeMenus();
          if (wasOpen) return;
          panel.hidden = false;
          /* Near the right edge the panel would spill off-screen: anchor
             it to the button's right edge instead. Reset on every open so
             a resized window never keeps a stale side. */
          panel.style.left = "";
          panel.style.right = "";
          panel.style.top = window.innerWidth <= 640 ? (btn.getBoundingClientRect().bottom + 6) + "px" : "";
          if (window.innerWidth > 640 && panel.getBoundingClientRect().right > window.innerWidth - 8) {
            panel.style.left = "auto";
            panel.style.right = "0";
          }
          btn.classList.add("is-open");
          btn.setAttribute("aria-expanded", "true");
          panel.style.maxHeight = Math.max(80, window.innerHeight - panel.getBoundingClientRect().top - 8) + "px";
          syncToggles(panel);
          openMenu = { btn: btn, panel: panel };
          focusMenuItem(panel);
        });

        btn.addEventListener("keydown", function (event) {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault(); event.stopPropagation();
            if (panel.hidden) btn.click();
            focusMenuItem(panel, event.key === "ArrowUp");
          } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault(); event.stopPropagation();
            var buttons = menubar.querySelectorAll(".rl-menu-btn");
            var next = buttons[(menuIndex + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length];
            closeMenus(); next.focus();
          }
        });
        panel.addEventListener("keydown", function (event) {
          if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeMenus(true); return; }
          if (event.key === "Tab") { closeMenus(true); return; }
          if (["ArrowDown", "ArrowUp", "Home", "End", "ArrowLeft", "ArrowRight"].indexOf(event.key) === -1) return;
          event.preventDefault(); event.stopPropagation();
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            var buttons = menubar.querySelectorAll(".rl-menu-btn");
            buttons[(menuIndex + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length].click();
            return;
          }
          var items = Array.prototype.slice.call(panel.querySelectorAll(".rl-menu-item:not(:disabled)"));
          if (!items.length) return;
          var index = items.indexOf(document.activeElement);
          var next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
          items[next].focus();
        });

        /* Hovering another top-level menu while one is open switches to it,
           which is what a real menu bar does. */
        btn.addEventListener("mouseenter", function () {
          if (openMenu && openMenu.btn !== btn) btn.click();
        });

        var holder = document.createElement("div");
        holder.className = "rl-menu";
        holder.appendChild(btn);
        holder.appendChild(panel);
        menubar.appendChild(holder);
      });

      function dismissMenus(event) {
        if (!menubar.contains(event.target)) closeMenus();
      }
      function resizeMenus() { closeMenus(); }
      document.addEventListener("click", dismissMenus);
      window.addEventListener("resize", resizeMenus);
      document.addEventListener("nx:navigate", function cleanupMenus() {
        if (document.body.contains(root)) return;
        closeMenus();
        document.removeEventListener("click", dismissMenus);
        window.removeEventListener("resize", resizeMenus);
        document.removeEventListener("nx:navigate", cleanupMenus);
      });
    }

    /* ── Mobile view switch ── */
    root.querySelectorAll("[data-view-btn]").forEach(function (b) {
      b.addEventListener("click", function () {
        showWorkspaceView(b.dataset.viewBtn);
      });
    });

    /* ── Global keyboard shortcuts ──
       The editor's textarea already handles Ctrl+Z/Y (undo/redo), Tab,
       Enter, Ctrl+/ (comment), Alt+Z (wrap) and bracket matching, and it
       is wired to onSave / onRun.  This layer adds only the actions that
       need to reach outside the textarea.

       The guard below is deliberately `e.target === ed.textarea` rather
       than "focus is somewhere inside the editor": the editor's own
       keydown listener sits on the textarea, so it runs only when the
       textarea is the event target.  Any looser test would let both
       handlers fire for one keystroke — which is how Ctrl+S came to save
       twice and Ctrl+Enter to run twice. */
    /* Two-key chord (Ctrl+K then Ctrl+S) opens the shortcuts sheet. The tip in
       that sheet is only shown because this exists — without it the tip
       would be advertising a shortcut the editor does not have. */
    var chordArmed = "";
    var chordTimer = 0;

    document.addEventListener("keydown", function keys(e) {
      if (!document.body.contains(root)) {
        document.removeEventListener("keydown", keys);
        return;
      }
      var focused = document.activeElement;
      var inRoot  = root.contains(focused);
      var inEditorTextarea = !!(ed && ed.textarea && e.target === ed.textarea);
      var mod     = e.ctrlKey || e.metaKey;
      if (!mod || e.defaultPrevented || !inRoot) return;
      if (focused && focused.closest && focused.closest(".rl-dialog-backdrop, .ai-chat-root")) return;
      if (!inEditorTextarea && focused && /^(INPUT|TEXTAREA|SELECT)$/.test(focused.tagName)) return;

      var key = e.key.toLowerCase();

      /* Ctrl+K arms the chord; Ctrl+S then opens the sheet instead of
         saving. Ctrl+S on its own still saves. */
      if (key === "k" && !e.shiftKey) {
        e.preventDefault();
        chordArmed = "k";
        clearTimeout(chordTimer);
        chordTimer = setTimeout(function () { chordArmed = ""; }, 2000);
        return;
      }
      if (key === "s" && chordArmed === "k") {
        chordArmed = "";
        clearTimeout(chordTimer);
        e.preventDefault();
        showDialog("Keyboard shortcuts", shortcutsSheet(SHORTCUTS), {
          wide: true,
          hero: { icon: "terminal", subtitle: "Speed up your workflow with these handy shortcuts." }
        });
        return;
      }

      /* Close tab */
      if (key === "w" && S.state.activeTab) {
        e.preventDefault();
        closeActiveFile();
        return;
      }

      /* New file (only when focus is inside the IDE) */
      if (key === "n" && inRoot) {
        e.preventDefault();
        newFile();
        return;
      }

      if (key === "p" && inRoot) {
        e.preventDefault();
        if (e.shiftKey) showCommandPalette();
        else showQuickOpen();
        return;
      }

      /* Save / Run — stand down when the editor already handled them */
      if (key === "s" && !inEditorTextarea) {
        e.preventDefault();
        doSave();
        return;
      }
      if (key === "enter" && !inEditorTextarea) {
        e.preventDefault();
        run(root);
        return;
      }

      /* Find / Replace — find() and replace() only ever open the bar, so
         calling them here after the editor has already opened it is safe. */
      if (key === "f" && ed && typeof ed.find === "function") {
        e.preventDefault();
        ed.find();
        return;
      }
      if (key === "h" && ed && typeof ed.replace === "function") {
        e.preventDefault();
        ed.replace();
        return;
      }
      if (key === "g" && inRoot) {
        e.preventDefault();
        goToLine();
        return;
      }
    });

    /* ── Auto-run first file on load ──
       Python is skipped: booting Pyodide (a ~32 MB runtime) because a tab
       was restored is a cost the learner did not ask for, and the console
       would be empty until they press Run anyway. */
    var firstFile = S.file(S.state.activeTab);
    if (firstFile && langOf(firstFile.name) !== "python") {
      run(root);
    }
    showWorkspaceView("editor");
  };

})();
