/**
 * Source provenance attached to a canonical NEXORA block.
 *
 * Positions are 1-based. The mapping describes the original source node that
 * produced the block; it is deliberately independent from generatedSourceMap,
 * which maps blocks in the opposite direction to generated output text.
 */
export function createSourceMapping({
  sourceFile,
  sourceFileId = null,
  fileId = null,
  startLine,
  startColumn,
  endLine,
  endColumn,
  sourceNodeId
} = {}) {
  const mapping = {
    sourceFile,
    startLine,
    startColumn,
    endLine,
    endColumn,
    sourceNodeId
  };
  if (sourceFileId !== null && sourceFileId !== undefined) mapping.sourceFileId = sourceFileId;
  if (fileId !== null && fileId !== undefined) mapping.fileId = fileId;
  assertSourceMapping(mapping);
  return mapping;
}

export function cloneSourceMapping(mapping) {
  if (mapping === null || mapping === undefined) return null;
  assertSourceMapping(mapping);
  return { ...mapping };
}

export function assertSourceMapping(mapping, label = "Source mapping") {
  if (!isRecord(mapping)) throw new Error(`${label} must be an object.`);
  if (!nonEmptyString(mapping.sourceFile)) throw new Error(`${label} sourceFile must be a non-empty string.`);
  if (mapping.sourceFileId !== undefined && mapping.sourceFileId !== null && !nonEmptyString(mapping.sourceFileId)) {
    throw new Error(`${label} sourceFileId must be a non-empty string when provided.`);
  }
  if (mapping.fileId !== undefined && mapping.fileId !== null && !nonEmptyString(mapping.fileId)) {
    throw new Error(`${label} fileId must be a non-empty string when provided.`);
  }
  if (!positiveInteger(mapping.startLine) || !positiveInteger(mapping.startColumn) || !positiveInteger(mapping.endLine) || !positiveInteger(mapping.endColumn)) {
    throw new Error(`${label} positions must be positive 1-based integers.`);
  }
  if (mapping.endLine < mapping.startLine || (mapping.endLine === mapping.startLine && mapping.endColumn < mapping.startColumn)) {
    throw new Error(`${label} end position must not precede its start position.`);
  }
  if (!nonEmptyString(mapping.sourceNodeId)) throw new Error(`${label} sourceNodeId must be a non-empty string.`);
  return true;
}

/**
 * Builds a bidirectional index over persisted import mappings. This is a
 * derived read model: block.sourceMapping remains the serialized source of
 * truth and no second mapping database is persisted.
 */
export function buildSourceMappingIndex(project) {
  const byBlockId = {};
  const bySourceNodeId = {};
  const byFileId = {};
  const bySourceFile = {};
  for (const file of project?.files ?? []) {
    for (const block of Object.values(file.blockState?.nodes ?? {})) {
      if (!block.sourceMapping) continue;
      assertSourceMapping(block.sourceMapping, `Block '${block.id}' source mapping`);
      const entry = { blockId: block.id, fileId: file.id, mapping: cloneSourceMapping(block.sourceMapping) };
      byBlockId[block.id] = entry;
      (bySourceNodeId[block.sourceMapping.sourceNodeId] ??= []).push(entry);
      (byFileId[file.id] ??= []).push(entry);
      (bySourceFile[block.sourceMapping.sourceFile] ??= []).push(entry);
    }
  }
  return { byBlockId, bySourceNodeId, byFileId, bySourceFile };
}

export function findBlocksForSourcePosition(project, { fileId = null, sourceFile = null, line, column } = {}) {
  if (!positiveInteger(line) || !positiveInteger(column)) throw new Error("Source position line and column must be positive 1-based integers.");
  const index = buildSourceMappingIndex(project);
  const candidates = fileId
    ? (index.byFileId[fileId] ?? [])
    : sourceFile
      ? (index.bySourceFile[sourceFile] ?? [])
      : Object.values(index.byBlockId);
  return candidates
    .filter((entry) => containsPosition(entry.mapping, line, column))
    .sort((left, right) => mappingSpan(left.mapping) - mappingSpan(right.mapping))
    .map((entry) => ({ blockId: entry.blockId, fileId: entry.fileId, mapping: cloneSourceMapping(entry.mapping) }));
}

function containsPosition(mapping, line, column) {
  if (line < mapping.startLine || line > mapping.endLine) return false;
  if (line === mapping.startLine && column < mapping.startColumn) return false;
  if (line === mapping.endLine && column > mapping.endColumn) return false;
  return true;
}

function mappingSpan(mapping) {
  return (mapping.endLine - mapping.startLine) * 1000000 + (mapping.endColumn - mapping.startColumn);
}

function positiveInteger(value) {
  return Number.isInteger(value) && value >= 1;
}

function nonEmptyString(value) {
  return typeof value === "string" && Boolean(value.trim());
}

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
