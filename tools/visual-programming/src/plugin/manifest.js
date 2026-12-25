export const visualProgrammingManifest = Object.freeze({
  id: "visual-block-programming",
  name: "NEXORA Visual Block Programming",
  version: "0.1.0",
  route: "/playground/visual-programming",
  navigation: {
    parent: "playground",
    label: "Visual Programming",
    icon: "blocks"
  },
  capabilities: [
    "blocks-to-source",
    "html-preview",
    "javascript-runtime",
    "python-runtime",
    "project-import-export",
    "offline-editing",
    "ai-context-handoff",
    "learning-events"
  ],
  projectSchemaVersion: 1
});
