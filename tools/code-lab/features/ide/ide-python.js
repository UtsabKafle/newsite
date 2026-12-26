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
    var useful = [];
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      // Skip pyodide internal frames
      if (l.indexOf("pyodide") !== -1 && l.indexOf("File") !== -1) continue;
      if (l.indexOf("_pyodide") !== -1) continue;
      if (l.indexOf("PythonError:") === 0) {
        l = l.slice("PythonError: ".length);
      }
      useful.push(l);
    }
    return useful.join("\n").trim();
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
