import { producedType } from "../core/connection-engine.js";
import { escapeAttribute, escapeHtml } from "./dom.js";
import { icon } from "./icons.js";

export function renderWorkspaceBlocks(file, registry, { selectedIds = [], problems = [] } = {}) {
  const selected = new Set(selectedIds);
  const problemIds = new Set(problems.map((problem) => problem.blockId).filter(Boolean));
  const rendered = new Set();
  return file.blockState.roots.map((rootId, rootIndex) => {
    const root = file.blockState.nodes[rootId];
    if (!root) return "";
    return `<div class="nx-root-stack" data-root-id="${escapeAttribute(rootId)}" style="--block-x:${finite(root.x)}px;--block-y:${finite(root.y)}px">
      <span class="nx-root-order" title="Program order ${rootIndex + 1}" aria-label="Program order ${rootIndex + 1}">${rootIndex + 1}</span>
      ${renderFlow(file, rootId, registry, { selected, problemIds, rendered })}
    </div>`;
  }).join("");
}

function renderFlow(file, rootId, registry, state) {
  const parts = [];
  const local = new Set();
  let currentId = rootId;
  while (currentId && !local.has(currentId)) {
    local.add(currentId);
    const block = file.blockState.nodes[currentId];
    if (!block) break;
    parts.push(renderBlock(file, block, registry, state, false));
    currentId = block.nextId;
  }
  if (currentId && local.has(currentId)) parts.push(`<div class="nx-badge nx-badge--danger">Cycle detected</div>`);
  return `<div class="nx-flow-stack">${parts.join("")}</div>`;
}

function renderBlock(file, block, registry, state, compact) {
  if (state.rendered.has(block.id)) return `<div class="nx-badge nx-badge--danger">Duplicate reference</div>`;
  state.rendered.add(block.id);
  const definition = registry.getBlock(block.definitionId);
  if (!definition) return `<article class="nx-block has-problem" data-block-id="${escapeAttribute(block.id)}"><div class="nx-block__header"><span class="nx-block__name">Unknown block: ${escapeHtml(block.definitionId)}</span></div></article>`;
  const category = registry.getCategory(definition.language, definition.category);
  const classes = [
    "nx-block",
    compact ? "nx-block--compact" : "",
    state.selected.has(block.id) ? "is-selected" : "",
    state.problemIds.has(block.id) ? "has-problem" : "",
    block.collapsed ? "is-collapsed" : "",
    block.disabled ? "is-disabled" : "",
    block.locked ? "is-locked" : ""
  ].filter(Boolean).join(" ");
  const displayName = compact ? compactName(block, definition) : definition.displayName;
  const body = compact || block.collapsed ? "" : renderInputs(file, block, definition, registry, state);
  const slots = compact || block.collapsed ? "" : renderSlots(file, block, definition, registry, state);
  const footer = compact || block.collapsed || !definition.stackable || definition.standaloneRoot ? "" : `<footer class="nx-block__footer"><span class="nx-block-port nx-drop-target" data-drop-mode="after" data-target-id="${escapeAttribute(block.id)}" aria-label="Connect a statement after ${escapeHtml(definition.displayName)}"></span></footer>`;
  const type = producedType(definition);
  const categoryLabel = `${category?.displayName ?? definition.category}${type ? ` · ${shortType(type)}` : ""}`;
  const hoverText = [definition.description, categoryLabel].filter(Boolean).join(" — ");

  return `<article class="${classes}" data-block-id="${escapeAttribute(block.id)}" data-language="${escapeAttribute(definition.language)}" data-kind="${escapeAttribute(definition.kind)}" tabindex="0" aria-label="${escapeAttribute(definition.accessibilityLabel)} block${state.selected.has(block.id) ? ", selected" : ""}" data-tooltip="${escapeAttribute(`${definition.displayName} — ${hoverText}`)}">
    <header class="nx-block__header">
      <button class="nx-block-drag-handle" type="button" data-block-drag="${escapeAttribute(block.id)}" aria-label="${block.locked ? "Unlock before moving" : "Move"} ${escapeAttribute(definition.displayName)}" ${block.locked ? "disabled" : ""}>${icon(block.locked ? "lock" : "drag")}</button>
      <span class="nx-block__identity">
        <span class="nx-block__name">${escapeHtml(displayName)}</span>
      </span>
      <span class="nx-block__actions">
        <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-block-action="toggle-locked" data-block-id="${escapeAttribute(block.id)}" aria-label="${block.locked ? "Unlock" : "Lock"} ${escapeAttribute(definition.displayName)} position">${icon("lock")}</button>
        <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-block-action="duplicate" data-block-id="${escapeAttribute(block.id)}" aria-label="Duplicate ${escapeAttribute(definition.displayName)}">${icon("duplicate")}</button>
        <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-block-action="toggle-collapse" data-block-id="${escapeAttribute(block.id)}" aria-label="${block.collapsed ? "Expand" : "Collapse"} ${escapeAttribute(definition.displayName)}">${icon(block.collapsed ? "expand" : "collapse")}</button>
        <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-block-action="delete" data-block-id="${escapeAttribute(block.id)}" aria-label="Delete ${escapeAttribute(definition.displayName)}">${icon("trash")}</button>
      </span>
    </header>
    ${body}
    ${slots}
    ${footer}
  </article>`;
}

function renderInputs(file, block, definition, registry, state) {
  if (!definition.inputs.length) return "";
  return `<div class="nx-block__body">${definition.inputs.map((inputDefinition) => {
    const inputModel = block.inputs[inputDefinition.key] ?? { value: "", blockId: null };
    const connected = inputModel.blockId ? file.blockState.nodes[inputModel.blockId] : null;
    const connectedDefinition = connected ? registry.getBlock(connected.definitionId) : null;
    const accepts = inputDefinition.accepts.length ? inputDefinition.accepts.map(shortType).join(" | ") : inputDefinition.control;
    const content = connected
      ? `<span class="nx-block-input__connected">${renderBlock(file, connected, registry, state, true)}<span class="nx-type-chip">${escapeHtml(shortType(producedType(connectedDefinition) ?? "value"))}</span></span>`
      : `<span class="nx-inline-editor">${renderInlineControl(block, inputDefinition, inputModel.value)}${inputDefinition.accepts.length ? `<button class="nx-socket-add" type="button" data-quick-add-target data-target-id="${escapeAttribute(block.id)}" data-key="${escapeAttribute(inputDefinition.key)}" data-mode="input" aria-label="Add a compatible value block">${icon("plus")}</button>` : ""}</span>`;
    return `<div class="nx-block-input">
      <span class="nx-block-input__label" title="Accepts: ${escapeAttribute(accepts)}">${escapeHtml(inputDefinition.label)}<small>${escapeHtml(shortType(accepts))}</small></span>
      <div class="nx-block-input__socket nx-drop-target ${inputDefinition.accepts.length ? "is-connectable" : ""}" data-drop-mode="input" data-target-id="${escapeAttribute(block.id)}" data-key="${escapeAttribute(inputDefinition.key)}" data-accepts="${escapeAttribute(inputDefinition.accepts.join(","))}" aria-label="${escapeAttribute(inputDefinition.label)} input; accepts ${escapeAttribute(accepts)}">${content}</div>
    </div>`;
  }).join("")}</div>`;
}

function renderInlineControl(block, definition, value) {
  const shared = `data-inline-input data-block-id="${escapeAttribute(block.id)}" data-input-key="${escapeAttribute(definition.key)}" aria-label="${escapeAttribute(definition.label)}"`;
  if (definition.control === "checkbox") {
    return `<label class="nx-inline-check"><input type="checkbox" ${shared} ${value === true || value === "true" ? "checked" : ""}><span>${value === true || value === "true" ? "True" : "False"}</span></label>`;
  }
  if (definition.control === "select") {
    return `<select class="nx-inline-control" ${shared}>${definition.options.map((option) => `<option value="${escapeAttribute(option)}" ${String(value) === String(option) ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}</select>`;
  }
  if (definition.multiline) {
    return `<textarea class="nx-inline-control nx-inline-control--multiline" rows="2" ${shared} placeholder="${escapeAttribute(definition.placeholder)}">${escapeHtml(value)}</textarea>`;
  }
  return `<input class="nx-inline-control" type="${definition.control === "number" ? "number" : "text"}" value="${escapeAttribute(value)}" ${shared} placeholder="${escapeAttribute(definition.placeholder)}">`;
}

function renderSlots(file, block, definition, registry, state) {
  if (!definition.slots.length) return "";
  return `<div class="nx-block__slots">${definition.slots.map((slotDefinition) => {
    const roots = block.children?.[slotDefinition.key] ?? [];
    const insertion = (index) => `<div class="nx-slot-insertion nx-drop-target" data-drop-mode="slot" data-target-id="${escapeAttribute(block.id)}" data-key="${escapeAttribute(slotDefinition.key)}" data-index="${index}" aria-label="Insert at position ${index + 1}"><span>Drop here</span></div>`;
    const content = roots.length
      ? `${insertion(0)}${roots.map((rootId, index) => `${renderFlow(file, rootId, registry, state)}${insertion(index + 1)}`).join("")}`
      : `<div class="nx-block-slot__empty">Drop compatible blocks here</div>${insertion(0)}`;
    return `<section class="nx-block-slot nx-drop-target" data-drop-mode="slot" data-target-id="${escapeAttribute(block.id)}" data-key="${escapeAttribute(slotDefinition.key)}" data-index="${roots.length}" aria-label="${escapeAttribute(slotDefinition.label)} slot">
      <div class="nx-block-slot__label"><span>${escapeHtml(slotDefinition.label)}</span><span>${roots.length} flow${roots.length === 1 ? "" : "s"}</span></div>
      ${content}
    </section>`;
  }).join("")}</div>`;
}

function compactName(block, definition) {
  const firstInput = definition.inputs[0];
  if (!firstInput) return definition.displayName;
  const value = block.inputs?.[firstInput.key]?.value;
  const rendered = String(value ?? "").trim();
  return rendered ? `${definition.displayName}: ${rendered}` : definition.displayName;
}

function shortType(value) {
  const text = String(value ?? "");
  if (text.includes(" | ")) return text.split(" | ").map(shortType).join(" | ");
  return text.split(".").at(-1) || text;
}

function finite(value) {
  return Number.isFinite(value) ? Math.round(value * 10) / 10 : 0;
}
