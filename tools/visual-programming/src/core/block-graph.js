import { deriveBlockRelationships, listReachable } from "./connection-engine.js";
import { RELATIONSHIP_ENDPOINT_KINDS, RELATIONSHIP_TYPES, createTypedRelationship } from "./relationships.js";
import { assertProjectShape } from "./serializer.js";
import { buildSiteGraph } from "./site-graph.js";

export const STRUCTURAL_RELATIONSHIP_SUBTYPES = Object.freeze({
  SEQUENCE: "SEQUENCE",
  CHILD: "CHILD",
  INPUT: "INPUT"
});

export const RESOURCE_RELATIONSHIP_SUBTYPES = Object.freeze({
  STYLESHEET: "STYLESHEET",
  SCRIPT: "SCRIPT"
});

/**
 * Builds a normalized read model over the canonical project block graph.
 *
 * Persisted truth remains project.files[].blockState. Parent/child/file fields
 * are derived here so importers, validators, and graph consumers can work with
 * a conventional graph shape without duplicating structural state on blocks.
 */
export function buildCanonicalBlockGraph(project, { siteGraph: siteGraphSnapshot = null } = {}) {
  const files = (project?.files ?? []).map((file) => ({
    id: file.id,
    path: file.path,
    language: file.language
  }));
  const nodes = [];
  const relationships = [];

  for (const file of project?.files ?? []) {
    const blockState = file.blockState ?? { nodes: {}, roots: [] };
    const derived = deriveBlockRelationships(blockState);

    for (const block of Object.values(blockState.nodes ?? {})) {
      const relation = derived.get(block.id);
      nodes.push({
        id: block.id,
        type: block.definitionId,
        language: block.language,
        fileId: file.id,
        parentId: relation?.parentId ?? null,
        childIds: [...(relation?.childrenIds ?? [])],
        relationshipIds: [],
        properties: {
          inputs: structuredClone(block.inputs ?? {}),
          collapsed: Boolean(block.collapsed),
          disabled: Boolean(block.disabled),
          locked: Boolean(block.locked)
        },
        position: { x: block.x, y: block.y },
        sourceMapping: block.sourceMapping ? structuredClone(block.sourceMapping) : null,
        sourcePreservation: block.sourceMetadata?.preservation ? structuredClone(block.sourceMetadata.preservation) : null
      });
    }

    for (const block of Object.values(blockState.nodes ?? {})) {
      if (block.nextId && blockState.nodes[block.nextId]) {
        relationships.push(structuralRelationship(file.id, block.id, block.nextId, STRUCTURAL_RELATIONSHIP_SUBTYPES.SEQUENCE, null));
      }
      for (const [slotKey, roots] of Object.entries(block.children ?? {})) {
        for (const childId of roots) {
          if (!blockState.nodes[childId]) continue;
          relationships.push(structuralRelationship(file.id, block.id, childId, STRUCTURAL_RELATIONSHIP_SUBTYPES.CHILD, slotKey));
        }
      }
      for (const [inputKey, input] of Object.entries(block.inputs ?? {})) {
        if (!input?.blockId || !blockState.nodes[input.blockId]) continue;
        relationships.push(structuralRelationship(file.id, block.id, input.blockId, STRUCTURAL_RELATIONSHIP_SUBTYPES.INPUT, inputKey));
      }
    }
  }

  const siteGraph = siteGraphSnapshot ?? buildSiteGraph(project);
  for (const edge of siteGraph.edges) {
    relationships.push(createTypedRelationship({
      id: `resource:${edge.id}`,
      type: RELATIONSHIP_TYPES.RESOURCE,
      subtype: edge.relation === "stylesheet" ? RESOURCE_RELATIONSHIP_SUBTYPES.STYLESHEET : RESOURCE_RELATIONSHIP_SUBTYPES.SCRIPT,
      source: { kind: RELATIONSHIP_ENDPOINT_KINDS.FILE, id: edge.sourceFileId },
      target: edge.targetFileId
        ? { kind: RELATIONSHIP_ENDPOINT_KINDS.FILE, id: edge.targetFileId }
        : edge.targetPath
          ? { kind: RELATIONSHIP_ENDPOINT_KINDS.EXTERNAL, id: edge.targetPath }
          : null,
      key: edge.blockId,
      resolved: Boolean(edge.targetFileId) || edge.status === "external",
      metadata: {
        blockId: edge.blockId,
        reference: edge.reference,
        status: edge.status,
        language: edge.language
      }
    }));
  }

  for (const relationship of siteGraph.typedRelationships ?? []) {
    if (relationship.type === RELATIONSHIP_TYPES.STRUCTURAL || relationship.type === RELATIONSHIP_TYPES.RESOURCE) continue;
    relationships.push(structuredClone(relationship));
  }

  const relationshipIdsByBlock = new Map(nodes.map((node) => [node.id, []]));
  for (const relationship of relationships) {
    if (relationship.source.kind === RELATIONSHIP_ENDPOINT_KINDS.BLOCK) relationshipIdsByBlock.get(relationship.source.id)?.push(relationship.id);
    if (relationship.target?.kind === RELATIONSHIP_ENDPOINT_KINDS.BLOCK) relationshipIdsByBlock.get(relationship.target.id)?.push(relationship.id);
  }
  for (const node of nodes) node.relationshipIds = relationshipIdsByBlock.get(node.id) ?? [];

  return { files, nodes, relationships };
}


export function assertCanonicalBlockGraph(project, { allowOrphans = false } = {}) {
  assertProjectShape(project);
  for (const file of project.files) {
    if (allowOrphans) continue;
    const reachable = listReachable(file.blockState);
    const orphanId = Object.keys(file.blockState.nodes).find((id) => !reachable.has(id));
    if (orphanId) throw new Error(`Block '${orphanId}' is orphaned from file '${file.path}' roots.`);
  }
  const graph = buildCanonicalBlockGraph(project);
  assertRelationshipTargets(graph);
  return true;
}

export function assertRelationshipTargets(graph) {
  const fileIds = new Set((graph?.files ?? []).map((file) => file.id));
  const blockIds = new Set((graph?.nodes ?? []).map((node) => node.id));
  const ids = new Set();
  for (const relationship of graph?.relationships ?? []) {
    if (!relationship?.id || ids.has(relationship.id)) throw new Error(`Canonical graph contains duplicate or malformed relationship id '${relationship?.id ?? ""}'.`);
    ids.add(relationship.id);
    assertCanonicalEndpoint(relationship.source, fileIds, blockIds, relationship.id, "source");
    if (relationship.resolved) assertCanonicalEndpoint(relationship.target, fileIds, blockIds, relationship.id, "target");
    else if (relationship.target) assertCanonicalEndpoint(relationship.target, fileIds, blockIds, relationship.id, "target");
  }
  return true;
}

export function listRelationshipsByType(project, type) {
  return buildCanonicalBlockGraph(project).relationships.filter((relationship) => relationship.type === type);
}

function structuralRelationship(fileId, sourceId, targetId, subtype, key) {
  return createTypedRelationship({
    id: `structural:${fileId}:${subtype}:${sourceId}:${key ?? ""}:${targetId}`,
    type: RELATIONSHIP_TYPES.STRUCTURAL,
    subtype,
    source: { kind: RELATIONSHIP_ENDPOINT_KINDS.BLOCK, id: sourceId, fileId },
    target: { kind: RELATIONSHIP_ENDPOINT_KINDS.BLOCK, id: targetId, fileId },
    key,
    metadata: { fileId }
  });
}


function assertCanonicalEndpoint(endpoint, fileIds, blockIds, relationshipId, role) {
  if (!endpoint) throw new Error(`Canonical relationship '${relationshipId}' is missing its ${role} endpoint.`);
  if (endpoint.kind === RELATIONSHIP_ENDPOINT_KINDS.FILE && !fileIds.has(endpoint.id)) {
    throw new Error(`Canonical relationship '${relationshipId}' references missing file '${endpoint.id}'.`);
  }
  if (endpoint.kind === RELATIONSHIP_ENDPOINT_KINDS.BLOCK && !blockIds.has(endpoint.id)) {
    throw new Error(`Canonical relationship '${relationshipId}' references missing block '${endpoint.id}'.`);
  }
  if (![RELATIONSHIP_ENDPOINT_KINDS.FILE, RELATIONSHIP_ENDPOINT_KINDS.BLOCK, RELATIONSHIP_ENDPOINT_KINDS.EXTERNAL].includes(endpoint.kind)) {
    throw new Error(`Canonical relationship '${relationshipId}' has unsupported endpoint kind '${endpoint.kind}'.`);
  }
}
