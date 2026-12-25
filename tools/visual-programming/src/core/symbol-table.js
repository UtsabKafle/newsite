/**
 * Lightweight semantic index used by validation and editor suggestions.
 * It intentionally models only names the block system can identify safely;
 * arbitrary raw expressions remain valid and are treated as dynamic code.
 */
export function buildProjectSymbols(project, registry) {
  const result = {
    files: new Map(),
    variables: new Map(),
    functions: new Map(),
    htmlIds: new Map(),
    htmlClasses: new Map()
  };

  for (const file of project?.files ?? []) {
    const symbols = buildFileSymbols(file, registry);
    result.files.set(file.id, symbols);
    mergeSymbolMap(result.variables, symbols.variables);
    mergeSymbolMap(result.functions, symbols.functions);
    mergeSymbolMap(result.htmlIds, symbols.htmlIds);
    mergeSymbolMap(result.htmlClasses, symbols.htmlClasses);
  }
  return result;
}

export function buildFileSymbols(file, registry) {
  const symbols = {
    variables: new Map(),
    functions: new Map(),
    parameters: new Map(),
    externals: new Map(),
    htmlIds: new Map(),
    htmlClasses: new Map(),
    declarationsByBlock: new Map()
  };
  for (const block of Object.values(file?.blockState?.nodes ?? {})) {
    // Disabled blocks generate nothing, so they declare, bind, and match nothing.
    if (block.disabled) continue;
    const definition = registry.getBlock(block.definitionId);
    if (!definition) continue;
    const declaration = declarationForBlock(block);
    if (declaration) {
      const map = declaration.kind === "function" ? symbols.functions : symbols.variables;
      addSymbol(map, declaration.name, block.id, file.id, declaration.kind);
      symbols.declarationsByBlock.set(block.id, declaration);
      for (const parameter of declaration.parameters ?? []) addSymbol(symbols.parameters, parameter, block.id, file.id, "parameter");
    }
    collectExternalSymbols(symbols, block, file.id);

    if (file.language === "html") collectHtmlSymbols(symbols, block, file.id);
  }
  return symbols;
}

export function createSymbolTraversalIndex(file) {
  const blockState = file?.blockState ?? file;
  const placements = new Map();
  for (const node of Object.values(blockState?.nodes ?? {})) {
    if (node?.nextId && !placements.has(node.nextId)) placements.set(node.nextId, { parentId: node.id, mode: "after", key: null });
    for (const [key, roots] of Object.entries(node?.children ?? {})) {
      for (const childId of roots ?? []) if (childId && !placements.has(childId)) placements.set(childId, { parentId: node.id, mode: "slot", key });
    }
    for (const [key, input] of Object.entries(node?.inputs ?? {})) {
      if (input?.blockId && !placements.has(input.blockId)) placements.set(input.blockId, { parentId: node.id, mode: "input", key });
    }
  }
  return {
    blockState,
    placements,
    scopePaths: new Map(),
    statementOwners: new Map(),
    scopedNames: new Map(),
    executionOrder: null
  };
}

export function declarationForBlock(block) {
  const value = (key) => String(block?.inputs?.[key]?.value ?? "").trim();
  switch (block?.definitionId) {
    case "js.variable":
    case "python.variable":
      return { kind: "variable", name: value("name") };
    case "js.constant":
      return { kind: "constant", name: value("name") };
    case "js.function":
    case "python.function":
      return { kind: "function", name: value("name"), parameters: splitNames(value("parameters")) };
    case "python.for-range":
    case "python.for-each":
      return { kind: "variable", name: value("variable") };
    default:
      return null;
  }
}

export function variableReferenceForBlock(block) {
  if (["js.value.variable", "python.value.variable", "js.assign"].includes(block?.definitionId)) {
    return String(block.inputs?.name?.value ?? "").trim();
  }
  return "";
}

export function functionReferenceForBlock(block) {
  if (["js.value.call", "python.value.call", "js.call", "python.call"].includes(block?.definitionId)) {
    return String(block.inputs?.name?.value ?? "").trim();
  }
  return "";
}


export function hasVisibleVariable(file, symbols, name, referenceBlockId, traversal = null) {
  if (!file?.blockState || !name || !referenceBlockId) return false;
  if (scopedVariableNamesAt(file, referenceBlockId, traversal).has(name)) return true;
  return hasVisibleDeclaration(file, symbols?.variables?.get(name) ?? [], referenceBlockId, traversal);
}

export function visibleVariableIsConstant(file, symbols, name, referenceBlockId, traversal = null) {
  const entries = visibleDeclarations(file, symbols?.variables?.get(name) ?? [], referenceBlockId, traversal);
  if (!entries.length) return false;
  const depths = entries.map((entry) => scopePath(file.blockState, entry.blockId, file.language, traversal).length);
  const maxDepth = Math.max(...depths);
  return entries.some((entry, index) => depths[index] === maxDepth && entry.kind === "constant");
}

export function hasVisibleFunction(file, symbols, name, referenceBlockId, traversal = null) {
  if (!file?.blockState || !name || !referenceBlockId) return false;
  return hasVisibleDeclaration(file, symbols?.functions?.get(name) ?? [], referenceBlockId, traversal);
}

export function hasVisibleExternal(file, symbols, name, referenceBlockId, traversal = null) {
  if (!file?.blockState || !name || !referenceBlockId) return false;
  return hasVisibleDeclaration(file, symbols?.externals?.get(name) ?? [], referenceBlockId, traversal);
}

export function declarationComesAfterReference(file, symbols, kind, name, referenceBlockId, traversal = null) {
  if (!file?.blockState || !name || !referenceBlockId) return false;
  if (kind === "function" && file.language === "javascript") return false; // Function declarations are hoisted.
  const map = kind === "function" ? symbols?.functions : kind === "external" ? symbols?.externals : symbols?.variables;
  const entries = map?.get(name) ?? [];
  if (!entries.length) return false;
  const referenceStatement = statementOwner(file.blockState, referenceBlockId, traversal);
  if (!referenceStatement) return false;
  const referenceScope = scopePath(file.blockState, referenceBlockId, file.language, traversal);
  const sameScope = entries.filter((entry) => samePath(scopePath(file.blockState, entry.blockId, file.language, traversal), referenceScope));
  if (!sameScope.length) return false;
  const order = executionOrder(file.blockState, traversal);
  const referenceOrder = order.get(referenceStatement);
  if (!Number.isInteger(referenceOrder)) return false;
  return sameScope.every((entry) => (order.get(statementOwner(file.blockState, entry.blockId, traversal)) ?? Number.POSITIVE_INFINITY) > referenceOrder);
}

export function declarationScopeKey(file, blockId, traversal = null) {
  return scopePath(file?.blockState, blockId, file?.language, traversal).join(" > ");
}

export function scopedVariableNamesAt(file, referenceBlockId, traversal = null) {
  const state = file?.blockState;
  if (!state?.nodes?.[referenceBlockId]) return new Set();
  if (!traversal) {
    const names = new Set();
    const visited = new Set();
    let currentId = referenceBlockId;
    while (currentId && !visited.has(currentId)) {
      visited.add(currentId);
      const placement = parentPlacement(state, currentId);
      if (!placement) break;
      const parent = state.nodes[placement.parentId];
      if (placement.mode === "slot" && parent) addScopedBindings(names, parent, placement.key);
      currentId = placement.parentId;
    }
    return names;
  }

  if (traversal.scopedNames.has(referenceBlockId)) return traversal.scopedNames.get(referenceBlockId);
  const trail = [];
  const seen = new Set();
  let currentId = referenceBlockId;
  while (currentId && !seen.has(currentId) && !traversal.scopedNames.has(currentId)) {
    seen.add(currentId);
    const placement = parentPlacement(state, currentId, traversal);
    trail.push({ id: currentId, placement });
    if (!placement) break;
    currentId = placement.parentId;
  }
  let names = traversal.scopedNames.get(currentId) ?? new Set();
  for (let index = trail.length - 1; index >= 0; index -= 1) {
    const { id, placement } = trail[index];
    let next = names;
    if (placement?.mode === "slot") {
      const parent = state.nodes[placement.parentId];
      if (parent) {
        next = new Set(names);
        addScopedBindings(next, parent, placement.key);
      }
    }
    traversal.scopedNames.set(id, next);
    names = next;
  }
  return traversal.scopedNames.get(referenceBlockId) ?? names;
}

function addScopedBindings(names, parent, slotKey) {
  for (const binding of scopedBindingNames(parent, slotKey)) names.add(binding.name);
}

function scopedBindingNames(parent, slotKey) {
  const names = [];
  const addInputName = (key) => {
    const name = String(parent.inputs?.[key]?.value ?? "").trim();
    if (name) names.push({ name, label: bindingLabel(parent.definitionId, key) });
  };
  if (["js.function", "python.function"].includes(parent.definitionId) && slotKey === "body") {
    for (const parameter of splitNames(parent.inputs?.parameters?.value)) {
      if (parameter) names.push({ name: parameter, label: "parameter" });
    }
  }
  if (parent.definitionId === "js.event" && slotKey === "body") addInputName("eventName");
  if (parent.definitionId === "js.for" && slotKey === "body") addInputName("counter");
  if (parent.definitionId === "js.fetch" && slotKey === "success") addInputName("result");
  if (parent.definitionId === "js.fetch" && slotKey === "failure" && true) names.push({ name: "error", label: "fetch error binding" });
  if (parent.definitionId === "js.try-catch" && slotKey === "catch") addInputName("errorName");
  if (parent.definitionId === "python.try-except" && slotKey === "except") addInputName("errorName");
  return names;
}

function bindingLabel(definitionId, key) {
  if (definitionId === "js.for") return "loop counter";
  if (definitionId === "js.event") return "event binding";
  if (definitionId === "js.fetch") return "fetch result binding";
  if (definitionId === "js.try-catch" || definitionId === "python.try-except") return "error binding";
  return "callback binding";
}

/**
 * Finds the loop/callback/parameter binding that owns `name`, if any block in
 * the file binds it. Used to tell "declared elsewhere but not visible here"
 * apart from "never declared", and to catch uses before the owning construct.
 */
export function findBindingOwner(file, name) {
  if (!file?.blockState || !name) return null;
  for (const block of Object.values(file.blockState.nodes ?? {})) {
    if (block.disabled) continue;
    for (const slotKey of Object.keys(block.children ?? {})) {
      for (const binding of scopedBindingNames(block, slotKey)) {
        if (binding.name === name) return { blockId: block.id, slotKey, label: binding.label };
      }
    }
  }
  return null;
}

function hasVisibleDeclaration(file, entries, referenceBlockId, traversal = null) {
  return visibleDeclarations(file, entries, referenceBlockId, traversal).length > 0;
}

function visibleDeclarations(file, entries, referenceBlockId, traversal = null) {
  const referencePath = scopePath(file.blockState, referenceBlockId, file.language, traversal);
  return entries.filter((entry) => {
    const declarationPath = scopePath(file.blockState, entry.blockId, file.language, traversal);
    return pathIsPrefix(declarationPath, referencePath);
  });
}

function scopePath(blockState, blockId, language, traversal = null) {
  if (!traversal) {
    const frames = [];
    const visited = new Set();
    let currentId = blockId;
    while (currentId && !visited.has(currentId)) {
      visited.add(currentId);
      const placement = parentPlacement(blockState, currentId);
      if (!placement) break;
      const frame = scopeFrame(blockState, placement, language);
      if (frame) frames.push(frame);
      currentId = placement.parentId;
    }
    return frames.reverse();
  }

  const cacheKey = (id) => `${language}\u0000${id}`;
  const directKey = cacheKey(blockId);
  if (traversal.scopePaths.has(directKey)) return traversal.scopePaths.get(directKey);
  const trail = [];
  const seen = new Set();
  let currentId = blockId;
  while (currentId && !seen.has(currentId) && !traversal.scopePaths.has(cacheKey(currentId))) {
    seen.add(currentId);
    const placement = parentPlacement(blockState, currentId, traversal);
    trail.push({ id: currentId, placement });
    if (!placement) break;
    currentId = placement.parentId;
  }
  let path = currentId && traversal.scopePaths.has(cacheKey(currentId)) ? traversal.scopePaths.get(cacheKey(currentId)) : [];
  for (let index = trail.length - 1; index >= 0; index -= 1) {
    const { id, placement } = trail[index];
    const frame = placement ? scopeFrame(blockState, placement, language) : null;
    if (frame) path = [...path, frame];
    traversal.scopePaths.set(cacheKey(id), path);
  }
  return traversal.scopePaths.get(directKey) ?? path;
}

function scopeFrame(blockState, placement, language) {
  if (placement?.mode !== "slot") return null;
  const parent = blockState.nodes?.[placement.parentId];
  if (!parent) return null;
  if (language === "javascript") return `${parent.id}:${placement.key}`;
  if (language === "python" && parent.definitionId === "python.function" && placement.key === "body") return `${parent.id}:body`;
  return null;
}

function parentPlacement(blockState, blockId, traversal = null) {
  if (traversal?.placements) return traversal.placements.get(blockId) ?? null;
  for (const node of Object.values(blockState?.nodes ?? {})) {
    if (node.nextId === blockId) return { parentId: node.id, mode: "after", key: null };
    for (const [key, roots] of Object.entries(node.children ?? {})) if ((roots ?? []).includes(blockId)) return { parentId: node.id, mode: "slot", key };
    for (const [key, input] of Object.entries(node.inputs ?? {})) if (input?.blockId === blockId) return { parentId: node.id, mode: "input", key };
  }
  return null;
}

function statementOwner(blockState, blockId, traversal = null) {
  if (traversal?.statementOwners?.has(blockId)) return traversal.statementOwners.get(blockId);
  const trail = [];
  const visited = new Set();
  let currentId = blockId;
  let owner = null;
  while (currentId && !visited.has(currentId)) {
    if (traversal?.statementOwners?.has(currentId)) { owner = traversal.statementOwners.get(currentId); break; }
    visited.add(currentId);
    trail.push(currentId);
    const placement = parentPlacement(blockState, currentId, traversal);
    if (!placement || placement.mode !== "input") { owner = currentId; break; }
    currentId = placement.parentId;
  }
  if (traversal?.statementOwners) for (const id of trail) traversal.statementOwners.set(id, owner);
  return owner;
}

function executionOrder(blockState, traversal = null) {
  if (traversal?.executionOrder) return traversal.executionOrder;
  const order = new Map();
  let index = 0;
  const visited = new Set();
  const walkFlow = (rootId) => {
    let currentId = rootId;
    while (currentId && !visited.has(currentId)) {
      visited.add(currentId);
      const node = blockState.nodes?.[currentId];
      if (!node) return;
      order.set(currentId, index++);
      for (const roots of Object.values(node.children ?? {})) for (const childId of roots ?? []) walkFlow(childId);
      currentId = node.nextId;
    }
  };
  for (const rootId of blockState.roots ?? []) walkFlow(rootId);
  if (traversal) traversal.executionOrder = order;
  return order;
}

function samePath(left, right) {
  return left.length === right.length && left.every((frame, index) => frame === right[index]);
}

function pathIsPrefix(prefix, value) {
  if (prefix.length > value.length) return false;
  return prefix.every((frame, index) => frame === value[index]);
}

function addInputName(target, block, key) {
  const value = String(block?.inputs?.[key]?.value ?? "").trim();
  if (value) target.add(value);
}

export function renameProjectSymbol(project, fileId, { kind, oldName, newName }) {
  const sourceFile = (project?.files ?? []).find((file) => file.id === fileId);
  if (!sourceFile || !["variable", "function"].includes(kind) || !oldName || oldName === newName) return 0;
  if (!isValidIdentifier(newName, sourceFile.language)) throw new Error(`“${newName}” is not a valid ${sourceFile.language} identifier.`);
  let changed = 0;
  const declarationIds = kind === "variable"
    ? new Set(["js.variable", "js.constant", "python.variable"])
    : new Set(["js.function", "python.function"]);
  const referenceIds = kind === "variable"
    ? new Set(["js.value.variable", "python.value.variable", "js.assign"])
    : new Set(["js.value.call", "python.value.call", "js.call", "python.call"]);

  for (const file of project.files ?? []) {
    if (file.language !== sourceFile.language) continue;
    for (const block of Object.values(file.blockState?.nodes ?? {})) {
      if (!declarationIds.has(block.definitionId) && !referenceIds.has(block.definitionId)) continue;
      const input = block.inputs?.name;
      if (String(input?.value ?? "").trim() !== oldName) continue;
      input.value = newName;
      changed += 1;
    }
  }
  return changed;
}

export function symbolTargetForBlock(block) {
  if (!block) return null;
  const variableIds = new Set(["js.variable", "js.constant", "python.variable", "js.value.variable", "python.value.variable", "js.assign"]);
  const functionIds = new Set(["js.function", "python.function", "js.value.call", "python.value.call", "js.call", "python.call"]);
  const kind = variableIds.has(block.definitionId) ? "variable" : functionIds.has(block.definitionId) ? "function" : null;
  const name = String(block.inputs?.name?.value ?? "").trim();
  return kind && name ? { kind, name } : null;
}

export function isValidIdentifier(value, language) {
  const text = String(value ?? "").trim();
  if (!text) return false;
  if (language === "javascript") return /^[A-Za-z_$][\w$]*$/.test(text) && !JS_RESERVED.has(text);
  if (language === "python") return /^[A-Za-z_]\w*$/.test(text) && !PY_RESERVED.has(text);
  return true;
}

export function inputSuggestions(project, file, block, inputKey, registry) {
  if (!project || !file || !block) return [];
  const projectSymbols = buildProjectSymbols(project, registry);
  const fileSymbols = projectSymbols.files.get(file.id);
  const definitionId = block.definitionId;
  if ((definitionId === "js.value.variable" || definitionId === "js.assign" || definitionId === "python.value.variable") && inputKey === "name") {
    return uniqueSorted([
      ...[...fileSymbols.variables.keys()].filter((name) => hasVisibleVariable(file, fileSymbols, name, block.id)),
      ...[...fileSymbols.externals.keys()].filter((name) => hasVisibleExternal(file, fileSymbols, name, block.id)),
      ...scopedVariableNamesAt(file, block.id)
    ]);
  }
  if (["js.value.call", "python.value.call", "js.call", "python.call"].includes(definitionId) && inputKey === "name") {
    return uniqueSorted([
      ...[...fileSymbols.functions.keys()].filter((name) => hasVisibleFunction(file, fileSymbols, name, block.id)),
      ...[...fileSymbols.externals.keys()].filter((name) => hasVisibleExternal(file, fileSymbols, name, block.id))
    ]);
  }
  if (file.language === "javascript" && ["js.event", "js.dom.set-text", "js.dom.toggle-class", "js.dom.set-attribute"].includes(definitionId) && ["target"].includes(inputKey)) {
    return uniqueSorted([
      ...[...projectSymbols.htmlIds.keys()].map((id) => `document.querySelector("#${id}")`),
      ...[...projectSymbols.htmlClasses.keys()].map((name) => `document.querySelector(".${name}")`)
    ]);
  }
  if (file.language === "css" && definitionId === "css.rule" && inputKey === "selector") {
    return uniqueSorted([
      ...[...projectSymbols.htmlIds.keys()].map((id) => `#${id}`),
      ...[...projectSymbols.htmlClasses.keys()].map((name) => `.${name}`)
    ]);
  }
  return [];
}

function collectExternalSymbols(symbols, block, fileId) {
  if (block?.definitionId !== "python.import") return;
  const names = splitNames(block.inputs?.names?.value);
  const alias = String(block.inputs?.alias?.value ?? "").trim();
  if (names.length) {
    if (names.length === 1 && alias) addSymbol(symbols.externals, alias, block.id, fileId, "import");
    else for (const name of names) addSymbol(symbols.externals, name, block.id, fileId, "import");
    return;
  }

  const moduleName = String(block.inputs?.module?.value ?? "").trim();
  const visibleName = alias || moduleName.split(".")[0];
  if (visibleName) addSymbol(symbols.externals, visibleName, block.id, fileId, "import");
}

function collectHtmlSymbols(symbols, block, fileId) {
  const id = String(block.inputs?.id?.value ?? "").trim();
  if (id) addSymbol(symbols.htmlIds, id, block.id, fileId, "html-id");
  const className = String(block.inputs?.className?.value ?? "").trim();
  for (const name of className.split(/\s+/).filter(Boolean)) addSymbol(symbols.htmlClasses, name, block.id, fileId, "html-class");
}

function addSymbol(map, name, blockId, fileId, kind) {
  if (!name) return;
  const list = map.get(name) ?? [];
  list.push({ name, blockId, fileId, kind });
  map.set(name, list);
}

function mergeSymbolMap(target, source) {
  for (const [name, entries] of source.entries()) target.set(name, [...(target.get(name) ?? []), ...entries]);
}

function splitNames(value) {
  return String(value ?? "").split(",").map((item) => item.trim()).filter(Boolean);
}

function uniqueSorted(values) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

const JS_RESERVED = new Set(["await","break","case","catch","class","const","continue","debugger","default","delete","do","else","enum","export","extends","false","finally","for","function","if","implements","import","in","instanceof","interface","let","new","null","package","private","protected","public","return","static","super","switch","this","throw","true","try","typeof","var","void","while","with","yield"]);
const PY_RESERVED = new Set(["False","None","True","and","as","assert","async","await","break","class","continue","def","del","elif","else","except","finally","for","from","global","if","import","in","is","lambda","nonlocal","not","or","pass","raise","return","try","while","with","yield"]);
