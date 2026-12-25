import { SUPPORT_STATUS } from "./intermediate-representation.js";
import { stableImportId } from "./stable-id.js";

const RAW_DEFINITION = "css.raw";

/**
 * Maps CSS IR nodes to the existing CSS block vocabulary. Unsupported at-rules
 * use the single advanced Raw CSS block so original source is recoverable
 * without inventing specialized blocks for every CSS grammar production.
 *
 * CSS lists use the canonical ordered roots/slot-roots arrays rather than long
 * nextId chains. This keeps large stylesheets below the existing graph-depth
 * safety limit while preserving exact stylesheet/declaration order.
 */
export function createCssBlockMappingPlan(sourceFile) {
  if (!sourceFile?.nodes || sourceFile.language !== "css") throw new Error("A CSS intermediate file is required.");
  const mappings = new Map();

  for (const node of Object.values(sourceFile.nodes)) {
    if (hasRawAncestor(node, sourceFile)) continue;
    const definitionId = definitionForNode(node);
    if (!definitionId) continue;
    mappings.set(node.id, {
      definitionId,
      blockId: stableImportId("block_css", sourceFile.path, node.id, definitionId),
      values: valuesForNode(node, definitionId),
      sourceMetadata: sourceMetadataForNode(node),
      placement: null
    });
  }

  for (const [nodeId, mapping] of mappings) {
    mapping.placement = placementForNode(sourceFile.nodes[nodeId], sourceFile, mappings);
  }

  return {
    mappings,
    resolveNode(node) {
      return mappings.get(node.id) ?? null;
    }
  };
}

function definitionForNode(node) {
  if (node.type === "css.rule") return node.metadata?.css?.nested ? RAW_DEFINITION : "css.rule";
  if (node.type === "css.declaration") return "css.property";
  if (node.type === "css.comment") return "css.comment";
  if (node.type === "css.at-rule") return node.properties?.name === "media" ? "css.media" : RAW_DEFINITION;
  if (node.type === "css.raw" || node.type === "css.keyframe") return RAW_DEFINITION;
  if (node.supportStatus === SUPPORT_STATUS.UNSUPPORTED || node.supportStatus === SUPPORT_STATUS.PARTIALLY_SUPPORTED) return RAW_DEFINITION;
  return null;
}

function valuesForNode(node, definitionId) {
  if (definitionId === "css.rule") return { selector: node.properties?.selector ?? "" };
  if (definitionId === "css.property") return { name: node.properties?.name ?? "", value: node.properties?.value ?? "" };
  if (definitionId === "css.comment") return { text: node.properties?.text ?? "" };
  if (definitionId === "css.media") return { condition: node.properties?.prelude ?? "" };
  if (definitionId === RAW_DEFINITION) return { source: rawSourceForNode(node) };
  return {};
}

function sourceMetadataForNode(node) {
  return {
    importedFromSource: true,
    css: {
      ...(node.metadata?.css ? structuredClone(node.metadata.css) : {}),
      supportStatus: node.supportStatus
    }
  };
}

function placementForNode(node, sourceFile, mappings) {
  if (!node.parentId) return { type: "root" };
  const parent = sourceFile.nodes[node.parentId];
  if (!parent) return { type: "root" };
  const parentMapping = mappings.get(parent.id);
  if (!parentMapping) return { type: "root" };

  if (parentMapping.definitionId === "css.rule") {
    return { type: "slot", parentNodeId: parent.id, key: "declarations", index: mappedSiblingIndex(node, parent.children ?? [], mappings) };
  }
  if (parentMapping.definitionId === "css.media") {
    return { type: "slot", parentNodeId: parent.id, key: "rules", index: mappedSiblingIndex(node, parent.children ?? [], mappings) };
  }
  return { type: "root" };
}

function mappedSiblingIndex(node, siblings, mappings) {
  const index = siblings.indexOf(node.id);
  if (index < 0) return null;
  let mapped = 0;
  for (let cursor = 0; cursor < index; cursor += 1) if (mappings.has(siblings[cursor])) mapped += 1;
  return mapped;
}

function hasRawAncestor(node, sourceFile) {
  let parentId = node.parentId;
  const seen = new Set();
  while (parentId && !seen.has(parentId)) {
    seen.add(parentId);
    const parent = sourceFile.nodes[parentId];
    if (!parent) return false;
    // Raw-preserved constructs own their entire original source range. Mapping
    // their descendants again would duplicate source and can strand native
    // children at the stylesheet root after parser recovery.
    if (definitionForNode(parent) === RAW_DEFINITION) return true;
    parentId = parent.parentId;
  }
  return false;
}

function rawSourceForNode(node) {
  const raw = node.rawSource ?? node.metadata?.css?.rawSource;
  if (typeof raw === "string" && raw.trim()) return raw;
  return "";
}
