/* ============================================================
   NEXORA · Screen / Robotic Lab controller
   Canvas rendering, drag & drop, wiring, inspector, and the
   run loop that drives the real simulation engine.
   Only changed elements are touched on drag/tick (no full
   re-render) to keep large circuits smooth.
   ============================================================ */

(function () {
  "use strict";

  var SVGNS = "http://www.w3.org/2000/svg";
  var WIRE_COLORS = ["#ff6b81", "#2fd2f2", "#3dd68c", "#ffc94d", "#b78cff", "#8d94a3"];

  /* Live artwork is refreshed by change detection, not by a
     hard-coded list of roles. The previous allow-list omitted
     `motor-driver`, `temp`, `dht11`, `seven-seg`, `matrix` and
     `neopixel`, so those parts rendered once and then froze —
     the L298N channel readout never changed and a 7-segment
     display never lit. */
  var liveSigCache = {};

  function liveSig(comp) {
    var s = "";
    var st = comp.state || {};
    for (var k in st) {
      var v = st[k];
      s += k + "=" + (v && typeof v === "object" ? JSON.stringify(v) : v) + ";";
    }
    var pr = comp.props || {};
    for (var k2 in pr) s += k2 + "=" + pr[k2] + ";";
    return s;
  }

  var S, lib, sim, runtime, ed, serial;
  var view = { x: 60, y: 40, k: 0.8 };
  var snap = true;
  var wiring = null;
  var dragging = null;
  var panning = null;
  var marquee = null;
  var netColors = false;
  var colorIdx = 0;
  var els = {};
  var frame = null;
  var clipboard = null;
  var justDragged = false;

  /* ---------- wire interaction state ----------

     `selectedWire` holds a wire ID, and is the ONE source of truth for
     "a wire is selected". It is deliberately NOT stored in
     `S.state.selection`, which stays a list of COMPONENT ids: the two
     selections are mutually exclusive, and keeping them in separate
     slots means neither can be misread as the other. `renderInspector`
     switches on this first.

     `wireGesture` records a press that began on a terminal. A press and
     release with no movement in between must still create a wire (that
     is the documented "click two pins" flow), so the press cannot be
     the thing that opens a connection — the RELEASE has to do it. This
     flag is what tells the release handler that it owns the gesture. */
  var selectedWire = null;
  var wireGesture = null;
  /* Set while dragging an end of an EXISTING wire off its terminal. */
  var endpointDrag = null;
  /* True while a component is being dragged. A stored route is absolute
     canvas coordinates, so the moment a part moves those coordinates
     describe a path the wire no longer takes — and its first point would
     detach from the terminal it is supposed to sit on. While this is
     set, routed wires fall back to the draped curve, which is always
     valid because it is derived from the terminals. The routes are
     recomputed once, on release. */
  var routingSuspended = false;
  /* Last signature the wire decoration layer was built from, so a
     simulation tick does not rebuild junction dots that cannot have
     changed. See fxSignature(). */
  var lastFxSig = null;

  /* ============================================================
     Example circuits
     ------------------------------------------------------------
     Each one is a complete, correctly wired project with a sketch
     that runs in the simulator. They are the fastest way to see how
     a real build goes together, and they double as regression
     fixtures: if the engine or a pin map changes, one of these
     stops working.
     ============================================================ */

  function exProject(name, components, wires, code) {
    return { name: name, components: components, wires: wires, code: code, updated: 0 };
  }
  function exComp(id, type, x, y, props) {
    return { id: id, type: type, x: x, y: y, rot: 0, props: props || {}, state: {} };
  }
  function exWire(id, ac, ap, bc, bp, color) {
    return { id: id, a: { comp: ac, pin: ap }, b: { comp: bc, pin: bp }, color: color || "#6a63ff" };
  }

  var C_LED = "#ffc94d", C_GND = "#8d94a3", C_SIG = "#2fd2f2", C_PWR = "#ff6b81";

  var EXAMPLES = [
    {
      name: "Blink an LED",
      note: "The first circuit everyone builds: D13 → 220 Ω → LED → GND.",
      project: exProject("Blink an LED",
        [
          exComp("b-ard", "arduino-uno", 120, 300),
          exComp("b-res", "resistor", 520, 210, { ohms: "220" }),
          exComp("b-led", "led", 660, 160, { color: "Red", vf: 2 })
        ],
        [
          exWire("b-w1", "b-ard", "D13", "b-res", "1", C_LED),
          exWire("b-w2", "b-res", "2", "b-led", "A", C_PWR),
          exWire("b-w3", "b-led", "K", "b-ard", "GND", C_GND)
        ],
        "// Blink an LED on pin 13.\n" +
        "// Wire: D13 -> 220 ohm -> LED anode, LED cathode -> GND\n\n" +
        "int led = 13;\n\n" +
        "void setup() {\n" +
        "  pinMode(led, OUTPUT);\n" +
        "  Serial.begin(9600);\n" +
        "  Serial.println(\"NEXORA sim ready\");\n" +
        "}\n\n" +
        "void loop() {\n" +
        "  digitalWrite(led, HIGH);\n" +
        "  Serial.println(\"LED on\");\n" +
        "  delay(700);\n" +
        "  digitalWrite(led, LOW);\n" +
        "  Serial.println(\"LED off\");\n" +
        "  delay(700);\n" +
        "}\n")
    },
    {
      name: "Traffic light",
      note: "Three LEDs on D9, D10, D11 sequenced like a real junction.",
      project: exProject("Traffic Light",
        [
          exComp("t-ard", "arduino-uno", 120, 320),
          exComp("t-r1", "resistor", 500, 150, { ohms: "220" }),
          exComp("t-r2", "resistor", 500, 250, { ohms: "220" }),
          exComp("t-r3", "resistor", 500, 350, { ohms: "220" }),
          exComp("t-l1", "led", 640, 110, { color: "Red", vf: 2 }),
          exComp("t-l2", "led", 640, 210, { color: "Yellow", vf: 2 }),
          exComp("t-l3", "led", 640, 310, { color: "Green", vf: 2 })
        ],
        [
          exWire("t-w1", "t-ard", "D9", "t-r1", "1", C_LED),
          exWire("t-w2", "t-r1", "2", "t-l1", "A", C_PWR),
          exWire("t-w3", "t-l1", "K", "t-ard", "GND", C_GND),
          exWire("t-w4", "t-ard", "D10", "t-r2", "1", C_LED),
          exWire("t-w5", "t-r2", "2", "t-l2", "A", C_PWR),
          exWire("t-w6", "t-l2", "K", "t-ard", "GND", C_GND),
          exWire("t-w7", "t-ard", "D11", "t-r3", "1", C_LED),
          exWire("t-w8", "t-r3", "2", "t-l3", "A", C_PWR),
          exWire("t-w9", "t-l3", "K", "t-ard", "GND", C_GND)
        ],
        "// Traffic light on D9 (red), D10 (amber), D11 (green)\n\n" +
        "int redPin = 9;\n" +
        "int amberPin = 10;\n" +
        "int greenPin = 11;\n\n" +
        "void setup() {\n" +
        "  pinMode(redPin, OUTPUT);\n" +
        "  pinMode(amberPin, OUTPUT);\n" +
        "  pinMode(greenPin, OUTPUT);\n" +
        "  Serial.begin(9600);\n" +
        "}\n\n" +
        "void allOff() {\n" +
        "  digitalWrite(redPin, LOW);\n" +
        "  digitalWrite(amberPin, LOW);\n" +
        "  digitalWrite(greenPin, LOW);\n" +
        "}\n\n" +
        "void loop() {\n" +
        "  allOff();\n" +
        "  digitalWrite(redPin, HIGH);\n" +
        "  Serial.println(\"RED\");\n" +
        "  delay(1500);\n" +
        "  allOff();\n" +
        "  digitalWrite(amberPin, HIGH);\n" +
        "  Serial.println(\"AMBER\");\n" +
        "  delay(700);\n" +
        "  allOff();\n" +
        "  digitalWrite(greenPin, HIGH);\n" +
        "  Serial.println(\"GREEN\");\n" +
        "  delay(1500);\n" +
        "}\n")
    },
    {
      name: "Button controls an LED",
      note: "A push button on D2 using the internal pull-up, driving the LED.",
      project: exProject("Button + LED",
        [
          exComp("k-ard", "arduino-uno", 120, 300),
          exComp("k-btn", "pushbutton", 520, 140),
          exComp("k-res", "resistor", 620, 300, { ohms: "220" }),
          exComp("k-led", "led", 760, 250, { color: "Green", vf: 2 })
        ],
        [
          exWire("k-w1", "k-ard", "GND", "k-btn", "1a", C_GND),
          exWire("k-w2", "k-btn", "2a", "k-ard", "D2", C_SIG),
          exWire("k-w3", "k-ard", "D13", "k-res", "1", C_LED),
          exWire("k-w4", "k-res", "2", "k-led", "A", C_PWR),
          exWire("k-w5", "k-led", "K", "k-ard", "GND", C_GND)
        ],
        "// Press the button (D2 to GND) and the LED on D13 lights.\n" +
        "// The internal pull-up keeps D2 HIGH until the button is pressed.\n\n" +
        "int buttonPin = 2;\n" +
        "int ledPin = 13;\n\n" +
        "void setup() {\n" +
        "  pinMode(ledPin, OUTPUT);\n" +
        "  pinMode(buttonPin, INPUT_PULLUP);\n" +
        "  Serial.begin(9600);\n" +
        "}\n\n" +
        "void loop() {\n" +
        "  int down = digitalRead(buttonPin) == LOW;\n" +
        "  digitalWrite(ledPin, down ? HIGH : LOW);\n" +
        "  Serial.println(down ? \"button down\" : \"button up\");\n" +
        "  delay(150);\n" +
        "}\n")
    },
    {
      name: "Light-activated night light",
      note: "An LDR divider on A0 turns the LED on when it gets dark.",
      project: exProject("Night Light",
        [
          exComp("n-ard", "arduino-uno", 120, 320),
          exComp("n-ldr", "ldr", 520, 140, { light: 60 }),
          exComp("n-r10", "resistor", 620, 260, { ohms: "10000" }),
          exComp("n-r220", "resistor", 620, 400, { ohms: "220" }),
          exComp("n-led", "led", 760, 350, { color: "Yellow", vf: 2 })
        ],
        [
          exWire("n-w1", "n-ard", "5V", "n-ldr", "1", C_PWR),
          exWire("n-w2", "n-ldr", "2", "n-ard", "A0", C_SIG),
          exWire("n-w3", "n-ldr", "2", "n-r10", "1", C_SIG),
          exWire("n-w4", "n-r10", "2", "n-ard", "GND", C_GND),
          exWire("n-w5", "n-ard", "D9", "n-r220", "1", C_LED),
          exWire("n-w6", "n-r220", "2", "n-led", "A", C_PWR),
          exWire("n-w7", "n-led", "K", "n-ard", "GND", C_GND)
        ],
        "// Night light: LDR and 10k form a divider read on A0.\n" +
        "// Drag the LDR's light slider down to watch the LED come on.\n\n" +
        "int ldrPin = A0;\n" +
        "int ledPin = 9;\n\n" +
        "void setup() {\n" +
        "  pinMode(ledPin, OUTPUT);\n" +
        "  Serial.begin(9600);\n" +
        "}\n\n" +
        "void loop() {\n" +
        "  int light = analogRead(ldrPin);\n" +
        "  Serial.print(\"light = \");\n" +
        "  Serial.println(light);\n" +
        "  if (light < 500) {\n" +
        "    digitalWrite(ledPin, HIGH);\n" +
        "  } else {\n" +
        "    digitalWrite(ledPin, LOW);\n" +
        "  }\n" +
        "  delay(250);\n" +
        "}\n")
    },
    {
      name: "Ultrasonic distance alarm",
      note: "HC-SR04 on D9/D10 with a piezo buzzer on D8.",
      project: exProject("Distance Alarm",
        [
          exComp("u-ard", "arduino-uno", 120, 300),
          exComp("u-us", "ultrasonic", 540, 120, { distance: 25 }),
          exComp("u-bz", "buzzer", 560, 330)
        ],
        [
          exWire("u-w1", "u-ard", "5V", "u-us", "VCC", C_PWR),
          exWire("u-w2", "u-ard", "D9", "u-us", "TRIG", C_SIG),
          exWire("u-w3", "u-ard", "D10", "u-us", "ECHO", C_SIG),
          exWire("u-w4", "u-ard", "GND", "u-us", "GND", C_GND),
          exWire("u-w5", "u-ard", "D8", "u-bz", "+", C_LED),
          exWire("u-w6", "u-bz", "-", "u-ard", "GND", C_GND)
        ],
        "// Distance alarm: buzzes when something is closer than 20 cm.\n" +
        "// Drag the HC-SR04 distance slider to move the object.\n\n" +
        "int trigPin = 9;\n" +
        "int echoPin = 10;\n" +
        "int buzzerPin = 8;\n\n" +
        "void setup() {\n" +
        "  pinMode(trigPin, OUTPUT);\n" +
        "  pinMode(echoPin, INPUT);\n" +
        "  pinMode(buzzerPin, OUTPUT);\n" +
        "  Serial.begin(9600);\n" +
        "}\n\n" +
        "void loop() {\n" +
        "  digitalWrite(trigPin, HIGH);\n" +
        "  delayMicroseconds(10);\n" +
        "  digitalWrite(trigPin, LOW);\n" +
        "  long duration = pulseIn(echoPin, HIGH);\n" +
        "  int cm = duration / 58;\n" +
        "  Serial.print(cm);\n" +
        "  Serial.println(\" cm\");\n" +
        "  if (cm > 0 && cm < 20) {\n" +
        "    tone(buzzerPin, 1200);\n" +
        "  } else {\n" +
        "    noTone(buzzerPin);\n" +
        "  }\n" +
        "  delay(100);\n" +
        "}\n")
    },
    {
      name: "DC motor with an L298N",
      note: "Arduino logic plus a 9 V motor rail driving a brushed motor.",
      project: exProject("Motor Driver",
        [
          exComp("m-ard", "arduino-uno", 100, 330),
          exComp("m-bat", "battery", 120, 100, { volts: "9" }),
          exComp("m-l298", "l298n", 520, 180),
          exComp("m-motor", "dc-motor", 820, 220)
        ],
        [
          exWire("m-w1", "m-ard", "GND", "m-l298", "GND", C_GND),
          exWire("m-w2", "m-bat", "-", "m-l298", "GND", C_GND),
          exWire("m-w3", "m-ard", "5V", "m-l298", "VCC5", C_PWR),
          exWire("m-w4", "m-bat", "+", "m-l298", "VMOT", C_PWR),
          exWire("m-w5", "m-ard", "D5", "m-l298", "IN1", C_SIG),
          exWire("m-w6", "m-ard", "D6", "m-l298", "IN2", C_SIG),
          exWire("m-w7", "m-l298", "OUT1", "m-motor", "1", C_LED),
          exWire("m-w8", "m-l298", "OUT2", "m-motor", "2", C_LED)
        ],
        "// Spin a DC motor forward, then reverse, then stop.\n" +
        "// The L298N needs its own motor supply on VS (VMOT).\n\n" +
        "int in1 = 5;\n" +
        "int in2 = 6;\n\n" +
        "void setup() {\n" +
        "  pinMode(in1, OUTPUT);\n" +
        "  pinMode(in2, OUTPUT);\n" +
        "  Serial.begin(9600);\n" +
        "}\n\n" +
        "void loop() {\n" +
        "  Serial.println(\"forward\");\n" +
        "  digitalWrite(in1, HIGH);\n" +
        "  digitalWrite(in2, LOW);\n" +
        "  delay(1500);\n" +
        "  Serial.println(\"reverse\");\n" +
        "  digitalWrite(in1, LOW);\n" +
        "  digitalWrite(in2, HIGH);\n" +
        "  delay(1500);\n" +
        "  Serial.println(\"brake\");\n" +
        "  digitalWrite(in1, LOW);\n" +
        "  digitalWrite(in2, LOW);\n" +
        "  delay(1000);\n" +
        "}\n")
    },
    {
      name: "Servo sweep",
      note: "An SG90 sweeping 0° to 180° and back on D9.",
      project: exProject("Servo Sweep",
        [
          exComp("s-ard", "arduino-uno", 120, 300),
          exComp("s-srv", "servo", 560, 200)
        ],
        [
          exWire("s-w1", "s-ard", "5V", "s-srv", "VCC", C_PWR),
          exWire("s-w2", "s-ard", "GND", "s-srv", "GND", C_GND),
          exWire("s-w3", "s-ard", "D9", "s-srv", "SIG", C_LED)
        ],
        "#include <Servo.h>\n\n" +
        "Servo arm;\n\n" +
        "void setup() {\n" +
        "  arm.attach(9);\n" +
        "  Serial.begin(9600);\n" +
        "}\n\n" +
        "void loop() {\n" +
        "  for (int a = 0; a <= 180; a = a + 15) {\n" +
        "    arm.write(a);\n" +
        "    Serial.println(a);\n" +
        "    delay(150);\n" +
        "  }\n" +
        "  for (int a = 180; a >= 0; a = a - 15) {\n" +
        "    arm.write(a);\n" +
        "    Serial.println(a);\n" +
        "    delay(150);\n" +
        "  }\n" +
        "}\n")
    },
    {
      name: "LCD counter",
      note: "A 16×2 I²C LCD on A4/A5 printing a live loop counter.",
      project: exProject("LCD Counter",
        [
          exComp("l-ard", "arduino-uno", 120, 300),
          exComp("l-lcd", "lcd1602", 540, 180)
        ],
        [
          exWire("l-w1", "l-ard", "5V", "l-lcd", "VCC", C_PWR),
          exWire("l-w2", "l-ard", "GND", "l-lcd", "GND", C_GND),
          exWire("l-w3", "l-ard", "A4", "l-lcd", "SDA", C_SIG),
          exWire("l-w4", "l-ard", "A5", "l-lcd", "SCL", C_SIG)
        ],
        "#include <Wire.h>\n" +
        "#include <LiquidCrystal_I2C.h>\n\n" +
        "LiquidCrystal_I2C lcd(0x27, 16, 2);\n" +
        "int count = 0;\n\n" +
        "void setup() {\n" +
        "  lcd.init();\n" +
        "  lcd.backlight();\n" +
        "  Serial.begin(9600);\n" +
        "  lcd.setCursor(0, 0);\n" +
        "  lcd.print(\"NEXORA Robotic\");\n" +
        "}\n\n" +
        "void loop() {\n" +
        "  count = count + 1;\n" +
        "  lcd.setCursor(0, 1);\n" +
        "  lcd.print(\"loops: \");\n" +
        "  lcd.print(count);\n" +
        "  delay(1000);\n" +
        "}\n")
    }
  ];

  function ic(n) { return '<svg class="icon" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  function el(tag, attrs) {
    var e = document.createElementNS(SVGNS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch];
    });
  }

  /* ---------- Geometry ------------------------------------------ */

  function pinPos(comp, pin) {
    var d = lib.get(comp.type);
    var cx = d.w / 2, cy = d.h / 2;
    var a = ((comp.rot || 0) * Math.PI) / 180;
    var dx = pin.x - cx, dy = pin.y - cy;
    return {
      x: comp.x + cx + dx * Math.cos(a) - dy * Math.sin(a),
      y: comp.y + cy + dx * Math.sin(a) + dy * Math.cos(a)
    };
  }

  function findPin(comp, pinId) {
    var d = lib.get(comp.type);
    return d.pins.filter(function (p) { return p.id === pinId; })[0];
  }

  /* ---------- wire routing ------------------------------------------

     All of the actual geometry lives in wire-geometry.js, which is a
     pure module (no DOM, no globals) so it can be exercised in node.
     These three helpers are the only bridge between that module and the
     lab's component model: they answer "where is this wire's end, and
     which way does that terminal face".

     `endDir` applies the component's own rotation to the terminal's
     facing. Two terminals on the same header of a rotated board get the
     same rotated normal, which is what keeps a straight header run
     straight after a rotate. */
  var Geom = window.NXWireGeom;

  /* The router is read lazily rather than captured at module load: this
     file may be evaluated before wire-router.js on a cold cache, and a
     captured `undefined` would disable Smart Rewire for the whole
     session. Every call site goes through this, so there is one place
     that has to be right. */
  function router() { return window.NXWireRoute || null; }
  function routeRadius() {
    var r = router();
    return r && r.RADIUS ? r.RADIUS : 8;
  }
  /* Stored routes are [[x, y], ...]; the geometry module wants points. */
  function routePoints(rt) {
    var out = [];
    for (var i = 0; i < rt.length; i++) out.push({ x: rt[i][0], y: rt[i][1] });
    return out;
  }

  function endPos(comp, pin) { return pinPos(comp, pin); }

  function endDir(comp, pin) {
    var d = lib.get(comp.type);
    return Geom.rotateDir(Geom.faceOf(d, pin), comp.rot || 0);
  }

  /* Resolve one end of a wire to { pos, dir, comp, pin, def } or null if
     the component or pin has gone (a wire can outlive its pin across an
     import or a part swap, and every caller must tolerate that). */
  function resolveEnd(ref) {
    var c = S.current();
    var comp = c.components.filter(function (x) { return x.id === ref.comp; })[0];
    if (!comp) return null;
    var pm = lib.get(comp.type);
    if (!pm) return null;
    var pin = findPin(comp, ref.pin);
    if (!pin) return null;
    return { comp: comp, def: pm, pin: pin, pos: endPos(comp, pin), dir: endDir(comp, pin) };
  }

  /* Route one wire. Returns null when either end is unresolvable.

     A wire that carries a `route` follows that skeleton instead of the
     draped curve. The skeleton's first and last points ARE the two
     terminals, so the wire still attaches exactly where it always did —
     the route only describes the path between them. */
  function route(a, b, w) {
    if (!a || !b) return null;
    var rt = (w && !routingSuspended) ? S.wireRoute(w) : null;
    if (rt) {
      var pts = routePoints(rt);
      return { d: Geom.polyPath(pts, routeRadius()), points: pts, routed: true };
    }
    var controls = Geom.controls(a.pos, b.pos, a.dir, b.dir);
    return {
      d: Geom.wirePath(a.pos, b.pos, a.dir, b.dir),
      controls: controls,
      straight: controls.straight
    };
  }

  /* The geometry of a wire's INTERACTION BAND: the same curve, pulled
     back from each end by the terminal's own hit radius.

     The band sits above the component layer so it can beat a board's hit
     rectangle, which also means it would otherwise beat the terminal the
     wire lands on — and a pin that already has a wire would stop being
     usable. Trimming by exactly the radius the terminal itself uses
     hands that last few units back to the terminal and nothing else.

     A routed wire gets the same treatment on its polyline, so the band
     follows the path that is drawn rather than the chord under it. */
  function routeHit(a, b, w) {
    if (!a || !b) return null;
    var trimA = a.pin && a.pin.hit ? a.pin.hit : 0;
    var trimB = b.pin && b.pin.hit ? b.pin.hit : 0;
    var rt = (w && !routingSuspended) ? S.wireRoute(w) : null;
    if (rt) {
      return { d: Geom.polyPath(routePoints(rt), routeRadius(), { trimA: trimA, trimB: trimB }) };
    }
    return { d: Geom.hitPath(a.pos, b.pos, a.dir, b.dir, { trimA: trimA, trimB: trimB }) };
  }

  /* Stroke width in canvas units for a wire's stored thickness style. */
  function wireWidthOf(w) {
    var t = S.wireThickness(w);
    return t === "thin" ? 2.25 : t === "thick" ? 4.5 : 3;
  }

  /* ---------- Smart Rewire ------------------------------------------

     Turns the router's answer into state. The router never sees the
     simulator and never sees a colour; this never reorders an endpoint,
     never touches a terminal, and writes the whole result in ONE undo
     step. "Rewire the path, never the connection" is enforced by what
     each side is given, not by remembering to be careful.
     ================================================================== */

  /* Everything the router is allowed to know.

     Endpoints and facings come from the same resolvers the renderer
     uses, so a route can only ever be computed against the terminals
     the wire is actually sitting on — there is no second opinion about
     where a wire ends. `smooth` is the shape currently on screen, which
     lets the router decide to leave a wire exactly as it is. */
  function routerInput() {
    var c = S.current();
    if (!c) return { wires: [], boxes: [] };
    var wires = [], boxes = [];

    /* A component's own rectangle is the same for any rotation: the
       renderer rotates about the box centre, so the box a rotated part
       occupies is the box it always occupied. */
    c.components.forEach(function (comp) {
      var d = lib.get(comp.type);
      if (!d) return;
      boxes.push({ comp: comp.id, x: comp.x, y: comp.y, w: d.w, h: d.h });
    });

    c.wires.forEach(function (w) {
      var ea = resolveEnd(w.a), eb = resolveEnd(w.b);
      if (!ea || !eb) return;
      wires.push({
        id: w.id,
        a: { comp: w.a.comp, x: ea.pos.x, y: ea.pos.y, dx: ea.dir.x, dy: ea.dir.y },
        b: { comp: w.b.comp, x: eb.pos.x, y: eb.pos.y, dx: eb.dir.x, dy: eb.dir.y },
        smooth: Geom.samples(ea.pos, eb.pos, ea.dir, eb.dir, 20)
      });
    });
    return { wires: wires, boxes: boxes };
  }

  /* Is the stored route the same path the router just produced? Used to
     answer "was anything actually improved" honestly rather than always
     claiming success. */
  function sameRoute(cur, next) {
    if (!cur || !next) return false;
    if (cur.length !== next.length) return false;
    for (var i = 0; i < cur.length; i++) {
      if (Math.abs(cur[i][0] - next[i].x) > 0.01) return false;
      if (Math.abs(cur[i][1] - next[i].y) > 0.01) return false;
    }
    return true;
  }

  function applySmartRoute(root, opts) {
    opts = opts || {};
    var RT = router();
    var c = S.current();
    if (!RT || !c) return { ok: false, reason: "router-unavailable" };

    var input = routerInput();
    if (!input.wires.length) {
      if (opts.announce) els.hint.textContent = "Nothing wired yet — draw a wire first.";
      return { ok: false, reason: "no-wires" };
    }

    var res = RT.optimize(input.wires, { obstacles: input.boxes });

    /* Count real changes, including a wire that HAD a route and is not
       getting one back — that is a change too, and reporting "already
       optimized" while silently dropping routes would be a lie. */
    var changed = 0;
    c.wires.forEach(function (w) {
      var next = res.routes[w.id];
      if (next) { if (!sameRoute(w.route, next)) changed++; }
      else if (w.route) changed++;
    });

    if (!changed) {
      if (opts.announce) els.hint.textContent = "Wiring already optimized.";
      return { ok: true, changed: 0, result: res };
    }

    /* One transaction for the whole action: undo restores every wire's
       previous path in a single step, not one per wire. */
    S.transaction(function () {
      c.wires.forEach(function (w) {
        var next = res.routes[w.id];
        if (next) S.setWireRoute(w.id, next);
        else if (w.route) S.setWireRoute(w.id, null);
      });
    });

    renderAll(root);
    renderWireFx();
    renderInspector(root);
    evaluateAndPaint(root);

    var leftover = (res.leftover && res.leftover.length) || 0;
    if (opts.announce) {
      var msg = changed === 1 ? "Routed 1 wire." : "Routed " + changed + " wires.";
      if (changed && leftover) {
        msg += leftover === 1
          ? " 1 wire still overlaps — try moving a part."
          : " " + leftover + " wires still overlap — try moving a part.";
      }
      els.hint.textContent = msg;
    }
    return { ok: true, changed: changed, result: res };
  }

  /* Route-on-drop: adopt a route for JUST-made wires, leaving every
     other wire exactly where it is. The optimizer still costs the new
     wires against the whole canvas, but adoption is scoped to `ids`,
     so dropping a wire can never reshuffle finished work. Own undo
     step, honest hint, silent when there is nothing to improve. */
  function applySmartRouteFor(root, ids, opts) {
    opts = opts || {};
    var RT = router();
    var c = S.current();
    if (!RT || !c || !ids || !ids.length) return { ok: false, reason: "no-wires" };
    var input = routerInput();
    var res = RT.optimize(input.wires, { obstacles: input.boxes });
    var changed = 0;
    c.wires.forEach(function (w) {
      if (ids.indexOf(w.id) === -1) return;
      var next = res.routes[w.id];
      if (next) { if (!sameRoute(w.route, next)) changed++; }
      else if (w.route) changed++;
    });
    if (!changed) return { ok: true, changed: 0, result: res };
    S.transaction(function () {
      c.wires.forEach(function (w) {
        if (ids.indexOf(w.id) === -1) return;
        var next = res.routes[w.id];
        if (next) S.setWireRoute(w.id, next);
        else if (w.route) S.setWireRoute(w.id, null);
      });
    });
    renderAll(root);
    renderWireFx();
    renderInspector(root);
    evaluateAndPaint(root);
    if (opts.announce) {
      els.hint.textContent = changed === 1
        ? "Auto-routed 1 wire."
        : "Auto-routed " + changed + " wires.";
    }
    return { ok: true, changed: changed, result: res };
  }

  /* Re-tidy after a component move, but only if the circuit was routed
     to begin with — an unrouted canvas must not silently acquire routes
     because a part was nudged. Silent: this is a repair, not an action
     the user asked for. */
  function refreshRoutes(root) {
    var c = S.current();
    if (!c) return;
    var routed = false;
    for (var i = 0; i < c.wires.length; i++) {
      if (c.wires[i].route) { routed = true; break; }
    }
    if (routed) applySmartRoute(root, { announce: false });
  }

  function toCanvas(evt) {
    var r = els.canvas.getBoundingClientRect();
    return {
      x: (evt.clientX - r.left - view.x) / view.k,
      y: (evt.clientY - r.top - view.y) / view.k
    };
  }

  function applyView() {
    els.viewport.setAttribute("transform", "translate(" + view.x + "," + view.y + ") scale(" + view.k + ")");
    els.gridBg.setAttribute("transform", "translate(" + (view.x % (20 * view.k)) + "," + (view.y % (20 * view.k)) + ") scale(" + view.k + ")");
    els.zoomLabel.textContent = Math.round(view.k * 100) + "%";
    if (els.zoomLabelTb) els.zoomLabelTb.textContent = els.zoomLabel.textContent;
    /* Wires are drawn inside the zoomed viewport, so their 16-unit hit
       band shrinks with the zoom. Below 100% that band stops being a
       comfortable touch target, so flag it and let CSS counter-scale the
       hit path only — the visible stroke must still zoom normally. */
    if (els.canvas) els.canvas.dataset.zoomed = view.k < 1 ? "out" : "in";
  }

  /* ---------- Library ------------------------------------------- */

  /* A component card: the physical part with its connection nodes and
     terminal names, drawn by component-ui.js so the library and the canvas
     cannot disagree about what a part looks like. */
  function thumb(d) {
    var UI = window.NXLabUI;
    if (UI && UI.cardSvg) return UI.cardSvg(d, lib.defaults(d.id), {});
    return '<svg viewBox="' + (-d.w * 0.06) + " " + (-d.h * 0.12) + " " + d.w * 1.12 + " " + d.h * 1.3 + '">' +
      d.svg({ props: lib.defaults(d.id), state: {} }) + "</svg>";
  }

  /* The single library control. Its value is EITHER a view
     ("all" | "favorites" | "recent") OR a category ("cat:<name>"), never
     both — which is what makes the two dimensions impossible to desync.
     The view options live in the markup's own <optgroup>; the category
     options are built here from the real registry. */
  var LIB_VIEWS = [
    { value: "all", label: "All components" },
    { value: "favorites", label: "Favorites" },
    { value: "recent", label: "Recently used" }
  ];
  var CAT_PREFIX = "cat:";

  function renderLibFilter(root) {
    var sel = root.querySelector("#rl-lib-filter");
    var list = root.querySelector("#rl-lib-options");
    if (!sel) return;
    sel.innerHTML =
      '<optgroup label="View">' +
        LIB_VIEWS.map(function (o) {
          return '<option value="' + o.value + '">' + esc(o.label) + "</option>";
        }).join("") +
      "</optgroup>" +
      '<optgroup label="Categories">' +
        lib.cats.map(function (cat) {
          return '<option value="' + CAT_PREFIX + esc(cat) + '">' + esc(cat) + "</option>";
        }).join("") +
      "</optgroup>";
    /* The visible control is a page-rendered dropdown (button + listbox),
       not the native select popup: native option popups are drawn by the
       browser outside the page and break inside element-fullscreen, while
       this list lives in the panel and works in every mode. The native
       select stays hidden as the value holder, so every reader of its
       value keeps working unchanged. */
    if (list) {
      list.innerHTML =
        '<div class="rl-lib-group" aria-hidden="true">View</div>' +
        LIB_VIEWS.map(function (o) {
          return '<button type="button" role="option" aria-selected="false" class="rl-lib-option" data-lib-value="' + o.value + '"><span>' + esc(o.label) + "</span></button>";
        }).join("") +
        '<div class="rl-lib-group" aria-hidden="true">Categories</div>' +
        lib.cats.map(function (cat) {
          return '<button type="button" role="option" aria-selected="false" class="rl-lib-option" data-lib-value="' + CAT_PREFIX + esc(cat) + '"><span>' + esc(cat) + "</span></button>";
        }).join("");
    }
    syncLibFilterLabel(root);
  }

  function syncLibFilterLabel(root) {
    var sel = root.querySelector("#rl-lib-filter");
    var btn = root.querySelector("#rl-lib-select");
    if (!sel || !btn) return;
    var label = sel.options && sel.selectedIndex >= 0 && sel.options[sel.selectedIndex]
      ? sel.options[sel.selectedIndex].text : "All components";
    btn.querySelector("span").textContent = label;
    var list = root.querySelector("#rl-lib-options");
    if (list) {
      Array.prototype.forEach.call(list.querySelectorAll("[data-lib-value]"), function (o) {
        var on = o.getAttribute("data-lib-value") === sel.value;
        o.setAttribute("aria-selected", String(on));
        o.classList.toggle("is-on", on);
      });
    }
  }

  function closeLibFilter(root) {
    var list = root.querySelector("#rl-lib-options");
    var btn = root.querySelector("#rl-lib-select");
    if (list) list.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  function renderLibrary(root, q) {
    var box = root.querySelector("#rl-library");
    var query = q == null ? (root.querySelector("#rl-search").value || "") : q;
    var filterEl = root.querySelector("#rl-lib-filter");
    var filter = filterEl ? filterEl.value : "all";
    var scope = "all", category = "all";
    if (filter === "favorites" || filter === "recent") scope = filter;
    else if (filter.indexOf(CAT_PREFIX) === 0) category = filter.slice(CAT_PREFIX.length);
    var matches = lib.search ? lib.search(query) : lib.list();
    if (category !== "all") matches = matches.filter(function (d) { return d.cat === category; });

    if (scope === "favorites") {
      matches = matches.filter(function (d) { return S.isFavorite(d.id); });
    } else if (scope === "recent") {
      var recentOrder = {};
      S.state.recent.forEach(function (id, i) { recentOrder[id] = i; });
      matches = matches.filter(function (d) { return recentOrder[d.id] !== undefined; });
      matches.sort(function (a, b) { return recentOrder[a.id] - recentOrder[b.id]; });
    }

    var html = "";
    var count = 0;
    lib.cats.forEach(function (cat) {
      var items = matches.filter(function (d) { return d.cat === cat; });
      if (!items.length) return;
      html += '<div class="rl-cat">' + esc(cat) + "</div>";
      items.forEach(function (d) {
        count += 1;
        /* Read the UI layer once, BEFORE anything below uses it. It used to be
           declared four lines further down, which left `UI` undefined at the
           filter below — `!UI` is then true, so the filter kept every pin and
           the breadboard card advertised "400 pins" in the picker, exactly
           what this card is supposed to avoid. `var` hoists the binding but
           not the assignment, so order matters here. */
        var UI = window.NXLabUI;
        /* The card's second line is the component's own value / state —
           the same string the canvas prints above it — falling back to the
           model and pin count for parts that have no configuration. A
           breadboard's 400 sockets are tie points, not terminals, so it
           never claims "400 pins" in the picker. */
        var pins = d.pins.filter(function (p) { return !UI || UI.presented(p); }).length || d.pins.length;
        var live = UI ? UI.metaFor(d, { props: lib.defaults(d.id), state: {} }) : null;
        var meta = live || ((d.model && d.model !== d.name ? d.model + " · " : "") + pins + " pins");
        html += '<div class="rl-part" draggable="true" data-part="' + esc(d.id) + '" tabindex="0" role="button" aria-label="Add ' + esc(d.displayName || d.name) + '" title="' + esc(d.desc) + '">' +
          '<span class="rl-part-thumb">' + thumb(d) + "</span>" +
          '<span class="rl-part-body"><b>' + esc(d.displayName || d.name) + '</b><span class="rl-part-meta">' + esc(meta) + "</span></span>" +
          '<button class="rl-fav' + (S.isFavorite(d.id) ? " is-on" : "") + '" type="button" data-favorite="' + esc(d.id) + '" aria-label="' + (S.isFavorite(d.id) ? "Remove from favorites" : "Add to favorites") + '" title="Favorite"><svg class="icon" aria-hidden="true"><use href="#' + (S.isFavorite(d.id) ? "i-star-filled" : "i-star") + '"/></svg></button>' +
        "</div>";
      });
    });

    var empty = scope === "favorites" ? "No favorites yet. Star a component to keep it here." :
                scope === "recent" ? "No recently used components yet." : "No parts match your search.";
    box.innerHTML = html || '<p class="ws-empty" style="padding:1.5rem">' + empty + "</p>";
    root.querySelector("#rl-lib-count").textContent = count + " parts";
  }

  /* ---------- Canvas rendering ----------------------------------- */

  function renderAll(root) {
    var c = S.current();
    hideTip();                 /* every anchor is about to be replaced */
    els.comps.innerHTML = "";
    els.wires.innerHTML = "";
    if (els.wireHits) els.wireHits.innerHTML = "";
    c.components.forEach(function (comp) { renderComponent(comp); });
    c.wires.forEach(function (w) { renderWire(w); });
    /* `renderAll` is the funnel every mutation passes through — delete,
       rotate, undo, redo, import, clear. Centralising the selection
       invariant here means no individual caller has to remember it, and
       the inspector can never be left pointing at a wire that no longer
       exists or whose terminals have gone away.

       One rule: drop the selection unless BOTH ends still resolve. */
    if (selectedWire) {
      var sw = S.wireById(selectedWire);
      if (!sw || !resolveEnd(sw.a) || !resolveEnd(sw.b)) selectedWire = null;
    }
    renderWireFx();
    updateStatus(root);
    refreshSelection();
    /* Re-apply the highlight to whatever survived, so the selected wire
       keeps its outline across a re-render. */
    if (selectedWire) highlightNetEnds(S.wireById(selectedWire));
  }

  function renderComponent(comp) {
    var d = lib.get(comp.type);
    if (!d) return;
    var g = el("g", {
      class: "rl-comp",
      "data-comp": comp.id,
      transform: "translate(" + comp.x + "," + comp.y + ") rotate(" + (comp.rot || 0) + "," + d.w / 2 + "," + d.h / 2 + ")"
    });

    var visual = el("g", { class: "rl-visual" });
    visual.innerHTML = d.svg(comp);
    g.appendChild(visual);

    /* Live fault state is part of the simulation contract, not inspector-only
       detail.  Keep its marker in a dedicated overlay so every component
       type (including externally registered modules) receives the same clear
       warning without each SVG painter having to duplicate it. */
    g.appendChild(el("g", { class: "rl-component-status", "aria-hidden": "true" }));
    paintFaultBadge(g, d, comp);

    g.appendChild(el("rect", { class: "rl-comp-hit", x: -4, y: -4, width: d.w + 8, height: d.h + 8, rx: 6 }));

    /* Interactive artwork declared by the definition. Rendered after the hit
       rect so it is on top of it and can actually receive the click — the
       artwork itself is `pointer-events: none`. */
    var acts = d.hotspots || [];
    acts.forEach(function (hs) {
      g.appendChild(el("rect", {
        class: "rl-hotspot", x: hs.x, y: hs.y, width: hs.w, height: hs.h, rx: 4,
        "data-board-act": hs.action, "data-comp": comp.id,
        role: "button", "aria-label": hs.label || hs.action
      }));
    });

    var UI = window.NXLabUI;

    /* ---------------------------------------------------------------
       The UI layer
       ---------------------------------------------------------------
       Everything the simulator adds around the hardware: the value /
       state line, the connection nodes, the terminal labels and the
       caption. It is drawn from component-ui.js, which the library tile
       also reads, so one component cannot look like two products in the
       two places — and none of it can be mistaken for the component.
       --------------------------------------------------------------- */
    var terms = UI ? UI.terminals(d) : d.pins.filter(function (p) { return !p.hidden; }).map(function (p) {
      /* Degraded path (component-ui.js failed to load): still respect the
         socket tier, or the breadboard would draw 400 circles on top of its
         own moulded openings and stop being wireable. */
      return { pin: p, x: p.x, y: p.y, r: p.socket ? 3 : 4.2,
               hit: p.hit || (p.socket ? 7 : 9), label: "", lx: null, ly: null,
               size: 9, socket: !!p.socket };
    });
    var zn = UI ? UI.zones(d) : { metaY: -15, captionY: d.h + 30 };
    var meta = UI ? UI.metaFor(d, comp) : null;

    if (meta) {
      var mt = el("text", { class: "rl-comp-meta", x: d.w / 2, y: zn.metaY });
      mt.textContent = meta;
      g.appendChild(mt);
    }

    var pins = el("g", { class: "rl-pins" });
    terms.forEach(function (t) {
      var p = t.pin;
      var pg = el("g", {
        class: t.socket ? "rl-pingroup rl-socket" : "rl-pingroup",
        "data-comp": comp.id, "data-pin": p.id
      });
      /* Focusable, so the pin's information is not mouse-only. A breadboard
         socket is the exception: 400 tab stops would bury the rest of the
         workspace, and its position is already named by the moulded A–J and
         1–30 printing, so it stays mouse/touch-only and carries no label. */
      if (!t.socket) {
        pg.setAttribute("tabindex", "0");
        pg.setAttribute("role", "button");
        pg.setAttribute("aria-label", pinAriaLabel(comp, d, p));
      }
      /* ONE node design for every component: a flat neutral circle centred
         exactly on the lead endpoint. It is a software target, not a washer,
         pad or rivet, so it carries no metal and no shadow. Its radius comes
         from the nearest neighbouring pin, so two nodes can never collide
         however tightly the leads are spaced.

         A socket draws no node at all — the moulded square opening in the
         artwork already IS the socket, and a circle on top of it would read
         as a rivet, which the brief forbids. Only its hit target is drawn. */
      if (!t.socket) {
        pg.appendChild(el("circle", {
          class: "rl-pin", cx: t.x, cy: t.y, r: t.r,
          "data-pin": p.id, "data-comp": comp.id
        }));
      }
      /* The target area is larger than the visible circle; the cap stops it
         from swallowing the terminal beside it. */
      pg.appendChild(el("circle", {
        class: "rl-pin-hit", cx: t.x, cy: t.y, r: t.hit,
        "data-pin": p.id, "data-comp": comp.id
      }));
      pins.appendChild(pg);
    });
    g.appendChild(pins);

    /* Labels last, so a node can never end up on top of one. */
    terms.forEach(function (t) {
      if (!t.label || t.lx == null) return;
      var tx = el("text", {
        class: "rl-pin-label", x: t.lx, y: t.ly, "text-anchor": "middle",
        style: "font-size:" + t.size + "px"
      });
      tx.textContent = t.label;
      g.appendChild(tx);
    });

    /* The caption sits on one baseline for every component — below the
       lowest terminal label, never at a height that depends on how many
       terminals the part happens to have. */
    var lbl = el("text", { class: "rl-comp-label", x: d.w / 2, y: zn.captionY });
    lbl.textContent = UI ? UI.caption(d) : d.name;
    g.appendChild(lbl);

    els.comps.appendChild(g);
    liveSigCache[comp.id] = liveSig(comp);
  }

  /* Synchronise the textual and safety UI around a component after its
     simulated state changes.  The physical SVG is intentionally redrawn
     separately; these overlays are UI and must not be embedded in every
     component definition. */
  function syncLiveChrome(root, d, comp) {
    var UI = window.NXLabUI;
    var meta = UI ? UI.metaFor(d, comp) : null;
    var metaNode = root.querySelector(".rl-comp-meta");
    if (meta) {
      if (!metaNode) {
        var zones = UI ? UI.zones(d) : { metaY: -15 };
        metaNode = el("text", { class: "rl-comp-meta", x: d.w / 2, y: zones.metaY });
        var pins = root.querySelector(".rl-pins");
        if (pins) root.insertBefore(metaNode, pins);
        else root.appendChild(metaNode);
      }
      if (metaNode.textContent !== meta) metaNode.textContent = meta;
    } else if (metaNode) {
      metaNode.remove();
    }
    paintFaultBadge(root, d, comp);
  }

  function paintFaultBadge(root, d, comp) {
    var status = root.querySelector(".rl-component-status");
    if (!status) return;
    var damaged = !!(comp.state && comp.state.damage);
    root.classList.toggle("is-damaged", damaged);
    status.innerHTML = "";
    if (!damaged) return;

    var reason = comp.state.damage.reason || "Simulated component damage";
    var x = Math.max(8, (d.w || 16) - 8);
    status.setAttribute("aria-label", "Fault: " + reason);
    status.innerHTML =
      "<title>Fault: " + esc(reason) + "</title>" +
      '<circle class="rl-fault-badge-ring" cx="' + x + '" cy="8" r="8"/>' +
      '<path class="rl-fault-badge-mark" d="M' + x + ' 3.3v6.1M' + x + ' 12.1h.01"/>';
  }

  /* ============================================================
     Pin information card
     ------------------------------------------------------------
     A pin may carry capabilities (`pwm`, `spi`, `i2c`, `uart`, `adc`,
     `led`, `interrupt`), its MCU port, aliases and a note. When it does,
     hovering it shows those facts instead of just repeating the label.

     Everything here is read from the pin object itself, so any board that
     supplies the same metadata gets the same card — nothing is special-cased
     for the Uno. Components whose pins carry no metadata keep the original
     single-line tip and render exactly as before.

     One card per component instance, moved on hover, rather than one per
     pin: 31 pins × 5 lines would add 150 nodes to every board on the canvas.
     ============================================================ */

  var CAP_LABEL = {
    pwm: "PWM", adc: "Analog in", aref: "Analog reference",
    gnd: "Ground", reset: "Active-low reset", power: "Power"
  };

  function pinFacts(p) {
    var out = [];
    var c = p.capabilities || {};
    if (c.spi) out.push("SPI " + c.spi);
    if (c.i2c) out.push("I²C " + c.i2c);
    if (c.uart) out.push("UART " + c.uart);
    if (c.pwm) out.push("PWM");
    if (c.interrupt) out.push(c.interrupt);
    if (c.led) out.push("Built-in " + c.led + " LED");
    if (c.adc) out.push("ADC");
    if (c.digital) out.push("Also " + c.digital);
    if (c.power) out.push(c.power + (c.max ? " · max " + c.max : ""));
    if (c.gnd) out.push("Ground");
    if (c.reset) out.push("Active-low reset");
    if (c.aref) out.push("Analog reference");
    return out;
  }

  function pinHasCard(p) {
    return !!(p && (p.about || p.mcuPin || (p.aliases && p.aliases.length) ||
      pinFacts(p).length));
  }

  /* An accessible name for a pin, e.g. "5V Relay Module Relay control input".
     The pin's own description is the useful half; the component name stops
     "IN" or "+" being announced on its own with no context. */
  function pinAriaLabel(comp, d, p) {
    var what = p.about || p.logicalName || p.label || p.id;
    return (d.name || "Component") + " " + what;
  }

  /* `hidden` is an HTMLElement IDL property — SVGElement does not have it.
     Writing `card.hidden = true` on a <g> only sets a JS expando: the
     attribute stays absent, the `.rl-pin-card[hidden]` rule never matches,
     and the card is visible from the moment it is created and never hides.
     Always go through the attribute. */
  function setCardHidden(card, on) {
    if (!card) return;
    if (on) card.setAttribute("hidden", "");
    else card.removeAttribute("hidden");
  }

  /* ============================================================
     Pin tooltip
     ------------------------------------------------------------
     One managed tooltip for the whole canvas, owned by one piece of state.
     pin-tooltip.js holds the state machine; this only wires it to the lab's
     own lookups. Keeping it in its own module means the behaviour can be
     driven by a test rather than only by a mouse.
     ============================================================ */

  var tip = null;      /* created in mount(), once the canvas exists */

  function hideTip() { if (tip) tip.hide(); }

  /* The rows a pin tooltip shows: the pin's own name, its port and
     capabilities, and the one-line description. */
  function tipRows(p) {
    var rows = [p.logicalName || p.label || p.id];
    var sub = [];
    if (p.category) sub.push(p.category.charAt(0).toUpperCase() + p.category.slice(1));
    if (p.mcuPin) sub.push(p.mcuPin);
    if (p.aliases && p.aliases.length) sub.push(p.aliases.join(" / "));
    if (sub.length) rows.push(sub.join(" · "));
    rows = rows.concat(pinFacts(p));
    if (p.about) rows.push(p.about);
    return rows.slice(0, 5);
  }

  function tipRowsFor(compId, pinId) {
    var comp = S.component(compId);
    var d = comp && lib.get(comp.type);
    var pin = d && (d.pins || []).filter(function (p) { return p.id === pinId; })[0];
    if (!pin || !pinHasCard(pin)) return null;
    return tipRows(pin);
  }

  /* ---------- Net helpers ------------------------------------------ */

  function netRoot(compId, pinId) {
    if (!sim.circuit) return null;
    return sim.circuit.node(compId, pinId);
  }

  function netColorFor(root) {
    var h = 0;
    var s = String(root);
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
    return "hsl(" + h + " 76% 64%)";
  }

  /* Repaint wire strokes: either the user's own palette or one colour
     per electrical net, which makes shorts and missing links obvious.

     `netColors` is a VIEW toggle. It repaints the stroke but never
     writes to the wire, so switching it off restores the user's own
     colours intact — the stored colour is the one thing the user chose. */
  function applyWireColors() {
    var c = S.current();
    c.wires.forEach(function (w) {
      var path = els.wires.querySelector('[data-wire="' + w.id + '"] .rl-wire');
      if (!path) return;
      if (!netColors) { path.setAttribute("stroke", S.wireColor(w)); return; }
      var root = netRoot(w.a.comp, w.a.pin);
      path.setAttribute("stroke", root === null ? S.wireColor(w) : netColorFor(root));
    });
    /* Sleeve fills follow the same rule, or the marker at a terminal
       would contradict the wire arriving at it. */
    if (els.wireFx) {
      els.wireFx.querySelectorAll(".rl-sleeve").forEach(function (p) {
        p.setAttribute("data-scheme", netColors ? "net" : "user");
      });
    }
    renderWireFx();
  }

  /* Repaint one wire's visual properties without re-routing it. */
  function repaintWire(w) {
    var g = els.wires.querySelector('[data-wire="' + w.id + '"]');
    if (!g) return;
    var line = g.querySelector(".rl-wire");
    if (line) {
      line.setAttribute("stroke", netColors ? netColorFor(netRoot(w.a.comp, w.a.pin)) : S.wireColor(w));
      line.setAttribute("stroke-width", wireWidthOf(w));
    }
    renderWireFx();
  }

  /* Highlight every wire that shares a node with this one, and mark the
     SELECTED wire distinctly from the rest of its net. Two different
     messages: "this is the one you picked" versus "these are all the
     same electrical node". The brief asks for both to be visible at the
     same time without conflating them. */
  function highlightNetEnds(w) {
    if (!w) return;
    var root = netRoot(w.a.comp, w.a.pin);
    var n = 0;
    S.current().wires.forEach(function (x) {
      var path = els.wires.querySelector('[data-wire="' + x.id + '"] .rl-wire');
      if (!path) return;
      var sameNet = root !== null && netRoot(x.a.comp, x.a.pin) === root;
      path.classList.toggle("net-hi", sameNet && x.id !== w.id);
      path.classList.toggle("is-selected", x.id === w.id);
      if (sameNet) n += 1;
    });
    if (n > 1) els.hint.textContent = "Selected — " + n + " wire(s) share this node.";
  }

  /* Clear only the net highlight; the selection class is owned by the
     selection state and is cleared when the selection changes. */
  function clearNetHighlight() {
    els.wires.querySelectorAll(".rl-wire.net-hi").forEach(function (p) {
      p.classList.remove("net-hi");
    });
  }

  /* Drop both highlight classes everywhere. Called when the selection is
     cleared, so a previously selected wire does not keep its outline. */
  function clearWireHighlight() {
    els.wires.querySelectorAll(".rl-wire.net-hi, .rl-wire.is-selected").forEach(function (p) {
      p.classList.remove("net-hi");
      p.classList.remove("is-selected");
    });
  }

  function renderWire(w) {
    var ea = resolveEnd(w.a), eb = resolveEnd(w.b);
    var r = route(ea, eb, w);
    if (!r) return;

    var g = el("g", { "data-wire": w.id });
    /* The VISIBLE stroke stays down here, below the components, so no part
       is ever covered by a wire. */
    var line = el("path", {
      class: "rl-wire" + (r.straight ? " rl-wire-straight" : ""),
      d: r.d,
      stroke: S.wireColor(w),
      "stroke-width": wireWidthOf(w)
    });
    g.appendChild(line);
    els.wires.appendChild(g);

    /* The INTERACTION band goes to the layer above the components. Paint
       order is hit order in SVG, so a band left down here would be tested
       before every `.rl-comp-hit` rectangle and a wire running across a
       board would only be clickable in the gap beside it (measured: 9/21
       points). It is also trimmed at both ends so it does not steal the
       terminal it lands on — see routeHit() and the note in the CSS. */
    if (els.wireHits) {
      var rh = routeHit(ea, eb, w);
      if (rh) {
        els.wireHits.appendChild(el("path", {
          class: "rl-wire-hit", d: rh.d, "data-wire": w.id
        }));
      }
    }
  }

  /* ---------- wire decoration layer (drawn ABOVE components) --------

     Wires route under the parts so their bodies stay readable, but the
     part of a wire that is actually interesting — where it lands — must
     not be buried. This layer sits above #rl-components and carries
     only small markers:

       · a colour core in each connected terminal, centred on the node
         and painted in the landing wire's colour
       · a junction dot where three or more wires share a net
       · grab handles on the selected wire's two ends

     It is rebuilt only when the set of connections changes, never per
     animation frame, so it costs nothing while dragging. */
  function ringPoint(cx, cy, r, a) {
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  }

  /* --- endpoint cores: one per terminal, deduped ---
     Build a terminal-keyed index first, so a terminal carrying three
     wires still gets exactly one core and we never render a marker
     twice for the same hole. */
  function wireEndKey(ref) { return ref.comp + "\u0000" + ref.pin; }

  function renderWireFx() {
    if (!els.wireFx) return;
    /* Stamp the signature this build corresponds to, so the guard in
       evaluateAndPaint() knows the layer is current however it was
       reached. Owning the stamp here rather than at the ~14 call sites
       means a new caller cannot forget it and leave the dots stale. */
    lastFxSig = fxSignature(S.current());
    els.wireFx.innerHTML = "";
    var c = S.current();

    /* --- endpoint cores: one per terminal, deduped ---
       Build a terminal-keyed index first, so a terminal carrying three
       wires still gets exactly one core and we never render a marker
       twice for the same hole. */
    var UI = window.NXLabUI;
    var byTerminal = {};
    var refOfTerminal = {};
    c.wires.forEach(function (w) {
      [w.a, w.b].forEach(function (ref) {
        var key = wireEndKey(ref);
        if (!byTerminal[key]) { byTerminal[key] = []; refOfTerminal[key] = ref; }
        byTerminal[key].push(w);
      });
    });

    Object.keys(byTerminal).forEach(function (key) {
      var wires = byTerminal[key];
      var end = resolveEnd(refOfTerminal[key]);
      if (!end) return;
      /* The core sits centred on the node and takes the colour of the
         first wire landing here, so the pin reads in the wire's own
         colour. Where several wires meet, the junction dot drawn after
         this carries the "these are one node" message on top of it.
         The core stays inside the node's outline: a socket's moulded
         opening keeps its shape with only its centre filled. */
      var coreR = 3;
      if (UI && UI.nodeRadius) {
        coreR = Math.max(2.4, Math.min(5.5, UI.nodeRadius(end.def, end.pin) - 1.5));
      }
      var g = el("g", { class: "rl-fx-sleeve" });
      g.appendChild(el("circle", {
        class: "rl-sleeve",
        cx: end.pos.x, cy: end.pos.y, r: coreR,
        fill: S.wireColor(wires[0])
      }));
      els.wireFx.appendChild(g);
    });

    /* --- junction dots: where TWO OR MORE WIRES LAND ON ONE POINT -----

       A dot is a claim that these wires are electrically one node, and it
       has to be drawn exactly where that is visually ambiguous: the same
       spot. So the test is per TERMINAL, not per net — a net spanning two
       distant terminals is just a wire, and dotting its ends would claim a
       junction at each of two pins joined by an ordinary link. That is the
       "crossing wires must not look connected" rule read the other way
       round: pins that ARE joined, but by a single wire, must not look
       like a bus either.

       Condition: this terminal exists, and 2+ wires share it. Terminals
       that a component shorts internally (a breadboard strip) are a
       separate question and are not dotted here — no wire crosses there. */
    if (sim.circuit) {
      Object.keys(byTerminal).forEach(function (key) {
        if (byTerminal[key].length < 2) return;   /* one wire is not a junction */
        var end = resolveEnd(refOfTerminal[key]);
        if (!end) return;
        els.wireFx.appendChild(el("circle", {
          class: "rl-junction", cx: end.pos.x, cy: end.pos.y, r: 3.4
        }));
      });
    }

    /* --- grab handles on the selected wire --------------------------- */
    if (selectedWire) {
      var sel = S.wireById(selectedWire);
      if (sel) {
        [["a", sel.a], ["b", sel.b]].forEach(function (pair) {
          var end = resolveEnd(pair[1]);
          if (!end) return;
          els.wireFx.appendChild(el("circle", {
            class: "rl-endpoint-handle",
            cx: end.pos.x, cy: end.pos.y, r: 6.5,
            "data-wire-end": pair[0], "data-wire": sel.id
          }));
        });
      }
    }
  }

  /* Only re-path wires touching a moved component. Routing depends on
     the endpoint POSITIONS and each terminal's facing, so a move changes
     both ends of its own wires but leaves every other wire's geometry
     untouched — which is why this is scoped by component rather than
     re-rendering the whole circuit on every drag frame. */
  function updateWiresFor(compId) {
    var c = S.current();
    c.wires.forEach(function (w) {
      if (w.a.comp !== compId && w.b.comp !== compId) return;
      var g = els.wires.querySelector('[data-wire="' + w.id + '"]');
      if (!g) return;
      var r = route(resolveEnd(w.a), resolveEnd(w.b), w);
      if (!r) return;
      g.querySelectorAll("path").forEach(function (p) { p.setAttribute("d", r.d); });
      var line = g.querySelector(".rl-wire");
      if (line) line.classList.toggle("rl-wire-straight", !!r.straight);
      /* The interaction band is a second copy of the same geometry in a
         different layer; it goes stale the moment the wire moves. */
      if (els.wireHits) {
        var hit = els.wireHits.querySelector('[data-wire="' + w.id + '"]');
        var rh2 = hit ? routeHit(resolveEnd(w.a), resolveEnd(w.b), w) : null;
        if (hit && rh2) hit.setAttribute("d", rh2.d);
      }
    });
  }

  function refreshSelection() {
    els.comps.querySelectorAll(".rl-comp").forEach(function (g) {
      g.classList.toggle("selected", S.state.selection.indexOf(g.dataset.comp) !== -1);
    });
  }

  /* Re-draw only the artwork of components whose props or state changed */
  function repaintLive() {
    var c = S.current();
    c.components.forEach(function (comp) {
      var d = lib.get(comp.type);
      if (!d || !d.svg) return;
      var sig = liveSig(comp);
      if (liveSigCache[comp.id] === sig) return;
      liveSigCache[comp.id] = sig;
      var root = els.comps.querySelector('[data-comp="' + comp.id + '"]');
      var g = root && root.querySelector(".rl-visual");
      if (g) g.innerHTML = d.svg(comp);
      if (root) syncLiveChrome(root, d, comp);
    });
  }

  /* Pin and wire state is only written to the DOM when it actually
     changes. On a breadboard-sized circuit this is the difference
     between a few writes per frame and several hundred.

     Two separate meanings, deliberately split:
       .connected on a pin = STRUCTURAL: a wire lands on this terminal.
         It answers "is this pin used?" at a glance, on dead nets too.
       .live on a wire = ELECTRICAL: the net currently carries voltage.
     The old code drove the pin ring from voltage, so unwired supply
     pins glowed with nothing on them while wired-but-floating nets
     showed nothing — exactly backwards. */
  function paintNets() {
    if (!sim.circuit) return;
    var c = S.current();
    var wired = {};
    c.wires.forEach(function (w) {
      wired[w.a.comp + "\u0000" + w.a.pin] = true;
      wired[w.b.comp + "\u0000" + w.b.pin] = true;
    });
    els.comps.querySelectorAll(".rl-pin").forEach(function (p) {
      var on = !!wired[p.dataset.comp + "\u0000" + p.dataset.pin];
      if (p.__wired !== on) { p.__wired = on; p.classList.toggle("connected", on); }
    });
    c.wires.forEach(function (w) {
      var g = els.wires.querySelector('[data-wire="' + w.id + '"] .rl-wire');
      if (!g) return;
      var v = sim.voltageAt(sim.circuit.node(w.a.comp, w.a.pin));
      var on = v !== null && v > 2.5;
      if (g.__live !== on) { g.__live = on; g.classList.toggle("live", on); }
    });
  }

  /* ---------- Inspector -------------------------------------------- */

  /* ---------- Inspector --------------------------------------------
     Three states, and the panel is rebuilt from scratch on every switch
     so a stale component can never be shown next to a wire: a selected
     WIRE wins, then a selected component, then the empty hint. Wire
     selection is deliberately checked first because the two are
     mutually exclusive at the interaction layer, and this order makes
     that invariant explicit rather than implied. */
  function renderInspector(root) {
    var box = root.querySelector("#rl-inspector");

    if (selectedWire) {
      var w = S.wireById(selectedWire);
      if (w) { renderWireInspector(root, box, w); return; }
      selectedWire = null;
    }

    var id = S.state.selection[0];
    var comp = id ? S.component(id) : null;

    if (!comp) {
      box.innerHTML =
        '<div class="rl-insp-empty">' +
        '<span class="rl-insp-empty-art" aria-hidden="true">' +
        '<svg viewBox="0 0 96 96"><path d="M20 14l1.2 3.2 3.2 1.2-3.2 1.2L20 23l-1.2-3.4-3.2-1.2 3.2-1.2z" class="art-spark"/>' +
        '<path d="M76 20l1 2.6 2.6 1-2.6 1L76 27l-1-2.4-2.6-1 2.6-1z" class="art-spark"/>' +
        '<path d="M18 66l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" class="art-spark"/>' +
        '<path d="M78 68l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" class="art-spark"/>' +
        '<rect x="32" y="32" width="32" height="32" rx="8" class="art-chip"/>' +
        '<rect x="42" y="42" width="12" height="12" rx="3" class="art-chip"/>' +
        '<path d="M40 32V24M48 32V24M56 32V24M40 72v8M48 72v8M56 72v8M32 40H24M32 48H24M32 56H24M64 40h8M64 48h8M64 56h8" class="art-pins"/>' +
        "</svg></span>" +
        "<b>No component selected</b>" +
        "<p>Select a component on the canvas to inspect its properties, pins, and live values.</p>" +
        '<div class="rl-insp-empty-card">' +
        '<div><span class="rl-insp-empty-tile is-blue">' + ic("arrow-up-right") + "</span>" +
        "<span><b>Inspect properties</b><small>View and edit component properties.</small></span></div>" +
        '<div><span class="rl-insp-empty-tile is-green">' + ic("git-branch") + "</span>" +
        "<span><b>Check pins</b><small>Explore input and output connections.</small></span></div>" +
        '<div><span class="rl-insp-empty-tile is-purple">' + ic("motion") + "</span>" +
        "<span><b>Monitor live values</b><small>See real-time data and signals.</small></span></div>" +
        "</div>" +
        '<div class="rl-insp-empty-tip"><span>' + ic("lightbulb") + "</span><p><b>Tip:</b> Click any component to get started.</p></div>" +
        "</div>";
      return;
    }

    var d = lib.get(comp.type);
    /* Card 1 — overview: artwork, name + pills, description, identity. */
    var html =
      '<div class="rl-insp-card rl-insp-overview"><span class="rl-insp-photo">' + thumb(d) + "</span>" +
      '<div class="rl-insp-title"><b>' + d.name + '</b><span class="rl-insp-pills">' +
      '<span class="rl-pill rl-pill-accent">' + d.cat + "</span>" +
      '<span class="rl-pill">' + (comp.rot || 0) + "°</span></span></div>" +
      '<p class="rl-insp-desc">' + esc(d.desc) + "</p>" +
      '<div class="rl-insp-identity">' +
      '<div>' + ic("box") + "<span>Type</span><b>" + esc(d.type) + "</b></div>" +
      '<div>' + ic("cpu") + "<span>Model</span><b>" + esc(d.model) + "</b></div>" +
      '<div>' + ic("shield") + "<span>Manufacturer</span><b>" + esc(d.manufacturer) + "</b></div>" +
      "</div></div>";

    /* Card 2 — properties. Markup per control is unchanged: the wiring
       below binds on [data-prop]/[data-val], not on these wrappers. */
    var propsHtml = "";
    (d.props || []).forEach(function (p) {
      var val = comp.props[p.key];
      propsHtml += '<div class="rl-prop">';
      if (p.type === "select") {
        propsHtml += "<label>" + p.label + "</label><select data-prop=\"" + p.key + "\">" +
          p.options.map(function (o) {
            return '<option value="' + o + '"' + (String(val) === String(o) ? " selected" : "") + ">" +
              o + (p.unit ? " " + p.unit : "") + "</option>";
          }).join("") + "</select>";
      } else if (p.type === "range") {
        propsHtml += "<label>" + p.label + ' <span class="v" data-val="' + p.key + '">' + val + (p.unit || "") + "</span></label>" +
          '<input type="range" data-prop="' + p.key + '" min="' + p.min + '" max="' + p.max + '" step="' + p.step + '" value="' + val + '">';
      } else if (p.type === "number") {
        propsHtml += "<label>" + p.label + (p.unit ? " (" + p.unit + ")" : "") + "</label>" +
          '<input type="number" data-prop="' + p.key + '" min="' + p.min + '" max="' + p.max + '" step="' + p.step + '" value="' + val + '">';
      } else if (p.type === "bool") {
        propsHtml += '<label class="rl-toggle"><input type="checkbox" data-prop="' + p.key + '"' + (val ? " checked" : "") + "> " + p.label + "</label>";
      }
      propsHtml += "</div>";
    });
    if (propsHtml) html += '<div class="rl-insp-card"><h4 class="rl-insp-card-title">Properties</h4>' + propsHtml + "</div>";

    /* Card 3 — live pin table, grouped by pin family. Sockets are excluded:
       the breadboard would otherwise print 400 identical rows, and every
       one of them is the same "—" until the user actually wires something
       to it.

       ORDER IS LOAD-BEARING: the per-frame live updater flattens with the
       same groupPins() helper, so DOM row i always matches pin i.

       `UI` must be re-read here — this function has no ambient `UI`. */
    var UI = window.NXLabUI;
    var cur = S.current();
    var pinGroups = groupPins(d.pins.filter(function (p) { return !UI || UI.presented(p); }));
    html += '<div class="rl-insp-card"><h4 class="rl-insp-card-title">Pins &amp; live values</h4>';
    /* Legend lives at the top of its own section, so the pin family
       colours are explained before the first pin row that uses them.
       Icon only, no title text: the five colour keys alone read as the
       key, which keeps Ground on the same row instead of wrapping. */
    html += '<div class="rl-insp-legend">' + ic("info") +
      [["Communication", "#62d5ef"], ["Digital", "#f5c451"], ["Analog", "#9d8cff"], ["Power", "#ff7b7b"], ["Ground", "#98a1ae"]].map(function (g) {
        return '<span class="lg"><span class="dotp" style="background:' + g[1] + '"></span>' + g[0] + "</span>";
      }).join("") + "</div>";
    pinGroups.forEach(function (g) {
      html += '<div class="rl-pin-group"><div class="rl-pin-group-title"><span class="dotp" style="background:' +
        g.color + '"></span>' + g.title + "</div>";
      g.pins.forEach(function (p) {
        var v = sim.circuit ? sim.voltageAt(sim.circuit.node(comp.id, p.id)) : null;
        /* Wired peers: the exact far end(s) of every wire on this pin, so
           the connection can be traced without selecting each wire. */
        var peers = [];
        (cur.wires || []).forEach(function (w) {
          var far = null;
          if (w.a.comp === comp.id && w.a.pin === p.id) far = w.b;
          else if (w.b.comp === comp.id && w.b.pin === p.id) far = w.a;
          if (!far) return;
          var peerComp = S.component(far.comp);
          var peerDef = peerComp && lib.get(peerComp.type);
          var peerPin = peerDef && (peerDef.pins || []).filter(function (q) { return q.id === far.pin; })[0];
          peers.push("→ " + (peerPin ? (peerPin.label || peerPin.id) : far.pin) +
            " · " + (peerDef ? peerDef.name : far.comp));
        });
        html += '<div class="rl-pin-row"><span class="dotp" style="background:' + pinColor(p.type) + '"></span>' +
          esc(p.label || p.id) +
          (peers.length ? '<span class="st-peer">' + esc(peers.join(", ")) + "</span>" : "") +
          '<span class="st-v' + (v === null ? " is-na" : "") + '">' + (v === null ? "—" : v.toFixed(2) + " V") + "</span></div>";
      });
      html += "</div>";
    });
    html += "</div>";

    /* Card 4 — technical specifications: registry info, live channel
       state, and fault status. Same facts, one table. */
    var specRows = "";
    Object.keys(d.info || {}).forEach(function (k) {
      specRows += "<div>" + ic(specIcon(k)) + "<span>" + k + "</span><b>" + d.info[k] + "</b></div>";
    });

    if (comp.state && (comp.state.channelA || comp.state.channelB)) {
      specRows += '<div>' + ic("layers") + "<span>Channel A</span><b>" + esc(comp.state.channelA || "—") + "</b></div>" +
        '<div>' + ic("layers") + "<span>Channel B</span><b>" + esc(comp.state.channelB || "—") + "</b></div>";
    }

    if (comp.state && comp.state.damage) {
      specRows += '<div class="is-damage">' + ic("alert-circle") + "<span>Fault Mode status</span><b>Damaged — " +
        esc(comp.state.damage.reason || "Electrical fault") + "</b></div>";
    }
    if (specRows) html += '<div class="rl-insp-card"><h4 class="rl-insp-card-title">Technical Specifications</h4>' +
      '<div class="rl-insp-info">' + specRows + "</div></div>";

    var edu = d.educational || {};
    var advancedGuidance = !S.setting || S.setting("advancedGuidance") !== false;
    html += '<div class="rl-insp-card"><h4 class="rl-insp-card-title">Learn</h4><div class="rl-edu">' +
      '<details open><summary>What is it?</summary><p>' + esc(edu.what || d.desc) + '</p></details>' +
      (advancedGuidance ? '<details><summary>How does it work?</summary><p>' + esc(edu.works || d.desc) + '</p></details>' : '') +
      '<details' + (advancedGuidance ? '' : ' open') + '><summary>How to connect it</summary><p>' +
        esc(edu.connect || "Use the labeled pinout and observe the required supply and ground connections.") + '</p></details>' +
      "</div></div>";
    /* One Explore action opens the selected component in the Component
       Explorer (#/learn/explore/<id>), which already carries its
       specifications and reference material. Shown whenever the Learn
       catalogue knows this component; the Documentation/Datasheet links
       remain only as a fallback for components with no Explorer entry. */
    var exploreId = comp.type, exploreOk = false;
    try {
      var learnLib = window.NXLearn && window.NXLearn.components;
      exploreOk = !!(learnLib && learnLib.get && learnLib.get(exploreId));
    } catch (e) { exploreOk = false; }
    if (exploreOk) {
      html += '<div class="rl-insp-links"><a class="ws-btn" href="#/learn/explore/' + esc(exploreId) + '">Explore</a></div>';
    } else if (d.documentation || d.datasheet) {
      html += '<div class="rl-insp-links">' +
        (d.documentation ? '<a class="ws-btn" href="' + esc(d.documentation) + '" target="_blank" rel="noopener">Documentation</a>' : '') +
        (d.datasheet ? '<a class="ws-btn" href="' + esc(d.datasheet) + '" target="_blank" rel="noopener">Datasheet</a>' : '') +
        "</div>";
    }
    box.innerHTML = html;

    box.querySelectorAll("[data-prop]").forEach(function (input) {
      var key = input.dataset.prop;
      var handler = function () {
        var v = input.type === "checkbox" ? input.checked
              : input.type === "range" || input.type === "number" ? +input.value
              : input.value;
        S.setProp(comp.id, key, v);
        if (key === "pressed") { comp.state = comp.state || {}; comp.state.pressed = v; }
        var badge = box.querySelector('[data-val="' + key + '"]');
        if (badge) {
          var pd = d.props.filter(function (x) { return x.key === key; })[0];
          badge.textContent = v + (pd.unit || "");
        }
        evaluateAndPaint(root);
      };
      input.addEventListener("input", handler);
      input.addEventListener("change", handler);
    });
  }

  function pinColor(t) {
    return t === "gnd" ? "#98a1ae" : t === "power" ? "#ff7b7b" :
           t === "analog" ? "#9d8cff" : t === "signal" ? "#62d5ef" :
           t === "io" ? "#f5c451" : "#cfd6e0";
  }

  /* Pin families for the grouped inspector table. Colours match pinColor
     exactly — the legend, the group titles and the row dots are one
     language, in both themes. */
  var PIN_GROUPS = [
    { key: "signal", title: "Communication", color: "#62d5ef" },
    { key: "io", title: "Digital Pins", color: "#f5c451" },
    { key: "power", title: "Power", color: "#ff7b7b" },
    { key: "gnd", title: "Ground", color: "#98a1ae" },
    { key: "analog", title: "Analog Pins", color: "#9d8cff" }
  ];
  function pinGroupOf(t) {
    for (var gi = 0; gi < PIN_GROUPS.length; gi++) {
      if (PIN_GROUPS[gi].key === t) return PIN_GROUPS[gi];
    }
    return { key: "other", title: "Other Pins", color: "#cfd6e0" };
  }
  /* Groups in display order, each keeping the registry's pin order.
     Render and the per-frame live updater both flatten through here. */
  function groupPins(pins) {
    var out = [];
    PIN_GROUPS.concat([{ key: "other", title: "Other Pins", color: "#cfd6e0" }]).forEach(function (g) {
      var list = pins.filter(function (p) { return pinGroupOf(p.type).key === g.key; });
      if (list.length) out.push({ title: g.title, color: g.color, pins: list });
    });
    return out;
  }
  function flatGroupedPins(pins) {
    var flat = [];
    groupPins(pins).forEach(function (g) {
      g.pins.forEach(function (p) { flat.push(p); });
    });
    return flat;
  }

  /* One icon per specification row, from the shared sprite. Decorative —
     the label text carries the meaning. */
  function specIcon(key) {
    var k = String(key || "").toLowerCase();
    if (k.indexOf("micro") !== -1) return "cpu";
    if (k.indexOf("usb") !== -1) return "link";
    if (k.indexOf("clock") !== -1) return "clock";
    if (k.indexOf("digital") !== -1) return "layers";
    if (k.indexOf("analog") !== -1) return "grid";
    if (k.indexOf("serial") !== -1) return "terminal";
    if (k.indexOf("logic") !== -1 || k.indexOf("volt") !== -1) return "zap";
    if (k.indexOf("current") !== -1 || k.indexOf("channel") !== -1) return "shield";
    if (k.indexOf("fault") !== -1 || k.indexOf("damage") !== -1) return "alert-circle";
    return "info";
  }

  /* ---------- Wire inspector ---------------------------------------

     Deliberately small. A wire has exactly one property a learner can
     meaningfully choose (its colour) and one that changes how it reads
     against a busy board (its thickness). Everything else here is
     READ-ONLY reporting: which terminals it joins, and whether those
     terminals are an electrical junction.

     What is NOT here, and why: resistance, capacitance, current rating,
     gauge, length. The simulator models none of them — it is a
     connectivity union-find plus a voltage solve — so offering them
     would be inventing numbers. Adding controls that do nothing is
     worse than not having them. */

  var WIRE_PRESETS = [
    { name: "Red", hex: "#e5484d", use: "Power / +" },
    { name: "Black", hex: "#2b2f36", use: "Ground / −" },
    { name: "Yellow", hex: "#f5c451", use: "Signal" },
    { name: "Green", hex: "#39d353", use: "Signal" },
    { name: "Blue", hex: "#3b82f6", use: "Signal" },
    { name: "White", hex: "#e8ecf2", use: "Neutral" },
    { name: "Orange", hex: "#e2761b", use: "Signal" },
    { name: "Purple", hex: "#8b5cf6", use: "Signal" }
  ];

  /* "UNO · D13" — the part's short name and the pin's printed label,
     which is what a learner reads on the plastic, not the internal id. */
  function endSummary(ref) {
    var end = resolveEnd(ref);
    if (!end) return { text: "unknown pin", warn: true };
    var board = end.def.variantId || end.def.displayName || end.def.name || end.comp.type;
    var pinName = end.pin.label || end.pin.id;
    return {
      text: board + " \u00b7 " + pinName,
      ref: end.comp.type + "/" + end.pin.id,
      warn: false
    };
  }

  /* How many wires share the electrical node at this terminal. Used to
     tell the user whether this connection is a plain link or a junction. */
  function netPeers(compId, pinId) {
    if (!sim.circuit) return { count: 0, known: false };
    var root = sim.circuit.node(compId, pinId);
    if (root === null) return { count: 0, known: false };
    var seen = {}, n = 0;
    S.current().wires.forEach(function (x) {
      [x.a, x.b].forEach(function (r) {
        var k = r.comp + "\u0000" + r.pin;
        if (seen[k]) return;
        if (sim.circuit.node(r.comp, r.pin) === root) { seen[k] = 1; n++; }
      });
    });
    return { count: n, known: true };
  }

  function renderWireInspector(root, box, w) {
    var a = endSummary(w.a);
    var b = endSummary(w.b);
    var colour = S.wireColor(w);
    var thick = S.wireThickness(w);

    var presetHtml = WIRE_PRESETS.map(function (p) {
      var on = p.hex.toLowerCase() === String(colour).toLowerCase();
      return '<button type="button" class="rl-sw' + (on ? " is-on" : "") + '"' +
        ' data-wire-color="' + esc(p.hex) + '"' +
        ' title="' + esc(p.name + " \u2014 " + p.use) + '"' +
        ' aria-label="' + esc(p.name + " wire") + '"' +
        ' aria-pressed="' + (on ? "true" : "false") + '"' +
        ' style="--sw:' + esc(p.hex) + '"></button>';
    }).join("");

    var thickHtml = ["thin", "medium", "thick"].map(function (t) {
      return '<button type="button" class="rl-seg' + (thick === t ? " is-on" : "") + '"' +
        ' data-wire-thickness="' + t + '" aria-pressed="' + (thick === t ? "true" : "false") + '">' +
        t.charAt(0).toUpperCase() + t.slice(1) + "</button>";
    }).join("");

    /* Junction reporting, per end. `known` is false before the simulator
       has attached, and that is reported as "—" rather than as "no
       junction", which would be a claim we cannot make yet. */
    var peerA = netPeers(w.a.comp, w.a.pin);
    var peerB = netPeers(w.b.comp, w.b.pin);
    function junctionText(p) {
      if (!p.known) return "—";
      return p.count > 2 ? (p.count - 1) + " other wires on this node" : "End of run";
    }

    var html =
      '<div class="rl-insp-head rl-insp-head-wire">' +
        '<span class="rl-wire-chip" style="--sw:' + esc(colour) + '"></span>' +
        "<span><b>Wire</b><span>" + esc(a.text) + " \u2192 " + esc(b.text) + "</span></span>" +
      "</div>";

    html += '<div class="rl-prop"><label>Colour</label>' +
      '<div class="rl-swatches">' + presetHtml +
        '<label class="rl-sw-custom" title="Custom colour">' +
          '<input type="color" data-wire-color-custom value="' + esc(colour) + '" aria-label="Custom wire colour">' +
          '<span class="rl-sw-custom-ring"></span>' +
        "</label>" +
      "</div></div>";

    html += '<div class="rl-prop"><label>Thickness</label>' +
      '<div class="rl-seg-group">' + thickHtml + "</div></div>";

    html += '<div class="rl-insp-info rl-wire-ends">' +
      '<div><span>From</span><b' + (a.warn ? ' class="warn"' : "") + '>' + esc(a.text) + "</b></div>" +
      '<div><span>To</span><b' + (b.warn ? ' class="warn"' : "") + '>' + esc(b.text) + "</b></div>" +
      '<div><span>From node</span><b>' + esc(junctionText(peerA)) + "</b></div>" +
      '<div><span>To node</span><b>' + esc(junctionText(peerB)) + "</b></div>" +
      "</div>";

    html += '<p class="rl-insp-note">Drag either end to re-route this wire. ' +
      "Colour and thickness are visual only — the circuit behaves the same.</p>";

    html += '<div class="rl-insp-actions">' +
      '<button type="button" class="ws-btn danger" data-wire-delete>' + ic("trash") + " Delete wire</button>" +
      "</div>";

    box.innerHTML = html;

    /* --- wiring up the controls --- */
    box.querySelectorAll("[data-wire-color]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        S.setWireColor(w.id, btn.dataset.wireColor);
        repaintWire(w);
        renderInspector(root);
        els.hint.textContent = "Wire colour updated.";
      });
    });

    var custom = box.querySelector("[data-wire-color-custom]");
    if (custom) {
      /* `input` fires continuously while the picker is open. That is the
         live preview the user wants, so repaint on it — but do NOT
         re-render the inspector, which would tear the open picker out
         from under the pointer. */
      custom.addEventListener("input", function () {
        S.setWireColor(w.id, custom.value);
        repaintWire(w);
      });
      custom.addEventListener("change", function () {
        S.setWireColor(w.id, custom.value);
        repaintWire(w);
        renderInspector(root);
      });
    }

    box.querySelectorAll("[data-wire-thickness]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        S.setWireThickness(w.id, btn.dataset.wireThickness);
        repaintWire(w);
        renderInspector(root);
      });
    });

    var del = box.querySelector("[data-wire-delete]");
    if (del) {
      del.addEventListener("click", function () {
        S.removeWire(w.id);
        selectedWire = null;
        renderAll(root);
        renderInspector(root);
        evaluateAndPaint(root);
        els.hint.textContent = "Wire deleted.";
      });
    }
  }

  /* ---------- Checks / diagnostics ---------------------------------- */

  function renderChecks(root, warnings) {
    var box = root.querySelector("#rl-checks");
    var badge = root.querySelector("#rl-check-count");
    var errs = warnings.filter(function (w) { return w.level === "error"; }).length;
    badge.textContent = warnings.length;
    badge.classList.toggle("err", errs > 0);

    if (!warnings.length) {
      var c = S.current();
      box.innerHTML = '<div class="rl-check ok">' + ic("check-circle") +
        "<span>" + (c.components.length ? "Circuit looks valid — " + c.wires.length + " connection(s) detected." : "Empty canvas. Drag a board and some parts to begin.") + "</span></div>";
      return;
    }

    box.innerHTML = warnings.map(function (w) {
      var name = w.comp ? (lib.get((S.component(w.comp) || {}).type) || {}).name : "Circuit";
      return '<div class="rl-check ' + w.level + '" data-jump="' + (w.comp || "") + '">' +
        ic(w.level === "error" ? "close" : "zap") +
        "<span><b>" + (name || "Circuit") + "</b> — " + w.msg + "</span></div>";
    }).join("");
  }

  /* ---------- Simulation glue ---------------------------------------- */

  function evaluateAndPaint(root) {
    var c = S.current();
    sim.faultMode = !S.setting || S.setting("faultMode") !== false;
    sim.attach(c.components, c.wires);
    var warnings = sim.evaluate();
    repaintLive();
    paintNets();
    /* The junction dots in the decoration layer are a claim about the
       SOLVED topology ("these terminals are one node"), so they can only
       be drawn once `sim.circuit` exists — which is what sim.evaluate()
       has just built. Without this, the only renderWireFx() call on load
       happens in renderAll(), one line BEFORE the first evaluate() in the
       bootstrap, so sim.circuit was still null and every junction dot was
       silently skipped.

       Guarded by a signature because this runs on every simulation tick,
       while the FX layer depends only on which terminals exist and how
       the wires join them — none of which a voltage change can alter. */
    var sig = fxSignature(c);
    if (sig !== lastFxSig) {
      lastFxSig = sig;
      renderWireFx();
    }
    renderChecks(root, warnings);
    return warnings;
  }

  /* What the decoration layer is a function of: the wires' endpoints, the
     terminal positions of the parts they touch, the selection, and
     whether a solved circuit exists at all.

     That last term is not optional. renderAll() runs BEFORE the first
     evaluate() in the bootstrap, so the layer gets built once with
     sim.circuit still null and no junction dots. If the signature did not
     record that, the very next evaluate() would compute an identical
     signature, conclude the layer was current, and skip the rebuild —
     leaving the dots missing for the life of the screen. */
  function fxSignature(c) {
    var parts = [];
    parts.push("circuit:" + (sim.circuit ? "1" : "0"));
    c.wires.forEach(function (w) {
      parts.push(w.id + "=" + w.a.comp + ":" + w.a.pin + "-" + w.b.comp + ":" + w.b.pin);
    });
    parts.sort();
    /* Also fold in the positions of the connected components, since a
       move re-places every core and dot. */
    var seen = {};
    c.wires.forEach(function (w) {
      [w.a.comp, w.b.comp].forEach(function (id) {
        if (seen[id]) return;
        seen[id] = 1;
        var comp = S.component(id);
        if (comp) parts.push(id + "@" + comp.x + "," + comp.y + "," + (comp.rot || 0));
      });
    });
    parts.push("sel:" + (selectedWire || ""));
    return parts.join("|");
  }

  function scheduleTick(root) {
    if (frame) return;
    frame = window.requestAnimationFrame(function () {
      frame = null;
      evaluateAndPaint(root);
      var id = S.state.selection[0];
      if (id) {
        /* refresh only live voltages in the inspector */
        var comp = S.component(id);
        var d = comp && lib.get(comp.type);
        if (d) {
          var rows = root.querySelectorAll("#rl-inspector .rl-pin-row .st-v");
          /* Same grouping the inspector rendered its rows with, so index i
             in the DOM always corresponds to the same pin here.
             `UI` needs its own local: there is no ambient one in this scope,
             and the bare reference threw on every animation frame while a
             component was selected. */
          var UI = window.NXLabUI;
          var visible = flatGroupedPins(d.pins.filter(function (p) { return !UI || UI.presented(p); }));
          rows.forEach(function (cell, i) {
            if (!visible[i] || !sim.circuit) return;
            var v = sim.voltageAt(sim.circuit.node(comp.id, visible[i].id));
            cell.textContent = v === null ? "—" : v.toFixed(2) + " V";
            cell.classList.toggle("is-na", v === null);
          });
        }
      }
    });
  }

  function setSimState(root, st) {
    sim.running = st === "running" || st === "paused";
    var chip = root.querySelector("#rl-sim-chip");
    var label = root.querySelector("#rl-sim-state");
    var dot = chip.querySelector(".status-dot");
    label.textContent = st === "running" ? "Running" : st === "paused" ? "Paused" : "Idle";
    chip.classList.toggle("live", st === "running");
    dot.style.background = st === "running" ? "var(--success)" : st === "paused" ? "var(--warning)" : "var(--text-3)";
    root.querySelector("#rl-runtime").textContent =
      st === "running" ? "Simulating…" : st === "paused" ? "Paused" : "Not running";
    root.querySelector("#rl-pause").disabled = st === "stopped";
    // Keep Stop available while running or paused, and restore Run on finish.
    var live = st !== "stopped";
    var runButton = root.querySelector("#rl-run");
    runButton.disabled = false;
    runButton.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' +
      (live ? '<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>' : '<use href="#i-play"/>') +
      '</svg> ' + (live ? 'Stop' : 'Run');
    runButton.title = (live ? "Stop" : "Run") + " simulation (Ctrl+Enter)";
    runButton.setAttribute("aria-label", live ? "Stop simulation" : "Run simulation");
    // Legacy controls stay hidden; the Simulation menu can dispatch to them.
    root.querySelector("#rl-pause").hidden = true;
    var legacyStop = root.querySelector("#rl-stop");
    if (legacyStop) { legacyStop.hidden = true; legacyStop.disabled = !live; }
    var cluster = root.querySelector(".rl-run-cluster");
    if (cluster) cluster.classList.toggle("is-live", live);
  }

  function updateStatus(root) {
    var c = S.current();
    root.querySelector("#rl-parts").textContent = c.components.length + " parts";
    root.querySelector("#rl-wire-count").textContent = c.wires.length + " wires";
    root.querySelector("#rl-undo").disabled = !S.canUndo();
    root.querySelector("#rl-redo").disabled = !S.canRedo();
  }

  /* ---------- Circuits drawer ----------------------------------------- */

  function renderCircuits(root) {
    var active = S.state.circuits.filter(function (c) { return c.id === S.state.activeId; })[0];
    var nameEl = root.querySelector("#rl-circuit-name");
    if (nameEl) nameEl.textContent = active ? active.name : "Untitled";

    var list = root.querySelector("#rl-drawer-list");
    list.innerHTML = S.state.circuits.map(function (c) {
      return '<div class="rl-circuit-row' + (c.id === S.state.activeId ? " is-active" : "") + '" data-ck="' + c.id + '">' +
        '<span class="nm">' + c.name + '</span>' +
        '<span class="mono">' + c.components.length + "p</span>" +
        '<button class="ws-mini" data-ck-act="rename" data-id="' + c.id + '" aria-label="Rename">' + ic("sliders") + "</button>" +
        '<button class="ws-mini" data-ck-act="dup" data-id="' + c.id + '" aria-label="Duplicate">' + ic("layers") + "</button>" +
        '<button class="ws-mini" data-ck-act="del" data-id="' + c.id + '" aria-label="Delete">' + ic("close") + "</button>" +
      "</div>";
    }).join("");
  }

  /* ---------- Mount ---------------------------------------------------- */

  window.NXApp = window.NXApp || {};
  window.NXApp.screens = window.NXApp.screens || {};

  NXApp.screens.roboticLab = function (root) {
    root = root.querySelector(".robotic-lab") || root;
    S = window.NXApp.RoboticLabState;
    lib = window.NXData.rlComponents;
    S.load();

    sim = new window.NXSim.Simulator();
    view = { x: 60, y: 40, k: 0.8 };
    wiring = null;

    els = {
      canvas: root.querySelector("#rl-canvas"),
      viewport: root.querySelector("#rl-viewport"),
      comps: root.querySelector("#rl-components"),
      wires: root.querySelector("#rl-wires"),
      /* Wire decoration lives in its own group ABOVE the components, so
         an endpoint marker is never buried under the part it lands on. */
      wireFx: root.querySelector("#rl-wire-fx"),
      /* The wires' invisible interaction bands, in the topmost group.
         SVG hit-tests in paint order, so these cannot live down in
         `wires` — every component's hit rect would beat them. */
      wireHits: root.querySelector("#rl-wire-hit-layer"),
      ghost: root.querySelector("#rl-ghost-wire"),
      gridBg: root.querySelector("#rl-grid-bg"),
      zoomLabel: root.querySelector("#rl-zoom-label"),
      zoomLabelTb: root.querySelector("#rl-zoom-tb"),
      hint: root.querySelector("#rl-hint"),
      marquee: root.querySelector("#rl-marquee")
    };

    var saveSerial = 0;
    function saveCurrentProject(successText) {
      var store = S, projectId = S.state.activeId, revision = S.state.historyRevision;
      var projectName = S.current().name, sequence = ++saveSerial, receipt;
      els.hint.textContent = "Saving…";
      try { receipt = S.save(); } catch (e) { receipt = false; }
      return Promise.resolve(receipt).then(function (saved) { return saved === true; }, function () { return false; }).then(function (saved) {
        if (S !== store || S.state.activeId !== projectId || sequence !== saveSerial || !document.body.contains(root)) return saved;
        var unchanged = S.state.historyRevision === revision && S.current().name === projectName;
        var message = !saved ? "Save failed. Changes may be in memory only; retry before reloading." :
          unchanged ? (successText || "Circuit and sketch saved to browser storage.") :
          "Earlier snapshot saved; newer edits still need saving.";
        els.hint.textContent = message;
        if (serial) {
          if (!saved) serial.error(message);
          else if (unchanged) serial.ok(message);
          else serial.info(message);
        }
        return saved;
      });
    }

    /* ----- sketch editor (shared component) ----- */
    ed = window.NXApp.CodeEditor.create(root.querySelector("#rl-editor"), {
      language: "cpp",
      label: "Arduino sketch",
      value: S.current().code,
      onChange: function (v) { S.setCode(v); },
      onSave: function () { saveCurrentProject(); },
      onRun: function () { root.querySelector("#rl-run").click(); }
    });

    serial = window.NXApp.Terminal.create(root.querySelector("#rl-serial"), { timestamps: true });
    serial.info("Serial monitor ready — 9600 baud.");

    /* ----- runtime ----- */
    runtime = new window.NXSim.ArduinoRuntime(sim, {
      serial: function (text, kind) {
        if (kind === "raw") serial.append(text);
        else if (kind === "info") serial.info(text);
        else { serial.append(text); serial.endLine(); }
      },
      error: function (msg) { serial.error(msg); },
      state: function (st) { setSimState(root, st); },
      tick: function () { scheduleTick(root); }
    });

    /* ----- initial paint ----- */
    renderLibFilter(root);
    renderLibrary(root);
    renderCircuits(root);
    applyView();
    renderAll(root);
    renderInspector(root);
    evaluateAndPaint(root);
    setSimState(root, "stopped");

    var P = window.NXApp.Panels;
    P.attach(root.querySelector("#rl-split-left"), root.querySelector("#rl-side"),
      { prop: "--side-w", axis: "x", min: 170, max: 400, key: "rl-side" });
    P.attach(root.querySelector("#rl-split-right"), root.querySelector("#rl-inspector-side"),
      { prop: "--side-w-r", axis: "x", min: 180, max: 420, invert: true, key: "rl-insp" });
    P.attach(root.querySelector("#rl-split-bottom"), root.querySelector("#rl-bottom"),
      { prop: "--bottom-h", axis: "y", min: 90, max: 520, invert: true, key: "rl-bottom" });
    P.tabs(root.querySelector("#rl-bottom"), function () {
      root.querySelector("#rl-bottom").classList.remove("is-hidden", "is-collapsed");
      showWorkspaceView("panel");
    });

    /* ================= Library interactions ================= */

    root.querySelector("#rl-search").addEventListener("input", function (e) {
      renderLibrary(root, e.target.value);
    });
    var libraryFilter = root.querySelector("#rl-lib-filter");
    if (libraryFilter) {
      libraryFilter.addEventListener("change", function () {
        syncLibFilterLabel(root);
        renderLibrary(root, root.querySelector("#rl-search").value);
      });
    }
    var libWrap = root.querySelector("#rl-lib-filterwrap");
    if (libWrap) {
      libWrap.addEventListener("click", function (e) {
        var opt = e.target.closest("[data-lib-value]");
        if (opt) {
          var sel = root.querySelector("#rl-lib-filter");
          if (sel) {
            sel.value = opt.getAttribute("data-lib-value");
            if (typeof sel.dispatchEvent === "function") {
              var evt;
              try { evt = new Event("change", { bubbles: true }); }
              catch (err) { evt = document.createEvent("Event"); evt.initEvent("change", true, true); }
              sel.dispatchEvent(evt);
            } else {
              syncLibFilterLabel(root);
              renderLibrary(root, root.querySelector("#rl-search").value);
            }
          }
          closeLibFilter(root);
          root.querySelector("#rl-lib-select").focus();
          return;
        }
        if (e.target.closest("#rl-lib-select")) {
          var list = root.querySelector("#rl-lib-options");
          var btn = root.querySelector("#rl-lib-select");
          var willOpen = list && list.hidden;
          closeLibFilter(root);
          if (list && btn && willOpen) {
            closeMenus(); closeAskMenu();
            list.hidden = false; btn.setAttribute("aria-expanded", "true");
            var selected = list.querySelector('[aria-selected="true"]') || list.querySelector('[role="option"]');
            if (selected) selected.focus();
          }
        }
      });
      libWrap.addEventListener("keydown", function (e) {
        var list = root.querySelector("#rl-lib-options"), button = root.querySelector("#rl-lib-select");
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeLibFilter(root); button.focus(); return; }
        if (e.key === "Tab") { closeLibFilter(root); return; }
        if (["ArrowDown", "ArrowUp", "Home", "End"].indexOf(e.key) === -1) return;
        e.preventDefault(); e.stopPropagation();
        if (list.hidden) { button.click(); return; }
        var items = Array.prototype.slice.call(list.querySelectorAll('[role="option"]'));
        if (!items.length) return;
        var index = items.indexOf(document.activeElement);
        items[e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : (index + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
      });
      document.addEventListener("click", function (e) {
        if (!libWrap.contains(e.target)) closeLibFilter(root);
      });
    }

    root.querySelector("#rl-library").addEventListener("click", function (e) {
      var fav = e.target.closest("[data-favorite]");
      if (!fav) return;
      e.preventDefault();
      e.stopPropagation();
      S.toggleFavorite(fav.dataset.favorite);
      renderLibrary(root, root.querySelector("#rl-search").value);
    });

    root.querySelector("#rl-library").addEventListener("dragstart", function (e) {
      var part = e.target.closest("[data-part]");
      if (!part) return;
      e.dataTransfer.setData("text/nexora-part", part.dataset.part);
      e.dataTransfer.effectAllowed = "copy";
    });

    /* click to drop in the centre (keyboard/touch friendly) */
    root.querySelector("#rl-library").addEventListener("click", function (e) {
      if (e.target.closest("[data-favorite]")) return;
      var part = e.target.closest("[data-part]");
      if (!part) return;
      var r = els.canvas.getBoundingClientRect();
      place(root, part.dataset.part, (r.width / 2 - view.x) / view.k, (r.height / 2 - view.y) / view.k);
    });

    root.querySelector("#rl-library").addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      if (e.target.closest("[data-favorite]")) return;
      var part = e.target.closest("[data-part]");
      if (!part) return;
      e.preventDefault();
      var r = els.canvas.getBoundingClientRect();
      place(root, part.dataset.part, (r.width / 2 - view.x) / view.k, (r.height / 2 - view.y) / view.k);
    });

    els.canvas.addEventListener("dragover", function (e) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      els.canvas.classList.add("drop-active");
    });
    els.canvas.addEventListener("dragleave", function () {
      els.canvas.classList.remove("drop-active");
    });
    els.canvas.addEventListener("drop", function (e) {
      e.preventDefault();
      els.canvas.classList.remove("drop-active");
      var type = e.dataTransfer.getData("text/nexora-part");
      if (!type) return;
      var p = toCanvas(e);
      var d = lib.get(type);
      place(root, type, p.x - d.w / 2, p.y - d.h / 2);
    });

    function place(root2, type, x, y) {
      if (snap) { x = Math.round(x / 20) * 20; y = Math.round(y / 20) * 20; }
      var comp = S.addComponent(type, x, y);
      renderComponent(comp);
      S.state.selection = [comp.id];
      refreshSelection();
      renderInspector(root2);
      updateStatus(root2);
      evaluateAndPaint(root2);
      renderLibrary(root2, root2.querySelector("#rl-search").value);
      els.hint.textContent = lib.get(type).name + " placed — click its pins to wire it up.";
    }

    /* ================= Canvas interactions ================= */

    els.canvas.addEventListener("pointerdown", function (e) {
      var pinEl = e.target.closest("[data-pin]");
      var compEl = e.target.closest(".rl-comp");
      var wireEl = e.target.closest("[data-wire]");
      var endEl = e.target.closest("[data-wire-end]");
      var pt = toCanvas(e);

      /* Alt-press a wire deletes it. Plain press selects it (below).
         This used to fire on a plain press whenever the "Wire" mode was
         active, which made an accidental click on a wire destroy it —
         the behaviour the brief asked to remove. Deletion is now always
         deliberate: the modifier here, or the Inspector's Delete. */
      if (wireEl && !endEl && e.altKey) {
        S.removeWire(wireEl.dataset.wire);
        if (selectedWire === wireEl.dataset.wire) selectedWire = null;
        renderAll(root);
        renderInspector(root);
        evaluateAndPaint(root);
        els.hint.textContent = "Wire deleted.";
        return;
      }

      /* Grab an end of the selected wire and pull it off its terminal.
         This is checked before the pin branch because the handle sits on
         top of a pin and is the more specific target. */
      if (endEl) {
        e.preventDefault();
        var wg = S.wireById(endEl.dataset.wire);
        if (wg) {
          endpointDrag = { id: wg.id, end: endEl.dataset.wireEnd, origin: wg[endEl.dataset.wireEnd] };
          hideTip();
          els.canvas.classList.add("re-routing");
          els.canvas.setPointerCapture(e.pointerId);
          els.hint.textContent = "Drop this end on a terminal to re-route the wire (Esc to cancel).";
        }
        return;
      }

      /* press on a terminal. Do NOT open the wire yet: a click that
         never moves must still work ("click two pins to wire"), so the
         RELEASE is what commits the gesture. `wireGesture` marks it. */
      if (pinEl) {
        e.preventDefault();
        hideTip();
        wireGesture = {
          comp: pinEl.dataset.comp,
          pin: pinEl.dataset.pin,
          wasWiring: !!wiring,
          moved: false
        };
        /* Show the wire immediately so the gesture has visible feedback
           from the first frame — it just is not committed until release. */
        startWire(root, pinEl.dataset.comp, pinEl.dataset.pin, pt);
        els.canvas.setPointerCapture(e.pointerId);
        return;
      }
      if (compEl) {
        justDragged = false;
        var id = compEl.dataset.comp;
        /* Selecting a component clears any wire selection: the inspector
           shows one thing at a time, and a component press is the more
           recent intent. */
        if (selectedWire) { selectedWire = null; renderWireFx(); }
        if (!e.shiftKey && S.state.selection.indexOf(id) === -1) S.state.selection = [id];
        else if (e.shiftKey && S.state.selection.indexOf(id) === -1) S.state.selection.push(id);
        refreshSelection();
        renderInspector(root);

        var comp = S.component(id);
        S.pushHistory();
        dragging = { id: id, dx: pt.x - comp.x, dy: pt.y - comp.y, el: compEl, moved: false };
        /* A route is anchored to absolute coordinates; suspend it for
           the duration of the move so the wire follows its terminal
           instead of hanging in mid-air where the part used to be. */
        routingSuspended = true;
        /* the anchor is about to move: never leave the tooltip behind at the
           old screen position, and do not reopen it when the drag ends */
        hideTip();
        compEl.classList.add("dragging");
        els.canvas.setPointerCapture(e.pointerId);
        return;
      }

      /* A press on a wire selects it. Checked AFTER the component branch
         so a wire can never steal a press meant for a part, and after
         the terminal branches so it never steals a wiring gesture. */
      if (wireEl) {
        selectedWire = wireEl.dataset.wire;
        if (S.state.selection.length) { S.state.selection = []; refreshSelection(); }
        clearNetHighlight();
        highlightNetEnds(S.wireById(selectedWire));
        renderWireFx();
        renderInspector(root);
        els.hint.textContent = "Wire selected — change its colour, or drag an end to re-route it.";
        return;
      }

      /* empty canvas */
      if (wiring) { cancelWire(); return; }

      /* Middle-drag or Shift-drag pans. Plain drag on empty canvas
         draws a selection box, which is what you want far more often
         on a large circuit. */
      if (e.button === 1 || e.shiftKey) {
        clearNetHighlight();
        panning = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
        els.canvas.classList.add("panning");
        els.canvas.setPointerCapture(e.pointerId);
        return;
      }

      clearNetHighlight();
      if (!e.ctrlKey && !e.metaKey) {
        S.state.selection = [];
        selectedWire = null;
        refreshSelection();
        renderWireFx();
        renderInspector(root);
      }
      marquee = {
        x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y,
        base: (e.ctrlKey || e.metaKey) ? S.state.selection.slice() : []
      };
      updateMarquee();
      els.canvas.setPointerCapture(e.pointerId);
    });

    function updateMarquee() {
      if (!marquee || !els.marquee) return;
      var x = Math.min(marquee.x0, marquee.x1);
      var y = Math.min(marquee.y0, marquee.y1);
      var w = Math.abs(marquee.x1 - marquee.x0);
      var h = Math.abs(marquee.y1 - marquee.y0);
      els.marquee.style.display = "";
      els.marquee.setAttribute("x", x);
      els.marquee.setAttribute("y", y);
      els.marquee.setAttribute("width", w);
      els.marquee.setAttribute("height", h);

      var hits = [];
      S.current().components.forEach(function (comp) {
        var d = lib.get(comp.type);
        if (!d) return;
        if (comp.x < x + w && comp.x + d.w > x && comp.y < y + h && comp.y + d.h > y) hits.push(comp.id);
      });
      marquee.hits = hits;
      els.comps.querySelectorAll(".rl-comp").forEach(function (g) {
        g.classList.toggle("marquee-hint", hits.indexOf(g.dataset.comp) !== -1);
      });
    }

    function endMarquee() {
      if (!marquee) return;
      var hits = marquee.hits || [];
      var merged = marquee.base.slice();
      hits.forEach(function (id) { if (merged.indexOf(id) === -1) merged.push(id); });
      S.state.selection = merged;
      marquee = null;
      if (els.marquee) {
        els.marquee.style.display = "none";
        els.marquee.setAttribute("width", 0);
        els.marquee.setAttribute("height", 0);
      }
      els.comps.querySelectorAll(".marquee-hint").forEach(function (g) { g.classList.remove("marquee-hint"); });
      refreshSelection();
      renderInspector(root);
      if (merged.length) els.hint.textContent = merged.length + " component(s) selected.";
    }

    els.canvas.addEventListener("pointermove", function (e) {
      var pt = toCanvas(e);

      /* Re-routing an existing wire: the grabbed end follows the cursor
         while the other end stays locked to its terminal. The moving end
         has no facing of its own, so it is given a zero direction and
         the router falls back to a plain bend on that side. */
      if (endpointDrag) {
        var ew = S.wireById(endpointDrag.id);
        if (!ew) { endpointDrag = null; return; }
        var fixedRef = endpointDrag.end === "a" ? ew.b : ew.a;
        var loose = { pos: pt, dir: { x: 0, y: 0 } };
        var er = endpointDrag.end === "a"
          ? route(loose, resolveEnd(fixedRef))
          : route(resolveEnd(fixedRef), loose);
        if (er) {
          var eg = els.wires.querySelector('[data-wire="' + endpointDrag.id + '"]');
          if (eg) eg.querySelectorAll("path").forEach(function (p) { p.setAttribute("d", er.d); });
          if (els.wireHits) {
            var ehit = els.wireHits.querySelector('[data-wire="' + endpointDrag.id + '"]');
            var ehr = endpointDrag.end === "a" ? routeHit(loose, resolveEnd(fixedRef)) : routeHit(resolveEnd(fixedRef), loose);
            if (ehit && ehr) ehit.setAttribute("d", ehr.d);
          }
        }
        highlightNearestTerminal(pt);
        return;
      }

      if (wiring) {
        /* Any real movement turns this into a drag, which is what makes
           the release commit the wire instead of leaving it dangling. */
        if (wireGesture) wireGesture.moved = true;
        els.ghost.setAttribute("d", ghostPathFor(pt));
        highlightNearestTerminal(pt);
        return;
      }

      if (marquee) {
        marquee.x1 = pt.x;
        marquee.y1 = pt.y;
        updateMarquee();
        return;
      }

      if (dragging) {
        var comp = S.component(dragging.id);
        var nx = pt.x - dragging.dx;
        var ny = pt.y - dragging.dy;
        if (snap) { nx = Math.round(nx / 20) * 20; ny = Math.round(ny / 20) * 20; }
        if (nx !== comp.x || ny !== comp.y) dragging.moved = true;
        S.moveComponent(dragging.id, nx, ny);
        var d = lib.get(comp.type);
        dragging.el.setAttribute("transform",
          "translate(" + comp.x + "," + comp.y + ") rotate(" + (comp.rot || 0) + "," + d.w / 2 + "," + d.h / 2 + ")");
        updateWiresFor(dragging.id);
        /* The decorations are anchored to terminals, and the terminals
           just moved. Rebuild them so cores and handles stay attached
           instead of being left behind at the old coordinates. */
        renderWireFx();
        return;
      }

      if (panning) {
        view.x = panning.vx + (e.clientX - panning.x);
        view.y = panning.vy + (e.clientY - panning.y);
        applyView();
      }
    });

    /* The ghost uses the real router, so the dashed preview bends the
       same way the committed wire will. */
    function ghostPathFor(pt) {
      if (!wiring) return "";
      var end = resolveEnd({ comp: wiring.comp, pin: wiring.pin });
      if (!end) return "";
      return Geom.ghostPath(end.pos, end.dir, pt);
    }

    /* The `click` that follows a pointerup on the canvas. When a wire
       gesture just ended, the click must be swallowed: it would
       otherwise be read as a second press on the destination pin and
       immediately re-open a wire from it. */
    var wireSuppressClick = false;

    function releaseCapture(e) {
      if (e && e.pointerId !== undefined) {
        try { els.canvas.releasePointerCapture(e.pointerId); } catch (err) {}
      }
    }

    /* Which terminal, if any, is under a canvas point. Used to decide
       what a release lands on. Purely geometric: it does not depend on
       the DOM, so it still works while the pointer is captured. */
    function terminalAt(pt) {
      var best = null, bestD = SNAP_R * SNAP_R;
      S.current().components.forEach(function (comp) {
        var d = lib.get(comp.type);
        if (!d) return;
        (d.pins || []).forEach(function (pin) {
          if (pin.hidden) return;          /* never a drop target */
          var pos = pinPos(comp, pin);
          var ddx = pos.x - pt.x, ddy = pos.y - pt.y;
          var dd = ddx * ddx + ddy * ddy;
          if (dd < bestD) { bestD = dd; best = { comp: comp.id, pin: pin.id }; }
        });
      });
      return best;
    }

    /* Snap assist: while a wire is being placed, ring the terminal the
       cursor would land on. Radius is generous enough to be forgiving
       with a fingertip and small enough that it never grabs a terminal
       the user was not aiming at. */
    var SNAP_R = 20;
    function highlightNearestTerminal(pt) {
      if (!els.wireFx) return;
      var best = null, bestD = SNAP_R * SNAP_R;
      S.current().components.forEach(function (comp) {
        var d = lib.get(comp.type);
        if (!d) return;
        (d.pins || []).forEach(function (pin) {
          if (pin.hidden) return;
          var pos = pinPos(comp, pin);
          var ddx = pos.x - pt.x, ddy = pos.y - pt.y;
          var dd = ddx * ddx + ddy * ddy;
          if (dd < bestD) { bestD = dd; best = { pos: pos }; }
        });
      });
      var ring = els.wireFx.querySelector(".rl-snap-ring");
      if (!best) { if (ring) ring.remove(); return; }
      if (!ring) {
        ring = el("circle", { class: "rl-snap-ring", r: 9 });
        els.wireFx.appendChild(ring);
      }
      ring.setAttribute("cx", best.pos.x);
      ring.setAttribute("cy", best.pos.y);
    }

    function clearSnapRing() {
      if (!els.wireFx) return;
      var ring = els.wireFx.querySelector(".rl-snap-ring");
      if (ring) ring.remove();
    }

    function endPointer(e) {
      if (marquee) endMarquee();

      /* --- finish a wire gesture -------------------------------------
         A release on a terminal commits the wire. A release anywhere
         else, or a release back on the pin it started from, clears it.

         The `click` event that follows this release is suppressed by
         `wireSuppressClick`, or it would be read as a second press on
         the destination pin and re-open a wire immediately. */
      if (endpointDrag) {
        var drop = terminalAt(toCanvas(e));
        var moved = drop && !(drop.comp === endpointDrag.origin.comp && drop.pin === endpointDrag.origin.pin);
        if (moved) {
          var ok = S.setWireEnd(endpointDrag.id, endpointDrag.end, { comp: drop.comp, pin: drop.pin });
          if (ok) {
            /* The stored skeleton is absolute canvas coordinates, so it
               still describes the OLD path between the OLD terminals.
               Moving an end by hand is the user routing this wire
               themselves, so the router's answer is dropped rather than
               silently re-applied to a connection it was not computed
               for. The wire falls back to the draped curve, which is
               always valid, and Smart Rewire can tidy it again. */
            S.clearWireRoute(endpointDrag.id);
            els.hint.textContent = "Wire re-routed.";
            clearNetHighlight();
            selectedWire = endpointDrag.id;
            highlightNetEnds(S.wireById(selectedWire));
          } else {
            els.hint.textContent = S.lastConnectionError || "That end cannot go there.";
            serial.error(S.lastConnectionError || "Re-route rejected.");
          }
        }
        endpointDrag = null;
        els.canvas.classList.remove("re-routing");
        clearSnapRing();
        renderAll(root);
        renderInspector(root);
        evaluateAndPaint(root);
        releaseCapture(e);
        return;
      }

      if (wireGesture) {
        var g = wireGesture;
        wireGesture = null;
        var drop2 = terminalAt(toCanvas(e));
        /* A release on the SAME pin that opened this wire, with no
           movement between, is the first half of the documented "click a
           pin, then click another pin" flow — not a finished connection.
           The hint advertises that flow, so finishing here is wrong:
           finishWire() refuses a pin wired to itself, the half-made wire
           is cancelled, and the next click starts a fresh one from the
           second pin. The net effect was that the advertised flow did
           nothing at all, twice, with no error shown. An earlier version
           of this handler had exactly this guard; it was lost when the
           release moved from element hit-testing to terminalAt(). */
        var samePin = drop2 && !g.wasWiring && !g.moved &&
                      drop2.comp === g.comp && drop2.pin === g.pin;
        if (samePin) {
          /* leave `wiring` open for the second click */
        } else if (drop2) {
          finishWire(root, drop2.comp, drop2.pin);
        } else if (g.moved) {
          /* Dragged out and released on empty canvas: cancel, do not
             leave a wire hanging off the cursor. */
          cancelWire();
          els.hint.textContent = "Wire cancelled — release on a terminal to connect.";
        }
        wireSuppressClick = true;
        clearSnapRing();
        releaseCapture(e);
        renderWireFx();
        return;
      }

      if (dragging) {
        dragging.el.classList.remove("dragging");
        justDragged = !!dragging.moved;
        routingSuspended = false;
        if (dragging.moved) {
          S.save();
          /* Re-tidy the wires the move disturbed. One pass, once, on
             release — never per frame, and only when the circuit was
             routed to begin with, so an unrouted canvas is untouched. */
          refreshRoutes(root);
          evaluateAndPaint(root);
        }
        dragging = null;
        renderWireFx();
      }
      if (panning) {
        panning = null;
        els.canvas.classList.remove("panning");
      }
      if (e && e.pointerId !== undefined) {
        try { els.canvas.releasePointerCapture(e.pointerId); } catch (err) {}
      }
    }
    els.canvas.addEventListener("pointerup", endPointer);
    els.canvas.addEventListener("pointercancel", endPointer);

    /* click on a pin completes a wire; clicking a tactile button gives it
       a short physical press so students can interact on the canvas. */
    els.canvas.addEventListener("click", function (e) {
      /* A pointerup just finished a wiring or re-routing gesture. The
         click that follows it is part of that gesture, not a new one —
         letting it through re-opened a wire from the pin that was just
         connected to. */
      if (wireSuppressClick) {
        wireSuppressClick = false;
        return;
      }

      /* `setPointerCapture` on the canvas retargets the following click to
         the canvas itself, so `e.target.closest(...)` finds nothing for the
         element the learner actually pressed — which silently disabled both
         the pin branch and the tactile-button press. Fall back to hit-testing
         the click coordinates. */
      var target = e.target;
      if (!(target && target.closest && (target.closest("[data-pin]") ||
            target.closest("[data-wire]") || target.closest(".rl-comp") ||
            target.closest("[data-board-act]")))) {
        var hit = document.elementFromPoint(e.clientX, e.clientY);
        if (hit) target = hit;
      }

      /* Second click of the "click two pins" flow: complete the wire that
         is already open. */
      var pinEl = target.closest("[data-pin]");
      if (pinEl && wiring) {
        finishWire(root, pinEl.dataset.comp, pinEl.dataset.pin);
        clearNetHighlight();
        var made = S.current().wires[S.current().wires.length - 1];
        if (made) { selectedWire = made.id; highlightNetEnds(made); }
        renderWireFx();
        renderInspector(root);
        return;
      }

      /* A plain click on a wire selects it. It does NOT merely highlight
         the net: the owner asked for wire options on selection, and a
         highlight with no inspector was the old behaviour. */
      var wireEl = target.closest("[data-wire]");
      if (wireEl) {
        selectedWire = wireEl.dataset.wire;
        if (S.state.selection.length) { S.state.selection = []; refreshSelection(); }
        clearNetHighlight();
        highlightNetEnds(S.wireById(selectedWire));
        renderWireFx();
        renderInspector(root);
        els.hint.textContent = "Wire selected — change its colour, or drag an end to re-route it.";
        return;
      }

      /* Artwork that declares an action, e.g. the Uno's reset button.
         Checked before the generic component branch so the press is not
         swallowed as a select-and-drag. */
      var actEl = target.closest("[data-board-act]");
      if (actEl && !justDragged) {
        runBoardAction(root, actEl.dataset.boardAct, actEl.dataset.comp);
        return;
      }

      var compEl = target.closest(".rl-comp");
      if (!compEl || justDragged) { justDragged = false; return; }
      var comp = S.component(compEl.dataset.comp);
      var d = comp && lib.get(comp.type);
      if (!d || !d.sim) return;
      /* Momentary parts behave like real hardware under the cursor: the
         tactile button and the limit-switch lever close while held and
         release shortly after. */
      if (d.sim.role === "button" || d.sim.role === "limit-switch") {
        pulseProp(comp, d, "pressed", root);
        return;
      }
      /* Latching and stimulus parts flip in place. A slide switch that
         can only be thrown from the inspector does not behave like
         hardware — and neither does a tilt, reed or magnet stimulus
         that cannot be triggered by touching the part. */
      var latchKey = d.sim.role === "switch"
        ? (comp.type === "tilt-switch" ? "tilted" : "closed")
        : d.sim.role === "reed" ? "magnet" : null;
      if (!latchKey) return;
      comp.state = comp.state || {};
      comp.props = comp.props || {};
      var next = !(comp.props[latchKey] || comp.state[latchKey]);
      comp.props[latchKey] = next;
      comp.state[latchKey] = next;
      S.save();
      evaluateAndPaint(root);
      renderInspector(root);
    });

    /* Press-and-release helper shared by the momentary parts above. */
    function pulseProp(comp, d, key, root) {
      void d;
      comp.state = comp.state || {};
      comp.props = comp.props || {};
      comp.state[key] = true;
      comp.props[key] = true;
      S.save();
      evaluateAndPaint(root);
      renderInspector(root);
      window.setTimeout(function () {
        if (!S.component(comp.id)) return;
        comp.state[key] = false;
        comp.props[key] = false;
        S.save();
        evaluateAndPaint(root);
        if (S.state.selection[0] === comp.id) renderInspector(root);
      }, 180);
    }

    /* ---------------------------------------------------------------
       Board actions
       ---------------------------------------------------------------
       One handler for every declared hotspot, so a board never grows its
       own copy of a system the lab already has. `reset` deliberately routes
       through the same `#rl-run` path a learner uses: the runtime's start()
       clears pin modes, PWM, servos and tones and re-runs setup(), which is
       exactly what pulling a real reset line low does. There is no second
       reset mechanism.
       --------------------------------------------------------------- */
    function runBoardAction(root2, action, compId) {
      if (action !== "reset") return;
      boardReset(root2, compId);
    }

    function boardReset(root2, compId) {
      var runBtn = root2.querySelector("#rl-run");
      var state = runtime && runtime.running ? (runtime.paused ? "paused" : "running") : "stopped";
      if (state === "stopped") {
        /* Nothing is executing, so there is nothing to restart — a real
           board with no sketch loaded does nothing visible either. */
        if (serial) serial.info("Reset pressed — press Run to start the sketch.");
        return;
      }
      if (serial) serial.info("Board reset — the sketch restarts from setup().");
      if (runBtn) runBtn.click();
    }

    /* ---------------------------------------------------------------
       Pin information card (delegated)
       ---------------------------------------------------------------
       One pair of listeners on the canvas rather than one per pin: a board
       with 31 pins would otherwise add 62 listeners per instance, and the
       same board can sit on the canvas several times.
       --------------------------------------------------------------- */
    /* One managed tooltip, wired to this canvas. All the entry/exit,
       fallback, keyboard and touch handling lives in pin-tooltip.js. */
    tip = window.NXPinTip.create({ canvas: els.canvas, rows: tipRowsFor });
    tip.attach();

    function startWire(root2, compId, pinId, pt) {
      if (wiring) { finishWire(root2, compId, pinId); return; }
      hideTip();
      var comp = S.component(compId);
      wiring = { comp: compId, pin: pinId, from: pinPos(comp, findPin(comp, pinId)) };
      els.ghost.setAttribute("d", ghostPathFor(pt));
      els.hint.textContent = "Drag to a terminal, or click a second pin (Esc to cancel).";
    }

    function finishWire(root2, compId, pinId) {
      if (!wiring) return;
      hideTip();
      if (wiring.comp === compId && wiring.pin === pinId) { cancelWire(); return; }
      var w = S.addWire(
        { comp: wiring.comp, pin: wiring.pin },
        { comp: compId, pin: pinId },
        WIRE_COLORS[colorIdx++ % WIRE_COLORS.length]
      );
      cancelWire();
      if (w) {
        renderWire(w);
        /* A new wire becomes the selection so its inspector is one click
           away, and its net is marked so the learner can see what it
           joined. */
        selectedWire = w.id;
        highlightNetEnds(w);
        renderWireFx();
        renderInspector(root2);
        updateStatus(root2);
        evaluateAndPaint(root2);
        /* Route-on-drop: tidy the new wire when its draped shape lands
           on other wires — announced when it routes, untouched when it
           is already clean. Own undo step, so one undo returns the
           drape and a second removes the wire. */
        var auto = applySmartRouteFor(root2, [w.id], { announce: true });
        if (!auto.changed) els.hint.textContent = "Connection made.";
      } else {
        els.hint.textContent = S.lastConnectionError || "Those pins could not be connected.";
        serial.error(S.lastConnectionError || "Connection rejected.");
      }
    }

    function cancelWire() {
      wiring = null;
      wireGesture = null;
      els.ghost.setAttribute("d", "");
      hideTip();
    }

    /* zoom */
    els.canvas.addEventListener("wheel", function (e) {
      e.preventDefault();
      hideTip();               /* a zoom gesture invalidates the anchor */
      var r = els.canvas.getBoundingClientRect();
      var mx = e.clientX - r.left, my = e.clientY - r.top;
      var prev = view.k;
      var next = Math.max(0.25, Math.min(3, view.k * (e.deltaY < 0 ? 1.12 : 0.89)));
      view.x = mx - ((mx - view.x) / prev) * next;
      view.y = my - ((my - view.y) / prev) * next;
      view.k = next;
      applyView();
    }, { passive: false });

    function zoomBy(f) {
      var r = els.canvas.getBoundingClientRect();
      var mx = r.width / 2, my = r.height / 2;
      var prev = view.k;
      view.k = Math.max(0.25, Math.min(3, view.k * f));
      view.x = mx - ((mx - view.x) / prev) * view.k;
      view.y = my - ((my - view.y) / prev) * view.k;
      applyView();
    }
    root.querySelector("#rl-zoom-in").addEventListener("click", function () { zoomBy(1.2); });
    root.querySelector("#rl-zoom-out").addEventListener("click", function () { zoomBy(0.83); });
    root.querySelector("#rl-zoom-fit").addEventListener("click", function () {
      var c = S.current();
      if (!c.components.length) { view = { x: 60, y: 40, k: 0.8 }; applyView(); return; }
      var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      c.components.forEach(function (comp) {
        var d = lib.get(comp.type);
        minX = Math.min(minX, comp.x); minY = Math.min(minY, comp.y);
        maxX = Math.max(maxX, comp.x + d.w); maxY = Math.max(maxY, comp.y + d.h);
      });
      var r = els.canvas.getBoundingClientRect();
      var k = Math.min((r.width - 80) / (maxX - minX), (r.height - 80) / (maxY - minY), 2);
      view.k = Math.max(0.25, k);
      view.x = (r.width - (maxX - minX) * view.k) / 2 - minX * view.k;
      view.y = (r.height - (maxY - minY) * view.k) / 2 - minY * view.k;
      applyView();
    });

    /* ================= Toolbar ================= */

    function stopSimulation() {
      runtime.finish("Simulation stopped.");
      sim.resetPins();
      evaluateAndPaint(root);
    }
    function prepareCircuitChange() {
      if (runtime.running) stopSimulation();
      selectedWire = null;
      cancelWire();
      hideTip();
    }
    root.querySelector("#rl-run").addEventListener("click", function () {
      if (runtime.running) {
        stopSimulation();
        return;
      }
      serial.clear();
      evaluateAndPaint(root);
      var ok = runtime.start(ed.getValue());
      if (ok) {
        serial.ok("Simulation started.");
        root.querySelector('[data-tab="serial"]').click();
      }
    });
    root.querySelector("#rl-stop").addEventListener("click", stopSimulation);
    root.querySelector("#rl-pause").addEventListener("click", function () { runtime.pause(); });

    root.querySelector("#rl-save").addEventListener("click", function () {
      S.setCode(ed.getValue());
      saveCurrentProject();
    });

    /* Circuit names are short labels shown in the title bar, the circuit
       switcher and the save prompts, so the field caps the length the UI
       actually accepts. The counter reads this number — it is enforced by
       maxlength below, not decoration. */
    var CIRCUIT_NAME_MAX = 40;

    /* The designed "New circuit" sheet: hero header, one labelled field with
       a live counter and a working clear button, a single helper line, and
       Cancel/Create. Everything it shows is real: the counter counts the
       typed name against CIRCUIT_NAME_MAX, the helper states the rule the
       create path enforces, and Create runs the same circuit change the
       toolbar button always ran. */
    function showNewCircuitDialog() {
      var box = document.createElement("div");
      box.className = "rl-newck";

      var field = document.createElement("div");
      field.className = "rl-newck-field";
      var top = document.createElement("div");
      top.className = "rl-newck-top";
      var caption = document.createElement("label");
      caption.className = "rl-newck-caption";
      caption.setAttribute("for", "rl-newck-name");
      caption.textContent = "Circuit name";
      var count = document.createElement("span");
      count.className = "rl-newck-count";
      top.appendChild(caption);
      top.appendChild(count);

      var control = document.createElement("div");
      control.className = "rl-newck-control";
      var name = document.createElement("input");
      name.id = "rl-newck-name";
      name.className = "input";
      name.type = "text";
      name.value = "Circuit " + (S.state.circuits.length + 1);
      name.maxLength = CIRCUIT_NAME_MAX;
      name.placeholder = "e.g. Blinking LED";
      name.autocomplete = "off";
      name.spellcheck = false;
      name.setAttribute("aria-describedby", "rl-newck-hint rl-newck-error");
      var clear = document.createElement("button");
      clear.type = "button";
      clear.className = "rl-newck-clear";
      clear.innerHTML = ic("x");
      clear.setAttribute("aria-label", "Clear the circuit name");
      clear.title = "Clear name";
      control.appendChild(name);
      control.appendChild(clear);

      field.appendChild(top);
      field.appendChild(control);
      box.appendChild(field);

      var hint = document.createElement("p");
      hint.className = "rl-newck-hint";
      hint.id = "rl-newck-hint";
      hint.textContent = "Give your circuit a clear, descriptive name.";
      box.appendChild(hint);

      var error = document.createElement("p");
      error.className = "cl-newfile-error";
      error.id = "rl-newck-error";
      error.setAttribute("role", "alert");
      error.hidden = true;
      box.appendChild(error);

      var foot = document.createElement("div");
      foot.className = "rl-newck-foot";
      var cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "ws-btn";
      cancel.textContent = "Cancel";
      cancel.addEventListener("click", closeDialog);
      var create = document.createElement("button");
      create.type = "button";
      create.className = "ws-btn primary";
      create.innerHTML = ic("plus") + "<span>Create circuit</span>";
      create.addEventListener("click", onCreate);
      foot.appendChild(cancel);
      foot.appendChild(create);
      box.appendChild(foot);

      function syncCount() {
        count.textContent = name.value.length + " / " + CIRCUIT_NAME_MAX;
        count.classList.toggle("is-full", name.value.length >= CIRCUIT_NAME_MAX);
        clear.hidden = name.value.length === 0;
        error.hidden = true;
      }
      clear.addEventListener("click", function () {
        name.value = "";
        syncCount();
        name.focus();
      });
      name.addEventListener("input", syncCount);

      function onCreate() {
        var value = name.value.trim();
        if (!value) {
          error.textContent = "Enter a name for the circuit.";
          error.hidden = false;
          name.focus();
          return;
        }
        closeDialog();
        prepareCircuitChange();
        S.newCircuit(value);
        ed.setValue(S.current().code);
        renderCircuits(root);
        renderAll(root);
        renderInspector(root);
        evaluateAndPaint(root);
      }

      showDialog("New circuit", box, {
        hero: { icon: "plus", subtitle: "Create a new circuit to get started" }
      });
      syncCount();
      name.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); onCreate(); }
        e.stopPropagation();
      });
      name.focus();
      name.select();
    }

    root.querySelector("#rl-new").addEventListener("click", function () {
      showNewCircuitDialog();
    });

    root.querySelector("#rl-undo").addEventListener("click", function () {
      if (S.undo()) { renderAll(root); renderInspector(root); evaluateAndPaint(root); }
    });
    root.querySelector("#rl-redo").addEventListener("click", function () {
      if (S.redo()) { renderAll(root); renderInspector(root); evaluateAndPaint(root); }
    });

    root.querySelector("#rl-rotate").addEventListener("click", function () { rotateSel(); });
    root.querySelector("#rl-duplicate").addEventListener("click", function () { dupSel(); });
    root.querySelector("#rl-delete").addEventListener("click", function () { delSel(); });

    /* One undo step per toolbar action, however many parts are selected */
    function rotateSel() {
      if (!S.state.selection.length) return;
      S.transaction(function () {
        S.state.selection.forEach(function (id) { S.rotateComponent(id, 90); });
      });
      renderAll(root);
      renderInspector(root);
      evaluateAndPaint(root);
    }
    function dupSel() {
      if (!S.state.selection.length) return;
      var made = [];
      S.transaction(function () {
        S.state.selection.forEach(function (id) {
          var c = S.duplicateComponent(id);
          if (c) made.push(c.id);
        });
      });
      S.state.selection = made;
      renderAll(root);
      renderInspector(root);
      updateStatus(root);
    }
    function delSel() {
      if (selectedWire) {
        S.removeWire(selectedWire);
        selectedWire = null;
        renderAll(root);
        renderInspector(root);
        evaluateAndPaint(root);
        els.hint.textContent = "Wire deleted.";
        return;
      }
      if (!S.state.selection.length) return;
      S.transaction(function () {
        hideTip();               /* the owner is about to be removed */
        S.state.selection.slice().forEach(function (id) { S.removeComponent(id); });
      });
      S.state.selection = [];
      renderAll(root);
      renderInspector(root);
      updateStatus(root);
      evaluateAndPaint(root);
    }

    /* Smart Rewire. Replaces the old wire-mode toggle, whose only effect
       was to make a plain click on a wire DELETE it — the destructive
       behaviour the brief asked to remove. Deleting a wire is still
       possible, deliberately and explicitly, by Alt-clicking it or by
       using the Inspector's Delete button; neither is a mode you can
       leave switched on by accident. */
    root.querySelector("#rl-smart-route").addEventListener("click", function () {
      applySmartRoute(root, { announce: true });
    });

    root.querySelector("#rl-grid").addEventListener("click", function () {
      snap = !snap;
      this.classList.toggle("is-on", snap);
      els.hint.textContent = snap ? "Snap to grid on." : "Free positioning.";
    });

    /* ---------- Inspector | Chat | Mentor ----------
       The Ask button must not open a floating overlay. It switches this panel
       to Chat and portals the SINGLE global AI dock into it, so there is one
       conversation, one input, and no popup. The dock keeps its history while
       the student switches tabs, because the same node is moved rather than a
       second one created. The Steps button switches to Mentor, which
       hosts the full teacher UI inline in its own pane. */
    var chatHost = root.querySelector("#rl-chat-host");
    var sideTabs = Array.prototype.slice.call(root.querySelectorAll(".rl-side-tab"));
    var SIDE_TAB_KEY = "nx.rl.sideTab";
    /* Robotic Lab owns an INDEPENDENT embedded chat instance (pinned to the
       robotic-ai engine; the model is shared with every surface, the thread,
       composer and send state are this lab's own). It persists on
       window.NXApp.robotChat and rebinds to the fresh pane on revisit. */
    var labChat = (window.NXApp && window.NXApp.robotChat) || null;

    function chatAPI() {
      if (labChat && labChat.remountPanel && chatHost && !chatHost.firstElementChild) {
        try { labChat = labChat.remountPanel(chatHost); } catch (e) { labChat = null; }
      }
      if (!labChat && window.NXApp && window.NXApp.plugins.aiDockPanel && chatHost) {
        try {
          labChat = window.NXApp.plugins.aiDockPanel(chatHost, "robotic-ai");
        } catch (e) { labChat = null; }
      }
      if (labChat && window.NXApp) {
        try { window.NXApp.robotChat = labChat; } catch (e) {}
      }
      return labChat;
    }

    function hostChat() {
      var ai = chatAPI();
      if (!ai || !ai.open) return false;
      try { ai.open(); } catch (e) { return false; }
      return true;
    }

    function showWorkspaceView(name) {
      if (window.innerWidth > 900) return;
      root.setAttribute("data-view", name);
      root.querySelectorAll("[data-view-btn]").forEach(function (button) {
        button.classList.toggle("is-active", button.getAttribute("data-view-btn") === name);
      });
    }

    function setSideTab(which) {
      if (which !== "inspector" && which !== "chat" && which !== "teacher") which = "inspector";
      showWorkspaceView("details");
      sideTabs.forEach(function (t) {
        var on = t.getAttribute("data-side-tab") === which;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", String(on));
      });
      var insp = root.querySelector("#rl-inspector");
      var teacherHost = root.querySelector("#rl-teacher-host");
      if (insp) insp.hidden = which !== "inspector";
      if (chatHost) chatHost.hidden = which !== "chat";
      if (teacherHost) teacherHost.hidden = which !== "teacher";

      if (which === "chat") {
        if (!hostChat()) {
          /* The dock script can lag a tab click by a frame. Retry once, then
             give up quietly. */
          setTimeout(hostChat, 300);
        }
      } else {
        /* Leaving Chat hides the pane with its tab; the embedded instance
           stays put — thread, composer text and any in-flight loop persist
           for return. There is nothing to portal back. */
        releaseChat();
      }
      /* Let the Mentor pane render the first time its tab opens —
         its panel starts hidden until either the tab or the Steps button
         opens it, and this is the signal that carries the switch. */
      try { document.dispatchEvent(new CustomEvent("rlteacher:tab", { detail: { tab: which } })); } catch (e) {}
      try { localStorage.setItem(SIDE_TAB_KEY, which); } catch (e) {}
    }

    sideTabs.forEach(function (t) {
      t.addEventListener("click", function () { setSideTab(t.getAttribute("data-side-tab")); });
    });

    /* The toolbar's Ask button: switch to Chat instead of opening the overlay.
       The global dock handler skips this button because it carries
       `data-ai-inline` (see ai-dock.js) — a capture-phase listener at document
       level cannot be stopped from here. */
    var askBtn = root.querySelector("[data-ai-trigger]");
    if (askBtn) {
      askBtn.addEventListener("click", function () { openAction("ask-circuit"); });
    }

    /* Default to Inspector on mount. Chat is not restored across reloads —
       the user explicitly asked for it not to appear automatically. The tab
       choice is still persisted for within-session switching. */
    setSideTab("inspector");
    showWorkspaceView("editor");

    /* Release focus when the lab unmounts so a torn-down composer cannot keep
       it. The embedded chat thread itself persists on window.NXApp.robotChat
       and rebinds to the fresh pane on the next visit. */
    function releaseChat() {
      try {
        if (document.activeElement && chatHost && chatHost.contains(document.activeElement)) {
          document.activeElement.blur();
        }
      } catch (e) {}
    }
    /* Clean up when navigating away from Robotic Lab.
       Uses nx:navigate (emitted after new content renders) instead of
       hashchange with a contains() check, because hashchange fires before
       the router replaces the old content — so the contains check always
       passes and releaseChat() is never called. */
    document.addEventListener("nx:navigate", function cleanup(ev) {
      if (ev.detail.name !== "playground/robotic-lab") {
        document.removeEventListener("nx:navigate", cleanup);
        releaseChat();
      }
    });

    /* ---------- menu bar ----------
       A FRONT END over the controls that already exist. Every item dispatches
       a click on the real element, so nothing is reimplemented, every existing
       handler keeps working, and the keyboard shortcuts (which click those
       same elements) are unaffected.

       Items are listed only where the feature genuinely exists. There is no
       Select All in this lab, so Edit has no such entry — a menu that offers
       something which does nothing is worse than a shorter menu. */
    var MENUS = [
      { label: "File", items: [
        { label: "New circuit…", target: "#rl-new" },
        { label: "Build a circuit with AI…", action: "build-circuit" },
        { label: "My circuits…", target: "#rl-circuits-menu" },
        { label: "Load an example…", target: "#rl-examples" },
        { sep: true },
        { label: "Save circuit", target: "#rl-save", keys: "Ctrl+S" },
        { label: "Save a copy…", action: "save-as" },
        { sep: true },
        { label: "Import circuit…", target: "#rl-import" },
        { label: "Export circuit JSON…", target: "#rl-export" },
        { label: "Export canvas PNG…", target: "#rl-export-png", enabled: function () { return S.current().components.length > 0; } },
        { sep: true },
        { label: "Circuit information…", action: "project-info" }
      ] },
      { label: "Edit", items: [
        { label: "Undo", target: "#rl-undo", keys: "Ctrl+Z", enabled: function () { return S.canUndo(); } },
        { label: "Redo", target: "#rl-redo", keys: "Ctrl+Shift+Z", enabled: function () { return S.canRedo(); } },
        { sep: true },
        { label: "Copy components", action: "copy-components", keys: "Ctrl+C", enabled: function () { return S.state.selection.length > 0; } },
        { label: "Paste components", action: "paste-components", keys: "Ctrl+V", enabled: function () { return !!(clipboard && clipboard.components.length); } },
        { label: "Duplicate components", target: "#rl-duplicate", keys: "Ctrl+D", enabled: function () { return S.state.selection.length > 0; } },
        { label: "Rotate components", target: "#rl-rotate", keys: "R", enabled: function () { return S.state.selection.length > 0; } },
        { label: "Delete selection", target: "#rl-delete", keys: "Del", enabled: function () { return !!selectedWire || S.state.selection.length > 0; } },
        { sep: true },
        { label: "Tidy wire paths", target: "#rl-smart-route", keys: "W", enabled: function () { return S.current().wires.length > 0; } }
      ] },
      { label: "View", items: [
        { label: "Snap to grid", target: "#rl-grid", toggle: "#rl-grid" },
        { label: "Colour nets", target: "#rl-net-colors", toggle: "#rl-net-colors" },
        { sep: true },
        { label: "Zoom in", target: "#rl-zoom-in" },
        { label: "Zoom out", target: "#rl-zoom-out" },
        { label: "Fit to view", target: "#rl-zoom-fit" },
        { sep: true },
        { label: "Full screen", target: "#rl-fullscreen" }
      ] },
      { label: "Simulation", items: [
        { label: "Run simulation", action: "run-simulation", enabled: function () { return !runtime.running; } },
        { label: "Pause / resume", target: "#rl-pause", enabled: function () { return !!runtime.running; } },
        { label: "Stop simulation", target: "#rl-stop", enabled: function () { return !!runtime.running; } },
        { sep: true },
        { label: "Clear serial monitor", target: "#rl-clear-serial" },
        { sep: true },
        { label: "Fault mode (educational)", setting: "faultMode" },
        { label: "Reset simulated damage", action: "reset-faults" }
      ] },
      { label: "Window", items: [
        { label: "Component library", action: "show-library" },
        { label: "Circuit canvas", action: "show-canvas" },
        { sep: true },
        { label: "Inspector", action: "tab-inspector" },
        { label: "Chat", action: "tab-chat" },
        { label: "Mentor", action: "tab-teacher" },
        { sep: true },
        { label: "Sketch", target: '[data-tab="code"]' },
        { label: "Serial monitor", target: '[data-tab="serial"]' },
        { label: "Checks & diagnostics", target: '[data-tab="checks"]' }
      ] },
      { label: "Help", items: [
        { label: "Advanced teaching guidance", setting: "advancedGuidance" },
        { sep: true },
        { label: "Keyboard shortcuts…", action: "shortcuts" },
        { label: "About Robotic Lab…", action: "about" }
      ] }
    ];

    /* ---------- a small dialog, built from real state ---------- */
    var dialogEl = null;

    function closeDialog() {
      if (dialogEl && dialogEl.parentNode) dialogEl.parentNode.removeChild(dialogEl);
      dialogEl = null;
      document.removeEventListener("keydown", onDialogKey, true);
    }

    function onDialogKey(e) {
      if (e.key === "Escape") { e.stopPropagation(); closeDialog(); }
    }

    /* `opts` is `true` for the wide product sheets, or an object:
     wide  — widen the box
     hero  — { icon, subtitle } turns the header into the big
             icon + title + subtitle row, and swaps the Close button
             for the square X the design calls for.
       Everything else about the dialog is unchanged. */
    function showDialog(title, bodyNode, opts) {
      closeDialog();
      var o = (opts && typeof opts === "object") ? opts : { wide: opts === true };
      var wrap = document.createElement("div");
      wrap.className = "rl-dialog-backdrop";
      var box = document.createElement("div");
      box.className = o.wide ? "rl-dialog rl-dialog-wide" : "rl-dialog";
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
           body sits below it, so the title is not repeated in the body. */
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
      var dialogHost = root.querySelector(".robotic-lab") || root;
      dialogHost.appendChild(wrap);
      dialogEl = wrap;
      document.addEventListener("keydown", onDialogKey, true);
      close.focus();
    }

    /* ---------- custom dialogs (replacing browser alert/confirm/prompt) ---------- */
    function showAlertDialog(title, message) {
      var box = document.createElement("div");
      var p = document.createElement("p");
      p.textContent = message;
      box.appendChild(p);
      var ok = document.createElement("button");
      ok.className = "ws-btn primary";
      ok.type = "button";
      ok.textContent = "OK";
      ok.addEventListener("click", closeDialog);
      var row = document.createElement("div");
      row.className = "rl-dialog-actions";
      row.appendChild(ok);
      box.appendChild(row);
      showDialog(title, box);
    }

    function showConfirmDialog(title, message, onConfirm) {
      var box = document.createElement("div");
      var p = document.createElement("p");
      p.textContent = message;
      box.appendChild(p);
      var row = document.createElement("div");
      row.className = "rl-dialog-actions";
      var yes = document.createElement("button");
      yes.className = "ws-btn primary";
      yes.type = "button";
      yes.textContent = "Yes";
      yes.addEventListener("click", function () { closeDialog(); onConfirm(true); });
      var no = document.createElement("button");
      no.className = "ws-btn";
      no.type = "button";
      no.textContent = "No";
      no.addEventListener("click", function () { closeDialog(); onConfirm(false); });
      row.appendChild(no);
      row.appendChild(yes);
      box.appendChild(row);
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
      var row = document.createElement("div");
      row.className = "rl-dialog-actions";
      var ok = document.createElement("button");
      ok.className = "ws-btn primary";
      ok.type = "button";
      ok.textContent = "OK";
      var cancel = document.createElement("button");
      cancel.className = "ws-btn";
      cancel.type = "button";
      cancel.textContent = "Cancel";
      cancel.addEventListener("click", function () { closeDialog(); onConfirm(null); });
      ok.addEventListener("click", function () { closeDialog(); onConfirm(inp.value); });
      row.appendChild(cancel);
      row.appendChild(ok);
      box.appendChild(row);
      showDialog(title, box);
      setTimeout(function () { inp.focus(); inp.select(); }, 50);
      inp.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); ok.click(); }
      });
    }

    function table(rows) {
      var t = document.createElement("table");
      t.className = "rl-dialog-table";
      rows.forEach(function (r) {
        var tr = document.createElement("tr");
        var a = document.createElement("td");
        a.textContent = r[0];
        var b = document.createElement("td");
        b.textContent = r[1];
        tr.appendChild(a);
        tr.appendChild(b);
        t.appendChild(tr);
      });
      return t;
    }

    /* ---------- About window ----------
       Every row here is read off the build itself: the version follows the
       account-screen convention (NEXORA_BUILD_VERSION, "1.0" fallback), the
       catalog size is counted from the live component registry, and the
       runtime/storage claims mirror the solver, the state store and the
       service worker. Nothing is invented. */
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

    function aboutVersion() {
      try {
        if (window.NEXORA_BUILD_VERSION) return String(window.NEXORA_BUILD_VERSION);
      } catch (e) {}
      return "1.0";
    }

    /* An external link is a real anchor, not a click handler. The address stays
       off the card: the whole card is not a link, so a visible URL here would
       make a short control look like it opens something else. The icon is
       the whole target and carries its own name, hover text and focus ring. */
    function aboutLink(person) {
      var site = person.what === "website";
      return '<a class="rl-about-link" href="' + esc(person.url) + '" target="_blank" rel="noopener noreferrer"' +
        ' aria-label="' + esc(person.who + (site ? " website" : "’s online portfolio") + " (opens in a new tab)") + '"' +
        ' title="' + esc(person.who + (site ? " — " : "’s portfolio — ") + person.label) + '">' +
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

    /* Counted live so the number can never drift from the registry. */
    function catalogCounts() {
      var parts = 0, cats = 0;
      try {
        var reg = window.NXData && window.NXData.rlComponents;
        if (reg && typeof reg.list === "function") parts = reg.list().length;
        if (reg && reg.cats) cats = reg.cats.length;
      } catch (e) {}
      return { parts: parts, cats: cats };
    }

    function aboutSheet(cfg) {
      var box = document.createElement("div");
      box.className = "rl-about";
      box.innerHTML =
        '<div class="rl-about-head">' +
          '<span class="rl-about-tile">' + ic(cfg.icon) + "</span>" +
          '<span class="rl-about-titles">' +
            "<b>" + esc(cfg.title) + "</b>" +
            "<span>" + esc(cfg.tagline) + "</span>" +
            '<span class="rl-about-badges">' +
              '<span class="rl-about-ver">v' + esc(aboutVersion()) + "</span>" +
              '<span class="rl-about-beta">' + ic("flask") + "Beta release</span>" +
            "</span>" +
          "</span>" +
        "</div>" +
        '<div class="rl-about-cols">' +
          '<section class="rl-about-sec">' +
            "<h4>" + ic("info") + "What this is</h4>" +
            "<p>" + esc(cfg.blurb) + "</p>" +
            '<ul class="rl-about-list">' +
              cfg.features.map(function (row) {
                return "<li>" + ic(row[0]) + "<span>" + esc(row[1]) + "</span></li>";
              }).join("") +
            "</ul>" +
            '<div class="rl-about-ai">' + ic("sparkles") + "<span>" + esc(cfg.ai) + "</span></div>" +
          "</section>" +
          '<section class="rl-about-sec">' +
            "<h4>" + ic("users") + "Who builds it</h4>" +
            aboutTeamBlock() +
            '<p class="rl-about-note">Beta release — features may change before the first stable version.</p>' +
          "</section>" +
        "</div>" +
        '<div class="rl-about-privacy">' + ic("lock") + "<span><b>Your work stays on this device.</b>" +
          esc(cfg.privacy) + "</span></div>";
      return box;
    }

    function aboutNode() {
      var c = catalogCounts();
      return aboutSheet({
        icon: "chip",
        title: "NEXORA Robotic Lab",
        tagline: "Wire real components and solve the circuit in your browser.",
        blurb: "Place parts on the canvas, wire them to real terminals, then press Run. The solver " +
          "spreads node voltages through the graph every tick and reports polarity, missing resistors, " +
          "missing common ground and shorted rails before you have to guess.",
        features: [
          ["chip", c.parts + "-part catalog across " + c.cats + " categories: boards, breadboards, " +
            "sensors, motors, drivers and displays"],
          ["zap", "Live solver: node voltages, MCU pin drivers and component behaviour"],
          ["code", "Arduino-style sketches run against the in-browser MCU runtime"],
          ["book", "Mentor: guided lessons with practice, quizzes and resumable checkpoints"],
          ["eye", "Inspector: live pin, voltage and behaviour readout for the selection"],
          ["download", "Export the circuit as JSON, or the canvas as a PNG"]
        ],
        ai: "NEXORA AI can inspect the open circuit, explain a part, or build a complete project on " +
          "a new canvas. Your current project is always preserved.",
        privacy: "Circuits are saved locally (IndexedDB, with localStorage as a fallback) and the app " +
          "shell is cached for offline use. Only the requests you explicitly send to NEXORA AI leave " +
          "this device."
      });
    }

    /* ---------- Keyboard shortcuts ----------
       Every row below is a binding that actually exists in this file's key
       handler (see onKey) or in the editor component. The sheet renders
       THIS array and nothing else, so it cannot advertise a shortcut the
       lab does not have — and the search box and category chips only ever
       filter this same array, which is why they need no wiring of their
       own beyond repainting the list. */
    var SHORTCUTS = [
      { cat: "general", icon: "play", keys: ["Ctrl", "Enter"], desc: "Run the simulation" },
      { cat: "file", icon: "download", keys: ["Ctrl", "S"], desc: "Save the circuit" },
      { cat: "canvas", icon: "copy", keys: ["Ctrl", "D"], desc: "Duplicate the selection" },
      { cat: "edit", icon: "copy", keys: ["Ctrl", "C"], desc: "Copy the selection" },
      { cat: "edit", icon: "clipboard", keys: ["Ctrl", "V"], desc: "Paste the selection" },
      { cat: "edit", icon: "repeat", keys: ["Ctrl", "Z"], desc: "Undo" },
      { cat: "edit", icon: "redo", keys: ["Ctrl", "Shift", "Z"], desc: "Redo" },
      { cat: "edit", icon: "message", keys: ["Ctrl", "/"], note: "in the editor", desc: "Comment or uncomment" },
      { cat: "edit", icon: "arrow-right", keys: ["Tab"], alt: ["Shift", "Tab"], note: "in the editor", desc: "Indent or outdent" },
      { cat: "edit", icon: "rows", keys: ["Alt", "Z"], note: "in the editor", desc: "Toggle word wrap" },
      { cat: "canvas", icon: "trash", keys: ["Delete"], alt: ["Backspace"], desc: "Delete the selection" },
      { cat: "canvas", icon: "rotate-cw", keys: ["R"], desc: "Rotate the selection" },
      { cat: "canvas", icon: "zap", keys: ["W"], desc: "Smart Rewire" },
      { cat: "canvas", icon: "plus", keys: ["Enter", "Space"], note: "in the library list", desc: "Place the focused part" },
      { cat: "navigation", icon: "chevron-right", keys: ["↑", "↓"], note: "in menus", desc: "Move through menu items" },
      { cat: "navigation", icon: "x", keys: ["Esc"], desc: "Cancel the current gesture" }
    ];

    var SHORTCUT_CATS = [
      ["", "All"], ["general", "General"], ["navigation", "Navigation"],
      ["edit", "Edit"], ["file", "File"], ["canvas", "Canvas"]
    ];

    /* Builds the searchable sheet. `items` is the lab's own SHORTCUTS, so the
       list on screen is the list the handler enforces. */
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

      var rows = table.querySelector(".rl-sc-body") ||
        (function () { var b = document.createElement("div"); b.className = "rl-sc-body"; table.appendChild(b); return b; })();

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
          var kbd = document.createElement("kbd");
          kbd.className = "rl-sc-key";
          kbd.textContent = k;
          keys.appendChild(kbd);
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
        rows.textContent = "";
        var shown = 0;
        items.forEach(function (item) {
          if (cat && item.cat !== cat) return;
          if (q) {
            /* Search the key tokens and the words of the description, so
               "undo", "ctrl z" and "Z" all find the row. */
            var hay = (item.keys.concat(item.alt || []).join(" ") + " " + item.desc + " " + item.cat).toLowerCase();
            if (hay.indexOf(q) === -1) return;
          }
          rows.appendChild(keyRow(item));
          shown++;
        });
        if (!shown) {
          var none = document.createElement("p");
          none.className = "rl-sc-empty";
          none.textContent = q ? "No shortcut matches “" + input.value.trim() + "”." : "No shortcuts in this category.";
          rows.appendChild(none);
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

    var askActionSequence = 0;
    function runAskCommand(method, args) {
      var sequence = ++askActionSequence;
      setSideTab("chat");
      function invoke(attempt) {
        if (sequence !== askActionSequence || root.querySelector("#rl-chat-host") !== chatHost || chatHost.hidden) return;
        var ai = chatAPI();
        if (ai && typeof ai[method] === "function") { ai[method].apply(ai, args || []); return; }
        if (attempt < 2) { setTimeout(function () { invoke(attempt + 1); }, 300); return; }
        if (els.hint) els.hint.textContent = "Chat tools could not load. Refresh Robotic Lab and try again.";
      }
      invoke(0);
    }

    function copyComponents() {
      clipboard = S.copySelection(S.state.selection);
      if (clipboard.components.length) els.hint.textContent = clipboard.components.length + " component(s) copied.";
    }
    function pasteComponents() {
      if (!clipboard || !clipboard.components.length) return;
      S.pasteSelection(clipboard, 30, 30);
      renderAll(root);
      renderInspector(root);
      evaluateAndPaint(root);
      els.hint.textContent = "Pasted " + clipboard.components.length + " component(s).";
    }

    function openAction(action) {
      if (action === "copy-components") { copyComponents(); return; }
      if (action === "paste-components") { pasteComponents(); return; }
      if (action === "run-simulation") { if (!runtime.running) root.querySelector("#rl-run").click(); return; }
      if (action === "show-library") { showWorkspaceView("side"); root.querySelector("#rl-search").focus(); return; }
      if (action === "show-canvas") { showWorkspaceView("editor"); els.canvas.focus(); return; }
      if (action === "tab-chat") { runAskCommand("showConversation"); return; }
      if (action === "tab-inspector") { setSideTab("inspector"); return; }
      if (action === "tab-teacher") { setSideTab("teacher"); return; }
      if (action === "ask-circuit") { runAskCommand("showConversation"); runAskCommand("preparePrompt", ["Explain this circuit"]); return; }
      if (action === "new-chat") { runAskCommand("newChat"); runAskCommand("preparePrompt", ["Hello! "]); return; }
      if (action === "chat-history") { runAskCommand("preparePrompt", ["Hello! "]); runAskCommand("history"); return; }
      if (action === "suggest-prompt") { runAskCommand("suggestPrompt"); return; }
      if (action === "build-circuit") { runAskCommand("preparePrompt", ["Build [project] ", 6, 15]); return; }

      if (action === "reset-faults") {
        if (sim && typeof sim.clearDamage === "function") sim.clearDamage();
        evaluateAndPaint(root);
        renderInspector(root);
        els.hint.textContent = "Simulated component damage reset. Fix the circuit before running it again.";
        return;
      }

      if (action === "save-as") {
        var cur = S.current();
        showPromptDialog("Save a copy of this circuit as…", cur && cur.name ? cur.name + " copy" : "Untitled copy", function (name) {
          if (!name || !name.trim()) return;
          prepareCircuitChange();
          var copy = S.duplicateCircuit(S.state.activeId);
          var copyId = copy && copy.id;
          if (copyId) {
            S.renameCircuit(copyId, name.trim());
            S.openCircuit(copyId);
            ed.setValue(S.current().code);
            renderAll(root);
            renderCircuits(root);
            renderInspector(root);
            evaluateAndPaint(root);
            saveCurrentProject("Saved as " + name.trim() + ".");
          }
        });
        return;
      }

      if (action === "shortcuts") {
        showDialog("Keyboard shortcuts", shortcutsSheet(SHORTCUTS), {
          wide: true,
          hero: { icon: "terminal", subtitle: "Speed up your workflow with these handy shortcuts." }
        });
        return;
      }

      if (action === "project-info") {
        /* Built from the live circuit, so it cannot describe a project the
           student is not looking at. */
        var c = S.current();
        var wrap = document.createElement("div");
        var note = document.createElement("p");
        note.textContent = c.name || "Untitled circuit";
        note.className = "rl-dialog-lead";
        wrap.appendChild(note);
        wrap.appendChild(table([
          ["Components", String((c.components || []).length)],
          ["Wires", String((c.wires || []).length)],
          ["Sketch", (c.code || "").trim() ? ((c.code || "").trim().split("\n").length + " lines") : "empty"],
          ["Undo steps available", String(S.canUndo ? S.canUndo() : 0)]
        ]));
        showDialog("Project information", wrap);
        return;
      }

      if (action === "about") {
        showDialog("About Robotic Lab", aboutNode(), true);
        return;
      }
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
      if (item.setting) {
        if (!S.toggleSetting || !S.toggleSetting(item.setting)) return;
        var enabled = !!S.setting(item.setting);
        if (item.setting === "faultMode") {
          els.hint.textContent = enabled
            ? "Fault mode is on — dangerous wiring is allowed for controlled learning experiments."
            : "Fault mode is off — direct power-to-ground wiring is blocked.";
        } else if (item.setting === "advancedGuidance") {
          els.hint.textContent = enabled
            ? "Advanced teaching guidance is on — detailed electrical explanations are available."
            : "Advanced teaching guidance is off — use concise beginner explanations.";
        }
        if (item.setting === "advancedGuidance") renderInspector(root);
        return;
      }
      if (item.action) { openAction(item.action); return; }
      if (!item.target) return;
      /* A bottom-panel tab that was closed with the panel X must bring
         the panel back before its click can mean anything. */
      if (item.target.indexOf("[data-tab=") === 0) {
        showWorkspaceView("panel");
        var bottom = root.querySelector("#rl-bottom");
        if (bottom) bottom.classList.remove("is-hidden", "is-collapsed");
      }
      var el = root.querySelector(item.target);
      if (!el) return;
      if (item.focus) { el.focus(); return; }
      if (typeof el.click === "function") el.click();
    }

    /* ---------- build the menus ---------- */
    var menubar = root.querySelector("#rl-menubar");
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
      /* Reflect the real on/off state of toggle controls rather than tracking
         a copy of it — a second source of truth would drift. */
      panel.querySelectorAll("[data-toggle-for]").forEach(function (item) {
        var el = root.querySelector(item.getAttribute("data-toggle-for"));
        var on = !!(el && el.classList.contains("is-on"));
        item.classList.toggle("is-on", on);
        item.setAttribute("aria-checked", String(on));
      });
      panel.querySelectorAll("[data-setting]").forEach(function (item) {
        var on = !!(S.setting && S.setting(item.getAttribute("data-setting")));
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
        btn.id = "rl-menu-trigger-" + menuIndex;
        btn.setAttribute("role", "menuitem");
        btn.setAttribute("aria-haspopup", "menu");
        btn.setAttribute("aria-controls", "rl-menu-panel-" + menuIndex);
        btn.setAttribute("aria-expanded", "false");

        var panel = document.createElement("div");
        panel.className = "rl-menu-panel";
        panel.id = "rl-menu-panel-" + menuIndex;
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
          if (item.setting) b.setAttribute("data-setting", item.setting);
          b.addEventListener("click", function () {
            closeMenus(true);
            dispatchItem(item);
            syncToolbarToggles();
          });
          panel.appendChild(b);
        });

        btn.addEventListener("click", function (e) {
          e.stopPropagation();
          closeAskMenu();
          closeLibFilter(root);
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
    root.querySelector("#rl-grid").classList.add("is-on");

    var netBtn = root.querySelector("#rl-net-colors");
    if (netBtn) {
      netBtn.addEventListener("click", function () {
        netColors = !netColors;
        this.classList.toggle("is-on", netColors);
        applyWireColors();
        els.hint.textContent = netColors
          ? "Net colours on — every wire joined to the same node shares a colour."
          : "Wire colours back to your own palette.";
      });
    }

    root.querySelector("#rl-clear-serial").addEventListener("click", function () { serial.clear(); });
    root.querySelector("#rl-collapse").addEventListener("click", function () {
      root.querySelector("#rl-bottom").classList.toggle("is-collapsed");
    });
    root.querySelector("#rl-bottom-close").addEventListener("click", function () {
      root.querySelector("#rl-bottom").classList.add("is-hidden");
    });

    /* ----- floating canvas toolbar + Ask split menu -----
       FRONT ENDS over controls that already exist (same contract as the
       menubar): every button dispatches a click on the real element, so
       nothing is reimplemented and keyboard shortcuts keep working. */
    function syncToolbarToggles() {
      var bar = root.querySelector("#rl-toolbar");
      if (!bar) return;
      Array.prototype.forEach.call(bar.querySelectorAll("[data-tb-toggle]"), function (b) {
        var el = root.querySelector(b.getAttribute("data-tb"));
        b.classList.toggle("is-on", !!(el && el.classList.contains("is-on")));
      });
    }
    var toolbar = root.querySelector("#rl-toolbar");
    if (toolbar) {
      toolbar.addEventListener("click", function (e) {
        var b = e.target.closest("[data-tb]");
        if (!b) return;
        var el = root.querySelector(b.getAttribute("data-tb"));
        if (el && typeof el.click === "function") el.click();
        syncToolbarToggles();
      });
      syncToolbarToggles();
    }
    function closeAskMenu(restoreFocus) {
      var menu = root.querySelector("#rl-ask-menu");
      var chev = root.querySelector("#rl-ask-chevron");
      if (menu) menu.hidden = true;
      if (chev) chev.setAttribute("aria-expanded", "false");
      if (restoreFocus && chev) chev.focus();
    }
    var askChevron = root.querySelector("#rl-ask-chevron");
    var askMenu = root.querySelector("#rl-ask-menu");
    if (askChevron && askMenu) {
      askChevron.addEventListener("click", function (e) {
        e.stopPropagation();
        var willOpen = askMenu.hidden;
        closeMenus();
        closeAskMenu();
        askMenu.hidden = !willOpen;
        askChevron.setAttribute("aria-expanded", String(willOpen));
        if (willOpen) {
          closeLibFilter(root);
          askMenu.style.top = window.innerWidth <= 640 ? (askChevron.getBoundingClientRect().bottom + 6) + "px" : "";
          askMenu.querySelector('[role="menuitem"]').focus();
        }
      });
      askChevron.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault(); e.stopPropagation();
        if (askMenu.hidden) askChevron.click();
        var items = askMenu.querySelectorAll('[role="menuitem"]');
        items[e.key === "ArrowUp" ? items.length - 1 : 0].focus();
      });
      askMenu.addEventListener("keydown", function (e) {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeAskMenu(true); return; }
        if (e.key === "Tab") { closeAskMenu(true); return; }
        if (["ArrowDown", "ArrowUp", "Home", "End"].indexOf(e.key) === -1) return;
        e.preventDefault(); e.stopPropagation();
        var items = Array.prototype.slice.call(askMenu.querySelectorAll('[role="menuitem"]'));
        var index = items.indexOf(document.activeElement);
        var next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : (index + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        items[next].focus();
      });
      askMenu.addEventListener("click", function (e) {
        var item = e.target.closest("[data-ask-target],[data-ask-action]");
        if (!item) return;
        closeAskMenu();
        if (item.hasAttribute("data-ask-target")) dispatchItem({ target: item.getAttribute("data-ask-target") });
        else openAction(item.getAttribute("data-ask-action"));
      });
      document.addEventListener("click", function () { closeAskMenu(); });
    }

    /* ----- serial input (so a sketch can actually read) ----- */
    var serialInput = root.querySelector("#rl-serial-input");
    var serialSend = root.querySelector("#rl-serial-send");
    function sendSerial() {
      if (!serialInput) return;
      var text = serialInput.value;
      if (!text) return;
      runtime.sendSerial(text + "\n");
      serial.input(text);
      serialInput.value = "";
    }
    if (serialSend) serialSend.addEventListener("click", sendSerial);
    if (serialInput) {
      serialInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); sendSerial(); }
        e.stopPropagation();
      });
    }

    /* ----- circuits drawer ----- */
    var drawer = root.querySelector("#rl-drawer");
    root.querySelector("#rl-circuits-menu").addEventListener("click", function () {
      drawer.hidden = !drawer.hidden;
      if (!drawer.hidden) renderCircuits(root);
    });
    root.querySelector("#rl-drawer-close").addEventListener("click", function () { drawer.hidden = true; });

    root.querySelector("#rl-export").addEventListener("click", function () {
      S.setCode(ed.getValue());
      S.save();
      var payload = JSON.stringify(S.exportProject(), null, 2);
      var blob = new Blob([payload], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = (S.current().name || "nexora-robotic-project").replace(/[^a-z0-9_-]+/gi, "-").toLowerCase() + ".json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 0);
      serial.ok("Project exported as structured JSON.");
    });

    var importFile = root.querySelector("#rl-import-file");
    root.querySelector("#rl-import").addEventListener("click", function () { importFile.click(); });
    importFile.addEventListener("change", function () {
      var file = importFile.files && importFile.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          S.importProject(String(reader.result || ""));
          prepareCircuitChange();
          ed.setValue(S.current().code);
          renderCircuits(root);
          renderAll(root);
          renderInspector(root);
          evaluateAndPaint(root);
          serial.ok("Imported project: " + S.current().name);
          drawer.hidden = true;
        } catch (err) {
          serial.error("Import failed: " + err.message);
          showAlertDialog("Import failed", err.message);
        } finally {
          importFile.value = "";
        }
      };
      reader.onerror = function () { showAlertDialog("Import failed", "The selected circuit file could not be read. Try selecting it again."); importFile.value = ""; };
      reader.readAsText(file);
    });

    root.querySelector("#rl-drawer-list").addEventListener("click", function (e) {
      var act = e.target.closest("[data-ck-act]");
      if (act) {
        e.stopPropagation();
        var id = act.dataset.id;
        if (act.dataset.ckAct === "rename") {
          var curName = S.state.circuits.filter(function (c) { return c.id === id; })[0].name;
          showPromptDialog("Rename circuit", curName, function (n) {
            if (n && n.trim()) S.renameCircuit(id, n.trim());
            renderCircuits(root);
          });
          return;
        } else if (act.dataset.ckAct === "dup") {
          S.duplicateCircuit(id);
        } else if (act.dataset.ckAct === "del") {
          showConfirmDialog("Delete circuit", "Delete this circuit? This cannot be undone.", function (yes) {
            if (!yes) return;
            var active = S.state.activeId === id;
            if (active) prepareCircuitChange();
            S.deleteCircuit(id);
            renderCircuits(root);
            if (active) {
              ed.setValue(S.current().code);
              renderAll(root);
              renderInspector(root);
              evaluateAndPaint(root);
            }
          });
          return;
        }
        renderCircuits(root);
        ed.setValue(S.current().code);
        renderAll(root);
        evaluateAndPaint(root);
        return;
      }
      var row = e.target.closest("[data-ck]");
      if (row) {
        prepareCircuitChange();
        S.openCircuit(row.dataset.ck);
        ed.setValue(S.current().code);
        renderCircuits(root);
        renderAll(root);
        renderInspector(root);
        evaluateAndPaint(root);
        drawer.hidden = true;
      }
    });

    /* ----- PNG export (renders the live SVG with styles inlined) ----- */
    function collectCanvasCss() {
      var prefixes = ["rl-", "pv-", "pcb-", "cmp-", "bb-", "lcd-", "grid-"];
      var out = [];
      try {
        var rootStyle = window.getComputedStyle(document.documentElement);
        var vars = [];
        for (var i = 0; i < rootStyle.length; i++) {
          var prop = rootStyle[i];
          if (prop.indexOf("--") === 0) vars.push(prop + ":" + rootStyle.getPropertyValue(prop).trim());
        }
        if (vars.length) out.push(":root{" + vars.join(";") + "}");
      } catch (err) {}

      for (var s = 0; s < document.styleSheets.length; s++) {
        var rules = null;
        try { rules = document.styleSheets[s].cssRules; } catch (err2) { continue; }
        if (!rules) continue;
        for (var r = 0; r < rules.length; r++) {
          var rule = rules[r];
          if (!rule.selectorText) continue;
          var sel = rule.selectorText;
          for (var p = 0; p < prefixes.length; p++) {
            if (sel.indexOf("." + prefixes[p]) !== -1) { out.push(rule.cssText); break; }
          }
        }
      }
      /* minimum set, so the file is still readable when the
         stylesheets could not be read at all */
      out.push(".rl-wire{fill:none;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}");
      out.push(".rl-sleeve{stroke:rgba(0,0,0,.45);stroke-width:.8}");
      out.push(".rl-junction{fill:#22272e;stroke:#fff;stroke-width:1.4}");
      out.push(".pcb-lbl,.pcb-mini,.pcb-chip,.pcb-name,.cmp-mini,.cmp-lbl,.cmp-val,.bb-mini{font-family:monospace}");
      return out.join("\n");
    }

    function exportPng() {
      var c = S.current();
      if (!c.components.length) { serial.warn("Nothing to export — place a component first."); return; }
      var circuitName = String(c.name || "Untitled circuit");
      var watermark = window.NXApp.Watermark;
      if (!watermark) { serial.error("PNG export branding could not load. Refresh Robotic Lab and try again."); return; }
      var exportDetails = { circuitName: circuitName, components: c.components.length, wires: c.wires.length };
      var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      c.components.forEach(function (comp) {
        var d = lib.get(comp.type);
        minX = Math.min(minX, comp.x - 24); minY = Math.min(minY, comp.y - 34);
        maxX = Math.max(maxX, comp.x + d.w + 24); maxY = Math.max(maxY, comp.y + d.h + 44);
      });
      var w = Math.max(360, maxX - minX);
      var h = Math.max(260, maxY - minY);
      var scale = Math.min(3, Math.max(1, 1500 / w));
      var bg = window.getComputedStyle(els.canvas).backgroundColor || "#ffffff";

      var clone = els.canvas.cloneNode(true);
      clone.setAttribute("xmlns", SVGNS);
      clone.setAttribute("width", w);
      clone.setAttribute("height", h);
      clone.setAttribute("viewBox", minX + " " + minY + " " + w + " " + h);
      clone.setAttribute("style", "background:" + bg);
      var vp = clone.querySelector("#rl-viewport");
      if (vp) vp.setAttribute("transform", "translate(0,0) scale(1)");
      /* The viewBox comes from the components' own geometry, not from the
         clone's content box, so #rl-wire-hit-layer could not distort the
         framing. It goes anyway: it is a second copy of every wire at 16
         units of stroke, it paints nothing, and shipping dead invisible
         geometry into the exported file is just weight. */
      ["#rl-grid-bg", "#rl-ghost-wire", "#rl-marquee", "#rl-wire-hit-layer"].forEach(function (sel) {
        var n = clone.querySelector(sel);
        if (n) n.remove();
      });
      /* Interaction-only decoration must never be baked into the
         exported image: the snap ring, the grab handles and the
         selection's marching dashes are all state, not artwork. */
      clone.querySelectorAll(".rl-snap-ring, .rl-endpoint-handle").forEach(function (n) { n.remove(); });
      clone.querySelectorAll(".rl-pin-label, .rl-pin-hit, .rl-pin, .rl-comp-meta").forEach(function (n) { n.remove(); });
      clone.querySelectorAll(".selected, .dragging, .marquee-hint, .net-hi, .is-selected, .live").forEach(function (n) {
        n.classList.remove("selected", "dragging", "marquee-hint", "net-hi", "is-selected", "live");
      });

      var style = document.createElementNS(SVGNS, "style");
      style.textContent = collectCanvasCss();
      clone.insertBefore(style, clone.firstChild);

      var svgText = new XMLSerializer().serializeToString(clone);
      var img = new Image();
      img.onload = async function () {
        var canvas = document.createElement("canvas");
        canvas.width = Math.round(w * scale);
        var diagramHeight = Math.round(h * scale);
        var footerHeight = watermark.heightForWidth(canvas.width);
        canvas.height = diagramHeight + footerHeight;
        var g2 = canvas.getContext("2d");
        if (!g2) { serial.error("PNG export is unavailable in this browser."); return; }
        g2.fillStyle = bg;
        g2.fillRect(0, 0, canvas.width, canvas.height);
        g2.drawImage(img, 0, 0, canvas.width, diagramHeight);

        // Keep the signature card separate from the diagram's geometry.
        try {
          var signature = await watermark.render(exportDetails);
          g2.drawImage(signature, 0, diagramHeight, canvas.width, footerHeight);
        } catch (error) {
          serial.error("PNG export failed: " + (error.message || "the watermark could not be rendered."));
          return;
        }
        canvas.toBlob(function (blob) {
          if (!blob) { serial.error("PNG export failed."); return; }
          var a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = circuitName.replace(/[^a-z0-9_-]+/gi, "-").toLowerCase() + ".png";
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 0);
          serial.ok("Circuit exported as PNG.");
        }, "image/png");
      };
      img.onerror = function () { serial.error("PNG export failed — the browser could not rasterise the circuit."); };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgText);
    }

    var pngBtn = root.querySelector("#rl-export-png");
    if (pngBtn) pngBtn.addEventListener("click", exportPng);

    /* ----- example circuits ----- */
    var examplesBtn = root.querySelector("#rl-examples");
    var examplesPanel = root.querySelector("#rl-examples-panel");
    var examplesList = root.querySelector("#rl-examples-list");

    function loadExample(ex) {
      try {
        S.importProject(JSON.stringify({ project: ex.project }));
        prepareCircuitChange();
        ed.setValue(S.current().code);
        renderCircuits(root);
        renderAll(root);
        renderInspector(root);
        evaluateAndPaint(root);
        if (examplesPanel) examplesPanel.hidden = true;
        drawer.hidden = true;
        serial.ok("Loaded example: " + ex.name);
        els.hint.textContent = ex.name + " loaded — press Run to simulate it.";
      } catch (err) {
        serial.error("Could not load the example: " + err.message);
      }
    }

    if (examplesBtn && examplesPanel && examplesList) {
      examplesList.innerHTML = EXAMPLES.map(function (ex, i) {
        return '<button class="rl-example" type="button" data-example="' + i + '">' +
          "<b>" + esc(ex.name) + "</b><span>" + esc(ex.note) + "</span></button>";
      }).join("");
      examplesBtn.addEventListener("click", function () {
        examplesPanel.hidden = !examplesPanel.hidden;
      });
      root.querySelector("#rl-examples-close").addEventListener("click", function () {
        examplesPanel.hidden = true;
      });
      examplesList.addEventListener("click", function (e) {
        var b = e.target.closest("[data-example]");
        if (!b) return;
        loadExample(EXAMPLES[+b.dataset.example]);
      });
    }

    /* ----- checks jump to component ----- */
    root.querySelector("#rl-checks").addEventListener("click", function (e) {
      var row = e.target.closest("[data-jump]");
      if (!row || !row.dataset.jump) return;
      S.state.selection = [row.dataset.jump];
      refreshSelection();
      renderInspector(root);
    });

    /* ----- mobile view switch ----- */
    root.querySelectorAll("[data-view-btn]").forEach(function (b) {
      b.addEventListener("click", function () {
        showWorkspaceView(b.dataset.viewBtn);
      });
    });

    /* ----- keyboard ----- */
    /* Two-key chord (Ctrl+K then Ctrl+S) opens the shortcuts sheet. The tip in
       that sheet is only shown because this exists — without it the tip
       would be advertising a shortcut the lab does not have. */
    var chordArmed = "";
    var chordTimer = 0;
    function chordArm(key) {
      chordArmed = key;
      clearTimeout(chordTimer);
      chordTimer = setTimeout(function () { chordArmed = ""; }, 2000);
    }
    function chordTakes(key) {
      if (chordArmed !== key) return false;
      chordArmed = "";
      clearTimeout(chordTimer);
      return true;
    }

    function onKey(e) {
      if (!document.body.contains(root)) {
        document.removeEventListener("keydown", onKey);
        runtime.stop();
        return;
      }
      if (e.defaultPrevented || !root.contains(document.activeElement)) return;
      if (document.activeElement && document.activeElement.closest(".rl-dialog-backdrop, .rl-menu-panel")) return;
      var tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      var mod = e.ctrlKey || e.metaKey;
      /* Ctrl+K arms the chord; Ctrl+S then opens the sheet instead of
         saving. Ctrl+S on its own still saves. */
      if (mod && !e.shiftKey && e.key.toLowerCase() === "k") { e.preventDefault(); chordArm("k"); return; }
      if (mod && e.key.toLowerCase() === "s" && chordTakes("k")) {
        e.preventDefault();
        openAction("shortcuts");
        return;
      }
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) { if (S.redo()) { renderAll(root); evaluateAndPaint(root); } }
        else if (S.undo()) { renderAll(root); evaluateAndPaint(root); }
        return;
      }
      if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); dupSel(); return; }
      if (mod && e.key.toLowerCase() === "c") {
        e.preventDefault();
        copyComponents();
        return;
      }
      if (mod && e.key.toLowerCase() === "v") {
        e.preventDefault();
        pasteComponents();
        return;
      }
      if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); S.setCode(ed.getValue()); saveCurrentProject(); return; }

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        delSel();
        return;
      }
      if (e.key.toLowerCase() === "r") rotateSel();
      if (e.key.toLowerCase() === "w") root.querySelector("#rl-smart-route").click();
      if (e.key === "Escape") {
        /* Escape abandons whatever gesture is open, in the order they
           could be stacking: a re-route first, then a dangling wire. */
        if (endpointDrag) {
          endpointDrag = null;
          els.canvas.classList.remove("re-routing");
          clearSnapRing();
          renderAll(root);
          els.hint.textContent = "Re-route cancelled.";
          return;
        }
        cancelWire();
        clearSnapRing();
        hideTip();
        drawer.hidden = true;
      }
    }
    document.addEventListener("keydown", onKey);

    /* ----- fullscreen toggle ----- */
    var fsBtn = root.querySelector("#rl-fullscreen");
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

    /* ── NEXORA Robotic Lab control surface ──────────────────
       The stable interface NEXORA AI drives. Published from inside the
       mount closure because only this controller can repaint the canvas
       after a change — the state module has no idea a canvas exists, and
       it should not learn.

       Two rules the brief is firm about, both structural here:
         · nothing exposes SVG, DOM nodes or canvas pixels — only
           components, terminals and connections;
         · `refresh()` re-renders, `smartRoute()` runs the SAME router the
           Smart Rewire button runs, and neither reorders an endpoint.
       The AI therefore cannot move a wiring point by accident, because
       there is no operation that moves one. */
    /* Bounded copy of live simulator state for one component: scalar
       fields only, private (`__…`) bookkeeping skipped — the same
       rule the snapshot reader applies. Lets AI-side callers see
       e.g. { on: true } without dumping solver internals. */
    function componentStateInfo(comp) {
      var out = {};
      var s = comp.state;
      if (!s || typeof s !== "object") return out;
      var keys = Object.keys(s);
      var kept = 0;
      for (var i = 0; i < keys.length && kept < 8; i++) {
        var k = keys[i];
        if (!k || k.charAt(0) === "_") continue;
        var v = s[k];
        var t = typeof v;
        if (v === null || v === undefined || t === "string" || t === "number" || t === "boolean") {
          out[k] = v;
          kept++;
        }
      }
      return out;
    }

    function componentInfo(comp) {
      var d = lib.get(comp.type);
      return {
        id: comp.id,
        type: comp.type,
        name: d ? d.name : comp.type,
        category: d ? d.cat : "",
        x: comp.x,
        y: comp.y,
        rot: comp.rot || 0,
        props: Object.assign({}, comp.props || {}),
        state: componentStateInfo(comp),
        terminals: (d ? d.pins : []).map(function (p) {
          var pos = pinPos(comp, p);
          return {
            id: p.id,
            name: p.name || p.label || p.id,
            label: p.label || p.id,
            type: p.signalType || p.type || "passive",
            x: pos.x,
            y: pos.y
          };
        })
      };
    }

    var bridge = {
      root: root,

      // Camera-only teaching focus; never changes circuit geometry/history.
      focusTeachingStep: function (box) {
        if (!box || ![box.x, box.y, box.w, box.h].every(Number.isFinite) || box.w <= 0 || box.h <= 0) return false;
        var rect = els.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return false;
        view.k = Math.max(0.15, Math.min((rect.width - 40) / box.w, (rect.height - 40) / box.h, 1.4));
        view.x = (rect.width - box.w * view.k) / 2 - box.x * view.k;
        view.y = (rect.height - box.h * view.k) / 2 - box.y * view.k;
        applyView(); return true;
      },

      available: function () {
        return !!(document.body.contains(root) && S && lib);
      },

      /* ---------- read ---------- */
      getComponents: function () {
        var c = S.current();
        return (c ? c.components : []).map(componentInfo);
      },

      getComponent: function (id) {
        var comp = S.component(id);
        return comp ? componentInfo(comp) : null;
      },

      getTerminals: function (id) {
        var comp = S.component(id);
        return comp ? componentInfo(comp).terminals : null;
      },

      getWires: function () {
        var c = S.current();
        return (c ? c.wires : []).map(function (w) {
          return {
            id: w.id,
            a: { comp: w.a.comp, pin: w.a.pin },
            b: { comp: w.b.comp, pin: w.b.pin },
            color: S.wireColor(w),
            thickness: S.wireThickness(w),
            routed: !!S.wireRoute(w)
          };
        });
      },

      getCode: function () { return ed ? ed.getValue() : ""; },

      setCode: function (code) {
        if (!ed) return false;
        var text = String(code == null ? "" : code);
        if (ed.getValue() === text) return false;
        ed.setValue(text);
        S.setCode(text);
        S.save();
        return true;
      },

      /* ---------- simulation state (Phase 4) ----------
         A pure read of the simulator + runtime the Run toolbar button
         drives: status, pins, per-component runtime state, sensors,
         actuators, diagnostics, recent events and serial output.
         Pass { compact: true } for the model-facing projection
         (no per-component list). Never solves, steps or mutates. */
      getSimulationState: function (opts) {
        try {
          if (window.NXSim && typeof window.NXSim.describeSimulation === "function") {
            return window.NXSim.describeSimulation(sim, runtime, opts || {});
          }
        } catch (e) { /* fall through to the legacy shape */ }
        return { running: !!((runtime && runtime.running) || (sim && sim.running)), solved: !!(sim && sim.circuit) };
      },

      /* Pause / resume / single-step map 1:1 to the Arduino runtime
         methods the toolbar uses. Each returns whether it actually
         did something, so callers never claim a pause that did not
         happen (e.g. pausing a stopped simulation). */
      pause: function () {
        if (!runtime || !runtime.running || runtime.paused) return false;
        runtime.pause();
        return true;
      },

      resume: function () {
        if (!runtime || !runtime.running || !runtime.paused) return false;
        runtime.pause();
        return true;
      },

      /* Diagnostics from the simulator's OWN checks — the same list the
         Checks panel renders, so the AI reasons from real circuit
         information rather than generic electronics advice. */
      inspect: function () {
        var c = S.current();
        var warnings = evaluateAndPaint(root) || [];
        return {
          circuit: c ? c.name : "",
          settings: S.labSettings ? S.labSettings() : {},
          components: bridge.getComponents(),
          wires: bridge.getWires(),
          warnings: warnings.map(function (w) {
            var comp = w.comp ? S.component(w.comp) : null;
            var def = comp ? lib.get(comp.type) : null;
            return {
              level: w.level,
              message: w.msg,
              component: comp ? comp.id : null,
              componentName: def ? def.name : null
            };
          }),
          simulation: bridge.getSimulationState()
        };
      },

      clearFaultDamage: function () {
        if (!sim || typeof sim.clearDamage !== "function") return false;
        sim.clearDamage();
        evaluateAndPaint(root);
        renderInspector(root);
        return true;
      },

      /* ---------- write ---------- */
      refresh: function () {
        renderCircuits(root);
        renderAll(root);
        renderInspector(root);
        evaluateAndPaint(root);
        return true;
      },

      /* Repair absolute Smart Rewire paths after a non-pointer move (for
         example an AI move). Manual dragging calls this on pointer release;
         exposing the same seam keeps both mutation paths consistent. */
      refreshRoutes: function () {
        refreshRoutes(root);
        return true;
      },

      /* Smart Rewire, exactly as the toolbar button runs it. Returns
         { ok, changed, reason } so a caller can tell "tidied 3 wires"
         from "already optimized" instead of claiming work it did not do. */
      smartRoute: function () { return applySmartRoute(root, { announce: false }); },

      run: function () {
        serial.clear();
        evaluateAndPaint(root);
        var started = runtime.start(ed.getValue());
        if (started) root.querySelector('[data-tab="serial"]').click();
        return !!started;
      },

      stop: function () {
        stopSimulation();
        return true;
      },

      focus: function () { if (ed) ed.focus(); },

      /* ---------- transaction support ----------
         `snapshot`/`restore` let the action framework roll a failed
         multi-step action back; `transaction` wraps a whole action in ONE
         undo step, so Ctrl+Z reverses "build this circuit" rather than
         asking the user to undo each wire. */
      snapshot: function () {
        var c = S.current();
        return {
          activeId: S.state.activeId,
          circuitIds: S.state.circuits.map(function (project) { return project.id; }),
          components: JSON.parse(JSON.stringify(c.components)),
          wires: JSON.parse(JSON.stringify(c.wires)),
          code: c.code
        };
      },

      restore: function (snap, options) {
        if (!snap) return false;
        if (snap.activeId && snap.activeId !== S.state.activeId) {
          // The snapshot covers one existing project. It can undo a NEW
          // project, but must not pretend to restore two pre-existing ones.
          if (!snap.circuitIds || snap.circuitIds.indexOf(S.state.activeId) !== -1) return false;
          if (!S.state.circuits.some(function (project) { return project.id === snap.activeId; })) return false;
          S.state.circuits = S.state.circuits.filter(function (project) { return snap.circuitIds.indexOf(project.id) !== -1; });
          S.openCircuit(snap.activeId);
        }
        var c = S.current();
        c.components = JSON.parse(JSON.stringify(snap.components || []));
        c.wires = JSON.parse(JSON.stringify(snap.wires || []));
        if (typeof snap.code === "string") {
          c.code = snap.code;
          if (ed && ed.getValue() !== snap.code) ed.setValue(snap.code);
        }
        S.state.selection = [];
        bridge.refresh();
        var saved = S.save();
        return options && options.durable ? saved : true;
      },

      transaction: function (fn) { return S.transaction(fn); }
    };

    window.NXApp.roboticLabBridge = bridge;

    /* stop the sim if the user navigates away */
    document.addEventListener("nx:navigate", function bye(ev) {
      if (ev.detail.name !== "playground/robotic-lab") {
        runtime.stop();
        document.removeEventListener("fullscreenchange", fsChange);
        document.removeEventListener("keydown", onKey);
        document.removeEventListener("nx:navigate", bye);
        /* Drop the control surface with the screen, so a stale bridge
           from a replaced Robotic Lab can never be driven. */
        if (window.NXApp.roboticLabBridge && window.NXApp.roboticLabBridge.root === root) {
          delete window.NXApp.roboticLabBridge;
        }
      }
    });
  };
})();
