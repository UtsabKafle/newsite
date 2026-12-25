/**
 * Canonical source-preservation metadata for imported blocks/fragments.
 *
 * This is source DATA only. It is never evaluated or executed. The record is
 * stored inside block.sourceMetadata.preservation so normal project JSON
 * serialization keeps unsupported/partial source recoverable across reloads.
 */
export const SOURCE_PRESERVATION_VERSION = 1;

export const SOURCE_CONVERSION_STATUS = Object.freeze({
  SUPPORTED: "SUPPORTED",
  PARTIAL: "PARTIAL",
  UNSUPPORTED: "UNSUPPORTED"
});

const LEGACY_PARTIAL_STATUS = "PARTIALLY_SUPPORTED";
const STATUS_VALUES = new Set([...Object.values(SOURCE_CONVERSION_STATUS), LEGACY_PARTIAL_STATUS]);

export function normalizeSourceConversionStatus(status) {
  if (status === LEGACY_PARTIAL_STATUS) return SOURCE_CONVERSION_STATUS.PARTIAL;
  if (STATUS_VALUES.has(status)) return status;
  throw new Error(`Unsupported source conversion status '${status ?? ""}'.`);
}

export function createSourcePreservation({
  language,
  fileId,
  sourceFile,
  originalSource = null,
  sourceNodeId,
  startLine,
  startColumn,
  endLine,
  endColumn,
  status = SOURCE_CONVERSION_STATUS.SUPPORTED,
  reason = "",
  sourceType = null,
  sourceHash = null
} = {}) {
  const normalizedStatus = normalizeSourceConversionStatus(status);
  const record = {
    version: SOURCE_PRESERVATION_VERSION,
    language,
    fileId,
    sourceFile,
    originalSource,
    sourceNodeId,
    startLine,
    startColumn,
    endLine,
    endColumn,
    status: normalizedStatus,
    reason: String(reason ?? "")
  };
  if (sourceType !== null && sourceType !== undefined) record.sourceType = sourceType;
  if (originalSource !== null && originalSource !== undefined) {
    record.sourceHash = sourceHash ?? sourceHashForText(originalSource);
  } else if (sourceHash !== null && sourceHash !== undefined) {
    record.sourceHash = sourceHash;
  }
  assertSourcePreservation(record);
  return record;
}

export function createSourcePreservationFromNode(node, sourceFile, {
  fileId,
  status = node?.supportStatus,
  reason = null,
  originalSource = undefined
} = {}) {
  if (!node || typeof node !== "object" || Array.isArray(node)) throw new Error("An intermediate source node is required.");
  if (!sourceFile || typeof sourceFile.path !== "string") throw new Error("An intermediate source file is required.");
  if (!node.sourceRange) return null;
  const normalizedStatus = normalizeSourceConversionStatus(status ?? SOURCE_CONVERSION_STATUS.SUPPORTED);
  const preservedSource = originalSource === undefined ? (node.rawSource ?? null) : originalSource;
  if ([SOURCE_CONVERSION_STATUS.PARTIAL, SOURCE_CONVERSION_STATUS.UNSUPPORTED].includes(normalizedStatus) && typeof preservedSource !== "string") {
    throw new Error(`Imported ${normalizedStatus.toLowerCase()} node '${node.id ?? ""}' must retain original source text.`);
  }
  return createSourcePreservation({
    language: node.language,
    fileId,
    sourceFile: sourceFile.path,
    originalSource: preservedSource,
    sourceNodeId: node.id,
    startLine: node.sourceRange.startLine,
    startColumn: node.sourceRange.startColumn,
    endLine: node.sourceRange.endLine,
    endColumn: node.sourceRange.endColumn,
    status: normalizedStatus,
    reason: reason ?? defaultPreservationReason(node, normalizedStatus),
    sourceType: node.type
  });
}

export function cloneSourcePreservation(record) {
  if (record === null || record === undefined) return null;
  assertSourcePreservation(record);
  return structuredClone(record);
}

export function assertSourcePreservation(record, label = "Source preservation") {
  if (!isRecord(record)) throw new Error(`${label} must be an object.`);
  if (record.version !== SOURCE_PRESERVATION_VERSION) throw new Error(`${label} has unsupported version '${record.version ?? ""}'.`);
  if (!nonEmptyString(record.language)) throw new Error(`${label} language must be a non-empty string.`);
  if (!nonEmptyString(record.fileId)) throw new Error(`${label} fileId must be a non-empty string.`);
  if (!nonEmptyString(record.sourceFile)) throw new Error(`${label} sourceFile must be a non-empty string.`);
  if (!nonEmptyString(record.sourceNodeId)) throw new Error(`${label} sourceNodeId must be a non-empty string.`);
  if (!positiveInteger(record.startLine) || !positiveInteger(record.startColumn) || !positiveInteger(record.endLine) || !positiveInteger(record.endColumn)) {
    throw new Error(`${label} positions must be positive 1-based integers.`);
  }
  if (record.endLine < record.startLine || (record.endLine === record.startLine && record.endColumn < record.startColumn)) {
    throw new Error(`${label} end position must not precede its start position.`);
  }
  const status = normalizeSourceConversionStatus(record.status);
  if (typeof record.reason !== "string") throw new Error(`${label} reason must be a string.`);
  if (record.sourceType !== undefined && record.sourceType !== null && typeof record.sourceType !== "string") throw new Error(`${label} sourceType must be a string when provided.`);
  if (record.originalSource !== null && record.originalSource !== undefined && typeof record.originalSource !== "string") throw new Error(`${label} originalSource must be a string or null.`);
  if ([SOURCE_CONVERSION_STATUS.PARTIAL, SOURCE_CONVERSION_STATUS.UNSUPPORTED].includes(status) && typeof record.originalSource !== "string") {
    throw new Error(`${label} must retain originalSource for ${status.toLowerCase()} content.`);
  }
  if (record.sourceHash !== undefined && record.sourceHash !== null) {
    if (!nonEmptyString(record.sourceHash)) throw new Error(`${label} sourceHash must be a non-empty string when provided.`);
    if (typeof record.originalSource === "string" && record.sourceHash !== sourceHashForText(record.originalSource)) {
      throw new Error(`${label} sourceHash does not match originalSource.`);
    }
  }
  return true;
}


export function summarizeSourceConversionNodes(nodes) {
  const summary = { supported: 0, partial: 0, unsupported: 0 };
  for (const node of nodes ?? []) {
    let status;
    try { status = normalizeSourceConversionStatus(node?.supportStatus); } catch { continue; }
    if (status === SOURCE_CONVERSION_STATUS.SUPPORTED) summary.supported += 1;
    else if (status === SOURCE_CONVERSION_STATUS.PARTIAL) summary.partial += 1;
    else if (status === SOURCE_CONVERSION_STATUS.UNSUPPORTED) summary.unsupported += 1;
  }
  return summary;
}

export function preservationWarningsForIntermediateFiles(files) {
  const warnings = [];
  for (const file of files ?? []) {
    const summary = summarizeSourceConversionNodes(Object.values(file?.nodes ?? {}));
    if (!summary.unsupported) continue;
    warnings.push({
      code: "unsupported-source-preserved",
      fileId: file.id,
      path: file.path,
      message: `${summary.unsupported} unsupported ${file.language ?? "source"} construct${summary.unsupported === 1 ? " was" : "s were"} preserved as original source.`
    });
  }
  return warnings;
}

export function sourceHashForText(source) {
  const value = String(source ?? "");
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `fnv1a32:${hash.toString(16).padStart(8, "0")}`;
}

/**
 * Returns preserved original source while the editable Raw Source input still
 * matches the import snapshot. Once the user edits that input, generation uses
 * the edited value instead; originalSource remains available as provenance.
 */
export function sourceForPreservedBlock(block, editableSource) {
  const current = String(editableSource ?? "");
  const preservation = block?.sourceMetadata?.preservation;
  if (!preservation || typeof preservation.originalSource !== "string") return current;
  try {
    assertSourcePreservation(preservation);
  } catch {
    return current;
  }
  if (sourceHashForText(current) === preservation.sourceHash) return preservation.originalSource;
  return current;
}

export function isPreservedSourceEdited(block, editableSource = block?.inputs?.source?.value) {
  const preservation = block?.sourceMetadata?.preservation;
  if (!preservation || typeof preservation.originalSource !== "string" || editableSource === undefined) return false;
  return sourceHashForText(String(editableSource ?? "")) !== preservation.sourceHash;
}

function defaultPreservationReason(node, status) {
  const javascriptType = node?.metadata?.javascript?.astType;
  const cssKind = node?.metadata?.css?.name ? `@${node.metadata.css.name}` : node?.metadata?.css?.kind;
  const htmlTag = node?.metadata?.html?.tagName ? `<${node.metadata.html.tagName}>` : null;
  const type = javascriptType ? `JavaScript ${javascriptType}` : cssKind ? `CSS ${cssKind}` : htmlTag ? `HTML ${htmlTag}` : String(node?.type ?? "source construct");
  if (status === SOURCE_CONVERSION_STATUS.UNSUPPORTED) {
    return `${type} has no faithful native NEXORA representation; its original source is preserved.`;
  }
  if (status === SOURCE_CONVERSION_STATUS.PARTIAL) {
    return `${type} is only partially represented by native NEXORA blocks; its original source is retained for fidelity.`;
  }
  return `${type} is represented by native NEXORA blocks.`;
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
