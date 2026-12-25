import { importCssFilesFromSession } from "./css-importer.js";
import { importHtmlFilesFromSession } from "./html-importer.js";
import { assertSourceImportSession, createSourceImportSession } from "./import-session.js";
import { importJavaScriptFilesFromSession } from "./javascript-importer.js";
import { diagnosticForFileFailure } from "./import-diagnostics.js";
import {
  buildUnifiedImportReport,
  createDeferredPythonFileResult,
  createFailedFileResult,
  createImportedFileResult,
  importMetadataRecord
} from "./import-report.js";
import { resolveProjectRelationships } from "./project-relationship-resolver.js";
import {
  createImportPerformanceMetrics,
  finalizeImportPerformanceMetrics,
  importPerformanceNow,
  recordImportPhase,
  sampleImportMemory,
  yieldSourceImportControl
} from "./import-performance.js";
import { validateStagedSourceImport } from "./import-validator.js";

export const SOURCE_IMPORT_STAGE_VERSION = 1;
const IMPORTABLE_LANGUAGES = new Set(["html", "css", "javascript"]);
const LANGUAGE_ORDER = ["css", "javascript", "html"];

/**
 * Public end-to-end preparation entry point used by the application UI.
 * It keeps ingestion/language detection and staged parsing in one pipeline
 * without committing anything to the live ProjectStore. The returned stage is
 * therefore safe to preview before finalizeStagedSourceImport is called.
 */
export async function prepareSourceImportPipeline({
  files,
  project,
  registry,
  sessionOptions = {},
  htmlParser = null,
  batchSize = 8,
  timeSliceMs = 12,
  largeFileYieldBytes = 256 * 1024,
  yieldControl = defaultYieldControl,
  onProgress = null,
  previousRelationshipResolution = null
} = {}) {
  if (!project?.id) throw new Error("A NEXORA project is required for Source Import preparation.");
  const performanceMetrics = createImportPerformanceMetrics();
  const session = await createSourceImportSession(files, {
    ...sessionOptions,
    targetProjectId: sessionOptions.targetProjectId ?? project.id,
    performanceMetrics,
    onProgress
  });
  if (!session.ready) {
    return { session, stage: null, report: null, canCommit: false };
  }

  const stage = await stageSourceImport({
    session,
    project,
    registry,
    htmlParser,
    batchSize,
    timeSliceMs,
    largeFileYieldBytes,
    yieldControl,
    onProgress,
    previousRelationshipResolution
  });
  // Once staging completes, return the compact staged session so the original
  // non-Python source strings and parser temporaries can be released before
  // the user reviews the preview. Python stays retained because parsing it is
  // intentionally deferred.
  return {
    session: stage.session,
    stage,
    report: stage.report,
    canCommit: stage.canCommit
  };
}

/**
 * Builds a complete Source Import result without mutating the caller's project.
 * Source text is parsed exactly once per file. Every language importer receives
 * a one-file session so a malformed file can be isolated without discarding
 * other valid files. Cross-file resolution and validation run only after all
 * successful files have been staged.
 */
export async function stageSourceImport({
  session,
  project,
  registry,
  htmlParser = null,
  batchSize = 8,
  timeSliceMs = 12,
  largeFileYieldBytes = 256 * 1024,
  yieldControl = defaultYieldControl,
  onProgress = null,
  previousRelationshipResolution = null
} = {}) {
  assertSourceImportSession(session);
  if (!project?.files || !registry?.getBlock) throw new Error("A NEXORA project and block registry are required for Source Import staging.");
  if (session.targetProjectId && session.targetProjectId !== project.id) throw new Error("This Source Import session belongs to a different project.");

  const performanceMetrics = createImportPerformanceMetrics(session.performance);
  const baseProjectFingerprint = sourceImportProjectFingerprint(project);
  const stagedProject = structuredClone(project);
  const resultsByPath = new Map();
  const importerEvidence = [];
  const importableFiles = session.files.filter((file) => IMPORTABLE_LANGUAGES.has(file.language));
  const batchLimit = Math.max(1, Number(batchSize) || 1);
  const timeBudget = Math.max(1, Number(timeSliceMs) || 12);
  const largeFileThreshold = Math.max(1, Number(largeFileYieldBytes) || 256 * 1024);
  let processed = 0;
  let lastYieldAt = importPerformanceNow();

  for (const sourceFile of session.files.filter((file) => file.language === "python")) {
    resultsByPath.set(sourceFile.path, createDeferredPythonFileResult(sourceFile));
  }

  for (const language of LANGUAGE_ORDER) {
    for (const sourceFile of session.files.filter((file) => file.language === language)) {
      if (sourceFile.size >= largeFileThreshold || importPerformanceNow() - lastYieldAt >= timeBudget) {
        await yieldSourceImportControl(performanceMetrics, yieldControl);
        lastYieldAt = importPerformanceNow();
      }
      const fileSession = sessionForFile(session, sourceFile);
      try {
        const result = importOneFile({
          sourceFile,
          session: fileSession,
          project: stagedProject,
          registry,
          htmlParser,
          performanceMetrics
        });
        importerEvidence.push({
          path: sourceFile.path,
          language,
          warnings: result.warnings ?? [],
          relationships: result.relationships ?? []
        });
        resultsByPath.set(sourceFile.path, createImportedFileResult({ sourceFile, importResult: result }));
      } catch (error) {
        const diagnostic = diagnosticForFileFailure(error, sourceFile);
        resultsByPath.set(sourceFile.path, createFailedFileResult(sourceFile, diagnostic));
      }
      processed += 1;
      onProgress?.({ phase: "converting", completed: processed, total: importableFiles.length, path: sourceFile.path, language });
      sampleImportMemory(performanceMetrics);
      if (processed % batchLimit === 0 || importPerformanceNow() - lastYieldAt >= timeBudget || sourceFile.size >= largeFileThreshold) {
        await yieldSourceImportControl(performanceMetrics, yieldControl);
        lastYieldAt = importPerformanceNow();
      }
    }
  }

  const successfulPaths = new Set([...resultsByPath.values()]
    .filter((result) => IMPORTABLE_LANGUAGES.has(result.language) && result.status !== "Failed")
    .map((result) => result.path));
  const successfulImportCount = successfulPaths.size;
  let relationshipResolution = emptyRelationshipResolution(stagedProject.id);
  let relationshipError = null;

  if (successfulImportCount > 0) {
    onProgress?.({ phase: "relationships", completed: 0, total: 1 });
    const relationshipStartedAt = importPerformanceNow();
    try {
      const changedFileIds = stagedProject.files.filter((file) => successfulPaths.has(file.path)).map((file) => file.id);
      const resolved = resolveProjectRelationships(stagedProject, {
        previousResolution: previousRelationshipResolution,
        changedFileIds: previousRelationshipResolution ? changedFileIds : null
      });
      relationshipResolution = restrictRelationshipResolution(resolved, stagedProject, successfulPaths);
    } catch (error) {
      relationshipError = error;
    } finally {
      recordImportPhase(performanceMetrics, "relationshipResolutionMs", relationshipStartedAt);
      onProgress?.({ phase: "relationships", completed: 1, total: 1 });
    }
    // Relationship analysis and full validation are the two remaining
    // project-wide phases. Give the browser a scheduling boundary between
    // them when the relationship pass used the current time slice so a large
    // import cannot turn both phases into one long main-thread task.
    if (importPerformanceNow() - lastYieldAt >= timeBudget) {
      await yieldSourceImportControl(performanceMetrics, yieldControl);
      lastYieldAt = importPerformanceNow();
    }
  }

  onProgress?.({ phase: "validation", completed: 0, total: 1 });
  const validationStartedAt = importPerformanceNow();
  const validation = validateStagedSourceImport({
    project: stagedProject,
    registry,
    relationshipResolution,
    session
  });
  recordImportPhase(performanceMetrics, "validationMs", validationStartedAt);
  onProgress?.({ phase: "validation", completed: 1, total: 1 });
  relationshipResolution = validation.relationshipResolution ?? relationshipResolution;
  if (relationshipError) {
    validation.passed = false;
    const diagnostic = diagnosticForFileFailure(relationshipError, { path: "Cross-file relationships", language: "source" });
    diagnostic.category = "INVALID_RELATIONSHIP";
    diagnostic.code = "relationship-resolution-failed";
    diagnostic.message = "Cross-file relationship analysis could not be validated safely.";
    validation.errors.push(diagnostic);
    validation.issues.push(diagnostic);
    validation.stats.errors = validation.errors.length;
  }

  const fileResults = session.files.map((file) => resultsByPath.get(file.path) ?? createFailedFileResult(file, {
    category: "MALFORMED_SOURCE",
    code: "import-not-processed",
    severity: "error",
    message: "This file could not be processed by Source Import."
  }));
  const reportStartedAt = importPerformanceNow();
  const performanceSnapshotBeforeReport = finalizeImportPerformanceMetrics(performanceMetrics);
  let report = buildUnifiedImportReport({
    session,
    fileResults,
    project: stagedProject,
    relationshipResolution,
    validation,
    performance: performanceSnapshotBeforeReport,
    committed: false
  });
  recordImportPhase(performanceMetrics, "reportGenerationMs", reportStartedAt);
  report = { ...report, performance: finalizeImportPerformanceMetrics(performanceMetrics) };
  const canCommit = successfulImportCount > 0 && validation.passed;

  // The staged result is transient and treated as immutable. Share the already
  // validated report/graph objects instead of cloning thousands of diagnostics
  // and relationships several times before the user commits or cancels.
  const stagedSession = {
    ...compactSessionForStage(session),
    performance: report.performance,
    relationships: importerEvidence.flatMap(({ relationships }) => relationships),
    relationshipResolution,
    resolvedRelationships: relationshipResolution.relationships ?? [],
    validation,
    fileResults: report.files,
    report,
    stage: {
      version: SOURCE_IMPORT_STAGE_VERSION,
      status: canCommit ? "ready-to-commit" : "blocked",
      canCommit,
      successfulFiles: successfulImportCount,
      failedFiles: report.filesFailed,
      validationPassed: validation.passed
    }
  };

  sampleImportMemory(performanceMetrics);
  return {
    version: SOURCE_IMPORT_STAGE_VERSION,
    baseProjectFingerprint,
    project: stagedProject,
    session: stagedSession,
    fileResults: report.files,
    relationshipResolution,
    validation,
    report,
    performance: performanceMetrics,
    canCommit
  };
}

/**
 * Produces the exact project/session payload that may be atomically written to
 * ProjectStore. It never touches the live store and refuses blocked stages.
 */
export function finalizeStagedSourceImport(stage, { committedAt = new Date().toISOString(), maxImportHistory = 20, currentProject = null } = {}) {
  if (!stage || stage.version !== SOURCE_IMPORT_STAGE_VERSION) throw new Error("A valid staged Source Import is required.");
  if (!stage.canCommit || stage.validation?.passed === false) throw new Error("The staged Source Import did not pass validation and cannot be committed.");
  if (currentProject && stage.baseProjectFingerprint && sourceImportProjectFingerprint(currentProject) !== stage.baseProjectFingerprint) {
    throw new Error("The project changed after this import preview was created. Re-select the source files to stage against the latest project before committing.");
  }

  const performanceMetrics = createImportPerformanceMetrics(stage.performance ?? stage.report?.performance);
  const commitStartedAt = importPerformanceNow();
  // Files/workspace are already isolated in the validated stage. Only metadata
  // changes during finalize, so a shallow project copy avoids duplicating the
  // entire block graph before the ProjectStore's single atomic commit clone.
  const project = { ...stage.project, metadata: structuredClone(stage.project.metadata ?? {}) };
  let report = { ...stage.report, committed: true, committedAt };
  const deferredSources = (stage.session?.files ?? [])
    .filter((file) => file.language === "python" && typeof file.source === "string")
    .map((file) => ({ path: file.path, language: file.language, source: file.source }));

  project.metadata ??= {};
  const history = Array.isArray(project.metadata.sourceImports) ? project.metadata.sourceImports.map((item) => structuredClone(item)) : [];
  const record = importMetadataRecord(report);
  if (deferredSources.length) record.deferredSources = deferredSources;
  history.push(record);
  project.metadata.sourceImports = history.slice(-Math.max(1, Number(maxImportHistory) || 20));

  recordImportPhase(performanceMetrics, "commitMs", commitStartedAt);
  report = { ...report, performance: finalizeImportPerformanceMetrics(performanceMetrics) };
  const finalRecord = importMetadataRecord(report);
  if (deferredSources.length) finalRecord.deferredSources = deferredSources;
  project.metadata.sourceImports[project.metadata.sourceImports.length - 1] = finalRecord;

  const session = {
    ...stage.session,
    performance: report.performance,
    report,
    fileResults: report.files,
    relationshipResolution: stage.relationshipResolution,
    resolvedRelationships: stage.relationshipResolution?.relationships ?? [],
    validation: stage.validation,
    stage: { ...stage.session.stage, status: "committed", committedAt }
  };
  return { project, session, report };
}

export function sourceImportProjectFingerprint(project) {
  const json = JSON.stringify(project ?? null);
  let hash = 0x811c9dc5;
  for (let index = 0; index < json.length; index += 1) {
    hash ^= json.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `source-import-base:${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

function importOneFile({ sourceFile, session, project, registry, htmlParser, performanceMetrics }) {
  const shared = { session, project, registry, mutateProject: true, performanceMetrics, retainNodeDiagnostics: false };
  if (sourceFile.language === "css") return importCssFilesFromSession(shared);
  if (sourceFile.language === "javascript") return importJavaScriptFilesFromSession(shared);
  if (sourceFile.language === "html") return importHtmlFilesFromSession({ ...shared, parser: htmlParser });
  throw new Error(`Source Import does not parse '${sourceFile.language}' files in this stage.`);
}

function sessionForFile(session, sourceFile) {
  return {
    version: session.version,
    id: session.id,
    targetProjectId: session.targetProjectId,
    createdAt: session.createdAt,
    files: [sourceFile],
    detectedLanguages: [sourceFile.language],
    projectRoot: sourceFile.path.includes("/") ? sourceFile.path.split("/").slice(0, -1).join("/") : "",
    relationships: [],
    warnings: [],
    errors: [],
    stats: {
      selectedFiles: 1,
      acceptedFiles: 1,
      rejectedFiles: 0,
      totalBytes: sourceFile.size
    },
    ready: true
  };
}

function compactSessionForStage(session) {
  return {
    version: session.version,
    id: session.id,
    targetProjectId: session.targetProjectId,
    createdAt: session.createdAt,
    files: (session.files ?? []).map((file) => ({
      id: file.id,
      name: file.name,
      path: file.path,
      relativePath: file.relativePath,
      extension: file.extension,
      language: file.language,
      size: file.size,
      ...(file.language === "python" ? { source: file.source } : {})
    })),
    detectedLanguages: [...(session.detectedLanguages ?? [])],
    projectRoot: session.projectRoot ?? "",
    relationships: [],
    warnings: (session.warnings ?? []).map((item) => structuredClone(item)),
    errors: (session.errors ?? []).map((item) => structuredClone(item)),
    stats: structuredClone(session.stats ?? {}),
    ready: Boolean(session.ready),
    performance: session.performance ? finalizeImportPerformanceMetrics(session.performance) : null
  };
}

function restrictRelationshipResolution(resolution, project, successfulPaths) {
  const projectFileIds = new Set((project?.files ?? []).filter((file) => successfulPaths.has(file.path)).map((file) => file.id));
  const relationships = (resolution?.relationships ?? []).filter((relationship) => {
    const sourceFileId = relationship?.metadata?.sourceFileId
      ?? relationship?.source?.fileId
      ?? (relationship?.source?.kind === "file" ? relationship.source.id : null);
    return projectFileIds.has(sourceFileId);
  }).map((relationship) => structuredClone(relationship));
  const relationshipIds = new Set(relationships.map((relationship) => relationship.id));
  const warnings = (resolution?.warnings ?? []).filter((warning) => {
    if (warning.relationshipId) return relationshipIds.has(warning.relationshipId);
    return !warning.fileId || projectFileIds.has(warning.fileId);
  }).map((warning) => structuredClone(warning));
  return {
    ...structuredClone(resolution),
    relationships,
    warnings,
    stats: relationshipStats(relationships),
    resolvedFileIds: [...projectFileIds]
  };
}

function emptyRelationshipResolution(projectId) {
  return {
    version: 1,
    projectId,
    relationships: [],
    warnings: [],
    stats: { total: 0, byType: {}, byStatus: {} },
    incremental: false,
    resolvedFileIds: [],
    reusedRelationships: 0,
    fileFingerprints: {},
    fileIndexFingerprint: ""
  };
}

function relationshipStats(relationships) {
  const byType = {};
  const byStatus = {};
  for (const relationship of relationships ?? []) {
    const type = relationship.type ?? "UNKNOWN";
    const status = relationship.metadata?.status ?? (relationship.resolved ? "resolved" : "unresolved");
    byType[type] = (byType[type] ?? 0) + 1;
    byStatus[status] = (byStatus[status] ?? 0) + 1;
  }
  return { total: relationships?.length ?? 0, byType, byStatus };
}

async function defaultYieldControl() {
  if (typeof requestAnimationFrame === "function") {
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    return;
  }
  await Promise.resolve();
}
