export function input(key, label, options = {}) {
  return { key, label, ...options };
}

export function slot(key, label, accepts, options = {}) {
  return { key, label, ...options };
}

export function docs(explanation, { why = "", example = "", commonMistake = "", difficulty = "Beginner", learningObjective = "" } = {}) {
  return { explanation, why, example, commonMistake, difficulty, learningObjective };
}

export function attrs(block, context, keys = ["id", "className"]) {
  const parts = [];
  for (const key of keys) {
    const value = context.input(block, key, "").trim();
    if (!value) continue;
    const name = key === "className" ? "class" : key;
    parts.push(`${name}="${context.htmlAttribute(value)}"`);
  }
  return parts.length ? ` ${parts.join(" ")}` : "";
}

export function preservedHtmlAttrs(block, context, consumedNames = []) {
  const attributes = block?.sourceMetadata?.html?.attributes;
  if (!Array.isArray(attributes) || !attributes.length) return "";
  const consumed = new Set(consumedNames.map((name) => String(name).toLowerCase()));
  const seen = new Set();
  const output = [];
  for (const attribute of attributes) {
    const name = String(attribute?.name ?? "").trim();
    const lower = name.toLowerCase();
    if (!name || consumed.has(lower) || seen.has(lower) || !safeHtmlAttributeName(name)) continue;
    seen.add(lower);
    const value = String(attribute?.value ?? "");
    output.push(value === "" ? name : `${name}="${context.htmlAttribute(value)}"`);
  }
  return output.length ? ` ${output.join(" ")}` : "";
}

export function sourceHtmlAttribute(block, name) {
  const attributes = block?.sourceMetadata?.html?.attributes;
  if (!Array.isArray(attributes)) return null;
  const lower = String(name ?? "").toLowerCase();
  const attribute = attributes.find((item) => String(item?.name ?? "").toLowerCase() === lower);
  return attribute ? String(attribute.value ?? "") : null;
}

export function allSourceHtmlAttrs(attributes, context) {
  if (!Array.isArray(attributes) || !attributes.length) return "";
  const seen = new Set();
  const output = [];
  for (const attribute of attributes) {
    const name = String(attribute?.name ?? "").trim();
    const lower = name.toLowerCase();
    if (!name || seen.has(lower) || !safeHtmlAttributeName(name)) continue;
    seen.add(lower);
    const value = String(attribute?.value ?? "");
    output.push(value === "" ? name : `${name}="${context.htmlAttribute(value)}"`);
  }
  return output.length ? ` ${output.join(" ")}` : "";
}

export function registerCategories(registry, language, categories) {
  categories.forEach((category, index) => registry.registerCategory({ language, order: index, ...category }));
}

function safeHtmlAttributeName(name) {
  for (const character of name) {
    const code = character.charCodeAt(0);
    if (code <= 0x20 || code === 0x7f || character === '"' || character === "'" || character === ">" || character === "/" || character === "=") return false;
  }
  return true;
}
