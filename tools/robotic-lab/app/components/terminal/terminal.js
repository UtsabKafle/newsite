/* ============================================================
   NEXORA · Component / Terminal (shared console + problems)
   Used by Code Lab (JS console) and Robotic Lab (serial monitor).
   ============================================================ */

(function () {
  "use strict";

  var esc = function (s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  };

  function create(host, opts) {
    opts = opts || {};
    host.classList.add("nx-term");
    var lines = 0;
    var max = opts.max || 400;

    function write(text, kind) {
      var row = document.createElement("div");
      row.className = "nx-term-row" + (kind ? " k-" + kind : "");
      var time = opts.timestamps
        ? '<span class="nx-term-t">' + new Date().toLocaleTimeString("en-GB", { hour12: false }) + "</span>"
        : "";
      var mark =
        kind === "error" ? "✕" :
        kind === "warn" ? "⚠" :
        kind === "ok" ? "✓" :
        kind === "in" ? "›" : "·";
      row.innerHTML = time + '<span class="nx-term-m">' + mark + "</span><span>" + esc(text) + "</span>";
      host.appendChild(row);
      lines += 1;
      if (lines > max) {
        host.removeChild(host.firstChild);
        lines -= 1;
      }
      host.scrollTop = host.scrollHeight;
    }

    var api = {
      el: host,
      log: function (t) { write(t, "log"); },
      info: function (t) { write(t, "info"); },
      ok: function (t) { write(t, "ok"); },
      warn: function (t) { write(t, "warn"); },
      error: function (t) { write(t, "error"); },
      input: function (t) { write(t, "in"); },
      /* Serial-style append without a new row */
      append: function (t) {
        var last = host.lastElementChild;
        if (last && last.dataset.open === "1") {
          last.lastElementChild.textContent += t;
        } else {
          write(t, "log");
          host.lastElementChild.dataset.open = "1";
        }
        host.scrollTop = host.scrollHeight;
      },
      endLine: function () {
        var last = host.lastElementChild;
        if (last) last.dataset.open = "0";
      },
      clear: function () {
        host.innerHTML = "";
        lines = 0;
      },
      count: function () { return lines; }
    };

    return api;
  }

  window.NXApp = window.NXApp || {};
  window.NXApp.Terminal = { create: create };
})();
