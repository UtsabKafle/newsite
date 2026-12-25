import { createId } from "../core/ids.js";

export const DEFAULT_PYTHON_RUNTIME_URL = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.mjs";

export class PythonRuntime {
  constructor(hostElement) {
    this.hostElement = hostElement;
    this.iframe = null;
    this.channel = null;
    this.onMessage = null;
    this.boundMessage = (event) => this.#handleMessage(event);
    globalThis.addEventListener("message", this.boundMessage);
  }

  run(source, { runtimeUrl = DEFAULT_PYTHON_RUNTIME_URL, sourceMap = null, trace = true, onMessage }) {
    this.stop();
    const trustedRuntimeUrl = trustedPythonRuntimeUrl(runtimeUrl);
    this.channel = createId("python-runtime");
    this.onMessage = onMessage;
    this.iframe = document.createElement("iframe");
    this.iframe.className = "nx-runtime-frame nx-runtime-frame--hidden";
    this.iframe.title = "Isolated Python runtime";
    this.iframe.setAttribute("sandbox", "allow-scripts allow-modals");
    this.iframe.setAttribute("referrerpolicy", "no-referrer");
    this.iframe.srcdoc = buildPythonRunner({ channel: this.channel, runtimeUrl: trustedRuntimeUrl, source, traceLines: trace ? traceLinesFromSourceMap(sourceMap) : {} });
    this.hostElement.append(this.iframe);
  }

  stop() {
    this.iframe?.remove();
    this.iframe = null;
    this.channel = null;
    this.onMessage = null;
  }

  destroy() {
    this.stop();
    globalThis.removeEventListener("message", this.boundMessage);
  }

  #handleMessage(event) {
    if (!this.iframe || event.source !== this.iframe.contentWindow) return;
    if (!event.data || event.data.channel !== this.channel) return;
    this.onMessage?.(event.data);
  }
}

export function trustedPythonRuntimeUrl(runtimeUrl, baseUrl = globalThis.location?.href ?? "http://localhost/") {
  const candidate = String(runtimeUrl || DEFAULT_PYTHON_RUNTIME_URL).trim();
  let parsed;
  try {
    parsed = new URL(candidate, baseUrl);
  } catch {
    throw new Error("The Python runtime URL is invalid.");
  }
  if (parsed.href === DEFAULT_PYTHON_RUNTIME_URL) return parsed.href;
  let base;
  try { base = new URL(baseUrl); } catch { base = null; }
  const sameOrigin = base && ["http:", "https:"].includes(parsed.protocol) && parsed.origin === base.origin;
  if (!sameOrigin) throw new Error("Custom Python runtimes must be served from the same origin as the editor. The pinned Pyodide runtime remains available by default.");
  if (!/pyodide(?:\.min)?\.(?:m?js)$/i.test(parsed.pathname)) throw new Error("A custom Python runtime must point to a Pyodide JavaScript module.");
  return parsed.href;
}

function traceLinesFromSourceMap(sourceMap) {
  const output = {};
  const entries = sourceMap instanceof Map ? sourceMap.values() : Object.values(sourceMap ?? {});
  for (const entry of entries) {
    if (!entry || entry.kind !== "statement" || !Number.isInteger(entry.startLine) || !entry.blockId) continue;
    output[String(entry.startLine)] ??= entry.blockId;
  }
  return output;
}

export function buildPythonRunner({ channel, runtimeUrl, source, traceLines = {} }) {
  const payload = JSON.stringify({ channel, runtimeUrl, source, traceLines }).replaceAll("<", "\\u003c");
  const runtimeOrigin = new URL(runtimeUrl).origin;
  const originSource = runtimeOrigin === "null" ? "" : ` ${runtimeOrigin}`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' https:${originSource}; connect-src https:${originSource}; worker-src blob:; child-src blob:"></head><body><script type="module">
const config = ${payload};
const send = (type, detail = {}) => parent.postMessage({ channel: config.channel, type, ...detail }, "*");
globalThis.__nxPyTrace = (blockId) => send("trace", { blockId: String(blockId || "") });
try {
  send("loading");
  const module = await import(config.runtimeUrl);
  const baseUrl = config.runtimeUrl.slice(0, config.runtimeUrl.lastIndexOf("/") + 1);
  const pyodide = await module.loadPyodide({ indexURL: baseUrl, stdout: (text) => send("stdout", { text }), stderr: (text) => send("stderr", { text }) });
  pyodide.setStdin?.({
    stdin: () => {
      send("stdin", { message: "Python is waiting for input." });
      return globalThis.prompt("Python input") ?? "";
    },
    isatty: true
  });
  send("ready");
  const started = performance.now();
  const guardedSource = [
    "import sys, time",
    "from js import __nxPyTrace",
    "__nx_trace_lines = " + JSON.stringify(config.traceLines),
    "__nx_started = time.monotonic()",
    "__nx_steps = 0",
    "def __nx_trace(frame, event, arg):",
    "    global __nx_steps",
    "    if event == 'line' and frame.f_code.co_filename == '<nexora>':",
    "        __nx_steps += 1",
    "        __nx_block = __nx_trace_lines.get(str(frame.f_lineno))",
    "        if __nx_block:",
    "            __nxPyTrace(__nx_block)",
    "        if __nx_steps > 250000 or time.monotonic() - __nx_started > 8:",
    "            raise RuntimeError('Execution stopped: the program exceeded the safe runtime limit. Check loop conditions or recursion.')",
    "    return __nx_trace",
    "sys.settrace(__nx_trace)",
    "__nx_code = compile(" + JSON.stringify(config.source) + ", '<nexora>', 'exec')",
    "exec(__nx_code, globals())",
    "sys.settrace(None)"
  ].join("\\n");
  const result = await pyodide.runPythonAsync(guardedSource);
  send("complete", { result: result == null ? "" : String(result), durationMs: Math.round((performance.now() - started) * 10) / 10 });
} catch (error) {
  send("error", { message: error?.stack || error?.message || String(error) });
}
<\/script></body></html>`;
}
