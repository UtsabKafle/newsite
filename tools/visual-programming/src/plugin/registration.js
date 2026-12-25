import { AppController } from "../app/app-controller.js";
import { createDefaultRegistry } from "../languages/index.js";
import { NexoraBridge } from "../app/adapters/nexora-bridge.js";
import { visualProgrammingManifest } from "./manifest.js";

/**
 * Host-facing registration helper. Adapt only this boundary to NEXORA's actual
 * plugin/router API after the repository is available.
 */
export function registerVisualProgrammingPlugin(host) {
  const registration = {
    manifest: visualProgrammingManifest,
    mount: async (root, options = {}) => {
      const bridge = new NexoraBridge({ host, persistence: options.persistence });
      const controller = new AppController(root, {
        bridge,
        registry: options.registry ?? createDefaultRegistry()
      });
      await controller.init();
      return () => controller.destroy();
    }
  };

  if (host?.plugins?.register) return host.plugins.register(registration);
  if (host?.registerPlugin) return host.registerPlugin(registration);
  return registration;
}
