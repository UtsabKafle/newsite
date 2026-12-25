import { createBlockInstance } from "./block-factory.js";
import { fileGraphId, projectBlockGraphId } from "./website-builder.js";
import { normalizeProjectPath, relativeProjectPath, resolveProjectReference } from "./project-paths.js";
export { normalizeProjectPath, relativeProjectPath, resolveProjectReference } from "./project-paths.js";
import { resolveProjectRelationships } from "../source-import/project-relationship-resolver.js";

const LINK_DEFINITIONS = Object.freeze({
  "html.stylesheet-link": { inputKey: "href", language: "css", relation: "stylesheet" },
  "html.script-link": { inputKey: "src", language: "javascript", relation: "script" }
});

export function ensureSiteGraphWorkspace(project) {
  if (!project?.workspace) return null;
  if (!project.workspace.surface) project.workspace.surface = "file";
  if (!project.workspace.siteGraph || typeof project.workspace.siteGraph !== "object" || Array.isArray(project.workspace.siteGraph)) {
    project.workspace.siteGraph = {};
  }
  const graph = project.workspace.siteGraph;
  if (!graph.positions || typeof graph.positions !== "object" || Array.isArray(graph.positions)) graph.positions = {};
  if (!graph.blockPositions || typeof graph.blockPositions !== "object" || Array.isArray(graph.blockPositions)) graph.blockPositions = {};
  if (!Array.isArray(graph.collapsedFiles)) graph.collapsedFiles = [];
  if (!Number.isFinite(graph.zoom)) graph.zoom = 1;
  if (!Number.isFinite(graph.panX)) graph.panX = 0;
  if (!Number.isFinite(graph.panY)) graph.panY = 0;
  if (!["all", "website", "code", "dependencies"].includes(graph.filter)) graph.filter = "all";
  if (!Number.isInteger(graph.layoutVersion) || graph.layoutVersion < 0) graph.layoutVersion = 0;
  if (typeof graph.layoutFingerprint !== "string") graph.layoutFingerprint = "";
  return graph;
}

export function buildSiteGraph(project) {
  if (!project || project.kind !== "web") return { nodes: [], edges: [], missing: [], components: [], blockNodes: [], blockEdges: [], relations: [], typedRelationships: [], knowledgeEdges: [], relationshipResolution: null };
  const filesByPath = new Map(project.files.map((file) => [normalizeProjectPath(file.path), file]));
  const graphState = project.workspace?.siteGraph ?? { positions: {}, blockPositions: {}, components: [], relations: [] };
  const defaults = defaultNodePositions(project.files);
  const nodes = project.files.map((file, index) => {
    const stored = graphState.positions?.[file.id];
    const position = finitePosition(stored) ? stored : defaults.get(file.id) ?? { x: 120 + index * 340, y: 140 };
    return {
      id: file.id,
      graphId: fileGraphId(file.id),
      fileId: file.id,
      path: file.path,
      language: file.language,
      x: position.x,
      y: position.y,
      entry: file.language === "html",
      nodeType: "file"
    };
  });

  const edges = [];
  const missing = [];
  for (const htmlFile of project.files.filter((file) => file.language === "html")) {
    const reachable = collectReachableNodeIds(htmlFile.blockState);
    for (const blockId of reachable) {
      const block = htmlFile.blockState.nodes[blockId];
      const config = LINK_DEFINITIONS[block?.definitionId];
      if (!config || block.disabled) continue;
      const rawReference = String(block.inputs?.[config.inputKey]?.value ?? "").trim();
      if (!rawReference) continue;
      const resolution = resolveProjectReference(htmlFile.path, rawReference);
      const target = resolution.kind === "internal" ? filesByPath.get(resolution.path) : null;
      const targetMatches = target?.language === config.language;
      const edge = {
        id: `${htmlFile.id}:${block.id}`,
        blockId: block.id,
        sourceFileId: htmlFile.id,
        targetFileId: targetMatches ? target.id : null,
        sourcePath: htmlFile.path,
        targetPath: targetMatches ? target.path : resolution.path,
        reference: rawReference,
        relation: config.relation,
        language: config.language,
        status: targetMatches ? "linked" : resolution.kind === "external" ? "external" : "missing"
      };
      edges.push(edge);
      if (edge.status === "missing") missing.push(edge);
    }
  }

  const components = [];
  const { blockNodes, blockEdges } = buildProjectBlockGraph(project, graphState);
  const relations = [];
  const relationshipResolution = resolveProjectRelationships(project);
  const typedRelationships = relationshipResolution.relationships;
  const knowledgeEdges = buildKnowledgeEdges(typedRelationships);

  return { nodes, edges, missing, components, blockNodes, blockEdges, relations, typedRelationships, knowledgeEdges, relationshipResolution };
}

function buildKnowledgeEdges(relationships) {
  return relationships.flatMap((relationship) => {
    if (!relationship.resolved || !relationship.target) return [];
    if (relationship.type === "STRUCTURAL" || relationship.type === "RESOURCE") return [];
    const sourceId = graphEndpointId(relationship.source);
    const targetId = graphEndpointId(relationship.target);
    if (!sourceId || !targetId || sourceId === targetId) return [];
    return [{
      id: `knowledge:${relationship.id}`,
      relationshipId: relationship.id,
      sourceId,
      targetId,
      kind: relationship.type.toLowerCase(),
      type: relationship.type,
      subtype: relationship.subtype,
      status: relationship.metadata?.status ?? (relationship.resolved ? "resolved" : "unresolved"),
      confidence: relationship.metadata?.confidence ?? null,
      derived: true
    }];
  });
}

function graphEndpointId(endpoint) {
  if (!endpoint) return null;
  if (endpoint.kind === "file") return fileGraphId(endpoint.id);
  if (endpoint.kind === "block" && endpoint.fileId) return projectBlockGraphId(endpoint.fileId, endpoint.id);
  return null;
}

export function relationshipForFiles(sourceFile, targetFile) {
  if (!sourceFile || !targetFile || sourceFile.language !== "html") return null;
  if (targetFile.language === "css") return { definitionId: "html.stylesheet-link", inputKey: "href", relation: "stylesheet" };
  if (targetFile.language === "javascript") return { definitionId: "html.script-link", inputKey: "src", relation: "script" };
  return null;
}

export function hasFileRelationship(project, sourceFileId, targetFileId) {
  return buildSiteGraph(project).edges.some((edge) => edge.sourceFileId === sourceFileId && edge.targetFileId === targetFileId && edge.status === "linked");
}

export function connectProjectFiles(project, registry, sourceFileId, targetFileId) {
  const sourceFile = project?.files?.find((file) => file.id === sourceFileId);
  const targetFile = project?.files?.find((file) => file.id === targetFileId);
  const relationship = relationshipForFiles(sourceFile, targetFile);
  if (!relationship) throw new Error("Website connections must start at HTML and target CSS or JavaScript.");
  if (hasFileRelationship(project, sourceFileId, targetFileId)) return { created: false, reason: "duplicate", relationship, reference: relativeProjectPath(sourceFile.path, targetFile.path) };
  const definition = registry?.getBlock?.(relationship.definitionId);
  if (!definition) throw new Error(`Block definition '${relationship.definitionId}' is unavailable.`);

  const reference = relativeProjectPath(sourceFile.path, targetFile.path);
  const values = { [relationship.inputKey]: reference };
  if (relationship.definitionId === "html.script-link") values.defer = true;
  // Append below existing stacks instead of piling every link at 100,100.
  const rootBottoms = sourceFile.blockState.roots.map((id) => sourceFile.blockState.nodes[id]?.y ?? 0);
  const dropY = rootBottoms.length ? Math.max(...rootBottoms) + 160 : 72;
  const block = createBlockInstance(definition, { x: 80, y: Math.max(0, dropY), values });
  sourceFile.blockState.nodes[block.id] = block;

  let documentBlock = findHtmlDocument(sourceFile);
  if (!documentBlock) {
    const documentDefinition = registry.getBlock("html.document");
    if (documentDefinition) {
      const existingRoots = [...sourceFile.blockState.roots];
      documentBlock = createBlockInstance(documentDefinition, { x: 80, y: 72, values: { title: project.metadata?.name || "NEXORA Project" } });
      sourceFile.blockState.nodes[documentBlock.id] = documentBlock;
      documentBlock.children.body = existingRoots;
      sourceFile.blockState.roots = [documentBlock.id];
    }
  }
  if (documentBlock?.children?.head) documentBlock.children.head.push(block.id);
  else sourceFile.blockState.roots.push(block.id);
  return { created: true, blockId: block.id, relationship, reference };
}

export function collectReachableNodeIds(blockState) {
  const visited = new Set();
  const visit = (id) => {
    if (!id || visited.has(id)) return;
    const node = blockState?.nodes?.[id];
    if (!node) return;
    visited.add(id);
    for (const input of Object.values(node.inputs ?? {})) visit(input.blockId);
    for (const roots of Object.values(node.children ?? {})) for (const rootId of roots) visit(rootId);
    visit(node.nextId);
  };
  for (const rootId of blockState?.roots ?? []) visit(rootId);
  return visited;
}

function buildProjectBlockGraph(project, graphState) {
  const blockNodes = [];
  const blockEdges = [];
  project.files.forEach((file, fileIndex) => {
    const blocks = Object.values(file.blockState?.nodes ?? {});
    blocks.forEach((block, blockIndex) => {
      const stored = graphState.blockPositions?.[block.id];
      const position = finitePosition(stored) ? stored : defaultBlockPosition(fileIndex, blockIndex);
      blockNodes.push({
        id: projectBlockGraphId(file.id, block.id),
        blockId: block.id,
        fileId: file.id,
        filePath: file.path,
        definitionId: block.definitionId,
        language: file.language,
        x: position.x,
        y: position.y,
        disabled: Boolean(block.disabled),
        nodeType: "project-block"
      });
      if (block.nextId && file.blockState.nodes[block.nextId]) {
        blockEdges.push(blockEdge(file.id, block.id, block.nextId, "flow", "next"));
      }
      for (const [slotKey, roots] of Object.entries(block.children ?? {})) {
        for (const childId of roots) if (file.blockState.nodes[childId]) blockEdges.push(blockEdge(file.id, block.id, childId, "contains", slotKey));
      }
      for (const [inputKey, input] of Object.entries(block.inputs ?? {})) {
        if (input?.blockId && file.blockState.nodes[input.blockId]) blockEdges.push(blockEdge(file.id, input.blockId, block.id, "input", inputKey));
      }
    });
  });
  return { blockNodes, blockEdges };
}

function blockEdge(fileId, sourceBlockId, targetBlockId, relation, key) {
  return {
    id: `project-edge:${fileId}:${sourceBlockId}:${targetBlockId}:${relation}:${key}`,
    sourceId: projectBlockGraphId(fileId, sourceBlockId),
    targetId: projectBlockGraphId(fileId, targetBlockId),
    relation,
    key,
    fileId
  };
}

function defaultNodePositions(files) {
  const result = new Map();
  let htmlIndex = 0;
  let assetIndex = 0;
  let otherIndex = 0;
  for (const file of files) {
    if (file.language === "html") {
      result.set(file.id, { x: 120, y: 140 + htmlIndex * 280 });
      htmlIndex += 1;
    } else if (file.language === "css" || file.language === "javascript") {
      result.set(file.id, { x: 500, y: 120 + assetIndex * 260 });
      assetIndex += 1;
    } else {
      result.set(file.id, { x: 900, y: 140 + otherIndex * 250 });
      otherIndex += 1;
    }
  }
  return result;
}

function defaultBlockPosition(fileIndex, blockIndex) {
  const column = fileIndex;
  return { x: 1460 + column * 540, y: 120 + blockIndex * 170 };
}

function finitePosition(value) {
  return Boolean(value) && Number.isFinite(value.x) && Number.isFinite(value.y);
}

function findHtmlDocument(file) {
  const root = file?.blockState?.roots
    ?.map((id) => file.blockState.nodes[id])
    .find((node) => node?.definitionId === "html.document");
  return root ?? Object.values(file?.blockState?.nodes ?? {}).find((node) => node?.definitionId === "html.document") ?? null;
}
