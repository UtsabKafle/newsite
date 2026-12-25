import { escapeAttribute, escapeHtml, shortType } from "./dom.js";
import { icon } from "./icons.js";
import { inputSuggestions } from "../core/symbol-table.js";
import { SOURCE_CONVERSION_STATUS, isPreservedSourceEdited, normalizeSourceConversionStatus } from "../core/source-preservation.js";

const COLLAPSED_DEFAULTS = new Set(["preservation"]);

export class InspectorView {
  constructor(element, registry, { onInput, onAction, onClose }) {
    this.element = element;
    this.registry = registry;
    this.onInput = onInput;
    this.onAction = onAction;
    this.onClose = onClose;
    this.collapsed = new Set(COLLAPSED_DEFAULTS);
    this.wrapped = new Set();
    this.learnExpanded = false;

    const handleInput = (event) => {
      const control = event.target instanceof HTMLElement ? event.target.closest("[data-inspector-input]") : null;
      if (!(control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement)) return;
      const immediateControl = control instanceof HTMLSelectElement || (control instanceof HTMLInputElement && control.type === "checkbox");
      if (event.type === "input" && immediateControl) return;
      if (event.type === "change" && !immediateControl) return;
      const value = control instanceof HTMLInputElement && control.type === "checkbox" ? control.checked : control.value;
      this.onInput?.(control.dataset.blockId, control.dataset.inputKey, value, { source: "inspector", live: event.type === "input" });
    };
    this.element.addEventListener("input", handleInput);
    this.element.addEventListener("change", handleInput);

    this.element.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      if (target.closest("[data-inspector-close]")) {
        this.onClose?.();
        return;
      }
      const toggle = target.closest('[data-inspector-action="toggle-card"]');
      if (toggle instanceof HTMLElement) {
        this.#toggleCard(toggle.dataset.card);
        return;
      }
      const wrapToggle = target.closest('[data-inspector-action="toggle-wrap"]');
      if (wrapToggle instanceof HTMLElement) {
        const id = wrapToggle.dataset.card || "source";
        if (this.wrapped.has(id)) this.wrapped.delete(id);
        else this.wrapped.add(id);
        this.element.querySelector(`[data-source-pre="${escapeAttribute(id)}"]`)?.classList.toggle("is-wrapped", this.wrapped.has(id));
        wrapToggle.setAttribute("aria-pressed", String(this.wrapped.has(id)));
        wrapToggle.querySelector("span:last-child, span")?.textContent;
        return;
      }
      const copyBtn = target.closest('[data-inspector-action="copy-block-id"], [data-inspector-action="copy-source"], [data-inspector-action="copy-preservation"]');
      if (copyBtn instanceof HTMLElement) {
        this.#copyFromButton(copyBtn);
        return;
      }
      const focusBtn = target.closest('[data-inspector-action="focus-input"]');
      if (focusBtn instanceof HTMLElement) {
        const selector = `[data-inspector-input][data-block-id="${cssEscape(focusBtn.dataset.blockId)}"][data-input-key="${cssEscape(focusBtn.dataset.inputKey)}"]`;
        const control = this.element.querySelector(selector);
        if (control instanceof HTMLElement) {
          control.focus({ preventScroll: false });
          control.scrollIntoView({ block: "nearest" });
        }
        return;
      }
      const resetBtn = target.closest('[data-inspector-action="reset-input"]');
      if (resetBtn instanceof HTMLElement) {
        this.onInput?.(resetBtn.dataset.blockId, resetBtn.dataset.inputKey, resetBtn.dataset.defaultValue ?? "", { source: "inspector", live: false });
        return;
      }
      const docsToggle = target.closest('[data-inspector-action="toggle-docs"]');
      if (docsToggle instanceof HTMLElement) {
        this.learnExpanded = !this.learnExpanded;
        const grid = this.element.querySelector("[data-learn-grid]");
        const extra = this.element.querySelectorAll("[data-learn-extra]");
        extra.forEach((node) => { if (node instanceof HTMLElement) node.hidden = !this.learnExpanded; });
        docsToggle.setAttribute("aria-expanded", String(this.learnExpanded));
        docsToggle.innerHTML = `${icon("down")} ${this.learnExpanded ? "Show less" : `Show ${extra.length} more`}`;
        if (grid) grid.classList.toggle("is-expanded", this.learnExpanded);
        return;
      }
      const action = target.closest("[data-inspector-action]");
      if (action instanceof HTMLElement && action.dataset.inspectorAction) this.onAction?.(action.dataset.inspectorAction, { ...action.dataset });
    });
  }

  #toggleCard(card) {
    if (!card) return;
    if (this.collapsed.has(card)) this.collapsed.delete(card);
    else this.collapsed.add(card);
    const section = this.element.querySelector(`[data-card="${cssEscape(card)}"]`);
    if (!(section instanceof HTMLElement)) return;
    const body = section.querySelector("[data-card-body]");
    const btn = section.querySelector('[data-inspector-action="toggle-card"]');
    const collapsed = this.collapsed.has(card);
    section.classList.toggle("is-collapsed", collapsed);
    if (body instanceof HTMLElement) body.hidden = collapsed;
    if (btn instanceof HTMLElement) {
      btn.setAttribute("aria-expanded", String(!collapsed));
      btn.setAttribute("aria-label", collapsed ? "Expand section" : "Collapse section");
    }
  }

  async #copyFromButton(button) {
    const kind = button.dataset.inspectorAction;
    let text = "";
    if (kind === "copy-block-id") text = button.dataset.blockId ?? "";
    else if (kind === "copy-source") text = this.element.querySelector(`[data-source-pre="${cssEscape(button.dataset.card || "source")}"]`)?.textContent ?? "";
    else if (kind === "copy-preservation") {
      const pre = button.closest(".nx-doc-item")?.querySelector("pre")?.textContent ?? "";
      text = pre;
    }
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.append(area);
      area.select();
      try { document.execCommand("copy"); } catch { /* noop */ }
      area.remove();
    }
    const original = button.innerHTML;
    const iconOnly = button.classList.contains("nx-source-toolbar__btn") || button.classList.contains("nx-icon-btn");
    button.innerHTML = iconOnly ? icon("check") : `${icon("check")} Copied`;
    button.classList.add("is-copied");
    button.disabled = true;
    setTimeout(() => {
      button.innerHTML = original;
      button.classList.remove("is-copied");
      button.disabled = false;
    }, 1200);
  }

  render({ project, problems = [], fragment = "" }) {
    const file = project.files.find((candidate) => candidate.id === project.activeFileId);
    const selectedIds = project.workspace.selectedIds.filter((id) => file?.blockState.nodes[id]);
    const header = this.#header(file, selectedIds, project);
    this.element.innerHTML = `
      <header class="nx-panel-head">
        <div class="nx-panel-head__title">
          <h2 class="nx-panel-title">Inspector</h2>
          <p class="nx-panel-subtitle">${header}</p>
        </div>
        <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-inspector-close aria-label="Close inspector" title="Close inspector">${icon("close")}</button>
      </header>
      <div class="nx-panel-body" data-inspector-body>${this.#body(file, selectedIds, problems, fragment, project)}</div>`;
    this.#applyCollapsedState();
  }

  #applyCollapsedState() {
    for (const card of ["inputs", "preservation", "validation", "source", "learn"]) {
      const section = this.element.querySelector(`[data-card="${card}"]`);
      if (!(section instanceof HTMLElement)) continue;
      const collapsed = this.collapsed.has(card);
      section.classList.toggle("is-collapsed", collapsed);
      const body = section.querySelector("[data-card-body]");
      if (body instanceof HTMLElement) body.hidden = collapsed;
      const btn = section.querySelector('[data-inspector-action="toggle-card"]');
      if (btn instanceof HTMLElement) btn.setAttribute("aria-expanded", String(!collapsed));
    }
    for (const id of this.wrapped) {
      this.element.querySelector(`[data-source-pre="${id}"]`)?.classList.add("is-wrapped");
      const btn = this.element.querySelector(`[data-inspector-action="toggle-wrap"][data-card="${id}"]`);
      if (btn instanceof HTMLElement) btn.setAttribute("aria-pressed", "true");
    }
    if (this.learnExpanded) {
      this.element.querySelectorAll("[data-learn-extra]").forEach((node) => { if (node instanceof HTMLElement) node.hidden = false; });
    }
  }

  #header(file, selectedIds, project) {
    if (!file || !selectedIds.length) return escapeHtml("Properties, validation, source, and learning");
    if (selectedIds.length > 1) return escapeHtml(`${selectedIds.length} blocks selected · ${file.path}`);
    const block = file.blockState.nodes[selectedIds[0]];
    const definition = block ? this.registry.getBlock(block.definitionId) : null;
    const name = definition?.displayName ?? "Block";
    return escapeHtml(`${name} · ${file.path}`);
  }

  #body(file, selectedIds, problems, fragment, project) {
    if (!file || !selectedIds.length) {
      return `<div class="nx-inspector-empty">
        <div>
          <div class="nx-inspector-empty__icon">${icon("inspect")}</div>
          <h3>Select a block</h3>
          <p>Choose a block on the canvas to edit values, inspect generated source, and review learning guidance.</p>
          <div class="nx-inspector-empty__actions">
            <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="focus-library">${icon("search")} Browse blocks</button>
          </div>
          <p class="nx-micro">Tip: click a block, or press <kbd class="nx-kbd">Ctrl</kbd> + <kbd class="nx-kbd">K</kbd> to add one.</p>
        </div>
      </div>`;
    }

    if (selectedIds.length > 1) {
      const items = selectedIds.slice(0, 6).map((id) => {
        const node = file.blockState.nodes[id];
        const def = node ? this.registry.getBlock(node.definitionId) : null;
        return `<li class="nx-inspector-selection__item">
          <button class="nx-inspector-selection__name" type="button" data-inspector-action="select-block" data-block-id="${escapeAttribute(id)}" title="Edit ${escapeAttribute(def?.displayName ?? id)} alone">${icon(def?.icon ?? "blocks")} <span>${escapeHtml(def?.displayName ?? id)}</span></button>
          <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-inspector-action="deselect-block" data-block-id="${escapeAttribute(id)}" aria-label="Remove ${escapeAttribute(def?.displayName ?? id)} from selection" title="Remove from selection">${icon("close")}</button>
        </li>`;
      }).join("");
      const overflow = selectedIds.length > 6 ? `<li class="nx-micro">+${selectedIds.length - 6} more — narrow the selection to edit together.</li>` : "";
      return `<div class="nx-inspector-content">
        <section class="nx-inspector-card" data-card="multi">
          <div class="nx-inspector-card__head"><div><h3>${selectedIds.length} blocks selected</h3><p>${escapeHtml(file.path)} · Use the Canvas for positioning or apply an action to the whole selection.</p></div><span class="nx-badge nx-badge--accent">Multi</span></div>
          <ul class="nx-inspector-selection" aria-label="Selected blocks">${items}${overflow}</ul>
          <div class="nx-inspector-actions" role="group" aria-label="Selection actions">
            <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="align-left" title="Align all selected roots to the left edge">${icon("layout")} Align left</button>
            <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="align-top" title="Align all selected roots to the top edge">${icon("up")} Align top</button>
            <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="distribute-vertical" title="Space selected roots evenly vertically">${icon("rows")} Distribute</button>
            <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="fit-selection" title="Zoom the canvas to fit the selection">${icon("target")} Fit selection</button>
            <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="create-group" title="Group root stacks in a frame">${icon("package")} Create frame</button>
            <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="save-my-block" title="Save this selection to My Blocks">${icon("package")} Save to My Blocks</button>
            <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="duplicate-selection" title="Duplicate every selected block">${icon("duplicate")} Duplicate</button>
          </div>
          <div class="nx-inspector-danger">
            <button class="nx-btn nx-btn--sm nx-btn--danger nx-inspector-action--wide" type="button" data-inspector-action="delete-selection" title="Delete all selected blocks">${icon("trash")} Delete ${selectedIds.length} blocks</button>
          </div>
        </section>
      </div>`;
    }

    const block = file.blockState.nodes[selectedIds[0]];
    const definition = this.registry.getBlock(block.definitionId);
    if (!definition) return `<div class="nx-inspector-empty"><div><div class="nx-inspector-empty__icon">${icon("warning")}</div><h3>Unknown block</h3><p>The selected block definition <span class="nx-mono">${escapeHtml(block.definitionId)}</span> is unavailable. The block is kept so no work is lost.</p><p class="nx-micro">Block ID <span class="nx-mono">${escapeHtml(block.id)}</span></p></div></div>`;
    const blockProblems = problems.filter((problem) => problem.blockId === block.id);

    return `<div class="nx-inspector-content">
      <section class="nx-inspector-card" data-card="identity">
        <div class="nx-inspector-card__head">
          <div>
            <h3>${escapeHtml(definition.displayName)}</h3>
            <p>${escapeHtml(definition.description)}</p>
          </div>
          <span class="nx-badge-group">${this.#badges(block, definition)}</span>
        </div>
        <dl class="nx-inspector-meta">
          <div><dt>ID</dt><dd><span class="nx-mono" title="${escapeAttribute(block.id)}">${escapeHtml(shortId(block.id))}</span> <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-inspector-action="copy-block-id" data-block-id="${escapeAttribute(block.id)}" aria-label="Copy block ID" title="Copy full block ID">${icon("copy")}</button></dd></div>
          <div><dt>Position</dt><dd class="nx-mono">${Math.round(block.x ?? 0)}, ${Math.round(block.y ?? 0)}</dd></div>
          <div><dt>File</dt><dd title="${escapeAttribute(file.path)}">${escapeHtml(file.path)} · ${escapeHtml(file.language)}</dd></div>
        </dl>
        <div class="nx-inspector-actions" role="group" aria-label="Block actions">
          <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="duplicate" data-block-id="${escapeAttribute(block.id)}" title="Duplicate this block">${icon("duplicate")} Duplicate</button>
          <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="center-block" data-block-id="${escapeAttribute(block.id)}" title="Center the canvas on this block">${icon("target")} Center</button>
          <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="disconnect" data-block-id="${escapeAttribute(block.id)}" title="Detach this block to a workspace root">${icon("disconnect")} Detach</button>
          <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="save-my-block" data-block-id="${escapeAttribute(block.id)}" title="Save this block to My Blocks">${icon("package")} Save</button>
        </div>
        <details class="nx-inspector-more"><summary>Organize: collapse, lock, enable</summary>
          <div class="nx-inspector-actions">
            <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="toggle-collapse" data-block-id="${escapeAttribute(block.id)}" title="${block.collapsed ? "Expand on canvas" : "Collapse on canvas"}">${icon(block.collapsed ? "expand" : "collapse")} ${block.collapsed ? "Expand" : "Collapse"}</button>
            <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="toggle-locked" data-block-id="${escapeAttribute(block.id)}" title="${block.locked ? "Allow moving on canvas" : "Prevent moving on canvas"}">${icon("lock")} ${block.locked ? "Unlock" : "Lock"}</button>
            <button class="nx-btn nx-btn--sm" type="button" data-inspector-action="toggle-disabled" data-block-id="${escapeAttribute(block.id)}" title="${block.disabled ? "Include in generated source" : "Exclude from generated source"}">${icon(block.disabled ? "play" : "stop")} ${block.disabled ? "Enable" : "Disable"}</button>
            ${canRenameSymbol(definition) ? `<button class="nx-btn nx-btn--sm" type="button" data-inspector-action="rename-symbol" data-block-id="${escapeAttribute(block.id)}" title="Rename all matching references">${icon("type")} Rename</button>` : ""}
          </div>
        </details>
        <div class="nx-inspector-danger">
          <button class="nx-btn nx-btn--sm nx-btn--danger nx-inspector-action--wide" type="button" data-inspector-action="delete" data-block-id="${escapeAttribute(block.id)}" title="Delete this block">${icon("trash")} Delete block</button>
        </div>
      </section>

      ${definition.inputs.length ? `<section class="nx-inspector-card" data-card="inputs">
        <div class="nx-inspector-card__head"><div><h4>Inputs and values</h4><p>Edit simple values here or directly on the block. Connected values take precedence over fallbacks.</p></div>${this.#collapseButton("inputs", "Inputs section")}</div>
        <div data-card-body><div class="nx-inspector-fields">${definition.inputs.map((inputDefinition) => this.#field(block, inputDefinition, file, project, blockProblems)).join("")}</div></div>
      </section>` : ""}

      ${this.#sourcePreservation(block)}

      <section class="nx-inspector-card" data-card="validation">
        <div class="nx-inspector-card__head"><div><h4>Validation</h4><p>${this.#validationSummary(blockProblems)}</p></div><span class="nx-badge-group"><span class="nx-badge ${blockProblems.some((problem) => problem.severity === "error") ? "nx-badge--danger" : blockProblems.length ? "nx-badge--warning" : "nx-badge--success"}">${this.#validationBadge(blockProblems)}</span>${this.#collapseButton("validation", "Validation section")}</span></div>
        <div data-card-body>${blockProblems.length ? `<div class="nx-doc-grid">${blockProblems.map((problem) => this.#problemItem(problem, block)).join("")}</div><button class="nx-btn nx-btn--ghost nx-btn--sm nx-inspector-action--wide" type="button" data-inspector-action="show-problems" title="Open the Problems panel">${icon("problems")} View all problems</button>` : `<p class="nx-micro">No issues for this block. Run the project to re-validate.</p>`}</div>
      </section>

      <section class="nx-inspector-card" data-card="source">
        <div class="nx-inspector-card__head"><div><h4>Generated source</h4><p>Read-only output generated from this block.</p></div><span class="nx-badge-group">${this.#collapseButton("source", "Generated source section")}</span></div>
        <div data-card-body>
          <div class="nx-source-toolbar" role="toolbar" aria-label="Generated source actions">
            <button class="nx-btn nx-btn--ghost nx-btn--sm nx-source-toolbar__btn" type="button" data-inspector-action="copy-source" data-card="source" data-block-id="${escapeAttribute(block.id)}" title="Copy this block's generated source" aria-label="Copy this block's generated source">${icon("copy")}</button>
            <button class="nx-btn nx-btn--ghost nx-btn--sm nx-source-toolbar__btn" type="button" data-inspector-action="reveal-source" data-block-id="${escapeAttribute(block.id)}" title="Open full source in the bottom panel" aria-label="Open full source in the bottom panel">${icon("code")}</button>
            <button class="nx-btn nx-btn--ghost nx-btn--sm nx-source-toolbar__btn" type="button" data-inspector-action="toggle-wrap" data-card="source" aria-pressed="${this.wrapped.has("source") ? "true" : "false"}" title="Toggle line wrapping" aria-label="Toggle line wrapping">${icon("list")}</button>
          </div>
          ${fragment || block.disabled ? `<pre class="nx-code-fragment${this.wrapped.has("source") ? " is-wrapped" : ""}" data-source-pre="source" tabindex="0" aria-label="Generated source for ${escapeAttribute(definition.displayName)}">${escapeHtml(fragment || "Disabled blocks do not generate executable source.")}</pre>` : `<p class="nx-micro">No source generated for this block.</p>`}
        </div>
      </section>

      <section class="nx-inspector-card" data-card="learn">
        <div class="nx-inspector-card__head"><div><h4>Learn</h4><p>Guidance for this block, based on its current values and validation.</p></div><span class="nx-badge-group"><span class="nx-badge ${learnDifficultyTone(definition.documentation?.difficulty)}" title="Difficulty level">${escapeHtml(definition.documentation?.difficulty || "Beginner")}</span>${this.#collapseButton("learn", "Learn section")}</span></div>
        <div data-card-body>
          ${this.#learnAlert(block, definition, blockProblems)}
          ${this.#learnLive(block, definition, fragment)}
          <div class="nx-doc-grid" data-learn-grid>${this.#learnItems(block, definition, blockProblems, fragment)}</div>
          ${this.#relatedBlocks(definition)}
        </div>
      </section>
    </div>`;
  }

  #collapseButton(card, label) {
    const expanded = !this.collapsed.has(card);
    return `<button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-inspector-action="toggle-card" data-card="${escapeAttribute(card)}" aria-expanded="${expanded ? "true" : "false"}" aria-label="${expanded ? "Collapse" : "Expand"} ${escapeAttribute(label)}" title="${expanded ? "Collapse" : "Expand"}">${icon(expanded ? "up" : "down")}</button>`;
  }

  #badges(block, definition) {
    const badges = [`<span class="nx-badge nx-badge--accent" title="Block kind">${escapeHtml(definition.kind)}</span>`];
    if (block.disabled) badges.push(`<span class="nx-badge nx-badge--warning" title="Excluded from generated source">Disabled</span>`);
    if (block.locked) badges.push(`<span class="nx-badge" title="Position is locked">Locked</span>`);
    if (block.collapsed) badges.push(`<span class="nx-badge" title="Collapsed on canvas">Collapsed</span>`);
    return badges.join("");
  }

  #validationSummary(blockProblems) {
    if (!blockProblems.length) return "This block is valid.";
    const errors = blockProblems.filter((p) => p.severity === "error").length;
    const warnings = blockProblems.length - errors;
    const parts = [];
    if (errors) parts.push(`${errors} error${errors === 1 ? "" : "s"}`);
    if (warnings) parts.push(`${warnings} warning${warnings === 1 ? "" : "s"}`);
    return `${parts.join(" · ")} need${blockProblems.length === 1 ? "s" : ""} attention.`;
  }

  #validationBadge(blockProblems) {
    if (!blockProblems.length) return "Valid";
    const errors = blockProblems.filter((p) => p.severity === "error").length;
    const warnings = blockProblems.length - errors;
    if (errors && warnings) return `${errors}E · ${warnings}W`;
    if (errors) return errors === 1 ? "1 error" : `${errors} errors`;
    return warnings === 1 ? "1 warning" : `${warnings} warnings`;
  }

  #problemItem(problem, block) {
    const canFocus = Boolean(problem.inputKey);
    const inner = `<div class="nx-doc-item__label"><span class="nx-severity nx-severity--${escapeAttribute(problem.severity)}">${escapeHtml(problem.severity)}</span> · ${escapeHtml(problem.code)}${problem.inputKey ? ` · ${escapeHtml(problem.inputKey)}` : ""}</div><div class="nx-doc-item__value">${escapeHtml(problem.message)}${problem.suggestion ? ` <span class="nx-micro">${escapeHtml(problem.suggestion)}</span>` : ""}${canFocus ? ` <span class="nx-micro">— select to focus the field.</span>` : ""}</div>`;
    if (canFocus) {
      return `<button class="nx-doc-item nx-doc-item--action" type="button" data-inspector-action="focus-input" data-block-id="${escapeAttribute(block.id)}" data-input-key="${escapeAttribute(problem.inputKey)}" title="Focus the ${escapeAttribute(problem.inputKey)} field">${inner}</button>`;
    }
    return `<div class="nx-doc-item">${inner}</div>`;
  }

  #sourcePreservation(block) {
    const records = [];
    if (block.sourceMetadata?.preservation) records.push({ label: "Imported construct", record: block.sourceMetadata.preservation, editable: true });
    for (const entry of block.sourceMetadata?.html?.headSequence ?? []) {
      if (entry?.preservation) records.push({ label: "Preserved head source", record: entry.preservation, editable: false });
    }
    const visible = records.filter(({ record }) => {
      try { return normalizeSourceConversionStatus(record.status) !== SOURCE_CONVERSION_STATUS.SUPPORTED; } catch { return true; }
    });
    if (!visible.length) return "";
    const collapsed = this.collapsed.has("preservation");
    const hasUnsupported = visible.some(({ record }) => normalizePreservationStatus(record.status) === SOURCE_CONVERSION_STATUS.UNSUPPORTED);
    const status = hasUnsupported ? SOURCE_CONVERSION_STATUS.UNSUPPORTED : SOURCE_CONVERSION_STATUS.PARTIAL;
    const tone = status === SOURCE_CONVERSION_STATUS.UNSUPPORTED ? "nx-badge--danger" : "nx-badge--warning";
    return `<section class="nx-inspector-card" data-card="preservation">
      <div class="nx-inspector-card__head"><div><h4>Imported source preservation</h4><p>NEXORA keeps original source when visual blocks cannot represent every detail safely.</p></div><span class="nx-badge-group"><span class="nx-badge ${tone}">${escapeHtml(status)}</span>${this.#collapseButton("preservation", "Preservation section")}</span></div>
      <div data-card-body ${collapsed ? "hidden" : ""}><div class="nx-doc-grid">${visible.map(({ label, record, editable }) => preservationDetails(block, label, record, editable)).join("")}</div></div>
    </section>`;
  }

  #field(block, definition, file, project, blockProblems = []) {
    const model = block.inputs[definition.key] ?? { value: "", blockId: null };
    const connectedBlock = model.blockId ? file.blockState.nodes[model.blockId] : null;
    const connectedDefinition = connectedBlock ? this.registry.getBlock(connectedBlock.definitionId) : null;
    const id = `inspector-${block.id}-${definition.key}`;
    const suggestions = inputSuggestions(project, file, block, definition.key, this.registry);
    const listId = suggestions.length ? `${id}-suggestions` : "";
    const fieldProblems = blockProblems.filter((p) => p.inputKey === definition.key);
    const hasError = fieldProblems.some((p) => p.severity === "error");
    const describedBy = fieldProblems.length ? `${id}-error` : "";
    const defaultValue = definition.defaultValue ?? "";
    const isModified = String(model.value ?? "") !== String(defaultValue ?? "");
    const shared = `id="${escapeAttribute(id)}" ${listId ? `list="${escapeAttribute(listId)}"` : ""} data-inspector-input data-block-id="${escapeAttribute(block.id)}" data-input-key="${escapeAttribute(definition.key)}"${describedBy ? ` aria-describedby="${escapeAttribute(describedBy)}"` : ""}${fieldProblems.length ? ` aria-invalid="${hasError ? "true" : "false"}"` : ""}`;
    let control;
    if (definition.control === "checkbox") {
      control = `<input class="nx-checkbox${fieldProblems.length ? " is-invalid" : ""}" type="checkbox" ${shared} ${model.value === true || model.value === "true" ? "checked" : ""}>`;
    } else if (definition.control === "select") {
      control = `<select class="nx-select${fieldProblems.length ? " is-invalid" : ""}" ${shared}>${definition.options.map((option) => `<option value="${escapeAttribute(option)}" ${String(model.value) === String(option) ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}</select>`;
    } else if (definition.multiline) {
      control = `<textarea class="nx-textarea${fieldProblems.length ? " is-invalid" : ""}" ${shared} placeholder="${escapeAttribute(definition.placeholder ?? "")}" rows="3">${escapeHtml(model.value ?? "")}</textarea>`;
    } else {
      control = `<input class="nx-input${fieldProblems.length ? " is-invalid" : ""}" type="${definition.control === "number" ? "number" : "text"}" value="${escapeAttribute(model.value ?? "")}" ${shared} placeholder="${escapeAttribute(definition.placeholder ?? "")}">`;
    }

    const suggestionHtml = suggestions.length ? `<datalist id="${escapeAttribute(listId)}">${suggestions.map((value) => `<option value="${escapeAttribute(value)}"></option>`).join("")}</datalist>` : "";
    const typeHint = definition.accepts.length ? definition.accepts.map(shortType).join(" | ") : definition.control;
    const connected = connectedDefinition ? `<span class="nx-connected-value"><span>${icon(connectedDefinition.icon)} <span>Connected: <strong>${escapeHtml(connectedDefinition.displayName)}</strong></span><span class="nx-type-chip">${escapeHtml(shortType(connectedDefinition.outputType ?? connectedDefinition.connectionType))}</span></span><button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-inspector-action="disconnect-input" data-block-id="${escapeAttribute(block.id)}" data-input-key="${escapeAttribute(definition.key)}" aria-label="Disconnect ${escapeAttribute(definition.label)} value" title="Disconnect value and keep it on the canvas">${icon("close")}</button></span>` : "";
    const valueControl = connectedDefinition
      ? `<details class="nx-fallback-value"${hasError ? " open" : ""}><summary>Fallback value${hasError ? " — review needed" : ""}</summary><div class="nx-fallback-value__control">${control}<span class="nx-micro">Used only if the connection is removed.</span></div></details>`
      : control;
    const errorHtml = fieldProblems.length ? `<p class="nx-field__error" id="${escapeAttribute(id)}-error" role="alert">${icon(hasError ? "error" : "warning")} ${escapeHtml(fieldProblems[0].message)}${fieldProblems.length > 1 ? ` (+${fieldProblems.length - 1} more — see Validation)` : ""}</p>` : "";

    return `<div class="nx-field${fieldProblems.length ? " has-error" : ""}">
      <label class="nx-field__label" for="${escapeAttribute(id)}"><span>${escapeHtml(definition.label)}${definition.required ? ' <span class="nx-required" title="Required">*</span>' : ""}</span><span class="nx-field__tools"><span class="nx-field__hint" title="Accepted types">${escapeHtml(typeHint)}</span>${isModified && !connectedDefinition ? `<button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-inspector-action="reset-input" data-block-id="${escapeAttribute(block.id)}" data-input-key="${escapeAttribute(definition.key)}" data-default-value="${escapeAttribute(String(defaultValue))}" aria-label="Reset ${escapeAttribute(definition.label)} to default" title="Reset to default: ${escapeAttribute(String(defaultValue).slice(0, 40))}">${icon("undo")}</button>` : ""}</span></label>
      ${connected}
      ${valueControl}
      ${errorHtml}
      ${suggestionHtml}
    </div>`;
  }

  #learnAlert(block, definition, blockProblems = []) {
    if (!blockProblems.length) return "";
    const first = blockProblems[0];
    const severity = first.severity === "error" ? "error" : "warning";
    const common = definition.documentation?.commonMistake
      ? `<div class="nx-micro">Common cause: ${escapeHtml(definition.documentation.commonMistake)}</div>`
      : "";
    const focus = first.inputKey
      ? `<button class="nx-btn nx-btn--sm" type="button" data-inspector-action="focus-input" data-block-id="${escapeAttribute(block.id)}" data-input-key="${escapeAttribute(first.inputKey)}" title="Focus the ${escapeAttribute(first.inputKey)} field">Focus field</button>`
      : "";
    return `<div class="nx-learn-alert" role="alert" data-severity="${severity}">${icon(severity === "error" ? "error" : "warning")}<div class="nx-learn-alert__body"><strong>${blockProblems.length} issue${blockProblems.length === 1 ? "" : "s"} on this block.</strong><div>${escapeHtml(first.message)}${first.suggestion ? ` ${escapeHtml(first.suggestion)}` : ""}</div>${common}</div>${focus}</div>`;
  }

  #learnLive(block, definition, fragment) {
    if (!fragment) return "";
    return `<div class="nx-learn-live"><div class="nx-doc-item__label">Live example — from your current values</div><pre class="nx-code-fragment" data-source-pre="learn-live" tabindex="0" aria-label="Live example for ${escapeAttribute(definition.displayName)}">${escapeHtml(fragment)}</pre><div class="nx-learn-live__actions"><button class="nx-btn nx-btn--ghost nx-btn--sm" type="button" data-inspector-action="copy-source" data-card="learn-live" data-block-id="${escapeAttribute(block.id)}" title="Copy live example">${icon("copy")} Copy example</button></div></div>`;
  }

  #learnItems(block, definition, blockProblems = [], fragment) {
    const doc = definition.documentation ?? {};
    const items = [];
    if (doc.explanation) items.push(["What does this do?", doc.explanation]);
    if (doc.why) items.push(["Why would I use this?", doc.why]);
    if (!fragment && doc.example) items.push(["Example", doc.example]);
    if (doc.commonMistake && !blockProblems.length) items.push(["Common mistake", doc.commonMistake]);
    if (doc.learningObjective) items.push(["Learning objective", doc.learningObjective]);
    if (!items.length) return `<p class="nx-micro">No learning notes for this block yet.</p>`;
    return items.map(([label, value], index) => `<div class="nx-doc-item"${index >= 3 ? ' data-learn-extra hidden' : ""}><div class="nx-doc-item__label">${escapeHtml(label)}</div><div class="nx-doc-item__value">${escapeHtml(value)}</div></div>`).join("")
      + (items.length > 3 ? `<button class="nx-btn nx-btn--ghost nx-btn--sm" type="button" data-inspector-action="toggle-docs" aria-expanded="false">${icon("down")} Show ${items.length - 3} more</button>` : "");
  }

  #relatedBlocks(definition) {
    let siblings = [];
    try {
      siblings = this.registry.listBlocks({ language: definition.language, category: definition.category }).filter((item) => item.id !== definition.id).slice(0, 3);
    } catch { siblings = []; }
    if (!siblings.length) return "";
    return `<div class="nx-learn-related"><div class="nx-doc-item__label">See also — same category</div><div class="nx-learn-related__list">${siblings.map((item) => `<button class="nx-btn nx-btn--ghost nx-btn--sm" type="button" data-inspector-action="add-block" data-definition-id="${escapeAttribute(item.id)}" title="Add ${escapeAttribute(item.displayName)} to the canvas">${icon(item.icon)} ${escapeHtml(item.displayName)}</button>`).join("")}</div></div>`;
  }
}

function canRenameSymbol(definition) {
  if (!definition || !["javascript", "python"].includes(definition.language)) return false;
  if (!(definition.inputs ?? []).some((input) => input.key === "name")) return false;
  return [
    "js.variable", "js.constant", "js.assign", "js.value.variable", "js.function", "js.value.call",
    "python.variable", "python.value.variable", "python.function", "python.value.call"
  ].includes(definition.id);
}

function preservationDetails(block, label, record, editable) {
  const status = normalizePreservationStatus(record?.status);
  const location = `${record?.sourceFile ?? "source"}:${record?.startLine ?? "?"}:${record?.startColumn ?? "?"}–${record?.endLine ?? "?"}:${record?.endColumn ?? "?"}`;
  const edited = editable && Object.hasOwn(block.inputs ?? {}, "source") ? isPreservedSourceEdited(block) : false;
  const original = typeof record?.originalSource === "string" ? record.originalSource : null;
  const preview = original === null ? "" : original.length > 3200 ? `${original.slice(0, 3200)}\n… (${original.length - 3200} more characters preserved)` : original;
  return `<div class="nx-doc-item">
    <div class="nx-doc-item__label">${escapeHtml(label)} · ${escapeHtml(status)}</div>
    <div class="nx-doc-item__value">
      <div>${escapeHtml(record?.reason || "Original imported source is retained for fidelity.")}</div>
      <div class="nx-micro">${escapeHtml(location)}${record?.sourceHash ? ` · ${escapeHtml(record.sourceHash)}` : ""}${edited ? " · Raw block edited since import" : ""}</div>
      ${original !== null ? `<details class="nx-preservation-preview"><summary>Show original source</summary><pre class="nx-code-fragment">${escapeHtml(preview)}</pre><button class="nx-btn nx-btn--ghost nx-btn--sm" type="button" data-inspector-action="copy-preservation" title="Copy original source">${icon("copy")} Copy original</button></details>` : ""}
    </div>
  </div>`;
}

function normalizePreservationStatus(status) {
  try { return normalizeSourceConversionStatus(status); } catch { return String(status ?? "UNKNOWN"); }
}

function shortId(id) {
  const text = String(id ?? "");
  return text.length > 14 ? `${text.slice(0, 8)}…${text.slice(-4)}` : text;
}

function learnDifficultyTone(level) {
  const value = String(level ?? "").toLowerCase();
  if (value.includes("adv")) return "nx-badge--accent";
  if (value.includes("inter")) return "nx-badge--warning";
  return "nx-badge--success";
}

function cssEscape(value) {
  if (globalThis.CSS?.escape) return CSS.escape(String(value));
  return String(value).replace(/["\\]/g, "\\$&");
}
