import { createId } from "./ids.js";
import { cloneSourceMapping, createSourceMapping } from "./source-mapping.js";
import { createSourcePreservationFromNode } from "./source-preservation.js";

export function createBlockInstance(definition, { id = null, x = 120, y = 100, values = {}, sourceMapping = null, sourceMetadata = null } = {}) {
  if (!definition) throw new Error("A block definition is required.");
  if (id !== null && id !== undefined && (typeof id !== "string" || !id.trim())) throw new Error("Block id must be a non-empty string when provided.");
  const inputs = {};
  for (const input of definition.inputs) {
    inputs[input.key] = {
      value: values[input.key] ?? input.defaultValue,
      blockId: null
    };
  }
  const children = {};
  for (const slot of definition.slots) children[slot.key] = [];

  const block = {
    id: id ?? createId("block"),
    definitionId: definition.id,
    language: definition.language,
    x,
    y,
    inputs,
    children,
    nextId: null,
    collapsed: false,
    disabled: false,
    locked: false,
    createdAt: new Date().toISOString()
  };
  if (sourceMapping) block.sourceMapping = cloneSourceMapping(sourceMapping);
  if (sourceMetadata !== null && sourceMetadata !== undefined) {
    if (!sourceMetadata || typeof sourceMetadata !== "object" || Array.isArray(sourceMetadata)) throw new Error("Block sourceMetadata must be an object when provided.");
    block.sourceMetadata = structuredClone(sourceMetadata);
  }
  return block;
}

/**
 * Creates one canonical NEXORA block from an already-parsed intermediate node.
 * Language-specific parsing/mapping remains outside the core factory; callers
 * select an existing block definition and may override mapped input values.
 */
export function createBlockFromIntermediateNode(registry, node, {
  definitionId,
  blockId = null,
  values = null,
  x = 120,
  y = 100,
  sourceMapping = null,
  sourceFile = null,
  targetFile = null,
  sourceMetadata = null
} = {}) {
  if (!registry?.getBlock) throw new Error("A block registry is required.");
  if (!node || typeof node !== "object" || Array.isArray(node)) throw new Error("An intermediate node is required.");
  const definition = registry.getBlock(definitionId);
  if (!definition) throw new Error(`Unknown block definition '${definitionId ?? ""}'.`);
  if (node.language && node.language !== definition.language) {
    throw new Error(`Intermediate node '${node.id ?? ""}' language '${node.language}' does not match block definition '${definition.id}'.`);
  }

  const inferredValues = {};
  for (const input of definition.inputs) {
    if (Object.hasOwn(node.attributes ?? {}, input.key)) inferredValues[input.key] = node.attributes[input.key];
    if (Object.hasOwn(node.properties ?? {}, input.key)) inferredValues[input.key] = node.properties[input.key];
  }

  const resolvedSourceMapping = sourceMapping ?? sourceMappingForNode(node, sourceFile, targetFile);
  const resolvedSourceMetadata = sourceMetadata ? structuredClone(sourceMetadata) : {};
  if (sourceFile && targetFile?.id && node.sourceRange && !resolvedSourceMetadata.preservation) {
    const preservation = createSourcePreservationFromNode(node, sourceFile, { fileId: targetFile.id });
    if (preservation) resolvedSourceMetadata.preservation = preservation;
  }
  if (sourceFile && targetFile?.id && Array.isArray(resolvedSourceMetadata.html?.headSequence)) {
    for (const entry of resolvedSourceMetadata.html.headSequence) {
      if (!entry?.sourceNodeId || entry.preservation) continue;
      const sourceNode = sourceFile.nodes?.[entry.sourceNodeId];
      if (!sourceNode || sourceNode.supportStatus === "SUPPORTED" || !sourceNode.sourceRange) continue;
      entry.preservation = createSourcePreservationFromNode(sourceNode, sourceFile, { fileId: targetFile.id });
      if (entry.kind === "raw" && typeof entry.preservation?.originalSource === "string") delete entry.source;
    }
  }
  return createBlockInstance(definition, {
    id: blockId,
    x,
    y,
    values: { ...inferredValues, ...(values ?? {}) },
    sourceMapping: resolvedSourceMapping,
    sourceMetadata: Object.keys(resolvedSourceMetadata).length ? resolvedSourceMetadata : null
  });
}

function sourceMappingForNode(node, sourceFile, targetFile) {
  if (!node?.sourceRange) return null;
  const sourceFileName = sourceFile?.path ?? sourceFile;
  if (typeof sourceFileName !== "string" || !sourceFileName.trim()) return null;
  return createSourceMapping({
    sourceFile: sourceFileName,
    sourceFileId: sourceFile?.id ?? node.fileId ?? null,
    fileId: targetFile?.id ?? null,
    startLine: node.sourceRange.startLine,
    startColumn: node.sourceRange.startColumn,
    endLine: node.sourceRange.endLine,
    endColumn: node.sourceRange.endColumn,
    sourceNodeId: node.id
  });
}
