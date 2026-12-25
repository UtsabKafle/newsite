import { assertCanonicalBlockGraph } from "../core/block-graph.js";
import { preservationWarningsForIntermediateFiles, summarizeSourceConversionNodes } from "../core/source-preservation.js";
import { createFile } from "../project/templates.js";
import { buildBlockGraphFromIntermediateRepresentation } from "./block-graph-builder.js";
import { createIntermediateRepresentation, SUPPORT_STATUS } from "./intermediate-representation.js";
import { assertSourceImportSession } from "./import-session.js";
import { attachIntermediateRelationshipMetadata } from "./relationship-metadata.js";
import { createCssBlockMappingPlan } from "./css-block-mapper.js";
import { parseCssSourceToIntermediateRepresentation } from "./css-parser.js";
import { importPerformanceNow, recordImportPhase } from "./import-performance.js";
import { beginSourceFileProjectTransaction } from "./project-stage-transaction.js";

export function importCssFilesFromSession({ session, project, registry, mutateProject = false, performanceMetrics = null, retainNodeDiagnostics = true } = {}) {
  assertSourceImportSession(session);
  if (!project?.files || !registry?.getBlock) throw new Error("A NEXORA project and block registry are required for CSS import.");
  const cssFiles = session.files.filter((file) => file.language === "css");
  if (!cssFiles.length) throw new Error("The source import session does not contain any CSS files.");

  const stagedProject = mutateProject ? project : structuredClone(project);
  const transaction = mutateProject ? beginSourceFileProjectTransaction(stagedProject, cssFiles.map((file) => file.path)) : null;
  try {
    const parsed = cssFiles.map((sourceFile) => parseCssSourceToIntermediateRepresentation(sourceFile, { performanceMetrics }));
    const intermediateFiles = parsed.flatMap((representation) => representation.files);
    const relationships = parsed.flatMap((representation) => representation.relationships);
    const warnings = parsed.flatMap((representation) => representation.metadata?.warnings ?? []).map((warning) => structuredClone(warning));
    warnings.push(...preservationWarningsForIntermediateFiles(intermediateFiles));
    const representation = createIntermediateRepresentation({
      files: intermediateFiles,
      relationships,
      metadata: { sourceImporter: "css", warnings }
    });

    for (const sourceFile of cssFiles) ensureTargetCssFile(stagedProject, sourceFile.path);
    const blockStartedAt = importPerformanceNow();
    const plans = new Map(intermediateFiles.map((file) => [file.id, createCssBlockMappingPlan(file)]));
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

    const firstCss = cssFiles[0];
    const activeFile = stagedProject.files.find((file) => file.path === firstCss.path && file.language === "css");
    if (activeFile) {
      stagedProject.activeFileId = activeFile.id;
      const graphFile = graphResult.files.find((result) => result.targetFileId === activeFile.id);
      const firstRoot = activeFile.blockState.roots[0] ?? null;
      stagedProject.workspace.selectedIds = firstRoot && graphFile ? [firstRoot] : [];
    }

    if (!mutateProject) assertCanonicalBlockGraph(stagedProject, { allowOrphans: true });
    const report = createImportReport({ cssFiles, representation, graphResult, stagedProject, warnings });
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

function ensureTargetCssFile(project, path) {
  const existing = project.files.find((file) => file.path === path);
  if (existing) {
    if (existing.language !== "css") throw new Error(`Source path '${path}' conflicts with an existing ${existing.language} project file.`);
    existing.blockState = { nodes: {}, roots: [] };
    existing.generatedSource = "";
    existing.generatedSourceMap = {};
    return existing;
  }
  const file = createFile(path, "css");
  project.files.push(file);
  project.workspace.files ??= {};
  project.workspace.files[file.id] = { zoom: 1, panX: 0, panY: 0 };
  return file;
}

function createImportReport({ cssFiles, representation, graphResult, stagedProject, warnings }) {
  const nodes = representation.files.flatMap((file) => Object.values(file.nodes));
  const rules = nodes.filter((node) => node.type === "css.rule").length;
  const declarations = nodes.filter((node) => node.type === "css.declaration").length;
  const selectors = nodes
    .filter((node) => node.type === "css.rule")
    .reduce((count, node) => count + Math.max(1, node.metadata?.css?.selectors?.length ?? 0), 0);
  const variables = nodes.filter((node) => node.type === "css.declaration" && node.metadata?.css?.customProperty).length;
  const variableReferences = nodes.reduce((count, node) => count + (node.metadata?.css?.variableReferences?.length ?? 0), 0);
  const preservedUnsupportedNodes = nodes.filter((node) =>
    node.supportStatus === SUPPORT_STATUS.UNSUPPORTED ||
    node.supportStatus === SUPPORT_STATUS.PARTIALLY_SUPPORTED
  ).length;
  const rawBlocks = Object.values(graphResult.sourceNodeToBlockId).filter((blockId) =>
    stagedProject.files.some((file) => file.blockState.nodes[blockId]?.definitionId === "css.raw")
  ).length;
  const unsupportedConstructs = rawBlocks;

  return {
    conversionStates: summarizeSourceConversionNodes(nodes),
    filesImported: cssFiles.length,
    rules,
    declarations,
    selectors,
    variables,
    variableReferences,
    unsupportedConstructs,
    preservedUnsupportedNodes,
    rawBlocks,
    relationshipMetadata: representation.relationships.length,
    warningCount: warnings.length,
    warnings: structuredClone(warnings)
  };
}
