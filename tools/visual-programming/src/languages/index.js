import { BlockRegistry } from "../core/block-registry.js";
import { registerCss } from "./css.js";
import { registerHtml } from "./html.js";
import { registerJavaScript } from "./javascript.js";
import { registerPython } from "./python.js";

export function createDefaultRegistry() {
  const registry = new BlockRegistry();
  registerHtml(registry);
  registerCss(registry);
  registerJavaScript(registry);
  registerPython(registry);
  return registry;
}
