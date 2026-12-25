const CACHE_NAME = "nexora-vbp-v23";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./public/manifest.webmanifest",
  "./src/app/adapters/nexora-bridge.js",
  "./src/app/adapters/indexeddb-project-store.js",
  "./src/app/adapters/standalone-persistence.js",
  "./src/app/app-controller.js",
  "./src/core/block-factory.js",
  "./src/core/block-graph.js",
  "./src/core/block-physics.js",
  "./src/core/block-registry.js",
  "./src/core/clipboard.js",
  "./src/core/connection-engine.js",
  "./src/core/event-bus.js",
  "./src/core/history-manager.js",
  "./src/core/ids.js",
  "./src/core/project-store.js",
  "./src/core/project-paths.js",
  "./src/core/relationships.js",
  "./src/core/serializer.js",
  "./src/core/source-mapping.js",
  "./src/core/source-preservation.js",
  "./src/core/site-graph.js",
  "./src/core/site-graph-layout.js",
  "./src/core/symbol-table.js",
  "./src/core/validator.js",
  "./src/core/website-builder.js",
  "./src/generators/source-generator.js",
  "./src/languages/css.js",
  "./src/languages/html.js",
  "./src/languages/index.js",
  "./src/languages/javascript.js",
  "./src/languages/python.js",
  "./src/languages/shared.js",
  "./src/main.js",
  "./src/theme-init.js",
  "./src/plugin/index.js",
  "./src/plugin/manifest.js",
  "./src/plugin/registration.js",
  "./src/project/exporter.js",
  "./src/project/migrations.js",
  "./src/project/templates.js",
  "./src/project/zip.js",
  "./src/runtime/python-runtime.js",
  "./src/runtime/web-runtime.js",
  "./src/source-import/block-graph-builder.js",
  "./src/source-import/css-block-mapper.js",
  "./src/source-import/css-importer.js",
  "./src/source-import/css-parser.js",
  "./src/source-import/html-block-mapper.js",
  "./src/source-import/html-importer.js",
  "./src/source-import/html-parser.js",
  "./src/source-import/stable-id.js",
  "./src/source-import/import-coordinator.js",
  "./src/source-import/import-diagnostics.js",
  "./src/source-import/import-performance.js",
  "./src/source-import/import-report.js",
  "./src/source-import/import-validator.js",
  "./src/source-import/import-session.js",
  "./src/source-import/intermediate-representation.js",
  "./src/source-import/javascript-block-mapper.js",
  "./src/source-import/javascript-importer.js",
  "./src/source-import/javascript-parser.js",
  "./src/source-import/project-relationship-resolver.js",
  "./src/source-import/project-stage-transaction.js",
  "./src/source-import/relationship-metadata.js",
  "./src/vendor/acorn.mjs",
  "./src/ui/block-view.js",
  "./src/ui/block-card.js",
  "./src/ui/bottom-panel.js",
  "./src/ui/dom.js",
  "./src/ui/highlight.js",
  "./src/ui/icons.js",
  "./src/ui/inspector.js",
  "./src/ui/library.js",
  "./src/ui/modal.js",
  "./src/ui/shell.js",
  "./src/ui/site-graph.js",
  "./src/ui/statusbar.js",
  "./src/ui/toast.js",
  "./src/ui/toolbar.js",
  "./src/ui/workspace.js",
  "./src/styles/base.css",
  "./src/styles/controls.css",
  "./src/styles/panels.css",
  "./src/styles/responsive.css",
  "./src/styles/shell.css",
  "./src/styles/variables.css",
  "./src/styles/workspace.css",
  "./sw.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const failures = [];
    await Promise.all(CORE_ASSETS.map(async (asset) => {
      try {
        const response = await fetch(asset, { cache: "no-cache" });
        if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
        await cache.put(asset, response);
      } catch (error) {
        failures.push({ asset, error: String(error?.message ?? error) });
      }
    }));
    if (!(await cache.match("./index.html"))) {
      throw new Error("Service worker installation failed because the application shell could not be cached.");
    }
    if (failures.length) console.warn("Some optional offline assets were not cached.", failures);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first: always prefer fresh sources so updated code is never
  // shadowed by an older cached module. Fall back to the cache only when the
  // network is unavailable (offline support), then to the shell document.
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === "navigate") return caches.match("./index.html");
        return Response.error();
      })
  );
});
