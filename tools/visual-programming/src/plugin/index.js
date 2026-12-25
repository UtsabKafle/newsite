export { AppController } from "../app/app-controller.js";
export { NexoraBridge } from "../app/adapters/nexora-bridge.js";
export { StandalonePersistenceAdapter } from "../app/adapters/standalone-persistence.js";
export { createDefaultRegistry } from "../languages/index.js";
export { createBlankProject, createProjectFromTemplate, listTemplates } from "../project/templates.js";
export { visualProgrammingManifest } from "./manifest.js";
export { registerVisualProgrammingPlugin } from "./registration.js";
export { assertCanonicalBlockGraph, buildCanonicalBlockGraph, listRelationshipsByType } from "../core/block-graph.js";
export { RELATIONSHIP_CONFIDENCE, RELATIONSHIP_ENDPOINT_KINDS, RELATIONSHIP_RESOLUTION_STATUS, RELATIONSHIP_TYPES, createTypedRelationship } from "../core/relationships.js";
export { buildSourceMappingIndex, createSourceMapping, findBlocksForSourcePosition } from "../core/source-mapping.js";
export { SOURCE_CONVERSION_STATUS, SOURCE_PRESERVATION_VERSION, assertSourcePreservation, createSourcePreservation, isPreservedSourceEdited, normalizeSourceConversionStatus, sourceHashForText } from "../core/source-preservation.js";

export { normalizeProjectPath, relativeProjectPath, resolveJavaScriptModuleReference, resolveProjectReference } from "../core/project-paths.js";
export { relationshipFileFingerprint, relationshipFileIndexFingerprint, resolveProjectImportSession, resolveProjectRelationships } from "../source-import/project-relationship-resolver.js";
export { createBlockFromIntermediateNode } from "../core/block-factory.js";
export { buildBlockGraphFromIntermediateFile, buildBlockGraphFromIntermediateRepresentation } from "../source-import/block-graph-builder.js";
export { SOURCE_IMPORT_ACCEPT, SOURCE_IMPORT_LIMITS, SOURCE_IMPORT_SESSION_VERSION, assertSourceImportSession, createSourceImportSession, detectSourceLanguage, sourceExtension } from "../source-import/import-session.js";
export { SOURCE_IMPORT_STAGE_VERSION, finalizeStagedSourceImport, prepareSourceImportPipeline, sourceImportProjectFingerprint, stageSourceImport } from "../source-import/import-coordinator.js";
export { IMPORT_DIAGNOSTIC_CATEGORIES, categoryForCode, dedupeImportDiagnostics, diagnosticForFileFailure, normalizeImportDiagnostic } from "../source-import/import-diagnostics.js";
export { IMPORT_FILE_STATUS, buildUnifiedImportReport, importMetadataRecord } from "../source-import/import-report.js";
export { validateKnowledgeGraph, validateStagedSourceImport } from "../source-import/import-validator.js";
export { INTERMEDIATE_REPRESENTATION_VERSION, SUPPORT_STATUS, addIntermediateNode, createIntermediateFile, createIntermediateNode, createIntermediateRelationship, createIntermediateRepresentation, sourceMappingFromIntermediateNode, validateIntermediateRepresentation } from "../source-import/intermediate-representation.js";

export { createHtmlBlockMappingPlan } from "../source-import/html-block-mapper.js";
export { importHtmlFilesFromSession } from "../source-import/html-importer.js";
export { createHtmlSourceLocationIndex, parseHtmlDocument, parseHtmlSourceToIntermediateRepresentation } from "../source-import/html-parser.js";

export { createCssBlockMappingPlan } from "../source-import/css-block-mapper.js";
export { importCssFilesFromSession } from "../source-import/css-importer.js";
export { extractCssVariableReferences, parseCssDocument, parseCssImportReference, parseCssSourceToIntermediateRepresentation, splitCssSelectorList } from "../source-import/css-parser.js";
export { createJavaScriptBlockMappingPlan } from "../source-import/javascript-block-mapper.js";
export { importJavaScriptFilesFromSession } from "../source-import/javascript-importer.js";
export { JAVASCRIPT_AST_PARSER, JavaScriptSourceParseError, parseJavaScriptDocument, parseJavaScriptSourceToIntermediateRepresentation } from "../source-import/javascript-parser.js";
