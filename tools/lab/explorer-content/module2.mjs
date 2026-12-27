export default [
  {
    "slug": "diagram-01-computer-ipo",
    "title": "What Is a Computer?",
    "desc": "Understanding the machine that changed the world",
    "nodes": [
      {
        "id": "input",
        "name": "Input",
        "role": "Accepts data and commands from the user or other systems",
        "how": "Input is how we get data into the computer. Keyboards, mice, and scanners convert physical actions into digital signals. Input devices convert physical phenomena into electrical signals digitized by ADCs and sent via buses. All computer operations start with input",
        "analogy": "Like your ears and eyes gathering information for your brain",
        "fact": "A keyboard registers keystrokes in under 16 ms",
        "mistake": ""
      },
      {
        "id": "process",
        "name": "Processing",
        "role": "Performs calculations and logical operations on input data",
        "how": "The CPU processes input data to produce meaningful output. The CPU fetches, decodes, and executes instructions from memory, synchronized by the clock at billions of cycles per second. Processing transforms raw data into useful information",
        "analogy": "Like your brain thinking and making decisions",
        "fact": "A modern CPU can perform over 10 billion calculations per second",
        "mistake": ""
      },
      {
        "id": "output",
        "name": "Output",
        "role": "Presents processed data to the user",
        "how": "Output devices present processed data as visuals, sound, or print. Output devices convert digital data into physical form: monitors use liquid crystals, speakers vibrate diaphragms. Output completes the communication loop",
        "analogy": "Like your mouth speaking words your brain has formed",
        "fact": "The first monitor could only display green text on black",
        "mistake": ""
      },
      {
        "id": "storage",
        "name": "Storage",
        "role": "Saves data permanently for future use",
        "how": "Storage saves data permanently even after power-off. Uses magnetic (HDD) or flash (SSD) technology to retain data without power. Storage is non-volatile",
        "analogy": "Like a notebook for remembering later",
        "fact": "Modern SSDs can read data in under 0.1 ms",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What is the first step in the IPO cycle?",
        "opts": [
          "Input",
          "Processing",
          "Output",
          "Storage"
        ],
        "a": 0,
        "why": "The correct answer is \"Input\"."
      },
      {
        "q": "Which component performs calculations?",
        "opts": [
          "Storage drive",
          "CPU",
          "Monitor",
          "Keyboard"
        ],
        "a": 1,
        "why": "The correct answer is \"CPU\"."
      },
      {
        "q": "What does an output device do?",
        "opts": [
          "Accepts commands",
          "Processes data",
          "Presents processed data",
          "Stores files"
        ],
        "a": 2,
        "why": "The correct answer is \"Presents processed data\"."
      },
      {
        "q": "Storage is considered:",
        "opts": [
          "Volatile",
          "Temporary",
          "Non-volatile",
          "Virtual"
        ],
        "a": 2,
        "why": "The correct answer is \"Non-volatile\"."
      },
      {
        "q": "What is an input device?",
        "opts": [
          "Printer",
          "Speaker",
          "Keyboard",
          "Monitor"
        ],
        "a": 2,
        "why": "The correct answer is \"Keyboard\"."
      },
      {
        "q": "What does the P in IPO stand for?",
        "opts": [
          "Programming",
          "Processing",
          "Printing",
          "Powering"
        ],
        "a": 1,
        "why": "The correct answer is \"Processing\"."
      }
    ],
    "conns": [
      [
        "input",
        "process"
      ],
      [
        "process",
        "output"
      ],
      [
        "output",
        "storage"
      ],
      [
        "storage",
        "input"
      ]
    ],
    "layout": "cycle"
  },
  {
    "slug": "diagram-02-input-devices",
    "title": "Input Devices",
    "desc": "How you talk to a computer",
    "nodes": [
      {
        "id": "keyboard",
        "name": "Keyboard",
        "role": "Enters text, numbers, commands",
        "how": "Primary text input device. Matrix circuit detects key presses and sends scan codes via USB or Bluetooth. Keyboards send scan codes, not letters",
        "analogy": "Like a typewriter with digital codes",
        "fact": "QWERTY was designed in 1873",
        "mistake": ""
      },
      {
        "id": "mouse",
        "name": "Mouse",
        "role": "Controls cursor and clicks",
        "how": "Pointing device for cursor control. Optical sensor captures surface images to detect motion; DPI sets sensitivity. Reports relative motion to the OS",
        "analogy": "Like pointing at objects",
        "fact": "First mouse was wood with one button",
        "mistake": ""
      },
      {
        "id": "scanner",
        "name": "Scanner",
        "role": "Digitizes physical documents",
        "how": "Converts documents to digital images. Bright light and sensors capture reflected light from document. Measures reflected light at millions of points",
        "analogy": "Like a photo of each strip",
        "fact": "First commercial scanner scanned 5cm wide",
        "mistake": ""
      },
      {
        "id": "microphone",
        "name": "Microphone",
        "role": "Converts sound to electrical signals",
        "how": "Captures sound for recording or communication. Diaphragm vibrates, moving coil in magnetic field to generate voltage. Transducers convert acoustic to electrical energy",
        "analogy": "Reverse speaker",
        "fact": "Carbon mic from 1878 was first",
        "mistake": ""
      },
      {
        "id": "camera",
        "name": "Camera",
        "role": "Captures images from light",
        "how": "Records still images and video. Photodiodes on CMOS sensor convert photon energy to charge. Converts light intensity to pixel values",
        "analogy": "Millions of tiny solar panels",
        "fact": "First digital camera weighed 4kg, 0.01MP",
        "mistake": ""
      },
      {
        "id": "touchscreen",
        "name": "Touchscreen",
        "role": "Detects touch on display",
        "how": "Touch-sensitive display surface. Electrostatic field projected across glass; finger distorts field for position. Combines input and output in one surface",
        "analogy": "Electric field web",
        "fact": "First touchscreen smartphone was 2007",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "Which device uses a matrix circuit for keys?",
        "opts": [
          "Mouse",
          "Keyboard",
          "Touchscreen",
          "Scanner"
        ],
        "a": 1,
        "why": "The correct answer is \"Keyboard\"."
      },
      {
        "q": "How do optical mice track movement?",
        "opts": [
          "Laser reflection",
          "Ball rotation",
          "Sound waves",
          "Radio"
        ],
        "a": 0,
        "why": "The correct answer is \"Laser reflection\"."
      },
      {
        "q": "Which converts sound to signals?",
        "opts": [
          "Camera",
          "Scanner",
          "Microphone",
          "Touchscreen"
        ],
        "a": 2,
        "why": "The correct answer is \"Microphone\"."
      },
      {
        "q": "What does a camera sensor measure?",
        "opts": [
          "Temperature",
          "Pressure",
          "Light intensity",
          "Sound"
        ],
        "a": 2,
        "why": "The correct answer is \"Light intensity\"."
      },
      {
        "q": "Capacitive touchscreens detect:",
        "opts": [
          "Pressure",
          "Heat",
          "Field distortion",
          "Magnetism"
        ],
        "a": 2,
        "why": "The correct answer is \"Field distortion\"."
      }
    ],
    "conns": [
      [
        "keyboard",
        "mouse"
      ],
      [
        "mouse",
        "scanner"
      ],
      [
        "scanner",
        "microphone"
      ],
      [
        "microphone",
        "camera"
      ],
      [
        "camera",
        "touchscreen"
      ]
    ]
  },
  {
    "slug": "diagram-03-cpu",
    "title": "Processing & the CPU",
    "desc": "The brain of the computer — where everything happens",
    "nodes": [
      {
        "id": "controlunit",
        "name": "Control Unit",
        "role": "Directs all CPU operations",
        "how": "Directs the fetch-decode-execute cycle. Reads instructions, decodes them, generates timing signals for ALU and registers. Manages instruction sequencing",
        "analogy": "Conductor of an orchestra",
        "fact": "The control unit does not process data itself",
        "mistake": ""
      },
      {
        "id": "alu",
        "name": "ALU",
        "role": "Performs math and logic",
        "how": "Arithmetic Logic Unit. Accepts operands and opcodes, produces results and status flags via logic gates. Every calculation happens in the ALU",
        "analogy": "Calculator in the processor",
        "fact": "Modern ALUs do 100 billion+ ops/sec",
        "mistake": ""
      },
      {
        "id": "registers",
        "name": "Registers",
        "role": "Ultra-fast temporary storage",
        "how": "Internal CPU storage for active data. Small memory in CPU (32-64 bit) for operands and instruction pointer. Fastest memory in the hierarchy",
        "analogy": "Workbench for current tools",
        "fact": "CPUs have under 100 registers",
        "mistake": ""
      },
      {
        "id": "cache",
        "name": "Cache",
        "role": "Frequent data storage near cores",
        "how": "Ultra-fast memory close to CPU cores. L1-L3 levels; prefetches data CPU will likely need. Reduces memory access latency",
        "analogy": "Desk drawer for frequent items",
        "fact": "L1 cache matches CPU speed",
        "mistake": ""
      },
      {
        "id": "bus",
        "name": "Bus",
        "role": "Transfers data and addresses",
        "how": "Connects CPU to memory and peripherals. Data bus, address bus, control bus work together. Bus width affects performance",
        "analogy": "Data highway",
        "fact": "64-bit bus transfers 8 bytes/cycle",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "Which component directs execution?",
        "opts": [
          "ALU",
          "Control Unit",
          "Registers",
          "Cache"
        ],
        "a": 1,
        "why": "The correct answer is \"Control Unit\"."
      },
      {
        "q": "What does ALU stand for?",
        "opts": [
          "Advanced Logic Unit",
          "Arithmetic Logic Unit",
          "Array Logic Unit",
          "Application Logic Unit"
        ],
        "a": 1,
        "why": "The correct answer is \"Arithmetic Logic Unit\"."
      },
      {
        "q": "Fastest memory type:",
        "opts": [
          "RAM",
          "SSD",
          "CPU Registers",
          "Cache"
        ],
        "a": 2,
        "why": "The correct answer is \"CPU Registers\"."
      },
      {
        "q": "How many cache levels typically?",
        "opts": [
          "1",
          "2",
          "3",
          "4"
        ],
        "a": 2,
        "why": "The correct answer is \"3\"."
      },
      {
        "q": "What does the address bus carry?",
        "opts": [
          "Data",
          "Addresses",
          "Power",
          "Clock"
        ],
        "a": 1,
        "why": "The correct answer is \"Addresses\"."
      }
    ],
    "conns": [
      [
        "controlunit",
        "alu"
      ],
      [
        "alu",
        "registers"
      ],
      [
        "registers",
        "cache"
      ],
      [
        "cache",
        "bus"
      ]
    ]
  },
  {
    "slug": "diagram-04-output-devices",
    "title": "Output Devices",
    "desc": "How computers show, speak, and print their results",
    "nodes": [
      {
        "id": "monitor",
        "name": "Monitor",
        "role": "Displays visual output",
        "how": "Primary visual output device. LCD uses liquid crystals controlling light from backlight; RGB subpixels per pixel. RGB subpixels create all colors",
        "analogy": "Digital canvas",
        "fact": "4K has 8 million+ pixels",
        "mistake": ""
      },
      {
        "id": "speaker",
        "name": "Speaker",
        "role": "Converts signals to sound",
        "how": "Produces audio output. Voice coil in magnetic field vibrates cone per audio signal. Transducer: electrical to acoustic",
        "analogy": "Paper cone and magnet",
        "fact": "First PC speakers only beeped",
        "mistake": ""
      },
      {
        "id": "printer",
        "name": "Printer",
        "role": "Creates physical document copies",
        "how": "Prints digital documents on paper. Inkjet fires droplets through nozzles; laser uses electrostatic toner. Creates permanent physical output",
        "analogy": "Precision stamp",
        "fact": "First printer did 600 lines/min",
        "mistake": ""
      },
      {
        "id": "projector",
        "name": "Projector",
        "role": "Projects large display output",
        "how": "Large-format display output device. DLP uses tiny mirrors on DMD; LCD uses 3 panels for RGB. Magnifies small images onto surfaces",
        "analogy": "Reverse telescope",
        "fact": "Laser projectors last 20,000+ hours",
        "mistake": ""
      },
      {
        "id": "headphone",
        "name": "Headphones",
        "role": "Private audio output",
        "how": "Personal audio listening device. Miniature drivers use same electromagnetic principle as speakers. Private high-fidelity audio",
        "analogy": "Personal speaker",
        "fact": "Noise cancelling uses inverse waves",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "LCD subpixel colors?",
        "opts": [
          "CMY",
          "RGB",
          "RYB",
          "BWG"
        ],
        "a": 1,
        "why": "The correct answer is \"RGB\"."
      },
      {
        "q": "How do speakers make sound?",
        "opts": [
          "Heating air",
          "Vibrating diaphragm",
          "Flashing LEDs",
          "Spinning disk"
        ],
        "a": 1,
        "why": "The correct answer is \"Vibrating diaphragm\"."
      },
      {
        "q": "Inkjet uses:",
        "opts": [
          "Toner",
          "Ink droplets",
          "Ribbon",
          "Heat"
        ],
        "a": 1,
        "why": "The correct answer is \"Ink droplets\"."
      },
      {
        "q": "DLP projectors use:",
        "opts": [
          "LCD",
          "Tiny mirrors",
          "CRT",
          "Laser only"
        ],
        "a": 1,
        "why": "The correct answer is \"Tiny mirrors\"."
      }
    ],
    "conns": [
      [
        "monitor",
        "speaker"
      ],
      [
        "speaker",
        "printer"
      ],
      [
        "printer",
        "projector"
      ],
      [
        "projector",
        "headphone"
      ]
    ]
  },
  {
    "slug": "diagram-05-ram",
    "title": "Memory (RAM)",
    "desc": "The computer's short-term workspace",
    "nodes": [
      {
        "id": "dram",
        "name": "DRAM",
        "role": "Stores data as capacitor charges",
        "how": "Fundamental RAM storage cell. One transistor + one capacitor per cell; charge drains, refresh needed every 64ms. Dynamic means constant refresh",
        "analogy": "Leaky bucket needing refills",
        "fact": "Salt grain covers millions of cells",
        "mistake": ""
      },
      {
        "id": "addressbus",
        "name": "Address Bus",
        "role": "Carries memory addresses",
        "how": "Specifies which memory location to access. Each wire = one address bit; 64-bit = 2^64 locations. Width limits max RAM",
        "analogy": "Postal address for data",
        "fact": "32-bit bus limits to 4GB",
        "mistake": ""
      },
      {
        "id": "databus",
        "name": "Data Bus",
        "role": "Transfers data between CPU and RAM",
        "how": "Carries actual binary data. Bidirectional; 64-bit bus = 8 bytes per transfer. Wider = faster transfers",
        "analogy": "Highway lanes for data",
        "fact": "Dual-channel = 128-bit width",
        "mistake": ""
      },
      {
        "id": "controller",
        "name": "Controller",
        "role": "Manages read/write operations",
        "how": "Memory management between CPU and DRAM. Translates CPU requests to DRAM commands: activate row, read column, precharge. Handles timing, refresh, routing",
        "analogy": "Librarian managing checkouts",
        "fact": "Modern CPUs have integrated controller",
        "mistake": ""
      },
      {
        "id": "dimm",
        "name": "DIMM",
        "role": "Physical RAM module",
        "how": "Circuit board holding DRAM chips. PCB with DRAM chips, SPD chip for timing; DDR transfers on both clock edges. DDR generations not interchangeable",
        "analogy": "Battery cartridge",
        "fact": "DDR5 has 288 pins",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "DRAM stands for?",
        "opts": [
          "Dynamic RAM",
          "Digital RAM",
          "Dual RAM",
          "Direct RAM"
        ],
        "a": 0,
        "why": "The correct answer is \"Dynamic RAM\"."
      },
      {
        "q": "Why \"dynamic\"?",
        "opts": [
          "Changes size",
          "Must refresh",
          "Moves data",
          "Faster than SRAM"
        ],
        "a": 1,
        "why": "The correct answer is \"Must refresh\"."
      },
      {
        "q": "What limits 32-bit to 4GB?",
        "opts": [
          "Data bus",
          "Address bus",
          "Clock speed",
          "Cache"
        ],
        "a": 1,
        "why": "The correct answer is \"Address bus\"."
      },
      {
        "q": "What does SPD store?",
        "opts": [
          "User data",
          "Timing info",
          "OS files",
          "Drivers"
        ],
        "a": 1,
        "why": "The correct answer is \"Timing info\"."
      }
    ],
    "conns": [
      [
        "dram",
        "addressbus"
      ],
      [
        "addressbus",
        "databus"
      ],
      [
        "databus",
        "controller"
      ],
      [
        "controller",
        "dimm"
      ]
    ]
  },
  {
    "slug": "diagram-06-storage",
    "title": "Storage (HDD & SSD)",
    "desc": "Where your files live when the power is off",
    "nodes": [
      {
        "id": "hdd",
        "name": "HDD",
        "role": "Magnetic storage on platters",
        "how": "Traditional spinning disk storage. Platters spin at 5400-7200 RPM; actuator arm positions head over tracks. Lowest cost per GB",
        "analogy": "Record player",
        "fact": "First HDD weighed 1 ton, stored 5MB",
        "mistake": ""
      },
      {
        "id": "ssd",
        "name": "SSD",
        "role": "Flash memory storage",
        "how": "Solid state storage with no moving parts. Floating-gate transistors trap electrons; controller does wear leveling. Faster, quieter, durable",
        "analogy": "USB drive on steroids",
        "fact": "SSDs do 1M+ IOPS vs 200 for HDD",
        "mistake": ""
      },
      {
        "id": "nvme",
        "name": "NVMe",
        "role": "PCI Express SSD protocol",
        "how": "High-speed protocol for SSDs. 65K command queue depth; eliminates SATA translation layer. Bypasses SATA bottleneck",
        "analogy": "Express lane for data",
        "fact": "PCIe 5.0 NVMe does 14+ GB/s",
        "mistake": ""
      },
      {
        "id": "controller",
        "name": "Controller",
        "role": "Manages storage operations",
        "how": "Storage device intelligence. Runs firmware for ECC, wear leveling, garbage collection. Translates OS to physical medium",
        "analogy": "Traffic controller",
        "fact": "SSD controllers have their own CPU",
        "mistake": ""
      },
      {
        "id": "cache",
        "name": "Cache",
        "role": "High-speed data buffer",
        "how": "Temporary high-speed storage. DRAM or fast NAND buffers frequent data; write-back improves speed. Boosts apparent speed",
        "analogy": "Desk toolbox",
        "fact": "Enterprise SSD cache = 1/1000 capacity",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "Which has no moving parts?",
        "opts": [
          "HDD",
          "SSD",
          "Floppy",
          "Optical"
        ],
        "a": 1,
        "why": "The correct answer is \"SSD\"."
      },
      {
        "q": "NVMe connects via:",
        "opts": [
          "SATA",
          "USB",
          "PCI Express",
          "Ethernet"
        ],
        "a": 2,
        "why": "The correct answer is \"PCI Express\"."
      },
      {
        "q": "Faster: HDD or SSD?",
        "opts": [
          "HDD",
          "SSD",
          "Same",
          "Depends"
        ],
        "a": 1,
        "why": "The correct answer is \"SSD\"."
      },
      {
        "q": "Storage controller manages:",
        "opts": [
          "Display",
          "Network",
          "Data flow",
          "Power"
        ],
        "a": 2,
        "why": "The correct answer is \"Data flow\"."
      }
    ],
    "conns": [
      [
        "hdd",
        "ssd"
      ],
      [
        "ssd",
        "nvme"
      ],
      [
        "nvme",
        "controller"
      ],
      [
        "controller",
        "cache"
      ]
    ]
  },
  {
    "slug": "diagram-07-binary",
    "title": "Binary & Data",
    "desc": "Understanding how computers represent everything using just 1s and 0s",
    "nodes": [
      {
        "id": "bit",
        "name": "Bit",
        "role": "Smallest data unit: 0 or 1",
        "how": "Fundamental unit of digital data. Represented by voltage levels (0V or +3.3V) or magnetic polarity. Everything builds from bits",
        "analogy": "Light switch on/off",
        "fact": "Bit = binary digit, coined 1947",
        "mistake": ""
      },
      {
        "id": "byte",
        "name": "Byte",
        "role": "8 bits = standard unit",
        "how": "Group of 8 bits. Represents 256 values (0-255); stores one character. KB = 1024 bytes",
        "analogy": "8-letter word",
        "fact": "Byte was originally 4-6 bits",
        "mistake": ""
      },
      {
        "id": "binary",
        "name": "Binary",
        "role": "Base-2 number system",
        "how": "Binary number system using 0 and 1. Each position = power of 2. All numbers and instructions encoded in binary. Native computer language",
        "analogy": "Decimal with only 2 digits",
        "fact": "Described by Leibniz in 1689",
        "mistake": ""
      },
      {
        "id": "hex",
        "name": "Hex",
        "role": "Compact binary representation",
        "how": "Hexadecimal base-16 system. Base-16: each digit = 4 bits; used for addresses and colors. One hex digit = 4 bits",
        "analogy": "Binary shorthand",
        "fact": "Used in web colors like #FF0000",
        "mistake": ""
      },
      {
        "id": "ascii",
        "name": "ASCII",
        "role": "Character to number mapping",
        "how": "Character encoding standard. 7-bit values (0-127); A=65, a=97, 0=48. Foundation of text encoding",
        "analogy": "Letter phonebook",
        "fact": "Developed in 1963",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What is a bit?",
        "opts": [
          "8 bytes",
          "0 or 1",
          "A virus",
          "A file"
        ],
        "a": 1,
        "why": "The correct answer is \"0 or 1\"."
      },
      {
        "q": "Bits in a byte?",
        "opts": [
          "4",
          "8",
          "16",
          "32"
        ],
        "a": 1,
        "why": "The correct answer is \"8\"."
      },
      {
        "q": "Binary 1010 = decimal?",
        "opts": [
          "8",
          "9",
          "10",
          "12"
        ],
        "a": 2,
        "why": "The correct answer is \"10\"."
      },
      {
        "q": "Hex uses what base?",
        "opts": [
          "8",
          "10",
          "16",
          "2"
        ],
        "a": 2,
        "why": "The correct answer is \"16\"."
      },
      {
        "q": "ASCII for A:",
        "opts": [
          "65",
          "97",
          "49",
          "33"
        ],
        "a": 0,
        "why": "The correct answer is \"65\"."
      }
    ],
    "conns": [
      [
        "bit",
        "byte"
      ],
      [
        "byte",
        "binary"
      ],
      [
        "binary",
        "hex"
      ],
      [
        "hex",
        "ascii"
      ]
    ]
  },
  {
    "slug": "diagram-08-logic-gates",
    "title": "Logic Gates",
    "desc": "The building blocks that turn binary data into decisions, calculations, and programs",
    "nodes": [
      {
        "id": "and",
        "name": "AND Gate",
        "role": "Outputs 1 when both inputs are 1",
        "how": "Logical conjunction gate. Two transistors in series: 0+0=0, 0+1=0, 1+0=0, 1+1=1. All conditions must be true",
        "analogy": "Two switches in series",
        "fact": "Built from just 2 transistors",
        "mistake": ""
      },
      {
        "id": "or",
        "name": "OR Gate",
        "role": "Outputs 1 when any input is 1",
        "how": "Logical disjunction gate. Parallel circuit: 0+0=0, 0+1=1, 1+0=1, 1+1=1. At least one must be true",
        "analogy": "Parallel switches",
        "fact": "Building block of adders",
        "mistake": ""
      },
      {
        "id": "not",
        "name": "NOT Gate",
        "role": "Inverts input",
        "how": "Signal inverter gate. One transistor + resistor: 0 becomes 1, 1 becomes 0. Provides negation",
        "analogy": "Opposite switch",
        "fact": "Made from 1 transistor",
        "mistake": ""
      },
      {
        "id": "nand",
        "name": "NAND Gate",
        "role": "Outputs 0 when both inputs are 1",
        "how": "AND followed by NOT. AND + NOT. Universal gate - any gate from NANDs. Universal building block",
        "analogy": "AND with flipped output",
        "fact": "Most common gate in chips",
        "mistake": ""
      },
      {
        "id": "nor",
        "name": "NOR Gate",
        "role": "Outputs 1 when both inputs are 0",
        "how": "OR followed by NOT. OR + NOT. Also universal: 0+0=1, 0+1=0, 1+0=0, 1+1=0. All inputs must be 0",
        "analogy": "OR with inverted output",
        "fact": "Also universal",
        "mistake": ""
      },
      {
        "id": "xor",
        "name": "XOR Gate",
        "role": "Outputs 1 when inputs differ",
        "how": "Exclusive OR gate. Inequality detector: 0+0=0, 0+1=1, 1+0=1, 1+1=0. Detects inequality",
        "analogy": "Are these different?",
        "fact": "Core of binary adders",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "AND outputs 1 when:",
        "opts": [
          "Any 1",
          "Both 1",
          "Both 0",
          "Never"
        ],
        "a": 1,
        "why": "The correct answer is \"Both 1\"."
      },
      {
        "q": "Which is universal?",
        "opts": [
          "AND",
          "OR",
          "NAND",
          "XOR"
        ],
        "a": 2,
        "why": "The correct answer is \"NAND\"."
      },
      {
        "q": "NOT gate:",
        "opts": [
          "Outputs both",
          "Inverts",
          "Adds",
          "Multiplies"
        ],
        "a": 1,
        "why": "The correct answer is \"Inverts\"."
      },
      {
        "q": "XOR outputs 1 when:",
        "opts": [
          "Same",
          "Different",
          "Both 1",
          "Both 0"
        ],
        "a": 1,
        "why": "The correct answer is \"Different\"."
      },
      {
        "q": "NOR 0+0 = ?",
        "opts": [
          "0",
          "1",
          "Error",
          "Undefined"
        ],
        "a": 1,
        "why": "The correct answer is \"1\"."
      }
    ],
    "conns": [
      [
        "and",
        "or"
      ],
      [
        "or",
        "not"
      ],
      [
        "not",
        "nand"
      ],
      [
        "nand",
        "nor"
      ],
      [
        "nor",
        "xor"
      ]
    ]
  },
  {
    "slug": "diagram-09-software-os",
    "title": "Software & OS",
    "desc": "The invisible layer that makes hardware useful",
    "nodes": [
      {
        "id": "kernel",
        "name": "Kernel",
        "role": "Manages hardware and core services",
        "how": "Core of the operating system. Privileged mode: handles system calls, virtual memory, process scheduling. Mediates all hardware access",
        "analogy": "Car engine",
        "fact": "Linux started 1991 as hobby project",
        "mistake": ""
      },
      {
        "id": "filesystem",
        "name": "File System",
        "role": "Organizes data hierarchically",
        "how": "File and directory management layer. Maintains inodes/tables, handles fragmentation, journaling, permissions. Manages disk data organization",
        "analogy": "Library catalog",
        "fact": "50+ filesystem types exist",
        "mistake": ""
      },
      {
        "id": "driver",
        "name": "Driver",
        "role": "Enables OS-hardware communication",
        "how": "Hardware communication software. Translates between OS and hardware; standardizes device interfaces. Abstracts hardware differences",
        "analogy": "Language translator",
        "fact": "1M+ Windows drivers exist",
        "mistake": ""
      },
      {
        "id": "shell",
        "name": "Shell",
        "role": "Text-based OS interaction",
        "how": "Command-line interface. Reads commands, invokes programs; supports scripting and automation. Powerful command-line control",
        "analogy": "Computer conversation",
        "fact": "First Unix shell: 1971",
        "mistake": ""
      },
      {
        "id": "app",
        "name": "App",
        "role": "Performs user tasks",
        "how": "User-facing application software. Runs as processes; uses system calls to request kernel services. Apps rely on OS for hardware",
        "analogy": "Specialized tools",
        "fact": "First PC word processor: WordStar 1979",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "Kernel role:",
        "opts": [
          "Run games",
          "Manage hardware",
          "Display graphics",
          "WiFi"
        ],
        "a": 1,
        "why": "The correct answer is \"Manage hardware\"."
      },
      {
        "q": "Device driver:",
        "opts": [
          "Installs programs",
          "Translates OS-hardware",
          "Manages files",
          "Creates users"
        ],
        "a": 1,
        "why": "The correct answer is \"Translates OS-hardware\"."
      },
      {
        "q": "File organization layer:",
        "opts": [
          "Kernel",
          "Filesystem",
          "Driver",
          "Shell"
        ],
        "a": 1,
        "why": "The correct answer is \"Filesystem\"."
      },
      {
        "q": "Shell is for:",
        "opts": [
          "Text OS interaction",
          "Graphic design",
          "File creation",
          "Network monitor"
        ],
        "a": 0,
        "why": "The correct answer is \"Text OS interaction\"."
      }
    ],
    "conns": [
      [
        "kernel",
        "filesystem"
      ],
      [
        "filesystem",
        "driver"
      ],
      [
        "driver",
        "shell"
      ],
      [
        "shell",
        "app"
      ]
    ]
  },
  {
    "slug": "diagram-10-communication",
    "title": "How Computers Communicate",
    "desc": "Protocols, ports, and the rules of the digital conversation",
    "nodes": [
      {
        "id": "source",
        "name": "Source",
        "role": "Initiates data transmission",
        "how": "Origin of transmitted data. Generates data, encodes for transmission, adds headers and error correction. Every comm starts with source",
        "analogy": "Person starting to speak",
        "fact": "First of 5 Shannon components",
        "mistake": ""
      },
      {
        "id": "protocol",
        "name": "Protocol",
        "role": "Defines data exchange rules",
        "how": "Communication rules and formats. OSI/TCP/IP layered: HTTP, TCP, IP, Ethernet; headers have addresses and checksums. Standardizes device communication",
        "analogy": "Phone call rules",
        "fact": "500+ Internet protocols",
        "mistake": ""
      },
      {
        "id": "interface",
        "name": "Interface",
        "role": "Connection point for data",
        "how": "Data entry/exit point. NICs with unique MAC addresses; convert digital to signals. Bridges digital and physical",
        "analogy": "Telephone jack",
        "fact": "Early ones used coaxial cable",
        "mistake": ""
      },
      {
        "id": "medium",
        "name": "Medium",
        "role": "Physical data path",
        "how": "Physical transmission path. Wired (copper, fiber) or wireless (radio); each has different characteristics. Determines speed and range",
        "analogy": "Roads for data",
        "fact": "Fiber = speed of light",
        "mistake": ""
      },
      {
        "id": "destination",
        "name": "Destination",
        "role": "Receives and processes data",
        "how": "Data receiving endpoint. Converts signals to digital, checks errors, reassembles packets. Comm completes at destination",
        "analogy": "Person listening",
        "fact": "Sends acknowledgment",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "First communication element:",
        "opts": [
          "Destination",
          "Medium",
          "Source",
          "Protocol"
        ],
        "a": 2,
        "why": "The correct answer is \"Source\"."
      },
      {
        "q": "Protocol defines:",
        "opts": [
          "Hardware specs",
          "Exchange rules",
          "Drivers",
          "Power"
        ],
        "a": 1,
        "why": "The correct answer is \"Exchange rules\"."
      },
      {
        "q": "NIC unique ID:",
        "opts": [
          "IP",
          "MAC",
          "DNS",
          "Port"
        ],
        "a": 1,
        "why": "The correct answer is \"MAC\"."
      },
      {
        "q": "Uses light pulses:",
        "opts": [
          "Copper",
          "Fiber optic",
          "Radio",
          "Infrared"
        ],
        "a": 1,
        "why": "The correct answer is \"Fiber optic\"."
      }
    ],
    "conns": [
      [
        "source",
        "protocol"
      ],
      [
        "protocol",
        "interface"
      ],
      [
        "interface",
        "medium"
      ],
      [
        "medium",
        "destination"
      ]
    ]
  },
  {
    "slug": "diagram-11-files",
    "title": "Files & Folders",
    "desc": "How computers organize data so you can find it again",
    "nodes": [
      {
        "id": "file",
        "name": "File",
        "role": "Named data container",
        "how": "Basic unit of digital storage. Byte sequences on disk; filesystem organizes into clusters with metadata. Everything is files",
        "analogy": "Filing cabinet document",
        "fact": "Early files called datasets in 1950s",
        "mistake": ""
      },
      {
        "id": "folder",
        "name": "Folder",
        "role": "Hierarchical file organization",
        "how": "Directory container for files. Special files with entries: names + inode pointers. Creates filesystem tree",
        "analogy": "Drawer holding documents",
        "fact": "Hierarchical FS: Unix 1970s",
        "mistake": ""
      },
      {
        "id": "path",
        "name": "Path",
        "role": "Unique file location",
        "how": "Route through directory tree. Absolute from root; relative from current directory. Paths identify locations",
        "analogy": "Map to destination",
        "fact": "Windows max path: 260 chars",
        "mistake": ""
      },
      {
        "id": "metadata",
        "name": "Metadata",
        "role": "File property data",
        "how": "File attribute information. Stored in inodes/MFT: size, times, owner, permissions. Data about data",
        "analogy": "Package label",
        "fact": "Not counted in file size",
        "mistake": ""
      },
      {
        "id": "permission",
        "name": "Permission",
        "role": "Access control",
        "how": "Read/write/execute controls. Unix: rwx bits for owner/group/other (755 = full + read). Protects from unauthorized access",
        "analogy": "Door locks",
        "fact": "Foundation of Unix security",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "Basic storage unit:",
        "opts": [
          "Folder",
          "File",
          "Path",
          "Inode"
        ],
        "a": 1,
        "why": "The correct answer is \"File\"."
      },
      {
        "q": "Folders contain:",
        "opts": [
          "Files only",
          "Folders only",
          "Files and folders",
          "Programs"
        ],
        "a": 2,
        "why": "The correct answer is \"Files and folders\"."
      },
      {
        "q": "Path provides:",
        "opts": [
          "Preview",
          "Location",
          "Size",
          "Password"
        ],
        "a": 1,
        "why": "The correct answer is \"Location\"."
      },
      {
        "q": "Metadata is:",
        "opts": [
          "Content",
          "Data about file",
          "Backup",
          "Encryption"
        ],
        "a": 1,
        "why": "The correct answer is \"Data about file\"."
      }
    ],
    "conns": [
      [
        "file",
        "folder"
      ],
      [
        "folder",
        "path"
      ],
      [
        "path",
        "metadata"
      ],
      [
        "metadata",
        "permission"
      ]
    ]
  },
  {
    "slug": "diagram-12-boot",
    "title": "The Boot Process",
    "desc": "What happens from the moment you press the power button",
    "nodes": [
      {
        "id": "bios",
        "name": "BIOS",
        "role": "Hardware init + boot start",
        "how": "First code on power-on. CPU starts at firmware address; UEFI initializes chipset, memory, buses. Firmware starts before OS",
        "analogy": "Alarm clock waking you",
        "fact": "UEFI supports mouse and networking",
        "mistake": ""
      },
      {
        "id": "post",
        "name": "POST",
        "role": "Hardware self-test",
        "how": "Power-On Self-Test diagnostic. Tests CPU, RAM patterns, storage, graphics; beep codes for errors. Catches hardware issues early",
        "analogy": "Pre-flight checklist",
        "fact": "Usually invisible, beeps = errors",
        "mistake": ""
      },
      {
        "id": "bootloader",
        "name": "Bootloader",
        "role": "Loads OS kernel",
        "how": "Kernel loading program. Firmware reads boot sector; bootloader loads kernel, sets up memory. Bridges firmware and OS",
        "analogy": "Launch pad",
        "fact": "GRUB is most common Linux bootloader",
        "mistake": ""
      },
      {
        "id": "kernel",
        "name": "Kernel",
        "role": "Initializes OS subsystems",
        "how": "OS kernel initialization phase. Decompresses, sets up memory, drivers, filesystem, starts init. OS truly starts here",
        "analogy": "Captain takes command",
        "fact": "Loads into protected memory",
        "mistake": ""
      },
      {
        "id": "init",
        "name": "Initialisation",
        "role": "Starts system services",
        "how": "First user-space process. Starts services in order: networking, display, security, apps. Creates user environment",
        "analogy": "Manager assigning tasks",
        "fact": "systemd starts services in parallel",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "First code on power:",
        "opts": [
          "OS Kernel",
          "Bootloader",
          "BIOS/UEFI",
          "Init"
        ],
        "a": 2,
        "why": "The correct answer is \"BIOS/UEFI\"."
      },
      {
        "q": "POST stands for:",
        "opts": [
          "Power-On Self-Test",
          "Post-OS Test",
          "Pre-Operational Test",
          "Power-Off Test"
        ],
        "a": 0,
        "why": "The correct answer is \"Power-On Self-Test\"."
      },
      {
        "q": "Bootloader does:",
        "opts": [
          "Runs apps",
          "Loads kernel",
          "Checks hardware",
          "Shuts down"
        ],
        "a": 1,
        "why": "The correct answer is \"Loads kernel\"."
      },
      {
        "q": "Common Linux init:",
        "opts": [
          "init.d",
          "systemd",
          "launchd",
          "sysV"
        ],
        "a": 1,
        "why": "The correct answer is \"systemd\"."
      }
    ],
    "conns": [
      [
        "bios",
        "post"
      ],
      [
        "post",
        "bootloader"
      ],
      [
        "bootloader",
        "kernel"
      ],
      [
        "kernel",
        "init"
      ]
    ]
  },
  {
    "slug": "diagram-13-health",
    "title": "Computer Health & Maintenance",
    "desc": "Keep your computer running smoothly and securely",
    "nodes": [
      {
        "id": "antivirus",
        "name": "Antivirus",
        "role": "Malware detection/removal",
        "how": "Malicious software protection. Signature detection, behavioral monitoring, ML, real-time scanning. Must keep definitions updated",
        "analogy": "Bodyguard",
        "fact": "350K+ new malware daily",
        "mistake": ""
      },
      {
        "id": "defrag",
        "name": "Defragmentation",
        "role": "Reorg fragmented HDD data",
        "how": "Disk optimization tool. Moves fragments to contiguous locations; SSDs use TRIM instead. Fragmentation slows HDDs",
        "analogy": "Organizing messy desk",
        "fact": "SSDs should NOT be defragged",
        "mistake": ""
      },
      {
        "id": "cleanup",
        "name": "Disk Cleanup",
        "role": "Remove unnecessary files",
        "how": "Storage space recovery. Deletes temps, cache, recycle bin, browser cache. Prevents storage bloat",
        "analogy": "Taking out trash",
        "fact": "Browser cache can exceed 5GB",
        "mistake": ""
      },
      {
        "id": "update",
        "name": "Update",
        "role": "Security patches + features",
        "how": "System patch management. Checks vendor servers, downloads/applies OS/driver/firmware updates. Install updates promptly",
        "analogy": "Health checkups",
        "fact": "WannaCry hit unpatched systems 2017",
        "mistake": ""
      },
      {
        "id": "backup",
        "name": "Backup",
        "role": "Data recovery copies",
        "how": "Data protection strategy. Full + incremental backups; off-site/cloud for disaster protection. It is not if but when",
        "analogy": "Spare key",
        "fact": "3-2-1 rule: 3 copies, 2 media, 1 off-site",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "Daily new malware:",
        "opts": [
          "5K",
          "50K",
          "350K",
          "1M"
        ],
        "a": 2,
        "why": "The correct answer is \"350K\"."
      },
      {
        "q": "SSD no defrag because:",
        "opts": [
          "Too fast",
          "Reduces life",
          "Wont work",
          "Auto defrag"
        ],
        "a": 1,
        "why": "The correct answer is \"Reduces life\"."
      },
      {
        "q": "3-2-1 rule:",
        "opts": [
          "3 copies, 2 media, 1 off-site",
          "3 backups, 2 days",
          "3 users, 2 drives",
          "3 files, 2 folders"
        ],
        "a": 0,
        "why": "The correct answer is \"3 copies, 2 media, 1 off-site\"."
      },
      {
        "q": "WannaCry exploited:",
        "opts": [
          "Hardware",
          "Unpatched systems",
          "Weak passwords",
          "Cables"
        ],
        "a": 1,
        "why": "The correct answer is \"Unpatched systems\"."
      }
    ],
    "conns": [
      [
        "antivirus",
        "defrag"
      ],
      [
        "defrag",
        "cleanup"
      ],
      [
        "cleanup",
        "update"
      ],
      [
        "update",
        "backup"
      ]
    ]
  },
  {
    "slug": "diagram-14-future-computing",
    "title": "Future of Computing",
    "desc": "What comes next in the world of technology",
    "nodes": [
      {
        "id": "quantum",
        "name": "Quantum Computing",
        "role": "Quantum problems impossible classically",
        "how": "Quantum mechanical computing. Qubits use superposition and entanglement; Shor/Grover algorithms. Excels at specific problems",
        "analogy": "Trying all keys at once",
        "fact": "Sycamore achieved quantum supremacy 2019",
        "mistake": ""
      },
      {
        "id": "ai",
        "name": "Artificial Intelligence",
        "role": "Learn and decide from data",
        "how": "Artificial intelligence computing. Neural networks learn hierarchical features; training needs GPUs + big data. Learns patterns, not instructions",
        "analogy": "Brain learning from experience",
        "fact": "GPT-4 trained on trillions of words",
        "mistake": ""
      },
      {
        "id": "neuromorphic",
        "name": "Neuromorphic Computing",
        "role": "Brain-mimicking chips",
        "how": "Brain-inspired computing hardware. Artificial synapses/neurons in silicon; spiking networks use timed pulses. 10,000x more efficient AI",
        "analogy": "Building a brain computer",
        "fact": "Intel Loihi: 10000x less energy",
        "mistake": ""
      },
      {
        "id": "optical",
        "name": "Optical Computing",
        "role": "Light-based computing",
        "how": "Photon-based processing. Photons carry info; optical logic gates at femtosecond speeds. Overcomes electronic speed limits",
        "analogy": "Lightning messengers",
        "fact": "100x faster than electronic",
        "mistake": ""
      },
      {
        "id": "dna",
        "name": "DNA Computing",
        "role": "Molecular data storage",
        "how": "DNA-based computing. Data as A,C,G,T sequences; enzymes do chemical operations in parallel. Highest storage density known",
        "analogy": "Internet in a sugar cube",
        "fact": "1g DNA = 215 petabytes",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "Qubit multi-state property:",
        "opts": [
          "Entanglement",
          "Superposition",
          "Interference",
          "Collapse"
        ],
        "a": 1,
        "why": "The correct answer is \"Superposition\"."
      },
      {
        "q": "Sycamore 2019:",
        "opts": [
          "AI model",
          "Quantum supremacy",
          "DNA computer",
          "Optical chip"
        ],
        "a": 1,
        "why": "The correct answer is \"Quantum supremacy\"."
      },
      {
        "q": "Neuromorphic mimics:",
        "opts": [
          "Quantum physics",
          "Brain structure",
          "Optical signals",
          "DNA"
        ],
        "a": 1,
        "why": "The correct answer is \"Brain structure\"."
      },
      {
        "q": "Optical computing uses:",
        "opts": [
          "Electrons",
          "Photons",
          "Protons",
          "Neutrons"
        ],
        "a": 1,
        "why": "The correct answer is \"Photons\"."
      }
    ],
    "conns": [
      [
        "quantum",
        "ai"
      ],
      [
        "ai",
        "neuromorphic"
      ],
      [
        "neuromorphic",
        "optical"
      ],
      [
        "optical",
        "dna"
      ]
    ]
  }
];
