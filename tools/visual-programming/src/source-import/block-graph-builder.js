import { createBlockFromIntermediateNode } from "../core/block-factory.js";
import { assertCanonicalBlockGraph } from "../core/block-graph.js";
import { addRoot, connectAfter, connectInput, connectInside } from "../core/connection-engine.js";
import { SUPPORT_STATUS, validateIntermediateRepresentation } from "./intermediate-representation.js";

/**
 * Converts already-parsed intermediate nodes into the existing canonical
 * file.blockState graph. Parsing and language-specific mapping are intentionally
 * outside this module.
 *
 * resolveNode(node, context) returns either null (leave the source node
 * unmapped) or:
 *   {
 *     definitionId,
 *     blockId?, values?, x?, y?, sourceMapping?,
 *     placement?:
 *       { type: "root" } |
 *       { type: "slot", parentNodeId, key, index? } |
 *       { type: "after", targetNodeId } |
 *       { type: "input", parentNodeId, key }
 *   }
 */
export function buildBlockGraphFromIntermediateRepresentation({ representation, project, registry, resolveNode, preserveUnsupported = false, cloneProject = true, retainNodeDiagnostics = true, validateProject = true, validateConnections = true }) {
  validateIntermediateRepresentation(representation);
  if (!project?.files || !registry?.getBlock || typeof resolveNode !== "function") {
    throw new Error("A project, block registry, and resolveNode mapper are required.");
  }

  // Stage the complete project so a failure in any file cannot partially mutate
  // the caller's canonical project state.
  const stagedProject = cloneProject ? structuredClone(project) : project;
  const filesByPath = new Map(stagedProject.files.map((file) => [file.path, file]));
  const results = [];
  for (const sourceFile of representation.files) {
    const targetFile = filesByPath.get(sourceFile.path);
    if (!targetFile) throw new Error(`Intermediate source file '${sourceFile.path}' has no matching NEXORA project file.`);
    if (targetFile.language !== sourceFile.language) throw new Error(`Intermediate source file '${sourceFile.path}' language does not match its NEXORA file.`);
    results.push(buildBlockGraphFromIntermediateFile({ sourceFile, targetFile, registry, resolveNode, preserveUnsupported, retainNodeDiagnostics, validateConnections }));
  }

  // Existing manually-created orphan blocks remain a supported legacy state;
  // source IR itself is validated with no orphans before reaching this point.
  if (validateProject) assertCanonicalBlockGraph(stagedProject, { allowOrphans: true });
  if (cloneProject) {
    const stagedById = new Map(stagedProject.files.map((file) => [file.id, file]));
    for (const targetFile of project.files) {
      const staged = stagedById.get(targetFile.id);
      if (staged) targetFile.blockState = staged.blockState;
    }
  }

  return {
    files: results,
    sourceNodeToBlockId: Object.fromEntries(results.flatMap((result) => Object.entries(result.sourceNodeToBlockId))),
    unsupportedNodes: results.flatMap((result) => result.unsupportedNodes),
    partiallySupportedNodes: results.flatMap((result) => result.partiallySupportedNodes)
  };
}

export function buildBlockGraphFromIntermediateFile({ sourceFile, targetFile, registry, resolveNode, preserveUnsupported = false, retainNodeDiagnostics = true, validateConnections = true }) {
  if (!sourceFile?.nodes || !targetFile?.blockState || !registry?.getBlock || typeof resolveNode !== "function") {
    throw new Error("A source file, target file, registry, and resolveNode mapper are required.");
  }

  const workingFile = { ...targetFile, blockState: structuredClone(targetFile.blockState) };
  const sourceNodeToBlockId = {};
  const mappings = new Map();
  const unsupportedNodes = [];
  const partiallySupportedNodes = [];

  for (const node of Object.values(sourceFile.nodes)) {
    if (node.supportStatus === SUPPORT_STATUS.UNSUPPORTED && !preserveUnsupported) {
      if (retainNodeDiagnostics) unsupportedNodes.push(structuredClone(node));
      continue;
    }
    const mapping = resolveNode(node, { sourceFile, targetFile: workingFile, registry });
    if (!mapping) {
      if (retainNodeDiagnostics) unsupportedNodes.push(structuredClone(node));
      continue;
    }
    const block = createBlockFromIntermediateNode(registry, node, {
      ...mapping,
      sourceFile,
      targetFile: workingFile
    });
    if (workingFile.blockState.nodes[block.id]) throw new Error(`Block id '${block.id}' already exists in '${workingFile.path}'.`);
    workingFile.blockState.nodes[block.id] = block;
    if (validateConnections) workingFile.blockState.roots.push(block.id);
    sourceNodeToBlockId[node.id] = block.id;
    mappings.set(node.id, mapping);
    if (retainNodeDiagnostics && (node.supportStatus === SUPPORT_STATUS.PARTIALLY_SUPPORTED || node.supportStatus === "PARTIALLY_SUPPORTED")) partiallySupportedNodes.push(structuredClone(node));
    if (retainNodeDiagnostics && node.supportStatus === SUPPORT_STATUS.UNSUPPORTED) unsupportedNodes.push(structuredClone(node));
  }

  for (const [sourceNodeId, mapping] of mappings) {
    const blockId = sourceNodeToBlockId[sourceNodeId];
    const placement = mapping.placement ?? defaultPlacement(sourceFile, sourceNodeId);
    if (validateConnections) applyPlacement({ placement, blockId, sourceNodeToBlockId, targetFile: workingFile, registry });
    else applyStagedPlacement({ placement, blockId, sourceNodeToBlockId, targetFile: workingFile });
  }

  layoutImportedRoots({ targetFile: workingFile, sourceNodeToBlockId, mappings });

  // Commit only after every block and connection has been created successfully.
  targetFile.blockState = workingFile.blockState;
  return { targetFileId: targetFile.id, sourceNodeToBlockId, unsupportedNodes, partiallySupportedNodes };
}

function layoutImportedRoots({ targetFile, sourceNodeToBlockId, mappings }) {
  const mappingByBlockId = new Map();
  for (const [sourceNodeId, mapping] of mappings) {
    const blockId = sourceNodeToBlockId[sourceNodeId];
    if (blockId) mappingByBlockId.set(blockId, mapping);
  }

  // Imported top-level statements/rules are independent root stacks on the
  // existing NEXORA canvas. Give roots deterministic positions so a realistic
  // source file does not arrive as a pile of overlapping blocks. Explicit
  // mapper coordinates still win, preserving the public builder contract.
  const columns = 3;
  const startX = 120;
  const startY = 100;
  const gapX = 360;
  const gapY = 220;
  let autoIndex = 0;

  for (const rootId of targetFile.blockState.roots) {
    const block = targetFile.blockState.nodes[rootId];
    if (!block) continue;
    const mapping = mappingByBlockId.get(rootId);
    if (!mapping) continue;
    const hasExplicitX = Number.isFinite(mapping.x);
    const hasExplicitY = Number.isFinite(mapping.y);
    if (hasExplicitX && hasExplicitY) continue;

    const column = autoIndex % columns;
    const row = Math.floor(autoIndex / columns);
    autoIndex += 1;
    if (!hasExplicitX) block.x = startX + column * gapX;
    if (!hasExplicitY) block.y = startY + row * gapY;
  }
}

function applyStagedPlacement({ placement, blockId, sourceNodeToBlockId, targetFile }) {
  const blockState = targetFile.blockState;
  if (!placement || placement.type === "root") {
    if (!blockState.roots.includes(blockId)) blockState.roots.push(blockId);
    return;
  }
  if (placement.type === "slot") {
    const parentId = requireMappedBlock(sourceNodeToBlockId, placement.parentNodeId, "slot parent");
    const roots = blockState.nodes[parentId]?.children?.[placement.key];
    if (!Array.isArray(roots)) throw new Error(`The target slot '${placement.key ?? ""}' does not exist.`);
    const index = Number.isInteger(placement.index) && placement.index >= 0 && placement.index <= roots.length ? placement.index : roots.length;
    roots.splice(index, 0, blockId);
    return;
  }
  if (placement.type === "after") {
    const targetId = requireMappedBlock(sourceNodeToBlockId, placement.targetNodeId, "sequence target");
    const target = blockState.nodes[targetId];
    if (!target) throw new Error(`Cannot resolve sequence target '${targetId}'.`);
    const oldNext = target.nextId ?? null;
    target.nextId = blockId;
    if (oldNext && oldNext !== blockId) {
      let tail = blockState.nodes[blockId];
      const seen = new Set();
      while (tail?.nextId && !seen.has(tail.id)) {
        seen.add(tail.id);
        tail = blockState.nodes[tail.nextId];
      }
      if (!tail || seen.has(tail.id)) throw new Error("A staged sequence placement would create a cycle.");
      tail.nextId = oldNext;
    }
    return;
  }
  if (placement.type === "input") {
    const parentId = requireMappedBlock(sourceNodeToBlockId, placement.parentNodeId, "input parent");
    const input = blockState.nodes[parentId]?.inputs?.[placement.key];
    if (!input) throw new Error(`The target input '${placement.key ?? ""}' does not exist.`);
    if (input.blockId && input.blockId !== blockId) throw new Error(`The target input '${placement.key}' already has a staged value block.`);
    input.blockId = blockId;
    return;
  }
  throw new Error(`Unsupported block placement '${placement.type ?? ""}'.`);
}

function applyPlacement({ placement, blockId, sourceNodeToBlockId, targetFile, registry }) {
  const blockState = targetFile.blockState;
  if (!placement || placement.type === "root") {
    addRoot(blockState, blockId, { reorder: false });
    return;
  }
  if (placement.type === "slot") {
    const parentId = requireMappedBlock(sourceNodeToBlockId, placement.parentNodeId, "slot parent");
    connectInside({ blockState, registry, sourceId: blockId, targetId: parentId, slotKey: placement.key, index: placement.index ?? null });
    return;
  }
  if (placement.type === "after") {
    const targetId = requireMappedBlock(sourceNodeToBlockId, placement.targetNodeId, "sequence target");
    connectAfter({ blockState, registry, sourceId: blockId, targetId });
    return;
  }
  if (placement.type === "input") {
    const parentId = requireMappedBlock(sourceNodeToBlockId, placement.parentNodeId, "input parent");
    connectInput({ blockState, registry, sourceId: blockId, targetId: parentId, inputKey: placement.key });
    return;
  }
  throw new Error(`Unsupported block placement '${placement.type ?? ""}'.`);
}

function defaultPlacement(sourceFile, sourceNodeId) {
  return sourceFile.roots.includes(sourceNodeId) ? { type: "root" } : { type: "root" };
}

function requireMappedBlock(sourceNodeToBlockId, sourceNodeId, label) {
  const blockId = sourceNodeToBlockId[sourceNodeId];
  if (!blockId) throw new Error(`Cannot resolve ${label} source node '${sourceNodeId ?? ""}' to a NEXORA block.`);
  return blockId;
}
