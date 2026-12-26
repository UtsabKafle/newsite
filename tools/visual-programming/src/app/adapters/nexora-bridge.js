import { EventBus } from "../../core/event-bus.js";
import { StandalonePersistenceAdapter } from "./standalone-persistence.js";

/**
 * Keeps all host-specific dependencies at one boundary. During NEXORA integration,
 * replace or extend these methods without changing the block engine or UI modules.
 */
export class NexoraBridge {
  constructor({ host = globalThis.NXApp, persistence } = {}) {
    this.host = host ?? null;
    this.events = new EventBus();
    window.addEventListener("storage", (e) => {
      if (e.key === "consica-theme" && (e.newValue === "light" || e.newValue === "dark") && e.newValue !== this.getTheme()) {
        this.applyTheme(e.newValue);
      }
    });
    this.persistence = persistence ?? this.#resolvePersistence();
  }

  get isHosted() {
    return Boolean(this.host);
  }

  getTheme() {
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  }

  applyTheme(theme) {
    const normalized = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", normalized);
    localStorage.setItem("consica-theme", normalized);
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    themeMeta?.setAttribute("content", normalized === "light" ? "#f5f5f7" : "#0a0a0c");
    this.host?.theme?.apply?.(normalized);
    this.events.emit("theme", normalized);
  }

  toggleTheme() {
    this.applyTheme(this.getTheme() === "light" ? "dark" : "light");
  }

  requestAi(context, action = "open") {
    const payload = { source: "visual-block-programming", action, context };
    if (this.host?.ai?.open) {
      this.host.ai.open(payload);
      return { handled: true };
    }
    if (this.host?.plugins?.aiDock?.open) {
      this.host.plugins.aiDock.open(payload);
      return { handled: true };
    }
    globalThis.dispatchEvent(new CustomEvent("nexora:visual-programming:ai", { detail: payload }));
    return { handled: false };
  }

  track(type, payload = {}) {
    const event = {
      type,
      source: "visual-block-programming",
      timestamp: new Date().toISOString(),
      ...payload
    };
    if (this.host?.analytics?.track) this.host.analytics.track(event);
    else globalThis.dispatchEvent(new CustomEvent("nexora:visual-programming:analytics", { detail: event }));
  }

  #resolvePersistence() {
    const service = this.host?.projects ?? this.host?.persistence;
    if (service?.saveProject && service?.loadProject) return service;
    return new StandalonePersistenceAdapter();
  }
}
