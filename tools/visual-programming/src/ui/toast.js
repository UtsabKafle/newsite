import { escapeHtml } from "./dom.js";
import { icon } from "./icons.js";

export class ToastManager {
  constructor() {
    this.region = document.createElement("div");
    this.region.className = "nx-toast-region";
    this.region.setAttribute("aria-live", "polite");
    this.region.setAttribute("aria-atomic", "false");
    document.body.append(this.region);
  }

  show({ title, message = "", tone = "default", duration = 3600 }) {
    const toast = document.createElement("div");
    toast.className = "nx-toast";
    toast.dataset.tone = tone;
    const iconName = tone === "success" ? "check" : tone === "danger" ? "error" : tone === "warning" ? "warning" : "info";
    toast.innerHTML = `
      <span class="nx-toast__icon">${icon(iconName)}</span>
      <div class="nx-toast__text"><strong>${escapeHtml(title)}</strong>${message ? escapeHtml(message) : ""}</div>
      <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" aria-label="Dismiss notification">${icon("close")}</button>`;
    const remove = () => toast.remove();
    toast.querySelector("button")?.addEventListener("click", remove);
    this.region.append(toast);
    if (duration > 0) setTimeout(remove, duration);
    return toast;
  }

  destroy() {
    this.region.remove();
  }
}
