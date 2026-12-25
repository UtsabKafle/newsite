import { RELATIONSHIP_ENDPOINT_KINDS } from "../core/relationships.js";

/**
 * Persists parser-produced relationship evidence alongside the canonical block
 * that came from the relationship's source IR node. The relationship remains
 * source provenance; project-level targets are derived later by the resolver.
 * This avoids a second persisted relationship graph while allowing save/reopen
 * to retain the static evidence needed for cross-file re-resolution.
 */
export function attachIntermediateRelationshipMetadata({ project, representation, graphResult } = {}) {
  if (!project?.files || !Array.isArray(representation?.relationships) || !graphResult?.sourceNodeToBlockId) {
    throw new Error("A project, intermediate representation, and graph result are required to attach relationship metadata.");
  }

  const blocksById = new Map();
  for (const file of project.files) {
    for (const block of Object.values(file.blockState?.nodes ?? {})) blocksById.set(block.id, block);
  }

  const grouped = new Map();
  for (const relationship of representation.relationships) {
    if (relationship?.source?.kind !== RELATIONSHIP_ENDPOINT_KINDS.SOURCE_NODE) continue;
    const blockId = graphResult.sourceNodeToBlockId[relationship.source.id];
    if (!blockId || !blocksById.has(blockId)) continue;
    if (!grouped.has(blockId)) grouped.set(blockId, []);
    grouped.get(blockId).push(sourceRelationshipEvidence(relationship));
  }

  for (const [blockId, relationships] of grouped) {
    const block = blocksById.get(blockId);
    block.sourceMetadata ??= {};
    block.sourceMetadata.relationships = relationships;
  }
  return grouped.size;
}

export function sourceRelationshipEvidence(relationship) {
  return {
    id: relationship.id,
    type: relationship.type,
    subtype: relationship.subtype ?? null,
    key: relationship.key ?? null,
    sourceNodeId: relationship.source?.id ?? null,
    resolved: Boolean(relationship.resolved),
    metadata: structuredClone(relationship.metadata ?? {})
  };
}
