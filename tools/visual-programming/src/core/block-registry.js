const VALID_KINDS = new Set([
  "statement",
  "expression",
  "value",
  "boolean",
  "container",
  "attribute",
  "selector",
  "function",
  "event",
  "loop",
  "conditional"
]);

function assertString(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError(`${label} must be a non-empty string.`);
  }
}

function normalizeInput(input) {
  assertString(input.key, "Block input key");
  return Object.freeze({
    key: input.key,
    label: input.label ?? input.key,
    control: input.control ?? "text",
    defaultValue: input.defaultValue ?? "",
    required: Boolean(input.required),
    accepts: Object.freeze([...(input.accepts ?? [])]),
    options: Object.freeze([...(input.options ?? [])]),
    placeholder: input.placeholder ?? "",
    multiline: Boolean(input.multiline)
  });
}

function normalizeSlot(slot) {
  assertString(slot.key, "Block slot key");
  return Object.freeze({
    key: slot.key,
    label: slot.label ?? slot.key,
    accepts: Object.freeze([...(slot.accepts ?? ["*"])]),
    context: slot.context ?? null
  });
}

export class BlockRegistry {
  #definitions = new Map();
  #languages = new Map();
  #categories = new Map();

  registerLanguage(adapter) {
    assertString(adapter.id, "Language id");
    if (this.#languages.has(adapter.id)) {
      throw new Error(`Language '${adapter.id}' is already registered.`);
    }
    const normalized = Object.freeze({
      id: adapter.id,
      displayName: adapter.displayName ?? adapter.id,
      fileExtensions: Object.freeze([...(adapter.fileExtensions ?? [])]),
      icon: adapter.icon ?? "code",
      statementType: adapter.statementType ?? `${adapter.id}.statement`,
      expressionType: adapter.expressionType ?? `${adapter.id}.expression`,
      generator: adapter.generator,
      runtime: adapter.runtime ?? null
    });
    this.#languages.set(normalized.id, normalized);
    return normalized;
  }

  registerCategory(category) {
    assertString(category.id, "Category id");
    assertString(category.language, "Category language");
    const key = `${category.language}:${category.id}`;
    if (this.#categories.has(key)) return this.#categories.get(key);
    const normalized = Object.freeze({
      id: category.id,
      language: category.language,
      displayName: category.displayName ?? category.id,
      description: category.description ?? "",
      icon: category.icon ?? "blocks",
      order: Number.isFinite(category.order) ? category.order : 100
    });
    this.#categories.set(key, normalized);
    return normalized;
  }

  registerBlock(definition) {
    assertString(definition.id, "Block id");
    assertString(definition.language, "Block language");
    assertString(definition.category, "Block category");
    assertString(definition.displayName, "Block display name");

    if (this.#definitions.has(definition.id)) {
      throw new Error(`Block '${definition.id}' is already registered.`);
    }
    if (!VALID_KINDS.has(definition.kind ?? "statement")) {
      throw new Error(`Block '${definition.id}' has unsupported kind '${definition.kind}'.`);
    }
    if (typeof definition.generator !== "function") {
      throw new TypeError(`Block '${definition.id}' must provide a generator function.`);
    }

    const normalized = Object.freeze({
      id: definition.id,
      language: definition.language,
      category: definition.category,
      displayName: definition.displayName,
      description: definition.description ?? "",
      icon: definition.icon ?? "block",
      kind: definition.kind ?? "statement",
      stackable: definition.stackable ?? !["expression", "value", "boolean", "attribute", "selector"].includes(definition.kind),
      connectionType: definition.connectionType ?? `${definition.language}.statement`,
      outputType: definition.outputType ?? null,
      inputs: Object.freeze((definition.inputs ?? []).map(normalizeInput)),
      slots: Object.freeze((definition.slots ?? []).map(normalizeSlot)),
      generator: definition.generator,
      validator: definition.validator ?? null,
      placementContexts: definition.placementContexts ? Object.freeze([...definition.placementContexts]) : null,
      standaloneRoot: Boolean(definition.standaloneRoot),
      documentation: Object.freeze({
        explanation: definition.documentation?.explanation ?? definition.description ?? "",
        why: definition.documentation?.why ?? "",
        example: definition.documentation?.example ?? "",
        commonMistake: definition.documentation?.commonMistake ?? "",
        difficulty: definition.documentation?.difficulty ?? "Beginner",
        learningObjective: definition.documentation?.learningObjective ?? ""
      }),
      searchTerms: Object.freeze([...(definition.searchTerms ?? [])]),
      accessibilityLabel: definition.accessibilityLabel ?? definition.displayName
    });

    this.#definitions.set(normalized.id, normalized);
    return normalized;
  }

  getBlock(id) {
    return this.#definitions.get(id) ?? null;
  }

  getLanguage(id) {
    return this.#languages.get(id) ?? null;
  }

  getCategory(language, id) {
    return this.#categories.get(`${language}:${id}`) ?? null;
  }

  listLanguages() {
    return [...this.#languages.values()];
  }

  listCategories(language) {
    return [...this.#categories.values()]
      .filter((category) => category.language === language)
      .sort((a, b) => a.order - b.order || a.displayName.localeCompare(b.displayName));
  }

  listBlocks({ language, category, query = "" } = {}) {
    const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return [...this.#definitions.values()]
      .filter((block) => !language || block.language === language)
      .filter((block) => !category || block.category === category)
      .filter((block) => {
        if (!tokens.length) return true;
        const haystack = [
          block.id,
          block.displayName,
          block.description,
          block.category,
          ...block.searchTerms
        ].join(" ").toLowerCase();
        return tokens.every((token) => fuzzyIncludes(haystack, token));
      })
      .sort((a, b) => a.category.localeCompare(b.category) || a.displayName.localeCompare(b.displayName));
  }
}

export function fuzzyIncludes(haystack, needle) {
  if (haystack.includes(needle)) return true;
  let cursor = 0;
  for (const char of haystack) {
    if (char === needle[cursor]) cursor += 1;
    if (cursor === needle.length) return true;
  }
  return false;
}
