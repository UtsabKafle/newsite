import { escapeHtml } from "./dom.js";
import { icon } from "./icons.js";

export class ToolbarView {
  constructor(element, { onAction }) {
    this.element = element;
    this.onAction = onAction;
    this.element.addEventListener("click", (event) => {
      const control = event.target instanceof Element ? event.target.closest("[data-action]") : null;
      if (!(control instanceof HTMLElement) || control.hasAttribute("disabled")) return;
      this.onAction?.(control.dataset.action, control.dataset);
    });
  }

  render({ project, history, theme, saveState = "saved", runtimeStatus = "idle" }) {
    const activeFile = project.files.find((file) => file.id === project.activeFileId);
    const siteMode = project.kind === "web" && project.workspace?.surface === "website";
    const isRunning = ["running", "loading"].includes(runtimeStatus);
    const saveMeta = saveState === "saving" ? "Saving…" : saveState === "storage-full" ? "Storage full · unsaved" : saveState === "dirty" ? "Unsaved" : "Autosaved";

    this.element.innerHTML = `
      <div class="nx-dock__left">
        <button class="nx-dock-btn nx-dock-btn--brand" type="button" data-action="project-manager" aria-label="Open project manager">
          ${icon("blocks", "nx-control-icon")}
        </button>
        <span class="nx-dock-project">
          <span class="nx-dock-project__name">${escapeHtml(project.metadata.name)}</span>
          <span class="nx-dock-project__meta">${escapeHtml(siteMode ? "Website architecture" : (activeFile?.path ?? ""))} · ${saveMeta}</span>
        </span>
      </div>

      <nav class="nx-dock__center" aria-label="Project files">
        ${project.kind === "web" ? `
          <button class="nx-dock-tab nx-dock-tab--project ${siteMode ? "is-active" : ""}" type="button" role="tab" aria-selected="${siteMode ? "true" : "false"}" data-action="project-graph">
            ${icon("web", "nx-control-icon")}
            <span>Website</span>
          </button>
          <span class="nx-dock-tab-divider" aria-hidden="true"></span>` : ""}
        ${project.files.map((file) => `
          <button class="nx-dock-tab ${!siteMode && file.id === project.activeFileId ? "is-active" : ""}" type="button" role="tab" aria-selected="${!siteMode && file.id === project.activeFileId ? "true" : "false"}" data-action="activate-file" data-file-id="${escapeHtml(file.id)}">
            ${icon(file.language, "nx-control-icon")}
            <span>${escapeHtml(file.path)}</span>
          </button>`).join("")}
      </nav>

      <div class="nx-dock__right">
        <div class="nx-dock-group nx-dock-group--panels">
          <button class="nx-dock-btn ${project.panels.libraryOpen ? "is-active" : ""}" type="button" data-action="toggle-library" aria-label="Toggle block library" aria-pressed="${project.panels.libraryOpen ? "true" : "false"}">${icon("blocks")}</button>
          <button class="nx-dock-btn ${project.panels.inspectorOpen ? "is-active" : ""}" type="button" data-action="toggle-inspector" aria-label="Toggle inspector" aria-pressed="${project.panels.inspectorOpen ? "true" : "false"}">${icon("inspect")}</button>
        </div>

        <div class="nx-dock-sep"></div>

        <div class="nx-dock-group">
          <button class="nx-dock-btn" type="button" data-action="undo" aria-label="Undo" ${history.canUndo ? "" : "disabled"}>${icon("undo")}</button>
          <button class="nx-dock-btn" type="button" data-action="redo" aria-label="Redo" ${history.canRedo ? "" : "disabled"}>${icon("redo")}</button>
        </div>

        <div class="nx-dock-sep"></div>

        ${siteMode ? `<div class="nx-dock-group">
          <button class="nx-dock-btn" type="button" data-action="site-auto-layout" aria-label="Arrange website knowledge graph">${icon("layout")}</button>
        </div>

        <div class="nx-dock-sep"></div>` : ""}

        <div class="nx-dock-group">
          <button class="nx-dock-btn" type="button" data-action="show-preview" aria-label="Show preview">${icon(project.kind === "python" ? "terminal" : "eye")}</button>
        </div>

        <div class="nx-dock-sep"></div>

        <button class="nx-dock-btn nx-dock-btn--run" type="button" data-action="run" ${isRunning ? "disabled" : ""}>
          ${icon("play")}
          <span>Run</span>
        </button>
        <button class="nx-dock-btn" type="button" data-action="theme" aria-label="Toggle theme">${icon(theme === "light" ? "moon" : "sun")}</button>
        <button class="nx-dock-btn" type="button" data-action="settings" aria-label="Settings">${icon("settings")}</button>
      </div>`;
  }
}
