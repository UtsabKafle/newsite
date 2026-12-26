/* ============================================================
   NEXORA · State / Code Lab
   Owns projects, files, tabs and editor state.
   Persisted with IndexedDB (localStorage fallback) so the lab works fully offline.
   (Isolated from app state and robotic-lab state.)
   ============================================================ */

(function () {
  "use strict";

  var KEY = "nexora-codelab-v1";

  var STARTER = {
    "index.html":
      "<!DOCTYPE html>\n<html>\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>My Page</title>\n  <link rel=\"stylesheet\" href=\"style.css\">\n</head>\n<body>\n  <h1 id=\"title\">Hello, NEXORA</h1>\n  <p>Edit the files, then press Run.</p>\n  <button id=\"go\">Count up</button>\n  <p class=\"out\">Clicks: <span id=\"n\">0</span></p>\n\n  <script src=\"script.js\"><\/script>\n</body>\n</html>\n",
    "style.css":
      ":root {\n  --bg: #ffffff;\n  --text: #0f172a;\n  --accent: #2563eb;\n}\n\n@media (prefers-color-scheme: dark) {\n  :root {\n    --bg: #09090b;\n    --text: #f8fafc;\n    --accent: #38bdf8;\n  }\n}\n\nbody {\n  font-family: system-ui, -apple-system, sans-serif;\n  background: var(--bg);\n  color: var(--text);\n  display: grid;\n  place-content: center;\n  min-height: 100vh;\n  gap: 12px;\n  text-align: center;\n  margin: 0;\n}\n\nh1 {\n  color: var(--accent);\n  margin: 0;\n}\n\nbutton {\n  padding: 10px 20px;\n  border: 0;\n  border-radius: 10px;\n  background: #16a34a;\n  color: #fff;\n  font-size: 15px;\n  font-weight: 500;\n  cursor: pointer;\n  transition: opacity 0.15s;\n}\n\nbutton:hover {\n  opacity: 0.9;\n}\n",
    "script.js":
      "// Runs in a sandboxed preview frame.\n// console.log output appears in the Console tab.\n\nlet n = 0;\nconst out = document.getElementById('n');\n\ndocument.getElementById('go').addEventListener('click', () => {\n  n += 1;\n  out.textContent = n;\n  console.log('clicked', n);\n});\n\nconsole.log('Script loaded ✓');\n"
  };

  function uid(p) {
    return p + "-" + Math.random().toString(36).slice(2, 9);
  }

  var NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
  var PROJECT_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,79}$/;
  var MAX_IMPORT_FILES = 200;
  var MAX_IMPORT_BYTES = 2 * 1024 * 1024;
  var MAX_SNAPSHOTS_PER_PROJECT = 8;

  function validFolder(folder) {
    if (!folder) return true;
    return String(folder).split("/").every(function (segment) {
      return NAME_RE.test(segment) && segment !== "." && segment !== "..";
    });
  }

  function filePathCheck(name, folder, exceptId, ignoreExisting) {
    var cleanName = String(name || "").trim();
    var cleanFolder = String(folder || "").trim();
    if (!NAME_RE.test(cleanName) || cleanName === "." || cleanName === "..") {
      return { valid: false, error: "Use a file name with letters, numbers, dots, hyphens, or underscores." };
    }
    if (!validFolder(cleanFolder)) {
      return { valid: false, error: "Use folder names separated by '/', without empty, '.' or '..' segments." };
    }
    var candidate = cleanFolder ? cleanFolder + "/" + cleanName : cleanName;
    var duplicate = !ignoreExisting && project().files.some(function (entry) {
      if (entry.id === exceptId) return false;
      return (entry.folder ? entry.folder + "/" + entry.name : entry.name) === candidate;
    });
    if (duplicate) return { valid: false, error: "A file named '" + candidate + "' already exists." };
    return { valid: true, name: cleanName, folder: cleanFolder, path: candidate };
  }

  function projectNameCheck(name) {
    var cleanName = String(name || "").trim();
    if (!PROJECT_NAME_RE.test(cleanName)) {
      return { valid: false, error: "Use a project name up to 80 characters with letters, numbers, spaces, dots, hyphens, or underscores." };
    }
    return { valid: true, name: cleanName };
  }

  function projectCopy(source, projectId) {
    return {
      id: projectId || source.id || uid("p"),
      name: String(source.name || "untitled"),
      folders: (source.folders || []).map(String),
      files: (source.files || []).map(function (entry) {
        return {
          id: String(entry.id || uid("f")),
          name: String(entry.name || "untitled.txt"),
          folder: String(entry.folder || ""),
          content: String(entry.content || ""),
          lastOpened: typeof entry.lastOpened === "number" ? entry.lastOpened : 0
        };
      }),
      created: source.created || Date.now()
    };
  }

  function importedProject(raw) {
    if (!raw || raw.format !== "nexora-code-lab-project" || raw.version !== 1 || !raw.project) {
      return { ok: false, error: "Choose a NEXORA Code Lab project export (version 1)." };
    }
    var source = raw.project;
    var name = projectNameCheck(source.name);
    if (!name.valid) return { ok: false, error: name.error };
    if (!Array.isArray(source.files) || !source.files.length || source.files.length > MAX_IMPORT_FILES) {
      return { ok: false, error: "A project export must contain between 1 and " + MAX_IMPORT_FILES + " files." };
    }
    if (source.folders != null && !Array.isArray(source.folders)) {
      return { ok: false, error: "Project folders must be a list." };
    }

    var folders = [];
    for (var folderIndex = 0; folderIndex < (source.folders || []).length; folderIndex++) {
      var cleanFolder = String(source.folders[folderIndex] || "").trim();
      if (!cleanFolder || !validFolder(cleanFolder)) return { ok: false, error: "Every imported folder must use safe path segments." };
      if (folders.indexOf(cleanFolder) === -1) folders.push(cleanFolder);
    }

    var files = [], paths = {}, bytes = 0;
    for (var i = 0; i < source.files.length; i++) {
      var sourceFile = source.files[i];
      if (!sourceFile || typeof sourceFile.name !== "string" || (sourceFile.content != null && typeof sourceFile.content !== "string")) {
        return { ok: false, error: "Every imported file needs a text name and text content." };
      }
      var check = filePathCheck(sourceFile.name, sourceFile.folder || "", null, true);
      if (!check.valid) return { ok: false, error: "Invalid imported file: " + check.error };
      if (paths[check.path]) return { ok: false, error: "The import contains duplicate file '" + check.path + "'." };
      paths[check.path] = true;
      bytes += String(sourceFile.content || "").length;
      if (bytes > MAX_IMPORT_BYTES) return { ok: false, error: "The project is larger than the 2 MB local import limit." };
      if (check.folder && folders.indexOf(check.folder) === -1) folders.push(check.folder);
      files.push({ id: uid("f"), name: check.name, folder: check.folder, content: String(sourceFile.content || ""), lastOpened: Date.now() });
    }
    return { ok: true, project: { name: name.name, folders: folders, files: files } };
  }

  function defaultProject() {
    var files = [];
    var now = Date.now();
    Object.keys(STARTER).forEach(function (name) {
      files.push({ id: uid("f"), name: name, folder: "", content: STARTER[name], lastOpened: now });
    });
    return {
      id: uid("p"),
      name: "my-first-page",
      files: files,
      folders: [],
      created: Date.now()
    };
  }

  var state = {
    projects: [],
    activeProject: null,
    openTabs: [],
    activeTab: null,
    dirty: {},
    snapshots: {}
  };

  var previewWarnings = [];

  var editVersions = Object.create(null);

  // Saving commits a captured version; it cannot mark later edits clean.
  function saveAcknowledged(ids) {
    var captured = ids.map(function (id) {
      var f = file(id);
      return { id: id, file: f, content: f && f.content, version: editVersions[id] || 0 };
    });
    return Promise.resolve(save()).then(function (saved) {
      if (saved === true) captured.forEach(function (entry) {
        if (file(entry.id) === entry.file && entry.file && entry.file.content === entry.content &&
            (editVersions[entry.id] || 0) === entry.version) delete state.dirty[entry.id];
      });
      return saved === true;
    }, function () { return false; });
  }

  var loadRecovered = false;
  function backupCorrupt(text) {
    try { localStorage.setItem(KEY + ".bak", text); loadRecovered = true; } catch (e) {}
  }

  function load() {
    var parsed = null;
    var rawText = null;
    try { rawText = localStorage.getItem(KEY); } catch (e) {}
    if (window.NXOfflineStore && typeof window.NXOfflineStore.readSync === "function") {
      parsed = window.NXOfflineStore.readSync(KEY);
      if (!parsed && rawText) {
        try { JSON.parse(rawText); } catch (e) { backupCorrupt(rawText); }
      }
    } else {
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch (e) { if (rawText) backupCorrupt(rawText); parsed = null; }
    }
    if (parsed && parsed.projects !== undefined && !Array.isArray(parsed.projects)) {
      backupCorrupt(rawText || JSON.stringify(parsed));
      parsed = null;
    }
    if (parsed) {
      try {
        if (parsed && parsed.projects && parsed.projects.length) {
          state.projects = parsed.projects;
          state.activeProject = parsed.activeProject || parsed.projects[0].id;
          state.openTabs = parsed.openTabs || [];
          state.activeTab = parsed.activeTab || null;
          state.snapshots = parsed.snapshots && typeof parsed.snapshots === "object" ? parsed.snapshots : {};
          var cur = project();
          if (!cur.files || !cur.files.length) {
            var def = defaultProject();
            state.projects = [def];
            state.activeProject = def.id;
            state.openTabs = [def.files[0].id];
            state.activeTab = def.files[0].id;
          }
          return;
        }
      } catch (e) {}
    }
    var p = defaultProject();
    state.projects = [p];
    state.activeProject = p.id;
    state.openTabs = [p.files[0].id];
    state.activeTab = p.files[0].id;
    save();
  }

  var pendingSaves = 0, lastSaveFailed = false, saveAttempt = 0;
  function save() {
    var payload = {
      projects: state.projects,
      activeProject: state.activeProject,
      openTabs: state.openTabs,
      activeTab: state.activeTab,
      snapshots: state.snapshots
    };
    var attempt = ++saveAttempt, receipt;
    pendingSaves++;
    try {
      if (window.NXOfflineStore && typeof window.NXOfflineStore.write === "function") {
        receipt = window.NXOfflineStore.write(KEY, payload);
      } else {
        localStorage.setItem(KEY, JSON.stringify(payload));
        receipt = true;
      }
    } catch (e) { receipt = false; }
    function finish(saved) {
      pendingSaves--;
      if (attempt === saveAttempt) lastSaveFailed = saved !== true;
      return saved === true;
    }
    return Promise.resolve(receipt).then(finish, function () { return finish(false); });
  }

  function project() {
    var p = state.projects.filter(function (pr) { return pr.id === state.activeProject; })[0];
    if (!p && state.projects.length) {
      state.activeProject = state.projects[0].id;
      p = state.projects[0];
    }
    if (!p) {
      p = defaultProject();
      state.projects = [p];
      state.activeProject = p.id;
    }
    if (!p.files) p.files = [];
    if (!p.folders) p.folders = [];
    return p;
  }

  function file(id) {
    var p = project();
    if (!p || !p.files) return null;
    return p.files.filter(function (f) { return f.id === id; })[0] || null;
  }

  function fileByName(name) {
    var p = project();
    if (!p || !p.files) return null;
    return p.files.filter(function (f) {
      return (f.folder ? f.folder + "/" + f.name : f.name) === name || f.name === name;
    })[0] || null;
  }

  /* ── AI project context (Phase 1A) ────────────────────────────────
     Two pure helpers the Code Lab bridge feeds to the AI:

       projectInventory()  → machine-readable inventory of the project:
                             every file with its full name (folder-aware),
                             language, size, and which files it references.
                             This is what lets the AI pick the right TARGET
                             file — and ask instead of guess when several
                             files of the same kind exist.

       buildProjectDigest(o) → bounded TEXT digest for the prompt. The old
                             context dumped every file's full content and
                             was then cut at the transport cap, so later
                             files silently vanished. Here every file is
                             ALWAYS at least a header line; only the
                             excerpts are budgeted. The active file is
                             named but not excerpted (it is already sent
                             in full as the editor's active code).

     Both read project state only — no DOM, no editor — so they are safe
     to call any time and trivial to test. ─────────────────────────── */

  function languageOf(name) {
    /* Keep in step with the lab's langOf(): same mapping, same default. */
    var i = String(name || "").lastIndexOf(".");
    var e = i === -1 ? "" : name.slice(i + 1).toLowerCase();
    if (e === "html" || e === "htm" || e === "svg") return "html";
    if (e === "css")                                return "css";
    if (e === "js" || e === "mjs" || e === "json")  return "js";
    if (e === "py")                                 return "python";
    if (e === "ino" || e === "cpp" || e === "c" || e === "h") return "cpp";
    return "js";
  }

  function fullName(f) {
    return f && (f.folder ? f.folder + "/" + f.name : f.name);
  }

  /* Which project files does each file reference? Only local links
     (href=/src="x") that resolve to an actual project file — a link to a
     CDN or an anchor is not a project relationship. */
  function referenceMap(files) {
    var byKey = {};
    files.forEach(function (f) {
      byKey[fullName(f)] = f;
      byKey[f.name] = f;
    });
    var link = /(?:href|src)\s*=\s*["']([^"']+)["']/gi;
    var out = {};
    files.forEach(function (f) {
      if (languageOf(f.name) !== "html") return;
      var found = {};
      var m;
      link.lastIndex = 0;
      while ((m = link.exec(String(f.content || ""))) !== null) {
        var ref = m[1];
        if (/^(?:[a-z]+:|\/\/|#|\{\{)/i.test(ref)) continue; /* external/anchor/template */
        var bare = ref.split("?")[0].split("#")[0];
        var target = byKey[bare] || byKey[bare.split("/").pop()];
        if (target && target !== f) found[fullName(target)] = true;
      }
      var refs = Object.keys(found);
      if (refs.length) out[fullName(f)] = refs;
    });
    return out;
  }

  function inventory(activeTab) {
    var p = project();
    var refs = referenceMap(p.files || []);
    var activeFile = (p.files || []).filter(function (f) { return f.id === activeTab; })[0] || null;
    return {
      project: p.name || "",
      active: activeFile ? fullName(activeFile) : "",
      files: (p.files || []).map(function (f) {
        var row = {
          name: fullName(f),
          language: languageOf(f.name),
          bytes: String(f.content || "").length
        };
        var r = refs[fullName(f)];
        if (r && r.length) row.related = r;
        return row;
      })
    };
  }




  var API = {
    state: state,
    load: load,
    save: save,
    uid: uid,
    project: project,
    file: file,
    fileByName: fileByName,

    projects: function () { return state.projects; },

    validateProjectName: function (name) { return projectNameCheck(name); },

    exportProject: function () {
      var p = project();
      return {
        format: "nexora-code-lab-project",
        version: 1,
        exportedAt: new Date().toISOString(),
        project: {
          name: p.name,
          folders: (p.folders || []).slice(),
          files: (p.files || []).map(function (f) {
            return { name: f.name, folder: f.folder || "", content: String(f.content || "") };
          })
        }
      };
    },

    importProject: function (raw) {
      var imported = importedProject(raw);
      if (!imported.ok) return imported;
      var p = {
        id: uid("p"),
        name: imported.project.name,
        folders: imported.project.folders,
        files: imported.project.files,
        created: Date.now()
      };
      state.projects.push(p);
      state.activeProject = p.id;
      state.openTabs = [p.files[0].id];
      state.activeTab = p.files[0].id;
      save();
      return { ok: true, project: p };
    },

    snapshots: function (projectId) {
      var id = projectId || state.activeProject;
      return ((state.snapshots[id] || []).slice()).map(function (snapshot) {
        return { id: snapshot.id, label: snapshot.label, created: snapshot.created, files: snapshot.project.files.length };
      });
    },

    createSnapshot: function (label) {
      var p = project();
      var cleanLabel = String(label || "Manual snapshot").trim().slice(0, 80) || "Manual snapshot";
      var list = state.snapshots[p.id] || [];
      var snapshot = {
        id: uid("s"),
        label: cleanLabel,
        created: Date.now(),
        project: projectCopy(p, p.id),
        activeTab: state.activeTab
      };
      list.unshift(snapshot);
      if (list.length > MAX_SNAPSHOTS_PER_PROJECT) list.length = MAX_SNAPSHOTS_PER_PROJECT;
      state.snapshots[p.id] = list;
      save();
      return { id: snapshot.id, label: snapshot.label, created: snapshot.created, files: snapshot.project.files.length };
    },

    restoreSnapshot: function (snapshotId) {
      var p = project();
      var snapshot = (state.snapshots[p.id] || []).filter(function (entry) { return entry.id === snapshotId; })[0];
      if (!snapshot || !snapshot.project || !snapshot.project.files || !snapshot.project.files.length) return false;
      var restored = projectCopy(snapshot.project, p.id);
      state.projects = state.projects.map(function (entry) { return entry.id === p.id ? restored : entry; });
      state.openTabs = [restored.files[0].id];
      state.activeTab = restored.files.some(function (fileEntry) { return fileEntry.id === snapshot.activeTab; })
        ? snapshot.activeTab : restored.files[0].id;
      state.dirty = {};
      save();
      return restored;
    },

    newProject: function (name) {
      var check = projectNameCheck(name || "untitled");
      if (!check.valid) return null;
      var p = { id: uid("p"), name: check.name, files: [], folders: [], created: Date.now() };
      p.files.push({ id: uid("f"), name: "index.html", folder: "", content: "<!DOCTYPE html>\n<html>\n<body>\n  <h1>New project</h1>\n</body>\n</html>\n", lastOpened: Date.now() });
      state.projects.push(p);
      state.activeProject = p.id;
      state.openTabs = [p.files[0].id];
      state.activeTab = p.files[0].id;
      save();
      return p;
    },

    openProject: function (id) {
      state.activeProject = id;
      var p = project();
      state.openTabs = p.files.length ? [p.files[0].id] : [];
      state.activeTab = state.openTabs[0] || null;
      save();
    },

    deleteProject: function (id) {
      state.projects = state.projects.filter(function (p) { return p.id !== id; });
      delete state.snapshots[id];
      if (!state.projects.length) state.projects.push(defaultProject());
      if (state.activeProject === id) API.openProject(state.projects[0].id);
      save();
    },

    addFile: function (name, folder, content) {
      var p = project();
      var check = filePathCheck(name, folder);
      if (!check.valid) return null;
      var f = { id: uid("f"), name: check.name, folder: check.folder, content: content || "", lastOpened: Date.now() };
      p.files.push(f);
      save();
      return f;
    },

    addFolder: function (name) {
      var p = project();
      var folder = String(name || "").trim();
      if (!folder || !validFolder(folder) || p.folders.indexOf(folder) !== -1) return false;
      p.folders.push(folder);
      save();
      return true;
    },

    renameFile: function (id, name) {
      var f = file(id);
      if (!f) return false;
      var check = filePathCheck(name, f.folder, id);
      if (!check.valid) return false;
      f.name = check.name;
      save();
      return true;
    },

    deleteFile: function (id) {
      var p = project();
      if (!file(id) || p.files.length <= 1) return false;
      p.files = p.files.filter(function (f) { return f.id !== id; });
      state.openTabs = state.openTabs.filter(function (t) { return t !== id; });
      if (state.activeTab === id) state.activeTab = state.openTabs[state.openTabs.length - 1] || null;
      save();
      return true;
    },

    setContent: function (id, content) {
      var f = file(id);
      if (f && f.content !== content) {
        f.content = content;
        editVersions[id] = (editVersions[id] || 0) + 1;
        state.dirty[id] = true;
      }
    },

    saveFile: function (id) { return saveAcknowledged([id]); },

    saveAll: function () { return saveAcknowledged(Object.keys(state.dirty)); },

    isDirty: function (id) { return !!state.dirty[id]; },
    validateFilePath: function (name, folder, exceptId) { return filePathCheck(name, folder, exceptId); },
    // Structural/autosave failures also require saving, even with no dirty file.
    hasUncommittedSave: function () { return pendingSaves > 0 || lastSaveFailed; },
    loadRecoveredCorrupt: function () { return !!loadRecovered; },

    openTab: function (id) {
      if (state.openTabs.indexOf(id) === -1) state.openTabs.push(id);
      state.activeTab = id;
      /* Recency for Quick open: every open touches the stamp, so the
         "recent files" order is observed behaviour, never invented. Files
         created before this field existed simply sort last until opened. */
      var f = file(id);
      if (f) f.lastOpened = Date.now();
      save();
    },

    closeTab: function (id) {
      state.openTabs = state.openTabs.filter(function (t) { return t !== id; });
      if (state.activeTab === id) state.activeTab = state.openTabs[state.openTabs.length - 1] || null;
      save();
    },

    buildPreview: function () {
      var p = project();
      var byPath = {}, warnings = [], entry = null, fallbackCss = "", fallbackJs = "";
      var active = file(state.activeTab);
      p.files.forEach(function (entryFile) { byPath[fullName(entryFile)] = entryFile; });
      entry = byPath["index.html"] || (active && /\.html?$/i.test(active.name) ? active : null) ||
        p.files.filter(function (entryFile) { return /\.html?$/i.test(entryFile.name); })[0] || null;

      function referencePath(sourcePath, reference) {
        var raw = String(reference || "").trim();
        if (!raw || raw.charAt(0) === "#" || /^(?:data:|mailto:|tel:|javascript:)/i.test(raw)) return null;
        if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) return "@external";
        var clean = raw.split("?")[0].split("#")[0];
        var parts = clean.charAt(0) === "/" ? [] : sourcePath.split("/").slice(0, -1);
        clean.split("/").forEach(function (part) {
          if (!part || part === ".") return;
          if (part === "..") parts.pop();
          else parts.push(part);
        });
        return parts.join("/");
      }

      function safeStyle(content) { return String(content || "").replace(/<\/style/gi, "<\\/style"); }
      function safeScript(content) { return String(content || "").replace(/<\/script/gi, "<\\/script"); }
      function inlineStyle(entryFile) {
        return '<style data-nx-source="' + entryFile.name + '">\n' + safeStyle(entryFile.content) + "\n</style>";
      }
      function inlineScript(entryFile, attributes) {
        return "<script" + (attributes || "") + ' data-nx-source="' + entryFile.name + '">\n' + safeScript(entryFile.content) + "\n<\/script>";
      }
      function warning(message) { if (warnings.indexOf(message) === -1) warnings.push(message); }

      var html = entry ? String(entry.content || "") : "<!DOCTYPE html><html><head></head><body></body></html>";
      var entryPath = entry ? fullName(entry) : "index.html";
      if (entry) {
        html = html.replace(/<link\b([^>]*?)\bhref\s*=\s*(["'])(.*?)\2([^>]*)>/gi, function (tag, before, quote, href, after) {
          if (!/\.css(?:[?#].*)?$/i.test(href)) return tag;
          var path = referencePath(entryPath, href);
          var target = path && path !== "@external" ? byPath[path] : null;
          if (target && /\.css$/i.test(target.name)) return inlineStyle(target);
          warning(path === "@external" ? "External stylesheet blocked by preview policy: " + href : "Missing local stylesheet: " + href);
          return "";
        });
        html = html.replace(/<script\b([^>]*?)\bsrc\s*=\s*(["'])(.*?)\2([^>]*)>\s*<\/script\s*>/gi, function (tag, before, quote, src, after) {
          var path = referencePath(entryPath, src);
          var target = path && path !== "@external" ? byPath[path] : null;
          if (target && /\.(?:js|mjs)$/i.test(target.name)) {
            var attributes = (before + " " + after).replace(/\s+/g, " ");
            if (/\btype\s*=\s*(["'])module\1/i.test(attributes) && /\b(?:import|export)\b/.test(target.content)) {
              warning("Module imports are not supported in the isolated preview: " + src);
            }
            return inlineScript(target, attributes);
          }
          warning(path === "@external" ? "External script blocked by preview policy: " + src : "Missing local script: " + src);
          return "";
        });
        html.replace(/<(img|audio|video|source)\b[^>]*?\bsrc\s*=\s*(["'])(.*?)\2[^>]*>/gi, function (tag, kind, quote, src) {
          var path = referencePath(entryPath, src);
          if (path === "@external") {
            warning("External " + kind + " blocked by preview policy: " + src);
          } else if (path && byPath[path]) {
            warning("Local " + kind + " assets are not yet embedded in Code Lab preview: " + src);
          } else if (path) {
            warning("Missing local " + kind + " asset: " + src);
          }
          return tag;
        });
      } else {
        p.files.forEach(function (entryFile) {
          if (/\.css$/i.test(entryFile.name)) fallbackCss += inlineStyle(entryFile);
          if (/\.(?:js|mjs)$/i.test(entryFile.name)) fallbackJs += inlineScript(entryFile, "");
        });
      }

      var bridge =
        "<script>(function(){var fmt=function(a){if(typeof a[0]!=='string')return a;var s=a[0];var out='';var ai=1;for(var i=0;i<s.length;i++){if(s.charCodeAt(i)===37&&i+1<s.length){var c=s.charCodeAt(i+1);if(c===99){ai++;i++;continue;}if(c===115||c===100||c===105||c===102){var v=ai<a.length?a[ai++]:'';out+=c===115?String(v):String(Number(v));i++;continue;}if(c===37){out+='%';i++;continue;}}out+=s[i];}var rest=[];for(var j=ai;j<a.length;j++)rest.push(a[j]);return [out].concat(rest);};" +
        "var post=function(k,a){var parts=Array.prototype.map.call(fmt(a),function(x){try{return typeof x==='object'?JSON.stringify(x):String(x)}" +
        "catch(e){return String(x)}});parent.postMessage({__nx:1,kind:k,text:parts.join(' ')},'*')};" +
        "['log','info','warn','error','count','dir','table'].forEach(function(m){if(typeof console[m]!=='function')return;var o=console[m].bind(console);" +
        "console[m]=function(){post((m==='count'||m==='dir'||m==='table')?'log':m,arguments);o.apply(null,arguments)}});" +
        "window.onerror=function(m,s,l){post('error',[m+' (line '+l+')']);return false};" +
        "window.addEventListener('unhandledrejection',function(e){post('error',['Unhandled promise: '+e.reason]);});" +
        "})();<\/script>";

      var policy = "default-src 'none'; base-uri 'none'; connect-src 'none'; form-action 'none'; " +
        "frame-src 'none'; img-src data: blob:; media-src data: blob:; object-src 'none'; " +
        "script-src 'unsafe-inline'; style-src 'unsafe-inline'";
      var head = '<meta http-equiv="Content-Security-Policy" content="' + policy + '">' + fallbackCss + bridge;
      var tail = fallbackJs;

      if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, head + "</head>");
      else html = head + html;

      if (/<\/body>/i.test(html)) html = html.replace(/<\/body>/i, tail + "</body>");
      else html += tail;

      previewWarnings = warnings;
      return html;
    },

    previewWarnings: function () { return previewWarnings.slice(); },

    /* Lightweight static analysis for the Problems panel */
    lint: function () {
      var p = project();
      var problems = [];
      function lineAt(text, offset) {
        return String(text || "").slice(0, Math.max(0, offset || 0)).split("\n").length;
      }
      p.files.forEach(function (f) {
        var n = f.name.toLowerCase();
        var lines = f.content.split("\n");

        if (n.slice(-3) === ".js") {
          try {
            /* Native parsing catches real syntax errors that the teaching
               heuristics below cannot see. It compiles but never executes
               student code. */
            new Function(f.content);
          } catch (err) {
            var jsMessage = String(err && (err.message || err));
            if (!/unsafe-eval|content security policy/i.test(jsMessage)) {
              var jsLine = parseInt(err && err.lineNumber, 10) || 1;
              problems.push({ file: f.name, line: jsLine, level: "error", msg: "JavaScript syntax error: " + jsMessage });
            }
          }
          var depth = 0;
          lines.forEach(function (ln, i) {
            for (var c = 0; c < ln.length; c++) {
              if (ln[c] === "{") depth++;
              if (ln[c] === "}") depth--;
            }
            if (/\bvar\s+/.test(ln)) {
              problems.push({ file: f.name, line: i + 1, level: "info", msg: "Prefer let/const over var." });
            }
            if (/[^=!<>]=[^=]/.test(ln) && /\bif\s*\(/.test(ln)) {
              problems.push({ file: f.name, line: i + 1, level: "warn", msg: "Assignment inside if — did you mean '==='?" });
            }
          });
          if (depth !== 0) {
            problems.push({
              file: f.name, line: lines.length, level: "error",
              msg: depth > 0 ? "Unclosed '{' — " + depth + " block(s) left open." : "Unexpected '}'."
            });
          }
        }

        if (n.slice(-5) === ".json") {
          try { JSON.parse(f.content); }
          catch (err) {
            var jsonMessage = String(err && (err.message || err));
            var offsetMatch = jsonMessage.match(/position\s+(\d+)/i);
            problems.push({
              file: f.name,
              line: offsetMatch ? lineAt(f.content, parseInt(offsetMatch[1], 10)) : 1,
              level: "error",
              msg: "JSON syntax error: " + jsonMessage
            });
          }
        }

        if (n.slice(-3) === ".py") {
          var pyParen = 0, pyBrack = 0, pyBrace = 0;
          lines.forEach(function (ln, i) {
            var raw = ln.split("#")[0].trimEnd();
            var trimmed = raw.trim();
            if (!trimmed) return;

            for (var c = 0; c < raw.length; c++) {
              var ch = raw[c];
              if (ch === "(") pyParen++;
              if (ch === ")") pyParen--;
              if (ch === "[") pyBrack++;
              if (ch === "]") pyBrack--;
              if (ch === "{") pyBrace++;
              if (ch === "}") pyBrace--;
            }

            /* Missing colon check */
            if (/^(def|class|if|elif|else|for|while|try|except|finally|with)\b/.test(trimmed)) {
              if (!trimmed.endsWith(":")) {
                problems.push({
                  file: f.name, line: i + 1, level: "warn",
                  msg: "Expected ':' at the end of statement."
                });
              }
            }

            /* Python 2 print statement check */
            if (/^print\s+[^(]/.test(trimmed)) {
              problems.push({
                file: f.name, line: i + 1, level: "error",
                msg: "Python 3 requires parentheses: print(...)"
              });
            }

            /* Mixed indentation check */
            if (/^\t+ +|^\t+/.test(ln)) {
              problems.push({
                file: f.name, line: i + 1, level: "info",
                msg: "Tab indentation detected — spaces (4 or 2) are recommended in Python."
              });
            }
          });

          if (pyParen !== 0 || pyBrack !== 0 || pyBrace !== 0) {
            problems.push({
              file: f.name, line: lines.length, level: "error",
              msg: "Unclosed bracket or parenthesis in file."
            });
          }
        }

        if (n.slice(-5) === ".html") {
          lines.forEach(function (ln, i) {
            var opens = (ln.match(/<(div|section|main|header|footer|ul|li|p)\b/gi) || []).length;
            var closes = (ln.match(/<\/(div|section|main|header|footer|ul|li|p)>/gi) || []).length;
            if (opens - closes > 2) {
              problems.push({ file: f.name, line: i + 1, level: "info", msg: "Many unclosed tags on one line." });
            }
          });
        }
      });
      return problems;
    }
  };

  API.projectInventory = function () {
    return inventory(state.activeTab);
  };

  /* ── AI Phase 5: the reference edges on their own ──────────────────
     `referenceMap()` already exists and already means "local href=/src=
     links that resolve to a real project file". Phase 5 needs the same
     answer as data — not as a line of prose inside the digest — so the
     HTML ↔ CSS ↔ JS relationship analysis and the multi-file context
     builder read ONE implementation instead of re-parsing markup.

     Returns { "index.html": ["style.css", "script.js"], … }. A file with
     no outgoing local links is simply absent from the object.
     Exposed read-only; callers must not mutate the returned arrays. ── */
  API.projectReferences = function () {
    var refs = referenceMap((project() || {}).files || []);
    var out = {};
    Object.keys(refs).forEach(function (key) { out[key] = refs[key].slice(); });
    return out;
  };

  API.buildProjectDigest = function (opts) {
    opts = opts || {};
    var totalCap = opts.totalChars > 0 ? opts.totalChars : 8800;
    var perFileCap = opts.perFileChars > 0 ? opts.perFileChars : 1200;

    var p = project();
    var files = p.files || [];
    var refs = referenceMap(files);
    var activeFile = files.filter(function (f) { return f.id === state.activeTab; })[0] || null;

    var lines = ["Project: " + (p.name || "untitled") + " — " + files.length + " file(s)" +
      (activeFile ? "; active file: " + fullName(activeFile) : "")];

    var edges = [];
    files.forEach(function (f) {
      var r = refs[fullName(f)];
      if (r) r.forEach(function (t) { edges.push(fullName(f) + " → " + t); });
    });
    if (edges.length) lines.push("References (detected from the files): " + edges.join("; "));

    /* Header for EVERY file — this line is never dropped, so no file can
       silently disappear from the AI's view the way the old full-content
       dump allowed. */
    var headers = files.map(function (f) {
      return "FILE: " + fullName(f) + " (" + languageOf(f.name) + ", " +
        String(f.content || "").length + " bytes)" +
        (activeFile && f.id === activeFile.id ? " — ACTIVE FILE (sent in full as Active code)" : "");
    });
    lines = lines.concat(headers);

    /* Excerpts for the non-active files share whatever budget the headers
       left, each capped at perFileCap. If the budget is gone, files stay
       header-only — present, named, sized — which is still strictly better
       than vanishing. */
    var others = files.filter(function (f) { return !activeFile || f.id !== activeFile.id; });
    if (others.length) {
      var used = lines.join("\n").length + 2 * (lines.length - 1);
      var remaining = totalCap - used;
      if (remaining > 200) {
        var share = Math.min(perFileCap, Math.floor(remaining / others.length) - 40);
        if (share > 80) {
          others.forEach(function (f) {
            var content = String(f.content || "");
            var head = content.slice(0, share);
            var more = content.length > share ? "…(truncated)" : (content ? "" : "(empty file)");
            lines.push("BEGIN_FILE: " + fullName(f) + "\n" + head + more + "\nEND_FILE: " + fullName(f));
          });
        }
      }
    }

    var out = lines.join("\n\n");
    if (out.length > totalCap + 200) out = out.slice(0, totalCap + 200);
    return out;
  };

  window.NXApp = window.NXApp || {};
  window.NXApp.CodeLabState = API;
})();
