/* ============================================================
   NEXORA · Offline state store
   Native IndexedDB persistence for potentially large offline workspaces.

   Existing localStorage data is migrated once and removed only after a
   successful IndexedDB write. If IndexedDB is unavailable, the legacy
   localStorage path remains a graceful fallback.

   No passwords, session cookies, tokens, or authentication material belong
   in this store.
   ============================================================ */
(function () {
  "use strict";

  var DB_NAME = "nexora-offline-v1";
  var DB_VERSION = 1;
  var STATE_STORE = "state";
  var QUEUE_STORE = "queue";
  var DEFAULT_KEYS = [
    "nexora-codelab-v1",
    "nexora-roboticlab-v1",
    "nexora-learn-v1",
    "nexora-community-posts-v1",
    "nexora-community-follows-v1",
    "nexora-community-saved-v1",
    "nexora-community-blocked-v1",
    "nexora-community-muted-v1"
  ];
  var memory = Object.create(null);
  var writes = Object.create(null);
  var revisions = Object.create(null);
  var dbPromise = null;
  var mode = "indexeddb";

  function clone(value) {
    if (value == null) return value;
    try { return JSON.parse(JSON.stringify(value)); } catch (e) { return value; }
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!("indexedDB" in window)) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE);
        if (!db.objectStoreNames.contains(QUEUE_STORE)) {
          var queue = db.createObjectStore(QUEUE_STORE, { keyPath: "id" });
          queue.createIndex("createdAt", "createdAt", { unique: false });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error("IndexedDB open failed")); };
      req.onblocked = function () { reject(new Error("IndexedDB upgrade blocked")); };
    }).catch(function (err) {
      mode = "localStorage-fallback";
      dbPromise = null;
      throw err;
    });
    return dbPromise;
  }

  function transaction(storeName, access, fn) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(storeName, access);
        var store = tx.objectStore(storeName);
        var result;
        try { result = fn(store); } catch (err) { try { tx.abort(); } catch (_) {} reject(err); return; }
        tx.oncomplete = function () { resolve(result); };
        tx.onerror = function () { reject(tx.error || new Error("IndexedDB transaction failed")); };
        tx.onabort = function () { reject(tx.error || new Error("IndexedDB transaction aborted")); };
      });
    });
  }

  function getState(key) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STATE_STORE, "readonly");
        var req = tx.objectStore(STATE_STORE).get(key);
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error || new Error("IndexedDB read failed")); };
      });
    });
  }

  // Serialize commits per key and capture the value at call time. A save's
  // promise must describe that save, not a later mutation of its input object.
  function sequence(key, fn) {
    var pending = (writes[key] || Promise.resolve()).then(fn, fn).catch(function () { return false; });
    writes[key] = pending;
    return pending;
  }

  function saveLegacy(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }

  function putState(key, value) {
    if (mode === "localStorage-fallback") return Promise.resolve(saveLegacy(key, value));
    return transaction(STATE_STORE, "readwrite", function (store) {
      store.put(value, key);
    }).then(function () {
      // A leftover fallback must not shadow a newer IndexedDB commit.
      try { localStorage.removeItem(key); }
      catch (e) { return false; }
      return true;
    }).catch(function () {
      mode = "localStorage-fallback";
      return saveLegacy(key, value);
    });
  }

  function readLegacy(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function hydrate(keys) {
    keys = keys || DEFAULT_KEYS;
    return Promise.all(keys.map(function (key) {
      var revision = revisions[key] || 0;
      return sequence(key, function () {
        // After a failed IndexedDB commit the existing localStorage fallback
        // is newer than IndexedDB. Migrate it FIRST, including after recovery.
        var legacy = readLegacy(key);
        return (legacy != null ? Promise.resolve(legacy) : getState(key)).then(function (stored) {
          if ((revisions[key] || 0) !== revision) return true; // a live write wins
          if (stored != null) memory[key] = clone(stored);
          return legacy != null ? putState(key, clone(legacy)) : true;
        }).catch(function () {
          mode = "localStorage-fallback";
          return false;
        });
      });
    }));
  }

  var readyPromise = hydrate(DEFAULT_KEYS);

  function readSync(key) {
    if (Object.prototype.hasOwnProperty.call(memory, key)) return clone(memory[key]);
    var legacy = readLegacy(key);
    if (legacy != null) memory[key] = clone(legacy);
    return clone(legacy);
  }

  function write(key, value) {
    var captured;
    try { captured = JSON.parse(JSON.stringify(value)); }
    catch (e) { return Promise.resolve(false); }
    revisions[key] = (revisions[key] || 0) + 1;
    memory[key] = clone(captured);
    // Boolean receipt: true only after a committed transaction or a
    // successful localStorage fallback. Quota/abort failures are not success.
    return sequence(key, function () { return putState(key, captured); });
  }

  function remove(key) {
    revisions[key] = (revisions[key] || 0) + 1;
    // Hide any legacy value immediately while older queued writes drain.
    memory[key] = null;
    return sequence(key, function () {
      try { localStorage.removeItem(key); } catch (e) { return false; }
      return transaction(STATE_STORE, "readwrite", function (store) { store.delete(key); })
        .then(function () { return true; }, function () { return false; });
    });
  }

  function clearUserState() {
    return Promise.all(DEFAULT_KEYS.map(remove));
  }

  function containsSensitiveKey(value) {
    if (!value || typeof value !== "object") return false;
    return Object.keys(value).some(function (key) {
      if (/password|passcode|token|authorization|cookie|secret|csrf/i.test(key)) return true;
      return containsSensitiveKey(value[key]);
    });
  }

  /* Queue architecture only. Current NEXORA local labs do not automatically
     sync to an undefined backend endpoint. Consumers may opt in explicitly. */
  function enqueueAction(action) {
    if (!action || typeof action !== "object") return Promise.reject(new Error("Queue action must be an object"));
    if (containsSensitiveKey(action)) return Promise.reject(new Error("Sensitive authentication data cannot be queued"));
    var item = clone(action);
    item.id = item.id || ("nxq-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8));
    item.createdAt = item.createdAt || Date.now();
    return transaction(QUEUE_STORE, "readwrite", function (store) { store.put(item); }).then(function () { return item; });
  }

  function listQueuedActions() {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(QUEUE_STORE, "readonly");
        var req = tx.objectStore(QUEUE_STORE).getAll();
        req.onsuccess = function () { resolve((req.result || []).sort(function (a, b) { return a.createdAt - b.createdAt; })); };
        req.onerror = function () { reject(req.error || new Error("Queue read failed")); };
      });
    });
  }

  function removeQueuedAction(id) {
    return transaction(QUEUE_STORE, "readwrite", function (store) { store.delete(id); });
  }

  window.NXOfflineStore = {
    ready: function () { return readyPromise; },
    hydrate: hydrate,
    readSync: readSync,
    write: write,
    remove: remove,
    clearUserState: clearUserState,
    enqueueAction: enqueueAction,
    listQueuedActions: listQueuedActions,
    removeQueuedAction: removeQueuedAction,
    mode: function () { return mode; },
    stateKeys: DEFAULT_KEYS.slice()
  };
})();
