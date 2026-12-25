import { EventBus } from "./event-bus.js";
import { HistoryManager, StateMutationCommand } from "./history-manager.js";

function clone(value) {
  return structuredClone(value);
}

export class ProjectStore {
  #state;
  #events = new EventBus();
  #transaction = null;

  constructor(initialState, { historyLimit = 150 } = {}) {
    this.#state = clone(initialState);
    this.history = new HistoryManager(historyLimit);
  }

  getState() {
    return this.#state;
  }

  subscribe(listener) {
    return this.#events.on("change", listener);
  }

  replaceState(nextState, { clearHistory = true, reason = "replace" } = {}) {
    this.#state = clone(nextState);
    if (clearHistory) this.history.clear();
    this.#emit(reason, false);
  }

  execute(label, mutator, { recordHistory = true, coalesceKey = null, coalesceWindow = 900 } = {}) {
    if (this.#transaction) {
      throw new Error("Cannot execute a command while a transaction is active.");
    }
    const before = this.#state;
    const draft = clone(before);
    mutator(draft);
    const semanticChange = new StateMutationCommand(label, before, draft, { coalesceKey, coalesceWindow });
    if (!semanticChange.patches.length) return false;
    touchProject(draft);
    this.#state = draft;
    if (recordHistory) this.history.push(new StateMutationCommand(label, before, draft, { coalesceKey, coalesceWindow }));
    this.#emit(label, recordHistory);
    return true;
  }

  mutateDerived(reason, mutator) {
    const before = this.#state;
    const draft = clone(before);
    mutator(draft);
    if (!new StateMutationCommand(reason, before, draft).patches.length) return false;
    this.#state = draft;
    this.#emit(reason, false, true);
    return true;
  }

  beginTransaction(label) {
    if (this.#transaction) throw new Error("A transaction is already active.");
    this.#transaction = { label, before: this.#state };
  }

  updateTransaction(mutator) {
    if (!this.#transaction) throw new Error("No active transaction.");
    const draft = clone(this.#state);
    mutator(draft);
    this.#state = draft;
    this.#emit(this.#transaction.label, false, false, true);
  }

  commitTransaction() {
    if (!this.#transaction) return false;
    const { label, before } = this.#transaction;
    this.#transaction = null;
    const semanticChange = new StateMutationCommand(label, before, this.#state);
    if (!semanticChange.patches.length) {
      this.#emit(`${label}:cancelled`, false);
      return false;
    }
    touchProject(this.#state);
    this.history.push(new StateMutationCommand(label, before, this.#state));
    this.#emit(label, true);
    return true;
  }

  cancelTransaction() {
    if (!this.#transaction) return;
    this.#state = this.#transaction.before;
    const label = this.#transaction.label;
    this.#transaction = null;
    this.#emit(`${label}:cancelled`, false);
  }

  undo() {
    if (this.#transaction) this.cancelTransaction();
    const result = this.history.undo(this.#state);
    if (!result.command) return false;
    this.#state = result.state;
    this.#emit(`Undo: ${result.command.label}`, false);
    return true;
  }

  redo() {
    if (this.#transaction) this.cancelTransaction();
    const result = this.history.redo(this.#state);
    if (!result.command) return false;
    this.#state = result.state;
    this.#emit(`Redo: ${result.command.label}`, false);
    return true;
  }

  #emit(reason, recorded, derived = false, transient = false) {
    this.#events.emit("change", {
      state: this.#state,
      reason,
      recorded,
      derived,
      transient,
      history: {
        canUndo: this.history.canUndo,
        canRedo: this.history.canRedo,
        undoLabel: this.history.undoLabel,
        redoLabel: this.history.redoLabel
      }
    });
  }
}

function touchProject(project) {
  if (!project?.metadata) return;
  project.metadata.updatedAt = new Date().toISOString();
}
