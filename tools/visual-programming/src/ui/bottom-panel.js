import { escapeAttribute, escapeHtml } from "./dom.js";
import { highlightSource } from "./highlight.js";
import { icon } from "./icons.js";

export class BottomPanelView {
  constructor(element, { onAction }) {
    this.element = element;
    this.onAction = onAction;
    this.currentTab = null;
    this.logs = [];
    this.problems = [];
    this.executionTrace = [];
    this.project = null;
    this.consoleFingerprint = "";
    this.sourceFingerprint = "";
    this.consoleFilter = "all";
    this.consoleQuery = "";
    this.problemFilter = "all";
    this.traceQuery = "";
    this.sourceQuery = "";
    this.sourceMatches = [];
    this.sourceMatchIndex = 0;
    this.sourceWrapped = false;
    this.searchActive = false;

    this.element.addEventListener("click", (event) => {
      const control = event.target instanceof Element ? event.target.closest("[data-bottom-action]") : null;
      if (!(control instanceof HTMLElement)) return;
      const action = control.dataset.bottomAction;
      if (action === "console-filter") {
        this.consoleFilter = control.dataset.filter ?? "all";
        this.#syncFilterPressed("console-filter", this.consoleFilter);
        this.#renderConsoleList();
        return;
      }
      if (action === "console-clear-filter") {
        this.consoleFilter = "all";
        this.consoleQuery = "";
        this.#renderConsole(true);
        return;
      }
      if (action === "problems-filter") {
        this.problemFilter = control.dataset.filter ?? "all";
        this.#syncFilterPressed("problems-filter", this.problemFilter);
        this.#renderProblemsList();
        return;
      }
      if (action === "source-wrap") {
        this.sourceWrapped = !this.sourceWrapped;
        const pre = this.body?.querySelector("[data-source-code]");
        if (pre instanceof HTMLElement) pre.classList.toggle("is-wrapped", this.sourceWrapped);
        if (control instanceof HTMLButtonElement) control.setAttribute("aria-pressed", String(this.sourceWrapped));
        return;
      }
      if (action === "source-reveal") {
        const line = this.body?.querySelector(".nx-code-line.is-selected");
        if (line instanceof HTMLElement) {
          line.scrollIntoView({ block: "center" });
          flashLine(line);
        }
        return;
      }
      if (action === "source-find-next") {
        this.#jumpToSourceMatch(1);
        return;
      }
      this.onAction?.(action, control.dataset);
    });

    // Native <button> elements fire click on Enter/Space by themselves, so
    // keydown only handles arrow navigation on tabs and activation of
    // div-based role=button rows (which never emit click from the keyboard).
    this.element.addEventListener("keydown", (event) => {
      const control = event.target instanceof Element ? event.target.closest("[data-bottom-action]") : null;
      if (!(control instanceof HTMLElement)) return;
      if (control.dataset.bottomAction === "tab" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault();
        const tabs = [...this.element.querySelectorAll('[data-bottom-action="tab"]')];
        const index = tabs.indexOf(control);
        if (index < 0) return;
        const next = event.key === "ArrowRight" ? tabs[(index + 1) % tabs.length] : tabs[(index - 1 + tabs.length) % tabs.length];
        if (next instanceof HTMLElement) {
          next.focus();
          this.onAction?.("tab", next.dataset);
        }
        return;
      }
      if (event.key === "Enter" && event.target instanceof HTMLElement && event.target.hasAttribute("data-source-search")) {
        event.preventDefault();
        this.#jumpToSourceMatch(1);
        return;
      }
      if (control.tagName !== "BUTTON" && control.getAttribute("role") === "button" && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        this.onAction?.(control.dataset.bottomAction, control.dataset);
      }
    });

    this.element.addEventListener("input", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement)) return;
      if (target.hasAttribute("data-console-search")) {
        this.consoleQuery = target.value;
        this.#renderConsoleList();
      } else if (target.hasAttribute("data-trace-search")) {
        this.traceQuery = target.value;
        this.#renderTraceList();
      } else if (target.hasAttribute("data-source-search")) {
        this.sourceQuery = target.value;
        this.sourceMatchIndex = 0;
        this.#updateSourceMatches();
      }
    });

    this.element.addEventListener("focusin", (event) => {
      if (event.target instanceof HTMLElement && event.target.hasAttribute("data-console-search")) this.searchActive = true;
    });
    this.element.addEventListener("focusout", (event) => {
      if (event.target instanceof HTMLElement && event.target.hasAttribute("data-console-search")) this.searchActive = false;
    });
  }

  render({ project, problems = [], logs = [], executionTrace = [], runtimeStatus = "idle" }) {
    this.project = project;
    this.problems = problems;
    this.logs = logs;
    this.executionTrace = executionTrace;
    const activeFile = project.files.find((file) => file.id === project.activeFileId);
    const tab = project.panels.bottomTab;
    const tabChanged = this.currentTab !== tab;
    this.currentTab = tab;

    if (!this.element.querySelector("[data-bottom-head]")) {
      this.element.innerHTML = `<header class="nx-bottom-head" data-bottom-head></header><div class="nx-bottom-body" data-bottom-body></div>`;
    }
    this.head = this.element.querySelector("[data-bottom-head]");
    this.body = this.element.querySelector("[data-bottom-body]");
    this.#renderHead(project, activeFile, problems, runtimeStatus);

    if (tab === "source") {
      this.#renderSource(activeFile, tabChanged);
    } else if (tab === "console") {
      const fingerprint = consoleFingerprint(this.logs, project);
      if (tabChanged || fingerprint !== this.consoleFingerprint || !this.body.querySelector("[data-console-viewport]")) {
        this.consoleFingerprint = fingerprint;
        this.#renderConsole();
      }
    } else if (tab === "problems") {
      this.#renderProblems();
    } else if (tab === "trace") {
      this.#renderTrace();
    } else {
      this.#renderSource(activeFile, tabChanged);
    }
  }

  getRuntimeHost() {
    // Keep the isolated runtime outside the replaceable output body. Console
    // re-renders must never remove a running Python iframe.
    return this.element;
  }

  #renderHead(project, activeFile, problems, runtimeStatus) {
    const tabs = [
      ["source", "code", "Source"],
      ["console", "terminal", "Console"],
      ["trace", "branch", `Trace${this.executionTrace.length ? ` (${this.executionTrace.length})` : ""}`],
      ["problems", "problems", `Problems${problems.length ? ` (${problems.length})` : ""}`]
    ];
    let actions = "";
    if (project.panels.bottomTab === "source") {
      actions = `
        <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-bottom-action="copy-source" aria-label="Copy generated source" title="Copy generated source">${icon("copy")}</button>
        <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-bottom-action="download-source" aria-label="Download generated source" title="Download generated source">${icon("download")}</button>`;
    } else if (project.panels.bottomTab === "console") {
      actions = `<button class="nx-btn nx-btn--ghost nx-btn--sm" type="button" data-bottom-action="clear-console" title="Clear all console messages">Clear</button>`;
    } else if (project.panels.bottomTab === "trace") {
      actions = `<button class="nx-btn nx-btn--ghost nx-btn--sm" type="button" data-bottom-action="clear-trace" title="Clear the execution trace">Clear trace</button>`;
    }

    const status = runtimeStatus === "error"
      ? `<span class="nx-badge nx-badge--danger">error</span>`
      : runtimeStatus === "running" || runtimeStatus === "loading"
        ? `<span class="nx-badge nx-badge--warning">${escapeHtml(runtimeStatus)}</span>`
        : `<span class="nx-muted">${escapeHtml(runtimeStatus)}</span>`;

    this.head.innerHTML = `
      <nav class="nx-tabs nx-bottom-tabs" role="tablist" aria-label="Output panels">
        ${tabs.map(([id, iconName, label]) => `<button class="nx-tab ${project.panels.bottomTab === id ? "is-active" : ""}" role="tab" aria-selected="${project.panels.bottomTab === id ? "true" : "false"}" type="button" data-bottom-action="tab" data-tab="${id}">${icon(iconName)} ${escapeHtml(label)}</button>`).join("")}
      </nav>
      <div class="nx-bottom-actions">
        ${status}
        ${actions}
        <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-bottom-action="close" aria-label="Close output panel" title="Close output panel">${icon("close")}</button>
      </div>`;
  }

  #renderSource(file, tabChanged = false) {
    if (!file) {
      this.sourceFingerprint = "no-file";
      this.body.innerHTML = `<div class="nx-bottom-view nx-console-empty">No active file.</div>`;
      return;
    }
    const source = file.generatedSource ?? "";
    const selected = this.project?.workspace?.selectedIds ?? [];
    const fingerprint = `${file.id}:${file.language}:${hashString(source)}:${[...selected].sort().join(",")}:${this.sourceWrapped}`;
    if (!tabChanged && fingerprint === this.sourceFingerprint && this.body.querySelector("[data-source-view]")) return;
    this.sourceFingerprint = fingerprint;
    const scroll = this.body.querySelector(".nx-bottom-view")?.scrollTop ?? 0;
    if (!source) {
      this.body.innerHTML = `<div class="nx-bottom-view nx-console-empty"><span>Empty source — edit blocks on the canvas to generate output.</span></div>`;
      return;
    }
    const lineCount = source.split("\n").length;
    const selectedSet = new Set(selected);
    const mappedCount = countMappedLines(file.generatedSourceMap);
    this.sourceMatches = [];
    this.sourceMatchIndex = 0;
    this.body.innerHTML = `<section class="nx-bottom-view nx-source-view" data-source-view>
      <div class="nx-source-banner">
        <span>Generated from Blocks · Read only</span>
        <span>${escapeHtml(file.path)} · ${lineCount} line${lineCount === 1 ? "" : "s"}${mappedCount ? ` · ${mappedCount} mapped` : ""}</span>
      </div>
      <div class="nx-source-toolbar" role="toolbar" aria-label="Source tools">
        <input class="nx-input nx-source-toolbar__search" type="search" data-source-search placeholder="Search source…" aria-label="Search generated source" value="${escapeAttribute(this.sourceQuery)}">
        <span class="nx-micro" data-source-match aria-live="polite"></span>
        <span class="nx-source-toolbar__spacer"></span>
        <button class="nx-btn nx-btn--ghost nx-btn--sm" type="button" data-bottom-action="source-find-next" title="Jump to next match (Enter)">Next</button>
        <button class="nx-btn nx-btn--ghost nx-btn--sm" type="button" data-bottom-action="source-wrap" aria-pressed="${this.sourceWrapped ? "true" : "false"}" title="Toggle line wrapping">Wrap</button>
        <button class="nx-btn nx-btn--ghost nx-btn--sm" type="button" data-bottom-action="source-reveal" ${selectedSet.size ? "" : "disabled title=\"Select a block to reveal its source line\""} title="${selectedSet.size ? "Scroll to the selected block's line" : "Select a block to reveal its source line"}">Reveal selection</button>
      </div>
      <pre class="nx-code-view${this.sourceWrapped ? " is-wrapped" : ""}" data-source-code aria-label="Generated ${escapeHtml(file.language)} source code">${highlightSource(source, file.language, file.generatedSourceMap, selected)}</pre>
    </section>`;
    const view = this.body.querySelector(".nx-bottom-view");
    if (view instanceof HTMLElement) view.scrollTop = scroll;
    this.#updateSourceMatches();
  }

  #updateSourceMatches() {
    const badge = this.body?.querySelector("[data-source-match]");
    const query = this.sourceQuery.trim().toLowerCase();
    if (!query) {
      this.sourceMatches = [];
      if (badge) badge.textContent = "";
      return;
    }
    const source = this.project?.files.find((file) => file.id === this.project.activeFileId)?.generatedSource ?? "";
    this.sourceMatches = source.split("\n").map((line, index) => (line.toLowerCase().includes(query) ? index + 1 : 0)).filter(Boolean);
    if (badge) badge.textContent = this.sourceMatches.length ? `${this.sourceMatches.length} match${this.sourceMatches.length === 1 ? "" : "es"}` : "No matches";
  }

  #jumpToSourceMatch(direction = 1) {
    if (!this.sourceMatches.length) this.#updateSourceMatches();
    if (!this.sourceMatches.length) return;
    this.sourceMatchIndex = (this.sourceMatchIndex + direction + this.sourceMatches.length) % this.sourceMatches.length;
    const lineNumber = this.sourceMatches[this.sourceMatchIndex];
    const lines = this.body?.querySelectorAll(".nx-code-line");
    const line = lines?.[lineNumber - 1];
    if (line instanceof HTMLElement) {
      line.scrollIntoView({ block: "center" });
      flashLine(line);
    }
    const badge = this.body?.querySelector("[data-source-match]");
    if (badge) badge.textContent = `${this.sourceMatchIndex + 1} of ${this.sourceMatches.length}`;
  }

  #renderConsole(force = false) {
    void force;
    const viewport = this.body?.querySelector("[data-console-viewport]");
    const stick = !viewport || viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 48;
    const runtimeName = this.project?.kind === "python" ? "python" : "browser";
    const errorCount = this.logs.filter((entry) => entry.level === "error").length;
    const warnCount = this.logs.filter((entry) => entry.level === "warn").length;
    this.body.innerHTML = `<section class="nx-bottom-view nx-console-view" aria-label="Runtime console">
      <div class="nx-console-terminal">
        <div class="nx-console-terminal__chrome" aria-hidden="true">
          <span class="nx-console-window-dots"><i></i><i></i><i></i></span>
          <span class="nx-console-terminal__title">blocky@runtime:~</span>
          <span class="nx-console-terminal__runtime">${escapeHtml(runtimeName)}</span>
        </div>
        <div class="nx-console-toolbar" role="toolbar" aria-label="Console tools">
          ${filterButton("console-filter", "all", "All", this.logs.length, this.consoleFilter)}
          ${filterButton("console-filter", "error", "Errors", errorCount, this.consoleFilter)}
          ${filterButton("console-filter", "warn", "Warnings", warnCount, this.consoleFilter)}
          <input class="nx-input nx-console-toolbar__search" type="search" data-console-search placeholder="Filter messages…" aria-label="Filter console messages" value="${escapeAttribute(this.consoleQuery)}">
        </div>
        <div class="nx-console-terminal__screen" data-console-viewport>
          <div data-console-list-wrap></div>
          <div class="nx-console-ready-line" aria-hidden="true"><span>›</span><span class="nx-console-cursor"></span></div>
        </div>
      </div>
    </section>`;
    this.#renderConsoleList();
    queueMicrotask(() => {
      const viewport = this.body?.querySelector("[data-console-viewport]");
      if (viewport instanceof HTMLElement && stick) viewport.scrollTop = viewport.scrollHeight;
    });
    if (this.searchActive && this.consoleQuery) {
      const input = this.body.querySelector("[data-console-search]");
      if (input instanceof HTMLInputElement) {
        input.focus({ preventScroll: true });
        input.setSelectionRange(input.value.length, input.value.length);
      }
    }
  }

  #renderConsoleList() {
    const wrap = this.body?.querySelector("[data-console-list-wrap]");
    if (!wrap) return;
    const query = this.consoleQuery.trim().toLowerCase();
    const entries = this.logs.filter((entry) => {
      if (this.consoleFilter === "error" && entry.level !== "error") return false;
      if (this.consoleFilter === "warn" && entry.level !== "warn") return false;
      if (query && !String(entry.message ?? "").toLowerCase().includes(query)) return false;
      return true;
    });
    if (!this.logs.length) {
      wrap.innerHTML = `<div class="nx-console-empty">
        <span class="nx-console-empty__prompt" aria-hidden="true">$</span>
        <span>Run the project to stream stdout, warnings, and runtime errors here.</span>
        <button class="nx-btn nx-btn--sm" type="button" data-bottom-action="run-project">Run project</button>
      </div>`;
      return;
    }
    if (!entries.length) {
      wrap.innerHTML = `<div class="nx-console-empty">
        <span class="nx-console-empty__prompt" aria-hidden="true">$</span>
        <span>No messages match this filter.</span>
        <button class="nx-btn nx-btn--ghost nx-btn--sm" type="button" data-bottom-action="console-clear-filter">Show all</button>
      </div>`;
      return;
    }
    wrap.innerHTML = `<div class="nx-console-list">${entries.map((entry) => {
      const level = String(entry.level ?? "log");
      const label = consoleLevelLabel(level);
      return `<div class="nx-console-entry ${entry.blockId ? "is-mapped" : ""}" data-level="${escapeAttribute(level)}" ${entry.blockId ? `role="button" tabindex="0" data-bottom-action="select-console-block" data-block-id="${escapeAttribute(entry.blockId)}" title="Select the block that logged this message"` : ""}>
        <span class="nx-console-entry__prompt" aria-hidden="true">${escapeHtml(consolePrompt(level))}</span>
        <span class="nx-sr-only">${escapeHtml(label)}: </span>
        <span class="nx-console-entry__message">${escapeHtml(entry.message)}</span>
        <time class="nx-console-entry__time">${escapeHtml(entry.time ?? "")}</time>
      </div>`;
    }).join("")}</div>`;
  }

  #renderTrace() {
    const blockCount = new Set(this.executionTrace.map((entry) => entry.blockId)).size;
    const query = this.traceQuery.trim().toLowerCase();
    const entries = this.traceQuery
      ? this.executionTrace.map((entry, index) => ({ entry, index })).filter(({ entry }) => String(entry.label ?? entry.blockId ?? "").toLowerCase().includes(query))
      : this.executionTrace.map((entry, index) => ({ entry, index }));
    const scroll = this.body.querySelector(".nx-bottom-view")?.scrollTop ?? 0;
    this.body.innerHTML = `<section class="nx-bottom-view nx-trace-view" aria-label="Execution trace">
      ${this.executionTrace.length ? `<div class="nx-trace-summary"><span class="nx-micro">${this.executionTrace.length} step${this.executionTrace.length === 1 ? "" : "s"} · ${blockCount} block${blockCount === 1 ? "" : "s"}</span><input class="nx-input nx-trace-summary__search" type="search" data-trace-search placeholder="Filter steps…" aria-label="Filter trace steps" value="${escapeAttribute(this.traceQuery)}"></div>
      <div data-trace-list-wrap>${entries.length ? `<div class="nx-console-list">${entries.map(({ entry, index }) => `
        <button class="nx-console-entry is-mapped nx-trace-entry" type="button" data-bottom-action="select-console-block" data-block-id="${escapeAttribute(entry.blockId ?? "")}" title="Select ${escapeAttribute(entry.label ?? entry.blockId ?? "block")} on the canvas">
          <span class="nx-console-entry__level"></span>
          <span><strong>${escapeHtml(entry.label ?? entry.blockId ?? "Block")}</strong>${entry.count > 1 ? `<br><span class="nx-muted">Repeated ${entry.count} times</span>` : ""}${entry.time ? `<br><span class="nx-muted">${escapeHtml(entry.time)}</span>` : ""}</span>
          <time class="nx-console-entry__time">#${index + 1}</time>
        </button>`).join("")}</div>` : `<div class="nx-console-empty"><span>No steps match this filter.</span></div>`}</div>`
      : `<div class="nx-console-empty"><span>Run the project to capture a block-level execution trace.</span><button class="nx-btn nx-btn--sm" type="button" data-bottom-action="run-project">Run project</button></div>`}
    </section>`;
    const view = this.body.querySelector(".nx-bottom-view");
    if (view instanceof HTMLElement) view.scrollTop = scroll;
  }

  #renderTraceList() {
    // Search input lives inside the trace view; re-render the view but keep
    // the search box focused with the caret at the end.
    const input = this.body?.querySelector("[data-trace-search]");
    const value = input instanceof HTMLInputElement ? input.value : this.traceQuery;
    const hadFocus = document.activeElement === input;
    this.#renderTrace();
    const next = this.body?.querySelector("[data-trace-search]");
    if (next instanceof HTMLInputElement) {
      next.value = value;
      if (hadFocus) {
        next.focus({ preventScroll: true });
        next.setSelectionRange(next.value.length, next.value.length);
      }
    }
  }

  #renderProblems() {
    const scroll = this.body.querySelector(".nx-bottom-view")?.scrollTop ?? 0;
    const errorCount = this.problems.filter((problem) => problem.severity === "error").length;
    const warnCount = this.problems.length - errorCount;
    this.body.innerHTML = `<section class="nx-bottom-view nx-problems-view" aria-label="Validation problems">
      ${this.problems.length ? `<div class="nx-problems-summary"><span class="nx-micro">${errorCount} error${errorCount === 1 ? "" : "s"} · ${warnCount} warning${warnCount === 1 ? "" : "s"}</span><span class="nx-problems-filters" role="group" aria-label="Filter problems">
        ${filterButton("problems-filter", "all", "All", this.problems.length, this.problemFilter)}
        ${filterButton("problems-filter", "error", "Errors", errorCount, this.problemFilter)}
        ${filterButton("problems-filter", "warning", "Warnings", warnCount, this.problemFilter)}
      </span></div><div data-problems-list-wrap></div>`
      : `<div class="nx-problems-empty">No validation problems. The current block graph is structurally valid.</div>`}
    </section>`;
    const view = this.body.querySelector(".nx-bottom-view");
    if (view instanceof HTMLElement) view.scrollTop = scroll;
    this.#renderProblemsList();
  }

  #renderProblemsList() {
    const wrap = this.body?.querySelector("[data-problems-list-wrap]");
    if (!wrap) return;
    const entries = this.problems.filter((problem) => {
      if (this.problemFilter === "error" && problem.severity !== "error") return false;
      if (this.problemFilter === "warning" && problem.severity !== "warning") return false;
      return true;
    });
    if (!entries.length) {
      wrap.innerHTML = `<div class="nx-problems-empty">No ${this.problemFilter} problems.</div>`;
      return;
    }
    wrap.innerHTML = `<div class="nx-problem-list">${entries.map((problem) => {
      const inner = `<span class="nx-problem-item__severity"></span>
        <span><strong>${escapeHtml(problem.message)}</strong><br><span class="nx-muted">${escapeHtml(problem.suggestion ?? "")}</span><br><span class="nx-micro">${escapeHtml(problem.path ?? "")}</span></span>
        <span class="nx-problem-item__meta">${escapeHtml(problem.severity)} · ${escapeHtml(problem.code)}</span>`;
      if (problem.blockId) {
        return `<button class="nx-problem-item" type="button" data-severity="${escapeAttribute(problem.severity)}" data-bottom-action="select-problem" data-block-id="${escapeAttribute(problem.blockId)}" title="Select the block for this problem">${inner}</button>`;
      }
      return `<div class="nx-problem-item is-static" data-severity="${escapeAttribute(problem.severity)}">${inner}</div>`;
    }).join("")}</div>`;
  }

  #syncFilterPressed(action, value) {
    this.element.querySelectorAll(`[data-bottom-action="${action}"]`).forEach((node) => {
      if (!(node instanceof HTMLElement)) return;
      const active = node.dataset.filter === value;
      node.classList.toggle("is-active", active);
      node.setAttribute("aria-pressed", String(active));
    });
  }
}

function filterButton(action, filter, label, count, current) {
  const active = current === filter;
  return `<button class="nx-btn nx-btn--ghost nx-btn--sm nx-filter-btn${active ? " is-active" : ""}" type="button" data-bottom-action="${action}" data-filter="${filter}" aria-pressed="${active ? "true" : "false"}" title="Show ${label.toLowerCase()} only">${escapeHtml(label)}${count ? ` (${count})` : ""}</button>`;
}

function flashLine(line) {
  line.classList.add("is-flash");
  setTimeout(() => line.classList.remove("is-flash"), 1200);
}

function countMappedLines(sourceMap) {
  const lines = new Set();
  for (const entry of Object.values(sourceMap ?? {})) {
    if (!entry || !Number.isFinite(entry.startLine) || !Number.isFinite(entry.endLine)) continue;
    for (let line = entry.startLine; line <= entry.endLine; line += 1) lines.add(line);
  }
  return lines.size;
}

function hashString(value) {
  let hash = 5381;
  for (let index = 0; index < value.length; index += 1) hash = ((hash << 5) + hash + value.charCodeAt(index)) >>> 0;
  return hash.toString(36);
}

function consoleFingerprint(logs, project) {
  const last = logs.at(-1);
  return `${project?.id ?? ""}:${project?.kind ?? ""}:${logs.length}:${last?.time ?? ""}:${last?.level ?? ""}:${last?.message ?? ""}`;
}

function consolePrompt(level) {
  if (level === "error") return "×";
  if (level === "warn") return "!";
  if (level === "success") return "✓";
  if (level === "info" || level === "ready") return "i";
  return "›";
}

function consoleLevelLabel(level) {
  if (level === "error") return "Error";
  if (level === "warn") return "Warning";
  if (level === "success") return "Success";
  if (level === "info" || level === "ready") return "Info";
  return "Output";
}
