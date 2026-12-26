/* ============================================================
   NEXORA · Runtime / Python
   ------------------------------------------------------------
   Real CPython in a dedicated Pyodide Web Worker. The worker has
   no access to the NEXORA page DOM or storage and can be terminated
   immediately when a learner stops an active program.
   ============================================================ */

(function () {
  "use strict";

  var CDN = "https://cdn.jsdelivr.net/pyodide/v0.26.2/full/";
  var worker = null;
  var workerUrl = null;
  var initialized = false;
  var initializing = null;
  var resolveInit = null;
  var rejectInit = null;
  var pendingRun = null;
  var statusCallback = null;
  var runTimer = null;
  var MAX_RUN_MS = 30000;

  function clearRunTimer() {
    if (runTimer) window.clearTimeout(runTimer);
    runTimer = null;
  }

  function workerSource() {
    return "'use strict';" +
      "var CDN=" + JSON.stringify(CDN) + ",py=null,loading=null;" +
      "function send(type,data){var row={__nxPython:1,type:type};if(data)Object.keys(data).forEach(function(k){row[k]=data[k]});self.postMessage(row)}" +
      "function installInput(lines){var values=Array.isArray(lines)?lines.map(function(line){return String(line)}):[];" +
        "var code=\"import builtins as _b\\nimport sys as _s\\n_nx_stdin_values = \"+JSON.stringify(values)+\"\\ndef _nx_input(prompt='', _write=_s.stdout.write):\\n    _write(str(prompt))\\n    if _nx_stdin_values:\\n        return _nx_stdin_values.pop(0)\\n    raise EOFError('No queued Code Lab input remains.')\\n_b.input = _nx_input\\ndel _nx_input, _s, _b\\n\";return py.runPythonAsync(code)}" +
      "function init(){if(py)return Promise.resolve(py);if(loading)return loading;" +
        "send('status',{text:'Downloading the isolated Python runtime (first run only)…'});" +
        "loading=Promise.resolve().then(function(){importScripts(CDN+'pyodide.js');send('status',{text:'Starting isolated CPython…'});return self.loadPyodide({indexURL:CDN})})" +
        ".then(function(instance){py=instance;send('ready');return py})" +
        ".catch(function(err){loading=null;send('error',{phase:'init',message:String((err&&err.message)||err)});throw err});return loading}" +
      "function run(msg){init().then(function(instance){var buffer=[];" +
          "instance.setStdout({batched:function(s){buffer.push(s)}});instance.setStderr({batched:function(s){buffer.push(s)}});" +
          "var src=String(msg.source||'');var pkgs=[];var seenPkgs={};var PKGMAP={numpy:'numpy',pandas:'pandas',matplotlib:'matplotlib',scipy:'scipy',sklearn:'scikit-learn',PIL:'Pillow'};var rePk=/^(?:\\s*)(?:import|from)\\s+([A-Za-z_]\\w*)/gm;var mm2;while((mm2=rePk.exec(src))!==null){var pn=PKGMAP[mm2[1]];if(pn&&!seenPkgs[pn]){seenPkgs[pn]=1;pkgs.push(pn);}}" +
          "var ready=(pkgs.length&&instance.loadPackage)?instance.loadPackage(pkgs).catch(function(){return null;}):Promise.resolve(null);return ready.then(function(){return installInput(msg.stdin);}).then(function(){return instance.runPythonAsync(src);}).then(function(result){var out=buffer.join('\\n');" +
            "if(result!==undefined&&result!==null&&String(result)!=='undefined')out+=(out?'\\n':'')+String(result);" +
            "send('result',{id:msg.id,out:out,error:null})},function(err){send('result',{id:msg.id,out:buffer.join('\\n'),error:String((err&&err.message)||err)})})" +
        "}).catch(function(){})}" +
      "self.addEventListener('message',function(event){var msg=event.data;if(!msg||msg.__nxPython!==1||msg.type!=='run')return;run(msg)});" +
      "init().catch(function(){});";
  }

  function notify(text) {
    if (typeof statusCallback === "function") statusCallback(text);
  }

  function rejectActive(error) {
    clearRunTimer();
    if (rejectInit) rejectInit(error);
    resolveInit = null;
    rejectInit = null;
    initializing = null;
    if (pendingRun) {
      pendingRun.reject(error);
      pendingRun = null;
    }
  }

  function removeWorker(reason) {
    clearRunTimer();
    rejectActive(new Error(reason || "Python runtime stopped."));
    initialized = false;
    if (worker) worker.terminate();
    worker = null;
    if (workerUrl) URL.revokeObjectURL(workerUrl);
    workerUrl = null;
  }

  function handleMessage(event) {
    var msg = event.data;
    if (!msg || msg.__nxPython !== 1) return;

    if (msg.type === "status" && typeof msg.text === "string") {
      notify(msg.text);
      return;
    }
    if (msg.type === "ready") {
      initialized = true;
      if (resolveInit) resolveInit(true);
      resolveInit = null;
      rejectInit = null;
      return;
    }
    if (msg.type === "error") {
      var error = new Error(msg.phase === "init"
        ? "The isolated Python runtime could not be loaded. Check your connection and press Run again."
        : String(msg.message || "Python runtime error."));
      rejectActive(error);
      return;
    }
    if (msg.type === "result" && pendingRun && msg.id === pendingRun.id) {
      var run = pendingRun;
      pendingRun = null;
      clearRunTimer();
      statusCallback = null;
      run.resolve({
        out: String(msg.out || ""),
        error: msg.error ? String(msg.error) : null,
        time: Math.max(0, Date.now() - run.startedAt)
      });
    }
  }

  function ensureWorker() {
    if (worker) return worker;
    workerUrl = URL.createObjectURL(new Blob([workerSource()], { type: "application/javascript" }));
    worker = new Worker(workerUrl);
    worker.addEventListener("message", handleMessage);
    worker.addEventListener("error", function () {
      rejectActive(new Error("The isolated Python runtime stopped unexpectedly."));
      initialized = false;
    });
    return worker;
  }

  var API = {
    ready: function () { return initialized; },
    loading: function () { return !!initializing && !initialized; },

    init: function (onStatus) {
      if (initialized) return Promise.resolve(true);
      if (initializing) return initializing;
      statusCallback = onStatus || null;
      ensureWorker();
      initializing = new Promise(function (resolve, reject) {
        resolveInit = resolve;
        rejectInit = reject;
      });
      return initializing.then(function (value) {
        initializing = null;
        return value;
      });
    },

    run: function (source, onStatus, inputLines) {
      if (pendingRun) return Promise.reject(new Error("Python is already running. Stop it before starting another run."));
      statusCallback = onStatus || null;
      return API.init(onStatus).then(function () {
        return new Promise(function (resolve, reject) {
          var id = "py-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
          pendingRun = { id: id, resolve: resolve, reject: reject, startedAt: Date.now() };
          if (!worker) {
            pendingRun = null;
            reject(new Error("The isolated Python runtime is unavailable."));
            return;
          }
          worker.postMessage({ __nxPython: 1, type: "run", id: id, source: String(source || ""), stdin: Array.isArray(inputLines) ? inputLines.map(String) : [] });
          runTimer = window.setTimeout(function () {
            if (!pendingRun || pendingRun.id !== id) return;
            notify("Python run exceeded 30 seconds and was stopped.");
            removeWorker("Python execution timed out after 30 seconds. Press Run to start a fresh worker.");
          }, MAX_RUN_MS);
        });
      });
    },

    stop: function () {
      if (!pendingRun && !initializing) return false;
      removeWorker("Python execution stopped.");
      statusCallback = null;
      return true;
    },

    destroy: function () { removeWorker("Python runtime closed."); }
  };

  window.NXApp = window.NXApp || {};
  window.NXApp.Python = API;
})();
