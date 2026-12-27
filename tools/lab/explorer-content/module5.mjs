export default [
  {
    "slug": "diagram-01-what-is-an-app",
    "title": "What Is an App?",
    "desc": "Defining the software that powers your digital life",
    "nodes": [
      {
        "id": "ui",
        "name": "User Interface",
        "role": "The visual layer users interact with — buttons, screens, and controls",
        "how": "The user interface is what you see and interact with on your screen. It includes layout, colors, buttons, text, and all visual elements. UI frameworks render visual components using platform-specific APIs. Web browsers use HTML/CSS/JS, while mobile apps use SwiftUI or Jetpack Compose. User actions are captured as events and sent to the logic layer. The UI is the bridge between the user and the application's logic. Without it, users couldn't interact with the app's capabilities. The UI is the visible part of an app that users directly interact with. Good UI is intuitive, responsive, and accessible.",
        "analogy": "Like the dashboard of a car — controls and displays you interact with to drive",
        "fact": "The first graphical user interface was developed at Xerox PARC in 1973",
        "mistake": "UI isn't just about looks — it's about usability, accessibility, and clarity. A beautiful app that's hard to use fails its users."
      },
      {
        "id": "logic",
        "name": "Application Logic",
        "role": "The brain of the app — processes user actions, enforces rules, coordinates data",
        "how": "Application logic contains the rules, calculations, and decision-making code that makes the app function. It processes inputs and produces meaningful outputs. Logic is written in programming languages like JavaScript, Python, or Swift. It validates input, enforces business rules, manages state, and coordinates between UI and data layers using design patterns like MVC or clean architecture. Logic is what makes an app smart — it turns user actions into meaningful results and enforces the rules of the application. Application logic is the core intelligence that drives app behavior. Well-organized logic makes apps maintainable and testable.",
        "analogy": "Like the engine of a car that processes fuel into motion",
        "fact": "A typical mobile app contains between 10,000 and 100,000 lines of code",
        "mistake": "Logic isn't just if-statements — it includes validation, business rules, state management, error handling, and async coordination."
      },
      {
        "id": "data",
        "name": "Data Storage",
        "role": "Persists and retrieves information needed by the application",
        "how": "Data storage permanently saves application data — user profiles, settings, content, and transaction records — so it persists across sessions. Data is stored in databases (SQL or NoSQL), file systems, or cloud storage. The logic layer uses database drivers or ORMs to query, insert, update, and delete data through structured queries. Without persistent storage, all app data would be lost when you close it. Storage provides the memory that makes apps useful over time. Data storage provides the persistence that makes applications retain information across sessions and users.",
        "analogy": "Like a filing cabinet that keeps important documents organized and accessible",
        "fact": "Modern apps often use 3-5 different database technologies simultaneously for different needs",
        "mistake": "Storing everything in one database isn't always optimal — different types of data benefit from specialized storage solutions."
      },
      {
        "id": "network",
        "name": "Network Layer",
        "role": "Handles communication between the app and external services over the internet",
        "how": "The network layer manages all data transfer between the application and external servers, APIs, and services across the internet. The network layer uses protocols like HTTP/HTTPS, WebSockets, and TCP/IP. It handles DNS resolution, TLS encryption, connection pooling, retry logic, and data serialization/deserialization. Most modern apps need to communicate with remote servers to fetch data, sync state, and provide up-to-date information. The network layer enables apps to communicate with the outside world — fetching data, syncing, and connecting services.",
        "analogy": "Like a postal service that delivers letters and packages between different locations",
        "fact": "The global internet transfers approximately 3 zettabytes of data per year",
        "mistake": "Network requests are unreliable — always implement retry logic, timeouts, and graceful degradation for offline scenarios."
      },
      {
        "id": "user",
        "name": "User",
        "role": "The human who interacts with the application to accomplish tasks",
        "how": "Users are the reason applications exist. They interact with the UI to perform tasks, access information, and achieve their goals through the app. Users interact through touch, click, keyboard, voice, or gesture inputs. Their actions trigger events that flow through the UI → Logic → Data pipeline. User experience design optimizes this flow to be intuitive and efficient. Every design decision, feature, and line of code should ultimately serve the user's needs and goals. Users are the most important part of any application. Understanding user needs drives good design and development.",
        "analogy": "Like a driver who uses the car's controls to reach their destination",
        "fact": "The average person checks their phone 96 times per day — that's once every 10 minutes",
        "mistake": "Assuming users think like developers — users don't read manuals and expect intuitive, self-explanatory interfaces."
      },
      {
        "id": "api",
        "name": "API Integration",
        "role": "Connects the application to external services and third-party functionality",
        "how": "API integration enables apps to leverage external services — payment processing, maps, social media, AI, and more — without building them from scratch. The application sends HTTP requests to external API endpoints with authentication (API keys, OAuth). The API processes the request and returns data (typically JSON) that the app integrates into its own functionality. APIs let apps use specialized services built by others, dramatically accelerating development and adding powerful capabilities. API integration allows apps to extend their capabilities by leveraging specialized external services.",
        "analogy": "Like plugging a USB drive into a computer — instant connection to additional functionality",
        "fact": "Google alone provides over 200 different APIs for developers to integrate",
        "mistake": "APIs can change, go down, or have rate limits. Always handle API errors gracefully and have fallback plans."
      }
    ],
    "quiz": [
      {
        "q": "What is the primary purpose of the User Interface in an application?",
        "opts": [
          "To store user data securely",
          "To provide the visual layer users interact with",
          "To process business logic",
          "To handle network requests"
        ],
        "a": 1,
        "why": "The correct answer is \"To provide the visual layer users interact with\"."
      },
      {
        "q": "Application logic is best described as:",
        "opts": [
          "The visual design of an app",
          "The database structure",
          "The brain of the app that processes actions and enforces rules",
          "The network connection to servers"
        ],
        "a": 2,
        "why": "The correct answer is \"The brain of the app that processes actions and enforces rules\"."
      },
      {
        "q": "What happens when you close an app that has no data persistence?",
        "opts": [
          "Your data is saved automatically",
          "Your data is lost because there's no permanent storage",
          "Your data is uploaded to the cloud",
          "Your data is emailed to you"
        ],
        "a": 1,
        "why": "The correct answer is \"Your data is lost because there's no permanent storage\"."
      },
      {
        "q": "Why do modern apps use API integration?",
        "opts": [
          "To make the app slower",
          "To replace the database",
          "To leverage external services without building them from scratch",
          "To remove the user interface"
        ],
        "a": 2,
        "why": "The correct answer is \"To leverage external services without building them from scratch\"."
      },
      {
        "q": "Which layer acts as the bridge between the user and the app's capabilities?",
        "opts": [
          "The Database",
          "The Network Layer",
          "The User Interface",
          "The API Gateway"
        ],
        "a": 2,
        "why": "The correct answer is \"The User Interface\"."
      },
      {
        "q": "What is a common mistake developers make about the UI layer?",
        "opts": [
          "Making it too colorful",
          "Thinking UI is just about looks, not usability",
          "Adding too many animations",
          "Using too few colors"
        ],
        "a": 1,
        "why": "The correct answer is \"Thinking UI is just about looks, not usability\"."
      }
    ]
  },
  {
    "slug": "diagram-02-frontend-backend",
    "title": "Frontend vs Backend",
    "desc": "The two sides of every application",
    "nodes": [
      {
        "id": "client",
        "name": "Client/Browser",
        "role": "The user's device that runs frontend code and renders the interface",
        "how": "The client is the device and software that displays the app — a browser or mobile runtime. It handles rendering UI, capturing input, and communicating with servers. Clients run frontend code (HTML/CSS/JS for web, Swift/Kotlin for mobile). They handle rendering via DOM or native APIs, manage local state, cache data, and make HTTP requests to backend servers. The client is where users experience the app — performance and responsiveness here directly impact user satisfaction. The client runs frontend code and provides the user-facing interface for the application.",
        "analogy": "Like a television that displays the broadcast for you to watch",
        "fact": "There are over 4,000 different browser versions in use worldwide",
        "mistake": "A client isn't just a browser — mobile apps, desktop apps, and IoT devices are all clients too."
      },
      {
        "id": "frontend",
        "name": "Frontend Code",
        "role": "The code that runs in the browser to create the UI and handle interactions",
        "how": "Frontend code includes HTML for structure, CSS for styling, and JavaScript for behavior. It creates everything the user sees and interacts with. Frontend code is organized into components that encapsulate markup, style, and logic. Frameworks like React manage the virtual DOM for efficient updates. JavaScript handles events, API calls, and state management. Frontend code creates the direct user experience — it's what users think of when they use an app. Frontend code runs on the client and creates the complete user experience.",
        "analogy": "Like the interior design and controls of a building that occupants directly use",
        "fact": "Frontend development is the fastest-growing area of software engineering",
        "mistake": "Frontend isn't just visual design — it includes complex state management, routing, and API integration."
      },
      {
        "id": "network",
        "name": "Network/Internet",
        "role": "The communication channel that transmits data between client and server",
        "how": "The network is the infrastructure that carries HTTP requests and responses between the client and backend server across the internet. Data is broken into packets, routed through ISPs and network infrastructure using TCP/IP, reassembled at the destination. TLS encryption secures the channel. DNS resolves domain names to IP addresses. Without the network, clients and servers would be isolated — the network connects the frontend to the backend. The network enables communication between client and server, making web applications possible.",
        "analogy": "Like a postal service that delivers letters between different locations",
        "fact": "Internet traffic reaches speeds of over 400 Tbps on major backbone routes",
        "mistake": "Network latency is often underestimated — optimize API calls, use caching, and minimize payload sizes."
      },
      {
        "id": "backend",
        "name": "Backend Server",
        "role": "The server-side code that processes requests, runs business logic, and manages data",
        "how": "The backend server receives requests from the frontend, applies business logic, interacts with databases, and returns responses to the client. Backend servers use languages like Node.js, Python, or Java with frameworks like Express, Django, or Spring. They handle routing, middleware, authentication, and database operations through well-defined APIs. The backend provides the intelligence and data persistence that frontends depend on to function meaningfully. Backend servers process requests, run business logic, and manage data — the powerhouse behind the UI.",
        "analogy": "Like a restaurant kitchen where food is prepared based on orders from the front of house",
        "fact": "A single backend server can handle millions of concurrent connections with proper architecture",
        "mistake": "Backend code must handle errors gracefully — unhandled exceptions can crash the entire server."
      },
      {
        "id": "database",
        "name": "Database",
        "role": "Stores and retrieves structured data persistently for the application",
        "how": "Databases persistently store all application data — user accounts, content, transactions, and settings — across multiple sessions and users. The backend queries databases using SQL or through ORM abstractions. Data is organized in tables (SQL) or documents (NoSQL). Indexes speed up lookups, and transactions ensure data consistency. Databases provide the durable memory that makes applications useful across sessions and for multiple users simultaneously. Databases provide persistent storage that outlives individual application sessions.",
        "analogy": "Like a library that catalogs and stores books for easy retrieval",
        "fact": "The largest databases contain over 100 petabytes of data",
        "mistake": "Database queries should be optimized with indexes — unoptimized queries are a leading cause of app slowdowns."
      },
      {
        "id": "fullstack",
        "name": "Full Stack",
        "role": "The combination of frontend and backend working together as a complete application",
        "how": "Full stack development encompasses both frontend and backend — understanding how all layers from UI to database work together to deliver a complete application. Full stack developers work across the entire tech stack: designing APIs, building UI components, writing server logic, managing databases, and deploying infrastructure. They understand how data flows through every layer. Full stack understanding enables developers to make better architectural decisions and build more cohesive applications. Full stack development means understanding and working across both frontend and backend systems.",
        "analogy": "Like an architect who understands both the visible design and the structural engineering of a building",
        "fact": "Full stack developers are among the most sought-after professionals in tech",
        "mistake": "Being full stack doesn't mean mastering everything — it means understanding enough to make good system-wide decisions."
      }
    ],
    "quiz": [
      {
        "q": "What runs on the client side of a web application?",
        "opts": [
          "Only the database",
          "Only the server code",
          "HTML, CSS, and JavaScript",
          "Only network configuration"
        ],
        "a": 2,
        "why": "The correct answer is \"HTML, CSS, and JavaScript\"."
      },
      {
        "q": "What is the primary role of the backend server?",
        "opts": [
          "Display web pages",
          "Style HTML elements",
          "Process requests, run business logic, and manage data",
          "Handle DNS lookups"
        ],
        "a": 2,
        "why": "The correct answer is \"Process requests, run business logic, and manage data\"."
      },
      {
        "q": "How does the frontend communicate with the backend?",
        "opts": [
          "Through direct database connections",
          "Via the network using HTTP requests",
          "Through file sharing",
          "Using Bluetooth"
        ],
        "a": 1,
        "why": "The correct answer is \"Via the network using HTTP requests\"."
      },
      {
        "q": "What does a full stack developer work with?",
        "opts": [
          "Only frontend technologies",
          "Only backend technologies",
          "Both frontend and backend systems",
          "Only databases"
        ],
        "a": 2,
        "why": "The correct answer is \"Both frontend and backend systems\"."
      },
      {
        "q": "What is a common mistake about frontend development?",
        "opts": [
          "It's easy to learn",
          "It only involves visual design",
          "It doesn't use frameworks",
          "It doesn't require testing"
        ],
        "a": 1,
        "why": "The correct answer is \"It only involves visual design\"."
      },
      {
        "q": "Why is network latency important in frontend/backend architecture?",
        "opts": [
          "It doesn't affect performance",
          "It directly impacts user experience and response times",
          "It only matters for the database",
          "It only matters for mobile apps"
        ],
        "a": 1,
        "why": "The correct answer is \"It directly impacts user experience and response times\"."
      }
    ]
  },
  {
    "slug": "diagram-03-frontend-tech",
    "title": "Frontend Technologies",
    "desc": "HTML, CSS, and JavaScript — the building blocks of the web",
    "nodes": [
      {
        "id": "html",
        "name": "HTML — Structure",
        "role": "Defines the structure and content of web pages using elements and tags",
        "how": "HTML (HyperText Markup Language) provides the structural foundation using elements like headings, paragraphs, images, links, and forms. HTML uses nested elements with opening/closing tags to define content hierarchy. Semantic tags (header, nav, main, article) improve accessibility. The browser parses HTML into the DOM tree for rendering and JavaScript access. HTML gives web content meaning and structure that browsers, search engines, and assistive technologies can understand. HTML is the structural foundation of every web page on the internet.",
        "analogy": "Like the skeleton of a building that defines its rooms and layout",
        "fact": "The first HTML spec had just 18 elements — today there are over 140",
        "mistake": "HTML is not a programming language — it's a markup language that describes content structure."
      },
      {
        "id": "css",
        "name": "CSS — Style",
        "role": "Controls the visual presentation and layout of HTML elements on the page",
        "how": "CSS (Cascading Style Sheets) defines how elements look — colors, fonts, spacing, animations, and responsive layouts for different screen sizes. CSS uses selectors to target elements and apply styles via properties. The cascade determines priority. Flexbox and Grid provide powerful layouts. Media queries enable responsive design. Custom properties (variables) enable theming. CSS transforms raw HTML into visually appealing, usable interfaces that adapt to any device. CSS handles all visual styling and layout, making applications look professional and work responsively.",
        "analogy": "Like the paint, wallpaper, and furniture that make a building's interior beautiful",
        "fact": "CSS can create complex 3D animations and interactive effects without JavaScript",
        "mistake": "CSS is not optional — even basic styling dramatically improves usability and accessibility."
      },
      {
        "id": "js",
        "name": "JavaScript — Behavior",
        "role": "Adds interactivity, dynamic behavior, and programmatic control to web pages",
        "how": "JavaScript is the programming language of the web, enabling dynamic content updates, user interaction handling, API calls, animations, and complex application logic. JavaScript runs in the browser's JS engine (V8, SpiderMonkey). It uses the DOM API to manipulate page content, the Fetch API for network requests, and event listeners for interactivity. Modern JS includes modules, async/await, and closures. JavaScript transforms static pages into dynamic applications that respond to users in real time. JavaScript brings web pages to life with interactivity, data processing, and dynamic content.",
        "analogy": "Like a building's electrical system that powers lights, appliances, and automation",
        "fact": "JavaScript is the most widely used programming language in the world",
        "mistake": "JavaScript runs on the client — never put sensitive logic or secrets in frontend JS code."
      },
      {
        "id": "dom",
        "name": "DOM — Document Object Model",
        "role": "The programming interface that represents the page structure as a tree of objects",
        "how": "The DOM is an API that represents HTML/XML documents as a tree structure of objects. JavaScript uses the DOM to read, modify, and delete page elements dynamically. When the browser parses HTML, it creates the DOM tree. Each element becomes a node. JS can query nodes (getElementById, querySelector), modify attributes/content, add/remove elements, and listen for events. Virtual DOM frameworks optimize updates. The DOM is the bridge between JavaScript code and what users see on the screen. The DOM is the API JavaScript uses to interact with and modify web page content.",
        "analogy": "Like a building's floor plan that shows every room and how they connect",
        "fact": "The DOM specification is maintained by the W3C and has been in development since 1998",
        "mistake": "Direct DOM manipulation is slow — modern frameworks use virtual DOM or reactive updates for performance."
      },
      {
        "id": "browser",
        "name": "Browser Engine",
        "role": "Renders web pages by interpreting HTML, CSS, and JavaScript into visual interfaces",
        "how": "The browser engine (Blink, WebKit, Gecko) parses code, constructs the render tree, calculates layouts, and paints pixels to the screen. The browser pipeline: HTML parsing → DOM construction → CSSOM construction → Render tree → Layout (reflow) → Paint (rasterization) → Compositing. JavaScript can modify the DOM/CSSOM at any point, triggering reflows and repaints. The browser engine is the runtime environment that makes web technologies work together seamlessly. The browser engine is the runtime that renders web pages from HTML, CSS, and JavaScript.",
        "analogy": "Like a movie projector that takes film frames and displays them as moving images on screen",
        "fact": "Chrome's Blink engine contains over 25 million lines of code",
        "mistake": "Different browser engines render slightly differently — always test across browsers."
      },
      {
        "id": "framework",
        "name": "Frontend Frameworks",
        "role": "Provide structured patterns and tools for building complex user interfaces efficiently",
        "how": "Frontend frameworks like React, Vue, and Angular provide component-based architectures, reactive data binding, routing, and state management to build scalable UIs. Frameworks introduce concepts like components (reusable UI pieces), props/state (data management), virtual DOM (efficient updates), and hooks/lifecycle methods. They handle DOM updates, event delegation, and cross-browser compatibility. Frameworks solve common frontend challenges — managing state, updating the DOM efficiently, and organizing code at scale. Frontend frameworks provide structure and tools for building complex, maintainable user interfaces.",
        "analogy": "Like a pre-built workshop with tools and jigs that make construction faster and more consistent",
        "fact": "React was originally developed for Facebook's news feed and open-sourced in 2013",
        "mistake": "You don't need a framework for every project — sometimes vanilla JS or a small library is sufficient."
      }
    ],
    "quiz": [
      {
        "q": "What does HTML provide for web pages?",
        "opts": [
          "Visual styling",
          "Structure and content",
          "Interactivity",
          "Database storage"
        ],
        "a": 1,
        "why": "The correct answer is \"Structure and content\"."
      },
      {
        "q": "What is the primary role of CSS?",
        "opts": [
          "Define page structure",
          "Add interactivity",
          "Control visual presentation and layout",
          "Manage server data"
        ],
        "a": 2,
        "why": "The correct answer is \"Control visual presentation and layout\"."
      },
      {
        "q": "How does JavaScript interact with web pages?",
        "opts": [
          "Through the DOM API",
          "Directly modifying HTML files",
          "By compiling to CSS",
          "Through database queries"
        ],
        "a": 0,
        "why": "The correct answer is \"Through the DOM API\"."
      },
      {
        "q": "What happens when the browser parses HTML?",
        "opts": [
          "It creates a CSS file",
          "It generates the DOM tree",
          "It compiles JavaScript",
          "It connects to a database"
        ],
        "a": 1,
        "why": "The correct answer is \"It generates the DOM tree\"."
      },
      {
        "q": "What is a common misconception about frontend development?",
        "opts": [
          "It requires a server",
          "It only involves visual design",
          "It doesn't use JavaScript",
          "It can't be tested"
        ],
        "a": 1,
        "why": "The correct answer is \"It only involves visual design\"."
      },
      {
        "q": "Why were frontend frameworks like React created?",
        "opts": [
          "To replace HTML",
          "To eliminate CSS",
          "To solve state management and efficient DOM updates",
          "To remove the need for browsers"
        ],
        "a": 2,
        "why": "The correct answer is \"To solve state management and efficient DOM updates\"."
      }
    ]
  },
  {
    "slug": "diagram-04-backend-tech",
    "title": "Backend Technologies",
    "desc": "The engine room behind every app",
    "nodes": [
      {
        "id": "server",
        "name": "Web Server",
        "role": "Listens for incoming HTTP requests and routes them to appropriate handlers",
        "how": "A web server accepts HTTP requests from clients, processes them, and returns responses. It serves as the entry point for all backend communication. Servers like Nginx, Apache, or Node.js http module listen on ports 80/443. They parse requests, handle TLS termination, route to application code, manage load balancing, and return responses. Middleware chains process requests sequentially. The web server is the gatekeeper that receives and directs all client requests to the right backend services. Web servers handle incoming requests, routing, and coordinate the backend response.",
        "analogy": "Like a receptionist who greets visitors and directs them to the right department",
        "fact": "The first web server, CERN httpd, was developed by Tim Berners-Lee in 1990",
        "mistake": "Modern servers don't just serve files — they run application code, middleware, and manage complex routing."
      },
      {
        "id": "nodejs",
        "name": "Node.js",
        "role": "JavaScript runtime for server-side development with event-driven, non-blocking I/O",
        "how": "Node.js allows developers to use JavaScript on the server. Its event-driven architecture handles thousands of concurrent connections efficiently with a single thread. Node uses an event loop and callback queue for async operations. Express.js provides routing, middleware, and request handling. npm offers millions of packages. The V8 engine compiles JS to machine code for high performance. Node.js enables full-stack JavaScript development and excels at real-time applications and microservices. Node.js brings JavaScript to the server with excellent performance for I/O-heavy applications.",
        "analogy": "Like a highly efficient waiter who can take orders from many tables without getting confused",
        "fact": "Node.js was created in 2009 by Ryan Dahl in just 6 months",
        "mistake": "Node.js is single-threaded — CPU-intensive operations block the event loop and require worker threads."
      },
      {
        "id": "python",
        "name": "Python",
        "role": "A versatile backend language popular for web APIs, data processing, and automation",
        "how": "Python is a high-level, readable language widely used for backend development with frameworks like Django, Flask, and FastAPI. Python backends use WSGI/ASGI servers like Gunicorn and Uvicorn. Django provides ORM, admin panel, and auth. Flask offers lightweight flexibility. FastAPI provides async endpoints with automatic OpenAPI docs. Python's simplicity and massive ecosystem make it ideal for rapid backend development and data-heavy applications. Python is one of the most popular backend languages thanks to its readability and rich framework ecosystem.",
        "analogy": "Like a Swiss Army knife — versatile and useful for many different tasks",
        "fact": "Python was named after Monty Python's Flying Circus, not the snake",
        "mistake": "Python isn't slow by default — with async code and proper optimization it handles high traffic well."
      },
      {
        "id": "java",
        "name": "Java",
        "role": "Enterprise-grade backend language known for stability, performance, and scalability",
        "how": "Java is a compiled, object-oriented language widely used in enterprise applications for its performance, type safety, and mature ecosystem. Java backends run on the JVM with frameworks like Spring Boot (microservices) and Jakarta EE. Spring provides DI, AOP, security, and data access. Hibernate handles ORM. Build tools like Maven/Gradle manage dependencies. Java's stability, threading model, and tooling make it ideal for large-scale, high-throughput enterprise systems. Java is a battle-tested enterprise language with unparalleled stability and performance at scale.",
        "analogy": "Like a heavy-duty industrial machine built for continuous, reliable operation",
        "fact": "Java runs on over 3 billion devices worldwide",
        "mistake": "Java requires more boilerplate than modern languages — tools like Lombok and Kotlin help reduce verbosity."
      },
      {
        "id": "database",
        "name": "Database",
        "role": "Persistently stores and retrieves application data for backend services",
        "how": "Databases store all persistent data — user accounts, content, transactions. Backend code queries them to serve client requests and maintain application state. Backend code connects to databases using drivers or ORMs. SQL databases (PostgreSQL, MySQL) use structured queries with transactions. NoSQL databases (MongoDB, Redis) use document/key-value models. Connection pooling manages concurrent access. Databases provide the durable storage that backs every request and persists data across user sessions. Databases are the persistent memory of backend systems, storing and retrieving data on demand.",
        "analogy": "Like a warehouse that stores inventory and tracks every item's location",
        "fact": "PostgreSQL has been in active development for over 35 years",
        "mistake": "Always sanitize database inputs — SQL injection remains one of the most common security vulnerabilities."
      },
      {
        "id": "api",
        "name": "API Gateway",
        "role": "Central entry point that routes requests to the appropriate backend services",
        "how": "An API gateway sits between clients and backend services, handling routing, authentication, rate limiting, load balancing, and request/response transformation. The gateway receives all API calls, authenticates via API keys/JWT, checks rate limits, routes to appropriate microservices, aggregates responses, and handles cross-cutting concerns like logging and caching. API gateways simplify client code by providing a single endpoint and centralize security, monitoring, and traffic management. API gateways centralize routing, security, and traffic management for backend services.",
        "analogy": "Like an airport control tower that directs all incoming and outgoing flights",
        "fact": "Enterprise API gateways can process over 1 million requests per second",
        "mistake": "An API gateway isn't just a reverse proxy — it handles auth, throttling, logging, and transformation."
      }
    ],
    "quiz": [
      {
        "q": "What is the primary role of a web server?",
        "opts": [
          "Display web pages to users",
          "Listen for HTTP requests and route them to handlers",
          "Compile backend code",
          "Manage database schemas"
        ],
        "a": 1,
        "why": "The correct answer is \"Listen for HTTP requests and route them to handlers\"."
      },
      {
        "q": "What makes Node.js particularly good at handling many concurrent connections?",
        "opts": [
          "Multi-threading",
          "Event-driven, non-blocking architecture",
          "Built-in database",
          "C++ compilation"
        ],
        "a": 1,
        "why": "The correct answer is \"Event-driven, non-blocking architecture\"."
      },
      {
        "q": "Which Python framework is known for providing a full-featured backend with built-in ORM and admin panel?",
        "opts": [
          "Flask",
          "FastAPI",
          "Django",
          "Pyramid"
        ],
        "a": 2,
        "why": "The correct answer is \"Django\"."
      },
      {
        "q": "Why is Java commonly used in enterprise backend systems?",
        "opts": [
          "It's the newest language",
          "Its stability, performance, and mature ecosystem",
          "It has no boilerplate",
          "It's only for mobile apps"
        ],
        "a": 1,
        "why": "The correct answer is \"Its stability, performance, and mature ecosystem\"."
      },
      {
        "q": "What does an API gateway handle besides routing?",
        "opts": [
          "HTML rendering",
          "CSS styling",
          "Authentication, rate limiting, and logging",
          "DOM manipulation"
        ],
        "a": 2,
        "why": "The correct answer is \"Authentication, rate limiting, and logging\"."
      },
      {
        "q": "What is a common mistake when working with Node.js?",
        "opts": [
          "Using async/await",
          "Putting CPU-intensive operations on the main thread",
          "Installing npm packages",
          "Using Express.js"
        ],
        "a": 1,
        "why": "The correct answer is \"Putting CPU-intensive operations on the main thread\"."
      }
    ]
  },
  {
    "slug": "diagram-05-databases",
    "title": "Databases",
    "desc": "Where apps store their data permanently",
    "nodes": [
      {
        "id": "app",
        "name": "Application",
        "role": "The software that needs to store, retrieve, and manage data to function",
        "how": "Applications depend on databases to persist user data, state, content, and configuration. Every user action that creates or modifies data flows through a database. Apps connect to databases via drivers or ORMs using connection pools. They construct queries (SQL or API calls), send them to the database, process results, and handle errors. Transactions ensure data consistency across multiple operations. Applications need reliable data storage to provide meaningful functionality across sessions and users. Applications rely on databases as their persistent memory system.",
        "analogy": "Like a store that needs inventory management to track products and sales",
        "fact": "Modern apps often use 3-5 different database technologies simultaneously for different needs",
        "mistake": "Apps should never talk directly to databases in production — always use an API or backend layer."
      },
      {
        "id": "sql",
        "name": "SQL Database",
        "role": "Stores structured data in tables with predefined schemas and relationships",
        "how": "SQL databases use Structured Query Language to define schemas, insert data, and run complex queries across related tables with joins and transactions. Relational databases store data in tables with rows and columns. Primary keys uniquely identify rows; foreign keys establish relationships. ACID transactions ensure atomicity, consistency, isolation, and durability. Indexes speed up queries. SQL provides strong data integrity, relationships, and powerful querying for structured data with clear constraints. SQL databases excel at structured data with clear relationships and integrity requirements.",
        "analogy": "Like a well-organized spreadsheet with multiple sheets that reference each other through IDs",
        "fact": "SQL was created in 1974 and is still the most widely used database query language",
        "mistake": "SQL isn't just for simple lookups — it supports complex joins, subqueries, window functions, and full-text search."
      },
      {
        "id": "nosql",
        "name": "NoSQL Database",
        "role": "Stores unstructured or semi-structured data with flexible schemas for horizontal scaling",
        "how": "NoSQL databases handle data that doesn't fit neatly into tables — documents, graphs, key-value pairs, or wide columns. They scale horizontally across many servers. NoSQL databases use different data models: Document stores (MongoDB) store JSON-like documents; Key-value stores (Redis) use simple key lookups; Column stores (Cassandra) handle wide columns; Graph databases (Neo4j) model relationships. NoSQL databases provide flexibility, horizontal scalability, and performance for specific use cases like real-time analytics and content management. NoSQL databases offer schema flexibility and horizontal scaling for diverse data types.",
        "analogy": "Like a flexible storage unit where you can store items of different shapes and sizes",
        "fact": "The term 'NoSQL' was first used in 1998 for a relational database that didn't use SQL",
        "mistake": "NoSQL doesn't mean 'no relationships' — it means different approaches to handling data relationships."
      },
      {
        "id": "query",
        "name": "Query Engine",
        "role": "The mechanism for requesting, filtering, and manipulating data in a database",
        "how": "The query engine processes requests to retrieve, insert, update, or delete data. It optimizes query execution, uses indexes, and manages concurrent access. The query engine parses the query, optimizes it (choosing indexes, join orders), executes it by reading/writing data pages, and returns results. Query planners estimate costs and select efficient execution strategies. The query engine determines how fast your database operations run — it's the performance heart of the database. The query engine optimizes and executes data operations for maximum performance.",
        "analogy": "Like a librarian who knows exactly where every book is and the fastest way to find it",
        "fact": "Modern query optimizers consider hundreds of possible execution plans before choosing one",
        "mistake": "Poorly written queries are the #1 cause of database performance problems — use EXPLAIN to analyze them."
      },
      {
        "id": "cache",
        "name": "Cache Layer",
        "role": "Temporarily stores frequently accessed data in fast memory to reduce database load",
        "how": "Caching stores copies of frequently accessed data in fast, in-memory storage (like Redis or Memcached) to avoid repeated expensive database queries. The application checks the cache first (cache-aside pattern). If found (cache hit), data returns instantly. If not (cache miss), the app queries the database, stores the result in cache, and sets a TTL (time-to-live) for automatic expiration. Caching dramatically reduces database load and latency for frequently accessed data, improving application performance. Caching improves performance by storing frequent data in fast, in-memory storage.",
        "analogy": "Like keeping frequently used tools on your workbench instead of going to the tool shed each time",
        "fact": "A well-tuned cache can serve responses in under 1 millisecond — 100x faster than a database query",
        "mistake": "Cache invalidation is notoriously difficult — stale data can cause subtle application bugs."
      },
      {
        "id": "backup",
        "name": "Backup & Recovery",
        "role": "Creates and stores copies of database data to protect against data loss",
        "how": "Backups create point-in-time copies of database data that can be restored in case of data corruption, accidental deletion, hardware failure, or disaster. Backup strategies include full backups (complete copy), incremental backups (changes since last backup), and continuous archiving (WAL). Backups are stored redundantly, often in different geographic regions. Recovery point objectives (RPO) and recovery time objectives (RTO) define goals. Backups are the last line of defense against data loss — without them, data can be permanently destroyed. Regular backups protect against data loss from corruption, failure, or disaster.",
        "analogy": "Like an insurance policy that lets you rebuild your house if it burns down",
        "fact": "The 3-2-1 backup rule: 3 copies, 2 different media types, 1 off-site copy",
        "mistake": "A backup is only useful if you've tested restoring it — untested backups are false security."
      }
    ],
    "quiz": [
      {
        "q": "What is the main difference between SQL and NoSQL databases?",
        "opts": [
          "SQL is faster than NoSQL",
          "SQL uses structured schemas with tables, NoSQL offers flexible schemas",
          "NoSQL can't handle relationships",
          "SQL doesn't support indexes"
        ],
        "a": 1,
        "why": "The correct answer is \"SQL uses structured schemas with tables, NoSQL offers flexible schemas\"."
      },
      {
        "q": "What does ACID stand for in database transactions?",
        "opts": [
          "Atomicity, Consistency, Isolation, Durability",
          "Automated, Compiled, Integrated, Distributed",
          "Access, Control, Input, Data",
          "Active, Concurrent, Independent, Durable"
        ],
        "a": 0,
        "why": "The correct answer is \"Atomicity, Consistency, Isolation, Durability\"."
      },
      {
        "q": "What is the primary benefit of caching in a database architecture?",
        "opts": [
          "Permanently stores all data",
          "Reduces database load by serving frequent data from fast memory",
          "Replaces the need for a database",
          "Increases query complexity"
        ],
        "a": 1,
        "why": "The correct answer is \"Reduces database load by serving frequent data from fast memory\"."
      },
      {
        "q": "Why might an application use both SQL and NoSQL databases?",
        "opts": [
          "It's not possible to use both",
          "Different data types benefit from different storage approaches",
          "SQL is better for all use cases",
          "NoSQL can't store any structured data"
        ],
        "a": 1,
        "why": "The correct answer is \"Different data types benefit from different storage approaches\"."
      },
      {
        "q": "What is the 3-2-1 backup rule?",
        "opts": [
          "3 databases, 2 servers, 1 network",
          "3 copies, 2 media types, 1 off-site copy",
          "3 backups per day, 2 weeks retention, 1 location",
          "3 users, 2 admins, 1 backup"
        ],
        "a": 1,
        "why": "The correct answer is \"3 copies, 2 media types, 1 off-site copy\"."
      },
      {
        "q": "What does a query optimizer do?",
        "opts": [
          "Writes SQL queries automatically",
          "Selects the most efficient execution plan",
          "Creates database schemas",
          "Manages user permissions"
        ],
        "a": 1,
        "why": "The correct answer is \"Selects the most efficient execution plan\"."
      }
    ]
  },
  {
    "slug": "diagram-06-client-server",
    "title": "Client-Server Communication",
    "desc": "How the frontend and backend talk over the internet",
    "nodes": [
      {
        "id": "user",
        "name": "User Action",
        "role": "The initial trigger — a person clicks, taps, or types to start a request",
        "how": "Everything starts with a user action — clicking a link, submitting a form, or typing a URL. This initiates the entire request-response cycle of web communication. User actions generate browser events (click, submit, keypress). JavaScript event listeners capture these events, can prevent default behavior, validate input, and initiate HTTP requests. Each action triggers a cascade of network activity. User actions are what drive all interactions with web applications — without them, nothing happens. User actions are the spark that ignites the entire request-response cycle.",
        "analogy": "Like pressing the start button on a coffee maker that begins the brewing process",
        "fact": "The average user performs over 200 distinct actions per day across their apps",
        "mistake": "Not every request comes from a user — APIs, scheduled jobs, and automated processes also generate requests."
      },
      {
        "id": "browser",
        "name": "Browser",
        "role": "Sends HTTP requests to the server and renders the response for the user",
        "how": "The browser constructs and sends HTTP requests, manages the network connection, receives responses, and renders the content for the user to see and interact with. The browser's networking stack handles URL parsing, DNS resolution, TCP/TLS handshakes, HTTP request construction, and response parsing. It enforces CORS, manages cookies and cache, and handles redirects and errors. The browser is the critical intermediary between the user and the web server — it makes the web work. The browser manages the entire lifecycle of a web request from user action to visual display.",
        "analogy": "Like a telephone that connects your voice to the person you're calling",
        "fact": "Chrome processes over 100,000 lines of code just to handle network requests",
        "mistake": "The browser isn't just fetching pages — it manages cookies, cache, security policies, and extensions."
      },
      {
        "id": "dns",
        "name": "DNS Lookup",
        "role": "Resolves domain names to IP addresses so the browser can find the server",
        "how": "DNS (Domain Name System) translates human-readable domain names like google.com into machine-readable IP addresses that computers use to locate servers. The browser checks its cache first, then queries recursive DNS resolvers (often your ISP). The resolver queries root servers, TLD servers, and authoritative nameservers. The IP address is returned and cached for future requests. DNS makes the internet usable by letting us remember names instead of numeric IP addresses. DNS translates domain names to IP addresses, making websites accessible by memorable names.",
        "analogy": "Like a phone book that translates a person's name into their phone number",
        "fact": "DNS was invented in 1983 when there were only a few hundred computers on the internet",
        "mistake": "DNS changes can take hours to propagate globally due to TTL caching — plan ahead for migrations."
      },
      {
        "id": "internet",
        "name": "Internet Backbone",
        "role": "The global network infrastructure that carries data between clients and servers",
        "how": "The internet is a worldwide network of interconnected routers, fiber-optic cables, and servers that carries data packets between any connected devices. Data is broken into packets, each with source/destination IP addresses. Routers forward packets across the most efficient paths using BGP. Packets may take different routes and are reassembled at the destination. TCP ensures reliable delivery. The internet backbone is the physical infrastructure that makes global communication possible. The internet backbone provides the physical and logical infrastructure for global data transfer.",
        "analogy": "Like a global highway system that connects cities and countries for transportation",
        "fact": "Over 95% of global internet traffic travels through undersea fiber-optic cables",
        "mistake": "The internet is not a single network — it's a network of networks operating cooperatively."
      },
      {
        "id": "server",
        "name": "Web Server",
        "role": "Processes incoming HTTP requests and generates responses with the requested content",
        "how": "The web server receives the HTTP request, processes it by running application code, queries databases if needed, and generates an HTTP response to send back. The server parses the HTTP method, path, headers, and body. It routes to appropriate handler code, which may query databases, call APIs, or render templates. The response includes status code, headers, and body (HTML, JSON, etc.). Web servers are the destination of every request — they hold and serve the content users want. Web servers process requests by running application code and returning appropriate responses.",
        "analogy": "Like a restaurant kitchen that receives orders and prepares the requested dishes",
        "fact": "A well-configured web server can handle over 100,000 requests per second",
        "mistake": "Servers need proper error handling — always return appropriate HTTP status codes and error messages."
      },
      {
        "id": "response",
        "name": "Response Flow",
        "role": "The data sent back from the server through the network to the browser",
        "how": "The response travels back through the internet, possibly through the same or different routers, to the browser which processes and renders it. The response packet follows the same TCP connection established during the request. The browser receives it, checks the status code, parses headers, and processes the body — rendering HTML, parsing JSON, or handling files. The response completes the request-response cycle and delivers the value to the user. The response is the delivery of requested content that completes the client-server interaction.",
        "analogy": "Like receiving your ordered package delivered to your door",
        "fact": "A single web page often requires 50-100 separate HTTP requests to fully load",
        "mistake": "Large responses slow down page loads — always optimize images, minify code, and use compression."
      }
    ],
    "quiz": [
      {
        "q": "What happens first when a user types a URL in the browser?",
        "opts": [
          "The server processes the request",
          "The browser checks its cache and performs DNS lookup",
          "The response is rendered on screen",
          "The database is queried"
        ],
        "a": 1,
        "why": "The correct answer is \"The browser checks its cache and performs DNS lookup\"."
      },
      {
        "q": "What does DNS do?",
        "opts": [
          "Encrypts internet traffic",
          "Translates domain names to IP addresses",
          "Renders web pages",
          "Stores website files"
        ],
        "a": 1,
        "why": "The correct answer is \"Translates domain names to IP addresses\"."
      },
      {
        "q": "How does data travel across the internet?",
        "opts": [
          "As a single large file",
          "Broken into packets routed through multiple paths",
          "Through direct satellite connection",
          "As radio waves"
        ],
        "a": 1,
        "why": "The correct answer is \"Broken into packets routed through multiple paths\"."
      },
      {
        "q": "What is the web server's primary role?",
        "opts": [
          "Display web pages",
          "Process incoming HTTP requests and generate responses",
          "Manage DNS records",
          "Encrypt data"
        ],
        "a": 1,
        "why": "The correct answer is \"Process incoming HTTP requests and generate responses\"."
      },
      {
        "q": "How does the response travel back to the browser?",
        "opts": [
          "Through a completely different network",
          "Through the same TCP connection established during the request",
          "Through a separate DNS query",
          "Via email protocol"
        ],
        "a": 1,
        "why": "The correct answer is \"Through the same TCP connection established during the request\"."
      },
      {
        "q": "How many separate HTTP requests might a single web page require?",
        "opts": [
          "1-2",
          "Always exactly 1",
          "50-100 or more",
          "None — web pages don't use HTTP"
        ],
        "a": 2,
        "why": "The correct answer is \"50-100 or more\"."
      }
    ]
  },
  {
    "slug": "diagram-07-apis",
    "title": "APIs — How Apps Talk",
    "desc": "How apps communicate with each other",
    "nodes": [
      {
        "id": "app",
        "name": "Your App",
        "role": "The application that needs data or functionality from external services",
        "how": "Your app sends requests to APIs to retrieve data, trigger actions, or integrate with external services without knowing their internal implementation. Your app makes HTTP requests to API endpoints with authentication (API keys, OAuth tokens). Requests include method, headers, and body. The app handles responses (typically JSON) and processes data for the user. Error handling and rate limiting are critical. APIs let your app leverage existing services instead of building everything from scratch — accelerating development enormously. Your app consumes APIs to access features and data built by others.",
        "analogy": "Like ordering food from a restaurant menu — you get what you want without entering the kitchen",
        "fact": "Google alone provides over 200 different APIs for developers",
        "mistake": "Your app doesn't need to know how an API works internally — it only needs to follow the API contract."
      },
      {
        "id": "gateway",
        "name": "API Gateway",
        "role": "The central entry point that routes requests to the appropriate backend services",
        "how": "The API gateway sits between apps and services, handling routing, authentication, rate limiting, and request transformation as a single entry point. The gateway receives all API calls, validates API keys/JWTs, enforces rate limits, routes to appropriate microservices, aggregates responses, handles cross-cutting concerns (logging, caching, CORS), and transforms requests/responses. A gateway simplifies client code by providing a single endpoint and centralizes security, monitoring, and traffic management. API gateways manage, secure, and route all API traffic from a single entry point.",
        "analogy": "Like a hotel front desk that directs guests to their rooms, restaurants, or services",
        "fact": "Enterprise API gateways can process over 1 million requests per second",
        "mistake": "An API gateway is not just a reverse proxy — it handles auth, throttling, logging, and transformation."
      },
      {
        "id": "auth",
        "name": "Auth Service",
        "role": "Validates identities and authorizes access to protected API resources",
        "how": "The auth service verifies that requests come from authenticated users and have permission to access the requested resources. The auth service validates API keys, JWT tokens, or OAuth 2.0 tokens. It checks token signatures, expiration, and scopes. It may call external identity providers (Auth0, Okta) or validate against a local user database. Auth services protect API resources from unauthorized access and ensure users can only access permitted data. Auth services validate identity and enforce access control for API resources.",
        "analogy": "Like a security guard checking IDs before allowing entry to a building",
        "fact": "OAuth 2.0 is used by over 80% of major web APIs for authorization",
        "mistake": "Never validate auth tokens on the client — always enforce authentication server-side."
      },
      {
        "id": "data",
        "name": "Data Service",
        "role": "Internal service that handles database operations and data management",
        "how": "Data services encapsulate database access logic, providing a clean API for creating, reading, updating, and deleting data without exposing database details. Data services use ORMs or query builders to interact with databases. They implement CRUD operations, data validation, pagination, filtering, and caching. They expose REST or GraphQL endpoints for other services to consume. Data services abstract database complexity and provide consistent, secure data access to the rest of the application. Data services provide a clean API layer over database operations for other services to use.",
        "analogy": "Like a bank teller who handles all the behind-the-counter transactions for customers",
        "fact": "Well-designed data services can be reused across multiple applications in an organization",
        "mistake": "Data services should not contain business logic — keep them focused on data access only."
      },
      {
        "id": "external",
        "name": "External API",
        "role": "Third-party services that provide additional functionality like payments, maps, or email",
        "how": "External APIs are services built by other companies that your app can integrate with for specialized functionality — Stripe for payments, Google Maps for location, Twilio for SMS. Your app sends authenticated HTTP requests to external API endpoints. Responses are parsed and integrated into your app's functionality. Webhooks allow external services to push events to your app in real-time when something happens. External APIs let apps add powerful capabilities without building them from scratch — payment processing, maps, AI, and more. External APIs enable apps to integrate specialized third-party services seamlessly.",
        "analogy": "Like plugging into the electrical grid instead of generating your own power",
        "fact": "Stripe processes billions of dollars in transactions every year through its API",
        "mistake": "External APIs can change or go down — always implement graceful degradation and monitor for breaking changes."
      },
      {
        "id": "client",
        "name": "Client App",
        "role": "The end-user application that ultimately consumes the API output",
        "how": "The client app — web browser, mobile app, or desktop app — receives API responses and presents the data to users in a meaningful, interactive way. The client app calls APIs to fetch data, submits user input via POST/PUT requests, handles loading/error states, and renders the UI. Modern apps may use GraphQL to request exactly the data needed, reducing over-fetching. The client app is where all API data ultimately reaches users — without clients, APIs would have no purpose. Client apps are the consumers of API data, presenting it to users through intuitive interfaces.",
        "analogy": "Like a store display that presents products (data) to customers in an attractive, organized way",
        "fact": "The average mobile app communicates with 5-10 different APIs",
        "mistake": "Client apps should handle API errors gracefully — show user-friendly messages instead of raw error codes."
      }
    ],
    "quiz": [
      {
        "q": "What is the primary purpose of an API?",
        "opts": [
          "To render web pages",
          "To let applications communicate and share data or functionality",
          "To store database records",
          "To compile code"
        ],
        "a": 1,
        "why": "The correct answer is \"To let applications communicate and share data or functionality\"."
      },
      {
        "q": "What does an API gateway do?",
        "opts": [
          "Only load balances traffic",
          "Routes requests, handles auth, rate limiting, and transformation",
          "Replaces the need for a database",
          "Compiles API code"
        ],
        "a": 1,
        "why": "The correct answer is \"Routes requests, handles auth, rate limiting, and transformation\"."
      },
      {
        "q": "Why should auth validation happen server-side?",
        "opts": [
          "It's faster on the server",
          "Client-side validation is insecure and can be bypassed",
          "Server doesn't need auth",
          "Auth is always optional"
        ],
        "a": 1,
        "why": "The correct answer is \"Client-side validation is insecure and can be bypassed\"."
      },
      {
        "q": "What is the benefit of using external APIs?",
        "opts": [
          "They're always free",
          "They let apps add specialized functionality without building it from scratch",
          "They replace the need for a frontend",
          "They eliminate the need for servers"
        ],
        "a": 1,
        "why": "The correct answer is \"They let apps add specialized functionality without building it from scratch\"."
      },
      {
        "q": "What is a webhook in the context of APIs?",
        "opts": [
          "A type of database",
          "A way for external services to push real-time events to your app",
          "A frontend framework",
          "A CSS styling method"
        ],
        "a": 1,
        "why": "The correct answer is \"A way for external services to push real-time events to your app\"."
      },
      {
        "q": "How many APIs might a typical mobile app communicate with?",
        "opts": [
          "0-1",
          "10-20",
          "5-10",
          "Over 100"
        ],
        "a": 2,
        "why": "The correct answer is \"5-10\"."
      }
    ]
  },
  {
    "slug": "diagram-08-http-rest",
    "title": "HTTP & REST",
    "desc": "The language clients and servers use to communicate",
    "nodes": [
      {
        "id": "get",
        "name": "GET — Read",
        "role": "Retrieves data from a server without modifying it",
        "how": "GET requests fetch resources from a server. They are idempotent and safe, meaning multiple identical requests return the same result without side effects. GET is the most common HTTP method used by browsers to load web pages, images, and API data Use GET whenever you need to read data without modifying it",
        "analogy": "Like asking a librarian for a book — you just want to read it, not change it",
        "fact": "GET requests can be cached by browsers and CDNs, improving performance significantly",
        "mistake": "GET requests should never change server state — use POST or PUT for mutations"
      },
      {
        "id": "post",
        "name": "POST — Create",
        "role": "Sends data to a server to create a new resource",
        "how": "POST requests submit data to be processed by the server, typically creating a new resource. Unlike GET, POST requests include a body with the data payload. POST enables user-generated content like form submissions, file uploads, and API resource creation POST creates new resources on the server with data sent in the request body",
        "analogy": "Like mailing a letter — you send information in an envelope to be processed at its destination",
        "fact": "POST requests are never cached by browsers by default",
        "mistake": "POST is not idempotent — submitting the same POST twice may create duplicate resources"
      },
      {
        "id": "put",
        "name": "PUT — Update",
        "role": "Updates an existing resource by replacing it entirely with new data",
        "how": "PUT requests replace a resource with the data provided in the request body. They are idempotent — calling PUT multiple times produces the same result. PUT provides a standard way to update known resources completely PUT fully replaces a resource; use PATCH for partial updates",
        "analogy": "Like replacing a page in a binder with a completely new version",
        "fact": "PUT is idempotent — sending the same PUT request multiple times has the same effect as sending it once",
        "mistake": "PUT replaces the entire resource — missing fields are often set to null or defaults"
      },
      {
        "id": "delete",
        "name": "DELETE — Remove",
        "role": "Removes a specified resource from the server",
        "how": "DELETE requests remove resources identified by the URL. Successful deletion typically returns 200 OK or 204 No Content. DELETE provides a standard way to remove resources that are no longer needed DELETE permanently removes resources — use with caution and proper authorization",
        "analogy": "Like shredding a document you no longer need",
        "fact": "Some APIs implement soft deletes where resources are hidden but not actually removed",
        "mistake": "DELETE should be idempotent — deleting an already-deleted resource should still succeed"
      },
      {
        "id": "status",
        "name": "Status Codes",
        "role": "Communicates the result of an HTTP request through standardized numeric codes",
        "how": "Status codes are three-digit numbers returned by servers indicating success, redirection, client errors, or server errors for each request. Status codes provide a universal language for HTTP clients to understand request outcomes Status codes are the server's way of telling the client what happened with the request",
        "analogy": "Like traffic lights — green (2xx) means go, yellow (3xx) means redirect, red (4xx/5xx) means stop",
        "fact": "There are over 60 official HTTP status codes, but most developers only use about 10 regularly",
        "mistake": "Not all 2xx codes mean success in the same way — 200 vs 201 vs 204 all have distinct meanings"
      },
      {
        "id": "client",
        "name": "Client",
        "role": "The application or device that sends HTTP requests to servers",
        "how": "The client initiates HTTP communication by sending requests to servers. Clients can be web browsers, mobile apps, desktop applications, or other servers. Without clients, there would be no requests to process — clients drive all API interactions The client is the initiator of all HTTP communication in a client-server architecture",
        "analogy": "Like a restaurant customer who places an order with the kitchen",
        "fact": "A single web page load can trigger 50-100 separate HTTP requests from the client",
        "mistake": "Clients are not just browsers — any application that makes HTTP requests is a client"
      }
    ],
    "quiz": [
      {
        "q": "Which HTTP method is used to read data without changing it?",
        "opts": [
          "GET",
          "POST",
          "PUT",
          "DELETE"
        ],
        "a": 0,
        "why": "GET retrieves a resource and should not modify server state."
      },
      {
        "q": "Which method replaces a resource at a known URL and is idempotent?",
        "opts": [
          "GET",
          "POST",
          "PUT",
          "DELETE"
        ],
        "a": 2,
        "why": "PUT replaces the target resource; repeating the same PUT gives the same result."
      },
      {
        "q": "What does the HTTP status code 404 mean?",
        "opts": [
          "Success",
          "Not found",
          "Server error",
          "Redirect"
        ],
        "a": 1,
        "why": "4xx codes are client errors; 404 means the requested resource was not found."
      },
      {
        "q": "Which status code class signals a server-side failure?",
        "opts": [
          "1xx",
          "2xx",
          "3xx",
          "5xx"
        ],
        "a": 3,
        "why": "5xx responses mean the server failed to complete a valid request."
      }
    ],
    "conns": [
      [
        "client",
        "get"
      ],
      [
        "client",
        "post"
      ],
      [
        "client",
        "put"
      ],
      [
        "client",
        "delete"
      ],
      [
        "get",
        "status"
      ],
      [
        "post",
        "status"
      ],
      [
        "put",
        "status"
      ],
      [
        "delete",
        "status"
      ]
    ]
  },
  {
    "slug": "diagram-09-authentication",
    "title": "Authentication & Authorization",
    "desc": "How apps know who you are and what you can do",
    "nodes": [
      {
        "id": "user",
        "name": "User",
        "role": "The person who needs to prove their identity to access an application",
        "how": "Users provide credentials (username/password, biometrics, or tokens) to authenticate themselves and gain access to protected resources. Users are the reason authentication exists — we must verify who they are before granting access Every authentication flow starts with a user who needs to prove their identity",
        "analogy": "Like showing your ID at a security checkpoint before entering a building",
        "fact": "Multi-factor authentication reduces account compromise risk by 99.9%",
        "mistake": "Users often reuse passwords across services, making credential theft more dangerous"
      },
      {
        "id": "login",
        "name": "Login Form",
        "role": "Collects user credentials and initiates the authentication process",
        "how": "The login form is the user-facing interface that captures credentials (username, password, or other factors) and sends them to the auth server for verification. The login form is the first line of defense — it must be secure and user-friendly Login forms must implement rate limiting, CAPTCHA, and secure transmission",
        "analogy": "Like a locked door with a keypad — you must enter the correct code to enter",
        "fact": "Login forms are the most targeted attack surface, accounting for over 80% of web application attacks",
        "mistake": "Client-side validation alone is never enough — always validate credentials server-side"
      },
      {
        "id": "auth",
        "name": "Auth Server",
        "role": "Verifies credentials and makes identity and access decisions",
        "how": "The auth server validates user credentials against stored hashes, checks authorization rules, and issues tokens or sessions upon successful authentication. A dedicated auth server centralizes security logic, making it easier to audit and update Auth servers handle the critical job of deciding who can access what",
        "analogy": "Like a passport control officer who checks your documents and stamps your passport",
        "fact": "OAuth 2.0 is the industry standard for authorization, used by Google, Facebook, and GitHub",
        "mistake": "Auth servers must never store passwords in plain text — always use strong hashing algorithms"
      },
      {
        "id": "token",
        "name": "Token/Session",
        "role": "Proves authenticated identity without requiring repeated credential submission",
        "how": "Tokens or sessions are issued after successful authentication and are presented with subsequent requests to prove the user's identity. Tokens eliminate the need to send passwords with every request, improving both security and performance Tokens are temporary credentials that must be protected, rotated, and expired",
        "analogy": "Like a wristband at a festival — once you show your ID at the entrance, the wristband proves you're allowed inside",
        "fact": "JWT (JSON Web Tokens) can contain claims about the user and be verified without database lookups",
        "mistake": "Storing tokens in localStorage makes them vulnerable to XSS attacks — use httpOnly cookies instead"
      },
      {
        "id": "app",
        "name": "App Access",
        "role": "The protected application that verifies tokens before granting access to resources",
        "how": "The app checks presented tokens or sessions against the auth server to determine if the user has permission to access specific features or data. App access control ensures authenticated users only see what they are authorized to see Authentication proves who you are; authorization determines what you can do",
        "analogy": "Like a VIP section at a venue — your wristband (token) determines if you can enter",
        "fact": "OAuth scopes allow fine-grained access control down to individual API endpoints",
        "mistake": "App access should follow the principle of least privilege — grant minimal necessary permissions"
      },
      {
        "id": "admin",
        "name": "Admin Panel",
        "role": "Privileged interface for administrators to manage users, policies, and system configuration",
        "how": "The admin panel provides elevated access to manage users, view logs, configure security policies, and perform maintenance operations restricted to authorized administrators. Admin panels centralize system management but require the strongest access controls Admin access should be strictly limited with additional security layers and detailed audit logging",
        "analogy": "Like a control room with master keys — only trusted personnel should have access",
        "fact": "Admin panels are the highest-value target for attackers — they often require additional MFA requirements",
        "mistake": "Never expose admin panels on default paths like /admin — use obscure URLs or separate subdomains"
      }
    ],
    "quiz": [
      {
        "q": "What does authentication check?",
        "opts": [
          "Who a user is",
          "What a user is allowed to do",
          "How fast the server runs",
          "How pages are styled"
        ],
        "a": 0,
        "why": "Authentication verifies identity; authorization decides what that identity may access."
      },
      {
        "q": "How should a server store passwords?",
        "opts": [
          "Plain text",
          "Reversible encryption",
          "A salted hash",
          "A public list"
        ],
        "a": 2,
        "why": "Salted hashing means even a database leak does not reveal the original passwords."
      },
      {
        "q": "What is a session token used for?",
        "opts": [
          "Proving a signed-in user on later requests",
          "Storing the user password",
          "Speeding up CSS loading",
          "Replacing HTTPS"
        ],
        "a": 0,
        "why": "The token is sent with later requests to identify the signed-in session."
      },
      {
        "q": "What is the principle of least privilege?",
        "opts": [
          "Give every user admin rights",
          "Give users only the access they need",
          "Disable logging",
          "Share one account"
        ],
        "a": 1,
        "why": "Least privilege limits the damage a mistake or attack can cause."
      }
    ],
    "conns": [
      [
        "user",
        "login"
      ],
      [
        "login",
        "auth"
      ],
      [
        "auth",
        "token"
      ],
      [
        "token",
        "app"
      ],
      [
        "app",
        "user"
      ],
      [
        "auth",
        "admin"
      ]
    ]
  },
  {
    "slug": "diagram-10-mobile-vs-web",
    "title": "Mobile vs Web Apps",
    "desc": "Two main ways apps reach users",
    "nodes": [
      {
        "id": "web",
        "name": "Web App",
        "role": "An application accessed through a web browser that runs on remote servers",
        "how": "Web apps are hosted on servers and delivered to users via browsers. They run on any device with a browser and internet connection, making them platform-independent. Web apps offer instant updates and cross-platform compatibility without installation Web apps prioritize reach and accessibility over native device features",
        "analogy": "Like streaming a movie — you get the content instantly without downloading the entire file",
        "fact": "Progressive Web Apps (PWAs) can work offline and be installed on devices like native apps",
        "mistake": "Web apps cannot access all device hardware features like Bluetooth or NFC that native apps can"
      },
      {
        "id": "native",
        "name": "Native Mobile",
        "role": "An application built specifically for a mobile platform using platform-native tools and languages",
        "how": "Native apps are developed for specific platforms (iOS with Swift, Android with Kotlin) and installed directly on devices through app stores. Native apps provide the best performance, device integration, and user experience on mobile devices Native apps deliver optimal performance and full access to device capabilities",
        "analogy": "Like a custom-built tool designed specifically for one workshop — it fits perfectly",
        "fact": "The Apple App Store had over 1.8 million apps available as of 2024",
        "mistake": "Native apps require separate codebases for iOS and Android, increasing development costs"
      },
      {
        "id": "hybrid",
        "name": "Hybrid App",
        "role": "An application that combines web technologies with native app capabilities",
        "how": "Hybrid apps are built with web technologies (HTML, CSS, JS) but wrapped in a native container that allows installation through app stores and access to some device features. Hybrid apps offer a balance between development efficiency and native distribution Hybrid apps offer code reuse across platforms while still being distributable through app stores",
        "analogy": "Like a Swiss Army knife — it does many things reasonably well, but not as perfectly as specialized tools",
        "fact": "React Native, used by Facebook and Instagram, enables near-native performance with JavaScript code",
        "mistake": "Hybrid apps may have performance limitations compared to truly native apps"
      },
      {
        "id": "browser",
        "name": "Browser",
        "role": "Software that renders web apps by interpreting HTML, CSS, and JavaScript",
        "how": "Browsers are the runtime environment for web applications, providing standardized APIs for rendering, networking, storage, and device interaction. Browsers provide a universal runtime that works across operating systems and devices Browsers are the most widely deployed application platform in history",
        "analogy": "Like a universal translator — it takes web code and makes it work on any device",
        "fact": "Chrome alone has over 65% of the global browser market share",
        "mistake": "Different browsers may render the same code slightly differently — testing across browsers is essential"
      },
      {
        "id": "store",
        "name": "App Store",
        "role": "Digital distribution platform where users discover, install, and update applications",
        "how": "App stores are centralized marketplaces for discovering, downloading, and updating mobile and desktop applications with review and security screening. App stores provide a trusted distribution channel and handle payment processing, updates, and discovery App stores control the distribution and monetization of native and hybrid apps",
        "analogy": "Like a shopping mall with security guards — every store (app) is vetted before opening",
        "fact": "The Google Play Store and Apple App Store combined processed over $120 billion in transactions in 2023",
        "mistake": "App store review processes can take days and may reject apps for policy violations"
      },
      {
        "id": "device",
        "name": "Device",
        "role": "Physical hardware that runs applications and provides sensors, storage, and processing",
        "how": "Devices are the physical hardware — phones, tablets, laptops, desktops — that provide the processing power, sensors, storage, and connectivity for applications to run. Devices are where all applications ultimately execute — hardware capabilities define what apps can do Device capabilities (CPU, GPU, sensors, battery) directly impact application performance and features",
        "analogy": "Like the stage where a performance happens — the quality of the stage affects the show",
        "fact": "Modern smartphones have more computing power than the computers used for the Apollo 11 moon landing",
        "mistake": "Not all devices have the same capabilities — apps must handle varying hardware specifications"
      }
    ],
    "quiz": [
      {
        "q": "How is a native mobile app usually installed?",
        "opts": [
          "Through a browser URL",
          "From the platform app store",
          "By typing HTML in a terminal",
          "Only by email"
        ],
        "a": 1,
        "why": "Native apps are distributed through the platform store and installed on the device."
      },
      {
        "q": "Which component runs a web app on a phone?",
        "opts": [
          "The browser engine",
          "The app store",
          "The camera driver",
          "The compiler"
        ],
        "a": 0,
        "why": "A web app runs inside the browser engine and needs no separate install."
      },
      {
        "q": "What is a hybrid app?",
        "opts": [
          "A web app packaged inside a native shell",
          "A website with no CSS",
          "A native app written only in C",
          "A database"
        ],
        "a": 0,
        "why": "Hybrid apps use web technology inside a native wrapper to access device features."
      },
      {
        "q": "What is a common advantage of native apps?",
        "opts": [
          "Access to device hardware and smoother performance",
          "They never need updates",
          "They work without any network",
          "They are always free"
        ],
        "a": 0,
        "why": "Native code can use device APIs directly, which often gives better performance."
      }
    ],
    "conns": [
      [
        "web",
        "browser"
      ],
      [
        "native",
        "store"
      ],
      [
        "native",
        "device"
      ],
      [
        "hybrid",
        "browser"
      ],
      [
        "hybrid",
        "store"
      ],
      [
        "hybrid",
        "device"
      ],
      [
        "store",
        "native"
      ],
      [
        "store",
        "hybrid"
      ]
    ]
  },
  {
    "slug": "diagram-11-app-architecture",
    "title": "App Architecture",
    "desc": "Keeping code organized with design patterns",
    "nodes": [
      {
        "id": "model",
        "name": "Model — Data",
        "role": "Manages the data, business logic, and rules of the application",
        "how": "The Model represents the application's data structures and business logic. It handles data validation, database interactions, and state management independently of the user interface. Models encapsulate data logic so it can be reused and tested independently of the UI Models should contain all data-related logic and be completely UI-independent",
        "analogy": "Like a filing system that knows how data is organized, stored, and validated",
        "fact": "The Model layer is often the most tested part of an application because it contains critical business logic",
        "mistake": "Putting business logic in views or controllers leads to code duplication and maintenance nightmares"
      },
      {
        "id": "view",
        "name": "View — UI",
        "role": "Presents data to the user and handles user interface rendering",
        "how": "The View is responsible for displaying the Model's data to the user in a visual format and capturing user interactions. It observes the Model and updates when data changes. Views separate presentation logic from business logic, making both easier to maintain Views should only handle presentation — no business logic should live in views",
        "analogy": "Like a digital display dashboard that shows information from sensors without changing the sensors",
        "fact": "Modern frontend frameworks like React use a virtual DOM to efficiently update views",
        "mistake": "Views that contain business logic become hard to test and difficult to reuse across different interfaces"
      },
      {
        "id": "controller",
        "name": "Controller — Logic",
        "role": "Acts as the intermediary between the Model and View, handling user input and application flow",
        "how": "The Controller receives user input from the View, processes it (with validation, transformation), updates the Model, and selects which View to display. Controllers orchestrate the flow of data and user interactions through the application Controllers coordinate the interaction between user actions and data operations",
        "analogy": "Like a restaurant manager who takes orders from customers (View) and tells the kitchen (Model) what to cook",
        "fact": "In MVC, the Controller is often the thinnest layer — it primarily delegates to Models and Views",
        "mistake": "Fat controllers with too much logic are a common anti-pattern—keep controllers slim"
      },
      {
        "id": "user",
        "name": "User",
        "role": "The person who interacts with the application through the view layer",
        "how": "Users interact with the application by providing input through the View interface and receiving visual feedback of system responses. Users are the ultimate reason for application architecture — all design serves user needs All architectural decisions should ultimately serve the user's needs and experience",
        "analogy": "Like a driver who interacts with a car's dashboard and controls to navigate",
        "fact": "The average user spends less than 3 seconds deciding whether to stay on an app or leave",
        "mistake": "Designing architecture without considering user needs leads to technically elegant but unusable systems"
      },
      {
        "id": "database",
        "name": "Database",
        "role": "Persistently stores and retrieves structured data for the application",
        "how": "Databases provide reliable, durable storage for application data with querying, indexing, and transaction support. Databases ensure data persists beyond application sessions and can be queried efficiently Database design (schema, indexes, relationships) directly impacts application performance",
        "analogy": "Like a library with a catalog system — books (data) are stored on shelves and can be found quickly",
        "fact": "PostgreSQL can handle databases larger than 100TB and serve thousands of queries per second",
        "mistake": "Without proper indexing, even simple queries can become slow as data grows"
      },
      {
        "id": "router",
        "name": "Router",
        "role": "Maps URLs and requests to specific controller actions for handling",
        "how": "The Router parses incoming request URLs and HTTP methods, then directs them to the appropriate controller method for processing. Routers decouple URL structure from controller logic, enabling clean URL design and organization Routers enable clean, RESTful URL design and modular controller organization",
        "analogy": "Like a mail sorting facility that reads addresses and routes envelopes to the right departments",
        "fact": "Modern frameworks can match complex URL patterns with parameters, constraints, and nested routes",
        "mistake": "Hardcoding URLs throughout an app creates maintenance problems — use named routes instead"
      }
    ],
    "quiz": [
      {
        "q": "In MVC, which part displays information and handles the interface?",
        "opts": [
          "Model",
          "View",
          "Controller",
          "Router"
        ],
        "a": 1,
        "why": "The View presents data to the user and receives interface events."
      },
      {
        "q": "Which part of MVC holds data and business rules?",
        "opts": [
          "Model",
          "View",
          "Controller",
          "Router"
        ],
        "a": 0,
        "why": "The Model manages data and the rules that keep it valid."
      },
      {
        "q": "What does a router do?",
        "opts": [
          "Maps incoming requests to the right handler",
          "Stores database tables",
          "Renders pixels",
          "Hashes passwords"
        ],
        "a": 0,
        "why": "A router matches a URL or request type to the code that should handle it."
      },
      {
        "q": "Why separate an app into layers?",
        "opts": [
          "Each part can be changed and tested independently",
          "To make the app slower",
          "To avoid using databases",
          "To remove the need for code"
        ],
        "a": 0,
        "why": "Clear separation reduces coupling and makes testing and maintenance easier."
      }
    ],
    "conns": [
      [
        "user",
        "controller"
      ],
      [
        "controller",
        "model"
      ],
      [
        "controller",
        "view"
      ],
      [
        "model",
        "database"
      ],
      [
        "database",
        "model"
      ],
      [
        "view",
        "controller"
      ],
      [
        "controller",
        "router"
      ],
      [
        "router",
        "view"
      ]
    ]
  },
  {
    "slug": "diagram-12-cloud-deployment",
    "title": "Cloud & Deployment",
    "desc": "How apps go from your computer to the internet",
    "nodes": [
      {
        "id": "dev",
        "name": "Developer",
        "role": "The person who writes code, configures infrastructure, and manages deployment pipelines",
        "how": "Developers write application code, create configuration files, set up CI/CD pipelines, and manage the deployment process from development to production. Developers are the source of all code and configuration that flows through the deployment pipeline Developers are responsible for code quality, testing, and proper deployment configuration",
        "analogy": "Like an architect who designs a building and oversees its construction",
        "fact": "The average developer commits code 2-3 times per day to their repositories",
        "mistake": "Skipping local testing before pushing code is the leading cause of CI/CD pipeline failures"
      },
      {
        "id": "code",
        "name": "Source Code",
        "role": "The application source files and configuration that will be built and deployed",
        "how": "Source code includes all application files, tests, configuration, and infrastructure definitions that are tracked in version control and form the basis of the deployment. Source code is the single source of truth for what the application does and how it's deployed Code quality, structure, and documentation directly impact deployment reliability",
        "analogy": "Like a recipe book that contains all the instructions and ingredients needed to make a dish",
        "fact": "The Linux kernel, one of the largest open-source projects, has over 28 million lines of code",
        "mistake": "Storing secrets or environment-specific configuration in source code creates security vulnerabilities"
      },
      {
        "id": "github",
        "name": "GitHub/Repo",
        "role": "Hosts version-controlled code and triggers automated workflows on changes",
        "how": "GitHub (or similar platforms like GitLab, Bitbucket) hosts Git repositories, manages pull requests, and triggers CI/CD pipelines when code is pushed or merged. Version control platforms provide collaboration, code review, and automation triggers essential for modern development The repository is the integration point where code changes trigger the deployment pipeline",
        "analogy": "Like a central library where all book editions (versions) are tracked and changes are reviewed by editors",
        "fact": "GitHub hosts over 200 million repositories and has more than 100 million developers",
        "mistake": "Without CI/CD integration, deploying from a repository requires manual steps prone to errors"
      },
      {
        "id": "ci",
        "name": "CI/CD Pipeline",
        "role": "Automatically builds, tests, and deploys code changes through a defined pipeline",
        "how": "CI/CD pipelines automate the process of building code, running tests, performing quality checks, and deploying artifacts to target environments. CI/CD pipelines ensure consistent, repeatable, and reliable deployments every time CI/CD pipelines eliminate manual errors and speed up the feedback loop for developers",
        "analogy": "Like an automated factory assembly line — raw materials (code) go in, finished products (deployments) come out",
        "fact": "Netflix deploys code thousands of times per day using automated CI/CD pipelines",
        "mistake": "A broken pipeline should block deployments — never bypass failing tests or quality checks"
      },
      {
        "id": "cloud",
        "name": "Cloud Server",
        "role": "Hosts the running application in a scalable, managed environment",
        "how": "Cloud servers (AWS EC2, Google Cloud Run, Azure App Service, or Kubernetes clusters) run the deployed application, handle traffic, and scale based on demand. Cloud infrastructure provides elastic scalability, high availability, and managed services Cloud platforms abstract away physical hardware, letting developers focus on applications",
        "analogy": "Like a hotel that has rooms ready and can accommodate more guests as needed",
        "fact": "AWS offers over 200 services, from virtual servers to machine learning platforms",
        "mistake": "Cloud costs can spiral without proper monitoring and auto-scaling limits"
      },
      {
        "id": "users",
        "name": "Users",
        "role": "End users who access and use the deployed application in production",
        "how": "Users interact with the running application in production, generating traffic that tests the deployment's scalability, reliability, and performance. Users are the ultimate consumers of deployed applications — their experience determines success Monitoring user experience and application performance is critical after every deployment",
        "analogy": "Like restaurant patrons who enjoy the meal that was prepared through the entire kitchen process",
        "fact": "A successful deployment can serve millions of users within minutes of going live",
        "mistake": "Deploying without monitoring is like flying blind — you won't know if users are having issues"
      }
    ],
    "quiz": [
      {
        "q": "What is CI/CD?",
        "opts": [
          "Automatic testing and deployment after code changes",
          "A database backup",
          "A device driver",
          "A design tool"
        ],
        "a": 0,
        "why": "Continuous integration and delivery run checks and publish new versions automatically."
      },
      {
        "q": "Why keep source code in a repository?",
        "opts": [
          "For history, review and collaboration",
          "To hide it from the team",
          "To run without tests",
          "To replace hosting"
        ],
        "a": 0,
        "why": "A repository tracks changes and lets a team review and share work."
      },
      {
        "q": "What is a cloud server?",
        "opts": [
          "A remote computer that runs the app and serves users",
          "A local printer",
          "A database record",
          "A browser extension"
        ],
        "a": 0,
        "why": "Cloud servers run in a data centre and users reach them over the internet."
      },
      {
        "q": "What should a deployment pipeline run before release?",
        "opts": [
          "Tests and build checks",
          "Only a CSS change",
          "Nothing at all",
          "A screenshot"
        ],
        "a": 0,
        "why": "Automated tests and build checks catch problems before users see the new version."
      }
    ],
    "conns": [
      [
        "dev",
        "code"
      ],
      [
        "code",
        "github"
      ],
      [
        "github",
        "ci"
      ],
      [
        "ci",
        "cloud"
      ],
      [
        "cloud",
        "users"
      ]
    ]
  },
  {
    "slug": "diagram-13-app-security",
    "title": "App Security",
    "desc": "Protecting user data and keeping apps safe from attacks",
    "nodes": [
      {
        "id": "user",
        "name": "User",
        "role": "The person whose data and identity must be protected throughout application interactions",
        "how": "Users trust applications with their personal data, credentials, and privacy. Security measures protect users from data breaches, identity theft, and unauthorized access. User trust is the foundation of application security — protecting users is the ultimate goal Every security measure ultimately serves to protect the user and their data",
        "analogy": "Like a bank customer who trusts the bank to keep their money and information safe",
        "fact": "The average person has over 100 online accounts, each requiring protection",
        "mistake": "Users are often the weakest link in security — education and good UX design reduce risk"
      },
      {
        "id": "encrypt",
        "name": "Encryption",
        "role": "Transforms readable data into an unreadable format that can only be reversed with the correct key",
        "how": "Encryption uses mathematical algorithms to scramble data so only authorized parties with the decryption key can read it, protecting data at rest and in transit. Encryption ensures that even if data is intercepted or stolen, it cannot be read without the key Encrypt data both at rest (storage) and in transit (network) for comprehensive protection",
        "analogy": "Like writing a message in a secret code that only the intended recipient knows how to decode",
        "fact": "AES-256 encryption, the current standard, would take billions of years to crack with today's computers",
        "mistake": "Encryption without proper key management is like locking a door but leaving the key in the lock"
      },
      {
        "id": "https",
        "name": "HTTPS",
        "role": "Secures communication between clients and servers through encrypted HTTP connections",
        "how": "HTTPS (HTTP Secure) encrypts all data exchanged between a browser and a web server using TLS, preventing eavesdropping, tampering, and man-in-the-middle attacks. HTTPS is the standard for secure web communication, protecting data integrity and privacy HTTPS should be used for all web traffic, not just login pages or payment forms",
        "analogy": "Like sending a letter in a sealed, tamper-evident envelope instead of on a postcard",
        "fact": "Over 95% of web traffic is now served over HTTPS, up from less than 50% in 2016",
        "mistake": "Mixed content (loading HTTP resources on HTTPS pages) can compromise the entire page's security"
      },
      {
        "id": "firewall",
        "name": "Firewall",
        "role": "Monitors and controls incoming and outgoing network traffic based on security rules",
        "how": "Firewalls act as a barrier between trusted internal networks and untrusted external networks, filtering traffic based on predetermined security rules and policies. Firewalls prevent unauthorized access to internal systems while allowing legitimate traffic Firewalls are the first line of defense in network security architecture",
        "analogy": "Like a security guard at a building entrance who checks IDs and only lets authorized people in",
        "fact": "Next-generation firewalls can inspect traffic content, not just headers, to detect malware and intrusions",
        "mistake": "A firewall alone is not sufficient — defense in depth requires multiple security layers"
      },
      {
        "id": "auth",
        "name": "Auth Gateway",
        "role": "Centralized authentication and authorization enforcement point for application access",
        "how": "The auth gateway sits at the application's perimeter, validating authentication tokens and enforcing authorization policies before requests reach internal services. An auth gateway centralizes security enforcement, reducing the attack surface and simplifying policy management A dedicated auth gateway provides consistent security across all application entry points",
        "analogy": "Like a VIP checkpoint at an event — you must show the right credentials at the entrance before proceeding",
        "fact": "Auth gateways can enforce hundreds of security policies without modifying individual application services",
        "mistake": "Auth gateways must be highly available — if auth goes down, the entire application becomes inaccessible"
      },
      {
        "id": "threats",
        "name": "Threat Detection",
        "role": "Identifies, analyzes, and responds to potential security threats and anomalies in real-time",
        "how": "Threat detection systems monitor application logs, network traffic, and user behavior to identify suspicious patterns that may indicate security incidents. Early threat detection can stop attacks before they cause damage or data loss Assume you will be attacked — proactive threat detection minimizes damage and response time",
        "analogy": "Like a home security system with motion sensors and cameras that alert you to intruders",
        "fact": "The average time to identify a data breach is 207 days, highlighting the critical need for better detection",
        "mistake": "Threat detection without automated response (SOAR) leaves security teams overwhelmed with alerts"
      }
    ],
    "quiz": [
      {
        "q": "What does HTTPS protect?",
        "opts": [
          "Data in transit between browser and server",
          "Files stored on disk",
          "Passwords written on paper",
          "CSS styling"
        ],
        "a": 0,
        "why": "HTTPS encrypts traffic so others on the network cannot read or change it."
      },
      {
        "q": "What is a firewall for?",
        "opts": [
          "Filtering unwanted network traffic",
          "Storing user sessions",
          "Rendering pages",
          "Formatting code"
        ],
        "a": 0,
        "why": "A firewall allows or blocks traffic based on security rules."
      },
      {
        "q": "Why hash passwords?",
        "opts": [
          "So original passwords are not stored in plain text",
          "To make login slower",
          "To avoid using HTTPS",
          "To store images"
        ],
        "a": 0,
        "why": "Hashes let the server verify a password without keeping the original value."
      },
      {
        "q": "What does threat detection do?",
        "opts": [
          "Flags suspicious activity for a response",
          "Fixes every bug automatically",
          "Replaces authentication",
          "Makes backups"
        ],
        "a": 0,
        "why": "Detection watches for unusual patterns and alerts the team to investigate."
      }
    ],
    "conns": [
      [
        "user",
        "encrypt"
      ],
      [
        "encrypt",
        "https"
      ],
      [
        "https",
        "firewall"
      ],
      [
        "firewall",
        "auth"
      ],
      [
        "auth",
        "threats"
      ]
    ]
  },
  {
    "slug": "diagram-14-future-apps",
    "title": "Future of Apps",
    "desc": "AI, AR/VR, voice interfaces, and the next generation",
    "nodes": [
      {
        "id": "ai",
        "name": "AI/ML",
        "role": "Augments applications with intelligent capabilities like prediction, recommendation, and automation",
        "how": "AI and machine learning enable applications to learn from data, recognize patterns, make predictions, and automate complex tasks that traditionally required human intelligence. AI transforms applications from passive tools into proactive assistants that adapt to user needs AI is becoming a standard component in modern applications, not just a specialized feature",
        "analogy": "Like a smart assistant who learns your preferences and anticipates what you need",
        "fact": "GPT-4 can process over 25,000 words in a single response and understand context across entire documents",
        "mistake": "AI is not magic — it requires quality data, careful training, and continuous monitoring to be effective"
      },
      {
        "id": "ar",
        "name": "AR/VR",
        "role": "Creates immersive experiences by overlaying digital content on the real world or creating fully virtual environments",
        "how": "Augmented Reality (AR) overlays digital information on the physical world, while Virtual Reality (VR) creates fully immersive digital environments. Both transform how users interact with applications. AR/VR enables completely new categories of applications for education, training, entertainment, and commerce AR/VR applications are moving beyond gaming into enterprise, healthcare, and daily life",
        "analogy": "Like having a holographic information display floating in front of you wherever you go",
        "fact": "Apple Vision Pro uses over 600 sensors and cameras to create seamless mixed reality experiences",
        "mistake": "AR/VR requires careful design to avoid motion sickness and user discomfort"
      },
      {
        "id": "voice",
        "name": "Voice Interface",
        "role": "Enables hands-free, natural interaction with applications through speech recognition and synthesis",
        "how": "Voice interfaces allow users to interact with applications using natural language, with systems understanding speech and responding with synthesized voice or actions. Voice interfaces make applications accessible in situations where hands or eyes are busy Voice is becoming a primary interface for many applications, especially in IoT and automotive",
        "analogy": "Like having a conversation with your application instead of clicking buttons",
        "fact": "Over 55% of households are expected to own smart speakers by 2025",
        "mistake": "Voice interfaces must handle accents, background noise, and ambiguous commands gracefully"
      },
      {
        "id": "iot",
        "name": "IoT Devices",
        "role": "Connects physical devices to the internet for sensing, control, and data collection",
        "how": "Internet of Things (IoT) devices are physical objects embedded with sensors, software, and connectivity that collect and exchange data with other systems over networks. IoT extends applications from the digital world into the physical world, enabling smart environments IoT enables applications to sense and control the physical environment at unprecedented scale",
        "analogy": "Like giving everyday objects the ability to sense, think, and communicate",
        "fact": "There are over 15 billion connected IoT devices worldwide, and the number grows by 20% annually",
        "mistake": "IoT security is critical — poorly secured devices can be hijacked for botnets and data breaches"
      },
      {
        "id": "quantum",
        "name": "Quantum Computing",
        "role": "Solves complex computational problems exponentially faster than classical computers",
        "how": "Quantum computing uses quantum mechanical phenomena like superposition and entanglement to perform calculations that are impossible or impractical for classical computers. Quantum computing will unlock applications in cryptography, drug discovery, climate modeling, and optimization Quantum computing won't replace classical computers but will excel at specific complex problems",
        "analogy": "Like upgrading from an abacus to a supercomputer — but for problems we can't solve today",
        "fact": "Google's Sycamore quantum processor solved a problem in 200 seconds that would take a supercomputer 10,000 years",
        "mistake": "Quantum computers are not just faster classical computers — they solve fundamentally different types of problems"
      },
      {
        "id": "human",
        "name": "Human",
        "role": "The end user who interacts with future applications through multiple interfaces and modalities",
        "how": "Humans interact with next-generation applications through diverse interfaces — voice, gesture, touch, gaze, and thought — across devices spanning AR glasses, wearables, implants, and traditional screens. Humans are the center of all technology — future applications must adapt to human needs, not the other way around The future of apps is about adapting technology to humans, not humans adapting to technology",
        "analogy": "Like a conductor orchestrating multiple instruments — using different interfaces for different tasks",
        "fact": "Brain-computer interfaces (BCI) have already enabled paralyzed people to type using only their thoughts",
        "mistake": "Technology should augment human abilities, not replace human judgment and creativity"
      }
    ],
    "quiz": [
      {
        "q": "What does an AI/ML feature in an app usually do?",
        "opts": [
          "Learns patterns from data to make predictions",
          "Prints paper invoices",
          "Replaces the screen",
          "Only stores files"
        ],
        "a": 0,
        "why": "AI features use learned patterns to classify, predict or recommend."
      },
      {
        "q": "Which is an example of a voice interface?",
        "opts": [
          "Speaking a command to a smart speaker",
          "Clicking with a mouse",
          "Typing HTML",
          "Printing a report"
        ],
        "a": 0,
        "why": "A voice interface understands spoken commands and replies with speech."
      },
      {
        "q": "What is an IoT device?",
        "opts": [
          "A physical device connected to a network",
          "A design pattern",
          "A programming language",
          "A database table"
        ],
        "a": 0,
        "why": "IoT devices connect sensors or actuators to networks so they can exchange data."
      },
      {
        "q": "What should designers check when adding AI to an app?",
        "opts": [
          "Privacy, bias and whether users understand its limits",
          "Only the button colour",
          "Only the app logo",
          "Only the download size"
        ],
        "a": 0,
        "why": "AI features affect people, so privacy, fairness and clear limits matter."
      }
    ],
    "conns": [
      [
        "human",
        "ai"
      ],
      [
        "human",
        "ar"
      ],
      [
        "human",
        "voice"
      ],
      [
        "ai",
        "iot"
      ],
      [
        "ar",
        "iot"
      ],
      [
        "voice",
        "iot"
      ],
      [
        "iot",
        "quantum"
      ]
    ]
  }
];
