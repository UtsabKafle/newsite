import { stableImportId } from "./stable-id.js";

const DEFINITION_BY_TYPE = Object.freeze({
  "javascript.assignment": "js.assign",
  "javascript.console-log": "js.console.log",
  "javascript.comment": "js.comment",
  "javascript.if": "js.if",
  "javascript.if-else": "js.if-else",
  "javascript.for": "js.for",
  "javascript.while": "js.while",
  "javascript.function": "js.function",
  "javascript.call": "js.call",
  "javascript.return": "js.return",
  "javascript.event": "js.event",
  "javascript.timeout": "js.timeout",
  "javascript.dom-set-text": "js.dom.set-text",
  "javascript.dom-toggle-class": "js.dom.toggle-class",
  "javascript.dom-set-attribute": "js.dom.set-attribute",
  "javascript.try-catch": "js.try-catch",
  "javascript.break": "js.break",
  "javascript.continue": "js.continue",
  "javascript.raw": "js.raw",
  "javascript.value.string": "js.value.string",
  "javascript.value.number": "js.value.number",
  "javascript.value.boolean": "js.value.boolean",
  "javascript.value.variable": "js.value.variable",
  "javascript.value.array": "js.value.array",
  "javascript.value.object": "js.value.object",
  "javascript.value.binary": "js.value.binary",
  "javascript.value.comparison": "js.value.comparison",
  "javascript.value.logical": "js.value.logical",
  "javascript.value.not": "js.value.not",
  "javascript.value.property": "js.value.property",
  "javascript.value.index": "js.value.index",
  "javascript.value.length": "js.value.length",
  "javascript.value.convert": "js.value.convert",
  "javascript.value.call": "js.value.call",
  "javascript.value.dom-select": "js.value.dom-select"
});

export function createJavaScriptBlockMappingPlan(sourceFile) {
  if (!sourceFile?.nodes || sourceFile.language !== "javascript") throw new Error("A JavaScript intermediate file is required.");
  const mappings = new Map();
  for (const node of Object.values(sourceFile.nodes)) {
    const definitionId = definitionForNode(node);
    if (!definitionId) continue;
    mappings.set(node.id, {
      definitionId,
      blockId: stableImportId("block_js", sourceFile.path, node.id, definitionId),
      values: valuesForNode(node, definitionId),
      sourceMetadata: sourceMetadataForNode(node),
      placement: placementForNode(node)
    });
  }
  return {
    mappings,
    resolveNode(node) {
      return mappings.get(node.id) ?? null;
    }
  };
}

function definitionForNode(node) {
  if (node.type === "javascript.variable") return node.properties?.declarationKind === "const" ? "js.constant" : "js.variable";
  return DEFINITION_BY_TYPE[node.type] ?? null;
}

function valuesForNode(node, definitionId) {
  const properties = node.properties ?? {};
  if (definitionId === "js.variable" || definitionId === "js.constant") return { name: properties.name ?? "value", value: properties.value ?? "undefined" };
  if (definitionId === "js.assign") return { name: properties.name ?? "value", value: properties.value ?? "undefined" };
  if (definitionId === "js.console.log") return { value: properties.value ?? "undefined" };
  if (definitionId === "js.comment") return { text: properties.text ?? "" };
  if (definitionId === "js.if" || definitionId === "js.if-else" || definitionId === "js.while") return { condition: properties.condition ?? "false" };
  if (definitionId === "js.for") return { counter: properties.counter ?? "i", start: properties.start ?? "0", end: properties.end ?? "0", step: properties.step ?? "1" };
  if (definitionId === "js.function") return { name: properties.name ?? "run", parameters: properties.parameters ?? "", async: Boolean(properties.async) };
  if (definitionId === "js.call" || definitionId === "js.value.call") return { name: properties.name ?? "run", arguments: properties.arguments ?? "" };
  if (definitionId === "js.return") return { value: properties.value ?? "undefined" };
  if (definitionId === "js.event") return { target: properties.target ?? "document", event: properties.event ?? "click", eventName: properties.eventName ?? "event" };
  if (definitionId === "js.timeout") return { milliseconds: properties.milliseconds ?? "0" };
  if (definitionId === "js.dom.set-text") return { target: properties.target ?? "document.body", value: properties.value ?? '""' };
  if (definitionId === "js.dom.toggle-class") return { target: properties.target ?? "document.body", className: properties.className ?? "active" };
  if (definitionId === "js.dom.set-attribute") return { target: properties.target ?? "document.body", name: properties.name ?? "aria-label", value: properties.value ?? '""' };
  if (definitionId === "js.try-catch") return { errorName: properties.errorName ?? "error" };
  if (definitionId === "js.raw") return { source: properties.source ?? node.rawSource ?? "" };
  if (definitionId === "js.value.string" || definitionId === "js.value.number" || definitionId === "js.value.boolean") return { value: properties.value ?? "" };
  if (definitionId === "js.value.variable") return { name: properties.name ?? "value" };
  if (definitionId === "js.value.array") return { items: properties.items ?? "" };
  if (definitionId === "js.value.object") return { properties: properties.properties ?? "" };
  if (definitionId === "js.value.binary") return { left: properties.left ?? "0", operator: properties.operator ?? "+", right: properties.right ?? "0" };
  if (definitionId === "js.value.comparison") return { left: properties.left ?? "undefined", operator: properties.operator ?? "===", right: properties.right ?? "undefined" };
  if (definitionId === "js.value.logical") return { left: properties.left ?? "false", operator: properties.operator ?? "&&", right: properties.right ?? "false" };
  if (definitionId === "js.value.not") return { value: properties.value ?? "false" };
  if (definitionId === "js.value.property") return { object: properties.object ?? "undefined", property: properties.property ?? "value" };
  if (definitionId === "js.value.index") return { collection: properties.collection ?? "[]", index: properties.index ?? "0" };
  if (definitionId === "js.value.length") return { value: properties.value ?? "[]" };
  if (definitionId === "js.value.convert") return { type: properties.type ?? "String", value: properties.value ?? "undefined" };
  if (definitionId === "js.value.dom-select") return { selector: properties.selector ?? "body" };
  return {};
}

function sourceMetadataForNode(node) {
  return {
    importedFromSource: true,
    javascript: {
      ...(node.metadata?.javascript ? structuredClone(node.metadata.javascript) : {}),
      supportStatus: node.supportStatus,
      declarationKind: node.properties?.declarationKind ?? node.metadata?.javascript?.declarationKind ?? null
    }
  };
}

function placementForNode(node) {
  const placement = node.metadata?.javascript?.placement;
  if (!placement || placement.type === "root") return { type: "root" };
  if (placement.type === "slot") return { type: "slot", parentNodeId: node.parentId, key: placement.key, index: placement.index ?? null };
  if (placement.type === "input") return { type: "input", parentNodeId: node.parentId, key: placement.key };
  return { type: "root" };
}
