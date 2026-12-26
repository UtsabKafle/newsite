// Single source of truth for Consica Labs site content. Edit here, then run `node tools/lab/build.mjs`.

export const SITE = {
  name: 'Consica Labs',
  url: 'https://consicalabs.com',
  email: 'info@consicalabs.com',
  whatsapp: '9816087568',
  location: 'Shivasatakshi, Nepal',
  year: 2026,
};


// plate: the drawing that stands for a product (shared/lab/art/plates). tone: plain | blue | red | green | amber | pink
export const PRODUCTS = [
  {
    slug: 'nebians', file: 'nebians.html', name: 'NEBians', plate: 'nebians', tone: 'blue', own: true,
    blurb: 'Free notes, past papers and answers for students in Nepal, with a forum to ask in. On the web and Android.',
    site: 'https://nebians.consica.com.np/', app: 'https://play.google.com/store/apps/details?id=com.neb.ians',
    features: [
      ['Notes and ebooks', 'Every chapter, every subject.'],
      ['Past papers', 'Board papers and model questions.'],
      ['Student forum', 'Ask. Students and teachers answer.'],
      ['Study books', 'Lessons in plain language, with every textbook exercise solved, built on the CDC syllabus.'],
      ['Neby', 'Lost on a page? Ask Neby.'],
      ['Result checker', 'Look up exam results.'],
    ],
    levels: ['School', 'Plus two', 'Diploma', "Bachelor's", "Master's", 'Entrance'],
  },
  {
    slug: 'academy', file: 'academy.html', name: 'Consica Academy', plate: 'academy', tone: 'amber', own: true,
    blurb: 'Coding, robotics and AI for school students, taught through interactive chapters and real projects.',
    features: [],
  },
  {
    slug: 'ai-systems', file: 'ai-systems.html', name: 'AI Systems', plate: 'mind', tone: 'blue',
    blurb: 'AI built around your data and your work, by the team behind our own Nepali models.',
    features: [],
  },
  {
    slug: 'lms', file: 'lms.html', name: 'LMS Platforms', plate: 'books', tone: 'green',
    blurb: 'Courses, tests and progress for a whole institution, under its own name.',
    features: [
      ['Tests', 'Quizzes and exams sit inside the course.'],
      ['Progress', 'Teachers see where each student and class stands.'],
      ['Portals', 'Separate views for students, teachers and parents.'],
    ],
  },
  {
    slug: 'school-systems', file: 'school-systems.html', name: 'School Systems', plate: 'school', tone: 'red',
    blurb: 'Attendance, grades, fees and notices for a school, in one app.',
    features: [
      ['Attendance', 'Daily records for every class.'],
      ['Grades', 'Marks, reports and transcripts.'],
      ['Fees', 'Dues, receipts and reminders.'],
      ['Notices', 'Messages to staff, students and parents.'],
    ],
  },
  {
    slug: 'saas-tools', file: 'saas-tools.html', name: 'SaaS Tools', plate: 'till', tone: 'pink',
    blurb: 'Subscription products, with accounts, billing and usage built in from the start.',
    features: [
      ['Billing', 'Plans, invoices and renewals.'],
      ['Accounts', 'Teams, roles and permissions.'],
      ['APIs', 'For partners and your own apps.'],
      ['Usage', 'See what people use.'],
    ],
  },
  {
    slug: 'enterprise', file: 'enterprise.html', name: 'Enterprise Software', plate: 'lighthouse', tone: 'plain',
    blurb: 'Custom platforms and integrations for larger organizations, with support after launch.',
    features: [
      ['Custom platforms', 'Built around how your organization already works.'],
      ['Integrations', 'Connected to the systems you keep.'],
      ['Support', 'The same team looks after it once it is live.'],
    ],
  },
];

export const SERVICES = [
  ['Web applications', 'Sites, dashboards and platforms that work on every screen.', 'browser', 'blue'],
  ['Mobile apps', 'Android and cross-platform apps.', 'phone', 'green'],
  ['Learning platforms', 'Course and school systems, set up for your institution.', 'books', 'amber'],
  ['AI', 'Speech, text and document models that fit into your product.', 'mind', 'pink'],
];

// The AI Lab, as released on ai.consicalabs.com. A new model is one more entry here; every page follows.
export const AI = 'https://ai.consicalabs.com/';
export const AI_CARD = { name: 'Consica Labs AI', sum: 'Small models that speak, hear, read and write Nepali, and run on your own device.', art: 'telescope', tone: 'pink' };
export const MODELS = [
  { name: 'Sakhiya TTS', kind: 'Text to speech', href: 'models/sakhiya', plate: 'songbird', tone: 'pink',
    sum: 'Speaks Nepali and English aloud. Nine voices, the smallest a 55 KB file.' },
  { name: 'Shrota ASR', kind: 'Speech to text', href: 'models/shrota', plate: 'horn', tone: 'amber',
    sum: 'Turns spoken Nepali into captions as you talk, or from a recording.' },
  { name: 'Glyph OCR', kind: 'Image to text', href: 'models/glyph-ocr', plate: 'lens', tone: 'blue',
    sum: 'Reads Nepali and English from notebooks, scans and tables.' },
  { name: 'Transliteration LM', kind: 'Text to text', href: 'models/transliteration', plate: 'typewriter', tone: 'green',
    sum: 'Turns Romanized Nepali into Devanagari, and offers other spellings.' },
];
// [release, what it does, parameters, file]
export const RELEASES = [
  ['Sakhiya 2', 'Text to speech', '9.7M', '10.5 MB'],
  ['Sakhiya Laya v2', 'Text to speech', '4.5M', '4.8 MB'],
  ['Sakhiya Laya Bilingual', 'Text to speech', '4.5M', '4.8 MB'],
  ['Sakhiya Laya EN', 'Text to speech', '4.5M', '4.8 MB'],
  ['Sakhiya Laya', 'Text to speech', '4.5M', '4.7 MB'],
  ['Sakhiya 2 Lite', 'Text to speech', '991K', '1.1 MB'],
  ['Sakhiya 2 Lite Bilingual', 'Text to speech', '997K', '1.1 MB'],
  ['Sakhiya 2 Nano', 'Text to speech', '178K', '211 KB'],
  ['Sakhiya 2 Femto', 'Text to speech', '36K', '55 KB'],
  ['Shrota Swara 1.1', 'Speech to text', '27.7M', '31.1 MB'],
  ['Shrota Tiny v9', 'Speech to text', '27.7M', '31.1 MB'],
  ['Glyph Core', 'Image to text', '6.1M', '8.93 MB'],
];
export const RESEARCH = [
  ['Who decides how you write Nepali?', 'Transliteration LM', 'research/how-nepali-transliteration-works', 'signpost', 'green'],
  ['What do we mean by a small voice model?', 'Sakhiya TTS', 'research/sakhiya-model-sizes', 'bells', 'pink'],
  ['What did the model actually hear?', 'Shrota ASR', 'research/shrota-tiny-v9-benchmarks', 'headphones', 'amber'],
];

export const STACK = ['TypeScript', 'Python', 'Node.js', 'PostgreSQL', 'TensorFlow', 'OpenAI', 'AWS', 'Docker', 'Tailwind', 'Flutter', 'Dart', 'GraphQL', 'Kubernetes'];

export const TEAM = [
  ['Bikram Adhikari', 'Co-Founder and CEO', 'bikram-close'],
  ['Utsab Kafle', 'Co-Founder and CTO', 'utsab'],
  ['Nikit Hamal', 'COO', 'nikit'],
  ['Sujan Kafle', 'Lead Accountant, Finance', 'sujan'],
];

export const ACADEMY = {
  packs: [
    ['explorer-pack', 'Explorer Pack', 'Class 5 to 7', 'Beginner', '10 Modules', 'From how the internet works to building first programs and robots.', 'backpack', 'amber'],
    ['builder-pack', 'Builder Pack', 'Class 8 to 10', 'Intermediate', '7 Modules', 'Write real code, build hardware, work with AI tools, and ship applications.', 'toolbox', 'blue'],
  ],
  tools: [
    ['Code Quest', 'Game', 'Drag blocks, turn the robot, and solve coding quests with loops, sensors and stars.', 'tools/codequest/index.html', 'Play'],
    ['Visual Programming', 'Code Block', 'Drag blocks together, run them, and see the real HTML, CSS, JavaScript and Python they generate.', 'tools/visual-programming/index.html', 'Start building'],
    ['Code Lab', 'Programming', 'Write and run Python and web code in a browser IDE with live preview and terminal.', 'tools/code-lab/index.html', 'Start coding'],
    ['Robotic Lab', 'Robotic', 'Wire boards, sensors and motors in a simulated circuit lab with live serial output.', 'tools/robotic-lab/index.html', 'Open lab'],
  ],
};

export const PACKS = {
  'explorer-pack': {
    name: 'Explorer Pack', plate: 'backpack', level: 'Beginner', cls: 'Class 5 to 7', count: '10 Modules', other: 'builder-pack',
    lede: 'From understanding how the internet works to building first programs and robots. No prior experience needed.',
    approach: [
      ['Visual Simulations', 'Interactive demos for every module. See how things work, not just read about them.'],
      ['Hands-On Activities', 'A4 paper assignments, website tasks, and physical activities in every module.'],
      ['Creative Assignments', 'Dramas, games, builds and experiments after every module.'],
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
    name: 'Builder Pack', plate: 'toolbox', level: 'Intermediate', cls: 'Class 8 to 10', count: '7 Modules', extra: '10 Projects', other: 'explorer-pack',
    lede: 'Write real code, build hardware, work with AI, and create applications that solve real problems.',
    approach: [
      ['Project-Based Learning', 'Websites, apps, robots and AI agents from day one.'],
      ['AI-First Approach', 'Use and create with Gemini, Claude Code and NotebookLM.'],
      ['Hands-On Hardware', 'Robotics with Nodemcu, smart systems with sensors, remote-controlled builds.'],
    ],
    modules: [
      ['Python Programming', 'Variables, loops, functions, and clean readable code from day one.', 'builder/python-programming.html'],
      ['Web Development', 'HTML, CSS, and JavaScript for pages that work across devices.', 'builder/web-development.html'],
      ['Robotics with Nodemcu', 'IoT, sensors, and wireless control.', 'builder/robotics-with-nodemcu.html'],
      ['Introduction to AI', 'How AI thinks, learns, and makes decisions.', 'builder/introduction-to-ai.html'],
      ['Creating AI Agents', 'Agents that perform real-world tasks autonomously.', 'builder/creating-ai-agents.html'],
      ['Using AI Tools', 'Gemini Gems, NotebookLM, Claude Code: prompt, iterate, get results.', 'builder/using-ai-tools.html'],
      ['Blockchain Technology', 'Decentralized systems, smart contracts, and trustless networks.', 'builder/blockchain-technology.html'],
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

// Navigation. Every href is relative to the site root; layout.mjs prefixes the right number of ../
export const NAV = {
  products: { label: 'Products', all: ['products/index.html', 'All products'] },
  links: [
    { label: 'Academy', href: 'products/academy.html' },
    { label: 'Services', href: 'services.html' },
  ],
  company: [['About', 'about.html'], ['Team', 'about.html#team'], ['AI Lab', 'lab.html'], ['Contact', 'contact.html']],
};

export const TOOLS = [
  ['Code Quest', 'Game', 'Drag blocks, turn the robot, and solve coding quests with loops, sensors and stars.', 'tools/codequest/index.html', 'academy', 'amber'],
  ['Visual Programming', 'Code Block', 'Drag blocks together, run them, and see the real HTML, CSS, JavaScript and Python they generate.', 'tools/visual-programming/index.html', 'browser', 'blue'],
  ['Code Lab', 'Programming', 'Write and run Python and web code in a browser IDE with live preview and terminal.', 'tools/code-lab/index.html', 'snake', 'green'],
  ['Robotic Lab', 'Robotic', 'Wire boards, sensors and motors in a simulated circuit lab with live serial output.', 'tools/robotic-lab/index.html', 'chip', 'amber'],
  ['ESP32 Circuit Simulator', 'Simulator', 'Wire photorealistic components to an ESP32 and watch the circuit run.', 'tools/psim.html', 'breadboard', 'plain'],
  ['ESP32 Simulator Classic', 'Simulator', 'The first version of the circuit simulator, kept for existing lessons.', 'tools/sim.html', 'chip', 'amber'],
  ['Journey of a Webpage', 'Interactive', 'Follow a request from the browser to a server and back.', 'tools/journey-of-a-webpage/index.html', 'globe', 'red'],
];

// Every module's own drawing and ink, in the order of the pack.
export const MODULE_ART = {
  'explorer-pack': [['globe', 'blue'], ['computer', 'plain'], ['board', 'green'], ['chip', 'amber'], ['phone', 'pink'], ['browser', 'blue'], ['arm', 'amber'], ['blocks', 'red'], ['chain', 'plain'], ['toolbox', 'green']],
  'builder-pack': [['snake', 'green'], ['browser', 'blue'], ['breadboard', 'plain'], ['mind', 'pink'], ['academy', 'amber'], ['toolkit', 'red'], ['chain', 'blue']],
};
