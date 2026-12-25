import { escapeHtml } from "./dom.js";
import { icon } from "./icons.js";

let tooltipEl = null;
let hideTimeout = null;
let showTimeout = null;

/**
 * Creates the shared tooltip element (appended to body, outside overflow chains).
 */
function ensureTooltip() {
  if (tooltipEl) return tooltipEl;
  tooltipEl = document.createElement("div");
  tooltipEl.className = "nx-block-tooltip";
  tooltipEl.setAttribute("role", "tooltip");
  tooltipEl.hidden = true;
  document.body.append(tooltipEl);
  return tooltipEl;
}

/**
 * Shows the tooltip near a target element, clamped to the viewport on both axes.
 */
function showTooltip(target, text) {
  if (!text) return;
  const tip = ensureTooltip();
  clearTimeout(hideTimeout);
  tip.textContent = text;
  tip.hidden = false;

  const rect = target.getBoundingClientRect();
  const tipWidth = Math.min(260, window.innerWidth - 24);
  const gap = 8;

  // Try right side first
  let left = rect.right + gap;
  let top = rect.top + rect.height / 2;

  // If it would overflow the viewport, flip to the left
  if (left + tipWidth > window.innerWidth - 12) {
    left = Math.max(12, rect.left - tipWidth - gap);
  }
  left = Math.max(12, Math.min(left, window.innerWidth - tipWidth - 12));

  // Clamp top so it stays within viewport
  top = Math.max(48, Math.min(top, window.innerHeight - 48));

  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
  tip.style.transform = "translateY(-50%)";
}

/** Schedules a delayed tooltip; avoids flicker when skimming a long list. */
function scheduleShow(target, text, delay = 450) {
  clearTimeout(showTimeout);
  clearTimeout(hideTimeout);
  showTimeout = setTimeout(() => showTooltip(target, text), delay);
}

function cancelScheduledShow() {
  clearTimeout(showTimeout);
}

/**
 * Hides the tooltip.
 */
function hideTooltip(immediate = false) {
  cancelScheduledShow();
  if (!tooltipEl) return;
  if (immediate) {
    clearTimeout(hideTimeout);
    tooltipEl.hidden = true;
    return;
  }
  hideTimeout = setTimeout(() => {
    if (tooltipEl) tooltipEl.hidden = true;
  }, 80);
}

/** Hides any visible library tooltip immediately (scroll, drag start, etc.). */
export function hideBlockTooltipNow() {
  hideTooltip(true);
}

/**
 * Renders the HTML for a single block card used in the Block Library sidebar.
 *
 * Layout:
 *   [drag handle] [icon] [name + category + badges] [fav] [add]
 *
 * Accessibility notes:
 * - The outer node is an `article`, NOT a button, so the inner favorite/add
 *   buttons are valid HTML and keyboard-safe.
 * - Dragging starts from the grip handle only (`data-library-drag`), which
 *   keeps touch scrolling working when swiping from anywhere else on the card.
 * - Pressing Enter/Space on the card body (not on a button) adds the block;
 *   pressing Enter on the star/fav button only toggles the favorite.
 *
 * @param {object} block        - Block definition from the registry.
 * @param {object} options
 * @param {boolean} options.isFavorite - Whether the block is currently favorited.
 * @param {string} options.highlight - Optional search query used to wrap matches in <mark>.
 * @returns {string} Raw HTML string.
 */
export function renderBlockCard(block, { isFavorite = false, highlight = "" } = {}) {
  const lang = escapeHtml(block.language);
  const id = escapeHtml(block.id);
  const name = escapeHtml(block.displayName);
  const description = escapeHtml(block.description);
  const a11yLabel = escapeHtml(block.accessibilityLabel);
  const category = escapeHtml(block.category);
  const starIcon = isFavorite ? "star-fill" : "star";
  const favLabel = isFavorite ? "Remove from favorites" : "Add to favorites";
  const badge = kindBadge(block);

  return `
    <article class="nx-block-card"
         data-library-block="${id}"
         data-language="${lang}"
         data-tooltip="${description}"
         tabindex="0"
         aria-label="Add ${a11yLabel}. Drag with the grip handle, or press Enter to add.">
      <span class="nx-block-card__grip" data-library-drag="${id}" title="Drag to canvas" aria-hidden="true">${icon("grip")}</span>
      <span class="nx-block-card__icon">${icon(block.icon)}</span>
      <span class="nx-block-card__body">
        <span class="nx-block-card__name">${highlightText(name, highlight)}</span>
        <span class="nx-block-card__meta"><span class="nx-block-card__category">${category}</span>${badge}</span>
      </span>
      <span class="nx-block-card__actions">
        <button class="nx-block-card__btn ${isFavorite ? "is-fav" : ""}"
                type="button"
                data-library-favorite="${id}"
                aria-label="${favLabel}"
                aria-pressed="${isFavorite ? "true" : "false"}"
                title="${favLabel}">${icon(starIcon)}</button>
        <button class="nx-block-card__btn nx-block-card__btn--add"
                type="button"
                data-library-add="${id}"
                aria-label="Add ${name} to the workspace"
                title="Add to canvas">${icon("plus")}</button>
      </span>
    </article>`;
}

/**
 * Short kind/output badge so users can tell flow vs value blocks at a glance
 * without dragging them first.
 */
function kindBadge(block) {
  const kind = String(block.kind ?? "statement");
  const output = block.outputType ?? producedTypeShim(block);
  if (["expression", "value", "boolean"].includes(kind)) {
    const label = output ? shortOutput(output) : kind === "boolean" ? "bool" : "value";
    return `<span class="nx-block-card__badge" title="Value block${output ? ` · outputs ${escapeHtml(output)}` : ""}">◆ ${escapeHtml(label)}</span>`;
  }
  if (kind === "selector" || kind === "attribute") {
    return `<span class="nx-block-card__badge" title="Attaches to a selector or attribute">◎ ${escapeHtml(kind)}</span>`;
  }
  return `<span class="nx-block-card__badge nx-block-card__badge--flow" title="Flow block — stacks vertically">▶ flow</span>`;
}

function producedTypeShim(block) {
  if (block.outputType) return block.outputType;
  if (block.kind === "boolean") return "boolean";
  return "";
}

function shortOutput(type) {
  const value = String(type).split(".").pop() ?? type;
  return value.length > 12 ? `${value.slice(0, 11)}…` : value;
}

function highlightText(safeHtml, query) {
  const needle = String(query ?? "").trim();
  if (!needle) return safeHtml;
  // `safeHtml` is already escaped; highlight the first token only to stay cheap.
  const token = needle.split(/\s+/).filter(Boolean)[0] ?? "";
  if (!token) return safeHtml;
  const escaped = token.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const index = safeHtml.toLowerCase().indexOf(escaped.toLowerCase());
  if (index < 0) return safeHtml;
  return `${safeHtml.slice(0, index)}<mark class="nx-block-card__mark">${safeHtml.slice(index, index + escaped.length)}</mark>${safeHtml.slice(index + escaped.length)}`;
}

/**
 * Initializes tooltip hover behavior on a container element.
 * Call once on the library panel element after mounting.
 *
 * @param {HTMLElement} container
 */
export function initBlockTooltips(container) {
  // pointerenter/leave do not bubble to ancestors, so use over/out with a
  // containment check to avoid flicker when moving between child elements.
  // Hover uses a short delay so skimming a long list doesn't strobe tooltips.
  container.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch") return;
    const card = event.target.closest?.("[data-tooltip]");
    if (card && !(event.relatedTarget instanceof Element && card.contains(event.relatedTarget))) {
      if (!card.dataset.tooltip) return;
      scheduleShow(card, card.dataset.tooltip);
    }
  });

  container.addEventListener("pointerout", (event) => {
    const card = event.target.closest?.("[data-tooltip]");
    if (card && !(event.relatedTarget instanceof Element && card.contains(event.relatedTarget))) {
      hideTooltip();
    }
  });

  // A scrolling list must never leave a stale tooltip floating.
  container.addEventListener("scroll", () => hideTooltip(true), { passive: true, capture: true });
  globalThis.addEventListener("scroll", () => hideTooltip(true), { passive: true, capture: true });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") hideTooltip(true);
  });

  // Touch has no hover: long-press the card body to peek the description.
  let touchTimer = 0;
  container.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch") return;
    const card = event.target.closest?.("[data-tooltip]");
    if (!card || event.target.closest("button") || !card.dataset.tooltip) return;
    clearTimeout(touchTimer);
    touchTimer = setTimeout(() => showTooltip(card, card.dataset.tooltip), 500);
  });
  for (const name of ["pointerup", "pointercancel", "pointermove"]) {
    container.addEventListener(name, () => clearTimeout(touchTimer), { passive: true });
  }
}
