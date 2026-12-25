import { assertCanonicalBlockGraph } from "../core/block-graph.js";
import { preservationWarningsForIntermediateFiles, summarizeSourceConversionNodes } from "../core/source-preservation.js";
import { createFile } from "../project/templates.js";
import { buildBlockGraphFromIntermediateRepresentation } from "./block-graph-builder.js";
import { createIntermediateRepresentation, SUPPORT_STATUS } from "./intermediate-representation.js";
import { assertSourceImportSession } from "./import-session.js";
import { attachIntermediateRelationshipMetadata } from "./relationship-metadata.js";
import { createJavaScriptBlockMappingPlan } from "./javascript-block-mapper.js";
import { parseJavaScriptSourceToIntermediateRepresentation } from "./javascript-parser.js";
import { importPerformanceNow, recordImportPhase } from "./import-performance.js";
import { beginSourceFileProjectTransaction } from "./project-stage-transaction.js";

export function importJavaScriptFilesFromSession({ session, project, registry, mutateProject = false, performanceMetrics = null, retainNodeDiagnostics = true } = {}) {
  assertSourceImportSession(session);
  if (!project?.files || !registry?.getBlock) throw new Error("A NEXORA project and block registry are required for JavaScript import.");
  const javascriptFiles = session.files.filter((file) => file.language === "javascript");
  if (!javascriptFiles.length) throw new Error("The source import session does not contain any JavaScript files.");

  const stagedProject = mutateProject ? project : structuredClone(project);
  const transaction = mutateProject ? beginSourceFileProjectTransaction(stagedProject, javascriptFiles.map((file) => file.path)) : null;
  try {
    const parsed = javascriptFiles.map((sourceFile) => parseJavaScriptSourceToIntermediateRepresentation(sourceFile, { performanceMetrics }));
    const intermediateFiles = parsed.flatMap((representation) => representation.files);
    const relationships = parsed.flatMap((representation) => representation.relationships);
    const warnings = parsed.flatMap((representation) => representation.metadata?.warnings ?? []).map((warning) => structuredClone(warning));
    warnings.push(...preservationWarningsForIntermediateFiles(intermediateFiles));
    const representation = createIntermediateRepresentation({
      files: intermediateFiles,
      relationships,
      metadata: {
        sourceImporter: "javascript",
        warnings,
        counters: mergeCounters(parsed.map((item) => item.metadata?.counters ?? {}))
      }
    });

    for (const sourceFile of javascriptFiles) ensureTargetJavaScriptFile(stagedProject, sourceFile.path);
    const blockStartedAt = importPerformanceNow();
    const plans = new Map(intermediateFiles.map((file) => [file.id, createJavaScriptBlockMappingPlan(file)]));
    const graphResult = buildBlockGraphFromIntermediateRepresentation({
      representation,
      project: stagedProject,
      registry,
      preserveUnsupported: true,
      cloneProject: false,
      retainNodeDiagnostics,
      validateProject: false,
      validateConnections: !mutateProject,
      resolveNode(node, context) {
        return plans.get(context.sourceFile.id)?.resolveNode(node) ?? null;
      }
    });
    attachIntermediateRelationshipMetadata({ project: stagedProject, representation, graphResult });
    recordImportPhase(performanceMetrics, "blockCreationMs", blockStartedAt);

    const firstJavaScript = javascriptFiles[0];
    const activeFile = stagedProject.files.find((file) => file.path === firstJavaScript.path && file.language === "javascript");
    if (activeFile) {
      stagedProject.activeFileId = activeFile.id;
      const firstRoot = activeFile.blockState.roots[0] ?? null;
      stagedProject.workspace.selectedIds = firstRoot ? [firstRoot] : [];
    }

    if (!mutateProject) assertCanonicalBlockGraph(stagedProject, { allowOrphans: true });
    const report = createImportReport({ javascriptFiles, representation, graphResult, stagedProject, warnings });
    transaction?.commit();
    return {
      project: stagedProject,
      representation,
      graphResult,
      relationships: structuredClone(relationships),
      warnings,
      report
    };
  } catch (error) {
    transaction?.rollback();
    throw error;
  }
}

function ensureTargetJavaScriptFile(project, path) {
  const existing = project.files.find((file) => file.path === path);
  if (existing) {
    if (existing.language !== "javascript") throw new Error(`Source path '${path}' conflicts with an existing ${existing.language} project file.`);
    existing.blockState = { nodes: {}, roots: [] };
    existing.generatedSource = "";
    existing.generatedSourceMap = {};
    return existing;
  }
  const file = createFile(path, "javascript");
  project.files.push(file);
  project.workspace.files ??= {};
  project.workspace.files[file.id] = { zoom: 1, panX: 0, panY: 0 };
  return file;
}

function createImportReport({ javascriptFiles, representation, graphResult, stagedProject, warnings }) {
  const nodes = representation.files.flatMap((file) => Object.values(file.nodes));
  const definitions = new Map();
  for (const file of stagedProject.files) for (const block of Object.values(file.blockState.nodes ?? {})) definitions.set(block.id, block.definitionId);
  const mappedBlockIds = Object.values(graphResult.sourceNodeToBlockId);
  const rawBlocks = mappedBlockIds.filter((blockId) => definitions.get(blockId) === "js.raw").length;
  const expressionBlocks = mappedBlockIds.filter((blockId) => String(definitions.get(blockId) ?? "").startsWith("js.value.")).length;
  const counters = representation.metadata?.counters ?? {};
  return {
    conversionStates: summarizeSourceConversionNodes(nodes),
    filesImported: javascriptFiles.length,
    statements: counters.statements ?? nodes.filter((node) => !node.type.startsWith("javascript.value.")).length,
    expressions: counters.expressions ?? nodes.filter((node) => node.type.startsWith("javascript.value.")).length,
    variables: counters.variables ?? nodes.filter((node) => node.type === "javascript.variable").length,
    assignments: counters.assignments ?? nodes.filter((node) => node.type === "javascript.assignment").length,
    conditions: counters.conditions ?? nodes.filter((node) => node.type === "javascript.if" || node.type === "javascript.if-else").length,
    loops: counters.loops ?? nodes.filter((node) => node.type === "javascript.for" || node.type === "javascript.while").length,
    functions: counters.functions ?? nodes.filter((node) => node.type === "javascript.function").length,
    calls: counters.calls ?? nodes.filter((node) => node.type === "javascript.call" || node.type === "javascript.console-log").length,
    domOperations: counters.domOperations ?? 0,
    events: counters.events ?? nodes.filter((node) => node.type === "javascript.event").length,
    expressionBlocks,
    unsupportedConstructs: rawBlocks,
    partiallySupportedNodes: nodes.filter((node) => node.supportStatus === SUPPORT_STATUS.PARTIALLY_SUPPORTED).length,
    relationshipMetadata: representation.relationships.length,
    rawBlocks,
    warningCount: warnings.length,
    warnings: structuredClone(warnings)
  };
}

function mergeCounters(counters) {
  const output = {};
  for (const item of counters) {
    for (const [key, value] of Object.entries(item)) output[key] = (output[key] ?? 0) + (Number(value) || 0);
  }
  return output;
}
