import { createBlockInstance } from "../core/block-factory.js";
import {
  addRoot,
  canDefinitionConnect,
  canConnect,
  collectPhysicalSubtree,
  connectAfter,
  connectInput,
  connectInside,
  disconnectToRoot,
  findPreferredExistingConnectionTarget,
  findPreferredConnectionTarget,
  findPlacement,
  listBlockConnectionEdges,
  producedType,
  reorderRootsByPosition,
  validateStructuralIntegrity,
  WORKSPACE_GRID
} from "../core/connection-engine.js";
import { BlockPhysicsSimulation } from "../core/block-physics.js";
import { clamp, cssEscape, debounce, escapeAttribute, escapeHtml, shortType } from "./dom.js";
import { icon } from "./icons.js";
import { renderWorkspaceBlocks } from "./block-view.js";
import { initBlockTooltips } from "./block-card.js";

export class WorkspaceView {
  constructor(element, store, registry, { onAction, onBlockAdded, onInput, onNotify, onTrack } = {}) {
    this.element = element;
    this.store = store;
    this.registry = registry;
    this.onAction = onAction;
    this.onBlockAdded = onBlockAdded;
    this.onInput = onInput;
    this.onNotify = onNotify;
    this.onTrack = onTrack;
    this.project = null;
    this.file = null;
    this.view = { zoom: 1, panX: 0, panY: 0 };
    this.problems = [];
    this.drag = null;
    this.dropTarget = null;
    this.minimapFrame = 0;
    this.spaceHeld = false;
    this.quickAdd = null;
    this.connectionLayer = null;
    this.connectionPaths = new Map();
    this.persistView = debounce(() => this.#commitView(), 120);
    this.#mount();
    this.#bind();
  }

  #mount() {
    this.element.innerHTML = `
      <div class="nx-workspace-viewport" data-workspace-viewport tabindex="0" aria-label="Visual programming workspace">
        <div class="nx-workspace-surface" data-workspace-surface></div>
        <div class="nx-workspace-empty" data-workspace-empty hidden></div>
        <div class="nx-workspace-overlay" data-workspace-overlay></div>
        <div class="nx-minimap" data-minimap tabindex="0" role="application" aria-label="Minimap. Drag the viewport box to pan the canvas, or use the arrow keys." hidden><div class="nx-minimap__canvas" data-minimap-canvas></div></div>
      </div>
      <div class="nx-workspace-controls">
        <div class="nx-workspace-controls__group">
          <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-workspace-action="zoom-out" aria-label="Zoom out">${icon("zoom-out")}</button>
          <span class="nx-workspace-zoom" data-workspace-zoom>100%</span>
          <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-workspace-action="zoom-in" aria-label="Zoom in">${icon("zoom-in")}</button>
          <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-workspace-action="fit" aria-label="Fit blocks">${icon("fit")}</button>
          <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-workspace-action="toggle-grid" aria-label="Toggle grid">${icon("grid")}</button>
          <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-workspace-action="toggle-minimap" aria-label="Toggle minimap">${icon("minimap")}</button>
        </div>
        <div class="nx-workspace-controls__group">
          <span class="nx-badge" data-workspace-language>Workspace</span>
        </div>
      </div>
      <div class="nx-context-menu" data-context-menu hidden></div>
      <div class="nx-quick-add" data-quick-add hidden>
        <label class="nx-quick-add__search">${icon("search")}<input type="search" data-quick-add-search placeholder="Quick add block…" autocomplete="off" aria-label="Quick add block"></label>
        <div class="nx-quick-add__results" data-quick-add-results></div>
        <div class="nx-quick-add__hint">Enter to add · Esc to close</div>
      </div>
      <div class="nx-sr-only" aria-live="polite" data-workspace-live></div>`;
    this.viewport = this.element.querySelector("[data-workspace-viewport]");
    this.surface = this.element.querySelector("[data-workspace-surface]");
    initBlockTooltips(this.surface);
    this.empty = this.element.querySelector("[data-workspace-empty]");
    this.overlay = this.element.querySelector("[data-workspace-overlay]");
    this.minimap = this.element.querySelector("[data-minimap]");
    this.minimapCanvas = this.element.querySelector("[data-minimap-canvas]");
    this.zoomLabel = this.element.querySelector("[data-workspace-zoom]");
    this.languageLabel = this.element.querySelector("[data-workspace-language]");
    this.live = this.element.querySelector("[data-workspace-live]");
    this.contextMenu = this.element.querySelector("[data-context-menu]");
    this.contextBlockId = null;
    this.contextPoint = null;
    this.quickAddElement = this.element.querySelector("[data-quick-add]");
    this.quickAddSearch = this.element.querySelector("[data-quick-add-search]");
    this.quickAddResults = this.element.querySelector("[data-quick-add-results]");
  }

  #bind() {
    this.element.addEventListener("click", (event) => this.#handleClick(event));
    this.element.addEventListener("input", (event) => this.#handleInput(event));
    this.element.addEventListener("change", (event) => this.#handleInput(event));
    this.element.addEventListener("dblclick", (event) => this.#handleDoubleClick(event));
    this.viewport.addEventListener("contextmenu", (event) => this.#handleContextMenu(event));
    this.element.addEventListener("pointerdown", (event) => this.#handlePointerDown(event));
    this.viewport.addEventListener("wheel", (event) => this.#handleWheel(event), { passive: false });
    this.viewport.addEventListener("keydown", (event) => this.#handleKeydown(event));
    this.quickAddSearch.addEventListener("keydown", (event) => this.#handleQuickAddKeydown(event));
    this.minimap.addEventListener("pointerdown", (event) => this.#handleMinimapPointer(event));
    this.minimap.addEventListener("keydown", (event) => this.#handleMinimapKeydown(event));

    this.boundDocumentPointerDown = (event) => {
      this.#handleLibraryPointerDown(event);
      if (!(event.target instanceof Element) || !event.target.closest("[data-context-menu]")) this.#closeContextMenu();
    };
    this.boundDocumentKeyDown = (event) => {
      if (event.code === "Space" && !isTextEntry(event.target)) this.spaceHeld = true;
    };
    this.boundDocumentKeyUp = (event) => {
      if (event.code === "Space") this.spaceHeld = false;
    };
    document.addEventListener("pointerdown", this.boundDocumentPointerDown);
    document.addEventListener("keydown", this.boundDocumentKeyDown);
    document.addEventListener("keyup", this.boundDocumentKeyUp);
  }

  render(project, problems = []) {
    this.project = project;
    this.file = project.files.find((candidate) => candidate.id === project.activeFileId) ?? null;
    this.problems = problems;
    this.view = structuredClone(project.workspace.files[project.activeFileId] ?? { zoom: 1, panX: 0, panY: 0 });
    this.viewport.classList.toggle("has-grid", Boolean(project.workspace.grid));
    this.languageLabel.textContent = this.file ? `${this.file.language.toUpperCase()} · ${this.file.path}` : "No file";
    this.#applyTransform();
    if (!this.file) {
      this.surface.innerHTML = "";
      this.connectionLayer = null;
      this.connectionPaths.clear();
      this.empty.hidden = false;
      this.empty.innerHTML = `<h2>No active file</h2>`;
      return;
    }
    const activeGroups = (project.workspace.groups ?? []).filter((group) => group.fileId === this.file.id && group.blockIds.some((id) => this.file.blockState.nodes[id]));
    const activeNotes = (project.workspace.notes ?? []).filter((note) => note.fileId === this.file.id);
    const noteMarkup = activeNotes.map((note) => `<aside class="nx-workspace-note" data-workspace-note="${escapeAttribute(note.id)}" style="--note-x:${Number(note.x) || 0}px;--note-y:${Number(note.y) || 0}px"><header class="nx-workspace-note__head"><button class="nx-workspace-note__drag" type="button" data-note-drag="${escapeAttribute(note.id)}" aria-label="Move canvas note">${icon("drag")}</button><span>Note</span><button class="nx-workspace-note__remove" type="button" data-workspace-note-remove="${escapeAttribute(note.id)}" aria-label="Delete canvas note">${icon("close")}</button></header><textarea class="nx-workspace-note__text" rows="4" maxlength="100000" data-workspace-note-text="${escapeAttribute(note.id)}" aria-label="Canvas note">${escapeHtml(note.text)}</textarea></aside>`).join("");
    this.surface.innerHTML = `${noteMarkup}${activeGroups.map((group) => `<section class="nx-workspace-frame" data-workspace-group="${escapeAttribute(group.id)}"><button class="nx-workspace-frame__label" type="button" data-workspace-group-select="${escapeAttribute(group.id)}" title="Select group ${escapeAttribute(group.name)}">${icon("package")} ${escapeHtml(group.name)}</button><button class="nx-workspace-frame__remove" type="button" data-workspace-group-remove="${escapeAttribute(group.id)}" aria-label="Remove group frame ${escapeAttribute(group.name)}">${icon("close")}</button></section>`).join("")}${renderWorkspaceBlocks(this.file, this.registry, {
      selectedIds: project.workspace.selectedIds,
      problems
    })}`;
    this.connectionLayer = null;
    this.connectionPaths.clear();
    queueMicrotask(() => {
      this.#layoutGroupFrames();
      this.#rebuildConnectionLayer();
    });
    const blockCount = Object.keys(this.file.blockState.nodes).length;
    this.empty.hidden = blockCount > 0;
    if (!blockCount) {
      this.empty.innerHTML = `
        <div class="nx-workspace-empty__icon">${icon("blocks")}</div>
        <h2>Build with blocks.</h2>
        <p>Drag a ${escapeHtml(this.file.language.toUpperCase())} block from the library, or add a starter block at the center of the canvas.</p>
        <div class="nx-workspace-empty__actions">
          <button class="nx-btn nx-btn--primary" type="button" data-workspace-action="focus-library">${icon("blocks")} Browse blocks</button>
          <button class="nx-btn" type="button" data-workspace-action="templates">${icon("layout")} Choose template</button>
        </div>`;
    }
    this.minimap.hidden = !project.workspace.minimap || blockCount === 0;
    this.#renderMinimap();
  }

  addBlockAtCenter(definitionId) {
    if (!this.file || !this.project) return null;
    const rect = this.viewport.getBoundingClientRect();
    const center = this.clientToCanvas(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return this.#createBlock(definitionId, { x: center.x - 130, y: center.y - 40 }, null);
  }

  addBlockFromLibrary(definitionId) {
    // The Library + button is an insertion shortcut, not an implicit connect.
    // It must create the same normal root block the user can then drag into a
    // container. Connection happens only when the user explicitly drops it.
    return this.addBlockAtCenter(definitionId);
  }

  getCanvasCenter() {
    const rect = this.viewport.getBoundingClientRect();
    return this.clientToCanvas(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  fitSelection(ids) {
    const wanted = new Set((ids ?? []).filter((id) => this.file?.blockState.nodes[id]));
    if (!wanted.size) return;
    this.fitWorkspace(wanted);
  }

  focusBlock(blockId, { center = true } = {}) {
    if (!this.file?.blockState.nodes[blockId]) return;
    if (center) {
      const blockElement = this.surface.querySelector(`[data-block-id="${cssEscape(blockId)}"]`);
      if (blockElement instanceof HTMLElement) {
        const rect = blockElement.getBoundingClientRect();
        const viewportRect = this.viewport.getBoundingClientRect();
        const deltaX = viewportRect.left + viewportRect.width / 2 - (rect.left + rect.width / 2);
        const deltaY = viewportRect.top + viewportRect.height / 2 - (rect.top + rect.height / 2);
        this.view.panX += deltaX;
        this.view.panY += deltaY;
        this.#applyTransform();
        this.#commitView();
      }
    }
    const element = this.surface.querySelector(`[data-block-id="${cssEscape(blockId)}"]`);
    element?.focus({ preventScroll: true });
  }

  highlightExecution(blockId) {
    for (const element of this.surface.querySelectorAll(".nx-block.is-executing")) element.classList.remove("is-executing");
    if (!blockId) return;
    const element = this.surface.querySelector(`[data-block-id="${cssEscape(blockId)}"]`);
    if (element instanceof HTMLElement) element.classList.add("is-executing");
  }

  focusNote(noteId) {
    const control = this.surface.querySelector(`[data-workspace-note-text="${cssEscape(noteId)}"]`);
    if (control instanceof HTMLTextAreaElement) {
      control.focus({ preventScroll: true });
      control.select();
    }
  }

  clientToCanvas(clientX, clientY) {
    const rect = this.viewport.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.view.panX) / this.view.zoom,
      y: (clientY - rect.top - this.view.panY) / this.view.zoom
    };
  }

  destroy() {
    this.persistView.cancel();
    if (this.minimapFrame) {
      cancelAnimationFrame(this.minimapFrame);
      this.minimapFrame = 0;
    }
    document.removeEventListener("pointerdown", this.boundDocumentPointerDown);
    document.removeEventListener("keydown", this.boundDocumentKeyDown);
    document.removeEventListener("keyup", this.boundDocumentKeyUp);
    this.#cleanupDrag();
  }

  #handleInput(event) {
    const noteControl = event.target instanceof Element ? event.target.closest("[data-workspace-note-text]") : null;
    if (noteControl instanceof HTMLTextAreaElement) {
      if (event.type === "input") this.onAction?.("update-note", { noteId: noteControl.dataset.workspaceNoteText, text: noteControl.value });
      return;
    }
    const control = event.target instanceof Element ? event.target.closest("[data-inline-input]") : null;
    if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement) {
      const immediateControl = control instanceof HTMLSelectElement ||
        (control instanceof HTMLInputElement && control.type === "checkbox");
      if (event.type === "input" && immediateControl) return;
      if (event.type === "change" && !immediateControl) return;
      const value = control instanceof HTMLInputElement && control.type === "checkbox" ? control.checked : control.value;
      this.onInput?.(control.dataset.blockId, control.dataset.inputKey, value, { source: "workspace", live: event.type === "input" });
      return;
    }
    if (control) return;
    if (event.target === this.quickAddSearch) this.#renderQuickAddResults();
  }

  #handleDoubleClick(event) {
    if (!this.file) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target?.closest("[data-workspace-viewport]") || target.closest("button, input, select, textarea, [data-block-id], [data-minimap]")) return;
    event.preventDefault();
    this.#openQuickAdd(event.clientX, event.clientY);
  }

  #handleQuickAddKeydown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      this.#closeQuickAdd();
      this.viewport.focus({ preventScroll: true });
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const items = [...this.quickAddResults.querySelectorAll("[data-quick-add-item]")];
      if (!items.length) return;
      event.preventDefault();
      const delta = event.key === "ArrowDown" ? 1 : -1;
      this.quickAddIndex = ((this.quickAddIndex ?? 0) + delta + items.length) % items.length;
      for (const [index, item] of items.entries()) item.classList.toggle("is-active", index === this.quickAddIndex);
      items[this.quickAddIndex]?.scrollIntoView?.({ block: "nearest" });
      return;
    }
    if (event.key === "Enter") {
      const items = [...this.quickAddResults.querySelectorAll("[data-quick-add-item]")];
      const picked = items[this.quickAddIndex ?? 0] ?? items[0];
      if (picked instanceof HTMLElement) {
        event.preventDefault();
        this.#chooseQuickAdd(picked.dataset.quickAddItem);
      }
    }
  }

  #openQuickAdd(clientX, clientY, target = null) {
    if (!this.file) return;
    const rect = this.viewport.getBoundingClientRect();
    const cx = Number.isFinite(clientX) ? clientX : rect.left + rect.width / 2;
    const cy = Number.isFinite(clientY) ? clientY : rect.top + rect.height / 2;
    const canvas = this.clientToCanvas(cx, cy);
    this.quickAdd = {
      target,
      position: this.#snappedPosition(canvas.x - 126, canvas.y - 32),
      clientX: cx,
      clientY: cy
    };
    this.quickAddIndex = 0;
    this.quickAddElement.hidden = false;
    const left = clamp(cx - rect.left, 12, Math.max(12, rect.width - 300));
    const top = clamp(cy - rect.top, 56, Math.max(56, rect.height - 360));
    this.quickAddElement.style.setProperty("--quick-x", `${left}px`);
    this.quickAddElement.style.setProperty("--quick-y", `${top}px`);
    this.quickAddSearch.value = "";
    this.quickAddIndex = 0;
    this.#renderQuickAddResults();
    queueMicrotask(() => this.quickAddSearch.focus({ preventScroll: true }));
  }

  #renderQuickAddResults() {
    if (!this.file || !this.quickAdd) return;
    const query = this.quickAddSearch.value;
    let definitions = this.registry.listBlocks({ language: this.file.language, query });
    if (this.quickAdd.target) {
      definitions = definitions.filter((definition) => canDefinitionConnect(
        {
          blockState: this.file.blockState,
          registry: this.registry,
          sourceDefinition: definition,
          targetId: this.quickAdd.target.targetId,
          mode: this.quickAdd.target.mode,
          key: this.quickAdd.target.key
        }
      ).ok);
    }
    definitions = definitions.slice(0, 9);
    this.quickAddIndex = 0;
    this.quickAddResults.innerHTML = definitions.length ? definitions.map((definition, index) => `
      <button class="nx-quick-add__item ${index === 0 ? "is-active" : ""}" type="button" data-quick-add-item="${escapeAttribute(definition.id)}">
        <span class="nx-block-card__icon">${icon(definition.icon)}</span>
        <span><strong>${escapeHtml(definition.displayName)}</strong><small>${escapeHtml(definition.category)} · ${escapeHtml(shortType(producedType(definition) ?? definition.kind))}</small></span>
        ${index === 0 ? '<kbd>Enter</kbd>' : ""}
      </button>`).join("") : `<div class="nx-quick-add__empty">No compatible blocks match.</div>`;
  }

  #chooseQuickAdd(definitionId) {
    if (!this.quickAdd) return;
    const { position, target } = this.quickAdd;
    this.#createBlock(definitionId, position, target);
    this.#closeQuickAdd();
  }

  #closeQuickAdd() {
    this.quickAdd = null;
    this.quickAddElement.hidden = true;
    this.quickAddResults.innerHTML = "";
  }

  #handleClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    const noteRemove = target?.closest("[data-workspace-note-remove]");
    if (noteRemove instanceof HTMLElement) {
      event.stopPropagation();
      this.onAction?.("delete-note", { noteId: noteRemove.dataset.workspaceNoteRemove });
      return;
    }
    const groupRemove = target?.closest("[data-workspace-group-remove]");
    if (groupRemove instanceof HTMLElement) {
      event.stopPropagation();
      this.onAction?.("delete-group", { groupId: groupRemove.dataset.workspaceGroupRemove });
      return;
    }
    const groupSelect = target?.closest("[data-workspace-group-select]");
    if (groupSelect instanceof HTMLElement) {
      event.stopPropagation();
      const group = (this.project.workspace.groups ?? []).find((item) => item.id === groupSelect.dataset.workspaceGroupSelect);
      if (group) this.#setSelection(group.blockIds.filter((id) => this.file.blockState.nodes[id] && findPlacement(this.file.blockState, id)?.type === "root"));
      return;
    }
    const contextAction = target?.closest("[data-context-action]");
    if (contextAction instanceof HTMLElement) {
      event.stopPropagation();
      this.#runContextAction(contextAction.dataset.contextAction);
      return;
    }
    const quickItem = target?.closest("[data-quick-add-item]");
    if (quickItem instanceof HTMLElement) {
      event.stopPropagation();
      this.#chooseQuickAdd(quickItem.dataset.quickAddItem);
      return;
    }
    const quickTarget = target?.closest("[data-quick-add-target]");
    if (quickTarget instanceof HTMLElement) {
      event.stopPropagation();
      const rect = quickTarget.getBoundingClientRect();
      this.#openQuickAdd(rect.left + rect.width / 2, rect.bottom + 6, {
        mode: quickTarget.dataset.mode,
        targetId: quickTarget.dataset.targetId,
        key: quickTarget.dataset.key,
        index: quickTarget.dataset.index ? Number(quickTarget.dataset.index) : null
      });
      return;
    }
    const workspaceAction = target?.closest("[data-workspace-action]");
    if (workspaceAction instanceof HTMLElement) {
      this.#workspaceAction(workspaceAction.dataset.workspaceAction);
      return;
    }
    const blockAction = target?.closest("[data-block-action]");
    if (blockAction instanceof HTMLElement) {
      event.stopPropagation();
      this.onAction?.(blockAction.dataset.blockAction, { blockId: blockAction.dataset.blockId });
      return;
    }
    const block = target?.closest("[data-block-id]");
    if (block instanceof HTMLElement) {
      if (target?.closest("button") && !target.closest("[data-block-drag]")) return;
      this.#selectBlock(block.dataset.blockId, event.shiftKey || event.metaKey || event.ctrlKey);
      return;
    }
    if (target === this.viewport || target === this.surface || target === this.overlay) {
      this.#closeQuickAdd();
      this.#setSelection([]);
    }
  }

  #handleContextMenu(event) {
    if (!this.file) return;
    event.preventDefault();
    this.#closeQuickAdd();
    const target = event.target instanceof Element ? event.target : null;
    const blockElement = target?.closest("[data-block-id]");
    const blockId = blockElement instanceof HTMLElement ? blockElement.dataset.blockId : null;
    if (blockId && !this.project.workspace.selectedIds.includes(blockId)) this.#setSelection([blockId]);
    this.contextBlockId = blockId;
    this.contextPoint = { clientX: event.clientX, clientY: event.clientY };
    const block = blockId ? this.file.blockState.nodes[blockId] : null;
    this.contextMenu.innerHTML = block ? `
      <button type="button" data-context-action="duplicate">${icon("duplicate")} Duplicate</button>
      <button type="button" data-context-action="toggle-locked">${icon("lock")} ${block.locked ? "Unlock position" : "Lock position"}</button>
      <button type="button" data-context-action="toggle-disabled">${icon(block.disabled ? "play" : "stop")} ${block.disabled ? "Enable" : "Disable"}</button>
      <button type="button" data-context-action="toggle-collapse">${icon(block.collapsed ? "expand" : "collapse")} ${block.collapsed ? "Expand" : "Collapse"}</button>
      <span class="nx-context-menu__sep"></span>
      <button class="is-danger" type="button" data-context-action="delete">${icon("trash")} Delete</button>` : `
      <button type="button" data-context-action="quick-add">${icon("plus")} Quick Add</button>
      <button type="button" data-context-action="add-note">${icon("type")} Add note</button>
      <button type="button" data-context-action="select-all">${icon("blocks")} Select all</button>
      <button type="button" data-context-action="fit">${icon("fit")} Fit program</button>`;
    const rect = this.element.getBoundingClientRect();
    this.contextMenu.style.setProperty("--context-x", `${clamp(event.clientX - rect.left, 8, Math.max(8, rect.width - 190))}px`);
    this.contextMenu.style.setProperty("--context-y", `${clamp(event.clientY - rect.top, 8, Math.max(8, rect.height - 250))}px`);
    this.contextMenu.hidden = false;
    queueMicrotask(() => this.contextMenu.querySelector("button")?.focus({ preventScroll: true }));
  }

  #runContextAction(action) {
    const blockId = this.contextBlockId;
    const point = this.contextPoint;
    this.#closeContextMenu();
    if (action === "quick-add") {
      this.#openQuickAdd(point?.clientX, point?.clientY);
      return;
    }
    if (action === "add-note") {
      const canvas = this.clientToCanvas(point?.clientX ?? 0, point?.clientY ?? 0);
      this.onAction?.("create-note", this.#snappedPosition(canvas.x, canvas.y));
      return;
    }
    if (action === "select-all") {
      this.#setSelection(Object.keys(this.file?.blockState.nodes ?? {}));
      return;
    }
    if (action === "fit") {
      this.fitWorkspace();
      return;
    }
    if (blockId && ["duplicate", "delete", "toggle-locked", "toggle-disabled", "toggle-collapse"].includes(action)) {
      this.onAction?.(action, { blockId });
    }
  }

  #closeContextMenu() {
    if (!this.contextMenu) return;
    this.contextMenu.hidden = true;
    this.contextMenu.innerHTML = "";
    this.contextBlockId = null;
    this.contextPoint = null;
  }

  #handlePointerDown(event) {
    const target = event.target instanceof Element ? event.target : null;
    const noteDrag = target?.closest("[data-note-drag]");
    if (noteDrag instanceof HTMLElement && event.button === 0) {
      event.preventDefault();
      event.stopPropagation();
      this.#startNoteDrag(event, noteDrag.dataset.noteDrag, noteDrag);
      return;
    }
    const dragHandle = target?.closest("[data-block-drag]");
    if (dragHandle instanceof HTMLElement && event.button === 0) {
      event.preventDefault();
      event.stopPropagation();
      this.#startBlockDrag(event, dragHandle.dataset.blockDrag, dragHandle);
      return;
    }

    const interactive = target?.closest("button, input, select, textarea, [data-block-id], [data-workspace-note], [data-workspace-action], [data-minimap], [data-quick-add]");
    if (interactive) return;
    if (event.button === 0 && event.shiftKey && target?.closest("[data-workspace-viewport]")) {
      this.#startMarquee(event);
      return;
    }
    if ((event.button === 0 || event.button === 1) && target?.closest("[data-workspace-viewport]")) this.#startPan(event);
  }

  #startNoteDrag(event, noteId, captureElement) {
    const note = (this.project?.workspace.notes ?? []).find((item) => item.id === noteId && item.fileId === this.file?.id);
    const element = this.surface.querySelector(`[data-workspace-note="${cssEscape(noteId)}"]`);
    if (!note || !(element instanceof HTMLElement)) return;
    const start = this.clientToCanvas(event.clientX, event.clientY);
    const original = { x: Number(note.x) || 0, y: Number(note.y) || 0 };
    let next = { ...original };
    let moved = false;
    WorkspaceView.#capturePointer(captureElement, event.pointerId);
    const move = (moveEvent) => {
      if (moveEvent.pointerId !== event.pointerId) return;
      const current = this.clientToCanvas(moveEvent.clientX, moveEvent.clientY);
      moved ||= Math.hypot(moveEvent.clientX - event.clientX, moveEvent.clientY - event.clientY) > 3;
      next = this.#snappedPosition(original.x + current.x - start.x, original.y + current.y - start.y);
      element.style.setProperty("--note-x", `${next.x}px`);
      element.style.setProperty("--note-y", `${next.y}px`);
    };
    const finish = (finishEvent) => {
      captureElement.removeEventListener("pointermove", move);
      captureElement.removeEventListener("pointerup", finish);
      captureElement.removeEventListener("pointercancel", finish);
      if (!moved || finishEvent.type === "pointercancel") {
        element.style.setProperty("--note-x", `${original.x}px`);
        element.style.setProperty("--note-y", `${original.y}px`);
        return;
      }
      this.store.execute("Move canvas note", (project) => {
        const target = (project.workspace.notes ?? []).find((item) => item.id === noteId);
        if (target) { target.x = next.x; target.y = next.y; }
      });
    };
    captureElement.addEventListener("pointermove", move);
    captureElement.addEventListener("pointerup", finish);
    captureElement.addEventListener("pointercancel", finish);
  }

  #handleLibraryPointerDown(event) {
    const target = event.target instanceof Element ? event.target : null;
    // Drag starts from the grip handle only, so touch scrolling the list
    // from anywhere else on the card keeps working. The full-card fallback
    // is kept for mouse users with legacy markup (no grip handle).
    const grip = target?.closest("[data-library-drag]");
    const block = target?.closest("[data-library-block]");
    if (!(block instanceof HTMLElement) || event.button !== 0) return;
    if (target.closest("button")) return;
    if (!grip && event.pointerType !== "mouse") return;
    if (!grip && target?.closest("[data-library-block]") && !block.querySelector("[data-library-drag]")) {
      // Legacy card without a grip: allow whole-card drag for mouse only.
    } else if (!grip) {
      return;
    }
    const definitionId = (grip instanceof HTMLElement ? grip.dataset.libraryDrag : null) || block.dataset.libraryBlock;
    const definition = this.registry.getBlock(definitionId);
    if (!definition) return;
    event.preventDefault();
    this.#startLibraryDrag(event, definition, block);
  }

  #startLibraryDrag(event, definition, captureElement) {
    if (this.drag) this.#cleanupDrag();
    WorkspaceView.#capturePointer(captureElement, event.pointerId);
    this.drag = {
      type: "library",
      pointerId: event.pointerId,
      captureElement,
      definition,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      ghost: null
    };
    this.#bindDragEvents(captureElement);
  }

  #startBlockDrag(event, blockId, captureElement) {
    if (!this.file?.blockState.nodes[blockId]) return;
    if (this.file.blockState.nodes[blockId].locked) {
      this.#announce("This block position is locked.");
      return;
    }
    if (this.drag) this.#cleanupDrag();
    this.#selectBlock(blockId, event.shiftKey || event.metaKey || event.ctrlKey);
    const block = this.file.blockState.nodes[blockId];
    const definition = this.registry.getBlock(block.definitionId);
    const placement = findPlacement(this.file.blockState, blockId);
    const startCanvas = this.clientToCanvas(event.clientX, event.clientY);
    const blockElement = this.surface.querySelector(`[data-block-id="${cssEscape(blockId)}"]`);
    const blockRect = blockElement?.getBoundingClientRect();
    const topLeft = blockRect ? this.clientToCanvas(blockRect.left, blockRect.top) : { x: block.x, y: block.y };
    const selectedRootIds = this.project.workspace.selectedIds.filter((id) => findPlacement(this.file.blockState, id)?.type === "root");
    const movingRootIds = placement?.type === "root"
      ? (selectedRootIds.includes(blockId) && selectedRootIds.length ? selectedRootIds : [blockId])
      : [];
    const originalPositions = Object.fromEntries(movingRootIds.map((id) => {
      const node = this.file.blockState.nodes[id];
      return [id, { x: node.x, y: node.y }];
    }));
    const rootRects = Object.fromEntries(this.file.blockState.roots.map((id) => {
      const node = this.file.blockState.nodes[id];
      const element = this.surface.querySelector(`[data-root-id="${cssEscape(id)}"]`);
      if (!node || !(element instanceof HTMLElement)) return [id, null];
      return [id, { x: node.x, y: node.y, width: element.offsetWidth, height: element.offsetHeight }];
    }).filter(([, rect]) => rect));
    const sourceIds = movingRootIds.length ? movingRootIds : [blockId];
    const physicalEntries = [];
    const physicalIds = new Set();
    for (const sourceId of sourceIds) {
      for (const entry of collectPhysicalSubtree(this.file.blockState, sourceId)) {
        if (physicalIds.has(entry.id)) continue;
        physicalIds.add(entry.id);
        physicalEntries.push(entry);
      }
    }
    const physicsElements = new Map();
    const domParentIds = new Map();
    for (const id of physicalIds) {
      const element = this.surface.querySelector(`[data-block-id="${cssEscape(id)}"]`);
      if (!(element instanceof HTMLElement)) continue;
      physicsElements.set(id, element);
    }
    for (const [id, element] of physicsElements) {
      const parentBlock = element.parentElement?.closest?.("[data-block-id]");
      const parentId = parentBlock?.dataset?.blockId;
      if (parentId && physicalIds.has(parentId)) domParentIds.set(id, parentId);
    }
    WorkspaceView.#capturePointer(captureElement, event.pointerId);
    this.drag = {
      type: "block",
      pointerId: event.pointerId,
      captureElement,
      sourceId: blockId,
      definition,
      placement,
      startX: event.clientX,
      startY: event.clientY,
      startCanvas,
      topLeft,
      offsetX: startCanvas.x - topLeft.x,
      offsetY: startCanvas.y - topLeft.y,
      movingRootIds,
      originalPositions,
      rootRects,
      sourceIds,
      affectedIds: physicalIds,
      physicsElements,
      domParentIds,
      physics: new BlockPhysicsSimulation(physicalEntries, sourceIds),
      physicsFrame: 0,
      lastPhysicsTime: 0,
      returning: false,
      moved: false,
      ghost: null
    };
    for (const [id, element] of physicsElements) {
      element.classList.add("is-physics-member");
      if (sourceIds.includes(id)) element.classList.add("is-drag-origin");
    }
    this.#bindDragEvents(captureElement);
  }

  #bindDragEvents(captureElement) {
    const move = (event) => this.#moveDrag(event);
    const end = (event) => this.#endDrag(event);
    this.drag.move = move;
    this.drag.end = end;
    captureElement.addEventListener("pointermove", move);
    captureElement.addEventListener("pointerup", end);
    captureElement.addEventListener("pointercancel", end);
  }

  #moveDrag(event) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    const distance = Math.hypot(event.clientX - this.drag.startX, event.clientY - this.drag.startY);
    if (!this.drag.moved && distance < 4) return;
    if (!this.drag.moved) {
      this.drag.moved = true;
      this.viewport.classList.add("is-dragging-block");
      this.#markCompatibleTargets();
    }

    if (this.drag.type === "library") {
      if (!this.drag.ghost) this.drag.ghost = this.#createGhost(this.drag.definition);
      if (this.drag.ghost) {
        this.drag.ghost.style.setProperty("--ghost-x", `${event.clientX + 14}px`);
        this.drag.ghost.style.setProperty("--ghost-y", `${event.clientY + 10}px`);
      }
      this.#evaluateDropTarget(event.clientX, event.clientY);
      return;
    }

    const currentCanvas = this.clientToCanvas(event.clientX, event.clientY);
    const deltaX = currentCanvas.x - this.drag.startCanvas.x;
    const deltaY = currentCanvas.y - this.drag.startCanvas.y;
    this.drag.physics?.setSourceTarget(deltaX, deltaY);
    const snapshot = this.drag.physics?.step(16.67, { pinSources: true });
    if (snapshot) this.#applyPhysicsSnapshot(snapshot);
    this.#ensurePhysicsAnimation();
    this.#evaluateDropTarget(event.clientX, event.clientY);
  }

  #endDrag(event) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    const drag = this.drag;
    if (event.type === "pointercancel") {
      if (drag.type === "block" && drag.moved) this.#beginStructuralReturn("Block returned to its valid position.");
      else this.#cleanupDrag();
      return;
    }
    // Pointer capture keeps move/up events flowing to the drag handle/library card,
    // so the last pointermove target can be stale by the time the user releases.
    // Resolve again at the exact release point before committing the connection.
    const target = drag.moved
      ? this.#evaluateDropTarget(event.clientX, event.clientY, { announceInvalid: false })
      : this.dropTarget;
    if (drag.moved) {
      if (drag.type === "library") this.#finishLibraryDrop(event, drag, target);
      else {
        const result = this.#finishBlockDrop(event, drag, target);
        if (result === "return") {
          this.#beginStructuralReturn("Block returned to its valid connection.");
          return;
        }
      }
    }
    this.#cleanupDrag();
  }

  #finishLibraryDrop(event, drag, target) {
    const inWorkspace = this.#isPointInViewport(event.clientX, event.clientY);
    if (!inWorkspace) return;
    const canvas = this.clientToCanvas(event.clientX, event.clientY);
    const position = this.#snappedPosition(canvas.x - 126, canvas.y - 32);
    this.#createBlock(drag.definition.id, position, target?.valid ? target : null);
  }

  #finishBlockDrop(event, drag, target) {
    const inWorkspace = this.#isPointInViewport(event.clientX, event.clientY);
    if (target?.valid) {
      drag.ejectedId = null;
      const candidateState = structuredClone(this.file.blockState);
      try {
        applyStructuralDrop({ blockState: candidateState, registry: this.registry, drag, target });
      } catch (error) {
        this.#announce(error?.message || "That structural connection is no longer valid.");
        return "return";
      }

      const focusIds = new Set([...(drag.affectedIds ?? []), drag.sourceId, target.targetId]);
      const integrity = validateStructuralIntegrity(candidateState, this.registry, { focusIds });
      if (!integrity.ok) {
        this.#announce(integrity.issues[0]?.message || "That drop would create an invalid block structure.");
        return "return";
      }

      this.store.execute("Connect block", (project) => {
        const file = project.files.find((candidate) => candidate.id === project.activeFileId);
        const replaced = applyStructuralDrop({ blockState: file.blockState, registry: this.registry, drag, target });
        if (replaced) drag.ejectedId = replaced;
        pruneWorkspaceGroups(project, file);
        project.workspace.selectedIds = [drag.sourceId];
      });
      drag.committed = true;
      this.onTrack?.("block_connected", { blockId: drag.sourceId, targetId: target.targetId, mode: target.mode });
      if (drag.ejectedId) {
        const ejected = this.file?.blockState?.nodes?.[drag.ejectedId];
        const ejectedDefinition = ejected ? this.registry.getBlock(ejected.definitionId) : null;
        this.#announce(`Block connected, replacing ${ejectedDefinition?.displayName ?? "the previous value"} which moved back to the canvas.`);
      } else {
        this.#announce("Block connected.");
      }
      return "commit";
    }
    if (!inWorkspace) return "return";

    // Dropping a nested block on empty canvas detaches it to a root instead
    // of snapping it back to its old connection.
    if (!drag.movingRootIds.length) {
      const placement = findPlacement(this.file.blockState, drag.sourceId);
      if (placement && placement.type !== "root") {
        const canvas = this.clientToCanvas(event.clientX, event.clientY);
        const position = this.#snappedPosition(canvas.x - 130, canvas.y - 40, this.project?.workspace?.snap);
        const definition = this.registry.getBlock(this.file.blockState.nodes[drag.sourceId]?.definitionId);
        this.store.execute("Detach block", (project) => {
          const file = project.files.find((candidate) => candidate.id === project.activeFileId);
          disconnectToRoot(file.blockState, drag.sourceId, position);
          project.workspace.selectedIds = [drag.sourceId];
        });
        drag.committed = true;
        this.#announce(`${definition?.displayName ?? "Block"} detached to the canvas.`);
        return "commit";
      }
      return "return";
    }
    const currentCanvas = this.clientToCanvas(event.clientX, event.clientY);
    const deltaX = currentCanvas.x - drag.startCanvas.x;
    const deltaY = currentCanvas.y - drag.startCanvas.y;
    const resolvedPositions = this.#resolveRootDropPositions(drag, deltaX, deltaY, this.project?.workspace?.snap);

    this.store.execute("Move block", (project) => {
      const file = project.files.find((candidate) => candidate.id === project.activeFileId);
      const state = file.blockState;
      for (const id of drag.movingRootIds) {
        const node = state.nodes[id];
        const position = resolvedPositions[id];
        if (!node || !position) continue;
        node.x = position.x;
        node.y = position.y;
      }
      reorderRootsByPosition(state);
      project.workspace.selectedIds = [drag.sourceId];
    });
    drag.committed = true;
    const orderNote = this.#rootOrderNote(drag, resolvedPositions);
    this.#announce(orderNote ?? "Block moved.");
    return "commit";
  }

  // Notices when a move changes a stack's top-to-bottom rank, because root
  // order is execution order. Returns an announcement or null.
  #rootOrderNote(drag, resolvedPositions) {
    const roots = this.file?.blockState?.roots ?? [];
    if (roots.length < 2 || !drag.movingRootIds?.length) return null;
    const rankKey = (id, positions = {}) => {
      const node = positions[id] ?? this.file.blockState.nodes[id];
      if (!node) return null;
      return `${Math.round((node.y ?? 0) / (WORKSPACE_GRID / 2))}:${Math.round(node.x ?? 0)}`;
    };
    const before = [...roots].sort((a, b) => String(rankKey(a)).localeCompare(String(rankKey(b)), undefined, { numeric: true }));
    const afterPositions = {};
    for (const id of roots) afterPositions[id] = resolvedPositions[id] ?? this.file.blockState.nodes[id];
    const after = [...roots].sort((a, b) => String(rankKey(a, afterPositions)).localeCompare(String(rankKey(b, afterPositions)), undefined, { numeric: true }));
    const movedId = drag.movingRootIds.find((id) => before.indexOf(id) !== after.indexOf(id));
    if (movedId == null) return null;
    const node = this.file.blockState.nodes[movedId];
    const name = this.registry.getBlock(node?.definitionId)?.displayName ?? "Block";
    const position = after.indexOf(movedId) + 1;
    return `${name} moved to position ${position} of ${after.length}. Output follows top-to-bottom order.`;
  }

  #resolveRootDropPositions(drag, deltaX, deltaY, snap) {
    const moving = new Set(drag.movingRootIds ?? []);
    const candidates = {};
    for (const id of moving) {
      const original = drag.originalPositions?.[id];
      const size = drag.rootRects?.[id];
      if (!original || !size) continue;
      // Infinite canvas: snapped but never clamped, in any direction.
      const raw = this.#snappedPosition(original.x + deltaX, original.y + deltaY, snap);
      candidates[id] = {
        x: raw.x,
        y: raw.y,
        width: size.width,
        height: size.height
      };
    }

    const occupied = Object.entries(drag.rootRects ?? {})
      .filter(([id]) => !moving.has(id))
      .map(([, rect]) => rect);
    if (!occupied.length || !Object.keys(candidates).length) return stripRectSize(candidates);

    const padding = 16;
    for (let pass = 0; pass < 24; pass += 1) {
      const group = boundsOf(Object.values(candidates));
      const collision = occupied.find((rect) => rectanglesOverlap(group, rect, padding));
      if (!collision) break;
      // Infinite canvas: always room to push past, in any direction.
      const shiftY = Math.max(WORKSPACE_GRID, collision.y + collision.height + padding - group.y);
      for (const rect of Object.values(candidates)) rect.y += shiftY;
    }
    return stripRectSize(candidates);
  }

  #createBlock(definitionId, position, target) {
    const definition = this.registry.getBlock(definitionId);
    if (!definition || !this.project) return null;
    let createdId = null;
    let replacedId = null;
    this.store.execute(`Add ${definition.displayName}`, (project) => {
      const file = project.files.find((candidate) => candidate.id === project.activeFileId);
      if (!file || file.language !== definition.language) throw new Error("The block language does not match the active file.");
      const block = createBlockInstance(definition, position);
      createdId = block.id;
      file.blockState.nodes[block.id] = block;
      addRoot(file.blockState, block.id, { x: block.x, y: block.y });
      if (target) {
        if (target.mode === "after") connectAfter({ blockState: file.blockState, registry: this.registry, sourceId: block.id, targetId: target.targetId });
        else if (target.mode === "slot") connectInside({ blockState: file.blockState, registry: this.registry, sourceId: block.id, targetId: target.targetId, slotKey: target.key, index: target.index });
        else if (target.mode === "input") replacedId = connectInput({ blockState: file.blockState, registry: this.registry, sourceId: block.id, targetId: target.targetId, inputKey: target.key, fallbackPosition: position });
        pruneWorkspaceGroups(project, file);
      }
      project.workspace.selectedIds = [block.id];
    });
    if (createdId) {
      this.onBlockAdded?.(definitionId, createdId);
      this.onTrack?.("block_added", { blockId: createdId, definitionId, language: definition.language });
      const replaced = replacedId ? this.file?.blockState?.nodes?.[replacedId] : null;
      if (replaced) {
        const replacedDefinition = this.registry.getBlock(replaced.definitionId);
        this.#announce(`${definition.displayName} added, replacing ${replacedDefinition?.displayName ?? "the previous value"} which moved back to the canvas.`);
      } else {
        this.#announce(`${definition.displayName} added.`);
      }
    }
    return createdId;
  }

  #evaluateDropTarget(clientX, clientY, { announceInvalid = true } = {}) {
    this.#clearDropTarget();
    if (!this.drag || !this.file) return null;

    // elementFromPoint + closest() only considered the innermost target. In nested
    // blocks that target can be an incompatible input/port while the enclosing
    // slot underneath it is perfectly valid. Walk every element under the pointer
    // and every drop-target ancestor, then choose the nearest compatible target.
    const pointElements = typeof document.elementsFromPoint === "function"
      ? document.elementsFromPoint(clientX, clientY)
      : [document.elementFromPoint(clientX, clientY)].filter(Boolean);
    const candidates = collectDropTargetElements(pointElements, this.element);
    let chosen = chooseDropTargetCandidate(candidates, (targetElement) => this.#validateDropTargetElement(targetElement));

    // A container can expose more than one semantic slot. HTML Document is the
    // clearest example: Heading/Text belong in Body while Meta/Stylesheet/Script
    // belong in Head. If the pointer is over an incompatible part of a block,
    // resolve the same block as a whole and route the source into its compatible
    // slot instead of showing "Drop Here" and then refusing the release.
    if (!chosen?.valid) {
      const fallback = this.#findCompatibleBlockLevelTarget(pointElements, clientX, clientY);
      if (fallback) chosen = fallback;
    }

    if (chosen?.valid) {
      chosen.element.classList.add("is-drop-target", "is-valid");
      this.dropTarget = chosen;
      if (this.drag) this.drag.announcedReason = "";
      return chosen;
    }

    if (chosen) {
      chosen.element.classList.add("is-drop-target", "is-invalid");
      this.dropTarget = chosen;
      // Announce only when the reason changes: pointermove fires far more
      // often than a screen reader can speak.
      if (announceInvalid && chosen.reason && this.drag && this.drag.announcedReason !== chosen.reason) {
        this.drag.announcedReason = chosen.reason;
        this.#announce(chosen.reason);
      }
      return chosen;
    }
    if (this.drag) this.drag.announcedReason = "";
    return null;
  }

  #findCompatibleBlockLevelTarget(pointElements, clientX, clientY) {
    if (!this.drag || !this.file) return null;
    const targetIds = collectBlockTargetIds(pointElements, this.element, this.drag.type === "block" ? this.drag.sourceId : null);

    // elementsFromPoint normally gives us every underlying block. Keep a
    // geometry fallback too, because a moved root stack or browser hit-testing
    // quirk can otherwise hide the container exactly at pointerup.
    if (!targetIds.length) {
      for (const element of this.surface.querySelectorAll("[data-block-id]")) {
        if (!(element instanceof HTMLElement)) continue;
        const id = element.dataset.blockId;
        if (!id || id === this.drag.sourceId) continue;
        const rect = element.getBoundingClientRect();
        if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) targetIds.push(id);
      }
    }

    for (const targetId of [...new Set(targetIds)]) {
      const descriptor = this.drag.type === "block"
        ? findPreferredExistingConnectionTarget({
          blockState: this.file.blockState,
          registry: this.registry,
          sourceId: this.drag.sourceId,
          targetId
        })
        : findPreferredConnectionTarget({
          blockState: this.file.blockState,
          registry: this.registry,
          sourceDefinition: this.drag.definition,
          targetId
        });
      if (!descriptor) continue;
      const element = this.#findDropElementForDescriptor(descriptor);
      if (!(element instanceof HTMLElement)) continue;
      return { ...descriptor, element, valid: true, reason: "" };
    }
    return null;
  }

  #findDropElementForDescriptor({ mode, targetId, key, index }) {
    const target = `[data-target-id="${cssEscape(targetId)}"]`;
    if (mode === "slot") {
      const keySelector = `[data-key="${cssEscape(key)}"]`;
      const indexSelector = Number.isInteger(index) ? `[data-index="${index}"]` : "";
      return this.surface.querySelector(`.nx-slot-insertion[data-drop-mode="slot"]${target}${keySelector}${indexSelector}`)
        ?? this.surface.querySelector(`.nx-block-slot[data-drop-mode="slot"]${target}${keySelector}`);
    }
    if (mode === "input") {
      return this.surface.querySelector(`.nx-block-input__socket[data-drop-mode="input"]${target}[data-key="${cssEscape(key)}"]`);
    }
    return this.surface.querySelector(`.nx-block-port[data-drop-mode="after"]${target}`);
  }

  #validateDropTargetElement(targetElement) {
    if (!(targetElement instanceof HTMLElement) || !this.element.contains(targetElement) || !this.drag || !this.file) return null;
    const mode = targetElement.dataset.dropMode;
    const targetId = targetElement.dataset.targetId;
    const key = targetElement.dataset.key;
    if (!mode || !targetId) return null;
    const parsedIndex = Number(targetElement.dataset.index);
    const index = Number.isInteger(parsedIndex) ? parsedIndex : null;
    let verdict;
    if (this.drag.type === "block") {
      verdict = canConnect({
        blockState: this.file.blockState,
        registry: this.registry,
        sourceId: this.drag.sourceId,
        targetId,
        mode,
        key
      });
    } else {
      verdict = canDefinitionConnect({
        blockState: this.file.blockState,
        registry: this.registry,
        sourceDefinition: this.drag.definition,
        targetId,
        mode,
        key
      });
    }
    return { element: targetElement, mode, targetId, key, index, valid: verdict.ok, reason: verdict.reason };
  }

  #clearDropTarget() {
    if (!this.dropTarget) return;
    this.dropTarget.element.classList.remove("is-drop-target", "is-valid", "is-invalid");
    this.dropTarget = null;
  }

  #ensurePhysicsAnimation() {
    const drag = this.drag;
    if (!drag?.physics || drag.physicsFrame) return;
    const tick = (time) => {
      const active = this.drag;
      if (!active?.physics) return;
      active.physicsFrame = 0;
      const delta = active.lastPhysicsTime ? Math.min(34, Math.max(8, time - active.lastPhysicsTime)) : 16.67;
      active.lastPhysicsTime = time;
      const snapshot = active.physics.step(delta, { pinSources: !active.returning });
      this.#applyPhysicsSnapshot(snapshot);
      this.#updateConnectionGeometry();

      if (active.returning && active.physics.isSettled()) {
        const announcement = active.returnAnnouncement;
        this.#cleanupDrag();
        if (announcement) this.#announce(announcement);
        return;
      }
      active.physicsFrame = requestAnimationFrame(tick);
    };
    drag.physicsFrame = requestAnimationFrame(tick);
  }

  #applyPhysicsSnapshot(snapshot) {
    const drag = this.drag;
    if (!drag?.physicsElements) return;
    for (const [id, element] of drag.physicsElements) {
      const state = snapshot.get(id);
      if (!state) continue;
      const parentState = snapshot.get(drag.domParentIds?.get(id));
      const localX = state.x - (parentState?.x ?? 0);
      const localY = state.y - (parentState?.y ?? 0);
      element.style.setProperty("--physics-x", `${roundTenth(localX)}px`);
      element.style.setProperty("--physics-y", `${roundTenth(localY)}px`);
      element.style.transform = "translate3d(var(--physics-x), var(--physics-y), 0)";
    }
  }

  #beginStructuralReturn(message) {
    const drag = this.drag;
    if (!drag?.physics) {
      this.#cleanupDrag();
      return;
    }
    drag.returning = true;
    drag.returnAnnouncement = message;
    drag.physics.releaseToStructure();
    this.#unbindDragPointerEvents(drag);
    this.#clearDropTarget();
    this.#clearCompatibilityTargets();
    this.viewport.classList.add("is-settling-blocks");
    this.#ensurePhysicsAnimation();
  }

  #unbindDragPointerEvents(drag) {
    if (!drag) return;
    drag.captureElement?.removeEventListener("pointermove", drag.move);
    drag.captureElement?.removeEventListener("pointerup", drag.end);
    drag.captureElement?.removeEventListener("pointercancel", drag.end);
    try {
      if (drag.captureElement?.hasPointerCapture?.(drag.pointerId)) drag.captureElement.releasePointerCapture(drag.pointerId);
    } catch {
      // The node may already have been replaced by a committed render.
    }
  }

  #rebuildConnectionLayer() {
    if (!this.file || !this.surface.isConnected) return;
    this.connectionLayer?.remove();
    this.connectionPaths.clear();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("nx-block-connections");
    svg.setAttribute("data-block-connections", "");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", "100000");
    svg.setAttribute("height", "100000");
    for (const edge of listBlockConnectionEdges(this.file.blockState)) {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.classList.add("nx-block-connection", `nx-block-connection--${edge.type}`);
      path.dataset.edgeId = edge.id;
      path.dataset.sourceId = edge.sourceId;
      path.dataset.targetId = edge.targetId;
      path.dataset.connectionType = edge.type;
      if (edge.key) path.dataset.key = edge.key;
      svg.append(path);
      this.connectionPaths.set(edge.id, { edge, path });
    }
    this.surface.prepend(svg);
    this.connectionLayer = svg;
    this.#updateConnectionGeometry();
  }

  #updateConnectionGeometry() {
    if (!this.connectionLayer || !this.file) return;
    const activeIds = this.drag?.affectedIds ?? new Set();
    const rects = new Map();
    const measure = (element) => {
      if (!(element instanceof HTMLElement)) return null;
      let rect = rects.get(element);
      if (!rect) {
        rect = element.getBoundingClientRect();
        rects.set(element, rect);
      }
      return rect;
    };
    for (const { edge, path } of this.connectionPaths.values()) {
      const source = this.surface.querySelector(`[data-block-id="${cssEscape(edge.sourceId)}"]`);
      const target = this.surface.querySelector(`[data-block-id="${cssEscape(edge.targetId)}"]`);
      if (!(source instanceof HTMLElement) || !(target instanceof HTMLElement)) {
        path.setAttribute("d", "");
        continue;
      }
      const geometry = this.#connectionGeometry(edge, source, target, measure);
      path.setAttribute("d", geometry);
      path.classList.toggle("is-active", activeIds.has(edge.sourceId) || activeIds.has(edge.targetId));
      path.classList.toggle("is-stretched", Boolean(this.drag?.moved) && (activeIds.has(edge.sourceId) !== activeIds.has(edge.targetId)));
    }
  }

  #connectionGeometry(edge, source, target, measure = null) {
    const rectOf = measure ?? ((element) => element.getBoundingClientRect());
    const sourceRect = rectOf(source);
    const targetRect = rectOf(target);
    let startClient;
    let endClient;

    if (edge.type === "slot") {
      const slot = source.querySelector(`:scope > .nx-block__slots > .nx-block-slot[data-key="${cssEscape(edge.key)}"]`);
      const slotRect = (slot && rectOf(slot)) || sourceRect;
      startClient = {
        x: slotRect.left + 8,
        y: clamp(targetRect.top + Math.min(22, targetRect.height / 2), slotRect.top + 24, slotRect.bottom - 12)
      };
      endClient = { x: targetRect.left - 5, y: targetRect.top + Math.min(22, targetRect.height / 2) };
    } else if (edge.type === "input") {
      const socket = source.querySelector(`:scope > .nx-block__body .nx-block-input__socket[data-key="${cssEscape(edge.key)}"]`);
      const socketRect = (socket && rectOf(socket)) || sourceRect;
      startClient = { x: socketRect.left + 2, y: socketRect.top + socketRect.height / 2 };
      endClient = { x: targetRect.left - 4, y: targetRect.top + targetRect.height / 2 };
    } else {
      startClient = { x: sourceRect.left + sourceRect.width / 2, y: sourceRect.bottom + 1 };
      endClient = { x: targetRect.left + targetRect.width / 2, y: targetRect.top - 1 };
    }

    const start = this.clientToCanvas(startClient.x, startClient.y);
    const end = this.clientToCanvas(endClient.x, endClient.y);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    if (edge.type === "sequence") {
      const bend = Math.max(10, Math.min(70, Math.abs(dy) * 0.45));
      return `M ${roundTenth(start.x)} ${roundTenth(start.y)} C ${roundTenth(start.x)} ${roundTenth(start.y + bend)}, ${roundTenth(end.x)} ${roundTenth(end.y - bend)}, ${roundTenth(end.x)} ${roundTenth(end.y)}`;
    }
    const control = Math.max(16, Math.min(90, Math.abs(dx) * 0.55 + Math.abs(dy) * 0.08));
    return `M ${roundTenth(start.x)} ${roundTenth(start.y)} C ${roundTenth(start.x + control)} ${roundTenth(start.y)}, ${roundTenth(end.x - control)} ${roundTenth(end.y)}, ${roundTenth(end.x)} ${roundTenth(end.y)}`;
  }

  #cleanupDrag() {
    const drag = this.drag;
    if (drag) {
      this.#unbindDragPointerEvents(drag);
      if (drag.physicsFrame) cancelAnimationFrame(drag.physicsFrame);
      drag.ghost?.remove();
      for (const element of drag.physicsElements?.values?.() ?? []) {
        element.classList.remove("is-drag-origin", "is-physics-member");
        element.style.removeProperty("--physics-x");
        element.style.removeProperty("--physics-y");
        element.style.removeProperty("transform");
      }
    }
    this.#clearDropTarget();
    this.#clearCompatibilityTargets();
    this.viewport.classList.remove("is-dragging-block", "is-settling-blocks");
    this.drag = null;
    this.#updateConnectionGeometry();
  }

  #markCompatibleTargets() {
    if (!this.drag || !this.file) return;
    for (const element of this.surface.querySelectorAll("[data-drop-mode]")) {
      if (!(element instanceof HTMLElement)) continue;
      const mode = element.dataset.dropMode;
      const targetId = element.dataset.targetId;
      const key = element.dataset.key;
      let verdict;
      if (this.drag.type === "block") {
        verdict = canConnect({ blockState: this.file.blockState, registry: this.registry, sourceId: this.drag.sourceId, targetId, mode, key });
      } else {
        verdict = canDefinitionConnect({
          blockState: this.file.blockState,
          registry: this.registry,
          sourceDefinition: this.drag.definition,
          targetId,
          mode,
          key
        });
      }
      element.classList.toggle("is-compatible", Boolean(verdict?.ok));
      element.classList.toggle("is-incompatible", !verdict?.ok);
      if (verdict?.reason) element.dataset.dropReason = verdict.reason;
    }
  }

  #clearCompatibilityTargets() {
    for (const element of this.surface.querySelectorAll(".is-compatible, .is-incompatible")) {
      element.classList.remove("is-compatible", "is-incompatible");
      delete element.dataset.dropReason;
    }
  }

  #createGhost(definition) {
    const ghost = document.createElement("div");
    ghost.className = "nx-drag-ghost";
    ghost.innerHTML = `<div class="nx-drag-label"><span class="nx-block-card__icon">${icon(definition.icon)}</span><span><strong>${escapeHtml(definition.displayName)}</strong><br><span class="nx-muted">${escapeHtml(definition.language.toUpperCase())}</span></span></div>`;
    document.body.append(ghost);
    return ghost;
  }

  #startMarquee(event) {
    this.#closeQuickAdd();
    const viewportRect = this.viewport.getBoundingClientRect();
    const start = { x: event.clientX - viewportRect.left, y: event.clientY - viewportRect.top };
    const marquee = document.createElement("div");
    marquee.className = "nx-selection-marquee";
    this.overlay.append(marquee);
    const additive = event.metaKey || event.ctrlKey;
    const initialSelection = additive ? [...(this.project?.workspace.selectedIds ?? [])] : [];
    WorkspaceView.#capturePointer(this.viewport, event.pointerId);

    const draw = (clientX, clientY) => {
      const current = { x: clientX - viewportRect.left, y: clientY - viewportRect.top };
      const left = Math.min(start.x, current.x);
      const top = Math.min(start.y, current.y);
      const width = Math.abs(current.x - start.x);
      const height = Math.abs(current.y - start.y);
      marquee.style.left = `${left}px`;
      marquee.style.top = `${top}px`;
      marquee.style.width = `${width}px`;
      marquee.style.height = `${height}px`;
      return { left: left + viewportRect.left, top: top + viewportRect.top, right: left + width + viewportRect.left, bottom: top + height + viewportRect.top };
    };

    let latest = draw(event.clientX, event.clientY);
    let frame = 0;
    let lastSignature = "";
    const move = (moveEvent) => {
      latest = draw(moveEvent.clientX, moveEvent.clientY);
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const intersecting = [];
        for (const block of this.surface.querySelectorAll("[data-block-id]")) {
          if (!(block instanceof HTMLElement)) continue;
          const rect = block.getBoundingClientRect();
          if (rect.right >= latest.left && rect.left <= latest.right && rect.bottom >= latest.top && rect.top <= latest.bottom) intersecting.push(block.dataset.blockId);
        }
        const signature = [...initialSelection, ...intersecting].sort().join("\0");
        if (signature === lastSignature) return;
        lastSignature = signature;
        this.#setSelection([...initialSelection, ...intersecting]);
      });
    };
    const end = () => {
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      this.viewport.removeEventListener("pointermove", move);
      this.viewport.removeEventListener("pointerup", end);
      this.viewport.removeEventListener("pointercancel", end);
      marquee.remove();
    };
    this.viewport.addEventListener("pointermove", move);
    this.viewport.addEventListener("pointerup", end);
    this.viewport.addEventListener("pointercancel", end);
  }

  #startPan(event) {
    const startX = event.clientX;
    const startY = event.clientY;
    const initial = { ...this.view };
    let moved = false;
    WorkspaceView.#capturePointer(this.viewport, event.pointerId);
    this.viewport.classList.add("is-panning");
    const move = (moveEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      moved ||= Math.hypot(dx, dy) > 3;
      this.view.panX = initial.panX + dx;
      this.view.panY = initial.panY + dy;
      this.#applyTransform();
    };
    const end = () => {
      this.viewport.removeEventListener("pointermove", move);
      this.viewport.removeEventListener("pointerup", end);
      this.viewport.removeEventListener("pointercancel", end);
      this.viewport.classList.remove("is-panning");
      if (moved) this.#commitView();
      else if (event.button === 0) this.#setSelection([]);
    };
    this.viewport.addEventListener("pointermove", move);
    this.viewport.addEventListener("pointerup", end);
    this.viewport.addEventListener("pointercancel", end);
  }

  #handleWheel(event) {
    if (!this.file) return;
    event.preventDefault();
    // Canvas navigation is intentionally consistent with the Website graph:
    // drag the empty canvas to pan, and use wheel/trackpad/pinch to zoom at
    // the pointer. Shift + wheel remains an optional horizontal pan gesture.
    if (event.shiftKey && !event.ctrlKey && !event.metaKey) {
      this.view.panX -= event.deltaX;
      this.view.panX -= event.deltaY;
      this.#applyTransform();
      this.persistView();
      return;
    }
    const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaMode === 2 ? event.deltaY * this.viewport.clientHeight : event.deltaY;
    const factor = Math.exp(-delta * 0.0015);
    this.#zoomAt(clamp(this.view.zoom * factor, 0.25, 2), event.clientX, event.clientY);
  }

  #handleKeydown(event) {
    if (isTextEntry(event.target)) return;
    const selected = this.project?.workspace.selectedIds ?? [];
    if ((event.metaKey || event.ctrlKey) && ["+", "=", "-", "0"].includes(event.key)) {
      event.preventDefault();
      if (event.key === "-" ) this.zoomOut();
      else if (event.key === "0") this.fitWorkspace();
      else this.zoomIn();
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "a") {
      event.preventDefault();
      this.#setSelection(Object.keys(this.file?.blockState.nodes ?? {}));
      return;
    }
    if (event.key === "/") {
      event.preventDefault();
      const rect = this.viewport.getBoundingClientRect();
      this.#openQuickAdd(rect.left + rect.width / 2, rect.top + Math.min(rect.height / 2, 320));
      return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && selected.length) {
      event.preventDefault();
      this.onAction?.("delete-selection", { ids: selected });
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      this.#setSelection([]);
      return;
    }
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key) && selected.length) {
      event.preventDefault();
      const step = event.shiftKey ? 32 : 8;
      const delta = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step]
      }[event.key];
      this.onAction?.("nudge-selection", { ids: selected, deltaX: delta[0], deltaY: delta[1] });
    }
  }

  #workspaceAction(action) {
    if (action === "zoom-in") this.#zoomAt(clamp(this.view.zoom + 0.1, 0.25, 2));
    else if (action === "zoom-out") this.#zoomAt(clamp(this.view.zoom - 0.1, 0.25, 2));
    else if (action === "fit") this.fitWorkspace();
    else if (action === "reset-view") {
      this.view = { zoom: 1, panX: 0, panY: 0 };
      this.#applyTransform();
      this.#commitView();
    } else if (action === "toggle-grid") {
      this.store.mutateDerived("toggle-grid", (project) => {
        project.workspace.grid = !project.workspace.grid;
      });
    } else if (action === "toggle-minimap") {
      this.store.mutateDerived("toggle-minimap", (project) => {
        project.workspace.minimap = !project.workspace.minimap;
      });
    } else if (action === "focus-library") this.onAction?.("focus-library", {});
    else this.onAction?.(action, {});
  }

  zoomIn() {
    this.#zoomAt(clamp(this.view.zoom + 0.1, 0.25, 2));
  }

  zoomOut() {
    this.#zoomAt(clamp(this.view.zoom - 0.1, 0.25, 2));
  }

  fitWorkspace(filterIds = null) {
    const roots = [...this.surface.querySelectorAll("[data-root-id]")].filter((element) => !filterIds || filterIds.has(element.dataset.rootId));
    if (!roots.length) return;
    const bounds = roots.reduce((result, element) => {
      const id = element.dataset.rootId;
      const node = this.file.blockState.nodes[id];
      if (!node) return result;
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      result.minX = Math.min(result.minX, node.x);
      result.minY = Math.min(result.minY, node.y);
      result.maxX = Math.max(result.maxX, node.x + width);
      result.maxY = Math.max(result.maxY, node.y + height);
      return result;
    }, { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });
    if (!Number.isFinite(bounds.minX)) return;
    const padding = 80;
    const zoom = clamp(Math.min((this.viewport.clientWidth - padding) / Math.max(1, bounds.maxX - bounds.minX), (this.viewport.clientHeight - padding) / Math.max(1, bounds.maxY - bounds.minY), 1.35), 0.25, 2);
    this.view.zoom = zoom;
    this.view.panX = (this.viewport.clientWidth - (bounds.maxX - bounds.minX) * zoom) / 2 - bounds.minX * zoom;
    this.view.panY = (this.viewport.clientHeight - (bounds.maxY - bounds.minY) * zoom) / 2 - bounds.minY * zoom;
    this.#applyTransform();
    this.#commitView();
  }

  #zoomAt(nextZoom, clientX, clientY) {
    const rect = this.viewport.getBoundingClientRect();
    const cx = clientX ?? rect.left + rect.width / 2;
    const cy = clientY ?? rect.top + rect.height / 2;
    const worldX = (cx - rect.left - this.view.panX) / this.view.zoom;
    const worldY = (cy - rect.top - this.view.panY) / this.view.zoom;
    this.view.zoom = nextZoom;
    this.view.panX = cx - rect.left - worldX * nextZoom;
    this.view.panY = cy - rect.top - worldY * nextZoom;
    this.#applyTransform();
    this.persistView();
  }

  #applyTransform() {
    const deviceScale = Math.max(1, Number(globalThis.devicePixelRatio) || 1);
    const renderPanX = Math.round(this.view.panX * deviceScale) / deviceScale;
    const renderPanY = Math.round(this.view.panY * deviceScale) / deviceScale;
    this.surface.style.transform = `translate(${renderPanX}px, ${renderPanY}px) scale(${this.view.zoom})`;
    this.zoomLabel.textContent = `${Math.round(this.view.zoom * 100)}%`;
    const gridOffsetX = renderPanX % (WORKSPACE_GRID * this.view.zoom);
    const gridOffsetY = renderPanY % (WORKSPACE_GRID * this.view.zoom);
    this.viewport.style.setProperty("--grid-offsetX", `${gridOffsetX}px`);
    this.viewport.style.setProperty("--grid-offsetY", `${gridOffsetY}px`);
    const gridSize = WORKSPACE_GRID * this.view.zoom;
    this.viewport.style.backgroundSize = `${gridSize}px ${gridSize}px`;
    this.#renderMinimap();
  }

  #commitView() {
    if (!this.project?.activeFileId) return;
    const fileId = this.project.activeFileId;
    const next = structuredClone(this.view);
    this.store.mutateDerived("workspace-view", (project) => {
      project.workspace.files[fileId] = next;
    });
  }

  #setSelection(ids) {
    const unique = [...new Set(ids)].filter((id) => this.file?.blockState.nodes[id]);
    this.store.mutateDerived("selection", (project) => {
      project.workspace.selectedIds = unique;
    });
  }

  #selectBlock(blockId, additive) {
    const current = this.project.workspace.selectedIds;
    let next;
    if (additive) next = current.includes(blockId) ? current.filter((id) => id !== blockId) : [...current, blockId];
    else next = [blockId];
    this.#setSelection(next);
  }

  #layoutGroupFrames() {
    if (!this.file || !this.project) return;
    for (const frame of this.surface.querySelectorAll("[data-workspace-group]")) {
      const group = (this.project.workspace.groups ?? []).find((item) => item.id === frame.dataset.workspaceGroup);
      if (!group) continue;
      const members = group.blockIds.map((id) => {
        const node = this.file.blockState.nodes[id];
        const element = this.surface.querySelector(`[data-root-id="${cssEscape(id)}"]`);
        return node && element instanceof HTMLElement ? { node, element } : null;
      }).filter(Boolean);
      if (!members.length) { frame.hidden = true; continue; }
      const padX = 28;
      const padTop = 42;
      const padBottom = 28;
      const minX = Math.min(...members.map(({ node }) => node.x)) - padX;
      const minY = Math.min(...members.map(({ node }) => node.y)) - padTop;
      const maxX = Math.max(...members.map(({ node, element }) => node.x + element.offsetWidth)) + padX;
      const maxY = Math.max(...members.map(({ node, element }) => node.y + element.offsetHeight)) + padBottom;
      frame.style.setProperty("--group-x", `${minX}px`);
      frame.style.setProperty("--group-y", `${minY}px`);
      frame.style.setProperty("--group-w", `${Math.max(220, maxX - minX)}px`);
      frame.style.setProperty("--group-h", `${Math.max(120, maxY - minY)}px`);
    }
  }

  #renderMinimap() {
    // Coalesce bursts (pan/zoom frames) into one measurement pass per frame.
    if (this.minimapFrame) return;
    this.minimapFrame = requestAnimationFrame(() => {
      this.minimapFrame = 0;
      this.#renderMinimapNow();
    });
  }

  #renderMinimapNow() {
    if (!this.file || !this.project?.workspace.minimap || this.minimap.hidden) return;
    const roots = this.file.blockState.roots.map((id) => this.file.blockState.nodes[id]).filter(Boolean);
    if (!roots.length) return;
    const zoom = this.view.zoom;
    // Measure real stack sizes so pills match the canvas instead of guessing.
    const sizes = new Map();
    for (const node of roots) {
      const element = this.surface.querySelector(`[data-root-id="${cssEscape(node.id)}"]`);
      const worldW = element instanceof HTMLElement && element.offsetWidth > 0 ? element.offsetWidth / zoom : 260;
      const worldH = element instanceof HTMLElement && element.offsetHeight > 0 ? element.offsetHeight / zoom : 72;
      sizes.set(node.id, { w: worldW, h: worldH });
    }
    let minX = Math.min(...roots.map((node) => node.x));
    let minY = Math.min(...roots.map((node) => node.y));
    let maxX = Math.max(...roots.map((node) => node.x + (sizes.get(node.id)?.w ?? 260)));
    let maxY = Math.max(...roots.map((node) => node.y + (sizes.get(node.id)?.h ?? 72)));
    // Fit the real content (plus breathing room), not the origin or the
    // viewport extents — those used to crush the map into a sliver of frame.
    const padX = Math.max(48, (maxX - minX) * 0.1);
    const padY = Math.max(48, (maxY - minY) * 0.1);
    minX -= padX;
    minY -= padY;
    maxX += padX;
    maxY += padY;
    const width = Math.max(1, maxX - minX);
    const height = Math.max(1, maxY - minY);
    const innerWidth = Math.max(1, this.minimap.clientWidth - 16);
    const innerHeight = Math.max(1, this.minimap.clientHeight - 16);
    const scale = Math.min(innerWidth / width, innerHeight / height);
    // Center the content: without these offsets the whole map pools
    // top-left whenever the content aspect differs from the minimap frame.
    const offsetX = (innerWidth - width * scale) / 2;
    const offsetY = (innerHeight - height * scale) / 2;
    const worldLeft = -this.view.panX / zoom;
    const worldTop = -this.view.panY / zoom;
    const viewportWorldWidth = this.viewport.clientWidth / zoom;
    const viewportWorldHeight = this.viewport.clientHeight / zoom;
    // Clamps grow symmetrically around the true center so tiny pills and
    // boxes still sit where they belong instead of drifting.
    const place = (worldX, worldY, worldW, worldH, minW, minH) => {
      const rawW = worldW * scale;
      const rawH = worldH * scale;
      const w = Math.max(minW, rawW);
      const h = Math.max(minH, rawH);
      return {
        x: offsetX + (worldX - minX) * scale + (rawW - w) / 2,
        y: offsetY + (worldY - minY) * scale + (rawH - h) / 2,
        w,
        h
      };
    };
    const blocks = roots.map((node) => {
      const size = sizes.get(node.id) ?? { w: 260, h: 72 };
      const box = place(node.x, node.y, size.w, size.h, 3, 2);
      return `<span class="nx-minimap__block" style="--mini-x:${box.x}px;--mini-y:${box.y}px;--mini-w:${box.w}px;--mini-h:${box.h}px"></span>`;
    }).join("");
    const view = place(worldLeft, worldTop, viewportWorldWidth, viewportWorldHeight, 8, 6);
    // Keep the viewport indicator on the map: when the camera wanders past
    // the content it presses against the frame edge instead of vanishing.
    view.x = view.w >= innerWidth ? (innerWidth - view.w) / 2 : clamp(view.x, 0, innerWidth - view.w);
    view.y = view.h >= innerHeight ? (innerHeight - view.h) / 2 : clamp(view.y, 0, innerHeight - view.h);
    this.minimapCanvas.innerHTML = `${blocks}<span class="nx-minimap__viewport" style="--mini-vx:${view.x}px;--mini-vy:${view.y}px;--mini-vw:${view.w}px;--mini-vh:${view.h}px"></span>`;
    this.minimap.dataset.minX = String(minX);
    this.minimap.dataset.minY = String(minY);
    this.minimap.dataset.scale = String(scale);
    this.minimap.dataset.offsetX = String(offsetX);
    this.minimap.dataset.offsetY = String(offsetY);
  }

  #handleMinimapPointer(event) {
    if (event.button !== 0 || !this.file) return;
    event.preventDefault();
    // Frozen for the whole gesture so mid-drag re-renders never rescale the
    // map underneath the pointer.
    const scale = Number(this.minimap.dataset.scale || 1);
    const minX = Number(this.minimap.dataset.minX || 0);
    const minY = Number(this.minimap.dataset.minY || 0);
    const offsetX = Number(this.minimap.dataset.offsetX || 0);
    const offsetY = Number(this.minimap.dataset.offsetY || 0);
    const zoom = this.view.zoom;
    const toWorld = (clientX, clientY) => {
      const rect = this.minimapCanvas.getBoundingClientRect();
      return {
        x: minX + (clientX - rect.left - offsetX) / scale,
        y: minY + (clientY - rect.top - offsetY) / scale
      };
    };
    const panToWorld = (worldX, worldY) => {
      this.view.panX = this.viewport.clientWidth / 2 - worldX * zoom;
      this.view.panY = this.viewport.clientHeight / 2 - worldY * zoom;
    };
    // Grab offset between the pointer and the viewport center, kept in
    // world units so the box follows without snapping to the cursor.
    const start = toWorld(event.clientX, event.clientY);
    const centerX = (this.viewport.clientWidth / 2 - this.view.panX) / zoom;
    const centerY = (this.viewport.clientHeight / 2 - this.view.panY) / zoom;
    const grabDX = start.x - centerX;
    const grabDY = start.y - centerY;

    const startClientX = event.clientX;
    const startClientY = event.clientY;
    let moved = false;
    let frame = 0;
    let latest = null;
    WorkspaceView.#capturePointer(this.minimap, event.pointerId);
    this.minimap.classList.add("is-dragging");

    const move = (moveEvent) => {
      const dx = moveEvent.clientX - startClientX;
      const dy = moveEvent.clientY - startClientY;
      if (!moved && Math.hypot(dx, dy) < 3) return;
      moved = true;
      latest = toWorld(moveEvent.clientX, moveEvent.clientY);
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!latest) return;
        panToWorld(latest.x - grabDX, latest.y - grabDY);
        latest = null;
        this.#applyTransform();
      });
    };
    const end = () => {
      this.minimap.removeEventListener("pointermove", move);
      this.minimap.removeEventListener("pointerup", end);
      this.minimap.removeEventListener("pointercancel", end);
      this.minimap.classList.remove("is-dragging");
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      if (moved) {
        // Flush any pointer position that arrived after the last frame.
        if (latest) {
          panToWorld(latest.x - grabDX, latest.y - grabDY);
          latest = null;
          this.#applyTransform();
        }
        this.#commitView();
      } else {
        // Plain click keeps the previous jump-to-center behavior.
        panToWorld(start.x, start.y);
        this.#applyTransform();
        this.#commitView();
      }
    };
    this.minimap.addEventListener("pointermove", move);
    this.minimap.addEventListener("pointerup", end);
    this.minimap.addEventListener("pointercancel", end);
  }

  #handleMinimapKeydown(event) {
    if (!this.file) return;
    const step = (event.shiftKey ? 240 : 60) / this.view.zoom;
    let handled = true;
    if (event.key === "ArrowLeft") this.view.panX += step;
    else if (event.key === "ArrowRight") this.view.panX -= step;
    else if (event.key === "ArrowUp") this.view.panY += step;
    else if (event.key === "ArrowDown") this.view.panY -= step;
    else handled = false;
    if (!handled) return;
    event.preventDefault();
    this.#applyTransform();
    this.persistView();
  }

  #snappedPosition(x, y, snapOverride = this.project?.workspace.snap) {
    const snap = Boolean(snapOverride);
    const grid = WORKSPACE_GRID;
    return {
      x: snap ? Math.round(x / grid) * grid : Math.round(x),
      y: snap ? Math.round(y / grid) * grid : Math.round(y)
    };
  }

  #isPointInViewport(x, y) {
    const rect = this.viewport.getBoundingClientRect();
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  }

  static #capturePointer(element, pointerId) {
    try {
      element?.setPointerCapture?.(pointerId);
    } catch {
      // Released or synthetic pointers have nothing to capture; bound
      // move/up listeners still drive the gesture.
    }
  }

  #announce(message) {
    this.live.textContent = message;
  }
}

function applyStructuralDrop({ blockState, registry, drag, target }) {
  if (target.mode === "after") {
    connectAfter({ blockState, registry, sourceId: drag.sourceId, targetId: target.targetId });
    return null;
  }
  if (target.mode === "slot") {
    connectInside({ blockState, registry, sourceId: drag.sourceId, targetId: target.targetId, slotKey: target.key, index: target.index });
    return null;
  }
  if (target.mode === "input") {
    return connectInput({ blockState, registry, sourceId: drag.sourceId, targetId: target.targetId, inputKey: target.key, fallbackPosition: drag.topLeft }) ?? null;
  }
  throw new Error("Unknown structural drop mode.");
}

export function collectDropTargetElements(pointElements, container) {
  const candidates = [];
  const seen = new Set();
  for (const pointElement of pointElements ?? []) {
    if (!pointElement || typeof pointElement.closest !== "function") continue;
    let candidate = pointElement.closest("[data-drop-mode]");
    while (candidate && container?.contains?.(candidate)) {
      if (!seen.has(candidate)) {
        seen.add(candidate);
        candidates.push(candidate);
      }
      candidate = candidate.parentElement?.closest?.("[data-drop-mode]") ?? null;
    }
  }
  return candidates;
}

export function collectBlockTargetIds(pointElements, container, sourceId = null) {
  const ids = [];
  const seen = new Set();
  for (const pointElement of pointElements ?? []) {
    if (!pointElement || typeof pointElement.closest !== "function") continue;
    const block = pointElement.closest("[data-block-id]");
    if (!block || !container?.contains?.(block)) continue;
    const id = block.dataset?.blockId;
    if (!id || id === sourceId || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

export function chooseDropTargetCandidate(candidates, validate) {
  let firstInvalid = null;
  for (const candidate of candidates ?? []) {
    const target = validate?.(candidate);
    if (!target) continue;
    if (target.valid) return target;
    firstInvalid ??= target;
  }
  return firstInvalid;
}

function pruneWorkspaceGroups(project, file) {
  if (!project?.workspace || !file) return;
  const roots = new Set(file.blockState.roots);
  project.workspace.groups = (project.workspace.groups ?? [])
    .map((group) => group.fileId === file.id ? { ...group, blockIds: group.blockIds.filter((id) => roots.has(id)) } : group)
    .filter((group) => group.fileId !== file.id || group.blockIds.length >= 2);
}

function roundTenth(value) {
  return Math.round((Number(value) || 0) * 10) / 10;
}

function boundsOf(rects) {
  const valid = rects.filter(Boolean);
  if (!valid.length) return { x: 0, y: 0, width: 0, height: 0 };
  const minX = Math.min(...valid.map((rect) => rect.x));
  const minY = Math.min(...valid.map((rect) => rect.y));
  const maxX = Math.max(...valid.map((rect) => rect.x + rect.width));
  const maxY = Math.max(...valid.map((rect) => rect.y + rect.height));
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function rectanglesOverlap(left, right, padding = 0) {
  return left.x < right.x + right.width + padding
    && left.x + left.width + padding > right.x
    && left.y < right.y + right.height + padding
    && left.y + left.height + padding > right.y;
}

function stripRectSize(rects) {
  return Object.fromEntries(Object.entries(rects).map(([id, rect]) => [id, { x: rect.x, y: rect.y }]));
}

function isTextEntry(target) {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target?.isContentEditable;
}
