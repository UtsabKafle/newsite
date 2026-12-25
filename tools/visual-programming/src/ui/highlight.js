import { escapeAttribute, escapeHtml } from "./dom.js";

const LANGUAGE_ALIASES = new Map([
  ["html", "html"],
  ["htm", "html"],
  ["xml", "html"],
  ["css", "css"],
  ["javascript", "javascript"],
  ["js", "javascript"],
  ["mjs", "javascript"],
  ["cjs", "javascript"],
  ["python", "python"],
  ["py", "python"]
]);

const JAVASCRIPT_KEYWORDS = new Set([
  "as", "async", "await", "break", "case", "catch", "class", "const", "continue", "debugger", "default",
  "delete", "do", "else", "export", "extends", "finally", "for", "from", "function", "get", "if", "import",
  "in", "instanceof", "let", "new", "of", "return", "set", "static", "super", "switch", "this", "throw", "try",
  "typeof", "var", "void", "while", "with", "yield"
]);
const JAVASCRIPT_CONSTANTS = new Set(["true", "false", "null", "undefined", "NaN", "Infinity"]);
const JAVASCRIPT_BUILTINS = new Set([
  "Array", "ArrayBuffer", "BigInt", "Boolean", "Date", "Error", "EvalError", "Function", "Intl", "JSON", "Map",
  "Math", "Number", "Object", "Promise", "Proxy", "RangeError", "ReferenceError", "Reflect", "RegExp", "Set",
  "String", "Symbol", "SyntaxError", "TypeError", "URIError", "URL", "URLSearchParams", "WeakMap", "WeakSet",
  "console", "document", "window", "globalThis", "fetch", "localStorage", "sessionStorage", "setInterval", "setTimeout",
  "clearInterval", "clearTimeout", "parseFloat", "parseInt", "isFinite", "isNaN"
]);

const PYTHON_KEYWORDS = new Set([
  "and", "as", "assert", "async", "await", "break", "class", "continue", "def", "del", "elif", "else", "except",
  "finally", "for", "from", "global", "if", "import", "in", "is", "lambda", "nonlocal", "not", "or", "pass",
  "raise", "return", "try", "while", "with", "yield", "match", "case"
]);
const PYTHON_CONSTANTS = new Set(["True", "False", "None", "NotImplemented", "Ellipsis"]);
const PYTHON_BUILTINS = new Set([
  "abs", "all", "any", "ascii", "bin", "bool", "breakpoint", "bytearray", "bytes", "callable", "chr", "classmethod",
  "compile", "complex", "delattr", "dict", "dir", "divmod", "enumerate", "eval", "exec", "filter", "float", "format",
  "frozenset", "getattr", "globals", "hasattr", "hash", "help", "hex", "id", "input", "int", "isinstance",
  "issubclass", "iter", "len", "list", "locals", "map", "max", "memoryview", "min", "next", "object", "oct",
  "open", "ord", "pow", "print", "property", "range", "repr", "reversed", "round", "set", "setattr", "slice",
  "sorted", "staticmethod", "str", "sum", "super", "tuple", "type", "vars", "zip", "__import__"
]);

const JS_OPERATORS = [
  ">>>=", "**=", "&&=", "||=", "??=", "===", "!==", ">>>", "<<=", ">>=", "=>", "==", "!=", "<=", ">=",
  "++", "--", "&&", "||", "??", "?.", "**", "<<", ">>", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=",
  "=", "+", "-", "*", "/", "%", "!", "~", "<", ">", "&", "|", "^", "?", ":"
];
const PYTHON_OPERATORS = ["**=", "//=", ">>=", "<<=", ":=", "==", "!=", "<=", ">=", "**", "//", "<<", ">>", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "@=", "->", "=", "+", "-", "*", "/", "%", "<", ">", "&", "|", "^", "~", "@", ":"];

export function highlightSource(source, language, sourceMap = {}, selectedIds = []) {
  const normalizedLanguage = normalizeLanguage(language);
  const highlightedLines = highlightLines(String(source ?? ""), normalizedLanguage);
  const lineOwners = buildLineOwners(sourceMap);
  const selected = new Set(selectedIds ?? []);
  return highlightedLines
    .map((highlightedLine, index) => {
      const lineNumber = index + 1;
      const blockId = lineOwners.get(lineNumber) ?? "";
      const attributes = blockId
        ? ` class="nx-code-line is-mapped${selected.has(blockId) ? " is-selected" : ""}" role="button" tabindex="0" data-bottom-action="select-source-block" data-block-id="${escapeAttribute(blockId)}"`
        : ' class="nx-code-line"';
      return `<span${attributes}><span class="nx-code-line__number">${lineNumber}</span><span class="nx-code-line__source">${highlightedLine}</span></span>`;
    })
    .join("");
}

/**
 * Highlight a short code fragment without adding source-view line wrappers.
 * This keeps inline snippets (for example Website graph references) visually
 * identical to the generated Source panel while remaining safe to insert as
 * HTML because every token is escaped by the tokenizer.
 */
export function highlightInlineSource(source, language) {
  const normalizedLanguage = normalizeLanguage(language);
  return highlightLines(String(source ?? ""), normalizedLanguage).join("\n");
}

export function normalizeLanguage(language) {
  const key = String(language ?? "").trim().toLowerCase();
  return LANGUAGE_ALIASES.get(key) ?? key;
}

function buildLineOwners(sourceMap) {
  const owners = new Map();
  const entries = (sourceMap instanceof Map ? [...sourceMap.values()] : Object.values(sourceMap ?? {}))
    .filter((entry) => entry && Number.isFinite(entry.startLine) && Number.isFinite(entry.endLine))
    .sort((a, b) => (a.endLine - a.startLine) - (b.endLine - b.startLine) || (a.source?.length ?? Infinity) - (b.source?.length ?? Infinity));
  for (const entry of entries) {
    for (let line = entry.startLine; line <= entry.endLine; line += 1) {
      if (!owners.has(line)) owners.set(line, entry.blockId);
    }
  }
  return owners;
}

function highlightLines(source, language) {
  const lines = source.split("\n");
  if (language === "html") {
    const state = {
      comment: false,
      inTag: false,
      expectTagName: false,
      expectAttributeValue: false,
      quote: "",
      quoteToken: "attribute-value"
    };
    return lines.map((line) => highlightHtmlLine(line, state));
  }
  if (language === "css") {
    const state = { blockComment: false, quote: "", braceDepth: 0 };
    return lines.map((line) => highlightCssLine(line, state));
  }
  if (language === "javascript") {
    const state = { blockComment: false, template: false };
    return lines.map((line) => highlightJavaScriptLine(line, state));
  }
  if (language === "python") {
    const state = { tripleQuote: "" };
    return lines.map((line) => highlightPythonLine(line, state));
  }
  return lines.map((line) => escapeHtml(line));
}

function highlightHtmlLine(line, state) {
  let html = "";
  let index = 0;
  while (index < line.length) {
    if (state.comment) {
      const close = line.indexOf("-->", index);
      if (close < 0) return html + token("comment", line.slice(index));
      html += token("comment", line.slice(index, close + 3));
      state.comment = false;
      index = close + 3;
      continue;
    }

    if (!state.inTag && line.startsWith("<!--", index)) {
      const close = line.indexOf("-->", index + 4);
      if (close < 0) {
        state.comment = true;
        return html + token("comment", line.slice(index));
      }
      html += token("comment", line.slice(index, close + 3));
      index = close + 3;
      continue;
    }

    if (!state.inTag && /^<!doctype\b/i.test(line.slice(index))) {
      const close = line.indexOf(">", index + 2);
      const end = close < 0 ? line.length : close + 1;
      html += token("doctype", line.slice(index, end));
      index = end;
      continue;
    }

    if (!state.inTag && line[index] === "<") {
      if (line.startsWith("<![CDATA[", index)) {
        const close = line.indexOf("]]>", index + 9);
        const end = close < 0 ? line.length : close + 3;
        html += token("string", line.slice(index, end));
        index = end;
        continue;
      }
      if (line.startsWith("<?", index)) {
        const close = line.indexOf("?>", index + 2);
        const end = close < 0 ? line.length : close + 2;
        html += token("doctype", line.slice(index, end));
        index = end;
        continue;
      }
      const opening = line.startsWith("</", index) ? "</" : "<";
      html += token("punctuation", opening);
      index += opening.length;
      state.inTag = true;
      state.expectTagName = true;
      continue;
    }

    if (state.inTag) {
      if (state.quote) {
        const end = findUnescaped(line, state.quote, index);
        if (end < 0) return html + token(state.quoteToken || "attribute-value", line.slice(index));
        html += token(state.quoteToken || "attribute-value", line.slice(index, end + 1));
        state.quote = "";
        state.quoteToken = "attribute-value";
        state.expectAttributeValue = false;
        index = end + 1;
        continue;
      }
      if (line.startsWith("/>", index)) {
        html += token("punctuation", "/>");
        state.inTag = false;
        state.expectTagName = false;
        state.expectAttributeValue = false;
        index += 2;
        continue;
      }
      if (line[index] === ">") {
        html += token("punctuation", ">");
        state.inTag = false;
        state.expectTagName = false;
        state.expectAttributeValue = false;
        index += 1;
        continue;
      }
      if (/\s/.test(line[index])) {
        const end = consumeWhile(line, index, (char) => /\s/.test(char));
        html += escapeHtml(line.slice(index, end));
        index = end;
        continue;
      }
      if (line[index] === "=" ) {
        html += token("operator", "=");
        state.expectAttributeValue = true;
        index += 1;
        continue;
      }
      if (line[index] === '"' || line[index] === "'") {
        const quote = line[index];
        const end = findUnescaped(line, quote, index + 1);
        if (end < 0) {
          state.quote = quote;
          state.quoteToken = state.expectAttributeValue ? "attribute-value" : "string";
          return html + token(state.quoteToken, line.slice(index));
        }
        html += token(state.expectAttributeValue ? "attribute-value" : "string", line.slice(index, end + 1));
        state.expectAttributeValue = false;
        index = end + 1;
        continue;
      }
      if (state.expectAttributeValue) {
        const value = /^[^\s>]+/.exec(line.slice(index));
        if (value) {
          html += token("attribute-value", value[0]);
          state.expectAttributeValue = false;
          index += value[0].length;
          continue;
        }
      }
      const name = /^[A-Za-z_:][\w:.-]*/.exec(line.slice(index));
      if (name) {
        html += token(state.expectTagName ? "tag" : "attribute", name[0]);
        state.expectTagName = false;
        index += name[0].length;
        continue;
      }
      html += token("punctuation", line[index]);
      index += 1;
      continue;
    }

    if (line[index] === "&") {
      const entity = /^&(?:#\d+|#x[\da-fA-F]+|[A-Za-z][\w]+);/.exec(line.slice(index));
      if (entity) {
        html += token("entity", entity[0]);
        index += entity[0].length;
        continue;
      }
    }

    const nextSpecial = findNextIndex(line, index, ["<", "&"]);
    const end = nextSpecial < 0 ? line.length : nextSpecial;
    html += escapeHtml(line.slice(index, end));
    index = end;
  }
  return html;
}

function highlightCssLine(line, state) {
  let html = "";
  let index = 0;
  while (index < line.length) {
    if (state.blockComment) {
      const close = line.indexOf("*/", index);
      if (close < 0) return html + token("comment", line.slice(index));
      html += token("comment", line.slice(index, close + 2));
      state.blockComment = false;
      index = close + 2;
      continue;
    }

    if (line.startsWith("/*", index)) {
      const close = line.indexOf("*/", index + 2);
      if (close < 0) {
        state.blockComment = true;
        return html + token("comment", line.slice(index));
      }
      html += token("comment", line.slice(index, close + 2));
      index = close + 2;
      continue;
    }

    const char = line[index];
    if (/\s/.test(char)) {
      const end = consumeWhile(line, index, (value) => /\s/.test(value));
      html += escapeHtml(line.slice(index, end));
      index = end;
      continue;
    }

    if (char === '"' || char === "'") {
      const end = findStringEnd(line, index, char);
      const finish = end < 0 ? line.length : end + 1;
      html += token("string", line.slice(index, finish));
      index = finish;
      continue;
    }

    if (char === "{") {
      html += token("punctuation", char);
      state.braceDepth += 1;
      index += 1;
      continue;
    }
    if (char === "}") {
      html += token("punctuation", char);
      state.braceDepth = Math.max(0, state.braceDepth - 1);
      index += 1;
      continue;
    }
    if (";:,()[]".includes(char)) {
      html += token(char === ":" ? "operator" : "punctuation", char);
      index += 1;
      continue;
    }

    const important = /^!important\b/i.exec(line.slice(index));
    if (important) {
      html += token("keyword", important[0]);
      index += important[0].length;
      continue;
    }

    const atRule = /^@[\w-]+/.exec(line.slice(index));
    if (atRule) {
      html += token("keyword", atRule[0]);
      index += atRule[0].length;
      continue;
    }

    const variable = /^--[\w-]+/.exec(line.slice(index));
    if (variable) {
      const next = nextNonSpace(line, index + variable[0].length);
      html += token(next === ":" ? "property" : "variable", variable[0]);
      index += variable[0].length;
      continue;
    }

    const hexColor = /^#(?:[\da-fA-F]{3,4}|[\da-fA-F]{6}|[\da-fA-F]{8})\b/.exec(line.slice(index));
    if (hexColor) {
      html += token("number", hexColor[0]);
      index += hexColor[0].length;
      continue;
    }

    const number = /^[+-]?(?:\d*\.\d+|\d+\.?\d*)(?:e[+-]?\d+)?(?:%|[A-Za-z]+)?/i.exec(line.slice(index));
    if (number && number[0]) {
      html += token("number", number[0]);
      index += number[0].length;
      continue;
    }

    const selector = /^(?:[#.]?[A-Za-z_][\w-]*|::?[\w-]+|\*)/.exec(line.slice(index));
    if (selector) {
      const value = selector[0];
      const next = nextNonSpace(line, index + value.length);
      const propertyLike = state.braceDepth > 0 && next === ":" && !value.startsWith(":") && !value.startsWith(".") && !value.startsWith("#");
      const functionLike = next === "(";
      const category = propertyLike ? "property" : functionLike ? "function" : "selector";
      html += token(category, value);
      index += value.length;
      continue;
    }

    if ("+>~=".includes(char)) {
      html += token("operator", char);
      index += 1;
      continue;
    }

    html += escapeHtml(char);
    index += 1;
  }
  return html;
}

function highlightJavaScriptLine(line, state) {
  let html = "";
  let index = 0;
  let previousSignificant = "";

  while (index < line.length) {
    if (state.blockComment) {
      const close = line.indexOf("*/", index);
      if (close < 0) return html + token("comment", line.slice(index));
      html += token("comment", line.slice(index, close + 2));
      state.blockComment = false;
      index = close + 2;
      previousSignificant = "comment";
      continue;
    }

    if (state.template) {
      const close = findUnescaped(line, "`", index);
      if (close < 0) return html + token("string", line.slice(index));
      html += token("string", line.slice(index, close + 1));
      state.template = false;
      index = close + 1;
      previousSignificant = "string";
      continue;
    }

    if (line.startsWith("//", index)) return html + token("comment", line.slice(index));
    if (line.startsWith("/*", index)) {
      const close = line.indexOf("*/", index + 2);
      if (close < 0) {
        state.blockComment = true;
        return html + token("comment", line.slice(index));
      }
      html += token("comment", line.slice(index, close + 2));
      index = close + 2;
      previousSignificant = "comment";
      continue;
    }

    const char = line[index];
    if (/\s/.test(char)) {
      const end = consumeWhile(line, index, (value) => /\s/.test(value));
      html += escapeHtml(line.slice(index, end));
      index = end;
      continue;
    }

    if (char === "`" ) {
      const close = findUnescaped(line, "`", index + 1);
      if (close < 0) {
        state.template = true;
        return html + token("string", line.slice(index));
      }
      html += token("string", line.slice(index, close + 1));
      index = close + 1;
      previousSignificant = "string";
      continue;
    }

    if (char === '"' || char === "'") {
      const close = findStringEnd(line, index, char);
      const end = close < 0 ? line.length : close + 1;
      html += token("string", line.slice(index, end));
      index = end;
      previousSignificant = "string";
      continue;
    }

    const number = /^(?:0[xX][\da-fA-F](?:_?[\da-fA-F])*|0[bB][01](?:_?[01])*|0[oO][0-7](?:_?[0-7])*|(?:\d(?:_?\d)*)?\.\d(?:_?\d)*(?:[eE][+-]?\d(?:_?\d)*)?|\d(?:_?\d)*(?:[eE][+-]?\d(?:_?\d)*)?n?)/.exec(line.slice(index));
    if (number) {
      html += token("number", number[0]);
      index += number[0].length;
      previousSignificant = "number";
      continue;
    }

    if (char === "/" && looksLikeRegexStart(previousSignificant)) {
      const regex = readJavaScriptRegex(line, index);
      if (regex) {
        html += token("regex", regex);
        index += regex.length;
        previousSignificant = "value";
        continue;
      }
    }

    const identifier = /^[A-Za-z_$][\w$]*/.exec(line.slice(index));
    if (identifier) {
      const value = identifier[0];
      const next = nextNonSpace(line, index + value.length);
      const prevChar = previousNonSpace(line, index - 1);
      let category = "plain";
      if (JAVASCRIPT_KEYWORDS.has(value)) category = "keyword";
      else if (JAVASCRIPT_CONSTANTS.has(value)) category = "constant";
      else if (JAVASCRIPT_BUILTINS.has(value)) category = "builtin";
      else if (prevChar === "." || prevChar === "#") category = "property";
      else if (next === "(") category = "function";
      html += category === "plain" ? escapeHtml(value) : token(category, value);
      index += value.length;
      previousSignificant = JAVASCRIPT_KEYWORDS.has(value) ? value : "value";
      continue;
    }

    const operator = JS_OPERATORS.find((candidate) => line.startsWith(candidate, index));
    if (operator) {
      html += token("operator", operator);
      index += operator.length;
      previousSignificant = operator;
      continue;
    }

    if ("{}[](),;.".includes(char)) {
      html += token("punctuation", char);
      index += 1;
      previousSignificant = char;
      continue;
    }

    html += escapeHtml(char);
    index += 1;
    previousSignificant = char;
  }
  return html;
}

function highlightPythonLine(line, state) {
  let html = "";
  let index = 0;
  let expectDefinitionName = "";

  while (index < line.length) {
    if (state.tripleQuote) {
      const close = line.indexOf(state.tripleQuote, index);
      if (close < 0) return html + token("string", line.slice(index));
      html += token("string", line.slice(index, close + 3));
      index = close + 3;
      state.tripleQuote = "";
      continue;
    }

    const char = line[index];
    if (/\s/.test(char)) {
      const end = consumeWhile(line, index, (value) => /\s/.test(value));
      html += escapeHtml(line.slice(index, end));
      index = end;
      continue;
    }

    if (char === "#") return html + token("comment", line.slice(index));

    const decorator = /^@[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*/.exec(line.slice(index));
    if (decorator) {
      html += token("decorator", decorator[0]);
      index += decorator[0].length;
      continue;
    }

    const stringPrefix = /^(?:[rRuUbBfF]{0,2})(?:'''|"""|'|")/.exec(line.slice(index));
    if (stringPrefix) {
      const opening = stringPrefix[0];
      const quote = opening.endsWith("'''") ? "'''" : opening.endsWith('"""') ? '"""' : opening.at(-1);
      const quoteOffset = opening.length - quote.length;
      const contentStart = index + opening.length;
      if (quote.length === 3) {
        const close = line.indexOf(quote, contentStart);
        if (close < 0) {
          state.tripleQuote = quote;
          return html + token("string", line.slice(index));
        }
        html += token("string", line.slice(index, close + 3));
        index = close + 3;
      } else {
        const close = findStringEnd(line, index + quoteOffset, quote);
        const end = close < 0 ? line.length : close + 1;
        html += token("string", line.slice(index, end));
        index = end;
      }
      continue;
    }

    const number = /^(?:0[xX][\da-fA-F](?:_?[\da-fA-F])*|0[bB][01](?:_?[01])*|0[oO][0-7](?:_?[0-7])*|(?:\d(?:_?\d)*)?\.\d(?:_?\d)*(?:[eE][+-]?\d(?:_?\d)*)?[jJ]?|\d(?:_?\d)*(?:[eE][+-]?\d(?:_?\d)*)?[jJ]?)/.exec(line.slice(index));
    if (number) {
      html += token("number", number[0]);
      index += number[0].length;
      continue;
    }

    const identifier = /^[A-Za-z_]\w*/.exec(line.slice(index));
    if (identifier) {
      const value = identifier[0];
      const next = nextNonSpace(line, index + value.length);
      const prevChar = previousNonSpace(line, index - 1);
      let category = "plain";
      if (expectDefinitionName) {
        category = expectDefinitionName === "class" ? "class" : "function";
        expectDefinitionName = "";
      } else if (PYTHON_KEYWORDS.has(value)) {
        category = "keyword";
        if (value === "def" || value === "class") expectDefinitionName = value;
      } else if (PYTHON_CONSTANTS.has(value)) category = "constant";
      else if (PYTHON_BUILTINS.has(value)) category = "builtin";
      else if (prevChar === ".") category = "property";
      else if (next === "(") category = "function";
      html += category === "plain" ? escapeHtml(value) : token(category, value);
      index += value.length;
      continue;
    }

    const operator = PYTHON_OPERATORS.find((candidate) => line.startsWith(candidate, index));
    if (operator) {
      html += token("operator", operator);
      index += operator.length;
      continue;
    }

    if ("{}[](),;.".includes(char)) {
      html += token("punctuation", char);
      index += 1;
      continue;
    }

    html += escapeHtml(char);
    index += 1;
  }
  return html;
}

function token(kind, value) {
  return `<span class="tok-${kind}">${escapeHtml(value)}</span>`;
}

function consumeWhile(text, start, predicate) {
  let index = start;
  while (index < text.length && predicate(text[index])) index += 1;
  return index;
}

function findUnescaped(text, needle, start) {
  for (let index = start; index <= text.length - needle.length; index += 1) {
    if (!text.startsWith(needle, index)) continue;
    let slashes = 0;
    for (let cursor = index - 1; cursor >= 0 && text[cursor] === "\\"; cursor -= 1) slashes += 1;
    if (slashes % 2 === 0) return index;
  }
  return -1;
}

function findStringEnd(text, quoteIndex, quote) {
  return findUnescaped(text, quote, quoteIndex + quote.length);
}

function nextNonSpace(text, start) {
  for (let index = start; index < text.length; index += 1) {
    if (!/\s/.test(text[index])) return text[index];
  }
  return "";
}

function previousNonSpace(text, start) {
  for (let index = start; index >= 0; index -= 1) {
    if (!/\s/.test(text[index])) return text[index];
  }
  return "";
}

function findNextIndex(text, start, needles) {
  let found = -1;
  for (const needle of needles) {
    const index = text.indexOf(needle, start);
    if (index >= 0 && (found < 0 || index < found)) found = index;
  }
  return found;
}

function looksLikeRegexStart(previous) {
  return !previous || ["(", "[", "{", ",", ";", ":", "=", "==", "===", "!=", "!==", "!", "&&", "||", "??", "?", "return", "throw", "case", "=>"].includes(previous);
}

function readJavaScriptRegex(line, start) {
  let escaped = false;
  let inClass = false;
  for (let index = start + 1; index < line.length; index += 1) {
    const char = line[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === "\\") {
      escaped = true;
      continue;
    }
    if (char === "[") inClass = true;
    else if (char === "]") inClass = false;
    else if (char === "/" && !inClass) {
      let end = index + 1;
      while (/[A-Za-z]/.test(line[end] ?? "")) end += 1;
      return line.slice(start, end);
    }
  }
  return "";
}
