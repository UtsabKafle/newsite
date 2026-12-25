import { createId } from "../core/ids.js";
import { assertSafeProjectFilePath } from "../core/project-paths.js";
import { createImportPerformanceMetrics, importPerformanceNow, incrementImportMetric, recordImportPhase, sampleImportMemory } from "./import-performance.js";

export const SOURCE_IMPORT_SESSION_VERSION = 1;

export const SOURCE_IMPORT_ACCEPT = ".html,.htm,.css,.js,.mjs,.cjs,.py";

export const SOURCE_IMPORT_LIMITS = Object.freeze({
  maxFiles: 160,
  maxFileBytes: 5 * 1024 * 1024,
  maxTotalBytes: 20 * 1024 * 1024
});

const EXTENSION_TO_LANGUAGE = Object.freeze({
  ".html": "html",
  ".htm": "html",
  ".css": "css",
  ".js": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".py": "python"
});

/**
 * Classifies source files by extension only. Content-based parsing or language
 * guessing intentionally does not happen at this ingestion boundary.
 */
export function detectSourceLanguage(path) {
  const extension = sourceExtension(path);
  return EXTENSION_TO_LANGUAGE[extension] ?? null;
}

export function sourceExtension(path) {
  const normalized = String(path ?? "").trim().toLowerCase();
  const basename = normalized.split("/").pop() ?? "";
  const index = basename.lastIndexOf(".");
  return index > 0 ? basename.slice(index) : "";
}

/**
 * Reads a browser File/File-like selection into one inert project-level import
 * session. This module never parses, evaluates, executes, or generates blocks.
 */
export async function createSourceImportSession(fileList, options = {}) {
  const selected = normalizeFileList(fileList);
  const performanceMetrics = options.performanceMetrics ?? createImportPerformanceMetrics();
  const onProgress = typeof options.onProgress === "function" ? options.onProgress : null;
  const limits = normalizeLimits(options);
  const session = {
    version: SOURCE_IMPORT_SESSION_VERSION,
    id: nonEmptyString(options.id) ? options.id.trim() : createId("source_import"),
    targetProjectId: nonEmptyString(options.targetProjectId) ? options.targetProjectId.trim() : null,
    createdAt: nonEmptyString(options.createdAt) ? options.createdAt : new Date().toISOString(),
    files: [],
    detectedLanguages: [],
    projectRoot: "",
    relationships: [],
    warnings: [],
    errors: [],
    stats: {
      selectedFiles: selected.length,
      acceptedFiles: 0,
      rejectedFiles: 0,
      totalBytes: 0
    },
    ready: false,
    performance: performanceMetrics
  };

  if (!selected.length) {
    addError(session, "no-files", "No source files were selected.");
    finalizeSession(session);
    return session;
  }

  if (selected.length > limits.maxFiles) {
    addError(session, "too-many-files", `Select at most ${limits.maxFiles} source files at a time.`);
  }

  const seenPaths = new Set();
  let acceptedBytes = 0;

  const candidates = selected.slice(0, limits.maxFiles);
  for (let index = 0; index < candidates.length; index += 1) {
    const file = candidates[index];
    const validation = validateFileObject(file, index);
    if (!validation.ok) {
      addError(session, validation.code, validation.message, validation.details);
      continue;
    }

    let path;
    try {
      path = normalizeSourcePath(relativePathForFile(file));
    } catch (error) {
      addError(session, "invalid-path", error.message, { name: file.name });
      continue;
    }

    const extension = sourceExtension(path);
    const language = detectSourceLanguage(path);
    const details = { name: file.name, path };

    if (!language) {
      addError(session, "unsupported-extension", `“${path}” is not a supported source file. Choose HTML, CSS, JavaScript, or Python source.`, details);
      continue;
    }
    if (seenPaths.has(path)) {
      addError(session, "duplicate-path", `“${path}” appears more than once. Each imported source path must be unique.`, details);
      continue;
    }
    seenPaths.add(path);

    if (file.size === 0) {
      addError(session, "empty-file", `“${path}” is empty and cannot be imported.`, details);
      continue;
    }
    if (file.size > limits.maxFileBytes) {
      addError(session, "file-too-large", `“${path}” is too large. Source files must be ${formatBytes(limits.maxFileBytes)} or smaller.`, details);
      continue;
    }
    if (acceptedBytes + file.size > limits.maxTotalBytes) {
      addError(session, "session-too-large", `The selected source set exceeds the ${formatBytes(limits.maxTotalBytes)} import limit.`, details);
      continue;
    }

    let source;
    const readStartedAt = importPerformanceNow();
    try {
      source = await file.text();
      recordImportPhase(performanceMetrics, "fileReadingMs", readStartedAt);
      incrementImportMetric(performanceMetrics, "filesRead");
      onProgress?.({ phase: "reading", completed: index + 1, total: candidates.length, path });
    } catch {
      recordImportPhase(performanceMetrics, "fileReadingMs", readStartedAt);
      addError(session, "unreadable-file", `“${path}” could not be read. Choose the file again or check its permissions.`, details);
      continue;
    }
    if (typeof source !== "string") {
      addError(session, "unreadable-file", `“${path}” did not provide readable text content.`, details);
      continue;
    }
    if (!source.trim()) {
      addError(session, "empty-file", `“${path}” contains no source code and cannot be imported.`, details);
      continue;
    }

    acceptedBytes += file.size;
    session.files.push({
      id: createId("source_file"),
      name: file.name,
      path,
      relativePath: path,
      extension,
      language,
      size: file.size,
      source
    });
  }

  addDuplicateFilenameWarnings(session);
  finalizeSession(session);
  sampleImportMemory(performanceMetrics);
  return session;
}

export function assertSourceImportSession(session) {
  if (!session || typeof session !== "object" || Array.isArray(session)) throw new Error("Source import session must be an object.");
  if (session.version !== SOURCE_IMPORT_SESSION_VERSION) throw new Error(`Unsupported source import session version '${session.version}'.`);
  if (!nonEmptyString(session.id)) throw new Error("Source import session id must be a non-empty string.");
  if (!Array.isArray(session.files) || !Array.isArray(session.detectedLanguages) || !Array.isArray(session.relationships)) throw new Error("Source import session collections are malformed.");
  if (!Array.isArray(session.warnings) || !Array.isArray(session.errors)) throw new Error("Source import session diagnostics are malformed.");
  const paths = new Set();
  for (const file of session.files) {
    if (!file || typeof file !== "object" || Array.isArray(file)) throw new Error("Source import session contains a malformed file.");
    if (!nonEmptyString(file.id) || !nonEmptyString(file.name) || !nonEmptyString(file.path)) throw new Error("Source import session file identity is malformed.");
    if (paths.has(file.path)) throw new Error(`Duplicate source import path '${file.path}'.`);
    paths.add(file.path);
    if (detectSourceLanguage(file.path) !== file.language) throw new Error(`Source import file '${file.path}' has an invalid language classification.`);
    if (!Number.isFinite(file.size) || file.size < 0) throw new Error(`Source import file '${file.path}' has an invalid size.`);
    if (typeof file.source !== "string") throw new Error(`Source import file '${file.path}' source must be text.`);
  }
  return true;
}

function normalizeFileList(fileList) {
  if (fileList == null) return [];
  if (Array.isArray(fileList)) return [...fileList];
  if (typeof fileList[Symbol.iterator] === "function") return Array.from(fileList);
  if (Number.isInteger(fileList.length) && fileList.length >= 0) return Array.from({ length: fileList.length }, (_, index) => fileList[index]);
  return [fileList];
}

function normalizeLimits(options) {
  const maxFiles = positiveInteger(options.maxFiles) ? options.maxFiles : SOURCE_IMPORT_LIMITS.maxFiles;
  const maxFileBytes = positiveInteger(options.maxFileBytes) ? options.maxFileBytes : SOURCE_IMPORT_LIMITS.maxFileBytes;
  const maxTotalBytes = positiveInteger(options.maxTotalBytes) ? options.maxTotalBytes : SOURCE_IMPORT_LIMITS.maxTotalBytes;
  return { maxFiles, maxFileBytes, maxTotalBytes };
}

function validateFileObject(file, index) {
  if (!file || typeof file !== "object" || Array.isArray(file)) {
    return { ok: false, code: "invalid-file", message: `Selected item ${index + 1} is not a valid file.` };
  }
  if (!nonEmptyString(file.name)) {
    return { ok: false, code: "invalid-file", message: `Selected item ${index + 1} does not have a valid file name.` };
  }
  if (!Number.isFinite(file.size) || file.size < 0) {
    return { ok: false, code: "invalid-file", message: `“${file.name}” has an invalid file size.`, details: { name: file.name } };
  }
  if (typeof file.text !== "function") {
    return { ok: false, code: "invalid-file", message: `“${file.name}” cannot be read as a browser File.`, details: { name: file.name } };
  }
  return { ok: true };
}

function relativePathForFile(file) {
  return nonEmptyString(file.webkitRelativePath) ? file.webkitRelativePath : file.name;
}

function normalizeSourcePath(value) {
  const raw = String(value ?? "").trim().replaceAll("\\", "/");
  if (!raw) throw new Error("A selected source file has no usable path.");
  try {
    return assertSafeProjectFilePath(raw, { label: `Source path “${raw}”` });
  } catch (error) {
    throw new Error(error.message);
  }
}

function addDuplicateFilenameWarnings(session) {
  const byName = new Map();
  for (const file of session.files) {
    const key = file.name.toLowerCase();
    if (!byName.has(key)) byName.set(key, { name: file.name, paths: [] });
    byName.get(key).paths.push(file.path);
  }
  for (const { name, paths } of byName.values()) {
    if (paths.length < 2) continue;
    session.warnings.push({
      code: "duplicate-filename",
      message: `The filename “${name}” appears at multiple paths. Relative paths will be preserved.`,
      paths: [...paths]
    });
  }
}

function finalizeSession(session) {
  session.detectedLanguages = [...new Set(session.files.map((file) => file.language))];
  session.projectRoot = commonProjectRoot(session.files.map((file) => file.path));
  session.stats.acceptedFiles = session.files.length;
  session.stats.rejectedFiles = Math.max(0, session.stats.selectedFiles - session.files.length);
  session.stats.totalBytes = session.files.reduce((total, file) => total + file.size, 0);
  session.ready = session.files.length > 0 && session.errors.length === 0;
  assertSourceImportSession(session);
}

function commonProjectRoot(paths) {
  if (!paths.length) return "";
  const directorySegments = paths.map((path) => path.split("/").slice(0, -1));
  if (directorySegments.some((segments) => !segments.length)) return "";
  const first = directorySegments[0];
  const common = [];
  for (let index = 0; index < first.length; index += 1) {
    const segment = first[index];
    if (!directorySegments.every((segments) => segments[index] === segment)) break;
    common.push(segment);
  }
  return common.join("/");
}

function addError(session, code, message, details = {}) {
  session.errors.push({ code, message, ...details });
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} bytes`;
}

function positiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

function nonEmptyString(value) {
  return typeof value === "string" && Boolean(value.trim());
}
