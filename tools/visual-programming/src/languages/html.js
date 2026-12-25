import { allSourceHtmlAttrs, attrs, docs, input, preservedHtmlAttrs, registerCategories, slot, sourceHtmlAttribute } from "./shared.js";

const STATEMENT = "html.statement";
const DOCUMENT = "html.document-node";
const HEAD = "html.head-node";
const BODY = "html.body-node";
const LIST_ITEM = "html.list-item-node";
const COMMENT = "html.comment-node";
const TEXT = "html.text";
const ATTRIBUTE = "html.attribute";

export function registerHtml(registry) {
  registry.registerLanguage({
    id: "html",
    displayName: "HTML",
    fileExtensions: [".html", ".htm"],
    icon: "html",
    statementType: STATEMENT,
    expressionType: TEXT
  });

  registerCategories(registry, "html", [
    { id: "document", displayName: "Document", icon: "file", description: "Page structure and metadata." },
    { id: "structure", displayName: "Structure", icon: "layout", description: "Semantic containers and layout elements." },
    { id: "text", displayName: "Text", icon: "type", description: "Headings, paragraphs, and inline text." },
    { id: "media", displayName: "Media", icon: "image", description: "Images and links." },
    { id: "forms", displayName: "Forms", icon: "form", description: "Inputs, buttons, and labels." },
    { id: "data", displayName: "Lists & Data", icon: "list", description: "Lists and table-like content." },
    { id: "values", displayName: "Values", icon: "value", description: "Connectable text and attribute values." }
  ]);

  registry.registerBlock({
    id: "html.document",
    language: "html",
    category: "document",
    displayName: "HTML Document",
    description: "Creates a full HTML page with head and body sections. This is the root of every web page.",
    icon: "file-code",
    kind: "container",
    connectionType: DOCUMENT,
    placementContexts: ["html.root"],
    standaloneRoot: true,
    inputs: [
      input("lang", "Language", { defaultValue: "en", required: true }),
      input("title", "Page title", { defaultValue: "NEXORA Project", required: true, accepts: [TEXT] })
    ],
    slots: [
      slot("head", "Head content", [HEAD, COMMENT], { context: "html.head" }),
      slot("body", "Body content", [BODY, COMMENT], { context: "html.body" })
    ],
    generator(block, ctx, level) {
      const i = ctx.indent(level);
      const body = ctx.generateSlot(block, "body", level + 2);
      const title = block.inputs.title.blockId ? ctx.generateExpression(block.inputs.title.blockId) : ctx.htmlText(ctx.input(block, "title", "NEXORA Project"));
      const imported = block.sourceMetadata?.html?.importedDocument === true;
      if (imported) {
        const htmlMeta = block.sourceMetadata.html;
        const documentAttrs = renderDocumentAttributes(block, ctx, htmlMeta.documentAttributes);
        const headAttrs = allSourceHtmlAttrs(htmlMeta.headAttributes, ctx);
        const bodyAttrs = allSourceHtmlAttrs(htmlMeta.bodyAttributes, ctx);
        const head = generateImportedHead(block, ctx, level + 2, title);
        return [
          `${i}<!doctype html>`,
          `${i}<html${documentAttrs}>`,
          `${ctx.indent(level + 1)}<head${headAttrs}>`,
          head,
          `${ctx.indent(level + 1)}</head>`,
          `${ctx.indent(level + 1)}<body${bodyAttrs}>`,
          body,
          `${ctx.indent(level + 1)}</body>`,
          `${i}</html>`
        ].filter(Boolean).join("\n");
      }
      const head = ctx.generateSlot(block, "head", level + 2);
      return [
        `${i}<!doctype html>`,
        `${i}<html lang="${ctx.htmlAttribute(ctx.input(block, "lang", "en"))}">`,
        `${ctx.indent(level + 1)}<head>`,
        `${ctx.indent(level + 2)}<meta charset="UTF-8">`,
        `${ctx.indent(level + 2)}<meta name="viewport" content="width=device-width, initial-scale=1.0">`,
        `${ctx.indent(level + 2)}<title>${title}</title>`,
        head,
        `${ctx.indent(level + 1)}</head>`,
        `${ctx.indent(level + 1)}<body>`,
        body,
        `${ctx.indent(level + 1)}</body>`,
        `${i}</html>`
      ].filter(Boolean).join("\n");
    },
    documentation: docs("Defines the root structure of a web page.", {
      why: "Browsers use the document, head, and body regions to understand and render a page.",
      example: "Place metadata in Head content and visible elements in Body content.",
      commonMistake: "Putting visible page content in the head slot.",
      learningObjective: "Understand the high-level anatomy of an HTML document."
    }),
    searchTerms: ["page", "doctype", "root", "website"]
  });

  registry.registerBlock({
    id: "html.meta",
    language: "html",
    category: "document",
    displayName: "Meta",
    description: "Adds invisible metadata to the page head, like descriptions for search engines.",
    icon: "tag",
    kind: "attribute",
    stackable: true,
    connectionType: HEAD,
    placementContexts: ["html.head"],
    inputs: [input("name", "Name", { defaultValue: "description", required: true }), input("content", "Content", { defaultValue: "A project built with NEXORA", required: true })],
    generator(block, ctx, level) {
      const importedAttributes = block.sourceMetadata?.html?.attributes;
      if (Array.isArray(importedAttributes)) {
        const name = ctx.input(block, "name", "").trim();
        const content = ctx.input(block, "content", "");
        const nameAttr = name ? ` name="${ctx.htmlAttribute(name)}"` : "";
        const contentAttr = content ? ` content="${ctx.htmlAttribute(content)}"` : "";
        return `${ctx.indent(level)}<meta${nameAttr}${contentAttr}${preservedHtmlAttrs(block, ctx, ["name", "content"])}>`;
      }
      return `${ctx.indent(level)}<meta name="${ctx.htmlAttribute(ctx.input(block, "name"))}" content="${ctx.htmlAttribute(ctx.input(block, "content"))}">`;
    },
    documentation: docs("Provides information about the page that is not displayed as page content.")
  });

  registry.registerBlock({
    id: "html.stylesheet-link",
    language: "html",
    category: "document",
    displayName: "Stylesheet Link",
    description: "Links a CSS stylesheet file so its styles apply to this HTML page.",
    icon: "link",
    kind: "attribute",
    stackable: true,
    connectionType: HEAD,
    placementContexts: ["html.head"],
    inputs: [input("href", "File", { defaultValue: "style.css", required: true })],
    generator(block, ctx, level) {
      return `${ctx.indent(level)}<link rel="stylesheet" href="${ctx.htmlAttribute(ctx.input(block, "href", "style.css"))}"${preservedHtmlAttrs(block, ctx, ["rel", "href"])}>`;
    },
    documentation: docs("Loads a CSS stylesheet into the document.")
  });

  registry.registerBlock({
    id: "html.script-link",
    language: "html",
    category: "document",
    displayName: "Script Link",
    description: "Loads a JavaScript file so its code runs when the page loads.",
    icon: "javascript",
    kind: "attribute",
    stackable: true,
    connectionType: HEAD,
    placementContexts: ["html.head"],
    inputs: [input("src", "File", { defaultValue: "script.js", required: true }), input("defer", "Defer", { defaultValue: true, control: "checkbox" })],
    generator(block, ctx, level) {
      const defer = ctx.booleanInput(block, "defer", true) ? " defer" : "";
      return `${ctx.indent(level)}<script src="${ctx.htmlAttribute(ctx.input(block, "src", "script.js"))}"${defer}${preservedHtmlAttrs(block, ctx, ["src", "defer"])}></script>`;
    },
    documentation: docs("Loads JavaScript from a separate source file in the document head.", {
      why: "Using an external script keeps behavior separate from page structure. With defer enabled, the browser waits until HTML parsing is complete before running it.",
      commonMistake: "Placing a head resource in visible body content or disabling defer for code that needs body elements before they exist.",
      learningObjective: "Connect an external JavaScript file to HTML with a real script src reference."
    })
  });

  const containers = [
    ["div", "Div", "A generic container for grouping content. Use when no other element fits."],
    ["section", "Section", "Groups related content into a thematic section of the page."],
    ["article", "Article", "Wraps self-contained content that could be shared independently."],
    ["nav", "Navigation", "Wraps major navigation links for the site or page."],
    ["header", "Header", "Introduces a page or section with branding, title, or navigation."],
    ["footer", "Footer", "Provides closing info like copyright, links, or contact details."],
    ["main", "Main", "Contains the primary unique content of the page. Only one per page."],
    ["aside", "Aside", "Contains side content related to the main content, like sidebars."]
  ];
  for (const [tag, name, description] of containers) registerContainer(registry, tag, name, description);

  registry.registerBlock({
    id: "html.element",
    language: "html",
    category: "structure",
    displayName: "Custom Element",
    description: "Creates a custom HTML element with any tag, ID, and class you choose.",
    icon: "brackets",
    kind: "container",
    connectionType: BODY,
    placementContexts: ["html.body"],
    inputs: [
      input("tag", "Tag", { defaultValue: "div", required: true }),
      input("id", "ID", { defaultValue: "" }),
      input("className", "Class", { defaultValue: "" }),
      input("attribute", "Extra attribute", { defaultValue: "", accepts: [ATTRIBUTE] })
    ],
    slots: [slot("children", "Content", [BODY, COMMENT], { context: "html.body" })],
    generator(block, ctx, level) {
      const tag = sanitizeTag(ctx.input(block, "tag", "div"));
      const extra = block.inputs.attribute.blockId ? ` ${ctx.generateExpression(block.inputs.attribute.blockId)}` : "";
      const preserved = preservedHtmlAttrs(block, ctx, ["id", "class"]);
      const children = ctx.generateSlot(block, "children", level + 1);
      const i = ctx.indent(level);
      const rawText = block.sourceMetadata?.html?.rawTextContent;
      if (block.sourceMetadata?.html?.void) return `${i}<${tag}${attrs(block, ctx)}${extra}${preserved}>`;
      if (typeof rawText === "string") return `${i}<${tag}${attrs(block, ctx)}${extra}${preserved}>${rawText}</${tag}>`;
      return [`${i}<${tag}${attrs(block, ctx)}${extra}${preserved}>`, children, `${i}</${tag}>`].filter(Boolean).join("\n");
    },
    documentation: docs("Creates a configurable HTML container.", {
      commonMistake: "Using an invalid tag name.",
      learningObjective: "Connect semantic structure to generated markup."
    }),
    searchTerms: ["custom", "tag", "container"]
  });

  registry.registerBlock({
    id: "html.heading",
    language: "html",
    category: "text",
    displayName: "Heading",
    description: "Adds a heading. Level 1 is the largest and most important; level 6 is the smallest.",
    icon: "heading",
    connectionType: BODY,
    placementContexts: ["html.body"],
    inputs: [
      input("level", "Level", { defaultValue: "1", control: "select", options: ["1", "2", "3", "4", "5", "6"] }),
      input("text", "Text", { defaultValue: "Hello, world!", required: true, accepts: [TEXT] }),
      input("id", "ID", { defaultValue: "" }),
      input("className", "Class", { defaultValue: "" })
    ],
    generator(block, ctx, level) {
      const headingLevel = Math.min(6, Math.max(1, Number.parseInt(ctx.input(block, "level", "1"), 10) || 1));
      const text = block.inputs.text.blockId ? ctx.generateExpression(block.inputs.text.blockId) : ctx.htmlText(ctx.input(block, "text"));
      return `${ctx.indent(level)}<h${headingLevel}${attrs(block, ctx)}${preservedHtmlAttrs(block, ctx, ["id", "class"])}>${text}</h${headingLevel}>`;
    },
    documentation: docs("Creates a section heading with semantic importance.", {
      why: "Headings create an accessible content outline.",
      commonMistake: "Choosing heading levels for size instead of document hierarchy.",
      learningObjective: "Use semantic heading order."
    }),
    searchTerms: ["title", "h1", "h2"]
  });

  registry.registerBlock({
    id: "html.paragraph",
    language: "html",
    category: "text",
    displayName: "Paragraph",
    description: "Adds a paragraph element for a block of text content.",
    icon: "paragraph",
    connectionType: BODY,
    placementContexts: ["html.body"],
    inputs: [input("text", "Text", { defaultValue: "Write something meaningful.", required: true, accepts: [TEXT] }), input("className", "Class", { defaultValue: "" })],
    generator(block, ctx, level) {
      const text = block.inputs.text.blockId ? ctx.generateExpression(block.inputs.text.blockId) : ctx.htmlText(ctx.input(block, "text"));
      return `${ctx.indent(level)}<p${attrs(block, ctx, ["className"])}${preservedHtmlAttrs(block, ctx, ["class"])}>${text}</p>`;
    },
    documentation: docs("Represents a paragraph of prose.")
  });

  registry.registerBlock({
    id: "html.text",
    language: "html",
    category: "text",
    displayName: "Text",
    description: "Inserts plain text into a container without wrapping it in an extra HTML tag. This block stacks in place; to feed text into another block's input, connect a Text Value block here or there instead.",
    icon: "type",
    connectionType: BODY,
    placementContexts: ["html.body"],
    inputs: [input("text", "Text", { defaultValue: "Text", required: true, accepts: [TEXT] })],
    generator(block, ctx, level) {
      const text = block.inputs.text.blockId ? ctx.generateExpression(block.inputs.text.blockId) : ctx.htmlText(ctx.input(block, "text"));
      return `${ctx.indent(level)}${text}`;
    },
    documentation: docs("Inserts text without adding a surrounding HTML element.", {
      why: "Sometimes words belong directly inside a container with no extra tag.",
      commonMistake: "Confusing this placed block with Text Value. This one stacks on the canvas; Text Value plugs into inputs.",
      learningObjective: "Distinguish placed content from connectable values."
    }),
    searchTerms: ["text", "words", "plain"]
  });

  registry.registerBlock({
    id: "html.link",
    language: "html",
    category: "media",
    displayName: "Link",
    description: "Creates a clickable link to another page or URL.",
    icon: "link",
    connectionType: BODY,
    placementContexts: ["html.body"],
    inputs: [
      input("text", "Text", { defaultValue: "Learn more", required: true, accepts: [TEXT] }),
      input("href", "Destination", { defaultValue: "https://example.com", required: true }),
      input("target", "Open in", { defaultValue: "same tab", control: "select", options: ["same tab", "new tab"] }),
      input("className", "Class", { defaultValue: "" })
    ],
    generator(block, ctx, level) {
      const text = block.inputs.text.blockId ? ctx.generateExpression(block.inputs.text.blockId) : ctx.htmlText(ctx.input(block, "text"));
      const newTab = ctx.input(block, "target") === "new tab";
      const importedRel = sourceHtmlAttribute(block, "rel");
      const target = newTab ? ' target="_blank"' : "";
      const rel = importedRel !== null ? ` rel="${ctx.htmlAttribute(importedRel)}"` : (newTab ? ' rel="noopener noreferrer"' : "");
      return `${ctx.indent(level)}<a href="${ctx.htmlAttribute(ctx.input(block, "href", "#"))}"${attrs(block, ctx, ["className"])}${target}${rel}${preservedHtmlAttrs(block, ctx, ["href", "target", "rel", "class"])}>${text}</a>`;
    },
    documentation: docs("Connects the current page to another resource.")
  });

  registry.registerBlock({
    id: "html.image",
    language: "html",
    category: "media",
    displayName: "Image",
    description: "Embeds an image on the page. Always include alt text for accessibility.",
    icon: "image",
    connectionType: BODY,
    placementContexts: ["html.body"],
    inputs: [
      input("src", "Source", { defaultValue: "https://picsum.photos/640/400", required: true }),
      input("alt", "Alternative text", { defaultValue: "Descriptive image" }),
      input("className", "Class", { defaultValue: "" }),
      input("loading", "Loading", { defaultValue: "lazy", control: "select", options: ["lazy", "eager"] })
    ],
    generator(block, ctx, level) {
      const importedWithoutSrc = block.sourceMetadata?.importedFromSource === true && sourceHtmlAttribute(block, "src") === null;
      const importedWithoutAlt = block.sourceMetadata?.importedFromSource === true && sourceHtmlAttribute(block, "alt") === null;
      const importedWithoutLoading = block.sourceMetadata?.importedFromSource === true && sourceHtmlAttribute(block, "loading") === null;
      const src = importedWithoutSrc ? "" : ` src="${ctx.htmlAttribute(ctx.input(block, "src"))}"`;
      const alt = importedWithoutAlt ? "" : ` alt="${ctx.htmlAttribute(ctx.input(block, "alt"))}"`;
      const loading = importedWithoutLoading ? "" : ` loading="${ctx.htmlAttribute(ctx.input(block, "loading", "lazy"))}"`;
      return `${ctx.indent(level)}<img${src}${alt}${loading}${attrs(block, ctx, ["className"])}${preservedHtmlAttrs(block, ctx, ["src", "alt", "loading", "class"])}>`;
    },
    documentation: docs("Embeds an image in the page.", {
      why: "Alternative text makes an informative image understandable when it cannot be seen. An empty alt attribute is correct for a purely decorative image.",
      commonMistake: "Leaving alternative text empty for an informative image, or describing a decorative image that should be ignored by assistive technology."
    })
  });

  registry.registerBlock({
    id: "html.button",
    language: "html",
    category: "forms",
    displayName: "Button",
    description: "Creates a clickable button. Use type button, submit, or reset for forms.",
    icon: "button",
    connectionType: BODY,
    placementContexts: ["html.body"],
    inputs: [
      input("text", "Label", { defaultValue: "Click me", required: true, accepts: [TEXT] }),
      input("type", "Type", { defaultValue: "button", control: "select", options: ["button", "submit", "reset"] }),
      input("id", "ID", { defaultValue: "action-button" }),
      input("className", "Class", { defaultValue: "" })
    ],
    generator(block, ctx, level) {
      const text = block.inputs.text.blockId ? ctx.generateExpression(block.inputs.text.blockId) : ctx.htmlText(ctx.input(block, "text"));
      const importedWithoutType = block.sourceMetadata?.importedFromSource === true && sourceHtmlAttribute(block, "type") === null;
      const type = importedWithoutType ? "" : ` type="${ctx.htmlAttribute(ctx.input(block, "type", "button"))}"`;
      return `${ctx.indent(level)}<button${type}${attrs(block, ctx)}${preservedHtmlAttrs(block, ctx, ["type", "id", "class"])}>${text}</button>`;
    },
    documentation: docs("Creates a button that can submit a form or trigger JavaScript.", {
      commonMistake: "Using a div when a real button provides keyboard and accessibility behavior."
    })
  });

  registry.registerBlock({
    id: "html.input",
    language: "html",
    category: "forms",
    displayName: "Input",
    description: "Creates a form input field for text, email, numbers, dates, and more.",
    icon: "input",
    connectionType: BODY,
    placementContexts: ["html.body"],
    inputs: [
      input("type", "Type", { defaultValue: "text", control: "select", options: ["text", "email", "password", "number", "date", "checkbox"] }),
      input("name", "Name", { defaultValue: "field", required: true }),
      input("placeholder", "Placeholder", { defaultValue: "Enter a value" }),
      input("id", "ID", { defaultValue: "field" }),
      input("className", "Class", { defaultValue: "" })
    ],
    generator(block, ctx, level) {
      const placeholder = ctx.input(block, "placeholder", "");
      const placeholderAttr = placeholder ? ` placeholder="${ctx.htmlAttribute(placeholder)}"` : "";
      return `${ctx.indent(level)}<input type="${ctx.htmlAttribute(ctx.input(block, "type", "text"))}" name="${ctx.htmlAttribute(ctx.input(block, "name"))}"${placeholderAttr}${attrs(block, ctx)}${preservedHtmlAttrs(block, ctx, ["type", "name", "placeholder", "id", "class"])}>`;
    },
    documentation: docs("Collects a value from the user.")
  });

  registry.registerBlock({
    id: "html.label",
    language: "html",
    category: "forms",
    displayName: "Label",
    description: "Connects a text label to a form input, improving accessibility.",
    icon: "tag",
    connectionType: BODY,
    placementContexts: ["html.body"],
    inputs: [input("text", "Text", { defaultValue: "Field label", required: true, accepts: [TEXT] }), input("forId", "For input ID", { defaultValue: "field", required: true })],
    generator(block, ctx, level) {
      const text = block.inputs.text.blockId ? ctx.generateExpression(block.inputs.text.blockId) : ctx.htmlText(ctx.input(block, "text"));
      return `${ctx.indent(level)}<label for="${ctx.htmlAttribute(ctx.input(block, "forId"))}"${preservedHtmlAttrs(block, ctx, ["for"])}>${text}</label>`;
    },
    documentation: docs("Associates text with a form control.")
  });

  registry.registerBlock({
    id: "html.form",
    language: "html",
    category: "forms",
    displayName: "Form",
    description: "Groups form inputs together. The action determines where the data is sent.",
    icon: "form",
    kind: "container",
    connectionType: BODY,
    placementContexts: ["html.body"],
    inputs: [
      input("action", "Action", { defaultValue: "#" }),
      input("method", "Method", { defaultValue: "post", control: "select", options: ["get", "post"] }),
      input("id", "ID", { defaultValue: "" }),
      input("className", "Class", { defaultValue: "" })
    ],
    slots: [slot("children", "Fields and controls", [BODY, COMMENT], { context: "html.body" })],
    generator(block, ctx, level) {
      const i = ctx.indent(level);
      const children = ctx.generateSlot(block, "children", level + 1);
      const importedWithoutAction = block.sourceMetadata?.importedFromSource === true && sourceHtmlAttribute(block, "action") === null;
      const action = importedWithoutAction ? "" : ` action="${ctx.htmlAttribute(ctx.input(block, "action", "#"))}"`;
      return [`${i}<form${action} method="${ctx.htmlAttribute(ctx.input(block, "method", "post"))}"${attrs(block, ctx)}${preservedHtmlAttrs(block, ctx, ["action", "method", "id", "class"])}>`, children, `${i}</form>`].filter(Boolean).join("\n");
    },
    documentation: docs("Groups input controls and defines how their values are submitted.")
  });

  registry.registerBlock({
    id: "html.list",
    language: "html",
    category: "data",
    displayName: "List",
    description: "Creates a list container. Check Ordered for numbered, or leave unchecked for bullets.",
    icon: "list",
    kind: "container",
    connectionType: BODY,
    placementContexts: ["html.body"],
    inputs: [input("ordered", "Ordered", { defaultValue: false, control: "checkbox" }), input("className", "Class", { defaultValue: "" })],
    slots: [slot("items", "List items", [LIST_ITEM, COMMENT], { context: "html.list-items" })],
    generator(block, ctx, level) {
      const tag = ctx.booleanInput(block, "ordered") ? "ol" : "ul";
      const i = ctx.indent(level);
      const items = ctx.generateSlot(block, "items", level + 1);
      return [`${i}<${tag}${attrs(block, ctx, ["className"])}${preservedHtmlAttrs(block, ctx, ["class"])}>`, items, `${i}</${tag}>`].filter(Boolean).join("\n");
    },
    documentation: docs("Groups related items in a list.")
  });

  registry.registerBlock({
    id: "html.list-item",
    language: "html",
    category: "data",
    displayName: "List Item",
    description: "Adds a single item inside an ordered or unordered list.",
    icon: "list-item",
    connectionType: LIST_ITEM,
    placementContexts: ["html.list-items"],
    inputs: [input("text", "Text", { defaultValue: "List item", required: true, accepts: [TEXT] })],
    generator(block, ctx, level) {
      const text = block.inputs.text.blockId ? ctx.generateExpression(block.inputs.text.blockId) : ctx.htmlText(ctx.input(block, "text"));
      return `${ctx.indent(level)}<li${preservedHtmlAttrs(block, ctx)}>${text}</li>`;
    },
    documentation: docs("Represents one item inside an ordered or unordered list.")
  });

  registry.registerBlock({
    id: "html.comment",
    language: "html",
    category: "document",
    displayName: "Comment",
    description: "Adds an invisible comment in the HTML source for other developers to read.",
    icon: "comment",
    connectionType: COMMENT,
    placementContexts: ["html.head", "html.body", "html.list-items"],
    inputs: [input("text", "Comment", { defaultValue: "Explain this section", required: true })],
    generator(block, ctx, level) {
      // `--` would terminate the comment early and corrupt the page, so it is
      // spaced out. The validator still flags it so the text gets fixed.
      const safe = String(ctx.input(block, "text")).replaceAll("--", "- -");
      return `${ctx.indent(level)}<!-- ${safe} -->`;
    },
    documentation: docs("Adds a developer note to the source code.")
  });

  registry.registerBlock({
    id: "html.value.text",
    language: "html",
    category: "values",
    displayName: "Text Value",
    description: "Provides a text value that can be connected to other blocks' text inputs. Unlike the Text block, this one never stacks — it only plugs in.",
    icon: "value",
    kind: "value",
    stackable: false,
    outputType: TEXT,
    inputs: [input("value", "Value", { defaultValue: "Connected text", required: true })],
    generator(block, ctx) {
      return ctx.htmlText(ctx.input(block, "value"));
    },
    documentation: docs("A connectable text value.", {
      why: "Inputs that accept text need a value block to connect.",
      commonMistake: "Trying to stack this block on the canvas. Use the Text block for placed content.",
      learningObjective: "Connect values into inputs."
    }),
    searchTerms: ["text", "value", "string", "connect"]
  });

  registry.registerBlock({
    id: "html.value.attribute",
    language: "html",
    category: "values",
    displayName: "Attribute",
    description: "Creates an HTML attribute like aria-label or data-id to attach to an element.",
    icon: "tag",
    kind: "attribute",
    stackable: false,
    outputType: ATTRIBUTE,
    inputs: [input("name", "Name", { defaultValue: "aria-label", required: true }), input("value", "Value", { defaultValue: "Description", required: true })],
    generator(block, ctx) {
      const name = ctx.input(block, "name", "aria-label").trim();
      return `${name}="${ctx.htmlAttribute(ctx.input(block, "value"))}"`;
    },
    documentation: docs("Adds an attribute to a configurable element.")
  });
}

function registerContainer(registry, tag, displayName, description) {
  registry.registerBlock({
    id: `html.${tag}`,
    language: "html",
    category: "structure",
    displayName,
    description,
    icon: "container",
    kind: "container",
    connectionType: BODY,
    placementContexts: ["html.body"],
    inputs: [input("id", "ID", { defaultValue: "" }), input("className", "Class", { defaultValue: "" })],
    slots: [slot("children", "Content", [BODY, COMMENT], { context: "html.body" })],
    generator(block, ctx, level) {
      const i = ctx.indent(level);
      const children = ctx.generateSlot(block, "children", level + 1);
      return [`${i}<${tag}${attrs(block, ctx)}${preservedHtmlAttrs(block, ctx, ["id", "class"])}>`, children, `${i}</${tag}>`].filter(Boolean).join("\n");
    },
    documentation: docs(description, {
      learningObjective: `Use the <${tag}> element appropriately in a page structure.`
    })
  });
}

function generateImportedHead(block, ctx, level, title) {
  const sequence = block.sourceMetadata?.html?.headSequence ?? [];
  const parts = [];
  for (const entry of sequence) {
    if (entry?.kind === "title") {
      parts.push(`${ctx.indent(level)}<title>${title}</title>`);
      continue;
    }
    if (entry?.kind === "raw") {
      const raw = String(entry.preservation?.originalSource ?? entry.source ?? "");
      if (raw) parts.push(indentRawSource(raw, ctx, level));
      continue;
    }
    if (entry?.kind === "node" && entry.sourceNodeId) {
      const target = Object.values(ctx.nodes).find((candidate) => candidate.sourceMapping?.sourceNodeId === entry.sourceNodeId);
      if (target) parts.push(ctx.generateFlow(target.id, level, { onlyFirst: true }));
    }
  }
  return parts.filter(Boolean).join("\n");
}

function renderDocumentAttributes(block, ctx, attributes) {
  const imported = Array.isArray(attributes) ? attributes : [];
  const withoutLang = imported.filter((attribute) => String(attribute?.name ?? "").toLowerCase() !== "lang");
  const lang = ctx.input(block, "lang", "").trim();
  return `${lang ? ` lang="${ctx.htmlAttribute(lang)}"` : ""}${allSourceHtmlAttrs(withoutLang, ctx)}`;
}

function indentRawSource(source, ctx, level) {
  const indentation = ctx.indent(level);
  return `${indentation}${String(source ?? "")}`;
}

function sanitizeTag(value) {
  return String(value ?? "").trim().toLowerCase() || "div";
}
