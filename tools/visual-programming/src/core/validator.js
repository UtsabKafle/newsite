import { listReachable, placementAllows, producedType, typeMatches } from "./connection-engine.js";
import { buildSiteGraph } from "./site-graph.js";
import { buildFileSymbols, buildProjectSymbols, createSymbolTraversalIndex, declarationComesAfterReference, declarationScopeKey, findBindingOwner, functionReferenceForBlock, hasVisibleExternal, hasVisibleFunction, hasVisibleVariable, isValidIdentifier, variableReferenceForBlock, visibleVariableIsConstant } from "./symbol-table.js";

export function validateFile(file, registry, { project = null, projectSymbolIndex = null, siteGraphSnapshot = null } = {}) {
  const problems = [];
  const { blockState } = file;
  const fileSymbols = buildFileSymbols(file, registry);
  const projectSymbols = projectSymbolIndex ?? (project ? buildProjectSymbols(project, registry) : null);
  const symbolTraversal = createSymbolTraversalIndex(file);
  const placementIndex = buildValidationPlacementIndex(blockState);
  const placementContextCache = new Map();
  const slotConstraintCache = new Map();

  validateGraphInvariants(blockState, problems);

  for (const rootId of blockState.roots) {
    if (!blockState.nodes[rootId]) problems.push(problem("error", "missing-root", `Root block '${rootId}' does not exist.`, rootId));
  }

  const reachable = listReachable(blockState);
  for (const id of Object.keys(blockState.nodes)) {
    if (!reachable.has(id)) problems.push(problem("warning", "orphan-block", "This block is not reachable from the workspace roots.", id, null, "Reconnect it or delete it if it is no longer needed."));
  }

  for (const block of Object.values(blockState.nodes)) {
    const definition = registry.getBlock(block.definitionId);
    if (!definition) {
      problems.push(problem("error", "unknown-block", `Block definition '${block.definitionId}' is unavailable.`, block.id));
      continue;
    }
    if (definition.language !== file.language || block.language !== file.language) {
      problems.push(problem("error", "language-mismatch", "This block belongs to another language.", block.id));
    }

    if (definition.stackable) {
      const context = indexedPlacementContext(blockState, registry, block.id, placementIndex, placementContextCache);
      if (!placementAllows(definition, context)) {
        problems.push(problem("error", "invalid-placement", `${definition.displayName} cannot be placed in ${describePlacementContext(context)}.`, block.id, null, placementSuggestion(definition)));
      }
    }

    const slotConstraint = indexedSlotConstraint(blockState, registry, block.id, placementIndex, slotConstraintCache);
    if (slotConstraint && (!definition.stackable || !typeMatches(slotConstraint.accepts, producedType(definition)))) {
      problems.push(problem("error", "invalid-slot", `This slot does not accept ${producedType(definition) ?? "that block type"}.`, slotConstraint.ownerId, slotConstraint.key));
    }

    for (const inputDefinition of definition.inputs) {
      const input = block.inputs?.[inputDefinition.key];
      if (!input) {
        problems.push(problem("error", "missing-input-model", `Input '${inputDefinition.label}' is missing from the block model.`, block.id, inputDefinition.key));
        continue;
      }
      if (inputDefinition.required && !input.blockId && String(input.value ?? "").trim() === "") {
        problems.push(problem("error", "required-input", `${inputDefinition.label} needs a value.`, block.id, inputDefinition.key, "Enter a value or connect a compatible value block."));
      }
      if (input.blockId) {
        const source = blockState.nodes[input.blockId];
        const sourceDefinition = source ? registry.getBlock(source.definitionId) : null;
        if (!source || !sourceDefinition) {
          problems.push(problem("error", "broken-input", `${inputDefinition.label} references a missing block.`, block.id, inputDefinition.key));
        } else if (!typeMatches(inputDefinition.accepts, producedType(sourceDefinition))) {
          problems.push(problem("error", "invalid-input-type", `${sourceDefinition.displayName} (${shortType(producedType(sourceDefinition))}) cannot connect to ${inputDefinition.label} (${inputDefinition.accepts.map(shortType).join(" | ")}).`, block.id, inputDefinition.key, "Connect a compatible value block or use a conversion block."));
        } else if (source.disabled) {
          problems.push(problem("warning", "disabled-input", `${sourceDefinition.displayName} is disabled, so this input will receive a neutral value.`, block.id, inputDefinition.key, "Enable the connected value block or disconnect it."));
        }
      }
    }

    if (block.nextId) {
      const verdict = validateExistingNextConnection(blockState, registry, block, block.nextId, placementIndex, placementContextCache);
      if (!verdict.ok) problems.push(problem("error", "invalid-flow", verdict.reason, block.id));
    }

    validateSemantics(block, definition, file, blockState, fileSymbols, projectSymbols, problems, symbolTraversal);

    if (typeof definition.validator === "function") {
      const custom = definition.validator(block, { file, project, registry, symbols: fileSymbols }) ?? [];
      for (const item of custom) problems.push({ ...item, blockId: item.blockId ?? block.id });
    }
  }

  validateLanguageStructure(file, registry, fileSymbols, projectSymbols, problems, symbolTraversal);
  validateDuplicateSymbols(file, fileSymbols, problems, symbolTraversal);
  validateCrossFileReferences(file, blockState, projectSymbols, problems);
  validateProjectRelationships(file, project, problems, siteGraphSnapshot);
  detectCycles(blockState, problems);
  return dedupeProblems(problems);
}


function buildValidationPlacementIndex(blockState) {
  const placements = new Map();
  for (let index = 0; index < (blockState.roots ?? []).length; index += 1) {
    const id = blockState.roots[index];
    if (id && !placements.has(id)) placements.set(id, { type: "root", index });
  }
  for (const node of Object.values(blockState.nodes ?? {})) {
    if (node?.nextId && !placements.has(node.nextId)) placements.set(node.nextId, { type: "next", parentId: node.id });
    for (const [key, roots] of Object.entries(node?.children ?? {})) {
      for (let index = 0; index < (roots ?? []).length; index += 1) {
        const id = roots[index];
        if (id && !placements.has(id)) placements.set(id, { type: "slot", parentId: node.id, key, index });
      }
    }
    for (const [key, input] of Object.entries(node?.inputs ?? {})) {
      if (input?.blockId && !placements.has(input.blockId)) placements.set(input.blockId, { type: "input", parentId: node.id, key });
    }
  }
  return placements;
}

function indexedPlacementContext(blockState, registry, blockId, placements, cache, visiting = new Set()) {
  if (cache.has(blockId)) return cache.get(blockId);
  if (!blockId || visiting.has(blockId)) return null;
  visiting.add(blockId);
  const block = blockState.nodes?.[blockId];
  const placement = placements.get(blockId);
  let context = null;
  if (!block) context = null;
  else if (!placement || placement.type === "root") context = `${block.language}.root`;
  else if (placement.type === "next") context = indexedPlacementContext(blockState, registry, placement.parentId, placements, cache, visiting);
  else if (placement.type === "slot") {
    const parent = blockState.nodes?.[placement.parentId];
    const parentDefinition = parent ? registry.getBlock(parent.definitionId) : null;
    const slotDefinition = parentDefinition?.slots.find((slot) => slot.key === placement.key);
    context = slotDefinition?.context ?? `${block.language}.slot:${parentDefinition?.id ?? "unknown"}:${placement.key}`;
  }
  cache.set(blockId, context);
  visiting.delete(blockId);
  return context;
}

function indexedSlotConstraint(blockState, registry, blockId, placements, cache, visiting = new Set()) {
  if (cache.has(blockId)) return cache.get(blockId);
  if (!blockId || visiting.has(blockId)) return null;
  visiting.add(blockId);
  const placement = placements.get(blockId);
  let constraint = null;
  if (placement?.type === "slot") {
    const parent = blockState.nodes?.[placement.parentId];
    const parentDefinition = parent ? registry.getBlock(parent.definitionId) : null;
    const slotDefinition = parentDefinition?.slots.find((slot) => slot.key === placement.key);
    if (slotDefinition) constraint = { accepts: slotDefinition.accepts, ownerId: placement.parentId, key: placement.key };
  } else if (placement?.type === "next") {
    constraint = indexedSlotConstraint(blockState, registry, placement.parentId, placements, cache, visiting);
  }
  cache.set(blockId, constraint);
  visiting.delete(blockId);
  return constraint;
}

function validateExistingNextConnection(blockState, registry, target, sourceId, placements, contextCache) {
  const source = blockState.nodes?.[sourceId];
  if (!source) return { ok: false, reason: "A block is missing." };
  if (sourceId === target.id) return { ok: false, reason: "A block cannot connect to itself." };
  if (source.language !== target.language) return { ok: false, reason: "Blocks must use the same language." };
  const sourceDefinition = registry.getBlock(source.definitionId);
  const targetDefinition = registry.getBlock(target.definitionId);
  if (!sourceDefinition || !targetDefinition) return { ok: false, reason: "A block definition is unavailable." };
  if (sourceDefinition.standaloneRoot || targetDefinition.standaloneRoot) {
    return { ok: false, reason: `${sourceDefinition.standaloneRoot ? sourceDefinition.displayName : targetDefinition.displayName} must remain a standalone root.` };
  }
  if (!sourceDefinition.stackable || !targetDefinition.stackable) return { ok: false, reason: "Only statement blocks can join a flow." };
  const context = indexedPlacementContext(blockState, registry, target.id, placements, contextCache);
  if (!placementAllows(sourceDefinition, context)) return { ok: false, reason: `${sourceDefinition.displayName} cannot be placed in this part of the program.` };
  return { ok: true, reason: "" };
}

function validateGraphInvariants(blockState, problems) {
  const placements = new Map();
  const record = (id, placement, ownerId = null, key = null) => {
    if (!id) return;
    if (!blockState.nodes[id]) {
      problems.push(problem("error", "broken-reference", `A connection references missing block '${id}'.`, ownerId, key, "Remove the broken connection or restore the missing block."));
      return;
    }
    const list = placements.get(id) ?? [];
    list.push(placement);
    placements.set(id, list);
  };

  const rootSeen = new Set();
  for (const id of blockState.roots) {
    if (rootSeen.has(id)) problems.push(problem("error", "duplicate-root", "This block appears more than once in the root execution order.", id, null, "Keep each root stack in the program order only once."));
    rootSeen.add(id);
    record(id, "root", id);
  }

  for (const node of Object.values(blockState.nodes)) {
    if (node.nextId) record(node.nextId, `after:${node.id}`, node.id);
    for (const [slotKey, roots] of Object.entries(node.children ?? {})) {
      const seen = new Set();
      for (const rootId of roots ?? []) {
        if (seen.has(rootId)) problems.push(problem("error", "duplicate-slot-child", `The same child appears twice in slot '${slotKey}'.`, node.id, slotKey));
        seen.add(rootId);
        record(rootId, `slot:${node.id}:${slotKey}`, node.id, slotKey);
      }
    }
    for (const [inputKey, input] of Object.entries(node.inputs ?? {})) {
      if (input?.blockId) record(input.blockId, `input:${node.id}:${inputKey}`, node.id, inputKey);
    }
  }

  for (const [id, list] of placements.entries()) {
    if (list.length > 1) problems.push(problem("error", "multiple-parents", `This block has ${list.length} placements (${list.join(", ")}). A block may have only one parent or root placement.`, id, null, "Detach duplicate connections so the block has one structural location."));
  }
}

function validateSemantics(block, definition, file, blockState, symbols, projectSymbols, problems, traversal) {
  const declaration = symbols.declarationsByBlock.get(block.id);
  if (declaration?.name && !isValidIdentifier(declaration.name, file.language)) {
    problems.push(problem("error", "invalid-identifier", `'${declaration.name}' is not a valid ${file.language} identifier.`, block.id, declaration.kind === "function" ? "name" : variableNameKey(block), "Use letters, digits, and underscores, and do not use a reserved keyword."));
  }
  for (const parameter of declaration?.parameters ?? []) {
    if (!isValidIdentifier(parameter, file.language)) problems.push(problem("error", "invalid-parameter", `'${parameter}' is not a valid parameter name.`, block.id, "parameters", "Use comma-separated identifiers that are valid in this language."));
  }
  if (declaration?.kind === "function") {
    const counts = new Map();
    for (const parameter of declaration.parameters ?? []) counts.set(parameter, (counts.get(parameter) ?? 0) + 1);
    for (const [parameter, count] of counts) {
      if (count < 2) continue;
      const severity = file.language === "python" ? "error" : "warning";
      problems.push(problem(severity, "duplicate-parameter", `Parameter '${parameter}' appears ${count} times in this function.`, block.id, "parameters", file.language === "python" ? "Python rejects duplicate parameter names; keep each parameter unique." : "Use unique parameter names so each input has one clear meaning."));
    }
  }

  const variableRef = variableReferenceForBlock(block);
  if (variableRef && isSimpleIdentifier(variableRef, file.language) && !hasVisibleVariable(file, symbols, variableRef, block.id, traversal) && !hasVisibleExternal(file, symbols, variableRef, block.id, traversal) && !isKnownGlobal(variableRef, file.language)) {
    const owner = findBindingOwner(file, variableRef);
    if (owner) problems.push(problem("warning", "binding-out-of-scope", `Variable '${variableRef}' is the ${owner.label} of another block, so it is not visible here.`, block.id, "name", "Use this name inside that block's body, or store it in a variable first."));
    else problems.push(problem("warning", "undefined-variable", `Variable '${variableRef}' is not declared by a known block in this file.`, block.id, "name", "Create the variable first, or check the spelling. Raw external variables are still allowed."));
  }
  if (block.definitionId === "js.assign" && variableRef && visibleVariableIsConstant(file, symbols, variableRef, block.id, traversal)) {
    problems.push(problem("error", "assign-to-constant", `JavaScript constant '${variableRef}' cannot be reassigned.`, block.id, "name", "Use Create Variable (let) if the value must change, or assign to a different variable."));
  }

  const functionRef = functionReferenceForBlock(block);
  if (functionRef && isSimpleIdentifier(functionRef, file.language) && !hasVisibleFunction(file, symbols, functionRef, block.id, traversal) && !hasVisibleExternal(file, symbols, functionRef, block.id, traversal) && !isKnownFunction(functionRef, file.language)) {
    problems.push(problem("warning", "undefined-function", `Function '${functionRef}' is not defined by a known Function block.`, block.id, "name", "Create the function, check the name, or keep it if the function is supplied externally."));
  }

  if (block.definitionId === "js.return" && !hasAncestorDefinition(blockState, block.id, new Set(["js.function", "js.event", "js.timeout", "js.fetch"]))) {
    problems.push(problem("error", "return-outside-function", "Return must be placed inside a JavaScript function or callback body.", block.id, null, "Move this block into a Function, Event Listener, timer callback, or Fetch callback."));
  }
  if (block.definitionId === "python.return" && !hasAncestorDefinition(blockState, block.id, new Set(["python.function"]))) {
    problems.push(problem("error", "return-outside-function", "Return must be placed inside a Python Function block.", block.id, null, "Move this block into a function body."));
  }

  if (["js.for", "python.for-range"].includes(block.definitionId) && !block.inputs?.step?.blockId) {
    const stepText = String(block.inputs?.step?.value ?? "").trim();
    const step = Number(stepText);
    if (stepText && Number.isFinite(step) && step === 0) {
      problems.push(problem("error", "zero-loop-step", "Loop step cannot be zero.", block.id, "step", "Use a positive or negative non-zero step so the loop can make progress."));
    }
    if (Number.isFinite(step) && step !== 0 && !block.inputs?.start?.blockId && !(block.inputs?.end?.blockId || block.inputs?.stop?.blockId)) {
      const start = Number(block.inputs?.start?.value);
      const end = Number(block.inputs?.end?.value ?? block.inputs?.stop?.value);
      const empty = Number.isFinite(start) && Number.isFinite(end) && ((step > 0 && start >= end) || (step < 0 && start <= end));
      if (empty) problems.push(problem("warning", "empty-counted-loop", "This counted loop will execute zero times with its current start, end, and step values.", block.id, "step", "Change the bounds or reverse the step direction if you expected the body to run."));
    }
  }

  if (block.definitionId === "python.for-range") {
    for (const key of ["start", "stop", "step"]) {
      const literal = connectedNumberLiteral(blockState, block, key);
      if (literal && isSimpleNumericLiteral(literal) && !/^[+-]?\d+$/.test(literal)) {
        problems.push(problem("error", "range-requires-integer", `Python range() requires integer ${key} values; '${literal}' is not an integer literal.`, block.id, key, "Use a whole number such as 0, 5, or -1, or connect a dynamic expression that evaluates to an integer."));
      }
    }
  }

  if (variableRef && isSimpleIdentifier(variableRef, file.language) && hasVisibleVariable(file, symbols, variableRef, block.id, traversal) && declarationComesAfterReference(file, symbols, "variable", variableRef, block.id, traversal)) {
    problems.push(problem("error", "variable-used-before-declaration", `Variable '${variableRef}' is used before its declaration or assignment executes in this scope.`, block.id, "name", "Move the declaration above this use, or move the use after the variable has been created."));
  }
  if (functionRef && isSimpleIdentifier(functionRef, file.language) && hasVisibleFunction(file, symbols, functionRef, block.id, traversal) && declarationComesAfterReference(file, symbols, "function", functionRef, block.id, traversal)) {
    problems.push(problem("error", "function-used-before-definition", `Function '${functionRef}' is called before its definition executes in this Python scope.`, block.id, "name", "Move the Function block above this call. JavaScript function declarations are hoisted, but Python def statements are not."));
  }
  if (file.language === "python") {
    const externalName = functionRef?.includes(".") ? functionRef.split(".")[0] : functionRef;
    if (externalName && hasVisibleExternal(file, symbols, externalName, block.id, traversal) && declarationComesAfterReference(file, symbols, "external", externalName, block.id, traversal)) {
      problems.push(problem("error", "external-used-before-import", `Imported name '${externalName}' is used before its import statement executes.`, block.id, "name", "Move the Import Module block above this use."));
    }
    if (variableRef && hasVisibleExternal(file, symbols, variableRef, block.id, traversal) && declarationComesAfterReference(file, symbols, "external", variableRef, block.id, traversal)) {
      problems.push(problem("error", "external-used-before-import", `Imported name '${variableRef}' is used before its import statement executes.`, block.id, "name", "Move the Import Module block above this use."));
    }
  }

  validateRawExpressionIdentifiers(block, definition, file, symbols, problems, traversal);

  const variableRefText = variableReferenceForBlock(block);
  if (variableRefText && !isValidIdentifier(variableRefText, file.language)) {
    problems.push(problem("error", "invalid-variable-reference", `'${variableRefText}' is not a valid ${file.language} variable name.`, block.id, "name", "Use the exact name of a valid variable instead of relying on automatic rewriting."));
  }

  const functionRefText = functionReferenceForBlock(block);
  if (functionRefText && !isValidCallableReference(functionRefText, file.language)) {
    problems.push(problem("error", "invalid-function-reference", `'${functionRefText}' is not a valid ${file.language} function reference.`, block.id, "name", file.language === "javascript" ? "Use a function name or dotted reference such as Math.max." : "Use a function name or dotted reference such as math.sqrt."));
  }

  for (const [definitionId, key] of [["js.event", "eventName"], ["js.try-catch", "errorName"], ["js.for", "counter"], ["js.fetch", "result"], ["python.try-except", "errorName"]]) {
    if (block.definitionId !== definitionId) continue;
    validateIdentifierInput(block, key, file.language, problems);
  }

  if (["js.break", "js.continue"].includes(block.definitionId) && !hasAncestorBeforeBoundary(blockState, block.id, new Set(["js.for", "js.while"]), new Set(["js.function", "js.event", "js.timeout", "js.fetch"]))) {
    problems.push(problem("error", "loop-control-outside-loop", `${definition.displayName} must be inside a JavaScript loop in the same function/callback.`, block.id, null, "Move this block into a For Loop or While Loop without crossing a function or callback boundary."));
  }
  if (["python.break", "python.continue"].includes(block.definitionId) && !hasAncestorBeforeBoundary(blockState, block.id, new Set(["python.for-range", "python.for-each", "python.while"]), new Set(["python.function"]))) {
    problems.push(problem("error", "loop-control-outside-loop", `${definition.displayName} must be inside a Python loop in the same function.`, block.id, null, "Move this block into a For Range, For Each, or While body without crossing a function boundary."));
  }

  if (["js.value.number", "python.value.number"].includes(block.definitionId)) {
    const text = String(block.inputs?.value?.value ?? "").trim();
    if (text && !isSimpleNumericLiteral(text)) problems.push(problem("error", "invalid-number-literal", `'${text}' is not a valid number for this Number Value block.`, block.id, "value", "Enter a decimal number such as 42, -3.5, or 1e6. Use another expression block for calculated values."));
  }

  if (block.definitionId === "python.try-except") {
    const exceptionName = String(block.inputs?.exception?.value ?? "").trim();
    if (exceptionName && !isValidDottedIdentifier(exceptionName, "python")) problems.push(problem("error", "invalid-exception-name", `'${exceptionName}' is not a valid Python exception class reference.`, block.id, "exception", "Use a class name such as Exception, ValueError, or module.CustomError."));
  }

  if (block.definitionId === "python.import") {
    const moduleName = String(block.inputs?.module?.value ?? "").trim();
    if (moduleName && !isValidDottedIdentifier(moduleName, "python")) {
      problems.push(problem("error", "invalid-module-name", `'${moduleName}' is not a valid dotted Python module name.`, block.id, "module", "Use a dotted module name such as pathlib or package.module."));
    }
    const names = String(block.inputs?.names?.value ?? "").split(",").map((item) => item.trim()).filter(Boolean);
    for (const name of names) if (!isValidIdentifier(name, "python")) problems.push(problem("error", "invalid-import-name", `'${name}' is not a valid imported Python name.`, block.id, "names", "Use comma-separated Python identifiers."));
    const alias = String(block.inputs?.alias?.value ?? "").trim();
    if (alias && !isValidIdentifier(alias, "python")) problems.push(problem("error", "invalid-import-alias", `'${alias}' is not a valid Python import alias.`, block.id, "alias", "Use a valid Python identifier for the alias."));
    if (alias && names.length > 1) problems.push(problem("error", "ambiguous-import-alias", "One Alias cannot rename several imported names.", block.id, "alias", "Import one name with this alias, remove the alias, or use separate Import Module blocks for separately aliased names."));
  }

  if (block.disabled && definition.stackable && block.nextId) {
    problems.push(problem("info", "disabled-block", "This disabled block is skipped during generation; execution continues with the next connected block.", block.id, null, "Enable the block when you want it to run again."));
  }

  if (file.language === "javascript" && ["js.event", "js.dom.set-text", "js.dom.toggle-class", "js.dom.set-attribute"].includes(block.definitionId)) {
    const selector = domSelectorFromInput(blockState, block, "target");
    if (selector && projectSymbols && !selectorExists(selector, projectSymbols)) {
      problems.push(problem("warning", "missing-dom-target", `Selector '${selector}' does not match a known HTML ID or class in this project.`, block.id, "target", "Add the matching HTML ID/class or update the selector."));
    }
  }
}

function validateLanguageStructure(file, registry, symbols, projectSymbols, problems, traversal) {
  const blocks = Object.values(file.blockState?.nodes ?? {}).filter((block) => !block.disabled);
  if (file.language === "html") {
    const documents = blocks.filter((block) => block.definitionId === "html.document");
    const contentBlocks = blocks.filter((block) => registry.getBlock(block.definitionId)?.stackable && block.definitionId !== "html.document");
    if (contentBlocks.length && documents.length === 0) problems.push(problem("error", "missing-html-document", "This HTML file contains page blocks but no HTML Document root.", contentBlocks[0]?.id ?? null, null, "Add one HTML Document block and place visible content in its Body slot."));
    if (documents.length > 1) for (const documentBlock of documents) problems.push(problem("error", "multiple-html-documents", "An HTML file should contain one document root, not multiple HTML Document blocks.", documentBlock.id, null, "Keep one HTML Document block and move all page content into it."));

    const mains = blocks.filter((block) => block.definitionId === "html.main");
    if (mains.length > 1) for (const main of mains) problems.push(problem("error", "multiple-main-elements", "A page should have one visible <main> landmark.", main.id, null, "Keep one Main block for the page's primary content."));
    for (const main of mains) {
      if (hasAncestorDefinition(file.blockState, main.id, new Set(["html.article", "html.aside", "html.footer", "html.header", "html.nav"]))) problems.push(problem("error", "invalid-main-ancestor", "The <main> element must not be nested inside article, aside, footer, header, or nav.", main.id, null, "Move Main to the document body or a neutral container such as Div."));
    }

    for (const form of blocks.filter((block) => block.definitionId === "html.form")) {
      if (hasAncestorDefinition(file.blockState, form.id, new Set(["html.form"]))) problems.push(problem("error", "nested-form", "HTML forms cannot be nested inside another form.", form.id, null, "Use one Form container and place the fields inside it."));
    }

    for (const custom of blocks.filter((block) => block.definitionId === "html.element")) {
      const tag = String(custom.inputs?.tag?.value ?? "").trim();
      if (tag && !/^[a-z][a-z0-9-]*$/i.test(tag)) problems.push(problem("error", "invalid-html-tag", `'${tag}' is not a valid HTML tag name.`, custom.id, "tag", "Use a tag name made of letters, digits, and hyphens, beginning with a letter."));
    }
    for (const attribute of blocks.filter((block) => block.definitionId === "html.value.attribute")) {
      const name = String(attribute.inputs?.name?.value ?? "").trim();
      if (name && !/^[A-Za-z_:][A-Za-z0-9_.:-]*$/.test(name)) problems.push(problem("error", "invalid-html-attribute", `'${name}' is not a valid HTML attribute name.`, attribute.id, "name", "Use a real attribute name such as aria-label, data-id, title, or role."));
    }

    for (const label of blocks.filter((block) => block.definitionId === "html.label")) {
      const forId = String(label.inputs?.forId?.value ?? "").trim();
      if (!forId) continue;
      const target = blocks.find((block) => String(block.inputs?.id?.value ?? "").trim() === forId);
      if (!target) problems.push(problem("warning", "missing-label-target", `Label target '#${forId}' does not match an element ID in this HTML file.`, label.id, "forId", "Set For input ID to the ID of a labelable form control."));
      else if (!["html.input", "html.button"].includes(target.definitionId)) problems.push(problem("warning", "non-control-label-target", `Label target '#${forId}' points to ${registry.getBlock(target.definitionId)?.displayName ?? "an element"}, not a known labelable form control.`, label.id, "forId", "Point the label to the ID of an Input or Button block."));
    }

    for (const image of blocks.filter((block) => block.definitionId === "html.image")) {
      const alt = String(image.inputs?.alt?.value ?? "");
      if (!alt) problems.push(problem("info", "empty-image-alt", `This image generates alt="", so assistive technology will treat it as decorative.`, image.id, "alt", "Keep alt empty only when the image adds no information; otherwise write a concise alternative description."));
    }

    for (const comment of blocks.filter((block) => block.definitionId === "html.comment")) {
      const text = String(comment.inputs?.text?.value ?? "");
      if (text.includes("--")) problems.push(problem("error", "invalid-html-comment", "HTML comment text cannot contain two consecutive hyphens (--).", comment.id, "text", "Rewrite the comment text without --. Generated output spaces it out so the page stays valid."));
    }
  }

  if (file.language === "css") {
    for (const block of blocks) {
      if (block.definitionId === "css.property") {
        const name = String(block.inputs?.name?.value ?? "").trim();
        if (name && !isValidCssPropertyName(name)) problems.push(problem("error", "invalid-css-property", `'${name}' is not a valid CSS property name.`, block.id, "name", "Use a standard property such as color or a custom property beginning with --."));
      }
      if (block.definitionId === "css.rule") {
        const selector = String(block.inputs?.selector?.value ?? "").trim();
        if (/[{};]/.test(selector)) problems.push(problem("error", "invalid-css-selector", "A Style Rule selector cannot contain braces or a declaration semicolon.", block.id, "selector", "Enter only the selector, such as .card, #app, button:hover, or main > p."));
      }
      if (block.definitionId === "css.media") {
        const condition = String(block.inputs?.condition?.value ?? "").trim();
        if (/[{};]/.test(condition)) problems.push(problem("error", "invalid-media-condition", "A media-query condition cannot contain rule braces or declaration semicolons.", block.id, "condition", "Enter only the condition, such as max-width: 760px."));
      }
      if (block.definitionId === "css.value.selector") {
        const selector = String(block.inputs?.value?.value ?? "").trim();
        if (/[{};]/.test(selector)) problems.push(problem("error", "invalid-css-selector", "A Selector Value cannot contain braces or a declaration semicolon.", block.id, "value", "Enter only a selector such as .card, #app, button:hover, or main > p."));
      }
      if (block.definitionId === "css.value.raw") {
        const value = String(block.inputs?.value?.value ?? "");
        if (/[{};]/.test(value)) problems.push(problem("error", "invalid-css-value", "A CSS Value block must contain one value, not extra declarations or rule braces.", block.id, "value", "Use a value such as 1rem, auto, rgb(...), or minmax(...)."));
      }
      if (block.definitionId === "css.comment") {
        const text = String(block.inputs?.text?.value ?? "");
        if (text.includes("*/")) problems.push(problem("error", "invalid-css-comment", "CSS comment text cannot contain the closing delimiter */.", block.id, "text", "Rewrite the comment without */. Generated output spaces it out so the stylesheet stays valid."));
      }
    }
  }
}

function isLegacyVarDeclaration(block) {
  return block?.definitionId === "js.variable" && block?.sourceMetadata?.javascript?.declarationKind === "var";
}

function validateDuplicateSymbols(file, symbols, problems, traversal) {
  if (file.language === "html") {
    for (const [id, entries] of symbols.htmlIds.entries()) {
      if (entries.length > 1) for (const entry of entries) problems.push(problem("error", "duplicate-html-id", `HTML ID '${id}' is used by ${entries.length} blocks. IDs must be unique.`, entry.blockId, "id", "Give each HTML element a unique ID."));
    }
  }

  if (file.language !== "javascript") return;
  const nodes = file.blockState?.nodes ?? {};
  // Imported `var` redeclares legally and disabled blocks generate nothing.
  const lexical = Object.values(nodes).filter((block) =>
    ["js.variable", "js.constant"].includes(block.definitionId) && !block.disabled && !isLegacyVarDeclaration(block)
  );
  const groups = new Map();
  for (const block of lexical) {
    const name = String(block.inputs?.name?.value ?? "").trim();
    if (!name) continue;
    const key = `${declarationScopeKey(file, block.id, traversal)}\u0000${name}`;
    const list = groups.get(key) ?? [];
    list.push(block);
    groups.set(key, list);
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const name = String(list[0].inputs?.name?.value ?? "").trim();
    for (const block of list) problems.push(problem("error", "duplicate-lexical-declaration", `JavaScript '${name}' is declared more than once with let/const in the same scope.`, block.id, "name", "Rename one declaration, remove it, or place it in a genuinely nested block scope."));
  }

  const functionByScopeAndName = new Map();
  for (const block of Object.values(nodes).filter((item) => item.definitionId === "js.function" && !item.disabled)) {
    const name = String(block.inputs?.name?.value ?? "").trim();
    if (name) functionByScopeAndName.set(`${declarationScopeKey(file, block.id, traversal)}\u0000${name}`, block);
  }
  for (const block of lexical) {
    const name = String(block.inputs?.name?.value ?? "").trim();
    const fn = functionByScopeAndName.get(`${declarationScopeKey(file, block.id, traversal)}\u0000${name}`);
    if (!fn) continue;
    problems.push(problem("error", "conflicting-declaration", `JavaScript cannot declare function '${name}' and let/const '${name}' in the same scope.`, block.id, "name", "Give the function and variable different names."));
    problems.push(problem("error", "conflicting-declaration", `JavaScript function '${name}' conflicts with a let/const declaration in the same scope.`, fn.id, "name", "Give the function and variable different names."));
  }

  const slotBindings = [];
  for (const block of Object.values(nodes)) {
    if (block.disabled) continue;
    const parentScope = declarationScopeKey(file, block.id, traversal);
    const slotKey = (slot) => parentScope ? `${parentScope} > ${block.id}:${slot}` : `${block.id}:${slot}`;
    if (block.definitionId === "js.function") for (const name of String(block.inputs?.parameters?.value ?? "").split(",").map((item) => item.trim()).filter(Boolean)) slotBindings.push({ scope: slotKey("body"), name, owner: block });
    if (block.definitionId === "js.event") slotBindings.push({ scope: slotKey("body"), name: String(block.inputs?.eventName?.value ?? "").trim(), owner: block });
    if (block.definitionId === "js.fetch") {
      slotBindings.push({ scope: slotKey("success"), name: String(block.inputs?.result?.value ?? "").trim(), owner: block });
      slotBindings.push({ scope: slotKey("failure"), name: "error", owner: block });
    }
    if (block.definitionId === "js.try-catch") slotBindings.push({ scope: slotKey("catch"), name: String(block.inputs?.errorName?.value ?? "").trim(), owner: block });
  }
  for (const binding of slotBindings.filter((item) => item.name)) {
    for (const block of lexical) {
      const name = String(block.inputs?.name?.value ?? "").trim();
      if (name !== binding.name || declarationScopeKey(file, block.id, traversal) !== binding.scope) continue;
      problems.push(problem("error", "binding-redeclared-in-callback", `JavaScript '${name}' is already a parameter/binding for this function or callback and cannot be redeclared with let/const in the same body.`, block.id, "name", "Rename the local variable or use the existing callback/parameter name."));
    }
  }
}

function validateCrossFileReferences(file, blockState, projectSymbols, problems) {
  if (!projectSymbols) return;
  if (file.language === "css") {
    for (const block of Object.values(blockState.nodes)) {
      if (block.definitionId !== "css.rule") continue;
      const selector = cssSelectorFromInput(blockState, block, "selector");
      if (/^#[A-Za-z][\w-]*$/.test(selector) && !projectSymbols.htmlIds.has(selector.slice(1))) {
        problems.push(problem("warning", "missing-html-id", `CSS selector '${selector}' does not match a known HTML ID in this project.`, block.id, "selector", "Add the ID to an HTML block or update this selector."));
      } else if (/^\.[A-Za-z][\w-]*$/.test(selector) && !projectSymbols.htmlClasses.has(selector.slice(1))) {
        problems.push(problem("warning", "missing-html-class", `CSS selector '${selector}' does not match a known HTML class in this project.`, block.id, "selector", "Add the class to an HTML block or update this selector."));
      }
    }
  }
  if (file.language === "javascript") {
    for (const block of Object.values(blockState.nodes)) {
      if (block.definitionId !== "js.value.dom-select") continue;
      const selector = String(block.inputs?.selector?.value ?? "").trim();
      if (isSimpleProjectSelector(selector) && !selectorExists(selector, projectSymbols)) {
        problems.push(problem("warning", "missing-dom-target", `Selector '${selector}' does not match a known HTML ID or class in this project.`, block.id, "selector", "Add the matching HTML ID/class or update the selector."));
      }
    }
  }
}

function validateProjectRelationships(file, project, problems, siteGraphSnapshot = null) {
  if (!project || project.kind !== "web") return;
  const graph = siteGraphSnapshot ?? buildSiteGraph(project);
  if (file.language === "html") {
    for (const edge of graph.missing.filter((item) => item.sourceFileId === file.id)) {
      problems.push(problem("error", "missing-project-file", `The ${edge.relation} reference '${edge.reference}' does not resolve to a ${edge.language} file in this project.`, edge.blockId, edge.relation === "script" ? "src" : "href", "Connect the correct file in the Website canvas, fix the relative path, or use a full external URL."));
    }
    for (const edge of graph.edges.filter((item) => item.sourceFileId === file.id && item.status === "linked" && item.relation === "script")) {
      const linkBlock = file.blockState?.nodes?.[edge.blockId];
      const defer = String(linkBlock?.inputs?.defer?.value ?? "true") === "true";
      if (defer) continue;
      const target = project.files.find((item) => item.id === edge.targetFileId);
      if (!target) continue;
      const reachable = listReachable(target.blockState);
      const usesDom = [...reachable].some((id) => {
        const definitionId = target.blockState.nodes?.[id]?.definitionId ?? "";
        return definitionId === "js.event" || definitionId === "js.value.dom-select" || definitionId.startsWith("js.dom.");
      });
      if (usesDom) problems.push(problem("warning", "head-script-without-defer", `The linked script '${target.path}' uses DOM blocks but this head script link has defer disabled. It can run before body elements exist.`, edge.blockId, "defer", "Enable Defer, or intentionally structure the JavaScript so it does not access body elements until after parsing."));
    }
    return;
  }
  if (!["css", "javascript"].includes(file.language)) return;
  const hasProgramBlocks = Object.values(file.blockState?.nodes ?? {}).some((block) => !block.disabled);
  if (!hasProgramBlocks) return;
  const linked = graph.edges.some((edge) => edge.status === "linked" && edge.targetFileId === file.id);
  if (!linked) {
    problems.push(problem("warning", "unlinked-project-file", `${file.path} contains code but no HTML page currently references it, so it will not affect the website preview or exported page.`, null, null, "Connect this file to an HTML page in the Website canvas."));
  }
}

function domSelectorFromInput(blockState, block, key) {
  const input = block.inputs?.[key];
  if (input?.blockId) {
    const source = blockState.nodes?.[input.blockId];
    if (source?.definitionId === "js.value.dom-select") return String(source.inputs?.selector?.value ?? "").trim();
    return "";
  }
  return extractQuerySelector(String(input?.value ?? "").trim());
}

function cssSelectorFromInput(blockState, block, key) {
  const input = block.inputs?.[key];
  if (input?.blockId) {
    const source = blockState.nodes?.[input.blockId];
    if (source?.definitionId === "css.value.selector") return String(source.inputs?.value?.value ?? "").trim();
    return "";
  }
  return String(input?.value ?? "").trim();
}

function isSimpleProjectSelector(selector) {
  return /^#[A-Za-z][\w-]*$/.test(selector) || /^\.[A-Za-z][\w-]*$/.test(selector);
}

function detectCycles(blockState, problems) {
  const visiting = new Set();
  const visited = new Set();
  const reported = new Set();

  const visit = (id) => {
    if (!id || visited.has(id)) return;
    if (visiting.has(id)) {
      if (!reported.has(id)) problems.push(problem("error", "cycle", "A cyclic block connection was detected.", id, null, "Disconnect one of the highlighted connections."));
      reported.add(id);
      return;
    }
    const block = blockState.nodes[id];
    if (!block) return;
    visiting.add(id);
    for (const input of Object.values(block.inputs ?? {})) visit(input.blockId);
    for (const roots of Object.values(block.children ?? {})) for (const childId of roots ?? []) visit(childId);
    visit(block.nextId);
    visiting.delete(id);
    visited.add(id);
  };

  // Traverse every node, not only roots, so malformed orphan subgraphs are checked too.
  Object.keys(blockState.nodes).forEach(visit);
}

function hasAncestorBeforeBoundary(blockState, blockId, targets, boundaries) {
  const visited = new Set();
  let current = blockId;
  while (current && !visited.has(current)) {
    visited.add(current);
    const parent = parentOf(blockState, current);
    if (!parent) return false;
    const definitionId = blockState.nodes[parent]?.definitionId;
    if (targets.has(definitionId)) return true;
    if (boundaries.has(definitionId)) return false;
    current = parent;
  }
  return false;
}

function hasAncestorDefinition(blockState, blockId, definitions) {
  const visited = new Set();
  let current = blockId;
  while (current && !visited.has(current)) {
    visited.add(current);
    const parent = parentOf(blockState, current);
    if (!parent) return false;
    if (definitions.has(blockState.nodes[parent]?.definitionId)) return true;
    current = parent;
  }
  return false;
}

function parentOf(blockState, blockId) {
  for (const node of Object.values(blockState.nodes)) {
    if (node.nextId === blockId) return node.id;
    for (const roots of Object.values(node.children ?? {})) if ((roots ?? []).includes(blockId)) return node.id;
    for (const input of Object.values(node.inputs ?? {})) if (input?.blockId === blockId) return node.id;
  }
  return null;
}

function isSimpleIdentifier(value, language) {
  return isValidIdentifier(value, language);
}

function variableNameKey(block) {
  if (block.definitionId === "js.for") return "counter";
  if (["python.for-range", "python.for-each"].includes(block.definitionId)) return "variable";
  return "name";
}

function connectedNumberLiteral(blockState, block, key) {
  const input = block.inputs?.[key];
  if (!input) return "";
  if (!input.blockId) return String(input.value ?? "").trim();
  const source = blockState.nodes?.[input.blockId];
  if (!["python.value.number", "js.value.number"].includes(source?.definitionId)) return "";
  return String(source.inputs?.value?.value ?? "").trim();
}

function extractQuerySelector(value) {
  const match = String(value).match(/^document\.querySelector\((['"])(#[A-Za-z][\w-]*|\.[A-Za-z][\w-]*)\1\)$/);
  return match?.[2] ?? "";
}

function selectorExists(selector, symbols) {
  if (selector.startsWith("#")) return symbols.htmlIds.has(selector.slice(1));
  if (selector.startsWith(".")) return symbols.htmlClasses.has(selector.slice(1));
  return true;
}

function isKnownGlobal(name, language) {
  if (language === "javascript") return new Set(["window","document","console","Math","JSON","Date","Array","Object","String","Number","Boolean","Promise","fetch","event","globalThis","location","navigator","localStorage","sessionStorage","undefined","NaN","Infinity"]).has(name);
  if (language === "python") return new Set(["True","False","None","Exception","range","len","str","int","float","list","dict","set","tuple","__name__"]).has(name);
  return false;
}

function isKnownFunction(name, language) {
  if (language === "javascript") return new Set(["alert","prompt","confirm","fetch","setTimeout","setInterval","clearTimeout","clearInterval","parseInt","parseFloat","isNaN","Number","String","Boolean","Object","Array","Date"]).has(name);
  if (language === "python") return new Set(["print","input","len","range","str","int","float","bool","list","dict","set","tuple","sum","min","max","sorted","abs","round","enumerate","zip","map","filter","all","any","type","isinstance","reversed","open"]).has(name);
  return false;
}

function validateRawExpressionIdentifiers(block, definition, file, symbols, problems, traversal) {
  if (!["javascript", "python"].includes(file.language)) return;
  for (const inputDefinition of definition.inputs ?? []) {
    if (!inputDefinition.accepts?.length) continue;
    const inputModel = block.inputs?.[inputDefinition.key];
    if (!inputModel || inputModel.blockId) continue;
    const value = String(inputModel.value ?? "").trim();
    if (!value) continue;
    const shapeError = rawExpressionShapeError(value);
    if (shapeError) {
      problems.push(problem("error", "unbalanced-expression", `Expression '${truncateValue(value)}' ${shapeError}.`, block.id, inputDefinition.key, "Balance every opener with its closer so the expression parses."));
      continue;
    }
    if (!isValidIdentifier(value, file.language)) continue;
    const known = hasVisibleVariable(file, symbols, value, block.id, traversal) || hasVisibleFunction(file, symbols, value, block.id, traversal) || hasVisibleExternal(file, symbols, value, block.id, traversal) || isKnownGlobal(value, file.language) || isKnownFunction(value, file.language);
    if (!known) {
      const owner = findBindingOwner(file, value);
      if (owner) {
        problems.push(problem("warning", "binding-out-of-scope", `Expression '${value}' is the ${owner.label} of another block, so it is not visible here.`, block.id, inputDefinition.key, "Use this name inside that block's body, or store it in a variable first."));
        continue;
      }
      problems.push(problem("warning", "undefined-raw-reference", `Expression '${value}' looks like a variable or function name, but no visible declaration is known here.`, block.id, inputDefinition.key, "Create the name first, connect a Variable/Function block, or keep it only if external code provides it."));
      continue;
    }
    if (hasVisibleVariable(file, symbols, value, block.id, traversal) && declarationComesAfterReference(file, symbols, "variable", value, block.id, traversal)) {
      problems.push(problem("error", "raw-variable-used-before-declaration", `Expression '${value}' is used before its declaration or assignment executes in this scope.`, block.id, inputDefinition.key, "Move the declaration above this block or connect a value that already exists."));
    }
    if (file.language === "python" && hasVisibleExternal(file, symbols, value, block.id, traversal) && declarationComesAfterReference(file, symbols, "external", value, block.id, traversal)) {
      problems.push(problem("error", "raw-external-used-before-import", `Expression '${value}' uses an imported name before its import statement executes.`, block.id, inputDefinition.key, "Move the Import Module block above this use."));
    }
    if (hasVisibleFunction(file, symbols, value, block.id, traversal) && declarationComesAfterReference(file, symbols, "function", value, block.id, traversal)) {
      problems.push(problem("error", "raw-function-used-before-definition", `Expression '${value}' refers to a Python function before its def statement executes.`, block.id, inputDefinition.key, "Move the Function block above this use."));
    }
  }
}

function truncateValue(value, length = 40) {
  const text = String(value ?? "");
  return text.length > length ? `${text.slice(0, length)}…` : text;
}

function rawExpressionShapeError(value) {
  const pairs = { "(": ")", "[": "]", "{": "}" };
  const closers = new Set(Object.values(pairs));
  const stack = [];
  let quote = null;
  let escaped = false;
  for (const character of String(value)) {
    if (quote) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") quote = character;
    else if (pairs[character]) stack.push(character);
    else if (closers.has(character)) {
      const opener = stack.pop();
      if (!opener || pairs[opener] !== character) return "has mismatched brackets";
    }
  }
  if (quote) return "has an unclosed quote";
  if (stack.length) return "has unclosed brackets";
  return "";
}

function validateIdentifierInput(block, key, language, problems) {
  const value = String(block.inputs?.[key]?.value ?? "").trim();
  if (value && !isValidIdentifier(value, language)) problems.push(problem("error", "invalid-identifier", `'${value}' is not a valid ${language} identifier.`, block.id, key, "Use a valid identifier; the generator will not silently rename it."));
}

function isValidDottedIdentifier(value, language) {
  return String(value ?? "").split(".").every((part) => isValidIdentifier(part, language));
}

function isValidCallableReference(value, language) {
  return isValidDottedIdentifier(value, language);
}

function isSimpleNumericLiteral(value) {
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(String(value).trim());
}

function isValidCssPropertyName(value) {
  return /^(?:--[A-Za-z0-9_-]+|-?[A-Za-z][A-Za-z0-9-]*)$/.test(String(value).trim());
}

function describePlacementContext(context) {
  const labels = {
    "html.root": "the HTML file root",
    "html.head": "the document head",
    "html.body": "visible body content",
    "html.list-items": "a list's item area",
    "css.root": "the CSS file root",
    "css.rules": "a media query's rule area",
    "css.declarations": "a style rule's declarations"
  };
  return labels[context] ?? "this location";
}

function placementSuggestion(definition) {
  const contexts = definition?.placementContexts ?? [];
  const labels = contexts.map(describePlacementContext);
  return labels.length ? `Move this block to ${labels.join(" or ")}.` : "Move this block to a valid structural location.";
}

function shortType(type) {
  if (!type) return "value";
  return String(type).split(".").at(-1);
}

function dedupeProblems(problems) {
  const seen = new Set();
  return problems.filter((item) => {
    const key = `${item.severity}:${item.code}:${item.blockId ?? ""}:${item.inputKey ?? ""}:${item.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function problem(severity, code, message, blockId = null, inputKey = null, suggestion = "Review this block's configuration.") {
  return {
    id: `${code}:${blockId ?? "project"}:${inputKey ?? ""}`,
    severity,
    code,
    message,
    blockId,
    inputKey,
    suggestion
  };
}
