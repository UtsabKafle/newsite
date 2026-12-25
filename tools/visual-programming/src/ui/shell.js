import { clamp } from "./dom.js";

export class ShellView {
  constructor(root, { onResize } = {}) {
    this.root = root;
    this.onResize = onResize;
    this.root.innerHTML = `
      <div class="nx-app" data-nx-app>
        <header class="nx-dock" data-toolbar></header>
        <main class="nx-ide" data-ide>
          <aside class="nx-panel nx-library-panel" data-library-panel aria-label="Block library">
            <div class="nx-splitter nx-splitter--library" data-splitter="library" role="separator" tabindex="0" aria-label="Resize block library. Arrow keys resize, double press Enter resets." aria-orientation="vertical" aria-valuemin="200" aria-valuemax="430" aria-valuenow="292"></div>
          </aside>
          <section class="nx-center-col" data-center-col>
            <section class="nx-workspace-region" data-workspace-region>
              <div class="nx-file-workspace" data-file-workspace></div>
              <div class="nx-site-workspace" data-site-workspace hidden></div>
            </section>
            <div class="nx-resize-handle nx-resize-handle--bottom" data-resize="bottom" role="separator" aria-label="Resize bottom panel" aria-orientation="horizontal"></div>
            <section class="nx-panel nx-bottom-panel" data-bottom-panel></section>
          </section>
          <aside class="nx-panel nx-inspector-panel" data-inspector-panel>
            <div class="nx-splitter nx-splitter--inspector" data-splitter="inspector" role="separator" aria-label="Resize inspector" aria-orientation="vertical"></div>
          </aside>
        </main>
        <footer class="nx-statusbar" data-statusbar></footer>
      </div>`;

    this.app = this.root.querySelector("[data-nx-app]");
    this.ide = this.root.querySelector("[data-ide]");
    this.centerCol = this.root.querySelector("[data-center-col]");
    this.toolbar = this.root.querySelector("[data-toolbar]");
    this.library = this.root.querySelector("[data-library-panel]");
    this.workspaceRegion = this.root.querySelector("[data-workspace-region]");
    this.workspace = this.root.querySelector("[data-file-workspace]");
    this.siteGraph = this.root.querySelector("[data-site-workspace]");
    this.bottom = this.root.querySelector("[data-bottom-panel]");
    this.inspector = this.root.querySelector("[data-inspector-panel]");
    this.statusbar = this.root.querySelector("[data-statusbar]");
    this.bottomHandle = this.root.querySelector("[data-resize='bottom']");
    this.#bindSplitters();
  }

  applyLayout(project) {
    const panels = project.panels;
    const siteMode = project.kind === "web" && project.workspace?.surface === "website";
    const libraryWidth = clamp(panels.libraryWidth ?? 292, 200, 430);
    const inspectorWidth = clamp(panels.inspectorWidth ?? 304, 220, 480);
    const bottomHeight = clamp(panels.bottomHeight ?? 220, 100, 420);
    this.app.style.setProperty("--library-w-live", `${libraryWidth}px`);
    this.app.style.setProperty("--inspector-w-live", `${inspectorWidth}px`);
    this.app.style.setProperty("--bottom-h-live", `${bottomHeight}px`);

    const libraryClosed = !panels.libraryOpen;
    const inspectorClosed = !panels.inspectorOpen;
    const bottomClosed = !panels.bottomOpen;
    this.app.classList.toggle("is-library-closed", libraryClosed);
    this.ide.classList.toggle("is-library-closed", libraryClosed);
    this.ide.classList.toggle("is-inspector-closed", inspectorClosed);
    this.centerCol.classList.toggle("is-bottom-closed", bottomClosed);
    this.library.hidden = libraryClosed;
    this.inspector.hidden = inspectorClosed;
    this.bottom.hidden = bottomClosed;
    if (this.bottomHandle) this.bottomHandle.hidden = bottomClosed;
    if (this.workspace) this.workspace.hidden = siteMode;
    if (this.siteGraph) this.siteGraph.hidden = !siteMode;
    this.ide.classList.toggle("is-site-mode", siteMode);
  }

  #bindSplitters() {
    this.root.addEventListener("pointerdown", (event) => {
      const handle = event.target instanceof Element ? (event.target.closest("[data-resize]") || event.target.closest("[data-splitter]")) : null;
      if (!(handle instanceof HTMLElement) || event.button !== 0) return;
      const type = handle.dataset.resize || handle.dataset.splitter;
      const style = getComputedStyle(this.app);
      const startX = event.clientX;
      const startY = event.clientY;

      let property, startValue, min, max, direction;
      if (type === "library") {
        property = "--library-w-live";
        startValue = Number.parseFloat(style.getPropertyValue("--library-w-live"));
        min = 200; max = 430; direction = 1;
      } else if (type === "inspector") {
        property = "--inspector-w-live";
        startValue = Number.parseFloat(style.getPropertyValue("--inspector-w-live"));
        min = 220; max = 480; direction = -1;
      } else {
        property = "--bottom-h-live";
        startValue = Number.parseFloat(style.getPropertyValue("--bottom-h-live"));
        min = 100; max = 420; direction = -1;
      }

      handle.setPointerCapture(event.pointerId);
      handle.classList.add("is-resizing");

      const move = (moveEvent) => {
        const delta = type === "bottom" ? moveEvent.clientY - startY : moveEvent.clientX - startX;
        const next = clamp(startValue + delta * direction, min, max);
        this.app.style.setProperty(property, `${next}px`);
        handle.dataset.nextValue = String(next);
      };

      const end = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", end);
        handle.removeEventListener("pointercancel", end);
        handle.classList.remove("is-resizing");
        const value = Number(handle.dataset.nextValue ?? startValue);
        delete handle.dataset.nextValue;
        this.onResize?.(type, value);
      };

      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", end);
      handle.addEventListener("pointercancel", end);
    });

    // Keyboard-accessible splitters: focus the handle, arrows resize.
    this.root.addEventListener("keydown", (event) => {
      const handle = event.target instanceof Element ? event.target.closest("[data-splitter],[data-resize]") : null;
      if (!(handle instanceof HTMLElement)) return;
      const type = handle.dataset.resize || handle.dataset.splitter;
      if (!["library", "inspector", "bottom"].includes(type)) return;
      const step = event.shiftKey ? 24 : 8;
      let delta = 0;
      if (type === "bottom" && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
        delta = event.key === "ArrowUp" ? step : -step;
      } else if (type !== "bottom" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        delta = event.key === "ArrowRight" ? step : -step;
        if (type === "inspector") delta = -delta;
      } else if (event.key === "Enter" && event.detail === 0) {
        // Keyboard double-activation resets to the default width.
        event.preventDefault();
        const defaults = { library: 292, inspector: 304, bottom: 220 };
        this.onResize?.(type, defaults[type]);
        return;
      } else {
        return;
      }
      event.preventDefault();
      const style = getComputedStyle(this.app);
      const property = type === "library" ? "--library-w-live" : type === "inspector" ? "--inspector-w-live" : "--bottom-h-live";
      const min = type === "library" ? 200 : type === "inspector" ? 220 : 100;
      const max = type === "library" ? 430 : type === "inspector" ? 480 : 420;
      const current = Number.parseFloat(style.getPropertyValue(property)) || min;
      const next = clamp(current + delta, min, max);
      this.app.style.setProperty(property, `${next}px`);
      handle.setAttribute("aria-valuenow", String(Math.round(next)));
      this.onResize?.(type, next);
    });

    this.root.addEventListener("dblclick", (event) => {
      const handle = event.target instanceof Element ? event.target.closest("[data-splitter]") : null;
      if (!(handle instanceof HTMLElement)) return;
      const type = handle.dataset.splitter;
      const defaults = { library: 292, inspector: 304 };
      if (defaults[type] != null) this.onResize?.(type, defaults[type]);
    });
  }
}
