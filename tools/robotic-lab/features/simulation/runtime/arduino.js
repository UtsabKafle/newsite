/* ============================================================
   NEXORA · Simulation / Arduino runtime
   ------------------------------------------------------------
   Real execution of Arduino-style sketches in the browser.

   Pipeline:
     source  →  protect literals  →  preprocess  →  transpile
             →  scope-injected compile  →  cooperative scheduler

   Because every function becomes a generator, delay() can
   pause execution without freezing the page, and loops are
   interruptible (no lock-ups from `while(true)`).

   Scope injection note (important):
     The generated program is wrapped in `with (__env) { … }`
     rather than receiving the environment as `new Function`
     parameters. Passing the environment as parameters breaks in
     two ways that both used to make Run silently fail:
       1. `true` / `false` are reserved words and cannot be
          parameter names at all — every compile threw
          "Unexpected token 'true'".
       2. A sketch variable sharing a name with an environment
          entry (`int map = 3;`) threw "Identifier 'map' has
          already been declared".
     `with` makes environment lookups dynamic, so neither can
     happen, and user declarations still shadow the environment
     because the sketch body is a nested block scope.

   Supported: setup/loop, user functions, variables, arrays,
   if/else/for/while/do-while/switch, pinMode, digitalWrite/Read,
   analogWrite/Read, delay(Microseconds), millis, micros,
   map, constrain, random, min/max/abs, tone/noTone, pulseIn,
   shiftOut, Serial.begin/print/println/available/read/write,
   Servo, LiquidCrystal_I2C, DHT, Adafruit_NeoPixel, TM1637,
   Adafruit_SSD1306, SoftwareSerial, #define, #include.
   ============================================================ */

(function () {
  "use strict";

  /* ---------- Literal protection -------------------------------
     Comments and string/char literals are extracted before any
     regex work. Without this, `Serial.println("http://x")` had its
     `//x")` stripped as a comment and produced broken source.      */

  function protectLiterals(src) {
    var out = "";
    var store = [];
    var i = 0;
    var n = src.length;

    while (i < n) {
      var ch = src[i];
      var next = src[i + 1];

      /* line comment */
      if (ch === "/" && next === "/") {
        while (i < n && src[i] !== "\n") i++;
        out += " ";
        continue;
      }

      /* block comment */
      if (ch === "/" && next === "*") {
        i += 2;
        while (i < n && !(src[i] === "*" && src[i + 1] === "/")) i++;
        i = Math.min(n, i + 2);
        out += " ";
        continue;
      }

      /* string / char literal, honouring backslash escapes */
      if (ch === '"' || ch === "'") {
        var quote = ch;
        var j = i + 1;
        while (j < n) {
          if (src[j] === "\\") { j += 2; continue; }
          if (src[j] === quote) { j++; break; }
          if (src[j] === "\n") break;
          j++;
        }
        store.push(src.slice(i, Math.min(j, n)));
        out += "\u0000" + (store.length - 1) + "\u0000";
        i = j;
        continue;
      }

      out += ch;
      i++;
    }
    return { code: out, store: store };
  }

  function restoreLiterals(code, store) {
    if (!store.length) return code;
    return code.replace(/\u0000(\d+)\u0000/g, function (m, idx) {
      var v = store[+idx];
      return v === undefined ? m : v;
    });
  }

  /* ---------- Cooperative loop injection -----------------------
     A regex cannot find the end of a loop header reliably: with
     `[^{;]*` the header group happily swallows the closing paren and
     runs on into the *next* function, so `while (x); }  void loop(){`
     was rewritten into the middle of `loop()`. This scanner walks
     balanced parentheses instead, and also wraps brace-less bodies
     so `while (true) digitalWrite(1, 1);` can no longer freeze the
     tab. Literal placeholders are copied through untouched.          */

  function isWordAt(code, pos, word) {
    if (code.substr(pos, word.length) !== word) return false;
    var before = pos === 0 ? "" : code[pos - 1];
    var after = code[pos + word.length] || "";
    return !/[A-Za-z0-9_$]/.test(before) && !/[A-Za-z0-9_$]/.test(after);
  }

  function skipPlaceholder(code, pos) {
    var end = code.indexOf("\u0000", pos + 1);
    return end === -1 ? code.length : end + 1;
  }

  function injectLoopTicks(code) {
    var out = "";
    var i = 0;
    var n = code.length;
    var TICK = "{yield* __tick();";

    while (i < n) {
      if (code[i] === "\u0000") {
        var p = skipPlaceholder(code, i);
        out += code.slice(i, p);
        i = p;
        continue;
      }

      var kw = null;
      if (isWordAt(code, i, "for")) kw = "for";
      else if (isWordAt(code, i, "while")) kw = "while";
      else if (isWordAt(code, i, "do")) kw = "do";

      if (!kw) { out += code[i]; i++; continue; }

      out += kw;
      i += kw.length;

      /* leading whitespace, shared by all three keywords */
      var ws = /^\s*/.exec(code.slice(i))[0];
      out += ws;
      i += ws.length;

      if (kw === "do") {
        /* body, then the trailing `while (cond)` is copied verbatim —
           it is the do-tail, not a new loop, and must not be wrapped. */
        if (code[i] === "{") {
          out += TICK;
          i++;
          var dd = 1;
          var jd = i;
          for (; jd < n; jd++) {
            var cd = code[jd];
            if (cd === "\u0000") { jd = skipPlaceholder(code, jd) - 1; continue; }
            if (cd === "{") dd++;
            else if (cd === "}") { dd--; if (dd === 0) { jd++; break; } }
          }
          out += code.slice(i, jd);
          i = jd;
        } else {
          var kd = i;
          var sd = 0;
          for (; kd < n && kd - i < 300; kd++) {
            var cb = code[kd];
            if (cb === "\u0000") { kd = skipPlaceholder(code, kd) - 1; continue; }
            if (cb === ";") { kd++; sd = kd; break; }
            if (cb === "{" || cb === "}") break;
          }
          if (sd) {
            out += "{ yield* __tick(); " + code.slice(i, sd).trim() + " }";
            i = sd;
          }
        }

        var wsD = /^\s*/.exec(code.slice(i))[0];
        if (isWordAt(code, i + wsD.length, "while")) {
          out += wsD;
          i += wsD.length + 5;
          var wsE = /^\s*/.exec(code.slice(i))[0];
          out += "while" + wsE;
          i += wsE.length;
          if (code[i] === "(") {
            var de = 0;
            var je = i;
            for (; je < n; je++) {
              var ce = code[je];
              if (ce === "\u0000") { je = skipPlaceholder(code, je) - 1; continue; }
              if (ce === "(") de++;
              else if (ce === ")") { de--; if (de === 0) { je++; break; } }
            }
            out += code.slice(i, je);
            i = je;
          }
        }
        continue;
      }

      if (code[i] !== "(") continue;

      /* copy the header verbatim, tracking paren depth */
      var depth = 0;
      var j = i;
      for (; j < n; j++) {
        var c = code[j];
        if (c === "\u0000") { j = skipPlaceholder(code, j) - 1; continue; }
        if (c === "(") depth++;
        else if (c === ")") { depth--; if (depth === 0) { j++; break; } }
      }
      out += code.slice(i, j);
      i = j;

      var ws2 = /^\s*/.exec(code.slice(i))[0];
      out += ws2;
      i += ws2.length;

      if (code[i] === "{") { out += TICK; i++; continue; }

      /* brace-less body — wrap the single statement */
      var k = i;
      var d2 = 0;
      var stop = i;
      for (; k < n && k - i < 300; k++) {
        var c2 = code[k];
        if (c2 === "\u0000") { k = skipPlaceholder(code, k) - 1; continue; }
        if (c2 === "(" || c2 === "[") d2++;
        else if (c2 === ")" || c2 === "]") d2--;
        else if (d2 === 0 && c2 === ";") { k++; stop = k; break; }
        else if (d2 === 0 && (c2 === "{" || c2 === "}")) break;
      }
      if (!stop) continue;

      var stmt = code.slice(i, stop).trim();
      if (stmt) {
        out += "{ yield* __tick(); " + stmt + " }";
        i = stop;
      }
    }
    return out;
  }

  /* ---------- Transpiler ------------------------------------- */

  /* Names that already exist in the runtime scope. A user function
     with one of these names must not have its call sites rewritten
     to `yield*` — the builtin is not a generator. */
  var ENV_NAMES = [
    "HIGH", "LOW", "INPUT", "OUTPUT", "INPUT_PULLUP", "LED_BUILTIN",
    "A0", "A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9",
    "A10", "A11", "A12", "A13", "A14", "A15",
    "__delay", "__delayUs", "__tick", "pinMode", "digitalWrite",
    "digitalRead", "analogWrite", "analogRead", "analogReference",
    "pulseIn", "shiftOut", "shiftIn", "attachInterrupt",
    "detachInterrupt", "tone", "noTone", "millis", "micros", "map",
    "constrain", "random", "randomSeed", "min", "max", "abs", "sqrt",
    "pow", "sin", "cos", "tan", "floor", "ceil", "round", "PI",
    "Serial", "__serialBegin", "__serialAvailable", "__serialRead",
    "__serialReadString", "__serialReadUntil", "__serialParseInt",
    "__serialWrite", "__serialPrint", "__serialPrintln", "__serialFlush",
    "__print", "__println", "__servo", "__lcd", "__dht", "__neopixel",
    "__tm1637", "__oled", "__softSerial", "__ds18b20", "__mpu6050",
    "__bh1750", "__matrix", "__pwmDriver", "__sd", "__vl53l0x", "__as5600",
    "__ina219", "__hx711", "__pcf8574", "__gps", "SD", "String"
  ];

  function transpile(src) {
    var lit = protectLiterals(String(src == null ? "" : src));
    var code = lit.code;

    /* ---- conditional compilation (#if/#ifdef/#else/#endif) ----
       Evaluated in order against object-like #defines seen so far.
       Inactive lines are dropped; an unparseable condition counts as
       true so tutorial guards degrade to keeping the first branch. */
    var macroValues = {};
    var condStack = [];
    var condActive = function () {
      for (var ci = 0; ci < condStack.length; ci++) if (!condStack[ci].active) return false;
      return true;
    };
    var evalCond = function (expr) {
      var e = String(expr || "1")
        .replace(/defined\s*\(\s*([A-Za-z_]\w*)\s*\)/g, function (m, n) { return macroValues[n] !== undefined ? "1" : "0"; })
        .replace(/defined\s+([A-Za-z_]\w*)/g, function (m, n) { return macroValues[n] !== undefined ? "1" : "0"; })
        .replace(/\b[A-Za-z_]\w*\b/g, function (w) { return macroValues[w] !== undefined ? "(" + macroValues[w] + ")" : "0"; });
      try { return !!Function("return (" + e + ")")(); } catch (err) { return true; }
    };
    var condLines = code.split("\n");
    var keptLines = [];
    for (var li = 0; li < condLines.length; li++) {
      var line = condLines[li];
      var dm = /^\s*#\s*(ifdef|ifndef|if|elif|else|endif)\b\s*(.*)$/.exec(line);
      if (dm) {
        var kind = dm[1], rest = dm[2] || "";
        if (kind === "ifdef" || kind === "ifndef") {
          var on = macroValues[rest.trim()] !== undefined;
          if (kind === "ifndef") on = !on;
          condStack.push({ active: on, taken: on });
        } else if (kind === "if") {
          var onIf = evalCond(rest);
          condStack.push({ active: onIf, taken: onIf });
        } else if (kind === "elif" && condStack.length) {
          var topE = condStack[condStack.length - 1];
          var onElif = !topE.taken && evalCond(rest);
          topE.active = onElif; if (onElif) topE.taken = true;
        } else if (kind === "else" && condStack.length) {
          var topX = condStack[condStack.length - 1];
          topX.active = !topX.taken; topX.taken = true;
        } else if (kind === "endif" && condStack.length) {
          condStack.pop();
        }
        continue;
      }
      if (!condActive()) continue;
      var defm = /^\s*#define\s+([A-Za-z_]\w*)(?:[ \t]+(.*))?$/.exec(line);
      if (defm) macroValues[defm[1]] = (defm[2] || "1").trim() || "1";
      keptLines.push(line);
    }
    code = keptLines.join("\n");

    /* ---- preprocessor (safe: no comments, no literals present) ---- */
    code = code.replace(/^[ \t]*#include[^\n]*$/gm, "");
    code = code.replace(/^[ \t]*#pragma[^\n]*$/gm, "");

    /* function-like macro:  #define NAME(a,b) body
       → const NAME = (a, b) => { body }; */
    code = code.replace(
      /^[ \t]*#define[ \t]+(\w+)[ \t]*\(([^)\n]*)\)[ \t]*([^\n]*)$/gm,
      function (m, name, params, body) {
        var ps = params.split(",").map(function (p) { return p.trim(); }).filter(Boolean);
        var b = body.trim();
        return "const " + name + " = (" + ps.join(", ") + ") => { " +
          (b ? (/[;{}]\s*$/.test(b) ? b : b + ";") : "") + " };";
      }
    );

    /* object-like macro:  #define NAME value   (value optional) */
    code = code.replace(
      /^[ \t]*#define[ \t]+(\w+)[ \t]*([^\n]*)$/gm,
      function (m, name, value) {
        var v = value.trim();
        return "const " + name + " = " + (v || "1") + ";";
      }
    );

    /* any remaining preprocessor directive is dropped rather than
       left in place as a syntax error */
    code = code.replace(/^[ \t]*#[A-Za-z_][^\n]*$/gm, "");

    /* ---- library objects ---- */
    code = code.replace(/\bServo\s+(\w+)\s*;/g, "let $1 = __servo();");
    code = code.replace(/\bLiquidCrystal_I2C\s+(\w+)\s*\([^)]*\)\s*;/g, "let $1 = __lcd();");
    code = code.replace(/\bDHT\s+(\w+)\s*\(\s*([^,)]+)\s*,[^)]*\)\s*;/g, "let $1 = __dht($2);");
    code = code.replace(/\bAdafruit_NeoPixel\s+(\w+)\s*\(([^)]*)\)\s*;/g, "let $1 = __neopixel($2);");
    code = code.replace(/\bTM1637Display\s+(\w+)\s*\(([^)]*)\)\s*;/g, "let $1 = __tm1637($2);");
    code = code.replace(/\bAdafruit_SSD1306\s+(\w+)\s*\(([^)]*)\)\s*;/g, "let $1 = __oled($2);");
    code = code.replace(/\bSoftwareSerial\s+(\w+)\s*\(([^)]*)\)\s*;/g, "let $1 = __softSerial($2);");
    code = code.replace(/\bMPU6050\s+(\w+)\s*(?:\([^)]*\))?\s*;/g, "let $1 = __mpu6050();");
    code = code.replace(/\bBH1750\s+(\w+)\s*(?:\([^)]*\))?\s*;/g, "let $1 = __bh1750();");
    code = code.replace(/\bLedControl\s+(\w+)\s*(?:=\s*LedControl\s*\(([^)]*)\))?\s*;/g,
      function (m, name, args) { return "let " + name + " = __matrix(" + (args || "") + ");"; });
    code = code.replace(/\bAdafruit_PWMServoDriver\s+(\w+)\s*(?:=\s*Adafruit_PWMServoDriver\s*\(([^)]*)\))?\s*;/g,
      function (m, name) { return "let " + name + " = __pwmDriver();"; });
    /* OneWire holds the bus pin; DallasTemperature borrows it. */
    code = code.replace(/\bAdafruit_VL53L0X\s+(\w+)\s*(?:=\s*Adafruit_VL53L0X\s*\([^)]*\))?\s*;/g, "let $1 = __vl53l0x();");
    code = code.replace(/\bAS5600\s+(\w+)\s*(?:\([^)]*\))?\s*;/g, "let $1 = __as5600();");
    code = code.replace(/\b(?:Adafruit_)?INA219\s+(\w+)\s*(?:\([^)]*\))?\s*;/g, "let $1 = __ina219();");
    code = code.replace(/\bHX711\s+(\w+)\s*\(([^)]*)\)\s*;/g, "let $1 = __hx711($2);");
    code = code.replace(/\bPCF8574\s+(\w+)\s*(?:\([^)]*\))?\s*;/g, "let $1 = __pcf8574();");
    code = code.replace(/\bTinyGPSPlus\s+(\w+)\s*;/g, "let $1 = __gps();");
    code = code.replace(/\bOneWire\s+(\w+)\s*\(\s*([^)]*)\)\s*;/g, "let $1 = { pin: $2 };");
    code = code.replace(/\bDallasTemperature\s+(\w+)\s*\(\s*&\s*(\w+)\s*\)\s*;/g, "let $1 = __ds18b20($2.pin);");

    /* ---- function definitions → generators ---- */
    var fnNames = [];
    code = code.replace(
      /\b(?:(?:static|const|volatile)\s+)*(?:(?:unsigned|signed)\s+)?(?:void|long\s+long(?:\s+int)?|long\s+(?:int|double)|short(?:\s+int)?|int|long|float|double|char|byte|bool|boolean|uint8_t|int8_t|uint16_t|int16_t|uint32_t|int32_t|uint64_t|int64_t|size_t|auto|String)\s+(\w+)\s*\(([^)]*)\)\s*\{/g,
      function (m, name, params) {
        fnNames.push(name);
        var p = params
          .split(",")
          .map(function (x) {
            x = x.trim();
            if (!x || x === "void") return "";
            var parts = x.split(/\s+/);
            return parts[parts.length - 1].replace(/[*&[\]]/g, "");
          })
          .filter(Boolean)
          .join(", ");
        return "function* " + name + "(" + p + ") {";
      }
    );

    /* ---- variable declarations → let (pointer stars are dropped) ---- */
    code = code.replace(
      /\b(?:(?:const|static|volatile)\s+)*(?:(?:unsigned|signed)\s+)?(?:long\s+long(?:\s+int)?|long\s+(?:int|double)|short(?:\s+int)?|int|long|float|double|char|byte|boolean|bool|word|uint8_t|int8_t|uint16_t|int16_t|uint32_t|int32_t|uint64_t|int64_t|size_t|auto|String|File)\b\s*(?:\*+\s*)?(?=[A-Za-z_]\w*)/g,
      "let "
    );

    /* ---- arrays ---- */
    code = code.replace(/\blet\s+(\w+)\s*\[\s*\d*\s*\]\s*\[\s*\d*\s*\]\s*=\s*\{([\s\S]*?)\}\s*;/g,
      function (m, name, body) { return "let " + name + " = [" + body + "];"; });
    code = code.replace(/\blet\s+(\w+)\s*\[\s*\d*\s*\]\s*=\s*\{([^}]*)\}/g, "let $1 = [$2]");
    code = code.replace(/\blet\s+(\w+)\s*\[\s*(\d+)\s*\]\s*;/g, "let $1 = new Array($2).fill(0);");

    /* ---- Serial ---- */
    code = code.replace(/\bSerial\s*\.\s*begin\s*\(/g, "__serialBegin(");
    code = code.replace(/\bSerial\s*\.\s*println\s*\(/g, "__serialPrintln(");
    code = code.replace(/\bSerial\s*\.\s*print\s*\(/g, "__serialPrint(");
    code = code.replace(/\bSerial\s*\.\s*available\s*\(\s*\)/g, "__serialAvailable()");
    code = code.replace(/\bSerial\s*\.\s*readStringUntil\s*\(/g, "__serialReadUntil(");
    code = code.replace(/\bSerial\s*\.\s*readString\s*\(\s*\)/g, "__serialReadString()");
    code = code.replace(/\bSerial\s*\.\s*parseInt\s*\(\s*\)/g, "__serialParseInt()");
    code = code.replace(/\bSerial\s*\.\s*read\s*\(\s*\)/g, "__serialRead()");
    code = code.replace(/\bSerial\s*\.\s*write\s*\(/g, "__serialWrite(");
    code = code.replace(/\bSerial\s*\.\s*flush\s*\(\s*\)/g, "__serialFlush()");
    code = code.replace(/\bSerial\s*\.\s*end\s*\(\s*\)/g, "void 0");

    /* ---- blocking calls become yields ---- */
    code = code.replace(/\bdelayMicroseconds\s*\(/g, "yield* __delayUs(");
    code = code.replace(/\bdelay\s*\(/g, "yield* __delay(");

    /* ---- interruptible loops ----
       Guards against `while (true)` freezing the tab. do/while and
       brace-less bodies are covered too. */
    code = injectLoopTicks(code);

    /* ---- user function calls → yield* ---- */
    var protect = {};
    var live = fnNames.filter(function (n) {
      return n !== "setup" && n !== "loop" && ENV_NAMES.indexOf(n) === -1 && !protect[n];
    });
    live.forEach(function (n, i) {
      protect[n] = "\u0001" + i + "\u0001";
      code = code.split("function* " + n + "(").join(protect[n] + "(");
    });
    live.forEach(function (n) {
      code = code.replace(new RegExp("\\b" + n + "\\s*\\(", "g"), "yield* " + n + "(");
    });
    live.forEach(function (n) {
      code = code.split(protect[n] + "(").join("function* " + n + "(");
    });

    return restoreLiterals(code, lit.store);
  }

  /* ---------- Runtime ----------------------------------------- */

  function nowMs() {
    if (typeof performance !== "undefined" && performance && typeof performance.now === "function") {
      return performance.now();
    }
    return Date.now();
  }

  function Runtime(sim, hooks) {
    this.sim = sim;
    this.hooks = hooks || {};
    this.running = false;
    this.paused = false;
    this.virtual = 0;
    this.startedAt = 0;
    this.timer = null;
    this.raf = null;
    this.serialIn = "";
    this.iterations = 0;
    this.errors = 0;
    this.lastFrame = 0;
    /* Phase 4 — bounded observability rings. Lifecycle / pin /
       error events and serial output the snapshot reader
       (runtime/sim-snapshot.js) reports to NEXORA AI. Both rings
       are append-only and capped, so a long run can never grow
       memory or flood the model with per-tick data. */
    this.events = [];
    this.serialLog = [];
    this.lastError = null;
    this.startedOnce = false;
    this._lastIO = null;
    this._serialPending = "";
    this._limitations = {};
  }

  Runtime.prototype.recordEvent = function (type, msg) {
    if (!this.events) this.events = [];
    this.events.push({
      t: Math.round(this.virtual || 0),
      type: String(type || "info").slice(0, 16),
      msg: String(msg == null ? "" : msg).slice(0, 160)
    });
    if (this.events.length > 40) this.events.splice(0, this.events.length - 40);
  };

  /* Mirrors the serial monitor's line assembly: "raw" chunks are
     print() fragments, "line" ends a println(), "info" is a runtime
     status line (flagged sys so the model can tell the sketch's
     own output from the simulator's). */
  Runtime.prototype.recordSerial = function (text, kind) {
    if (!this.serialLog) this.serialLog = [];
    var s = String(text == null ? "" : text);
    if (kind === "info") {
      this._pushSerialLine(s, true);
      return;
    }
    if (kind === "line") {
      var line = (this._serialPending || "") + s;
      this._serialPending = "";
      var self = this;
      line.split(/\r?\n/).forEach(function (part) { self._pushSerialLine(part, false); });
      return;
    }
    this._serialPending = ((this._serialPending || "") + s).slice(-300);
  };

  Runtime.prototype._pushSerialLine = function (text, sys) {
    var entry = { t: Math.round(this.virtual || 0), text: String(text).slice(0, 300) };
    if (sys) entry.sys = true;
    this.serialLog.push(entry);
    if (this.serialLog.length > 30) this.serialLog.splice(0, this.serialLog.length - 30);
  };

  Runtime.prototype._flushSerial = function () {
    if (this._serialPending) {
      this._pushSerialLine(this._serialPending, false);
      this._serialPending = "";
    }
  };

  /* Transition-only I/O observation. Called on commit; compares the
     simulator's pin/servo/tone surface against the last commit and
     records only what changed — level crossings, mode changes, PWM
     on/off, servo moves ≥10° and tone start/stop. Continuous motion
     (fades, sweeps) therefore cannot flood the event ring. */
  Runtime.prototype._observeIO = function () {
    var sim = this.sim;
    if (!sim || !this.running) return;
    var logicV = sim.logicV || 5;
    var cur = { modes: {}, levels: {}, pwm: {}, servos: {}, tones: {} };
    var pin, duty;
    for (pin in sim.pinModes) cur.modes[pin] = sim.pinModes[pin];
    for (pin in sim.pinDrive) cur.levels[pin] = sim.pinDrive[pin] > logicV / 2 ? "HIGH" : "LOW";
    for (pin in sim.pinPWM) {
      duty = sim.pinPWM[pin] | 0;
      if (duty !== 0 && duty !== 255) cur.pwm[pin] = duty;
    }
    for (pin in sim.servos) cur.servos[pin] = Math.round(sim.servos[pin]);
    for (pin in sim.tones) cur.tones[pin] = sim.tones[pin];
    var prev = this._lastIO || { modes: {}, levels: {}, pwm: {}, servos: {}, tones: {} };
    this._lastIO = cur;

    for (pin in cur.modes) {
      if (prev.modes[pin] !== cur.modes[pin]) {
        this.recordEvent("pin", pin + " mode " + (prev.modes[pin] || "unset") + " -> " + cur.modes[pin]);
      }
    }
    for (pin in cur.levels) {
      if ((prev.levels[pin] || "LOW") !== cur.levels[pin]) {
        this.recordEvent("pin", pin + " " + (prev.levels[pin] || "LOW") + " -> " + cur.levels[pin]);
      }
    }
    for (pin in cur.pwm) {
      if (!(pin in prev.pwm)) this.recordEvent("pin", pin + " PWM started (duty " + cur.pwm[pin] + ")");
    }
    for (pin in prev.pwm) {
      if (!(pin in cur.pwm)) this.recordEvent("pin", pin + " PWM stopped");
    }
    for (pin in cur.servos) {
      if (prev.servos[pin] === undefined || Math.abs(cur.servos[pin] - prev.servos[pin]) >= 10) {
        this.recordEvent("servo", "servo on " + pin + " -> " + cur.servos[pin] + "°");
      }
    }
    for (pin in cur.tones) {
      if (prev.tones[pin] === undefined) this.recordEvent("tone", "tone on " + pin + " @ " + cur.tones[pin] + " Hz");
      else if (prev.tones[pin] !== cur.tones[pin]) this.recordEvent("tone", "tone on " + pin + " -> " + cur.tones[pin] + " Hz");
    }
    for (pin in prev.tones) {
      if (!(pin in cur.tones)) this.recordEvent("tone", "tone on " + pin + " stopped");
    }
  };

  Runtime.prototype.buildEnv = function () {
    var self = this;
    var io = this.sim.io();
    var serialHook = this.hooks.serial || function () {};
    /* The serial ring observes the same stream the monitor shows. */
    var out = function (text, kind) {
      try { self.recordSerial(text, kind); } catch (e) { /* observation never breaks execution */ }
      serialHook(text, kind);
    };
    function unsupported(feature) {
      if (self._limitations[feature]) return;
      self._limitations[feature] = true;
      var message = "Simulation limitation: " + feature + " is accepted for sketch compatibility but is not modelled.";
      if (self.sim && typeof self.sim.runtimeWarning === "function") self.sim.runtimeWarning("limitation:" + feature, message);
      self.recordEvent("limitation", message);
      out(message, "info");
    }

    function* __delay(ms) { yield { t: "delay", ms: Math.max(0, ms | 0) }; }
    function* __delayUs(us) { yield { t: "delay", ms: Math.max(0, us / 1000) }; }
    function* __tick() { yield { t: "tick" }; }

    /* DHT sensor object bound to the pin it was constructed with */
    function __dht(pin) {
      return {
        begin: function () { return true; },
        readTemperature: function () { return io.dhtRead(pin, "temp"); },
        readHumidity: function () { return io.dhtRead(pin, "humidity"); },
        computeHeatIndex: function (t) { return t; }
      };
    }

    function __neopixel() {
      var args = Array.prototype.slice.call(arguments);
      var count = +args[0] || 8;
      var pin = args[1] !== undefined ? args[1] : args[2];
      var buf = [];
      for (var i = 0; i < count; i++) buf.push([0, 0, 0]);
      return {
        begin: function () {},
        setBrightness: function (b) { io.neopixelBrightness(pin, b); },
        setPixelColor: function (i, r, g, b) {
          if (i < 0 || i >= count) return;
          if (g === undefined) { var c = r; r = (c >> 16) & 255; g = (c >> 8) & 255; b = c & 255; }
          buf[i] = [r | 0, g | 0, b | 0];
        },
        fill: function (r, g, b) { for (var k = 0; k < count; k++) this.setPixelColor(k, r, g, b); },
        clear: function () { for (var k = 0; k < count; k++) buf[k] = [0, 0, 0]; },
        show: function () { io.neopixelShow(pin, buf); self.dirty = true; },
        numPixels: function () { return count; }
      };
    }

    function __tm1637() {
      var args = Array.prototype.slice.call(arguments);
      var pin = args[0];
      return {
        clear: function () { io.tmDisplay(pin, null); self.dirty = true; },
        setBrightness: function () {},
        showNumberDec: function (v) { io.tmDisplay(pin, v); self.dirty = true; },
        showNumberDecEx: function (v) { io.tmDisplay(pin, v); self.dirty = true; },
        setSegments: function () {}
      };
    }

    function __oled() {
      var lines = ["", "", "", "", "", "", ""];
      var row = 0;
      var push = function () { io.oledPrint(lines); self.dirty = true; };
      return {
        begin: function () { return true; },
        clearDisplay: function () { lines = ["", "", "", "", "", "", ""]; row = 0; },
        setTextSize: function () {},
        setTextColor: function () {},
        setCursor: function (x, y) { row = Math.max(0, Math.min(6, Math.round((+y || 0) / 10))); },
        print: function (t) { lines[row] = (lines[row] || "") + String(t); push(); },
        println: function (t) {
          lines[row] = (lines[row] || "") + (t === undefined ? "" : String(t));
          row = Math.min(6, row + 1);
          push();
        },
        display: push
      };
    }

    function __softSerial() {
      var args = Array.prototype.slice.call(arguments);
      var rxPin = args[0];
      var pending = "";
      /* Text waiting from a wired UART module (GPS, Bluetooth) is
         preferred; typed input in the serial monitor is the fallback. */
      function fill() {
        if (pending) return pending;
        if (io.uartText) pending = io.uartText(rxPin) || "";
        return pending;
      }
      return {
        begin: function () {},
        end: function () {},
        available: function () { return fill().length || self.serialIn.length; },
        read: function () {
          var b = fill();
          if (b.length) { var ch = b.charCodeAt(0); pending = b.slice(1); return ch; }
          if (self.serialIn.length) {
            var c = self.serialIn.charCodeAt(0);
            self.serialIn = self.serialIn.slice(1);
            return c;
          }
          return -1;
        },
        readString: function () { var s = fill() || self.serialIn; pending = ""; self.serialIn = ""; return s; },
        readStringUntil: function (term) {
          var t = typeof term === "string" ? term : String.fromCharCode(term || 10);
          var all = (fill() || "") + self.serialIn;
          var idx = all.indexOf(t);
          if (idx === -1) return "";
          pending = ""; self.serialIn = all.slice(idx + t.length);
          return all.slice(0, idx);
        },
        print: function (v) { out(String(v), "raw"); },
        println: function (v) { out(v === undefined ? "" : String(v), "line"); },
        write: function (v) { out(typeof v === "number" ? String.fromCharCode(v) : String(v), "raw"); return 1; },
        flush: function () {}
      };
    }

    function __sd() {
      return {
        begin: function () { return true; },
        exists: function (n) { return io.sdRead(n).length > 0; },
        open: function (name, mode) { this.__open = name; this.__mode = mode; return true; },
        print: function (v) { io.sdWrite(this.__open, String(v)); },
        println: function (v) { io.sdWrite(this.__open, (v === undefined ? "" : String(v)) + "\n"); },
        write: function (v) { io.sdWrite(this.__open, String(v)); },
        close: function () {},
        remove: function () {},
        mkdir: function () {}
      };
    }

    function __vl53l0x() {
      return {
        init: function () { return true; },
        setTimeout: function () {},
        readRangeSingleMillimeters: function () { return io.vl53Read(); },
        readRangeContinuousMillimeters: function () { return io.vl53Read(); },
        getDistance: function () { return io.vl53Read(); }
      };
    }

    function __as5600() {
      return {
        begin: function () { return true; },
        getAngle: function () { return io.as5600Angle(); },
        getRawAngle: function () { return Math.round(io.as5600Angle() / 360 * 4096); },
        isMagnetDetected: function () { return true; }
      };
    }

    function __ina219() {
      return {
        begin: function () { return true; },
        getBusVoltage_V: function () { return io.ina219Read("bus"); },
        getShuntVoltage_mV: function () { return io.ina219Read("shunt"); },
        getCurrent_mA: function () { return io.ina219Read("current"); },
        getPower_mW: function () { return io.ina219Read("power"); },
        setCalibration_32V_2A: function () { unsupported("INA219 calibration"); }
      };
    }

    function __hx711(dout, sck) {
      var offset = 0;
      return {
        begin: function () { return true; },
        is_ready: function () { return true; },
        set_scale: function (s) { this.__scale = s || 1; },
        tare: function () { offset = io.hx711Read(); },
        get_value: function () { return io.hx711Read() - offset; },
        get_units: function () { return (io.hx711Read() - offset) / (this.__scale || 214); },
        read: function () { return io.hx711Read() - offset; }
      };
    }

    function __pcf8574() {
      return {
        begin: function () { return true; },
        write8: function (v) { io.pcfWrite(v); },
        read8: function () { return io.pcfRead(); },
        digitalWrite: function (pin, val) {
          var bits = io.pcfRead();
          if (val) bits |= (1 << pin); else bits &= ~(1 << pin);
          io.pcfWrite(bits);
        },
        digitalRead: function (pin) { return (io.pcfRead() >> pin) & 1; }
      };
    }

    function __gps() {
      var obj = {
        begin: function () { return true; },
        available: function () { return io.uartText ? (io.uartText(0).length ? 1 : 0) : 0; },
        encode: function () { return true; },
        location: {
          isValid: function () { return true; },
          lat: function () { return 27.7172; },
          lng: function () { return 85.3240; }
        },
        altitude: { meters: function () { return 1400; } },
        speed: { kmph: function () { return 0.4; } },
        satellites: { value: function () { return 8; } },
        hdop: { hdop: function () { return 0.9; } }
      };
      return obj;
    }

    /* A minimal I²C facade. Real sketches always call Wire.begin(), and
       without it the whole sketch died on an undefined reference. */
    function __wire() {
      return {
        begin: function () { unsupported("Wire/I2C transport"); },
        end: function () { unsupported("Wire/I2C transport"); },
        setClock: function () { unsupported("Wire/I2C transport"); },
        beginTransmission: function () { unsupported("Wire/I2C transport"); },
        endTransmission: function () { unsupported("Wire/I2C transport"); return 0; },
        requestFrom: function () { unsupported("Wire/I2C transport"); return 0; },
        write: function () { unsupported("Wire/I2C transport"); return 1; },
        read: function () { unsupported("Wire/I2C transport"); return 0; },
        available: function () { unsupported("Wire/I2C transport"); return 0; }
      };
    }

    /* A second hardware serial port, for boards that have one. */
    function __serialPort() {
      return {
        begin: function (b) { out("Serial port started at " + b + " baud", "info"); },
        end: function () {},
        print: function (v) { out(String(v), "raw"); },
        println: function (v) { out(v === undefined ? "" : String(v), "line"); },
        write: function (v) { out(typeof v === "number" ? String.fromCharCode(v) : String(v), "raw"); return 1; },
        available: function () { return self.serialIn.length; },
        read: function () {
          if (!self.serialIn.length) return -1;
          var c = self.serialIn.charCodeAt(0);
          self.serialIn = self.serialIn.slice(1);
          return c;
        },
        flush: function () {}
      };
    }

    function __ds18b20(pin) {
      return {
        begin: function () {},
        requestTemperatures: function () {},
        getTempCByIndex: function () { return io.ds18b20Read(pin); },
        getDeviceCount: function () { return 1; }
      };
    }

    function __mpu6050() {
      return {
        begin: function () { return true; },
        initialize: function () { return true; },
        getAccelerationX: function () { return io.mpuRead("ax"); },
        getAccelerationY: function () { return io.mpuRead("ay"); },
        getAccelerationZ: function () { return io.mpuRead("az"); },
        getAccelX: function () { return io.mpuRead("ax"); },
        getAccelY: function () { return io.mpuRead("ay"); },
        getAccelZ: function () { return io.mpuRead("az"); },
        getGyroX: function () { return io.mpuRead("gx"); },
        getGyroY: function () { return io.mpuRead("gy"); },
        getGyroZ: function () { return io.mpuRead("gz"); },
        getTemperature: function () { return io.mpuRead("temp"); }
      };
    }

    function __bh1750() {
      return {
        begin: function () { return true; },
        readLightLevel: function () { return io.luxRead(); },
        measureLightLevelContinuously: function () {}
      };
    }

    function __matrix() {
      return {
        shutdown: function () {},
        setIntensity: function () {},
        clearDisplay: function (addr) { io.matrixClear(); },
        setLed: function (addr, row, col, state) { io.matrixWrite(row, col, !!state); },
        setRow: function (addr, row, value) { io.matrixRow(row, value); },
        setColumn: function (addr, col, value) {
          for (var r = 0; r < 8; r++) io.matrixWrite(r, col, !!(value & (1 << r)));
        }
      };
    }

    function __pwmDriver() {
      return {
        begin: function () {},
        reset: function () {},
        setPWMFreq: function () {},
        setPWM: function (channel, on, off) {
          /* 150…600 counts is the usual 0…180° servo range */
          var angle = ((+off || 0) - 150) / (600 - 150) * 180;
          io.servoDriverSet(channel, Math.max(0, Math.min(180, angle)));
          self.dirty = true;
        }
      };
    }

    var mcuSpec = (this.sim.mcuDef && this.sim.mcuDef.sim && this.sim.mcuDef.sim.mcu) || {};

    return {
      HIGH: 1, LOW: 0, INPUT: "INPUT", OUTPUT: "OUTPUT", INPUT_PULLUP: "INPUT_PULLUP",
      LED_BUILTIN: mcuSpec.ledBuiltin != null ? mcuSpec.ledBuiltin : 13,
      A0: "A0", A1: "A1", A2: "A2", A3: "A3", A4: "A4", A5: "A5",
      A6: "A6", A7: "A7", A8: "A8", A9: "A9", A10: "A10", A11: "A11",
      A12: "A12", A13: "A13", A14: "A14", A15: "A15",

      __delay: __delay,
      __delayUs: __delayUs,
      __tick: __tick,

      pinMode: io.pinMode,
      digitalWrite: function (p, v) { io.digitalWrite(p, v); self.dirty = true; },
      digitalRead: io.digitalRead,
      analogWrite: function (p, v) { io.analogWrite(p, v); self.dirty = true; },
      analogRead: io.analogRead,
      analogReference: function () { unsupported("analog reference selection"); },
      pulseIn: function (p, state, timeout) { return io.pulseIn(p, state, timeout); },
      shiftOut: function (dataPin, clockPin, bitOrder, value) {
        io.shiftOut(dataPin, clockPin, bitOrder, value); self.dirty = true;
      },
      shiftIn: function () { unsupported("shiftIn"); return 0; },
      attachInterrupt: function () { unsupported("interrupt handlers"); },
      detachInterrupt: function () { unsupported("interrupt handlers"); },
      tone: function (p, f) { io.tone(p, f); self.dirty = true; },
      noTone: function (p) { io.noTone(p); self.dirty = true; },

      millis: function () { return Math.floor(self.virtual); },
      micros: function () { return Math.floor(self.virtual * 1000); },
      map: function (x, a, b, c, d) { return ((x - a) * (d - c)) / (b - a) + c; },
      constrain: function (x, a, b) { return Math.min(b, Math.max(a, x)); },
      random: function (a, b) {
        if (b === undefined) { b = a; a = 0; }
        return Math.floor(Math.random() * (b - a)) + a;
      },
      randomSeed: function () {},
      min: Math.min, max: Math.max, abs: Math.abs, sqrt: Math.sqrt, pow: Math.pow,
      sin: Math.sin, cos: Math.cos, tan: Math.tan,
      floor: Math.floor, ceil: Math.ceil, round: Math.round,
      PI: Math.PI,
      String: function (v) { return v === undefined ? "" : String(v); },

      __serialBegin: function (baud) { out("Serial started at " + baud + " baud", "info"); },
      __serialPrint: function (v) { out(String(v), "raw"); },
      __serialPrintln: function (v) { out(v === undefined ? "" : String(v), "line"); },
      __serialAvailable: function () { return self.serialIn.length; },
      __serialRead: function () {
        if (!self.serialIn.length) return -1;
        var c = self.serialIn.charCodeAt(0);
        self.serialIn = self.serialIn.slice(1);
        return c;
      },
      __serialReadString: function () { var s = self.serialIn; self.serialIn = ""; return s; },
      __serialReadUntil: function (term) {
        var t = typeof term === "string" ? term : String.fromCharCode(term || 10);
        var idx = self.serialIn.indexOf(t);
        if (idx === -1) return "";
        var s = self.serialIn.slice(0, idx);
        self.serialIn = self.serialIn.slice(idx + t.length);
        return s;
      },
      __serialParseInt: function () {
        /* Real Arduino parseInt() skips leading characters that are not
           digits or a minus sign, and consumes them. Without that a
           trailing newline left the buffer non-empty forever, so
           `while (Serial.available())` spun and every read returned 0. */
        var i = 0;
        while (i < self.serialIn.length && !/[-\d]/.test(self.serialIn[i])) i++;
        var m = /^-?\d+/.exec(self.serialIn.slice(i));
        if (!m) { self.serialIn = ""; return 0; }
        self.serialIn = self.serialIn.slice(i + m[0].length);
        return parseInt(m[0], 10);
      },
      __serialWrite: function (v) {
        var ch = typeof v === "number" ? String.fromCharCode(v) : String(v);
        out(ch, "raw");
        return 1;
      },
      __serialFlush: function () {},

      __print: function (v) { out(String(v), "raw"); },
      __println: function (v) { out(v === undefined ? "" : String(v), "line"); },

      __servo: function () {
        var pin = null;
        return {
          attach: function (p) { pin = p; io.servoAttach(p); self.dirty = true; },
          detach: function () { pin = null; },
          write: function (a) { if (pin !== null) { io.servoWrite(pin, a); self.dirty = true; } },
          writeMicroseconds: function (us) {
            if (pin === null) return;
            io.servoWrite(pin, Math.max(0, Math.min(180, ((+us || 1500) - 544) / (2400 - 544) * 180)));
            self.dirty = true;
          },
          read: function () { return self.sim.servos[self.sim.pinName(pin)] || 0; }
        };
      },

      __lcd: function () {
        /* Real HD44780 behaviour: a 16×2 character buffer with a
           cursor. print() overwrites from the cursor rather than
           appending, which is why the old model produced
           "loops: 1loops: 2loops: 3…" on a counter. */
        var blank = function () {
          return [" ", " ", " ", " ", " ", " ", " ", " ",
                  " ", " ", " ", " ", " ", " ", " ", " "];
        };
        var l1 = blank();
        var l2 = blank();
        var row = 0;
        var col = 0;
        var flush = function () { io.lcdPrint(l1.join(""), l2.join("")); self.dirty = true; };
        return {
          init: function () {}, begin: function () {}, backlight: function () {},
          clear: function () { l1 = blank(); l2 = blank(); col = 0; flush(); },
          home: function () { col = 0; },
          setCursor: function (c, r) {
            col = Math.max(0, Math.min(15, (+c || 0) | 0));
            row = (+r || 0) ? 1 : 0;
          },
          print: function (t) {
            var s = t === undefined ? "" : String(t);
            var line = row === 0 ? l1 : l2;
            for (var i = 0; i < s.length && col < 16; i++) line[col++] = s[i];
            flush();
          },
          write: function (code) {
            var line = row === 0 ? l1 : l2;
            if (col < 16) line[col++] = String.fromCharCode(code | 0);
            flush();
          }
        };
      },

      __dht: __dht,
      __neopixel: __neopixel,
      __tm1637: __tm1637,
      __oled: __oled,
      __softSerial: __softSerial,
      __ds18b20: __ds18b20,
      __mpu6050: __mpu6050,
      __bh1750: __bh1750,
      __matrix: __matrix,
      __pwmDriver: __pwmDriver,
      __sd: __sd,
      __vl53l0x: __vl53l0x,
      __as5600: __as5600,
      __ina219: __ina219,
      __hx711: __hx711,
      __pcf8574: __pcf8574,
      __gps: __gps,
      SD: __sd(),

      /* ---------- library constants and helpers ----------
         Sketches copy these straight out of tutorials, so an
         undefined NEO_GRB or a missing Wire object used to take the
         whole program down with a ReferenceError. */
      F: function (s) { return s; },
      Wire: __wire(),
      Serial1: __serialPort(),
      Serial2: __serialPort(),
      Serial3: __serialPort(),

      NEO_GRB: 0x52, NEO_RGB: 0x06, NEO_BRG: 0x61, NEO_RBG: 0x09,
      NEO_GBR: 0x1A, NEO_BGR: 0x19, NEO_GRBW: 0x53,
      NEO_KHZ800: 0x0000, NEO_KHZ400: 0x0100,

      digitalPinToInterrupt: function (p) { return p; },
      analogReadResolution: function () { unsupported("analog read resolution"); },
      analogWriteResolution: function () { unsupported("analog write resolution"); },
      ledcSetup: function () { unsupported("ESP32 LEDC channel setup"); },
      ledcAttachPin: function () { unsupported("ESP32 LEDC pin attachment"); },
      ledcWrite: function (ch, duty) { io.analogWrite(ch, duty); self.dirty = true; },
      neopixelWrite: function () { unsupported("neopixelWrite"); },

      atoi: function (s) { return parseInt(String(s), 10) || 0; },
      atof: function (s) { return parseFloat(String(s)) || 0; },
      strlen: function (s) { return String(s).length; },
      dtostrf: function (v) { return String(v); },
      isDigit: function (c) { return /[0-9]/.test(String.fromCharCode(c)); }
    };
  };

  Runtime.prototype.compile = function (source) {
    var js = transpile(source);
    var env = this.buildEnv();

    /* eslint-disable no-new-func */
    var factory = new Function(
      "__env",
      "with (__env) {\n" + js +
      "\nreturn { setup: typeof setup === 'function' ? setup : null," +
      " loop: typeof loop === 'function' ? loop : null };\n}"
    );
    return factory.call(null, env);
  };

  Runtime.prototype.start = function (source) {
    var self = this;
    this.stop();

    var prog;
    try {
      prog = this.compile(source);
    } catch (err) {
      this.lastError = "Compile error: " + err.message;
      this.recordEvent("error", this.lastError);
      if (this.hooks.error) this.hooks.error(this.lastError);
      return false;
    }
    if (!prog.loop && !prog.setup) {
      this.lastError = "No setup() or loop() found in the sketch.";
      this.recordEvent("error", this.lastError);
      if (this.hooks.error) this.hooks.error(this.lastError);
      return false;
    }

    /* A fresh run must not inherit pin modes, PWM or servo positions
       from the previous run — a sketch that skips pinMode() would
       otherwise silently behave differently the second time. */
    this.sim.resetPins();

    this.program = prog;
    this.running = true;
    this.paused = false;
    this.virtual = 0;
    this.iterations = 0;
    this.errors = 0;
    this.lastError = null;
    this.startedOnce = true;
    this._lastIO = null;
    this._serialPending = "";
    this._limitations = {};
    this.recordEvent("started", "run started");
    this.dirty = false;
    this.lastFrame = nowMs();
    this.phase = "setup";
    this.gen = prog.setup ? prog.setup() : null;
    if (!this.gen) { this.phase = "loop"; this.gen = prog.loop(); }

    if (this.hooks.state) this.hooks.state("running");
    this.pump();
    return true;
  };

  Runtime.prototype.pump = function () {
    var self = this;
    if (!this.running || this.paused) return;

    var budgetEnd = nowMs() + 8;
    var guard = 0;

    try {
      while (nowMs() < budgetEnd && guard < 20000) {
        guard += 1;
        var res = this.gen.next();

        if (res.done) {
          if (this.phase === "setup") {
            this.phase = "loop";
            if (!this.program.loop) { this.finish("Sketch finished (no loop)."); return; }
          } else {
            this.iterations += 1;
          }
          this.gen = this.program.loop();
          this.commit();
          continue;
        }

        var y = res.value;
        if (y && y.t === "delay") {
          this.virtual += y.ms;
          this.commit();
          /* zero-length delays still need to yield to the event loop,
             otherwise `delay(0)` inside a loop would spin forever */
          this.timer = window.setTimeout(function () { self.pump(); }, Math.min(Math.max(y.ms, 0), 1000));
          return;
        }
        /* tick: keep going until the frame budget runs out */
      }
    } catch (err) {
      this.errors += 1;
      this.lastError = "Runtime error: " + err.message;
      this.recordEvent("error", this.lastError);
      this.finish(null);
      if (this.hooks.error) this.hooks.error(this.lastError);
      return;
    }

    /* Advance virtual time by the real time this slice consumed so
       millis() tracks wall-clock while the sketch is busy. */
    var t = nowMs();
    this.virtual += Math.min(40, Math.max(1, t - this.lastFrame));
    this.lastFrame = t;
    this.commit();
    this.raf = window.requestAnimationFrame(function () { self.pump(); });
  };

  /* Push electrical changes out to the UI (throttled by the caller) */
  Runtime.prototype.commit = function () {
    try { this._observeIO(); } catch (e) { /* observation never breaks execution */ }
    if (this.hooks.tick) this.hooks.tick();
  };

  Runtime.prototype.pause = function () {
    if (!this.running) return;
    this.paused = !this.paused;
    this.recordEvent("state", this.paused ? "paused" : "resumed");
    if (this.hooks.state) this.hooks.state(this.paused ? "paused" : "running");
    if (!this.paused) this.pump();
  };

  /* Execute exactly one yield — step debugging */
  Runtime.prototype.step = function () {
    if (!this.running || !this.gen) return;
    this.paused = true;
    try {
      var res = this.gen.next();
      if (res.done) {
        if (this.phase === "setup") {
          this.phase = "loop";
          if (!this.program.loop) {
            this.finish("Sketch finished (no loop).");
            return;
          }
          this.gen = this.program.loop();
        } else {
          this.gen = this.program.loop();
          this.iterations += 1;
        }
      } else if (res.value && res.value.t === "delay") {
        this.virtual += res.value.ms;
      }
      this.commit();
      if (this.hooks.state) this.hooks.state("paused");
    } catch (err) {
      this.errors += 1;
      this.lastError = "Runtime error: " + err.message;
      this.recordEvent("error", this.lastError);
      if (this.hooks.error) this.hooks.error(this.lastError);
      this.finish(null);
    }
  };

  /* Text typed into the serial monitor, consumed by Serial.read() */
  Runtime.prototype.sendSerial = function (text) {
    this.serialIn += String(text == null ? "" : text);
    if (this.serialIn.length > 4096) this.serialIn = this.serialIn.slice(-4096);
  };

  Runtime.prototype.finish = function (msg) {
    this.running = false;
    this.paused = false;
    if (this.timer) window.clearTimeout(this.timer);
    if (this.raf) window.cancelAnimationFrame(this.raf);
    this.timer = this.raf = null;
    this._flushSerial();
    if (msg) {
      try { this.recordSerial(msg, "info"); } catch (e) { /* observation never breaks execution */ }
      if (this.hooks.serial) this.hooks.serial(msg, "info");
    }
    this.recordEvent("finished", msg || "run finished");
    if (this.hooks.state) this.hooks.state("stopped");
  };

  Runtime.prototype.stop = function () {
    if (this.timer) window.clearTimeout(this.timer);
    if (this.raf) window.cancelAnimationFrame(this.raf);
    this.timer = this.raf = null;
    var was = this.running;
    this.running = false;
    this.paused = false;
    if (was) {
      this._flushSerial();
      this.recordEvent("stopped", "run stopped");
      if (this.hooks.state) this.hooks.state("stopped");
    }
  };

  window.NXSim = window.NXSim || {};
  window.NXSim.ArduinoRuntime = Runtime;
  window.NXSim.transpile = transpile;
  window.NXSim.protectLiterals = protectLiterals;
})();
