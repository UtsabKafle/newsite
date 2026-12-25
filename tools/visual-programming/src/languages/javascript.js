import { sourceForPreservedBlock } from "../core/source-preservation.js";
import { docs, input, registerCategories, slot } from "./shared.js";

const STATEMENT = "javascript.statement";
const EXPRESSION = "javascript.expression";
const STRING = "javascript.string";
const NUMBER = "javascript.number";
const BOOLEAN = "javascript.boolean";
const ARRAY = "javascript.array";
const OBJECT = "javascript.object";
const DOM_ELEMENT = "javascript.dom-element";

export function registerJavaScript(registry) {
  registry.registerLanguage({
    id: "javascript",
    displayName: "JavaScript",
    fileExtensions: [".js", ".mjs", ".cjs"],
    icon: "javascript",
    statementType: STATEMENT,
    expressionType: EXPRESSION
  });

  registerCategories(registry, "javascript", [
    { id: "variables", displayName: "Variables", icon: "variable", description: "Store and update values." },
    { id: "control", displayName: "Control", icon: "branch", description: "Conditions, loops, and error handling." },
    { id: "functions", displayName: "Functions", icon: "function", description: "Reusable behavior and return values." },
    { id: "events", displayName: "Events & Time", icon: "event", description: "React to users and time." },
    { id: "dom", displayName: "Web Page", icon: "browser", description: "Read and update the document." },
    { id: "network", displayName: "Network", icon: "network", description: "Fetch remote data." },
    { id: "console", displayName: "Console", icon: "terminal", description: "Display output while learning." },
    { id: "values", displayName: "Values", icon: "value", description: "Connectable expressions." }
  ]);

  registry.registerBlock({
    id: "js.variable",
    language: "javascript",
    category: "variables",
    displayName: "Create Variable",
    description: "Declares a variable using let. Variables can be reassigned later to hold different values.",
    icon: "variable",
    inputs: [input("name", "Name", { defaultValue: "count", required: true }), input("value", "Initial value", { defaultValue: "0", required: true, accepts: [EXPRESSION] })],
    generator(block, ctx, level) {
      const importedKind = block.sourceMetadata?.javascript?.declarationKind;
      const declarationKind = importedKind === "var" ? "var" : "let";
      return `${ctx.indent(level)}${declarationKind} ${identifier(ctx.input(block, "name", "value"))} = ${ctx.input(block, "value", "undefined")};`;
    },
    documentation: docs("Declares a variable using let.", {
      why: "Variables let a program remember values that can change.",
      commonMistake: "Using spaces or punctuation in a variable name.",
      learningObjective: "Create and initialize mutable state."
    }),
    searchTerms: ["let", "store", "state"]
  });

  registry.registerBlock({
    id: "js.constant",
    language: "javascript",
    category: "variables",
    displayName: "Create Constant",
    description: "Declares a constant using const. The binding cannot be reassigned; objects and arrays stored in it can still be mutated.",
    icon: "lock",
    inputs: [input("name", "Name", { defaultValue: "message", required: true }), input("value", "Value", { defaultValue: '"Hello"', required: true, accepts: [EXPRESSION] })],
    generator(block, ctx, level) {
      return `${ctx.indent(level)}const ${identifier(ctx.input(block, "name", "value"))} = ${ctx.input(block, "value", "undefined")};`;
    },
    documentation: docs("Declares a constant using const.", {
      why: "Constants protect values that must never change, catching mistakes early.",
      commonMistake: "Trying to reassign a constant later. Use Create Variable for values that change.",
      learningObjective: "Distinguish fixed bindings from mutable state."
    }),
    searchTerms: ["const", "constant", "fixed"]
  });

  registry.registerBlock({
    id: "js.assign",
    language: "javascript",
    category: "variables",
    displayName: "Set Variable",
    description: "Changes the value stored in an existing variable. The old value is replaced.",
    icon: "equals",
    inputs: [input("name", "Variable", { defaultValue: "count", required: true }), input("value", "New value", { defaultValue: "count + 1", required: true, accepts: [EXPRESSION] })],
    generator(block, ctx, level) {
      return `${ctx.indent(level)}${identifier(ctx.input(block, "name", "value"))} = ${ctx.input(block, "value", "undefined")};`;
    },
    documentation: docs("Changes the value stored in a variable.", {
      why: "Programs update their memory as they run.",
      commonMistake: "Assigning to a constant, or to a name that was never created.",
      learningObjective: "Update mutable state safely."
    }),
    searchTerms: ["set", "assign", "update", "variable"]
  });

  registry.registerBlock({
    id: "js.console.log",
    language: "javascript",
    category: "console",
    displayName: "Log to Console",
    description: "Displays a value in the console for debugging. Great for seeing what your code is doing.",
    icon: "terminal",
    inputs: [input("value", "Value", { defaultValue: '"Hello from JavaScript"', required: true, accepts: [EXPRESSION] })],
    generator(block, ctx, level) {
      return `${ctx.indent(level)}console.log(${ctx.input(block, "value", "undefined")});`;
    },
    documentation: docs("Displays a value for debugging or learning.", {
      commonMistake: "Expecting console output to appear inside the web page."
    }),
    searchTerms: ["print", "output", "debug"]
  });

  registry.registerBlock({
    id: "js.comment",
    language: "javascript",
    category: "console",
    displayName: "Comment",
    description: "Adds a developer note to the JavaScript source without changing program behavior.",
    icon: "comment",
    inputs: [input("text", "Comment", { defaultValue: "Explain this code", required: true })],
    generator(block, ctx, level) {
      const lines = String(ctx.input(block, "text")).replaceAll("\r\n", "\n").replaceAll("\r", "\n").split("\n");
      return lines.map((line) => `${ctx.indent(level)}// ${line}`).join("\n");
    },
    documentation: docs("Adds a developer note that JavaScript ignores."),
    searchTerms: ["note", "documentation", "explain"]
  });

  registry.registerBlock({
    id: "js.raw",
    language: "javascript",
    category: "console",
    displayName: "Raw JavaScript",
    description: "Preserves imported JavaScript syntax that does not yet have a dedicated NEXORA block.",
    icon: "code",
    connectionType: STATEMENT,
    inputs: [input("source", "JavaScript source", { defaultValue: "// Unsupported JavaScript is preserved here", required: true, multiline: true })],
    generator(block, ctx, level) {
      const source = sourceForPreservedBlock(block, ctx.input(block, "source", ""));
      if (!source.trim()) return "";
      const prefix = ctx.indent(level);
      if (!prefix) return source;
      return source.split(/\r?\n/).map((line) => `${prefix}${line}`).join("\n");
    },
    documentation: docs("Retains unsupported imported JavaScript without executing or discarding it."),
    searchTerms: ["raw", "unsupported", "advanced", "source"]
  });

  registry.registerBlock({
    id: "js.if",
    language: "javascript",
    category: "control",
    displayName: "If",
    description: "Checks a condition. If it's true, the blocks inside run. Otherwise they are skipped.",
    icon: "branch",
    kind: "conditional",
    inputs: [input("condition", "Condition", { defaultValue: "true", required: true, accepts: [BOOLEAN] })],
    slots: [slot("then", "Then", [STATEMENT])],
    generator(block, ctx, level) {
      const body = ctx.generateSlot(block, "then", level + 1, { fallback: `${ctx.indent(level + 1)}// Add blocks` });
      return `${ctx.indent(level)}if (${ctx.input(block, "condition", "false")}) {\n${body}\n${ctx.indent(level)}}`;
    },
    documentation: docs("Runs enclosed blocks only when a condition is true.", {
      why: "Conditions let software make decisions.",
      example: "score > 10",
      commonMistake: "Leaving the condition empty.",
      learningObjective: "Control execution with a boolean expression."
    }),
    searchTerms: ["condition", "when", "decision"]
  });

  registry.registerBlock({
    id: "js.if-else",
    language: "javascript",
    category: "control",
    displayName: "If / Else",
    description: "Checks a condition. Runs the Then blocks if true, or the Else blocks if false.",
    icon: "branch",
    kind: "conditional",
    inputs: [input("condition", "Condition", { defaultValue: "true", required: true, accepts: [BOOLEAN] })],
    slots: [slot("then", "Then", [STATEMENT]), slot("else", "Else", [STATEMENT])],
    generator(block, ctx, level) {
      const thenBody = ctx.generateSlot(block, "then", level + 1, { fallback: `${ctx.indent(level + 1)}// Add blocks` });
      const elseBody = ctx.generateSlot(block, "else", level + 1, { fallback: `${ctx.indent(level + 1)}// Add blocks` });
      return `${ctx.indent(level)}if (${ctx.input(block, "condition", "false")}) {\n${thenBody}\n${ctx.indent(level)}} else {\n${elseBody}\n${ctx.indent(level)}}`;
    },
    documentation: docs("Runs one branch when a condition is true and another when it is false.")
  });

  registry.registerBlock({
    id: "js.for",
    language: "javascript",
    category: "control",
    displayName: "For Loop",
    description: "Runs the inner blocks across a numeric range using a counter that can increase or decrease by the chosen step.",
    icon: "loop",
    kind: "loop",
    inputs: [
      input("counter", "Counter", { defaultValue: "i", required: true }),
      input("start", "Start", { defaultValue: "0", required: true, accepts: [NUMBER] }),
      input("end", "End before", { defaultValue: "5", required: true, accepts: [NUMBER] }),
      input("step", "Step", { defaultValue: "1", required: true, accepts: [NUMBER] })
    ],
    slots: [slot("body", "Repeat", [STATEMENT])],
    generator(block, ctx, level) {
      const counter = identifier(ctx.input(block, "counter", "i"));
      const start = ctx.input(block, "start", "0");
      const end = ctx.input(block, "end", "0");
      const step = ctx.input(block, "step", "1");
      const numericStep = Number(step);
      const condition = Number.isFinite(numericStep)
        ? `${counter} ${numericStep < 0 ? ">" : "<"} ${end}`
        : `((${step}) < 0 ? ${counter} > ${end} : ${counter} < ${end})`;
      const update = step === "1" ? `${counter} += 1` : step === "-1" ? `${counter} -= 1` : `${counter} += ${step}`;
      const body = ctx.generateSlot(block, "body", level + 1, { fallback: `${ctx.indent(level + 1)}// Add repeated blocks` });
      return `${ctx.indent(level)}for (let ${counter} = ${start}; ${condition}; ${update}) {\n${body}\n${ctx.indent(level)}}`;
    },
    documentation: docs("Repeats a block flow with a counter.", {
      example: "Repeat with i from 0 until i is less than 5.",
      commonMistake: "Using a step that never moves the counter toward the end.",
      learningObjective: "Use counted repetition."
    }),
    searchTerms: ["repeat", "iteration", "counter"]
  });

  registry.registerBlock({
    id: "js.while",
    language: "javascript",
    category: "control",
    displayName: "While Loop",
    description: "Keeps running the inner blocks as long as a condition stays true. Be careful to change something inside!",
    icon: "loop",
    kind: "loop",
    inputs: [input("condition", "Condition", { defaultValue: "false", required: true, accepts: [BOOLEAN] })],
    slots: [slot("body", "Repeat", [STATEMENT])],
    generator(block, ctx, level) {
      const body = ctx.generateSlot(block, "body", level + 1, { fallback: `${ctx.indent(level + 1)}// Update the condition inside this loop` });
      return `${ctx.indent(level)}while (${ctx.input(block, "condition", "false")}) {\n${body}\n${ctx.indent(level)}}`;
    },
    documentation: docs("Repeats while a condition is true.", {
      commonMistake: "Creating an infinite loop by never changing the condition."
    })
  });

  for (const [id, displayName, keyword, description] of [
    ["break", "Break Loop", "break", "Stops the nearest loop immediately and continues after it."],
    ["continue", "Continue Loop", "continue", "Skips the rest of the current loop iteration and starts the next one."]
  ]) {
    registry.registerBlock({
      id: `js.${id}`,
      language: "javascript",
      category: "control",
      displayName,
      description,
      icon: id === "break" ? "stop" : "return",
      generator(_block, ctx, level) {
        return `${ctx.indent(level)}${keyword};`;
      },
      documentation: docs(description, {
        commonMistake: `${displayName} only works inside a loop.`,
        learningObjective: "Control loop execution explicitly."
      })
    });
  }

  registry.registerBlock({
    id: "js.function",
    language: "javascript",
    category: "functions",
    displayName: "Function",
    description: "Creates a named function you can call from other blocks. Parameters let it accept input values.",
    icon: "function",
    kind: "function",
    inputs: [input("name", "Name", { defaultValue: "greet", required: true }), input("parameters", "Parameters", { defaultValue: "name" }), input("async", "Async", { defaultValue: false, control: "checkbox" })],
    slots: [slot("body", "Function body", [STATEMENT])],
    generator(block, ctx, level) {
      const asyncPrefix = ctx.booleanInput(block, "async") ? "async " : "";
      const params = parameterList(ctx.input(block, "parameters", ""));
      const body = ctx.generateSlot(block, "body", level + 1, { fallback: `${ctx.indent(level + 1)}// Add function blocks` });
      return `${ctx.indent(level)}${asyncPrefix}function ${identifier(ctx.input(block, "name", "run"))}(${params}) {\n${body}\n${ctx.indent(level)}}`;
    },
    documentation: docs("Defines a named, reusable sequence of instructions.", {
      learningObjective: "Group behavior into a function with parameters."
    })
  });

  registry.registerBlock({
    id: "js.call",
    language: "javascript",
    category: "functions",
    displayName: "Call Function",
    description: "Calls a function for its side effects, without storing or connecting its return value.",
    icon: "function",
    inputs: [input("name", "Function", { defaultValue: "greet", required: true }), input("arguments", "Arguments", { defaultValue: "", accepts: [EXPRESSION] })],
    generator(block, ctx, level) {
      return `${ctx.indent(level)}${callableReference(ctx.input(block, "name", "run"))}(${ctx.input(block, "arguments", "")});`;
    },
    documentation: docs("Calls a real JavaScript function as a statement.", {
      example: "greet(); or event.preventDefault();",
      learningObjective: "Distinguish calling a function for an effect from using its return value."
    })
  });

  registry.registerBlock({
    id: "js.return",
    language: "javascript",
    category: "functions",
    displayName: "Return",
    description: "Ends the function early and sends a value back to whoever called it.",
    icon: "return",
    inputs: [input("value", "Value", { defaultValue: "result", accepts: [EXPRESSION] })],
    generator(block, ctx, level) {
      return `${ctx.indent(level)}return ${ctx.input(block, "value", "undefined")};`;
    },
    documentation: docs("Ends a function and sends a value back to its caller.")
  });

  registry.registerBlock({
    id: "js.event",
    language: "javascript",
    category: "events",
    displayName: "Event Listener",
    description: "Listens for user actions like clicks or key presses on an element, then runs your blocks.",
    icon: "event",
    kind: "event",
    inputs: [
      input("target", "Target", { defaultValue: 'document.querySelector("#action-button")', required: true, accepts: [DOM_ELEMENT] }),
      input("event", "Event", { defaultValue: "click", control: "select", options: ["click", "input", "change", "submit", "keydown", "mouseenter"] }),
      input("eventName", "Event variable", { defaultValue: "event", required: true })
    ],
    slots: [slot("body", "When event happens", [STATEMENT])],
    generator(block, ctx, level) {
      const body = ctx.generateSlot(block, "body", level + 1, { fallback: `${ctx.indent(level + 1)}// Add event blocks` });
      return `${ctx.indent(level)}${ctx.input(block, "target", "document")}.addEventListener(${ctx.stringLiteral(ctx.input(block, "event", "click"))}, (${identifier(ctx.input(block, "eventName", "event"))}) => {\n${body}\n${ctx.indent(level)}});`;
    },
    documentation: docs("Responds to an event such as a click, input, or key press.", {
      learningObjective: "Connect user interaction to program behavior."
    }),
    searchTerms: ["click", "listener", "interaction"]
  });

  registry.registerBlock({
    id: "js.timeout",
    language: "javascript",
    category: "events",
    displayName: "Wait Then Run",
    description: "Waits a number of milliseconds, then runs the inner blocks once.",
    icon: "clock",
    kind: "event",
    inputs: [input("milliseconds", "Milliseconds", { defaultValue: "1000", required: true, accepts: [NUMBER] })],
    slots: [slot("body", "After delay", [STATEMENT])],
    generator(block, ctx, level) {
      const body = ctx.generateSlot(block, "body", level + 1, { fallback: `${ctx.indent(level + 1)}// Add delayed blocks` });
      return `${ctx.indent(level)}setTimeout(() => {\n${body}\n${ctx.indent(level)}}, ${ctx.input(block, "milliseconds", "0")});`;
    },
    documentation: docs("Schedules work to happen after a delay.")
  });

  registry.registerBlock({
    id: "js.dom.set-text",
    language: "javascript",
    category: "dom",
    displayName: "Set Text Content",
    description: "Replaces the visible text inside an HTML element with a new value.",
    icon: "type",
    inputs: [
      input("target", "Element", { defaultValue: 'document.querySelector("#message")', required: true, accepts: [DOM_ELEMENT] }),
      input("value", "Text value", { defaultValue: '"Updated"', required: true, accepts: [EXPRESSION] })
    ],
    generator(block, ctx, level) {
      return `${ctx.indent(level)}${ctx.input(block, "target", "document.body")}.textContent = ${ctx.input(block, "value", '""')};`;
    },
    documentation: docs("Updates the textContent property of an element.")
  });

  registry.registerBlock({
    id: "js.dom.toggle-class",
    language: "javascript",
    category: "dom",
    displayName: "Toggle Class",
    description: "Toggles a CSS class on an element. If the class is there it's removed; if missing it's added.",
    icon: "toggle",
    inputs: [
      input("target", "Element", { defaultValue: 'document.querySelector(".card")', required: true, accepts: [DOM_ELEMENT] }),
      input("className", "Class", { defaultValue: "is-active", required: true })
    ],
    generator(block, ctx, level) {
      return `${ctx.indent(level)}${ctx.input(block, "target", "document.body")}.classList.toggle(${ctx.stringLiteral(ctx.input(block, "className", "is-active"))});`;
    },
    documentation: docs("Toggles a CSS class on an element.")
  });

  registry.registerBlock({
    id: "js.dom.set-attribute",
    language: "javascript",
    category: "dom",
    displayName: "Set Attribute",
    description: "Sets an HTML attribute on an element using the real DOM setAttribute API.",
    icon: "tag",
    inputs: [
      input("target", "Element", { defaultValue: 'document.querySelector("#message")', required: true, accepts: [DOM_ELEMENT] }),
      input("name", "Attribute", { defaultValue: "aria-label", required: true }),
      input("value", "Value", { defaultValue: '"Updated"', required: true, accepts: [EXPRESSION] })
    ],
    generator(block, ctx, level) {
      return `${ctx.indent(level)}${ctx.input(block, "target", "document.body")}.setAttribute(${ctx.stringLiteral(ctx.input(block, "name", "aria-label"))}, ${ctx.input(block, "value", '""')});`;
    },
    documentation: docs("Sets an attribute with Element.setAttribute(name, value).", {
      learningObjective: "Connect block actions to the standard browser DOM API."
    })
  });

  registry.registerBlock({
    id: "js.fetch",
    language: "javascript",
    category: "network",
    displayName: "Fetch JSON",
    description: "Sends a network request to a URL, parses the JSON response, and gives you the result to work with.",
    icon: "network",
    kind: "container",
    inputs: [input("url", "URL", { defaultValue: '"https://example.com/data.json"', required: true, accepts: [EXPRESSION] }), input("result", "Result variable", { defaultValue: "data", required: true })],
    slots: [slot("success", "With result", [STATEMENT]), slot("failure", "On error", [STATEMENT])],
    generator(block, ctx, level) {
      const result = identifier(ctx.input(block, "result", "data"));
      const success = ctx.generateSlot(block, "success", level + 2, { fallback: `${ctx.indent(level + 2)}console.log(${result});` });
      const failure = ctx.generateSlot(block, "failure", level + 2, { fallback: `${ctx.indent(level + 2)}console.error(error);` });
      const i = ctx.indent(level);
      return [
        `${i}fetch(${ctx.input(block, "url", '""')})`,
        `${ctx.indent(level + 1)}.then((response) => {`,
        `${ctx.indent(level + 2)}if (!response.ok) throw new Error(\`Request failed: \${response.status}\`);`,
        `${ctx.indent(level + 2)}return response.json();`,
        `${ctx.indent(level + 1)}})`,
        `${ctx.indent(level + 1)}.then((${result}) => {`,
        success,
        `${ctx.indent(level + 1)}})`,
        `${ctx.indent(level + 1)}.catch((error) => {`,
        failure,
        `${ctx.indent(level + 1)}});`
      ].join("\n");
    },
    documentation: docs("Requests JSON from a URL using fetch.", {
      commonMistake: "Assuming every network response is successful or contains JSON."
    }),
    searchTerms: ["api", "http", "async", "await", "request"]
  });

  registry.registerBlock({
    id: "js.try-catch",
    language: "javascript",
    category: "control",
    displayName: "Try / Catch",
    description: "Wraps code that might fail. If an error happens, the Catch blocks run instead of crashing.",
    icon: "shield",
    kind: "container",
    inputs: [input("errorName", "Error variable", { defaultValue: "error", required: true })],
    slots: [slot("try", "Try", [STATEMENT]), slot("catch", "Catch", [STATEMENT])],
    generator(block, ctx, level) {
      const tryBody = ctx.generateSlot(block, "try", level + 1, { fallback: `${ctx.indent(level + 1)}// Code that may fail` });
      const catchBody = ctx.generateSlot(block, "catch", level + 1, { fallback: `${ctx.indent(level + 1)}console.error(${identifier(ctx.input(block, "errorName", "error"))});` });
      return `${ctx.indent(level)}try {\n${tryBody}\n${ctx.indent(level)}} catch (${identifier(ctx.input(block, "errorName", "error"))}) {\n${catchBody}\n${ctx.indent(level)}}`;
    },
    documentation: docs("Separates code that may fail from code that responds to the failure.")
  });

  registerValueBlocks(registry);
}

function registerValueBlocks(registry) {
  const blocks = [
    {
      id: "string",
      outputType: STRING,
      name: "Text Value",
      kind: "value",
      icon: "quote",
      description: "Creates a text string. Enter the text without quote marks; Code View adds the language quotes for you.",
      inputs: [input("value", "Text", { defaultValue: "Hello", required: true })],
      generator: (block, ctx) => ctx.stringLiteral(ctx.input(block, "value"))
    },
    {
      id: "number",
      outputType: NUMBER,
      name: "Number Value",
      kind: "value",
      icon: "number",
      description: "Creates a numeric value. Use decimals or whole numbers.",
      inputs: [input("value", "Number", { defaultValue: "0", required: true, control: "number" })],
      generator: (block, ctx) => numericLiteral(ctx.input(block, "value", "0"))
    },
    {
      id: "boolean",
      outputType: BOOLEAN,
      name: "Boolean Value",
      kind: "boolean",
      icon: "boolean",
      description: "Creates a boolean: either true or false. Used for conditions and decisions.",
      inputs: [input("value", "Value", { defaultValue: "true", control: "select", options: ["true", "false"] })],
      generator: (block, ctx) => ctx.input(block, "value", "false") === "true" ? "true" : "false"
    },
    {
      id: "variable",
      name: "Variable Value",
      kind: "expression",
      icon: "variable",
      description: "Connects to a variable you created earlier and uses its current value here.",
      inputs: [input("name", "Name", { defaultValue: "count", required: true })],
      generator: (block, ctx) => identifier(ctx.input(block, "name", "value"))
    },
    {
      id: "array",
      outputType: ARRAY,
      name: "Array Value",
      kind: "value",
      icon: "list",
      description: "Creates an ordered list of values. Separate items with commas.",
      inputs: [input("items", "Items", { defaultValue: '"one", "two", "three"' })],
      generator: (block, ctx) => `[${ctx.input(block, "items", "")}]`
    },
    {
      id: "object",
      outputType: OBJECT,
      name: "Object Value",
      kind: "value",
      icon: "braces",
      description: "Creates an object with named properties. Write properties as key: value pairs.",
      inputs: [input("properties", "Properties", { defaultValue: 'name: "NEXORA", ready: true', multiline: true })],
      generator: (block, ctx) => `({ ${ctx.input(block, "properties", "")} })`
    },
    {
      id: "binary",
      outputType: NUMBER,
      name: "Math Expression",
      kind: "expression",
      icon: "operator",
      description: "Performs math on two numbers. Choose from add, subtract, multiply, divide, and more.",
      inputs: [
        input("left", "Left", { defaultValue: "count", required: true, accepts: [NUMBER] }),
        input("operator", "Operator", { defaultValue: "+", control: "select", options: ["+", "-", "*", "/", "%", "**"] }),
        input("right", "Right", { defaultValue: "1", required: true, accepts: [NUMBER] })
      ],
      generator: (block, ctx) => `(${ctx.input(block, "left", "0")} ${ctx.input(block, "operator", "+")} ${ctx.input(block, "right", "0")})`
    },
    {
      id: "comparison",
      outputType: BOOLEAN,
      name: "Comparison",
      kind: "boolean",
      icon: "compare",
      description: "Checks how two values relate. Returns true or false based on the comparison.",
      inputs: [
        input("left", "Left", { defaultValue: "score", required: true, accepts: [EXPRESSION] }),
        input("operator", "Comparison", { defaultValue: ">", control: "select", options: ["===", "!==", ">", ">=", "<", "<="] }),
        input("right", "Right", { defaultValue: "10", required: true, accepts: [EXPRESSION] })
      ],
      generator: (block, ctx) => `(${ctx.input(block, "left", "undefined")} ${ctx.input(block, "operator", "===")} ${ctx.input(block, "right", "undefined")})`
    },
    {
      id: "logical",
      outputType: BOOLEAN,
      name: "Logical AND / OR",
      kind: "boolean",
      icon: "branch",
      description: "Combines two boolean conditions using JavaScript && or ||.",
      inputs: [
        input("left", "Left condition", { defaultValue: "true", required: true, accepts: [BOOLEAN] }),
        input("operator", "Operator", { defaultValue: "&&", control: "select", options: ["&&", "||"] }),
        input("right", "Right condition", { defaultValue: "true", required: true, accepts: [BOOLEAN] })
      ],
      generator: (block, ctx) => `(${ctx.input(block, "left", "false")} ${ctx.input(block, "operator", "&&")} ${ctx.input(block, "right", "false")})`
    },
    {
      id: "not",
      outputType: BOOLEAN,
      name: "Logical NOT",
      kind: "boolean",
      icon: "operator",
      description: "Reverses a boolean condition using JavaScript !.",
      inputs: [input("value", "Condition", { defaultValue: "true", required: true, accepts: [BOOLEAN] })],
      generator: (block, ctx) => `!(${ctx.input(block, "value", "false")})`
    },
    {
      id: "property",
      name: "Get Property",
      kind: "expression",
      icon: "braces",
      description: "Reads a named property from an object using bracket notation.",
      inputs: [
        input("object", "Object", { defaultValue: "user", required: true, accepts: [EXPRESSION] }),
        input("property", "Property", { defaultValue: "name", required: true })
      ],
      generator: (block, ctx) => `${ctx.input(block, "object", "undefined")}[${ctx.stringLiteral(ctx.input(block, "property", "name"))}]`
    },
    {
      id: "index",
      name: "Get Array Item",
      kind: "expression",
      icon: "list",
      description: "Reads an item from an array by its zero-based index.",
      inputs: [
        input("collection", "Array / text", { defaultValue: "items", required: true, accepts: [ARRAY, STRING] }),
        input("index", "Index", { defaultValue: "0", required: true, accepts: [NUMBER] })
      ],
      generator: (block, ctx) => `${ctx.input(block, "collection", "[]")}[${ctx.input(block, "index", "0")}]`
    },
    {
      id: "length",
      outputType: NUMBER,
      name: "Length",
      kind: "expression",
      icon: "number",
      description: "Reads the length property of a string or array.",
      inputs: [input("value", "Array / text", { defaultValue: "items", required: true, accepts: [ARRAY, STRING] })],
      generator: (block, ctx) => `${ctx.input(block, "value", "[]")}.length`
    },
    {
      id: "convert",
      name: "Convert Value",
      kind: "expression",
      icon: "operator",
      description: "Converts a value with the standard String, Number, or Boolean function.",
      inputs: [
        input("type", "Convert to", { defaultValue: "String", control: "select", options: ["String", "Number", "Boolean"] }),
        input("value", "Value", { defaultValue: "value", required: true, accepts: [EXPRESSION] })
      ],
      generator: (block, ctx) => `${ctx.input(block, "type", "String")}(${ctx.input(block, "value", "undefined")})`
    },
    {
      id: "call",
      name: "Function Call",
      kind: "expression",
      icon: "function",
      description: "Runs a function by name and passes values to it. Connect the result to other blocks.",
      inputs: [input("name", "Function", { defaultValue: "greet", required: true }), input("arguments", "Arguments", { defaultValue: '"NEXORA"', accepts: [EXPRESSION] })],
      generator: (block, ctx) => `${callableReference(ctx.input(block, "name", "run"))}(${ctx.input(block, "arguments", "")})`
    },
    {
      id: "dom-select",
      outputType: DOM_ELEMENT,
      name: "Find Element",
      kind: "expression",
      icon: "target",
      description: "Finds an HTML element on the page using a CSS selector like #id or .class.",
      inputs: [input("selector", "Selector", { defaultValue: "#action-button", required: true })],
      generator: (block, ctx) => `document.querySelector(${ctx.stringLiteral(ctx.input(block, "selector", "body"))})`
    }
  ];

  for (const definition of blocks) {
    registry.registerBlock({
      id: `js.value.${definition.id}`,
      language: "javascript",
      category: definition.id === "dom-select" ? "dom" : "values",
      displayName: definition.name,
      description: definition.description,
      icon: definition.icon,
      kind: definition.kind,
      stackable: false,
      outputType: definition.outputType ?? EXPRESSION,
      inputs: definition.inputs,
      generator: definition.generator,
      documentation: docs(definition.description),
      searchTerms: [definition.id, "expression", "value"]
    });
  }
}

function identifier(value) {
  return String(value ?? "").trim() || "value";
}

function callableReference(value) {
  return String(value ?? "").trim() || "run";
}

function parameterList(value) {
  return String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .join(", ");
}

function numericLiteral(value) {
  return String(value ?? "").trim() || "0";
}
