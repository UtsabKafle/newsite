function clone(value) {
  return structuredClone(value);
}

/**
 * Stores only changed paths rather than complete project snapshots. Arrays are
 * treated atomically because block/root ordering is semantically meaningful.
 */
export class StateMutationCommand {
  constructor(label, before, after, { coalesceKey = null, coalesceWindow = 900 } = {}) {
    this.label = label;
    this.patches = diffState(before, after);
    this.coalesceKey = coalesceKey;
    this.coalesceWindow = coalesceWindow;
    this.timestamp = Date.now();
  }

  undo(currentState) {
    return applyPatches(currentState, this.patches, "before");
  }

  redo(currentState) {
    return applyPatches(currentState, this.patches, "after");
  }

  canCoalesce(next) {
    return Boolean(
      this.coalesceKey &&
      next?.coalesceKey === this.coalesceKey &&
      next.timestamp - this.timestamp <= Math.max(this.coalesceWindow, next.coalesceWindow ?? 0)
    );
  }

  coalesce(next) {
    const merged = new Map(this.patches.map((patch) => [pathKey(patch.path), patch]));
    for (const nextPatch of next.patches) {
      const key = pathKey(nextPatch.path);
      const previous = merged.get(key);
      if (!previous) {
        merged.set(key, clonePatch(nextPatch));
        continue;
      }
      previous.afterExists = nextPatch.afterExists;
      previous.after = nextPatch.afterExists ? clone(nextPatch.after) : undefined;
      if (patchIsNoop(previous)) merged.delete(key);
    }
    this.patches = [...merged.values()];
    this.label = next.label;
    this.timestamp = next.timestamp;
  }

  get estimatedBytes() {
    try { return JSON.stringify(this.patches).length; } catch { return 0; }
  }
}

export class HistoryManager {
  #undo = [];
  #redo = [];

  constructor(limit = 150) {
    this.limit = limit;
  }

  push(command) {
    if (!command?.patches?.length) return;
    const previous = this.#undo.at(-1);
    if (previous?.canCoalesce?.(command)) {
      previous.coalesce(command);
      this.#redo.length = 0;
      return;
    }
    this.#undo.push(command);
    if (this.#undo.length > this.limit) this.#undo.shift();
    this.#redo.length = 0;
  }

  undo(currentState) {
    const command = this.#undo.pop();
    if (!command) return { state: currentState, command: null };
    this.#redo.push(command);
    return { state: command.undo(currentState), command };
  }

  redo(currentState) {
    const command = this.#redo.pop();
    if (!command) return { state: currentState, command: null };
    this.#undo.push(command);
    return { state: command.redo(currentState), command };
  }

  clear() {
    this.#undo.length = 0;
    this.#redo.length = 0;
  }

  get canUndo() { return this.#undo.length > 0; }
  get canRedo() { return this.#redo.length > 0; }
  get undoLabel() { return this.#undo.at(-1)?.label ?? ""; }
  get redoLabel() { return this.#redo.at(-1)?.label ?? ""; }
  get estimatedBytes() { return [...this.#undo, ...this.#redo].reduce((sum, command) => sum + (command.estimatedBytes ?? 0), 0); }
}

function diffState(before, after, path = [], patches = []) {
  if (Object.is(before, after)) return patches;
  if (Array.isArray(before) || Array.isArray(after)) {
    if (!deepEqual(before, after)) patches.push(makePatch(path, true, before, true, after));
    return patches;
  }
  const beforeObject = isRecord(before);
  const afterObject = isRecord(after);
  if (beforeObject && afterObject) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    for (const key of keys) {
      const beforeExists = Object.hasOwn(before, key);
      const afterExists = Object.hasOwn(after, key);
      if (!beforeExists || !afterExists) {
        patches.push(makePatch(path.concat(key), beforeExists, before?.[key], afterExists, after?.[key]));
        continue;
      }
      diffState(before[key], after[key], path.concat(key), patches);
    }
    return patches;
  }
  if (!deepEqual(before, after)) patches.push(makePatch(path, true, before, true, after));
  return patches;
}

function applyPatches(currentState, patches, side) {
  let state = clone(currentState);
  const ordered = side === "before" ? [...patches].reverse() : patches;
  for (const patch of ordered) {
    const exists = side === "before" ? patch.beforeExists : patch.afterExists;
    const value = side === "before" ? patch.before : patch.after;
    if (!patch.path.length) {
      state = exists ? clone(value) : undefined;
      continue;
    }
    let target = state;
    for (let index = 0; index < patch.path.length - 1; index += 1) {
      const key = patch.path[index];
      if (!isRecord(target[key]) && !Array.isArray(target[key])) target[key] = {};
      target = target[key];
    }
    const key = patch.path.at(-1);
    if (exists) target[key] = clone(value);
    else delete target[key];
  }
  return state;
}

function makePatch(path, beforeExists, before, afterExists, after) {
  return {
    path: [...path],
    beforeExists,
    before: beforeExists ? clone(before) : undefined,
    afterExists,
    after: afterExists ? clone(after) : undefined
  };
}

function clonePatch(patch) {
  return makePatch(patch.path, patch.beforeExists, patch.before, patch.afterExists, patch.after);
}

function patchIsNoop(patch) {
  if (patch.beforeExists !== patch.afterExists) return false;
  if (!patch.beforeExists) return true;
  return deepEqual(patch.before, patch.after);
}

function pathKey(path) {
  return JSON.stringify(path);
}

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  try { return JSON.stringify(a) === JSON.stringify(b); } catch { return false; }
}
