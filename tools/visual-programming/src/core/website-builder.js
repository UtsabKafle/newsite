export function projectBlockGraphId(fileId, blockId) {
  return `project-block:${fileId}:${blockId}`;
}

export function fileGraphId(fileId) {
  return `file:${fileId}`;
}

/**
 * Legacy cleanup for projects saved before website sections and custom graph
 * relations were removed. Component and relation overlays are dropped (their
 * underlying blocks are never deleted); per-block positions are kept when
 * they still reference real blocks.
 */
export function pruneWebsiteBuilderState(project) {
  const graph = project?.workspace?.siteGraph;
  if (!graph || typeof graph !== "object" || Array.isArray(graph)) return graph;
  if (graph.components !== undefined) delete graph.components;
  if (graph.relations !== undefined) delete graph.relations;
  const blockIds = new Set((project.files ?? []).flatMap((file) => Object.keys(file.blockState?.nodes ?? {})));
  if (!graph.blockPositions || typeof graph.blockPositions !== "object" || Array.isArray(graph.blockPositions)) {
    graph.blockPositions = {};
  } else {
    for (const blockId of Object.keys(graph.blockPositions)) {
      if (!blockIds.has(blockId)) delete graph.blockPositions[blockId];
    }
  }
  return graph;
}
