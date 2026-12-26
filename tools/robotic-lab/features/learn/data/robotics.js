/* ============================================================
   NEXORA · Learn / Robotics curriculum
   Content mirrors "A Tutor's Handbook for Teaching Python, Web
   Development, Robotics, and Artificial Intelligence", Part IV
   (Chapters 17-20). Tutor-facing guidance is omitted.
   ============================================================ */
(function () {
  "use strict";

  window.NXLearn.register("robotics", [
  {
    "name": "Hardware Fundamentals",
    "lessons": [
      {
        "slug": "core-vocabulary",
        "title": "Core Vocabulary",
        "difficulty": "Beginner",
        "time": 8,
        "summary": "The words that describe how a controller reads the world and changes it.",
        "keywords": "microcontroller sensor actuator input output gpio digital analog breadboard jumper ground",
        "blocks": [
          {
            "t": "text",
            "md": "Robotics connects instructions to the physical world. A microcontroller reads inputs, makes decisions, and controls outputs repeatedly."
          },
          {
            "t": "diagram",
            "art": "Term             Meaning\n---------------  ---------------------------------------------------\nMicrocontroller  A small computer designed to control electronic systems.\nSensor           A component that measures or detects something.\nActuator         A component that causes a physical effect.\nInput            Information entering the controller.\nOutput           A signal or action produced by the controller.\nGPIO             General-purpose input/output pin.\nDigital signal   A signal represented using discrete states, often HIGH and LOW.\nAnalog signal    A signal representing a range of values.\nBreadboard       A solderless board for prototyping circuits.\nJumper wire      A wire used to connect components and board pins.\nGround           A shared electrical reference point in a circuit.",
            "h": "Key terms"
          },
          {
            "t": "text",
            "md": "Arduino's official beginner material frames the platform around sensors and actuators and teaches configuring, controlling, and reading digital and analog pins."
          },
          {
            "t": "key",
            "items": [
              "A microcontroller reads inputs and drives outputs",
              "Sensors detect; actuators act",
              "Digital signals are HIGH/LOW; analog signals span a range"
            ]
          }
        ]
      },
      {
        "slug": "microcontrollers",
        "title": "Microcontrollers",
        "difficulty": "Beginner",
        "time": 6,
        "summary": "Arduino and ESP32 boards — and why pin maps are board-specific.",
        "keywords": "microcontroller arduino esp32 esp8266 board pins voltage gpio documentation",
        "blocks": [
          {
            "t": "text",
            "md": "Arduino boards and ESP32/ESP8266 development boards are common learning platforms. The exact pins, voltage levels, wireless features, and restrictions depend on the exact board."
          },
          {
            "t": "text",
            "md": "Espressif provides multiple ESP32 and ESP8266 development-board families, and its documentation makes clear that GPIO capabilities are board- and chip-dependent."
          },
          {
            "t": "note",
            "kind": "warn",
            "md": "There is no single universal ESP32 pin map. Always check the official documentation for the exact board in use."
          },
          {
            "t": "key",
            "items": [
              "Many learning boards exist",
              "Pins and voltages depend on the board",
              "Check the documentation for your exact board"
            ]
          }
        ],
        "prereq": [
          "robotics/core-vocabulary"
        ]
      },
      {
        "slug": "input-process-output",
        "title": "The Physical Input-Process-Output Loop",
        "difficulty": "Beginner",
        "time": 7,
        "summary": "Sensors, a decision, and actuators closing the loop.",
        "keywords": "robotics input process output sensor actuator decision control loop",
        "blocks": [
          {
            "t": "diagram",
            "art": "flowchart LR\n        S[Sensors\\nlight, distance, temperature] --> R[Read and process\\ncontroller code]\n        R --> D{Decision or control rule}\n        D --> A[Actuators\\nLED, buzzer, servo, motor]\n        A --> F[Physical change]\n        F --> S"
          },
          {
            "t": "key",
            "items": [
              "Sensors feed the controller",
              "The controller applies a rule",
              "Actuators change the world, which the sensors re-read"
            ]
          }
        ],
        "prereq": [
          "robotics/microcontrollers"
        ]
      },
      {
        "slug": "prototyping-equipment",
        "title": "Prototyping Equipment",
        "difficulty": "Beginner",
        "time": 6,
        "summary": "Breadboards, jumper wires and why a diagram beats a photo.",
        "keywords": "breadboard jumper wires power rails circuit diagram wiring prototyping",
        "blocks": [
          {
            "t": "text",
            "md": "A breadboard allows components to be connected without soldering. Jumper wires may be male-to-male, male-to-female, or female-to-female depending on the connector arrangement."
          },
          {
            "t": "text",
            "md": "Students should identify the connected rows and power rails rather than treating the breadboard as a flat piece of plastic."
          },
          {
            "t": "text",
            "md": "Use a simple circuit diagram as well as a physical wiring picture. Photographs can hide connections; diagrams make the electrical plan discussable."
          },
          {
            "t": "key",
            "items": [
              "Breadboards are solderless",
              "Identify rows and power rails",
              "A diagram makes the plan clear"
            ]
          }
        ],
        "prereq": [
          "robotics/input-process-output"
        ]
      }
    ]
  },
  {
    "name": "Sensors, Actuators, Circuits, and Controllers",
    "lessons": [
      {
        "slug": "sensors-inputs",
        "title": "Sensors as Inputs",
        "difficulty": "Beginner",
        "time": 8,
        "summary": "Common sensors, what they detect, and how much to trust a reading.",
        "keywords": "sensor ultrasonic ldr light flame dht temperature humidity vibration soil moisture water level gas",
        "blocks": [
          {
            "t": "diagram",
            "art": "Sensor                What it can detect                            Teaching idea\n--------------------  --------------------------------------------  ------------------------------------------\nHC-SR04 ultrasonic    Approximate distance                          Echo timing and threshold decisions\nLDR / light sensor    Relative light level                          Smart lighting and analog readings\nFlame sensor          A signal associated with flame or infrared    Discuss false positives and safety limits\nDHT11 / DHT22         Temperature and humidity                      Compare environmental readings\nVibration sensor      Movement or shock                             Alarm and event detection\nSoil moisture sensor  Relative moisture                             Watering decision and calibration\nWater-level sensor    Relative liquid level                         Tank warning prototype\nMQ-series gas sensor  Response to certain gases                     Safety discussion; never a certified detector",
            "h": "Common sensors"
          },
          {
            "t": "note",
            "kind": "info",
            "md": "The exact electrical interface and library depend on the component and board. A sensor reading is not automatically a scientifically accurate measurement; it may need calibration and interpretation."
          },
          {
            "t": "key",
            "items": [
              "Sensors measure or detect",
              "Every reading may need calibration",
              "A prototype sensor is not a certified instrument"
            ]
          }
        ],
        "prereq": [
          "robotics/prototyping-equipment"
        ]
      },
      {
        "slug": "actuators-outputs",
        "title": "Actuators and Outputs",
        "difficulty": "Beginner",
        "time": 9,
        "summary": "LEDs, buzzers, motors — and the point each one teaches.",
        "keywords": "actuator led buzzer dc motor servo motor driver resistor current",
        "blocks": [
          {
            "t": "diagram",
            "art": "Device          Effect                                    Important teaching point\n--------------  ----------------------------------------  ---------------------------------------------------\nLED             Emits light                               Use a current-limiting resistor where required.\nIndicator lamp  Shows state                               Make output states visible and named.\nActive buzzer   Sounds when powered or triggered          Simple on/off output.\nPassive buzzer  Needs a changing signal for tones         Connect frequency to sound.\nDC motor        Rotates continuously                      Use a driver; do not power directly from a GPIO pin.\nServo motor     Moves to a commanded angle                Power and signal wiring must be correct.\nMotor driver    Controls a motor safely from logic signals  Separates controller logic from motor current.",
            "h": "Common actuators"
          },
          {
            "t": "note",
            "kind": "warn",
            "md": "A motor draws far more current than a logic pin can supply. Use a driver and an appropriate power source, and keep motor power separate from logic wiring."
          },
          {
            "t": "key",
            "items": [
              "LEDs and buzzers show simple state",
              "Motors need a driver, not a bare pin",
              "Name your outputs so state is visible"
            ]
          }
        ],
        "prereq": [
          "robotics/sensors-inputs"
        ]
      },
      {
        "slug": "digital-analog",
        "title": "Digital and Analog Thinking",
        "difficulty": "Beginner",
        "time": 7,
        "summary": "Two-state signals versus readings that span a range.",
        "keywords": "robotics digital analog high low readings range pwm threshold",
        "blocks": [
          {
            "t": "text",
            "md": "A digital input might be treated as \"pressed/not pressed\" or HIGH/LOW. An analog reading may vary across a range. A tutor should draw the difference:"
          },
          {
            "t": "diagram",
            "art": "Digital:  LOW → HIGH\n\nAnalog:   0 → 100 → 240 → 500 → 800 → 1023"
          },
          {
            "t": "text",
            "md": "The numerical range depends on the board and configuration. Teach the idea of a range without claiming that every board uses the same numbers."
          },
          {
            "t": "key",
            "items": [
              "Digital signals are discrete",
              "Analog readings vary across a range",
              "Ranges differ between boards"
            ]
          }
        ],
        "prereq": [
          "robotics/actuators-outputs"
        ]
      },
      {
        "slug": "circuits-safety",
        "title": "Circuits and Safety",
        "difficulty": "Beginner",
        "time": 8,
        "summary": "The checks to make before powering anything.",
        "keywords": "robotics circuit safety ground current resistor voltage power pin load",
        "blocks": [
          {
            "t": "text",
            "h": "Before powering a circuit, ask students to check",
            "md": "- Which pin provides power?\n- Which pin is ground?\n- Where does current flow?\n- Is a resistor needed?\n- Is the component's voltage compatible with the board?\n- Is the load too large for the pin?\n- Could anything move, heat up, spark, or spill?"
          },
          {
            "t": "text",
            "md": "When a motor is used, a driver and suitable power source are normally needed. Keep motor power and logic wiring conceptually separate, while following the component documentation."
          },
          {
            "t": "key",
            "items": [
              "Check power, ground and current flow",
              "Match voltage and use resistors where needed",
              "Motors need a driver and their own power"
            ]
          }
        ],
        "prereq": [
          "robotics/digital-analog"
        ]
      }
    ]
  },
  {
    "name": "Arduino, ESP32, and the Upload Workflow",
    "lessons": [
      {
        "slug": "ide-workflow",
        "title": "Arduino IDE Workflow",
        "difficulty": "Intermediate",
        "time": 7,
        "summary": "From connecting the board to observing the result.",
        "keywords": "arduino ide sketch compile verify upload port serial monitor",
        "blocks": [
          {
            "t": "text",
            "h": "A typical workflow is",
            "md": "1. Install the Arduino IDE or use an approved classroom environment.\n2. Connect the board with a suitable USB cable.\n3. Select the correct board and port.\n4. Write or open a sketch.\n5. Verify or compile the sketch.\n6. Upload it to the board.\n7. Observe the circuit and, when available, the serial monitor.\n8. Change one value and repeat."
          },
          {
            "t": "text",
            "md": "The official Arduino documentation should be checked because board support and interface steps can change."
          },
          {
            "t": "key",
            "items": [
              "Select the right board and port",
              "Verify, then upload",
              "Observe and change one value at a time"
            ]
          }
        ],
        "prereq": [
          "robotics/circuits-safety"
        ]
      },
      {
        "slug": "basic-sketch",
        "title": "The Basic Arduino Sketch",
        "difficulty": "Intermediate",
        "time": 9,
        "summary": "setup() and loop(), and a blinking LED.",
        "keywords": "arduino setup loop sketch led blink delay pinmode digitalwrite cpp",
        "blocks": [
          {
            "t": "code",
            "lang": "cpp",
            "code": "const int LED_PIN = 13;\n\nvoid setup() {\n    pinMode(LED_PIN, OUTPUT);\n\n}\n\nvoid loop() {\n    digitalWrite(LED_PIN, HIGH);\n    delay(500);\n    digitalWrite(LED_PIN, LOW);\n    delay(500);\n\n}"
          },
          {
            "t": "text",
            "h": "Explain the two functions",
            "md": "- `setup()` runs once when the board starts or resets.\n- `loop()` runs repeatedly."
          },
          {
            "t": "text",
            "md": "This is a physical version of program flow. `delay()` pauses the program, which is simple for beginners but can make a system unresponsive in larger designs. Introduce non-blocking timing later."
          },
          {
            "t": "key",
            "items": [
              "setup() runs once; loop() repeats",
              "pinMode declares a pin's role",
              "delay() pauses the whole program"
            ]
          }
        ],
        "prereq": [
          "robotics/ide-workflow"
        ]
      },
      {
        "slug": "light-sensor",
        "title": "Reading a Light Sensor",
        "difficulty": "Intermediate",
        "time": 9,
        "summary": "Analog input, a threshold, and an LED that reacts.",
        "keywords": "arduino analogread sensor ldr threshold serial led analog input",
        "blocks": [
          {
            "t": "text",
            "md": "The pin number and reading range depend on the board and circuit. The following is a teaching pattern, not a universal wiring prescription:"
          },
          {
            "t": "code",
            "lang": "cpp",
            "code": "const int SENSOR_PIN = A0;\nconst int LED_PIN = 9;\nconst int THRESHOLD = 500;\n\nvoid setup() {\n    pinMode(LED_PIN, OUTPUT);\n    Serial.begin(9600);\n\n}\n\nvoid loop() {\n    int light_value = analogRead(SENSOR_PIN);\n    Serial.println(light_value);\n\n    if (light_value < THRESHOLD) {\n        digitalWrite(LED_PIN, HIGH);\n\n    } else {\n        digitalWrite(LED_PIN, LOW);\n\n    }\n\n    delay(100);\n}"
          },
          {
            "t": "note",
            "kind": "tip",
            "md": "Discover the threshold by observing real readings rather than copying an unexplained number."
          },
          {
            "t": "key",
            "items": [
              "analogRead() returns a range of values",
              "Compare against a threshold",
              "Serial.println() shows the raw readings"
            ]
          }
        ],
        "prereq": [
          "robotics/basic-sketch"
        ]
      },
      {
        "slug": "block-programming",
        "title": "Visual or Block Programming",
        "difficulty": "Intermediate",
        "time": 5,
        "summary": "Blocks as a way to see sequence before writing text.",
        "keywords": "arduino blocks visual programming event flow sequencing",
        "blocks": [
          {
            "t": "text",
            "md": "Block-based environments can be useful for introducing event flow and hardware concepts. Do not present blocks and text as rival identities. Use blocks to make sequencing visible, then show how the same idea appears in code."
          },
          {
            "t": "key",
            "items": [
              "Blocks make sequencing visible",
              "Blocks and text are not rivals",
              "See the idea, then read the code"
            ]
          }
        ],
        "prereq": [
          "robotics/light-sensor"
        ]
      }
    ]
  },
  {
    "name": "Robotics Project Progression",
    "lessons": [
      {
        "slug": "smart-lighting",
        "title": "Smart Lighting System",
        "difficulty": "Beginner",
        "time": 8,
        "summary": "Turn a light on when a sensor says it is dark.",
        "keywords": "robotics project smart light ldr threshold calibration conditional",
        "blocks": [
          {
            "t": "text",
            "md": "These projects should be treated as staged prototypes. Every project needs a question, a wiring plan, a program plan, a safe test, and a statement of limitations."
          },
          {
            "t": "text",
            "md": "**Goal:** Turn an LED or low-voltage lamp on when a light sensor indicates darkness."
          },
          {
            "t": "text",
            "md": "**Concepts:** LDR, analog reading, threshold, conditional logic, calibration."
          },
          {
            "t": "text",
            "md": "**Extension:** Add a motion sensor so the light turns on only when the area is dark and someone is present."
          },
          {
            "t": "key",
            "items": [
              "Read the sensor, compare to a threshold, act",
              "Calibrate for your room",
              "Extend with a motion sensor"
            ]
          }
        ]
      },
      {
        "slug": "smart-dustbin",
        "title": "Smart Dustbin",
        "difficulty": "Beginner",
        "time": 7,
        "summary": "An ultrasonic sensor and a servo lid.",
        "keywords": "robotics project ultrasonic servo distance timing lid",
        "blocks": [
          {
            "t": "text",
            "md": "**Goal:** Use an ultrasonic sensor to detect a nearby hand and move a servo lid."
          },
          {
            "t": "text",
            "md": "**Concepts:** Distance, timing, servo angle, input-process-output."
          },
          {
            "t": "text",
            "md": "**Safety and limits:** Keep moving parts slow and supervised. The prototype is a demonstration, not a product-ready mechanism."
          },
          {
            "t": "key",
            "items": [
              "Ultrasonic distance triggers the lid",
              "Servo angle maps to open/closed",
              "Keep moving parts slow and supervised"
            ]
          }
        ],
        "prereq": [
          "robotics/smart-lighting"
        ]
      },
      {
        "slug": "soil-moisture",
        "title": "Soil Moisture and Water-Level Monitor",
        "difficulty": "Beginner",
        "time": 7,
        "summary": "Sound or display a warning outside a chosen range.",
        "keywords": "robotics project soil moisture water level calibration analog thresholds",
        "blocks": [
          {
            "t": "text",
            "md": "**Goal:** Display or sound a warning when a reading is outside a chosen range."
          },
          {
            "t": "text",
            "md": "**Concepts:** calibration, analog values, thresholds, environmental variation."
          },
          {
            "t": "text",
            "md": "**Important question:** Is the sensor measuring a physical quantity accurately, or only providing a relative signal for this particular setup?"
          },
          {
            "t": "key",
            "items": [
              "Compare a reading with a chosen range",
              "Calibrate and expect variation",
              "Ask what the reading really represents"
            ]
          }
        ],
        "prereq": [
          "robotics/smart-dustbin"
        ]
      },
      {
        "slug": "vibration-detector",
        "title": "Vibration Detector",
        "difficulty": "Beginner",
        "time": 7,
        "summary": "Trigger an output when movement is detected.",
        "keywords": "robotics project vibration detector event false positives cooldown logging",
        "blocks": [
          {
            "t": "text",
            "md": "**Goal:** Trigger an LED or buzzer when a vibration sensor detects movement."
          },
          {
            "t": "text",
            "md": "**Concepts:** event detection, false positives, cooldown time, logging."
          },
          {
            "t": "text",
            "md": "**Extension:** Save time-stamped events to a file or display a count."
          },
          {
            "t": "key",
            "items": [
              "Detect an event, then act",
              "Allow for false positives and cooldown",
              "Log events to see the pattern"
            ]
          }
        ],
        "prereq": [
          "robotics/soil-moisture"
        ]
      },
      {
        "slug": "gas-leakage-detector",
        "title": "Gas Leakage Detector",
        "difficulty": "Beginner",
        "time": 7,
        "summary": "A controlled classroom demonstration with clear safety limits.",
        "keywords": "robotics project gas sensor safety prototype calibration warm-up",
        "blocks": [
          {
            "t": "text",
            "md": "**Goal:** Demonstrate reading a gas-sensor module and triggering an alert in a controlled classroom simulation."
          },
          {
            "t": "text",
            "md": "**Safety boundary:** Do not introduce real gas leaks. Do not call the project a reliable safety alarm. Explain sensor warm-up, calibration, environmental effects, and the need for certified devices in real life."
          },
          {
            "t": "key",
            "items": [
              "Simulate only — never a real leak",
              "It is not a certified safety alarm",
              "Real safety needs certified equipment"
            ]
          }
        ],
        "prereq": [
          "robotics/vibration-detector"
        ]
      },
      {
        "slug": "electronic-drum-kit",
        "title": "Electronic Drum Kit",
        "difficulty": "Beginner",
        "time": 7,
        "summary": "Map triggers to tones and patterns.",
        "keywords": "robotics project drum kit buzzer tones timing functions multiple inputs",
        "blocks": [
          {
            "t": "text",
            "md": "**Goal:** Use sensor triggers to activate different tones or buzzer patterns."
          },
          {
            "t": "text",
            "md": "**Concepts:** event-to-sound mapping, functions, timing, multiple inputs."
          },
          {
            "t": "key",
            "items": [
              "Map inputs to sounds",
              "Use functions for each pattern",
              "Timing shapes the rhythm"
            ]
          }
        ],
        "prereq": [
          "robotics/gas-leakage-detector"
        ]
      },
      {
        "slug": "intruder-detection",
        "title": "Intruder-Detection Prototype",
        "difficulty": "Beginner",
        "time": 8,
        "summary": "Detect movement across a boundary — honestly and ethically.",
        "keywords": "robotics project intruder motion state thresholds privacy consent prototype",
        "blocks": [
          {
            "t": "text",
            "md": "**Goal:** Detect movement across a defined classroom boundary and activate an indicator."
          },
          {
            "t": "text",
            "md": "**Concepts:** state, thresholds, alarm duration, privacy, false positives."
          },
          {
            "t": "text",
            "md": "**Ethical boundary:** Teach it as a prototype with informed consent. Do not monitor people secretly or present it as a real security solution."
          },
          {
            "t": "key",
            "items": [
              "Define the boundary and the response",
              "Respect privacy and consent",
              "It is a prototype, not real security"
            ]
          }
        ],
        "prereq": [
          "robotics/electronic-drum-kit"
        ]
      },
      {
        "slug": "obstacle-avoiding-car",
        "title": "Obstacle-Avoiding Car",
        "difficulty": "Intermediate",
        "time": 9,
        "summary": "Distance readings steer motors through a driver.",
        "keywords": "robotics project obstacle avoiding car motors driver feedback control testing",
        "blocks": [
          {
            "t": "text",
            "md": "**Goal:** Use distance readings to control motors through a driver and steer around obstacles."
          },
          {
            "t": "text",
            "md": "**Concepts:** feedback, control decisions, left/right behavior, motor drivers, testing."
          },
          {
            "t": "text",
            "h": "Build up in stages",
            "md": "1. Control one motor.\n2. Control two motors.\n3. Read distance.\n4. Combine one sensor with one decision.\n5. Only then attempt autonomous movement."
          },
          {
            "t": "key",
            "items": [
              "Feedback couples sensing to motion",
              "Build one part at a time",
              "Test each behaviour before combining"
            ]
          }
        ],
        "prereq": [
          "robotics/intruder-detection"
        ]
      }
    ]
  }
]);
})();
