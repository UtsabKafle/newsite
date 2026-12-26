/* ============================================================
   NEXORA · IDE / Python Bridge  (v2 — bug-fixed)
   Wraps NXApp.Python (isolated Pyodide) with:
     · Friendly status messages during initial download
     · Clean traceback extraction (filters Pyodide internal frames)
      · queued console input inside the isolated worker runtime
     · Structured { out, error, time } result for the terminal
   Registers: NXApp.IDEPython
   ============================================================ */

(function () {
  "use strict";

  /* ── State ─────────────────────────────────────────────── */
  var _state = "idle"; // "idle" | "loading" | "ready" | "error"
  var _error = null;

  /* ── Clean up Python tracebacks ─────────────────────────── */
  function cleanTraceback(msg) {
    if (!msg) return msg;
    var lines = msg.split("\n");
    var noise = /CodeRunner|_pyodide|loadPyodide/;
    var cleanLine = function (line) {
      return line.indexOf("PythonError:") === 0 ? line.slice("PythonError: ".length) : line;
    };
    var fileIdx = [];
    lines.forEach(function (line, i) { if (/^\s*File\s+"/.test(line)) fileIdx.push(i); });
    if (!fileIdx.length) {
      return lines.filter(function (l) { return !noise.test(l); }).map(cleanLine).join("\n").trim();
    }
    /* The learner's own frame: Pyodide compiles user code as <string>
       or <exec>; internal runner frames share those names, so take the
       LAST such frame (the innermost user frame), or the last frame
       overall when none match. Everything before it is machinery. */
    var userFrames = fileIdx.filter(function (i) { return /<(?:string|exec)>/.test(lines[i]); });
    var chosen = userFrames.length ? userFrames[userFrames.length - 1] : fileIdx[fileIdx.length - 1];
    var segEnd = lines.length;
    for (var si = chosen + 1; si < lines.length; si++) {
      if (/^\s*File\s+"/.test(lines[si])) { segEnd = si; break; }
    }
    var lastFile = fileIdx[fileIdx.length - 1];
    var lastSegEnd = lines.length;
    for (var sj = lastFile + 1; sj < lines.length; sj++) {
      /* the error line itself starts in column 0, after the last
         frame's indented source/caret lines */
      if (lines[sj].trim() && lines[sj].charAt(0) !== " " && lines[sj].charAt(0) !== "\t") { lastSegEnd = sj; break; }
    }
    var kept = [];
    lines.forEach(function (line, i) {
      var inHead = i < fileIdx[0];
      var inChosen = i >= chosen && i < segEnd;
      var inTail = i >= lastSegEnd;
      if ((inHead || inChosen || inTail) && !noise.test(line)) kept.push(cleanLine(line));
    });
    return kept.join("\n").trim();
  }

  /* ── Status helpers ─────────────────────────────────────── */
  function setState(s) { _state = s; }

  var API = {
    /* Returns current status: "idle" | "loading" | "ready" | "error" */
    status: function () { return _state; },

    ready:   function () { return _state === "ready"; },
    loading: function () { return _state === "loading"; },

    /* Pre-load Pyodide in the background (call early to hide latency) */
    preload: function (onStatus) {
      if (_state === "ready" || _state === "loading") return;
      _state = "loading";
      var RT = window.NXApp && window.NXApp.Python;
      if (!RT) {
        _state = "error";
        _error = "Python runtime module not found.";
        return;
      }
      RT.init(onStatus)
        .then(function () { setState("ready"); })
        .catch(function (err) {
          setState("error");
          _error = err.message || String(err);
        });
    },

    /* Run Python source. Returns Promise<{ out, error, time }> */
    run: function (source, onStatus, inputLines) {
      var RT = window.NXApp && window.NXApp.Python;
      if (!RT) {
        return Promise.resolve({
          out: "",
          error: "Python runtime not available. Make sure python-runtime.js is loaded.",
          time: 0
        });
      }

      if (_state === "idle") setState("loading");

      var t0 = Date.now();

      return RT.run(source, onStatus, inputLines)
        .then(function (result) {
          setState("ready");
          return {
            out:   result.out,
            error: result.error ? cleanTraceback(result.error) : null,
            time:  Date.now() - t0
          };
        })
        .catch(function (err) {
          if (String(err && (err.message || err)) === "Python execution stopped.") {
            setState("idle");
            return { out: "", error: null, time: Date.now() - t0, stopped: true };
          }
          setState("error");
          _error = err.message || String(err);
          return {
            out:   "",
            error: cleanTraceback(_error),
            time:  Date.now() - t0
          };
        });
    },

    stop: function () {
      var RT = window.NXApp && window.NXApp.Python;
      var stopped = !!(RT && typeof RT.stop === "function" && RT.stop());
      if (stopped) setState("idle");
      return stopped;
    },

    /* Friendly label for the UI chip */
    statusLabel: function () {
      switch (_state) {
        case "idle":    return "Python ready";
        case "loading": return "Loading Python\u2026";
        case "ready":   return "Python ready";
        case "error":   return "Python unavailable";
        default:        return "Python";
      }
    },

    lastError: function () { return _error; }
  };

  window.NXApp = window.NXApp || {};
  window.NXApp.IDEPython = API;

})();
