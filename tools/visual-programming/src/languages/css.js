import { sourceForPreservedBlock } from "../core/source-preservation.js";
import { docs, input, registerCategories, slot } from "./shared.js";

const RULE = "css.rule";
const DECLARATION = "css.declaration";
const SELECTOR = "css.selector";
const VALUE = "css.value";
const COMMENT = "css.comment";
const RAW = "css.raw";

export function registerCss(registry) {
  registry.registerLanguage({
    id: "css",
    displayName: "CSS",
    fileExtensions: [".css"],
    icon: "css",
    statementType: RULE,
    expressionType: VALUE
  });

  registerCategories(registry, "css", [
    { id: "selectors", displayName: "Selectors", icon: "target", description: "Choose which elements to style." },
    { id: "layout", displayName: "Layout", icon: "layout", description: "Display, spacing, flex, and grid." },
    { id: "appearance", displayName: "Appearance", icon: "sparkle", description: "Color, border, radius, and shadow." },
    { id: "typography", displayName: "Typography", icon: "type", description: "Text and font properties." },
    { id: "responsive", displayName: "Responsive", icon: "devices", description: "Media queries and adaptive rules." },
    { id: "values", displayName: "Values", icon: "value", description: "Connectable selectors and CSS values." }
  ]);

  registry.registerBlock({
    id: "css.rule",
    language: "css",
    category: "selectors",
    displayName: "Style Rule",
    description: "Combines a CSS selector with declarations that style the matching elements.",
    icon: "braces",
    kind: "container",
    connectionType: RULE,
    placementContexts: ["css.root", "css.rules"],
    inputs: [input("selector", "Selector", { defaultValue: ".card", required: true, accepts: [SELECTOR] })],
    slots: [slot("declarations", "Declarations", [DECLARATION, COMMENT, RAW], { context: "css.declarations" })],
    generator(block, ctx, level) {
      const selector = ctx.input(block, "selector", ".card");
      const declarations = ctx.generateSlot(block, "declarations", level + 1, { fallback: `${ctx.indent(level + 1)}/* Add properties */` });
      return `${ctx.indent(level)}${selector} {\n${declarations}\n${ctx.indent(level)}}`;
    },
    documentation: docs("Combines a selector with the properties that style its matching elements.", {
      why: "CSS rules keep related visual decisions together.",
      commonMistake: "Forgetting the dot before a class selector.",
      learningObjective: "Connect selectors to declarations."
    }),
    searchTerms: ["selector", "class", "id", "element"]
  });

  registry.registerBlock({
    id: "css.property",
    language: "css",
    category: "appearance",
    displayName: "CSS Property",
    description: "Sets any CSS property to a value. Use this for custom or advanced properties.",
    icon: "sliders",
    kind: "statement",
    connectionType: DECLARATION,
    placementContexts: ["css.declarations"],
    inputs: [
      input("name", "Property", { defaultValue: "color", required: true }),
      input("value", "Value", { defaultValue: "inherit", required: true, accepts: [VALUE] })
    ],
    generator(block, ctx, level) {
      const name = sanitizeProperty(ctx.input(block, "name", "color"));
      return `${ctx.indent(level)}${name}: ${ctx.input(block, "value", "inherit")};`;
    },
    documentation: docs("Sets one visual or layout property.", {
      commonMistake: "Leaving off units such as px, rem, %, or fr where they are required."
    }),
    searchTerms: ["declaration", "style", "value"]
  });

  const propertyBlocks = [
    {
      id: "display",
      category: "layout",
      name: "Display",
      icon: "layout",
      description: "Sets how an element is rendered: block, flex, grid, inline, or hidden.",
      inputs: [input("value", "Display", { defaultValue: "flex", control: "select", options: ["block", "inline", "inline-block", "flex", "grid", "none"] })],
      generate: (block, ctx) => `display: ${ctx.input(block, "value", "flex")};`
    },
    {
      id: "spacing",
      category: "layout",
      name: "Spacing",
      icon: "spacing",
      description: "Controls spacing around or inside an element using margin, padding, or gap.",
      inputs: [input("property", "Type", { defaultValue: "padding", control: "select", options: ["margin", "padding", "gap"] }), input("value", "Value", { defaultValue: "1rem", required: true, accepts: [VALUE] })],
      generate: (block, ctx) => `${ctx.input(block, "property", "padding")}: ${ctx.input(block, "value", "1rem")};`
    },
    {
      id: "size",
      category: "layout",
      name: "Size",
      icon: "resize",
      description: "Defines the width, height, or min/max size constraints of an element.",
      inputs: [input("property", "Dimension", { defaultValue: "width", control: "select", options: ["width", "height", "min-width", "max-width", "min-height", "max-height"] }), input("value", "Value", { defaultValue: "100%", required: true, accepts: [VALUE] })],
      generate: (block, ctx) => `${ctx.input(block, "property", "width")}: ${ctx.input(block, "value", "100%")};`
    },
    {
      id: "position",
      category: "layout",
      name: "Position",
      icon: "move",
      description: "Controls how an element is positioned: static, relative, absolute, fixed, or sticky.",
      inputs: [input("value", "Position", { defaultValue: "relative", control: "select", options: ["static", "relative", "absolute", "fixed", "sticky"] })],
      generate: (block, ctx) => `position: ${ctx.input(block, "value", "relative")};`
    },
    {
      id: "flex",
      category: "layout",
      name: "Flex Layout",
      icon: "rows",
      description: "Creates a flexbox layout with configurable direction, alignment, and spacing.",
      inputs: [
        input("direction", "Direction", { defaultValue: "row", control: "select", options: ["row", "column", "row-reverse", "column-reverse"] }),
        input("justify", "Justify", { defaultValue: "center", control: "select", options: ["flex-start", "center", "flex-end", "space-between", "space-around"] }),
        input("align", "Align", { defaultValue: "center", control: "select", options: ["stretch", "flex-start", "center", "flex-end", "baseline"] })
      ],
      generate: (block, ctx) => `display: flex;\n${ctx.indent(0)}flex-direction: ${ctx.input(block, "direction", "row")};\n${ctx.indent(0)}justify-content: ${ctx.input(block, "justify", "center")};\n${ctx.indent(0)}align-items: ${ctx.input(block, "align", "center")};`
    },
    {
      id: "grid",
      category: "layout",
      name: "Grid Layout",
      icon: "grid",
      description: "Creates a CSS Grid layout with configurable columns and gap spacing.",
      inputs: [input("columns", "Columns", { defaultValue: "repeat(3, minmax(0, 1fr))", required: true, accepts: [VALUE] }), input("gap", "Gap", { defaultValue: "1rem", accepts: [VALUE] })],
      generate: (block, ctx) => `display: grid;\n${ctx.indent(0)}grid-template-columns: ${ctx.input(block, "columns")};\n${ctx.indent(0)}gap: ${ctx.input(block, "gap", "1rem")};`
    },
    {
      id: "color",
      category: "appearance",
      name: "Color",
      icon: "swatch",
      description: "Sets the text color, background color, or border color of an element.",
      inputs: [input("property", "Target", { defaultValue: "color", control: "select", options: ["color", "background", "background-color", "border-color"] }), input("value", "Value", { defaultValue: "currentColor", required: true, accepts: [VALUE] })],
      generate: (block, ctx) => `${ctx.input(block, "property", "color")}: ${ctx.input(block, "value", "currentColor")};`
    },
    {
      id: "border",
      category: "appearance",
      name: "Border",
      icon: "square",
      description: "Draws a border around an element with configurable width, style, and color.",
      inputs: [input("width", "Width", { defaultValue: "1px", accepts: [VALUE] }), input("style", "Style", { defaultValue: "solid", control: "select", options: ["solid", "dashed", "dotted", "double", "none"] }), input("color", "Color", { defaultValue: "currentColor", accepts: [VALUE] })],
      generate: (block, ctx) => `border: ${ctx.input(block, "width", "1px")} ${ctx.input(block, "style", "solid")} ${ctx.input(block, "color", "currentColor")};`
    },
    {
      id: "radius",
      category: "appearance",
      name: "Border Radius",
      icon: "rounded",
      description: "Rounds the corners of an element. Higher values create more rounded shapes.",
      inputs: [input("value", "Radius", { defaultValue: "1rem", required: true, accepts: [VALUE] })],
      generate: (block, ctx) => `border-radius: ${ctx.input(block, "value", "1rem")};`
    },
    {
      id: "shadow",
      category: "appearance",
      name: "Shadow",
      icon: "shadow",
      description: "Adds a shadow behind an element for depth and visual separation.",
      inputs: [input("value", "Shadow", { defaultValue: "0 1rem 2.5rem rgb(0 0 0 / 0.12)", required: true, accepts: [VALUE] })],
      generate: (block, ctx) => `box-shadow: ${ctx.input(block, "value")};`
    },
    {
      id: "font",
      category: "typography",
      name: "Typography",
      icon: "type",
      description: "Controls the text appearance: font size, boldness, and line spacing.",
      inputs: [input("size", "Size", { defaultValue: "1rem", accepts: [VALUE] }), input("weight", "Weight", { defaultValue: "400", accepts: [VALUE] }), input("lineHeight", "Line height", { defaultValue: "1.5", accepts: [VALUE] })],
      generate: (block, ctx) => `font-size: ${ctx.input(block, "size", "1rem")};\n${ctx.indent(0)}font-weight: ${ctx.input(block, "weight", "400")};\n${ctx.indent(0)}line-height: ${ctx.input(block, "lineHeight", "1.5")};`
    }
  ];

  for (const item of propertyBlocks) registerPropertyBlock(registry, item);

  registry.registerBlock({
    id: "css.media",
    language: "css",
    category: "responsive",
    displayName: "Media Query",
    description: "Applies styles only when a screen condition matches, like max-width for mobile.",
    icon: "devices",
    kind: "container",
    connectionType: RULE,
    placementContexts: ["css.root"],
    inputs: [input("condition", "Condition", { defaultValue: "max-width: 760px", required: true })],
    slots: [slot("rules", "Responsive rules", [RULE, COMMENT, RAW], { context: "css.rules" })],
    generator(block, ctx, level) {
      const rules = ctx.generateSlot(block, "rules", level + 1, { fallback: `${ctx.indent(level + 1)}/* Add responsive rules */` });
      return `${ctx.indent(level)}@media ${formatMediaCondition(ctx.input(block, "condition"))} {\n${rules}\n${ctx.indent(level)}}`;
    },
    documentation: docs("Applies CSS only when a device or viewport condition matches.", {
      learningObjective: "Build responsive layouts with conditional styling."
    }),
    searchTerms: ["mobile", "tablet", "responsive", "breakpoint"]
  });

  registry.registerBlock({
    id: "css.raw",
    language: "css",
    category: "responsive",
    displayName: "Raw CSS",
    description: "Preserves imported CSS syntax that does not yet have a dedicated NEXORA block.",
    icon: "code",
    connectionType: RAW,
    placementContexts: ["css.root", "css.rules", "css.declarations"],
    inputs: [input("source", "CSS source", { defaultValue: "@supports (display: grid) {\n  .card { display: grid; }\n}", required: true, multiline: true })],
    generator(block, ctx, level) {
      const source = sourceForPreservedBlock(block, ctx.input(block, "source", ""));
      if (!source.trim()) return "";
      const prefix = ctx.indent(level);
      if (!prefix) return source;
      return source.split(/\r?\n/).map((line) => `${prefix}${line}`).join("\n");
    },
    documentation: docs("Retains unsupported imported CSS exactly enough to round-trip while dedicated visual blocks are unavailable."),
    searchTerms: ["raw", "unsupported", "advanced", "at-rule"]
  });

  registry.registerBlock({
    id: "css.comment",
    language: "css",
    category: "appearance",
    displayName: "Comment",
    description: "Adds an invisible comment in the CSS source for other developers to read.",
    icon: "comment",
    connectionType: COMMENT,
    placementContexts: ["css.root", "css.rules", "css.declarations"],
    inputs: [input("text", "Comment", { defaultValue: "Explain this style", required: true })],
    generator(block, ctx, level) {
      // `*/` would terminate the comment early and corrupt the stylesheet.
      const safe = String(ctx.input(block, "text")).replaceAll("*/", "* /");
      return `${ctx.indent(level)}/* ${safe} */`;
    },
    documentation: docs("Adds a note that does not affect rendering.")
  });

  registry.registerBlock({
    id: "css.value.selector",
    language: "css",
    category: "values",
    displayName: "Selector Value",
    description: "Provides a CSS selector value that can be connected to a style rule block.",
    icon: "target",
    kind: "selector",
    stackable: false,
    outputType: SELECTOR,
    inputs: [input("value", "Selector", { defaultValue: ".card", required: true })],
    generator(block, ctx) {
      return ctx.input(block, "value", ".card");
    },
    documentation: docs("A connectable CSS selector.")
  });

  registry.registerBlock({
    id: "css.value.raw",
    language: "css",
    category: "values",
    displayName: "CSS Value",
    description: "Provides a CSS value like 1rem, auto, or 50% that can be connected to properties.",
    icon: "value",
    kind: "value",
    stackable: false,
    outputType: VALUE,
    inputs: [input("value", "Value", { defaultValue: "1rem", required: true })],
    generator(block, ctx) {
      return ctx.input(block, "value", "initial");
    },
    documentation: docs("A connectable CSS value such as 1rem, auto, or minmax(0, 1fr).")
  });
}

function registerPropertyBlock(registry, item) {
  registry.registerBlock({
    id: `css.${item.id}`,
    language: "css",
    category: item.category,
    displayName: item.name,
    description: item.description,
    icon: item.icon,
    connectionType: DECLARATION,
    placementContexts: ["css.declarations"],
    inputs: item.inputs,
    generator(block, ctx, level) {
      const lines = item.generate(block, ctx).split("\n");
      return lines.map((line) => `${ctx.indent(level)}${line.trimStart()}`).join("\n");
    },
    documentation: docs(item.description, {
      why: "Styling is built one declaration at a time inside a rule.",
      commonMistake: "Typing the value in the wrong format for this property.",
      learningObjective: "Connect visual intent to real CSS declarations."
    }),
    searchTerms: [item.id, "property", item.category ?? ""].filter(Boolean)
  });
}

function sanitizeProperty(value) {
  return String(value).trim() || "color";
}

function formatMediaCondition(value) {
  const text = String(value ?? "").trim() || "(max-width: 760px)";
  if (text.startsWith("(") || /^(?:all|print|screen|speech)\b/i.test(text) || /^not\b/i.test(text) || /^only\b/i.test(text)) return text;
  return `(${text})`;
}
