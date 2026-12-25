import { buildSiteGraph, ensureSiteGraphWorkspace } from "./site-graph.js";
import { fileGraphId, projectBlockGraphId } from "./website-builder.js";

export const SITE_GRAPH_LAYOUT_VERSION = 3;

const NODE_DIMENSIONS = Object.freeze({
  file: { width: 320, height: 220 },
  "project-block": { width: 270, height: 154 }
});

const BASE_CENTER = Object.freeze({ x: 2100, y: 1900 });
const LEVEL_GAP = 390;
const NODE_GAP = 64;
const REPULSION_RADIUS = 560;
const GRID_SIZE = 420;
const MARGIN = 180;

export function siteGraphStructureFingerprint(project, graph = buildSiteGraph(project)) {
  const parts = [];
  for (const node of [...graph.nodes].sort(byId)) parts.push(`f:${node.graphId}:${node.language}`);
  for (const node of [...graph.blockNodes].sort(byId)) parts.push(`b:${node.id}:${node.definitionId}:${node.disabled ? 1 : 0}`);
  for (const edge of [...graph.edges].sort(byId)) parts.push(`fe:${edge.id}:${edge.sourceFileId}:${edge.targetFileId ?? edge.targetPath}:${edge.status}`);
  for (const edge of [...graph.blockEdges].sort(byId)) parts.push(`be:${edge.id}:${edge.sourceId}:${edge.targetId}:${edge.relation}`);
  return `sg${SITE_GRAPH_LAYOUT_VERSION}-${fnv1a(parts.join("\u001f"))}`;
}

export function siteGraphLayoutStatus(project, graph = null) {
  if (!project || project.kind !== "web") return null;
  const graphState = project.workspace?.siteGraph;
  if (!graphState || typeof graphState !== "object" || Array.isArray(graphState)) return "full";
  if (graphState.layoutVersion !== SITE_GRAPH_LAYOUT_VERSION) return "full";
  const fingerprint = siteGraphStructureFingerprint(project, graph ?? buildSiteGraph(project));
  return graphState.layoutFingerprint === fingerprint ? null : "incremental";
}

export function applySiteGraphPhysicsLayout(project, { mode = "full" } = {}) {
  if (!project || project.kind !== "web") return { changed: false, nodeCount: 0, roots: [] };
  const graphState = ensureSiteGraphWorkspace(project);
  const graph = buildSiteGraph(project);
  const model = createLayoutModel(project, graph);
  if (!model.nodes.length) {
    graphState.layoutVersion = SITE_GRAPH_LAYOUT_VERSION;
    graphState.layoutFingerprint = siteGraphStructureFingerprint(project, graph);
    return { changed: false, nodeCount: 0, roots: [] };
  }

  const forest = buildHierarchyForest(model, project.activeFileId);
  const targets = hierarchyTargets(model, forest);
  const incremental = mode === "incremental";
  const particles = model.nodes.map((node) => {
    const desired = targets.get(node.id) ?? BASE_CENTER;
    const current = currentCenter(node);
    const start = incremental && current
      ? { x: current.x, y: current.y }
      : { x: desired.x + deterministicJitter(node.id, 0), y: desired.y + deterministicJitter(node.id, 1) };
    return {
      ...node,
      x: start.x,
      y: start.y,
      vx: 0,
      vy: 0,
      targetX: desired.x,
      targetY: desired.y
    };
  });

  runPhysics(particles, model.edges, { incremental });
  resolveAllCollisions(particles);
  shiftIntoPositiveSpace(particles);
  writeLayout(project, graphState, particles);

  graphState.layoutVersion = SITE_GRAPH_LAYOUT_VERSION;
  graphState.layoutFingerprint = siteGraphStructureFingerprint(project);
  return {
    changed: true,
    nodeCount: particles.length,
    roots: forest.roots.map((node) => node.id),
    bounds: particleBounds(particles)
  };
}

function createLayoutModel(project, graph) {
  const nodes = [];
  const nodeMap = new Map();
  const addNode = (node) => {
    const dims = NODE_DIMENSIONS[node.nodeType] ?? NODE_DIMENSIONS["project-block"];
    const layoutNode = { ...node, width: dims.width, height: dims.height };
    nodes.push(layoutNode);
    nodeMap.set(layoutNode.id, layoutNode);
  };

  for (const file of graph.nodes) addNode({ ...file, id: file.graphId, storageId: file.fileId });
  for (const block of graph.blockNodes) addNode(block);

  const edges = [];
  const edgeKeys = new Set();
  const addEdge = (sourceId, targetId, kind, priority, length, strength = 1) => {
    if (!sourceId || !targetId || sourceId === targetId || !nodeMap.has(sourceId) || !nodeMap.has(targetId)) return;
    const key = `${sourceId}\u0000${targetId}\u0000${kind}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ sourceId, targetId, kind, priority, length, strength });
  };

  for (const edge of graph.edges) {
    if (edge.status !== "linked" || !edge.targetFileId) continue;
    addEdge(fileGraphId(edge.sourceFileId), fileGraphId(edge.targetFileId), "dependency", 3, 500, 0.82);
  }

  for (const file of project.files) {
    for (const rootBlockId of file.blockState?.roots ?? []) {
      addEdge(fileGraphId(file.id), projectBlockGraphId(file.id, rootBlockId), "file-root", 2, 410, 0.95);
    }
  }

  for (const edge of graph.blockEdges) {
    const priority = edge.relation === "contains" ? 1 : edge.relation === "flow" ? 2 : 3;
    const length = edge.relation === "contains" ? 340 : edge.relation === "flow" ? 365 : 330;
    const strength = edge.relation === "contains" ? 1.2 : edge.relation === "flow" ? 0.94 : 0.78;
    addEdge(edge.sourceId, edge.targetId, `block-${edge.relation}`, priority, length, strength);
  }

  return { nodes, nodeMap, edges };
}

function buildHierarchyForest(model, activeFileId) {
  const outgoing = new Map();
  const incoming = new Map();
  for (const edge of model.edges) {
    pushMap(outgoing, edge.sourceId, edge);
    pushMap(incoming, edge.targetId, edge);
  }
  for (const edges of outgoing.values()) edges.sort(edgeOrder);
  for (const edges of incoming.values()) edges.sort(edgeOrder);

  const parent = new Map();
  const depth = new Map();
  const rootFor = new Map();
  const roots = [];
  const assigned = new Set();
  const preferred = [
    ...model.nodes.filter((node) => node.nodeType === "file" && node.fileId === activeFileId && node.language === "html"),
    ...model.nodes.filter((node) => node.nodeType === "file" && node.language === "html" && node.fileId !== activeFileId),
    ...model.nodes.filter((node) => node.nodeType === "file" && node.language !== "html")
  ];

  const candidates = [...preferred, ...model.nodes].filter(uniqueById());
  for (const candidate of candidates) {
    if (assigned.has(candidate.id)) continue;
    if (hasAssignedUndirectedNeighbor(candidate.id, assigned, outgoing, incoming)) continue;
    roots.push(candidate);
    assignTree(candidate.id, candidate.id, assigned, parent, depth, rootFor, outgoing, incoming);
  }
  for (const candidate of model.nodes) {
    if (assigned.has(candidate.id)) continue;
    roots.push(candidate);
    assignTree(candidate.id, candidate.id, assigned, parent, depth, rootFor, outgoing, incoming);
  }

  const children = new Map();
  for (const [childId, parentId] of parent) pushMap(children, parentId, childId);
  for (const list of children.values()) list.sort((a, b) => hierarchyNodeOrder(model.nodeMap.get(a), model.nodeMap.get(b)));
  return { roots, parent, children, depth, rootFor };
}

function assignTree(rootId, rootKey, assigned, parent, depth, rootFor, outgoing, incoming) {
  assigned.add(rootId);
  depth.set(rootId, 0);
  rootFor.set(rootId, rootKey);
  const queue = [rootId];
  while (queue.length) {
    const current = queue.shift();
    const currentDepth = depth.get(current) ?? 0;
    const directed = outgoing.get(current) ?? [];
    const reverse = incoming.get(current) ?? [];
    const candidates = [
      ...directed.map((edge) => ({ id: edge.targetId, priority: edge.priority, reverse: false })),
      ...reverse.map((edge) => ({ id: edge.sourceId, priority: edge.priority + 5, reverse: true }))
    ].sort((a, b) => a.priority - b.priority || Number(a.reverse) - Number(b.reverse) || a.id.localeCompare(b.id));
    for (const candidate of candidates) {
      if (assigned.has(candidate.id)) continue;
      assigned.add(candidate.id);
      parent.set(candidate.id, current);
      depth.set(candidate.id, currentDepth + 1);
      rootFor.set(candidate.id, rootKey);
      queue.push(candidate.id);
    }
  }
}

function hasAssignedUndirectedNeighbor(id, assigned, outgoing, incoming) {
  return [...(outgoing.get(id) ?? []), ...(incoming.get(id) ?? [])].some((edge) => assigned.has(edge.sourceId) || assigned.has(edge.targetId));
}

function hierarchyTargets(model, forest) {
  const targets = new Map();
  const weights = new Map();
  const maxDepth = new Map();
  const measure = (id) => {
    const children = forest.children.get(id) ?? [];
    let weight = 1;
    let depth = 0;
    for (const child of children) {
      const childMeasure = measure(child);
      weight += childMeasure.weight;
      depth = Math.max(depth, childMeasure.depth + 1);
    }
    weights.set(id, weight);
    maxDepth.set(id, depth);
    return { weight, depth };
  };
  for (const root of forest.roots) measure(root.id);

  const centers = rootCenters(forest.roots, weights, maxDepth);
  forest.roots.forEach((root, index) => {
    const center = centers[index] ?? BASE_CENTER;
    targets.set(root.id, center);
    placeBranch(root.id, center, -Math.PI, Math.PI, 0, forest.children, weights, targets);
  });
  return targets;
}

function placeBranch(parentId, rootCenter, startAngle, endAngle, depth, children, weights, targets) {
  const items = children.get(parentId) ?? [];
  if (!items.length) return;
  const total = items.reduce((sum, id) => sum + Math.max(1, weights.get(id) ?? 1), 0);
  let cursor = startAngle;
  for (const childId of items) {
    const fraction = Math.max(1, weights.get(childId) ?? 1) / total;
    const span = (endAngle - startAngle) * fraction;
    const childStart = cursor;
    const childEnd = cursor + span;
    const angle = (childStart + childEnd) / 2;
    const nextDepth = depth + 1;
    const radial = nextDepth * LEVEL_GAP + Math.min(190, Math.log2(1 + (weights.get(childId) ?? 1)) * 26);
    targets.set(childId, {
      x: rootCenter.x + Math.cos(angle) * radial,
      y: rootCenter.y + Math.sin(angle) * radial
    });
    placeBranch(childId, rootCenter, childStart, childEnd, nextDepth, children, weights, targets);
    cursor = childEnd;
  }
}

function rootCenters(roots, weights, maxDepth) {
  if (roots.length <= 1) return [BASE_CENTER];
  const cols = Math.max(1, Math.ceil(Math.sqrt(roots.length)));
  const clusterRadius = Math.max(...roots.map((root) => Math.max(620, (maxDepth.get(root.id) ?? 0) * LEVEL_GAP + Math.sqrt(weights.get(root.id) ?? 1) * 54)));
  const spacingX = Math.max(1500, clusterRadius * 1.45);
  const spacingY = Math.max(1320, clusterRadius * 1.28);
  return roots.map((root, index) => ({
    x: BASE_CENTER.x + (index % cols - (cols - 1) / 2) * spacingX,
    y: BASE_CENTER.y + (Math.floor(index / cols) - (Math.ceil(roots.length / cols) - 1) / 2) * spacingY
  }));
}

function runPhysics(particles, edges, { incremental }) {
  const particleMap = new Map(particles.map((particle) => [particle.id, particle]));
  const count = particles.length;
  const iterations = count <= 160 ? 150 : count <= 700 ? 100 : count <= 2500 ? 66 : count <= 7000 ? 38 : 22;
  const targetStrength = incremental ? 0.006 : 0.012;
  const springStrength = incremental ? 0.011 : 0.015;
  const damping = incremental ? 0.78 : 0.75;

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const cooling = 1 - iteration / iterations;
    for (const particle of particles) {
      particle.vx += (particle.targetX - particle.x) * targetStrength * (0.55 + cooling * 0.45);
      particle.vy += (particle.targetY - particle.y) * targetStrength * (0.55 + cooling * 0.45);
    }

    for (const edge of edges) {
      const source = particleMap.get(edge.sourceId);
      const target = particleMap.get(edge.targetId);
      if (!source || !target) continue;
      let dx = target.x - source.x;
      let dy = target.y - source.y;
      let distance = Math.hypot(dx, dy);
      if (distance < 0.001) {
        dx = deterministicJitter(`${source.id}:${target.id}`, 0) || 1;
        dy = deterministicJitter(`${source.id}:${target.id}`, 1) || 1;
        distance = Math.hypot(dx, dy);
      }
      const stretch = distance - edge.length;
      const force = clamp(stretch * springStrength * edge.strength, -18, 18);
      const fx = dx / distance * force;
      const fy = dy / distance * force;
      source.vx += fx;
      source.vy += fy;
      target.vx -= fx;
      target.vy -= fy;
    }

    applySpatialRepulsion(particles, cooling);

    const maxStep = 26 * (0.55 + cooling * 0.45);
    for (const particle of particles) {
      particle.vx = clamp(particle.vx * damping, -maxStep, maxStep);
      particle.vy = clamp(particle.vy * damping, -maxStep, maxStep);
      particle.x += particle.vx;
      particle.y += particle.vy;
    }
  }
}

function applySpatialRepulsion(particles, cooling) {
  const grid = spatialGrid(particles);
  const checked = new Set();
  for (const particle of particles) {
    const gx = Math.floor(particle.x / GRID_SIZE);
    const gy = Math.floor(particle.y / GRID_SIZE);
    for (let ox = -2; ox <= 2; ox += 1) {
      for (let oy = -2; oy <= 2; oy += 1) {
        const bucket = grid.get(`${gx + ox}:${gy + oy}`) ?? [];
        for (const other of bucket) {
          if (particle === other) continue;
          const pairKey = particle.id < other.id ? `${particle.id}\u0000${other.id}` : `${other.id}\u0000${particle.id}`;
          if (checked.has(pairKey)) continue;
          checked.add(pairKey);
          repelPair(particle, other, cooling);
        }
      }
    }
  }
}

function repelPair(a, b, cooling) {
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
    dx = deterministicJitter(`${a.id}:${b.id}`, 0) || 1;
    dy = deterministicJitter(`${a.id}:${b.id}`, 1) || 1;
  }
  const overlapX = (a.width + b.width) / 2 + NODE_GAP - Math.abs(dx);
  const overlapY = (a.height + b.height) / 2 + NODE_GAP - Math.abs(dy);
  if (overlapX > 0 && overlapY > 0) {
    const strength = 0.18 + cooling * 0.16;
    if (overlapX < overlapY) {
      const push = Math.min(28, overlapX * strength) * (dx >= 0 ? 1 : -1);
      a.vx -= push;
      b.vx += push;
    } else {
      const push = Math.min(28, overlapY * strength) * (dy >= 0 ? 1 : -1);
      a.vy -= push;
      b.vy += push;
    }
    return;
  }
  const distance = Math.hypot(dx, dy);
  if (distance >= REPULSION_RADIUS || distance < 0.001) return;
  const force = Math.min(5.5, (1 - distance / REPULSION_RADIUS) * 3.2 * (0.55 + cooling * 0.45));
  const fx = dx / distance * force;
  const fy = dy / distance * force;
  a.vx -= fx;
  a.vy -= fy;
  b.vx += fx;
  b.vy += fy;
}

function resolveAllCollisions(particles) {
  for (let pass = 0; pass < 18; pass += 1) {
    let moved = false;
    const grid = spatialGrid(particles);
    const checked = new Set();
    for (const a of particles) {
      const gx = Math.floor(a.x / GRID_SIZE);
      const gy = Math.floor(a.y / GRID_SIZE);
      for (let ox = -1; ox <= 1; ox += 1) {
        for (let oy = -1; oy <= 1; oy += 1) {
          for (const b of grid.get(`${gx + ox}:${gy + oy}`) ?? []) {
            if (a === b) continue;
            const pairKey = a.id < b.id ? `${a.id}\u0000${b.id}` : `${b.id}\u0000${a.id}`;
            if (checked.has(pairKey)) continue;
            checked.add(pairKey);
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
              dx = deterministicJitter(pairKey, 0) || 1;
              dy = deterministicJitter(pairKey, 1) || 1;
            }
            const overlapX = (a.width + b.width) / 2 + NODE_GAP - Math.abs(dx);
            const overlapY = (a.height + b.height) / 2 + NODE_GAP - Math.abs(dy);
            if (overlapX <= 0 || overlapY <= 0) continue;
            moved = true;
            if (overlapX < overlapY) {
              const shift = overlapX / 2 + 1;
              const sign = dx >= 0 ? 1 : -1;
              a.x -= shift * sign;
              b.x += shift * sign;
            } else {
              const shift = overlapY / 2 + 1;
              const sign = dy >= 0 ? 1 : -1;
              a.y -= shift * sign;
              b.y += shift * sign;
            }
          }
        }
      }
    }
    if (!moved) break;
  }
}

function spatialGrid(particles) {
  const grid = new Map();
  for (const particle of particles) pushMap(grid, `${Math.floor(particle.x / GRID_SIZE)}:${Math.floor(particle.y / GRID_SIZE)}`, particle);
  return grid;
}

function shiftIntoPositiveSpace(particles) {
  const bounds = particleBounds(particles);
  const shiftX = bounds.minX < MARGIN ? MARGIN - bounds.minX : 0;
  const shiftY = bounds.minY < MARGIN ? MARGIN - bounds.minY : 0;
  if (!shiftX && !shiftY) return;
  for (const particle of particles) {
    particle.x += shiftX;
    particle.y += shiftY;
    particle.targetX += shiftX;
    particle.targetY += shiftY;
  }
}

function writeLayout(project, graphState, particles) {
  for (const particle of particles) {
    const left = Math.round((particle.x - particle.width / 2) * 10) / 10;
    const top = Math.round((particle.y - particle.height / 2) * 10) / 10;
    if (particle.nodeType === "file") graphState.positions[particle.fileId] = { x: left, y: top };
    else if (particle.nodeType === "project-block") graphState.blockPositions[particle.blockId] = { x: left, y: top };
  }
}

function currentCenter(node) {
  if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return null;
  return { x: node.x + node.width / 2, y: node.y + node.height / 2 };
}

function particleBounds(particles) {
  if (!particles.length) return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  const minX = Math.min(...particles.map((particle) => particle.x - particle.width / 2));
  const minY = Math.min(...particles.map((particle) => particle.y - particle.height / 2));
  const maxX = Math.max(...particles.map((particle) => particle.x + particle.width / 2));
  const maxY = Math.max(...particles.map((particle) => particle.y + particle.height / 2));
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

function hierarchyNodeOrder(a, b) {
  return nodeRank(a) - nodeRank(b) || String(a?.id).localeCompare(String(b?.id));
}

function nodeRank(node) {
  if (node?.nodeType === "file" && node.language === "html") return 1;
  if (node?.nodeType === "file") return 2;
  return 3;
}

function edgeOrder(a, b) {
  return a.priority - b.priority || a.kind.localeCompare(b.kind) || a.targetId.localeCompare(b.targetId);
}

function byId(a, b) {
  return String(a.id ?? a.graphId).localeCompare(String(b.id ?? b.graphId));
}

function pushMap(map, key, value) {
  const bucket = map.get(key) ?? [];
  bucket.push(value);
  map.set(key, bucket);
}

function uniqueById() {
  const seen = new Set();
  return (item) => {
    if (!item || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  };
}

function deterministicJitter(value, axis) {
  const hash = parseInt(fnv1a(`${value}:${axis}`), 16) >>> 0;
  return ((hash % 2001) / 2000 - 0.5) * 26;
}

function fnv1a(value) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
