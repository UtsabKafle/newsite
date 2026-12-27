export default [
  {
    "slug": "diagram-01-internet-highway",
    "title": "What Is the Internet?",
    "desc": "Understanding the foundation of the connected world",
    "nodes": [
      {
        "id": "home",
        "name": "Home Computer",
        "role": "Your phone, laptop, or tablet creates data packets.",
        "how": "Your device initiates communication by creating data packets with source and destination IP addresses. Where every Internet journey begins Every device has a unique IP address",
        "analogy": "Like your home where you send and receive mail",
        "fact": "Over 15 billion devices are connected worldwide",
        "mistake": ""
      },
      {
        "id": "router",
        "name": "Home Router",
        "role": "Connects your home network to the Internet.",
        "how": "Routers examine the destination IP of each packet and forward it along the most efficient path. Routers make the Internet work by connecting millions of networks Routers use routing tables to determine packet paths",
        "analogy": "Like a postal sorting office",
        "fact": "A core router can process 100 million packets per second",
        "mistake": ""
      },
      {
        "id": "isp",
        "name": "Internet Service Provider",
        "role": "Provides the connection between your home network and the global Internet.",
        "how": "ISPs maintain the infrastructure that carries your data from your home router. Without ISPs, you couldn't access the wider Internet Your ISP is your gateway to the Internet",
        "analogy": "Like a highway system connecting towns",
        "fact": "Some ISPs use fiber optic cables at the speed of light",
        "mistake": ""
      },
      {
        "id": "regional",
        "name": "Regional Router",
        "role": "Aggregates traffic from multiple ISPs and routes it across the continent.",
        "how": "Regional routers handle large volumes of data between different ISPs and regions. They keep data moving efficiently across continents Data often passes through multiple regional routers",
        "analogy": "Like a major airport hub",
        "fact": "Regional routers handle terabits of data per second",
        "mistake": ""
      },
      {
        "id": "backbone",
        "name": "Backbone Router",
        "role": "A core router on the Internet backbone that moves data between continents.",
        "how": "Backbone routers form the Internet's central nervous system. Backbone routers are the superhighways of the Internet The backbone connects entire continents",
        "analogy": "Like interstate highways",
        "fact": "Backbone fiber runs thousands of kilometers undersea",
        "mistake": ""
      },
      {
        "id": "undersea",
        "name": "Undersea Cable",
        "role": "Fiber optic cables on the ocean floor that carry data between continents.",
        "how": "99% of international data travels through undersea cables. Undersea cables are the physical backbone of global Internet Most Internet traffic goes through undersea cables",
        "analogy": "Like a super-fast underwater highway",
        "fact": "There are over 400 active undersea cable systems",
        "mistake": ""
      },
      {
        "id": "datacenter",
        "name": "Data Center",
        "role": "A facility that houses servers and provides computing power.",
        "how": "Data centers contain thousands of servers, storage systems, and networking equipment. Data centers are where the Internet lives Data centers consume enormous amounts of electricity",
        "analogy": "Like a giant library of computers",
        "fact": "A hyperscale data center can have 100,000+ servers",
        "mistake": ""
      },
      {
        "id": "server",
        "name": "Web Server",
        "role": "Stores website files and delivers them to requesting devices.",
        "how": "Web servers store all files that make up a website and send them when a browser requests them. Without servers, websites would have nowhere to live Servers are designed to run 24/7 without stopping",
        "analogy": "Like a library that lends books",
        "fact": "A single server can handle millions of daily requests",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What does a router do?",
        "opts": [
          "Directs data packets to their destination",
          "Stores website files",
          "Provides Internet access",
          "Translates domain names"
        ],
        "a": 0,
        "why": "Routers examine the destination IP of each packet and forward it along the most efficient path."
      },
      {
        "q": "What carries 99% of international Internet traffic?",
        "opts": [
          "Satellites",
          "Undersea cables",
          "Wireless towers",
          "Radio signals"
        ],
        "a": 1,
        "why": "Undersea fiber optic cables carry 99% of international data traffic across oceans."
      },
      {
        "q": "What is the role of an ISP?",
        "opts": [
          "Creates websites",
          "Provides your connection to the Internet",
          "Manufactures routers",
          "Manages domain names"
        ],
        "a": 1,
        "why": "ISPs provide the infrastructure that connects your home network to the global Internet."
      },
      {
        "q": "What happens to data when it travels across the Internet?",
        "opts": [
          "It stays as one large file",
          "It is broken into packets",
          "It is stored on every router",
          "It gets deleted after reaching its destination"
        ],
        "a": 1,
        "why": "Data is broken into small packets, each containing addressing info so it can be reassembled at the destination."
      },
      {
        "q": "Where are websites physically stored?",
        "opts": [
          "In the cloud",
          "On web servers in data centers",
          "On your computer",
          "In routers"
        ],
        "a": 1,
        "why": "Web servers store all files that make up a website and deliver them when a browser requests them."
      },
      {
        "q": "What does a DNS server do?",
        "opts": [
          "Routes packets",
          "Translates domain names to IP addresses",
          "Provides Internet service",
          "Stores website files"
        ],
        "a": 1,
        "why": "DNS translates human-readable domain names (like google.com) into numeric IP addresses that computers understand."
      },
      {
        "q": "What is the Internet backbone?",
        "opts": [
          "The wireless network",
          "The core high-speed connections between major networks",
          "Your home Wi-Fi",
          "A type of cable"
        ],
        "a": 1,
        "why": "The backbone is formed by high-capacity fiber links connecting major routers and networks across continents."
      },
      {
        "q": "How do packets know where to go?",
        "opts": [
          "They ask for directions",
          "Each packet has a header with source and destination IP addresses",
          "A central computer directs them",
          "They follow the same path every time"
        ],
        "a": 1,
        "why": "Each packet has a header containing the source IP, destination IP, and sequence number for reassembly."
      },
      {
        "q": "What is a data center?",
        "opts": [
          "A room with one computer",
          "A facility housing thousands of servers",
          "An office building",
          "A type of router"
        ],
        "a": 1,
        "why": "Data centers contain thousands of servers, storage systems, and networking equipment to power Internet services."
      },
      {
        "q": "What was the first computer \"bug\"?",
        "opts": [
          "A software error",
          "A moth found in a relay",
          "A broken wire",
          "A programming mistake"
        ],
        "a": 1,
        "why": "The term \"bug\" was coined when a physical moth was found trapped in a relay of the Harvard Mark II computer in 1947."
      }
    ],
    "conns": [
      [
        "home",
        "router"
      ],
      [
        "router",
        "isp"
      ],
      [
        "isp",
        "regional"
      ],
      [
        "regional",
        "backbone"
      ],
      [
        "backbone",
        "undersea"
      ],
      [
        "undersea",
        "datacenter"
      ],
      [
        "datacenter",
        "server"
      ],
      [
        "isp",
        "datacenter"
      ],
      [
        "regional",
        "datacenter"
      ]
    ]
  },
  {
    "slug": "diagram-02-device-connection",
    "title": "How Devices Connect",
    "desc": "From your hands to the global network",
    "nodes": [
      {
        "id": "device",
        "name": "Your Device",
        "role": "Your smartphone, laptop, or tablet uses a wireless network adapter to communicate with the Wi-Fi router.",
        "how": "The devices wireless NIC scans for available Wi-Fi networks by sending probe requests, then goes through authentication using WPA3 encryption. The device is the starting point of every Internet connection Your device must authenticate with the network before getting Internet access",
        "analogy": "Like a radio that both broadcasts and receives signals",
        "fact": "A smartphone has at least seven different radios inside it",
        "mistake": ""
      },
      {
        "id": "wifi",
        "name": "Wi-Fi Signal",
        "role": "Wi-Fi uses radio waves in the 2.4 GHz and 5 GHz bands to transmit data between your device and the router.",
        "how": "Wi-Fi uses IEEE 802.11 standards with MIMO technology using multiple antennas to improve throughput. Wi-Fi enables cable-free connectivity throughout your home or office Wi-Fi range and speed depend on frequency, obstacles, and interference",
        "analogy": "Like a cordless phone that uses radio waves instead of wires",
        "fact": "Wi-Fi signals can travel through walls but are weakened by concrete and metal",
        "mistake": ""
      },
      {
        "id": "router",
        "name": "Network Router",
        "role": "The router connects your home network to the Internet, directing traffic between your devices and the ISP.",
        "how": "The router performs Network Address Translation to share a single public IP among multiple devices, runs DHCP to assign local IPs, and includes a firewall. The router manages all the devices in your home and connects them to the outside world Your router creates a local network and acts as a gateway to the Internet",
        "analogy": "Like a traffic officer directing cars at a busy intersection",
        "fact": "Most home routers can handle 50+ devices simultaneously",
        "mistake": ""
      },
      {
        "id": "isp",
        "name": "Internet Service Provider",
        "role": "The ISP maintains the cables, fiber, or satellite links that carry your data between your home and the rest of the Internet.",
        "how": "ISPs manage the last-mile connection to your home over DSL, cable, fiber, or satellite, then connect to larger regional networks through peering agreements. Your ISP is the bridge between your home network and the entire Internet Your connection speed depends on your ISPs infrastructure and your plan",
        "analogy": "Like a utility company that provides water to your house from the main supply",
        "fact": "Some ISPs offer speeds up to 10 Gbps using fiber optic technology",
        "mistake": ""
      },
      {
        "id": "modem",
        "name": "Cable Modem",
        "role": "The modem translates digital data from your network into signals that travel over your ISPs physical lines.",
        "how": "A cable modem uses DOCSIS standards to send data over coaxial cables, demodulating incoming RF signals into digital data and modulating outgoing data into RF signals. Without a modem, your router cant communicate with your ISP The modem type depends on your Internet connection technology",
        "analogy": "Like a translator who converts between two languages",
        "fact": "Cable modems can use the same lines as cable TV without interference",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What technology does Wi-Fi use to transmit data?",
        "opts": [
          "Radio waves",
          "Light pulses",
          "Sound waves",
          "Electrical signals"
        ],
        "a": 0,
        "why": "Wi-Fi uses radio waves in the 2.4 GHz and 5 GHz frequency bands to transmit data wirelessly."
      },
      {
        "q": "What does a routers NAT (Network Address Translation) do?",
        "opts": [
          "Speeds up the connection",
          "Shares one public IP among multiple devices",
          "Encrypts all traffic",
          "Blocks viruses"
        ],
        "a": 1,
        "why": "NAT allows multiple devices on a private network to share a single public IP address."
      },
      {
        "q": "Which device converts signals between your home network and ISP infrastructure?",
        "opts": [
          "Router",
          "Wi-Fi adapter",
          "Modem",
          "Switch"
        ],
        "a": 2,
        "why": "The modem translates digital data from your network into signals compatible with your ISPs physical lines."
      },
      {
        "q": "What standard does a cable modem use?",
        "opts": [
          "802.11",
          "DOCSIS",
          "TCP/IP",
          "HTTP"
        ],
        "a": 1,
        "why": "Cable modems use DOCSIS (Data Over Cable Service Interface Specification) standards."
      },
      {
        "q": "What happens when Wi-Fi signals encounter concrete walls?",
        "opts": [
          "They pass through unchanged",
          "They are weakened",
          "They become stronger",
          "They reflect perfectly"
        ],
        "a": 1,
        "why": "Wi-Fi signals are weakened by dense materials like concrete and metal, reducing range and speed."
      },
      {
        "q": "What does MIMO stand for in Wi-Fi technology?",
        "opts": [
          "Multiple Input Multiple Output",
          "Main Internet Main Output",
          "Managed Input Managed Output",
          "Modem Internet Modem Output"
        ],
        "a": 0,
        "why": "MIMO uses multiple antennas to improve wireless throughput and reliability."
      },
      {
        "q": "How does a router assign IP addresses to devices on your network?",
        "opts": [
          "Statically configured",
          "Through DHCP",
          "Manual assignment",
          "DNS lookup"
        ],
        "a": 1,
        "why": "The router runs a DHCP server that automatically assigns IP addresses to devices when they connect."
      },
      {
        "q": "What frequency band does 5 GHz Wi-Fi offer compared to 2.4 GHz?",
        "opts": [
          "Longer range but slower",
          "Faster speed but shorter range",
          "Same speed and range",
          "Slower speed but longer range"
        ],
        "a": 1,
        "why": "5 GHz offers faster speeds but has shorter range compared to 2.4 GHz."
      },
      {
        "q": "What security protocol is commonly used for Wi-Fi authentication?",
        "opts": [
          "WPA3",
          "SSL",
          "TLS",
          "HTTPS"
        ],
        "a": 0,
        "why": "WPA3 (Wi-Fi Protected Access 3) is the current standard for securing Wi-Fi connections."
      },
      {
        "q": "How many devices can a typical home router handle simultaneously?",
        "opts": [
          "5-10",
          "15-20",
          "50+",
          "500+"
        ],
        "a": 2,
        "why": "Most modern home routers can handle 50 or more devices simultaneously."
      }
    ],
    "conns": [
      [
        "device",
        "wifi"
      ],
      [
        "wifi",
        "router"
      ],
      [
        "router",
        "isp"
      ],
      [
        "isp",
        "modem"
      ]
    ]
  },
  {
    "slug": "diagram-03-website-request",
    "title": "What Happens When You Open a Website",
    "desc": "The incredible journey of a single click",
    "nodes": [
      {
        "id": "browser",
        "name": "Web Browser",
        "role": "The browser takes a URL you type, sends a request to fetch the page, then renders the HTML, CSS, and JavaScript into a visual display.",
        "how": "The browser performs DNS lookup on the URLs domain, opens a TCP connection, sends an HTTP GET request, and renders the response. The browser is your window into the World Wide Web Browsers translate code into the visual web pages you see",
        "analogy": "Like a TV that tunes into channels and shows you the content",
        "fact": "The first web browser, WorldWideWeb, was also a page editor",
        "mistake": ""
      },
      {
        "id": "dns",
        "name": "DNS Server",
        "role": "DNS servers translate human-readable domain names into numeric IP addresses that computers understand.",
        "how": "The recursive resolver queries root, TLD, and authoritative servers in sequence to find the IP address. DNS allows us to use memorable names instead of numeric IPs DNS is the first step in every web request after you press Enter",
        "analogy": "Like looking up a friends address in your contacts list",
        "fact": "There are only 13 logical root DNS servers in the world",
        "mistake": ""
      },
      {
        "id": "server",
        "name": "Web Server",
        "role": "The web server receives the HTTP request, locates the requested file, and sends it back to the browser with a status code.",
        "how": "The server parses the HTTP method, headers, and URL path, maps the path to a file, and returns it with the appropriate MIME type and status code. Servers do the heavy lifting of storing and delivering all web content Every website you visit is stored on one or more servers somewhere in the world",
        "analogy": "Like a restaurant kitchen that prepares your meal after you order",
        "fact": "Apache web server has been running since 1995 and still powers 25 percent of websites",
        "mistake": ""
      },
      {
        "id": "isp",
        "name": "ISP Network",
        "role": "Your ISP routes your request through multiple network hops until it reaches the server hosting the website.",
        "how": "Data traverses the ISPs regional network, connects to backbone networks at Internet Exchange Points, using BGP routing protocols. ISPs build and maintain the physical infrastructure that connects everyone Your request may pass through 10-20 different networks before reaching the server",
        "analogy": "Like the postal service that carries your letter across the country",
        "fact": "Data can travel from New York to Sydney in under 200 milliseconds",
        "mistake": ""
      },
      {
        "id": "packet",
        "name": "Data Packet",
        "role": "Your web request is broken into packets that travel independently and are reassembled at the destination.",
        "how": "Each IP packet contains a header with source/destination IP, TTL, and sequence numbers so TCP can reorder them at the destination. Packet switching makes the Internet efficient and resilient to failures The Internet is designed to handle lost packets by requesting retransmission",
        "analogy": "Like sending a puzzle in separate pieces that arrive and get put back together",
        "fact": "Each packet can take a completely different route to reach the same destination",
        "mistake": ""
      },
      {
        "id": "website",
        "name": "Website Content",
        "role": "HTML structures the page, CSS styles it, JavaScript adds interactivity, and media files enrich the experience.",
        "how": "The browser parses HTML into a DOM tree, applies CSS styles from the CSSOM, executes JavaScript, and paints the final page. Understanding how web content is assembled helps you build better websites A modern website is a combination of many different file types working together",
        "analogy": "Like a house built from blueprints (HTML), paint (CSS), and appliances (JavaScript)",
        "fact": "The average webpage is over 2 MB and makes 70+ separate requests",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What is the first step a browser takes after you type a URL?",
        "opts": [
          "Opens TCP connection",
          "Performs DNS lookup",
          "Sends HTTP request",
          "Renders the page"
        ],
        "a": 1,
        "why": "The browser first performs a DNS lookup to resolve the domain name to an IP address."
      },
      {
        "q": "What does DNS stand for?",
        "opts": [
          "Domain Name System",
          "Data Network Service",
          "Digital Name Server",
          "Domain Network System"
        ],
        "a": 0,
        "why": "DNS stands for Domain Name System, which translates domain names to IP addresses."
      },
      {
        "q": "What happens when a web server receives a request for a file?",
        "opts": [
          "It creates the file",
          "It locates the file and returns it with a status code",
          "It forwards the request to another server",
          "It deletes the file"
        ],
        "a": 1,
        "why": "The server maps the URL path to a file in its document root and returns it with an HTTP status code."
      },
      {
        "q": "What does HTTP status code 200 mean?",
        "opts": [
          "Not Found",
          "OK - Success",
          "Server Error",
          "Redirect"
        ],
        "a": 1,
        "why": "HTTP 200 OK means the request succeeded and the server is sending the requested data."
      },
      {
        "q": "How does data travel through ISP networks?",
        "opts": [
          "Directly to the server",
          "Through multiple network hops",
          "Through a single cable",
          "Through satellites only"
        ],
        "a": 1,
        "why": "Data traverses multiple network hops, passing through regional networks and backbone connections at Internet Exchange Points."
      },
      {
        "q": "What routing protocol do ISPs use to determine data paths?",
        "opts": [
          "OSPF only",
          "BGP (Border Gateway Protocol)",
          "RIP",
          "EIGRP"
        ],
        "a": 1,
        "why": "BGP is the protocol used between ISPs to exchange routing information and determine optimal paths."
      },
      {
        "q": "What is an Internet Exchange Point (IXP)?",
        "opts": [
          "A place where cables connect",
          "A physical location where networks interconnect",
          "A type of server",
          "A DNS server location"
        ],
        "a": 1,
        "why": "IXPs are physical locations where different networks connect and exchange traffic."
      },
      {
        "q": "What protocol ensures packets are reassembled in the correct order?",
        "opts": [
          "IP",
          "TCP",
          "UDP",
          "HTTP"
        ],
        "a": 1,
        "why": "TCP adds sequence numbers to packets so the receiver can reorder them correctly."
      },
      {
        "q": "What is the average size of a modern webpage?",
        "opts": [
          "200 KB",
          "500 KB",
          "1 MB",
          "Over 2 MB"
        ],
        "a": 3,
        "why": "The average webpage is over 2 MB and makes 70+ separate requests for different resources."
      },
      {
        "q": "What does the browser build from parsed HTML?",
        "opts": [
          "CSSOM",
          "DOM tree",
          "JavaScript AST",
          "Render tree"
        ],
        "a": 1,
        "why": "The browser parses HTML into a Document Object Model (DOM) tree."
      }
    ],
    "conns": [
      [
        "browser",
        "dns"
      ],
      [
        "dns",
        "server"
      ],
      [
        "server",
        "isp"
      ],
      [
        "isp",
        "packet"
      ],
      [
        "packet",
        "website"
      ]
    ]
  },
  {
    "slug": "diagram-04-client-server",
    "title": "Understanding Servers",
    "desc": "The powerful computers behind every website",
    "nodes": [
      {
        "id": "client",
        "name": "Client Application",
        "role": "The client formulates a request and waits for the servers response.",
        "how": "The client serializes a request into HTTP format and sends it over a network socket, managing connection pooling and timeouts. Clients are what users directly interact with to access services The client always initiates the communication in a client-server model",
        "analogy": "Like a customer at a restaurant placing an order",
        "fact": "A client doesnt need to know where the server is physically located",
        "mistake": ""
      },
      {
        "id": "loadbalancer",
        "name": "Load Balancer",
        "role": "The load balancer sits between clients and servers, deciding which server should handle each request.",
        "how": "Load balancers use algorithms like round-robin or least connections to distribute traffic and perform health checks. Load balancers prevent any single server from being overwhelmed Load balancing enables websites to handle millions of concurrent users",
        "analogy": "Like a receptionist directing customers to the shortest checkout line",
        "fact": "Load balancers can detect and route around failed servers automatically",
        "mistake": ""
      },
      {
        "id": "webserver",
        "name": "Web Server",
        "role": "The web server receives the forwarded request and handles static files or passes to application logic.",
        "how": "The server checks URL routing rules, serves static files directly, and forwards dynamic requests to an application server. Web servers are the frontline of request processing on the server side Web servers handle both static content and act as reverse proxies",
        "analogy": "Like a restaurant kitchen that prepares your order",
        "fact": "Nginx was created to solve the C10K problem",
        "mistake": ""
      },
      {
        "id": "dbserver",
        "name": "Database Server",
        "role": "The database server processes queries, reading or writing data in structured tables.",
        "how": "The DBMS manages data storage, indexing, and query execution using caching, connection pooling, and query optimization. Databases persist all user data, content, and application state Most dynamic websites query a database to generate each page",
        "analogy": "Like a filing cabinet where information is stored and searched",
        "fact": "MySQL handles over 10 million queries per second at major companies",
        "mistake": ""
      },
      {
        "id": "cache",
        "name": "Cache Server",
        "role": "The cache server keeps copies of popular data in fast memory for instant serving.",
        "how": "Cache servers like Redis store data in RAM for sub-millisecond access using LRU eviction policies. Caching dramatically reduces response times and server load Cached data is temporary and may be outdated if not invalidated properly",
        "analogy": "Like keeping frequently used tools on your workbench",
        "fact": "Memcached was created to reduce database load",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "Who initiates communication in a client-server model?",
        "opts": [
          "The server",
          "The client",
          "Both simultaneously",
          "Neither"
        ],
        "a": 1,
        "why": "The client always initiates communication by sending a request to the server."
      },
      {
        "q": "What is the primary purpose of a load balancer?",
        "opts": [
          "Store data",
          "Distribute requests across servers",
          "Encrypt traffic",
          "Manage domains"
        ],
        "a": 1,
        "why": "Load balancers distribute incoming requests across multiple backend servers to prevent overload."
      },
      {
        "q": "What algorithm might a load balancer use?",
        "opts": [
          "Binary search",
          "Round-robin",
          "Bubble sort",
          "Quick sort"
        ],
        "a": 1,
        "why": "Round-robin is a common load balancing algorithm that distributes requests sequentially across servers."
      },
      {
        "q": "What does C10K problem refer to?",
        "opts": [
          "10,000 concurrent connections",
          "10 KB file size",
          "10,000 servers",
          "10-gigabit speed"
        ],
        "a": 0,
        "why": "The C10K problem was about handling 10,000 concurrent network connections, which Nginx solved."
      },
      {
        "q": "What type of data does a database server store?",
        "opts": [
          "Files and folders",
          "Structured records",
          "Raw network packets",
          "Executable programs"
        ],
        "a": 1,
        "why": "Database servers store structured records in tables or documents, not raw files."
      },
      {
        "q": "How does a cache server store data for fast access?",
        "opts": [
          "On hard disks",
          "In RAM",
          "On tape drives",
          "On optical media"
        ],
        "a": 1,
        "why": "Cache servers like Redis store data in RAM for sub-millisecond access times."
      },
      {
        "q": "What does LRU stand for in cache management?",
        "opts": [
          "Least Recently Used",
          "Long Range Unit",
          "Low Resource Usage",
          "Load Response Unit"
        ],
        "a": 0,
        "why": "LRU (Least Recently Used) eviction policy removes the least recently accessed items when memory is full."
      },
      {
        "q": "How does a web server handle dynamic content?",
        "opts": [
          "Serves it directly from disk",
          "Forwards to an application server",
          "Caches it permanently",
          "Converts to static HTML"
        ],
        "a": 1,
        "why": "Dynamic content is forwarded to an application server via FastCGI or similar protocol."
      },
      {
        "q": "What is a reverse proxy?",
        "opts": [
          "Client-side cache",
          "A server that sits between clients and backend servers",
          "A database replica",
          "A DNS server"
        ],
        "a": 1,
        "why": "A reverse proxy accepts client requests and forwards them to backend servers, often used with web servers."
      },
      {
        "q": "What happens if a load balancer detects a failed server?",
        "opts": [
          "It crashes",
          "It routes traffic away from that server",
          "It restarts the server",
          "It sends all traffic there"
        ],
        "a": 1,
        "why": "Load balancers perform health checks and automatically route around failed servers."
      }
    ],
    "conns": [
      [
        "client",
        "loadbalancer"
      ],
      [
        "loadbalancer",
        "webserver"
      ],
      [
        "webserver",
        "dbserver"
      ],
      [
        "dbserver",
        "cache"
      ]
    ]
  },
  {
    "slug": "diagram-05-packets",
    "title": "Packets",
    "desc": "The Internet's delivery boxes",
    "nodes": [
      {
        "id": "source",
        "name": "Source Device",
        "role": "The source device generates a packet with its own IP as the source and the destinations IP, then forwards it to the local router.",
        "how": "The source encapsulates data with a TCP header and IP header containing source and destination addresses, then checks its routing table. Every data journey starts at a source device The source sets the destination address but not the path taken",
        "analogy": "Like your house being the starting point for a package you ship",
        "fact": "The source device doesnt know the full route, just the next hop",
        "mistake": ""
      },
      {
        "id": "router1",
        "name": "Router One",
        "role": "The first router examines the destination IP, looks up its routing table, and forwards the packet to the next hop.",
        "how": "Router performs a longest prefix match on the destination IP in its forwarding table, decrements TTL, and rewrites the MAC address. The first router connects your local network to the broader Internet Each router only knows the next hop, not the entire path",
        "analogy": "Like your local post office that sorts mail for out-of-town delivery",
        "fact": "Consumer routers typically handle 15-50 Mbps of routing through their CPU",
        "mistake": ""
      },
      {
        "id": "router2",
        "name": "Router Two",
        "role": "The intermediate router receives the packet, performs another routing table lookup, and passes it further along.",
        "how": "Router2 uses dynamic routing protocols like OSPF or BGP to maintain its routing table and make real-time decisions. Intermediate routers form the backbone that connects networks across continents A packet may pass through many routers before reaching its destination",
        "analogy": "Like a regional distribution center routing packages between states",
        "fact": "Some backbone routers cost over $500,000 and process terabits per second",
        "mistake": ""
      },
      {
        "id": "router3",
        "name": "Router Three",
        "role": "The third router routes the packet toward the destinations local network and ISP.",
        "how": "Router3s routing table has more specific routes for the destination network, learned through BGP peering. Router3 helps bring the packet from the backbone to the destination region The path is dynamic and can change even while data is being transmitted",
        "analogy": "Like a local delivery truck that takes packages from the depot to neighborhoods",
        "fact": "BGP routers maintain a routing table with over 900,000 routes",
        "mistake": ""
      },
      {
        "id": "destination",
        "name": "Destination Device",
        "role": "The destination collects all packets, checks for errors, and reassembles them in order.",
        "how": "The TCP stack checks each packets sequence number, places it in the receive buffer, and passes reassembled data to the application. The destination is where the data finally gets used Packets can arrive out of order and must be reassembled correctly",
        "analogy": "Like the recipient of a package who opens it and checks the contents",
        "fact": "The destination sends back acknowledgment packets to confirm receipt",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "How does a router decide where to forward a packet?",
        "opts": [
          "Random selection",
          "It asks the source",
          "Looks up routing table",
          "Broadcasts to all networks"
        ],
        "a": 2,
        "why": "The router performs a longest prefix match on the destination IP against its routing table."
      },
      {
        "q": "What does TTL stand for in a packet header?",
        "opts": [
          "Total Transfer Length",
          "Time To Live",
          "Transmission Traffic Log",
          "Terminal Transfer Link"
        ],
        "a": 1,
        "why": "TTL (Time To Live) prevents packets from looping forever by decrementing at each hop."
      },
      {
        "q": "What happens when TTL reaches zero?",
        "opts": [
          "Packet speeds up",
          "Packet is dropped",
          "Packet is returned to sender",
          "Packet is duplicated"
        ],
        "a": 1,
        "why": "When TTL reaches zero, the router drops the packet and may send an ICMP Time Exceeded message."
      },
      {
        "q": "What routing protocol do backbone routers use?",
        "opts": [
          "RIP",
          "OSPF",
          "BGP",
          "IGRP"
        ],
        "a": 2,
        "why": "BGP (Border Gateway Protocol) is used between autonomous systems on the Internet backbone."
      },
      {
        "q": "What does the MAC address in a packet get rewritten for?",
        "opts": [
          "Each hop through a router",
          "The final destination only",
          "Never changes",
          "Only at the source"
        ],
        "a": 0,
        "why": "Each router rewrites the source and destination MAC addresses for the next hop."
      },
      {
        "q": "How does the destination ensure packets are in the right order?",
        "opts": [
          "By arrival time",
          "Using sequence numbers",
          "Asking the source",
          "By packet size"
        ],
        "a": 1,
        "why": "TCP adds sequence numbers so the receiver can reorder packets correctly."
      },
      {
        "q": "What happens if a packet is lost during transmission?",
        "opts": [
          "The connection fails",
          "TCP requests retransmission",
          "The packet is ignored",
          "A new connection is made"
        ],
        "a": 1,
        "why": "TCP detects missing packets through acknowledgments and requests retransmission."
      },
      {
        "q": "How many routes do BGP routers maintain in their routing table?",
        "opts": [
          "About 1,000",
          "About 100,000",
          "Over 900,000",
          "10 million"
        ],
        "a": 2,
        "why": "BGP routers maintain routing tables with over 900,000 routes."
      },
      {
        "q": "What is encapsulation in networking?",
        "opts": [
          "Wrapping data with protocol headers",
          "Encrypting the packet",
          "Compressing the data",
          "Splitting the data"
        ],
        "a": 0,
        "why": "Encapsulation wraps data with protocol headers at each layer (TCP, IP, Ethernet)."
      },
      {
        "q": "What size is a typical Ethernet packet payload?",
        "opts": [
          "256 bytes",
          "512 bytes",
          "1500 bytes",
          "64 KB"
        ],
        "a": 2,
        "why": "The typical Ethernet MTU (Maximum Transmission Unit) is 1500 bytes."
      }
    ],
    "conns": [
      [
        "source",
        "router1"
      ],
      [
        "router1",
        "router2"
      ],
      [
        "router2",
        "router3"
      ],
      [
        "router3",
        "destination"
      ]
    ]
  },
  {
    "slug": "diagram-06-ip-address",
    "title": "IP Addresses",
    "desc": "The unique address of every device on the Internet",
    "nodes": [
      {
        "id": "ipv4",
        "name": "IPv4 Address",
        "role": "IPv4 addresses are written as four decimal numbers separated by dots, providing about 4.3 billion unique addresses.",
        "how": "An IPv4 address has 32 bits divided into four octets (0-255), split into network and host portions by the subnet mask. IPv4 is the addressing system that the Internet was built on IPv4 addresses are running out, which is why IPv6 was created",
        "analogy": "Like a street address made of house number, street, city, and zip code",
        "fact": "All 4.3 billion IPv4 addresses were officially exhausted in 2019",
        "mistake": ""
      },
      {
        "id": "ipv6",
        "name": "IPv6 Address",
        "role": "IPv6 addresses are 128-bit addresses offering trillions of addresses to solve IPv4 exhaustion.",
        "how": "IPv6 uses 128 bits providing 2^128 addresses, eliminates NAT, restores end-to-end connectivity, and includes built-in IPsec security. IPv6 ensures the Internet can continue growing for generations IPv6 is the future of Internet addressing, but adoption is still ongoing",
        "analogy": "Like expanding from a 4-digit ZIP code to one with enough combinations for every atom",
        "fact": "IPv6 has 340 undecillion addresses enough for every atom on Earths surface 100 times over",
        "mistake": ""
      },
      {
        "id": "subnet",
        "name": "Subnet Mask",
        "role": "The subnet mask tells routers which part of an IP identifies the network and which identifies specific devices.",
        "how": "A subnet mask is a 32-bit number where network bits are 1 and host bits are 0, e.g. 255.255.255.0 means first 24 bits are network. Subnets organize networks into manageable segments and reduce broadcast traffic Subnet masks are essential for routing packets to the right network",
        "analogy": "Like a ZIP code that identifies a region vs the street number identifying a specific house",
        "fact": "CIDR notation like /24 represents the number of bits in the network portion",
        "mistake": ""
      },
      {
        "id": "gateway",
        "name": "Default Gateway",
        "role": "The default gateway is the routers IP that your device sends packets to when the destination is outside your local network.",
        "how": "When a device determines the destination is not on its local subnet, it forwards the packet to the default gateways MAC address. Without a gateway, your device can only communicate within its own network Every device needs a default gateway to access the Internet",
        "analogy": "Like the front door of your building that you must leave through to go elsewhere",
        "fact": "The default gateway is usually the first or last usable IP in a subnet",
        "mistake": ""
      },
      {
        "id": "dhcp",
        "name": "DHCP Server",
        "role": "The DHCP server assigns IP addresses, subnet masks, gateways, and DNS servers to devices when they connect.",
        "how": "DHCP uses a four-step process: Discover, Offer, Request, and Acknowledge (DORA). Leases have configurable durations. DHCP eliminates the need to manually configure every device on a network DHCP makes connecting to a network as simple as plugging in a cable",
        "analogy": "Like a valet who parks your car and gives you a ticket instead of you finding a spot yourself",
        "fact": "DHCP leases are temporary devices must renew periodically to keep their IP",
        "mistake": ""
      },
      {
        "id": "nat",
        "name": "Network Address Translation",
        "role": "NAT allows many devices on a private network to share one public IP by rewriting packet headers.",
        "how": "NAT maintains a translation table mapping each private IP and port to the public IP and a unique port number. NAT conserves IPv4 addresses and adds a layer of privacy NAT lets hundreds of devices share one public IP address",
        "analogy": "Like a company mailroom that receives packages and delivers them to the correct employee",
        "fact": "NAT is the reason your devices have IPs like 192.168.x.x instead of public ones",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "How many bits does an IPv4 address use?",
        "opts": [
          "16 bits",
          "32 bits",
          "64 bits",
          "128 bits"
        ],
        "a": 1,
        "why": "IPv4 uses 32 bits, written as four decimal octets (e.g., 192.168.1.1)."
      },
      {
        "q": "When were all IPv4 addresses officially exhausted?",
        "opts": [
          "2011",
          "2015",
          "2019",
          "2022"
        ],
        "a": 2,
        "why": "All 4.3 billion IPv4 addresses were officially exhausted in 2019."
      },
      {
        "q": "How many unique addresses does IPv6 provide?",
        "opts": [
          "4.3 billion",
          "340 undecillion",
          "1 million",
          "1 trillion"
        ],
        "a": 1,
        "why": "IPv6 provides 340 undecillion (2^128) unique addresses."
      },
      {
        "q": "What does CIDR notation /24 mean?",
        "opts": [
          "24 host bits",
          "24 network bits",
          "24 total bits",
          "24 subnets"
        ],
        "a": 1,
        "why": "CIDR /24 means the first 24 bits are the network portion, with 8 bits for hosts."
      },
      {
        "q": "What is the default gateway?",
        "opts": [
          "The DNS server IP",
          "The routers IP address on your network",
          "Your devices IP",
          "The ISPs IP"
        ],
        "a": 1,
        "why": "The default gateway is typically your routers IP address, which devices send off-network traffic to."
      },
      {
        "q": "What does DHCP stand for?",
        "opts": [
          "Dynamic Host Configuration Protocol",
          "Domain Host Control Protocol",
          "Digital Handshake Configuration Protocol",
          "Data Handling Control Process"
        ],
        "a": 0,
        "why": "DHCP stands for Dynamic Host Configuration Protocol."
      },
      {
        "q": "What are the four steps of DHCP?",
        "opts": [
          "SYN, SYN-ACK, ACK, FIN",
          "Discover, Offer, Request, Acknowledge",
          "Connect, Send, Receive, Close",
          "Query, Response, Cache, Update"
        ],
        "a": 1,
        "why": "DHCP uses DORA: Discover, Offer, Request, Acknowledge."
      },
      {
        "q": "What does NAT do?",
        "opts": [
          "Encrypts all traffic",
          "Maps private IPs to a public IP",
          "Speeds up the connection",
          "Blocks malware"
        ],
        "a": 1,
        "why": "NAT maps multiple private IP addresses to a single public IP address."
      },
      {
        "q": "Which IP ranges are reserved for private networks?",
        "opts": [
          "1.0.0.0 - 1.255.255.255",
          "192.168.x.x, 10.x.x.x, 172.16-31.x.x",
          "8.8.8.0 - 8.8.8.255",
          "0.0.0.0 - 0.255.255.255"
        ],
        "a": 1,
        "why": "Private ranges include 10.0.0.0/8, 172.16.0.0/12, and 192.168.0.0/16."
      },
      {
        "q": "What feature does IPv6 include that IPv4 lacks?",
        "opts": [
          "Built-in IPsec",
          "Faster speed",
          "Smaller addresses",
          "Less security"
        ],
        "a": 0,
        "why": "IPv6 includes built-in IPsec security, unlike IPv4 where it is optional."
      }
    ],
    "conns": [
      [
        "ipv4",
        "ipv6"
      ],
      [
        "ipv6",
        "subnet"
      ],
      [
        "subnet",
        "gateway"
      ],
      [
        "gateway",
        "dhcp"
      ],
      [
        "dhcp",
        "nat"
      ]
    ]
  },
  {
    "slug": "diagram-07-dns-lookup",
    "title": "DNS",
    "desc": "The Internet's phonebook",
    "nodes": [
      {
        "id": "browser",
        "name": "Web Browser",
        "role": "The browser checks its own cache first, and if the IP isnt found, it asks the OS resolver.",
        "how": "The browser checks its internal DNS cache, then calls the operating systems gethostbyname function, setting a timeout for the query. DNS lookup is the critical first step before any web request can happen Every website visit starts with a DNS query, even if you dont notice it",
        "analogy": "Like looking up a friends phone number before calling them",
        "fact": "Browsers cache DNS results aggressively, sometimes for minutes or hours",
        "mistake": ""
      },
      {
        "id": "resolver",
        "name": "DNS Recursive Resolver",
        "role": "The resolver queries root, TLD, and authoritative servers iteratively until it finds the answer.",
        "how": "The resolver queries servers iteratively, starting from the root and following referrals, caching results with TTL values. Resolvers do the heavy lifting of navigating the DNS hierarchy The resolver acts as your agent in the DNS lookup process",
        "analogy": "Like a research assistant who goes to the library and finds the book for you",
        "fact": "Googles public DNS at 8.8.8.8 handles over 100 billion queries per day",
        "mistake": ""
      },
      {
        "id": "root",
        "name": "Root Name Server",
        "role": "Root servers are the top of the DNS hierarchy, pointing to TLD servers like .com or .org.",
        "how": "Root servers answer queries with a referral to the appropriate TLD name server using anycast routing for resilience. Root servers are the starting point for every DNS resolution Root servers dont know individual domain IPs, only where to find TLD servers",
        "analogy": "Like the main library index that tells you which section to go to",
        "fact": "There are 13 root server identities, replicated across hundreds of physical servers",
        "mistake": ""
      },
      {
        "id": "tld",
        "name": "TLD Name Server",
        "role": "The TLD server stores the names of authoritative name servers for every domain under that extension.",
        "how": "TLD servers maintain records of which name servers are authoritative for each registered domain under their extension. TLD servers are the bridge between domain extensions and specific domains TLD servers know which authoritative server has details for each domain",
        "analogy": "Like a phone book for all names ending in .com",
        "fact": "The .com TLD has over 150 million registered domains",
        "mistake": ""
      },
      {
        "id": "auth",
        "name": "Authoritative Name Server",
        "role": "The authoritative server contains A, AAAA, MX, and other records that map a domain to its IP.",
        "how": "Authoritative servers host zone files containing resource records for the domain, providing the final answer to the resolver. Authoritative servers are the source of truth for domain information This is the server that finally tells your browser the IP address",
        "analogy": "Like the county clerks office that holds official property records",
        "fact": "Authoritative servers can be configured with TTL values from seconds to days",
        "mistake": ""
      },
      {
        "id": "cache",
        "name": "DNS Cache",
        "role": "DNS caches at every level store previously resolved IPs for fast future lookups.",
        "how": "Each DNS response includes a TTL value telling the cache how long to keep the record before it expires. Caching drastically reduces DNS lookup times and network traffic Cached records remain valid only for their configured TTL period",
        "analogy": "Like memorizing a frequently called phone number instead of looking it up each time",
        "fact": "DNS caching can reduce lookup times from hundreds of milliseconds to under one millisecond",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What is the first place a browser checks for a DNS record?",
        "opts": [
          "Root server",
          "Its own cache",
          "TLD server",
          "Authoritative server"
        ],
        "a": 1,
        "why": "The browser first checks its internal DNS cache before making any external queries."
      },
      {
        "q": "What is the role of a DNS recursive resolver?",
        "opts": [
          "Stores domain records",
          "Queries the DNS hierarchy on behalf of the client",
          "Hosts websites",
          "Assigns IP addresses"
        ],
        "a": 1,
        "why": "The resolver queries root, TLD, and authoritative servers iteratively to find the IP address."
      },
      {
        "q": "How many logical root name servers exist?",
        "opts": [
          "1",
          "7",
          "13",
          "100"
        ],
        "a": 2,
        "why": "There are 13 logical root server identities, replicated across hundreds of physical servers."
      },
      {
        "q": "What does a root server provide in response to a query?",
        "opts": [
          "The final IP address",
          "A referral to the TLD server",
          "The website content",
          "The email server"
        ],
        "a": 1,
        "why": "Root servers respond with a referral to the appropriate TLD name server."
      },
      {
        "q": "What does TLD stand for?",
        "opts": [
          "Top Level Domain",
          "Technical Link Directory",
          "Transfer Layer Data",
          "Terminal Location Device"
        ],
        "a": 0,
        "why": "TLD stands for Top Level Domain, like .com, .org, or .net."
      },
      {
        "q": "How many domains are registered under .com?",
        "opts": [
          "1 million",
          "15 million",
          "Over 150 million",
          "1 billion"
        ],
        "a": 2,
        "why": "The .com TLD has over 150 million registered domains."
      },
      {
        "q": "What record type maps a domain to an IPv4 address?",
        "opts": [
          "AAAA record",
          "MX record",
          "A record",
          "CNAME record"
        ],
        "a": 2,
        "why": "An A record maps a domain name to an IPv4 address."
      },
      {
        "q": "What does TTL in a DNS response control?",
        "opts": [
          "How long the record can be cached",
          "The Time To Live of packets",
          "Connection speed",
          "Query priority"
        ],
        "a": 0,
        "why": "The TTL in a DNS response tells caches how long to keep the record before it expires."
      },
      {
        "q": "What is DNS-over-HTTPS?",
        "opts": [
          "Faster DNS",
          "Encrypted DNS queries",
          "Offline DNS",
          "DNS for HTTPS websites"
        ],
        "a": 1,
        "why": "DNS-over-HTTPS encrypts DNS queries to prevent eavesdropping and manipulation."
      },
      {
        "q": "What does DNSSEC provide?",
        "opts": [
          "Faster lookups",
          "Validation and authentication of DNS data",
          "More IP addresses",
          "Compression of DNS responses"
        ],
        "a": 1,
        "why": "DNSSEC provides cryptographic validation of DNS data to prevent spoofing."
      }
    ],
    "conns": [
      [
        "browser",
        "resolver"
      ],
      [
        "resolver",
        "root"
      ],
      [
        "root",
        "tld"
      ],
      [
        "tld",
        "auth"
      ],
      [
        "auth",
        "cache"
      ]
    ]
  },
  {
    "slug": "diagram-08-routers",
    "title": "Routers and Data Paths",
    "desc": "How data finds its way across the Internet",
    "nodes": [
      {
        "id": "source",
        "name": "Source Network",
        "role": "The source network contains the device initiating communication, with traffic leaving through its default gateway.",
        "how": "Devices on this network communicate directly using ARP for local traffic, and send packets to their default gateway for external destinations. The source is where all routed traffic begins its journey Routing is only needed when traffic crosses network boundaries",
        "analogy": "Like a neighborhood where a delivery truck starts its route",
        "fact": "Traffic between two devices on the same network never needs a router",
        "mistake": ""
      },
      {
        "id": "router",
        "name": "Network Router",
        "role": "The router examines each packets destination IP, consults its routing table, and forwards the packet to the next hop.",
        "how": "The router performs a longest prefix match on the destination IP against its routing table containing direct, static, and dynamic routes. Routers are the decision-makers that direct traffic across networks Routers make forwarding decisions one hop at a time",
        "analogy": "Like a GPS navigation system that chooses which road to take",
        "fact": "Routers can update their routing tables dynamically using BGP and OSPF",
        "mistake": ""
      },
      {
        "id": "switch",
        "name": "Network Switch",
        "role": "The switch learns MAC addresses and forwards Ethernet frames only to the specific port that needs them.",
        "how": "Switches build a MAC address table by examining source MAC addresses on incoming frames and forwarding based on destination MAC. Switches enable efficient communication between many devices on a LAN Switches create direct, efficient paths within a network",
        "analogy": "Like a smart mail sorter in an office that puts letters in the right persons mailbox",
        "fact": "Switches operate at Layer 2, while routers operate at Layer 3 of the OSI model",
        "mistake": ""
      },
      {
        "id": "firewall",
        "name": "Network Firewall",
        "role": "The firewall inspects packets entering or leaving the network and allows or blocks them based on rules.",
        "how": "Firewalls can be stateful (tracking connection state) or stateless, and next-generation firewalls add deep packet inspection and intrusion prevention. Firewalls are the first line of defense against network attacks Firewalls use rules to permit or deny traffic based on multiple criteria",
        "analogy": "Like a security guard who checks IDs at the building entrance",
        "fact": "Firewalls have been protecting networks since the late 1980s",
        "mistake": ""
      },
      {
        "id": "destination",
        "name": "Destination Network",
        "role": "The destination networks router receives the incoming packet and forwards it to the specific device.",
        "how": "The destination networks router strips the packet from the WAN interface and forwards it to the internal network via the switch. The destination network is where the data finally arrives and is consumed Reaching the destination network isnt the end the packet still needs to reach the specific device",
        "analogy": "Like the delivery address where a package is dropped off and opened",
        "fact": "The destination networks router also serves as a firewall for incoming traffic",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "At which OSI layer does a router operate?",
        "opts": [
          "Layer 1 (Physical)",
          "Layer 2 (Data Link)",
          "Layer 3 (Network)",
          "Layer 7 (Application)"
        ],
        "a": 2,
        "why": "Routers operate at Layer 3 (Network layer) making forwarding decisions based on IP addresses."
      },
      {
        "q": "At which OSI layer does a switch operate?",
        "opts": [
          "Layer 1",
          "Layer 2",
          "Layer 3",
          "Layer 4"
        ],
        "a": 1,
        "why": "Switches operate at Layer 2 (Data Link layer) forwarding based on MAC addresses."
      },
      {
        "q": "What does a switch use to forward frames?",
        "opts": [
          "IP addresses",
          "MAC addresses",
          "Domain names",
          "Port numbers"
        ],
        "a": 1,
        "why": "Switches use MAC addresses to forward Ethernet frames to the correct port."
      },
      {
        "q": "What is the primary purpose of a firewall?",
        "opts": [
          "Route packets",
          "Filter traffic based on security rules",
          "Connect networks",
          "Amplify signals"
        ],
        "a": 1,
        "why": "Firewalls inspect packets and allow or block them based on configured security rules."
      },
      {
        "q": "What is a stateful firewall?",
        "opts": [
          "Blocks all traffic",
          "Tracks connection state to make filtering decisions",
          "Only filters based on IP",
          "Works at Layer 2"
        ],
        "a": 1,
        "why": "Stateful firewalls track the state of active connections to make informed filtering decisions."
      },
      {
        "q": "What is a next-generation firewall (NGFW)?",
        "opts": [
          "A faster router",
          "Adds deep packet inspection and IPS",
          "A software firewall",
          "A DNS filter"
        ],
        "a": 1,
        "why": "NGFWs combine traditional packet filtering with deep packet inspection and intrusion prevention."
      },
      {
        "q": "What routing protocol is commonly used within an autonomous system?",
        "opts": [
          "BGP",
          "OSPF",
          "RIP",
          "EIGRP"
        ],
        "a": 1,
        "why": "OSPF (Open Shortest Path First) is commonly used as an Interior Gateway Protocol within an AS."
      },
      {
        "q": "What does ARP do?",
        "opts": [
          "Resolves domain names",
          "Maps IP addresses to MAC addresses",
          "Routes packets",
          "Encrypts data"
        ],
        "a": 1,
        "why": "ARP (Address Resolution Protocol) maps IP addresses to MAC addresses on a local network."
      },
      {
        "q": "When does traffic not need routing?",
        "opts": [
          "When it goes to the Internet",
          "When it stays within the same network",
          "When it uses HTTPS",
          "When its UDP"
        ],
        "a": 1,
        "why": "Traffic between devices on the same network is switched, not routed."
      },
      {
        "q": "What does a firewall use to match traffic against rules?",
        "opts": [
          "File names",
          "IP, port, and protocol",
          "User names",
          "Website content"
        ],
        "a": 1,
        "why": "Firewalls filter traffic based on criteria like source/destination IP, port numbers, and protocol."
      }
    ],
    "conns": [
      [
        "source",
        "router"
      ],
      [
        "router",
        "switch"
      ],
      [
        "switch",
        "firewall"
      ],
      [
        "firewall",
        "destination"
      ]
    ]
  },
  {
    "slug": "diagram-09-undersea-cables",
    "title": "Undersea Internet Cables",
    "desc": "The hidden backbone of the global Internet",
    "nodes": [
      {
        "id": "landingstation",
        "name": "Landing Station",
        "role": "Landing stations are facilities on the coast where undersea cables come ashore and connect to terrestrial fiber networks.",
        "how": "Landing stations house equipment that terminates the cable, including power feed equipment and optical line terminals. Landing stations are the bridge between underwater and land-based networks Undersea cables connect to landing stations, not directly to your home",
        "analogy": "Like a seaport where ships dock and unload cargo onto trucks",
        "fact": "There are over 500 active undersea cable landing stations worldwide",
        "mistake": ""
      },
      {
        "id": "cable",
        "name": "Undersea Fiber Optic Cable",
        "role": "The cable contains multiple fiber pairs, each carrying laser light pulses encoded with data, surrounded by layers of armor.",
        "how": "Modern cables use dense wavelength division multiplexing to send multiple colors of light through each fiber, with repeaters every 50-80 km. Undersea cables carry over 95 percent of all international Internet traffic Undersea cables are still the backbone of global connectivity",
        "analogy": "Like a super-fast underwater highway for data traveling at the speed of light",
        "fact": "The first transatlantic cable in 1858 could transmit just 1 word per 2 minutes",
        "mistake": ""
      },
      {
        "id": "repeater",
        "name": "Optical Repeater",
        "role": "Repeaters amplify the weakening light signal so data can travel thousands of kilometers.",
        "how": "Repeaters contain erbium-doped fiber amplifiers that use laser pumping to boost signal strength for multiple wavelength channels. Without repeaters, light signals would fade after a few hundred kilometers Repeaters allow undersea cables to span entire oceans",
        "analogy": "Like rest stops along a highway where drivers refuel for the next leg",
        "fact": "A single cable can have over 100 repeaters spaced 50-80 km apart",
        "mistake": ""
      },
      {
        "id": "buoy",
        "name": "Navigation Buoy",
        "role": "Buoys mark the path of undersea cables and alert ships to avoid anchoring in cable areas.",
        "how": "Buoys are placed along the cable route near shorelines to visually mark the cable path, regulated by international maritime laws. Ship anchors and fishing trawlers are the biggest threat to undersea cables Cables need protection from human activity, especially in shallow waters",
        "analogy": "Like warning signs posted near underground gas lines to prevent digging",
        "fact": "Over 100 cable breaks happen each year, mostly from ship anchors and fishing",
        "mistake": ""
      },
      {
        "id": "data",
        "name": "Transmitted Data",
        "role": "Data in the form of light pulses travels through fiber at nearly the speed of light.",
        "how": "Data is encoded as laser light pulses using phase-shift keying or quadrature amplitude modulation through multiple wavelengths. This data is the reason the global Internet exists Every international website visit likely travels through an undersea cable",
        "analogy": "Like all conversations happening simultaneously through a massive fiber-optic line",
        "fact": "A single cable pair can carry 100 million HD movies simultaneously",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What percentage of international Internet traffic travels through undersea cables?",
        "opts": [
          "About 50 percent",
          "About 75 percent",
          "Over 95 percent",
          "100 percent"
        ],
        "a": 2,
        "why": "Undersea cables carry over 95 percent of all international Internet traffic."
      },
      {
        "q": "How fast does light travel through fiber optic cable?",
        "opts": [
          "300,000 km/s (speed of light in vacuum)",
          "About 200,000 km/s",
          "About 100,000 km/s",
          "About 50,000 km/s"
        ],
        "a": 1,
        "why": "Light in fiber travels at about 200,000 km/s due to the refractive index of glass."
      },
      {
        "q": "What technology allows multiple data streams through one fiber?",
        "opts": [
          "Packet switching",
          "DWDM (Dense Wavelength Division Multiplexing)",
          "Time division",
          "Frequency hopping"
        ],
        "a": 1,
        "why": "DWDM sends multiple colors (wavelengths) of light through a single fiber simultaneously."
      },
      {
        "q": "How often are repeaters placed along undersea cables?",
        "opts": [
          "Every 10 km",
          "Every 50-80 km",
          "Every 500 km",
          "Every 1,000 km"
        ],
        "a": 1,
        "why": "Repeaters are spaced every 50-80 km to amplify the weakening optical signal."
      },
      {
        "q": "What is the biggest cause of undersea cable damage?",
        "opts": [
          "Underwater earthquakes",
          "Ship anchors and fishing",
          "Saltwater corrosion",
          "Shark bites"
        ],
        "a": 1,
        "why": "Ship anchors and fishing trawlers cause over 100 cable breaks each year."
      },
      {
        "q": "When was the first transatlantic telegraph cable laid?",
        "opts": [
          "1845",
          "1858",
          "1901",
          "1920"
        ],
        "a": 1,
        "why": "The first transatlantic cable was laid in 1858, transmitting just 1 word per 2 minutes."
      },
      {
        "q": "What material amplifies the signal in optical repeaters?",
        "opts": [
          "Silicon",
          "Erbium-doped fiber",
          "Copper wire",
          "Ruby crystal"
        ],
        "a": 1,
        "why": "Erbium-doped fiber amplifiers (EDFAs) use laser pumping to boost signal strength."
      },
      {
        "q": "How many active undersea cable landing stations are there worldwide?",
        "opts": [
          "About 100",
          "About 250",
          "Over 500",
          "Over 1,000"
        ],
        "a": 2,
        "why": "There are over 500 active undersea cable landing stations worldwide."
      },
      {
        "q": "What does a navigation buoy do?",
        "opts": [
          "Transmits data",
          "Marks cable locations to warn ships",
          "Generates power",
          "Monitors water temperature"
        ],
        "a": 1,
        "why": "Buoys visually mark cable paths and alert ships to avoid anchoring in those areas."
      },
      {
        "q": "What protects undersea cables near shore?",
        "opts": [
          "Floating on the surface",
          "Buried under the seabed",
          "Suspended above the ocean floor",
          "Encased in concrete"
        ],
        "a": 1,
        "why": "Near shore, cables are buried under the seabed to protect them from ship anchors and fishing."
      }
    ],
    "conns": [
      [
        "landingstation",
        "cable"
      ],
      [
        "cable",
        "repeater"
      ],
      [
        "repeater",
        "buoy"
      ],
      [
        "buoy",
        "data"
      ]
    ]
  },
  {
    "slug": "diagram-10-data-center",
    "title": "Data Centers",
    "desc": "The physical homes of the Internet",
    "nodes": [
      {
        "id": "rack",
        "name": "Server Rack",
        "role": "A standard 42U rack houses multiple servers stacked vertically with organized cabling and power distribution.",
        "how": "Standard 19-inch racks use U units (1U=1.75 inches) and include power distribution units, cable management arms, and front/rear doors. Racks maximize space efficiency in data centers Racks standardize the layout and cooling of data center equipment",
        "analogy": "Like a multi-story parking garage for computer servers",
        "fact": "A fully loaded rack can weigh over 2,000 pounds",
        "mistake": ""
      },
      {
        "id": "server",
        "name": "Data Center Server",
        "role": "Servers are blade or rack-mount computers designed for continuous operation with redundant power and remote management.",
        "how": "Data center servers have dual power supplies, out-of-band management, and hot-swappable components, running virtualization software. Servers are the workhorses that power all cloud services and websites Data center servers are designed for density, efficiency, and uptime",
        "analogy": "Like an industrial-grade computer that never sleeps",
        "fact": "Googles data centers contain millions of servers working together",
        "mistake": ""
      },
      {
        "id": "cooling",
        "name": "Cooling System",
        "role": "Cooling systems use chilled water, air handlers, and precision AC to maintain optimal temperatures.",
        "how": "Hot aisle/cold aisle containment separates intake and exhaust air, and some centers use direct-to-chip liquid cooling or immersion cooling. Without cooling, servers would overheat and fail within minutes Cooling is one of the biggest operational costs in a data center",
        "analogy": "Like an air conditioning system for a stadium full of running athletes",
        "fact": "Data centers consume about 1 percent of all global electricity, with 40 percent going to cooling",
        "mistake": ""
      },
      {
        "id": "power",
        "name": "Power Infrastructure",
        "role": "Power systems include utility feeds, backup generators, UPS batteries, and PDU units.",
        "how": "Power enters at medium voltage, UPS provides battery power for 5-15 minutes until generators start, then PDUs distribute to racks. Data centers must stay online even during grid power failures Redundant power systems ensure data centers never go offline",
        "analogy": "Like a hospital with backup generators that keep life support running",
        "fact": "A large data center can consume as much power as a small city of 50,000 homes",
        "mistake": ""
      },
      {
        "id": "firewall",
        "name": "Data Center Firewall",
        "role": "Enterprise firewalls inspect all traffic entering and leaving the data center.",
        "how": "NGFWs combine traditional packet filtering with intrusion prevention and application awareness, deployed in redundant pairs. Data centers are prime targets for cyber attacks Data center firewalls are far more powerful than home or office firewalls",
        "analogy": "Like the security checkpoint at a military base",
        "fact": "Enterprise firewalls can inspect traffic at speeds of 100 Gbps or more",
        "mistake": ""
      },
      {
        "id": "backup",
        "name": "Backup Systems",
        "role": "Backup systems regularly copy data to separate storage for recovery from data loss or disasters.",
        "how": "Strategies include full, incremental, and differential backups with deduplication and replication to geographically distant centers. Backups protect against data loss from hardware failure, human error, or disasters Regular backups must be tested through actual restoration",
        "analogy": "Like having a spare key stored at a friends place across town",
        "fact": "Many data centers follow the 3-2-1 backup rule",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What does a 42U server rack measure in height?",
        "opts": [
          "42 inches",
          "42U (1U = 1.75 inches)",
          "42 centimeters",
          "42 feet"
        ],
        "a": 1,
        "why": "1U equals 1.75 inches, so a 42U rack is 73.5 inches tall."
      },
      {
        "q": "What percentage of data center electricity goes to cooling?",
        "opts": [
          "About 10 percent",
          "About 25 percent",
          "About 40 percent",
          "About 60 percent"
        ],
        "a": 2,
        "why": "Approximately 40 percent of data center energy consumption is for cooling systems."
      },
      {
        "q": "What is hot aisle/cold aisle containment?",
        "opts": [
          "A type of server",
          "A cooling arrangement separating intake and exhaust air",
          "A cable management system",
          "A security protocol"
        ],
        "a": 1,
        "why": "Hot aisle/cold aisle containment separates cool intake air from hot exhaust air to improve cooling efficiency."
      },
      {
        "q": "How long do UPS batteries typically power a data center?",
        "opts": [
          "Seconds",
          "5-15 minutes",
          "1-2 hours",
          "24 hours"
        ],
        "a": 1,
        "why": "UPS batteries provide power for 5-15 minutes, bridging the gap until generators start."
      },
      {
        "q": "What is the 3-2-1 backup rule?",
        "opts": [
          "3 copies, 2 locations, 1 week",
          "3 copies, 2 media types, 1 off-site",
          "3 backups, 2 servers, 1 network",
          "3 days, 2 tests, 1 recovery"
        ],
        "a": 1,
        "why": "3 copies of data, on 2 different media types, with 1 copy stored off-site."
      },
      {
        "q": "What is out-of-band server management?",
        "opts": [
          "Managing via the internet",
          "Remote management independent of the OS",
          "Backup management",
          "Cooling management"
        ],
        "a": 1,
        "why": "Out-of-band management (iLO, iDRAC) allows remote server control independent of the operating system."
      },
      {
        "q": "What is immersion cooling?",
        "opts": [
          "Cooling with fans",
          "Submerging servers in non-conductive liquid",
          "Using ice water",
          "Air conditioning"
        ],
        "a": 1,
        "why": "Immersion cooling submerges servers in dielectric fluid that absorbs heat directly from components."
      },
      {
        "q": "What speed can enterprise firewalls inspect?",
        "opts": [
          "1 Gbps",
          "10 Gbps",
          "100 Gbps or more",
          "1 Tbps"
        ],
        "a": 2,
        "why": "Enterprise firewalls can inspect traffic at 100 Gbps or more."
      },
      {
        "q": "What is PUE?",
        "opts": [
          "Power Usage Effectiveness",
          "Processor Unit Efficiency",
          "Peak Usage Energy",
          "Performance Under Evaluation"
        ],
        "a": 0,
        "why": "PUE (Power Usage Effectiveness) measures data center energy efficiency."
      },
      {
        "q": "How much power does a large data center consume?",
        "opts": [
          "Like a large house",
          "Like a small factory",
          "Like a small city of 50,000 homes",
          "Like a skyscraper"
        ],
        "a": 2,
        "why": "A large data center can consume as much power as a small city of 50,000 homes."
      }
    ],
    "conns": [
      [
        "rack",
        "server"
      ],
      [
        "server",
        "cooling"
      ],
      [
        "cooling",
        "power"
      ],
      [
        "power",
        "firewall"
      ],
      [
        "firewall",
        "backup"
      ]
    ]
  },
  {
    "slug": "diagram-11-webpage-journey",
    "title": "The Journey of a Webpage",
    "desc": "Putting it all together — a single request, end to end",
    "nodes": [
      {
        "id": "browser",
        "name": "Web Browser",
        "role": "The browser initiates the request, manages the connection, and renders the page.",
        "how": "The browser parses the URL, performs DNS, opens a TCP connection, does TLS handshake, sends HTTP request, and renders the streaming response. The browser is the starting point and the final display of every web journey The browser orchestrates the entire process from request to display",
        "analogy": "Like a chef who orders ingredients and then prepares the meal",
        "fact": "Modern browsers run multiple processes for security",
        "mistake": ""
      },
      {
        "id": "dnsserver",
        "name": "DNS Server",
        "role": "DNS resolves the domain name to an IP address so the browser knows where to connect.",
        "how": "The recursive resolver navigates the DNS hierarchy: root, TLD, and authoritative servers, caching results according to TTL values. Without DNS, the browser wouldnt know which server to connect to DNS is the very first step in every webpage request",
        "analogy": "Like asking a directory service for a companys address",
        "fact": "DNS resolution typically takes 20-120 milliseconds",
        "mistake": ""
      },
      {
        "id": "cdn",
        "name": "Content Delivery Network",
        "role": "CDNs store copies of static assets at edge servers worldwide for fast delivery.",
        "how": "CDN edge servers use anycast DNS to route users to the nearest server, serving cached content or fetching from origin on cache miss. CDNs dramatically reduce page load times by minimizing data travel distance CDNs make the web faster by putting content closer to users",
        "analogy": "Like having local warehouses stocked with popular products instead of shipping from one central factory",
        "fact": "Cloudflares CDN serves about 20 percent of all websites on the Internet",
        "mistake": ""
      },
      {
        "id": "origin",
        "name": "Origin Server",
        "role": "The origin server is the primary server where the websites files live.",
        "how": "The origin runs web server software, generates dynamic content with application code, and connects to databases to assemble the final page. The origin server is the definitive source of truth for all website content CDNs and caches all serve content originally sourced from the origin server",
        "analogy": "Like the main kitchen in a restaurant chain where recipes are developed",
        "fact": "Origin servers typically run behind load balancers",
        "mistake": ""
      },
      {
        "id": "tcp",
        "name": "TCP Connection",
        "role": "TCP establishes a reliable, ordered connection between browser and server.",
        "how": "Uses a three-way handshake (SYN, SYN-ACK, ACK), sequence numbers to order packets, and the sliding window protocol for flow control. TCP ensures all webpage data arrives complete and in the correct order TCP provides reliable, ordered delivery that HTTP depends on",
        "analogy": "Like a phone call where both parties confirm they hear each other",
        "fact": "TCP was designed to survive a nuclear war as part of ARPANET",
        "mistake": ""
      },
      {
        "id": "render",
        "name": "Page Rendering",
        "role": "The rendering engine converts HTML, CSS, and JavaScript into the visual webpage.",
        "how": "The browser builds DOM tree from HTML, CSSOM from CSS, combines into render tree, calculates layout, and paints pixels to the screen. Rendering is what transforms code into an interactive visual experience Rendering is a complex multi-step process that happens progressively",
        "analogy": "Like an architects blueprint being constructed into a physical building",
        "fact": "The first render can happen in as little as 50ms",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What is the first step a browser takes when loading a webpage?",
        "opts": [
          "Opens TCP connection",
          "Performs DNS lookup",
          "Sends HTTP GET",
          "Renders HTML"
        ],
        "a": 1,
        "why": "The browser first performs DNS lookup to resolve the domain to an IP address."
      },
      {
        "q": "What does TCP use to establish a connection?",
        "opts": [
          "Two-way handshake",
          "Three-way handshake",
          "Four-way handshake",
          "Broadcast"
        ],
        "a": 1,
        "why": "TCP uses a three-way handshake: SYN, SYN-ACK, ACK."
      },
      {
        "q": "How does a CDN speed up webpage loading?",
        "opts": [
          "Compresses files",
          "Serves from servers close to the user",
          "Encrypts data faster",
          "Uses faster DNS"
        ],
        "a": 1,
        "why": "CDNs serve content from edge servers geographically close to the user, reducing latency."
      },
      {
        "q": "What is the difference between CDN and origin server?",
        "opts": [
          "CDN is faster, origin is slower",
          "CDN caches content, origin is the source of truth",
          "CDN is for images only",
          "They are the same"
        ],
        "a": 1,
        "why": "CDNs cache copies of content from the origin server to serve it faster to users."
      },
      {
        "q": "What does TTFB measure?",
        "opts": [
          "Total Transfer File Bytes",
          "Time To First Byte",
          "Time To Full Buffer",
          "Total Time Before First"
        ],
        "a": 1,
        "why": "TTFB measures the time between the request and the first byte of the response."
      },
      {
        "q": "What is the DOM tree?",
        "opts": [
          "A database structure",
          "The parsed HTML structure the browser builds",
          "A network topology",
          "A CSS framework"
        ],
        "a": 1,
        "why": "The DOM (Document Object Model) tree is the parsed HTML structure the browser builds internally."
      },
      {
        "q": "What is the CSSOM?",
        "opts": [
          "A CSS framework",
          "CSS Object Model built by the browser from stylesheets",
          "A styling tool",
          "A preprocessor"
        ],
        "a": 1,
        "why": "The CSSOM (CSS Object Model) is built from CSS rules and combined with the DOM for rendering."
      },
      {
        "q": "How long can first paint take from receiving HTML?",
        "opts": [
          "Instantly",
          "As little as 50ms",
          "About 500ms",
          "About 2 seconds"
        ],
        "a": 1,
        "why": "The first render can happen in as little as 50ms after receiving the first HTML bytes."
      },
      {
        "q": "What protocol does HTTPS use for security?",
        "opts": [
          "SSL/TLS",
          "IPsec",
          "SSH",
          "PGP"
        ],
        "a": 0,
        "why": "HTTPS uses SSL/TLS (Transport Layer Security) for encrypted communication."
      },
      {
        "q": "What is the TCP sliding window used for?",
        "opts": [
          "Error correction",
          "Flow control",
          "Encryption",
          "Authentication"
        ],
        "a": 1,
        "why": "The sliding window protocol manages flow control, preventing the sender from overwhelming the receiver."
      }
    ],
    "conns": [
      [
        "browser",
        "dnsserver"
      ],
      [
        "dnsserver",
        "cdn"
      ],
      [
        "cdn",
        "origin"
      ],
      [
        "origin",
        "tcp"
      ],
      [
        "tcp",
        "render"
      ]
    ]
  },
  {
    "slug": "diagram-12-route-redundancy",
    "title": "Why the Internet Is Reliable",
    "desc": "Route redundancy — so failure is not fatal",
    "nodes": [
      {
        "id": "fiber",
        "name": "Fiber Optic Connection",
        "role": "Fiber optic cables transmit data as pulses of laser light through glass fibers for fast and reliable connections.",
        "how": "Fiber uses single-mode or multi-mode glass fibers with laser transceivers, offering symmetrical gigabit speeds and immunity to EMI. Fiber is the gold standard for Internet speed and reliability Fiber provides symmetrical upload and download speeds",
        "analogy": "Like a superhighway compared to a winding country road",
        "fact": "Fiber can carry data for over 40 miles without signal degradation",
        "mistake": ""
      },
      {
        "id": "satellite",
        "name": "Satellite Internet",
        "role": "Satellite Internet transmits data between ground stations and orbiting satellites for remote area coverage.",
        "how": "LEO satellites orbit at 550km with near-terrestrial latency, using phased-array antennas that track satellites as they move. Satellites bring Internet to places where laying cables is impossible Satellite Internet is critical for bridging the digital divide",
        "analogy": "Like a cell tower in space, beaming signals down to Earth",
        "fact": "Starlink has over 5,000 satellites in low Earth orbit",
        "mistake": ""
      },
      {
        "id": "cellular",
        "name": "Cellular Network",
        "role": "Cellular networks divide areas into cells, each served by a tower, providing mobile Internet.",
        "how": "Cellular technology evolved from 1G to 5G, with each cell tower connecting to a mobile switching center and the Internet backbone. Cellular Internet enables connectivity on the go without wires Cellular provides mobile Internet but can be affected by signal strength",
        "analogy": "Like a honeycomb pattern where each cell has its own tower",
        "fact": "5G can achieve speeds over 10 Gbps in ideal conditions",
        "mistake": ""
      },
      {
        "id": "backup",
        "name": "Backup Connection",
        "role": "A backup connection automatically takes over if the main connection goes down.",
        "how": "Backup connections can be active-active or active-passive, with automatic failover via protocols like BGP or VRRP. Backup connections prevent downtime when primary infrastructure fails Redundant connections are essential for business continuity",
        "analogy": "Like a spare tire that gets you back on the road after a flat",
        "fact": "Many businesses use SD-WAN to automatically switch between connections",
        "mistake": ""
      },
      {
        "id": "mesh",
        "name": "Mesh Network",
        "role": "In a mesh network, every node connects to multiple others for path redundancy.",
        "how": "Full mesh connects every node to every other node, and routing protocols automatically discover available paths and route around failures. Mesh networks have no single point of failure Mesh networking provides exceptional reliability through path redundancy",
        "analogy": "Like a spider web where cutting one strand doesnt collapse the whole structure",
        "fact": "The Internet itself is designed as a giant mesh network",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "Why is fiber optic considered the gold standard for Internet?",
        "opts": [
          "Its cheapest",
          "It offers symmetrical gigabit speeds and reliability",
          "Its wireless",
          "It works everywhere"
        ],
        "a": 1,
        "why": "Fiber provides symmetrical high speeds, long-distance capability, and immunity to interference."
      },
      {
        "q": "What is the main advantage of LEO satellite Internet over traditional satellite?",
        "opts": [
          "Lower cost",
          "Much lower latency (20-40ms vs 600+ms)",
          "Higher bandwidth",
          "More channels"
        ],
        "a": 1,
        "why": "LEO satellites at 550km reduce latency dramatically compared to geostationary satellites at 35,000km."
      },
      {
        "q": "How does 5G compare to 4G in terms of speed?",
        "opts": [
          "Same speed",
          "Slower than 4G",
          "Up to 10 Gbps vs ~100 Mbps",
          "5G is always slower"
        ],
        "a": 2,
        "why": "5G can achieve speeds over 10 Gbps in ideal conditions, compared to 4Gs ~100 Mbps."
      },
      {
        "q": "What is a backup connection used for?",
        "opts": [
          "Increasing speed",
          "Automatic failover when primary connection fails",
          "Reducing costs",
          "Adding more devices"
        ],
        "a": 1,
        "why": "Backup connections automatically take over if the primary connection goes down."
      },
      {
        "q": "What protocol enables automatic failover between connections?",
        "opts": [
          "HTTP",
          "BGP or VRRP",
          "DNS",
          "TCP"
        ],
        "a": 1,
        "why": "BGP and VRRP are protocols that enable automatic failover between network connections."
      },
      {
        "q": "What is SD-WAN?",
        "opts": [
          "A type of fiber",
          "Software-defined networking for WAN connections",
          "A satellite technology",
          "A DNS service"
        ],
        "a": 1,
        "why": "SD-WAN intelligently routes traffic across multiple connections, automatically switching between them."
      },
      {
        "q": "What is unique about a full mesh network?",
        "opts": [
          "Uses one central node",
          "Every node connects to every other node",
          "Only wireless",
          "Only fiber"
        ],
        "a": 1,
        "why": "In a full mesh network, every node connects directly to every other node for maximum redundancy."
      },
      {
        "q": "What happens if one node fails in a mesh network?",
        "opts": [
          "The network stops",
          "Traffic reroutes around the failed node",
          "All traffic is lost",
          "The node is replaced automatically"
        ],
        "a": 1,
        "why": "Routing protocols automatically discover and route around failed nodes in a mesh network."
      },
      {
        "q": "Why is the Internet described as a mesh network?",
        "opts": [
          "It has one central point",
          "It has redundant paths between networks",
          "Its wireless",
          "Its all fiber"
        ],
        "a": 1,
        "why": "The Internet has multiple redundant paths between networks, so traffic can be rerouted around failures."
      },
      {
        "q": "What is active-active failover?",
        "opts": [
          "Both connections are used simultaneously",
          "One connection is inactive",
          "Connections alternate every minute",
          "Only backup is used"
        ],
        "a": 0,
        "why": "In active-active failover, both connections handle traffic simultaneously, providing load balancing and redundancy."
      }
    ],
    "conns": [
      [
        "fiber",
        "satellite"
      ],
      [
        "satellite",
        "cellular"
      ],
      [
        "cellular",
        "backup"
      ],
      [
        "backup",
        "mesh"
      ]
    ]
  },
  {
    "slug": "diagram-13-cloud-computing",
    "title": "Cloud Computing",
    "desc": "What \"the cloud\" really is and why it matters",
    "nodes": [
      {
        "id": "saas",
        "name": "Software as a Service",
        "role": "SaaS provides ready-to-use applications accessed through a browser without installation.",
        "how": "SaaS applications run on the providers infrastructure, with the provider handling maintenance, security, and scaling via multi-tenancy. SaaS eliminates software installation, maintenance, and upgrade hassles With SaaS, you use the software but dont manage the underlying infrastructure",
        "analogy": "Like renting a fully furnished apartment instead of buying and furnishing your own",
        "fact": "Google Workspace and Microsoft 365 together have over 5 billion users",
        "mistake": ""
      },
      {
        "id": "paas",
        "name": "Platform as a Service",
        "role": "PaaS provides runtime environments and tools for developers to build and deploy applications.",
        "how": "PaaS platforms provide managed runtimes, databases, auto-scaling, load balancing, and CI/CD pipelines. PaaS accelerates development by removing infrastructure management overhead PaaS abstracts away servers, OS, and middleware",
        "analogy": "Like a fully equipped commercial kitchen where chefs just cook",
        "fact": "Heroku pioneered PaaS by letting developers deploy apps with a single git push",
        "mistake": ""
      },
      {
        "id": "iaas",
        "name": "Infrastructure as a Service",
        "role": "IaaS provides virtualized computing resources like servers, storage, and networking on demand.",
        "how": "IaaS offers virtual machines with configurable CPU, RAM, and storage that can scale in minutes with pay-as-you-go billing. IaaS replaces physical data centers with instantly available virtual infrastructure IaaS gives the most control but also the most management responsibility",
        "analogy": "Like renting raw land and building your own house",
        "fact": "AWS EC2 launched in 2006 and changed how companies buy computing",
        "mistake": ""
      },
      {
        "id": "public",
        "name": "Public Cloud",
        "role": "Public cloud resources are hosted on the providers premises and shared across organizations.",
        "how": "Providers own massive data centers globally with multi-tenant resources and strong virtual isolation between customers. Public cloud offers massive scale and economies of scale Public cloud provides unlimited on-demand resources with pay-as-you-go pricing",
        "analogy": "Like riding a public bus that many people share",
        "fact": "AWS offers over 200 services and generates over $80 billion in annual revenue",
        "mistake": ""
      },
      {
        "id": "private",
        "name": "Private Cloud",
        "role": "Private cloud provides self-service and scalability on dedicated infrastructure for one organization.",
        "how": "Private cloud uses virtualization and orchestration on dedicated hardware, providing self-service provisioning and automation. Private cloud offers greater control and compliance for sensitive data Private cloud is chosen for security, compliance, or regulatory requirements",
        "analogy": "Like owning your own car instead of using a ride-sharing service",
        "fact": "OpenStack is the most popular open-source private cloud platform",
        "mistake": ""
      },
      {
        "id": "hybrid",
        "name": "Hybrid Cloud",
        "role": "Hybrid cloud combines public and private cloud for workload portability.",
        "how": "Requires VPN or dedicated connections between environments, with orchestration tools managing workloads across both. Hybrid cloud offers flexibility of public cloud with control of private Hybrid cloud allows bursting to public cloud during peak demand",
        "analogy": "Like having a home kitchen and ordering from restaurants when needed",
        "fact": "Over 80 percent of enterprises use a hybrid cloud strategy",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What is SaaS?",
        "opts": [
          "Servers as a Service",
          "Software as a Service",
          "Storage as a Service",
          "Security as a Service"
        ],
        "a": 1,
        "why": "SaaS (Software as a Service) delivers fully functional applications over the Internet."
      },
      {
        "q": "How many users do Google Workspace and Microsoft 365 serve?",
        "opts": [
          "About 500 million",
          "About 1 billion",
          "Over 5 billion",
          "About 10 billion"
        ],
        "a": 2,
        "why": "Google Workspace and Microsoft 365 together have over 5 billion users."
      },
      {
        "q": "What does PaaS provide that IaaS doesnt?",
        "opts": [
          "Virtual machines",
          "Managed runtime and database services",
          "Physical servers",
          "Network infrastructure"
        ],
        "a": 1,
        "why": "PaaS provides managed runtimes, databases, and development tools on top of infrastructure."
      },
      {
        "q": "What does IaaS stand for?",
        "opts": [
          "Internet as a Service",
          "Infrastructure as a Service",
          "Integration as a Service",
          "Interface as a Service"
        ],
        "a": 1,
        "why": "IaaS provides virtualized computing resources like servers, storage, and networking."
      },
      {
        "q": "When did AWS EC2 launch?",
        "opts": [
          "2002",
          "2006",
          "2010",
          "2014"
        ],
        "a": 1,
        "why": "AWS EC2 launched in 2006, revolutionizing how companies provision computing resources."
      },
      {
        "q": "What distinguishes public cloud from private cloud?",
        "opts": [
          "Public is slower",
          "Public is shared across organizations, private is dedicated",
          "Public is on-premises",
          "Private is cheaper"
        ],
        "a": 1,
        "why": "Public cloud resources are shared across many organizations, while private cloud is dedicated to one."
      },
      {
        "q": "What percentage of enterprises use hybrid cloud?",
        "opts": [
          "About 20 percent",
          "About 50 percent",
          "Over 80 percent",
          "About 95 percent"
        ],
        "a": 2,
        "why": "Over 80 percent of enterprises use a hybrid cloud strategy combining public and private cloud."
      },
      {
        "q": "What is cloud bursting?",
        "opts": [
          "A security attack",
          "Using public cloud during peak demand while keeping baseline on private",
          "Deleting unused resources",
          "Upgrading cloud services"
        ],
        "a": 1,
        "why": "Cloud bursting uses public cloud resources during peak demand while keeping baseline workloads on private cloud."
      },
      {
        "q": "What is OpenStack?",
        "opts": [
          "A SaaS application",
          "An open-source private cloud platform",
          "A cloud storage service",
          "A database service"
        ],
        "a": 1,
        "why": "OpenStack is the most popular open-source platform for building private clouds."
      },
      {
        "q": "How many services does AWS offer?",
        "opts": [
          "About 50",
          "About 100",
          "Over 200",
          "About 500"
        ],
        "a": 2,
        "why": "AWS offers over 200 cloud services, from computing and storage to AI and IoT."
      }
    ],
    "conns": [
      [
        "saas",
        "paas"
      ],
      [
        "paas",
        "iaas"
      ],
      [
        "iaas",
        "public"
      ],
      [
        "public",
        "private"
      ],
      [
        "private",
        "hybrid"
      ]
    ]
  },
  {
    "slug": "diagram-14-internet-safety",
    "title": "Internet Safety Basics",
    "desc": "Staying safe — the final chapter of Module 1",
    "nodes": [
      {
        "id": "firewall",
        "name": "Software Firewall",
        "role": "A firewall examines data packets and blocks those that dont meet security rules.",
        "how": "Software firewalls inspect traffic at the application layer and can block programs from accessing the Internet using rules based on ports and protocols. Firewalls are your first shield against hackers and malicious traffic A firewall is essential for blocking unauthorized access to your computer",
        "analogy": "Like a bouncer at a club checking IDs and only letting authorized people in",
        "fact": "Windows has included a built-in firewall since XP SP2",
        "mistake": ""
      },
      {
        "id": "encryption",
        "name": "Encryption",
        "role": "Encryption scrambles data so only authorized parties can read it using cryptographic keys.",
        "how": "Symmetric encryption (AES) uses one key, while asymmetric (RSA) uses public-private key pairs. TLS uses both for secure web connections. Encryption protects your private data even if its intercepted Always look for HTTPS to ensure your data is encrypted in transit",
        "analogy": "Like writing a letter in a secret code that only the recipient can decode",
        "fact": "End-to-end encryption means even the service provider cant read your messages",
        "mistake": ""
      },
      {
        "id": "vpn",
        "name": "Virtual Private Network",
        "role": "A VPN creates an encrypted tunnel between your device and a remote server, masking your IP.",
        "how": "VPNs create an encrypted tunnel using OpenVPN, WireGuard, or IPsec, encrypting all traffic and routing it through the VPN server. VPNs protect your privacy on public Wi-Fi and hide your activity from your ISP A VPN encrypts all your traffic but you must trust the VPN provider",
        "analogy": "Like a private, enclosed walkway that protects you from view",
        "fact": "VPNs were originally invented to connect corporate offices securely",
        "mistake": ""
      },
      {
        "id": "antivirus",
        "name": "Antivirus Software",
        "role": "Antivirus detects, prevents, and removes malicious software from your computer.",
        "how": "Antivirus uses signature-based detection, heuristic analysis, and machine learning with real-time protection scanning files when accessed. Antivirus protects against malware that can steal data, encrypt files, or take over your system Antivirus is essential but safe browsing habits matter too",
        "analogy": "Like an immune system that identifies and neutralizes invading pathogens",
        "fact": "The first antivirus was created in 1987 to fight the Brain virus",
        "mistake": ""
      },
      {
        "id": "auth",
        "name": "Authentication",
        "role": "Authentication verifies your identity using passwords, biometrics, or security keys.",
        "how": "Single-factor uses passwords, two-factor adds something you have (phone) or something you are (fingerprint). Authentication prevents unauthorized access to your accounts and data Multi-factor authentication is the single most effective security measure",
        "analogy": "Like showing your ID card and entering a PIN to access a secure building",
        "fact": "The most common password is still 123456",
        "mistake": ""
      },
      {
        "id": "backup",
        "name": "Data Backup",
        "role": "Backups save copies of your files to recover from data loss or ransomware.",
        "how": "Backup strategies include full, incremental, and differential backups with deduplication and off-site cloud storage. Backups are your last defense against ransomware, hardware failure, and accidental deletion Follow the 3-2-1 rule: 3 copies, 2 different media, 1 off-site",
        "analogy": "Like making photocopies of important documents and storing them in a safe place",
        "fact": "Ransomware attacks increased by 300 percent in recent years",
        "mistake": ""
      }
    ],
    "quiz": [
      {
        "q": "What is the primary purpose of a firewall?",
        "opts": [
          "Speed up Internet",
          "Block unauthorized access and malicious traffic",
          "Encrypt data",
          "Create backups"
        ],
        "a": 1,
        "why": "Firewalls examine packets and block those that dont meet security rules to prevent unauthorized access."
      },
      {
        "q": "What does encryption do to data?",
        "opts": [
          "Compresses it",
          "Scrambles it so only authorized parties can read it",
          "Deletes it",
          "Copies it"
        ],
        "a": 1,
        "why": "Encryption transforms readable data into unreadable ciphertext that requires a key to decrypt."
      },
      {
        "q": "What protocol ensures HTTPS traffic is encrypted?",
        "opts": [
          "HTTP",
          "SSL/TLS",
          "FTP",
          "SMTP"
        ],
        "a": 1,
        "why": "HTTPS uses SSL/TLS (Transport Layer Security) to encrypt all traffic between browser and server."
      },
      {
        "q": "What is End-to-End Encryption (E2EE)?",
        "opts": [
          "Only the endpoints can decrypt the data",
          "The server can read your messages",
          "Encryption at rest only",
          "Partial encryption"
        ],
        "a": 0,
        "why": "With E2EE, even the service provider cannot read your messages only the sender and recipient."
      },
      {
        "q": "What does a VPN hide from your ISP?",
        "opts": [
          "Nothing",
          "Your browsing activity and IP address",
          "Your passwords",
          "Your files"
        ],
        "a": 1,
        "why": "A VPN encrypts all your traffic and masks your IP address, hiding your activity from your ISP."
      },
      {
        "q": "What is multi-factor authentication?",
        "opts": [
          "Using multiple passwords",
          "Using two or more verification methods",
          "Having multiple accounts",
          "Using fingerprint only"
        ],
        "a": 1,
        "why": "MFA uses two or more factors: something you know, something you have, or something you are."
      },
      {
        "q": "What is the most common password according to studies?",
        "opts": [
          "password",
          "123456",
          "admin",
          "letmein"
        ],
        "a": 1,
        "why": "The most common password is still 123456, used by millions of people worldwide."
      },
      {
        "q": "What does antivirus software use to detect known malware?",
        "opts": [
          "Random scanning",
          "Signature databases and heuristic analysis",
          "User reports",
          "File size"
        ],
        "a": 1,
        "why": "Antivirus uses signature databases of known malware and heuristic analysis to detect threats."
      },
      {
        "q": "What is the 3-2-1 backup rule?",
        "opts": [
          "3 backups in 2 days, 1 location",
          "3 copies, 2 media types, 1 off-site",
          "3 files, 2 folders, 1 drive",
          "3 users, 2 admins, 1 backup"
        ],
        "a": 1,
        "why": "3 copies of data on 2 different media types with 1 copy stored off-site."
      },
      {
        "q": "What was the first antivirus program created to fight?",
        "opts": [
          "The ILOVEYOU worm",
          "The Brain virus",
          "The Melissa virus",
          "The Morris worm"
        ],
        "a": 1,
        "why": "The first antivirus program was created in 1987 to fight the Brain virus."
      }
    ],
    "conns": [
      [
        "firewall",
        "encryption"
      ],
      [
        "encryption",
        "vpn"
      ],
      [
        "vpn",
        "antivirus"
      ],
      [
        "antivirus",
        "auth"
      ],
      [
        "auth",
        "backup"
      ]
    ]
  }
];
