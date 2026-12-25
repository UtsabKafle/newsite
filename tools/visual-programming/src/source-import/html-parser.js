import {
  SUPPORT_STATUS,
  addIntermediateNode,
  createIntermediateFile,
  createIntermediateNode,
  createIntermediateRelationship,
  createIntermediateRepresentation
} from "./intermediate-representation.js";
import { RELATIONSHIP_ENDPOINT_KINDS, RELATIONSHIP_TYPES } from "../core/relationships.js";
import { stableImportId } from "./stable-id.js";
import { importPerformanceNow, incrementImportMetric, recordImportPhase } from "./import-performance.js";

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const RAW_TEXT_TAGS = new Set(["script", "style"]);
const HEAD_NATIVE_TAGS = new Set(["meta", "title", "link", "style", "script"]);
const NETWORK_SENSITIVE_ATTRIBUTES = new Set([
  "action",
  "background",
  "data",
  "formaction",
  "href",
  "http-equiv",
  "manifest",
  "poster",
  "src",
  "srcdoc",
  "srcset",
  "style",
  "xlink:href"
]);
const SAFE_PARSE_CONTEXT = new WeakMap();

export function parseHtmlSourceToIntermediateRepresentation(sourceFile, { parser = null, performanceMetrics = null } = {}) {
  if (!sourceFile || sourceFile.language !== "html" || typeof sourceFile.source !== "string") {
    throw new Error("An ingested HTML source file is required.");
  }
  const parseStartedAt = importPerformanceNow();
  const document = parseHtmlDocument(sourceFile.source, parser);
  const locations = createHtmlSourceLocationIndex(sourceFile.source);
  recordImportPhase(performanceMetrics, "parsingMs", parseStartedAt);
  incrementImportMetric(performanceMetrics, "filesParsed");
  const irStartedAt = importPerformanceNow();
  const file = createIntermediateFile({
    id: sourceFile.id,
    path: sourceFile.path,
    language: "html",
    source: sourceFile.source,
    metadata: {
      parser: "DOMParser:text/html",
      warnings: [...locations.warnings]
    }
  });

  const context = {
    sourceFile,
    source: sourceFile.source,
    file,
    locations,
    relationships: [],
    counters: { elements: 0, attributes: 0, textNodes: 0, comments: 0, unsupported: 0 },
    pathCounters: new Map()
  };

  const documentId = nodeId(sourceFile.path, "document");
  const headId = nodeId(sourceFile.path, "document/head");
  const bodyId = nodeId(sourceFile.path, "document/body");

  const headChildren = buildChildren(document.head, headId, "document/head", context, { region: "head" });
  const bodyChildren = buildChildren(document.body, bodyId, "document/body", context, { region: "body" });

  const titleNode = headChildren.map((id) => file.nodes[id]).find((node) => node?.metadata?.html?.tagName === "title") ?? null;
  const headSequence = headChildren.map((id) => headSequenceEntry(file.nodes[id])).filter(Boolean);
  const htmlElement = document.documentElement;
  const htmlAttributes = attributesFor(htmlElement);
  const headAttributes = attributesFor(document.head);
  const bodyAttributes = attributesFor(document.body);
  context.counters.attributes += htmlAttributes.length + headAttributes.length + bodyAttributes.length;

  addIntermediateNode(file, createIntermediateNode({
    id: headId,
    type: "html.head",
    language: "html",
    fileId: file.id,
    parentId: documentId,
    sourceRange: sourceRangeForLocation(locations.takeElement("head"), locations),
    attributes: attributesObject(headAttributes),
    children: headChildren,
    metadata: { html: { tagName: "head", attributes: headAttributes } },
    supportStatus: SUPPORT_STATUS.PARTIALLY_SUPPORTED,
    rawSource: rawSourceForLocation(locations.lastTakenElement("head"), sourceFile.source)
  }));

  addIntermediateNode(file, createIntermediateNode({
    id: bodyId,
    type: "html.body",
    language: "html",
    fileId: file.id,
    parentId: documentId,
    sourceRange: sourceRangeForLocation(locations.takeElement("body"), locations),
    attributes: attributesObject(bodyAttributes),
    children: bodyChildren,
    metadata: { html: { tagName: "body", attributes: bodyAttributes } },
    supportStatus: SUPPORT_STATUS.PARTIALLY_SUPPORTED,
    rawSource: rawSourceForLocation(locations.lastTakenElement("body"), sourceFile.source)
  }));

  const documentNode = createIntermediateNode({
    id: documentId,
    type: "html.document",
    language: "html",
    fileId: file.id,
    sourceRange: fullSourceRange(sourceFile.source, locations),
    attributes: { lang: htmlElement?.getAttribute?.("lang") ?? "" },
    properties: { title: titleNode ? textContentForNode(file, titleNode) : "" },
    children: [headId, bodyId],
    metadata: {
      html: {
        importedDocument: true,
        documentAttributes: htmlAttributes,
        headAttributes,
        bodyAttributes,
        headSequence,
        explicitTitle: Boolean(titleNode),
        titleSourceNodeId: titleNode?.id ?? null
      }
    },
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
  addIntermediateNode(file, documentNode, { root: true });

  // The parent nodes are added after their descendants so repair the explicit
  // parent links that were already assigned during recursive construction.
  for (const childId of headChildren) file.nodes[childId].parentId = headId;
  for (const childId of bodyChildren) file.nodes[childId].parentId = bodyId;

  for (const node of Object.values(file.nodes)) addResourceRelationship(node, context);

  const representation = createIntermediateRepresentation({
    id: stableImportId("source_ir", sourceFile.path, sourceFile.source),
    files: [file],
    relationships: context.relationships,
    metadata: {
      sourceImporter: "html",
      parser: "DOMParser:text/html",
      warnings: [...locations.warnings],
      stats: { ...context.counters }
    }
  });
  recordImportPhase(performanceMetrics, "irGenerationMs", irStartedAt);
  return representation;
}

export function parseHtmlDocument(source, parser = null) {
  const useBrowserParser = parser == null;
  const activeParser = parser ?? (typeof globalThis.DOMParser === "function" ? new globalThis.DOMParser() : null);
  if (!activeParser || typeof activeParser.parseFromString !== "function") {
    throw new Error("HTML import requires the browser DOMParser API.");
  }
  const originalSource = String(source ?? "");
  const safe = useBrowserParser ? neutralizeHtmlResourceLoads(originalSource) : null;
  const document = activeParser.parseFromString(safe?.source ?? originalSource, "text/html");
  if (!document?.documentElement || !document?.head || !document?.body) {
    throw new Error("The HTML parser did not produce a document tree.");
  }
  if (safe && document && (typeof document === "object" || typeof document === "function")) {
    SAFE_PARSE_CONTEXT.set(document, { renamedAttributes: safe.renamedAttributes });
  }
  return document;
}

function buildChildren(parent, parentId, parentPath, context, { region }) {
  if (!parent?.childNodes) return [];
  const childIds = [];
  let logicalIndex = 0;
  for (const child of Array.from(parent.childNodes)) {
    if (child.nodeType === 3 && !String(child.nodeValue ?? "").trim()) continue;
    const childPath = `${parentPath}/${logicalIndex}`;
    logicalIndex += 1;
    const node = buildNode(child, parentId, childPath, context, { region, parentTag: parent.localName ?? parent.tagName?.toLowerCase?.() ?? "" });
    if (!node) continue;
    addIntermediateNode(context.file, node);
    childIds.push(node.id);
  }
  return childIds;
}

function buildNode(domNode, parentId, path, context, { region, parentTag }) {
  if (domNode.nodeType === 3) return buildTextNode(domNode, parentId, path, context, parentTag, region);
  if (domNode.nodeType === 8) return buildCommentNode(domNode, parentId, path, context, parentTag);
  if (domNode.nodeType !== 1) return null;

  const tagName = String(domNode.localName ?? domNode.tagName ?? "").toLowerCase();
  if (!tagName) return null;
  const location = context.locations.takeElement(tagName);
  const attributes = attributesFor(domNode);
  context.counters.elements += 1;
  context.counters.attributes += attributes.length;

  const id = nodeId(context.sourceFile.path, `${path}:${tagName}`);
  const rawTextContent = RAW_TEXT_TAGS.has(tagName)
    ? (rawTextForLocation(location, context.source) ?? String(domNode.textContent ?? ""))
    : null;
  let childIds = [];
  if (!RAW_TEXT_TAGS.has(tagName)) {
    childIds = buildChildren(domNode, id, `${path}:${tagName}`, context, { region });
  }

  const headKind = region === "head" ? classifyHeadNode(tagName, attributes, rawTextContent) : null;
  const supportStatus = headKind?.supportStatus ?? supportStatusForBodyTag(tagName);
  if (supportStatus === SUPPORT_STATUS.UNSUPPORTED) context.counters.unsupported += 1;

  const rawSource = supportStatus !== SUPPORT_STATUS.SUPPORTED || headKind?.preserveRaw
    ? (rawSourceForLocation(location, context.source) ?? serializeElementFallback(domNode))
    : null;

  const node = createIntermediateNode({
    id,
    type: `html.${tagName}`,
    language: "html",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForLocation(location, context.locations),
    attributes: attributesObject(attributes),
    properties: rawTextContent !== null ? { rawTextContent } : {},
    children: childIds,
    metadata: {
      html: {
        tagName,
        attributes,
        region,
        void: VOID_TAGS.has(tagName),
        rawTextContent,
        headKind: headKind?.kind ?? null
      }
    },
    supportStatus,
    rawSource
  });
  for (const childId of childIds) context.file.nodes[childId].parentId = id;
  return node;
}

function buildTextNode(domNode, parentId, path, context, parentTag, region) {
  const value = String(domNode.nodeValue ?? "");
  if (!value.trim()) return null;
  const location = context.locations.takeText(parentTag);
  context.counters.textNodes += 1;
  return createIntermediateNode({
    id: nodeId(context.sourceFile.path, `${path}:text`),
    type: "html.text-node",
    language: "html",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForLocation(location, context.locations),
    properties: { text: value, value },
    metadata: { html: { nodeType: "text", parentTag, region } },
    supportStatus: region === "head"
      ? (parentTag === "title" ? SUPPORT_STATUS.PARTIALLY_SUPPORTED : SUPPORT_STATUS.UNSUPPORTED)
      : SUPPORT_STATUS.SUPPORTED,
    rawSource: region === "head" ? (rawSourceForLocation(location, context.source) ?? value) : null
  });
}

function buildCommentNode(domNode, parentId, path, context, parentTag) {
  const location = context.locations.takeComment(parentTag);
  context.counters.comments += 1;
  return createIntermediateNode({
    id: nodeId(context.sourceFile.path, `${path}:comment`),
    type: "html.comment",
    language: "html",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForLocation(location, context.locations),
    properties: { text: String(domNode.nodeValue ?? "") },
    metadata: { html: { nodeType: "comment", parentTag } },
    supportStatus: SUPPORT_STATUS.SUPPORTED,
    rawSource: rawSourceForLocation(location, context.source)
  });
}

function classifyHeadNode(tagName, attributes, rawTextContent) {
  if (tagName === "title") return { kind: "title", supportStatus: SUPPORT_STATUS.PARTIALLY_SUPPORTED };
  if (tagName === "meta") return { kind: "meta", supportStatus: SUPPORT_STATUS.SUPPORTED };
  if (tagName === "link") {
    const attrs = attributesObject(attributes);
    if (relationTokens(attrs.rel).includes("stylesheet") && attrs.href) return { kind: "stylesheet", supportStatus: SUPPORT_STATUS.SUPPORTED };
    return { kind: "link", supportStatus: SUPPORT_STATUS.UNSUPPORTED, preserveRaw: true };
  }
  if (tagName === "script") {
    const attrs = attributesObject(attributes);
    if (attrs.src && !String(rawTextContent ?? "").trim()) return { kind: "script", supportStatus: SUPPORT_STATUS.SUPPORTED };
    return { kind: "inline-script", supportStatus: SUPPORT_STATUS.UNSUPPORTED, preserveRaw: true };
  }
  if (tagName === "style") return { kind: "inline-style", supportStatus: SUPPORT_STATUS.UNSUPPORTED, preserveRaw: true };
  return { kind: HEAD_NATIVE_TAGS.has(tagName) ? tagName : "head-source", supportStatus: SUPPORT_STATUS.UNSUPPORTED, preserveRaw: true };
}

function supportStatusForBodyTag(tagName) {
  if (tagName === "script" || tagName === "style") return SUPPORT_STATUS.PARTIALLY_SUPPORTED;
  return SUPPORT_STATUS.SUPPORTED;
}

function headSequenceEntry(node) {
  if (!node) return null;
  const tagName = node.metadata?.html?.tagName;
  if (tagName === "title") return { kind: "title", sourceNodeId: node.id };
  if (node.supportStatus === SUPPORT_STATUS.UNSUPPORTED) {
    return { kind: "raw", sourceNodeId: node.id, source: node.rawSource ?? "" };
  }
  return { kind: "node", sourceNodeId: node.id };
}

function addResourceRelationship(node, context) {
  const tagName = node.metadata?.html?.tagName;
  const attrs = node.attributes ?? {};
  let reference = null;
  let subtype = null;
  if (tagName === "link" && relationTokens(attrs.rel).includes("stylesheet") && attrs.href) {
    reference = attrs.href;
    subtype = "STYLESHEET";
  } else if (tagName === "script" && attrs.src) {
    reference = attrs.src;
    subtype = "SCRIPT";
  }
  if (!reference) return;
  context.relationships.push(createIntermediateRelationship({
    id: stableImportId("relationship", context.sourceFile.path, node.id, subtype, reference),
    type: RELATIONSHIP_TYPES.RESOURCE,
    subtype,
    source: { kind: RELATIONSHIP_ENDPOINT_KINDS.SOURCE_NODE, id: node.id, fileId: context.file.id },
    target: { kind: RELATIONSHIP_ENDPOINT_KINDS.EXTERNAL, id: reference },
    key: subtype === "STYLESHEET" ? "href" : "src",
    resolved: false,
    metadata: { reference, sourceFile: context.sourceFile.path }
  }));
}

function textContentForNode(file, node) {
  return (node.children ?? []).map((id) => file.nodes[id]).filter((child) => child?.type === "html.text-node").map((child) => child.properties.text ?? "").join("");
}

function attributesFor(element) {
  if (!element?.attributes) return [];
  const safeContext = element.ownerDocument ? SAFE_PARSE_CONTEXT.get(element.ownerDocument) : null;
  return Array.from(element.attributes).map((attribute) => {
    const parsedName = String(attribute.name);
    return {
      name: safeContext?.renamedAttributes?.get(parsedName) ?? parsedName,
      value: String(attribute.value ?? "")
    };
  });
}

function attributesObject(attributes) {
  return Object.fromEntries((attributes ?? []).map((attribute) => [attribute.name, attribute.value]));
}

function relationTokens(value) {
  return String(value ?? "").toLowerCase().split(" ").map((token) => token.trim()).filter(Boolean);
}

function nodeId(path, logicalPath) {
  return stableImportId("source_node", path, logicalPath);
}

function serializeElementFallback(element) {
  return typeof element?.outerHTML === "string" ? element.outerHTML : null;
}

function rawSourceForLocation(location, source) {
  if (!location || !Number.isInteger(location.startOffset) || !Number.isInteger(location.endOffset)) return null;
  return source.slice(location.startOffset, location.endOffset);
}

function rawTextForLocation(location, source) {
  if (!location || !Number.isInteger(location.contentStartOffset) || !Number.isInteger(location.contentEndOffset)) return null;
  return source.slice(location.contentStartOffset, location.contentEndOffset);
}

function fullSourceRange(source, locations) {
  return locations.range(0, source.length);
}

function sourceRangeForLocation(location, locations) {
  if (!location) return null;
  return locations.range(location.startOffset, location.endOffset);
}

export function createHtmlSourceLocationIndex(source) {
  const text = String(source ?? "");
  const lineStarts = [0];
  for (let index = 0; index < text.length; index += 1) if (text.charCodeAt(index) === 10) lineStarts.push(index + 1);

  const elements = [];
  const texts = [];
  const comments = [];
  const warnings = [];
  const stack = [];
  let cursor = 0;

  while (cursor < text.length) {
    if (text[cursor] !== "<") {
      const start = cursor;
      while (cursor < text.length && text[cursor] !== "<") cursor += 1;
      if (cursor > start) texts.push({ startOffset: start, endOffset: cursor, parentTag: stack.at(-1)?.tagName ?? "" });
      continue;
    }

    if (startsWithAt(text, cursor, "<!--")) {
      const start = cursor;
      const close = text.indexOf("-->", cursor + 4);
      cursor = close < 0 ? text.length : close + 3;
      comments.push({ startOffset: start, endOffset: cursor, parentTag: stack.at(-1)?.tagName ?? "" });
      if (close < 0) warnings.push({ code: "unterminated-comment", message: "An HTML comment was not closed; the browser parser recovered it." });
      continue;
    }

    if (startsWithAsciiInsensitive(text, cursor, "<!doctype") || startsWithAt(text, cursor, "<!") || startsWithAt(text, cursor, "<?")) {
      cursor = scanTagEnd(text, cursor + 2);
      continue;
    }

    if (startsWithAt(text, cursor, "</")) {
      const start = cursor;
      const name = readTagName(text, cursor + 2);
      cursor = scanTagEnd(text, name.next);
      if (!name.value) continue;
      const tagName = name.value.toLowerCase();
      let matchIndex = stack.length - 1;
      while (matchIndex >= 0 && stack[matchIndex].tagName !== tagName) matchIndex -= 1;
      if (matchIndex < 0) {
        warnings.push({ code: "unmatched-end-tag", message: `The closing </${tagName}> tag had no matching open tag; the browser parser recovered it.` });
        continue;
      }
      if (matchIndex !== stack.length - 1) {
        warnings.push({ code: "misnested-tag", message: `HTML near </${tagName}> was misnested; the browser parser repaired the structure.` });
      }
      for (let index = stack.length - 1; index >= matchIndex; index -= 1) {
        const entry = stack.pop();
        entry.record.endOffset = index === matchIndex ? cursor : start;
        if (index !== matchIndex) warnings.push({ code: "implicitly-closed-tag", message: `<${entry.tagName}> was implicitly closed while parsing malformed HTML.` });
      }
      continue;
    }

    const name = readTagName(text, cursor + 1);
    if (!name.value) {
      cursor += 1;
      continue;
    }
    const tagName = name.value.toLowerCase();
    const start = cursor;
    const tagEnd = scanTagEnd(text, name.next);
    const selfClosing = isSelfClosingTag(text, start, tagEnd);
    const record = { tagName, startOffset: start, startTagEnd: tagEnd, endOffset: tagEnd };
    elements.push(record);
    cursor = tagEnd;

    if (VOID_TAGS.has(tagName) || selfClosing) continue;
    if (RAW_TEXT_TAGS.has(tagName)) {
      const closeStart = findClosingRawTag(text, cursor, tagName);
      record.contentStartOffset = cursor;
      if (closeStart < 0) {
        record.contentEndOffset = text.length;
        record.endOffset = text.length;
        texts.push({ startOffset: cursor, endOffset: text.length, parentTag: tagName });
        warnings.push({ code: "unclosed-raw-text-tag", message: `<${tagName}> was not explicitly closed; the browser parser recovered it.` });
        cursor = text.length;
        continue;
      }
      record.contentEndOffset = closeStart;
      if (closeStart > cursor) texts.push({ startOffset: cursor, endOffset: closeStart, parentTag: tagName });
      const closeName = readTagName(text, closeStart + 2);
      const closeEnd = scanTagEnd(text, closeName.next);
      record.endOffset = closeEnd;
      cursor = closeEnd;
      continue;
    }
    stack.push({ tagName, record });
  }

  for (const entry of stack) {
    entry.record.endOffset = text.length;
    warnings.push({ code: "unclosed-tag", message: `<${entry.tagName}> was not explicitly closed; the browser parser recovered the document.` });
  }

  const elementCursor = new Map();
  const textCursor = new Map();
  const commentCursor = new Map();
  const lastElement = new Map();
  const elementsByTag = groupLocationRecords(elements, (record) => record.tagName);
  const textsByParent = groupLocationRecords(texts, (record) => record.parentTag);
  const commentsByParent = groupLocationRecords(comments, (record) => record.parentTag);

  return {
    warnings: dedupeWarnings(warnings),
    range(startOffset, endOffset) {
      const start = offsetPosition(lineStarts, startOffset);
      const end = offsetPosition(lineStarts, Math.max(startOffset, endOffset));
      return { startLine: start.line, startColumn: start.column, endLine: end.line, endColumn: end.column };
    },
    takeElement(tagName) {
      const key = String(tagName ?? "").toLowerCase();
      const record = takeGroupedLocation(elementsByTag, elementCursor, key);
      if (record) lastElement.set(key, record);
      return record;
    },
    lastTakenElement(tagName) {
      return lastElement.get(String(tagName ?? "").toLowerCase()) ?? null;
    },
    takeText(parentTag) {
      return takeGroupedLocation(textsByParent, textCursor, parentTag);
    },
    takeComment(parentTag) {
      return takeGroupedLocation(commentsByParent, commentCursor, parentTag);
    }
  };
}

/**
 * DOMParser with text/html is script-inert, but detached parsed documents may
 * still be allowed to resolve resource-bearing attributes in browser engines.
 * Source Import therefore renames every network-sensitive attribute before the
 * browser sees it and masks raw <style>/<script> bodies. The original source is
 * retained separately for source mappings/preservation, and renamed attributes
 * are restored while building IR.
 */
function neutralizeHtmlResourceLoads(source) {
  const text = String(source ?? "");
  let prefixIndex = 0;
  let prefix = "data-nxsi-guard-";
  const lowered = text.toLowerCase();
  while (lowered.includes(prefix)) {
    prefixIndex += 1;
    prefix = `data-nxsi${prefixIndex}-guard-`;
  }

  const renamedAttributes = new Map();
  const output = [];
  let cursor = 0;
  while (cursor < text.length) {
    const open = text.indexOf("<", cursor);
    if (open < 0) {
      output.push(text.slice(cursor));
      break;
    }
    output.push(text.slice(cursor, open));

    if (startsWithAt(text, open, "<!--")) {
      const close = text.indexOf("-->", open + 4);
      const end = close < 0 ? text.length : close + 3;
      output.push(text.slice(open, end));
      cursor = end;
      continue;
    }

    if (startsWithAt(text, open, "</") || startsWithAt(text, open, "<!") || startsWithAt(text, open, "<?")) {
      const end = scanTagEnd(text, open + 2);
      output.push(text.slice(open, end));
      cursor = end;
      continue;
    }

    const name = readTagName(text, open + 1);
    if (!name.value) {
      output.push("<");
      cursor = open + 1;
      continue;
    }
    const tagName = name.value.toLowerCase();
    const tagEnd = scanTagEnd(text, name.next);
    output.push(rewriteNetworkSensitiveAttributeNames(text.slice(open, tagEnd), prefix, renamedAttributes));
    cursor = tagEnd;

    if (!RAW_TEXT_TAGS.has(tagName) || isSelfClosingTag(text, open, tagEnd)) continue;
    const closeStart = findClosingRawTag(text, cursor, tagName);
    const contentEnd = closeStart < 0 ? text.length : closeStart;
    output.push(" ".repeat(Math.max(0, contentEnd - cursor)));
    cursor = contentEnd;
  }

  return { source: output.join(""), renamedAttributes };
}

function rewriteNetworkSensitiveAttributeNames(tagSource, prefix, renamedAttributes) {
  const name = readTagName(tagSource, 1);
  if (!name.value) return tagSource;
  const output = [tagSource.slice(0, name.next)];
  let cursor = name.next;

  while (cursor < tagSource.length) {
    const character = tagSource[cursor];
    if (isHtmlSpace(character) || character === "/" || character === ">") {
      output.push(character);
      cursor += 1;
      continue;
    }

    const attributeStart = cursor;
    while (cursor < tagSource.length && isAttributeNameCharacter(tagSource[cursor])) cursor += 1;
    if (cursor === attributeStart) {
      output.push(tagSource[cursor]);
      cursor += 1;
      continue;
    }

    const rawName = tagSource.slice(attributeStart, cursor);
    const normalizedName = rawName.toLowerCase();
    if (NETWORK_SENSITIVE_ATTRIBUTES.has(normalizedName)) {
      const safeName = `${prefix}${hexAttributeName(normalizedName)}`;
      renamedAttributes.set(safeName, normalizedName);
      output.push(safeName);
    } else {
      output.push(rawName);
    }

    while (cursor < tagSource.length && isHtmlSpace(tagSource[cursor])) {
      output.push(tagSource[cursor]);
      cursor += 1;
    }
    if (tagSource[cursor] !== "=") continue;
    output.push("=");
    cursor += 1;
    while (cursor < tagSource.length && isHtmlSpace(tagSource[cursor])) {
      output.push(tagSource[cursor]);
      cursor += 1;
    }
    const quote = tagSource[cursor] === '"' || tagSource[cursor] === "'" ? tagSource[cursor] : null;
    if (quote) {
      const valueStart = cursor;
      cursor += 1;
      while (cursor < tagSource.length && tagSource[cursor] !== quote) cursor += 1;
      if (cursor < tagSource.length) cursor += 1;
      output.push(tagSource.slice(valueStart, cursor));
      continue;
    }
    const valueStart = cursor;
    while (cursor < tagSource.length && !isHtmlSpace(tagSource[cursor]) && tagSource[cursor] !== ">") cursor += 1;
    output.push(tagSource.slice(valueStart, cursor));
  }
  return output.join("");
}

function isAttributeNameCharacter(character) {
  return Boolean(character)
    && !isHtmlSpace(character)
    && character !== '"'
    && character !== "'"
    && character !== ">"
    && character !== "/"
    && character !== "="
    && character !== "<";
}

function hexAttributeName(name) {
  let output = "";
  for (const character of name) output += character.codePointAt(0).toString(16).padStart(2, "0");
  return output;
}

function groupLocationRecords(records, keyFor) {
  const grouped = new Map();
  for (const record of records) {
    const key = String(keyFor(record) ?? "").toLowerCase();
    const list = grouped.get(key) ?? [];
    list.push(record);
    grouped.set(key, list);
  }
  return grouped;
}

function takeGroupedLocation(grouped, cursors, value) {
  const key = String(value ?? "").toLowerCase();
  const index = cursors.get(key) ?? 0;
  const record = grouped.get(key)?.[index] ?? null;
  if (record) cursors.set(key, index + 1);
  return record;
}

function readTagName(source, start) {
  let cursor = start;
  while (cursor < source.length && isHtmlSpace(source[cursor])) cursor += 1;
  const nameStart = cursor;
  while (cursor < source.length && isTagNameCharacter(source[cursor])) cursor += 1;
  return { value: source.slice(nameStart, cursor), next: cursor };
}

function scanTagEnd(source, start) {
  let cursor = start;
  let quote = null;
  while (cursor < source.length) {
    const character = source[cursor];
    if (quote) {
      if (character === quote) quote = null;
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === ">") {
      return cursor + 1;
    }
    cursor += 1;
  }
  return source.length;
}

function isSelfClosingTag(source, start, end) {
  let cursor = Math.max(start, end - 2);
  while (cursor > start && isHtmlSpace(source[cursor])) cursor -= 1;
  return source[cursor] === "/";
}

function findClosingRawTag(source, start, tagName) {
  const needle = `</${tagName}`;
  for (let index = start; index <= source.length - needle.length; index += 1) {
    if (startsWithAsciiInsensitive(source, index, needle)) return index;
  }
  return -1;
}

function startsWithAt(source, index, value) {
  return source.slice(index, index + value.length) === value;
}

function startsWithAsciiInsensitive(source, index, value) {
  if (index + value.length > source.length) return false;
  for (let offset = 0; offset < value.length; offset += 1) {
    if (asciiLower(source[index + offset]) !== asciiLower(value[offset])) return false;
  }
  return true;
}

function asciiLower(character) {
  const code = character?.charCodeAt?.(0) ?? 0;
  return code >= 65 && code <= 90 ? String.fromCharCode(code + 32) : character;
}

function isTagNameCharacter(character) {
  const code = character?.charCodeAt?.(0) ?? 0;
  return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || character === ":" || character === "_" || character === "-";
}

function isHtmlSpace(character) {
  return character === " " || character === "\n" || character === "\r" || character === "\t" || character === "\f";
}

function offsetPosition(lineStarts, offset) {
  const bounded = Math.max(0, offset);
  let low = 0;
  let high = lineStarts.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lineStarts[middle] <= bounded) low = middle + 1;
    else high = middle - 1;
  }
  const lineIndex = Math.max(0, high);
  return { line: lineIndex + 1, column: bounded - lineStarts[lineIndex] + 1 };
}

function dedupeWarnings(warnings) {
  const seen = new Set();
  return warnings.filter((warning) => {
    const key = `${warning.code}:${warning.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
