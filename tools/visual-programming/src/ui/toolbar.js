import { escapeHtml } from "./dom.js";
import { icon } from "./icons.js";

const consicaMark = `<svg class="nx-brand-mark" viewBox="0 0 150 150" aria-hidden="true" fill="currentColor"><path d="m83.4 148.9c-5.8 0.4-9.3 0.1-9.4 0.1-39.8-1.1-71.2-33-71.2-73.5 0-39.7 33-74.6 74.2-74.3 2 0 3.9 0.1 5.9 0.3l0.5 0.1v31.8c-2.1-0.3-4.3-0.5-6.8-0.5-21.6 0-42.4 16.9-42.4 42.6 0 21.2 16.7 42.2 42.2 42.2h71v31.3h-64v-0.1z"/><path d="m90 1.6v59.9c0 19.6 15.2 43.1 43.7 43.1h13.6v-29.4h-13.2c-8.2 0-14-6-14-13.3v-60.3h-30.1z"/><path d="m83.4 54.5c-1.8-0.6-3.7-1.1-6.8-1.1-10.7 0-21.3 8.6-21.3 21.8 0 9.2 7.1 21 21.3 21 8.1 0 12.6-3.5 15.9-6.6-4.8-6.7-9.1-15.5-9.1-27.2v-7.9z"/></svg>`;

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
          ${consicaMark}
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
