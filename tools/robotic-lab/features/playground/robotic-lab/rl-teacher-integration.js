/* Mount only on Robotic Lab; lesson requests prepare plans without building. */
(function () {
  "use strict";
  var app = window.NXApp, T = app.RLTeacher, mounted = null;
  T.request = function (input) {
    try {
      T.pending = T.resolve(input); T.pending.source = "ask";
      T.events("request", { planned: T.pending });
      return { ok: true, planned: T.pending };
    } catch (e) { return { ok: false, error: e.message }; }
  };
  function scan() {
    var root = document.querySelector(".robotic-lab");
    if (mounted && mounted !== root) { mounted.__rlteacher.dispose(); mounted = null; }
    if (root && !root.__rlteacher && T.bridge() && T.bridge().root.contains(root)) { T.mount(root); mounted = root; }
  }
  var observer = new MutationObserver(scan);
  observer.observe(document.getElementById("app-content") || document.body, { childList: true, subtree: true });
  document.addEventListener("nx:navigate", scan);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan);
  else scan();
})();
