import { RELATIONSHIP_RESOLUTION_STATUS } from "../core/relationships.js";
import { summarizeSourceConversionNodes } from "../core/source-preservation.js";
import { IMPORT_DIAGNOSTIC_CATEGORIES, dedupeImportDiagnostics, isParserRecoveryDiagnostic, normalizeImportDiagnostic } from "./import-diagnostics.js";

export const IMPORT_FILE_STATUS = Object.freeze({
  IMPORTED: "Imported",
  IMPORTED_WITH_WARNINGS: "Imported with warnings",
  PARTIALLY_IMPORTED: "Partially imported",
  FAILED: "Failed"
});

export function createImportedFileResult({ sourceFile, importResult, extraWarnings = [] } = {}) {
  const intermediateFile = importResult?.representation?.files?.find((file) => file.path === sourceFile?.path) ?? importResult?.representation?.files?.[0] ?? null;
  const nodes = Object.values(intermediateFile?.nodes ?? {});
  const conversion = summarizeSourceConversionNodes(nodes);
  const graphFile = importResult?.graphResult?.files?.find((file) => file.targetFileId === projectFileForPath(importResult?.project, sourceFile?.path)?.id)
    ?? importResult?.graphResult?.files?.[0]
    ?? null;
  const blockIds = graphFile ? Object.values(graphFile.sourceNodeToBlockId ?? {}) : [];
  const warnings = dedupeImportDiagnostics([
    ...(importResult?.warnings ?? []),
    ...extraWarnings
  ].map((warning) => normalizeImportDiagnostic(warning, { filePath: sourceFile?.path, severity: "warning" })));

  if (conversion.partial > 0) {
    warnings.push(normalizeImportDiagnostic({
      category: IMPORT_DIAGNOSTIC_CATEGORIES.PARTIAL_CONVERSION,
      code: "partial-conversion",
      severity: "warning",
      filePath: sourceFile.path,
      message: `${conversion.partial} construct${conversion.partial === 1 ? " was" : "s were"} partially converted and retained original source for fidelity.`
    }));
  }

  const status = conversion.partial > 0 || conversion.unsupported > 0
    ? IMPORT_FILE_STATUS.PARTIALLY_IMPORTED
    : warnings.length
      ? IMPORT_FILE_STATUS.IMPORTED_WITH_WARNINGS
      : IMPORT_FILE_STATUS.IMPORTED;

  return {
    fileId: sourceFile?.id ?? null,
    filename: sourceFile?.name ?? sourceFile?.path ?? "Source file",
    path: sourceFile?.path ?? sourceFile?.name ?? "",
    language: sourceFile?.language ?? "unknown",
    status,
    blocksCreated: blockIds.length,
    supportedCount: conversion.supported,
    partialCount: conversion.partial,
    unsupportedCount: conversion.unsupported,
    recoveredSyntax: warnings.filter(isParserRecoveryDiagnostic).length,
    warnings: dedupeImportDiagnostics(warnings),
    errors: [],
    relationships: emptyRelationshipSummary(importResult?.representation?.relationships?.length ?? 0),
    sourcePreserved: conversion.partial + conversion.unsupported
  };
}

export function createFailedFileResult(sourceFile, diagnostic) {
  const error = normalizeImportDiagnostic(diagnostic, {
    severity: "error",
    category: IMPORT_DIAGNOSTIC_CATEGORIES.MALFORMED_SOURCE,
    filePath: sourceFile?.path ?? sourceFile?.name ?? null
  });
  return {
    fileId: sourceFile?.id ?? null,
    filename: sourceFile?.name ?? sourceFile?.path ?? "Source file",
    path: sourceFile?.path ?? sourceFile?.name ?? "",
    language: sourceFile?.language ?? "unknown",
    status: IMPORT_FILE_STATUS.FAILED,
    blocksCreated: 0,
    supportedCount: 0,
    partialCount: 0,
    unsupportedCount: 0,
    recoveredSyntax: 0,
    warnings: [],
    errors: [error],
    relationships: emptyRelationshipSummary(0),
    sourcePreserved: 0
  };
}

export function createDeferredPythonFileResult(sourceFile) {
  const warning = normalizeImportDiagnostic({
    category: IMPORT_DIAGNOSTIC_CATEGORIES.UNSUPPORTED_CONSTRUCT,
    code: "python-import-deferred",
    severity: "warning",
    filePath: sourceFile.path,
    message: "Python parsing is not enabled in Source Import yet, so this file will not create blocks.",
    suggestion: "Keep the source file and import it again when Python Source Import support is available."
  });
  return {
    fileId: sourceFile.id,
    filename: sourceFile.name,
    path: sourceFile.path,
    language: sourceFile.language,
    status: IMPORT_FILE_STATUS.PARTIALLY_IMPORTED,
    blocksCreated: 0,
    supportedCount: 0,
    partialCount: 0,
    unsupportedCount: 1,
    recoveredSyntax: 0,
    warnings: [warning],
    errors: [],
    relationships: emptyRelationshipSummary(0),
    sourcePreserved: 1,
    deferred: true
  };
}

export function attachRelationshipResults(fileResults, project, relationshipResolution) {
  const output = fileResults.map((item) => structuredClone(item));
  const projectFileIdsByPath = new Map((project?.files ?? []).map((file) => [file.path, file.id]));
  const byProjectFileId = new Map();
  for (const result of output) {
    const projectFileId = projectFileIdsByPath.get(result.path);
    if (projectFileId) byProjectFileId.set(projectFileId, result);
    result.relationships = emptyRelationshipSummary(0);
  }

  for (const relationship of relationshipResolution?.relationships ?? []) {
    const sourceFileId = relationship?.metadata?.sourceFileId
      ?? relationship?.source?.fileId
      ?? (relationship?.source?.kind === "file" ? relationship.source.id : null);
    const result = byProjectFileId.get(sourceFileId);
    if (!result) continue;
    const status = relationship?.metadata?.status ?? (relationship?.resolved ? RELATIONSHIP_RESOLUTION_STATUS.RESOLVED : RELATIONSHIP_RESOLUTION_STATUS.UNRESOLVED);
    incrementRelationshipSummary(result.relationships, status);
  }
  return output;
}

export function buildUnifiedImportReport({ session, fileResults, project, relationshipResolution = null, validation = null, performance = null, committed = false } = {}) {
  let files = attachRelationshipResults(fileResults ?? [], project, relationshipResolution);
  const sessionWarnings = (session?.warnings ?? []).map((warning) => normalizeImportDiagnostic(warning, { severity: "warning" }));
  const sessionErrors = (session?.errors ?? []).map((error) => normalizeImportDiagnostic(error, { severity: "error" }));
  files = attachDiagnosticsToFiles(files, project, [
    ...(relationshipResolution?.warnings ?? []).map((warning) => normalizeImportDiagnostic(warning, { severity: "warning" })),
    ...(validation?.warnings ?? []),
    ...(validation?.errors ?? [])
  ]);
  const warnings = dedupeImportDiagnostics([
    ...sessionWarnings,
    ...files.flatMap((file) => file.warnings ?? []),
    ...(relationshipResolution?.warnings ?? []).map((warning) => normalizeImportDiagnostic(warning, { severity: "warning" })),
    ...(validation?.warnings ?? [])
  ]);
  const errors = dedupeImportDiagnostics([
    ...sessionErrors,
    ...files.flatMap((file) => file.errors ?? []),
    ...(validation?.errors ?? [])
  ]);

  const relationshipSummary = summarizeRelationships(relationshipResolution?.relationships ?? []);
  const languages = {};
  for (const file of session?.files ?? []) languages[file.language] = (languages[file.language] ?? 0) + 1;
  const importedFiles = files.filter((file) => file.status !== IMPORT_FILE_STATUS.FAILED && !file.deferred).length;
  const failedFiles = files.filter((file) => file.status === IMPORT_FILE_STATUS.FAILED).length + Math.max(0, (session?.stats?.rejectedFiles ?? 0) - countSessionErrorsRepresentedByFiles(session, files));
  const deferredFiles = files.filter((file) => file.deferred).length;
  const totals = files.reduce((summary, file) => {
    summary.blocksCreated += file.blocksCreated ?? 0;
    summary.supported += file.supportedCount ?? 0;
    summary.partial += file.partialCount ?? 0;
    summary.unsupported += file.unsupportedCount ?? 0;
    summary.recoveredSyntax += file.recoveredSyntax ?? 0;
    summary.sourcePreserved += file.sourcePreserved ?? 0;
    return summary;
  }, { blocksCreated: 0, supported: 0, partial: 0, unsupported: 0, recoveredSyntax: 0, sourcePreserved: 0 });

  const hasCommittedContent = importedFiles > 0;
  const validationPassed = validation?.passed !== false;
  const status = !validationPassed || (!hasCommittedContent && failedFiles > 0)
    ? "Failed"
    : failedFiles > 0 || warnings.length > 0 || deferredFiles > 0
      ? "Imported with warnings"
      : "Imported";

  return {
    version: 1,
    sessionId: session?.id ?? null,
    targetProjectId: session?.targetProjectId ?? project?.id ?? null,
    createdAt: session?.createdAt ?? null,
    committedAt: committed ? new Date().toISOString() : null,
    committed: Boolean(committed),
    status,
    filesImported: importedFiles,
    filesFailed: failedFiles,
    filesDeferred: deferredFiles,
    languagesDetected: { ...languages },
    blocksCreated: totals.blocksCreated,
    supportedConstructs: totals.supported,
    partialConstructs: totals.partial,
    unsupportedConstructs: totals.unsupported,
    sourcePreserved: totals.sourcePreserved,
    recoveredSyntax: totals.recoveredSyntax,
    relationships: relationshipSummary,
    resolvedRelationships: relationshipSummary.resolved,
    unresolvedRelationships: relationshipSummary.unresolved + relationshipSummary.ambiguous + relationshipSummary.dynamic + relationshipSummary.invalid,
    warningCount: warnings.length,
    errorCount: errors.length,
    warnings,
    errors,
    files,
    validation: validation ? {
      passed: Boolean(validation.passed),
      threshold: validation.threshold,
      warningCount: validation.stats?.warnings ?? validation.warnings?.length ?? 0,
      errorCount: validation.stats?.errors ?? validation.errors?.length ?? 0
    } : null,
    performance: performance ? structuredClone(performance) : null
  };
}

export function importMetadataRecord(report) {
  if (!report || typeof report !== "object") throw new Error("An import report is required.");
  return {
    version: 1,
    sessionId: report.sessionId,
    createdAt: report.createdAt,
    committedAt: report.committedAt,
    status: report.status,
    filesImported: report.filesImported,
    filesFailed: report.filesFailed,
    filesDeferred: report.filesDeferred,
    languagesDetected: structuredClone(report.languagesDetected ?? {}),
    blocksCreated: report.blocksCreated,
    supportedConstructs: report.supportedConstructs,
    partialConstructs: report.partialConstructs,
    unsupportedConstructs: report.unsupportedConstructs,
    sourcePreserved: report.sourcePreserved,
    recoveredSyntax: report.recoveredSyntax,
    relationships: structuredClone(report.relationships ?? {}),
    warningCount: report.warningCount,
    errorCount: report.errorCount,
    performance: report.performance ? structuredClone(report.performance) : null,
    files: (report.files ?? []).map((file) => ({
      filename: file.filename,
      path: file.path,
      language: file.language,
      status: file.status,
      blocksCreated: file.blocksCreated,
      supportedCount: file.supportedCount,
      partialCount: file.partialCount,
      unsupportedCount: file.unsupportedCount,
      sourcePreserved: file.sourcePreserved,
      recoveredSyntax: file.recoveredSyntax,
      relationships: structuredClone(file.relationships ?? {})
    }))
  };
}

function attachDiagnosticsToFiles(files, project, diagnostics) {
  const output = files.map((file) => structuredClone(file));
  const projectPathById = new Map((project?.files ?? []).map((file) => [file.id, file.path]));
  const byPath = new Map(output.map((file) => [file.path, file]));
  const pending = new Map();

  // Accumulate diagnostics first and dedupe once per file. Re-deduping the
  // growing array for every diagnostic made large stylesheets quadratic.
  for (const item of diagnostics ?? []) {
    const diagnostic = normalizeImportDiagnostic(item);
    const path = diagnostic.filePath ?? projectPathById.get(diagnostic.fileId) ?? null;
    const file = path ? byPath.get(path) : null;
    if (!file) continue;
    const bucket = pending.get(path) ?? { warnings: [], errors: [] };
    if (diagnostic.severity === "error") bucket.errors.push(diagnostic);
    else bucket.warnings.push(diagnostic);
    pending.set(path, bucket);
  }

  for (const [path, bucket] of pending) {
    const file = byPath.get(path);
    if (!file) continue;
    file.warnings = dedupeImportDiagnostics([...(file.warnings ?? []), ...bucket.warnings]);
    file.errors = dedupeImportDiagnostics([...(file.errors ?? []), ...bucket.errors]);
    if (file.status === IMPORT_FILE_STATUS.IMPORTED && file.warnings.length) file.status = IMPORT_FILE_STATUS.IMPORTED_WITH_WARNINGS;
  }
  return output;
}

function summarizeRelationships(relationships) {
  const summary = emptyRelationshipSummary(0);
  for (const relationship of relationships ?? []) {
    const status = relationship?.metadata?.status ?? (relationship?.resolved ? RELATIONSHIP_RESOLUTION_STATUS.RESOLVED : RELATIONSHIP_RESOLUTION_STATUS.UNRESOLVED);
    incrementRelationshipSummary(summary, status);
  }
  return summary;
}

function emptyRelationshipSummary(total) {
  return { total, resolved: 0, unresolved: 0, ambiguous: 0, dynamic: 0, external: 0, invalid: 0 };
}

function incrementRelationshipSummary(summary, status) {
  summary.total += 1;
  if (status === RELATIONSHIP_RESOLUTION_STATUS.RESOLVED) summary.resolved += 1;
  else if (status === RELATIONSHIP_RESOLUTION_STATUS.AMBIGUOUS) summary.ambiguous += 1;
  else if (status === RELATIONSHIP_RESOLUTION_STATUS.DYNAMIC) summary.dynamic += 1;
  else if (status === RELATIONSHIP_RESOLUTION_STATUS.EXTERNAL) summary.external += 1;
  else if (status === RELATIONSHIP_RESOLUTION_STATUS.INVALID || status === "invalid") summary.invalid += 1;
  else summary.unresolved += 1;
}

function projectFileForPath(project, path) {
  return project?.files?.find((file) => file.path === path) ?? null;
}

function countSessionErrorsRepresentedByFiles(session, files) {
  const failedPaths = new Set(files.filter((file) => file.status === IMPORT_FILE_STATUS.FAILED).map((file) => file.path));
  return (session?.errors ?? []).filter((error) => failedPaths.has(error.path ?? error.filePath ?? "")).length;
}
