import { escapeHtml } from "./dom.js";
import { icon } from "./icons.js";

export class ModalManager {
  constructor() {
    this.active = null;
    this.boundKeydown = (event) => {
      if (event.key === "Escape" && this.active) this.close();
      // Keep keyboard focus inside the open dialog.
      if (event.key === "Tab" && this.active) {
        const focusable = [...this.active.querySelectorAll("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])")]
          .filter((element) => element.offsetParent !== null || element === document.activeElement);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", this.boundKeydown);
  }

  open({ title, subtitle = "", body = "", footer = "", size = "default", closeLabel = "Close" }) {
    this.close();
    const layer = document.createElement("div");
    layer.className = "nx-modal-layer";
    layer.innerHTML = `
      <button class="nx-modal-backdrop" type="button" data-modal-close aria-label="${escapeHtml(closeLabel)}"></button>
      <section class="nx-modal-card ${size === "small" ? "nx-modal-card--sm" : size === "wide" ? "nx-modal-card--wide" : ""}" role="dialog" aria-modal="true" aria-labelledby="nx-modal-title">
        <header class="nx-modal-head">
          <div>
            <h2 class="nx-modal-title" id="nx-modal-title">${escapeHtml(title)}</h2>
            ${subtitle ? `<p class="nx-modal-subtitle">${escapeHtml(subtitle)}</p>` : ""}
          </div>
          <button class="nx-icon-btn nx-icon-btn--flat" type="button" data-modal-close aria-label="${escapeHtml(closeLabel)}">${icon("close")}</button>
        </header>
        <div class="nx-modal-body">${body}</div>
        ${footer ? `<footer class="nx-modal-foot">${footer}</footer>` : ""}
      </section>`;
    document.body.append(layer);
    layer.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest("[data-modal-close]")) this.close();
    });
    this.active = layer;
    queueMicrotask(() => layer.querySelector("button, input, select, textarea, [tabindex]:not([tabindex='-1'])")?.focus());
    return layer;
  }

  close() {
    this.active?.remove();
    this.active = null;
  }

  confirm({ title, message, confirmLabel = "Confirm", cancelLabel = "Cancel", danger = false }) {
    return new Promise((resolve) => {
      const layer = this.open({
        title,
        body: `<p class="nx-dialog-message">${escapeHtml(message)}</p>`,
        footer: `
          <button class="nx-btn nx-btn--ghost" type="button" data-confirm-cancel>${escapeHtml(cancelLabel)}</button>
          <button class="nx-btn ${danger ? "nx-btn--danger" : "nx-btn--primary"}" type="button" data-confirm-accept>${escapeHtml(confirmLabel)}</button>`,
        size: "small"
      });
      layer.querySelector("[data-confirm-cancel]")?.addEventListener("click", () => {
        this.close();
        resolve(false);
      });
      layer.querySelector("[data-confirm-accept]")?.addEventListener("click", () => {
        this.close();
        resolve(true);
      });
      const backdrop = layer.querySelector("[data-modal-close]");
      backdrop?.addEventListener("click", () => resolve(false), { once: true });
    });
  }

  destroy() {
    this.close();
    document.removeEventListener("keydown", this.boundKeydown);
  }
}
