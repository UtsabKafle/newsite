import { SUPPORT_STATUS } from "./intermediate-representation.js";
import { stableImportId } from "./stable-id.js";

const DEDICATED_CONTAINERS = new Set(["div", "section", "article", "nav", "header", "footer", "main", "aside"]);
const TEXT_DEFINITIONS = new Set(["html.heading", "html.paragraph", "html.link", "html.button", "html.label", "html.list-item"]);

export function createHtmlBlockMappingPlan(sourceFile) {
  if (!sourceFile?.nodes || sourceFile.language !== "html") throw new Error("An HTML intermediate file is required.");
  const definitions = new Map();
  const resolving = new Set();
  const mappings = new Map();
  const documentNode = Object.values(sourceFile.nodes).find((node) => node.type === "html.document");
  if (!documentNode) throw new Error(`HTML intermediate file '${sourceFile.path}' is missing its document node.`);

  const resolveDefinition = (nodeId) => {
    if (definitions.has(nodeId)) return definitions.get(nodeId);
    if (resolving.has(nodeId)) return null;
    const node = sourceFile.nodes[nodeId];
    if (!node) return null;
    resolving.add(nodeId);
    const definition = definitionForNode(node, sourceFile, { get: resolveDefinition });
    resolving.delete(nodeId);
    definitions.set(nodeId, definition);
    return definition;
  };
  for (const nodeId of Object.keys(sourceFile.nodes)) resolveDefinition(nodeId);

  for (const node of Object.values(sourceFile.nodes)) {
    const definitionId = definitions.get(node.id);
    if (!definitionId) continue;
    mappings.set(node.id, {
      definitionId,
      blockId: stableImportId("block_html", sourceFile.path, node.id, definitionId),
      values: valuesForNode(node, definitionId, sourceFile),
      sourceMetadata: sourceMetadataForNode(node, definitionId),
      placement: placementForNode(node, sourceFile, definitions, documentNode.id)
    });
  }

  return {
    documentNodeId: documentNode.id,
    mappings,
    resolveNode(node) {
      return mappings.get(node.id) ?? null;
    }
  };
}

function definitionForNode(node, sourceFile, definitions) {
  if (node.type === "html.document") return "html.document";
  if (node.type === "html.head" || node.type === "html.body" || node.type === "html.title") return null;
  if (node.type === "html.comment") return "html.comment";
  if (node.type === "html.text-node") {
    const parentDefinition = definitions.get(node.parentId);
    return TEXT_DEFINITIONS.has(parentDefinition) && isOnlyMeaningfulTextChild(sourceFile.nodes[node.parentId], sourceFile)
      ? "html.value.text"
      : parentDefinition ? "html.text" : null;
  }

  const tagName = node.metadata?.html?.tagName;
  const parent = sourceFile.nodes[node.parentId];
  const inHead = parent?.type === "html.head";
  if (inHead) {
    if (tagName === "meta") return "html.meta";
    if (tagName === "link" && node.metadata?.html?.headKind === "stylesheet") return "html.stylesheet-link";
    if (tagName === "script" && node.metadata?.html?.headKind === "script") return "html.script-link";
    return null;
  }

  if (DEDICATED_CONTAINERS.has(tagName)) return `html.${tagName}`;
  if (/^h[1-6]$/.test(tagName) && isOnlyMeaningfulTextChild(node, sourceFile)) return "html.heading";
  if (tagName === "p" && isOnlyMeaningfulTextChild(node, sourceFile)) return "html.paragraph";
  if (tagName === "a" && node.attributes?.href && isOnlyMeaningfulTextChild(node, sourceFile) && compatibleLinkTarget(node.attributes?.target)) return "html.link";
  if (tagName === "img") return "html.image";
  if (tagName === "button" && isOnlyMeaningfulTextChild(node, sourceFile)) return "html.button";
  // The existing html.input block requires a name, while HTML itself does not.
  // Fall back to the existing generic element block when a valid source input
  // cannot be represented without inventing an attribute.
  if (tagName === "input" && node.attributes?.name) return "html.input";
  if (tagName === "label" && node.attributes?.for && isOnlyMeaningfulTextChild(node, sourceFile)) return "html.label";
  if (tagName === "form") return "html.form";
  if ((tagName === "ul" || tagName === "ol") && isSimpleList(node, sourceFile)) return "html.list";
  if (tagName === "li") {
    const parentDefinition = definitions.get(node.parentId);
    if (parentDefinition === "html.list" && isOnlyMeaningfulTextChild(node, sourceFile)) return "html.list-item";
  }
  return "html.element";
}

function valuesForNode(node, definitionId, sourceFile) {
  const attrs = node.attributes ?? {};
  if (definitionId === "html.document") return { lang: attrs.lang ?? "", title: node.properties?.title ?? "" };
  if (definitionId === "html.meta") return { name: attrs.name ?? "", content: attrs.content ?? "" };
  if (definitionId === "html.stylesheet-link") return { href: attrs.href ?? "" };
  if (definitionId === "html.script-link") return { src: attrs.src ?? "", defer: Object.hasOwn(attrs, "defer") };
  if (definitionId === "html.heading") return { level: node.metadata.html.tagName.slice(1), id: attrs.id ?? "", className: attrs.class ?? "" };
  if (definitionId === "html.paragraph") return { className: attrs.class ?? "" };
  if (definitionId === "html.link") return { href: attrs.href ?? "", target: attrs.target === "_blank" ? "new tab" : "same tab", className: attrs.class ?? "" };
  if (definitionId === "html.image") return { src: attrs.src ?? "", alt: attrs.alt ?? "", className: attrs.class ?? "", loading: attrs.loading ?? "lazy" };
  if (definitionId === "html.button") return { type: attrs.type ?? "submit", id: attrs.id ?? "", className: attrs.class ?? "" };
  if (definitionId === "html.input") return { type: attrs.type ?? "text", name: attrs.name ?? "", placeholder: attrs.placeholder ?? "", id: attrs.id ?? "", className: attrs.class ?? "" };
  if (definitionId === "html.label") return { forId: attrs.for ?? "" };
  if (definitionId === "html.form") return { action: attrs.action ?? "", method: attrs.method ?? "get", id: attrs.id ?? "", className: attrs.class ?? "" };
  if (definitionId === "html.list") return { ordered: node.metadata.html.tagName === "ol", className: attrs.class ?? "" };
  if (definitionId === "html.comment") return { text: String(node.properties?.text ?? "").trim() };
  if (definitionId === "html.value.text") return { value: node.properties?.text ?? node.properties?.value ?? "" };
  if (definitionId === "html.text") return { text: node.properties?.text ?? node.properties?.value ?? "" };
  if (definitionId === "html.element") return { tag: node.metadata?.html?.tagName ?? "div", id: attrs.id ?? "", className: attrs.class ?? "" };
  if (DEDICATED_CONTAINERS.has(node.metadata?.html?.tagName) && definitionId === `html.${node.metadata.html.tagName}`) {
    return { id: attrs.id ?? "", className: attrs.class ?? "" };
  }
  return {};
}

function sourceMetadataForNode(node, definitionId) {
  const html = node.metadata?.html ?? {};
  if (definitionId === "html.document") {
    return {
      importedFromSource: true,
      html: {
        importedDocument: true,
        documentAttributes: structuredClone(html.documentAttributes ?? []),
        headAttributes: structuredClone(html.headAttributes ?? []),
        bodyAttributes: structuredClone(html.bodyAttributes ?? []),
        headSequence: structuredClone(html.headSequence ?? []),
        explicitTitle: Boolean(html.explicitTitle),
        titleSourceNodeId: html.titleSourceNodeId ?? null
      }
    };
  }
  return {
    importedFromSource: true,
    html: {
      tagName: html.tagName ?? null,
      attributes: structuredClone(html.attributes ?? []),
      region: html.region ?? null,
      void: Boolean(html.void),
      rawTextContent: html.rawTextContent ?? null,
      supportStatus: node.supportStatus ?? SUPPORT_STATUS.SUPPORTED
    }
  };
}

function placementForNode(node, sourceFile, definitions, documentNodeId) {
  if (node.type === "html.document") return { type: "root" };
  const definitionId = definitions.get(node.id);
  if (!definitionId) return null;
  const parent = sourceFile.nodes[node.parentId];
  if (!parent) return { type: "root" };

  if (node.type === "html.text-node" && definitionId === "html.value.text") {
    return { type: "input", parentNodeId: parent.id, key: "text" };
  }

  if (parent.type === "html.head") return sequencePlacement(node, parent, sourceFile, definitions, documentNodeId, "head");
  if (parent.type === "html.body") return sequencePlacement(node, parent, sourceFile, definitions, documentNodeId, "body");

  const parentDefinition = definitions.get(parent.id);
  if (!parentDefinition) return { type: "root" };
  if (TEXT_DEFINITIONS.has(parentDefinition)) return { type: "root" };
  const slotKey = parentDefinition === "html.list" ? "items" : "children";
  return sequencePlacement(node, parent, sourceFile, definitions, parent.id, slotKey);
}

function sequencePlacement(node, parent, sourceFile, definitions, containerNodeId, slotKey) {
  const siblings = parent.children ?? [];
  const index = siblings.indexOf(node.id);
  let previousMapped = null;
  for (let cursor = 0; cursor < index; cursor += 1) {
    const siblingId = siblings[cursor];
    const definition = definitions.get(siblingId);
    if (!definition) continue;
    if (definition === "html.value.text") continue;
    previousMapped = siblingId;
  }
  if (previousMapped) return { type: "after", targetNodeId: previousMapped };
  return { type: "slot", parentNodeId: containerNodeId, key: slotKey };
}

function isOnlyMeaningfulTextChild(node, sourceFile) {
  if (!node) return false;
  const children = (node.children ?? []).map((id) => sourceFile.nodes[id]).filter(Boolean);
  return children.length === 1 && children[0].type === "html.text-node";
}

function compatibleLinkTarget(value) {
  return !value || value === "_self" || value === "_blank";
}

function isSimpleList(node, sourceFile) {
  for (const childId of node.children ?? []) {
    const child = sourceFile.nodes[childId];
    if (!child) return false;
    if (child.type === "html.comment") continue;
    if (child.metadata?.html?.tagName !== "li" || !isOnlyMeaningfulTextChild(child, sourceFile)) return false;
  }
  return true;
}
