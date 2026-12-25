import { createBlockInstance } from "../core/block-factory.js";
import { createId } from "../core/ids.js";
import { PROJECT_SCHEMA_VERSION } from "../core/serializer.js";
import { assertSafeProjectFilePath } from "../core/project-paths.js";

export function createBaseProject({ name = "Untitled Project", kind = "web" } = {}) {
  const now = new Date().toISOString();
  const files = kind === "python"
    ? [createFile("main.py", "python")]
    : [createFile("index.html", "html"), createFile("style.css", "css"), createFile("script.js", "javascript")];

  return {
    version: PROJECT_SCHEMA_VERSION,
    id: createId("project"),
    metadata: {
      name,
      description: "",
      createdAt: now,
      updatedAt: now,
      templateId: null
    },
    kind,
    files,
    activeFileId: files[0].id,
    workspace: {
      surface: "file",
      selectedIds: [],
      groups: [],
      notes: [],
      siteGraph: {
        positions: {},
        blockPositions: {},
        components: [],
        relations: [],
        filter: "all",
        zoom: 1,
        panX: 0,
        panY: 0,
        layoutVersion: 0,
        layoutFingerprint: ""
      },
      files: Object.fromEntries(files.map((file) => [file.id, defaultWorkspaceView()])),
      grid: true,
      snap: true,
      minimap: true
    },
    panels: {
      libraryOpen: true,
      inspectorOpen: true,
      bottomOpen: true,
      bottomTab: kind === "python" ? "console" : "source",
      libraryWidth: 292,
      inspectorWidth: 304,
      bottomHeight: 286
    },
    settings: {
      autosave: true,
      livePreview: false,
      allowNetworkAccess: false,
      reducedMotion: false,
      pythonRuntimeUrl: "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.mjs"
    }
  };
}

export function createFile(path, language) {
  const safePath = assertSafeProjectFilePath(path, { label: "File path" });
  return {
    id: createId("file"),
    path: safePath,
    language,
    generatedSource: "",
    blockState: {
      nodes: {},
      roots: []
    },
    settings: {
      indentUnit: language === "python" ? "    " : "  "
    }
  };
}

export function listTemplates() {
  return TEMPLATE_DEFINITIONS.map(({ create, ...metadata }) => metadata);
}

export function createProjectFromTemplate(templateId, registry) {
  const definition = TEMPLATE_DEFINITIONS.find((template) => template.id === templateId);
  if (!definition) throw new Error(`Unknown template '${templateId}'.`);
  const project = definition.create(registry);
  project.metadata.templateId = definition.id;
  return project;
}

export function createBlankProject(kind = "web") {
  return createBaseProject({ name: kind === "python" ? "Untitled Python Project" : "Untitled Web Project", kind });
}

const TEMPLATE_DEFINITIONS = [
  {
    id: "interactive-profile-card",
    name: "Interactive Profile Card",
    description: "A polished HTML, CSS, and JavaScript sample that exercises the complete pipeline.",
    kind: "web",
    languages: ["html", "css", "javascript"],
    difficulty: "Beginner",
    featured: true,
    create: createInteractiveProfileCard
  },
  {
    id: "hello-web",
    name: "Hello Web",
    description: "A heading, paragraph, and clean page shell.",
    kind: "web",
    languages: ["html", "css"],
    difficulty: "Starter",
    create: (registry) => createSimpleWeb(registry, "Hello Web", "Hello, web!", "Build with blocks. See real code.")
  },
  {
    id: "simple-landing-page",
    name: "Simple Landing Page",
    description: "A semantic hero section with a call-to-action button.",
    kind: "web",
    languages: ["html", "css"],
    difficulty: "Beginner",
    create: createLandingPage
  },
  {
    id: "flexbox-playground",
    name: "Flexbox Playground",
    description: "Experiment with direction, alignment, spacing, and cards.",
    kind: "web",
    languages: ["html", "css"],
    difficulty: "Beginner",
    create: createFlexboxPlayground
  },
  {
    id: "counter",
    name: "Counter",
    description: "A button-driven JavaScript counter.",
    kind: "web",
    languages: ["html", "css", "javascript"],
    difficulty: "Beginner",
    create: createCounter
  },
  {
    id: "hello-python",
    name: "Hello Python",
    description: "Create variables and print a greeting.",
    kind: "python",
    languages: ["python"],
    difficulty: "Starter",
    create: createHelloPython
  },
  {
    id: "python-calculator",
    name: "Python Calculator",
    description: "Combine values with arithmetic expressions.",
    kind: "python",
    languages: ["python"],
    difficulty: "Beginner",
    create: createPythonCalculator
  },
  {
    id: "number-guessing",
    name: "Number Guessing",
    description: "Use input, variables, and an if/else decision.",
    kind: "python",
    languages: ["python"],
    difficulty: "Beginner",
    create: createNumberGuessing
  },
  {
    id: "list-explorer",
    name: "List Explorer",
    description: "Loop through a list and print every item.",
    kind: "python",
    languages: ["python"],
    difficulty: "Beginner",
    create: createListExplorer
  }
];

class TemplateBuilder {
  constructor(project, registry) {
    this.project = project;
    this.registry = registry;
  }

  file(language) {
    const file = this.project.files.find((candidate) => candidate.language === language);
    if (!file) throw new Error(`Template file for '${language}' does not exist.`);
    return file;
  }

  add(language, definitionId, values = {}, position = {}) {
    const file = this.file(language);
    const definition = this.registry.getBlock(definitionId);
    if (!definition) throw new Error(`Template references unknown block '${definitionId}'.`);
    const block = createBlockInstance(definition, { ...position, values });
    file.blockState.nodes[block.id] = block;
    file.blockState.roots.push(block.id);
    return block.id;
  }

  chain(language, ...ids) {
    const file = this.file(language);
    ids.flat().forEach((id, index, all) => {
      file.blockState.nodes[id].nextId = all[index + 1] ?? null;
      if (index > 0) removeRoot(file, id);
    });
    return ids.flat()[0];
  }

  slot(language, parentId, slotKey, ...rootIds) {
    const file = this.file(language);
    const roots = rootIds.flat();
    file.blockState.nodes[parentId].children[slotKey] = roots;
    roots.forEach((id) => removeRoot(file, id));
  }

  connectInput(language, parentId, inputKey, valueBlockId) {
    const file = this.file(language);
    file.blockState.nodes[parentId].inputs[inputKey].blockId = valueBlockId;
    removeRoot(file, valueBlockId);
  }
}

function createInteractiveProfileCard(registry) {
  const project = createBaseProject({ name: "Interactive Profile Card", kind: "web" });
  const b = new TemplateBuilder(project, registry);

  const doc = b.add("html", "html.document", { title: "Interactive Profile Card", lang: "en" }, { x: 72, y: 64 });
  const stylesheet = b.add("html", "html.stylesheet-link", { href: "style.css" });
  const card = b.add("html", "html.main", { className: "page-shell" });
  const profile = b.add("html", "html.div", { className: "profile-card", id: "profile-card" });
  const heading = b.add("html", "html.heading", { level: "1", text: "Ada Lovelace", className: "profile-title" });
  const paragraph = b.add("html", "html.paragraph", { text: "Mathematician, writer, and early computing visionary.", className: "profile-copy" });
  const button = b.add("html", "html.button", { text: "Reveal insight", id: "action-button", className: "profile-action" });
  const status = b.add("html", "html.paragraph", { text: "Select the button to update this message.", className: "profile-status" });
  const script = b.add("html", "html.script-link", { src: "script.js", defer: true });
  b.chain("html", heading, paragraph, button, status);
  b.slot("html", profile, "children", heading);
  b.slot("html", card, "children", profile);
  b.chain("html", stylesheet, script);
  b.slot("html", doc, "head", stylesheet);
  b.slot("html", doc, "body", card);

  const bodyRule = b.add("css", "css.rule", { selector: "body" }, { x: 72, y: 64 });
  const bodyDisplay = b.add("css", "css.flex", { direction: "column", justify: "center", align: "center" });
  const bodySpacing = b.add("css", "css.spacing", { property: "padding", value: "2rem" });
  const bodyProperty = b.add("css", "css.property", { name: "min-height", value: "100vh" });
  const bodyBackground = b.add("css", "css.color", { property: "background", value: "#f4f4f6" });
  b.chain("css", bodyDisplay, bodySpacing, bodyProperty, bodyBackground);
  b.slot("css", bodyRule, "declarations", bodyDisplay);

  const cardRule = b.add("css", "css.rule", { selector: ".profile-card" }, { x: 480, y: 64 });
  const cardPadding = b.add("css", "css.spacing", { property: "padding", value: "2rem" });
  const cardSize = b.add("css", "css.size", { property: "max-width", value: "34rem" });
  const cardWidth = b.add("css", "css.size", { property: "width", value: "100%" });
  const cardRadius = b.add("css", "css.radius", { value: "1.5rem" });
  const cardBackground = b.add("css", "css.color", { property: "background", value: "#ffffff" });
  const cardShadow = b.add("css", "css.shadow", { value: "0 1.5rem 4rem rgb(0 0 0 / 0.12)" });
  b.chain("css", cardPadding, cardSize, cardWidth, cardRadius, cardBackground, cardShadow);
  b.slot("css", cardRule, "declarations", cardPadding);

  const actionRule = b.add("css", "css.rule", { selector: ".profile-action" }, { x: 888, y: 64 });
  const actionSpacing = b.add("css", "css.spacing", { property: "padding", value: "0.8rem 1.1rem" });
  const actionBorder = b.add("css", "css.property", { name: "border", value: "0" });
  const actionRadius = b.add("css", "css.radius", { value: "999px" });
  const actionBackground = b.add("css", "css.color", { property: "background", value: "#1d1d1f" });
  const actionColor = b.add("css", "css.color", { property: "color", value: "#ffffff" });
  b.chain("css", actionSpacing, actionBorder, actionRadius, actionBackground, actionColor);
  b.slot("css", actionRule, "declarations", actionSpacing);
  b.chain("css", bodyRule, cardRule, actionRule);

  const buttonValue = b.add("javascript", "js.value.dom-select", { selector: "#action-button" }, { x: 72, y: 64 });
  const cardValue = b.add("javascript", "js.value.dom-select", { selector: "#profile-card" }, { x: 72, y: 244 });
  const event = b.add("javascript", "js.event", { target: 'document.querySelector("#action-button")', event: "click", eventName: "event" }, { x: 420, y: 64 });
  const toggle = b.add("javascript", "js.dom.toggle-class", { target: 'document.querySelector("#profile-card")', className: "is-active" });
  const statusSelect = b.add("javascript", "js.value.dom-select", { selector: ".profile-status" });
  const setText = b.add("javascript", "js.dom.set-text", { target: 'document.querySelector(".profile-status")', value: '"Ada imagined programmable machines long before modern computers."' });
  const log = b.add("javascript", "js.console.log", { value: '"Profile card interaction completed"' });
  b.connectInput("javascript", event, "target", buttonValue);
  b.connectInput("javascript", toggle, "target", cardValue);
  b.connectInput("javascript", setText, "target", statusSelect);
  b.chain("javascript", toggle, setText, log);
  b.slot("javascript", event, "body", toggle);

  return project;
}

function createSimpleWeb(registry, name, headingText, paragraphText) {
  const project = createBaseProject({ name, kind: "web" });
  const b = new TemplateBuilder(project, registry);
  const doc = b.add("html", "html.document", { title: name }, { x: 80, y: 72 });
  const styleLink = b.add("html", "html.stylesheet-link", { href: "style.css" });
  const main = b.add("html", "html.main", { className: "page" });
  const heading = b.add("html", "html.heading", { level: "1", text: headingText });
  const paragraph = b.add("html", "html.paragraph", { text: paragraphText });
  b.chain("html", heading, paragraph);
  b.slot("html", main, "children", heading);
  b.slot("html", doc, "head", styleLink);
  b.slot("html", doc, "body", main);

  const rule = b.add("css", "css.rule", { selector: ".page" }, { x: 80, y: 72 });
  const spacing = b.add("css", "css.spacing", { property: "padding", value: "4rem 2rem" });
  const size = b.add("css", "css.size", { property: "max-width", value: "48rem" });
  const margin = b.add("css", "css.property", { name: "margin", value: "0 auto" });
  b.chain("css", spacing, size, margin);
  b.slot("css", rule, "declarations", spacing);
  return project;
}

function createLandingPage(registry) {
  const project = createSimpleWeb(registry, "Simple Landing Page", "Build ideas into software.", "A focused landing page assembled from semantic blocks.");
  const b = new TemplateBuilder(project, registry);
  const file = b.file("html");
  const doc = file.blockState.roots[0];
  const main = file.blockState.nodes[doc].children.body[0];
  const first = file.blockState.nodes[main].children.children[0];
  const button = b.add("html", "html.button", { text: "Start building", id: "cta" });
  file.blockState.nodes[first].nextId && (file.blockState.nodes[file.blockState.nodes[first].nextId].nextId = button);
  removeRoot(file, button);
  return project;
}

function createFlexboxPlayground(registry) {
  const project = createSimpleWeb(registry, "Flexbox Playground", "Flexbox Playground", "Change the Flex Layout block and preview the result.");
  const b = new TemplateBuilder(project, registry);
  const html = b.file("html");
  const doc = html.blockState.roots[0];
  const main = html.blockState.nodes[doc].children.body[0];
  const first = html.blockState.nodes[main].children.children[0];
  const paragraph = html.blockState.nodes[first].nextId;
  const row = b.add("html", "html.div", { className: "flex-row" });
  const one = b.add("html", "html.div", { className: "tile" });
  const oneText = b.add("html", "html.text", { text: "One" });
  const two = b.add("html", "html.div", { className: "tile" });
  const twoText = b.add("html", "html.text", { text: "Two" });
  const three = b.add("html", "html.div", { className: "tile" });
  const threeText = b.add("html", "html.text", { text: "Three" });
  b.slot("html", one, "children", oneText);
  b.slot("html", two, "children", twoText);
  b.slot("html", three, "children", threeText);
  b.chain("html", one, two, three);
  b.slot("html", row, "children", one);
  html.blockState.nodes[paragraph].nextId = row;
  removeRoot(html, row);

  const rule = b.add("css", "css.rule", { selector: ".flex-row" }, { x: 480, y: 72 });
  const flex = b.add("css", "css.flex", { direction: "row", justify: "space-between", align: "stretch" });
  const gap = b.add("css", "css.spacing", { property: "gap", value: "1rem" });
  b.chain("css", flex, gap);
  b.slot("css", rule, "declarations", flex);
  return project;
}

function createCounter(registry) {
  const project = createSimpleWeb(registry, "Counter", "Counter", "Select the button to increase the value.");
  const b = new TemplateBuilder(project, registry);
  const html = b.file("html");
  const doc = html.blockState.roots[0];
  const main = html.blockState.nodes[doc].children.body[0];
  const heading = html.blockState.nodes[main].children.children[0];
  const paragraph = html.blockState.nodes[heading].nextId;
  const count = b.add("html", "html.paragraph", { text: "0", className: "count" });
  const button = b.add("html", "html.button", { text: "Increase", id: "increase" });
  const script = b.add("html", "html.script-link", { src: "script.js" });
  html.blockState.nodes[paragraph].nextId = count;
  html.blockState.nodes[count].nextId = button;
  const headRoot = html.blockState.nodes[doc].children.head[0];
  html.blockState.nodes[headRoot].nextId = script;
  [count, button, script].forEach((id) => removeRoot(html, id));

  const variable = b.add("javascript", "js.variable", { name: "count", value: "0" }, { x: 72, y: 72 });
  const target = b.add("javascript", "js.value.dom-select", { selector: "#increase" });
  const event = b.add("javascript", "js.event", { event: "click" }, { x: 420, y: 72 });
  const assign = b.add("javascript", "js.assign", { name: "count", value: "count + 1" });
  const countTarget = b.add("javascript", "js.value.dom-select", { selector: ".count" });
  const setText = b.add("javascript", "js.dom.set-text", { value: "String(count)" });
  b.connectInput("javascript", event, "target", target);
  b.connectInput("javascript", setText, "target", countTarget);
  b.chain("javascript", assign, setText);
  b.slot("javascript", event, "body", assign);
  b.chain("javascript", variable, event);
  return project;
}

function createHelloPython(registry) {
  const project = createBaseProject({ name: "Hello Python", kind: "python" });
  const b = new TemplateBuilder(project, registry);
  const variable = b.add("python", "python.variable", { name: "name", value: '"NEXORA learner"' }, { x: 88, y: 72 });
  const print = b.add("python", "python.print", { value: 'f"Hello, {name}!"' });
  b.chain("python", variable, print);
  return project;
}

function createPythonCalculator(registry) {
  const project = createBaseProject({ name: "Python Calculator", kind: "python" });
  const b = new TemplateBuilder(project, registry);
  const left = b.add("python", "python.variable", { name: "left", value: "12" }, { x: 88, y: 72 });
  const right = b.add("python", "python.variable", { name: "right", value: "4" });
  const result = b.add("python", "python.variable", { name: "result", value: "left * right" });
  const print = b.add("python", "python.print", { value: 'f"Result: {result}"' });
  b.chain("python", left, right, result, print);
  return project;
}

function createNumberGuessing(registry) {
  const project = createBaseProject({ name: "Number Guessing", kind: "python" });
  const b = new TemplateBuilder(project, registry);
  const secret = b.add("python", "python.variable", { name: "secret", value: "7" }, { x: 88, y: 72 });
  const guess = b.add("python", "python.variable", { name: "guess", value: 'int(input("Guess a number: "))' });
  const branch = b.add("python", "python.if-else", { condition: "guess == secret" });
  const correct = b.add("python", "python.print", { value: '"Correct!"' });
  const retry = b.add("python", "python.print", { value: '"Try again."' });
  b.slot("python", branch, "then", correct);
  b.slot("python", branch, "else", retry);
  b.chain("python", secret, guess, branch);
  return project;
}

function createListExplorer(registry) {
  const project = createBaseProject({ name: "List Explorer", kind: "python" });
  const b = new TemplateBuilder(project, registry);
  const items = b.add("python", "python.variable", { name: "items", value: '["HTML", "CSS", "JavaScript", "Python"]' }, { x: 88, y: 72 });
  const loop = b.add("python", "python.for-each", { variable: "item", collection: "items" });
  const print = b.add("python", "python.print", { value: "item" });
  b.slot("python", loop, "body", print);
  b.chain("python", items, loop);
  return project;
}

function removeRoot(file, id) {
  const index = file.blockState.roots.indexOf(id);
  if (index >= 0) file.blockState.roots.splice(index, 1);
}

function defaultWorkspaceView() {
  return {
    zoom: 1,
    panX: 0,
    panY: 0
  };
}
