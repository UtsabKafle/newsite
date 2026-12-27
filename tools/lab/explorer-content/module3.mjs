export default [
  {
    "slug": "diagram-01-computer-assembly",
    "title": "What Is Computer Assembly?",
    "desc": "Introduction to building a PC from components",
    "nodes": [
      {
        "id": "case",
        "name": "Computer Case",
        "role": "Houses and protects all internal computer components",
        "how": "The case provides a rigid frame where the motherboard, drives, and power supply mount, with airflow channels and front panel access. Choose a case that fits your motherboard size and has good airflow",
        "analogy": "Like a car chassis that holds everything together",
        "fact": "Cases come in ATX, Micro-ATX, and Mini-ITX form factors",
        "mistake": "A bigger case doesn't always mean better cooling—airflow design matters more"
      },
      {
        "id": "mb",
        "name": "Motherboard",
        "role": "Main circuit board connecting all components",
        "how": "The motherboard has sockets and slots for the CPU, RAM, storage, and expansion cards. It's the central nervous system of the PC. All components connect to the motherboard—it determines what hardware is compatible",
        "analogy": "Like the foundation and wiring of a house",
        "fact": "The first PC motherboard had only 24 chips",
        "mistake": "Not all CPUs fit all motherboards—check socket compatibility"
      },
      {
        "id": "cpu",
        "name": "CPU Processor",
        "role": "Executes instructions and performs calculations",
        "how": "The CPU interprets program instructions, performs arithmetic, and coordinates data flow through the system. CPU choice determines overall system performance for most tasks",
        "analogy": "Like the engine of a car that provides all the power",
        "fact": "Modern CPUs contain billions of transistors on a chip the size of a fingernail",
        "mistake": "A faster CPU alone doesn't guarantee better performance—RAM and storage also matter"
      },
      {
        "id": "ram",
        "name": "RAM Memory",
        "role": "Temporary high-speed storage for active programs",
        "how": "RAM modules plug into motherboard slots and provide the working memory where the OS and applications run. More RAM allows more multitasking and larger applications to run",
        "analogy": "Like your desk space—more room lets you work with more documents simultaneously",
        "fact": "DDR5 RAM can transfer data at speeds up to 6400 MT/s",
        "mistake": "RAM is volatile—all data is lost when power is turned off"
      },
      {
        "id": "storage",
        "name": "Storage Drive",
        "role": "Permanently stores the OS, applications, and user files",
        "how": "SSD or HDD connects to the motherboard via SATA or M.2 and provides non-volatile data retention. Use an SSD for the OS and programs, HDD for bulk file storage",
        "analogy": "Like a filing cabinet that keeps documents even when you leave the room",
        "fact": "NVMe SSDs are up to 7x faster than SATA SSDs",
        "mistake": "Storage speed affects boot times and program loading more than processing speed"
      },
      {
        "id": "psu",
        "name": "Power Supply",
        "role": "Converts wall AC power into regulated DC voltages for all components",
        "how": "The PSU takes 120V/240V AC from the wall and converts it to +3.3V, +5V, and +12V DC power. A quality PSU is critical for system stability and component safety",
        "analogy": "Like the heart that pumps power to all parts of the body",
        "fact": "80 Plus certification indicates PSU efficiency, with Titanium being the best",
        "mistake": "A higher wattage PSU doesn't always mean better—quality and efficiency matter more"
      }
    ],
    "quiz": [
      {
        "q": "What is the first component typically installed when building a PC?",
        "opts": [
          "Power Supply",
          "CPU",
          "Computer Case",
          "RAM"
        ],
        "a": 2,
        "why": "Correct! The case is the foundation everything mounts in."
      },
      {
        "q": "Which component is considered the brain of the computer?",
        "opts": [
          "RAM",
          "Hard Drive",
          "CPU",
          "Motherboard"
        ],
        "a": 2,
        "why": "Yes! The CPU processes all instructions."
      },
      {
        "q": "What does RAM stand for?",
        "opts": [
          "Read Access Memory",
          "Random Access Memory",
          "Rapid Action Module",
          "Remote Access Memory"
        ],
        "a": 1,
        "why": "Random Access Memory! It provides fast temporary storage."
      },
      {
        "q": "Which storage type is fastest?",
        "opts": [
          "SATA SSD",
          "HDD",
          "NVMe SSD",
          "Flash Drive"
        ],
        "a": 2,
        "why": "NVMe SSDs use PCIe lanes for speeds up to 14GB/s!"
      },
      {
        "q": "What does 80 Plus certification indicate?",
        "opts": [
          "CPU speed",
          "PSU efficiency",
          "RAM speed",
          "Case airflow"
        ],
        "a": 1,
        "why": "80 Plus certifies power supply efficiency."
      },
      {
        "q": "What should you do before touching components to prevent ESD?",
        "opts": [
          "Wash hands",
          "Wear anti-static wrist strap",
          "Unplug the PSU",
          "Remove RAM"
        ],
        "a": 1,
        "why": "An anti-static wrist strap prevents ESD damage."
      }
    ]
  },
  {
    "slug": "diagram-02-safety-tools",
    "title": "Safety & Tools",
    "desc": "ESD protection, tools required, workspace setup",
    "nodes": [
      {
        "id": "wrist",
        "name": "Anti-Static Wrist Strap",
        "role": "Prevents ESD damage to sensitive electronic components",
        "how": "The wrist strap connects to your wrist with a conductive band and attaches via a coiled wire to a grounded metal object, draining static charge safely. Always wear an anti-static wrist strap when handling components",
        "analogy": "Like grounding yourself before touching sensitive equipment",
        "fact": "You can generate over 3,000 volts of static just by walking on carpet",
        "mistake": "Static damage can cause latent failures appearing later"
      },
      {
        "id": "mat",
        "name": "Anti-Static Mat",
        "role": "Static-safe work surface for assembling computers",
        "how": "The mat is made of conductive material that drains static charge from components placed on it. Use an ESD mat with the wrist strap for complete protection",
        "analogy": "Like a safe zone where static can't harm components",
        "fact": "ESD mats are typically blue or green with a grounding snap",
        "mistake": "Working on carpet with a mat still risks static"
      },
      {
        "id": "screw",
        "name": "Phillips Head Screwdriver",
        "role": "Tightens and loosens screws holding computer components",
        "how": "The #2 Phillips screwdriver is the most common tool in PC building, used for mounting motherboards, drives, and cards. Use a magnetic Phillips #2 for almost all PC assembly",
        "analogy": "Like a chef's knife—the most essential tool",
        "fact": "Magnetic tip screwdrivers prevent dropped screws inside the case",
        "mistake": "Wrong screwdriver size can strip screw heads"
      },
      {
        "id": "paste",
        "name": "Thermal Paste",
        "role": "Fills microscopic gaps between CPU and cooler for heat transfer",
        "how": "Thermally conductive compound applied between CPU and cooler to eliminate air gaps and improve heat transfer. A pea-sized drop in the center is perfect",
        "analogy": "Like putting lotion on dry skin to improve contact",
        "fact": "Some pastes contain silver or diamond particles for better conductivity",
        "mistake": "Too much paste can insulate and cause overheating"
      },
      {
        "id": "ties",
        "name": "Cable Ties",
        "role": "Organizes cables for better airflow and aesthetics",
        "how": "Zip ties or Velcro straps bundle cables together behind the motherboard tray, preventing tangled wires. Use Velcro for easy changes, zip ties for permanent bundling",
        "analogy": "Like using hair ties to keep long hair neat",
        "fact": "A messy case can increase temps by 3-5°C",
        "mistake": "Overtightening zip ties can damage cable insulation"
      },
      {
        "id": "tweezer",
        "name": "Tweezers",
        "role": "Handles small screws, jumpers, and connectors in tight spaces",
        "how": "Fine-tipped tweezers help place jumper caps, retrieve dropped screws, and manipulate small connectors. Keep tweezers handy for motherboard header connectors",
        "analogy": "Like chopsticks for tiny computer parts",
        "fact": "Some PC builders use dental tools for precision work",
        "mistake": "Metal tweezers on powered boards can cause shorts"
      }
    ],
    "quiz": [
      {
        "q": "What is the primary purpose of an anti-static wrist strap?",
        "opts": [
          "Speed up your computer",
          "Prevent ESD damage",
          "Clean the CPU",
          "Connect to the internet"
        ],
        "a": 1,
        "why": "The wrist strap drains static charge to prevent ESD."
      },
      {
        "q": "Where should you clip the wrist strap?",
        "opts": [
          "Your desk",
          "A grounded metal object",
          "The CPU fan",
          "The monitor"
        ],
        "a": 1,
        "why": "Clip it to a grounded metal object like the PSU case."
      },
      {
        "q": "What is thermal paste used for?",
        "opts": [
          "Cleaning the motherboard",
          "Heat transfer between CPU and cooler",
          "Connecting cables",
          "Lubricating fans"
        ],
        "a": 1,
        "why": "Thermal paste fills microscopic gaps for better heat transfer."
      },
      {
        "q": "What damage can static cause?",
        "opts": [
          "Screen scratches",
          "Data loss",
          "Instant or latent failure",
          "Slow internet"
        ],
        "a": 2,
        "why": "ESD can cause immediate or latent failures."
      },
      {
        "q": "What screwdriver is most used in PC building?",
        "opts": [
          "Flathead",
          "Phillips #2",
          "Torx",
          "Hex"
        ],
        "a": 1,
        "why": "The Phillips #2 is the standard for PC assembly."
      },
      {
        "q": "Why is cable management important?",
        "opts": [
          "Looks better only",
          "Improves airflow and cooling",
          "Makes PC faster",
          "Reduces power use"
        ],
        "a": 1,
        "why": "Good cable management improves airflow and reduces temperatures."
      }
    ]
  },
  {
    "slug": "diagram-03-motherboard",
    "title": "The Motherboard",
    "desc": "Motherboard anatomy, form factors, mounting",
    "nodes": [
      {
        "id": "socket",
        "name": "CPU Socket",
        "role": "Provides physical and electrical interface for the CPU",
        "how": "The CPU socket is a precision connector with hundreds of pins or contacts that align with the CPU pads. Always match the CPU socket type when choosing a motherboard",
        "analogy": "Like a specific power plug design",
        "fact": "Modern Intel LGA sockets have over 1,700 pins",
        "mistake": "Forcing a CPU into the wrong socket can bend pins"
      },
      {
        "id": "chipset",
        "name": "Chipset",
        "role": "Manages data flow between CPU, memory, peripherals, and expansion slots",
        "how": "The chipset handles I/O operations, PCIe lane distribution, USB ports, and SATA connections. The chipset determines available features",
        "analogy": "Like a traffic control center",
        "fact": "Modern chipsets like Z790 and X670E support PCIe 5.0 and DDR5",
        "mistake": "The chipset handles connectivity, not CPU performance"
      },
      {
        "id": "pcie",
        "name": "PCIe Slots",
        "role": "Connections for add-in cards like GPUs and network adapters",
        "how": "PCI Express slots come in x1, x4, x8, and x16 sizes, with x16 used for graphics. PCIe slots are backward compatible",
        "analogy": "Like docking ports for different tools",
        "fact": "PCIe 5.0 x16 provides 63 GB/s bandwidth",
        "mistake": "Not all PCIe slots connect directly to the CPU"
      },
      {
        "id": "vrm",
        "name": "VRM",
        "role": "Converts PSU voltage to CPU-required levels",
        "how": "VRMs are power regulation circuits near the CPU that step down +12V to ~1.2-1.4V. Better VRMs allow stable overclocking",
        "analogy": "Like a water pressure regulator",
        "fact": "High-end boards have 20+ VRM phases",
        "mistake": "VRMs need cooling for stability"
      },
      {
        "id": "io",
        "name": "Rear I/O Ports",
        "role": "External connectivity for peripherals and networking",
        "how": "Includes USB ports, audio jacks, Ethernet, video outputs, and antenna mounts. Install I/O shield before motherboard",
        "analogy": "Like a car dashboard with controls",
        "fact": "USB-C can support Thunderbolt 4",
        "mistake": "Forgetting I/O shield requires motherboard removal"
      },
      {
        "id": "headers",
        "name": "Front Panel Headers",
        "role": "Connects case buttons and indicators",
        "how": "Headers for power button, reset, LEDs, front audio/USB. Consult the manual for pin layout",
        "analogy": "Like nerve endings connecting interface to brain",
        "fact": "Pin layouts are standardized but confusing",
        "mistake": "Wrong pins can prevent booting"
      }
    ],
    "quiz": [
      {
        "q": "What does the CPU socket determine?",
        "opts": [
          "RAM speed",
          "CPU compatibility",
          "Storage capacity",
          "Case size"
        ],
        "a": 1,
        "why": "CPU socket determines which processors are compatible."
      },
      {
        "q": "What is the chipset's primary function?",
        "opts": [
          "Generates graphics",
          "Manages data flow",
          "Controls fan speed",
          "Measures temperature"
        ],
        "a": 1,
        "why": "The chipset manages data flow between components."
      },
      {
        "q": "Which PCIe slot is used for a GPU?",
        "opts": [
          "x1",
          "x4",
          "x8",
          "x16"
        ],
        "a": 3,
        "why": "The x16 slot provides maximum bandwidth for GPUs."
      },
      {
        "q": "What does VRM stand for?",
        "opts": [
          "Virtual RAM Module",
          "Voltage Regulator Module",
          "Variable Rate Memory",
          "Very Rapid Motherboard"
        ],
        "a": 1,
        "why": "VRM = Voltage Regulator Module."
      },
      {
        "q": "What installs before the motherboard?",
        "opts": [
          "CPU",
          "RAM",
          "Rear I/O Shield",
          "Thermal paste"
        ],
        "a": 2,
        "why": "Install the I/O shield before mounting the motherboard."
      },
      {
        "q": "What do front panel headers connect?",
        "opts": [
          "Fans",
          "Case buttons and LEDs",
          "GPU",
          "CPU power"
        ],
        "a": 1,
        "why": "Headers connect power button, reset, and LEDs."
      }
    ]
  },
  {
    "slug": "diagram-04-cpu",
    "title": "CPU Installation",
    "desc": "How to install a CPU correctly",
    "nodes": [
      {
        "id": "cpu",
        "name": "CPU Processor",
        "role": "The processor chip that performs all computational work",
        "how": "A delicate chip with hundreds of pins (PGA) or contact pads (LGA) that must be handled carefully during installation. Handle the CPU by its edges only",
        "analogy": "Like handling a precision watch mechanism",
        "fact": "CPU pins are gold-plated for corrosion resistance",
        "mistake": "Dropping a CPU can bend pins even if it looks fine"
      },
      {
        "id": "socket",
        "name": "CPU Socket",
        "role": "The motherboard connector that holds and electrically connects the CPU",
        "how": "A precision mechanism with a lever that secures the CPU and applies even pressure. Open the lever completely before inserting the CPU",
        "analogy": "Like a docking station for one specific device",
        "fact": "Socket AM5 has 1,718 pins on the motherboard",
        "mistake": "Never force the CPU into the socket"
      },
      {
        "id": "paste",
        "name": "Thermal Paste",
        "role": "Improves thermal conductivity between CPU and cooler",
        "how": "Fills microscopic imperfections on both surfaces for efficient heat transfer. A pea-sized drop is perfect",
        "analogy": "Like lotion filling tiny cracks for better contact",
        "fact": "Liquid metal paste can conduct electricity",
        "mistake": "Too much paste acts as an insulator"
      },
      {
        "id": "cooler",
        "name": "CPU Cooler",
        "role": "Dissipates heat from the CPU to prevent overheating",
        "how": "Uses a metal heatsink with fins and a fan to draw heat away from the CPU. Ensure your case accommodates the cooler height",
        "analogy": "Like a car radiator dissipating engine heat",
        "fact": "Some air coolers are large enough to cover RAM slots",
        "mistake": "Forgetting thermal paste causes immediate overheating"
      },
      {
        "id": "lever",
        "name": "Retention Lever",
        "role": "Locks the CPU securely and applies even contact pressure",
        "how": "The metal lever on the socket moves from vertical to horizontal, engaging the clamping mechanism. Always lift the lever fully before inserting the CPU",
        "analogy": "Like a latch securing a briefcase lid",
        "fact": "The lever applies over 50 lbs of pressure",
        "mistake": "Lowering the lever without CPU can damage the socket"
      },
      {
        "id": "bracket",
        "name": "Mounting Bracket",
        "role": "Provides secure attachment points for the CPU cooler",
        "how": "Mounting brackets attach around the CPU socket for cooler retention. Keep the stock bracket for aftermarket coolers",
        "analogy": "Like bolt patterns on an engine block",
        "fact": "Different sockets require different bracket layouts",
        "mistake": "Mixing Intel and AMD brackets prevents installation"
      }
    ],
    "quiz": [
      {
        "q": "How should you handle a CPU during installation?",
        "opts": [
          "By the pins",
          "By the edges only",
          "With bare hands",
          "By the fan"
        ],
        "a": 1,
        "why": "Handle CPUs by their edges to avoid damaging pins or pads."
      },
      {
        "q": "What indicates correct CPU orientation?",
        "opts": [
          "A red dot",
          "A gold triangle",
          "The brand logo",
          "Arrow on socket"
        ],
        "a": 1,
        "why": "The gold triangle on one corner shows alignment."
      },
      {
        "q": "What is the ideal thermal paste amount?",
        "opts": [
          "Pea-sized drop",
          "Cover entire surface",
          "One grain of rice",
          "Thin line"
        ],
        "a": 0,
        "why": "A pea-sized drop spreads perfectly under pressure."
      },
      {
        "q": "What happens without thermal paste?",
        "opts": [
          "CPU runs cooler",
          "CPU overheats",
          "Nothing changes",
          "Fan spins faster"
        ],
        "a": 1,
        "why": "Without paste, the CPU overheats due to poor heat transfer."
      },
      {
        "q": "What does the retention lever do?",
        "opts": [
          "Connects the fan",
          "Locks the CPU in place",
          "Provides power",
          "Adjusts voltage"
        ],
        "a": 1,
        "why": "The lever locks the CPU with proper contact pressure."
      },
      {
        "q": "Which socket type has pins on the motherboard?",
        "opts": [
          "PGA",
          "LGA",
          "BGA",
          "ZIF"
        ],
        "a": 1,
        "why": "LGA has pins on the motherboard, not the CPU."
      }
    ]
  },
  {
    "slug": "diagram-05-ram",
    "title": "RAM Installation",
    "desc": "Installing RAM modules, dual-channel configuration",
    "nodes": [
      {
        "id": "dimm",
        "name": "DIMM Module",
        "role": "A physical RAM module containing multiple DRAM chips",
        "how": "DIMMs have DRAM chips on a PCB with a 288-pin edge connector that plugs into the motherboard slot. Handle DIMMs by edges, avoid gold contacts",
        "analogy": "Like a cartridge that plugs into a console",
        "fact": "DDR5 DIMMs have same pin count as DDR4 but different keying",
        "mistake": "DDR4 and DDR5 are not interchangeable"
      },
      {
        "id": "slot",
        "name": "Memory Slot",
        "role": "The motherboard connector that accepts RAM modules",
        "how": "Memory slots are DIMM banks with latches that lock the module when fully seated. Install RAM in correct slots for dual-channel",
        "analogy": "Like power outlets for specific plug types",
        "fact": "Motherboards typically have 2 to 4 DIMM slots",
        "mistake": "RAM must click fully into place"
      },
      {
        "id": "channel",
        "name": "Dual Channel",
        "role": "Pairs of RAM slots accessed simultaneously for higher bandwidth",
        "how": "Dual-channel memory uses paired slots to double the data path between RAM and CPU. Install sticks in alternating slots (A2/B2)",
        "analogy": "Like two highway lanes instead of one",
        "fact": "Dual-channel can improve performance by 15%",
        "mistake": "Mixing speeds forces all to run at slowest"
      },
      {
        "id": "latch",
        "name": "Retention Latch",
        "role": "Locks the RAM module securely in the slot",
        "how": "Small plastic clips at each end snap into DIMM notches, holding it firmly. Ensure both latches click into place",
        "analogy": "Like seatbelt buckles that click to secure you",
        "fact": "Some boards have latches on both sides",
        "mistake": "One side not latched = RAM can work loose"
      },
      {
        "id": "rank",
        "name": "Dual Rank Memory",
        "role": "Doubles memory capacity using two banks of DRAM chips",
        "how": "Dual-rank modules have two independent 64-bit banks on one DIMM. Use dual-rank for capacity, single-rank for speed",
        "analogy": "Like a double-decker bus",
        "fact": "Dual-rank can be slightly slower than single-rank",
        "mistake": "Four dual-rank modules stress the memory controller"
      },
      {
        "id": "capacity",
        "name": "Memory Capacity",
        "role": "Determines how much data can be active simultaneously",
        "how": "Capacity measured in GB determines how many applications can run at once. More RAM = more multitasking",
        "analogy": "Like desk size for spreading out projects",
        "fact": "16GB is sweet spot for gaming, 32GB for content creation",
        "mistake": "Extra RAM beyond need doesn't improve performance"
      }
    ],
    "quiz": [
      {
        "q": "What does DIMM stand for?",
        "opts": [
          "Dual Inline Memory Module",
          "Direct Memory Module",
          "Digital Integrated Memory Module",
          "Dual Interface Memory Module"
        ],
        "a": 0,
        "why": "DIMM = Dual Inline Memory Module."
      },
      {
        "q": "Why are DDR4 and DDR5 not interchangeable?",
        "opts": [
          "Different colors",
          "Different key notch position",
          "Different size",
          "Different weight"
        ],
        "a": 1,
        "why": "DDR4 and DDR5 have different notch positions."
      },
      {
        "q": "What is dual-channel memory?",
        "opts": [
          "Double capacity",
          "Paired slots for higher bandwidth",
          "Error correction",
          "Faster clock speed"
        ],
        "a": 1,
        "why": "Dual-channel uses paired slots to double data path."
      },
      {
        "q": "How to install RAM for dual-channel?",
        "opts": [
          "Adjacent slots",
          "Alternating slots (A2/B2)",
          "Any slots",
          "Fill all slots"
        ],
        "a": 1,
        "why": "Install in alternating slots (A2 and B2)."
      },
      {
        "q": "What confirms RAM is properly seated?",
        "opts": [
          "Feels loose",
          "Latches click",
          "Sits at angle",
          "Fan stops"
        ],
        "a": 1,
        "why": "Latches clicking confirms proper seating."
      },
      {
        "q": "What is dual-rank memory?",
        "opts": [
          "Two separate sticks",
          "Two banks on one module",
          "Double voltage",
          "Twice the speed"
        ],
        "a": 1,
        "why": "Dual-rank has two 64-bit banks on one DIMM."
      }
    ]
  },
  {
    "slug": "diagram-06-storage",
    "title": "Storage Installation",
    "desc": "Installing HDD, SSD, M.2 drives",
    "nodes": [
      {
        "id": "ssd",
        "name": "SATA SSD",
        "role": "Fast storage for OS, applications, and frequently used files",
        "how": "An SSD connects via SATA or M.2 and provides significantly faster read/write speeds than HDDs. Install OS and apps on SSD for best experience",
        "analogy": "Like upgrading from bicycle to sports car for data access",
        "fact": "Even budget SSDs are 5x faster than fastest HDDs",
        "mistake": "SATA SSDs are limited to 550 MB/s; NVMe is much faster"
      },
      {
        "id": "hdd",
        "name": "Hard Disk Drive",
        "role": "High-capacity, low-cost storage for bulk data and backups",
        "how": "A 3.5-inch HDD mounts in a drive bay and offers terabytes of storage at the lowest cost per GB. Use HDDs for file storage and backups",
        "analogy": "Like a warehouse storing lots of inventory cheaply",
        "fact": "Largest consumer HDDs hold up to 24 TB",
        "mistake": "HDDs are fragile—they can fail if dropped during operation"
      },
      {
        "id": "m2",
        "name": "M.2 NVMe SSD",
        "role": "Ultra-fast storage with direct motherboard connection",
        "how": "M.2 drives plug directly into the motherboard, using PCIe lanes for speeds up to 14 GB/s. Use M.2 NVMe for primary drive",
        "analogy": "Like a high-speed train vs. local road travel",
        "fact": "NVMe SSDs are 7x faster than SATA SSDs",
        "mistake": "Not all M.2 slots support NVMe—some are SATA only"
      },
      {
        "id": "cable",
        "name": "SATA Cable",
        "role": "Transfers data between storage drives and motherboard",
        "how": "SATA data cables connect HDDs and SATA SSDs to the motherboard ports. Route cables neatly and avoid sharp bends",
        "analogy": "Like a pipeline carrying data between locations",
        "fact": "Locking SATA cables prevent accidental disconnection",
        "mistake": "Don't bend SATA cables sharply—damages internal wires"
      },
      {
        "id": "bracket",
        "name": "Drive Bracket",
        "role": "Secures storage drives inside the case drive bays",
        "how": "Brackets hold SSDs or HDDs in place using screws or tool-less slides. Screw the bracket securely to prevent vibration",
        "analogy": "Like a frame holding a picture in place",
        "fact": "Some cases have tool-less drive brackets",
        "mistake": "Loose brackets cause vibration noise"
      },
      {
        "id": "tray",
        "name": "Drive Tray",
        "role": "Holds drives in hot-swap bays for easy installation",
        "how": "Drive trays slide into bays in the case front, allowing quick drive installation without tools. Secure the drive to the tray before inserting",
        "analogy": "Like a drawer that slides into a cabinet",
        "fact": "Hot-swap trays allow drive replacement without powering down",
        "mistake": "Forcing a tray into the wrong bay can damage connectors"
      }
    ],
    "quiz": [
      {
        "q": "Which storage type is fastest?",
        "opts": [
          "SATA SSD",
          "HDD",
          "NVMe SSD",
          "Flash Drive"
        ],
        "a": 2,
        "why": "NVMe SSDs use PCIe lanes for speeds up to 14GB/s!"
      },
      {
        "q": "What is the main advantage of an HDD over an SSD?",
        "opts": [
          "Speed",
          "Lower cost per GB",
          "Silent operation",
          "Smaller size"
        ],
        "a": 1,
        "why": "HDDs provide more storage for less money per gigabyte."
      },
      {
        "q": "How does an M.2 drive connect to the motherboard?",
        "opts": [
          "Via SATA cable",
          "Directly into the M.2 slot",
          "Via USB",
          "Through PCIe riser"
        ],
        "a": 1,
        "why": "M.2 drives plug directly into the motherboard slot."
      },
      {
        "q": "What is the size of a desktop HDD?",
        "opts": [
          "2.5-inch",
          "3.5-inch",
          "5.25-inch",
          "1.8-inch"
        ],
        "a": 1,
        "why": "Desktop HDDs are 3.5 inches wide."
      },
      {
        "q": "What does NVMe stand for?",
        "opts": [
          "Non-Volatile Memory Express",
          "New Virtual Memory Extension",
          "Network Video Memory",
          "Non-Volatile Main Expansion"
        ],
        "a": 0,
        "why": "NVMe = Non-Volatile Memory Express."
      },
      {
        "q": "What speed does SATA III support?",
        "opts": [
          "150 MB/s",
          "300 MB/s",
          "550 MB/s",
          "1000 MB/s"
        ],
        "a": 2,
        "why": "SATA III supports up to 550 MB/s."
      }
    ]
  },
  {
    "slug": "diagram-07-power-supply",
    "title": "Power Supply Unit",
    "desc": "PSU types, wattage, cable management",
    "nodes": [
      {
        "id": "psu",
        "name": "Power Supply Unit",
        "role": "Converts and delivers regulated power to all computer components",
        "how": "The PSU converts AC from the wall outlet to DC voltages (+3.3V, +5V, +12V) and distributes them through cables. Choose a PSU with enough wattage plus headroom",
        "analogy": "Like the power plant supplying electricity to a city",
        "fact": "80 Plus efficiency rating affects both electricity cost and heat output",
        "mistake": "Cheap PSUs can damage components"
      },
      {
        "id": "connector",
        "name": "Power Connector",
        "role": "Delivers specific voltages from the PSU to different components",
        "how": "Standardized plugs: 24-pin ATX for motherboard, EPS for CPU, PCIe for GPU, SATA for drives. Use the correct connector for each component",
        "analogy": "Like different outlet types for different appliances",
        "fact": "The 24-pin ATX has been standard since 2003",
        "mistake": "Never mix EPS and PCIe cables—different pinouts"
      },
      {
        "id": "rail",
        "name": "Power Rail",
        "role": "Provides regulated DC power at a specific voltage",
        "how": "A rail is a single voltage output circuit (+12V, +5V, +3.3V) that powers specific component groups. Single-rail PSUs deliver all power through one +12V rail",
        "analogy": "Like dedicated water lines for different appliances",
        "fact": "The +12V rail powers the CPU and GPU",
        "mistake": "Multi-rail PSUs have current limits per rail"
      },
      {
        "id": "cable",
        "name": "Power Cable",
        "role": "Carries electrical current from PSU to specific components",
        "how": "Sleeved cables run from the PSU to each component, with specific connectors for each purpose. Route cables behind the motherboard tray",
        "analogy": "Like extension cords for different devices",
        "fact": "Custom sleeved cables are popular for aesthetics",
        "mistake": "Daisy-chaining too many SATA power connectors can overload"
      },
      {
        "id": "modular",
        "name": "Modular Cable System",
        "role": "Allows detaching unused cables for cleaner builds",
        "how": "Modular PSUs let you connect only the cables you need, reducing clutter and improving airflow. Modular PSUs make cable management much easier",
        "analogy": "Like detachable cords that only plug in when needed",
        "fact": "Fully modular PSUs have no permanent cables",
        "mistake": "Keep spare modular cables organized for future upgrades"
      },
      {
        "id": "rating",
        "name": "80 Plus Rating",
        "role": "Certifies PSU efficiency at converting AC to DC power",
        "how": "80 Plus ratings (Bronze, Silver, Gold, Platinum, Titanium) indicate efficiency at various loads. Gold or higher is recommended for gaming builds",
        "analogy": "Like a fuel efficiency rating for cars",
        "fact": "Titanium-rated PSUs are over 90% efficient at all loads",
        "mistake": "Higher rating doesn't mean more power—it means less waste heat"
      }
    ],
    "quiz": [
      {
        "q": "What does the 24-pin ATX connector power?",
        "opts": [
          "CPU",
          "GPU",
          "Motherboard",
          "Storage"
        ],
        "a": 2,
        "why": "The 24-pin ATX provides main power to the motherboard."
      },
      {
        "q": "What voltage does the CPU and GPU primarily use?",
        "opts": [
          "+3.3V",
          "+5V",
          "+12V",
          "-12V"
        ],
        "a": 2,
        "why": "The +12V rail primarily powers the CPU and GPU."
      },
      {
        "q": "What does 80 Plus rating measure?",
        "opts": [
          "Wattage output",
          "Efficiency",
          "Noise level",
          "Size"
        ],
        "a": 1,
        "why": "80 Plus measures how efficiently a PSU converts AC to DC."
      },
      {
        "q": "What type of PSU allows removing unused cables?",
        "opts": [
          "Non-modular",
          "Semi-modular",
          "Modular",
          "Fixed"
        ],
        "a": 2,
        "why": "Modular PSUs let you detach unused cables."
      },
      {
        "q": "What is the best 80 Plus rating?",
        "opts": [
          "Bronze",
          "Gold",
          "Platinum",
          "Titanium"
        ],
        "a": 3,
        "why": "Titanium is the highest 80 Plus rating."
      },
      {
        "q": "What can happen if you mix EPS and PCIe cables?",
        "opts": [
          "Nothing",
          "Better performance",
          "Damage to components",
          "Faster charging"
        ],
        "a": 2,
        "why": "EPS and PCIe cables have different pinouts—mixing can cause damage."
      }
    ]
  },
  {
    "slug": "diagram-08-case-cooling",
    "title": "Case & Cooling",
    "desc": "Choosing a case, installing fans and cooling systems",
    "nodes": [
      {
        "id": "case",
        "name": "Computer Case",
        "role": "Houses all components and manages airflow for cooling",
        "how": "The case provides mounting points for all components and channels airflow from intake fans through components to exhaust. Choose a case with good airflow",
        "analogy": "Like a building's HVAC system",
        "fact": "Mesh front panels provide significantly better airflow than glass",
        "mistake": "Poor airflow cases cause overheating even with good fans"
      },
      {
        "id": "fan",
        "name": "Intake Fan",
        "role": "Pulls cool air into the case",
        "how": "Intake fans mounted at the front or bottom draw cool outside air over components. Match intake and exhaust for balanced airflow",
        "analogy": "Like opening windows to let fresh air in",
        "fact": "140mm fans move more air at lower noise than 120mm",
        "mistake": "More fans don't always mean better cooling"
      },
      {
        "id": "fan_exhaust",
        "name": "Exhaust Fan",
        "role": "Removes hot air from the case",
        "how": "Exhaust fans at the rear or top push hot air out, completing the airflow path. Place exhaust fans opposite to intake for through-flow",
        "analogy": "Like an attic fan removing hot air from a house",
        "fact": "PWM fans adjust speed automatically based on temperature",
        "mistake": "All fans blowing in creates positive pressure issues"
      },
      {
        "id": "radiator",
        "name": "Liquid Cooling Radiator",
        "role": "Dissipates heat from liquid cooling loops into the air",
        "how": "Radiators are finned metal panels through which coolant flows, transferring heat to the air. Mount radiator at the top or front for best airflow",
        "analogy": "Like a car radiator that cools engine coolant",
        "fact": "360mm radiators provide the best cooling for high-end CPUs",
        "mistake": "Radiators need static pressure fans, not airflow fans"
      },
      {
        "id": "airflow",
        "name": "Airflow Path",
        "role": "Creates a directed path for air to move through the case",
        "how": "Airflow direction from front-bottom intake to rear-top exhaust creates efficient cooling through all components. Front to back, bottom to top is the ideal airflow path",
        "analogy": "Like a one-way ventilation system in a building",
        "fact": "Positive pressure reduces dust buildup",
        "mistake": "Obstructed airflow paths cause hot spots"
      },
      {
        "id": "filter",
        "name": "Dust Filter",
        "role": "Traps dust particles before they enter the case",
        "how": "Magnetic or snap-on mesh filters cover intake fans, preventing dust accumulation on components. Clean dust filters every 3-6 months",
        "analogy": "Like an air filter in a home HVAC system",
        "fact": "Clean filters can improve airflow by 20%",
        "mistake": "Running without filters increases internal dust buildup"
      },
      {
        "id": "thermal",
        "name": "Thermal Monitoring",
        "role": "Monitors component temperatures to ensure safe operation",
        "how": "Temperature sensors on the CPU, GPU, and motherboard report readings for fan speed control and safety. Monitor temps during stress testing",
        "analogy": "Like a thermostat that controls heating and cooling",
        "fact": "CPUs throttle performance at 100°C to prevent damage",
        "mistake": "Ignoring high temperatures can permanently damage components"
      }
    ],
    "quiz": [
      {
        "q": "What is the ideal airflow direction in a PC case?",
        "opts": [
          "Front to back, bottom to top",
          "Back to front",
          "Top to bottom",
          "Random"
        ],
        "a": 0,
        "why": "Front intake to rear/top exhaust creates efficient cooling."
      },
      {
        "q": "Which fan size generally moves more air quietly?",
        "opts": [
          "80mm",
          "120mm",
          "140mm",
          "200mm"
        ],
        "a": 2,
        "why": "140mm fans move more air at lower noise than 120mm."
      },
      {
        "q": "What does PWM stand for in fans?",
        "opts": [
          "Power Watt Management",
          "Pulse Width Modulation",
          "Peak Wattage Mode",
          "Precision Wind Motion"
        ],
        "a": 1,
        "why": "PWM = Pulse Width Modulation, for variable speed control."
      },
      {
        "q": "What type of fan is best for radiators?",
        "opts": [
          "Airflow fans",
          "Static pressure fans",
          "RGB fans",
          "Silent fans"
        ],
        "a": 1,
        "why": "Static pressure fans push air through dense radiator fins."
      },
      {
        "q": "How often should dust filters be cleaned?",
        "opts": [
          "Never",
          "Every 3-6 months",
          "Once a year",
          "Every day"
        ],
        "a": 1,
        "why": "Clean dust filters every 3-6 months for optimal airflow."
      },
      {
        "q": "What happens if a CPU reaches 100°C?",
        "opts": [
          "Speeds up",
          "Shuts off permanently",
          "Throttles performance",
          "Explodes"
        ],
        "a": 2,
        "why": "CPUs throttle (slow down) at high temps to prevent damage."
      }
    ]
  },
  {
    "slug": "diagram-09-gpu",
    "title": "GPU & Expansion Cards",
    "desc": "Installing graphics cards and expansion cards",
    "nodes": [
      {
        "id": "gpu",
        "name": "GPU Core",
        "role": "Renders images and video for display on monitors",
        "how": "The GPU is a powerful processor specialized for parallel graphics calculations, with thousands of cores. The GPU is the most critical component for gaming",
        "analogy": "Like a specialized calculator for images only",
        "fact": "Modern GPUs have over 20 billion transistors",
        "mistake": "Integrated graphics are much less powerful than dedicated GPUs"
      },
      {
        "id": "vram",
        "name": "VRAM",
        "role": "Graphics memory that stores textures and frame buffers",
        "how": "VRAM (Video RAM) is dedicated memory on the GPU for storing textures, frame buffers, and rendering data. More VRAM allows higher resolutions and textures",
        "analogy": "Like a painter's palette holding all the colors",
        "fact": "High-end GPUs have 16-24GB of VRAM",
        "mistake": "VRAM is not interchangeable with system RAM"
      },
      {
        "id": "slot",
        "name": "PCIe Slot",
        "role": "Provides high-bandwidth connection between GPU and motherboard",
        "how": "The PCIe x16 slot provides up to 75W of power and high-speed data transfer to the GPU. Use the top x16 slot closest to the CPU",
        "analogy": "Like a high-speed train track connecting two cities",
        "fact": "PCIe 5.0 x16 provides 63 GB/s bandwidth",
        "mistake": "A PCIe 4.0 GPU works in PCIe 3.0 but at reduced speed"
      },
      {
        "id": "pcie",
        "name": "PCIe Power",
        "role": "Provides additional power beyond what PCIe slot delivers",
        "how": "6-pin or 8-pin PCIe power cables connect from PSU to GPU, delivering up to 150W per cable. Use separate cables for each power connector",
        "analogy": "Like an extra fuel line for a high-performance engine",
        "fact": "High-end GPUs can consume over 350W",
        "mistake": "Using a single cable daisy-chain can overload the wire"
      },
      {
        "id": "fans_gpu",
        "name": "GPU Fans",
        "role": "Cools the GPU and VRAM during operation",
        "how": "Most GPUs have 2-3 fans that spin up under load to keep the GPU die below thermal limits. GPU fan curves are automatically managed",
        "analogy": "Like exhaust fans removing heat from a room",
        "fact": "Many GPUs stop fans entirely at low load for silence",
        "mistake": "Blocking GPU fans causes thermal throttling"
      },
      {
        "id": "backplate",
        "name": "Backplate",
        "role": "Provides structural support and heat dissipation",
        "how": "A metal plate on the back of the GPU prevents PCB bending and helps dissipate heat from the backside. Backplates help with both cooling and structural integrity",
        "analogy": "Like a reinforcing plate on a building beam",
        "fact": "Backplates also prevent GPU sag in large cards",
        "mistake": "Removing the backplate can void the warranty"
      }
    ],
    "quiz": [
      {
        "q": "What does GPU stand for?",
        "opts": [
          "Graphics Processing Unit",
          "General Processing Unit",
          "Graphical Power Unit",
          "Graphics Performance Unit"
        ],
        "a": 0,
        "why": "GPU = Graphics Processing Unit."
      },
      {
        "q": "What is VRAM used for?",
        "opts": [
          "System memory",
          "Storing textures and frame buffers",
          "CPU cache",
          "Storage drive"
        ],
        "a": 1,
        "why": "VRAM stores textures, frame buffers, and rendering data."
      },
      {
        "q": "Which PCIe slot is best for GPU?",
        "opts": [
          "x1",
          "x4",
          "x8",
          "x16 (closest to CPU)"
        ],
        "a": 3,
        "why": "The x16 slot closest to the CPU gives the best bandwidth."
      },
      {
        "q": "How much power can a single 8-pin PCIe cable deliver?",
        "opts": [
          "75W",
          "150W",
          "225W",
          "300W"
        ],
        "a": 1,
        "why": "An 8-pin PCIe cable delivers up to 150W."
      },
      {
        "q": "What happens when GPU fans are blocked?",
        "opts": [
          "Nothing",
          "Better cooling",
          "Thermal throttling",
          "Faster performance"
        ],
        "a": 2,
        "why": "Blocking GPU fans causes thermal throttling and reduced performance."
      },
      {
        "q": "What prevents GPU sag in large cards?",
        "opts": [
          "More fans",
          "Backplate",
          "Heavier cooler",
          "RGB lighting"
        ],
        "a": 1,
        "why": "Backplates provide structural support to prevent GPU sag."
      }
    ]
  },
  {
    "slug": "diagram-10-cables",
    "title": "Connecting Cables",
    "desc": "Front panel, data, and power cable routing",
    "nodes": [
      {
        "id": "powercable",
        "name": "Power Cables",
        "role": "Delivers electrical power from PSU to every component",
        "how": "Power cables include 24-pin ATX, 4+4 CPU power, PCIe for GPU, and SATA power for drives. Route power cables behind the motherboard tray",
        "analogy": "Like electrical wiring in a house",
        "fact": "The 24-pin connector has been standard since 2003",
        "mistake": "Don't daisy-chain too many SATA power connectors"
      },
      {
        "id": "data",
        "name": "Data Cables",
        "role": "Transfers data between storage drives and motherboard",
        "how": "SATA data cables connect HDDs and SATA SSDs to motherboard ports. Use locking SATA cables to prevent disconnection",
        "analogy": "Like network cables connecting computers",
        "fact": "Narrow SATA cables are easier to route than old IDE cables",
        "mistake": "Don't bend SATA cables sharply"
      },
      {
        "id": "frontpanel",
        "name": "Front Panel Connectors",
        "role": "Connects case buttons and indicators to motherboard",
        "how": "Power button, reset, power LED, HDD LED, front audio/USB headers. Check the motherboard manual for pin layout",
        "analogy": "Like connecting a doorbell button to the chime",
        "fact": "Modern boards use a single block connector instead of individual pins",
        "mistake": "LED connectors are polarity-sensitive"
      },
      {
        "id": "fanheader",
        "name": "Fan Headers",
        "role": "Provides power and speed control for case and CPU fans",
        "how": "Fan headers deliver 12V, ground, and PWM control signals to coolers and case fans. Use CPU_FAN for CPU cooler, SYS_FAN for case fans",
        "analogy": "Like a thermostat controlling your HVAC system",
        "fact": "Most motherboards deliver about 1A (12W) per header",
        "mistake": "Using CPU_FAN for case fans may cause error warnings"
      },
      {
        "id": "sata",
        "name": "SATA Connections",
        "role": "Connects storage drives for data transfer and power",
        "how": "SATA drives need two connections: data cable to motherboard and power from PSU. Connect SATA data first, then power",
        "analogy": "Like a two-part connection for communication and electricity",
        "fact": "SATA originally supported hot-swapping",
        "mistake": "SATA connectors are keyed to prevent upside-down insertion"
      },
      {
        "id": "management",
        "name": "Cable Management",
        "role": "Organizes cables for optimal airflow and maintenance",
        "how": "Route wires behind the motherboard tray, use zip ties or Velcro straps, avoid blocking airflow paths. Plan routing before starting, install thickest cables first",
        "analogy": "Like organizing electrical wiring in a building",
        "fact": "A messy case can increase temps by 3-5°C",
        "mistake": "Zip tie loosely—overtightening damages insulation"
      }
    ],
    "quiz": [
      {
        "q": "What does the 24-pin ATX connector power?",
        "opts": [
          "CPU",
          "GPU",
          "Motherboard",
          "Storage"
        ],
        "a": 2,
        "why": "The 24-pin ATX powers the motherboard."
      },
      {
        "q": "What type of cable connects SATA drives to the motherboard?",
        "opts": [
          "Power cable",
          "SATA data cable",
          "USB cable",
          "Ethernet"
        ],
        "a": 1,
        "why": "SATA data cables connect drives to the motherboard."
      },
      {
        "q": "What are front panel connectors?",
        "opts": [
          "USB ports",
          "Case buttons and LEDs",
          "Power cables",
          "Display cables"
        ],
        "a": 1,
        "why": "Front panel connectors connect case buttons and indicators."
      },
      {
        "q": "What is the purpose of cable management?",
        "opts": [
          "Looks better",
          "Improves airflow and cooling",
          "Speeds up PC",
          "Reduces power use"
        ],
        "a": 1,
        "why": "Good cable management improves airflow and reduces temperatures."
      },
      {
        "q": "How many watts can a fan header typically deliver?",
        "opts": [
          "5W",
          "12W",
          "24W",
          "50W"
        ],
        "a": 1,
        "why": "Most fan headers deliver about 12W (1A at 12V)."
      },
      {
        "q": "What should you avoid when routing SATA cables?",
        "opts": [
          "Sharp bends",
          "Using cable ties",
          "Connecting to motherboard",
          "Labeling"
        ],
        "a": 0,
        "why": "Avoid sharp bends in SATA cables to prevent internal wire damage."
      }
    ]
  },
  {
    "slug": "diagram-11-bios",
    "title": "BIOS & UEFI Setup",
    "desc": "First boot, BIOS/UEFI configuration",
    "nodes": [
      {
        "id": "bios",
        "name": "Legacy BIOS",
        "role": "Legacy firmware interface that initializes hardware and boots the system",
        "how": "BIOS (Basic Input/Output System) is the older firmware stored on a ROM chip that performs POST and loads the bootloader. BIOS is being replaced by UEFI in modern systems",
        "analogy": "Like a starter motor that cranks an engine to life",
        "fact": "The BIOS has been used since 1975",
        "mistake": "BIOS can only address up to 2TB boot drives"
      },
      {
        "id": "uefi",
        "name": "UEFI Firmware",
        "role": "Modern firmware with more features and faster booting than BIOS",
        "how": "UEFI provides a graphical interface, networking, Secure Boot, and compatibility with large drives. UEFI offers faster boot and better security than BIOS",
        "analogy": "Like upgrading from a basic control panel to a touchscreen dashboard",
        "fact": "UEFI supports mouse input and drives larger than 2TB",
        "mistake": "UEFI uses a fundamentally different boot process than BIOS"
      },
      {
        "id": "cmos",
        "name": "CMOS Battery",
        "role": "Powers BIOS/UEFI settings memory when computer is off",
        "how": "A CR2032 coin cell battery on the motherboard keeps BIOS settings and the system clock running when power is off. Replace the CMOS battery every 3-5 years",
        "analogy": "Like a backup battery for a clock",
        "fact": "A dead CMOS battery resets all BIOS settings to defaults",
        "mistake": "Removing the battery resets BIOS to factory defaults"
      },
      {
        "id": "settings",
        "name": "BIOS/UEFI Settings",
        "role": "Configures hardware parameters and system preferences",
        "how": "Settings include boot order, clock speeds, voltages, fan curves, and security options like Secure Boot. Reset BIOS to defaults if the system becomes unstable",
        "analogy": "Like a control panel for your hardware",
        "fact": "You can overclock the CPU through BIOS settings",
        "mistake": "Wrong voltage settings can damage hardware"
      },
      {
        "id": "boot",
        "name": "Boot Order",
        "role": "Determines which device the computer boots from first",
        "how": "The boot order lists storage devices that the firmware checks for a bootable OS, in priority sequence. Set the OS drive as first in boot order after installation",
        "analogy": "Like a checklist of places to look for your keys",
        "fact": "USB drives should be first when installing an OS",
        "mistake": "Wrong boot order can prevent the system from starting"
      },
      {
        "id": "firmware",
        "name": "Firmware Update",
        "role": "Updates motherboard firmware to add features and fix bugs",
        "how": "Flashing the BIOS/UEFI updates the firmware code, enabling new CPU support, security patches, and feature improvements. Only update firmware if you need the specific fix",
        "analogy": "Like updating your phone's operating system",
        "fact": "Some boards support USB flashback without a CPU installed",
        "mistake": "A failed BIOS update can brick the motherboard"
      }
    ],
    "quiz": [
      {
        "q": "What does BIOS stand for?",
        "opts": [
          "Basic Input/Output System",
          "Binary Integrated Operating System",
          "Built-in Operating System",
          "Base Input Output System"
        ],
        "a": 0,
        "why": "BIOS = Basic Input/Output System."
      },
      {
        "q": "What is the main advantage of UEFI over BIOS?",
        "opts": [
          "Older technology",
          "Larger drive support and faster boot",
          "Uses less power",
          "Simpler interface"
        ],
        "a": 1,
        "why": "UEFI supports drives over 2TB and boots faster."
      },
      {
        "q": "What happens when a CMOS battery dies?",
        "opts": [
          "Nothing",
          "BIOS settings reset to defaults",
          "Computer runs faster",
          "More storage space"
        ],
        "a": 1,
        "why": "A dead CMOS battery resets all BIOS settings."
      },
      {
        "q": "What is the boot order used for?",
        "opts": [
          "Setting fan speed",
          "Determining boot device priority",
          "Configuring RAM",
          "Updating firmware"
        ],
        "a": 1,
        "why": "Boot order determines which device the PC boots from first."
      },
      {
        "q": "How do you enter BIOS setup on most PCs?",
        "opts": [
          "Press F2/Del during boot",
          "Click a desktop icon",
          "Press the power button twice",
          "Open a terminal"
        ],
        "a": 0,
        "why": "Press F2 or Del during startup to enter BIOS."
      },
      {
        "q": "What can happen if a firmware update fails?",
        "opts": [
          "Nothing",
          "Bricked motherboard",
          "Faster computer",
          "Better graphics"
        ],
        "a": 1,
        "why": "A failed BIOS update can brick the motherboard."
      }
    ]
  },
  {
    "slug": "diagram-12-os",
    "title": "Installing an OS",
    "desc": "Installing Windows or Linux from bootable media",
    "nodes": [
      {
        "id": "media",
        "name": "Installation Media",
        "role": "Bootable USB drive or DVD with OS installation files",
        "how": "Installation media is a bootable USB (minimum 8GB) created with the Media Creation Tool or similar. Create media on USB for fastest installation",
        "analogy": "Like a seedling containing everything to grow a plant",
        "fact": "Windows USB drives can be created with the official Media Creation Tool",
        "mistake": "Simply copying OS files to USB won't make it bootable"
      },
      {
        "id": "partition",
        "name": "Disk Partitioning",
        "role": "Divides the storage drive into separate logical sections",
        "how": "Partitioning creates separate sections on a drive with different filesystems for OS and data. Create at least one partition for OS and one for data",
        "analogy": "Like dividing a large room into smaller rooms",
        "fact": "GPT supports up to 128 partitions per drive",
        "mistake": "Deleting wrong partition wipes all data"
      },
      {
        "id": "format",
        "name": "Drive Formatting",
        "role": "Prepares a partition with a filesystem structure",
        "how": "Formatting creates a filesystem (NTFS, ext4, APFS) that organizes files, directories, and permissions on the partition. Format the OS partition during installation",
        "analogy": "Like adding a filing system to empty cabinets",
        "fact": "NTFS supports files larger than 4GB, FAT32 does not",
        "mistake": "Quick format doesn't check for bad sectors"
      },
      {
        "id": "install",
        "name": "OS Installation",
        "role": "Copies system files and configures the operating system",
        "how": "The installer copies OS files, detects hardware, configures drivers, and sets up user accounts. Select the correct edition during installation",
        "analogy": "Like moving into a new house and setting everything up",
        "fact": "Windows installation typically takes 15-30 minutes",
        "mistake": "Choosing wrong architecture (32-bit vs 64-bit) limits performance"
      },
      {
        "id": "driver",
        "name": "Driver Installation",
        "role": "Installs hardware-specific drivers for proper function",
        "how": "Drivers enable the OS to communicate with hardware like GPU, network, audio, and chipset devices. Download drivers from official manufacturer websites",
        "analogy": "Like installing translation software for each device",
        "fact": "Windows Update includes many common drivers automatically",
        "mistake": "Installing wrong driver version can cause crashes"
      },
      {
        "id": "activation",
        "name": "OS Activation",
        "role": "Verifies that the OS license is genuine",
        "how": "Activation checks the product key against Microsoft's servers to verify the license is valid and not in use elsewhere. Activate your OS to get full features and updates",
        "analogy": "Like registering a product to prove you bought it",
        "fact": "Windows 10 can run without activation with minor restrictions",
        "mistake": "Using the same key on multiple PCs violates the license"
      }
    ],
    "quiz": [
      {
        "q": "What is the minimum USB size for Windows installation media?",
        "opts": [
          "4GB",
          "8GB",
          "16GB",
          "32GB"
        ],
        "a": 1,
        "why": "8GB is the minimum recommended size for Windows installation USB."
      },
      {
        "q": "What does GPT support up to?",
        "opts": [
          "4 partitions",
          "64 partitions",
          "128 partitions",
          "Unlimited"
        ],
        "a": 2,
        "why": "GPT supports up to 128 partitions per drive."
      },
      {
        "q": "What filesystem does Windows typically use?",
        "opts": [
          "FAT32",
          "NTFS",
          "ext4",
          "APFS"
        ],
        "a": 1,
        "why": "Windows uses NTFS as its primary filesystem."
      },
      {
        "q": "How long does a typical Windows install take?",
        "opts": [
          "5 minutes",
          "15-30 minutes",
          "1-2 hours",
          "10 seconds"
        ],
        "a": 1,
        "why": "Windows installation typically takes 15-30 minutes."
      },
      {
        "q": "Where should you download drivers from?",
        "opts": [
          "Third-party sites",
          "Official manufacturer website",
          "Social media",
          "Email attachments"
        ],
        "a": 1,
        "why": "Download drivers from the official manufacturer website."
      },
      {
        "q": "What happens if Windows is not activated?",
        "opts": [
          "Stops working",
          "Minor restrictions and watermark",
          "Deletes files",
          "Slows down"
        ],
        "a": 1,
        "why": "Unactivated Windows has minor restrictions and a watermark."
      }
    ]
  },
  {
    "slug": "diagram-13-drivers",
    "title": "Drivers & Software",
    "desc": "Installing drivers, essential software",
    "nodes": [
      {
        "id": "app",
        "name": "Applications",
        "role": "Software programs that users interact with",
        "how": "Applications like games, browsers, and design tools run on top of the OS and use hardware through driver layers. App performance depends on good drivers",
        "analogy": "Like the driver of a car who controls the vehicle",
        "fact": "Applications don't talk directly to hardware—they use driver APIs",
        "mistake": "App crashes are often caused by faulty drivers"
      },
      {
        "id": "os",
        "name": "Operating System",
        "role": "Manages hardware resources and runs applications",
        "how": "The OS provides a layer between apps and hardware, managing memory, processes, and device communication. The OS handles resource allocation between apps",
        "analogy": "Like a traffic controller managing all city operations",
        "fact": "Windows, macOS, and Linux are the three major desktop OSes",
        "mistake": "Each OS needs specific driver versions"
      },
      {
        "id": "driver",
        "name": "Device Drivers",
        "role": "Translates between OS and hardware",
        "how": "Drivers convert generic OS commands into device-specific instructions that hardware understands. Always download drivers from the manufacturer's website",
        "analogy": "Like an interpreter translating between two languages",
        "fact": "Signed drivers are verified by the OS for security",
        "mistake": "Wrong driver versions cause crashes or malfunctions"
      },
      {
        "id": "hw",
        "name": "Hardware",
        "role": "Physical components that perform computing tasks",
        "how": "Hardware includes CPU, GPU, motherboard, storage, and peripherals that receive commands through drivers. Hardware can't function without the correct driver",
        "analogy": "Like factory machines that need a foreman to direct them",
        "fact": "Hardware without drivers is just a collection of circuits",
        "mistake": "Some hardware works with generic drivers but at reduced performance"
      },
      {
        "id": "utility",
        "name": "System Utilities",
        "role": "Tools for configuration, monitoring, and maintenance",
        "how": "Utilities include overclocking software, fan control, RGB lighting apps, and system monitoring tools. Install only the utilities you actually need",
        "analogy": "Like a remote control with specialized buttons",
        "fact": "MSI Afterburner is popular for GPU overclocking",
        "mistake": "Manufacturer utilities can bloat the system"
      },
      {
        "id": "update",
        "name": "Software Updates",
        "role": "Keeps drivers, OS, and apps current",
        "how": "Updates provide bug fixes, security patches, performance improvements, and new features for hardware compatibility. Keep all drivers updated for best performance and security",
        "analogy": "Like regular maintenance for a car",
        "fact": "Windows Update includes many driver updates automatically",
        "mistake": "Beta drivers may introduce stability issues"
      }
    ],
    "quiz": [
      {
        "q": "What is the role of a device driver?",
        "opts": [
          "Run applications",
          "Translate OS commands to hardware",
          "Manage files",
          "Connect to the internet"
        ],
        "a": 1,
        "why": "Drivers translate OS commands into device-specific instructions."
      },
      {
        "q": "What happens if no driver is installed for a device?",
        "opts": [
          "Works perfectly",
          "May not work or works poorly",
          "Runs faster",
          "Uses less power"
        ],
        "a": 1,
        "why": "Without drivers, hardware may not function or only works with generic defaults."
      },
      {
        "q": "Where should you download drivers from?",
        "opts": [
          "Social media",
          "Manufacturer website",
          "Third-party sites",
          "Email"
        ],
        "a": 1,
        "why": "Always download drivers from the official manufacturer website."
      },
      {
        "q": "What does 'signed driver' mean?",
        "opts": [
          "Has a signature",
          "Verified by OS for security",
          "User-created",
          "Experimental"
        ],
        "a": 1,
        "why": "Signed drivers are verified by the OS for security."
      },
      {
        "q": "Which OS layer sits between applications and drivers?",
        "opts": [
          "Firmware",
          "Operating System",
          "BIOS",
          "Bootloader"
        ],
        "a": 1,
        "why": "The OS sits between applications and drivers."
      },
      {
        "q": "What can happen with beta drivers?",
        "opts": [
          "Always faster",
          "May introduce stability issues",
          "No changes",
          "Better security"
        ],
        "a": 1,
        "why": "Beta drivers are experimental and may cause instability."
      }
    ]
  },
  {
    "slug": "diagram-14-troubleshooting",
    "title": "Troubleshooting & Maintenance",
    "desc": "Common issues, diagnostics, and regular upkeep",
    "nodes": [
      {
        "id": "postcode",
        "name": "POST Code Display",
        "role": "Shows diagnostic codes during startup for identifying hardware issues",
        "how": "POST code displays—either a 7-segment LED on the motherboard or a speaker emitting beeps—indicate which hardware test failed during boot. POST codes are the fastest way to identify which component is causing a no-boot issue A blank display or repeating beeps usually indicates a hardware problem",
        "analogy": "Like a diagnostic code on your car\\'s dashboard indicating engine trouble",
        "fact": "High-end motherboards have numeric POST code displays for detailed diagnostics",
        "mistake": ""
      },
      {
        "id": "beep",
        "name": "System Beep Codes",
        "role": "Audible diagnostic signals from a small speaker indicating hardware status",
        "how": "A small piezo speaker on the motherboard or case emits patterns of beeps during POST, with different sequences indicating different problems. Beep codes help diagnose issues when no display is available 1 long beep + 2 short beeps usually means a GPU issue (Award BIOS)",
        "analogy": "Like Morse code that conveys messages through sound patterns",
        "fact": "Many cases no longer include speakers, requiring a separate diagnostic speaker for beep codes",
        "mistake": ""
      },
      {
        "id": "multimeter",
        "name": "Multimeter",
        "role": "Measures voltage, current, and resistance for power troubleshooting",
        "how": "A digital multimeter tests PSU voltages (checking +12V, +5V, +3.3V rails with a paperclip trick), continuity of cables, and resistance of circuits. A multimeter can diagnose power delivery issues that other tools can\\'t Use a multimeter to verify PSU rails are within spec (+12V +/- 5%)",
        "analogy": "Like a blood pressure cuff that checks if the cardiovascular system is working",
        "fact": "The paperclip test (jumping green and black pins on the 24-pin connector) turns on a PSU without a motherboard",
        "mistake": ""
      },
      {
        "id": "psu",
        "name": "PSU Tester",
        "role": "Quickly verifies if a power supply is functioning correctly",
        "how": "A PSU tester plugs into the 24-pin connector and checks if all voltage rails are within spec, indicating good or failed PSU status. A PSU tester is simpler and safer than using a multimeter for basic PSU checks A failing PSU can cause random crashes, boot failures, and component damage",
        "analogy": "Like a quick blood test that checks for basic health markers",
        "fact": "PSU testers cost less than $15 and can save hours of troubleshooting",
        "mistake": ""
      },
      {
        "id": "reseat",
        "name": "Component Reseating",
        "role": "Removing and reinstalling components to fix poor connections",
        "how": "Reseating involves removing a component (RAM, GPU, cables) and reinstalling it firmly, fixing issues caused by thermal expansion loosening connections. Many boot issues are caused by partially seated components Before replacing components, try reseating them first—it often solves the problem",
        "analogy": "Like re-plugging a loose lamp cord to make the light work again",
        "fact": "Reseating RAM is the most common fix for no-POST issues",
        "mistake": ""
      },
      {
        "id": "cmos",
        "name": "CMOS Reset",
        "role": "Resets BIOS/UEFI settings to factory defaults to resolve configuration issues",
        "how": "CMOS reset can be done by removing the battery, using a jumper, or pressing a clear CMOS button on the motherboard I/O panel. Incorrect BIOS settings can prevent booting—CMOS reset restores defaults Clear CMOS if the system won\\'t boot after BIOS changes",
        "analogy": "Like a factory reset on a phone that fixes software issues",
        "fact": "Some motherboards have a Clear CMOS button on the rear I/O panel for easy access",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What is the purpose of POST Code Display?",
        "opts": [
          "Resets BIOS/UEFI settings to factory defaults to resolve configuration issues",
          "Shows diagnostic codes during startup for identifying hardware issues",
          "Audible diagnostic signals from a small speaker indicating hardware status",
          "Removing and reinstalling components to fix poor connections"
        ],
        "a": 1,
        "why": ""
      },
      {
        "q": "What is the purpose of System Beep Codes?",
        "opts": [
          "Quickly verifies if a power supply is functioning correctly",
          "Measures voltage, current, and resistance for power troubleshooting",
          "Audible diagnostic signals from a small speaker indicating hardware status",
          "Resets BIOS/UEFI settings to factory defaults to resolve configuration issues"
        ],
        "a": 2,
        "why": ""
      },
      {
        "q": "What is the purpose of Multimeter?",
        "opts": [
          "Measures voltage, current, and resistance for power troubleshooting",
          "Resets BIOS/UEFI settings to factory defaults to resolve configuration issues",
          "Shows diagnostic codes during startup for identifying hardware issues",
          "Audible diagnostic signals from a small speaker indicating hardware status"
        ],
        "a": 0,
        "why": ""
      },
      {
        "q": "What is the purpose of PSU Tester?",
        "opts": [
          "Resets BIOS/UEFI settings to factory defaults to resolve configuration issues",
          "Shows diagnostic codes during startup for identifying hardware issues",
          "Measures voltage, current, and resistance for power troubleshooting",
          "Quickly verifies if a power supply is functioning correctly"
        ],
        "a": 3,
        "why": ""
      },
      {
        "q": "What is the purpose of Component Reseating?",
        "opts": [
          "Removing and reinstalling components to fix poor connections",
          "Audible diagnostic signals from a small speaker indicating hardware status",
          "Measures voltage, current, and resistance for power troubleshooting",
          "Quickly verifies if a power supply is functioning correctly"
        ],
        "a": 0,
        "why": ""
      },
      {
        "q": "What is the purpose of CMOS Reset?",
        "opts": [
          "Measures voltage, current, and resistance for power troubleshooting",
          "Resets BIOS/UEFI settings to factory defaults to resolve configuration issues",
          "Shows diagnostic codes during startup for identifying hardware issues",
          "Audible diagnostic signals from a small speaker indicating hardware status"
        ],
        "a": 1,
        "why": ""
      }
    ]
  }
];
