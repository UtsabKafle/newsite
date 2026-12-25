export const IMPORT_DIAGNOSTIC_CATEGORIES = Object.freeze({
  PARSER_WARNING: "PARSER_WARNING",
  UNSUPPORTED_CONSTRUCT: "UNSUPPORTED_CONSTRUCT",
  PARTIAL_CONVERSION: "PARTIAL_CONVERSION",
  UNRESOLVED_REFERENCE: "UNRESOLVED_REFERENCE",
  MISSING_FILE: "MISSING_FILE",
  AMBIGUOUS_REFERENCE: "AMBIGUOUS_REFERENCE",
  MALFORMED_SOURCE: "MALFORMED_SOURCE",
  DUPLICATE_ID: "DUPLICATE_ID",
  INVALID_RELATIONSHIP: "INVALID_RELATIONSHIP",
  INVALID_STRUCTURE: "INVALID_STRUCTURE",
  INVALID_CONNECTION: "INVALID_CONNECTION",
  INVALID_SOURCE_MAPPING: "INVALID_SOURCE_MAPPING",
  IMPORT_LIMIT: "IMPORT_LIMIT",
  FILE_READ_ERROR: "FILE_READ_ERROR",
  UNSUPPORTED_FILE: "UNSUPPORTED_FILE",
  IMPORT_VALIDATION: "IMPORT_VALIDATION",
  SEMANTIC_VALIDATION: "SEMANTIC_VALIDATION"
});

const DEFAULT_SUGGESTIONS = Object.freeze({
  PARSER_WARNING: "Review the preserved source near this location if the recovered structure is not what you expected.",
  UNSUPPORTED_CONSTRUCT: "Open the preserved Raw Source block to review or edit this construct without losing the original text.",
  PARTIAL_CONVERSION: "Review the generated blocks and the preserved source before editing this construct visually.",
  UNRESOLVED_REFERENCE: "Check the referenced name or path, or import the missing target file.",
  MISSING_FILE: "Import the missing file or correct the project-relative reference.",
  AMBIGUOUS_REFERENCE: "Make the reference unique so NEXORA can resolve one target confidently.",
  MALFORMED_SOURCE: "Fix the syntax in this file and import it again; other valid files can still be imported.",
  DUPLICATE_ID: "Ensure every imported block and relationship has a unique identifier.",
  INVALID_RELATIONSHIP: "Review the relationship endpoints or type before committing this import.",
  INVALID_STRUCTURE: "Repair the structural hierarchy before committing this import.",
  INVALID_CONNECTION: "Reconnect the blocks using compatible sockets before committing this import.",
  INVALID_SOURCE_MAPPING: "Re-import the affected source so its block-to-source mapping can be rebuilt.",
  IMPORT_LIMIT: "Reduce the number or size of selected files and try again.",
  FILE_READ_ERROR: "Choose the file again or verify that the browser can read it.",
  UNSUPPORTED_FILE: "Choose HTML, CSS, JavaScript, or Python source files.",
  IMPORT_VALIDATION: "Review the import details before committing the staged project.",
  SEMANTIC_VALIDATION: "Review this generated block value; the import is structurally safe, but the source may need a semantic adjustment."
});

const RECOVERY_CODES = new Set([
  "parser-recovery",
  "unterminated-comment",
  "unmatched-end-tag",
  "misnested-tag",
  "implicitly-closed-tag",
  "unclosed-raw-text-tag",
  "unclosed-tag",
  "unclosed-block",
  "malformed-rule",
  "empty-selector",
  "malformed-declaration",
  "empty-property",
  "malformed-at-rule",
  "unterminated-at-rule"
]);

export function normalizeImportDiagnostic(problem, defaults = {}) {
  const value = problem && typeof problem === "object" && !Array.isArray(problem)
    ? problem
    : { message: String(problem ?? "Import issue") };
  const code = String(value.code ?? defaults.code ?? "import-warning");
  const category = value.category ?? defaults.category ?? categoryForCode(code, value);
  const severity = value.severity ?? defaults.severity ?? severityForCategory(category);
  const filePath = value.filePath ?? value.path ?? defaults.filePath ?? null;
  const diagnostic = {
    category,
    code,
    severity,
    message: userSafeMessage(value.message ?? defaults.message ?? "Import issue"),
    suggestion: userSafeMessage(value.suggestion ?? defaults.suggestion ?? DEFAULT_SUGGESTIONS[category] ?? DEFAULT_SUGGESTIONS.IMPORT_VALIDATION)
  };
  const fileId = value.fileId ?? defaults.fileId ?? null;
  const blockId = value.blockId ?? defaults.blockId ?? null;
  const relationshipId = value.relationshipId ?? defaults.relationshipId ?? null;
  const line = positiveInteger(value.line) ? value.line : positiveInteger(defaults.line) ? defaults.line : null;
  const column = positiveInteger(value.column) ? value.column : positiveInteger(defaults.column) ? defaults.column : null;
  if (filePath) diagnostic.filePath = String(filePath);
  if (fileId) diagnostic.fileId = String(fileId);
  if (blockId) diagnostic.blockId = String(blockId);
  if (relationshipId) diagnostic.relationshipId = String(relationshipId);
  if (line) diagnostic.line = line;
  if (column) diagnostic.column = column;
  if (value.details && typeof value.details === "object" && !Array.isArray(value.details)) diagnostic.details = structuredClone(value.details);
  return diagnostic;
}

export function diagnosticForFileFailure(error, file) {
  const line = positiveInteger(error?.line) ? error.line : positiveInteger(error?.loc?.line) ? error.loc.line : null;
  const column = positiveInteger(error?.column)
    ? error.column
    : Number.isInteger(error?.loc?.column)
      ? error.loc.column + 1
      : null;
  const location = line ? ` at line ${line}${column ? `, column ${column}` : ""}` : "";
  const language = languageLabel(file?.language);
  return normalizeImportDiagnostic({
    category: IMPORT_DIAGNOSTIC_CATEGORIES.MALFORMED_SOURCE,
    code: "malformed-source",
    severity: "error",
    filePath: file?.path ?? file?.name ?? null,
    line,
    column,
    message: `${language} parser could not safely import this file${location}.`,
    suggestion: "Fix the source syntax and re-import this file. Other valid files are isolated from this failure."
  });
}

export function isParserRecoveryDiagnostic(problem) {
  const code = String(problem?.code ?? "").toLowerCase();
  return RECOVERY_CODES.has(code) || code.includes("recovery") || code.includes("recovered");
}

export function categoryForCode(code, problem = {}) {
  const normalized = String(code ?? "").toLowerCase();
  if (normalized === "unsupported-extension") return IMPORT_DIAGNOSTIC_CATEGORIES.UNSUPPORTED_FILE;
  if (["file-too-large", "session-too-large", "too-many-files"].includes(normalized)) return IMPORT_DIAGNOSTIC_CATEGORIES.IMPORT_LIMIT;
  if (["unreadable-file", "invalid-file"].includes(normalized)) return IMPORT_DIAGNOSTIC_CATEGORIES.FILE_READ_ERROR;
  if (normalized.includes("duplicate") && normalized.includes("id")) return IMPORT_DIAGNOSTIC_CATEGORIES.DUPLICATE_ID;
  if (normalized === "duplicate-path" || normalized === "duplicate-filename") return IMPORT_DIAGNOSTIC_CATEGORIES.DUPLICATE_ID;
  if (normalized.includes("unsupported")) return IMPORT_DIAGNOSTIC_CATEGORIES.UNSUPPORTED_CONSTRUCT;
  if (normalized.includes("partial")) return IMPORT_DIAGNOSTIC_CATEGORIES.PARTIAL_CONVERSION;
  if (normalized.includes("ambiguous")) return IMPORT_DIAGNOSTIC_CATEGORIES.AMBIGUOUS_REFERENCE;
  if (normalized.includes("missing") && (normalized.includes("file") || problem?.reference)) return IMPORT_DIAGNOSTIC_CATEGORIES.MISSING_FILE;
  if (normalized.includes("unresolved") || normalized.includes("dynamic")) return IMPORT_DIAGNOSTIC_CATEGORIES.UNRESOLVED_REFERENCE;
  if (normalized.includes("relationship")) return IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_RELATIONSHIP;
  if (normalized.includes("source-mapping") || normalized.includes("source_mapping")) return IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_SOURCE_MAPPING;
  if (RECOVERY_CODES.has(normalized) || normalized.includes("parser")) return IMPORT_DIAGNOSTIC_CATEGORIES.PARSER_WARNING;
  if (normalized.includes("malformed") || normalized.includes("syntax")) return IMPORT_DIAGNOSTIC_CATEGORIES.MALFORMED_SOURCE;
  if (normalized.includes("connection") || normalized.includes("socket") || normalized.includes("input-type")) return IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_CONNECTION;
  if (normalized.includes("cycle") || normalized.includes("parent") || normalized.includes("child") || normalized.includes("root") || normalized.includes("structure")) return IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE;
  return IMPORT_DIAGNOSTIC_CATEGORIES.IMPORT_VALIDATION;
}

export function dedupeImportDiagnostics(items = []) {
  const output = [];
  const seen = new Set();
  for (const item of items) {
    const diagnostic = normalizeImportDiagnostic(item);
    const key = [diagnostic.severity, diagnostic.category, diagnostic.code, diagnostic.filePath ?? "", diagnostic.blockId ?? "", diagnostic.relationshipId ?? "", diagnostic.line ?? "", diagnostic.column ?? "", diagnostic.message].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    output.push(diagnostic);
  }
  return output;
}

function severityForCategory(category) {
  if ([
    IMPORT_DIAGNOSTIC_CATEGORIES.MALFORMED_SOURCE,
    IMPORT_DIAGNOSTIC_CATEGORIES.DUPLICATE_ID,
    IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_STRUCTURE,
    IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_CONNECTION,
    IMPORT_DIAGNOSTIC_CATEGORIES.INVALID_SOURCE_MAPPING
  ].includes(category)) return "error";
  return "warning";
}

function languageLabel(language) {
  if (language === "javascript") return "JavaScript";
  if (language === "html") return "HTML";
  if (language === "css") return "CSS";
  if (language === "python") return "Python";
  return "Source";
}

function userSafeMessage(value) {
  const message = String(value ?? "").replace(/\s+at\s+[^\n]+\([^\n]+:\d+:\d+\)/g, "").trim();
  return message || "Import issue";
}

function positiveInteger(value) {
  return Number.isInteger(value) && value >= 1;
}
