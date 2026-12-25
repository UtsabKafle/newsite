import { icon } from "./icons.js";

export class StatusbarView {
  constructor(element, { onAction }) {
    this.element = element;
    this.onAction = onAction;
    this.element.addEventListener("click", (event) => {
      const control = event.target instanceof Element ? event.target.closest("[data-action]") : null;
      if (control instanceof HTMLElement) this.onAction?.(control.dataset.action, control.dataset);
    });
  }

  render({
    file,
    blockCount,
    selectedCount,
    problemCount,
    errorCount,
    zoom,
    runtimeStatus,
    offline,
    surface = "file",
    siteFileCount = 0,
    siteConnectionCount = 0,
    siteMissingCount = 0
  }) {
    const runtimeTone = runtimeStatus === "error" ? "danger" : runtimeStatus === "running" || runtimeStatus === "loading" ? "warning" : runtimeStatus === "ready" ? "success" : "neutral";
    const websiteMode = surface === "website";

    this.element.innerHTML = `
      <div class="nx-statusbar__group">
        ${websiteMode ? `
          <span class="nx-status-item">${icon("web", "nx-control-icon")} WEBSITE</span>
          <span class="nx-status-item">${siteFileCount} file${siteFileCount === 1 ? "" : "s"}</span>
          <span class="nx-status-item">${siteConnectionCount} connection${siteConnectionCount === 1 ? "" : "s"}</span>
          <span class="nx-status-item">${siteMissingCount ? `${siteMissingCount} unresolved` : "All references resolved"}</span>
        ` : `
          <span class="nx-status-item">${icon(file?.language ?? "code", "nx-control-icon")} ${file?.language?.toUpperCase() ?? "NO FILE"}</span>
          <span class="nx-status-item">${blockCount} block${blockCount === 1 ? "" : "s"}</span>
          <span class="nx-status-item">${selectedCount} selected</span>
        `}
        <button class="nx-status-item nx-status-item--clickable" type="button" data-action="show-problems">
          <span class="nx-dot ${errorCount ? "nx-dot--danger" : problemCount ? "nx-dot--warning" : "nx-dot--success"}"></span>
          ${problemCount} problem${problemCount === 1 ? "" : "s"}
        </button>
      </div>
      <div class="nx-statusbar__group">
        <span class="nx-status-item"><span class="nx-dot nx-dot--${runtimeTone}"></span>${runtimeStatus}</span>
        <span class="nx-status-item">${Math.round(zoom * 100)}%</span>
        <span class="nx-status-item">${offline ? "Offline-ready" : "Online"}</span>
      </div>`;
  }
}
