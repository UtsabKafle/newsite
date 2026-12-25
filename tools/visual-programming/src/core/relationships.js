import { createId } from "./ids.js";

export const RELATIONSHIP_TYPES = Object.freeze({
  STRUCTURAL: "STRUCTURAL",
  RESOURCE: "RESOURCE",
  REFERENCE: "REFERENCE",
  SELECTOR: "SELECTOR",
  EVENT: "EVENT",
  DEPENDENCY: "DEPENDENCY",
  IMPORT: "IMPORT"
});

export const RELATIONSHIP_RESOLUTION_STATUS = Object.freeze({
  RESOLVED: "resolved",
  UNRESOLVED: "unresolved",
  DYNAMIC: "dynamic",
  AMBIGUOUS: "ambiguous",
  EXTERNAL: "external",
  INVALID: "invalid"
});

export const RELATIONSHIP_CONFIDENCE = Object.freeze({
  HIGH: "high",
  MEDIUM: "medium",
  LOW: "low"
});

export const RELATIONSHIP_ENDPOINT_KINDS = Object.freeze({
  BLOCK: "block",
  FILE: "file",
  SOURCE_NODE: "source-node",
  EXTERNAL: "external",
  INVALID: "invalid"
});

const RELATIONSHIP_TYPE_VALUES = new Set(Object.values(RELATIONSHIP_TYPES));
const ENDPOINT_KIND_VALUES = new Set(Object.values(RELATIONSHIP_ENDPOINT_KINDS));

/**
 * Creates a typed logical relationship record. This is a normalized descriptor,
 * not a second persisted graph. Callers decide whether the relationship is
 * derived from blockState, source IR, or another canonical structure.
 */
export function createTypedRelationship({
  id = null,
  type,
  subtype = null,
  source,
  target = null,
  key = null,
  resolved = target !== null,
  metadata = {}
} = {}) {
  if (!RELATIONSHIP_TYPE_VALUES.has(type)) throw new Error(`Unsupported relationship type '${type ?? ""}'.`);
  const normalizedSource = normalizeRelationshipEndpoint(source, "Relationship source");
  const normalizedTarget = target === null || target === undefined
    ? null
    : normalizeRelationshipEndpoint(target, "Relationship target");
  if (resolved && !normalizedTarget) throw new Error("Resolved relationships require a target endpoint.");
  if (!isRecord(metadata)) throw new Error("Relationship metadata must be an object.");
  return {
    id: nonEmptyString(id) ? id : createId("relationship"),
    type,
    subtype: subtype === null || subtype === undefined ? null : String(subtype),
    source: normalizedSource,
    target: normalizedTarget,
    key: key === null || key === undefined ? null : String(key),
    resolved: Boolean(resolved),
    metadata: structuredClone(metadata)
  };
}

export function normalizeRelationshipEndpoint(endpoint, label = "Relationship endpoint") {
  if (!isRecord(endpoint)) throw new Error(`${label} must be an object.`);
  if (!ENDPOINT_KIND_VALUES.has(endpoint.kind)) throw new Error(`${label} has unsupported kind '${endpoint.kind ?? ""}'.`);
  if (!nonEmptyString(endpoint.id)) throw new Error(`${label} id must be a non-empty string.`);
  const normalized = { kind: endpoint.kind, id: endpoint.id };
  if (endpoint.fileId !== undefined && endpoint.fileId !== null) {
    if (!nonEmptyString(endpoint.fileId)) throw new Error(`${label} fileId must be a non-empty string when provided.`);
    normalized.fileId = endpoint.fileId;
  }
  return normalized;
}

export function isRelationshipType(value) {
  return RELATIONSHIP_TYPE_VALUES.has(value);
}

function nonEmptyString(value) {
  return typeof value === "string" && Boolean(value.trim());
}

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
