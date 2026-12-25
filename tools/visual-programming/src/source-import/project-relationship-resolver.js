import { deriveBlockRelationships, listReachable } from "../core/connection-engine.js";
import {
  RELATIONSHIP_CONFIDENCE,
  RELATIONSHIP_ENDPOINT_KINDS,
  RELATIONSHIP_RESOLUTION_STATUS,
  RELATIONSHIP_TYPES,
  createTypedRelationship
} from "../core/relationships.js";
import { normalizeProjectPath, resolveJavaScriptModuleReference, resolveProjectReference } from "../core/project-paths.js";
import { splitCssSelectorList } from "./css-parser.js";
import { stableImportId } from "./stable-id.js";

const HTML_RESOURCE_DEFINITIONS = Object.freeze({
  "html.stylesheet-link": { inputKey: "href", language: "css", subtype: "STYLESHEET" },
  "html.script-link": { inputKey: "src", language: "javascript", subtype: "SCRIPT" }
});

const DYNAMIC_PSEUDO_CLASSES = new Set([
  "active", "any-link", "checked", "disabled", "enabled", "focus", "focus-visible", "focus-within",
  "hover", "indeterminate", "link", "optional", "placeholder-shown", "read-only", "read-write", "required",
  "target", "user-invalid", "valid", "invalid", "visited"
]);
const STATIC_PSEUDO_CLASSES = new Set([
  "root", "first-child", "last-child", "only-child", "first-of-type", "last-of-type", "only-of-type",
  "nth-child", "nth-last-child", "nth-of-type", "nth-last-of-type", "not", "is", "where"
]);

/**
 * Resolves non-structural source relationships against the complete canonical
 * project. No blockState connection is created here: output is a derived graph
 * view for Knowledge Graph/source tooling only.
 */
export function resolveProjectRelationships(project, { previousResolution = null, changedFileIds = null } = {}) {
  if (!project?.files || !Array.isArray(project.files)) throw new Error("A NEXORA project is required for relationship resolution.");
  const fileFingerprints = Object.fromEntries(project.files.map((file) => [file.id, relationshipFileFingerprint(file)]));
  const fileIndexFingerprint = relationshipFileIndexFingerprint(project);
  const incremental = incrementalSourceFileIds(project, previousResolution, changedFileIds, fileFingerprints, fileIndexFingerprint);

  if (incremental && incremental.sourceFileIds.size === 0) {
    return {
      ...structuredClone(previousResolution),
      projectId: project.id,
      incremental: true,
      resolvedFileIds: [],
      reusedRelationships: previousResolution.relationships.length,
      fileFingerprints,
      fileIndexFingerprint
    };
  }

  const index = buildProjectResolutionIndex(project);
  const sourceFileIds = incremental
    ? expandImportAffectedSourceFileIds(incremental.sourceFileIds, index, previousResolution)
    : new Set(project.files.map((file) => file.id));
  const fresh = resolveForSourceFiles(project, index, sourceFileIds);
  let relationships = fresh.relationships;
  let reusedRelationships = 0;

  if (incremental) {
    const reusable = (previousResolution.relationships ?? []).filter((relationship) => !sourceFileIds.has(relationship.metadata?.sourceFileId));
    reusedRelationships = reusable.length;
    relationships = dedupeRelationships([...reusable.map((item) => structuredClone(item)), ...relationships]);
  }

  relationships.sort(relationshipOrder);
  const warnings = warningsForRelationships(relationships, fresh.warnings);
  return {
    version: 1,
    projectId: project.id,
    relationships,
    warnings,
    stats: relationshipStats(relationships),
    incremental: Boolean(incremental),
    resolvedFileIds: [...sourceFileIds],
    reusedRelationships,
    fileFingerprints,
    fileIndexFingerprint
  };
}

/** Resolve and attach the derived result to a transient import session. */
export function resolveProjectImportSession({ session, project, previousResolution = null, changedFileIds = null } = {}) {
  if (!session || typeof session !== "object") throw new Error("A source import session is required.");
  const relationshipResolution = resolveProjectRelationships(project, { previousResolution, changedFileIds });
  return {
    ...structuredClone(session),
    relationshipResolution: structuredClone(relationshipResolution),
    resolvedRelationships: structuredClone(relationshipResolution.relationships),
    warnings: [...(session.warnings ?? []).map((warning) => structuredClone(warning)), ...relationshipResolution.warnings.map((warning) => structuredClone(warning))]
  };
}

export function relationshipFileIndexFingerprint(project) {
  const value = (project?.files ?? [])
    .map((file) => `${file.id}:${normalizeProjectPath(file.path)}:${file.language}`)
    .sort()
    .join("\u001f");
  return `ri-${fnv1a(value)}`;
}

export function relationshipFileFingerprint(file) {
  const blocks = Object.values(file?.blockState?.nodes ?? {})
    .map((block) => ({
      id: block.id,
      definitionId: block.definitionId,
      inputs: block.inputs,
      children: block.children,
      nextId: block.nextId,
      disabled: Boolean(block.disabled),
      sourceMetadata: block.sourceMetadata ?? null
    }))
    .sort((left, right) => left.id.localeCompare(right.id));
  return `rf-${fnv1a(JSON.stringify({ path: normalizeProjectPath(file?.path), language: file?.language, roots: file?.blockState?.roots ?? [], blocks }))}`;
}

function incrementalSourceFileIds(project, previous, changedFileIds, fingerprints, fileIndexFingerprint) {
  if (!previous?.relationships || previous.fileIndexFingerprint !== fileIndexFingerprint) return null;
  const explicit = Array.isArray(changedFileIds) ? changedFileIds.filter((id) => fingerprints[id]) : null;
  const changed = explicit ?? project.files
    .filter((file) => previous.fileFingerprints?.[file.id] !== fingerprints[file.id])
    .map((file) => file.id);
  if (!changed.length) return { sourceFileIds: new Set() };

  const affected = new Set(changed);
  const changedLanguages = new Set(project.files.filter((file) => affected.has(file.id)).map((file) => file.language));
  // HTML structure is the target of CSS selectors and JavaScript DOM/event
  // references, so changing HTML requires re-resolving those source files.
  if (changedLanguages.has("html")) {
    for (const file of project.files) if (file.language === "css" || file.language === "javascript") affected.add(file.id);
  }
  return { sourceFileIds: affected };
}

function expandImportAffectedSourceFileIds(initialIds, index, previousResolution) {
  const affected = new Set(initialIds);
  const adjacency = new Map();
  const addEdge = (sourceId, targetId) => {
    if (!sourceId || !targetId) return;
    if (!adjacency.has(sourceId)) adjacency.set(sourceId, new Set());
    adjacency.get(sourceId).add(targetId);
  };

  for (const item of index.imports ?? []) {
    if (item.targetFile) addEdge(item.sourceFile.id, item.targetFile.id);
  }
  for (const relationship of previousResolution?.relationships ?? []) {
    if (relationship.type !== RELATIONSHIP_TYPES.IMPORT) continue;
    if (relationship.source?.kind !== RELATIONSHIP_ENDPOINT_KINDS.FILE || relationship.target?.kind !== RELATIONSHIP_ENDPOINT_KINDS.FILE) continue;
    addEdge(relationship.source.id, relationship.target.id);
  }

  const queue = [...affected];
  while (queue.length) {
    const sourceId = queue.shift();
    for (const targetId of adjacency.get(sourceId) ?? []) {
      if (affected.has(targetId)) continue;
      affected.add(targetId);
      queue.push(targetId);
    }
  }
  return affected;
}

function buildProjectResolutionIndex(project) {
  const filesById = new Map(project.files.map((file) => [file.id, file]));
  const filesByPath = new Map(project.files.map((file) => [normalizeProjectPath(file.path), file]));
  const htmlIndexes = new Map(project.files.filter((file) => file.language === "html").map((file) => [file.id, buildHtmlElementIndex(file)]));
  const resources = collectResourceEvidence(project, filesByPath);
  const imports = collectImportEvidence(project, filesByPath);
  const cssHtmlContexts = buildLanguageHtmlContexts(project, "css", resources, imports);
  const javascriptHtmlContexts = buildLanguageHtmlContexts(project, "javascript", resources, imports);
  const javascriptBindings = new Map(project.files.filter((file) => file.language === "javascript").map((file) => [file.id, buildJavaScriptBindings(file)]));
  return { filesById, filesByPath, htmlIndexes, resources, imports, cssHtmlContexts, javascriptHtmlContexts, javascriptBindings };
}

function resolveForSourceFiles(project, index, sourceFileIds) {
  const relationships = [];
  const warnings = [];
  for (const evidence of index.resources) {
    if (sourceFileIds.has(evidence.sourceFile.id)) relationships.push(resourceRelationship(evidence));
  }
  for (const evidence of index.imports) {
    if (sourceFileIds.has(evidence.sourceFile.id)) relationships.push(importRelationship(evidence));
  }
  for (const file of project.files) {
    if (!sourceFileIds.has(file.id)) continue;
    if (file.language === "css") relationships.push(...resolveCssSelectors(file, index, warnings));
    if (file.language === "javascript") relationships.push(...resolveJavaScriptReferences(file, index, warnings));
  }
  return { relationships: dedupeRelationships(relationships), warnings };
}

function collectResourceEvidence(project, filesByPath) {
  const output = [];
  for (const file of project.files.filter((candidate) => candidate.language === "html")) {
    const reachable = listReachable(file.blockState);
    for (const blockId of reachable) {
      const block = file.blockState.nodes[blockId];
      const config = HTML_RESOURCE_DEFINITIONS[block?.definitionId];
      if (!config || block.disabled) continue;
      const reference = String(block.inputs?.[config.inputKey]?.value ?? "").trim();
      if (!reference) continue;
      const pathResolution = resolveProjectReference(file.path, reference);
      const target = pathResolution.kind === "internal" ? filesByPath.get(pathResolution.path) : null;
      const targetMatches = target?.language === config.language;
      output.push({
        sourceFile: file,
        sourceBlock: block,
        reference,
        expectedLanguage: config.language,
        subtype: config.subtype,
        pathResolution,
        targetFile: targetMatches ? target : null,
        status: targetMatches
          ? RELATIONSHIP_RESOLUTION_STATUS.RESOLVED
          : pathResolution.kind === "external"
            ? RELATIONSHIP_RESOLUTION_STATUS.EXTERNAL
            : RELATIONSHIP_RESOLUTION_STATUS.UNRESOLVED
      });
    }
  }
  return output;
}

function collectImportEvidence(project, filesByPath) {
  const output = [];
  for (const file of project.files) {
    if (file.language !== "css" && file.language !== "javascript") continue;
    for (const block of Object.values(file.blockState?.nodes ?? {})) {
      for (const evidence of block.sourceMetadata?.relationships ?? []) {
        if (evidence?.type !== RELATIONSHIP_TYPES.IMPORT) continue;
        const reference = String(evidence.metadata?.reference ?? "").trim();
        if (!reference) continue;
        const dynamic = Boolean(evidence.metadata?.dynamic);
        const staticReference = !dynamic || evidence.metadata?.staticReference === true;
        const pathResolution = staticReference
          ? file.language === "javascript"
            ? resolveJavaScriptModuleReference(file.path, reference)
            : resolveProjectReference(file.path, reference)
          : { kind: "dynamic", path: "" };
        let targetFile = null;
        if (staticReference) {
          const candidate = pathResolution.kind === "internal" ? filesByPath.get(pathResolution.path) : null;
          if (candidate?.language === file.language) targetFile = candidate;
        }
        let status = RELATIONSHIP_RESOLUTION_STATUS.UNRESOLVED;
        if (!staticReference) status = RELATIONSHIP_RESOLUTION_STATUS.DYNAMIC;
        else if (targetFile) status = dynamic ? RELATIONSHIP_RESOLUTION_STATUS.DYNAMIC : RELATIONSHIP_RESOLUTION_STATUS.RESOLVED;
        else if (pathResolution.kind === "external") status = RELATIONSHIP_RESOLUTION_STATUS.EXTERNAL;
        output.push({ sourceFile: file, sourceBlock: block, evidence, reference, pathResolution, targetFile, dynamic, status });
      }
    }
  }
  return output;
}

function resourceRelationship(evidence) {
  const target = evidence.targetFile
    ? fileEndpoint(evidence.targetFile)
    : evidence.pathResolution.kind === "external"
      ? { kind: RELATIONSHIP_ENDPOINT_KINDS.EXTERNAL, id: evidence.pathResolution.path }
      : null;
  return createTypedRelationship({
    id: stableImportId("project_resource", evidence.sourceFile.path, evidence.sourceBlock.id, evidence.subtype, evidence.reference),
    type: RELATIONSHIP_TYPES.RESOURCE,
    subtype: evidence.subtype,
    source: fileEndpoint(evidence.sourceFile),
    target,
    resolved: Boolean(evidence.targetFile) || evidence.status === RELATIONSHIP_RESOLUTION_STATUS.EXTERNAL,
    key: evidence.sourceBlock.id,
    metadata: relationshipMetadata(evidence.sourceFile, {
      status: evidence.status,
      confidence: RELATIONSHIP_CONFIDENCE.HIGH,
      reference: evidence.reference,
      targetPath: evidence.targetFile?.path ?? evidence.pathResolution.path,
      sourceBlockId: evidence.sourceBlock.id,
      language: evidence.expectedLanguage
    })
  });
}

function importRelationship(evidence) {
  const target = evidence.targetFile
    ? fileEndpoint(evidence.targetFile)
    : evidence.pathResolution.kind === "external"
      ? { kind: RELATIONSHIP_ENDPOINT_KINDS.EXTERNAL, id: evidence.reference }
      : null;
  return createTypedRelationship({
    id: stableImportId("project_import", evidence.sourceFile.path, evidence.sourceBlock.id, evidence.evidence.subtype, evidence.reference),
    type: RELATIONSHIP_TYPES.IMPORT,
    subtype: evidence.evidence.subtype,
    source: fileEndpoint(evidence.sourceFile),
    target,
    resolved: Boolean(evidence.targetFile),
    key: evidence.sourceBlock.id,
    metadata: relationshipMetadata(evidence.sourceFile, {
      status: evidence.status,
      confidence: evidence.dynamic ? RELATIONSHIP_CONFIDENCE.MEDIUM : RELATIONSHIP_CONFIDENCE.HIGH,
      reference: evidence.reference,
      targetPath: evidence.targetFile?.path ?? evidence.pathResolution.path,
      sourceBlockId: evidence.sourceBlock.id,
      sourceNodeId: evidence.evidence.sourceNodeId ?? null,
      dynamic: evidence.dynamic
    })
  });
}

function buildLanguageHtmlContexts(project, language, resources, imports) {
  const contexts = new Map(project.files.filter((file) => file.language === language).map((file) => [file.id, new Set()]));
  for (const resource of resources) {
    if (resource.expectedLanguage !== language || !resource.targetFile) continue;
    contexts.get(resource.targetFile.id)?.add(resource.sourceFile.id);
  }
  const adjacency = new Map();
  for (const item of imports) {
    if (item.sourceFile.language !== language || !item.targetFile) continue;
    if (!adjacency.has(item.sourceFile.id)) adjacency.set(item.sourceFile.id, new Set());
    adjacency.get(item.sourceFile.id).add(item.targetFile.id);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const [sourceId, targets] of adjacency) {
      const sourceContexts = contexts.get(sourceId) ?? new Set();
      for (const targetId of targets) {
        const targetContexts = contexts.get(targetId);
        if (!targetContexts) continue;
        for (const htmlId of sourceContexts) {
          if (targetContexts.has(htmlId)) continue;
          targetContexts.add(htmlId);
          changed = true;
        }
      }
    }
  }
  return contexts;
}

function resolveCssSelectors(file, index, warnings) {
  const output = [];
  const htmlContextIds = index.cssHtmlContexts.get(file.id) ?? new Set();
  for (const block of Object.values(file.blockState?.nodes ?? {})) {
    if (block.disabled || block.definitionId !== "css.rule") continue;
    const selectorText = String(block.inputs?.selector?.value ?? block.sourceMetadata?.css?.selector ?? "").trim();
    if (!selectorText) continue;
    const groups = splitCssSelectorList(selectorText);
    for (const group of groups.length ? groups : [selectorText]) {
      const parsed = parseStaticSelector(group);
      if (!parsed.supported) {
        output.push(unresolvedBlockRelationship(file, block, RELATIONSHIP_TYPES.SELECTOR, "CSS_SELECTOR", "selector", {
          status: parsed.dynamic ? RELATIONSHIP_RESOLUTION_STATUS.DYNAMIC : RELATIONSHIP_RESOLUTION_STATUS.UNRESOLVED,
          confidence: RELATIONSHIP_CONFIDENCE.LOW,
          selector: group,
          reason: parsed.reason ?? "unsupported-selector"
        }));
        warnings.push({ code: "css-selector-unresolved", fileId: file.id, blockId: block.id, message: `CSS selector “${group}” could not be resolved statically.` });
        continue;
      }
      if (!htmlContextIds.size) {
        output.push(unresolvedBlockRelationship(file, block, RELATIONSHIP_TYPES.SELECTOR, "CSS_SELECTOR", "selector", {
          status: RELATIONSHIP_RESOLUTION_STATUS.UNRESOLVED,
          confidence: RELATIONSHIP_CONFIDENCE.LOW,
          selector: group,
          reason: "no-html-resource-context"
        }));
        continue;
      }

      const matches = [];
      for (const htmlFileId of htmlContextIds) {
        const htmlIndex = index.htmlIndexes.get(htmlFileId);
        if (!htmlIndex) continue;
        for (const element of htmlIndex.targetElements) if (matchesSelector(element, parsed, htmlIndex)) matches.push(element);
      }
      if (!matches.length) {
        output.push(unresolvedBlockRelationship(file, block, RELATIONSHIP_TYPES.SELECTOR, "CSS_SELECTOR", "selector", {
          status: parsed.dynamic ? RELATIONSHIP_RESOLUTION_STATUS.DYNAMIC : RELATIONSHIP_RESOLUTION_STATUS.UNRESOLVED,
          confidence: parsed.dynamic ? RELATIONSHIP_CONFIDENCE.LOW : RELATIONSHIP_CONFIDENCE.HIGH,
          selector: group,
          reason: "no-static-match"
        }));
        continue;
      }

      const duplicateIdMatch = selectorHasId(parsed) && hasDuplicateTargetIds(matches);
      for (const target of matches) {
        const status = duplicateIdMatch
          ? RELATIONSHIP_RESOLUTION_STATUS.AMBIGUOUS
          : parsed.dynamic
            ? RELATIONSHIP_RESOLUTION_STATUS.DYNAMIC
            : RELATIONSHIP_RESOLUTION_STATUS.RESOLVED;
        const confidence = duplicateIdMatch || parsed.dynamic || parsed.pseudoElement
          ? RELATIONSHIP_CONFIDENCE.MEDIUM
          : RELATIONSHIP_CONFIDENCE.HIGH;
        output.push(createTypedRelationship({
          id: stableImportId("project_css_selector", file.path, block.id, group, target.filePath, target.blockId),
          type: RELATIONSHIP_TYPES.SELECTOR,
          subtype: "CSS_SELECTOR",
          source: blockEndpoint(file, block),
          target: { kind: RELATIONSHIP_ENDPOINT_KINDS.BLOCK, id: target.blockId, fileId: target.fileId },
          resolved: true,
          key: "selector",
          metadata: relationshipMetadata(file, {
            status,
            confidence,
            selector: group,
            sourceBlockId: block.id,
            targetFileId: target.fileId,
            targetPath: target.filePath,
            targetTagName: target.tagName,
            targetVirtualElement: target.virtual ? target.tagName : null,
            pseudoElement: parsed.pseudoElement ?? null,
            dynamic: parsed.dynamic
          })
        }));
      }
    }
  }
  return output;
}

function resolveJavaScriptReferences(file, index, warnings) {
  const output = [];
  const htmlContextIds = index.javascriptHtmlContexts.get(file.id) ?? new Set();
  const bindings = index.javascriptBindings.get(file.id) ?? new Map();
  for (const block of Object.values(file.blockState?.nodes ?? {})) {
    if (block.disabled) continue;
    for (const evidence of block.sourceMetadata?.relationships ?? []) {
      if (evidence?.type === RELATIONSHIP_TYPES.IMPORT) continue;
      if (evidence?.type === RELATIONSHIP_TYPES.EVENT) {
        output.push(...resolveJavaScriptEvent(file, block, evidence, htmlContextIds, index, bindings, warnings));
        continue;
      }
      if (evidence?.type !== RELATIONSHIP_TYPES.SELECTOR && evidence?.type !== RELATIONSHIP_TYPES.REFERENCE) continue;
      output.push(...resolveJavaScriptReference(file, block, evidence, htmlContextIds, index, warnings));
    }
  }
  return output;
}

function resolveJavaScriptReference(file, block, evidence, htmlContextIds, index, warnings) {
  const descriptor = referenceDescriptor(evidence);
  if (descriptor.dynamic) {
    return [unresolvedBlockRelationship(file, block, RELATIONSHIP_TYPES.REFERENCE, evidence.subtype || "DOM_DYNAMIC_REFERENCE", evidence.key, {
      status: RELATIONSHIP_RESOLUTION_STATUS.DYNAMIC,
      confidence: RELATIONSHIP_CONFIDENCE.LOW,
      api: descriptor.api,
      expression: descriptor.expression,
      reason: "dynamic-selector"
    })];
  }
  if (!htmlContextIds.size) {
    return [unresolvedBlockRelationship(file, block, RELATIONSHIP_TYPES.REFERENCE, evidence.subtype || "DOM_REFERENCE", evidence.key, {
      status: RELATIONSHIP_RESOLUTION_STATUS.UNRESOLVED,
      confidence: RELATIONSHIP_CONFIDENCE.LOW,
      ...descriptor,
      reason: "no-html-resource-context"
    })];
  }

  const matches = findReferenceMatches(descriptor, htmlContextIds, index);
  if (!matches.length) {
    return [unresolvedBlockRelationship(file, block, RELATIONSHIP_TYPES.REFERENCE, evidence.subtype || "DOM_REFERENCE", evidence.key, {
      status: RELATIONSHIP_RESOLUTION_STATUS.UNRESOLVED,
      confidence: RELATIONSHIP_CONFIDENCE.HIGH,
      ...descriptor,
      reason: "no-static-match"
    })];
  }

  if (!descriptor.multiple && matches.length !== 1) {
    warnings.push({ code: "javascript-reference-ambiguous", fileId: file.id, blockId: block.id, message: `JavaScript DOM reference in “${file.path}” has ${matches.length} possible HTML targets.` });
    return [unresolvedBlockRelationship(file, block, RELATIONSHIP_TYPES.REFERENCE, evidence.subtype || "DOM_REFERENCE", evidence.key, {
      status: RELATIONSHIP_RESOLUTION_STATUS.AMBIGUOUS,
      confidence: RELATIONSHIP_CONFIDENCE.LOW,
      ...descriptor,
      candidateBlockIds: matches.map((target) => target.blockId),
      candidateFileIds: [...new Set(matches.map((target) => target.fileId))]
    })];
  }

  return matches.map((target) => createTypedRelationship({
    id: stableImportId("project_js_reference", file.path, block.id, evidence.id, target.filePath, target.blockId),
    type: RELATIONSHIP_TYPES.REFERENCE,
    subtype: evidence.subtype || "DOM_REFERENCE",
    source: blockEndpoint(file, block),
    target: { kind: RELATIONSHIP_ENDPOINT_KINDS.BLOCK, id: target.blockId, fileId: target.fileId },
    resolved: true,
    key: evidence.key,
    metadata: relationshipMetadata(file, {
      status: RELATIONSHIP_RESOLUTION_STATUS.RESOLVED,
      confidence: RELATIONSHIP_CONFIDENCE.HIGH,
      ...descriptor,
      sourceBlockId: block.id,
      targetFileId: target.fileId,
      targetPath: target.filePath,
      targetTagName: target.tagName,
      targetVirtualElement: target.virtual ? target.tagName : null
    })
  }));
}

function resolveJavaScriptEvent(file, block, evidence, htmlContextIds, index, bindings, warnings) {
  const eventName = evidence.metadata?.event ?? null;
  const directSelector = evidence.metadata?.selector ?? null;
  const targetExpression = String(evidence.metadata?.targetExpression ?? "").trim();
  let descriptor = directSelector ? { selector: directSelector, api: "event-target", multiple: false, dynamic: false } : null;

  if (!descriptor && isIdentifierText(targetExpression)) {
    const binding = bindings.get(targetExpression);
    if (binding?.dynamic) {
      return [unresolvedBlockRelationship(file, block, RELATIONSHIP_TYPES.EVENT, "DOM_EVENT_LISTENER", evidence.key, {
        status: RELATIONSHIP_RESOLUTION_STATUS.DYNAMIC,
        confidence: RELATIONSHIP_CONFIDENCE.LOW,
        event: eventName,
        targetExpression,
        reason: "dynamic-binding"
      })];
    }
    if (binding?.evidence) descriptor = referenceDescriptor(binding.evidence);
  }

  if (!descriptor && (targetExpression === "document" || targetExpression === "window")) {
    if (htmlContextIds.size === 1) {
      const htmlFileId = [...htmlContextIds][0];
      const htmlFile = index.filesById.get(htmlFileId);
      return [createTypedRelationship({
        id: stableImportId("project_js_event_document", file.path, block.id, eventName, htmlFileId),
        type: RELATIONSHIP_TYPES.EVENT,
        subtype: "DOM_EVENT_LISTENER",
        source: blockEndpoint(file, block),
        target: fileEndpoint(htmlFile),
        resolved: true,
        key: evidence.key,
        metadata: relationshipMetadata(file, {
          status: RELATIONSHIP_RESOLUTION_STATUS.RESOLVED,
          confidence: RELATIONSHIP_CONFIDENCE.HIGH,
          event: eventName,
          targetExpression,
          targetFileId: htmlFileId
        })
      })];
    }
  }

  if (!descriptor) {
    return [unresolvedBlockRelationship(file, block, RELATIONSHIP_TYPES.EVENT, "DOM_EVENT_LISTENER", evidence.key, {
      status: RELATIONSHIP_RESOLUTION_STATUS.DYNAMIC,
      confidence: RELATIONSHIP_CONFIDENCE.LOW,
      event: eventName,
      targetExpression,
      reason: "unresolved-event-target"
    })];
  }
  if (!htmlContextIds.size) {
    return [unresolvedBlockRelationship(file, block, RELATIONSHIP_TYPES.EVENT, "DOM_EVENT_LISTENER", evidence.key, {
      status: RELATIONSHIP_RESOLUTION_STATUS.UNRESOLVED,
      confidence: RELATIONSHIP_CONFIDENCE.LOW,
      event: eventName,
      targetExpression,
      ...descriptor,
      reason: "no-html-resource-context"
    })];
  }

  const matches = findReferenceMatches(descriptor, htmlContextIds, index);
  if (matches.length !== 1) {
    if (matches.length > 1) warnings.push({ code: "javascript-event-ambiguous", fileId: file.id, blockId: block.id, message: `Event “${eventName ?? "event"}” has ${matches.length} possible HTML targets.` });
    return [unresolvedBlockRelationship(file, block, RELATIONSHIP_TYPES.EVENT, "DOM_EVENT_LISTENER", evidence.key, {
      status: matches.length ? RELATIONSHIP_RESOLUTION_STATUS.AMBIGUOUS : RELATIONSHIP_RESOLUTION_STATUS.UNRESOLVED,
      confidence: matches.length ? RELATIONSHIP_CONFIDENCE.LOW : RELATIONSHIP_CONFIDENCE.HIGH,
      event: eventName,
      targetExpression,
      ...descriptor,
      candidateBlockIds: matches.map((target) => target.blockId)
    })];
  }
  const target = matches[0];
  return [createTypedRelationship({
    id: stableImportId("project_js_event", file.path, block.id, evidence.id, target.filePath, target.blockId),
    type: RELATIONSHIP_TYPES.EVENT,
    subtype: "DOM_EVENT_LISTENER",
    source: blockEndpoint(file, block),
    target: { kind: RELATIONSHIP_ENDPOINT_KINDS.BLOCK, id: target.blockId, fileId: target.fileId },
    resolved: true,
    key: evidence.key,
    metadata: relationshipMetadata(file, {
      status: RELATIONSHIP_RESOLUTION_STATUS.RESOLVED,
      confidence: RELATIONSHIP_CONFIDENCE.HIGH,
      event: eventName,
      targetExpression,
      ...descriptor,
      sourceBlockId: block.id,
      targetFileId: target.fileId,
      targetPath: target.filePath,
      targetTagName: target.tagName,
      targetVirtualElement: target.virtual ? target.tagName : null
    })
  })];
}

function referenceDescriptor(evidence) {
  if (evidence.subtype === "DOM_DYNAMIC_REFERENCE" || evidence.metadata?.dynamic) {
    return { api: evidence.metadata?.api ?? null, expression: evidence.metadata?.expression ?? null, multiple: Boolean(evidence.metadata?.multiple), dynamic: true };
  }
  if (evidence.subtype === "DOM_ID_REFERENCE") {
    return { api: evidence.metadata?.api ?? "getElementById", id: evidence.metadata?.id ?? "", multiple: false, dynamic: false };
  }
  return {
    api: evidence.metadata?.api ?? "querySelector",
    selector: evidence.metadata?.selector ?? "",
    multiple: Boolean(evidence.metadata?.multiple),
    dynamic: false
  };
}

function findReferenceMatches(descriptor, htmlContextIds, index) {
  const matches = [];
  if (descriptor.id) {
    for (const htmlFileId of htmlContextIds) {
      const htmlIndex = index.htmlIndexes.get(htmlFileId);
      if (!htmlIndex) continue;
      for (const element of htmlIndex.targetElements) if (element.attributes.get("id") === descriptor.id) matches.push(element);
    }
    return matches;
  }
  if (!descriptor.selector) return matches;
  const groups = splitCssSelectorList(descriptor.selector);
  const parsedGroups = (groups.length ? groups : [descriptor.selector]).map(parseStaticSelector);
  if (parsedGroups.some((parsed) => !parsed.supported || parsed.dynamic)) return [];
  const seen = new Set();
  for (const htmlFileId of htmlContextIds) {
    const htmlIndex = index.htmlIndexes.get(htmlFileId);
    if (!htmlIndex) continue;
    for (const element of htmlIndex.targetElements) {
      if (!parsedGroups.some((parsed) => matchesSelector(element, parsed, htmlIndex))) continue;
      const key = `${element.fileId}:${element.blockId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      matches.push(element);
    }
  }
  return matches;
}

function buildJavaScriptBindings(file) {
  const assignedNames = new Set(Object.values(file.blockState?.nodes ?? {})
    .filter((block) => block.definitionId === "js.assign")
    .map((block) => String(block.inputs?.name?.value ?? "").trim())
    .filter(Boolean));
  const bindings = new Map();
  for (const block of Object.values(file.blockState?.nodes ?? {})) {
    if (block.definitionId !== "js.variable" && block.definitionId !== "js.constant") continue;
    const name = String(block.inputs?.name?.value ?? "").trim();
    if (!name) continue;
    const candidates = [];
    for (const evidence of block.sourceMetadata?.relationships ?? []) if (isDomReferenceEvidence(evidence)) candidates.push(evidence);
    const valueBlockId = block.inputs?.value?.blockId;
    const valueBlock = valueBlockId ? file.blockState.nodes[valueBlockId] : null;
    for (const evidence of valueBlock?.sourceMetadata?.relationships ?? []) if (isDomReferenceEvidence(evidence)) candidates.push(evidence);
    const unique = dedupeEvidence(candidates);
    if (unique.length === 1) bindings.set(name, { evidence: unique[0], dynamic: assignedNames.has(name) });
    else if (unique.length > 1) bindings.set(name, { evidence: null, dynamic: true });
  }
  return bindings;
}

function isDomReferenceEvidence(evidence) {
  return evidence?.type === RELATIONSHIP_TYPES.SELECTOR || (evidence?.type === RELATIONSHIP_TYPES.REFERENCE && String(evidence.subtype ?? "").startsWith("DOM_"));
}

function dedupeEvidence(items) {
  const map = new Map();
  for (const item of items) map.set(item.id ?? JSON.stringify(item), item);
  return [...map.values()];
}

function buildHtmlElementIndex(file) {
  const blockRelationships = deriveBlockRelationships(file.blockState);
  const elements = new Map();
  const documentBlock = Object.values(file.blockState?.nodes ?? {}).find((block) => block.definitionId === "html.document") ?? null;
  const documentMetadata = documentBlock?.sourceMetadata?.html ?? {};
  const virtualHtmlId = `virtual:${file.id}:html`;
  const virtualHeadId = `virtual:${file.id}:head`;
  const virtualBodyId = `virtual:${file.id}:body`;
  elements.set(virtualHtmlId, createHtmlElementRecord({
    id: virtualHtmlId, blockId: documentBlock?.id ?? null, file, tagName: "html", attributes: attributeMap(documentMetadata.documentAttributes ?? []), parentId: null, virtual: true
  }));
  elements.set(virtualHeadId, createHtmlElementRecord({
    id: virtualHeadId, blockId: documentBlock?.id ?? null, file, tagName: "head", attributes: attributeMap(documentMetadata.headAttributes ?? []), parentId: virtualHtmlId, virtual: true
  }));
  elements.set(virtualBodyId, createHtmlElementRecord({
    id: virtualBodyId, blockId: documentBlock?.id ?? null, file, tagName: "body", attributes: attributeMap(documentMetadata.bodyAttributes ?? []), parentId: virtualHtmlId, virtual: true
  }));

  const order = blockDocumentOrder(file.blockState);
  for (const block of Object.values(file.blockState?.nodes ?? {})) {
    if (block.id === documentBlock?.id) continue;
    const tagName = htmlTagNameForBlock(block);
    if (!tagName) continue;
    const relation = blockRelationships.get(block.id);
    let parentId = relation?.parentId ?? null;
    if (parentId === documentBlock?.id) {
      parentId = relation?.connectionKey === "head" ? virtualHeadId : virtualBodyId;
    } else if (parentId && !htmlTagNameForBlock(file.blockState.nodes[parentId])) {
      parentId = virtualBodyId;
    }
    elements.set(block.id, createHtmlElementRecord({
      id: block.id,
      blockId: block.id,
      file,
      tagName,
      attributes: htmlAttributesForBlock(block),
      parentId,
      order: order.get(block.id) ?? Number.MAX_SAFE_INTEGER,
      virtual: false
    }));
  }

  for (const element of elements.values()) element.children = [];
  for (const element of elements.values()) {
    if (!element.parentId || !elements.has(element.parentId)) continue;
    elements.get(element.parentId).children.push(element.id);
  }
  for (const element of elements.values()) element.children.sort((left, right) => (elements.get(left)?.order ?? 0) - (elements.get(right)?.order ?? 0));
  for (const element of elements.values()) {
    const siblings = element.parentId && elements.get(element.parentId)?.children || [];
    element.siblingIndex = siblings.indexOf(element.id);
    element.previousSiblingId = element.siblingIndex > 0 ? siblings[element.siblingIndex - 1] : null;
  }
  return {
    file,
    elements,
    targetElements: [...elements.values()].filter((element) => element.blockId),
    duplicateIds: duplicateHtmlIds(elements)
  };
}

function createHtmlElementRecord({ id, blockId, file, tagName, attributes, parentId, order = -100, virtual = false }) {
  return { id, blockId, fileId: file.id, filePath: file.path, tagName: String(tagName).toLowerCase(), attributes, parentId, order, virtual, children: [], siblingIndex: -1, previousSiblingId: null };
}

function blockDocumentOrder(blockState) {
  const order = new Map();
  let cursor = 0;
  const seen = new Set();
  const visitFlow = (rootId) => {
    let currentId = rootId;
    const local = new Set();
    while (currentId && !local.has(currentId) && !seen.has(currentId)) {
      local.add(currentId);
      seen.add(currentId);
      order.set(currentId, cursor++);
      const block = blockState.nodes[currentId];
      if (!block) break;
      for (const input of Object.values(block.inputs ?? {})) if (input?.blockId) visitFlow(input.blockId);
      for (const roots of Object.values(block.children ?? {})) for (const childId of roots) visitFlow(childId);
      currentId = block.nextId;
    }
  };
  for (const rootId of blockState.roots ?? []) visitFlow(rootId);
  for (const id of Object.keys(blockState.nodes ?? {})) if (!seen.has(id)) { order.set(id, cursor++); }
  return order;
}

function htmlTagNameForBlock(block) {
  const metadataTag = block?.sourceMetadata?.html?.tagName;
  if (metadataTag) return String(metadataTag).toLowerCase();
  const id = block?.definitionId;
  if (!id || ["html.text", "html.value.text", "html.comment", "html.document"].includes(id)) return null;
  const fixed = {
    "html.div": "div", "html.section": "section", "html.article": "article", "html.nav": "nav", "html.header": "header",
    "html.footer": "footer", "html.main": "main", "html.aside": "aside", "html.paragraph": "p", "html.link": "a",
    "html.image": "img", "html.button": "button", "html.input": "input", "html.label": "label", "html.form": "form",
    "html.list-item": "li", "html.stylesheet-link": "link", "html.script-link": "script", "html.meta": "meta"
  }[id];
  if (fixed) return fixed;
  if (id === "html.heading") return `h${String(block.inputs?.level?.value ?? "1")}`;
  if (id === "html.list") return block.inputs?.ordered?.value ? "ol" : "ul";
  if (id === "html.element") return String(block.inputs?.tag?.value ?? "div").toLowerCase();
  return null;
}

function htmlAttributesForBlock(block) {
  const imported = block.sourceMetadata?.html?.attributes;
  if (Array.isArray(imported)) return attributeMap(imported);
  const attrs = new Map();
  const set = (name, value) => { if (value !== undefined && value !== null && value !== "") attrs.set(name, String(value)); };
  set("id", block.inputs?.id?.value);
  set("class", block.inputs?.className?.value);
  set("href", block.inputs?.href?.value);
  set("src", block.inputs?.src?.value);
  set("name", block.inputs?.name?.value);
  set("type", block.inputs?.type?.value);
  set("action", block.inputs?.action?.value);
  return attrs;
}

function attributeMap(attributes) {
  const map = new Map();
  for (const attribute of attributes ?? []) {
    if (!attribute || typeof attribute.name !== "string") continue;
    map.set(attribute.name.toLowerCase(), String(attribute.value ?? ""));
  }
  return map;
}

function duplicateHtmlIds(elements) {
  const byId = new Map();
  for (const element of elements.values()) {
    const id = element.attributes.get("id");
    if (!id) continue;
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(element.id);
  }
  return new Map([...byId].filter(([, ids]) => ids.length > 1));
}

function parseStaticSelector(selector) {
  try {
    const parser = new SelectorParser(selector);
    return parser.parse();
  } catch (error) {
    return { supported: false, dynamic: false, reason: error.message || "invalid-selector", compounds: [], combinators: [] };
  }
}

class SelectorParser {
  constructor(source) {
    this.source = String(source ?? "").trim();
    this.index = 0;
    this.dynamic = false;
    this.pseudoElement = null;
  }

  parse() {
    if (!this.source) return { supported: false, dynamic: false, reason: "empty-selector", compounds: [], combinators: [] };
    const compounds = [];
    const combinators = [];
    let pendingDescendant = false;
    while (this.index < this.source.length) {
      const hadWhitespace = this.skipWhitespace();
      if (hadWhitespace && compounds.length) pendingDescendant = true;
      if (this.index >= this.source.length) break;
      const char = this.source[this.index];
      if (char === ">" || char === "+" || char === "~") {
        if (!compounds.length) throw new Error("selector-starts-with-combinator");
        combinators.push(char);
        this.index += 1;
        pendingDescendant = false;
        this.skipWhitespace();
        continue;
      }
      if (compounds.length) {
        if (combinators.length >= compounds.length) {
          // explicit combinator already recorded
        } else if (pendingDescendant) combinators.push(" ");
        else throw new Error("missing-selector-combinator");
      }
      compounds.push(this.parseCompound());
      pendingDescendant = false;
    }
    if (!compounds.length || combinators.length !== compounds.length - 1) throw new Error("malformed-selector");
    return { supported: true, dynamic: this.dynamic, pseudoElement: this.pseudoElement, compounds, combinators };
  }

  parseCompound() {
    const simple = [];
    let consumed = false;
    if (this.source[this.index] === "*") {
      simple.push({ kind: "universal" }); this.index += 1; consumed = true;
    } else if (isIdentifierStart(this.source[this.index])) {
      simple.push({ kind: "type", value: this.readIdentifier().toLowerCase() }); consumed = true;
    }
    while (this.index < this.source.length) {
      const char = this.source[this.index];
      if (isWhitespace(char) || char === ">" || char === "+" || char === "~") break;
      if (char === "#") { this.index += 1; simple.push({ kind: "id", value: this.readIdentifier() }); consumed = true; continue; }
      if (char === ".") { this.index += 1; simple.push({ kind: "class", value: this.readIdentifier() }); consumed = true; continue; }
      if (char === "[") { simple.push(this.readAttributeSelector()); consumed = true; continue; }
      if (char === ":") { simple.push(this.readPseudo()); consumed = true; continue; }
      throw new Error(`unsupported-selector-token-${char}`);
    }
    if (!consumed) throw new Error("empty-selector-compound");
    return simple;
  }

  readAttributeSelector() {
    this.index += 1;
    this.skipWhitespace();
    const name = this.readIdentifier().toLowerCase();
    this.skipWhitespace();
    if (this.source[this.index] === "]") { this.index += 1; return { kind: "attribute", name, operator: null, value: null, insensitive: false }; }
    let operator = "";
    const first = this.source[this.index];
    const second = this.source[this.index + 1];
    if (["~", "|", "^", "$", "*"].includes(first) && second === "=") { operator = `${first}=`; this.index += 2; }
    else if (first === "=") { operator = "="; this.index += 1; }
    else throw new Error("unsupported-attribute-operator");
    this.skipWhitespace();
    const value = this.readAttributeValue();
    this.skipWhitespace();
    let insensitive = false;
    const flag = this.source[this.index]?.toLowerCase();
    if (flag === "i" || flag === "s") { insensitive = flag === "i"; this.index += 1; this.skipWhitespace(); }
    if (this.source[this.index] !== "]") throw new Error("unclosed-attribute-selector");
    this.index += 1;
    return { kind: "attribute", name, operator, value, insensitive };
  }

  readPseudo() {
    this.index += 1;
    const pseudoElement = this.source[this.index] === ":";
    if (pseudoElement) this.index += 1;
    const name = this.readIdentifier().toLowerCase();
    let argument = null;
    if (this.source[this.index] === "(") argument = this.readBalancedParentheses();
    if (pseudoElement) {
      this.pseudoElement = name;
      return { kind: "pseudo-element", name, argument };
    }
    if (DYNAMIC_PSEUDO_CLASSES.has(name)) {
      this.dynamic = true;
      return { kind: "dynamic-pseudo", name, argument };
    }
    if (!STATIC_PSEUDO_CLASSES.has(name)) throw new Error(`unsupported-pseudo-${name}`);
    return { kind: "pseudo", name, argument };
  }

  readBalancedParentheses() {
    const start = ++this.index;
    let depth = 1;
    let quote = null;
    let escaped = false;
    while (this.index < this.source.length) {
      const char = this.source[this.index];
      if (escaped) { escaped = false; this.index += 1; continue; }
      if (char === "\\") { escaped = true; this.index += 1; continue; }
      if (quote) { if (char === quote) quote = null; this.index += 1; continue; }
      if (char === '"' || char === "'") { quote = char; this.index += 1; continue; }
      if (char === "(") depth += 1;
      if (char === ")") { depth -= 1; if (depth === 0) { const value = this.source.slice(start, this.index); this.index += 1; return value.trim(); } }
      this.index += 1;
    }
    throw new Error("unclosed-pseudo-function");
  }

  readAttributeValue() {
    const quote = this.source[this.index];
    if (quote === '"' || quote === "'") {
      this.index += 1;
      let output = "";
      let escaped = false;
      while (this.index < this.source.length) {
        const char = this.source[this.index++];
        if (escaped) { output += char; escaped = false; continue; }
        if (char === "\\") { escaped = true; continue; }
        if (char === quote) return output;
        output += char;
      }
      throw new Error("unclosed-attribute-string");
    }
    let output = "";
    while (this.index < this.source.length && !isWhitespace(this.source[this.index]) && this.source[this.index] !== "]") output += this.source[this.index++];
    if (!output) throw new Error("empty-attribute-value");
    return output;
  }

  readIdentifier() {
    let output = "";
    while (this.index < this.source.length) {
      const char = this.source[this.index];
      if (char === "\\" && this.index + 1 < this.source.length) { output += this.source[this.index + 1]; this.index += 2; continue; }
      if (!isIdentifierChar(char)) break;
      output += char;
      this.index += 1;
    }
    if (!output) throw new Error("missing-selector-identifier");
    return output;
  }

  skipWhitespace() {
    const start = this.index;
    while (isWhitespace(this.source[this.index])) this.index += 1;
    return this.index > start;
  }
}

function matchesSelector(element, parsed, index) {
  return matchSelectorAt(element, parsed.compounds.length - 1, parsed, index);
}

function matchSelectorAt(element, compoundIndex, parsed, index) {
  if (!element || !matchCompound(element, parsed.compounds[compoundIndex], index)) return false;
  if (compoundIndex === 0) return true;
  const combinator = parsed.combinators[compoundIndex - 1];
  if (combinator === ">") return matchSelectorAt(index.elements.get(element.parentId), compoundIndex - 1, parsed, index);
  if (combinator === "+") return matchSelectorAt(index.elements.get(element.previousSiblingId), compoundIndex - 1, parsed, index);
  if (combinator === "~") {
    let sibling = index.elements.get(element.previousSiblingId);
    while (sibling) {
      if (matchSelectorAt(sibling, compoundIndex - 1, parsed, index)) return true;
      sibling = index.elements.get(sibling.previousSiblingId);
    }
    return false;
  }
  let parent = index.elements.get(element.parentId);
  while (parent) {
    if (matchSelectorAt(parent, compoundIndex - 1, parsed, index)) return true;
    parent = index.elements.get(parent.parentId);
  }
  return false;
}

function matchCompound(element, simpleSelectors, index) {
  for (const simple of simpleSelectors) {
    if (simple.kind === "universal") continue;
    if (simple.kind === "type" && element.tagName !== simple.value) return false;
    if (simple.kind === "id" && element.attributes.get("id") !== simple.value) return false;
    if (simple.kind === "class" && !attributeTokens(element.attributes.get("class")).includes(simple.value)) return false;
    if (simple.kind === "attribute" && !matchesAttribute(element, simple)) return false;
    if (simple.kind === "dynamic-pseudo" || simple.kind === "pseudo-element") continue;
    if (simple.kind === "pseudo" && !matchesPseudo(element, simple, index)) return false;
  }
  return true;
}

function matchesAttribute(element, selector) {
  if (!element.attributes.has(selector.name)) return false;
  if (!selector.operator) return true;
  let actual = element.attributes.get(selector.name) ?? "";
  let expected = selector.value ?? "";
  if (selector.insensitive) { actual = actual.toLowerCase(); expected = expected.toLowerCase(); }
  if (selector.operator === "=") return actual === expected;
  if (selector.operator === "~=") return attributeTokens(actual).includes(expected);
  if (selector.operator === "|=") return actual === expected || actual.startsWith(`${expected}-`);
  if (selector.operator === "^=") return actual.startsWith(expected);
  if (selector.operator === "$=") return actual.endsWith(expected);
  if (selector.operator === "*=") return actual.includes(expected);
  return false;
}

function matchesPseudo(element, pseudo, index) {
  const siblings = element.parentId ? index.elements.get(element.parentId)?.children ?? [] : [];
  const siblingsOfType = siblings.filter((id) => index.elements.get(id)?.tagName === element.tagName);
  const position = siblings.indexOf(element.id) + 1;
  const reversePosition = siblings.length - siblings.indexOf(element.id);
  const typePosition = siblingsOfType.indexOf(element.id) + 1;
  const reverseTypePosition = siblingsOfType.length - siblingsOfType.indexOf(element.id);
  if (pseudo.name === "root") return !element.parentId;
  if (pseudo.name === "first-child") return position === 1;
  if (pseudo.name === "last-child") return reversePosition === 1;
  if (pseudo.name === "only-child") return siblings.length === 1;
  if (pseudo.name === "first-of-type") return typePosition === 1;
  if (pseudo.name === "last-of-type") return reverseTypePosition === 1;
  if (pseudo.name === "only-of-type") return siblingsOfType.length === 1;
  if (pseudo.name === "nth-child") return nthMatches(position, pseudo.argument);
  if (pseudo.name === "nth-last-child") return nthMatches(reversePosition, pseudo.argument);
  if (pseudo.name === "nth-of-type") return nthMatches(typePosition, pseudo.argument);
  if (pseudo.name === "nth-last-of-type") return nthMatches(reverseTypePosition, pseudo.argument);
  if (["not", "is", "where"].includes(pseudo.name)) {
    const groups = splitCssSelectorList(pseudo.argument ?? "");
    const results = (groups.length ? groups : [pseudo.argument]).filter(Boolean).map(parseStaticSelector);
    if (!results.length || results.some((parsed) => !parsed.supported || parsed.dynamic)) return false;
    const matched = results.some((parsed) => matchesSelector(element, parsed, index));
    return pseudo.name === "not" ? !matched : matched;
  }
  return false;
}

function nthMatches(position, expression) {
  const value = String(expression ?? "").trim().toLowerCase().replaceAll(" ", "");
  if (!value) return false;
  if (value === "odd") return position % 2 === 1;
  if (value === "even") return position % 2 === 0;
  if (/^[+-]?\d+$/.test(value)) return position === Number(value);
  const nIndex = value.indexOf("n");
  if (nIndex < 0) return false;
  const aText = value.slice(0, nIndex);
  const bText = value.slice(nIndex + 1);
  const a = aText === "" || aText === "+" ? 1 : aText === "-" ? -1 : Number(aText);
  const b = bText ? Number(bText) : 0;
  if (!Number.isFinite(a) || !Number.isFinite(b) || a === 0) return position === b;
  const delta = position - b;
  return delta / a >= 0 && Number.isInteger(delta / a);
}

function selectorHasId(parsed) {
  return parsed.compounds.some((compound) => compound.some((simple) => simple.kind === "id"));
}

function hasDuplicateTargetIds(matches) {
  const seen = new Set();
  for (const match of matches) {
    const id = match.attributes.get("id");
    if (!id) continue;
    if (seen.has(`${match.fileId}:${id}`)) return true;
    seen.add(`${match.fileId}:${id}`);
  }
  return false;
}

function unresolvedBlockRelationship(file, block, type, subtype, key, metadata) {
  return createTypedRelationship({
    id: stableImportId("project_unresolved", file.path, block.id, type, subtype, key ?? "", metadata.selector ?? metadata.id ?? metadata.expression ?? metadata.event ?? ""),
    type,
    subtype,
    source: blockEndpoint(file, block),
    target: null,
    resolved: false,
    key,
    metadata: relationshipMetadata(file, { ...metadata, sourceBlockId: block.id })
  });
}

function relationshipMetadata(file, metadata) {
  return { sourceFileId: file.id, sourcePath: file.path, ...metadata };
}

function fileEndpoint(file) {
  return { kind: RELATIONSHIP_ENDPOINT_KINDS.FILE, id: file.id };
}

function blockEndpoint(file, block) {
  return { kind: RELATIONSHIP_ENDPOINT_KINDS.BLOCK, id: block.id, fileId: file.id };
}

function warningsForRelationships(relationships, extraWarnings = []) {
  const warnings = [...extraWarnings.map((warning) => structuredClone(warning))];
  const seen = new Set(warnings.map((warning) => `${warning.code}:${warning.fileId ?? ""}:${warning.blockId ?? ""}:${warning.message}`));
  for (const relationship of relationships) {
    const status = relationship.metadata?.status;
    if (![RELATIONSHIP_RESOLUTION_STATUS.UNRESOLVED, RELATIONSHIP_RESOLUTION_STATUS.AMBIGUOUS, RELATIONSHIP_RESOLUTION_STATUS.DYNAMIC].includes(status)) continue;
    const reference = relationship.metadata?.reference ?? relationship.metadata?.selector ?? relationship.metadata?.id ?? relationship.metadata?.expression ?? relationship.metadata?.event ?? relationship.subtype;
    const warning = {
      code: `relationship-${status}`,
      fileId: relationship.metadata?.sourceFileId ?? relationship.source?.fileId ?? (relationship.source?.kind === RELATIONSHIP_ENDPOINT_KINDS.FILE ? relationship.source.id : null),
      blockId: relationship.metadata?.sourceBlockId ?? null,
      relationshipId: relationship.id,
      message: `${relationship.type} relationship “${String(reference ?? relationship.subtype)}” is ${status}.`
    };
    const key = `${warning.code}:${warning.fileId ?? ""}:${warning.blockId ?? ""}:${warning.message}`;
    if (!seen.has(key)) { seen.add(key); warnings.push(warning); }
  }
  return warnings;
}

function relationshipStats(relationships) {
  const byType = {};
  const byStatus = {};
  for (const relationship of relationships) {
    byType[relationship.type] = (byType[relationship.type] ?? 0) + 1;
    const status = relationship.metadata?.status ?? (relationship.resolved ? RELATIONSHIP_RESOLUTION_STATUS.RESOLVED : RELATIONSHIP_RESOLUTION_STATUS.UNRESOLVED);
    byStatus[status] = (byStatus[status] ?? 0) + 1;
  }
  return { total: relationships.length, byType, byStatus };
}

function dedupeRelationships(relationships) {
  const map = new Map();
  for (const relationship of relationships) map.set(relationship.id, relationship);
  return [...map.values()];
}

function relationshipOrder(left, right) {
  return String(left.metadata?.sourcePath ?? "").localeCompare(String(right.metadata?.sourcePath ?? "")) || left.type.localeCompare(right.type) || left.id.localeCompare(right.id);
}

function attributeTokens(value) {
  return String(value ?? "").split(/\s+/).filter(Boolean);
}

function isIdentifierStart(char) {
  return Boolean(char) && (isAsciiLetter(char) || char === "_" || char === "-" || char === "\\");
}

function isIdentifierChar(char) {
  return Boolean(char) && (isAsciiLetter(char) || isAsciiDigit(char) || char === "_" || char === "-" || char === "\\");
}

function isAsciiLetter(char) {
  const code = char?.charCodeAt?.(0) ?? -1;
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code >= 128;
}

function isAsciiDigit(char) {
  const code = char?.charCodeAt?.(0) ?? -1;
  return code >= 48 && code <= 57;
}

function isWhitespace(char) {
  return char === " " || char === "\n" || char === "\r" || char === "\t" || char === "\f";
}

function isIdentifierText(value) {
  const text = String(value ?? "");
  if (!text || !isIdentifierStart(text[0])) return false;
  for (const char of text.slice(1)) if (!isIdentifierChar(char)) return false;
  return true;
}

function fnv1a(value) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}
