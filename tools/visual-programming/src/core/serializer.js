import { assertSourceMapping } from "./source-mapping.js";
import { assertSourcePreservation } from "./source-preservation.js";
import { assertSafeProjectFilePath } from "./project-paths.js";

export const PROJECT_SCHEMA_VERSION = 1;

const LIMITS = Object.freeze({
  maxFiles: 160,
  maxNodesPerFile: 5000,
  maxTotalNodes: 20000,
  maxRootsPerFile: 5000,
  maxChildrenPerSlot: 5000,
  maxTextLength: 100000,
  maxSourceMetadataTextLength: 5 * 1024 * 1024,
  maxGraphDepth: 256,
  maxCoordinate: 10000000,
  maxWorkspaceGroups: 200,
  maxGroupMembers: 2000,
  maxWorkspaceNotes: 500,
  maxSiteGraphPositions: 160,
  maxSiteGraphBlockPositions: 20000
});

export function serializeProject(project) {
  assertProjectShape(project);
  return JSON.stringify(project, null, 2);
}

export function deserializeProject(json, { migrate } = {}) {
  let parsed;
  try {
    parsed = typeof json === "string" ? JSON.parse(json) : structuredClone(json);
  } catch (error) {
    throw new Error(`Project JSON is invalid: ${error.message}`);
  }

  const migrated = migrate ? migrate(parsed) : parsed;
  assertProjectShape(migrated);
  return migrated;
}

export function assertProjectShape(project) {
  if (!isRecord(project)) throw new Error("Project must be an object.");
  if (project.version !== PROJECT_SCHEMA_VERSION) throw new Error(`Unsupported project schema version '${project.version}'.`);
  if (!isRecord(project.metadata) || typeof project.metadata.name !== "string") throw new Error("Project metadata is missing or malformed.");
  assertText(project.metadata.name, "Project name");
  if (!Array.isArray(project.files) || !project.files.length) throw new Error("Project must contain at least one file.");
  if (project.files.length > LIMITS.maxFiles) throw new Error(`Project contains too many files (maximum ${LIMITS.maxFiles}).`);
  if (!project.files.some((file) => file.id === project.activeFileId)) throw new Error("Project activeFileId does not reference a project file.");

  const fileIds = new Set();
  const blockFileIds = new Map();
  const paths = new Set();
  let totalNodes = 0;
  for (const file of project.files) {
    if (!isRecord(file) || !nonEmptyString(file.id) || !nonEmptyString(file.path) || !nonEmptyString(file.language)) throw new Error("A project file is missing required fields.");
    if (fileIds.has(file.id)) throw new Error(`Duplicate file id '${file.id}'.`);
    const safePath = assertSafeProjectFilePath(file.path, { label: "File path" });
    const pathKey = safePath.toLocaleLowerCase("en-US");
    if (paths.has(pathKey)) throw new Error(`Duplicate file path '${file.path}' (paths are compared case-insensitively for cross-platform safety).`);
    fileIds.add(file.id);
    paths.add(pathKey);
    assertText(file.path, "File path");
    if (!isRecord(file.blockState) || !isRecord(file.blockState.nodes) || !Array.isArray(file.blockState.roots)) throw new Error(`File '${file.path}' has malformed block state.`);

    const nodeEntries = Object.entries(file.blockState.nodes);
    if (nodeEntries.length > LIMITS.maxNodesPerFile) throw new Error(`File '${file.path}' contains too many blocks (maximum ${LIMITS.maxNodesPerFile}).`);
    totalNodes += nodeEntries.length;
    if (totalNodes > LIMITS.maxTotalNodes) throw new Error(`Project contains too many blocks (maximum ${LIMITS.maxTotalNodes}).`);
    if (file.blockState.roots.length > LIMITS.maxRootsPerFile) throw new Error(`File '${file.path}' contains too many root stacks.`);
    if (new Set(file.blockState.roots).size !== file.blockState.roots.length) throw new Error(`File '${file.path}' contains duplicate root references.`);

    for (const [id, node] of nodeEntries) {
      validateNode(file, id, node);
      if (blockFileIds.has(id)) throw new Error(`Duplicate block id '${id}' across project files.`);
      blockFileIds.set(id, file.id);
    }
    for (const rootId of file.blockState.roots) if (!file.blockState.nodes[rootId]) throw new Error(`File '${file.path}' references a missing root block '${rootId}'.`);
    validateReferences(file);
    validateGraphDepthAndCycles(file);
  }

  if (project.workspace?.selectedIds && !Array.isArray(project.workspace.selectedIds)) throw new Error("Workspace selectedIds must be an array.");
  validateWorkspaceGroups(project, fileIds);
  validateWorkspaceNotes(project, fileIds);
  validateSiteGraphWorkspace(project, fileIds, blockFileIds);
  return true;
}

function validateSiteGraphWorkspace(project, fileIds, blockFileIds) {
  const surface = project.workspace?.surface;
  if (surface !== undefined && !["file", "website"].includes(surface)) throw new Error("Workspace surface must be 'file' or 'website'.");
  if (project.kind !== "web" && surface === "website") throw new Error("Only web projects can open the Website canvas.");
  const graph = project.workspace?.siteGraph;
  if (graph === undefined) return;
  if (!isRecord(graph)) throw new Error("Workspace siteGraph must be an object.");
  if (graph.positions !== undefined) {
    if (!isRecord(graph.positions)) throw new Error("Workspace siteGraph positions must be an object.");
    const entries = Object.entries(graph.positions);
    if (entries.length > LIMITS.maxSiteGraphPositions) throw new Error(`Workspace siteGraph has too many positioned files (maximum ${LIMITS.maxSiteGraphPositions}).`);
    for (const [fileId, position] of entries) {
      if (!fileIds.has(fileId)) throw new Error(`Workspace siteGraph position references missing file '${fileId}'.`);
      if (!isRecord(position) || !finiteCoordinate(position.x) || !finiteCoordinate(position.y)) throw new Error(`Workspace siteGraph position for '${fileId}' is invalid.`);
    }
  }
  if (graph.blockPositions !== undefined) {
    if (!isRecord(graph.blockPositions)) throw new Error("Workspace siteGraph blockPositions must be an object.");
    const entries = Object.entries(graph.blockPositions);
    if (entries.length > LIMITS.maxSiteGraphBlockPositions) throw new Error(`Workspace siteGraph has too many positioned blocks (maximum ${LIMITS.maxSiteGraphBlockPositions}).`);
    for (const [blockId, position] of entries) {
      if (!blockFileIds.has(blockId)) throw new Error(`Workspace siteGraph block position references missing block '${blockId}'.`);
      if (!isRecord(position) || !finiteCoordinate(position.x) || !finiteCoordinate(position.y)) throw new Error(`Workspace siteGraph block position for '${blockId}' is invalid.`);
    }
  }
  // Legacy website components and custom graph relations were removed; old
  // projects may still carry the arrays and they are ignored on load.
  if (graph.filter !== undefined && !["all", "website", "code", "dependencies"].includes(graph.filter)) throw new Error("Workspace siteGraph filter is invalid.");
  if (graph.zoom !== undefined && (!Number.isFinite(graph.zoom) || graph.zoom < 0.1 || graph.zoom > 4)) throw new Error("Workspace siteGraph zoom is invalid.");
  if (graph.panX !== undefined && !finiteCoordinate(graph.panX)) throw new Error("Workspace siteGraph panX is invalid.");
  if (graph.panY !== undefined && !finiteCoordinate(graph.panY)) throw new Error("Workspace siteGraph panY is invalid.");
  if (graph.layoutVersion !== undefined && (!Number.isInteger(graph.layoutVersion) || graph.layoutVersion < 0 || graph.layoutVersion > 1000)) throw new Error("Workspace siteGraph layoutVersion is invalid.");
  if (graph.layoutFingerprint !== undefined && typeof graph.layoutFingerprint !== "string") throw new Error("Workspace siteGraph layoutFingerprint is invalid.");
}

function validateWorkspaceGroups(project, fileIds) {
  const groups = project.workspace?.groups;
  if (groups === undefined) return;
  if (!Array.isArray(groups)) throw new Error("Workspace groups must be an array.");
  if (groups.length > LIMITS.maxWorkspaceGroups) throw new Error(`Workspace contains too many groups (maximum ${LIMITS.maxWorkspaceGroups}).`);
  const ids = new Set();
  for (const group of groups) {
    if (!isRecord(group) || !nonEmptyString(group.id) || !nonEmptyString(group.fileId) || !Array.isArray(group.blockIds)) throw new Error("Workspace contains a malformed group frame.");
    if (ids.has(group.id)) throw new Error(`Duplicate workspace group id '${group.id}'.`);
    ids.add(group.id);
    if (!fileIds.has(group.fileId)) throw new Error(`Workspace group '${group.id}' references a missing file.`);
    if (typeof group.name !== "string") throw new Error(`Workspace group '${group.id}' has an invalid name.`);
    assertText(group.name, `Workspace group '${group.id}' name`);
    if (group.blockIds.length < 2 || group.blockIds.length > LIMITS.maxGroupMembers || new Set(group.blockIds).size !== group.blockIds.length || group.blockIds.some((id) => typeof id !== "string")) throw new Error(`Workspace group '${group.id}' has invalid members.`);
    const file = project.files.find((candidate) => candidate.id === group.fileId);
    if (group.blockIds.some((id) => !file?.blockState?.nodes?.[id])) throw new Error(`Workspace group '${group.id}' references a missing block.`);
    if (group.blockIds.some((id) => !file.blockState.roots.includes(id))) throw new Error(`Workspace group '${group.id}' can only contain root stacks.`);
  }
}

function validateWorkspaceNotes(project, fileIds) {
  const notes = project.workspace?.notes;
  if (notes === undefined) return;
  if (!Array.isArray(notes)) throw new Error("Workspace notes must be an array.");
  if (notes.length > LIMITS.maxWorkspaceNotes) throw new Error(`Workspace contains too many notes (maximum ${LIMITS.maxWorkspaceNotes}).`);
  const ids = new Set();
  for (const note of notes) {
    if (!isRecord(note) || !nonEmptyString(note.id) || !nonEmptyString(note.fileId) || typeof note.text !== "string") throw new Error("Workspace contains a malformed note.");
    if (ids.has(note.id)) throw new Error(`Duplicate workspace note id '${note.id}'.`);
    ids.add(note.id);
    if (!fileIds.has(note.fileId)) throw new Error(`Workspace note '${note.id}' references a missing file.`);
    if (!finiteCoordinate(note.x) || !finiteCoordinate(note.y)) throw new Error(`Workspace note '${note.id}' has invalid coordinates.`);
    assertText(note.text, `Workspace note '${note.id}'`);
  }
}

function validateNode(file, id, node) {
  if (!isRecord(node)) throw new Error(`File '${file.path}' contains malformed block '${id}'.`);
  if (node.id !== id) throw new Error(`Block key '${id}' does not match its internal id '${node.id ?? ""}'.`);
  if (!nonEmptyString(node.definitionId) || !nonEmptyString(node.language)) throw new Error(`Block '${id}' is missing definitionId or language.`);
  if (node.language !== file.language) throw new Error(`Block '${id}' language '${node.language}' does not match file language '${file.language}'.`);
  if (!finiteCoordinate(node.x) || !finiteCoordinate(node.y)) throw new Error(`Block '${id}' has invalid coordinates.`);
  if (node.nextId !== null && node.nextId !== undefined && typeof node.nextId !== "string") throw new Error(`Block '${id}' has an invalid nextId.`);
  if (!isRecord(node.inputs) || !isRecord(node.children)) throw new Error(`Block '${id}' has malformed inputs or children.`);

  if (node.sourceMapping !== undefined && node.sourceMapping !== null) assertSourceMapping(node.sourceMapping, `Block '${id}' source mapping`);
  if (node.sourceMetadata !== undefined && node.sourceMetadata !== null) validateSourceMetadata(node.sourceMetadata, `Block '${id}' source metadata`);
  if (node.sourceMetadata?.preservation) assertSourcePreservation(node.sourceMetadata.preservation, `Block '${id}' source preservation`);
  for (const [index, entry] of (node.sourceMetadata?.html?.headSequence ?? []).entries()) {
    if (entry?.preservation) assertSourcePreservation(entry.preservation, `Block '${id}' HTML head preservation ${index}`);
  }

  for (const [key, input] of Object.entries(node.inputs)) {
    if (!isRecord(input)) throw new Error(`Block '${id}' input '${key}' is malformed.`);
    if (input.blockId !== null && input.blockId !== undefined && typeof input.blockId !== "string") throw new Error(`Block '${id}' input '${key}' has invalid blockId.`);
    if (typeof input.value === "string") {
      const rawSourceInput = key === "source" && ["js.raw", "css.raw"].includes(node.definitionId);
      assertText(input.value, `Block '${id}' input '${key}'`, rawSourceInput ? LIMITS.maxSourceMetadataTextLength : LIMITS.maxTextLength);
    }
  }
  for (const [key, roots] of Object.entries(node.children)) {
    if (!Array.isArray(roots)) throw new Error(`Block '${id}' slot '${key}' must be an array.`);
    if (roots.length > LIMITS.maxChildrenPerSlot) throw new Error(`Block '${id}' slot '${key}' contains too many children.`);
    if (new Set(roots).size !== roots.length) throw new Error(`Block '${id}' slot '${key}' contains duplicate child references.`);
    if (roots.some((rootId) => typeof rootId !== "string")) throw new Error(`Block '${id}' slot '${key}' contains an invalid child id.`);
  }
}

function validateReferences(file) {
  const nodes = file.blockState.nodes;
  const placements = new Map();
  const record = (id, where) => {
    if (!nodes[id]) throw new Error(`File '${file.path}' has a broken reference to block '${id}' from ${where}.`);
    const count = (placements.get(id) ?? 0) + 1;
    placements.set(id, count);
    if (count > 1) throw new Error(`Block '${id}' has multiple structural placements in '${file.path}'.`);
  };

  for (const rootId of file.blockState.roots) record(rootId, "workspace roots");
  for (const node of Object.values(nodes)) {
    if (node.nextId) record(node.nextId, `block '${node.id}' next`);
    for (const [key, roots] of Object.entries(node.children)) for (const childId of roots) record(childId, `block '${node.id}' slot '${key}'`);
    for (const [key, input] of Object.entries(node.inputs)) if (input.blockId) record(input.blockId, `block '${node.id}' input '${key}'`);
  }
}

function validateGraphDepthAndCycles(file) {
  const nodes = file.blockState.nodes;
  const visiting = new Set();
  const visited = new Set();
  const visit = (id, depth) => {
    if (!id || visited.has(id)) return;
    if (depth > LIMITS.maxGraphDepth) throw new Error(`File '${file.path}' exceeds maximum block nesting depth (${LIMITS.maxGraphDepth}).`);
    if (visiting.has(id)) throw new Error(`File '${file.path}' contains a cyclic block connection at '${id}'.`);
    const node = nodes[id];
    if (!node) return;
    visiting.add(id);
    for (const input of Object.values(node.inputs)) visit(input.blockId, depth + 1);
    for (const roots of Object.values(node.children)) for (const childId of roots) visit(childId, depth + 1);
    // nextId is sequential flow, not structural nesting. Long sibling/statement
    // chains must not consume the containment-depth safety budget.
    visit(node.nextId, depth);
    visiting.delete(id);
    visited.add(id);
  };
  Object.keys(nodes).forEach((id) => visit(id, 0));
}

function validateSourceMetadata(value, label) {
  if (!isRecord(value)) throw new Error(`${label} must be an object.`);
  const seen = new Set();
  let textBudget = 0;
  const visit = (current) => {
    if (current === null || current === undefined || typeof current === "boolean" || typeof current === "number") return;
    if (typeof current === "string") {
      textBudget += current.length;
      if (textBudget > LIMITS.maxSourceMetadataTextLength) throw new Error(`${label} is too large.`);
      return;
    }
    if (typeof current !== "object") throw new Error(`${label} contains an unsupported value.`);
    if (seen.has(current)) throw new Error(`${label} cannot contain circular data.`);
    seen.add(current);
    if (Array.isArray(current)) {
      for (const item of current) visit(item);
    } else {
      for (const [key, item] of Object.entries(current)) {
        assertText(key, `${label} key`);
        visit(item);
      }
    }
    seen.delete(current);
  };
  visit(value);
}

function assertText(value, label, maxLength = LIMITS.maxTextLength) {
  if (String(value).length > maxLength) throw new Error(`${label} is too long.`);
}

function finiteCoordinate(value) {
  return Number.isFinite(value) && Math.abs(value) <= LIMITS.maxCoordinate;
}

function nonEmptyString(value) {
  return typeof value === "string" && Boolean(value.trim());
}

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
