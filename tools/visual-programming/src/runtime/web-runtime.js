import { createId } from "../core/ids.js";
import { normalizeProjectPath, resolveProjectReference } from "../core/site-graph.js";

export class WebRuntime {
  constructor() {
    this.channel = null;
    this.iframe = null;
    this.onMessage = null;
    this.boundMessage = (event) => this.#handleMessage(event);
    globalThis.addEventListener("message", this.boundMessage);
  }

  run(project, iframe, onMessage, { trace = false } = {}) {
    this.stop();
    this.iframe = iframe;
    this.onMessage = onMessage;
    this.channel = createId("runtime");
    iframe.setAttribute("sandbox", "allow-scripts allow-forms");
    iframe.setAttribute("referrerpolicy", "no-referrer");
    iframe.srcdoc = buildWebDocument(project, { channel: this.channel, bridge: true, trace });
    return this.channel;
  }

  stop() {
    if (this.iframe) this.iframe.srcdoc = "<!doctype html><title>Stopped</title>";
    this.channel = null;
    this.iframe = null;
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

export function buildWebDocument(project, { channel = "standalone", bridge = false, trace = false } = {}) {
  const activeFile = project.files.find((file) => file.id === project.activeFileId);
  const htmlFile = activeFile?.language === "html" ? activeFile : project.files.find((file) => file.language === "html");
  let html = htmlFile?.generatedSource?.trim() || "<!doctype html><html><head></head><body></body></html>";
  const filesByPath = new Map(project.files.map((file) => [normalizeProjectPath(file.path), file]));
  const sourcePath = htmlFile?.path ?? "index.html";

  html = html.replace(/<link\b[^>]*>/gi, (tag) => {
    const rel = attributeValue(tag, "rel");
    const href = attributeValue(tag, "href");
    if (!href || !/\bstylesheet\b/i.test(rel)) return tag;
    const resolved = resolveProjectReference(sourcePath, href);
    const target = resolved.kind === "internal" ? filesByPath.get(resolved.path) : null;
    if (!target || target.language !== "css") return tag;
    return `<style data-nexora-file="${htmlAttribute(target.path)}">${target.generatedSource ?? ""}</style>`;
  });

  const scriptDescriptors = [];
  const deferredScripts = [];
  let scriptIndex = 0;
  html = html.replace(/<script\b[^>]*\bsrc\s*=\s*["'][^"']+["'][^>]*>\s*<\/script>/gi, (tag) => {
    const src = attributeValue(tag, "src");
    const resolved = resolveProjectReference(sourcePath, src);
    const target = resolved.kind === "internal" ? filesByPath.get(resolved.path) : null;
    if (!target || target.language !== "javascript") return tag;

    const index = scriptIndex++;
    const marker = `/*__NEXORA_PROJECT_SCRIPT_START_${index}__*/`;
    const source = escapeClosingScript(target.generatedSource ?? "");
    const guardedSource = instrumentLoopGuards(source);
    const runtimeSource = trace ? instrumentExecutionTrace(guardedSource, target.generatedSourceMap) : guardedSource;
    const inline = `<script data-nexora-file="${htmlAttribute(target.path)}">${marker}globalThis.__nexoraLoopSteps=0;${runtimeSource}\n//# sourceURL=nexora-project/${encodeURIComponent(target.path)}\n</script>`;
    scriptDescriptors.push({ marker, path: target.path, lineCount: Math.max(1, String(target.generatedSource ?? "").split("\n").length) });

    // An inline script ignores the HTML `defer` attribute. To keep Preview faithful
    // to the exported external-script behavior, defer-linked project files execute
    // at the end of parsing, in document order, before DOMContentLoaded.
    if (hasHtmlAttribute(tag, "defer")) {
      const placeholder = `<!--__NEXORA_DEFERRED_SCRIPT_${index}__-->`;
      deferredScripts.push({ placeholder, inline });
      return placeholder;
    }
    return inline;
  });

  if (deferredScripts.length) {
    const scripts = deferredScripts.map(({ inline }) => inline).join("");
    html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${scripts}</body>`) : `${html}${scripts}`;
    for (const { placeholder } of deferredScripts) html = html.replace(placeholder, "");
  }

  const bridgeScript = bridge ? `<script>${escapeClosingScript(runtimeBridge(channel))}</script>` : "";
  const allowNetworkAccess = project.settings?.allowNetworkAccess === true;
  const networkSources = allowNetworkAccess ? " https:" : "";
  const connectSource = allowNetworkAccess ? "https:" : "'none'";
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:${networkSources}; style-src 'unsafe-inline'${networkSources}; script-src 'unsafe-inline'${networkSources}; connect-src ${connectSource}; font-src data:${networkSources}; media-src data:${networkSources}; form-action 'none'; base-uri 'none'">`;
  const additions = `${csp}${bridgeScript}`;
  html = /<head\b[^>]*>/i.test(html) ? html.replace(/<head\b[^>]*>/i, (match) => `${match}${additions}`) : html.replace(/<html\b[^>]*>/i, (match) => `${match}<head>${additions}</head>`);

  const runtimeLocations = scriptDescriptors.map((descriptor) => {
    const markerOffset = html.indexOf(descriptor.marker);
    const startLine = markerOffset >= 0 ? countLines(html.slice(0, markerOffset)) : 1;
    return { path: descriptor.path, startLine, endLine: startLine + descriptor.lineCount - 1 };
  });
  html = html.replaceAll("__NEXORA_PROJECT_SCRIPTS__", JSON.stringify(runtimeLocations));
  for (const descriptor of scriptDescriptors) html = html.replace(descriptor.marker, "");
  return html;
}

const PREVIEW_DEVICES = Object.freeze([
  { group: "Desktop", name: "Desktop", detail: "Responsive", w: "100%", h: "100%" },
  { group: "Phones", name: "iPhone SE", detail: "375 × 667", w: "375", h: "667" },
  { group: "Phones", name: "iPhone 14", detail: "390 × 844", w: "390", h: "844" },
  { group: "Phones", name: "iPhone 15 Pro Max", detail: "430 × 932", w: "430", h: "932" },
  { group: "Phones", name: "Pixel 7", detail: "412 × 915", w: "412", h: "915" },
  { group: "Phones", name: "Galaxy S8", detail: "360 × 740", w: "360", h: "740" },
  { group: "Tablets", name: "iPad Mini", detail: "768 × 1024", w: "768", h: "1024" },
  { group: "Tablets", name: "iPad Air", detail: "820 × 1180", w: "820", h: "1180" },
  { group: "Tablets", name: "iPad Pro 11", detail: "834 × 1194", w: "834", h: "1194" }
]);

export function buildPreviewShell({ title = "Preview", documentSource = "" } = {}) {
  // Standalone tab chrome: a device toolbar around the learner page. The page
  // itself renders untouched inside a sandboxed inner frame that is resized
  // per device, so device switching never modifies learner output.
  const safeTitle = String(title).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const embedded = JSON.stringify(String(documentSource)).replaceAll("<", "\\u003c");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title>
<style>
  * { box-sizing: border-box; }
  html, body { height: 100%; }
  body { margin: 0; display: grid; grid-template-rows: 48px minmax(0, 1fr); background: #101013; color: #f5f5f7; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
  .pv-bar { display: flex; align-items: center; gap: 0.6rem; min-width: 0; padding: 0 0.8rem; border-bottom: 1px solid rgba(255, 255, 255, 0.1); background: #1c1c1e; }
  .pv-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.78rem; font-weight: 650; }
  .pv-device-pick { display: flex; align-items: center; gap: 0.45rem; margin-left: auto; min-width: 0; }
  .pv-device-pick label { color: #aeaeb2; font-size: 0.68rem; font-weight: 600; white-space: nowrap; }
  .pv-device-select { max-width: 250px; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 8px; background: rgba(255, 255, 255, 0.06); color: #f5f5f7; font-size: 0.7rem; font-weight: 600; padding: 0.32rem 0.5rem; outline: none; cursor: pointer; }
  .pv-device-select:focus-visible { border-color: #8583f2; box-shadow: 0 0 0 2px rgba(133, 131, 242, 0.35); }
  .pv-device-select optgroup, .pv-device-select option { background: #1c1c1e; color: #f5f5f7; }
  .pv-size { color: #aeaeb2; font-size: 0.66rem; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .pv-stage { display: flex; justify-content: center; min-height: 0; overflow: auto; padding: 14px; }
  .pv-frame { width: 100%; max-width: 100%; height: 100%; min-height: 0; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 10px; background: #fff; }
</style>
</head>
<body>
<header class="pv-bar">
  <span class="pv-title">${safeTitle}</span>
  <div class="pv-device-pick">
    <label for="pv-device">Device</label>
    <select class="pv-device-select" id="pv-device" aria-label="Preview device with real screen size">
      ${["Desktop", "Phones", "Tablets"].map((group) => `<optgroup label="${group}">${
        PREVIEW_DEVICES.filter((device) => device.group === group).map((device) => `<option value="${device.w}x${device.h}" data-size="${device.detail}"${device.name === "Desktop" ? " selected" : ""}>${device.name} · ${device.detail}</option>`).join("")
      }</optgroup>`).join("")}
    </select>
    <span class="pv-size" id="pv-size">Responsive</span>
  </div>
</header>
<main class="pv-stage">
  <iframe class="pv-frame" id="pv-frame" title="Learner project preview" sandbox="allow-scripts allow-forms" referrerpolicy="no-referrer"></iframe>
</main>
<script>
(() => {
  const frame = document.getElementById("pv-frame");
  frame.srcdoc = ${embedded};
  const select = document.getElementById("pv-device");
  const size = document.getElementById("pv-size");
  const applyDevice = () => {
    const option = select.selectedOptions[0];
    const [rawWidth = "100%", rawHeight = "100%"] = String(select.value).split("x");
    const toLength = (value) => String(value).endsWith("%") ? value : value + "px";
    frame.style.width = toLength(rawWidth);
    frame.style.height = toLength(rawHeight);
    if (size) size.textContent = (option && option.dataset.size) || "Responsive";
  };
  select.addEventListener("change", applyDevice);
  applyDevice();
})();
</script>
</body>
</html>`;
}

function runtimeBridge(channel) {
  return `
(() => {
  const channel = ${JSON.stringify(channel)};
  const projectScripts = __NEXORA_PROJECT_SCRIPTS__;
  const send = (type, payload = {}) => parent.postMessage({ channel, type, ...payload }, "*");
  const safe = (value) => {
    try {
      if (typeof value === "string") return value;
      if (value instanceof Error) return value.stack || value.message;
      return JSON.stringify(value, (_key, item) => typeof item === "bigint" ? String(item) : item);
    } catch {
      return String(value);
    }
  };
  let traceCount = 0;
  globalThis.__nexoraTrace = (blockId) => {
    traceCount += 1;
    if (traceCount <= 2000) send("trace", { blockId: String(blockId || ""), sequence: traceCount });
  };
  for (const level of ["log", "info", "warn", "error"]) {
    const original = console[level].bind(console);
    console[level] = (...args) => {
      send("console", { level, args: args.map(safe) });
      original(...args);
    };
  }
  addEventListener("error", (event) => {
    const line = Number(event.lineno) || 0;
    const location = locateProjectSource(event.filename, line);
    send("error", {
      message: event.message,
      filename: event.filename,
      line,
      column: Number(event.colno) || 0,
      projectFile: location?.path ?? null,
      sourceLine: location?.line ?? null
    });
  });
  addEventListener("unhandledrejection", (event) => {
    const stackLocation = extractStackLocation(safe(event.reason));
    send("error", { message: safe(event.reason), projectFile: stackLocation?.path ?? null, sourceLine: stackLocation?.line ?? null });
  });
  addEventListener("DOMContentLoaded", () => send("ready", { title: document.title }));
  send("boot");

  function locateProjectSource(filename, line) {
    const name = String(filename || "");
    const sourceMatch = name.match(/nexora-project\\/([^?#]+)/);
    if (sourceMatch) {
      let path = sourceMatch[1];
      try { path = decodeURIComponent(path); } catch {}
      const known = projectScripts.find((item) => item.path === path);
      return known ? { path, line: Math.max(1, line) } : null;
    }
    const known = [...projectScripts].reverse().find((item) => line >= item.startLine && line <= item.endLine + 3);
    return known ? { path: known.path, line: Math.max(1, line - known.startLine + 1) } : null;
  }
  function extractStackLocation(stack) {
    const match = String(stack || "").match(/nexora-project\\/([^:?#]+):(\\d+)(?::\\d+)?/);
    if (!match) return null;
    let path = match[1];
    try { path = decodeURIComponent(path); } catch {}
    return { path, line: Number(match[2]) };
  }
})();`;
}

function hasHtmlAttribute(tag, name) {
  const source = String(tag);
  const attributePattern = /\s+([^\s=/>]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/g;
  let match;
  while ((match = attributePattern.exec(source))) {
    if (String(match[1]).toLowerCase() === String(name).toLowerCase()) return true;
  }
  return false;
}

function attributeValue(tag, name) {
  const match = String(tag).match(new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, "i"));
  return match?.[2] ?? "";
}

function htmlAttribute(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function instrumentLoopGuards(source) {
  const guard = ` if ((globalThis.__nexoraLoopSteps = (globalThis.__nexoraLoopSteps || 0) + 1) > 250000) throw new Error("Execution stopped: a loop exceeded the safe iteration limit.");`;
  return String(source).split("\n").map((line) => {
    const trimmed = line.trimStart();
    if (!(trimmed.startsWith("for (") || trimmed.startsWith("while ("))) return line;
    const brace = line.indexOf("{");
    if (brace < 0) return line;
    return `${line.slice(0, brace + 1)}${guard}${line.slice(brace + 1)}`;
  }).join("\n");
}

function instrumentExecutionTrace(source, sourceMap) {
  const lines = String(source).split("\n");
  const byLine = new Map();
  for (const entry of Object.values(sourceMap ?? {})) {
    if (!entry || entry.kind !== "statement" || !Number.isInteger(entry.startLine) || entry.startLine < 1 || entry.startLine > lines.length || !entry.blockId) continue;
    const list = byLine.get(entry.startLine) ?? [];
    if (!list.includes(entry.blockId)) list.push(entry.blockId);
    byLine.set(entry.startLine, list);
  }
  for (const [lineNumber, blockIds] of byLine) {
    const index = lineNumber - 1;
    const prefix = blockIds.map((blockId) => `globalThis.__nexoraTrace?.(${JSON.stringify(blockId)});`).join("");
    lines[index] = `${prefix}${lines[index]}`;
  }
  return lines.join("\n");
}

function countLines(source) {
  if (!source) return 1;
  return String(source).split("\n").length;
}

function escapeClosingScript(source) {
  return String(source).replaceAll("</script", "<\\/script");
}
