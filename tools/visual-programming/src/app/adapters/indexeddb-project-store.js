const DB_NAME = "nexora-vbp";
const DB_VERSION = 1;
const PROJECT_STORE = "projects";
const META_STORE = "meta";
const LAST_PROJECT_KEY = "last-project";
const LEGACY_MIGRATION_KEY = "legacy-localstorage-migrated-v1";
const LEGACY_INDEX_KEY = "nexora-vbp:projects";
const LEGACY_LAST_KEY = "nexora-vbp:last-project";
const LEGACY_PROJECT_PREFIX = "nexora-vbp:project:";

export class IndexedDbProjectStore {
  constructor(indexedDB, legacyStorage = null) {
    if (!indexedDB?.open) throw new Error("IndexedDB is unavailable.");
    this.indexedDB = indexedDB;
    this.legacyStorage = legacyStorage;
    this.databasePromise = null;
    this.migrationPromise = null;
  }

  async saveProject(project) {
    const db = await this.#database();
    const transaction = db.transaction([PROJECT_STORE, META_STORE], "readwrite");
    transaction.objectStore(PROJECT_STORE).put(structuredClone(project));
    transaction.objectStore(META_STORE).put({ key: LAST_PROJECT_KEY, value: project.id });
    await transactionComplete(transaction);
    return projectMetadata(project);
  }

  async loadProject(projectId) {
    const db = await this.#database();
    const transaction = db.transaction(PROJECT_STORE, "readonly");
    const done = transactionComplete(transaction);
    const result = await requestResult(transaction.objectStore(PROJECT_STORE).get(projectId));
    await done;
    return result ?? null;
  }

  async loadLastProject() {
    const db = await this.#database();
    const transaction = db.transaction([PROJECT_STORE, META_STORE], "readonly");
    const done = transactionComplete(transaction);
    const meta = await requestResult(transaction.objectStore(META_STORE).get(LAST_PROJECT_KEY));
    if (!meta?.value) {
      await done;
      return null;
    }
    const project = await requestResult(transaction.objectStore(PROJECT_STORE).get(meta.value));
    await done;
    return project ?? null;
  }

  async listProjects() {
    const db = await this.#database();
    const transaction = db.transaction(PROJECT_STORE, "readonly");
    const done = transactionComplete(transaction);
    const projects = await requestResult(transaction.objectStore(PROJECT_STORE).getAll());
    await done;
    return projects
      .filter((project) => project?.id && project?.metadata)
      .map(projectMetadata)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, 50);
  }

  async deleteProject(projectId) {
    const db = await this.#database();
    const transaction = db.transaction([PROJECT_STORE, META_STORE], "readwrite");
    const done = transactionComplete(transaction);
    const metaStore = transaction.objectStore(META_STORE);
    const last = await requestResult(metaStore.get(LAST_PROJECT_KEY));
    transaction.objectStore(PROJECT_STORE).delete(projectId);
    if (last?.value === projectId) metaStore.delete(LAST_PROJECT_KEY);
    await done;
  }

  async #database() {
    if (!this.databasePromise) this.databasePromise = openDatabase(this.indexedDB);
    const db = await this.databasePromise;
    if (!this.migrationPromise) this.migrationPromise = this.#migrateLegacyStorage(db);
    await this.migrationPromise;
    return db;
  }

  async #migrateLegacyStorage(db) {
    if (!this.legacyStorage) return;
    const markerTransaction = db.transaction(META_STORE, "readonly");
    const markerDone = transactionComplete(markerTransaction);
    const marker = await requestResult(markerTransaction.objectStore(META_STORE).get(LEGACY_MIGRATION_KEY));
    await markerDone;
    if (marker?.value) return;

    const projects = [];
    let lastProjectId = null;
    try {
      const index = JSON.parse(this.legacyStorage.getItem(LEGACY_INDEX_KEY) ?? "[]");
      if (Array.isArray(index)) {
        for (const item of index.slice(0, 50)) {
          if (!item?.id) continue;
          const raw = this.legacyStorage.getItem(`${LEGACY_PROJECT_PREFIX}${item.id}`);
          if (!raw) continue;
          try {
            const project = JSON.parse(raw);
            if (project?.id) projects.push(project);
          } catch {
            // Ignore a corrupted legacy record; validated project loading will
            // continue from the remaining records.
          }
        }
      }
      lastProjectId = this.legacyStorage.getItem(LEGACY_LAST_KEY);
    } catch {
      // localStorage can be disabled by browser policy. Migration is best-effort.
    }

    const transaction = db.transaction([PROJECT_STORE, META_STORE], "readwrite");
    const projectStore = transaction.objectStore(PROJECT_STORE);
    const metaStore = transaction.objectStore(META_STORE);
    for (const project of projects) projectStore.put(project);
    if (lastProjectId && projects.some((project) => project.id === lastProjectId)) {
      metaStore.put({ key: LAST_PROJECT_KEY, value: lastProjectId });
    }
    metaStore.put({ key: LEGACY_MIGRATION_KEY, value: true });
    await transactionComplete(transaction);
  }
}

function openDatabase(indexedDB) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROJECT_STORE)) db.createObjectStore(PROJECT_STORE, { keyPath: "id" });
      if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE, { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB could not be opened."));
    request.onblocked = () => reject(new Error("IndexedDB upgrade is blocked by another open application tab."));
  });
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

function transactionComplete(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB transaction was aborted."));
    transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB transaction failed."));
  });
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
