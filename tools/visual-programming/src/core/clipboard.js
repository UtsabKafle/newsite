import { createId } from "./ids.js";
import { collectDescendants, findPlacement, reorderRootsByPosition } from "./connection-engine.js";

const CLIPBOARD_VERSION = 2;
const SUPPORTED_VERSIONS = new Set([1, CLIPBOARD_VERSION]);

export function copyBlocks(blockState, selectedIds, { language = null } = {}) {
  const selected = new Set(selectedIds.filter((id) => blockState.nodes[id]));
  const rootSelections = [...selected].filter((id) => !hasSelectedAncestor(blockState, id, selected));
  const included = new Set();
  for (const id of rootSelections) {
    for (const descendant of collectDescendants(blockState, id)) included.add(descendant);
  }

  const nodes = {};
  for (const id of included) nodes[id] = structuredClone(blockState.nodes[id]);
  const inferredLanguage = language ?? inferPayloadLanguage(nodes);
  return {
    version: CLIPBOARD_VERSION,
    language: inferredLanguage,
    roots: rootSelections,
    nodes
  };
}

export function pasteBlocks(blockState, payload, { offsetX = 32, offsetY = 32, targetLanguage = null } = {}) {
  validateClipboardPayload(payload);
  const payloadLanguage = payload.language ?? inferPayloadLanguage(payload.nodes);
  if (targetLanguage && payloadLanguage && targetLanguage !== payloadLanguage) {
    throw new Error(`Cannot paste ${payloadLanguage.toUpperCase()} blocks into a ${targetLanguage.toUpperCase()} file.`);
  }
  if (targetLanguage) {
    const mismatched = Object.values(payload.nodes).find((node) => node?.language && node.language !== targetLanguage);
    if (mismatched) throw new Error(`Clipboard contains a ${mismatched.language.toUpperCase()} block that is incompatible with this file.`);
  }

  const idMap = new Map();
  for (const oldId of Object.keys(payload.nodes)) idMap.set(oldId, createId("block"));

  for (const [oldId, source] of Object.entries(payload.nodes)) {
    const copy = structuredClone(source);
    copy.id = idMap.get(oldId);
    copy.x = (Number.isFinite(copy.x) ? copy.x : 0) + offsetX;
    copy.y = (Number.isFinite(copy.y) ? copy.y : 0) + offsetY;
    copy.createdAt = new Date().toISOString();
    copy.nextId = copy.nextId ? idMap.get(copy.nextId) ?? null : null;
    for (const input of Object.values(copy.inputs ?? {})) {
      if (input.blockId) input.blockId = idMap.get(input.blockId) ?? null;
    }
    for (const roots of Object.values(copy.children ?? {})) {
      for (let index = 0; index < roots.length; index += 1) roots[index] = idMap.get(roots[index]);
    }
    blockState.nodes[copy.id] = copy;
  }

  const roots = payload.roots.map((id) => idMap.get(id)).filter(Boolean);
  for (const rootId of roots) {
    if (!blockState.roots.includes(rootId)) blockState.roots.push(rootId);
  }
  reorderRootsByPosition(blockState);
  return roots;
}

function hasSelectedAncestor(blockState, blockId, selected) {
  const visited = new Set([blockId]);
  let currentId = blockId;
  while (true) {
    const placement = findPlacement(blockState, currentId);
    if (!placement || placement.type === "root") return false;
    const parentId = placement.parentId;
    if (!parentId || visited.has(parentId)) return false;
    if (selected.has(parentId)) return true;
    visited.add(parentId);
    currentId = parentId;
  }
}

function inferPayloadLanguage(nodes) {
  const languages = new Set(Object.values(nodes ?? {}).map((node) => node?.language).filter(Boolean));
  if (languages.size > 1) throw new Error("Clipboard fragment mixes multiple block languages.");
  return languages.values().next().value ?? null;
}

function validateClipboardPayload(payload) {
  if (!payload || !SUPPORTED_VERSIONS.has(payload.version) || !Array.isArray(payload.roots) || !payload.nodes || typeof payload.nodes !== "object") {
    throw new Error("Clipboard data is not a valid NEXORA block fragment.");
  }
  const nodeIds = new Set(Object.keys(payload.nodes));
  if (!payload.roots.every((id) => typeof id === "string" && nodeIds.has(id))) {
    throw new Error("Clipboard fragment references a missing root block.");
  }
  for (const [id, node] of Object.entries(payload.nodes)) {
    if (!node || typeof node !== "object" || node.id !== id || typeof node.definitionId !== "string") {
      throw new Error("Clipboard fragment contains a malformed block.");
    }
  }
}
