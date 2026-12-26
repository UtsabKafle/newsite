/* ============================================================
   NEXORA · Robotic Lab / Advanced project hardware
   ------------------------------------------------------------
   The parts a project needs once it outgrows LEDs and a single DC
   motor: stepper drive, high-current H-bridges, position feedback,
   radio and GPS links, data logging, and the power electronics
   that hold a robot together.

   Artwork uses the shared kit from pro-components.js, and every
   electrical model is declarative so the engine needs no new code
   beyond the three hooks added for this set:
     sim.stepper      STEP/DIR driver → coil energisation
     sim.uart         a module that streams text to the sketch
     sim.switches     several contacts on one board
   ============================================================ */

(function () {
  "use strict";

  var K = window.NXData && window.NXData.rlKit;
  var lib = window.NXData && window.NXData.rlComponents;
  if (!K || !lib) return;

  var add = K.add;
  var defs = K.defs;
  var hole = K.hole;
  var pad = K.pad;
  var smd = K.smd;
  var header = K.header;
  var t = K.t;
  var icBody = K.icBody;

  /* a plain breakout board with plated mounting holes */
  function board(p, w, h, fill, stroke, holes) {
    return defs(p) +
      '<g filter="url(#' + p + '-sh)">' +
        '<rect x="0" y="0" width="' + w + '" height="' + h + '" rx="4" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.4"/>' +
        '<path d="M4 5H' + (w - 4) + 'V' + (h - 5) + 'H4Z" fill="none" stroke="#ffffff" stroke-width=".7" opacity=".16"/>' +
      '</g>' +
      (holes === false ? "" : hole(11, 11, 3.4) + hole(w - 11, 11, 3.4) + hole(11, h - 11, 3.4) + hole(w - 11, h - 11, 3.4));
  }

  function supply(vcc, gnd, min) {
    var s = { vcc: vcc, gnd: gnd };
    if (min != null) s.min = min;
    return s;
  }

  /* ============================================================
     STEPPER DRIVE
     ============================================================ */

  add({
    id: "a4988",
    name: "Stepper Driver (A4988)",
    cat: "Drivers",
    displayName: "A4988 Stepper Motor Driver", manufacturer: "Allegro", model: "A4988",
    type: "Microstepping stepper driver", subcategory: "Motor Drivers",
    aliases: ["a4988", "stepper driver", "drv8825", "pololu stepper", "step dir"], tags: ["stepper", "microstepping", "cnc", "3d printer"],
    w: 150, h: 138,
    desc: "Step-and-direction stepper driver with a built-in translator. Two pins from the Arduino become a full step/direction interface for one bipolar motor.",
    info: {
      "Motor supply": "VMOT, 8–35 V (needs a 100 µF capacitor across it)",
      "Logic supply": "VDD, 3–5.5 V",
      "Output": "Up to 1 A per coil without a heatsink, 2 A with one",
      "Microstepping": "MS1/MS2/MS3 select full, 1/2, 1/4, 1/8 or 1/16 step",
      "Current limit": "Set by the Vref trimmer before connecting a motor",
      "Pins of note": "RESET and SLEEP must be tied high or the driver stays off"
    },
    datasheet: "https://www.allegromicro.com/~/media/Files/Datasheets/A4988-Datasheet.ashx",
    props: [],
    sim: {
      role: "stepper-driver",
      supply: supply("VMOT", "GND", 7),
      stepper: {
        step: "STEP", dir: "DIR", enable: "EN",
        vmot: "VMOT", gnd: "GND",
        rst: "RST", slp: "SLP",
        coils: [["1A", "1B"], ["2A", "2B"]]
      }
    },
    educational: {
      what: "A driver that turns two control pins — a step pulse and a direction level — into the four coil currents a stepper motor needs.",
      works: "Every rising edge on STEP advances the internal translator by one microstep, and it energises the two H-bridges accordingly. DIR chooses which way the sequence runs, so the rotor moves one way or the other.",
      connect: "VMOT to the motor supply with a 100 µF capacitor right at the board, VDD to 5 V, and all grounds common. Tie RESET and SLEEP to VDD. Motor coils go to 1A/1B and 2A/2B. Set the current limit with the trimmer before you connect the motor."
    },
    pins: [
      { id: "EN", x: 18, y: 26, label: "EN", type: "signal" },
      { id: "MS1", x: 18, y: 39, label: "MS1", type: "signal" },
      { id: "MS2", x: 18, y: 52, label: "MS2", type: "signal" },
      { id: "MS3", x: 18, y: 65, label: "MS3", type: "signal" },
      { id: "RST", x: 18, y: 78, label: "RESET", type: "signal" },
      { id: "SLP", x: 18, y: 91, label: "SLEEP", type: "signal" },
      { id: "STEP", x: 18, y: 104, label: "STEP", type: "signal" },
      { id: "DIR", x: 18, y: 117, label: "DIR", type: "signal" },
      { id: "VMOT", x: 132, y: 26, label: "VMOT", type: "power" },
      { id: "GND", x: 132, y: 39, label: "GND", type: "gnd" },
      { id: "2B", x: 132, y: 52, label: "2B", type: "passive" },
      { id: "2A", x: 132, y: 65, label: "2A", type: "passive" },
      { id: "1A", x: 132, y: 78, label: "1A", type: "passive" },
      { id: "1B", x: 132, y: 91, label: "1B", type: "passive" },
      { id: "VDD", x: 132, y: 104, label: "VDD", type: "power" },
      { id: "GND1", x: 132, y: 117, label: "GND", type: "gnd" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var steps = st.steps || 0;
      var s = board("pv-a4988", 150, 138, "#1c3f6b", "#0d2242");
      /* the driver IC and its heatsink */
      s += '<rect x="58" y="42" width="42" height="42" rx="3" fill="url(#pv-a4988-black)" stroke="#05070a"/>';
      s += '<path d="M62 46h34v34H62Z" fill="none" stroke="#7d8691" stroke-width="1" opacity=".55"/>';
      s += '<path d="M66 50h26M66 58h26M66 66h26M66 74h26" stroke="#5c656f" stroke-width="1.4" opacity=".7"/>';
      s += t(79, 96, "A4988", "pcb-mini", "middle", "#dbe2ea");
      s += smd(52, 106, 14, 6) + smd(84, 106, 14, 6) + smd(66, 30, 14, 6);
      s += '<circle cx="79" cy="120" r="6" fill="#2465a8" stroke="#123d6a"/>';
      s += '<path d="M75 120h8" stroke="#d7dbe1" stroke-width="1.6"/>';
      s += t(79, 132, "Vref", "pcb-mini", "middle", "#9fc4e8");
      /* pin sockets on both columns, exactly where the pads are */
      var pins = lib.get("a4988").pins;
      s += pins.map(function (p) {
        return '<g><rect x="' + (p.x - 6) + '" y="' + (p.y - 6) + '" width="12" height="12" rx="1.4" fill="#0b1016" stroke="#27323c" stroke-width=".7"/>' +
          '<rect x="' + (p.x - 3) + '" y="' + (p.y - 3) + '" width="6" height="6" rx=".8" fill="#c6a24a"/></g>';
      }).join("");
      s += pins.map(function (p) {
        var right = p.x > 75;
        return '<text class="pcb-lbl pv-pin-label" x="' + (right ? p.x - 12 : p.x + 12) + '" y="' + (p.y + 3) + '"' +
          (right ? ' text-anchor="end"' : "") + '>' + p.label + '</text>';
      }).join("");
      s += t(79, -7, "STEP " + steps + (st.enabled === false ? " · DISABLED" : st.powered ? " · READY" : " · NO VMOT"), "cmp-mini", "middle");
      return s;
    }
  });

  add({
    id: "nema17",
    name: "Stepper Motor (NEMA 17)",
    cat: "Motors",
    displayName: "NEMA 17 Bipolar Stepper", model: "17HS4401 · 1.5 A",
    type: "Bipolar stepper motor", subcategory: "Stepper Motors",
    aliases: ["nema17", "nema 17", "stepper motor", "17hs4401"], tags: ["stepper", "bipolar", "cnc", "precision"],
    w: 128, h: 146,
    desc: "The standard 42 mm bipolar stepper. Two coils, 200 full steps per revolution, and enough torque to move a small robot or a 3D printer axis.",
    info: {
      "Frame": "NEMA 17 (42 × 42 mm)",
      "Step angle": "1.8° (200 steps per revolution)",
      "Coils": "Two, marked A and B",
      "Current": "1.5 A per coil",
      "Holding torque": "≈40 N·cm",
      "Drive": "Always through a current-limited driver — never straight from a GPIO"
    },
    spec: { volts: 12, steps: 200 },
    props: [],
    sim: { role: "stepper-motor" },
    educational: {
      what: "A motor that moves in precise steps instead of spinning freely, so you always know where the shaft is without a sensor.",
      works: "Two coils are energised in a repeating sequence. Each change pulls the rotor one step forward; reverse the sequence and it steps backwards. Because the position is counted rather than measured, it never drifts.",
      connect: "The four wires are two coil pairs. Find the pairs with a multimeter (a pair reads a few ohms, across pairs reads open) and connect them to the driver's 1A/1B and 2A/2B. Never connect or disconnect the motor while the driver is powered."
    },
    pins: [
      { id: "1", x: 24, y: 138, label: "A+", type: "passive" },
      { id: "2", x: 48, y: 138, label: "A−", type: "passive" },
      { id: "3", x: 72, y: 138, label: "B+", type: "passive" },
      { id: "4", x: 96, y: 138, label: "B−", type: "passive" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var ang = st.angle || 0;
      var s = defs("pv-n17") +
        '<g filter="url(#pv-n17-sh)">' +
          '<rect x="22" y="16" width="84" height="84" rx="5" fill="url(#pv-n17-metal)" stroke="#69727c" stroke-width="1.5"/>' +
          '<circle cx="64" cy="58" r="38" fill="#b9c0c8" stroke="#8b939d"/>' +
          '<circle cx="64" cy="58" r="30" fill="#a3aab3"/>' +
          '<g transform="rotate(' + ang + ' 64 58)">' +
            '<circle cx="64" cy="58" r="17" fill="#7c858f" stroke="#5b636d"/>' +
            '<path d="M64 45v13" stroke="#e6ebf0" stroke-width="3" stroke-linecap="round"/>' +
          '</g>' +
          hole(30, 24, 3.6) + hole(98, 24, 3.6) + hole(30, 92, 3.6) + hole(98, 92, 3.6) +
          '<text class="pcb-mini" x="64" y="118" text-anchor="middle" fill="#4a525c">17HS4401</text>' +
        '</g>' +
        '<path d="M24 100v38M48 100v38M72 100v38M104 100v38" stroke="#c0392b" stroke-width="2"/>' +
        '<path d="M24 100v38M48 100v38" stroke="#2c3e50" stroke-width="2"/>' +
        header(24, 138, 24, ["A+", "A−"], { labelDy: 0, names: false, r: 3.2 }) +
        header(72, 138, 24, ["B+", "B−"], { labelDy: 0, names: false, r: 3.2 }) +
        '<text class="cmp-lbl" x="24" y="152" text-anchor="middle">A+</text>' +
        '<text class="cmp-lbl" x="48" y="152" text-anchor="middle">A−</text>' +
        '<text class="cmp-lbl" x="72" y="152" text-anchor="middle">B+</text>' +
        '<text class="cmp-lbl" x="96" y="152" text-anchor="middle">B−</text>' +
        t(64, -6, st.energised ? ("HOLDING " + Math.round(ang) + "° · " + (st.torque || 0) + " N·cm") : "UNPOWERED", "cmp-mini", "middle");
      return s;
    }
  });

  /* ============================================================
     HIGH-CURRENT DRIVES
     ============================================================ */

  add({
    id: "drv8833",
    name: "Motor Driver (DRV8833)",
    cat: "Drivers",
    displayName: "DRV8833 Dual H-Bridge", manufacturer: "Texas Instruments", model: "DRV8833",
    type: "Dual low-voltage H-bridge module", subcategory: "Motor Drivers",
    aliases: ["drv8833", "low voltage driver", "dual h bridge", "pololu drv8833"], tags: ["dc motor", "h-bridge", "low voltage", "3.3v"],
    w: 196, h: 108,
    desc: "Small dual H-bridge that works down at 2.7 V, which makes it the natural choice for a 3.3 V board or a single LiPo cell.",
    info: {
      "Motor supply": "VM, 2.7–10.8 V",
      "Logic supply": "VCC, 2.7–5.5 V",
      "Current": "1.5 A per channel, 2 A peak",
      "Drop": "≈0.4 V at 1 A",
      "Control": "Two inputs per channel; PWM either one for speed"
    },
    datasheet: "https://www.ti.com/lit/ds/symlink/drv8833.pdf",
    props: [{ key: "enaJumper", label: "SLP tied high", type: "bool", value: true }, { key: "enbJumper", label: "Channel B enabled", type: "bool", value: true }],
    sim: {
      role: "motor-driver",
      driverPins: {
        vmot: "VM", logic: "VCC", gnd: "GND",
        a: { in1: "AIN1", in2: "AIN2", en: "SLP", out1: "AOUT1", out2: "AOUT2" },
        b: { in1: "BIN1", in2: "BIN2", en: "SLP", out1: "BOUT1", out2: "BOUT2" },
        drop: 0.4, logicMin: 2.7, aJumper: "enaJumper", bJumper: "enbJumper"
      }
    },
    educational: {
      what: "A modern replacement for the L293D in small robots. It runs from 2.7 V, so it works from one LiPo cell and wastes much less energy as heat.",
      works: "Each channel is four MOSFETs that can connect the motor either way round, brake it, or leave it coasting. The SLP pin must be high or the whole chip sleeps.",
      connect: "VM to the battery, VCC to the logic rail, grounds common. Motor between AOUT1 and AOUT2. Tie SLP to VCC, or to a pin if you want to shut the driver down."
    },
    pins: [
      { id: "AOUT1", x: 22, y: 10, label: "AOUT1", type: "passive" },
      { id: "AOUT2", x: 50, y: 10, label: "AOUT2", type: "passive" },
      { id: "BOUT1", x: 110, y: 10, label: "BOUT1", type: "passive" },
      { id: "BOUT2", x: 138, y: 10, label: "BOUT2", type: "passive" },
      { id: "AIN1", x: 14, y: 98, label: "AIN1", type: "signal" },
      { id: "AIN2", x: 38, y: 98, label: "AIN2", type: "signal" },
      { id: "BIN1", x: 62, y: 98, label: "BIN1", type: "signal" },
      { id: "BIN2", x: 86, y: 98, label: "BIN2", type: "signal" },
      { id: "SLP", x: 110, y: 98, label: "SLP", type: "signal" },
      { id: "VCC", x: 134, y: 98, label: "VCC", type: "power" },
      { id: "GND", x: 158, y: 98, label: "GND", type: "gnd" },
      { id: "VM", x: 182, y: 98, label: "VM", type: "power" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var s = board("pv-drv88", 196, 108, "#17496f", "#0a2c47");
      s += icBody(61, 36, 74, 34, "DRV8833", "2 × 1.5 A", 10);
      s += t(98, 26, "LOW-VOLTAGE DUAL H-BRIDGE", "pcb-mini", "middle", "#cfe0f2");
      s += t(48, 84, "A " + (st.channelA || "—"), "pcb-mini", "middle", "#9fe0bd");
      s += t(148, 84, "B " + (st.channelB || "—"), "pcb-mini", "middle", "#9fe0bd");
      s += smd(24, 40, 12, 6) + smd(160, 40, 12, 6) + smd(24, 54, 12, 6) + smd(160, 54, 12, 6);
      s += '<circle cx="98" cy="84" r="4" fill="' + (st.powered ? "#40e58e" : "#25402f") + '"/>';
      s += header(22, 10, 28, ["AOUT1", "AOUT2"], { labelDy: -8 });
      s += header(110, 10, 28, ["BOUT1", "BOUT2"], { labelDy: -8 });
      s += header(14, 98, 24, ["AIN1", "AIN2", "BIN1", "BIN2", "SLP", "VCC", "GND", "VM"], { labelDy: 16, r: 3.1 });
      return s;
    }
  });

  add({
    id: "bts7960",
    name: "Motor Driver (BTS7960)",
    cat: "Drivers",
    displayName: "BTS7960 43 A H-Bridge", manufacturer: "Infineon", model: "BTS7960B",
    type: "Single-channel high-current H-bridge", subcategory: "Motor Drivers",
    aliases: ["bts7960", "43a driver", "high current driver", "ibt-2"], tags: ["high current", "h-bridge", "robot", "mosfet"],
    w: 178, h: 120,
    desc: "One channel that handles 43 A. This is the board you reach for when a wheelchair motor or a large gearbox needs driving.",
    info: {
      "Motor supply": "B+ / B−, 5.5–27 V",
      "Logic supply": "VCC, 3.3–5 V",
      "Current": "43 A continuous with a heatsink",
      "Control": "RPWM and LPWM; enable pins must be high",
      "Protection": "Over-temperature, over-current and under-voltage shut-down",
      "Warning": "Never connect or disconnect the motor while it is powered"
    },
    datasheet: "https://www.infineon.com/dgdl/Infineon-BTS7960B-DS-v01_02-EN.pdf",
    props: [{ key: "enaJumper", label: "R_EN tied high", type: "bool", value: true }],
    sim: {
      role: "motor-driver",
      driverPins: {
        vmot: "B+", logic: "VCC", gnd: "GND",
        a: { in1: "RPWM", in2: "LPWM", en: "R_EN", out1: "M+", out2: "M−" },
        b: null,
        drop: 0.3, logicMin: 2.7, aJumper: "enaJumper"
      }
    },
    educational: {
      what: "A single very high current H-bridge on a heatsinked board. Two PWM inputs set direction and speed.",
      works: "Two half-bridges each built from power MOSFETs, with a charge pump to drive the high side. The enable pins gate the whole thing, so you can stop it instantly.",
      connect: "B+ and B− to the battery, VCC and GND to the logic rail, RPWM/LPWM to two PWM-capable pins, and both enable pins to 5 V. The motor goes to M+ and M−. Keep the battery leads short and thick."
    },
    pins: [
      { id: "B+", x: 24, y: 10, label: "B+", type: "power" },
      { id: "B−", x: 62, y: 10, label: "B−", type: "gnd" },
      { id: "M+", x: 112, y: 10, label: "M+", type: "passive" },
      { id: "M−", x: 150, y: 10, label: "M−", type: "passive" },
      { id: "RPWM", x: 18, y: 110, label: "RPWM", type: "signal" },
      { id: "LPWM", x: 42, y: 110, label: "LPWM", type: "signal" },
      { id: "R_EN", x: 66, y: 110, label: "R_EN", type: "signal" },
      { id: "L_EN", x: 90, y: 110, label: "L_EN", type: "signal" },
      { id: "VCC", x: 114, y: 110, label: "VCC", type: "power" },
      { id: "GND", x: 138, y: 110, label: "GND", type: "gnd" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var s = board("pv-bts", 178, 120, "#1a3f36", "#0a231d");
      s += '<rect x="24" y="30" width="130" height="46" rx="3" fill="url(#pv-bts-metal)" stroke="#6b747e"/>';
      s += '<path d="M30 36h118v34H30Z" fill="none" stroke="#9aa3ae" stroke-width="1" opacity=".5"/>';
      s += '<path d="M40 40v26M56 40v26M72 40v26M88 40v26M104 40v26M120 40v26M136 40v26" stroke="#8d959f" stroke-width="1.2" opacity=".7"/>';
      s += t(89, 84, "BTS7960B · 43 A", "pcb-mini", "middle", "#cfe8d8");
      s += t(89, 96, "A " + (st.channelA || "—"), "pcb-mini", "middle", "#9fe0bd");
      s += smd(22, 100, 12, 6) + smd(148, 100, 12, 6);
      s += '<circle cx="89" cy="24" r="4" fill="' + (st.powered ? "#40e58e" : "#25402f") + '"/>';
      s += header(24, 10, 38, ["B+", "B−"], { labelDy: -8 });
      s += header(112, 10, 38, ["M+", "M−"], { labelDy: -8 });
      s += header(18, 110, 24, ["RPWM", "LPWM", "R_EN", "L_EN", "VCC", "GND"], { labelDy: 16, r: 3.1 });
      return s;
    }
  });

  add({
    id: "linear-actuator",
    name: "Linear Actuator",
    cat: "Motors",
    displayName: "12 V Linear Actuator", model: "Stroke 50 mm · 750 N",
    type: "Motorised linear actuator", subcategory: "Actuators",
    aliases: ["linear actuator", "electric piston", "stroke actuator"], tags: ["actuator", "linear", "12v", "high force"],
    w: 176, h: 62,
    desc: "A DC motor driving a leadscrew inside a tube. Reversing the polarity retracts it instead of extending it.",
    info: {
      "Voltage": "12 V nominal",
      "Stroke": "50 mm",
      "Force": "≈750 N at rated load",
      "Current": "About 3 A under load",
      "Limit switches": "Built in at both ends of travel",
      "Driver": "Needs an H-bridge rated well above its running current"
    },
    spec: { volts: 12, rpm: 0 },
    props: [],
    sim: { role: "motor" },
    educational: {
      what: "A motor, a gearbox and a leadscrew in one sealed tube. It pushes or pulls in a straight line rather than turning.",
      works: "The screw converts rotation into linear travel. Internal limit switches cut the motor at each end, which is why it clicks and stops rather than jamming.",
      connect: "Two wires — swap them to reverse the direction. It needs an H-bridge; at 3 A a small driver will not survive. Nothing about the wiring is polarity-safe at the mechanical end, so keep fingers clear."
    },
    pins: [
      { id: "1", x: 26, y: 56, label: "+", type: "passive" },
      { id: "2", x: 54, y: 56, label: "−", type: "passive" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var ext = st.on ? (st.dir < 0 ? 1 : 0) : 0.5;
      var rodLen = 34 + ext * 26;
      var s = defs("pv-lin") +
        '<path d="M26 44v12M54 44v12" stroke="url(#pv-lin-metal)" stroke-width="2.6"/>' +
        '<g filter="url(#pv-lin-sh)">' +
          '<rect x="12" y="16" width="62" height="28" rx="5" fill="url(#pv-lin-black)" stroke="#05070a"/>' +
          '<rect x="74" y="22" width="' + rodLen.toFixed(0) + '" height="16" rx="4" fill="url(#pv-lin-metal)" stroke="#6b747e"/>' +
          '<rect x="' + (74 + rodLen) + '" y="18" width="12" height="24" rx="3" fill="#8d959f" stroke="#5b636d"/>' +
          '<path d="M18 20h50" stroke="#fff" stroke-width="1.4" opacity=".14"/>' +
        '</g>' +
        t(88, 52, st.on ? ((st.dir < 0 ? "RETRACTING" : "EXTENDING") + " · " + (st.voltage || 0).toFixed(1) + " V") : "STOPPED", "cmp-mini", "middle") +
        '<text class="cmp-lbl" x="26" y="' + (56 + 14) + '" text-anchor="middle">+</text>' +
        '<text class="cmp-lbl" x="54" y="' + (56 + 14) + '" text-anchor="middle">−</text>';
      return s;
    }
  });

  /* ============================================================
     RADIO, NAVIGATION AND STORAGE
     ============================================================ */

  add({
    id: "hc05-bluetooth",
    name: "Bluetooth (HC-05)",
    cat: "Sensors",
    displayName: "HC-05 Bluetooth Serial Module", manufacturer: "HC", model: "HC-05",
    type: "Bluetooth serial bridge", subcategory: "Communication",
    aliases: ["hc05", "hc-05", "bluetooth module", "serial bluetooth"], tags: ["bluetooth", "uart", "wireless", "remote"],
    w: 136, h: 84,
    desc: "A serial-to-Bluetooth bridge. Whatever you print to it appears on a phone; whatever the phone sends arrives at your sketch's serial read.",
    info: {
      "Supply": "3.6–6 V on VCC (the board has a regulator)",
      "Logic": "3.3 V on TXD/RXD — use a divider if your board is 5 V",
      "Default baud": "9600 in data mode, 38400 in AT mode",
      "Pins": "VCC, GND, TXD, RXD, KEY (KEY high enters AT mode)",
      "Range": "About 10 m, class 2"
    },
    props: [],
    sim: { role: "uart-module", supply: supply("VCC", "GND", 3.3), uart: { tx: "TXD", rx: "RXD", lines: [] } },
    educational: {
      what: "A module that turns a serial port into a wireless one. Your robot prints to it, and a phone app on the other end reads it.",
      works: "The module runs its own Bluetooth stack and hands you a plain serial stream. From the sketch's point of view it is just another serial port.",
      connect: "VCC to 5 V, GND to ground, TXD to the Arduino's RX and RXD to its TX (crossed over). Because the module is 3.3 V, put a divider on the line going into RXD. Use SoftwareSerial so you keep the USB port free for debugging."
    },
    pins: [
      { id: "VCC", x: 20, y: 78, label: "VCC", type: "power" },
      { id: "GND", x: 44, y: 78, label: "GND", type: "gnd" },
      { id: "TXD", x: 68, y: 78, label: "TXD", type: "signal" },
      { id: "RXD", x: 92, y: 78, label: "RXD", type: "signal" },
      { id: "KEY", x: 116, y: 78, label: "KEY", type: "signal" }
    ],
    svg: function (c) {
      var on = !!(c.state && c.state.powered);
      var s = board("pv-hc05", 136, 84, "#153f66", "#0a2540");
      s += '<rect x="34" y="10" width="68" height="40" rx="3" fill="url(#pv-hc05-metal)" stroke="#6b747e"/>';
      s += '<path d="M44 16v28M52 16v28M60 16v28M68 16v28M76 16v28M84 16v28M92 16v28" stroke="#8d959f" stroke-width="1" opacity=".55"/>';
      s += '<rect x="20" y="16" width="12" height="28" rx="2" fill="url(#pv-hc05-black)"/>';
      s += t(26, 34, "HC", "pcb-mini", "middle", "#c9d0d8");
      s += '<circle cx="120" cy="24" r="4" fill="' + (on ? "#4da3ff" : "#25402f") + '"/>';
      s += t(120, 40, on ? "PAIRED" : "OFF", "pcb-mini", "middle", "#9fc4e8");
      s += smd(110, 50, 14, 6);
      s += header(20, 78, 24, ["VCC", "GND", "TXD", "RXD", "KEY"], { labelDy: 16 });
      return s;
    }
  });

  add({
    id: "gps-neo6m",
    name: "GPS (NEO-6M)",
    cat: "Sensors",
    displayName: "u-blox NEO-6M GPS Module", manufacturer: "u-blox", model: "NEO-6M",
    type: "GPS receiver", subcategory: "Communication",
    aliases: ["neo6m", "neo-6m", "gps module", "ublox gps"], tags: ["gps", "navigation", "uart", "position"],
    w: 144, h: 96,
    desc: "A GPS receiver that streams its position as NMEA sentences over a serial port. The standard way to give an outdoor robot a sense of where it is.",
    info: {
      "Supply": "3.3–5 V",
      "Baud": "9600, NMEA 0183 output",
      "Update rate": "1 Hz by default",
      "Accuracy": "About 2.5 m with a clear sky view",
      "Pins": "VCC, GND, TX, RX",
      "Cold start": "Up to 30 s to first fix"
    },
    props: [],
    sim: {
      role: "uart-module",
      supply: supply("VCC", "GND", 3.3),
      uart: {
        tx: "TX", rx: "RX",
        /* a bounded NMEA stream — a simulator that reported data
           available forever would spin any read loop */
        lines: [
          "$GPGGA,120001.000,2743.0320,N,08519.4400,E,1,08,0.9,1400.0,M,,,,0000*3C",
          "$GPRMC,120001.000,A,2743.0320,N,08519.4400,E,0.40,0.00,190926,,,A*6B",
          "$GPGGA,120002.000,2743.0321,N,08519.4401,E,1,08,0.9,1400.4,M,,,,0000*3A",
          "$GPRMC,120002.000,A,2743.0321,N,08519.4401,E,0.41,0.00,190926,,,A*6D",
          "$GPGGA,120003.000,2743.0322,N,08519.4402,E,1,09,0.8,1400.9,M,,,,0000*38",
          "$GPRMC,120003.000,A,2743.0322,N,08519.4402,E,0.42,0.00,190926,,,A*6E"
        ]
      }
    },
    educational: {
      what: "A radio receiver that listens to satellite timing signals and works out where on Earth it is.",
      works: "It needs at least four satellites to solve for position and time. The result is streamed as NMEA text — sentences beginning $GPGGA and $GPRMC that a library parses for latitude, longitude and speed.",
      connect: "VCC to 5 V, GND to ground, TX to the Arduino's RX and RX to its TX. Use SoftwareSerial so the USB port stays free. It only gets a fix outdoors with a clear view of the sky, and the first fix can take half a minute."
    },
    pins: [
      { id: "VCC", x: 26, y: 90, label: "VCC", type: "power" },
      { id: "GND", x: 58, y: 90, label: "GND", type: "gnd" },
      { id: "TX", x: 90, y: 90, label: "TX", type: "signal" },
      { id: "RX", x: 122, y: 90, label: "RX", type: "signal" }
    ],
    svg: function (c) {
      var on = !!(c.state && c.state.powered);
      var s = board("pv-gps", 144, 96, "#16405f", "#0a2338");
      s += '<rect x="20" y="12" width="104" height="46" rx="3" fill="url(#pv-gps-metal)" stroke="#6b747e"/>';
      s += '<rect x="30" y="20" width="84" height="30" rx="2" fill="#2b323a"/>';
      s += '<path d="M38 26h68v18H38Z" fill="none" stroke="#8d959f" stroke-width="1" opacity=".5"/>';
      s += t(72, 44, "NEO-6M", "pcb-mini", "middle", "#dbe2ea");
      s += '<circle cx="126" cy="20" r="4" fill="' + (on ? "#40e58e" : "#25402f") + '"/>';
      s += '<rect x="120" y="30" width="14" height="14" rx="2" fill="#1b1f26" stroke="#05070a"/>';
      s += '<circle cx="127" cy="37" r="4" fill="#3a4048"/>';
      s += smd(24, 66, 14, 6) + smd(100, 66, 14, 6);
      s += t(72, 76, on ? "STREAMING NMEA 9600" : "NO FIX", "pcb-mini", "middle", on ? "#9fe0bd" : "#8fb4d8");
      s += header(26, 90, 32, ["VCC", "GND", "TX", "RX"], { labelDy: 16 });
      return s;
    }
  });

  add({
    id: "microsd-module",
    name: "microSD Card Module",
    cat: "Sensors",
    displayName: "microSD SPI Card Module", model: "SPI microSD breakout",
    type: "SPI storage module", subcategory: "Storage",
    aliases: ["microsd", "sd card module", "data logger", "spi storage"], tags: ["storage", "logging", "spi", "data"],
    w: 156, h: 92,
    desc: "Lets a robot write data to a memory card — the usual way to log sensor readings where there is no network.",
    info: {
      "Supply": "3.3–5 V (most boards have a 3.3 V regulator and level shifter)",
      "Interface": "SPI: MISO, MOSI, SCK, CS",
      "Card": "microSD up to 32 GB, FAT16/FAT32",
      "Pins": "VCC, GND, MISO, MOSI, SCK, CS",
      "Note": "Always call SD.begin() before writing, and close the file so the data is flushed"
    },
    props: [],
    sim: { role: "microsd", supply: supply("VCC", "GND", 3.0) },
    educational: {
      what: "A card socket wired to the SPI bus. Your sketch can create files on the card exactly like a small disk.",
      works: "SPI sends commands and data on four wires. The card handles the file system itself, so the library only has to open, write and close files.",
      connect: "VCC and GND to the supply, MISO to D12, MOSI to D11, SCK to D13 and CS to D10 on an Uno. Keep the wires short — SPI at 8 MHz does not tolerate long jumpers."
    },
    pins: [
      { id: "VCC", x: 18, y: 86, label: "VCC", type: "power" },
      { id: "GND", x: 42, y: 86, label: "GND", type: "gnd" },
      { id: "MISO", x: 66, y: 86, label: "MISO", type: "signal" },
      { id: "MOSI", x: 90, y: 86, label: "MOSI", type: "signal" },
      { id: "SCK", x: 114, y: 86, label: "SCK", type: "signal" },
      { id: "CS", x: 138, y: 86, label: "CS", type: "signal" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var files = st.files ? Object.keys(st.files) : [];
      var s = board("pv-sd", 156, 92, "#16456b", "#0a2740");
      s += '<rect x="18" y="12" width="66" height="52" rx="3" fill="url(#pv-sd-metal)" stroke="#6b747e"/>';
      s += '<rect x="24" y="18" width="54" height="40" rx="2" fill="#1b1f26"/>';
      s += '<path d="M30 24h42v28H30Z" fill="none" stroke="#8d959f" stroke-width="1" opacity=".5"/>';
      s += '<path d="M34 28h10v6H34Z M50 28h10v6H50Z" fill="#c9ced5" opacity=".7"/>';
      s += icBody(96, 22, 44, 24, "AMS1117", "3V3", 0);
      s += smd(96, 52, 14, 6) + smd(118, 52, 14, 6);
      s += '<circle cx="146" cy="20" r="4" fill="' + (st.powered ? "#40e58e" : "#25402f") + '"/>';
      s += t(78, 76, files.length ? ("CARD OK · " + files.length + " file(s)") : (st.powered ? "CARD READY" : "NO CARD POWER"), "pcb-mini", "middle", "#cfe0f2");
      s += header(18, 86, 24, ["VCC", "GND", "MISO", "MOSI", "SCK", "CS"], { labelDy: 16, r: 3.1 });
      return s;
    }
  });

  /* ============================================================
     SENSORS FOR CLOSED-LOOP CONTROL
     ============================================================ */

  add({
    id: "vl53l0x",
    name: "ToF Distance (VL53L0X)",
    cat: "Sensors",
    displayName: "VL53L0X Time-of-Flight Sensor", manufacturer: "STMicroelectronics", model: "VL53L0X",
    type: "Laser time-of-flight distance sensor", subcategory: "Distance",
    aliases: ["vl53l0x", "tof", "laser distance", "time of flight"], tags: ["distance", "laser", "i2c", "precision"],
    w: 128, h: 78,
    desc: "Measures distance by timing a laser pulse. Far more reliable than ultrasonic near walls and soft surfaces, and it reports in millimetres.",
    info: {
      "Supply": "2.8–5 V (breakouts include a regulator)",
      "Interface": "I²C, address 0x29",
      "Range": "30 mm to 2 m in the dark, less in bright sunlight",
      "Accuracy": "±3 % typical",
      "Pins": "VIN, GND, SCL, SDA, XSHUT",
      "XSHUT": "Hold low to reset; used to give several sensors different addresses"
    },
    datasheet: "https://www.st.com/resource/en/datasheet/vl53l0x.pdf",
    props: [{ key: "distance", label: "Distance", type: "range", value: 320, unit: "mm", min: 30, max: 2000, step: 10 }],
    sim: { role: "vl53l0x", supply: supply("VIN", "GND", 2.8) },
    educational: {
      what: "A distance sensor that fires invisible laser pulses and times how long the reflection takes to come back.",
      works: "Light travels about 300 mm per nanosecond, so the sensor measures picosecond timings to resolve millimetres. Because it uses light rather than sound it is unaffected by wind, temperature or soft surfaces.",
      connect: "VIN to 5 V or 3.3 V, GND to ground, SDA to A4 and SCL to A5 on an Uno. Point it straight at the target — a strongly angled surface reflects away and reads too far."
    },
    pins: [
      { id: "VIN", x: 16, y: 72, label: "VIN", type: "power" },
      { id: "GND", x: 40, y: 72, label: "GND", type: "gnd" },
      { id: "SCL", x: 64, y: 72, label: "SCL", type: "signal" },
      { id: "SDA", x: 88, y: 72, label: "SDA", type: "signal" },
      { id: "XSHUT", x: 112, y: 72, label: "XSHUT", type: "signal" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var d = +((c.props && c.props.distance) != null ? c.props.distance : 320);
      var s = board("pv-vl53", 128, 78, "#153e66", "#0a2540");
      s += '<rect x="24" y="14" width="34" height="30" rx="3" fill="url(#pv-vl53-black)"/>';
      s += '<circle cx="34" cy="29" r="6" fill="#1b3a5c" stroke="#3f6d9c"/>';
      s += '<circle cx="49" cy="29" r="6" fill="#5a2020" stroke="#8c3a3a"/>';
      s += t(66, 32, "VL53L0X", "pcb-mini", "start", "#d6e9ff");
      s += smd(96, 18, 14, 6) + smd(96, 32, 14, 6);
      s += '<circle cx="118" cy="20" r="4" fill="' + (st.powered ? "#40e58e" : "#25402f") + '"/>';
      s += t(64, 58, st.powered ? (d + " mm") : "NO SUPPLY", "pcb-mini", "middle", st.powered ? "#9fe0bd" : "#8fb4d8");
      s += header(16, 72, 24, ["VIN", "GND", "SCL", "SDA", "XSHUT"], { labelDy: 15, r: 3.1 });
      return s;
    }
  });

  add({
    id: "acs712",
    name: "Current Sensor (ACS712)",
    cat: "Sensors",
    displayName: "ACS712 Hall Current Sensor", manufacturer: "Allegro", model: "ACS712 · 20 A",
    type: "Hall-effect current sensor", subcategory: "Electrical",
    aliases: ["acs712", "current sensor", "amp sensor", "hall current"], tags: ["current", "analog", "power", "monitoring"],
    w: 110, h: 86,
    desc: "Measures how much current is flowing through a wire without breaking into the circuit electrically. The usual way to watch a motor's load.",
    info: {
      "Supply": "5 V",
      "Range": "±20 A (the 20 A version)",
      "Sensitivity": "100 mV per amp, centred on 2.5 V",
      "Isolation": "About 2.1 kV between the measured circuit and the output",
      "Pins": "VCC, OUT, GND, plus IP+ and IP− screw terminals"
    },
    datasheet: "https://www.allegromicro.com/~/media/Files/Datasheets/ACS712-Datasheet.ashx",
    props: [{ key: "current", label: "Current", type: "range", value: 0, unit: "A", min: -20, max: 20, step: 0.1 }],
    sim: {
      role: "current-sensor",
      supply: supply("VCC", "GND", 4.5),
      outputs: [{
        pin: "OUT",
        v: function (c) {
          var a = Math.max(-20, Math.min(20, +((c.props && c.props.current) || 0)));
          return Math.max(0, Math.min(5, 2.5 + a * 0.1));
        }
      }]
    },
    educational: {
      what: "A sensor that measures current by the magnetic field it creates, so the measuring circuit is completely isolated from the one being measured.",
      works: "Current flows through a thick internal copper track. The field it produces deflects a hall element, and the chip turns that into a voltage centred on 2.5 V: 2.5 V is zero amps, and each amp moves it 100 mV.",
      connect: "VCC to 5 V, GND to ground, OUT to an analog pin. The load's positive wire goes in one screw terminal and out the other, so the current flows through the chip. Subtract 2.5 V in software to read negative currents."
    },
    pins: [
      { id: "VCC", x: 22, y: 80, label: "VCC", type: "power" },
      { id: "OUT", x: 48, y: 80, label: "OUT", type: "analog" },
      { id: "GND", x: 74, y: 80, label: "GND", type: "gnd" },
      { id: "IP+", x: 26, y: 6, label: "IP+", type: "passive" },
      { id: "IP-", x: 84, y: 6, label: "IP−", type: "passive" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var a = +((c.props && c.props.current) || 0);
      var s = board("pv-acs", 110, 86, "#1b4a3a", "#0b2a20");
      s += '<rect x="20" y="24" width="70" height="34" rx="3" fill="url(#pv-acs-black)" stroke="#05070a"/>';
      s += '<path d="M26 30h58v22H26Z" fill="none" stroke="#8d959f" stroke-width="1" opacity=".45"/>';
      s += '<path d="M30 41h50" stroke="#c9922f" stroke-width="5" opacity=".85"/>';
      s += t(55, 44, "ACS712", "pcb-mini", "middle", "#dbe2ea");
      s += '<circle cx="96" cy="30" r="4" fill="' + (st.powered ? "#40e58e" : "#25402f") + '"/>';
      s += smd(94, 42, 12, 6);
      s += t(55, 70, st.powered ? (a.toFixed(1) + " A") : "NO SUPPLY", "pcb-mini", "middle", st.powered ? "#9fe0bd" : "#8fb4d8");
      s += header(22, 80, 26, ["VCC", "OUT", "GND"], { labelDy: 0, names: false, r: 3.2 });
      s += '<text class="cmp-lbl" x="22" y="94" text-anchor="middle">VCC</text>' +
        '<text class="cmp-lbl" x="48" y="94" text-anchor="middle">OUT</text>' +
        '<text class="cmp-lbl" x="74" y="94" text-anchor="middle">GND</text>';
      s += '<rect x="12" y="2" width="28" height="12" rx="2" fill="#0f151a"/>' + pad(26, 8, 3.2) +
        '<rect x="70" y="2" width="28" height="12" rx="2" fill="#0f151a"/>' + pad(84, 8, 3.2) +
        '<text class="cmp-lbl" x="26" y="-4" text-anchor="middle">IP+</text>' +
        '<text class="cmp-lbl" x="84" y="-4" text-anchor="middle">IP−</text>';
      return s;
    }
  });

  add({
    id: "hx711",
    name: "Load Cell Amp (HX711)",
    cat: "Sensors",
    displayName: "HX711 24-bit Load Cell Amplifier", manufacturer: "Avia", model: "HX711",
    type: "Load cell amplifier", subcategory: "Force",
    aliases: ["hx711", "load cell", "weight sensor", "scale"], tags: ["weight", "force", "adc", "scale"],
    w: 132, h: 84,
    desc: "A 24-bit amplifier made for load cells. It turns the tiny millivolt output of a strain gauge into a number your sketch can read.",
    info: {
      "Supply": "2.7–5 V",
      "Resolution": "24-bit",
      "Rate": "10 or 80 samples per second",
      "Pins": "VCC, GND, DT, SCK for the Arduino; E+, E−, A+, A− for the load cell",
      "Note": "It is a differential ADC, not a plain analog input — it needs its own library"
    },
    datasheet: "https://cdn.sparkfun.com/datasheets/Sensors/ForceFlex/hx711_english.pdf",
    props: [{ key: "grams", label: "Load", type: "range", value: 0, unit: "g", min: 0, max: 5000, step: 5 }],
    sim: { role: "hx711", supply: supply("VCC", "GND", 2.7) },
    educational: {
      what: "A load cell is a metal bar that flexes very slightly under load; strain gauges on it change resistance by a fraction of a percent. The HX711 amplifies that enough to measure.",
      works: "It is a 24-bit differential ADC with a fixed gain of 128, so it can resolve a few grams on a 5 kg cell. It reads on two wires: clock pulses out, data pulses in.",
      connect: "VCC and GND to the supply, DT and SCK to any two digital pins. The load cell's four wires go to E+/E− (excitation) and A+/A− (signal). Mount the cell so the load bends it, and tare before weighing."
    },
    pins: [
      { id: "VCC", x: 18, y: 78, label: "VCC", type: "power" },
      { id: "GND", x: 42, y: 78, label: "GND", type: "gnd" },
      { id: "DT", x: 66, y: 78, label: "DT", type: "signal" },
      { id: "SCK", x: 90, y: 78, label: "SCK", type: "signal" },
      { id: "E+", x: 22, y: 6, label: "E+", type: "passive" },
      { id: "E-", x: 52, y: 6, label: "E−", type: "passive" },
      { id: "A+", x: 82, y: 6, label: "A+", type: "passive" },
      { id: "A-", x: 112, y: 6, label: "A−", type: "passive" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var g = +((c.props && c.props.grams) != null ? c.props.grams : 0);
      var s = board("pv-hx711", 132, 84, "#1b4a6e", "#0b2a44");
      s += icBody(34, 26, 46, 26, "HX711", "24-BIT", 8);
      s += '<circle cx="110" cy="22" r="4" fill="' + (st.powered ? "#40e58e" : "#25402f") + '"/>';
      s += smd(96, 34, 14, 6) + smd(96, 46, 14, 6) + smd(20, 56, 14, 6);
      s += t(66, 64, st.powered ? (g + " g") : "NO SUPPLY", "pcb-mini", "middle", st.powered ? "#9fe0bd" : "#8fb4d8");
      s += header(18, 78, 24, ["VCC", "GND", "DT", "SCK"], { labelDy: 15, r: 3.1 });
      s += header(22, 6, 30, ["E+", "E−", "A+", "A−"], { labelDy: -8, r: 3.1 });
      return s;
    }
  });

  add({
    id: "as5600",
    name: "Magnetic Encoder (AS5600)",
    cat: "Sensors",
    displayName: "AS5600 Magnetic Rotary Encoder", manufacturer: "ams", model: "AS5600",
    type: "Absolute magnetic angle sensor", subcategory: "Motion",
    aliases: ["as5600", "magnetic encoder", "absolute encoder", "angle sensor"], tags: ["angle", "encoder", "i2c", "closed loop"],
    w: 124, h: 72,
    desc: "Reads the absolute angle of a diametrically magnetised magnet on a shaft. It gives a joint its position, which is what closed-loop control needs.",
    info: {
      "Supply": "3.3 V (some breakouts are 5 V tolerant)",
      "Interface": "I²C, address 0x36",
      "Resolution": "12-bit, 0.088° per count",
      "Outputs": "I²C angle, plus an analog and a PWM output pin",
      "Pins": "VCC, GND, SCL, SDA, DIR, OUT",
      "Note": "The magnet must be centred over the chip with a 1–3 mm air gap"
    },
    datasheet: "https://ams.com/documents/20143/36005/AS5600_DS000365_5-00.pdf",
    props: [{ key: "angle", label: "Shaft angle", type: "range", value: 0, unit: "°", min: 0, max: 359, step: 1 }],
    sim: { role: "as5600", supply: supply("VCC", "GND", 3.0) },
    educational: {
      what: "A chip that measures the angle of a magnet placed above it, with no contact and no wear.",
      works: "Four hall elements measure the direction of the magnet's field. Because it reads absolute direction rather than counting edges, the angle is correct the instant it powers up — no homing move needed.",
      connect: "VCC to 3.3 V, GND to ground, SDA to A4 and SCL to A5. Press the magnet onto the shaft so it is centred and 1–3 mm above the chip, spinning about its own axis."
    },
    pins: [
      { id: "VCC", x: 14, y: 66, label: "VCC", type: "power" },
      { id: "GND", x: 36, y: 66, label: "GND", type: "gnd" },
      { id: "SCL", x: 58, y: 66, label: "SCL", type: "signal" },
      { id: "SDA", x: 80, y: 66, label: "SDA", type: "signal" },
      { id: "DIR", x: 102, y: 66, label: "DIR", type: "signal" },
      { id: "OUT", x: 124, y: 66, label: "OUT", type: "analog" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var ang = +((c.props && c.props.angle) != null ? c.props.angle : 0);
      var s = board("pv-as5600", 140, 72, "#164a72", "#0a2a44");
      s += icBody(40, 16, 60, 26, "AS5600", "12-BIT", 8);
      s += '<g transform="rotate(' + ang + ' 106 29)"><rect x="98" y="20" width="16" height="18" rx="2" fill="#c0392b" stroke="#7d2620"/><path d="M106 22v14" stroke="#f2c9c4" stroke-width="1.6"/></g>';
      s += t(70, 54, st.powered ? (Math.round(ang) + "°") : "NO SUPPLY", "pcb-mini", "middle", st.powered ? "#9fe0bd" : "#8fb4d8");
      s += header(14, 66, 22, ["VCC", "GND", "SCL", "SDA", "DIR", "OUT"], { labelDy: 15, r: 3 });
      return s;
    }
  });

  add({
    id: "ina219",
    name: "Power Monitor (INA219)",
    cat: "Power",
    displayName: "INA219 Voltage / Current Monitor", manufacturer: "Texas Instruments", model: "INA219",
    type: "I²C power monitor", subcategory: "Monitoring",
    aliases: ["ina219", "power monitor", "voltage current sensor", "i2c power"], tags: ["voltage", "current", "power", "i2c"],
    w: 132, h: 82,
    desc: "Measures bus voltage, shunt voltage, current and power over I²C, so a robot can report its own battery state.",
    info: {
      "Supply": "3–5.5 V logic",
      "Bus range": "0–26 V",
      "Resolution": "12-bit",
      "Shunt": "0.1 Ω on most breakouts, giving ±3.2 A",
      "Interface": "I²C, address 0x40 (four addresses by solder jumper)",
      "Pins": "VCC, GND, SCL, SDA plus VIN+ and VIN−"
    },
    datasheet: "https://www.ti.com/lit/ds/symlink/ina219.pdf",
    props: [
      { key: "bus", label: "Bus voltage", type: "range", value: 7.4, unit: "V", min: 0, max: 26, step: 0.1 },
      { key: "current", label: "Current", type: "range", value: 0.6, unit: "A", min: -3.2, max: 3.2, step: 0.05 }
    ],
    sim: { role: "ina219", supply: supply("VCC", "GND", 3.0) },
    educational: {
      what: "A chip that measures both voltage and current, so it can work out power as well. It is how a battery-powered robot knows how much charge is left.",
      works: "A small shunt resistor sits in the current path. The chip measures the tiny voltage across it to derive current, and measures the bus voltage directly. Multiplying them gives power.",
      connect: "VCC and GND to the logic rail, SDA to A4 and SCL to A5. The supply you want to monitor goes in VIN+ and out VIN−. Everything then runs from VIN−, so all the current passes through the shunt."
    },
    pins: [
      { id: "VCC", x: 20, y: 76, label: "VCC", type: "power" },
      { id: "GND", x: 44, y: 76, label: "GND", type: "gnd" },
      { id: "SCL", x: 68, y: 76, label: "SCL", type: "signal" },
      { id: "SDA", x: 92, y: 76, label: "SDA", type: "signal" },
      { id: "VIN+", x: 30, y: 6, label: "VIN+", type: "passive" },
      { id: "VIN-", x: 78, y: 6, label: "VIN−", type: "passive" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var bus = +((c.props && c.props.bus) || 0);
      var cur = +((c.props && c.props.current) || 0);
      var s = board("pv-ina", 132, 82, "#153f5e", "#0a2438");
      s += icBody(34, 24, 52, 26, "INA219", "12-BIT", 8);
      s += '<path d="M14 30h18M90 30h20" stroke="#c9922f" stroke-width="4"/>';
      s += '<circle cx="116" cy="20" r="4" fill="' + (st.powered ? "#40e58e" : "#25402f") + '"/>';
      s += smd(96, 34, 14, 6) + smd(20, 54, 14, 6);
      s += t(66, 64, st.powered ? (bus.toFixed(1) + " V · " + cur.toFixed(2) + " A") : "NO SUPPLY", "pcb-mini", "middle", st.powered ? "#9fe0bd" : "#8fb4d8");
      s += header(20, 76, 24, ["VCC", "GND", "SCL", "SDA"], { labelDy: 15, r: 3.1 });
      s += header(30, 6, 48, ["VIN+", "VIN−"], { labelDy: -8, r: 3.2 });
      return s;
    }
  });

  /* ============================================================
     EXPANSION AND POWER
     ============================================================ */

  add({
    id: "relay-4ch",
    name: "4-Channel Relay Board",
    cat: "Drivers",
    displayName: "4-Channel 5 V Relay Module", model: "4 × SRD-05VDC",
    type: "Four-channel relay board", subcategory: "Switching",
    aliases: ["4 channel relay", "relay board", "relay module", "quad relay"], tags: ["relay", "switching", "mains", "isolation"],
    w: 250, h: 118,
    desc: "Four independent mains-rated relays on one board, each with its own control pin and isolated contacts.",
    info: {
      "Control": "VCC, GND, IN1–IN4",
      "Contacts": "COM / NO per channel, 10 A at 250 VAC",
      "Logic": "Active LOW on most boards",
      "Isolation": "Opto-isolated inputs",
      "Warning": "Mains wiring needs supervision, proper enclosures and isolation — this is a simulation"
    },
    props: [],
    sim: {
      role: "relay-4ch",
      supply: supply("VCC", "GND", 4.0),
      switches: [1, 2, 3, 4].map(function (n) {
        return {
          control: "IN" + n, activeLow: true,
          a: "COM" + n, b: "NO" + n, rOn: 0.05,
          supply: "VCC", ground: "GND"
        };
      })
    },
    educational: {
      what: "Four switches operated by electromagnets. Each one can switch a completely separate circuit — even mains — with no electrical connection to your Arduino.",
      works: "Current through the coil pulls a metal armature, which moves the contacts. The contacts are physically separate from the coil, so the two sides are isolated.",
      connect: "VCC and GND to 5 V and ground, IN1–IN4 to four digital pins. Wire the load in series with COM and NO. Because the board is active LOW, LOW turns the relay on. Never work on mains wiring without proper training and isolation."
    },
    pins: (function () {
      var p = [
        { id: "VCC", x: 18, y: 112, label: "VCC", type: "power" },
        { id: "GND", x: 40, y: 112, label: "GND", type: "gnd" },
        { id: "IN1", x: 62, y: 112, label: "IN1", type: "signal" },
        { id: "IN2", x: 84, y: 112, label: "IN2", type: "signal" },
        { id: "IN3", x: 106, y: 112, label: "IN3", type: "signal" },
        { id: "IN4", x: 128, y: 112, label: "IN4", type: "signal" }
      ];
      [1, 2, 3, 4].forEach(function (n, i) {
        p.push({ id: "COM" + n, x: 30 + i * 56, y: 6, label: "COM" + n, type: "passive" });
        p.push({ id: "NO" + n, x: 56 + i * 56, y: 6, label: "NO" + n, type: "passive" });
      });
      return p;
    })(),
    svg: function (c) {
      var st = c.state || {};
      var ch = st.channels || [];
      var s = board("pv-rl4", 250, 118, "#1a3a2c", "#0a1f16");
      [0, 1, 2, 3].forEach(function (i) {
        var x = 22 + i * 56;
        var on = !!ch[i];
        s += '<rect x="' + x + '" y="24" width="46" height="52" rx="3" fill="#0f67a9" stroke="#084778"/>';
        s += t(x + 23, 38, "SRD", "pcb-mini", "middle", "#ffffff");
        s += t(x + 23, 48, "05VDC", "pcb-mini", "middle", "#dcecff");
        s += t(x + 23, 58, "10A", "pcb-mini", "middle", "#dcecff");
        s += '<circle cx="' + (x + 23) + '" cy="68" r="4" fill="' + (on ? "#40e58e" : "#26354a") + '"/>';
        s += '<rect x="' + (x + 4) + '" y="82" width="38" height="16" rx="2" fill="#1475be" stroke="#0a4d80"/>';
        s += [0, 1, 2].map(function (k) {
          return '<circle cx="' + (x + 10 + k * 13) + '" cy="90" r="4.5" fill="#bb8c2e" stroke="#5d4515"/>';
        }).join("");
      });
      s += header(18, 112, 22, ["VCC", "GND", "IN1", "IN2", "IN3", "IN4"], { labelDy: 0, names: false, r: 3.1 });
      s += '<text class="cmp-lbl" x="18" y="126" text-anchor="middle">VCC</text>' +
        '<text class="cmp-lbl" x="40" y="126" text-anchor="middle">GND</text>' +
        '<text class="cmp-lbl" x="62" y="126" text-anchor="middle">IN1</text>' +
        '<text class="cmp-lbl" x="84" y="126" text-anchor="middle">IN2</text>' +
        '<text class="cmp-lbl" x="106" y="126" text-anchor="middle">IN3</text>' +
        '<text class="cmp-lbl" x="128" y="126" text-anchor="middle">IN4</text>';
      [0, 1, 2, 3].forEach(function (i) {
        var x = 30 + i * 56;
        s += '<rect x="' + (x - 12) + '" y="2" width="56" height="12" rx="2" fill="#0f151a"/>';
        s += pad(x, 8, 3.2) + pad(x + 26, 8, 3.2);
        s += '<text class="cmp-lbl" x="' + x + '" y="-4" text-anchor="middle">COM' + (i + 1) + '</text>';
        s += '<text class="cmp-lbl" x="' + (x + 26) + '" y="-4" text-anchor="middle">NO' + (i + 1) + '</text>';
      });
      return s;
    }
  });

  add({
    id: "pcf8574",
    name: "I/O Expander (PCF8574)",
    cat: "Drivers",
    displayName: "PCF8574 I²C Port Expander", manufacturer: "NXP", model: "PCF8574",
    type: "8-bit I²C I/O expander", subcategory: "Logic",
    aliases: ["pcf8574", "io expander", "i2c expander", "more pins"], tags: ["i2c", "expand pins", "gpio", "logic"],
    w: 150, h: 136,
    desc: "Adds eight input/output pins to a board over two I²C wires. Chain up to eight of them for 64 extra pins.",
    info: {
      "Supply": "2.5–6 V",
      "Interface": "I²C, base address 0x20",
      "Pins": "P0–P7, quasi-bidirectional",
      "Address": "A0–A2 jumpers select one of eight addresses",
      "Output": "Each pin sinks about 25 mA but sources only a weak current — use it to sink LEDs or drive a transistor",
      "Interrupt": "INT goes low when an input changes"
    },
    datasheet: "https://www.nxp.com/docs/en/data-sheet/PCF8574_PCF8574A.pdf",
    props: [],
    sim: {
      role: "io-expander",
      supply: supply("VCC", "GND", 2.5),
      outputs: [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) {
        return {
          pin: "P" + i,
          v: function (c) { return ((c.state && c.state.bits) || 0) >> i & 1 ? 5 : 0; }
        };
      })
    },
    educational: {
      what: "A chip that gives you eight more digital pins while using only the two you already have for I²C.",
      works: "A shift register inside the chip holds the output state. Writing a byte sets all eight pins at once; reading it returns what the pins are being driven to, which is why it is not ideal for inputs without extra care.",
      connect: "VCC and GND to the supply, SDA to A4 and SCL to A5. A0–A2 set the address. Each output pin can sink an LED directly, but for anything needing more than a few milliamps use a transistor."
    },
    pins: (function () {
      var p = [
        { id: "VCC", x: 18, y: 130, label: "VCC", type: "power" },
        { id: "GND", x: 42, y: 130, label: "GND", type: "gnd" },
        { id: "SDA", x: 66, y: 130, label: "SDA", type: "signal" },
        { id: "SCL", x: 90, y: 130, label: "SCL", type: "signal" }
      ];
      ["A0", "A1", "A2", "INT"].forEach(function (id, i) {
        p.push({ id: id, x: 16, y: 30 + i * 26, label: id, type: "signal" });
      });
      for (var i = 0; i < 8; i++) {
        p.push({ id: "P" + i, x: 134, y: 22 + i * 14, label: "P" + i, type: "io" });
      }
      return p;
    })(),
    svg: function (c) {
      var st = c.state || {};
      var bits = st.bits || 0;
      var pins = lib.get("pcf8574").pins;
      var s = board("pv-pcf", 150, 136, "#173f63", "#0a2438");
      s += icBody(52, 44, 46, 46, "PCF", "8574", 8);
      s += '<circle cx="124" cy="126" r="4" fill="' + (st.powered ? "#40e58e" : "#25402f") + '"/>';
      s += smd(104, 40, 14, 6) + smd(104, 54, 14, 6) + smd(34, 104, 14, 6);
      s += t(75, 104, "0x20 · " + bits, "pcb-mini", "middle", "#cfe0f2");
      s += pins.map(function (p) {
        return '<g><rect x="' + (p.x - 4.6) + '" y="' + (p.y - 4.6) + '" width="9.2" height="9.2" rx="1.2" fill="#0b1016" stroke="#27323c" stroke-width=".7"/>' +
          '<rect x="' + (p.x - 2.3) + '" y="' + (p.y - 2.3) + '" width="4.6" height="4.6" rx=".6" fill="#c6a24a"/></g>';
      }).join("");
      s += pins.map(function (p) {
        if (p.y >= 130) return "";
        var right = p.x > 75;
        return '<text class="pcb-lbl pv-pin-label" x="' + (right ? p.x - 10 : p.x + 10) + '" y="' + (p.y + 3) + '"' +
          (right ? ' text-anchor="end"' : "") + '>' + p.label + '</text>';
      }).join("");
      s += header(18, 130, 24, ["VCC", "GND", "SDA", "SCL"], { labelDy: 0, names: false, r: 3.1 });
      s += '<text class="cmp-lbl" x="18" y="144" text-anchor="middle">VCC</text>' +
        '<text class="cmp-lbl" x="42" y="144" text-anchor="middle">GND</text>' +
        '<text class="cmp-lbl" x="66" y="144" text-anchor="middle">SDA</text>' +
        '<text class="cmp-lbl" x="90" y="144" text-anchor="middle">SCL</text>';
      return s;
    }
  });

  add({
    id: "buck-mp1584",
    name: "Buck Converter (MP1584)",
    cat: "Power",
    displayName: "MP1584 Step-Down Module", manufacturer: "Monolithic Power", model: "MP1584EN",
    type: "Step-down DC-DC converter", subcategory: "Power supplies",
    aliases: ["buck converter", "step down", "mp1584", "dc dc converter"], tags: ["buck", "switching", "efficient", "regulated"],
    w: 130, h: 76,
    desc: "Drops a higher voltage to a lower one at over 90 % efficiency, so a 12 V robot battery can feed a 5 V rail without a heatsink.",
    info: {
      "Input": "4.5–28 V",
      "Output": "0.8–25 V, set by the trimmer",
      "Current": "Up to 3 A",
      "Efficiency": "≈92 %",
      "Note": "Set the output with a multimeter before connecting anything"
    },
    props: [{ key: "vout", label: "Output setting", type: "select", unit: "V", options: ["3.3", "5", "6", "9"], value: "5" }],
    sim: {
      role: "buck",
      supply: supply("IN+", "IN-", 4),
      outputs: [{
        pin: "OUT+",
        v: function (c, sim) {
          var vin = sim.voltageAt(sim.circuit.node(c.id, "IN+"));
          if (vin === null) return 0;
          var want = +((c.props && c.props.vout) || 5);
          /* a buck cannot step up, and needs a little headroom */
          return Math.max(0, Math.min(want, vin - 0.6));
        }
      }]
    },
    educational: {
      what: "A switching regulator that produces a lower voltage from a higher one, wasting far less energy than a linear regulator.",
      works: "It chops the input with a MOSFET and smooths the result through an inductor and capacitor. Because the switch is either fully on or fully off, almost no power is lost as heat.",
      connect: "IN+ and IN− to the battery, OUT+ and OUT− to your 5 V rail. Adjust the trimmer with a multimeter on the output before wiring the load. Keep the input leads short — long wires make switching regulators noisy."
    },
    pins: [
      { id: "IN+", x: 20, y: 70, label: "IN+", type: "power" },
      { id: "IN-", x: 50, y: 70, label: "IN−", type: "gnd" },
      { id: "OUT+", x: 82, y: 70, label: "OUT+", type: "power" },
      { id: "OUT-", x: 112, y: 70, label: "OUT−", type: "gnd" }
    ],
    svg: function (c) {
      var st = c.state || {};
      var want = (c.props && c.props.vout) || "5";
      var s = board("pv-mp", 130, 76, "#173d5e", "#0a2338");
      s += '<path d="M22 34a6 10 0 0 1 12 0 6 10 0 0 1 12 0 6 10 0 0 1 12 0" fill="none" stroke="#b8702c" stroke-width="3"/>';
      s += icBody(74, 20, 30, 24, "MP1584", null, 0);
      s += '<circle cx="118" cy="24" r="8" fill="#2b3038" stroke="#12151a"/>';
      s += '<circle cx="118" cy="24" r="8" fill="none" stroke="#c9922f" stroke-width="2.4"/>';
      s += smd(74, 50, 14, 6) + smd(96, 50, 14, 6);
      s += t(65, 60, st.powered ? ("BUCK · OUT " + want + " V") : "NO INPUT", "pcb-mini", "middle", st.powered ? "#9fe0bd" : "#8fb4d8");
      s += header(20, 70, 30, ["IN+", "IN−", "OUT+", "OUT−"], { labelDy: 15, r: 3.1 });
      return s;
    }
  });

  add({
    id: "battery-18650",
    name: "Li-ion Cell (18650)",
    cat: "Power",
    displayName: "18650 Li-ion Cell Holder", model: "1 × 18650 · 3.7 V",
    type: "Lithium-ion cell holder", subcategory: "Batteries",
    aliases: ["18650", "li-ion", "lithium cell", "battery holder"], tags: ["battery", "rechargeable", "18650", "power"],
    w: 96, h: 120,
    desc: "Holds one 18650 cell. Two of these in series give the 7.4 V a motor driver wants, in a package you can recharge hundreds of times.",
    info: {
      "Nominal": "3.7 V per cell",
      "Full / empty": "4.2 V / 3.0 V",
      "Capacity": "2000–3500 mAh depending on the cell",
      "Discharge": "5 A or more for a high-drain cell",
      "Safety": "Use a protected cell or a protection board, and never charge them unattended"
    },
    props: [{ key: "volts", label: "Terminal voltage", type: "select", unit: "V", options: ["3.0", "3.7", "4.2"], value: "3.7" }],
    sim: {
      role: "li-ion",
      source: { pin: "+", v: function (c) { return +(c.props && c.props.volts) || 3.7; } },
      ground: "-"
    },
    educational: {
      what: "A rechargeable lithium cell in the most common size. High energy for its weight, and it holds a steady voltage for most of its discharge.",
      works: "Lithium ions shuttle between a graphite anode and a metal-oxide cathode. The chemistry has no memory effect but is permanently damaged by over-discharge and is a fire risk if shorted or punctured.",
      connect: "Positive to your circuit's rail, negative to common ground. Most robots use two in series for 7.4 V. Never connect a cell straight to a motor — use a driver — and always charge it in a proper charger."
    },
    pins: [
      { id: "+", x: 28, y: 114, label: "+", type: "power" },
      { id: "-", x: 68, y: 114, label: "−", type: "gnd" }
    ],
    svg: function (c) {
      var v = (c.props && c.props.volts) || "3.7";
      var pct = v === "4.2" ? 100 : v === "3.7" ? 55 : 12;
      var s = defs("pv-18650") +
        '<g filter="url(#pv-18650-sh)">' +
          '<rect x="16" y="10" width="64" height="92" rx="8" fill="#2b3139" stroke="#0d1116" stroke-width="1.5"/>' +
          '<rect x="20" y="14" width="56" height="84" rx="6" fill="#1d5fb4"/>' +
          '<rect x="20" y="14" width="56" height="30" rx="6" fill="#174b90"/>' +
          t(48, 34, v + " V", "pcb-name", "middle", "#ffffff") +
          '<rect x="24" y="56" width="48" height="14" rx="3" fill="#111519"/>' +
          '<rect x="26" y="58" width="' + (44 * pct / 100) + '" height="10" rx="2" fill="#40e58e"/>' +
          t(48, 82, "18650", "pcb-mini", "middle", "#cfe0f2") +
          '<rect x="34" y="4" width="28" height="8" rx="3" fill="url(#pv-18650-metal)" stroke="#6b747e"/>' +
          '<path d="M22 18h52" stroke="#7fb6f0" stroke-width="1.6" opacity=".5"/>' +
        '</g>' +
        '<path d="M28 102v12M68 102v12" stroke="url(#pv-18650-metal)" stroke-width="3"/>' +
        t(48, -6, "Li-ion " + pct + "%", "pcb-mini", "middle", "#c9d0d8") +
        '<text class="cmp-lbl" x="28" y="' + (114 + 16) + '" text-anchor="middle" fill="#df5b5b">+</text>' +
        '<text class="cmp-lbl" x="68" y="' + (114 + 16) + '" text-anchor="middle">−</text>';
      return s;
    }
  });

})();
