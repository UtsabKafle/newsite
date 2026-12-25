import { IndexedDbProjectStore } from "./indexeddb-project-store.js";

const INDEX_KEY = "nexora-vbp:projects";
const LAST_KEY = "nexora-vbp:last-project";
const PROJECT_PREFIX = "nexora-vbp:project:";

export class ProjectStorageError extends Error {
  constructor(code, message, cause = null) {
    super(message, cause ? { cause } : undefined);
    this.name = "ProjectStorageError";
    this.code = code;
  }
}

/**
 * Browser persistence facade.
 *
 * New standalone sessions use IndexedDB so project saves are transactional and
 * do not block the main thread with multi-megabyte JSON writes. Supplying a
 * storage object explicitly keeps the lightweight localStorage backend for
 * tests, embedded hosts, and older environments without IndexedDB.
 */
export class StandalonePersistenceAdapter {
  constructor(storage, { indexedDB = globalThis.indexedDB } = {}) {
    const explicitStorage = arguments.length > 0 && storage != null;
    const fallbackStorage = explicitStorage ? storage : safeLocalStorage();
    this.backend = !explicitStorage && indexedDB?.open
      ? new IndexedDbProjectStore(indexedDB, fallbackStorage)
      : new LocalStorageProjectStore(fallbackStorage);
  }

  async saveProject(project) {
    try {
      return await this.backend.saveProject(project);
    } catch (error) {
      throw normalizeStorageError(error, "save");
    }
  }

  async loadProject(projectId) {
    try {
      return await this.backend.loadProject(projectId);
    } catch (error) {
      throw normalizeStorageError(error, "load");
    }
  }

  async loadLastProject() {
    try {
      return await this.backend.loadLastProject();
    } catch (error) {
      throw normalizeStorageError(error, "load");
    }
  }

  async listProjects() {
    try {
      return await this.backend.listProjects();
    } catch (error) {
      throw normalizeStorageError(error, "list");
    }
  }

  async deleteProject(projectId) {
    try {
      return await this.backend.deleteProject(projectId);
    } catch (error) {
      throw normalizeStorageError(error, "delete");
    }
  }

  async estimateStorage() {
    if (!globalThis.navigator?.storage?.estimate) return null;
    try {
      const { usage = 0, quota = 0 } = await globalThis.navigator.storage.estimate();
      return { usage, quota, available: Math.max(0, quota - usage) };
    } catch {
      return null;
    }
  }
}

class LocalStorageProjectStore {
  constructor(storage) {
    if (!storage?.getItem || !storage?.setItem || !storage?.removeItem) {
      throw new ProjectStorageError("storage-unavailable", "Browser project storage is unavailable.");
    }
    this.storage = storage;
  }

  async saveProject(project) {
    const index = this.#readIndex();
    const metadata = projectMetadata(project);
    const next = [metadata, ...index.filter((item) => item.id !== project.id)]
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, 50);
    const projectKey = `${PROJECT_PREFIX}${project.id}`;
    const previous = {
      project: this.storage.getItem(projectKey),
      index: this.storage.getItem(INDEX_KEY),
      last: this.storage.getItem(LAST_KEY)
    };

    try {
      this.storage.setItem(projectKey, JSON.stringify(project));
      this.storage.setItem(INDEX_KEY, JSON.stringify(next));
      this.storage.setItem(LAST_KEY, project.id);
    } catch (error) {
      restoreStorageValue(this.storage, projectKey, previous.project);
      restoreStorageValue(this.storage, INDEX_KEY, previous.index);
      restoreStorageValue(this.storage, LAST_KEY, previous.last);
      throw error;
    }
    return metadata;
  }

  async loadProject(projectId) {
    const raw = this.storage.getItem(`${PROJECT_PREFIX}${projectId}`);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (error) {
      throw new ProjectStorageError("storage-corrupt", `Stored project '${projectId}' is corrupted. Export or remove the affected project before continuing.`, error);
    }
  }

  async loadLastProject() {
    const id = this.storage.getItem(LAST_KEY);
    return id ? this.loadProject(id) : null;
  }

  async listProjects() {
    return this.#readIndex();
  }

  async deleteProject(projectId) {
    this.storage.removeItem(`${PROJECT_PREFIX}${projectId}`);
    const next = this.#readIndex().filter((item) => item.id !== projectId);
    this.storage.setItem(INDEX_KEY, JSON.stringify(next));
    if (this.storage.getItem(LAST_KEY) === projectId) this.storage.removeItem(LAST_KEY);
  }

  #readIndex() {
    try {
      const parsed = JSON.parse(this.storage.getItem(INDEX_KEY) ?? "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
}

function normalizeStorageError(error, operation) {
  if (error instanceof ProjectStorageError) return error;
  if (error?.name === "QuotaExceededError" || error?.name === "NS_ERROR_DOM_QUOTA_REACHED") {
    return new ProjectStorageError("storage-full", "Project storage is full. Export a backup and remove older projects or free browser storage, then save again.", error);
  }
  if (error?.name === "SecurityError" || error?.name === "InvalidStateError") {
    return new ProjectStorageError("storage-unavailable", "Browser project storage is unavailable or blocked by privacy settings.", error);
  }
  return new ProjectStorageError("storage-failed", `Project storage could not ${operation} data: ${error?.message ?? error}`, error);
}

function restoreStorageValue(storage, key, value) {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  } catch {
    // Best effort rollback for the legacy fallback. IndexedDB is fully atomic.
  }
}

function safeLocalStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

function projectMetadata(project) {
  return {
    id: project.id,
    name: project.metadata?.name ?? "Untitled Project",
    kind: project.kind,
    updatedAt: project.metadata?.updatedAt ?? null,
    createdAt: project.metadata?.createdAt ?? null
  };
}
