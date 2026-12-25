import { docs, input, registerCategories, slot } from "./shared.js";

const STATEMENT = "python.statement";
const EXPRESSION = "python.expression";
const STRING = "python.string";
const NUMBER = "python.number";
const BOOLEAN = "python.boolean";
const LIST = "python.list";
const DICTIONARY = "python.dictionary";
const TUPLE = "python.tuple";
const SET = "python.set";
const ITERABLE = "python.iterable";

export function registerPython(registry) {
  registry.registerLanguage({
    id: "python",
    displayName: "Python",
    fileExtensions: [".py"],
    icon: "python",
    statementType: STATEMENT,
    expressionType: EXPRESSION
  });

  registerCategories(registry, "python", [
    { id: "variables", displayName: "Variables", icon: "variable", description: "Store and update data." },
    { id: "control", displayName: "Control", icon: "branch", description: "Conditions, loops, and exceptions." },
    { id: "functions", displayName: "Functions", icon: "function", description: "Define reusable behavior." },
    { id: "collections", displayName: "Collections", icon: "list", description: "Work with lists and dictionaries." },
    { id: "io", displayName: "Input & Output", icon: "terminal", description: "Print output and read input." },
    { id: "modules", displayName: "Modules", icon: "package", description: "Import Python modules." },
    { id: "values", displayName: "Values", icon: "value", description: "Connectable Python expressions." }
  ]);

  registry.registerBlock({
    id: "python.variable",
    language: "python",
    category: "variables",
    displayName: "Set Variable",
    description: "Stores a value under a name. Create new variables or change existing ones.",
    icon: "variable",
    inputs: [input("name", "Name", { defaultValue: "score", required: true }), input("value", "Value", { defaultValue: "0", required: true, accepts: [EXPRESSION] })],
    generator(block, ctx, level) {
      return `${ctx.indent(level)}${identifier(ctx.input(block, "name", "value"))} = ${ctx.input(block, "value", "None")}`;
    },
    documentation: docs("Stores a value under a name.", {
      why: "Variables let a program remember information.",
      commonMistake: "Using spaces in a variable name.",
      learningObjective: "Create and update Python variables."
    }),
    searchTerms: ["assign", "store", "state"]
  });

  registry.registerBlock({
    id: "python.print",
    language: "python",
    category: "io",
    displayName: "Print",
    description: "Displays a value in the output panel. Use this to see what your code is doing.",
    icon: "terminal",
    inputs: [input("value", "Value", { defaultValue: '"Hello from Python"', required: true, accepts: [EXPRESSION] })],
    generator(block, ctx, level) {
      return `${ctx.indent(level)}print(${ctx.input(block, "value", "None")})`;
    },
    documentation: docs("Displays a value using Python's print function."),
    searchTerms: ["output", "console", "log"]
  });

  registry.registerBlock({
    id: "python.if",
    language: "python",
    category: "control",
    displayName: "If",
    description: "Checks a condition. If it's true, the indented blocks underneath run.",
    icon: "branch",
    kind: "conditional",
    inputs: [input("condition", "Condition", { defaultValue: "True", required: true, accepts: [BOOLEAN] })],
    slots: [slot("then", "Then", [STATEMENT])],
    generator(block, ctx, level) {
      const body = ctx.generateSlot(block, "then", level + 1, { fallback: `${ctx.indent(level + 1)}pass` });
      return `${ctx.indent(level)}if ${ctx.input(block, "condition", "False")}:\n${body}`;
    },
    documentation: docs("Runs enclosed blocks only when a condition is true.", {
      example: "score > 10",
      commonMistake: "Forgetting that indentation defines the body of the condition."
    })
  });

  registry.registerBlock({
    id: "python.if-else",
    language: "python",
    category: "control",
    displayName: "If / Else",
    description: "Checks a condition. Runs the Then blocks if true, or the Else blocks if false.",
    icon: "branch",
    kind: "conditional",
    inputs: [input("condition", "Condition", { defaultValue: "True", required: true, accepts: [BOOLEAN] })],
    slots: [slot("then", "Then", [STATEMENT]), slot("else", "Else", [STATEMENT])],
    generator(block, ctx, level) {
      const thenBody = ctx.generateSlot(block, "then", level + 1, { fallback: `${ctx.indent(level + 1)}pass` });
      const elseBody = ctx.generateSlot(block, "else", level + 1, { fallback: `${ctx.indent(level + 1)}pass` });
      return `${ctx.indent(level)}if ${ctx.input(block, "condition", "False")}:\n${thenBody}\n${ctx.indent(level)}else:\n${elseBody}`;
    },
    documentation: docs("Runs one branch when a condition is true and another when it is false.")
  });

  registry.registerBlock({
    id: "python.for-range",
    language: "python",
    category: "control",
    displayName: "For Range Loop",
    description: "Loops through numbers from start to stop. The loop variable changes each time.",
    icon: "loop",
    kind: "loop",
    inputs: [
      input("variable", "Loop variable", { defaultValue: "index", required: true }),
      input("start", "Start", { defaultValue: "0", required: true, accepts: [NUMBER] }),
      input("stop", "Stop before", { defaultValue: "5", required: true, accepts: [NUMBER] }),
      input("step", "Step", { defaultValue: "1", required: true, accepts: [NUMBER] })
    ],
    slots: [slot("body", "Repeat", [STATEMENT])],
    generator(block, ctx, level) {
      const body = ctx.generateSlot(block, "body", level + 1, { fallback: `${ctx.indent(level + 1)}pass` });
      const start = ctx.input(block, "start", "0");
      const stop = ctx.input(block, "stop", "0");
      const step = ctx.input(block, "step", "1");
      const range = start === "0" && step === "1" ? `range(${stop})` : step === "1" ? `range(${start}, ${stop})` : `range(${start}, ${stop}, ${step})`;
      return `${ctx.indent(level)}for ${identifier(ctx.input(block, "variable", "item"))} in ${range}:\n${body}`;
    },
    documentation: docs("Repeats a block flow for each number in a range.", {
      learningObjective: "Use counted iteration with range."
    }),
    searchTerms: ["repeat", "loop", "range"]
  });

  registry.registerBlock({
    id: "python.for-each",
    language: "python",
    category: "control",
    displayName: "For Each Loop",
    description: "Loops through every item in a list, giving you each one to work with.",
    icon: "loop",
    kind: "loop",
    inputs: [input("variable", "Item variable", { defaultValue: "item", required: true }), input("collection", "Collection", { defaultValue: "items", required: true, accepts: [ITERABLE] })],
    slots: [slot("body", "Repeat", [STATEMENT])],
    generator(block, ctx, level) {
      const body = ctx.generateSlot(block, "body", level + 1, { fallback: `${ctx.indent(level + 1)}pass` });
      return `${ctx.indent(level)}for ${identifier(ctx.input(block, "variable", "item"))} in ${ctx.input(block, "collection", "[]")}:\n${body}`;
    },
    documentation: docs("Repeats once for every item in a collection.")
  });

  registry.registerBlock({
    id: "python.while",
    language: "python",
    category: "control",
    displayName: "While Loop",
    description: "Keeps running the inner blocks as long as a condition stays true.",
    icon: "loop",
    kind: "loop",
    inputs: [input("condition", "Condition", { defaultValue: "False", required: true, accepts: [BOOLEAN] })],
    slots: [slot("body", "Repeat", [STATEMENT])],
    generator(block, ctx, level) {
      const body = ctx.generateSlot(block, "body", level + 1, { fallback: `${ctx.indent(level + 1)}pass` });
      return `${ctx.indent(level)}while ${ctx.input(block, "condition", "False")}:\n${body}`;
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
      id: `python.${id}`,
      language: "python",
      category: "control",
      displayName,
      description,
      icon: id === "break" ? "stop" : "return",
      generator(_block, ctx, level) {
        return `${ctx.indent(level)}${keyword}`;
      },
      documentation: docs(description, {
        commonMistake: `${displayName} only works inside a loop.`,
        learningObjective: "Control loop execution explicitly."
      })
    });
  }

  registry.registerBlock({
    id: "python.function",
    language: "python",
    category: "functions",
    displayName: "Function",
    description: "Creates a named function using def. Parameters let it accept input values.",
    icon: "function",
    kind: "function",
    inputs: [input("name", "Name", { defaultValue: "greet", required: true }), input("parameters", "Parameters", { defaultValue: "name" })],
    slots: [slot("body", "Function body", [STATEMENT])],
    generator(block, ctx, level) {
      const body = ctx.generateSlot(block, "body", level + 1, { fallback: `${ctx.indent(level + 1)}pass` });
      return `${ctx.indent(level)}def ${identifier(ctx.input(block, "name", "run"))}(${parameterList(ctx.input(block, "parameters", ""))}):\n${body}`;
    },
    documentation: docs("Defines a named, reusable sequence of instructions.")
  });

  registry.registerBlock({
    id: "python.call",
    language: "python",
    category: "functions",
    displayName: "Call Function",
    description: "Calls a function for its side effects, without storing or connecting its return value.",
    icon: "function",
    inputs: [input("name", "Function", { defaultValue: "greet", required: true }), input("arguments", "Arguments", { defaultValue: "", accepts: [EXPRESSION] })],
    generator(block, ctx, level) {
      return `${ctx.indent(level)}${dottedIdentifier(ctx.input(block, "name", "run"))}(${ctx.input(block, "arguments", "")})`;
    },
    documentation: docs("Calls a real Python function as a statement.", {
      example: "greet()",
      learningObjective: "Distinguish calling a function for an effect from using its return value."
    })
  });

  registry.registerBlock({
    id: "python.return",
    language: "python",
    category: "functions",
    displayName: "Return",
    description: "Ends the function early and sends a value back to whoever called it.",
    icon: "return",
    inputs: [input("value", "Value", { defaultValue: "result", accepts: [EXPRESSION] })],
    generator(block, ctx, level) {
      return `${ctx.indent(level)}return ${ctx.input(block, "value", "None")}`;
    },
    documentation: docs("Ends a function and sends a value back to its caller.")
  });

  registry.registerBlock({
    id: "python.import",
    language: "python",
    category: "modules",
    displayName: "Import Module",
    description: "Loads a Python module so you can use its functions and classes.",
    icon: "package",
    inputs: [input("module", "Module", { defaultValue: "math", required: true }), input("names", "Names", { defaultValue: "" }), input("alias", "Alias", { defaultValue: "" })],
    generator(block, ctx, level) {
      const moduleName = dottedIdentifier(ctx.input(block, "module", "math"));
      const names = ctx.input(block, "names", "").split(",").map((name) => name.trim()).filter(Boolean);
      const alias = ctx.input(block, "alias", "").trim();
      if (names.length) {
        const imported = names.map((name) => identifier(name)).join(", ");
        return `${ctx.indent(level)}from ${moduleName} import ${imported}${names.length === 1 && alias ? ` as ${identifier(alias)}` : ""}`;
      }
      return `${ctx.indent(level)}import ${moduleName}${alias ? ` as ${identifier(alias)}` : ""}`;
    },
    documentation: docs("Makes code from a Python module available.")
  });

  registry.registerBlock({
    id: "python.try-except",
    language: "python",
    category: "control",
    displayName: "Try / Except",
    description: "Wraps code that might fail. If an error happens, the Except blocks run instead.",
    icon: "shield",
    kind: "container",
    inputs: [input("exception", "Exception type", { defaultValue: "Exception", required: true }), input("errorName", "Error variable", { defaultValue: "error", required: true })],
    slots: [slot("try", "Try", [STATEMENT]), slot("except", "Except", [STATEMENT])],
    generator(block, ctx, level) {
      const tryBody = ctx.generateSlot(block, "try", level + 1, { fallback: `${ctx.indent(level + 1)}pass` });
      const exceptBody = ctx.generateSlot(block, "except", level + 1, { fallback: `${ctx.indent(level + 1)}print(${identifier(ctx.input(block, "errorName", "error"))})` });
      return `${ctx.indent(level)}try:\n${tryBody}\n${ctx.indent(level)}except ${dottedIdentifier(ctx.input(block, "exception", "Exception"))} as ${identifier(ctx.input(block, "errorName", "error"))}:\n${exceptBody}`;
    },
    documentation: docs("Runs recovery blocks when an exception occurs.")
  });

  registry.registerBlock({
    id: "python.list-append",
    language: "python",
    category: "collections",
    displayName: "Append to List",
    description: "Appends a new item to the end of a Python list.",
    icon: "list-add",
    inputs: [input("list", "List", { defaultValue: "items", required: true, accepts: [LIST] }), input("value", "Item", { defaultValue: '"new item"', required: true, accepts: [EXPRESSION] })],
    generator(block, ctx, level) {
      return `${ctx.indent(level)}${ctx.input(block, "list", "items")}.append(${ctx.input(block, "value", "None")})`;
    },
    documentation: docs("Adds one item to a Python list.")
  });

  registry.registerBlock({
    id: "python.comment",
    language: "python",
    category: "io",
    displayName: "Comment",
    description: "Adds an invisible comment in the Python source for other developers to read.",
    icon: "comment",
    inputs: [input("text", "Comment", { defaultValue: "Explain this code", required: true })],
    generator(block, ctx, level) {
      const lines = String(ctx.input(block, "text")).replaceAll("\r\n", "\n").replaceAll("\r", "\n").split("\n");
      return lines.map((line) => `${ctx.indent(level)}# ${line}`).join("\n");
    },
    documentation: docs("Adds a developer note that Python ignores.")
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
      description: "Creates a boolean: either True or False. Used for conditions and decisions.",
      inputs: [input("value", "Value", { defaultValue: "True", control: "select", options: ["True", "False"] })],
      generator: (block, ctx) => ctx.input(block, "value", "False") === "True" ? "True" : "False"
    },
    {
      id: "variable",
      name: "Variable Value",
      kind: "expression",
      icon: "variable",
      description: "Connects to a variable you created earlier and uses its current value here.",
      inputs: [input("name", "Name", { defaultValue: "score", required: true })],
      generator: (block, ctx) => identifier(ctx.input(block, "name", "value"))
    },
    {
      id: "list",
      outputType: LIST,
      name: "List Value",
      kind: "value",
      icon: "list",
      description: "Creates an ordered list of values. Separate items with commas.",
      inputs: [input("items", "Items", { defaultValue: '"one", "two", "three"' })],
      generator: (block, ctx) => `[${ctx.input(block, "items", "")}]`
    },
    {
      id: "dictionary",
      outputType: DICTIONARY,
      name: "Dictionary Value",
      kind: "value",
      icon: "dictionary",
      description: "Creates a dictionary mapping keys to values. Write as key: value pairs.",
      inputs: [input("items", "Items", { defaultValue: '"name": "NEXORA", "ready": True', multiline: true })],
      generator: (block, ctx) => `{${ctx.input(block, "items", "")}}`
    },
    {
      id: "tuple",
      outputType: TUPLE,
      name: "Tuple Value",
      kind: "value",
      icon: "tuple",
      description: "Creates an immutable ordered collection. Cannot be changed after creation.",
      inputs: [input("items", "Items", { defaultValue: "1, 2, 3" })],
      generator: (block, ctx) => tupleLiteral(ctx.input(block, "items", ""))
    },
    {
      id: "set",
      outputType: SET,
      name: "Set Value",
      kind: "value",
      icon: "set",
    description: "Creates a collection of unique values with no duplicates.",
      inputs: [input("items", "Items", { defaultValue: "1, 2, 3" })],
      generator: (block, ctx) => setLiteral(ctx.input(block, "items", ""))
    },
    {
      id: "binary",
      outputType: NUMBER,
      name: "Math Expression",
      kind: "expression",
      icon: "operator",
      description: "Performs math on two numbers. Choose from add, subtract, multiply, divide, and more.",
      inputs: [
        input("left", "Left", { defaultValue: "score", required: true, accepts: [NUMBER] }),
        input("operator", "Operator", { defaultValue: "+", control: "select", options: ["+", "-", "*", "/", "//", "%", "**"] }),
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
      description: "Checks how two values relate. Returns True or False based on the comparison.",
      inputs: [
        input("left", "Left", { defaultValue: "score", required: true, accepts: [EXPRESSION] }),
        input("operator", "Comparison", { defaultValue: ">", control: "select", options: ["==", "!=", ">", ">=", "<", "<=", "in", "not in"] }),
        input("right", "Right", { defaultValue: "10", required: true, accepts: [EXPRESSION] })
      ],
      generator: (block, ctx) => `(${ctx.input(block, "left", "None")} ${ctx.input(block, "operator", "==")} ${ctx.input(block, "right", "None")})`
    },
    {
      id: "logical",
      outputType: BOOLEAN,
      name: "Logical AND / OR",
      kind: "boolean",
      icon: "branch",
      description: "Combines two boolean conditions using Python and or or.",
      inputs: [
        input("left", "Left condition", { defaultValue: "True", required: true, accepts: [BOOLEAN] }),
        input("operator", "Operator", { defaultValue: "and", control: "select", options: ["and", "or"] }),
        input("right", "Right condition", { defaultValue: "True", required: true, accepts: [BOOLEAN] })
      ],
      generator: (block, ctx) => `(${ctx.input(block, "left", "False")} ${ctx.input(block, "operator", "and")} ${ctx.input(block, "right", "False")})`
    },
    {
      id: "not",
      outputType: BOOLEAN,
      name: "Logical NOT",
      kind: "boolean",
      icon: "operator",
      description: "Reverses a boolean condition using Python not.",
      inputs: [input("value", "Condition", { defaultValue: "True", required: true, accepts: [BOOLEAN] })],
      generator: (block, ctx) => `(not ${ctx.input(block, "value", "False")})`
    },
    {
      id: "index",
      name: "Get Item",
      kind: "expression",
      icon: "list",
      description: "Reads an item from a list, tuple, string, or dictionary with square-bracket indexing.",
      inputs: [
        input("collection", "Collection", { defaultValue: "items", required: true, accepts: [LIST, TUPLE, STRING, DICTIONARY] }),
        input("key", "Index / key", { defaultValue: "0", required: true, accepts: [EXPRESSION] })
      ],
      generator: (block, ctx) => `${ctx.input(block, "collection", "[]")}[${ctx.input(block, "key", "0")}]`
    },
    {
      id: "length",
      outputType: NUMBER,
      name: "Length",
      kind: "expression",
      icon: "number",
      description: "Returns the number of items using Python len().",
      inputs: [input("value", "Collection / text", { defaultValue: "items", required: true, accepts: [LIST, TUPLE, SET, DICTIONARY, STRING] })],
      generator: (block, ctx) => `len(${ctx.input(block, "value", "[]")})`
    },
    {
      id: "dictionary-get",
      name: "Dictionary Get",
      kind: "expression",
      icon: "dictionary",
      description: "Reads a dictionary key with dict.get, returning a default when the key is missing.",
      inputs: [
        input("dictionary", "Dictionary", { defaultValue: "data", required: true, accepts: [DICTIONARY] }),
        input("key", "Key", { defaultValue: '"name"', required: true, accepts: [EXPRESSION] }),
        input("default", "Default", { defaultValue: "None", accepts: [EXPRESSION] })
      ],
      generator: (block, ctx) => `${ctx.input(block, "dictionary", "{}")}.get(${ctx.input(block, "key", "None")}, ${ctx.input(block, "default", "None")})`
    },
    {
      id: "convert",
      name: "Convert Value",
      kind: "expression",
      icon: "operator",
      description: "Converts a value with standard Python str, int, float, bool, or list constructors.",
      inputs: [
        input("type", "Convert to", { defaultValue: "str", control: "select", options: ["str", "int", "float", "bool", "list"] }),
        input("value", "Value", { defaultValue: "value", required: true, accepts: [EXPRESSION] })
      ],
      generator: (block, ctx) => `${ctx.input(block, "type", "str")}(${ctx.input(block, "value", "None")})`
    },
    {
      id: "call",
      name: "Function Call",
      kind: "expression",
      icon: "function",
      description: "Runs a function by name and passes values to it. Connect the result to other blocks.",
      inputs: [input("name", "Function", { defaultValue: "greet", required: true }), input("arguments", "Arguments", { defaultValue: '"NEXORA"', accepts: [EXPRESSION] })],
      generator: (block, ctx) => `${dottedIdentifier(ctx.input(block, "name", "run"))}(${ctx.input(block, "arguments", "")})`
    },
    {
      id: "input",
      outputType: STRING,
      name: "Read Input",
      kind: "expression",
      icon: "input",
      description: "Asks the user to type something and returns what they entered.",
      inputs: [input("prompt", "Prompt", { defaultValue: "Enter a value: " })],
      generator: (block, ctx) => `input(${ctx.stringLiteral(ctx.input(block, "prompt", ""))})`
    }
  ];

  for (const definition of blocks) {
    registry.registerBlock({
      id: `python.value.${definition.id}`,
      language: "python",
      category: definition.id === "input" ? "io" : definition.id === "list" || definition.id === "dictionary" || definition.id === "tuple" || definition.id === "set" ? "collections" : "values",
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

function dottedIdentifier(value) {
  return String(value ?? "").trim() || "value";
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

function tupleLiteral(value) {
  const items = String(value ?? "").trim();
  if (!items) return "()";
  // A trailing comma is valid for both one-item and multi-item tuples and is
  // essential when the single expression itself contains a comma, e.g. "a,b".
  return `(${items}${items.endsWith(",") ? "" : ","})`;
}

function setLiteral(value) {
  const items = String(value ?? "").trim();
  return items ? `{${items}}` : "set()";
}
