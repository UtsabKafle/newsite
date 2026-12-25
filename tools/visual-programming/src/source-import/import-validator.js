import { buildCanonicalBlockGraph } from "../core/block-graph.js";
import { RELATIONSHIP_ENDPOINT_KINDS, RELATIONSHIP_RESOLUTION_STATUS, isRelationshipType } from "../core/relationships.js";
import { assertProjectShape } from "../core/serializer.js";
import { assertSourceMapping } from "../core/source-mapping.js";
import { validateFile } from "../core/validator.js";
import { buildProjectSymbols } from "../core/symbol-table.js";
import { buildSiteGraph } from "../core/site-graph.js";
import { IMPORT_DIAGNOSTIC_CATEGORIES, dedupeImportDiagnostics, normalizeImportDiagnostic } from "./import-diagnostics.js";

const INTEGRITY_VALIDATOR_CODES = new Set([
  "missing-root",
  "broken-reference",
  "duplicate-root",
  "duplicate-slot-child",
  "multiple-parents",
  "unknown-block",
  "language-mismatch",
  "invalid-placement",
  "missing-input-model",
  "broken-input",
  "invalid-input-type",
  "invalid-flow",
  "invalid-slot",
  "cycle"
]);

export function validateStagedSourceImport({ project, registry, relationshipResolution = null, session = null } = {}) {
  const issues = [];
  if (!project || !Array.isArray(project.files)) {
    issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE, "missing-project", "The staged import did not produce a valid NEXORA project."));
    return finalizeValidation(issues, relationshipResolution);
  }

  scanProjectGraph(project, registry, session, issues);
  const projectSymbolIndex = registry?.getBlock ? buildProjectSymbols(project, registry) : null;
  const siteGraphSnapshot = project.kind === "web" ? buildSiteGraph(project) : null;
  scanExistingValidator(project, registry, issues, session, { projectSymbolIndex, siteGraphSnapshot });
  try {
    assertProjectShape(project);
  } catch (error) {
    issues.push(validationIssue("error", categoryForProjectShapeError(error), "project-shape-invalid", safeErrorMessage(error, "The staged project failed schema validation.")));
  }

  let canonicalGraph = null;
  try {
    canonicalGraph = buildCanonicalBlockGraph(project, { siteGraph: siteGraphSnapshot });
  } catch (error) {
    issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE, "canonical-graph-invalid", safeErrorMessage(error, "The canonical block graph could not be validated.")));
  }

  const knowledge = validateKnowledgeGraph({ project, canonicalGraph, relationshipResolution, cloneRelationshipResolution: false });
  issues.push(...knowledge.issues);
  return finalizeValidation(issues, knowledge.relationshipResolution, { cloneRelationshipResolution: false });
}

export function validateKnowledgeGraph({ project, canonicalGraph = null, relationshipResolution = null, cloneRelationshipResolution = true } = {}) {
  const issues = [];
  const fileIds = new Set((project?.files ?? []).map((file) => file?.id).filter(Boolean));
  const blockIds = new Set((project?.files ?? []).flatMap((file) => Object.keys(file?.blockState?.nodes ?? {})));
  const resolution = relationshipResolution ? (cloneRelationshipResolution ? structuredClone(relationshipResolution) : relationshipResolution) : null;
  const relationships = resolution?.relationships ?? canonicalGraph?.relationships ?? [];

  for (const relationship of relationships) {
    const invalidReasons = [];
    if (!relationship || typeof relationship !== "object" || Array.isArray(relationship)) {
      issues.push(validationIssue("warning", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_RELATIONSHIP, "invalid-relationship", "A Knowledge Graph relationship record is malformed."));
      continue;
    }
    if (!relationship.id || typeof relationship.id !== "string") invalidReasons.push("missing relationship ID");
    if (!isRelationshipType(relationship.type)) invalidReasons.push("unsupported relationship type");
    if (!endpointExists(relationship.source, fileIds, blockIds)) invalidReasons.push("missing source node");
    if (relationship.resolved && !endpointExists(relationship.target, fileIds, blockIds)) invalidReasons.push("missing target node");
    if (!relationship.resolved && relationship.target && !endpointExists(relationship.target, fileIds, blockIds)) invalidReasons.push("invalid unresolved target");

    if (!invalidReasons.length) continue;
    const message = `Relationship '${relationship.id ?? "unknown"}' is invalid: ${invalidReasons.join(", ")}.`;
    issues.push(validationIssue("warning", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_RELATIONSHIP, "invalid-relationship", message, {
      relationshipId: relationship.id ?? null,
      fileId: relationship.metadata?.sourceFileId ?? relationship.source?.fileId ?? null
    }));
    if (resolution) {
      relationship.resolved = false;
      relationship.metadata = {
        ...(relationship.metadata ?? {}),
        status: RELATIONSHIP_RESOLUTION_STATUS.INVALID ?? "invalid",
        validation: invalidReasons
      };
    }
  }

  if (resolution) {
    resolution.stats = relationshipStats(resolution.relationships ?? []);
    resolution.warnings = dedupeImportDiagnostics([
      ...(resolution.warnings ?? []),
      ...issues
    ]);
  }
  return { issues, relationshipResolution: resolution ?? relationshipResolution };
}

function scanProjectGraph(project, registry, session, issues) {
  const fileIds = new Set();
  const blockIds = new Map();
  const sessionSources = new Map((session?.files ?? []).map((file) => [file.path, createSourceValidationIndex(file.source)]));

  for (const file of project.files) {
    if (!file || typeof file !== "object" || Array.isArray(file)) {
      issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE, "invalid-file", "The staged project contains a malformed file record."));
      continue;
    }
    if (!nonEmptyString(file.id)) {
      issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.DUPLICATE_ID, "missing-file-id", `File '${file.path ?? "unknown"}' is missing an ID.`, { filePath: file.path ?? null }));
    } else if (fileIds.has(file.id)) {
      issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.DUPLICATE_ID, "duplicate-file-id", `Duplicate file ID '${file.id}' was found.`, { fileId: file.id, filePath: file.path ?? null }));
    } else fileIds.add(file.id);

    const blockState = file.blockState;
    if (!blockState || typeof blockState.nodes !== "object" || !Array.isArray(blockState.roots)) {
      issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE, "malformed-block-state", `File '${file.path ?? "unknown"}' has a malformed block graph.`, { fileId: file.id, filePath: file.path ?? null }));
      continue;
    }

    const rootSeen = new Set();
    const placements = new Map();
    const recordPlacement = (blockId, ownerId, kind, key = null) => {
      if (!blockId) return;
      if (!blockState.nodes[blockId]) {
        issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_CONNECTION, "broken-connection", `A ${kind} connection in '${file.path}' references missing block '${blockId}'.`, { fileId: file.id, filePath: file.path, blockId: ownerId, details: key ? { key } : undefined }));
        return;
      }
      const list = placements.get(blockId) ?? [];
      list.push(`${kind}:${ownerId ?? "root"}${key ? `:${key}` : ""}`);
      placements.set(blockId, list);
    };

    for (const rootId of blockState.roots) {
      if (rootSeen.has(rootId)) issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE, "duplicate-root", `Block '${rootId}' appears more than once in the root order for '${file.path}'.`, { fileId: file.id, filePath: file.path, blockId: rootId }));
      rootSeen.add(rootId);
      recordPlacement(rootId, rootId, "root");
    }

    for (const [key, block] of Object.entries(blockState.nodes)) {
      if (!block || typeof block !== "object" || Array.isArray(block)) {
        issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE, "malformed-block", `Block '${key}' in '${file.path}' is malformed.`, { fileId: file.id, filePath: file.path, blockId: key }));
        continue;
      }
      if (!nonEmptyString(block.id)) {
        issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.DUPLICATE_ID, "missing-block-id", `A block in '${file.path}' is missing its ID.`, { fileId: file.id, filePath: file.path, blockId: key }));
      } else {
        if (block.id !== key) issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.DUPLICATE_ID, "block-id-key-mismatch", `Block key '${key}' does not match internal ID '${block.id}'.`, { fileId: file.id, filePath: file.path, blockId: block.id }));
        if (blockIds.has(block.id)) issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.DUPLICATE_ID, "duplicate-block-id", `Duplicate block ID '${block.id}' exists in '${file.path}' and '${blockIds.get(block.id)}'.`, { fileId: file.id, filePath: file.path, blockId: block.id }));
        else blockIds.set(block.id, file.path);
      }

      const definition = registry?.getBlock?.(block.definitionId) ?? null;
      if (registry?.getBlock && !definition) {
        issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE, "unknown-block", `Block '${block.id ?? key}' uses unavailable definition '${block.definitionId ?? ""}'.`, { fileId: file.id, filePath: file.path, blockId: block.id ?? key }));
      }
      if (definition && (definition.language !== file.language || block.language !== file.language)) {
        issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE, "language-mismatch", `Block '${block.id}' does not belong in the ${file.language} file '${file.path}'.`, { fileId: file.id, filePath: file.path, blockId: block.id }));
      }

      if (block.nextId) recordPlacement(block.nextId, block.id, "sequence");
      const validSlots = new Set((definition?.slots ?? []).map((slot) => slot.key));
      for (const [slotKey, children] of Object.entries(block.children ?? {})) {
        if (definition && !validSlots.has(slotKey) && (children?.length ?? 0)) {
          issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_CONNECTION, "invalid-socket", `Block '${block.id}' uses unknown child socket '${slotKey}'.`, { fileId: file.id, filePath: file.path, blockId: block.id, details: { key: slotKey } }));
        }
        const seenChildren = new Set();
        for (const childId of children ?? []) {
          if (seenChildren.has(childId)) issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE, "duplicate-child", `Block '${childId}' appears twice in '${block.id}' slot '${slotKey}'.`, { fileId: file.id, filePath: file.path, blockId: block.id }));
          seenChildren.add(childId);
          recordPlacement(childId, block.id, "child", slotKey);
        }
      }
      const validInputs = new Set((definition?.inputs ?? []).map((input) => input.key));
      for (const [inputKey, input] of Object.entries(block.inputs ?? {})) {
        if (definition && !validInputs.has(inputKey)) {
          issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_CONNECTION, "invalid-socket", `Block '${block.id}' uses unknown input socket '${inputKey}'.`, { fileId: file.id, filePath: file.path, blockId: block.id, details: { key: inputKey } }));
        }
        if (input?.blockId) recordPlacement(input.blockId, block.id, "input", inputKey);
      }

      validateBlockSourceMapping(block, file, sessionSources, issues);
    }

    for (const [blockId, placementList] of placements) {
      if (placementList.length <= 1) continue;
      issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE, "multiple-parents", `Block '${blockId}' has multiple structural placements in '${file.path}'.`, { fileId: file.id, filePath: file.path, blockId, details: { placements: placementList } }));
    }
    scanCycles(file, issues);
  }
}

function validateBlockSourceMapping(block, file, sessionSources, issues) {
  const required = Boolean(block.sourceMetadata?.preservation || block.sourceMetadata?.relationships);
  if (!block.sourceMapping) {
    if (required) issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_SOURCE_MAPPING, "missing-source-mapping", `Imported block '${block.id}' is missing its required source mapping.`, { fileId: file.id, filePath: file.path, blockId: block.id }));
    return;
  }
  try {
    assertSourceMapping(block.sourceMapping, `Block '${block.id}' source mapping`);
  } catch (error) {
    issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_SOURCE_MAPPING, "invalid-source-range", safeErrorMessage(error, `Block '${block.id}' has an invalid source range.`), { fileId: file.id, filePath: file.path, blockId: block.id }));
    return;
  }
  if (block.sourceMapping.fileId && block.sourceMapping.fileId !== file.id) {
    issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_SOURCE_MAPPING, "invalid-source-file-id", `Block '${block.id}' source mapping points to the wrong project file ID.`, { fileId: file.id, filePath: file.path, blockId: block.id }));
  }
  const sourceIndex = sessionSources.get(block.sourceMapping.sourceFile);
  if (sourceIndex && !sourceRangeWithinText(block.sourceMapping, sourceIndex)) {
    issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_SOURCE_MAPPING, "source-range-out-of-bounds", `Block '${block.id}' source mapping is outside '${block.sourceMapping.sourceFile}'.`, { fileId: file.id, filePath: file.path, blockId: block.id }));
  }
}

function scanCycles(file, issues) {
  const nodes = file.blockState.nodes;
  const visiting = new Set();
  const visited = new Set();
  const reported = new Set();
  const visit = (id) => {
    if (!id || visited.has(id) || !nodes[id]) return;
    if (visiting.has(id)) {
      if (!reported.has(id)) {
        issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE, "circular-structure", `File '${file.path}' contains a circular structural relationship at block '${id}'.`, { fileId: file.id, filePath: file.path, blockId: id }));
        reported.add(id);
      }
      return;
    }
    visiting.add(id);
    const block = nodes[id];
    visit(block.nextId);
    for (const roots of Object.values(block.children ?? {})) for (const childId of roots ?? []) visit(childId);
    for (const input of Object.values(block.inputs ?? {})) visit(input?.blockId);
    visiting.delete(id);
    visited.add(id);
  };
  for (const id of Object.keys(nodes)) visit(id);
}

function scanExistingValidator(project, registry, issues, session, { projectSymbolIndex = null, siteGraphSnapshot = null } = {}) {
  if (!registry?.getBlock) return;
  const importedPaths = new Set((session?.files ?? []).filter((file) => ["html", "css", "javascript"].includes(file.language)).map((file) => file.path));
  const files = importedPaths.size ? project.files.filter((file) => importedPaths.has(file.path)) : project.files;
  for (const file of files) {
    let problems = [];
    try {
      problems = validateFile(file, registry, { project, projectSymbolIndex, siteGraphSnapshot });
    } catch (error) {
      issues.push(validationIssue("error", IMPORT_DIAGNOSTIC_CATEGORIES.IMPORT_VALIDATION, "file-validator-failed", safeErrorMessage(error, `Validation failed for '${file.path}'.`), { fileId: file.id, filePath: file.path }));
      continue;
    }
    for (const problem of problems) {
      const fatal = problem.severity === "error" && INTEGRITY_VALIDATOR_CODES.has(problem.code);
      const category = validatorCategory(problem.code, fatal);
      issues.push(validationIssue(fatal ? "error" : "warning", category, problem.code, problem.message, {
        fileId: file.id,
        filePath: file.path,
        blockId: problem.blockId ?? null,
        details: problem.inputKey ? { inputKey: problem.inputKey } : undefined,
        suggestion: problem.suggestion
      }));
    }
  }
}

function endpointExists(endpoint, fileIds, blockIds) {
  if (!endpoint || typeof endpoint !== "object") return false;
  if (endpoint.kind === RELATIONSHIP_ENDPOINT_KINDS.EXTERNAL) return nonEmptyString(endpoint.id);
  if (endpoint.kind === RELATIONSHIP_ENDPOINT_KINDS.FILE) return fileIds.has(endpoint.id);
  if (endpoint.kind === RELATIONSHIP_ENDPOINT_KINDS.BLOCK) return blockIds.has(endpoint.id);
  return false;
}

function finalizeValidation(issues, relationshipResolution, { cloneRelationshipResolution = true } = {}) {
  const normalized = dedupeImportDiagnostics(issues);
  const errors = normalized.filter((item) => item.severity === "error");
  const warnings = normalized.filter((item) => item.severity !== "error");
  return {
    version: 1,
    passed: errors.length === 0,
    threshold: "no-fatal-graph-errors",
    errors,
    warnings,
    issues: normalized,
    relationshipResolution: relationshipResolution ? (cloneRelationshipResolution ? structuredClone(relationshipResolution) : relationshipResolution) : null,
    stats: { errors: errors.length, warnings: warnings.length }
  };
}

function validationIssue(severity, category, code, message, extra = {}) {
  return normalizeImportDiagnostic({ severity, category, code, message, ...extra, suggestion: extra.suggestion });
}

function validatorCategory(code, fatal) {
  if (code === "missing-project-file") return IMPORT_DIAGNOSTIC_CATEGORIES.MISSING_FILE;
  if (["invalid-input-type", "broken-input", "invalid-flow", "invalid-slot"].includes(code)) return IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_CONNECTION;
  if (["cycle", "multiple-parents", "duplicate-root", "duplicate-slot-child", "missing-root", "broken-reference"].includes(code)) return IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE;
  return fatal ? IMPORT_DIAGNOSTIC_CATEGORIES.IMPORT_VALIDATION : IMPORT_DIAGNOSTIC_CATEGORIES.SEMANTIC_VALIDATION;
}

function categoryForProjectShapeError(error) {
  const message = String(error?.message ?? "").toLowerCase();
  if (message.includes("duplicate") && message.includes("id")) return IMPORT_DIAGNOSTIC_CATEGORIES.DUPLICATE_ID;
  if (message.includes("source mapping") || message.includes("source range")) return IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_SOURCE_MAPPING;
  if (message.includes("relation") || message.includes("relationship")) return IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_RELATIONSHIP;
  if (message.includes("reference") || message.includes("connection")) return IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_CONNECTION;
  return IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE;
}

function createSourceValidationIndex(source) {
  if (typeof source !== "string") return null;
  const lineLengths = [];
  let lineLength = 0;
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (character === "\n") {
      if (index > 0 && source[index - 1] === "\r") lineLength = Math.max(0, lineLength - 1);
      lineLengths.push(lineLength);
      lineLength = 0;
    } else lineLength += 1;
  }
  lineLengths.push(lineLength);
  return { lineLengths };
}

function sourceRangeWithinText(mapping, sourceIndex) {
  const lines = sourceIndex?.lineLengths ?? [];
  if (mapping.startLine > lines.length || mapping.endLine > lines.length) return false;
  const startLength = (lines[mapping.startLine - 1] ?? 0) + 1;
  const endLength = (lines[mapping.endLine - 1] ?? 0) + 1;
  return mapping.startColumn <= startLength && mapping.endColumn <= endLength;
}

function relationshipStats(relationships) {
  const byType = {};
  const byStatus = {};
  for (const relationship of relationships ?? []) {
    const type = relationship?.type ?? "UNKNOWN";
    byType[type] = (byType[type] ?? 0) + 1;
    const status = relationship?.metadata?.status ?? (relationship?.resolved ? RELATIONSHIP_RESOLUTION_STATUS.RESOLVED : RELATIONSHIP_RESOLUTION_STATUS.UNRESOLVED);
    byStatus[status] = (byStatus[status] ?? 0) + 1;
  }
  return { total: relationships?.length ?? 0, byType, byStatus };
}

function safeErrorMessage(error, fallback) {
  const message = String(error?.message ?? "").trim();
  return message && !/\n\s*at\s/.test(message) ? message : fallback;
}

function nonEmptyString(value) {
  return typeof value === "string" && Boolean(value.trim());
}
