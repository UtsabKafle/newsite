/* Lesson content and bounded checks against an isolated real simulator. */
(function () {
  "use strict";
  var T = window.NXApp.RLTeacher;
  var board = { role: "controller", componentType: "arduino-uno", purpose: "The controller runs setup() once and loop() repeatedly." };
  var led = { role: "indicator", componentType: "led", purpose: "The LED turns electrical output into visible light." };
  var resistor = { role: "limiter", componentType: "resistor", props: { ohms: "220" }, purpose: "A resistor in series limits LED current." };
  var ledWires = [
    { from: { role: "controller", terminal: "D13" }, to: { role: "indicator", terminal: "A" }, why: "D13 drives the LED anode, its positive terminal." },
    { from: { role: "indicator", terminal: "K" }, to: { role: "limiter", terminal: "1" }, why: "LED current returns through this series resistor." },
    { from: { role: "limiter", terminal: "2" }, to: { role: "controller", terminal: "GND" }, why: "Ground completes the current path back to the controller." }
  ];
  T.starters = [
    { projectId: "teacher-led-blink", projectName: "LED Blink", difficulty: "Beginner", behavior: "blink",
      objectives: ["Identify LED polarity and current limiting", "Use digital outputs and delay()"],
      expectedBehavior: "The LED repeatedly turns on and off.",
      parts: [board, led, resistor], connections: ledWires,
      code: { sketch: "void setup() {\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(500);\n  digitalWrite(13, LOW);\n  delay(500);\n}\n" } },
    { projectId: "teacher-button-led", projectName: "Button-controlled LED", difficulty: "Beginner", behavior: "button-led",
      objectives: ["Read an input with INPUT_PULLUP", "Use a condition to control an LED"],
      expectedBehavior: "Press the button to turn the LED on; release it to turn the LED off.",
      parts: [board, led, resistor, { role: "button", componentType: "pushbutton", purpose: "The button connects the input to ground when pressed." }],
      connections: ledWires.concat([
        { from: { role: "controller", terminal: "D2" }, to: { role: "button", terminal: "1a" }, why: "D2 reads the button. INPUT_PULLUP keeps an open input HIGH." },
        { from: { role: "button", terminal: "2a" }, to: { role: "controller", terminal: "GND" }, why: "Pressing the button connects D2 to ground, making the input LOW." }
      ]),
      code: { sketch: "void setup() {\n  pinMode(13, OUTPUT);\n  pinMode(2, INPUT_PULLUP);\n}\n\nvoid loop() {\n  digitalWrite(13, digitalRead(2) == LOW ? HIGH : LOW);\n  delay(20);\n}\n" } },
    { projectId: "teacher-servo", projectName: "Servo Movement", difficulty: "Beginner", behavior: "servo",
      objectives: ["Connect actuator power, ground, and signal", "Command two servo angles"],
      expectedBehavior: "The servo alternates between commanded angles of 0° and 90°.",
      parts: [board, { role: "servo", componentType: "servo", purpose: "The servo receives an angle command on its signal wire." }],
      connections: [
        { from: { role: "controller", terminal: "5V" }, to: { role: "servo", terminal: "VCC" }, why: "Provides the simulated servo supply. Real servos may need a separate suitable supply." },
        { from: { role: "controller", terminal: "GND" }, to: { role: "servo", terminal: "GND" }, why: "A shared ground gives power and control signals a common reference." },
        { from: { role: "controller", terminal: "D9" }, to: { role: "servo", terminal: "SIG" }, why: "The sketch sends servo position commands through D9." }
      ],
      code: { sketch: "#include <Servo.h>\nServo arm;\nvoid setup() {\n  arm.attach(9);\n}\n\nvoid loop() {\n  arm.write(0);\n  delay(500);\n  arm.write(90);\n  delay(500);\n}\n" } }
  ];
  T.lessonInfo = function (plan) {
    return { difficulty: plan.difficulty || "Guided project",
      objectives: plan.objectives && plan.objectives.length ? plan.objectives : ["Identify the parts and their terminals", "Build and check the planned connections"],
      expected: plan.expectedBehavior || "Recreate the planned circuit. Runtime behavior requires observation in the simulator.",
      prerequisites: "Place components, select pins, and open the Inspector." };
  };
  T.stepLearning = function (step) {
    if (!step) return null;
    var questions = {
      component: ["What should you identify before wiring a new component?", ["Its terminals and purpose", "Only its color", "Only its position"], 0],
      configure: ["Why do component settings matter?", ["They only change the drawing", "They can change circuit behavior", "They always improve performance"], 1],
      wire: ["What determines whether a wire connects the intended points?", ["Its color alone", "Its length", "The component and terminal at both ends"], 2],
      validate: ["Does correct wiring prove that the sketch behaves as intended?", ["Yes, always", "No; runtime behavior needs testing", "Only if all wires are red"], 1],
      code: ["Which Arduino function repeats while the program runs?", ["setup()", "loop()", "pinMode()"], 1],
      simulate: ["What does starting a simulation prove?", ["The whole project is correct", "Real hardware will behave identically", "The runtime started; outputs still need checking"], 2]
    };
    var q = questions[step.kind];
    if (step.kind === "wire" && /GND/.test(step.connection.from.terminal + " " + step.connection.to.terminal)) q = ["Why does this circuit need a ground connection?", ["It provides a shared reference and return path", "It makes every input HIGH", "It replaces the power supply"], 0];
    return q ? { question: q[0], options: q[1], answer: q[2],
      observe: step.kind === "wire" ? "Both highlighted terminals should be joined by one connection."
        : step.kind === "code" ? "Match the sketch's pin numbers to the actual wiring."
        : step.kind === "simulate" ? "Watch outputs and try the input controls; running alone is not proof of correctness."
        : "Check this change on the canvas before moving to the next step." } : null;
  };
  T.codeSections = function (sketch) {
    var lines = String(sketch || "").split("\n"), setup = lines.findIndex(function (l) { return /^\s*void\s+setup\s*\(/.test(l); }), loop = lines.findIndex(function (l) { return /^\s*void\s+loop\s*\(/.test(l); });
    if (setup < 0 || loop <= setup) return [{ title: "Sketch", note: "Read the sketch and match its pin numbers to your wiring.", code: sketch }];
    return [
      { title: "1 · Pins and libraries", note: "Declarations name the connections and devices used by the sketch.", code: lines.slice(0, setup).join("\n") },
      { title: "2 · setup(): configure once", note: "Set pin modes and initialize devices before the repeating logic begins.", code: lines.slice(setup, loop).join("\n") },
      { title: "3 · loop(): repeat and respond", note: "Read inputs, decide what to do, and update outputs. Delays affect when the next change occurs.", code: lines.slice(loop).join("\n") }
    ].filter(function (s) { return s.code.trim(); });
  };
  T.preflight = function (plan) {
    if (!plan.code || !plan.code.sketch.trim()) return { ok: true, message: "No sketch is included in this lesson." };
    if (!window.NXSim || !window.NXSim.ArduinoRuntime) return { ok: false, message: "The simulator runtime has not loaded." };
    try {
      var sim = new window.NXSim.Simulator();
      var rt = new window.NXSim.ArduinoRuntime(sim);
      var program = rt.compile(plan.code.sketch);
      if (!program.setup && !program.loop) throw new Error("Include setup() or loop().");
      return { ok: true, message: "The sketch compiles in this simulator. Behavior is checked separately." };
    } catch (e) { return { ok: false, message: "The lesson sketch needs a correction: " + e.message }; }
  };
  T.checkBehavior = function (plan, snapshot, roles) {
    if (!["blink", "button-led", "servo"].includes(plan.behavior)) return { status: "unverified", message: "No automated behavior test is defined for this project. Try its inputs and observe the outputs." };
    try {
      function observe(pressed) {
        var components = T.copy(snapshot.components), byId = Object.create(null), samples = [];
        components.forEach(function (c) { c.state = {}; byId[c.id] = c; });
        if (plan.behavior === "button-led") {
          if (!byId[roles.button] || byId[roles.button].type !== "pushbutton") throw new Error("The lesson button is missing.");
          byId[roles.button].props.pressed = pressed;
        }
        var target = byId[roles[plan.behavior === "servo" ? "servo" : "indicator"]];
        if (!target || target.type !== (plan.behavior === "servo" ? "servo" : "led")) throw new Error("The expected output component is missing.");
        var sim = new window.NXSim.Simulator(); sim.attach(components, T.copy(snapshot.wires)); sim.evaluate();
        var rt = new window.NXSim.ArduinoRuntime(sim); rt._limitations = {};
        var program = rt.compile(snapshot.code), phase = program.setup ? "setup" : "loop";
        if (!program.loop) throw new Error("A repeating loop() is required for this behavior check.");
        var gen = phase === "setup" ? program.setup() : program.loop();
        for (var i = 0; i < 1200 && rt.virtual <= 3000; i++) {
          var next = gen.next();
          sim.evaluate();
          samples.push(plan.behavior === "servo" ? (target.state.commanded ? target.state.angle : null) : target.state.on);
          if (next.done) { phase = "loop"; gen = program.loop(); rt.virtual += 1; }
          else rt.virtual += next.value && next.value.t === "delay" ? next.value.ms : 1;
        }
        return samples;
      }
      var pass;
      if (plan.behavior === "button-led") pass = [false, true, false].every(function (pressed) { return observe(pressed).slice(-5).every(function (on) { return on === pressed; }); });
      else {
        var readings = observe(false);
        pass = plan.behavior === "servo" ? readings.includes(0) && readings.includes(90) : readings.includes(true) && readings.includes(false) && readings.filter(function (v, i) { return i && v !== readings[i - 1]; }).length >= 3;
      }
      return { status: pass ? "passed" : "failed", message: pass
        ? "The isolated simulator observed the expected behavior: " + plan.expectedBehavior
        : "The simulated output did not meet this lesson's expected behavior. Check the sketch and wiring, then test again." };
    } catch (e) { return { status: "failed", message: "Behavior check could not pass: " + e.message }; }
  };
})();
