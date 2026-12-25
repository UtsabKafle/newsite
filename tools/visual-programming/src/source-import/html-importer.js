import { assertCanonicalBlockGraph } from "../core/block-graph.js";
import { preservationWarningsForIntermediateFiles, summarizeSourceConversionNodes } from "../core/source-preservation.js";
import { createFile } from "../project/templates.js";
import { buildBlockGraphFromIntermediateRepresentation } from "./block-graph-builder.js";
import { createIntermediateRepresentation, SUPPORT_STATUS } from "./intermediate-representation.js";
import { assertSourceImportSession } from "./import-session.js";
import { attachIntermediateRelationshipMetadata } from "./relationship-metadata.js";
import { createHtmlBlockMappingPlan } from "./html-block-mapper.js";
import { parseHtmlSourceToIntermediateRepresentation } from "./html-parser.js";
import { importPerformanceNow, recordImportPhase } from "./import-performance.js";
import { beginSourceFileProjectTransaction } from "./project-stage-transaction.js";

export const LARGE_HTML_COLLAPSE_BLOCK_THRESHOLD = 240;

export function importHtmlFilesFromSession({
  session,
  project,
  registry,
  parser = null,
  mutateProject = false,
  performanceMetrics = null,
  retainNodeDiagnostics = true,
  autoCollapseThreshold = LARGE_HTML_COLLAPSE_BLOCK_THRESHOLD
} = {}) {
  assertSourceImportSession(session);
  if (!project?.files || !registry?.getBlock) throw new Error("A NEXORA project and block registry are required for HTML import.");
  const htmlFiles = session.files.filter((file) => file.language === "html");
  if (!htmlFiles.length) throw new Error("The source import session does not contain any HTML files.");

  const stagedProject = mutateProject ? project : structuredClone(project);
  const transaction = mutateProject ? beginSourceFileProjectTransaction(stagedProject, htmlFiles.map((file) => file.path)) : null;
  try {
    const parsed = htmlFiles.map((sourceFile) => parseHtmlSourceToIntermediateRepresentation(sourceFile, { parser, performanceMetrics }));
    const intermediateFiles = parsed.flatMap((representation) => representation.files);
    const relationships = parsed.flatMap((representation) => representation.relationships);
    const warnings = parsed.flatMap((representation) => representation.metadata?.warnings ?? []).map((warning) => structuredClone(warning));
    warnings.push(...preservationWarningsForIntermediateFiles(intermediateFiles));
    const representation = createIntermediateRepresentation({
      files: intermediateFiles,
      relationships,
      metadata: { sourceImporter: "html", warnings }
    });

    for (const sourceFile of htmlFiles) ensureTargetHtmlFile(stagedProject, sourceFile.path);
    const blockStartedAt = importPerformanceNow();
    const plans = new Map(intermediateFiles.map((file) => [file.id, createHtmlBlockMappingPlan(file)]));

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
    applyLargeHtmlInitialCollapse({ stagedProject, intermediateFiles, plans, graphResult, threshold: autoCollapseThreshold });
    recordImportPhase(performanceMetrics, "blockCreationMs", blockStartedAt);

    const firstHtml = htmlFiles[0];
    const activeFile = stagedProject.files.find((file) => file.path === firstHtml.path && file.language === "html");
    if (activeFile) {
      stagedProject.activeFileId = activeFile.id;
      const intermediateFile = intermediateFiles.find((file) => file.path === firstHtml.path);
      const plan = intermediateFile ? plans.get(intermediateFile.id) : null;
      const documentBlockId = plan
        ? graphResult.files.find((result) => result.targetFileId === activeFile.id)?.sourceNodeToBlockId?.[plan.documentNodeId]
        : null;
      stagedProject.workspace.selectedIds = documentBlockId ? [documentBlockId] : [];
    }

    if (!mutateProject) assertCanonicalBlockGraph(stagedProject, { allowOrphans: true });
    const report = createImportReport({ htmlFiles, representation, graphResult, stagedProject, warnings });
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

function applyLargeHtmlInitialCollapse({ stagedProject, intermediateFiles, plans, graphResult, threshold }) {
  const minimum = Number.isFinite(threshold) ? Math.max(0, threshold) : LARGE_HTML_COLLAPSE_BLOCK_THRESHOLD;
  if (!minimum) return;
  for (const intermediateFile of intermediateFiles) {
    const graphFile = graphResult.files.find((item) => item.sourceNodeToBlockId && item.targetFileId === stagedProject.files.find((file) => file.path === intermediateFile.path)?.id);
    if (!graphFile) continue;
    const importedBlockIds = Object.values(graphFile.sourceNodeToBlockId ?? {});
    if (importedBlockIds.length < minimum) continue;
    const plan = plans.get(intermediateFile.id);
    const documentBlockId = plan?.documentNodeId ? graphFile.sourceNodeToBlockId?.[plan.documentNodeId] : null;
    const targetFile = stagedProject.files.find((file) => file.id === graphFile.targetFileId);
    const documentBlock = documentBlockId ? targetFile?.blockState?.nodes?.[documentBlockId] : null;
    if (documentBlock) documentBlock.collapsed = true;
  }
}

function ensureTargetHtmlFile(project, path) {
  const existing = project.files.find((file) => file.path === path);
  if (existing) {
    if (existing.language !== "html") throw new Error(`Source path '${path}' conflicts with an existing ${existing.language} project file.`);
    existing.blockState = { nodes: {}, roots: [] };
    existing.generatedSource = "";
    existing.generatedSourceMap = {};
    return existing;
  }
  const file = createFile(path, "html");
  project.files.push(file);
  project.workspace.files ??= {};
  project.workspace.files[file.id] = { zoom: 1, panX: 0, panY: 0 };
  return file;
}

function createImportReport({ htmlFiles, representation, graphResult, stagedProject, warnings }) {
  const htmlNodes = representation.files.flatMap((file) => Object.values(file.nodes));
  const elementNodes = htmlNodes.filter((node) => node.metadata?.html?.tagName && !["head", "body"].includes(node.metadata.html.tagName));
  const attributesPreserved = htmlNodes.reduce((count, node) => count + (node.metadata?.html?.attributes?.length ?? 0), 0)
    + representation.files.reduce((count, file) => {
      const documentNode = Object.values(file.nodes).find((node) => node.type === "html.document");
      const html = documentNode?.metadata?.html ?? {};
      return count + (html.documentAttributes?.length ?? 0) + (html.headAttributes?.length ?? 0) + (html.bodyAttributes?.length ?? 0);
    }, 0);
  const textNodesPreserved = htmlNodes.filter((node) => node.type === "html.text-node").length;
  const commentsPreserved = htmlNodes.filter((node) => node.type === "html.comment").length;
  const unsupportedPreserved = htmlNodes.filter((node) => node.supportStatus === SUPPORT_STATUS.UNSUPPORTED).length;
  const importedBlockIds = new Set(Object.values(graphResult.sourceNodeToBlockId));
  let structuralRelationships = 0;
  for (const file of stagedProject.files.filter((candidate) => htmlFiles.some((source) => source.path === candidate.path))) {
    for (const block of Object.values(file.blockState.nodes)) {
      if (!importedBlockIds.has(block.id)) continue;
      if (block.nextId && importedBlockIds.has(block.nextId)) structuralRelationships += 1;
      for (const roots of Object.values(block.children ?? {})) structuralRelationships += roots.filter((id) => importedBlockIds.has(id)).length;
      for (const input of Object.values(block.inputs ?? {})) if (input.blockId && importedBlockIds.has(input.blockId)) structuralRelationships += 1;
    }
  }
  return {
    conversionStates: summarizeSourceConversionNodes(htmlNodes),
    filesImported: htmlFiles.length,
    elementsImported: elementNodes.length,
    attributesPreserved,
    textNodesPreserved,
    commentsPreserved,
    structuralRelationships,
    unsupportedPreserved,
    resourceReferences: representation.relationships.length,
    warningCount: warnings.length,
    warnings: structuredClone(warnings)
  };
}
