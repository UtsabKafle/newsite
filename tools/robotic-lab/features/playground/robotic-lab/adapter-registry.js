/* Local adapter registry for the static Robotic Lab port.
   The Mentor teacher reads its circuit adapter through
   NXApp.aiActions.adapters.get("robotic-lab"); the full AI
   framework is not part of this static site, so this tiny
   registry only stores the lab's own adapter module
   (robotic-lab-adapter.js), which wraps the lab bridge. */
(function () {
  "use strict";
  window.NXApp = window.NXApp || {};
  var ai = (window.NXApp.aiActions = window.NXApp.aiActions || {});
  if (!ai.adapters) {
    var byName = {};
    ai.adapters = {
      register: function (adapter) { if (adapter && adapter.name) byName[adapter.name] = adapter; },
      get: function (name) { return byName[name] || null; }
    };
  }
})();
