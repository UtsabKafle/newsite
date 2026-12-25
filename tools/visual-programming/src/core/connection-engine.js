/** Single source of truth for the workspace grid. Matches the visible dot grid (see workspace.css). */
export const WORKSPACE_GRID = 20;

export function getActiveFile(project) {
  return project.files.find((file) => file.id === project.activeFileId) ?? null;
}

export function getFile(project, fileId) {
  return project.files.find((file) => file.id === fileId) ?? null;
}

export function producedType(definition) {
  if (definition.outputType) return definition.outputType;
  if (definition.stackable) return definition.connectionType ?? `${definition.language}.statement`;
  return null;
}

export function typeMatches(accepts, actual) {
  if (!actual || !accepts?.length) return false;
  if (accepts.includes("*") || accepts.includes(actual)) return true;

  const [actualLanguage, actualKind] = splitType(actual);
  for (const accepted of accepts) {
    const [acceptedLanguage, acceptedKind] = splitType(accepted);
    if (!acceptedLanguage || acceptedLanguage !== actualLanguage) continue;
    // A language expression is the safe dynamic/unknown supertype. It can accept
    // known semantic values, and can be used where a semantic value is expected
    // when static information is unavailable (for example a variable reference).
    if (acceptedKind === "expression" && actualKind !== "statement") return true;
    if (actualKind === "expression" && acceptedKind !== "statement") return true;
    if (acceptedKind === "iterable" && ["array", "list", "tuple", "set", "dictionary", "object", "string"].includes(actualKind)) return true;
    if (acceptedKind === "text" && actualKind === "string") return true;
  }
  return false;
}

function splitType(type) {
  const value = String(type);
  const index = value.indexOf(".");
  return index < 0 ? ["", value] : [value.slice(0, index), value.slice(index + 1)];
}

export function findPlacement(blockState, blockId) {
  const rootIndex = blockState.roots.indexOf(blockId);
  if (rootIndex >= 0) return { type: "root", index: rootIndex };

  for (const node of Object.values(blockState.nodes)) {
    if (node.nextId === blockId) return { type: "next", parentId: node.id };

    for (const [slotKey, rootIds] of Object.entries(node.children ?? {})) {
      const index = rootIds.indexOf(blockId);
      if (index >= 0) return { type: "slot", parentId: node.id, key: slotKey, index };
    }

    for (const [inputKey, input] of Object.entries(node.inputs ?? {})) {
      if (input.blockId === blockId) return { type: "input", parentId: node.id, key: inputKey };
    }
  }
  return null;
}

export function collectDescendants(blockState, blockId, { includeNext = true } = {}) {
  const output = new Set();
  const visit = (id) => {
    if (!id || output.has(id)) return;
    const node = blockState.nodes[id];
    if (!node) return;
    output.add(id);
    for (const input of Object.values(node.inputs ?? {})) visit(input.blockId);
    for (const roots of Object.values(node.children ?? {})) {
      for (const rootId of roots) visit(rootId);
    }
    if (includeNext) visit(node.nextId);
  };
  visit(blockId);
  return output;
}

/**
 * Derives the structural relationship model used by the visual workspace.
 *
 * This is intentionally derived from the existing block graph instead of being
 * stored as a second source of truth. Slot/input ownership defines containment;
 * nextId defines an explicit sequence connection. Canvas coordinates are never
 * consulted when deciding whether two blocks are related.
 */
export function deriveBlockRelationships(blockState) {
  const nodes = blockState?.nodes ?? {};
  const relationships = new Map(Object.keys(nodes).map((id) => [id, {
    id,
    parentId: null,
    childrenIds: [],
    previousSiblingId: null,
    nextSiblingId: null,
    connectedTo: null,
    connectionType: "detached",
    connectionKey: null,
    depth: 0,
    rootBlockId: id,
    attached: false
  }]));

  for (const node of Object.values(nodes)) {
    const current = relationships.get(node.id);
    if (!current) continue;
    if (node.nextId && relationships.has(node.nextId)) {
      current.nextSiblingId = node.nextId;
      const next = relationships.get(node.nextId);
      next.previousSiblingId = node.id;
    }
    for (const [slotKey, roots] of Object.entries(node.children ?? {})) {
      for (const childId of roots) {
        const child = relationships.get(childId);
        if (!child) continue;
        current.childrenIds.push(childId);
        if (!child.parentId) {
          child.parentId = node.id;
          child.connectedTo = node.id;
          child.connectionType = "slot";
          child.connectionKey = slotKey;
          child.attached = true;
        }
      }
    }
    for (const [inputKey, input] of Object.entries(node.inputs ?? {})) {
      const child = input?.blockId ? relationships.get(input.blockId) : null;
      if (!child) continue;
      current.childrenIds.push(child.id);
      if (!child.parentId) {
        child.parentId = node.id;
        child.connectedTo = node.id;
        child.connectionType = "input";
        child.connectionKey = inputKey;
        child.attached = true;
      }
    }
  }

  // Sequence placement is explicit in the graph. It does not make the previous
  // block a containment parent; it makes it the physical/ordered attachment.
  for (const relation of relationships.values()) {
    if (!relation.previousSiblingId) continue;
    relation.connectedTo = relation.previousSiblingId;
    relation.connectionType = "sequence";
    relation.connectionKey = null;
    relation.attached = true;
  }

  const visited = new Set();
  const visitFlow = (rootId, context, recursion = new Set()) => {
    let currentId = rootId;
    let previousId = null;
    const local = new Set();
    while (currentId && !local.has(currentId) && !recursion.has(currentId)) {
      local.add(currentId);
      const node = nodes[currentId];
      const relation = relationships.get(currentId);
      if (!node || !relation) break;

      relation.parentId = context.parentId;
      relation.depth = context.depth;
      relation.rootBlockId = context.rootBlockId;
      if (previousId) {
        relation.previousSiblingId = previousId;
        relation.connectedTo = previousId;
        relation.connectionType = "sequence";
        relation.connectionKey = null;
        relation.attached = true;
      } else if (context.parentId) {
        relation.connectedTo = context.parentId;
        relation.connectionType = context.connectionType;
        relation.connectionKey = context.connectionKey;
        relation.attached = true;
      } else {
        relation.connectedTo = null;
        relation.connectionType = "root";
        relation.connectionKey = null;
        relation.attached = false;
      }
      visited.add(currentId);

      const nextRecursion = new Set(recursion);
      nextRecursion.add(currentId);
      for (const [inputKey, input] of Object.entries(node.inputs ?? {})) {
        if (!input?.blockId || !nodes[input.blockId]) continue;
        visitFlow(input.blockId, {
          parentId: currentId,
          depth: context.depth + 1,
          rootBlockId: context.rootBlockId,
          connectionType: "input",
          connectionKey: inputKey
        }, nextRecursion);
      }
      for (const [slotKey, roots] of Object.entries(node.children ?? {})) {
        for (const childRootId of roots) {
          if (!nodes[childRootId]) continue;
          visitFlow(childRootId, {
            parentId: currentId,
            depth: context.depth + 1,
            rootBlockId: context.rootBlockId,
            connectionType: "slot",
            connectionKey: slotKey
          }, nextRecursion);
        }
      }

      previousId = currentId;
      currentId = node.nextId;
    }
  };

  for (const rootId of blockState?.roots ?? []) {
    if (!nodes[rootId]) continue;
    visitFlow(rootId, { parentId: null, depth: 0, rootBlockId: rootId, connectionType: "root", connectionKey: null });
  }

  // Corrupt/unreachable nodes still get a safe derived record. Keeping them
  // detached avoids inventing relationships from visual proximity.
  for (const id of Object.keys(nodes)) {
    if (visited.has(id)) continue;
    const relation = relationships.get(id);
    relation.parentId = null;
    relation.rootBlockId = id;
    relation.depth = 0;
    relation.connectedTo = relation.previousSiblingId;
    relation.connectionType = relation.previousSiblingId ? "sequence" : "detached";
    relation.attached = Boolean(relation.previousSiblingId);
  }

  return relationships;
}

/**
 * Returns the exact graph-connected movement subtree for a dragged block.
 * A source pulls its explicit next-flow chain plus nested slot/input children.
 * It never pulls a parent or a merely-nearby sibling/root.
 */
export function collectPhysicalSubtree(blockState, blockId) {
  const nodes = blockState?.nodes ?? {};
  const output = [];
  const seen = new Set();
  const visit = (id, driverId = null, relation = "source", key = null, distance = 0) => {
    if (!id || seen.has(id) || !nodes[id]) return;
    seen.add(id);
    output.push({ id, driverId, relation, key, distance });
    const node = nodes[id];
    for (const [inputKey, input] of Object.entries(node.inputs ?? {})) {
      visit(input?.blockId, id, "input", inputKey, distance + 1);
    }
    for (const [slotKey, roots] of Object.entries(node.children ?? {})) {
      for (const childRootId of roots) visit(childRootId, id, "slot", slotKey, distance + 1);
    }
    visit(node.nextId, id, "sequence", null, distance + 1);
  };
  visit(blockId);
  return output;
}

/**
 * Performs a structural-only integrity check for the File Canvas graph.
 *
 * This deliberately ignores source metadata, Knowledge Graph relationships,
 * and language semantics that do not affect physical attachment. The optional
 * focus set lets drag/drop validate only the structure it touched while still
 * scanning placements once so duplicate parents cannot be hidden elsewhere.
 */
export function validateStructuralIntegrity(blockState, registry, { focusIds = null } = {}) {
  const nodes = blockState?.nodes ?? {};
  const roots = Array.isArray(blockState?.roots) ? blockState.roots : [];
  const focus = focusIds == null ? null : new Set([...focusIds].filter((id) => typeof id === "string" && id));
  const relevant = (id) => !focus || focus.has(id);
  const issues = [];
  const placements = new Map();

  const addIssue = (code, message, blockId = null, ownerId = null, key = null) => {
    issues.push({ code, message, blockId, ownerId, key });
  };
  const recordPlacement = (id, placement, ownerId = null, key = null) => {
    if (!id) return;
    if (!nodes[id]) {
      if (relevant(ownerId) || relevant(id)) addIssue("broken-reference", `A structural connection references missing block '${id}'.`, id, ownerId, key);
      return;
    }
    const list = placements.get(id) ?? [];
    list.push({ placement, ownerId, key });
    placements.set(id, list);
  };

  const rootSeen = new Set();
  for (const id of roots) {
    if (rootSeen.has(id) && relevant(id)) addIssue("duplicate-root", `Block '${id}' appears more than once in the workspace roots.`, id, id);
    rootSeen.add(id);
    recordPlacement(id, "root", id);
  }

  for (const node of Object.values(nodes)) {
    if (!node?.id) continue;
    if (node.nextId) recordPlacement(node.nextId, "sequence", node.id);
    for (const [slotKey, childIds] of Object.entries(node.children ?? {})) {
      const seenChildren = new Set();
      for (const childId of childIds ?? []) {
        if (seenChildren.has(childId) && (relevant(node.id) || relevant(childId))) {
          addIssue("duplicate-slot-child", `Block '${childId}' appears more than once in slot '${slotKey}'.`, childId, node.id, slotKey);
        }
        seenChildren.add(childId);
        recordPlacement(childId, "slot", node.id, slotKey);
      }
    }
    for (const [inputKey, input] of Object.entries(node.inputs ?? {})) {
      if (input?.blockId) recordPlacement(input.blockId, "input", node.id, inputKey);
    }
  }

  const idsToCheck = focus ?? new Set(Object.keys(nodes));
  for (const id of idsToCheck) {
    if (!nodes[id]) {
      addIssue("missing-block", `Block '${id}' no longer exists.`, id);
      continue;
    }
    const list = placements.get(id) ?? [];
    if (!list.length) addIssue("orphan-block", `Block '${id}' has no structural placement or workspace root.`, id);
    else if (list.length > 1) addIssue("multiple-parents", `Block '${id}' has ${list.length} structural placements.`, id);
  }

  const ownersToCheck = new Set(idsToCheck);
  if (focus) {
    for (const [id, list] of placements) {
      if (!focus.has(id)) continue;
      for (const placement of list) if (placement.ownerId) ownersToCheck.add(placement.ownerId);
    }
  }

  for (const id of ownersToCheck) {
    const node = nodes[id];
    if (!node) continue;
    const definition = registry?.getBlock?.(node.definitionId) ?? null;
    if (!definition) {
      addIssue("unknown-block", `Block '${id}' has no available definition.`, id);
      continue;
    }

    if (node.nextId && nodes[node.nextId]) {
      const verdict = canConnect({ blockState, registry, sourceId: node.nextId, targetId: id, mode: "after" });
      if (!verdict.ok) addIssue("invalid-flow", verdict.reason, node.nextId, id);
    }

    const validSlots = new Set((definition.slots ?? []).map((slot) => slot.key));
    for (const [slotKey, childIds] of Object.entries(node.children ?? {})) {
      if ((childIds?.length ?? 0) && !validSlots.has(slotKey)) {
        addIssue("invalid-socket", `Block '${id}' uses unknown child socket '${slotKey}'.`, id, id, slotKey);
        continue;
      }
      for (const childId of childIds ?? []) {
        if (!nodes[childId]) continue;
        const verdict = canConnect({ blockState, registry, sourceId: childId, targetId: id, mode: "slot", key: slotKey });
        if (!verdict.ok) addIssue("invalid-slot", verdict.reason, childId, id, slotKey);
      }
    }

    const validInputs = new Set((definition.inputs ?? []).map((input) => input.key));
    for (const [inputKey, input] of Object.entries(node.inputs ?? {})) {
      if (input?.blockId && !validInputs.has(inputKey)) {
        addIssue("invalid-socket", `Block '${id}' uses unknown input socket '${inputKey}'.`, id, id, inputKey);
        continue;
      }
      if (!input?.blockId || !nodes[input.blockId]) continue;
      const verdict = canConnect({ blockState, registry, sourceId: input.blockId, targetId: id, mode: "input", key: inputKey });
      if (!verdict.ok) addIssue("invalid-input", verdict.reason, input.blockId, id, inputKey);
    }
  }

  const cycleStarts = focus ?? new Set(Object.keys(nodes));
  const visiting = new Set();
  const visited = new Set();
  const reportedCycles = new Set();
  const visitCycle = (id) => {
    if (!id || !nodes[id] || visited.has(id)) return;
    if (visiting.has(id)) {
      if (!reportedCycles.has(id)) addIssue("cycle", `A circular structural relationship was detected at block '${id}'.`, id);
      reportedCycles.add(id);
      return;
    }
    visiting.add(id);
    const node = nodes[id];
    for (const input of Object.values(node.inputs ?? {})) visitCycle(input?.blockId);
    for (const childIds of Object.values(node.children ?? {})) for (const childId of childIds ?? []) visitCycle(childId);
    visitCycle(node.nextId);
    visiting.delete(id);
    visited.add(id);
  };
  for (const id of cycleStarts) visitCycle(id);

  return { ok: issues.length === 0, issues };
}

/** Visual connector edges, derived from the graph for the File Canvas. */
export function listBlockConnectionEdges(blockState) {
  const nodes = blockState?.nodes ?? {};
  const edges = [];
  for (const node of Object.values(nodes)) {
    if (node.nextId && nodes[node.nextId]) {
      edges.push({ id: `sequence:${node.id}:${node.nextId}`, sourceId: node.id, targetId: node.nextId, type: "sequence", key: null });
    }
    for (const [slotKey, roots] of Object.entries(node.children ?? {})) {
      for (const childRootId of roots) {
        if (!nodes[childRootId]) continue;
        edges.push({ id: `slot:${node.id}:${slotKey}:${childRootId}`, sourceId: node.id, targetId: childRootId, type: "slot", key: slotKey });
      }
    }
    for (const [inputKey, input] of Object.entries(node.inputs ?? {})) {
      if (!input?.blockId || !nodes[input.blockId]) continue;
      edges.push({ id: `input:${node.id}:${inputKey}:${input.blockId}`, sourceId: node.id, targetId: input.blockId, type: "input", key: inputKey });
    }
  }
  return edges;
}

export function findTail(blockState, blockId) {
  let current = blockState.nodes[blockId];
  const seen = new Set();
  while (current?.nextId && !seen.has(current.id)) {
    seen.add(current.id);
    current = blockState.nodes[current.nextId];
  }
  return current ?? null;
}

export function detachBlock(blockState, blockId) {
  const placement = findPlacement(blockState, blockId);
  if (!placement) return null;

  switch (placement.type) {
    case "root":
      blockState.roots.splice(placement.index, 1);
      break;
    case "next":
      blockState.nodes[placement.parentId].nextId = null;
      break;
    case "slot":
      blockState.nodes[placement.parentId].children[placement.key].splice(placement.index, 1);
      break;
    case "input":
      blockState.nodes[placement.parentId].inputs[placement.key].blockId = null;
      break;
    default:
      break;
  }
  return placement;
}

export function addRoot(blockState, blockId, { x, y, reorder = true } = {}) {
  detachBlock(blockState, blockId);
  const node = blockState.nodes[blockId];
  if (!node) throw new Error(`Cannot add missing block '${blockId}' as root.`);
  if (Number.isFinite(x)) node.x = x;
  if (Number.isFinite(y)) node.y = y;
  if (!blockState.roots.includes(blockId)) blockState.roots.push(blockId);
  if (reorder) reorderRootsByPosition(blockState);
}

export function reorderRootsByPosition(blockState) {
  const originalIndex = new Map(blockState.roots.map((id, index) => [id, index]));
  blockState.roots = [...new Set(blockState.roots)].filter((id) => blockState.nodes[id]);
  blockState.roots.sort((leftId, rightId) => {
    const left = blockState.nodes[leftId];
    const right = blockState.nodes[rightId];
    const leftY = Number.isFinite(left?.y) ? left.y : 0;
    const rightY = Number.isFinite(right?.y) ? right.y : 0;
    if (Math.abs(leftY - rightY) > WORKSPACE_GRID / 2) return leftY - rightY;
    const leftX = Number.isFinite(left?.x) ? left.x : 0;
    const rightX = Number.isFinite(right?.x) ? right.x : 0;
    if (leftX !== rightX) return leftX - rightX;
    return (originalIndex.get(leftId) ?? 0) - (originalIndex.get(rightId) ?? 0);
  });
  return blockState.roots;
}

export function placementContextFor(blockState, registry, blockId, seen = new Set()) {
  if (!blockId || seen.has(blockId)) return null;
  seen.add(blockId);
  const block = blockState.nodes[blockId];
  if (!block) return null;
  const placement = findPlacement(blockState, blockId);
  if (!placement || placement.type === "root") return `${block.language}.root`;
  if (placement.type === "next") return placementContextFor(blockState, registry, placement.parentId, seen);
  if (placement.type === "slot") {
    const parent = blockState.nodes[placement.parentId];
    const parentDefinition = parent ? registry.getBlock(parent.definitionId) : null;
    const slotDefinition = parentDefinition?.slots.find((slot) => slot.key === placement.key);
    return slotDefinition?.context ?? `${block.language}.slot:${parentDefinition?.id ?? "unknown"}:${placement.key}`;
  }
  return null;
}

export function placementAllows(definition, context) {
  if (!definition?.placementContexts?.length || !context) return true;
  return definition.placementContexts.includes(context);
}

function flowChain(blockState, sourceId) {
  const ids = [];
  const seen = new Set();
  let currentId = sourceId;
  while (currentId && !seen.has(currentId)) {
    seen.add(currentId);
    ids.push(currentId);
    currentId = blockState.nodes[currentId]?.nextId ?? null;
  }
  return ids;
}

function validateFlowForContext({ blockState, registry, sourceId, context, accepts = null }) {
  for (const id of flowChain(blockState, sourceId)) {
    const block = blockState.nodes[id];
    const definition = block ? registry.getBlock(block.definitionId) : null;
    if (!block || !definition) return { ok: false, reason: "A block definition is unavailable." };
    if (!definition.stackable) return { ok: false, reason: "Only statement blocks can join a flow." };
    if (!placementAllows(definition, context)) {
      return { ok: false, reason: `${definition.displayName} cannot be placed in this part of the program.` };
    }
    if (accepts?.length && !typeMatches(accepts, producedType(definition))) {
      return { ok: false, reason: `This slot does not accept ${producedType(definition) ?? "that block type"}.` };
    }
  }
  return { ok: true, reason: "" };
}

export function canConnect({ blockState, registry, sourceId, targetId, mode, key }) {
  const source = blockState.nodes[sourceId];
  const target = blockState.nodes[targetId];
  if (!source || !target) return { ok: false, reason: "A block is missing." };
  if (sourceId === targetId) return { ok: false, reason: "A block cannot connect to itself." };
  if (source.language !== target.language) return { ok: false, reason: "Blocks must use the same language." };

  const descendants = collectDescendants(blockState, sourceId);
  if (descendants.has(targetId)) return { ok: false, reason: "This connection would create a cycle." };

  const sourceDefinition = registry.getBlock(source.definitionId);
  const targetDefinition = registry.getBlock(target.definitionId);
  if (!sourceDefinition || !targetDefinition) return { ok: false, reason: "A block definition is unavailable." };

  if (mode === "after") {
    if (sourceDefinition.standaloneRoot || targetDefinition.standaloneRoot) {
      return { ok: false, reason: `${sourceDefinition.standaloneRoot ? sourceDefinition.displayName : targetDefinition.displayName} must remain a standalone root.` };
    }
    if (!sourceDefinition.stackable || !targetDefinition.stackable) {
      return { ok: false, reason: "Only statement blocks can join a flow." };
    }
    const context = placementContextFor(blockState, registry, targetId);
    return validateFlowForContext({ blockState, registry, sourceId, context });
  }

  if (mode === "slot") {
    const slot = targetDefinition.slots.find((candidate) => candidate.key === key);
    if (!slot) return { ok: false, reason: "The target slot does not exist." };
    const actualType = producedType(sourceDefinition);
    if (!sourceDefinition.stackable || !typeMatches(slot.accepts, actualType)) {
      return { ok: false, reason: `This slot does not accept ${actualType ?? "that block type"}.` };
    }
    const context = slot.context ?? `${target.language}.slot:${targetDefinition.id}:${key}`;
    return validateFlowForContext({ blockState, registry, sourceId, context, accepts: slot.accepts });
  }

  if (mode === "input") {
    const input = targetDefinition.inputs.find((candidate) => candidate.key === key);
    if (!input) return { ok: false, reason: "The target input does not exist." };
    const actualType = producedType(sourceDefinition);
    if (!sourceDefinition.outputType || !typeMatches(input.accepts, actualType)) {
      return { ok: false, reason: `This input does not accept ${actualType ?? "that block type"}.` };
    }
    if (source.nextId) return { ok: false, reason: "A value block with a flow connection cannot be used as an input." };
    return { ok: true, reason: "" };
  }

  return { ok: false, reason: "Unknown connection mode." };
}

/**
 * Validates whether a block definition that does not exist in the graph yet
 * could connect to an existing target. This is used by library drag previews,
 * quick-add, and click-to-add so every insertion path follows the same rules.
 */
export function canDefinitionConnect({ blockState, registry, sourceDefinition, targetId, mode, key }) {
  const target = blockState?.nodes?.[targetId];
  const targetDefinition = target ? registry.getBlock(target.definitionId) : null;
  if (!sourceDefinition || !targetDefinition) return { ok: false, reason: "A block definition is unavailable." };
  if (sourceDefinition.language !== targetDefinition.language) return { ok: false, reason: "Blocks must use the same language." };

  if (mode === "after") {
    if (sourceDefinition.standaloneRoot || targetDefinition.standaloneRoot) {
      return { ok: false, reason: `${sourceDefinition.standaloneRoot ? sourceDefinition.displayName : targetDefinition.displayName} must remain a standalone root.` };
    }
    if (!sourceDefinition.stackable || !targetDefinition.stackable) {
      return { ok: false, reason: "Only statement blocks can join a flow." };
    }
    const context = placementContextFor(blockState, registry, targetId);
    if (!placementAllows(sourceDefinition, context)) {
      return { ok: false, reason: `${sourceDefinition.displayName} cannot be placed in this part of the program.` };
    }
    return { ok: true, reason: "" };
  }

  if (mode === "slot") {
    const slot = targetDefinition.slots.find((candidate) => candidate.key === key);
    if (!slot) return { ok: false, reason: "The target slot does not exist." };
    const actualType = producedType(sourceDefinition);
    if (!sourceDefinition.stackable || !typeMatches(slot.accepts, actualType)) {
      return { ok: false, reason: `This slot does not accept ${actualType ?? "that block type"}.` };
    }
    const context = slot.context ?? `${target.language}.slot:${targetDefinition.id}:${key}`;
    if (!placementAllows(sourceDefinition, context)) {
      return { ok: false, reason: `${sourceDefinition.displayName} cannot be placed in this part of the program.` };
    }
    return { ok: true, reason: "" };
  }

  if (mode === "input") {
    const input = targetDefinition.inputs.find((candidate) => candidate.key === key);
    if (!input) return { ok: false, reason: "The target input does not exist." };
    const actualType = producedType(sourceDefinition);
    return sourceDefinition.outputType && typeMatches(input.accepts, actualType)
      ? { ok: true, reason: "" }
      : { ok: false, reason: `This input does not accept ${actualType ?? "that block type"}.` };
  }

  return { ok: false, reason: "Unknown connection mode." };
}

/**
 * Picks the most natural connection point on a selected block for a newly
 * chosen library block. Empty typed inputs win for value blocks, then empty
 * container slots, then an existing compatible slot, then the statement flow.
 * Occupied inputs are deliberately not replaced by a simple library "+" click.
 */
export function findPreferredConnectionTarget({ blockState, registry, sourceDefinition, targetId }) {
  const target = blockState?.nodes?.[targetId];
  const targetDefinition = target ? registry.getBlock(target.definitionId) : null;
  if (!sourceDefinition || !targetDefinition) return null;

  for (const input of targetDefinition.inputs) {
    if (target.inputs?.[input.key]?.blockId) continue;
    const verdict = canDefinitionConnect({ blockState, registry, sourceDefinition, targetId, mode: "input", key: input.key });
    if (verdict.ok) return { mode: "input", targetId, key: input.key, index: null };
  }

  const compatibleSlots = [];
  for (const slot of targetDefinition.slots) {
    const verdict = canDefinitionConnect({ blockState, registry, sourceDefinition, targetId, mode: "slot", key: slot.key });
    if (!verdict.ok) continue;
    const roots = target.children?.[slot.key] ?? [];
    compatibleSlots.push({ mode: "slot", targetId, key: slot.key, index: roots.length, empty: roots.length === 0 });
  }
  const slotTarget = compatibleSlots.find((candidate) => candidate.empty) ?? compatibleSlots[0];
  if (slotTarget) {
    const { empty, ...targetWithoutHint } = slotTarget;
    return targetWithoutHint;
  }

  const afterVerdict = canDefinitionConnect({ blockState, registry, sourceDefinition, targetId, mode: "after" });
  if (afterVerdict.ok) return { mode: "after", targetId, key: null, index: null };

  return null;
}

/**
 * Chooses a natural target for a block that already exists on the canvas.
 *
 * This mirrors findPreferredConnectionTarget(), but validates with canConnect()
 * so canvas-to-canvas drags use the same semantic rules as library drags. It is
 * intentionally conservative with inputs: a smart block-level drop never
 * replaces an already-connected value unless the value being moved is already
 * connected to that exact input.
 */
export function findPreferredExistingConnectionTarget({ blockState, registry, sourceId, targetId }) {
  const source = blockState?.nodes?.[sourceId];
  const target = blockState?.nodes?.[targetId];
  const targetDefinition = target ? registry.getBlock(target.definitionId) : null;
  if (!source || !targetDefinition || sourceId === targetId) return null;

  for (const input of targetDefinition.inputs) {
    const connectedId = target.inputs?.[input.key]?.blockId ?? null;
    if (connectedId && connectedId !== sourceId) continue;
    const verdict = canConnect({ blockState, registry, sourceId, targetId, mode: "input", key: input.key });
    if (verdict.ok) return { mode: "input", targetId, key: input.key, index: null };
  }

  const compatibleSlots = [];
  for (const slot of targetDefinition.slots) {
    const verdict = canConnect({ blockState, registry, sourceId, targetId, mode: "slot", key: slot.key });
    if (!verdict.ok) continue;
    const roots = target.children?.[slot.key] ?? [];
    const sourceIndex = roots.indexOf(sourceId);
    const effectiveLength = sourceIndex >= 0 ? roots.length - 1 : roots.length;
    compatibleSlots.push({
      mode: "slot",
      targetId,
      key: slot.key,
      index: Math.max(0, effectiveLength),
      empty: effectiveLength === 0
    });
  }
  const slotTarget = compatibleSlots.find((candidate) => candidate.empty) ?? compatibleSlots[0];
  if (slotTarget) {
    const { empty, ...targetWithoutHint } = slotTarget;
    return targetWithoutHint;
  }

  const afterVerdict = canConnect({ blockState, registry, sourceId, targetId, mode: "after" });
  if (afterVerdict.ok) return { mode: "after", targetId, key: null, index: null };

  return null;
}

export function connectAfter({ blockState, registry, sourceId, targetId }) {
  const verdict = canConnect({ blockState, registry, sourceId, targetId, mode: "after" });
  if (!verdict.ok) throw new Error(verdict.reason);
  detachBlock(blockState, sourceId);
  const target = blockState.nodes[targetId];
  const oldNext = target.nextId;
  target.nextId = sourceId;
  const tail = findTail(blockState, sourceId);
  if (tail && tail.id !== targetId) tail.nextId = oldNext;
}

export function connectInside({ blockState, registry, sourceId, targetId, slotKey, index = null }) {
  const verdict = canConnect({ blockState, registry, sourceId, targetId, mode: "slot", key: slotKey });
  if (!verdict.ok) throw new Error(verdict.reason);
  detachBlock(blockState, sourceId);
  const roots = blockState.nodes[targetId].children[slotKey];
  if (Number.isInteger(index) && index >= 0 && index <= roots.length) roots.splice(index, 0, sourceId);
  else roots.push(sourceId);
}

export function connectInput({ blockState, registry, sourceId, targetId, inputKey, fallbackPosition }) {
  const verdict = canConnect({ blockState, registry, sourceId, targetId, mode: "input", key: inputKey });
  if (!verdict.ok) throw new Error(verdict.reason);
  detachBlock(blockState, sourceId);

  const targetInput = blockState.nodes[targetId].inputs[inputKey];
  const replacedId = targetInput.blockId;
  targetInput.blockId = sourceId;

  if (replacedId && blockState.nodes[replacedId]) {
    const replaced = blockState.nodes[replacedId];
    replaced.x = fallbackPosition?.x ?? replaced.x;
    replaced.y = fallbackPosition?.y ?? replaced.y;
    if (!blockState.roots.includes(replacedId)) blockState.roots.push(replacedId);
    reorderRootsByPosition(blockState);
  }
  return replacedId;
}

export function disconnectToRoot(blockState, blockId, position) {
  const node = blockState.nodes[blockId];
  if (!node) return false;
  detachBlock(blockState, blockId);
  node.x = position?.x ?? node.x;
  node.y = position?.y ?? node.y;
  if (!blockState.roots.includes(blockId)) blockState.roots.push(blockId);
  reorderRootsByPosition(blockState);
  return true;
}

export function deleteBlock(blockState, blockId) {
  const node = blockState.nodes[blockId];
  if (!node) return [];
  const placement = findPlacement(blockState, blockId);
  const nextId = node.nextId;

  if (placement?.type === "root") {
    if (nextId) {
      const next = blockState.nodes[nextId];
      if (next) {
        next.x = node.x;
        next.y = node.y;
        blockState.roots.splice(placement.index, 1, nextId);
      } else {
        blockState.roots.splice(placement.index, 1);
      }
    } else {
      blockState.roots.splice(placement.index, 1);
    }
  } else if (placement?.type === "next") {
    blockState.nodes[placement.parentId].nextId = nextId;
  } else if (placement?.type === "slot") {
    const roots = blockState.nodes[placement.parentId].children[placement.key];
    if (nextId) roots.splice(placement.index, 1, nextId);
    else roots.splice(placement.index, 1);
  } else if (placement?.type === "input") {
    blockState.nodes[placement.parentId].inputs[placement.key].blockId = null;
  }

  node.nextId = null;
  const removed = [...collectDescendants(blockState, blockId, { includeNext: false })];
  for (const id of removed) delete blockState.nodes[id];
  return removed;
}

export function moveRoots(blockState, rootIds, deltaX, deltaY, { snap = false, gridSize = WORKSPACE_GRID, reorder = true } = {}) {
  for (const id of rootIds) {
    if (!blockState.roots.includes(id)) continue;
    const node = blockState.nodes[id];
    if (!node) continue;
    const nextX = node.x + deltaX;
    const nextY = node.y + deltaY;
    node.x = snap ? Math.round(nextX / gridSize) * gridSize : nextX;
    node.y = snap ? Math.round(nextY / gridSize) * gridSize : nextY;
  }
  if (reorder) reorderRootsByPosition(blockState);
}

export function listReachable(blockState) {
  const reachable = new Set();
  const visit = (id) => {
    if (!id || reachable.has(id)) return;
    const node = blockState.nodes[id];
    if (!node) return;
    reachable.add(id);
    for (const input of Object.values(node.inputs ?? {})) visit(input.blockId);
    for (const roots of Object.values(node.children ?? {})) roots.forEach(visit);
    visit(node.nextId);
  };
  blockState.roots.forEach(visit);
  return reachable;
}
