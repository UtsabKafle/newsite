export default [
  {
    "slug": "diagram-01-cpu-intro",
    "title": "What Is a CPU?",
    "desc": "Introduction to the Central Processing Unit",
    "nodes": [
      {
        "id": "core",
        "name": "CPU Core 0",
        "role": "Independent processing unit with its own ALU, CU, and L1 cache.",
        "how": "Independent processing unit with its own ALU, CU, and L1 cache. Executes instructions sequentially. Each modern core can execute 4-6 instructions per cycle via superscalar execution. Cores share L3 cache but have private L1/L2.",
        "analogy": "Like a chef with a full kitchen station.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "l1",
        "name": "L1 Cache (I+D)",
        "role": "Split into instruction (L1i) and data (L1d) caches, 32-64KB each per core.",
        "how": "Split into instruction (L1i) and data (L1d) caches, 32-64KB each per core. L1 operates at full CPU speed with 1-3 cycle latency. L1i is read-only; L1d uses write-back policy.",
        "analogy": "Like a chef's immediate prep station.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "l2",
        "name": "L2 Cache",
        "role": "256-512KB per core, unified cache that catches L1 misses.",
        "how": "256-512KB per core, unified cache that catches L1 misses. L2 is 8-16 way set-associative with ~7-12 cycle latency. Acts as victim cache for L1 evictions.",
        "analogy": "Like a countertop pantry beside the kitchen.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "l3",
        "name": "L3 Cache (Shared)",
        "role": "8-32MB shared across all cores to reduce inter-core latency.",
        "how": "8-32MB shared across all cores to reduce inter-core latency. L3 is the last-level cache before DRAM. ~30-50 cycle latency. Uses inclusive or non-inclusive policy.",
        "analogy": "Like a shared warehouse for all kitchen stations.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "imc",
        "name": "Memory Controller",
        "role": "Integrated IMC manages DDR4/DDR5 RAM with dual/quad channel configurations.",
        "how": "Integrated IMC manages DDR4/DDR5 RAM with dual/quad channel configurations. Supports specific DDR speeds and capacities. Each channel has independent 64-bit data path.",
        "analogy": "Like a dispatcher directing supply trucks.",
        "fact": "",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "Which cache level is split into instruction and data sections?",
        "opts": [
          "L1",
          "L2",
          "L3",
          "All of the above"
        ],
        "a": 0,
        "why": "The correct answer is \"L1\"."
      },
      {
        "q": "What does the integrated memory controller manage?",
        "opts": [
          "CPU cooling",
          "RAM communication",
          "Graphics output",
          "Network traffic"
        ],
        "a": 1,
        "why": "The correct answer is \"RAM communication\"."
      },
      {
        "q": "L3 cache is unique because it is:",
        "opts": [
          "Per-core",
          "Shared across cores",
          "Read-only",
          "Volatile"
        ],
        "a": 1,
        "why": "The correct answer is \"Shared across cores\"."
      },
      {
        "q": "What is the typical latency of L1 cache access?",
        "opts": [
          "1-3 cycles",
          "7-12 cycles",
          "30-50 cycles",
          "100+ cycles"
        ],
        "a": 0,
        "why": "The correct answer is \"1-3 cycles\"."
      },
      {
        "q": "A CPU core contains which of the following?",
        "opts": [
          "Only ALU",
          "Only Control Unit",
          "Both ALU and Control Unit",
          "Neither"
        ],
        "a": 2,
        "why": "The correct answer is \"Both ALU and Control Unit\"."
      },
      {
        "q": "What technology allows one physical core to appear as two logical cores?",
        "opts": [
          "Overclocking",
          "Hyper-Threading",
          "Multiplier",
          "Cache"
        ],
        "a": 1,
        "why": "The correct answer is \"Hyper-Threading\"."
      }
    ]
  },
  {
    "slug": "diagram-02-architecture",
    "title": "CPU Architecture",
    "desc": "Overview of CPU internal design",
    "nodes": [
      {
        "id": "cu",
        "name": "Control Unit",
        "role": "Orchestrates instruction fetching, decoding, and execution sequencing via control signals.",
        "how": "Orchestrates instruction fetching, decoding, and execution sequencing via control signals. Can be microprogrammed or hardwired. Generates timing and control signals. Uses instruction registers and program counter.",
        "analogy": "Like a conductor directing an orchestra.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "alu",
        "name": "Arithmetic Logic Unit",
        "role": "Performs arithmetic (add/sub/mul) and logical (AND/OR/XOR) operations on register data.",
        "how": "Performs arithmetic (add/sub/mul) and logical (AND/OR/XOR) operations on register data. Uses carry-lookahead adders. Accepts operands from registers, returns results plus status flags. 32 or 64 bit width.",
        "analogy": "Like a calculator built into the CPU.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "reg",
        "name": "Register File",
        "role": "Fast storage locations (RAX, RBX, RCX, RDX, RSP, RBP, RSI, RDI) for active data.",
        "how": "Fast storage locations (RAX, RBX, RCX, RDX, RSP, RBP, RSI, RDI) for active data. x86-64 has 16 general-purpose registers plus XMM/YMM for SIMD. Register renaming enables out-of-order execution.",
        "analogy": "Like a stack of sticky notes on a desk.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "l1c",
        "name": "L1 Cache",
        "role": "Split L1I and L1D caches, 32KB each, 1-3 cycle latency.",
        "how": "Split L1I and L1D caches, 32KB each, 1-3 cycle latency. Direct-mapped or set-associative (4-8 ways). Full CPU clock speed.",
        "analogy": "Like a pocket notebook for quick reference.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "l2c",
        "name": "L2 Cache",
        "role": "256-512KB unified cache per core, 7-12 cycle latency.",
        "how": "256-512KB unified cache per core, 7-12 cycle latency. 8-16 way set-associative. Write-back policy. Acts as victim cache for L1.",
        "analogy": "Like a desk drawer with frequently used files.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "l3c",
        "name": "L3 Cache",
        "role": "8-32MB shared cache, 30-50 cycle latency.",
        "how": "8-32MB shared cache, 30-50 cycle latency. Inclusive or non-inclusive policy. Coherence protocols maintain data consistency.",
        "analogy": "Like a shared library for all departments.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "mc",
        "name": "Memory Controller",
        "role": "Integrated IMC manages DDR4/DDR5 RAM with dual/quad channel.",
        "how": "Integrated IMC manages DDR4/DDR5 RAM with dual/quad channel. Each channel has 64-bit data path. Manages timing, refresh, voltage.",
        "analogy": "Like a traffic controller for data.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "io",
        "name": "I/O & PCIe",
        "role": "Direct PCIe lanes for GPU/NVMe plus DMI to chipset.",
        "how": "Direct PCIe lanes for GPU/NVMe plus DMI to chipset. Up to 28 direct PCIe lanes. DMI connects to chipset for legacy I/O.",
        "analogy": "Like airport gates connecting to destinations.",
        "fact": "",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "Which component performs arithmetic operations?",
        "opts": [
          "Control Unit",
          "ALU",
          "Register File",
          "Memory Controller"
        ],
        "a": 1,
        "why": "The correct answer is \"ALU\"."
      },
      {
        "q": "How many general-purpose registers does x86-64 have?",
        "opts": [
          "8",
          "16",
          "32",
          "64"
        ],
        "a": 1,
        "why": "The correct answer is \"16\"."
      },
      {
        "q": "Which cache level is shared across all cores?",
        "opts": [
          "L1",
          "L2",
          "L3",
          "All"
        ],
        "a": 2,
        "why": "The correct answer is \"L3\"."
      },
      {
        "q": "What connects the CPU directly to GPU and NVMe?",
        "opts": [
          "DMI bus",
          "PCIe lanes",
          "SATA",
          "USB"
        ],
        "a": 1,
        "why": "The correct answer is \"PCIe lanes\"."
      },
      {
        "q": "The Control Unit is best described as:",
        "opts": [
          "A calculator",
          "A conductor",
          "A library",
          "A highway"
        ],
        "a": 1,
        "why": "The correct answer is \"A conductor\"."
      },
      {
        "q": "What technology enables out-of-order execution in modern CPUs?",
        "opts": [
          "Cache",
          "Register renaming",
          "PCIe",
          "Clock speed"
        ],
        "a": 1,
        "why": "The correct answer is \"Register renaming\"."
      }
    ]
  },
  {
    "slug": "diagram-03-control-unit",
    "title": "The Control Unit",
    "desc": "The conductor of the CPU orchestra",
    "nodes": [
      {
        "id": "fet",
        "name": "1. Instruction Fetch",
        "role": "Retrieves the next instruction from L1 instruction cache using the Program Counter (PC) as",
        "how": "Retrieves the next instruction from L1 instruction cache using the Program Counter (PC) as the address pointer. The fetcher reads memory at PC address. Can fetch multiple instructions per cycle (prefetch). Branch prediction helps guess which instructions to fetch next.",
        "analogy": "Like pulling the next page from a stack of instructions.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "dec",
        "name": "2. Instruction Decode",
        "role": "Translates instruction opcode into micro-operations the execution units can process.",
        "how": "Translates instruction opcode into micro-operations the execution units can process. Identifies opcode (operation) and operands (data locations). x86 instructions decode into 1-4 micro-ops. Modern decoders handle 4-6 instructions per cycle.",
        "analogy": "Like a translator converting a complex sentence into simple action steps.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "seq",
        "name": "3. Execution Sequence",
        "role": "Sends decoded micro-ops to available execution units (ALU, FPU, load/store) in order.",
        "how": "Sends decoded micro-ops to available execution units (ALU, FPU, load/store) in order. Out-of-order execution allows younger instructions to execute before older ones if their operands are ready. The reorder buffer tracks dependencies and commits results in program order.",
        "analogy": "Like a dispatcher assigning tasks to available workers.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "ucode",
        "name": "4. Microcode ROM",
        "role": "Low-level control instructions that handle complex CISC operations by breaking them into s",
        "how": "Low-level control instructions that handle complex CISC operations by breaking them into simpler steps. Microcode is stored in a dedicated ROM on the CPU. Complex x86 instructions (like string operations) are implemented as microcode sequences. Allows bug fixes via microcode updates.",
        "analogy": "Like a recipe book for complex dishes.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "iq",
        "name": "5. Instruction Queue",
        "role": "Buffers fetched instructions to maintain a steady flow to the decoder, smoothing bursts.",
        "how": "Buffers fetched instructions to maintain a steady flow to the decoder, smoothing bursts. The queue holds pre-fetched instructions. It absorbs fetch stalls. Typical depth is 12-20 entries. The decoder pulls from the queue at its own rate.",
        "analogy": "Like a waiting room before entering a theater.",
        "fact": "",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What does the instruction fetcher use to know which instruction to fetch?",
        "opts": [
          "ALU result",
          "Program Counter",
          "Cache size",
          "Clock speed"
        ],
        "a": 1,
        "why": "The correct answer is \"Program Counter\"."
      },
      {
        "q": "Why are x86 instructions more complex to decode than ARM instructions?",
        "opts": [
          "They are longer",
          "They are variable-length (1-15 bytes)",
          "They have more registers",
          "They are encrypted"
        ],
        "a": 1,
        "why": "The correct answer is \"They are variable-length (1-15 bytes)\"."
      },
      {
        "q": "What is microcode?",
        "opts": [
          "Programming language",
          "Low-level CPU control instructions",
          "Type of cache",
          "Memory controller"
        ],
        "a": 1,
        "why": "The correct answer is \"Low-level CPU control instructions\"."
      },
      {
        "q": "The instruction queue helps to:",
        "opts": [
          "Execute instructions",
          "Buffer fetched instructions",
          "Decode instructions",
          "Write results"
        ],
        "a": 1,
        "why": "The correct answer is \"Buffer fetched instructions\"."
      },
      {
        "q": "What enables out-of-order execution?",
        "opts": [
          "Cache",
          "Reorder buffer",
          "Clock speed",
          "Voltage"
        ],
        "a": 1,
        "why": "The correct answer is \"Reorder buffer\"."
      },
      {
        "q": "Branch prediction helps the fetcher to:",
        "opts": [
          "Execute branches",
          "Guess which instructions to fetch",
          "Decode faster",
          "Save power"
        ],
        "a": 1,
        "why": "The correct answer is \"Guess which instructions to fetch\"."
      }
    ]
  },
  {
    "slug": "diagram-04-alu",
    "title": "The ALU",
    "desc": "Arithmetic Logic Unit — the calculator",
    "nodes": [
      {
        "id": "add",
        "name": "Adder",
        "role": "Performs addition using carry-lookahead logic.",
        "how": "Performs addition using carry-lookahead logic. Addition is the foundation of most ALU operations. Full adder takes A, B, carry-in → sum, carry-out. Carry-lookahead computes all carries in parallel. 64-bit adders chain these units. Addition takes 1 cycle.",
        "analogy": "Like a basic adding machine.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "sub",
        "name": "Subtractor",
        "role": "Performs subtraction via two's complement: A - B = A + (~B + 1).",
        "how": "Performs subtraction via two's complement: A - B = A + (~B + 1). Reuses adder hardware. The carry-in is set to 1 for subtraction. Control unit sets subtract mode flag. Overflow detection checks sign mismatch.",
        "analogy": "Like adding a negative number instead of subtracting.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "mul",
        "name": "Multiplier",
        "role": "Performs multiplication via Booth's algorithm and Wallace trees for efficient partial prod",
        "how": "Performs multiplication via Booth's algorithm and Wallace trees for efficient partial product addition. Booth's algorithm processes bit pairs to reduce partial products. Wallace trees add in parallel. Multiply takes 3-5 cycles.",
        "analogy": "Like calculating 5×3 by adding 5 three times, but at hardware speed.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "barrel",
        "name": "Barrel Shifter",
        "role": "Shifts/rotates bits by any amount in one cycle using a logarithmic multiplexer network.",
        "how": "Shifts/rotates bits by any amount in one cycle using a logarithmic multiplexer network. A 64-bit barrel shifter uses 384 multiplexers. Supports logical, arithmetic, and rotate shifts. Also extracts bit fields.",
        "analogy": "Like moving items on a conveyor belt simultaneously.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "cmp",
        "name": "Comparator",
        "role": "Compares values and sets status flags (Zero, Carry, Overflow, Sign) for conditional branch",
        "how": "Compares values and sets status flags (Zero, Carry, Overflow, Sign) for conditional branching. Comparison is done by subtracting operands and discarding result. Flags: ZF (equal), CF (unsigned <), SF (negative), OF (overflow).",
        "analogy": "Like a balance scale.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "flags",
        "name": "Status Flags",
        "role": "Stores condition codes: Zero (Z), Carry (C), Overflow (O), Sign (S).",
        "how": "Stores condition codes: Zero (Z), Carry (C), Overflow (O), Sign (S). Checked by conditional jumps. x86 has 18 status/control flags. Most arithmetic instructions update flags. Flags are preserved across function calls by convention.",
        "analogy": "Like indicator lights on a dashboard.",
        "fact": "",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What is the foundation of most ALU arithmetic operations?",
        "opts": [
          "Multiplication",
          "Addition",
          "Division",
          "Bit shifting"
        ],
        "a": 1,
        "why": "The correct answer is \"Addition\"."
      },
      {
        "q": "How does a subtractor reuse adder hardware?",
        "opts": [
          "By inverting inputs",
          "Using two's complement",
          "With a separate circuit",
          "By dividing"
        ],
        "a": 1,
        "why": "The correct answer is \"Using two's complement\"."
      },
      {
        "q": "What algorithm do modern multipliers use?",
        "opts": [
          "Euclidean",
          "Booth's algorithm",
          "Newton-Raphson",
          "Quick sort"
        ],
        "a": 1,
        "why": "The correct answer is \"Booth's algorithm\"."
      },
      {
        "q": "How many multiplexers does a 64-bit barrel shifter require?",
        "opts": [
          "64",
          "128",
          "384",
          "512"
        ],
        "a": 2,
        "why": "The correct answer is \"384\"."
      },
      {
        "q": "Which flag indicates two values are equal after comparison?",
        "opts": [
          "Carry Flag",
          "Overflow Flag",
          "Zero Flag",
          "Sign Flag"
        ],
        "a": 2,
        "why": "The correct answer is \"Zero Flag\"."
      },
      {
        "q": "How many status and control flags does x86 have?",
        "opts": [
          "8",
          "12",
          "18",
          "32"
        ],
        "a": 2,
        "why": "The correct answer is \"18\"."
      }
    ]
  },
  {
    "slug": "diagram-05-registers",
    "title": "Registers",
    "desc": "The CPU's fastest memory",
    "nodes": [
      {
        "id": "rax",
        "name": "RAX (Accumulator)",
        "role": "Primary accumulator for arithmetic operations and function return values.",
        "how": "Primary accumulator for arithmetic operations and function return values. In x86-64, RAX is 64 bits. Some instructions implicitly use RAX (MUL, DIV, I/O). Often the fastest register to access.",
        "analogy": "Like the display on a calculator showing current result.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "rbx",
        "name": "RBX (Base)",
        "role": "Base register for memory addressing.",
        "how": "Base register for memory addressing. Callee-saved across function calls. RBX is one of the non-volatile registers that must be preserved by called functions. Often used as a pointer to base data structures.",
        "analogy": "Like a reference bookmark.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "rcx",
        "name": "RCX (Counter)",
        "role": "General-purpose counter for loop iterations and shift operations.",
        "how": "General-purpose counter for loop iterations and shift operations. RCX is used as the implicit counter for REP string instructions and loop operations. Also used for shift/rotate count.",
        "analogy": "Like a lap counter in a race.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "rdx",
        "name": "RDX (Data)",
        "role": "Data register for I/O operations and multiply/divide high-order results.",
        "how": "Data register for I/O operations and multiply/divide high-order results. RDX stores the high-order 64 bits of a 128-bit multiply result. Used for I/O port addressing and as an extension of RAX.",
        "analogy": "Like a scratch pad.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "rsp",
        "name": "RSP (Stack Ptr)",
        "role": "Stack pointer pointing to the top of the call stack.",
        "how": "Stack pointer pointing to the top of the call stack. RSP is implicitly modified by PUSH, POP, CALL, and RET instructions. Always points to the last pushed item.",
        "analogy": "Like a stack of plates.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "rbp",
        "name": "RBP (Base Ptr)",
        "role": "Base pointer for stack frame referencing local variables and parameters.",
        "how": "Base pointer for stack frame referencing local variables and parameters. RBP marks the beginning of a stack frame. Used by debuggers for stack trace generation. Optional with modern frame pointer omission.",
        "analogy": "Like a fixed reference point on a map.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "rsi",
        "name": "RSI (Src Index)",
        "role": "Source index for string operations and memory copying.",
        "how": "Source index for string operations and memory copying. RSI is the implicit source address for string instructions like MOVS, LODS, and CMPS. Typically points to source data.",
        "analogy": "Like a reading cursor.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "rdi",
        "name": "RDI (Dest Index)",
        "role": "Destination index for string operations and memory copying.",
        "how": "Destination index for string operations and memory copying. RDI is the implicit destination address for string instructions. Represents where data is being written to.",
        "analogy": "Like a writing cursor.",
        "fact": "",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "Which register is used as the primary accumulator?",
        "opts": [
          "RBX",
          "RCX",
          "RAX",
          "RDX"
        ],
        "a": 2,
        "why": "The correct answer is \"RAX\"."
      },
      {
        "q": "What does RSP point to?",
        "opts": [
          "Heap memory",
          "Code section",
          "Top of stack",
          "Data segment"
        ],
        "a": 2,
        "why": "The correct answer is \"Top of stack\"."
      },
      {
        "q": "Which register is used as a loop counter?",
        "opts": [
          "RAX",
          "RCX",
          "RDX",
          "RBP"
        ],
        "a": 1,
        "why": "The correct answer is \"RCX\"."
      },
      {
        "q": "RSI and RDI are used for:",
        "opts": [
          "Arithmetic",
          "Stack operations",
          "String/memory operations",
          "Interrupts"
        ],
        "a": 2,
        "why": "The correct answer is \"String/memory operations\"."
      },
      {
        "q": "How many bits wide are x86-64 general purpose registers?",
        "opts": [
          "32",
          "64",
          "128",
          "256"
        ],
        "a": 1,
        "why": "The correct answer is \"64\"."
      },
      {
        "q": "Which register marks the start of a stack frame?",
        "opts": [
          "RSP",
          "RBP",
          "RAX",
          "RSI"
        ],
        "a": 1,
        "why": "The correct answer is \"RBP\"."
      }
    ]
  },
  {
    "slug": "diagram-06-cache",
    "title": "CPU Cache",
    "desc": "L1, L2, L3 cache hierarchy",
    "nodes": [
      {
        "id": "l1",
        "name": "L1 Cache",
        "role": "Split into L1i (instructions) and L1d (data) caches.",
        "how": "Split into L1i (instructions) and L1d (data) caches. Operates at full CPU core speed. L1 is direct-mapped or 4-8 way set-associative. Write-through or write-back policy. 1-3 cycle latency. Built from SRAM on the same die.",
        "analogy": "Like a pocket notebook for essential info.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "l2",
        "name": "L2 Cache",
        "role": "Unified per-core cache that catches L1 misses.",
        "how": "Unified per-core cache that catches L1 misses. Larger but slower than L1. 8-16 way set-associative. Write-back policy. Acts as victim cache for L1 evictions. Per-core in modern CPUs.",
        "analogy": "Like a desk drawer with more supplies.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "l3",
        "name": "L3 Cache",
        "role": "Shared across all cores.",
        "how": "Shared across all cores. Reduces inter-core latency and serves L2 misses. Last-level cache before RAM. Inclusive or non-inclusive policy. Coherence protocols keep data consistent.",
        "analogy": "Like a shared library for all departments.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "ram",
        "name": "System RAM",
        "role": "Main memory (DDR4/DDR5).",
        "how": "Main memory (DDR4/DDR5). Much larger but orders of magnitude slower than CPU cache. DRAM is cheaper per GB than SRAM. Requires refresh cycles. Managed by integrated memory controller.",
        "analogy": "Like a warehouse archive.",
        "fact": "",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "Which cache level is split into instruction and data sections?",
        "opts": [
          "L1",
          "L2",
          "L3",
          "RAM"
        ],
        "a": 0,
        "why": "The correct answer is \"L1\"."
      },
      {
        "q": "What is the typical latency of L1 cache?",
        "opts": [
          "1ns",
          "3ns",
          "10ns",
          "50ns"
        ],
        "a": 0,
        "why": "The correct answer is \"1ns\"."
      },
      {
        "q": "L3 cache is unique because it is:",
        "opts": [
          "Per-core",
          "Shared across all cores",
          "Volatile",
          "Read-only"
        ],
        "a": 1,
        "why": "The correct answer is \"Shared across all cores\"."
      },
      {
        "q": "What is the typical size of L2 cache per core?",
        "opts": [
          "32-64KB",
          "256-512KB",
          "8-32MB",
          "8-64GB"
        ],
        "a": 1,
        "why": "The correct answer is \"256-512KB\"."
      },
      {
        "q": "Why is cache necessary?",
        "opts": [
          "To store files",
          "To reduce memory latency",
          "To cool the CPU",
          "To connect peripherals"
        ],
        "a": 1,
        "why": "The correct answer is \"To reduce memory latency\"."
      },
      {
        "q": "What technology is L1/L2/L3 cache built from?",
        "opts": [
          "DRAM",
          "SRAM",
          "Flash",
          "ROM"
        ],
        "a": 1,
        "why": "The correct answer is \"SRAM\"."
      }
    ]
  },
  {
    "slug": "diagram-07-clock",
    "title": "Clock Speed & Cycles",
    "desc": "How the CPU clock drives everything",
    "nodes": [
      {
        "id": "osc",
        "name": "Crystal Oscillator",
        "role": "Quartz crystal vibrates at precise frequency (25-100 MHz) when voltage applied, creating b",
        "how": "Quartz crystal vibrates at precise frequency (25-100 MHz) when voltage applied, creating base clock signal. Accurate to 0.001%. Creates sine wave shaped into digital signal. BCLK is typically 100 MHz. Temperature affects frequency slightly.",
        "analogy": "Like a pendulum setting the rhythm.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "pll",
        "name": "Phase-Locked Loop",
        "role": "Multiplies base clock (100 MHz) by CPU multiplier to produce core frequency (e.g., 100MHz ",
        "how": "Multiplies base clock (100 MHz) by CPU multiplier to produce core frequency (e.g., 100MHz × 50 = 5.0 GHz). PLL compares base clock to divided output until they match. Multiplier changes dynamically for power saving. Each core can have its own PLL.",
        "analogy": "Like a gearbox multiplying RPM.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "div",
        "name": "Clock Divider",
        "role": "Reduces core frequency for different buses: memory bus, PCIe, DMI, and other subsystems.",
        "how": "Reduces core frequency for different buses: memory bus, PCIe, DMI, and other subsystems. Divides core clock by integer ratios. Creates multiple clock domains. Allows power saving by slowing unused domains.",
        "analogy": "Like reducing engine speed for different gears.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "wave",
        "name": "Clock Signal Wave",
        "role": "Square wave oscillating between high and low states.",
        "how": "Square wave oscillating between high and low states. Each cycle synchronizes CPU operations. Duty cycle is typically 50% (half high, half low). Rising edge triggers most operations. Modern CPUs use both edges for DDR.",
        "analogy": "Like a heart beating to keep everything in rhythm.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "ghz",
        "name": "GHz Rating",
        "role": "Billions of cycles per second.",
        "how": "Billions of cycles per second. 5 GHz = 5 billion cycles/second. Each cycle enables one or more instruction steps. 5 GHz CPU completes one cycle in 0.2 nanoseconds. Light travels only 6cm in that time. Frequency scaling hit power walls around 2005.",
        "analogy": "Like engine RPM for a car.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "mult",
        "name": "CPU Multiplier",
        "role": "Ratio between base clock (BCLK) and core frequency.",
        "how": "Ratio between base clock (BCLK) and core frequency. Unlocked multipliers allow overclocking. Modern CPUs have a base clock of 100 MHz. Multiplier of 50 = 5.0 GHz. Turbo Boost increases multiplier dynamically. Overclocking raises multiplier beyond stock.",
        "analogy": "Like a gear ratio.",
        "fact": "",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What generates the base frequency for the CPU clock?",
        "opts": [
          "Battery",
          "Crystal oscillator",
          "Power supply",
          "Fan"
        ],
        "a": 1,
        "why": "The correct answer is \"Crystal oscillator\"."
      },
      {
        "q": "What does PLL stand for?",
        "opts": [
          "Power Level Limit",
          "Phase-Locked Loop",
          "Processor Load Level",
          "Primary Logic Line"
        ],
        "a": 1,
        "why": "The correct answer is \"Phase-Locked Loop\"."
      },
      {
        "q": "Typical base clock (BCLK) frequency on modern platforms is:",
        "opts": [
          "25 MHz",
          "100 MHz",
          "1 GHz",
          "5 GHz"
        ],
        "a": 1,
        "why": "The correct answer is \"100 MHz\"."
      },
      {
        "q": "A CPU running at 5.0 GHz with 100 MHz BCLK has a multiplier of:",
        "opts": [
          "25",
          "50",
          "100",
          "500"
        ],
        "a": 1,
        "why": "The correct answer is \"50\"."
      },
      {
        "q": "Why did CPU frequency scaling slow down around 2005?",
        "opts": [
          "Technology limits",
          "Power/heat walls",
          "Software limits",
          "Market demand"
        ],
        "a": 1,
        "why": "The correct answer is \"Power/heat walls\"."
      },
      {
        "q": "The clock signal duty cycle is typically:",
        "opts": [
          "25%",
          "50%",
          "75%",
          "100%"
        ],
        "a": 1,
        "why": "The correct answer is \"50%\"."
      }
    ]
  },
  {
    "slug": "diagram-08-instruction-cycle",
    "title": "The Instruction Cycle",
    "desc": "Fetch-Decode-Execute cycle explained",
    "nodes": [
      {
        "id": "fetch",
        "name": "FETCH",
        "role": "Retrieves instruction from L1I cache using Program Counter address.",
        "how": "Retrieves instruction from L1I cache using Program Counter address. Multiple instructions can be prefetched. PC provides address. Instructions loaded from L1I (fast) or main memory (slow). Branch prediction guides which instructions to fetch. Fetched instructions go to a queue.",
        "analogy": "Like a chef reading the next step from a recipe.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "decode",
        "name": "DECODE",
        "role": "Translates instruction opcode into micro-ops.",
        "how": "Translates instruction opcode into micro-ops. Determines operation type, reads register operands, generates control signals. Decoder breaks instruction into opcode, operands, and immediate values. Complex x86 instructions become 1-4 micro-ops. Register renaming happens here.",
        "analogy": "Like a translator converting a sentence into action steps.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "exec",
        "name": "EXECUTE",
        "role": "Performs the operation using ALU (arithmetic), FPU (floating point), or load/store unit (m",
        "how": "Performs the operation using ALU (arithmetic), FPU (floating point), or load/store unit (memory access). ALU performs the operation. Results produced in 1 cycle (add) to 5 cycles (mul). Branch instructions resolve here. Out-of-order execution may reorder instructions.",
        "analogy": "Like actually mixing ingredients after reading the recipe.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "mem",
        "name": "MEMORY",
        "role": "Handles data cache access for loads and stores.",
        "how": "Handles data cache access for loads and stores. Cache hit = fast; miss = main memory fetch (~100+ cycles). Load: data read from cache into MDR. Store: data written from registers to store buffer. Cache miss causes pipeline stall. Not all instructions need this stage.",
        "analogy": "Like fetching ingredients from pantry or storing leftovers.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "wb",
        "name": "WRITEBACK",
        "role": "Commits ALU result to destination register.",
        "how": "Commits ALU result to destination register. Makes result available to subsequent instructions. Results written to destination register. Forwarding sends results directly to dependent instructions. The write-back stage retires the instruction.",
        "analogy": "Like writing the answer down.",
        "fact": "",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What is the first stage of the instruction cycle?",
        "opts": [
          "Decode",
          "Fetch",
          "Execute",
          "Writeback"
        ],
        "a": 1,
        "why": "The correct answer is \"Fetch\"."
      },
      {
        "q": "What does the decode stage produce from instructions?",
        "opts": [
          "Machine code",
          "Micro-ops",
          "Binary data",
          "Cache lines"
        ],
        "a": 1,
        "why": "The correct answer is \"Micro-ops\"."
      },
      {
        "q": "Which stage writes the result back to a register?",
        "opts": [
          "Fetch",
          "Decode",
          "Execute",
          "Writeback"
        ],
        "a": 3,
        "why": "The correct answer is \"Writeback\"."
      },
      {
        "q": "What causes a pipeline stall in the memory stage?",
        "opts": [
          "ALU overflow",
          "Cache miss",
          "Decoder error",
          "Branch taken"
        ],
        "a": 1,
        "why": "The correct answer is \"Cache miss\"."
      },
      {
        "q": "Where does instruction prefetching happen?",
        "opts": [
          "Decode stage",
          "Fetch stage",
          "Execute stage",
          "Writeback stage"
        ],
        "a": 1,
        "why": "The correct answer is \"Fetch stage\"."
      },
      {
        "q": "The instruction cycle is also known as:",
        "opts": [
          "ALU cycle",
          "Fetch-decode-execute cycle",
          "Clock cycle",
          "Memory cycle"
        ],
        "a": 1,
        "why": "The correct answer is \"Fetch-decode-execute cycle\"."
      }
    ]
  },
  {
    "slug": "diagram-09-pipelining",
    "title": "Pipelining",
    "desc": "How CPUs process multiple instructions simultaneously",
    "nodes": [
      {
        "id": "if",
        "name": "IF: Instruction Fetch",
        "role": "Fetches instructions from L1I cache using program counter.",
        "how": "Fetches instructions from L1I cache using program counter. Can fetch 4-6 per cycle with branch prediction. Accesses L1 instruction cache. Uses branch prediction for branches. Prefetching brings instructions before needed. Fetched instructions go to pre-decode buffer.",
        "analogy": "Like first station on an assembly line providing base parts.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "id",
        "name": "ID: Instruction Decode",
        "role": "Decodes instructions into micro-ops.",
        "how": "Decodes instructions into micro-ops. x86 CISC instructions split into 1-4 simpler RISC-like micro-ops. Instructions decoded from pre-decode buffer. Register renaming avoids false dependencies. Decoded instructions sent to issue queue.",
        "analogy": "Like translating an order into specific kitchen instructions.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "ex",
        "name": "EX: Execute",
        "role": "Dispatches micro-ops to ALU, FPU, or load/store units.",
        "how": "Dispatches micro-ops to ALU, FPU, or load/store units. Out-of-order execution allowed. Multiple execution units operate in parallel. Results forwarded between stages to avoid hazards. Branch prediction resolves here.",
        "analogy": "Like workers at different stations on an assembly line.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "mem",
        "name": "MEM: Memory Access",
        "role": "Accesses L1D cache for loads/stores.",
        "how": "Accesses L1D cache for loads/stores. Cache hit = 3-5 cycles. Miss = main memory (~100 cycles). Load/store unit manages address calculation. Store buffer holds pending writes. Cache miss stalls the pipeline.",
        "analogy": "Like fetching materials from a warehouse.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "wb",
        "name": "WB: Write Back",
        "role": "Commits results to register file.",
        "how": "Commits results to register file. The instruction retires and architectural state updates. Results written to destination register. Forwarding bypasses results to dependent instructions. Reorder buffer retires instructions in program order.",
        "analogy": "Like completing a task and recording the result.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "haz",
        "name": "⚠ Hazard Detection",
        "role": "Detects data hazards (RAW/WAR/WAW), control hazards (branches), and structural hazards (re",
        "how": "Detects data hazards (RAW/WAR/WAW), control hazards (branches), and structural hazards (resource conflicts). Data hazards solved by forwarding/bypassing. Control hazards solved by branch prediction. Structural hazards from limited resources. Stalls inserted when needed.",
        "analogy": "Like traffic lights preventing collisions.",
        "fact": "",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "How many instructions can modern CPUs fetch per cycle?",
        "opts": [
          "1",
          "2-3",
          "4-6",
          "10+"
        ],
        "a": 2,
        "why": "The correct answer is \"4-6\"."
      },
      {
        "q": "What technique helps avoid data hazards?",
        "opts": [
          "Caching",
          "Forwarding/bypassing",
          "Clock gating",
          "Prefetching"
        ],
        "a": 1,
        "why": "The correct answer is \"Forwarding/bypassing\"."
      },
      {
        "q": "What does a branch misprediction cause?",
        "opts": [
          "Cache miss",
          "Pipeline flush",
          "ALU overflow",
          "Register error"
        ],
        "a": 1,
        "why": "The correct answer is \"Pipeline flush\"."
      },
      {
        "q": "How are x86 CISC instructions handled in modern pipelines?",
        "opts": [
          "Executed directly",
          "Split into micro-ops",
          "Converted to ARM",
          "Skipped"
        ],
        "a": 1,
        "why": "The correct answer is \"Split into micro-ops\"."
      },
      {
        "q": "What stage resolves branch instructions?",
        "opts": [
          "Fetch",
          "Decode",
          "Execute",
          "Writeback"
        ],
        "a": 2,
        "why": "The correct answer is \"Execute\"."
      },
      {
        "q": "What is a structural hazard?",
        "opts": [
          "Data conflict",
          "Resource conflict",
          "Control conflict",
          "Power conflict"
        ],
        "a": 1,
        "why": "The correct answer is \"Resource conflict\"."
      }
    ]
  },
  {
    "slug": "diagram-10-cores-threads",
    "title": "Cores & Threads",
    "desc": "Multi-core processors and simultaneous task execution",
    "nodes": [
      {
        "id": "c0",
        "name": "Core 0",
        "role": "First physical processing core.",
        "how": "First physical processing core. Runs its own instruction stream independently. Each core has its own control unit, ALU, L1/L2 cache. Core 0 is typically the bootstrap processor (BSP) at boot. Can run at different frequencies than other cores.",
        "analogy": "Like having a separate chef in the kitchen.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "c1",
        "name": "Core 1",
        "role": "Second core enabling true parallel execution of separate threads.",
        "how": "Second core enabling true parallel execution of separate threads. Functionally identical to Core 0. Has its own L1/L2. Shares L3 and memory controller. OS scheduler assigns threads to available cores.",
        "analogy": "Like a second checkout lane in a supermarket.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "c2",
        "name": "Core 2",
        "role": "Third core adding more parallel processing capacity for multi-threaded workloads.",
        "how": "Third core adding more parallel processing capacity for multi-threaded workloads. Core parking powers down idle cores to save energy. Modern CPUs can have 16+ cores (desktop) or 64+ (server).",
        "analogy": "Like adding more workers to an assembly line.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "c3",
        "name": "Core 3",
        "role": "Fourth core completing a common quad-core configuration.",
        "how": "Fourth core completing a common quad-core configuration. Quad-core was the enthusiast standard for years. More cores improve performance for well-parallelized workloads. Not all software scales perfectly with core count.",
        "analogy": "Like four checkout lanes open simultaneously.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "smt",
        "name": "SMT (Hyper-Threading)",
        "role": "Simultaneous Multithreading makes each physical core appear as 2 logical cores to the OS.",
        "how": "Simultaneous Multithreading makes each physical core appear as 2 logical cores to the OS. SMT shares execution resources between two threads. Can improve throughput 15-30%. Requires OS support. Not all workloads benefit equally.",
        "analogy": "Like one chef using both hands to cook two dishes.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "sched",
        "name": "Thread Scheduler",
        "role": "OS component that assigns threads to available logical cores, balancing workload.",
        "how": "OS component that assigns threads to available logical cores, balancing workload. Modern schedulers use run queues per core. Consider cache affinity to keep threads on same core. Load balancing migrates threads between cores. SMT-aware scheduling prefers idle logical cores.",
        "analogy": "Like a dispatcher assigning tasks to workers.",
        "fact": "",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What does SMT stand for?",
        "opts": [
          "System Management Tool",
          "Simultaneous Multithreading",
          "Shared Memory Technology",
          "Single Mode Transfer"
        ],
        "a": 1,
        "why": "The correct answer is \"Simultaneous Multithreading\"."
      },
      {
        "q": "How many logical cores does SMT create per physical core?",
        "opts": [
          "1",
          "2",
          "4",
          "8"
        ],
        "a": 1,
        "why": "The correct answer is \"2\"."
      },
      {
        "q": "What is core parking?",
        "opts": [
          "Core overheating",
          "Powering down idle cores",
          "Core locking",
          "Cache clearing"
        ],
        "a": 1,
        "why": "The correct answer is \"Powering down idle cores\"."
      },
      {
        "q": "Which core is typically the bootstrap processor?",
        "opts": [
          "Core 0",
          "Core 1",
          "Core 2",
          "Core 3"
        ],
        "a": 0,
        "why": "The correct answer is \"Core 0\"."
      },
      {
        "q": "Typical SMT performance improvement is:",
        "opts": [
          "5-10%",
          "15-30%",
          "50-80%",
          "100%+"
        ],
        "a": 1,
        "why": "The correct answer is \"15-30%\"."
      },
      {
        "q": "What does the OS thread scheduler consider?",
        "opts": [
          "Cache affinity",
          "Core color",
          "Memory speed",
          "Power supply"
        ],
        "a": 0,
        "why": "The correct answer is \"Cache affinity\"."
      }
    ]
  },
  {
    "slug": "diagram-11-instruction-sets",
    "title": "Instruction Sets",
    "desc": "x86, ARM, RISC-V and how CPUs speak different languages",
    "nodes": [
      {
        "id": "cisc",
        "name": "x86 (CISC)",
        "role": "Complex Instruction Set Computer.",
        "how": "Complex Instruction Set Computer. Variable-length instructions (1-15 bytes). Dominant in desktops, laptops, servers. CISC has complex addressing modes and instructions combining memory access with computation. Modern x86 CPUs internally convert to RISC-like micro-ops. Intel and AMD both use x86-64.",
        "analogy": "Like a Swiss Army knife with many built-in tools.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "risc",
        "name": "ARM (RISC)",
        "role": "Reduced Instruction Set Computer.",
        "how": "Reduced Instruction Set Computer. Fixed 32-bit instructions. Dominant in mobile. Power-efficient design. RISC has load-store architecture (memory only via explicit loads/stores). Large uniform register files. Apple M-series uses ARM. Simpler decoding than x86.",
        "analogy": "Like a set of simple, dedicated tools.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "riscv",
        "name": "RISC-V",
        "role": "Open-source ISA gaining traction.",
        "how": "Open-source ISA gaining traction. Modular design with base integer ISA plus optional extensions. RISC-V is free and open. Base ISA is only 47 instructions. Extensions include M (multiply), F (float), V (vector). Growing ecosystem of cores and tools.",
        "analogy": "Like an open-source toolkit anyone can use and extend.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "simd",
        "name": "SIMD (AVX/NEON)",
        "role": "Single Instruction Multiple Data processes multiple data elements in parallel with one ins",
        "how": "Single Instruction Multiple Data processes multiple data elements in parallel with one instruction. SIMD enables parallel data processing for multimedia, scientific computing. x86 has SSE/AVX/AVX-512. ARM has NEON/SVE. Width has grown from 64-bit to 512-bit.",
        "analogy": "Like a cafeteria tray holding many plates at once.",
        "fact": "",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What variable length range do x86 instructions have?",
        "opts": [
          "1-3 bytes",
          "1-15 bytes",
          "2-8 bytes",
          "4-16 bytes"
        ],
        "a": 1,
        "why": "The correct answer is \"1-15 bytes\"."
      },
      {
        "q": "Which architecture uses a load-store design?",
        "opts": [
          "x86 (CISC)",
          "ARM (RISC)",
          "Both",
          "Neither"
        ],
        "a": 1,
        "why": "The correct answer is \"ARM (RISC)\"."
      },
      {
        "q": "What is unique about RISC-V?",
        "opts": [
          "It is proprietary",
          "It is open-source",
          "It is the fastest",
          "It is the oldest"
        ],
        "a": 1,
        "why": "The correct answer is \"It is open-source\"."
      },
      {
        "q": "SIMD stands for:",
        "opts": [
          "Single Instruction Multiple Data",
          "Simple Integrated Module",
          "Sequential Instruction Mode",
          "Standard Interface"
        ],
        "a": 0,
        "why": "The correct answer is \"Single Instruction Multiple Data\"."
      },
      {
        "q": "Which architecture is dominant in mobile devices?",
        "opts": [
          "x86",
          "ARM",
          "RISC-V",
          "MIPS"
        ],
        "a": 1,
        "why": "The correct answer is \"ARM\"."
      },
      {
        "q": "How many instructions are in the RISC-V base ISA?",
        "opts": [
          "16",
          "32",
          "47",
          "64"
        ],
        "a": 2,
        "why": "The correct answer is \"47\"."
      }
    ]
  },
  {
    "slug": "diagram-12-performance",
    "title": "CPU Performance",
    "desc": "Benchmarks and performance factors that determine CPU speed",
    "nodes": [
      {
        "id": "ipc",
        "name": "IPC",
        "role": "Instructions Per Cycle measures CPU efficiency.",
        "how": "Instructions Per Cycle measures CPU efficiency. Higher IPC means more work per clock cycle. IPC depends on pipeline design, cache, branch prediction. Zen 5 has ~15% higher IPC than Zen 4. SPEC benchmarks measure IPC across workloads.",
        "analogy": "Like passengers per bus trip.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "freq",
        "name": "Frequency",
        "role": "Clock speed in billions of cycles per second.",
        "how": "Clock speed in billions of cycles per second. Directly impacts single-threaded performance. Boost clock varies by workload and cooling. Single-core boost often higher than all-core. Silicon quality determines max frequency. Power scales super-linearly.",
        "analogy": "Like engine RPM.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "cache",
        "name": "Cache Miss",
        "role": "Percentage of cache lookups that miss and must go to slower memory.",
        "how": "Percentage of cache lookups that miss and must go to slower memory. Lower is better. L1 miss rate ~5-10%, L2 ~3%, L3 ~1%. Each miss adds significant latency. Prefetching reduces misses. Working set size and access patterns affect miss rate.",
        "analogy": "Like missing a tool in your pocket and needing to go to the toolbox.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "thermal",
        "name": "Temp",
        "role": "CPU temperature under load.",
        "how": "CPU temperature under load. Higher temperatures reduce boost capability and longevity. Modern CPUs target ~90-100°C max. Thermal throttling reduces frequency above threshold. Better cooling enables higher sustained performance. Paste quality matters.",
        "analogy": "Like engine temperature gauge.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "tflops",
        "name": "TFLOPS",
        "role": "Trillions of floating-point operations per second.",
        "how": "Trillions of floating-point operations per second. Measures raw compute capability. Theoretical peak = cores × freq × FLOPs/cycle. Real-world performance is lower. AI/ML workloads heavily use FP math. GPU TFLOPS far exceed CPU TFLOPS.",
        "analogy": "Like horsepower for a car engine.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "power",
        "name": "Power",
        "role": "Thermal Design Power.",
        "how": "Thermal Design Power. Heat the cooling system must dissipate under typical load. PL1 = sustained, PL2 = boost limit. Power draw spikes under heavy loads. Undervolting reduces power with minimal performance loss. Efficiency improves with smaller nodes.",
        "analogy": "Like a light bulb's wattage.",
        "fact": "",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What does IPC stand for?",
        "opts": [
          "Instructions Per Clock",
          "Inter-Process Communication",
          "Integrated Power Control",
          "Instruction Pointer Cache"
        ],
        "a": 0,
        "why": "The correct answer is \"Instructions Per Clock\"."
      },
      {
        "q": "What happens when CPU temperature exceeds threshold?",
        "opts": [
          "Blue screen",
          "Thermal throttling",
          "Automatic shutdown",
          "Performance boost"
        ],
        "a": 1,
        "why": "The correct answer is \"Thermal throttling\"."
      },
      {
        "q": "Cache miss rate is lower for which level?",
        "opts": [
          "L1",
          "L2",
          "L3",
          "All the same"
        ],
        "a": 0,
        "why": "The correct answer is \"L1\"."
      },
      {
        "q": "What does TDP measure?",
        "opts": [
          "Maximum power draw",
          "Heatsink size",
          "Heat to dissipate",
          "Fan speed"
        ],
        "a": 2,
        "why": "The correct answer is \"Heat to dissipate\"."
      },
      {
        "q": "Which metric measures raw floating-point compute?",
        "opts": [
          "IPC",
          "GHz",
          "TFLOPS",
          "TDP"
        ],
        "a": 2,
        "why": "The correct answer is \"TFLOPS\"."
      },
      {
        "q": "Modern CPUs target what maximum temperature?",
        "opts": [
          "60°C",
          "80°C",
          "90-100°C",
          "120°C"
        ],
        "a": 2,
        "why": "The correct answer is \"90-100°C\"."
      }
    ]
  },
  {
    "slug": "diagram-13-heat-power",
    "title": "Heat, Power & Cooling",
    "desc": "TDP, thermal management, and power efficiency",
    "nodes": [
      {
        "id": "cpu",
        "name": "CPU Die (Hotspot)",
        "role": "The CPU die generates intense heat concentrated in small areas called hotspots (often near",
        "how": "The CPU die generates intense heat concentrated in small areas called hotspots (often near the ALUs). Hotspots can reach 105°C before throttling. Thermal density exceeds nuclear reactors. Modern CPUs have thousands of temperature sensors. Heat is concentrated in ~5% of die area.",
        "analogy": "Like the flame at a gas stove burner.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "tim1",
        "name": "Thermal Paste (TIM)",
        "role": "Thermal Interface Material fills microscopic gaps between CPU and cooler to improve heat c",
        "how": "Thermal Interface Material fills microscopic gaps between CPU and cooler to improve heat conduction. Good TIM reduces temp by 5-10°C. Liquid metal TIM is conductive. Paste dries out over 2-3 years. Application method affects performance.",
        "analogy": "Like butter in a pan to improve contact.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "heat",
        "name": "Heatsink (Copper/Aluminum)",
        "role": "Metal block with fins that absorbs CPU heat and dissipates it to surrounding air via conve",
        "how": "Metal block with fins that absorbs CPU heat and dissipates it to surrounding air via convection. Copper conducts 400 W/mK vs aluminum 240 W/mK. Heat pipes use phase-change for efficient transfer. Surface area and airflow determine cooling capacity.",
        "analogy": "Like a car radiator dissipating engine heat.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "fan",
        "name": "Cooling Fan",
        "role": "Moves air across heatsink fins to carry away heat.",
        "how": "Moves air across heatsink fins to carry away heat. Can be air or liquid cooling. Fans are rated by CFM (cubic feet per minute). PWM fans adjust speed dynamically. Larger fans move more air at lower noise. Liquid cooling uses radiator + pump.",
        "analogy": "Like wind cooling you on a hot day.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "throt",
        "name": "Thermal Throttling",
        "role": "CPU reduces frequency when temperature exceeds safe limits to prevent damage.",
        "how": "CPU reduces frequency when temperature exceeds safe limits to prevent damage. Throttling begins around 90-100°C. Frequency drops until temperature falls. Sustained throttling reduces performance by 20-40%. Better cooling prevents throttling.",
        "analogy": "Like a car governor limiting speed when engine overheats.",
        "fact": "",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What is a CPU hotspot?",
        "opts": [
          "A Wi-Fi zone",
          "Small area of intense heat",
          "Overclocked region",
          "Cooling vent"
        ],
        "a": 1,
        "why": "The correct answer is \"Small area of intense heat\"."
      },
      {
        "q": "What does TIM stand for?",
        "opts": [
          "Thermal Integration Module",
          "Thermal Interface Material",
          "Temperature Indicator Monitor",
          "Time Interval Measurement"
        ],
        "a": 1,
        "why": "The correct answer is \"Thermal Interface Material\"."
      },
      {
        "q": "Which metal conducts heat better?",
        "opts": [
          "Aluminum",
          "Copper",
          "Steel",
          "Plastic"
        ],
        "a": 1,
        "why": "The correct answer is \"Copper\"."
      },
      {
        "q": "What happens during thermal throttling?",
        "opts": [
          "CPU speeds up",
          "CPU slows down",
          "CPU shuts off",
          "Fan stops"
        ],
        "a": 1,
        "why": "The correct answer is \"CPU slows down\"."
      },
      {
        "q": "What is the typical maximum CPU temperature before throttling?",
        "opts": [
          "70°C",
          "80°C",
          "90-100°C",
          "120°C"
        ],
        "a": 2,
        "why": "The correct answer is \"90-100°C\"."
      },
      {
        "q": "What cooling method uses phase-change?",
        "opts": [
          "Fan",
          "Heat pipes",
          "Thermal paste",
          "Heatsink"
        ],
        "a": 1,
        "why": "The correct answer is \"Heat pipes\"."
      }
    ]
  },
  {
    "slug": "diagram-14-future-cpus",
    "title": "Future of CPUs",
    "desc": "Emerging trends and innovations in processor technology",
    "nodes": [
      {
        "id": "chiplets",
        "name": "Chiplet Architecture",
        "role": "CPU built from smaller dies connected via high-speed interconnects like Infinity Fabric.",
        "how": "CPU built from smaller dies connected via high-speed interconnects like Infinity Fabric. Improves yields and allows mixed process nodes. AMD Ryzen uses up to 8 CCDs + I/O die. Each die can use optimal process node. Smaller dies have fewer defects. Inter-die latency is higher than monolithic.",
        "analogy": "Like building a house from prefabricated rooms.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "3d",
        "name": "3D Die Stacking",
        "role": "Stacking dies vertically with TSVs (through-silicon vias) for denser integration of comput",
        "how": "Stacking dies vertically with TSVs (through-silicon vias) for denser integration of compute, cache, and memory. AMD 3D V-Cache stacks 64MB SRAM on CPU die. TSVs connect layers vertically. Hybrid bonding creates dense interconnects. Thermal management is the major challenge.",
        "analogy": "Like building skyscrapers instead of spreading out.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "photon",
        "name": "Photonic Computing",
        "role": "Uses light instead of electricity for data transmission.",
        "how": "Uses light instead of electricity for data transmission. Enables ultra-fast, low-power interconnects. Silicon photonics integrates optical components on-chip. Light has no resistance or capacitance. Photonic interconnects could replace electrical buses. Still in research phase.",
        "analogy": "Like fiber optic cables replacing copper wires.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "quantum",
        "name": "Quantum Computing",
        "role": "Leverages qubits (superposition/entanglement) for computation exponentially faster than cl",
        "how": "Leverages qubits (superposition/entanglement) for computation exponentially faster than classical for specific problems. Qubits exist in superposition of 0 and 1. Quantum entanglement links qubits. Error correction is a major challenge. Requires near-absolute-zero temperatures. Not replacing classical CPUs.",
        "analogy": "Like flipping all pages of a book at once instead of one by one.",
        "fact": "",
        "mistake": ""
      },
      {
        "id": "graphene",
        "name": "Graphene Transistors",
        "role": "Carbon-based transistors that could replace silicon.",
        "how": "Carbon-based transistors that could replace silicon. Higher electron mobility means faster switching at lower power. Graphene has 100x higher electron mobility than silicon. Single-atom thick. No bandgap limits digital applications. Researchers are exploring bilayer graphene. Commercialization is years away.",
        "analogy": "Like replacing a highway with a hyperloop.",
        "fact": "",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What is the main advantage of chiplet architecture?",
        "opts": [
          "Faster performance",
          "Better manufacturing yields",
          "Lower power",
          "Smaller size"
        ],
        "a": 1,
        "why": "The correct answer is \"Better manufacturing yields\"."
      },
      {
        "q": "What technology enables 3D die stacking?",
        "opts": [
          "PCIe",
          "TSVs (Through-Silicon Vias)",
          "USB",
          "SATA"
        ],
        "a": 1,
        "why": "The correct answer is \"TSVs (Through-Silicon Vias)\"."
      },
      {
        "q": "Photonic computing uses what instead of electricity?",
        "opts": [
          "Sound",
          "Light",
          "Magnetism",
          "Heat"
        ],
        "a": 1,
        "why": "The correct answer is \"Light\"."
      },
      {
        "q": "What state do qubits exist in?",
        "opts": [
          "Only 0",
          "Only 1",
          "Superposition",
          "Binary"
        ],
        "a": 2,
        "why": "The correct answer is \"Superposition\"."
      },
      {
        "q": "How much higher is graphene's electron mobility vs silicon?",
        "opts": [
          "2x",
          "10x",
          "100x",
          "1000x"
        ],
        "a": 2,
        "why": "The correct answer is \"100x\"."
      },
      {
        "q": "Which company popularized chiplet architecture?",
        "opts": [
          "Intel",
          "AMD",
          "ARM",
          "NVIDIA"
        ],
        "a": 1,
        "why": "The correct answer is \"AMD\"."
      }
    ]
  }
];
