/* Mount only on Robotic Lab; AI requests prepare lessons without building. */
(function () {
  "use strict";
  var app = window.NXApp, T = app.RLTeacher, ai = app.aiActions, mounted = null;
  T.request = function (input) {
    try {
      T.pending = T.resolve(input); T.pending.source = "ask";
      T.events("request", { planned: T.pending });
      return { ok: true, planned: T.pending };
    } catch (e) { return { ok: false, error: e.message }; }
  };
  if (ai && ai.registry) {
    ai.registry.register({
      id: "robotics.teach_circuit", name: "Teach a circuit step by step", domain: "robotics",
      description: "Prepare a Mentor lesson when the student asks to learn/build step by step. Does not place parts or run simulation: the student reviews the plan and clicks Start lesson/Next. Starter project names: LED Blink, Button-controlled LED, Servo Movement. Also accepts known project templates, replayCanvas=true for the current circuit, or components+connections+code for a custom project. Never substitute an unrelated example. Custom components use unique ref, canonical type, props, and purpose; endpoints use {component: ref, terminal: exact-pin-id}.",
      capability: "ai.robotics.project.create", adapter: "robotic-lab", riskLevel: "low",
      inputSchema: { type: "object", additionalProperties: false, properties: {
        project: { type: "string", minLength: 2, maxLength: 120 },
        replayCanvas: { type: "boolean" }, name: { type: "string", maxLength: 80 },
        components: { type: "array", minItems: 1, maxItems: 120, items: { type: "object", required: ["ref", "type"], additionalProperties: false, properties: {
          ref: { type: "string", minLength: 1, maxLength: 120 }, type: { type: "string", minLength: 1, maxLength: 120 },
          purpose: { type: "string", maxLength: 500 }, props: { type: "object" }, x: { type: "number" }, y: { type: "number" }
        } } },
        connections: { type: "array", maxItems: 300, items: { type: "object", required: ["from", "to"], additionalProperties: false, properties: {
          from: { type: "object", required: ["component", "terminal"], additionalProperties: false, properties: { component: { type: "string" }, terminal: { type: "string" } } },
          to: { type: "object", required: ["component", "terminal"], additionalProperties: false, properties: { component: { type: "string" }, terminal: { type: "string" } } },
          why: { type: "string", maxLength: 500 }, color: { type: "string" }
        } } }, code: { type: "string", maxLength: 60000 }
      } },
      validate: function (input) { try { T.resolve(input); return true; } catch (e) { return e.message; } },
      plan: function () { return { changes: [] }; },
      execute: function (input) {
        var r = T.request(input);
        if (!r.ok) return ai.ActionResult.fail("robotics.teach_circuit", r.error, { domain: "robotics" });
        return ai.ActionResult.ok("robotics.teach_circuit", { domain: "robotics", changes: [], metadata: {
          projectName: r.planned.projectName, lessonPrepared: true, circuitBuilt: false,
          summary: "Lesson prepared. Choose a learning mode and click Start lesson in Mentor."
        } });
      }
    });
  }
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
