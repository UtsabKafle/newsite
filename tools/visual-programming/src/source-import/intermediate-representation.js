import { createId } from "../core/ids.js";
import { RELATIONSHIP_ENDPOINT_KINDS, createTypedRelationship } from "../core/relationships.js";
import { assertSourceMapping } from "../core/source-mapping.js";
import { SOURCE_CONVERSION_STATUS, normalizeSourceConversionStatus } from "../core/source-preservation.js";

export const INTERMEDIATE_REPRESENTATION_VERSION = 1;

export const SUPPORT_STATUS = Object.freeze({
  SUPPORTED: SOURCE_CONVERSION_STATUS.SUPPORTED,
  PARTIAL: SOURCE_CONVERSION_STATUS.PARTIAL,
  // Backward-compatible API alias from Prompts 02–07. New IR stores PARTIAL.
  PARTIALLY_SUPPORTED: SOURCE_CONVERSION_STATUS.PARTIAL,
  UNSUPPORTED: SOURCE_CONVERSION_STATUS.UNSUPPORTED
});

const SUPPORT_STATUS_VALUES = new Set([...Object.values(SUPPORT_STATUS), "PARTIALLY_SUPPORTED"]);

export function createIntermediateRepresentation({ id = null, files = [], relationships = [], metadata = {} } = {}) {
  const representation = {
    version: INTERMEDIATE_REPRESENTATION_VERSION,
    id: nonEmptyString(id) ? id : createId("source_ir"),
    files: structuredClone(files),
    relationships: structuredClone(relationships),
    metadata: structuredClone(metadata)
  };
  validateIntermediateRepresentation(representation);
  return representation;
}

export function createIntermediateFile({ id = null, path, language, source = "", metadata = {} } = {}) {
  if (!nonEmptyString(path)) throw new Error("Intermediate file path must be a non-empty string.");
  if (!nonEmptyString(language)) throw new Error("Intermediate file language must be a non-empty string.");
  if (typeof source !== "string") throw new Error("Intermediate file source must be a string.");
  if (!isRecord(metadata)) throw new Error("Intermediate file metadata must be an object.");
  return {
    id: nonEmptyString(id) ? id : createId("source_file"),
    path,
    language,
    source,
    nodes: {},
    roots: [],
    metadata: structuredClone(metadata)
  };
}

export function createIntermediateNode({
  id = null,
  type,
  language,
  fileId,
  parentId = null,
  sourceRange = null,
  attributes = {},
  properties = {},
  children = [],
  references = [],
  unresolvedReferences = [],
  metadata = {},
  supportStatus = SUPPORT_STATUS.SUPPORTED,
  rawSource = null
} = {}) {
  const node = {
    id: nonEmptyString(id) ? id : createId("source_node"),
    type,
    language,
    fileId,
    parentId,
    sourceRange: sourceRange ? structuredClone(sourceRange) : null,
    attributes: structuredClone(attributes),
    properties: structuredClone(properties),
    children: [...children],
    references: structuredClone(references),
    unresolvedReferences: structuredClone(unresolvedReferences),
    metadata: structuredClone(metadata),
    supportStatus,
    rawSource
  };
  assertIntermediateNode(node);
  return node;
}

export function addIntermediateNode(file, node, { root = false } = {}) {
  if (!isIntermediateFile(file)) throw new Error("A valid intermediate file is required.");
  assertIntermediateNode(node);
  if (node.fileId !== file.id) throw new Error(`Intermediate node '${node.id}' belongs to file '${node.fileId}', not '${file.id}'.`);
  if (file.nodes[node.id]) throw new Error(`Duplicate intermediate node id '${node.id}'.`);
  file.nodes[node.id] = structuredClone(node);
  if (root) file.roots.push(node.id);
  return file.nodes[node.id];
}

export function createIntermediateRelationship(options = {}) {
  return createTypedRelationship(options);
}

export function sourceMappingFromIntermediateNode(node, sourceFile, { fileId = null } = {}) {
  assertIntermediateNode(node);
  if (!node.sourceRange) return null;
  const mapping = {
    sourceFile: sourceFile?.path ?? String(sourceFile ?? ""),
    sourceFileId: sourceFile?.id ?? node.fileId,
    ...(fileId ? { fileId } : {}),
    startLine: node.sourceRange.startLine,
    startColumn: node.sourceRange.startColumn,
    endLine: node.sourceRange.endLine,
    endColumn: node.sourceRange.endColumn,
    sourceNodeId: node.id
  };
  assertSourceMapping(mapping, `Intermediate node '${node.id}' source mapping`);
  return mapping;
}

export function validateIntermediateRepresentation(representation, { allowOrphans = false } = {}) {
  if (!isRecord(representation)) throw new Error("Intermediate representation must be an object.");
  if (representation.version !== INTERMEDIATE_REPRESENTATION_VERSION) throw new Error(`Unsupported intermediate representation version '${representation.version}'.`);
  if (!nonEmptyString(representation.id)) throw new Error("Intermediate representation id must be a non-empty string.");
  if (!Array.isArray(representation.files) || !representation.files.length) throw new Error("Intermediate representation must contain at least one file.");
  if (!Array.isArray(representation.relationships)) throw new Error("Intermediate representation relationships must be an array.");
  if (!isRecord(representation.metadata)) throw new Error("Intermediate representation metadata must be an object.");

  const fileIds = new Set();
  const nodeLocations = new Map();
  const paths = new Set();

  for (const file of representation.files) {
    if (!isIntermediateFile(file)) throw new Error("Intermediate representation contains a malformed file.");
    if (fileIds.has(file.id)) throw new Error(`Duplicate intermediate file id '${file.id}'.`);
    if (paths.has(file.path)) throw new Error(`Duplicate intermediate file path '${file.path}'.`);
    fileIds.add(file.id);
    paths.add(file.path);

    if (new Set(file.roots).size !== file.roots.length) throw new Error(`Intermediate file '${file.path}' contains duplicate root references.`);
    for (const [nodeId, node] of Object.entries(file.nodes)) {
      assertIntermediateNode(node);
      if (node.id !== nodeId) throw new Error(`Intermediate node key '${nodeId}' does not match internal id '${node.id}'.`);
      if (node.fileId !== file.id) throw new Error(`Intermediate node '${node.id}' has invalid file reference '${node.fileId}'.`);
      if (nodeLocations.has(node.id)) throw new Error(`Duplicate intermediate node id '${node.id}'.`);
      nodeLocations.set(node.id, file.id);
    }
    for (const rootId of file.roots) if (!file.nodes[rootId]) throw new Error(`Intermediate file '${file.path}' references missing root node '${rootId}'.`);
    validateIntermediateFileGraph(file, { allowOrphans });
  }

  const relationshipIds = new Set();
  for (const relationship of representation.relationships) {
    const normalized = createTypedRelationship(relationship);
    if (relationshipIds.has(normalized.id)) throw new Error(`Duplicate intermediate relationship id '${normalized.id}'.`);
    relationshipIds.add(normalized.id);
    assertEndpointExists(normalized.source, fileIds, nodeLocations, "source", normalized.id);
    if (normalized.resolved) assertEndpointExists(normalized.target, fileIds, nodeLocations, "target", normalized.id);
    else if (normalized.target) assertEndpointExists(normalized.target, fileIds, nodeLocations, "target", normalized.id);
  }
  return true;
}

export function assertIntermediateNode(node) {
  if (!isRecord(node)) throw new Error("Intermediate node must be an object.");
  if (!nonEmptyString(node.id)) throw new Error("Intermediate node id must be a non-empty string.");
  if (!nonEmptyString(node.type)) throw new Error(`Intermediate node '${node.id}' type must be a non-empty string.`);
  if (!nonEmptyString(node.language)) throw new Error(`Intermediate node '${node.id}' language must be a non-empty string.`);
  if (!nonEmptyString(node.fileId)) throw new Error(`Intermediate node '${node.id}' fileId must be a non-empty string.`);
  if (node.parentId !== null && node.parentId !== undefined && !nonEmptyString(node.parentId)) throw new Error(`Intermediate node '${node.id}' parentId is invalid.`);
  if (!SUPPORT_STATUS_VALUES.has(node.supportStatus)) throw new Error(`Intermediate node '${node.id}' has invalid support status '${node.supportStatus ?? ""}'.`);
  normalizeSourceConversionStatus(node.supportStatus);
  if (!isRecord(node.attributes) || !isRecord(node.properties) || !isRecord(node.metadata)) throw new Error(`Intermediate node '${node.id}' attributes, properties, and metadata must be objects.`);
  if (!Array.isArray(node.children) || new Set(node.children).size !== node.children.length || node.children.some((id) => !nonEmptyString(id))) throw new Error(`Intermediate node '${node.id}' children are malformed.`);
  if (!Array.isArray(node.references) || !Array.isArray(node.unresolvedReferences)) throw new Error(`Intermediate node '${node.id}' references are malformed.`);
  if (node.rawSource !== null && node.rawSource !== undefined && typeof node.rawSource !== "string") throw new Error(`Intermediate node '${node.id}' rawSource must be a string or null.`);
  if (node.sourceRange !== null && node.sourceRange !== undefined) assertSourceRange(node.sourceRange, `Intermediate node '${node.id}' sourceRange`);
  const normalizedStatus = normalizeSourceConversionStatus(node.supportStatus);
  if (normalizedStatus === SUPPORT_STATUS.UNSUPPORTED && typeof node.rawSource !== "string") {
    throw new Error(`Unsupported intermediate node '${node.id}' must preserve exact rawSource.`);
  }
  if (normalizedStatus === SUPPORT_STATUS.PARTIAL && typeof node.rawSource !== "string") {
    throw new Error(`Partially supported intermediate node '${node.id}' must preserve exact rawSource.`);
  }
  return true;
}

function validateIntermediateFileGraph(file, { allowOrphans }) {
  const nodes = file.nodes;
  const parentByChild = new Map();
  for (const node of Object.values(nodes)) {
    if (node.parentId && !nodes[node.parentId]) throw new Error(`Intermediate node '${node.id}' references missing parent '${node.parentId}'.`);
    for (const childId of node.children) {
      if (!nodes[childId]) throw new Error(`Intermediate node '${node.id}' references missing child '${childId}'.`);
      if (parentByChild.has(childId) && parentByChild.get(childId) !== node.id) throw new Error(`Intermediate node '${childId}' has multiple structural parents.`);
      parentByChild.set(childId, node.id);
    }
  }
  for (const node of Object.values(nodes)) {
    const derivedParent = parentByChild.get(node.id) ?? null;
    if (node.parentId && node.parentId !== derivedParent) throw new Error(`Intermediate node '${node.id}' parentId does not match its structural parent.`);
  }

  const visiting = new Set();
  const visited = new Set();
  const visit = (id) => {
    if (visiting.has(id)) throw new Error(`Intermediate file '${file.path}' contains a circular structural relationship at '${id}'.`);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const childId of nodes[id]?.children ?? []) visit(childId);
    visiting.delete(id);
    visited.add(id);
  };
  for (const rootId of file.roots) visit(rootId);
  for (const nodeId of Object.keys(nodes)) if (!visited.has(nodeId)) visit(nodeId);

  if (!allowOrphans) {
    const reachable = new Set();
    const mark = (id) => {
      if (!id || reachable.has(id) || !nodes[id]) return;
      reachable.add(id);
      for (const childId of nodes[id].children) mark(childId);
    };
    for (const rootId of file.roots) mark(rootId);
    const orphanId = Object.keys(nodes).find((id) => !reachable.has(id));
    if (orphanId) throw new Error(`Intermediate node '${orphanId}' is orphaned from file '${file.path}' roots.`);
  }
}

function assertEndpointExists(endpoint, fileIds, nodeLocations, role, relationshipId) {
  if (!endpoint) throw new Error(`Intermediate relationship '${relationshipId}' is missing its ${role} target.`);
  if (endpoint.kind === RELATIONSHIP_ENDPOINT_KINDS.FILE) {
    if (!fileIds.has(endpoint.id)) throw new Error(`Intermediate relationship '${relationshipId}' references missing file '${endpoint.id}'.`);
    return;
  }
  if (endpoint.kind === RELATIONSHIP_ENDPOINT_KINDS.SOURCE_NODE) {
    if (!nodeLocations.has(endpoint.id)) throw new Error(`Intermediate relationship '${relationshipId}' references missing source node '${endpoint.id}'.`);
    if (endpoint.fileId && nodeLocations.get(endpoint.id) !== endpoint.fileId) throw new Error(`Intermediate relationship '${relationshipId}' has an invalid source-node file reference.`);
    return;
  }
  if (endpoint.kind === RELATIONSHIP_ENDPOINT_KINDS.EXTERNAL) return;
  throw new Error(`Intermediate relationship '${relationshipId}' cannot target endpoint kind '${endpoint.kind}'.`);
}

function assertSourceRange(range, label) {
  if (!isRecord(range)) throw new Error(`${label} must be an object.`);
  const probe = {
    sourceFile: "source",
    startLine: range.startLine,
    startColumn: range.startColumn,
    endLine: range.endLine,
    endColumn: range.endColumn,
    sourceNodeId: "source-node"
  };
  assertSourceMapping(probe, label);
}

function isIntermediateFile(file) {
  return isRecord(file)
    && nonEmptyString(file.id)
    && nonEmptyString(file.path)
    && nonEmptyString(file.language)
    && typeof file.source === "string"
    && isRecord(file.nodes)
    && Array.isArray(file.roots)
    && isRecord(file.metadata);
}

function nonEmptyString(value) {
  return typeof value === "string" && Boolean(value.trim());
}

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
