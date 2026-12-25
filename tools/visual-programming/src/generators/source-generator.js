export class SourceGenerator {
  constructor(registry) {
    this.registry = registry;
  }

  generateFile(file) {
    const context = new GenerationContext(this.registry, file);
    const chunks = [];
    for (const rootId of file.blockState.roots) {
      const block = file.blockState.nodes[rootId];
      const definition = block ? this.registry.getBlock(block.definitionId) : null;
      if (!definition || !definition.stackable) continue;
      const source = context.generateFlow(rootId, 0);
      if (source.trim()) chunks.push(source.trimEnd());
    }
    const joined = chunks.join("\n\n");
    const source = joined ? `${joined}\n` : "";
    return {
      source,
      sourceMap: context.buildSourceMap(source),
      diagnostics: context.diagnostics
    };
  }

  generateBlockFragment(file, blockId) {
    const context = new GenerationContext(this.registry, file);
    const block = file.blockState.nodes[blockId];
    if (!block || block.disabled) return "";
    const definition = this.registry.getBlock(block.definitionId);
    if (!definition) return "";
    return definition.stackable
      ? context.generateFlow(blockId, 0, { onlyFirst: true }).trimEnd()
      : context.generateExpression(blockId, 0);
  }
}

export class GenerationContext {
  constructor(registry, file) {
    this.registry = registry;
    this.file = file;
    this.nodes = file.blockState.nodes;
    this.indentUnit = file.settings?.indentUnit ?? (file.language === "python" ? "    " : "  ");
    this.sourceFragments = [];
    this.diagnostics = [];
    this.#stack = new Set();
  }

  #stack;

  indent(level) {
    return this.indentUnit.repeat(Math.max(0, level));
  }

  generateFlow(rootId, level = 0, { onlyFirst = false } = {}) {
    const parts = [];
    const seen = new Set();
    let currentId = rootId;
    while (currentId) {
      if (seen.has(currentId)) {
        this.diagnostics.push({ severity: "error", message: "Cycle detected during source generation.", blockId: currentId });
        break;
      }
      seen.add(currentId);
      const block = this.nodes[currentId];
      if (!block) {
        this.diagnostics.push({ severity: "error", message: `Missing block '${currentId}'.`, blockId: currentId });
        break;
      }
      const definition = this.registry.getBlock(block.definitionId);
      if (!definition) {
        this.diagnostics.push({ severity: "error", message: `Missing definition '${block.definitionId}'.`, blockId: block.id });
        break;
      }
      if (!definition.stackable) break;
      if (!block.disabled) {
        const generated = this.generateStatement(block, definition, level);
        if (generated) parts.push(generated);
      }
      if (onlyFirst) break;
      currentId = block.nextId;
    }
    return parts.join("\n");
  }

  generateStatement(block, definition, level) {
    if (this.#stack.has(block.id)) return this.cycleFallback(block, level);
    this.#stack.add(block.id);
    try {
      const source = String(definition.generator(block, this, level, "statement") ?? "");
      this.#recordFragment(block.id, source, "statement");
      return source;
    } catch (error) {
      this.diagnostics.push({ severity: "error", message: error.message, blockId: block.id });
      const fallback = `${this.indent(level)}${this.comment(`Unable to generate ${definition.displayName}`)}`;
      this.#recordFragment(block.id, fallback, "statement");
      return fallback;
    } finally {
      this.#stack.delete(block.id);
    }
  }

  generateExpression(blockId, level = 0) {
    const block = this.nodes[blockId];
    if (!block) return this.nullExpression();
    const definition = this.registry.getBlock(block.definitionId);
    if (!definition) return this.nullExpression();
    if (block.disabled) {
      this.diagnostics.push({ severity: "warning", message: "A disabled value block is being used; a neutral value was generated instead.", blockId: block.id });
      return this.nullExpression();
    }
    if (this.#stack.has(block.id)) return this.nullExpression();
    this.#stack.add(block.id);
    try {
      const source = String(definition.generator(block, this, level, "expression")).trim();
      this.#recordFragment(block.id, source, "expression");
      return source;
    } catch (error) {
      this.diagnostics.push({ severity: "error", message: error.message, blockId: block.id });
      return this.nullExpression();
    } finally {
      this.#stack.delete(block.id);
    }
  }

  generateSlot(block, slotKey, level, { fallback = "" } = {}) {
    const roots = block.children?.[slotKey] ?? [];
    const chunks = roots.map((rootId) => this.generateFlow(rootId, level)).filter((source) => source.trim());
    return chunks.length ? chunks.join("\n") : fallback;
  }

  input(block, key, fallback = "") {
    const input = block.inputs?.[key];
    if (!input) return fallback;
    if (input.blockId) return this.generateExpression(input.blockId);
    const value = input.value;
    return value === null || value === undefined || value === "" ? fallback : String(value);
  }

  booleanInput(block, key, fallback = false) {
    const value = this.input(block, key, fallback ? "true" : "false");
    return value === true || value === "true" || value === "1" || value === 1;
  }

  stringLiteral(value, quote = '"') {
    const string = [...String(value ?? "")].map((character) => {
      if (character === "\\") return "\\\\";
      if (character === quote) return `\\${quote}`;
      if (character === "\n") return "\\n";
      if (character === "\r") return "\\r";
      if (character === "\t") return "\\t";
      if (character === "\b") return "\\b";
      if (character === "\f") return "\\f";
      const code = character.codePointAt(0);
      if (code < 0x20 || code === 0x2028 || code === 0x2029) return `\\u${code.toString(16).padStart(4, "0")}`;
      return character;
    }).join("");
    return `${quote}${string}${quote}`;
  }

  htmlText(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  }

  htmlAttribute(value) {
    return this.htmlText(value).replaceAll('"', "&quot;");
  }

  comment(message) {
    if (this.file.language === "python") return `# ${message}`;
    if (this.file.language === "html") return `<!-- ${message} -->`;
    return `/* ${message} */`;
  }

  nullExpression() {
    if (this.file.language === "python") return "None";
    if (this.file.language === "javascript") return "undefined";
    return "";
  }

  cycleFallback(block, level) {
    return `${this.indent(level)}${this.comment(`Cycle at ${block.definitionId}`)}`;
  }

  #recordFragment(blockId, source, kind) {
    const value = String(source ?? "");
    if (!value) return;
    this.sourceFragments.push({ blockId, source: value, kind });
  }

  buildSourceMap(source) {
    const map = new Map();
    const occurrenceCursor = new Map();
    for (const fragment of this.sourceFragments) {
      if (!fragment.source || map.has(fragment.blockId)) continue;
      const cursor = occurrenceCursor.get(fragment.source) ?? 0;
      let index = source.indexOf(fragment.source, cursor);
      if (index < 0) index = source.indexOf(fragment.source);
      if (index < 0) continue;
      occurrenceCursor.set(fragment.source, index + Math.max(1, fragment.source.length));
      const start = offsetToPosition(source, index);
      const end = offsetToPosition(source, index + fragment.source.length);
      map.set(fragment.blockId, {
        blockId: fragment.blockId,
        kind: fragment.kind,
        source: fragment.source,
        startOffset: index,
        endOffset: index + fragment.source.length,
        startLine: start.line,
        startColumn: start.column,
        endLine: end.line,
        endColumn: end.column
      });
    }
    return map;
  }
}

function offsetToPosition(source, offset) {
  const prefix = source.slice(0, Math.max(0, offset));
  const lines = prefix.split("\n");
  return { line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 };
}
