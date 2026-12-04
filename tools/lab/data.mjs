// Single source of truth for Consica Labs site content. Edit here, then run `node tools/lab/build.mjs`.

export const SITE = {
  name: 'Consica Labs',
  url: 'https://consicalabs.com',
  email: 'info@consicalabs.com',
  whatsapp: '9816087568',
  location: 'Shivasatakshi, Nepal',
  year: 2026,
};

export const NAV = [
  { id: 'products', label: 'Products' },
  { id: 'services', label: 'Services' },
  { id: 'lab', label: 'Lab' },
  { id: 'team', label: 'Team' },
  { id: 'careers', label: 'Careers' },
];

// tone: mint | saff | coral | sage
export const PRODUCTS = [
  {
    slug: 'academy', file: 'academy.html', name: 'Consica Academy', icon: 'grad', tone: 'mint',
    blurb: 'Premium coding education for the next generation. Mentorship, physical computing, and project-ready skills.',
    title: 'Premium coding education for the next generation',
    lede: 'Structured learning paths, live mentorship, and project-based curricula designed to launch careers in technology.',
    features: [],
  },
  {
    slug: 'ai-systems', file: 'ai-systems.html', name: 'AI Systems', icon: 'spark', tone: 'saff',
    blurb: 'Enterprise AI that augments decision-making. Custom models, ML pipelines, and secure automation.',
    title: 'Enterprise AI that augments human decision-making',
    lede: 'Custom AI pipelines, intelligent automation, and responsible ML systems integrated into your workflows.',
    features: [
      ['Custom models', 'Models fitted to your data and your decisions.', 'spark'],
      ['ML pipelines', 'Training, evaluation and deployment that repeat cleanly.', 'network'],
      ['Secure automation', 'Agents and workflows that respect your access rules.', 'lock'],
    ],
  },
  {
    slug: 'lms', file: 'lms.html', name: 'LMS Platforms', icon: 'layers', tone: 'coral',
    blurb: 'Learning management at institutional scale. Integrated testing, progress analytics, and custom portals.',
    title: 'Learning management at institutional scale',
    lede: 'Integrated testing, progress analytics, and custom portals for institutions that teach at volume.',
    features: [
      ['Integrated testing', 'Quizzes and exams inside the same learning flow.', 'check'],
      ['Progress analytics', 'See where every learner and class stands.', 'chart'],
      ['Custom portals', 'Student, teacher and parent views for your institution.', 'users'],
    ],
  },
  {
    slug: 'school-systems', file: 'school-systems.html', name: 'School Systems', icon: 'school', tone: 'sage',
    blurb: 'Unified school operations. Attendance, grading, fee tracking, and messaging in one central app.',
    title: 'Unified operations for modern institutions',
    lede: 'Attendance, grading, communication, and admin tools in one cohesive school management ecosystem.',
    features: [
      ['Attendance', 'Daily records for every class, in a few taps.', 'check'],
      ['Grading', 'Marks, reports and transcripts without spreadsheets.', 'chart'],
      ['Fee tracking', 'Dues, receipts and reminders in one ledger.', 'coin'],
      ['Messaging', 'Notices that reach staff, students and parents.', 'chat'],
    ],
  },
  {
    slug: 'saas-tools', file: 'saas-tools.html', name: 'SaaS Tools', icon: 'cube', tone: 'mint',
    blurb: 'Subscription software built to scale. Billing, user roles, APIs, and micro-analytics pre-integrated.',
    title: 'Subscription products built to scale',
    lede: 'Multi-tenant architecture, billing, analytics, and delightful UX for B2B and B2C SaaS ventures.',
    features: [
      ['Billing', 'Plans, invoices and renewals that just work.', 'coin'],
      ['User roles', 'Teams, permissions and tenant isolation.', 'key'],
      ['APIs', 'Clean interfaces for partners and your own apps.', 'plug'],
      ['Micro-analytics', 'Usage signals without a data team.', 'chart'],
    ],
  },
  {
    slug: 'enterprise', file: 'enterprise.html', name: 'Enterprise Software', icon: 'building', tone: 'saff',
    blurb: 'Mission-critical systems for complex organizations. High availability, robust security, and long term scale.',
    title: 'Mission-critical systems for large organizations',
    lede: 'Custom platforms, integrations, and long-term engineering partnerships for enterprise transformation.',
    features: [
      ['High availability', 'Architecture that stays up when it matters.', 'bolt'],
      ['Robust security', 'Audits, hardening and secure delivery pipelines.', 'shield'],
      ['Long-term scale', 'Systems that grow with your organization.', 'layers'],
    ],
  },
];

export const SERVICES = [
  ['Web Applications', 'Responsive, performance-tuned applications on modern client-side architectures.', 'globe', 'mint'],
  ['Mobile Apps', 'Native and hybrid apps with premium animation and smooth gestures.', 'phone', 'saff'],
  ['LMS Solutions', 'Learning platforms structured for engagement, reporting, and scale.', 'book', 'coral'],
  ['AI Architectures', 'Pipelines, fine-tuned agentic models, and custom cognitive layers.', 'spark', 'sage'],
  ['Enterprise Suite', 'High-availability systems for complex data streams and reporting.', 'building', 'mint'],
  ['Security Consulting', 'Code audits, vulnerability scanning, hardening, and secure DevOps.', 'shield', 'saff'],
];

export const STACK = ['TypeScript', 'Python', 'Node.js', 'PostgreSQL', 'TensorFlow', 'OpenAI', 'AWS', 'Docker', 'Tailwind', 'Flutter', 'Dart', 'GraphQL', 'Kubernetes'];

export const VALUES = [
  ['Trust', 'Resilient systems that run secure operations and protect privacy by default.', 'shield', 'mint'],
  ['Innovation', 'Advanced paradigms in AI and edge computing, prototyped before products need them.', 'flask', 'saff'],
  ['Intelligence', 'Fine-tuned tools that cut noise so organizations can focus on strategy.', 'chip', 'coral'],
  ['Scale', 'Flexible multi-tenant databases that grow from classrooms to nations.', 'layers', 'sage'],
];

export const TEAM = [
  ['Bikram Adhikari', 'Co-Founder and CEO', 'bikram'],
  ['Utsab Kafle', 'Co-Founder and CTO', 'utsab'],
  ['Nikit Hamal', 'Head of Operations', 'nikit'],
  ['Sujan Kafle', 'Lead Accountant, Finance', 'sujan'],
];

export const LAB = [
  ['Consica Vision ML', 'R&D', 'Edge computer vision that recognizes objects on the device itself, with no data sent back to servers.', 'eye'],
  ['Decentralized LMS Protocols', 'Beta', 'Coursework, curriculum packages and student records distributed across encrypted peer-to-peer static databases.', 'network'],
];

export const QUOTES = [
  ['The software architecture built for our B2C SaaS platform is robust and highly optimized. Our application loads in under 400ms, and subscriptions have scaled without a hitch.', 'Lami Nepal', 'SaaS Partner', 'mint'],
  ['Partnering with Consica Labs let us elevate our training programs. Their infrastructure helped us deliver advanced IT and coding courses to practical-minded learners.', 'Geekbind', 'EdTech Partner', 'saff'],
  ['Their educational systems transformed how we train students and gave us the technical foundation to deliver hands-on machine learning seamlessly.', 'Nepal AI Academy', 'EdTech Partner', 'coral'],
  ['Consica Labs has been instrumental in organizing our counseling workflows. Their platforms give our tutors the tools to guide students across Nepal.', 'Guiders Tech Nepal', 'Tutoring Partner', 'sage'],
  ['They restructured our administrative tech stack. The School Management platform reduced student registration friction by 75% and simplified grading immensely.', 'Principal, Shree Sagarmatha', 'Academic Partner', 'mint'],
];

export const ROLES = [
  ['Frontend Software Engineer', 'Ecosystem Team. Full-time, Shivasatakshi or remote.'],
  ['EdTech Pedagogist and Instructor', 'Academy Team. Part-time, Nepal. Coding and robotics.'],
];

export const ACADEMY = {
  values: [
    ['Curiosity', 'Asking why and how to understand the digital world.'],
    ['Critical Thinking', 'Analyze, decompose, and solve complex problems.'],
    ['Hands-on Learning', 'Learning by doing through project-based curricula.'],
    ['Future-Ready Skills', 'Preparing for the evolving technological landscape.'],
  ],
  builders: [
    ['Problem Solvers', 'Tackle real-world challenges through logical decomposition.', 'target'],
    ['Digital Citizens', 'Navigate the digital world safely, ethically, and responsibly.', 'shield'],
    ['Creators', 'Turn abstract ideas into tangible digital reality.', 'spark'],
  ],
  paths: [
    ['Class 3 to 4', 'Digital Literacy', 'Safe internet use and creative computing with visual tools.'],
    ['Class 5 to 7', 'Programming', 'How computers and the internet work, visual programming, hands-on electronics.'],
    ['Class 8 to 10', 'Robotics and AI', 'Real programming, robotics, AI tools, and full-stack projects.'],
    ['Class 11 to 12', 'Engineering', 'Advanced software engineering, AI/ML fundamentals, and career-ready skills.'],
  ],
  packs: [
    ['explorer-pack', 'Explorer Pack', 'Class 5 to 7', 'Beginner', '10 Modules', 'From how the internet works to building first programs and robots.', 'mint'],
    ['builder-pack', 'Builder Pack', 'Class 8 to 10', 'Intermediate', '7 Modules', 'Write real code, build hardware, work with AI tools, and ship applications.', 'saff'],
  ],
  educators: [
    ['Pedagogy Workshops', 'Teaching programming, robotics and AI effectively in a classroom.'],
    ['Tool Familiarization', 'Hands-on sessions with the hardware and software students use.'],
    ['Curriculum Co-design', 'Adapt our modules to your school\'s rhythm.'],
    ['Ongoing Mentorship', 'A direct line to our engineers when teachers hit a roadblock.'],
  ],
  free: ['Visual Explainer Series', 'Activity Templates', 'Open Code Repositories', 'Community Sessions'],
  tools: [
    ['CodeQuest Kids', 'Game', 'Guide a character through puzzle levels by writing commands.', 'tools/codequest.html', 'Play', 'game', 'mint'],
    ['HTML Playground', 'Playground', 'Write HTML, CSS and JavaScript and see it come alive instantly.', 'tools/html.html', 'Start coding', 'code', 'saff'],
    ['Python Simulator', 'Playground', 'Run Python in the browser. Loops, functions and variables, no installs.', 'tools/python.html', 'Start coding', 'terminal', 'coral'],
    ['WebBuilder Kids', 'Game', 'Build web pages by dragging and dropping elements.', 'tools/webpage.html', 'Start building', 'globe', 'sage'],
  ],
};

export const PACKS = {
  'explorer-pack': {
    name: 'Explorer Pack', level: 'Beginner', cls: 'Class 5 to 7', count: '10 Modules', other: 'builder-pack', tone: 'mint',
    title: 'Foundational discovery for the next generation',
    lede: 'From understanding how the internet works to building first programs and robots. No prior experience needed.',
    approach: [
      ['Visual Simulations', 'Interactive demos for every module. See how things work, not just read about them.', 'eye'],
      ['Hands-On Activities', 'A4 paper assignments, website tasks, and physical activities in every module.', 'flask'],
      ['Creative Assignments', 'Dramas, games, builds and experiments after every module.', 'spark'],
    ],
    modules: [
      ['How Internet Works', 'Packets, DNS, servers, and the invisible infrastructure of the web.', 'lessons/module1/how-computer-works.html'],
      ['How Computers Work', 'Input, process, output: the cycle that powers everything.', 'lessons/module2/how-computers-work.html'],
      ['Computer Assembly', 'Assemble and disassemble a computer. Know every part by name and function.', 'lessons/module3/computer-assembly.html'],
      ['CPU Components', 'ALU, control unit, registers, and how they work together.', 'lessons/module4/cpu-components.html'],
      ['How Apps Work', 'Frontend, backend, databases, and how apps talk to each other.', 'lessons/module5/how-apps-work.html'],
      ['Building Websites', 'HTML, CSS, and making things live on the web.', 'lessons/module6/building-websites.html'],
      ['How Robots Work', 'Sensors, logic, and simple automation.', 'lessons/module7/how-robots-work.html'],
      ['Scratch Programming', 'Block-based coding that is visual, fun, and immediately rewarding.', 'lessons/module8/scratch-programming.html'],
      ['Blockchain Tech', 'Decentralized ledgers, digital trust, and how records are kept.', 'lessons/module9/blockchain-technology.html'],
      ['Mini Projects', 'Creative paper tasks and hands-on builds that bring everything together.', 'lessons/module10/mini-projects.html'],
    ],
    projectsTitle: 'Creative Assignments',
    projects: [
      ['Binary Name Encoding', 'Encode and decode your name into binary.'],
      ['Message Delivery Drama', 'Perform how a message travels through networks, routers, and cables.'],
      ['Password Cracking Demo', 'A physical demonstration of brute-force and dictionary attacks.'],
      ['Custom Encryption System', 'Design your own encryption method.'],
      ['Algorithm Demonstration', 'Role-play the algorithms behind real apps and blockchain.'],
      ['Programming Concepts Explained', 'Explain functions, variables, and loops in your own way.'],
      ['Smart Light System', 'Build a smart light with an LDR sensor and LED.'],
      ['Responsive Webpage Origami', 'Learn responsive design through origami folding.'],
      ['Basic Webpage Design', 'Design and build a first webpage and see it live.'],
      ['Blockchain Transaction Game', 'Track a network\'s transactions as a node and see consensus in action.'],
    ],
  },
  'builder-pack': {
    name: 'Builder Pack', level: 'Intermediate', cls: 'Class 8 to 10', count: '7 Modules', extra: '10 Projects', other: 'explorer-pack', tone: 'saff',
    title: 'Deep application for aspiring engineers',
    lede: 'Write real code, build hardware, work with AI, and create applications that solve real problems.',
    approach: [
      ['Project-Based Learning', 'Websites, apps, robots and AI agents from day one.', 'code'],
      ['AI-First Approach', 'Use and create with Gemini, Claude Code and NotebookLM.', 'spark'],
      ['Hands-On Hardware', 'Robotics with Nodemcu, smart systems with sensors, remote-controlled builds.', 'chip'],
    ],
    modules: [
      ['Python Programming', 'Variables, loops, functions, and clean readable code from day one.'],
      ['Web Development', 'HTML, CSS, and JavaScript for pages that work across devices.'],
      ['Robotics with Nodemcu', 'IoT, sensors, and wireless control.'],
      ['Introduction to AI', 'How AI thinks, learns, and makes decisions.'],
      ['Creating AI Agents', 'Agents that perform real-world tasks autonomously.'],
      ['Using AI Tools', 'Gemini Gems, NotebookLM, Claude Code: prompt, iterate, get results.'],
      ['Blockchain Technology', 'Decentralized systems, smart contracts, and trustless networks.'],
    ],
    projectsTitle: 'Projects',
    projects: [
      ['Blinking LED', 'The classic first circuit with a microcontroller brain.'],
      ['Tinkercad Circuits', 'Design and simulate circuits online before building them.'],
      ['Python Programs', 'Variables, loops, functions in clean, maintainable code.'],
      ['AI Tool Mastery', 'Learn AI as a productive partner.'],
      ['Smart Dustbin', 'An automated dustbin that opens with ultrasonic sensors.'],
      ['Remote Controlled Car', 'Control a car wirelessly with Nodemcu and motors.'],
      ['AI Agents', 'Agents that automate, respond, and think.'],
      ['School Website', 'A full website for your school, with real impact.'],
      ['Number Guessing Game', 'An interactive Python game with logic and input.'],
      ['Record Keeping App', 'A school record system: a real problem, a real application.'],
    ],
  },
};
