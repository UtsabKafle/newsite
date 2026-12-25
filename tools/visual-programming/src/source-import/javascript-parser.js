import { parse as parseAcorn } from "../vendor/acorn.mjs";
import { RELATIONSHIP_ENDPOINT_KINDS, RELATIONSHIP_TYPES } from "../core/relationships.js";
import {
  SUPPORT_STATUS,
  addIntermediateNode,
  createIntermediateFile,
  createIntermediateNode,
  createIntermediateRelationship,
  createIntermediateRepresentation
} from "./intermediate-representation.js";
import { stableImportId } from "./stable-id.js";
import { importPerformanceNow, incrementImportMetric, recordImportPhase } from "./import-performance.js";

export const JAVASCRIPT_AST_PARSER = Object.freeze({ name: "Acorn", version: "8.15.0" });

const ARITHMETIC_OPERATORS = new Set(["+", "-", "*", "/", "%", "**"]);
const COMPARISON_OPERATORS = new Set(["===", "!==", ">", ">=", "<", "<="]);
const LOGICAL_OPERATORS = new Set(["&&", "||"]);

export class JavaScriptSourceParseError extends Error {
  constructor(path, error) {
    const line = error?.loc?.line ?? null;
    const column = Number.isInteger(error?.loc?.column) ? error.loc.column + 1 : null;
    const at = line && column ? ` at ${line}:${column}` : "";
    super(`Cannot parse JavaScript '${path}'${at}: ${error?.message ?? "Invalid JavaScript source."}`);
    this.name = "JavaScriptSourceParseError";
    this.path = path;
    this.line = line;
    this.column = column;
    this.cause = error;
  }
}

/**
 * Parses JavaScript into a real Acorn ESTree-compatible AST without executing
 * source. .mjs is parsed as a module, .cjs as a script, and .js tries module
 * then script grammar so modern module files and classic scripts are both
 * accepted without content heuristics.
 */
export function parseJavaScriptDocument(source, { path = "source.js", sourceType = "auto" } = {}) {
  if (typeof source !== "string") throw new TypeError("JavaScript source must be a string.");
  const modes = sourceTypesFor(path, sourceType);
  const failures = [];
  for (const mode of modes) {
    const comments = [];
    try {
      const ast = parseAcorn(source, {
        ecmaVersion: "latest",
        sourceType: mode,
        locations: true,
        ranges: true,
        allowHashBang: true,
        preserveParens: true,
        onComment: comments
      });
      return { ast, comments, sourceType: mode, warnings: [] };
    } catch (error) {
      failures.push(error);
    }
  }
  const error = failures.sort((left, right) => (right?.pos ?? -1) - (left?.pos ?? -1))[0];
  throw new JavaScriptSourceParseError(path, error);
}

export function parseJavaScriptSourceToIntermediateRepresentation(sourceFile, { performanceMetrics = null } = {}) {
  if (!sourceFile || sourceFile.language !== "javascript" || typeof sourceFile.source !== "string") {
    throw new Error("A JavaScript source-import file is required.");
  }
  const parseStartedAt = importPerformanceNow();
  const parsed = parseJavaScriptDocument(sourceFile.source, { path: sourceFile.path });
  recordImportPhase(performanceMetrics, "parsingMs", parseStartedAt);
  incrementImportMetric(performanceMetrics, "filesParsed");
  const irStartedAt = importPerformanceNow();
  const file = createIntermediateFile({
    id: stableImportId("source_js_file", sourceFile.path),
    path: sourceFile.path,
    language: "javascript",
    source: sourceFile.source,
    metadata: {
      javascript: {
        parser: JAVASCRIPT_AST_PARSER.name,
        parserVersion: JAVASCRIPT_AST_PARSER.version,
        sourceType: parsed.sourceType
      }
    }
  });
  const context = {
    sourceFile,
    file,
    source: sourceFile.source,
    lineStarts: buildLineStarts(sourceFile.source),
    ast: parsed.ast,
    comments: parsed.comments,
    usedComments: new Set(),
    relationships: [],
    warnings: [...parsed.warnings],
    counters: {
      statements: 0,
      expressions: 0,
      variables: 0,
      assignments: 0,
      conditions: 0,
      loops: 0,
      functions: 0,
      calls: 0,
      domOperations: 0,
      events: 0,
      comments: 0,
      unsupported: 0,
      partial: 0
    }
  };

  const roots = buildStatementList(parsed.ast.body, null, null, context, "program", 0, sourceFile.source.length);
  file.roots = roots;
  const representation = createIntermediateRepresentation({
    files: [file],
    relationships: context.relationships,
    metadata: {
      sourceImporter: "javascript",
      parser: JAVASCRIPT_AST_PARSER,
      sourceType: parsed.sourceType,
      warnings: context.warnings,
      counters: context.counters
    }
  });
  recordImportPhase(performanceMetrics, "irGenerationMs", irStartedAt);
  return representation;
}

function buildStatementList(statements, parentId, slotKey, context, path, containerStart, containerEnd) {
  const directStatements = (statements ?? []).filter(Boolean);
  const entries = directStatements.map((statement, index) => ({ type: "statement", value: statement, index, start: statement.start, end: statement.end }));
  for (const [commentIndex, comment] of context.comments.entries()) {
    if (context.usedComments.has(commentIndex)) continue;
    if (comment.start < containerStart || comment.end > containerEnd) continue;
    if (directStatements.some((statement) => comment.start >= statement.start && comment.end <= statement.end)) continue;
    entries.push({ type: "comment", value: comment, commentIndex, start: comment.start, end: comment.end });
  }
  entries.sort((left, right) => left.start - right.start || left.end - right.end);

  const ids = [];
  let slotIndex = 0;
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    const placement = parentId
      ? { type: "slot", key: slotKey, index: slotIndex }
      : { type: "root", index: slotIndex };
    const node = entry.type === "comment"
      ? buildCommentNode(entry.value, parentId, placement, context, `${path}/comment-${entry.commentIndex}`)
      : buildStatementNode(entry.value, parentId, placement, context, `${path}/${entry.index}`);
    if (!node) continue;
    addIntermediateNode(context.file, node, { root: !parentId });
    if (entry.type === "comment") context.usedComments.add(entry.commentIndex);
    ids.push(node.id);
    slotIndex += 1;
  }
  return ids;
}

function buildCommentNode(comment, parentId, placement, context, path) {
  const id = nodeId(context, "javascript.comment", comment.start, comment.end, path);
  context.counters.comments += 1;
  return createIntermediateNode({
    id,
    type: "javascript.comment",
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForOffsets(context, comment.start, comment.end),
    properties: { text: comment.value.trim(), block: comment.type === "Block" },
    metadata: javascriptMetadata({ astType: comment.type === "Block" ? "BlockComment" : "LineComment", placement }),
    supportStatus: SUPPORT_STATUS.SUPPORTED,
    rawSource: context.source.slice(comment.start, comment.end)
  });
}

function buildStatementNode(astNode, parentId, placement, context, path) {
  if (!astNode || astNode.type === "EmptyStatement") return null;
  context.counters.statements += 1;
  switch (astNode.type) {
    case "VariableDeclaration": return buildVariableDeclaration(astNode, parentId, placement, context, path);
    case "ExpressionStatement": return buildExpressionStatement(astNode, parentId, placement, context, path);
    case "IfStatement": return buildIfStatement(astNode, parentId, placement, context, path);
    case "ForStatement": return buildForStatement(astNode, parentId, placement, context, path);
    case "WhileStatement": return buildWhileStatement(astNode, parentId, placement, context, path);
    case "FunctionDeclaration": return buildFunctionDeclaration(astNode, parentId, placement, context, path);
    case "ReturnStatement": return buildReturnStatement(astNode, parentId, placement, context, path);
    case "BreakStatement": return buildSimpleStatement(astNode, "javascript.break", parentId, placement, context, path);
    case "ContinueStatement": return buildSimpleStatement(astNode, "javascript.continue", parentId, placement, context, path);
    case "TryStatement": return buildTryStatement(astNode, parentId, placement, context, path);
    default: return buildRawStatement(astNode, parentId, placement, context, path);
  }
}

function buildVariableDeclaration(astNode, parentId, placement, context, path) {
  const declaration = astNode.declarations?.[0];
  if (astNode.declarations?.length !== 1 || declaration?.id?.type !== "Identifier" || !declaration.init) {
    return buildRawStatement(astNode, parentId, placement, context, path, { recognized: "variable-declaration" });
  }
  const type = "javascript.variable";
  const id = nodeId(context, type, astNode.start, astNode.end, path);
  const childIds = [];
  const expression = buildExpressionNode(declaration.init, id, "value", context, `${path}/initializer`);
  if (expression) {
    addIntermediateNode(context.file, expression);
    childIds.push(expression.id);
  }
  context.counters.variables += 1;
  if (!expression) recordDomRelationships(declaration.init, id, "value", context);
  const partial = Boolean(declaration.init && !expression && isInterestingExpression(declaration.init));
  if (partial) context.counters.partial += 1;
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, astNode),
    properties: {
      declarationKind: astNode.kind,
      name: declaration.id.name,
      value: sourceFor(context, declaration.init)
    },
    children: childIds,
    metadata: javascriptMetadata({ astType: astNode.type, placement, declarationKind: astNode.kind }),
    supportStatus: partial ? SUPPORT_STATUS.PARTIALLY_SUPPORTED : SUPPORT_STATUS.SUPPORTED,
    rawSource: partial ? sourceFor(context, astNode) : null
  });
}

function buildExpressionStatement(astNode, parentId, placement, context, path) {
  const expression = unwrapParenthesized(astNode.expression);
  if (expression?.type === "AssignmentExpression" && expression.operator === "=") {
    if (expression.left?.type === "Identifier") return buildIdentifierAssignment(astNode, expression, parentId, placement, context, path);
    const domAssignment = classifyDomAssignment(expression.left);
    if (domAssignment === "textContent") return buildDomSetText(astNode, expression, parentId, placement, context, path);
    return buildRawStatement(astNode, parentId, placement, context, path, { recognized: domAssignment ? `dom-assignment:${domAssignment}` : "assignment" });
  }
  if (expression?.type === "CallExpression" && !expression.optional) {
    if (isMemberCall(expression, "console", "log") && expression.arguments.length === 1) {
      return buildConsoleLog(astNode, expression, parentId, placement, context, path);
    }
    const eventMatch = matchEventListener(expression);
    if (eventMatch) {
      const eventNode = buildEventListener(astNode, expression, eventMatch, parentId, placement, context, path);
      if (eventNode) return eventNode;
      return buildRawStatement(astNode, parentId, placement, context, path, { recognized: "event-listener", event: eventMatch.eventName });
    }
    const timeoutMatch = matchTimeout(expression);
    if (timeoutMatch) {
      const timeoutNode = buildTimeout(astNode, expression, timeoutMatch, parentId, placement, context, path);
      if (timeoutNode) return timeoutNode;
    }
    const setAttributeMatch = matchSetAttribute(expression);
    if (setAttributeMatch) return buildSetAttribute(astNode, expression, setAttributeMatch, parentId, placement, context, path);
    const toggleMatch = matchClassToggle(expression);
    if (toggleMatch) return buildClassToggle(astNode, expression, toggleMatch, parentId, placement, context, path);
    if (isCallableExpression(expression.callee)) return buildCallStatement(astNode, expression, parentId, placement, context, path);
  }
  return buildRawStatement(astNode, parentId, placement, context, path);
}

function buildIdentifierAssignment(statement, expression, parentId, placement, context, path) {
  const type = "javascript.assignment";
  const id = nodeId(context, type, statement.start, statement.end, path);
  const childIds = [];
  const valueNode = buildExpressionNode(expression.right, id, "value", context, `${path}/value`);
  if (valueNode) {
    addIntermediateNode(context.file, valueNode);
    childIds.push(valueNode.id);
  }
  context.counters.assignments += 1;
  if (!valueNode) recordDomRelationships(expression.right, id, "value", context);
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, statement),
    properties: { name: expression.left.name, value: sourceFor(context, expression.right) },
    children: childIds,
    metadata: javascriptMetadata({ astType: statement.type, placement }),
    supportStatus: valueNode || !isInterestingExpression(expression.right) ? SUPPORT_STATUS.SUPPORTED : SUPPORT_STATUS.PARTIALLY_SUPPORTED,
    rawSource: sourceFor(context, statement)
  });
}

function buildConsoleLog(statement, call, parentId, placement, context, path) {
  const type = "javascript.console-log";
  const id = nodeId(context, type, statement.start, statement.end, path);
  const argument = call.arguments[0];
  const childIds = [];
  const valueNode = isExpression(argument) ? buildExpressionNode(argument, id, "value", context, `${path}/argument`) : null;
  if (valueNode) {
    addIntermediateNode(context.file, valueNode);
    childIds.push(valueNode.id);
  }
  context.counters.calls += 1;
  if (isExpression(argument) && !valueNode) recordDomRelationships(argument, id, "value", context);
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, statement),
    properties: { value: sourceFor(context, argument) },
    children: childIds,
    metadata: javascriptMetadata({ astType: statement.type, placement, call: "console.log" }),
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
}

function buildIfStatement(astNode, parentId, placement, context, path) {
  const type = astNode.alternate ? "javascript.if-else" : "javascript.if";
  const id = nodeId(context, type, astNode.start, astNode.end, path);
  const children = [];
  const condition = buildExpressionNode(astNode.test, id, "condition", context, `${path}/condition`);
  if (condition) {
    addIntermediateNode(context.file, condition);
    children.push(condition.id);
  }
  const thenChildren = buildNestedStatementBody(astNode.consequent, id, "then", context, `${path}/then`);
  children.push(...thenChildren);
  if (astNode.alternate) children.push(...buildNestedStatementBody(astNode.alternate, id, "else", context, `${path}/else`));
  context.counters.conditions += 1;
  if (!condition) recordDomRelationships(astNode.test, id, "condition", context);
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, astNode),
    properties: { condition: sourceFor(context, astNode.test), hasElse: Boolean(astNode.alternate) },
    children,
    metadata: javascriptMetadata({ astType: astNode.type, placement }),
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
}

function buildForStatement(astNode, parentId, placement, context, path) {
  const pattern = analyzeCountedFor(astNode, context);
  if (!pattern) return buildRawStatement(astNode, parentId, placement, context, path, { recognized: "for-loop" });
  const type = "javascript.for";
  const id = nodeId(context, type, astNode.start, astNode.end, path);
  const children = [];
  for (const [key, expression, expressionPath] of [
    ["start", pattern.startAst, "start"],
    ["end", pattern.endAst, "end"]
  ]) {
    const expressionNode = buildExpressionNode(expression, id, key, context, `${path}/${expressionPath}`);
    if (expressionNode) {
      addIntermediateNode(context.file, expressionNode);
      children.push(expressionNode.id);
    }
  }
  if (pattern.stepAst) {
    const stepNode = buildExpressionNode(pattern.stepAst, id, "step", context, `${path}/step`);
    if (stepNode) {
      addIntermediateNode(context.file, stepNode);
      children.push(stepNode.id);
    }
  }
  children.push(...buildNestedStatementBody(astNode.body, id, "body", context, `${path}/body`));
  context.counters.loops += 1;
  recordDomRelationships(astNode.test, id, "condition", context);
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, astNode),
    properties: {
      counter: pattern.counter,
      start: pattern.start,
      end: pattern.end,
      step: pattern.step
    },
    children,
    metadata: javascriptMetadata({ astType: astNode.type, placement, originalOperator: pattern.operator }),
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
}

function buildWhileStatement(astNode, parentId, placement, context, path) {
  const type = "javascript.while";
  const id = nodeId(context, type, astNode.start, astNode.end, path);
  const children = [];
  const condition = buildExpressionNode(astNode.test, id, "condition", context, `${path}/condition`);
  if (condition) {
    addIntermediateNode(context.file, condition);
    children.push(condition.id);
  }
  children.push(...buildNestedStatementBody(astNode.body, id, "body", context, `${path}/body`));
  context.counters.loops += 1;
  if (!condition) recordDomRelationships(astNode.test, id, "condition", context);
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, astNode),
    properties: { condition: sourceFor(context, astNode.test) },
    children,
    metadata: javascriptMetadata({ astType: astNode.type, placement }),
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
}

function buildFunctionDeclaration(astNode, parentId, placement, context, path) {
  if (!astNode.id || astNode.generator || astNode.params.some((parameter) => parameter.type !== "Identifier")) {
    return buildRawStatement(astNode, parentId, placement, context, path, { recognized: "function" });
  }
  const type = "javascript.function";
  const id = nodeId(context, type, astNode.start, astNode.end, path);
  const children = buildStatementList(astNode.body.body, id, "body", context, `${path}/body`, astNode.body.start + 1, astNode.body.end - 1);
  context.counters.functions += 1;
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, astNode),
    properties: {
      name: astNode.id.name,
      parameters: astNode.params.map((parameter) => parameter.name).join(", "),
      async: Boolean(astNode.async)
    },
    children,
    metadata: javascriptMetadata({ astType: astNode.type, placement, parameters: astNode.params.map((parameter) => parameter.name) }),
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
}

function buildReturnStatement(astNode, parentId, placement, context, path) {
  const type = "javascript.return";
  const id = nodeId(context, type, astNode.start, astNode.end, path);
  const children = [];
  if (astNode.argument) {
    const value = buildExpressionNode(astNode.argument, id, "value", context, `${path}/value`);
    if (value) {
      addIntermediateNode(context.file, value);
      children.push(value.id);
    }
    if (!value) recordDomRelationships(astNode.argument, id, "value", context);
  }
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, astNode),
    properties: { value: astNode.argument ? sourceFor(context, astNode.argument) : "undefined" },
    children,
    metadata: javascriptMetadata({ astType: astNode.type, placement, bare: !astNode.argument }),
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
}

function buildTryStatement(astNode, parentId, placement, context, path) {
  if (astNode.finalizer || !astNode.handler || (astNode.handler.param && astNode.handler.param.type !== "Identifier")) {
    return buildRawStatement(astNode, parentId, placement, context, path, { recognized: "try" });
  }
  const type = "javascript.try-catch";
  const id = nodeId(context, type, astNode.start, astNode.end, path);
  const tryChildren = buildStatementList(astNode.block.body, id, "try", context, `${path}/try`, astNode.block.start + 1, astNode.block.end - 1);
  const catchBody = astNode.handler.body;
  const catchChildren = buildStatementList(catchBody.body, id, "catch", context, `${path}/catch`, catchBody.start + 1, catchBody.end - 1);
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, astNode),
    properties: { errorName: astNode.handler.param?.name ?? "error" },
    children: [...tryChildren, ...catchChildren],
    metadata: javascriptMetadata({ astType: astNode.type, placement }),
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
}

function buildSimpleStatement(astNode, type, parentId, placement, context, path) {
  const id = nodeId(context, type, astNode.start, astNode.end, path);
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, astNode),
    metadata: javascriptMetadata({ astType: astNode.type, placement }),
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
}

function buildCallStatement(statement, call, parentId, placement, context, path) {
  const type = "javascript.call";
  const id = nodeId(context, type, statement.start, statement.end, path);
  context.counters.calls += 1;
  recordDomRelationships(call, id, "call", context);
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, statement),
    properties: {
      name: sourceFor(context, call.callee),
      arguments: call.arguments.map((argument) => sourceFor(context, argument)).join(", ")
    },
    metadata: javascriptMetadata({ astType: statement.type, placement, call: sourceFor(context, call.callee) }),
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
}

function buildDomSetText(statement, assignment, parentId, placement, context, path) {
  const type = "javascript.dom-set-text";
  const id = nodeId(context, type, statement.start, statement.end, path);
  const targetAst = unwrapParenthesized(assignment.left).object;
  const children = [];
  const target = buildExpressionNode(targetAst, id, "target", context, `${path}/target`);
  const value = buildExpressionNode(assignment.right, id, "value", context, `${path}/value`);
  for (const child of [target, value]) {
    if (!child) continue;
    addIntermediateNode(context.file, child);
    children.push(child.id);
  }
  context.counters.domOperations += 1;
  if (!target) recordDomRelationships(targetAst, id, "target", context);
  if (!value) recordDomRelationships(assignment.right, id, "value", context);
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, statement),
    properties: { target: sourceFor(context, targetAst), value: sourceFor(context, assignment.right) },
    children,
    metadata: javascriptMetadata({ astType: statement.type, placement, domOperation: "textContent" }),
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
}

function buildSetAttribute(statement, call, match, parentId, placement, context, path) {
  const type = "javascript.dom-set-attribute";
  const id = nodeId(context, type, statement.start, statement.end, path);
  const children = [];
  for (const [ast, key, suffix] of [[match.target, "target", "target"], [match.value, "value", "value"]]) {
    const child = buildExpressionNode(ast, id, key, context, `${path}/${suffix}`);
    if (!child) continue;
    addIntermediateNode(context.file, child);
    children.push(child.id);
  }
  context.counters.domOperations += 1;
  if (!children.some((childId) => context.file.nodes[childId]?.metadata?.javascript?.placement?.key === "target")) recordDomRelationships(match.target, id, "target", context);
  if (!children.some((childId) => context.file.nodes[childId]?.metadata?.javascript?.placement?.key === "value")) recordDomRelationships(match.value, id, "value", context);
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, statement),
    properties: { target: sourceFor(context, match.target), name: match.name, value: sourceFor(context, match.value) },
    children,
    metadata: javascriptMetadata({ astType: statement.type, placement, domOperation: "setAttribute" }),
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
}

function buildClassToggle(statement, call, match, parentId, placement, context, path) {
  const type = "javascript.dom-toggle-class";
  const id = nodeId(context, type, statement.start, statement.end, path);
  const children = [];
  const target = buildExpressionNode(match.target, id, "target", context, `${path}/target`);
  if (target) {
    addIntermediateNode(context.file, target);
    children.push(target.id);
  }
  context.counters.domOperations += 1;
  if (!target) recordDomRelationships(match.target, id, "target", context);
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, statement),
    properties: { target: sourceFor(context, match.target), className: match.className },
    children,
    metadata: javascriptMetadata({ astType: statement.type, placement, domOperation: "classList.toggle" }),
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
}

function buildEventListener(statement, call, match, parentId, placement, context, path) {
  if (!isSupportedCallback(match.callback)) return null;
  const type = "javascript.event";
  const id = nodeId(context, type, statement.start, statement.end, path);
  const children = [];
  const target = buildExpressionNode(match.target, id, "target", context, `${path}/target`);
  if (target) {
    addIntermediateNode(context.file, target);
    children.push(target.id);
  }
  const callbackBody = match.callback.body;
  children.push(...buildStatementList(callbackBody.body, id, "body", context, `${path}/body`, callbackBody.start + 1, callbackBody.end - 1));
  const eventName = match.callback.params[0]?.name ?? "event";
  context.counters.events += 1;
  context.counters.domOperations += 1;
  if (!target) recordDomRelationships(match.target, id, "target", context);
  context.relationships.push(createIntermediateRelationship({
    id: stableImportId("js_event_rel", context.sourceFile.path, id, match.eventName, sourceFor(context, match.target)),
    type: RELATIONSHIP_TYPES.EVENT,
    subtype: "DOM_EVENT_LISTENER",
    source: { kind: RELATIONSHIP_ENDPOINT_KINDS.SOURCE_NODE, id, fileId: context.file.id },
    target: null,
    resolved: false,
    key: "target",
    metadata: {
      event: match.eventName,
      targetExpression: sourceFor(context, match.target),
      selector: selectorReferenceForExpression(match.target)
    }
  }));
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, statement),
    properties: { target: sourceFor(context, match.target), event: match.eventName, eventName },
    children,
    metadata: javascriptMetadata({ astType: statement.type, placement, event: match.eventName }),
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
}

function buildTimeout(statement, call, match, parentId, placement, context, path) {
  if (!isSupportedCallback(match.callback)) return null;
  const type = "javascript.timeout";
  const id = nodeId(context, type, statement.start, statement.end, path);
  const children = [];
  const delay = buildExpressionNode(match.delay, id, "milliseconds", context, `${path}/delay`);
  if (delay) {
    addIntermediateNode(context.file, delay);
    children.push(delay.id);
  }
  children.push(...buildStatementList(match.callback.body.body, id, "body", context, `${path}/body`, match.callback.body.start + 1, match.callback.body.end - 1));
  context.counters.events += 1;
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, statement),
    properties: { milliseconds: sourceFor(context, match.delay) },
    children,
    metadata: javascriptMetadata({ astType: statement.type, placement, event: "timeout" }),
    supportStatus: SUPPORT_STATUS.SUPPORTED
  });
}

function buildRawStatement(astNode, parentId, placement, context, path, extra = {}) {
  const type = "javascript.raw";
  const id = nodeId(context, type, astNode.start, astNode.end, path);
  const rawSource = sourceFor(context, astNode);
  context.counters.unsupported += 1;
  recordDomRelationships(astNode, id, "source", context);
  if (extra.recognized === "event-listener") {
    const call = unwrapParenthesized(astNode.expression);
    const match = call?.type === "CallExpression" ? matchEventListener(call) : null;
    if (match) {
      context.relationships.push(createIntermediateRelationship({
        id: stableImportId("js_event_rel", context.sourceFile.path, id, match.eventName, sourceFor(context, match.target)),
        type: RELATIONSHIP_TYPES.EVENT,
        subtype: "DOM_EVENT_LISTENER",
        source: { kind: RELATIONSHIP_ENDPOINT_KINDS.SOURCE_NODE, id, fileId: context.file.id },
        target: null,
        resolved: false,
        key: "source",
        metadata: { event: match.eventName, targetExpression: sourceFor(context, match.target), selector: selectorReferenceForExpression(match.target), preservedRaw: true }
      }));
    }
  }
  return createIntermediateNode({
    id,
    type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, astNode),
    properties: { source: rawSource },
    metadata: javascriptMetadata({ astType: astNode.type, placement, semanticSupport: "UNSUPPORTED", ...extra }),
    supportStatus: SUPPORT_STATUS.UNSUPPORTED,
    rawSource
  });
}

function buildExpressionNode(astNode, parentId, inputKey, context, path) {
  if (!isExpression(astNode)) return null;
  const original = astNode;
  const node = unwrapParenthesized(astNode);
  if (!node) return null;
  const descriptor = expressionDescriptor(node, original, context);
  if (!descriptor) return null;
  const id = nodeId(context, descriptor.type, original.start, original.end, path);
  const children = [];
  let partial = false;
  for (const childSpec of descriptor.children ?? []) {
    const child = buildExpressionNode(childSpec.ast, id, childSpec.key, context, `${path}/${childSpec.path ?? childSpec.key}`);
    if (child) {
      addIntermediateNode(context.file, child);
      children.push(child.id);
    } else if (isInterestingExpression(childSpec.ast)) {
      partial = true;
    }
  }
  context.counters.expressions += 1;
  if (partial) context.counters.partial += 1;
  recordDomRelationships(node, id, inputKey, context);
  return createIntermediateNode({
    id,
    type: descriptor.type,
    language: "javascript",
    fileId: context.file.id,
    parentId,
    sourceRange: sourceRangeForAst(context, original),
    properties: descriptor.properties,
    children,
    metadata: javascriptMetadata({
      astType: original.type,
      expressionType: node.type,
      placement: { type: "input", key: inputKey },
      parenthesized: original.type === "ParenthesizedExpression"
    }),
    supportStatus: partial ? SUPPORT_STATUS.PARTIALLY_SUPPORTED : SUPPORT_STATUS.SUPPORTED,
    rawSource: partial ? sourceFor(context, original) : null
  });
}

function expressionDescriptor(node, original, context) {
  if (node.type === "Literal") {
    if (typeof node.value === "string") return { type: "javascript.value.string", properties: { value: node.value } };
    if (typeof node.value === "number" && Number.isFinite(node.value)) return { type: "javascript.value.number", properties: { value: sourceFor(context, node) } };
    if (typeof node.value === "boolean") return { type: "javascript.value.boolean", properties: { value: node.value ? "true" : "false" } };
    return null;
  }
  if (node.type === "Identifier") return { type: "javascript.value.variable", properties: { name: node.name } };
  if (node.type === "ArrayExpression") {
    return { type: "javascript.value.array", properties: { items: sourceBetween(context, node.start + 1, node.end - 1).trim() } };
  }
  if (node.type === "ObjectExpression") {
    return { type: "javascript.value.object", properties: { properties: sourceBetween(context, node.start + 1, node.end - 1).trim() } };
  }
  if (node.type === "BinaryExpression" && ARITHMETIC_OPERATORS.has(node.operator)) {
    return {
      type: "javascript.value.binary",
      properties: { left: sourceFor(context, node.left), operator: node.operator, right: sourceFor(context, node.right) },
      children: [{ ast: node.left, key: "left" }, { ast: node.right, key: "right" }]
    };
  }
  if (node.type === "BinaryExpression" && COMPARISON_OPERATORS.has(node.operator)) {
    return {
      type: "javascript.value.comparison",
      properties: { left: sourceFor(context, node.left), operator: node.operator, right: sourceFor(context, node.right) },
      children: [{ ast: node.left, key: "left" }, { ast: node.right, key: "right" }]
    };
  }
  if (node.type === "LogicalExpression" && LOGICAL_OPERATORS.has(node.operator)) {
    return {
      type: "javascript.value.logical",
      properties: { left: sourceFor(context, node.left), operator: node.operator, right: sourceFor(context, node.right) },
      children: [{ ast: node.left, key: "left" }, { ast: node.right, key: "right" }]
    };
  }
  if (node.type === "UnaryExpression" && node.operator === "!") {
    return {
      type: "javascript.value.not",
      properties: { value: sourceFor(context, node.argument) },
      children: [{ ast: node.argument, key: "value" }]
    };
  }
  if (node.type === "CallExpression" && !node.optional) {
    const domSelect = matchQuerySelector(node);
    if (domSelect) return { type: "javascript.value.dom-select", properties: { selector: domSelect.selector } };
    const conversion = matchConversion(node);
    if (conversion) {
      return {
        type: "javascript.value.convert",
        properties: { type: conversion.type, value: sourceFor(context, conversion.value) },
        children: [{ ast: conversion.value, key: "value" }]
      };
    }
    if (isCallableExpression(node.callee)) {
      const children = node.arguments.length === 1 && isExpression(node.arguments[0]) ? [{ ast: node.arguments[0], key: "arguments" }] : [];
      return {
        type: "javascript.value.call",
        properties: { name: sourceFor(context, node.callee), arguments: node.arguments.map((argument) => sourceFor(context, argument)).join(", ") },
        children
      };
    }
  }
  if (node.type === "MemberExpression" && !node.optional) {
    const propertyName = staticMemberName(node);
    if (!node.computed && propertyName === "length") {
      return {
        type: "javascript.value.length",
        properties: { value: sourceFor(context, node.object) },
        children: [{ ast: node.object, key: "value" }]
      };
    }
    if (node.computed) {
      return {
        type: "javascript.value.index",
        properties: { collection: sourceFor(context, node.object), index: sourceFor(context, node.property) },
        children: [{ ast: node.object, key: "collection" }, { ast: node.property, key: "index" }]
      };
    }
    if (propertyName) {
      return {
        type: "javascript.value.property",
        properties: { object: sourceFor(context, node.object), property: propertyName },
        children: [{ ast: node.object, key: "object" }]
      };
    }
  }
  return null;
}

function buildNestedStatementBody(astNode, parentId, slotKey, context, path) {
  if (astNode.type === "BlockStatement") {
    return buildStatementList(astNode.body, parentId, slotKey, context, path, astNode.start + 1, astNode.end - 1);
  }
  const placement = { type: "slot", key: slotKey, index: 0 };
  const child = buildStatementNode(astNode, parentId, placement, context, `${path}/0`);
  if (!child) return [];
  addIntermediateNode(context.file, child);
  return [child.id];
}

function analyzeCountedFor(astNode, context) {
  if (astNode.init?.type !== "VariableDeclaration" || astNode.init.kind !== "let" || astNode.init.declarations.length !== 1) return null;
  const declaration = astNode.init.declarations[0];
  if (declaration.id?.type !== "Identifier" || !declaration.init) return null;
  const counter = declaration.id.name;
  const test = unwrapParenthesized(astNode.test);
  if (test?.type !== "BinaryExpression" || !["<", ">"].includes(test.operator) || test.left?.type !== "Identifier" || test.left.name !== counter) return null;
  const update = unwrapParenthesized(astNode.update);
  let step = null;
  let stepAst = null;
  let numericStep = null;
  if (update?.type === "UpdateExpression" && update.argument?.type === "Identifier" && update.argument.name === counter && ["++", "--"].includes(update.operator)) {
    step = update.operator === "++" ? "1" : "-1";
    numericStep = update.operator === "++" ? 1 : -1;
  } else if (update?.type === "AssignmentExpression" && ["+=", "-="].includes(update.operator) && update.left?.type === "Identifier" && update.left.name === counter && numericLiteralValue(update.right) !== null) {
    const amount = numericLiteralValue(update.right);
    numericStep = update.operator === "+=" ? amount : -amount;
    step = String(numericStep);
    stepAst = update.operator === "+=" ? update.right : null;
  } else {
    return null;
  }
  if (numericStep === 0 || (test.operator === "<" && numericStep < 0) || (test.operator === ">" && numericStep > 0)) return null;
  return {
    counter,
    start: sourceFor(context, declaration.init),
    startAst: declaration.init,
    end: sourceFor(context, test.right),
    endAst: test.right,
    step,
    stepAst,
    operator: test.operator
  };
}

function numericLiteralValue(astNode) {
  const node = unwrapParenthesized(astNode);
  if (node?.type === "Literal" && typeof node.value === "number" && Number.isFinite(node.value)) return node.value;
  if (node?.type === "UnaryExpression" && ["+", "-"].includes(node.operator)) {
    const argument = unwrapParenthesized(node.argument);
    if (argument?.type === "Literal" && typeof argument.value === "number" && Number.isFinite(argument.value)) {
      return node.operator === "-" ? -argument.value : argument.value;
    }
  }
  return null;
}

function matchEventListener(call) {
  if (!call || call.type !== "CallExpression" || call.optional || call.arguments.length < 2) return null;
  const callee = unwrapParenthesized(call.callee);
  if (callee?.type !== "MemberExpression" || callee.optional || staticMemberName(callee) !== "addEventListener") return null;
  const eventArg = unwrapParenthesized(call.arguments[0]);
  if (eventArg?.type !== "Literal" || typeof eventArg.value !== "string") return null;
  const callback = unwrapParenthesized(call.arguments[1]);
  if (!callback || !["FunctionExpression", "ArrowFunctionExpression"].includes(callback.type)) return null;
  return { target: callee.object, eventName: eventArg.value, callback };
}

function matchTimeout(call) {
  if (call?.callee?.type !== "Identifier" || call.callee.name !== "setTimeout" || call.arguments.length < 2) return null;
  const callback = unwrapParenthesized(call.arguments[0]);
  const delay = unwrapParenthesized(call.arguments[1]);
  if (!callback || !["FunctionExpression", "ArrowFunctionExpression"].includes(callback.type) || !delay) return null;
  return { callback, delay };
}

function matchSetAttribute(call) {
  const callee = unwrapParenthesized(call.callee);
  if (callee?.type !== "MemberExpression" || callee.optional || staticMemberName(callee) !== "setAttribute" || call.arguments.length !== 2) return null;
  const name = unwrapParenthesized(call.arguments[0]);
  const value = unwrapParenthesized(call.arguments[1]);
  if (name?.type !== "Literal" || typeof name.value !== "string" || !isExpression(value)) return null;
  return { target: callee.object, name: name.value, value };
}

function matchClassToggle(call) {
  const callee = unwrapParenthesized(call.callee);
  if (callee?.type !== "MemberExpression" || callee.optional || staticMemberName(callee) !== "toggle" || call.arguments.length !== 1) return null;
  const classList = unwrapParenthesized(callee.object);
  if (classList?.type !== "MemberExpression" || classList.optional || staticMemberName(classList) !== "classList") return null;
  const className = unwrapParenthesized(call.arguments[0]);
  if (className?.type !== "Literal" || typeof className.value !== "string") return null;
  return { target: classList.object, className: className.value };
}

function matchQuerySelector(call) {
  if (!call || call.type !== "CallExpression" || call.optional || call.arguments.length !== 1) return null;
  const callee = unwrapParenthesized(call.callee);
  if (callee?.type !== "MemberExpression" || callee.optional || staticMemberName(callee) !== "querySelector") return null;
  if (callee.object?.type !== "Identifier" || callee.object.name !== "document") return null;
  const selector = unwrapParenthesized(call.arguments[0]);
  if (selector?.type !== "Literal" || typeof selector.value !== "string") return null;
  return { selector: selector.value };
}

function matchConversion(call) {
  if (call?.callee?.type !== "Identifier" || !["String", "Number", "Boolean"].includes(call.callee.name) || call.arguments.length !== 1) return null;
  const value = unwrapParenthesized(call.arguments[0]);
  return isExpression(value) ? { type: call.callee.name, value } : null;
}

function classifyDomAssignment(left) {
  const node = unwrapParenthesized(left);
  if (node?.type !== "MemberExpression" || node.optional) return null;
  const name = staticMemberName(node);
  if (["textContent", "innerHTML", "value"].includes(name)) return name;
  const object = unwrapParenthesized(node.object);
  if (object?.type === "MemberExpression" && staticMemberName(object) === "style") return `style.${name ?? "property"}`;
  return null;
}

function isSupportedCallback(callback) {
  if (!callback || callback.async || callback.generator || callback.body?.type !== "BlockStatement") return false;
  if (callback.params.length > 1 || callback.params.some((parameter) => parameter.type !== "Identifier")) return false;
  if (callback.type === "FunctionExpression") {
    if (callback.id) return false;
    if (containsAst(callback.body, (node) => node.type === "ThisExpression" || (node.type === "Identifier" && node.name === "arguments"))) return false;
  }
  return true;
}

function recordDomRelationships(astNode, sourceNodeId, key, context) {
  if (!astNode) return;
  const seen = new Set();
  visitAst(astNode, (node) => {
    if (node.type !== "CallExpression" || seen.has(node)) return;
    seen.add(node);
    const callee = unwrapParenthesized(node.callee);
    if (callee?.type !== "MemberExpression" || callee.object?.type !== "Identifier" || callee.object.name !== "document") return;
    const method = staticMemberName(callee);
    if (!["querySelector", "querySelectorAll", "getElementById"].includes(method)) return;
    const first = unwrapParenthesized(node.arguments?.[0]);
    if (first?.type === "Literal" && typeof first.value === "string") {
      if (method === "querySelector" || method === "querySelectorAll") {
        context.relationships.push(createIntermediateRelationship({
          id: stableImportId("js_dom_selector_rel", context.sourceFile.path, sourceNodeId, method, first.value, node.start),
          type: RELATIONSHIP_TYPES.SELECTOR,
          subtype: "DOM_QUERY_SELECTOR",
          source: { kind: RELATIONSHIP_ENDPOINT_KINDS.SOURCE_NODE, id: sourceNodeId, fileId: context.file.id },
          target: null,
          resolved: false,
          key,
          metadata: { api: method, selector: first.value, multiple: method === "querySelectorAll", dynamic: false }
        }));
      } else {
        context.relationships.push(createIntermediateRelationship({
          id: stableImportId("js_dom_id_rel", context.sourceFile.path, sourceNodeId, first.value, node.start),
          type: RELATIONSHIP_TYPES.REFERENCE,
          subtype: "DOM_ID_REFERENCE",
          source: { kind: RELATIONSHIP_ENDPOINT_KINDS.SOURCE_NODE, id: sourceNodeId, fileId: context.file.id },
          target: null,
          resolved: false,
          key,
          metadata: { api: method, id: first.value, dynamic: false }
        }));
      }
      return;
    }

    // A non-literal selector/id is intentionally left unresolved. The project
    // resolver records this as dynamic rather than guessing HTML targets.
    if (first) {
      context.relationships.push(createIntermediateRelationship({
        id: stableImportId("js_dom_dynamic_rel", context.sourceFile.path, sourceNodeId, method, node.start),
        type: RELATIONSHIP_TYPES.REFERENCE,
        subtype: "DOM_DYNAMIC_REFERENCE",
        source: { kind: RELATIONSHIP_ENDPOINT_KINDS.SOURCE_NODE, id: sourceNodeId, fileId: context.file.id },
        target: null,
        resolved: false,
        key,
        metadata: { api: method, expression: sourceFor(context, first), multiple: method === "querySelectorAll", dynamic: true }
      }));
    }
  });
  recordModuleRelationships(astNode, sourceNodeId, key, context);
}

function recordModuleRelationships(astNode, sourceNodeId, key, context) {
  if (!astNode) return;
  const seen = new Set();
  visitAst(astNode, (node) => {
    if (!node || seen.has(node)) return;
    let reference = null;
    let subtype = null;
    let dynamic = false;
    let staticReference = false;

    if (node.type === "ImportDeclaration" || node.type === "ExportAllDeclaration" || (node.type === "ExportNamedDeclaration" && node.source)) {
      if (typeof node.source?.value === "string") {
        reference = node.source.value;
        subtype = node.type === "ImportDeclaration" ? "JS_IMPORT" : "JS_REEXPORT";
        staticReference = true;
      }
    } else if (node.type === "ImportExpression") {
      const source = unwrapParenthesized(node.source);
      staticReference = source?.type === "Literal" && typeof source.value === "string";
      reference = staticReference ? source.value : sourceFor(context, source);
      subtype = "JS_DYNAMIC_IMPORT";
      dynamic = true;
    } else if (node.type === "CallExpression") {
      const callee = unwrapParenthesized(node.callee);
      const first = unwrapParenthesized(node.arguments?.[0]);
      if (callee?.type === "Identifier" && callee.name === "require" && first) {
        staticReference = first.type === "Literal" && typeof first.value === "string";
        reference = staticReference ? first.value : sourceFor(context, first);
        subtype = "COMMONJS_REQUIRE";
        dynamic = !staticReference;
      }
    }

    if (!subtype || !reference) return;
    seen.add(node);
    context.relationships.push(createIntermediateRelationship({
      id: stableImportId("js_import_rel", context.sourceFile.path, sourceNodeId, subtype, reference, node.start ?? 0),
      type: RELATIONSHIP_TYPES.IMPORT,
      subtype,
      source: { kind: RELATIONSHIP_ENDPOINT_KINDS.SOURCE_NODE, id: sourceNodeId, fileId: context.file.id },
      target: null,
      resolved: false,
      key,
      metadata: { reference, dynamic, staticReference, sourceType: context.file.metadata?.javascript?.sourceType ?? null }
    }));
  });
}

function selectorReferenceForExpression(astNode) {
  const node = unwrapParenthesized(astNode);
  if (node?.type !== "CallExpression") return null;
  const callee = unwrapParenthesized(node.callee);
  if (callee?.type !== "MemberExpression" || callee.object?.type !== "Identifier" || callee.object.name !== "document") return null;
  const method = staticMemberName(callee);
  const first = unwrapParenthesized(node.arguments?.[0]);
  if (first?.type !== "Literal" || typeof first.value !== "string") return null;
  if (method === "querySelector" || method === "querySelectorAll") return first.value;
  if (method === "getElementById") return `#${first.value}`;
  return null;
}

function isMemberCall(call, objectName, propertyName) {
  const callee = unwrapParenthesized(call?.callee);
  return callee?.type === "MemberExpression" && !callee.optional && callee.object?.type === "Identifier" && callee.object.name === objectName && staticMemberName(callee) === propertyName;
}

function isCallableExpression(astNode) {
  const node = unwrapParenthesized(astNode);
  return node?.type === "Identifier" || (node?.type === "MemberExpression" && !node.optional);
}

function staticMemberName(member) {
  if (!member || member.type !== "MemberExpression") return null;
  if (!member.computed && member.property?.type === "Identifier") return member.property.name;
  if (member.computed && member.property?.type === "Literal" && typeof member.property.value === "string") return member.property.value;
  return null;
}

function unwrapParenthesized(astNode) {
  let node = astNode;
  while (node?.type === "ParenthesizedExpression") node = node.expression;
  return node;
}

function isExpression(astNode) {
  const node = unwrapParenthesized(astNode);
  if (!node?.type) return false;
  return node.type.endsWith("Expression") || ["Identifier", "Literal", "Super", "MetaProperty", "PrivateIdentifier"].includes(node.type);
}

function isInterestingExpression(astNode) {
  const node = unwrapParenthesized(astNode);
  return Boolean(node && !["Identifier", "Literal"].includes(node.type));
}

function javascriptMetadata({ astType, placement, ...extra }) {
  return {
    javascript: {
      astType,
      placement: placement ? structuredClone(placement) : null,
      ...structuredClone(extra)
    }
  };
}

function nodeId(context, semanticType, start, end, path) {
  return stableImportId("js_node", context.sourceFile.path, semanticType, start, end, path);
}

function sourceFor(context, astNode) {
  if (!astNode || !Number.isInteger(astNode.start) || !Number.isInteger(astNode.end)) return "";
  return context.source.slice(astNode.start, astNode.end);
}

function sourceBetween(context, start, end) {
  return context.source.slice(Math.max(0, start), Math.max(start, end));
}

function sourceRangeForAst(context, astNode) {
  return sourceRangeForOffsets(context, astNode.start, astNode.end);
}

function sourceRangeForOffsets(context, start, end) {
  const first = offsetToPosition(context.lineStarts, Math.max(0, start));
  const inclusiveEnd = Math.max(start, end - 1);
  const last = offsetToPosition(context.lineStarts, Math.max(0, inclusiveEnd));
  return { startLine: first.line, startColumn: first.column, endLine: last.line, endColumn: last.column };
}

function buildLineStarts(source) {
  const starts = [0];
  for (let index = 0; index < source.length; index += 1) if (source[index] === "\n") starts.push(index + 1);
  return starts;
}

function offsetToPosition(lines, offset) {
  let low = 0;
  let high = lines.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle] <= offset) low = middle + 1;
    else high = middle - 1;
  }
  const lineIndex = Math.max(0, high);
  return { line: lineIndex + 1, column: offset - lines[lineIndex] + 1 };
}

function sourceTypesFor(path, sourceType) {
  if (sourceType === "module" || sourceType === "script") return [sourceType];
  const lower = String(path ?? "").toLowerCase();
  if (lower.endsWith(".mjs")) return ["module"];
  if (lower.endsWith(".cjs")) return ["script"];
  return ["module", "script"];
}

function containsAst(astNode, predicate) {
  let found = false;
  visitAst(astNode, (node) => {
    if (!found && predicate(node)) found = true;
  });
  return found;
}

function visitAst(astNode, visitor) {
  const stack = [astNode];
  const seen = new Set();
  while (stack.length) {
    const node = stack.pop();
    if (!node || typeof node !== "object" || seen.has(node)) continue;
    seen.add(node);
    if (typeof node.type === "string") visitor(node);
    for (const [key, value] of Object.entries(node)) {
      if (["loc", "range", "start", "end"].includes(key)) continue;
      if (Array.isArray(value)) {
        for (let index = value.length - 1; index >= 0; index -= 1) if (value[index] && typeof value[index] === "object") stack.push(value[index]);
      } else if (value && typeof value === "object") {
        stack.push(value);
      }
    }
  }
}
