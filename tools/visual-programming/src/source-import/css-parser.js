import { RELATIONSHIP_ENDPOINT_KINDS, RELATIONSHIP_TYPES } from "../core/relationships.js";
import {
  SUPPORT_STATUS,
  addIntermediateNode,
  createIntermediateFile,
  createIntermediateNode,
  createIntermediateRelationship,
  createIntermediateRepresentation
} from "./intermediate-representation.js";
import { stableImportId } from "./stable-id.js";
import { importPerformanceNow, incrementImportMetric, recordImportPhase } from "./import-performance.js";

const RULE_LIST_AT_RULES = new Set(["media", "supports", "layer", "container", "scope", "document", "starting-style"]);
const DECLARATION_LIST_AT_RULES = new Set(["font-face", "page", "property", "counter-style", "font-palette-values"]);
const KEYFRAMES_AT_RULES = new Set(["keyframes", "-webkit-keyframes"]);
const NATIVE_AT_RULES = new Set(["media"]);

/**
 * Parses CSS into a small syntax tree using a tokenizer/recursive-descent parser.
 * This is deliberately structural: strings, comments, (), [], {} and at-rule
 * blocks are consumed as syntax, never by regex-based rule splitting.
 */
export function parseCssDocument(source) {
  const parser = new CssAstParser(String(source ?? ""));
  return parser.parse();
}

export function parseCssSourceToIntermediateRepresentation(sourceFile, { performanceMetrics = null } = {}) {
  if (!sourceFile || sourceFile.language !== "css" || typeof sourceFile.source !== "string") {
    throw new Error("A CSS source-import file is required.");
  }

  const parseStartedAt = importPerformanceNow();
  const ast = parseCssDocument(sourceFile.source);
  recordImportPhase(performanceMetrics, "parsingMs", parseStartedAt);
  incrementImportMetric(performanceMetrics, "filesParsed");
  const irStartedAt = importPerformanceNow();
  const file = createIntermediateFile({
    id: stableImportId("source_css_file", sourceFile.path, sourceFile.source),
    path: sourceFile.path,
    language: "css",
    source: sourceFile.source,
    metadata: { sourceImporter: "css", parser: "nexora-css-tokenizer-v1" }
  });
  const relationships = [];
  const counters = {
    rules: 0,
    declarations: 0,
    selectors: 0,
    variables: 0,
    comments: 0,
    atRules: 0,
    unsupported: 0
  };

  for (let index = 0; index < ast.children.length; index += 1) {
    const node = buildIntermediateNode(ast.children[index], null, `root/${index}`, {
      sourceFile,
      file,
      source: sourceFile.source,
      relationships,
      counters,
      lines: ast.lines
    });
    if (!node) continue;
    addIntermediateNode(file, node, { root: true });
  }

  const representation = createIntermediateRepresentation({
    id: stableImportId("source_css_ir", sourceFile.path, sourceFile.source),
    files: [file],
    relationships,
    metadata: {
      sourceImporter: "css",
      parser: "nexora-css-tokenizer-v1",
      warnings: ast.warnings.map((warning) => ({ ...warning })),
      stats: { ...counters }
    }
  });
  recordImportPhase(performanceMetrics, "irGenerationMs", irStartedAt);
  return representation;
}

class CssAstParser {
  constructor(source) {
    this.source = source;
    this.index = 0;
    this.length = source.length;
    this.warnings = [];
    this.lines = buildLineStarts(source);
  }

  parse() {
    return {
      type: "stylesheet",
      start: 0,
      end: this.length,
      children: this.parseRuleList(null),
      warnings: [...this.warnings],
      lines: [...this.lines]
    };
  }

  parseRuleList(stopChar) {
    const children = [];
    while (this.index < this.length) {
      this.skipWhitespace();
      if (stopChar && this.peek() === stopChar) {
        this.index += 1;
        return children;
      }
      if (this.index >= this.length) break;
      if (this.startsComment()) {
        children.push(this.parseComment());
        continue;
      }
      if (this.peek() === "@") {
        children.push(this.parseAtRule());
        continue;
      }
      const rule = this.parseQualifiedRule();
      if (rule) children.push(rule);
      else this.recoverOneCharacter("Unable to parse CSS rule.");
    }
    if (stopChar) this.warn("unclosed-block", `Expected '${stopChar}' before the end of the stylesheet.`, this.length);
    return children;
  }

  parseQualifiedRule({ keyframe = false } = {}) {
    const start = this.index;
    const delimiter = this.scanUntilTopLevel(new Set(["{", "}", ";"]));
    if (!delimiter || delimiter.char !== "{") {
      const end = delimiter?.index ?? this.length;
      const raw = this.source.slice(start, end).trim();
      if (delimiter?.char === ";") this.index = delimiter.index + 1;
      if (delimiter?.char === "}") this.index = delimiter.index;
      if (raw) {
        this.warn("malformed-rule", `Could not parse CSS rule '${truncate(raw, 48)}'.`, start);
        return { type: "raw", start, end: this.index || end, raw: this.source.slice(start, this.index || end) };
      }
      return null;
    }

    const selector = this.source.slice(start, delimiter.index).trim();
    if (!selector) this.warn("empty-selector", "A CSS rule has an empty selector.", start);
    this.index = delimiter.index + 1;
    const children = this.parseDeclarationList("}");
    const end = this.index;
    return {
      type: keyframe ? "keyframe" : "rule",
      selector,
      start,
      end,
      children,
      raw: this.source.slice(start, end)
    };
  }

  parseDeclarationList(stopChar) {
    const children = [];
    while (this.index < this.length) {
      this.skipWhitespace();
      if (this.peek() === stopChar) {
        this.index += 1;
        return children;
      }
      if (this.index >= this.length) break;
      if (this.startsComment()) {
        children.push(this.parseComment());
        continue;
      }
      if (this.peek() === "@") {
        children.push(this.parseAtRule());
        continue;
      }

      const start = this.index;
      const delimiter = this.scanUntilTopLevel(new Set([":", ";", "{", "}"]));
      if (!delimiter) {
        const raw = this.source.slice(start).trim();
        if (raw) {
          this.warn("malformed-declaration", `Could not parse CSS declaration '${truncate(raw, 48)}'.`, start);
          children.push({ type: "raw", start, end: this.length, raw: this.source.slice(start) });
        }
        this.index = this.length;
        break;
      }

      if (delimiter.char === "}") {
        const raw = this.source.slice(start, delimiter.index).trim();
        if (raw) {
          this.warn("malformed-declaration", `Could not parse CSS declaration '${truncate(raw, 48)}'.`, start);
          children.push({ type: "raw", start, end: delimiter.index, raw: this.source.slice(start, delimiter.index) });
        }
        this.index = delimiter.index + 1;
        return children;
      }

      if (delimiter.char === "{") {
        this.index = start;
        const nested = this.parseQualifiedRule();
        if (nested) {
          nested.nested = true;
          children.push(nested);
        }
        continue;
      }

      if (delimiter.char === ";") {
        const raw = this.source.slice(start, delimiter.index + 1);
        this.index = delimiter.index + 1;
        if (raw.trim()) {
          this.warn("malformed-declaration", `Could not parse CSS declaration '${truncate(raw.trim(), 48)}'.`, start);
          children.push({ type: "raw", start, end: this.index, raw });
        }
        continue;
      }

      const property = this.source.slice(start, delimiter.index).trim();
      this.index = delimiter.index + 1;
      const valueStart = this.index;
      const valueDelimiter = this.scanDeclarationValue(stopChar);
      const valueEnd = valueDelimiter?.index ?? this.length;
      const value = this.source.slice(valueStart, valueEnd).trim();
      let end = valueEnd;
      if (valueDelimiter?.char === ";") {
        this.index = valueDelimiter.index + 1;
        end = this.index;
      } else if (valueDelimiter?.char === stopChar) {
        this.index = valueDelimiter.index;
      } else {
        this.index = this.length;
      }

      if (!property) {
        this.warn("empty-property", "A CSS declaration has an empty property name.", start);
        children.push({ type: "raw", start, end, raw: this.source.slice(start, end) });
      } else {
        children.push({
          type: "declaration",
          property,
          value,
          important: hasImportantFlag(value),
          start,
          end,
          raw: this.source.slice(start, end)
        });
      }
    }
    this.warn("unclosed-block", `Expected '${stopChar}' before the end of the stylesheet.`, this.length);
    return children;
  }

  parseAtRule() {
    const start = this.index;
    this.index += 1;
    const nameStart = this.index;
    this.consumeIdentifier();
    const name = this.source.slice(nameStart, this.index).trim().toLowerCase();
    if (!name) this.warn("malformed-at-rule", "An at-rule is missing its name.", start);
    const preludeStart = this.index;
    const delimiter = this.scanUntilTopLevel(new Set([";", "{", "}"]));
    if (!delimiter) {
      this.index = this.length;
      this.warn("unterminated-at-rule", `@${name || "?"} does not terminate before end of file.`, start);
      return {
        type: "at-rule",
        name,
        prelude: this.source.slice(preludeStart).trim(),
        blockKind: null,
        children: [],
        start,
        end: this.length,
        raw: this.source.slice(start)
      };
    }

    const prelude = this.source.slice(preludeStart, delimiter.index).trim();
    if (delimiter.char === ";") {
      this.index = delimiter.index + 1;
      return { type: "at-rule", name, prelude, blockKind: null, children: [], start, end: this.index, raw: this.source.slice(start, this.index) };
    }
    if (delimiter.char === "}") {
      this.warn("malformed-at-rule", `@${name || "?"} is missing a block or semicolon.`, start);
      this.index = delimiter.index;
      return { type: "at-rule", name, prelude, blockKind: null, children: [], start, end: delimiter.index, raw: this.source.slice(start, delimiter.index) };
    }

    this.index = delimiter.index + 1;
    let children = [];
    let blockKind = "raw";
    if (KEYFRAMES_AT_RULES.has(name)) {
      blockKind = "keyframes";
      children = this.parseKeyframeList("}");
    } else if (DECLARATION_LIST_AT_RULES.has(name)) {
      blockKind = "declarations";
      children = this.parseDeclarationList("}");
    } else if (RULE_LIST_AT_RULES.has(name)) {
      blockKind = "rules";
      children = this.parseRuleList("}");
    } else {
      this.consumeRawBlock();
    }
    return { type: "at-rule", name, prelude, blockKind, children, start, end: this.index, raw: this.source.slice(start, this.index) };
  }

  parseKeyframeList(stopChar) {
    const children = [];
    while (this.index < this.length) {
      this.skipWhitespace();
      if (this.peek() === stopChar) {
        this.index += 1;
        return children;
      }
      if (this.startsComment()) {
        children.push(this.parseComment());
        continue;
      }
      const rule = this.parseQualifiedRule({ keyframe: true });
      if (rule) children.push(rule);
      else this.recoverOneCharacter("Unable to parse keyframe rule.");
    }
    this.warn("unclosed-block", `Expected '${stopChar}' before the end of the keyframes block.`, this.length);
    return children;
  }

  parseComment() {
    const start = this.index;
    this.index += 2;
    const contentStart = this.index;
    while (this.index < this.length && !this.startsWith("*/")) this.index += 1;
    const value = this.source.slice(contentStart, this.index);
    if (this.startsWith("*/")) this.index += 2;
    else this.warn("unterminated-comment", "A CSS comment is missing its closing */.", start);
    return { type: "comment", value, start, end: this.index, raw: this.source.slice(start, this.index) };
  }

  scanUntilTopLevel(terminators) {
    let cursor = this.index;
    let parenDepth = 0;
    let bracketDepth = 0;
    while (cursor < this.length) {
      const char = this.source[cursor];
      if (char === "/" && this.source[cursor + 1] === "*") {
        cursor = this.skipCommentAt(cursor);
        continue;
      }
      if (char === '"' || char === "'") {
        cursor = this.skipStringAt(cursor, char);
        continue;
      }
      if (char === "\\") {
        cursor += Math.min(2, this.length - cursor);
        continue;
      }
      if (char === "(") parenDepth += 1;
      else if (char === ")" && parenDepth > 0) parenDepth -= 1;
      else if (char === "[") bracketDepth += 1;
      else if (char === "]" && bracketDepth > 0) bracketDepth -= 1;
      else if (parenDepth === 0 && bracketDepth === 0 && terminators.has(char)) return { char, index: cursor };
      cursor += 1;
    }
    return null;
  }

  scanDeclarationValue(stopChar) {
    let cursor = this.index;
    let parenDepth = 0;
    let bracketDepth = 0;
    let braceDepth = 0;
    while (cursor < this.length) {
      const char = this.source[cursor];
      if (char === "/" && this.source[cursor + 1] === "*") {
        cursor = this.skipCommentAt(cursor);
        continue;
      }
      if (char === '"' || char === "'") {
        cursor = this.skipStringAt(cursor, char);
        continue;
      }
      if (char === "\\") {
        cursor += Math.min(2, this.length - cursor);
        continue;
      }
      if (char === "(") parenDepth += 1;
      else if (char === ")" && parenDepth > 0) parenDepth -= 1;
      else if (char === "[") bracketDepth += 1;
      else if (char === "]" && bracketDepth > 0) bracketDepth -= 1;
      else if (char === "{" && parenDepth === 0 && bracketDepth === 0) braceDepth += 1;
      else if (char === "}" && parenDepth === 0 && bracketDepth === 0) {
        if (braceDepth > 0) braceDepth -= 1;
        else return { char: stopChar, index: cursor };
      } else if (char === ";" && parenDepth === 0 && bracketDepth === 0 && braceDepth === 0) {
        return { char: ";", index: cursor };
      }
      cursor += 1;
    }
    return null;
  }

  consumeRawBlock() {
    let depth = 1;
    while (this.index < this.length && depth > 0) {
      const char = this.peek();
      if (this.startsComment()) {
        this.parseComment();
        continue;
      }
      if (char === '"' || char === "'") {
        this.index = this.skipStringAt(this.index, char);
        continue;
      }
      if (char === "\\") {
        this.index += Math.min(2, this.length - this.index);
        continue;
      }
      if (char === "{") depth += 1;
      else if (char === "}") depth -= 1;
      this.index += 1;
    }
    if (depth > 0) this.warn("unclosed-block", "An at-rule block is missing its closing }.", this.length);
  }

  consumeIdentifier() {
    while (this.index < this.length) {
      const code = this.source.charCodeAt(this.index);
      const char = this.source[this.index];
      const alpha = (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
      const digit = code >= 48 && code <= 57;
      if (alpha || digit || char === "-" || char === "_" || code >= 0x80) {
        this.index += 1;
        continue;
      }
      if (char === "\\" && this.index + 1 < this.length) {
        this.index += 2;
        continue;
      }
      break;
    }
  }

  skipWhitespace() {
    while (this.index < this.length) {
      const char = this.source[this.index];
      if (char === " " || char === "\t" || char === "\r" || char === "\n" || char === "\f") this.index += 1;
      else break;
    }
  }

  skipCommentAt(start) {
    let cursor = start + 2;
    while (cursor < this.length && !(this.source[cursor] === "*" && this.source[cursor + 1] === "/")) cursor += 1;
    return cursor < this.length ? cursor + 2 : this.length;
  }

  skipStringAt(start, quote) {
    let cursor = start + 1;
    while (cursor < this.length) {
      const char = this.source[cursor];
      if (char === "\\") {
        if (this.source[cursor + 1] === "\r" && this.source[cursor + 2] === "\n") cursor += 3;
        else cursor += Math.min(2, this.length - cursor);
        continue;
      }
      if (char === quote) return cursor + 1;
      if (char === "\n" || char === "\r" || char === "\f") return cursor;
      cursor += 1;
    }
    return cursor;
  }

  recoverOneCharacter(message) {
    this.warn("parser-recovery", message, this.index);
    this.index += 1;
  }

  warn(code, message, offset) {
    const position = offsetToPosition(this.lines, Math.max(0, Math.min(this.length, offset)));
    this.warnings.push({ code, message, line: position.line, column: position.column });
  }

  startsComment() { return this.startsWith("/*"); }
  startsWith(value) { return this.source.startsWith(value, this.index); }
  peek() { return this.source[this.index] ?? ""; }
}

function buildIntermediateNode(astNode, parentId, path, context) {
  if (!astNode) return null;
  const id = stableImportId("source_css_node", context.sourceFile.path, path, astNode.start, astNode.end, astNode.type);
  const range = sourceRangeForOffsets(context.lines, astNode.start, astNode.end);
  let type = "css.raw";
  let supportStatus = SUPPORT_STATUS.SUPPORTED;
  let properties = {};
  let metadata = { css: { kind: astNode.type } };
  let rawSource = null;

  if (astNode.type === "rule") {
    type = "css.rule";
    properties = { selector: astNode.selector };
    const selectors = splitCssSelectorList(astNode.selector);
    if (astNode.nested) {
      supportStatus = SUPPORT_STATUS.UNSUPPORTED;
      rawSource = astNode.raw;
      context.counters.unsupported += 1;
    }
    metadata.css = { kind: "rule", selector: astNode.selector, selectors, nested: Boolean(astNode.nested), rawSource };
    context.counters.rules += 1;
    context.counters.selectors += selectors.length || 1;
    context.relationships.push(createIntermediateRelationship({
      id: stableImportId("css_selector_rel", context.sourceFile.path, id, astNode.selector),
      type: RELATIONSHIP_TYPES.SELECTOR,
      subtype: "CSS_SELECTOR",
      source: { kind: RELATIONSHIP_ENDPOINT_KINDS.SOURCE_NODE, id, fileId: context.file.id },
      target: null,
      resolved: false,
      key: "selector",
      metadata: { selector: astNode.selector, selectors }
    }));
  } else if (astNode.type === "declaration") {
    type = "css.declaration";
    properties = { name: astNode.property, value: astNode.value };
    const variableReferences = extractCssVariableReferences(astNode.value);
    const customProperty = astNode.property.startsWith("--") ? astNode.property : null;
    metadata.css = {
      kind: "declaration",
      property: astNode.property,
      value: astNode.value,
      important: Boolean(astNode.important),
      customProperty,
      variableReferences
    };
    context.counters.declarations += 1;
    if (customProperty) context.counters.variables += 1;
    for (const variable of variableReferences) {
      context.relationships.push(createIntermediateRelationship({
        id: stableImportId("css_var_ref", context.sourceFile.path, id, variable),
        type: RELATIONSHIP_TYPES.REFERENCE,
        subtype: "CSS_VARIABLE",
        source: { kind: RELATIONSHIP_ENDPOINT_KINDS.SOURCE_NODE, id, fileId: context.file.id },
        target: null,
        resolved: false,
        key: "value",
        metadata: { name: variable }
      }));
    }
  } else if (astNode.type === "comment") {
    type = "css.comment";
    properties = { text: astNode.value.trim() };
    metadata.css = { kind: "comment" };
    rawSource = astNode.raw ?? context.source.slice(astNode.start, astNode.end);
    context.counters.comments += 1;
  } else if (astNode.type === "at-rule") {
    type = "css.at-rule";
    const name = astNode.name.toLowerCase();
    const native = NATIVE_AT_RULES.has(name);
    supportStatus = native ? SUPPORT_STATUS.SUPPORTED : SUPPORT_STATUS.UNSUPPORTED;
    properties = { name, prelude: astNode.prelude };
    rawSource = native ? null : astNode.raw;
    const importReference = name === "import" ? parseCssImportReference(astNode.prelude) : null;
    metadata.css = {
      kind: "at-rule",
      name,
      prelude: astNode.prelude,
      blockKind: astNode.blockKind,
      importReference,
      rawSource: rawSource ?? null
    };
    context.counters.atRules += 1;
    if (!native) context.counters.unsupported += 1;
    if (name === "import" && importReference) {
      context.relationships.push(createIntermediateRelationship({
        id: stableImportId("css_import_rel", context.sourceFile.path, id, importReference),
        type: RELATIONSHIP_TYPES.IMPORT,
        subtype: "CSS_IMPORT",
        source: { kind: RELATIONSHIP_ENDPOINT_KINDS.SOURCE_NODE, id, fileId: context.file.id },
        target: null,
        resolved: false,
        key: "href",
        metadata: { reference: importReference, prelude: astNode.prelude }
      }));
    }
  } else if (astNode.type === "keyframe") {
    type = "css.keyframe";
    properties = { selector: astNode.selector };
    supportStatus = SUPPORT_STATUS.UNSUPPORTED;
    rawSource = astNode.raw;
    metadata.css = { kind: "keyframe", selector: astNode.selector };
  } else {
    type = "css.raw";
    supportStatus = SUPPORT_STATUS.UNSUPPORTED;
    rawSource = astNode.raw ?? context.source.slice(astNode.start, astNode.end);
    metadata.css = { kind: "raw", rawSource };
    context.counters.unsupported += 1;
  }

  const childIds = [];
  const node = createIntermediateNode({
    id,
    type,
    language: "css",
    fileId: context.file.id,
    parentId,
    sourceRange: range,
    properties,
    children: childIds,
    metadata,
    supportStatus,
    rawSource
  });

  const astChildren = astNode.children ?? [];
  for (let index = 0; index < astChildren.length; index += 1) {
    const child = buildIntermediateNode(astChildren[index], id, `${path}/${index}`, context);
    if (!child) continue;
    addIntermediateNode(context.file, child);
    childIds.push(child.id);
  }
  node.children = childIds;
  for (const childId of childIds) context.file.nodes[childId].parentId = id;
  return node;
}

export function splitCssSelectorList(selector) {
  const source = String(selector ?? "");
  const output = [];
  let start = 0;
  let paren = 0;
  let bracket = 0;
  let quote = null;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (char === "\\") index += 1;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") { quote = char; continue; }
    if (char === "[") bracket += 1;
    else if (char === "]" && bracket) bracket -= 1;
    else if (char === "(") paren += 1;
    else if (char === ")" && paren) paren -= 1;
    else if (char === "," && paren === 0 && bracket === 0) {
      const part = source.slice(start, index).trim();
      if (part) output.push(part);
      start = index + 1;
    }
  }
  const tail = source.slice(start).trim();
  if (tail) output.push(tail);
  return output;
}

export function extractCssVariableReferences(value) {
  const source = String(value ?? "");
  const references = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    if (char === '"' || char === "'") {
      index = skipStandaloneString(source, index, char);
      continue;
    }
    if (char === "/" && source[index + 1] === "*") {
      const end = source.indexOf("*/", index + 2);
      index = end < 0 ? source.length : end + 2;
      continue;
    }
    if (isIdentifierStart(char)) {
      const start = index;
      index += 1;
      while (index < source.length && isIdentifierChar(source[index])) index += 1;
      const name = source.slice(start, index).toLowerCase();
      if (name !== "var") continue;
      while (isCssWhitespace(source[index])) index += 1;
      if (source[index] !== "(") continue;
      index += 1;
      while (isCssWhitespace(source[index])) index += 1;
      const variableStart = index;
      while (index < source.length && isIdentifierChar(source[index])) index += 1;
      const variable = source.slice(variableStart, index);
      if (variable.startsWith("--") && !references.includes(variable)) references.push(variable);
      continue;
    }
    index += 1;
  }
  return references;
}

export function parseCssImportReference(prelude) {
  const source = String(prelude ?? "");
  let index = 0;
  while (isCssWhitespace(source[index])) index += 1;
  const quote = source[index];
  if (quote === '"' || quote === "'") {
    const parsed = readCssString(source, index, quote);
    return parsed.value || null;
  }
  const nameStart = index;
  while (index < source.length && isIdentifierChar(source[index])) index += 1;
  const name = source.slice(nameStart, index).toLowerCase();
  if (name !== "url") return null;
  while (isCssWhitespace(source[index])) index += 1;
  if (source[index] !== "(") return null;
  index += 1;
  while (isCssWhitespace(source[index])) index += 1;
  if (source[index] === '"' || source[index] === "'") {
    return readCssString(source, index, source[index]).value || null;
  }
  const start = index;
  while (index < source.length && source[index] !== ")") index += 1;
  return source.slice(start, index).trim() || null;
}

function sourceRangeForOffsets(lines, start, end) {
  const first = offsetToPosition(lines, start);
  const last = offsetToPosition(lines, Math.max(start, end));
  return { startLine: first.line, startColumn: first.column, endLine: last.line, endColumn: last.column };
}

function buildLineStarts(source) {
  const starts = [0];
  for (let index = 0; index < source.length; index += 1) if (source[index] === "\n") starts.push(index + 1);
  return starts;
}

function offsetToPosition(lines, offset) {
  let low = 0;
  let high = lines.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle] <= offset) low = middle + 1;
    else high = middle - 1;
  }
  const lineIndex = Math.max(0, high);
  return { line: lineIndex + 1, column: offset - lines[lineIndex] + 1 };
}

function hasImportantFlag(value) {
  const source = String(value ?? "");
  let index = source.length - 1;
  while (index >= 0 && isCssWhitespace(source[index])) index -= 1;
  const wordEnd = index + 1;
  while (index >= 0 && isIdentifierChar(source[index])) index -= 1;
  if (source.slice(index + 1, wordEnd).toLowerCase() !== "important") return false;
  while (index >= 0 && isCssWhitespace(source[index])) index -= 1;
  return source[index] === "!";
}

function readCssString(source, start, quote) {
  let index = start + 1;
  let value = "";
  while (index < source.length) {
    const char = source[index];
    if (char === quote) return { value, end: index + 1 };
    if (char === "\\" && index + 1 < source.length) {
      value += source[index + 1];
      index += 2;
      continue;
    }
    value += char;
    index += 1;
  }
  return { value, end: index };
}

function skipStandaloneString(source, start, quote) {
  let index = start + 1;
  while (index < source.length) {
    if (source[index] === "\\") index += Math.min(2, source.length - index);
    else if (source[index] === quote) return index + 1;
    else index += 1;
  }
  return index;
}

function isIdentifierStart(char) {
  if (!char) return false;
  const code = char.charCodeAt(0);
  return char === "-" || char === "_" || (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code >= 0x80;
}

function isIdentifierChar(char) {
  if (!char) return false;
  const code = char.charCodeAt(0);
  return isIdentifierStart(char) || (code >= 48 && code <= 57);
}

function isCssWhitespace(char) {
  return char === " " || char === "\t" || char === "\r" || char === "\n" || char === "\f";
}

function truncate(value, length) {
  const text = String(value ?? "");
  return text.length <= length ? text : `${text.slice(0, length - 1)}…`;
}
