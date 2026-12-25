const PHASE_KEYS = Object.freeze([
  "fileReadingMs",
  "parsingMs",
  "irGenerationMs",
  "blockCreationMs",
  "relationshipResolutionMs",
  "validationMs",
  "reportGenerationMs",
  "commitMs",
  "uiYieldMs"
]);

export function createImportPerformanceMetrics(seed = null) {
  const metrics = {
    version: 1,
    fileReadingMs: 0,
    parsingMs: 0,
    irGenerationMs: 0,
    blockCreationMs: 0,
    relationshipResolutionMs: 0,
    validationMs: 0,
    reportGenerationMs: 0,
    commitMs: 0,
    uiYieldMs: 0,
    filesRead: 0,
    filesParsed: 0,
    uiYields: 0,
    memory: {
      startBytes: null,
      peakBytes: null,
      endBytes: null
    }
  };
  if (seed && typeof seed === "object") {
    for (const key of PHASE_KEYS) metrics[key] = finiteNumber(seed[key]);
    metrics.filesRead = nonNegativeInteger(seed.filesRead);
    metrics.filesParsed = nonNegativeInteger(seed.filesParsed);
    metrics.uiYields = nonNegativeInteger(seed.uiYields);
    metrics.memory = {
      startBytes: finiteOrNull(seed.memory?.startBytes),
      peakBytes: finiteOrNull(seed.memory?.peakBytes),
      endBytes: finiteOrNull(seed.memory?.endBytes)
    };
  }
  sampleImportMemory(metrics, { initialize: true });
  return metrics;
}

export function importPerformanceNow() {
  if (typeof globalThis.performance?.now === "function") return globalThis.performance.now();
  return Date.now();
}

export function recordImportPhase(metrics, key, startedAt) {
  if (!metrics || !PHASE_KEYS.includes(key)) return 0;
  const elapsed = Math.max(0, importPerformanceNow() - startedAt);
  metrics[key] = finiteNumber(metrics[key]) + elapsed;
  sampleImportMemory(metrics);
  return elapsed;
}

export function incrementImportMetric(metrics, key, amount = 1) {
  if (!metrics) return;
  metrics[key] = finiteNumber(metrics[key]) + amount;
}

export function sampleImportMemory(metrics, { initialize = false } = {}) {
  if (!metrics?.memory) return null;
  const bytes = currentHeapBytes();
  if (!Number.isFinite(bytes)) return null;
  if (initialize && !Number.isFinite(metrics.memory.startBytes)) metrics.memory.startBytes = bytes;
  metrics.memory.peakBytes = Number.isFinite(metrics.memory.peakBytes) ? Math.max(metrics.memory.peakBytes, bytes) : bytes;
  metrics.memory.endBytes = bytes;
  return bytes;
}

export function finalizeImportPerformanceMetrics(metrics) {
  if (!metrics) return null;
  sampleImportMemory(metrics);
  const output = structuredClone(metrics);
  for (const key of PHASE_KEYS) output[key] = roundMs(output[key]);
  const start = finiteOrNull(output.memory?.startBytes);
  const peak = finiteOrNull(output.memory?.peakBytes);
  const end = finiteOrNull(output.memory?.endBytes);
  output.memory = {
    startBytes: start,
    peakBytes: peak,
    endBytes: end,
    peakDeltaBytes: start !== null && peak !== null ? Math.max(0, peak - start) : null,
    endDeltaBytes: start !== null && end !== null ? end - start : null
  };
  return output;
}

export async function yieldSourceImportControl(metrics, yieldControl) {
  const startedAt = importPerformanceNow();
  await yieldControl();
  if (metrics) {
    metrics.uiYields = nonNegativeInteger(metrics.uiYields) + 1;
    recordImportPhase(metrics, "uiYieldMs", startedAt);
  }
}

function currentHeapBytes() {
  const browserHeap = globalThis.performance?.memory?.usedJSHeapSize;
  if (Number.isFinite(browserHeap)) return browserHeap;
  if (typeof process !== "undefined" && typeof process.memoryUsage === "function") {
    const heap = process.memoryUsage()?.heapUsed;
    if (Number.isFinite(heap)) return heap;
  }
  return null;
}

function finiteNumber(value) {
  return Number.isFinite(value) ? Number(value) : 0;
}

function nonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0 ? value : 0;
}

function finiteOrNull(value) {
  return Number.isFinite(value) ? Number(value) : null;
}

function roundMs(value) {
  return Math.round(finiteNumber(value) * 100) / 100;
}
