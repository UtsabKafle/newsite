import { buildSiteGraph } from "../core/site-graph.js";
import { fileGraphId } from "../core/website-builder.js";
import { clamp, cssEscape, debounce, escapeAttribute, escapeHtml } from "./dom.js";
import { highlightInlineSource } from "./highlight.js";
import { icon } from "./icons.js";

const FILE_W = 320;
const FILE_H = 220;
const BLOCK_W = 270;
const BLOCK_H = 154;
const BASE_SURFACE_W = 4200;
const BASE_SURFACE_H = 3800;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;

export class SiteGraphView {
  constructor(element, { onAction, registry } = {}) {
    this.element = element;
    this.onAction = onAction;
    this.registry = registry;
    this.project = null;
    this.graph = null;
    this.drag = null;
    this.pendingSourceId = null;
    this.siteQuery = "";
    this.zoom = 1;
    this.filter = "all";
    this.view = { zoom: 1, panX: 0, panY: 0 };
    this.positions = new Map();
    this.surfaceSize = { width: BASE_SURFACE_W, height: BASE_SURFACE_H };
    this.persistView = debounce(() => this.onAction?.("set-view", { ...this.view }), 120);
    this.boundMove = (event) => this.#pointerMove(event);
    this.boundUp = (event) => this.#pointerUp(event);

    this.element.addEventListener("click", (event) => this.#click(event));
    this.element.addEventListener("input", (event) => this.#input(event));
    this.element.addEventListener("pointerdown", (event) => this.#pointerDown(event));
    this.element.addEventListener("wheel", (event) => this.#handleWheel(event), { passive: false });
    this.element.addEventListener("keydown", (event) => this.#handleKeydown(event));
    this.element.addEventListener("dblclick", (event) => this.#doubleClick(event));
  }

  render(project) {
    this.project = project;
    this.graph = buildSiteGraph(project);
    this.zoom = clamp(Number(project.workspace?.siteGraph?.zoom) || 1, MIN_ZOOM, MAX_ZOOM);
    this.filter = ["all", "website", "code", "dependencies"].includes(project.workspace?.siteGraph?.filter)
      ? project.workspace.siteGraph.filter
      : "all";
    this.view = {
      zoom: this.zoom,
      panX: Number(project.workspace?.siteGraph?.panX) || 0,
      panY: Number(project.workspace?.siteGraph?.panY) || 0
    };

    const visible = this.#visibleGraph();
    this.positions = this.#buildPositionMap(visible);
    this.surfaceSize = this.#measureSurface();
    if (this.pendingSourceId && !visible.fileNodes.some((node) => node.id === this.pendingSourceId)) this.pendingSourceId = null;
    const fileMap = new Map(project.files.map((file) => [file.id, file]));
    const incoming = new Map();
    const outgoing = new Map();
    const incomingEdges = new Map();
    const outgoingEdges = new Map();
    for (const edge of this.graph.edges) {
      outgoing.set(edge.sourceFileId, (outgoing.get(edge.sourceFileId) ?? 0) + 1);
      const from = outgoingEdges.get(edge.sourceFileId) ?? [];
      from.push(edge);
      outgoingEdges.set(edge.sourceFileId, from);
      if (edge.targetFileId) {
        incoming.set(edge.targetFileId, (incoming.get(edge.targetFileId) ?? 0) + 1);
        const to = incomingEdges.get(edge.targetFileId) ?? [];
        to.push(edge);
        incomingEdges.set(edge.targetFileId, to);
      }
    }

    const htmlNodes = this.graph.nodes.filter((node) => node.language === "html");
    const activeHtmlId = htmlNodes.some((node) => node.id === project.activeFileId) ? project.activeFileId : null;
    const defaultHtmlId = activeHtmlId ?? (htmlNodes.length === 1 ? htmlNodes[0].id : null);
    const unresolvedStatuses = new Set(["unresolved", "dynamic", "ambiguous"]);
    const unresolvedCount = this.graph.edges.filter((edge) => edge.status === "missing").length
      + (this.graph.typedRelationships ?? []).filter((relationship) => relationship.type !== "RESOURCE" && unresolvedStatuses.has(relationship.metadata?.status)).length;
    const totalConnections = this.graph.edges.length + this.graph.blockEdges.length + (this.graph.knowledgeEdges?.length ?? 0);

    this.element.innerHTML = `
      <section class="nx-site-graph" aria-label="Website builder and project knowledge graph">
        <div class="nx-site-canvas-shell">
          <div class="nx-workspace-controls nx-site-controls" aria-label="Website workspace information">
            <div class="nx-workspace-controls__group nx-site-controls__context">
              <span class="nx-site-controls__icon">${icon("network")}</span>
              <span class="nx-site-controls__copy">
                <strong>Website</strong>
                <small>${this.graph.nodes.length} file${this.graph.nodes.length === 1 ? "" : "s"} · ${this.graph.blockNodes.length} project block${this.graph.blockNodes.length === 1 ? "" : "s"} · ${totalConnections} connection${totalConnections === 1 ? "" : "s"}</small>
              </span>
              ${unresolvedCount ? `<span class="nx-badge nx-badge--warning">${unresolvedCount} unresolved</span>` : `<span class="nx-badge">Live graph</span>`}
            </div>
            <div class="nx-workspace-controls__group nx-site-view-filters" role="group" aria-label="Website graph layers">
              ${renderFilterButton("all", "All", this.filter)}
              ${renderFilterButton("website", "Pages", this.filter)}
              ${renderFilterButton("code", "Code", this.filter)}
              ${renderFilterButton("dependencies", "Dependencies", this.filter)}
            </div>
            <label class="nx-site-search" aria-label="Find in website graph">
              ${icon("search")}
              <input type="search" data-site-search placeholder="Find in graph…" autocomplete="off" value="${escapeAttribute(this.siteQuery)}">
              <span class="nx-site-search__count" data-site-search-count></span>
            </label>
          </div>

          <div class="nx-site-graph__viewport" data-site-viewport tabindex="0" aria-label="Website canvas. Drag empty space to pan and scroll to zoom.">
            <div class="nx-site-graph__stage" data-site-stage>
              <div class="nx-site-graph__surface" data-site-surface style="width:${this.surfaceSize.width}px;height:${this.surfaceSize.height}px;transform:translate(${this.view.panX}px, ${this.view.panY}px) scale(${this.zoom})">
                <svg class="nx-site-edges" width="${this.surfaceSize.width}" height="${this.surfaceSize.height}" aria-hidden="true">
                  <defs><marker id="nx-site-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor"/></marker></defs>
                  ${visible.fileEdges.map((edge) => renderFileEdge(edge, this.positions)).join("")}
                  ${visible.blockEdges.map((edge) => renderGenericEdge(edge, this.positions, "block")).join("")}
                  ${visible.knowledgeEdges.map((edge) => renderGenericEdge(edge, this.positions, "knowledge")).join("")}
                  <path class="nx-site-edge nx-site-edge--preview" data-site-edge-preview d="" hidden></path>
                </svg>
                ${visible.fileEdges.map((edge) => renderFileEdgeLabel(edge, this.positions)).join("")}
                ${visible.knowledgeEdges.map((edge) => renderKnowledgeLabel(edge, this.positions)).join("")}
                ${visible.fileNodes.length || visible.blockNodes.length ? "" : renderEmptyWebsiteState(this.filter)}
                ${visible.fileNodes.map((node) => renderFileNode(node, {
                  file: fileMap.get(node.id),
                  incoming: incoming.get(node.id) ?? 0,
                  outgoing: outgoing.get(node.id) ?? 0,
                  incomingEdges: incomingEdges.get(node.id) ?? [],
                  outgoingEdges: outgoingEdges.get(node.id) ?? [],
                  selectedSource: this.pendingSourceId === node.id,
                  active: project.activeFileId === node.id,
                  collapsed: (project.workspace?.siteGraph?.collapsedFiles ?? []).includes(node.id),
                  quickSourceId: defaultHtmlId,
                  graph: this.graph
                })).join("")}
                ${visible.blockNodes.map((node) => renderProjectBlockNode(node, {
                  definition: this.registry?.getBlock?.(node.definitionId),
                  block: fileMap.get(node.fileId)?.blockState?.nodes?.[node.blockId],
                  connections: this.graph.blockEdges.filter((edge) => edge.sourceId === node.id || edge.targetId === node.id).length
                })).join("")}
                ${visible.missingNodes.map(renderMissingNode).join("")}
              </div>
            </div>
          </div>

          <div class="nx-site-minimap" data-site-minimap tabindex="0" role="application" aria-label="Website minimap. Drag the viewport box to pan, or use the arrow keys.">
            <div class="nx-site-minimap__canvas" data-site-minimap-canvas></div>
          </div>

          <div class="nx-site-graph__legend" aria-label="Website graph legend">
            <span><i class="nx-site-legend-line"></i> Page link (stylesheet / script)</span>
            <span><i class="nx-site-legend-line is-code"></i> Project block flow</span>
            <span><i class="nx-site-legend-line is-knowledge"></i> Knowledge link</span>
            <span>${icon("drag")} Drag canvas to pan</span>
            <span>${icon("network")} Drag a round port from a page to a stylesheet or script to link them</span>
            ${unresolvedCount ? `<span class="is-warning">${icon("warning")} ${unresolvedCount} unresolved/dynamic</span>` : ""}
          </div>
        </div>
      </section>`;
    this.#renderSiteMinimap();
    this.#applySearch();
  }

  focusContent() {
    const viewport = this.element.querySelector("[data-site-viewport]");
    if (!(viewport instanceof HTMLElement)) return;
    const nodes = this.#visiblePositionNodes();
    if (!nodes.length) return;
    const minX = Math.min(...nodes.map((node) => node.x));
    const minY = Math.min(...nodes.map((node) => node.y));
    this.view.panX = 64 - minX * this.zoom;
    this.view.panY = 64 - minY * this.zoom;
    this.#applyView();
    this.persistView();
  }

  zoomIn() { this.#setZoom(this.zoom + 0.1); }
  zoomOut() { this.#setZoom(this.zoom - 0.1); }

  fitContent() {
    const viewport = this.element.querySelector("[data-site-viewport]");
    const nodes = this.#visiblePositionNodes();
    if (!(viewport instanceof HTMLElement) || !nodes.length) return;
    const minX = Math.min(...nodes.map((node) => node.x));
    const minY = Math.min(...nodes.map((node) => node.y));
    const maxX = Math.max(...nodes.map((node) => node.x + node.width));
    const maxY = Math.max(...nodes.map((node) => node.y + node.height));
    const contentWidth = Math.max(1, maxX - minX);
    const contentHeight = Math.max(1, maxY - minY);
    const next = clamp(Math.min((viewport.clientWidth - 120) / contentWidth, (viewport.clientHeight - 150) / contentHeight), MIN_ZOOM, 1.2);
    this.#applyZoom(next, {
      worldX: (minX + maxX) / 2,
      worldY: (minY + maxY) / 2,
      offsetX: viewport.clientWidth / 2,
      offsetY: viewport.clientHeight / 2
    });
  }

  destroy() {
    this.persistView.cancel();
    globalThis.removeEventListener("pointermove", this.boundMove);
    globalThis.removeEventListener("pointerup", this.boundUp);
    globalThis.removeEventListener("pointercancel", this.boundUp);
  }

  #visibleGraph() {
    const missingNodes = this.#missingNodes();
    const collapsed = new Set(this.project?.workspace?.siteGraph?.collapsedFiles ?? []);
    const hiddenBlockIds = new Set(
      this.graph.blockNodes.filter((node) => collapsed.has(node.fileId)).map((node) => node.id)
    );
    const showBlock = (node) => !hiddenBlockIds.has(node.id);
    const showEdge = (edge) => ![edge.sourceId, edge.targetId].some((id) => hiddenBlockIds.has(id));
    if (this.filter === "dependencies") {
      const relatedBlockIds = new Set((this.graph.knowledgeEdges ?? []).flatMap((edge) => [edge.sourceId, edge.targetId]).filter((id) => id.startsWith("project-block:")));
      const blockNodes = this.graph.blockNodes.filter((node) => relatedBlockIds.has(node.id) && showBlock(node));
      const knowledgeEdges = (this.graph.knowledgeEdges ?? []).filter(showEdge);
      return { fileNodes: this.graph.nodes, blockNodes, fileEdges: this.graph.edges, blockEdges: [], knowledgeEdges, missingNodes };
    }
    if (this.filter === "code") {
      const blockNodes = this.graph.blockNodes.filter(showBlock);
      const blockEdges = this.graph.blockEdges.filter(showEdge);
      return { fileNodes: this.graph.nodes, blockNodes, fileEdges: this.graph.edges, blockEdges, knowledgeEdges: [], missingNodes };
    }
    if (this.filter === "website") {
      const htmlGraphIds = new Set(this.graph.nodes.filter((node) => node.language === "html").map((node) => node.graphId));
      const linkedFileIds = new Set();
      for (const edge of this.graph.edges) {
        if (edge.status !== "linked" || !edge.targetFileId) continue;
        linkedFileIds.add(fileGraphId(edge.sourceFileId));
        linkedFileIds.add(fileGraphId(edge.targetFileId));
      }
      const fileNodes = this.graph.nodes.filter((node) => htmlGraphIds.has(node.graphId) || linkedFileIds.has(node.graphId));
      const shownIds = new Set(fileNodes.map((node) => node.id));
      const fileEdges = this.graph.edges.filter((edge) => shownIds.has(edge.sourceFileId) && (!edge.targetFileId || shownIds.has(edge.targetFileId)));
      const missing = missingNodes.filter((node) => fileEdges.some((edge) => edge.id === node.edgeId));
      return { fileNodes, blockNodes: [], fileEdges, blockEdges: [], knowledgeEdges: [], missingNodes: missing };
    }
    return {
      fileNodes: this.graph.nodes,
      blockNodes: this.graph.blockNodes.filter(showBlock),
      fileEdges: this.graph.edges,
      blockEdges: this.graph.blockEdges.filter(showEdge),
      knowledgeEdges: (this.graph.knowledgeEdges ?? []).filter(showEdge),
      missingNodes
    };
  }

  #buildPositionMap(visible) {
    const map = new Map();
    for (const node of visible.fileNodes) {
      const positioned = { ...node, width: FILE_W, height: FILE_H };
      map.set(node.id, positioned);
      map.set(node.graphId, positioned);
    }
    for (const node of visible.blockNodes) map.set(node.id, { ...node, width: BLOCK_W, height: BLOCK_H });
    for (const node of visible.missingNodes) map.set(node.id, { ...node, width: FILE_W, height: FILE_H });
    return map;
  }

  #visiblePositionNodes() {
    const unique = new Map();
    for (const [id, node] of this.positions) {
      if (id.startsWith("file:")) continue;
      unique.set(node.id, node);
    }
    return [...unique.values()];
  }

  #measureSurface() {
    const nodes = this.#visiblePositionNodes();
    if (!nodes.length) return { width: BASE_SURFACE_W, height: BASE_SURFACE_H };
    const maxX = Math.max(...nodes.map((node) => node.x + node.width));
    const maxY = Math.max(...nodes.map((node) => node.y + node.height));
    return {
      width: Math.max(BASE_SURFACE_W, Math.ceil(maxX + 760)),
      height: Math.max(BASE_SURFACE_H, Math.ceil(maxY + 680))
    };
  }

  #setZoom(nextZoom) {
    const viewport = this.element.querySelector("[data-site-viewport]");
    if (!(viewport instanceof HTMLElement)) return;
    const rect = viewport.getBoundingClientRect();
    this.#zoomAt(clamp(Math.round(nextZoom * 10) / 10, MIN_ZOOM, MAX_ZOOM), rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  #zoomAt(nextZoom, clientX, clientY) {
    const viewport = this.element.querySelector("[data-site-viewport]");
    if (!(viewport instanceof HTMLElement)) return;
    const rect = viewport.getBoundingClientRect();
    const offsetX = clamp(clientX - rect.left, 0, rect.width);
    const offsetY = clamp(clientY - rect.top, 0, rect.height);
    this.#applyZoom(nextZoom, {
      worldX: (offsetX - this.view.panX) / this.zoom,
      worldY: (offsetY - this.view.panY) / this.zoom,
      offsetX,
      offsetY
    });
  }

  #applyZoom(nextZoom, anchor) {
    if (!anchor) return;
    this.zoom = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
    this.view.zoom = this.zoom;
    this.view.panX = anchor.offsetX - anchor.worldX * this.zoom;
    this.view.panY = anchor.offsetY - anchor.worldY * this.zoom;
    this.#applyView();
    this.persistView();
  }

  #applyView() {
    const surface = this.element.querySelector("[data-site-surface]");
    if (!(surface instanceof HTMLElement)) return;
    surface.style.transform = `translate(${this.view.panX}px, ${this.view.panY}px) scale(${this.zoom})`;
  }

  #handleWheel(event) {
    const viewport = event.target instanceof Element ? event.target.closest("[data-site-viewport]") : null;
    if (!(viewport instanceof HTMLElement)) return;
    event.preventDefault();
    if (event.shiftKey && !event.ctrlKey && !event.metaKey) {
      this.view.panX -= event.deltaX + event.deltaY;
      this.#applyView();
      this.persistView();
      return;
    }
    const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaMode === 2 ? event.deltaY * viewport.clientHeight : event.deltaY;
    const factor = Math.exp(-delta * 0.0015);
    this.#zoomAt(this.zoom * factor, event.clientX, event.clientY);
  }

  #handleKeydown(event) {
    if (!(event.target instanceof Element)) return;
    // Focused graph nodes: Enter opens what double-click opens.
    if ((event.key === "Enter" || event.key === " ") && !event.target.closest("button, input")) {
      const fileNode = event.target.closest("[data-site-file]");
      const blockNode = event.target.closest("[data-site-project-block]");
      if (blockNode instanceof HTMLElement) {
        event.preventDefault();
        this.onAction?.("open-block", { fileId: blockNode.dataset.fileId, blockId: blockNode.dataset.blockId });
        return;
      }
      if (fileNode instanceof HTMLElement) {
        event.preventDefault();
        this.onAction?.("open-file", { fileId: fileNode.dataset.siteFile });
        return;
      }
    }
    // Minimap arrows pan the canvas.
    if (event.target.closest("[data-site-minimap]") && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      const step = (event.shiftKey ? 480 : 120) / this.zoom;
      event.preventDefault();
      if (event.key === "ArrowLeft") this.view.panX += step;
      else if (event.key === "ArrowRight") this.view.panX -= step;
      else if (event.key === "ArrowUp") this.view.panY += step;
      else this.view.panY -= step;
      this.#applyView();
      this.#renderSiteMinimap();
      this.persistView();
      return;
    }
    if (!event.target.closest("[data-site-viewport]")) return;
    if (!(event.metaKey || event.ctrlKey) || !["+", "=", "-", "0"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "-") this.zoomOut();
    else if (event.key === "0") this.fitContent();
    else this.zoomIn();
  }

  #click(event) {
    const action = event.target instanceof Element ? event.target.closest("[data-site-action]") : null;
    if (action instanceof HTMLElement) {
      const type = action.dataset.siteAction;
      if (type === "open-file") this.onAction?.("open-file", { fileId: action.dataset.fileId });
      else if (type === "open-source") this.onAction?.("open-source", { fileId: action.dataset.fileId });
      else if (type === "preview-file") this.onAction?.("preview-file", { fileId: action.dataset.fileId });
      else if (type === "open-block") this.onAction?.("open-block", { fileId: action.dataset.fileId, blockId: action.dataset.blockId });
      else if (type === "disconnect-edge") this.onAction?.("disconnect-edge", { blockId: action.dataset.blockId, sourceFileId: action.dataset.sourceFileId });
      else if (type === "collapse-file") this.onAction?.("collapse-file", { fileId: action.dataset.fileId });
      else if (type === "quick-connect") this.#connectFiles(action.dataset.sourceFileId, action.dataset.targetFileId);
      return;
    }

    const filter = event.target instanceof Element ? event.target.closest("[data-site-filter]") : null;
    if (filter instanceof HTMLElement) {
      const value = filter.dataset.siteFilter;
      if (value && value !== this.filter) this.onAction?.("set-filter", { filter: value });
      return;
    }

    const output = event.target instanceof Element ? event.target.closest("[data-site-output]") : null;
    if (output instanceof HTMLElement) {
      const fileId = output.dataset.siteOutput;
      this.pendingSourceId = this.pendingSourceId === fileId ? null : fileId;
      this.render(this.project);
      return;
    }

    const input = event.target instanceof Element ? event.target.closest("[data-site-input]") : null;
    if (input instanceof HTMLElement && this.pendingSourceId) {
      this.#connectFiles(this.pendingSourceId, input.dataset.siteInput);
      this.pendingSourceId = null;
      return;
    }
  }

  #doubleClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target || target.closest("button, input")) return;
    const block = target.closest("[data-site-project-block]");
    if (block instanceof HTMLElement) {
      this.onAction?.("open-block", { fileId: block.dataset.fileId, blockId: block.dataset.blockId });
      return;
    }
    const file = target.closest("[data-site-file]");
    if (file instanceof HTMLElement) this.onAction?.("open-file", { fileId: file.dataset.siteFile });
  }

  #pointerDown(event) {
    if (event.button !== 0 && event.button !== 1) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("[data-site-minimap]")) {
      if (event.button === 0) this.#handleSiteMinimapPointer(event);
      return;
    }
    if (target?.closest("input")) return;
    if (target?.closest("button") && !target.closest("[data-site-output]")) return;

    const handle = target?.closest("[data-site-drag]");
    if (handle instanceof HTMLElement && event.button === 0) {
      const graphId = handle.dataset.siteDrag;
      const nodeType = handle.dataset.siteDragKind;
      const position = this.positions.get(graphId) ?? this.positions.get(fileGraphId(graphId));
      if (!position) return;
      event.preventDefault();
      this.drag = {
        type: "node",
        nodeType,
        graphId,
        fileId: handle.dataset.fileId,
        blockId: handle.dataset.blockId,
        startX: event.clientX,
        startY: event.clientY,
        x: position.x,
        y: position.y
      };
      this.#bindGlobalPointer();
      return;
    }

    const output = target?.closest("[data-site-output]");
    if (output instanceof HTMLElement && event.button === 0) {
      event.preventDefault();
      this.drag = this.#connectionDrag("file-connection", output, output.dataset.siteOutput);
      if (this.drag) this.#bindGlobalPointer();
      return;
    }

    const viewport = target?.closest("[data-site-viewport]");
    if (!(viewport instanceof HTMLElement)) return;
    if (target?.closest("[data-site-node-id], [data-site-edge-label], [data-site-input], [data-site-output]")) return;
    event.preventDefault();
    viewport.classList.add("is-panning");
    this.drag = {
      type: "pan",
      viewport,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      panX: this.view.panX,
      panY: this.view.panY
    };
    this.#bindGlobalPointer();
  }

  #connectionDrag(type, output, sourceId) {
    const rect = output.getBoundingClientRect();
    const surfaceRect = this.element.querySelector("[data-site-surface]")?.getBoundingClientRect();
    if (!surfaceRect || !sourceId) return null;
    return {
      type,
      sourceId,
      startClientX: rect.left + rect.width / 2,
      startClientY: rect.top + rect.height / 2,
      moved: false,
      start: {
        x: (rect.left + rect.width / 2 - surfaceRect.left) / this.zoom,
        y: (rect.top + rect.height / 2 - surfaceRect.top) / this.zoom
      }
    };
  }

  #bindGlobalPointer() {
    globalThis.addEventListener("pointermove", this.boundMove);
    globalThis.addEventListener("pointerup", this.boundUp);
    globalThis.addEventListener("pointercancel", this.boundUp);
  }

  #pointerMove(event) {
    if (!this.drag) return;
    if (this.drag.type === "pan") {
      if (event.pointerId !== this.drag.pointerId) return;
      event.preventDefault();
      this.view.panX = this.drag.panX + (event.clientX - this.drag.startX);
      this.view.panY = this.drag.panY + (event.clientY - this.drag.startY);
      this.#applyView();
      return;
    }
    if (this.drag.type === "node") {
      const nodeElement = this.element.querySelector(`[data-site-node-id="${cssEscape(this.drag.graphId)}"]`) || this.element.querySelector(`[data-site-node-id="${cssEscape(fileGraphId(this.drag.graphId))}"]`);
      if (!(nodeElement instanceof HTMLElement)) return;
      const dims = this.positions.get(this.drag.graphId) ?? this.positions.get(fileGraphId(this.drag.graphId));
      const width = dims?.width ?? FILE_W;
      const height = dims?.height ?? FILE_H;
      const x = Math.max(32, Math.min(this.surfaceSize.width - width - 32, this.drag.x + (event.clientX - this.drag.startX) / this.zoom));
      const y = Math.max(72, Math.min(this.surfaceSize.height - height - 32, this.drag.y + (event.clientY - this.drag.startY) / this.zoom));
      this.drag.next = { x, y };
      nodeElement.style.setProperty("--site-x", `${x}px`);
      nodeElement.style.setProperty("--site-y", `${y}px`);
      this.#refreshEdgesForNode(this.drag.graphId, x, y);
      return;
    }
    if (["file-connection", "graph-connection"].includes(this.drag.type)) {
      if (!this.drag.moved && Math.hypot(event.clientX - this.drag.startClientX, event.clientY - this.drag.startClientY) < 4) return;
      this.drag.moved = true;
      const surface = this.element.querySelector("[data-site-surface]");
      const preview = this.element.querySelector("[data-site-edge-preview]");
      const surfaceRect = surface?.getBoundingClientRect();
      if (!surfaceRect || !(preview instanceof SVGPathElement)) return;
      const end = { x: (event.clientX - surfaceRect.left) / this.zoom, y: (event.clientY - surfaceRect.top) / this.zoom };
      preview.hidden = false;
      preview.setAttribute("d", curvePath(this.drag.start.x, this.drag.start.y, end.x, end.y));
    }
  }

  #pointerUp(event) {
    const drag = this.drag;
    if (!drag) return;
    this.drag = null;
    globalThis.removeEventListener("pointermove", this.boundMove);
    globalThis.removeEventListener("pointerup", this.boundUp);
    globalThis.removeEventListener("pointercancel", this.boundUp);

    if (drag.type === "pan") {
      drag.viewport?.classList.remove("is-panning");
      this.persistView();
      return;
    }
    if (drag.type === "node" && drag.next) {
      this.onAction?.("move-node", {
        nodeType: drag.nodeType,
        graphId: drag.graphId,
        fileId: drag.fileId,
        blockId: drag.blockId,
        x: drag.next.x,
        y: drag.next.y
      });
      return;
    }
    if (drag.type === "file-connection" && drag.moved) {
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest?.("[data-site-input]");
      if (target instanceof HTMLElement) this.#connectFiles(drag.sourceId, target.dataset.siteInput);
      else this.render(this.project);
      return;
    }
  }

  #connectFiles(sourceFileId, targetFileId) {
    if (!sourceFileId || !targetFileId || sourceFileId === targetFileId) return;
    this.onAction?.("connect-files", { sourceFileId, targetFileId });
  }

  #input(event) {
    const search = event.target instanceof HTMLInputElement ? event.target.closest("[data-site-search]") : null;
    if (!(search instanceof HTMLInputElement)) return;
    this.siteQuery = search.value;
    this.#applySearch();
  }

  #applySearch() {
    if (typeof HTMLElement === "undefined") return;
    const query = this.siteQuery.trim().toLowerCase();
    const tokens = query.split(/\s+/).filter(Boolean);
    let matches = 0;
    let total = 0;
    for (const node of this.element.querySelectorAll("[data-site-node-id]")) {
      if (!(node instanceof HTMLElement)) continue;
      total += 1;
      const haystack = `${node.getAttribute("aria-label") ?? ""} ${node.dataset.siteNodeId ?? ""}`.toLowerCase();
      const hit = !tokens.length || tokens.every((token) => haystack.includes(token));
      node.classList.toggle("is-dimmed", !hit);
      if (hit) matches += 1;
    }
    const count = this.element.querySelector("[data-site-search-count]");
    if (count instanceof HTMLElement) count.textContent = tokens.length ? `${matches}/${total}` : "";
  }

  #renderSiteMinimap() {
    if (typeof HTMLElement === "undefined") return;
    const canvas = this.element.querySelector("[data-site-minimap-canvas]");
    const shell = this.element.querySelector("[data-site-minimap]");
    if (!(canvas instanceof HTMLElement)) return;
    const nodes = this.#visiblePositionNodes();
    if (shell instanceof HTMLElement) shell.hidden = !nodes.length;
    if (!nodes.length) return;
    const minX = Math.min(...nodes.map((node) => node.x));
    const minY = Math.min(...nodes.map((node) => node.y));
    const maxX = Math.max(...nodes.map((node) => node.x + node.width));
    const maxY = Math.max(...nodes.map((node) => node.y + node.height));
    const bounds = { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) };
    const innerW = Math.max(1, canvas.clientWidth || 134);
    const innerH = Math.max(1, canvas.clientHeight || 80);
    const scale = Math.min(innerW / bounds.w, innerH / bounds.h);
    const ox = (innerW - bounds.w * scale) / 2;
    const oy = (innerH - bounds.h * scale) / 2;
    const viewport = this.element.querySelector("[data-site-viewport]");
    const vw = viewport instanceof HTMLElement ? viewport.clientWidth / this.zoom : 0;
    const vh = viewport instanceof HTMLElement ? viewport.clientHeight / this.zoom : 0;
    const vx = (-this.view.panX / this.zoom - bounds.x) * scale + ox;
    const vy = (-this.view.panY / this.zoom - bounds.y) * scale + oy;
    const dots = nodes.map((node) => {
      const kind = node.nodeType === "file" ? "file" : node.nodeType === "project-block" ? "block" : "virtual";
      return `<span class="nx-site-minimap__dot is-${kind}" style="left:${(node.x - bounds.x) * scale + ox}px;top:${(node.y - bounds.y) * scale + oy}px;width:${Math.max(2, node.width * scale)}px;height:${Math.max(2, node.height * scale)}px"></span>`;
    }).join("");
    canvas.innerHTML = `${dots}<span class="nx-site-minimap__viewport" style="left:${vx}px;top:${vy}px;width:${Math.max(6, vw * scale)}px;height:${Math.max(6, vh * scale)}px"></span>`;
    canvas.dataset.minimap = JSON.stringify({ ...bounds, scale, ox, oy });
  }

  #handleSiteMinimapPointer(event) {
    const canvas = this.element.querySelector("[data-site-minimap-canvas]");
    if (event.button !== 0 || !(canvas instanceof HTMLElement)) return;
    event.preventDefault();
    let geometry = null;
    try {
      geometry = JSON.parse(canvas.dataset.minimap ?? "null");
    } catch {
      geometry = null;
    }
    if (!geometry) return;
    const zoom = this.view.zoom;
    const rect = canvas.getBoundingClientRect();
    const toWorld = (clientX, clientY) => ({
      x: geometry.x + (clientX - rect.left - geometry.ox) / geometry.scale,
      y: geometry.y + (clientY - rect.top - geometry.oy) / geometry.scale
    });
    const viewport = this.element.querySelector("[data-site-viewport]");
    const vw = viewport instanceof HTMLElement ? viewport.clientWidth : 0;
    const vh = viewport instanceof HTMLElement ? viewport.clientHeight : 0;
    const panToWorld = (worldX, worldY) => {
      this.view.panX = vw / 2 - worldX * zoom;
      this.view.panY = vh / 2 - worldY * zoom;
    };
    const start = toWorld(event.clientX, event.clientY);
    const grabDX = start.x - (vw / 2 - this.view.panX) / zoom;
    const grabDY = start.y - (vh / 2 - this.view.panY) / zoom;
    const startClientX = event.clientX;
    const startClientY = event.clientY;
    let moved = false;
    let frame = 0;
    let latest = null;
    const shell = this.element.querySelector("[data-site-minimap]");
    try {
      shell?.setPointerCapture?.(event.pointerId);
    } catch {
      // Synthetic or released pointers: listeners below still drive it.
    }
    shell?.classList.add("is-dragging");
    const move = (moveEvent) => {
      if (!moved && Math.hypot(moveEvent.clientX - startClientX, moveEvent.clientY - startClientY) < 3) return;
      moved = true;
      latest = toWorld(moveEvent.clientX, moveEvent.clientY);
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!latest) return;
        panToWorld(latest.x - grabDX, latest.y - grabDY);
        latest = null;
        this.#applyView();
        this.#renderSiteMinimap();
      });
    };
    const end = () => {
      shell?.removeEventListener("pointermove", move);
      shell?.removeEventListener("pointerup", end);
      shell?.removeEventListener("pointercancel", end);
      shell?.classList.remove("is-dragging");
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      if (latest) {
        panToWorld(latest.x - grabDX, latest.y - grabDY);
        latest = null;
        this.#applyView();
        this.#renderSiteMinimap();
      }
      if (moved) this.persistView();
      else {
        panToWorld(start.x, start.y);
        this.#applyView();
        this.#renderSiteMinimap();
        this.persistView();
      }
    };
    shell?.addEventListener("pointermove", move);
    shell?.addEventListener("pointerup", end);
    shell?.addEventListener("pointercancel", end);
  }

  #refreshEdgesForNode(graphId, x, y) {
    const position = this.positions.get(graphId) ?? this.positions.get(fileGraphId(graphId));
    if (!position) return;
    const next = { ...position, x, y };
    const positions = new Map(this.positions);
    positions.set(graphId, next);
    if (position.nodeType === "file") {
      positions.set(position.id, next);
      positions.set(position.graphId, next);
    }
    for (const edge of this.graph.edges) {
      if (edge.sourceFileId !== position.fileId && edge.targetFileId !== position.fileId) continue;
      const geometry = fileEdgeGeometry(edge, positions);
      updateEdge(this.element, edge.id, geometry, "file");
    }
    for (const edge of this.graph.blockEdges) {
      if (edge.sourceId !== graphId && edge.targetId !== graphId) continue;
      updateEdge(this.element, edge.id, genericEdgeGeometry(edge, positions), "generic");
    }
    for (const edge of this.graph.knowledgeEdges ?? []) {
      if (edge.sourceId !== graphId && edge.targetId !== graphId) continue;
      updateEdge(this.element, edge.id, genericEdgeGeometry(edge, positions), "knowledge");
    }
  }

  #missingNodes() {
    const counts = new Map();
    return (this.graph?.edges ?? []).filter((edge) => edge.status !== "linked").map((edge) => {
      const index = counts.get(edge.sourceFileId) ?? 0;
      counts.set(edge.sourceFileId, index + 1);
      const source = this.graph.nodes.find((node) => node.fileId === edge.sourceFileId) ?? { x: 420, y: 220 };
      const angle = -0.62 + index * 0.52;
      const radius = 570 + Math.floor(index / 4) * 230;
      return {
        id: `virtual:${edge.id}`,
        edgeId: edge.id,
        path: edge.targetPath || edge.reference,
        status: edge.status,
        language: edge.language,
        x: Math.max(32, source.x + Math.cos(angle) * radius),
        y: Math.max(72, source.y + Math.sin(angle) * radius),
        nodeType: "virtual"
      };
    });
  }
}

function renderFilterButton(value, label, active) {
  return `<button type="button" data-site-filter="${value}" class="${active === value ? "is-active" : ""}" aria-pressed="${active === value ? "true" : "false"}">${escapeHtml(label)}</button>`;
}

function renderEmptyWebsiteState(filter) {
  const message = filter === "website"
    ? "No pages link to each other yet. Open an HTML file to add stylesheet or script links."
    : "Create or import project blocks to populate this graph layer.";
  return `<div class="nx-site-graph__empty"><span class="nx-site-graph__empty-icon">${icon("network")}</span><strong>Nothing in this graph layer yet</strong><span>${escapeHtml(message)}</span></div>`;
}

function renderFileNode(node, { file, incoming, outgoing, incomingEdges, outgoingEdges, selectedSource, active, collapsed, quickSourceId, graph }) {
  const unlinked = node.language !== "html" && incoming === 0;
  const role = node.language === "html" ? "Page" : node.language === "css" ? "Stylesheet" : node.language === "javascript" ? "Script" : "Project file";
  const statusLabel = node.language === "html" ? (outgoing ? `${outgoing} linked asset${outgoing === 1 ? "" : "s"}` : "No linked assets") : (incoming ? `Used by ${incoming} page${incoming === 1 ? "" : "s"}` : "Not linked to a page");
  const canReceive = ["css", "javascript"].includes(node.language);
  const hasValidSource = graph.nodes.some((candidate) => candidate.language === "html");
  const blockCount = Object.keys(file?.blockState?.nodes ?? {}).length;
  const source = String(file?.generatedSource ?? "");
  const lineCount = source ? source.split("\n").length : 0;
  const relationEdges = node.language === "html" ? outgoingEdges : incomingEdges;
  const relationPaths = relationEdges.map((edge) => node.language === "html" ? edge.targetPath : edge.sourcePath).filter(Boolean);
  const relationText = relationPaths.length
    ? relationPaths.slice(0, 2).map((path) => `<span class="nx-site-node__relation">${icon("file-code")} ${escapeHtml(path)}</span>`).join("") + (relationPaths.length > 2 ? `<span class="nx-site-node__relation">+${relationPaths.length - 2}</span>` : "")
    : `<span class="nx-site-node__relation is-muted">${node.language === "html" ? "No external files yet" : "Available to connect"}</span>`;

  return `<article class="nx-site-node nx-site-node--file ${unlinked ? "is-unlinked" : ""} ${selectedSource ? "is-connecting" : ""} ${active ? "is-active-file" : ""} ${collapsed ? "is-collapsed" : ""}" data-site-file="${escapeAttribute(node.id)}" data-site-node-id="${escapeAttribute(node.graphId)}" style="--site-x:${node.x}px;--site-y:${node.y}px" data-language="${escapeAttribute(node.language)}" tabindex="0" aria-label="${escapeAttribute(node.path)} ${escapeAttribute(role)}">
      <header class="nx-site-node__header" data-site-drag="${escapeAttribute(node.graphId)}" data-site-drag-kind="file" data-file-id="${escapeAttribute(node.id)}">
        <button class="nx-site-node__collapse" type="button" data-site-action="collapse-file" data-file-id="${escapeAttribute(node.id)}" aria-label="${collapsed ? "Expand" : "Collapse"} ${escapeAttribute(node.path)} contents" aria-pressed="${collapsed ? "true" : "false"}">${icon(collapsed ? "expand" : "collapse")}</button><span class="nx-site-node__drag" aria-hidden="true">${icon("drag")}</span><span class="nx-site-node__icon">${icon(node.language)}</span><span class="nx-site-node__identity"><strong>${escapeHtml(node.path)}</strong><small>${escapeHtml(role)} · ${escapeHtml(node.language.toUpperCase())}</small></span>${active ? `<span class="nx-site-node__active-badge">Active</span>` : ""}
      </header>
      <div class="nx-site-node__body">
        <div class="nx-site-node__metrics"><span><strong>${blockCount}</strong><small>Blocks</small></span><span><strong>${lineCount}</strong><small>Lines</small></span><span><strong>${node.language === "html" ? outgoing : incoming}</strong><small>Links</small></span></div>
        ${collapsed ? `<span class="nx-site-node__status">${icon("collapse")} Contents hidden — expand to browse blocks.</span>` : `<div class="nx-site-node__relations">${relationText}</div>
        <span class="nx-site-node__status ${unlinked || (node.language === "html" && outgoing === 0) ? "is-warning" : ""}">${unlinked || (node.language === "html" && outgoing === 0) ? icon("info") : icon("check")} ${escapeHtml(statusLabel)}</span>`}
      </div>
      <footer class="nx-site-node__footer"><button type="button" data-site-action="open-file" data-file-id="${escapeAttribute(node.id)}">${icon("blocks")} Edit</button><button type="button" data-site-action="open-source" data-file-id="${escapeAttribute(node.id)}">${icon("code")} Source</button>${node.language === "html" ? `<button type="button" data-site-action="preview-file" data-file-id="${escapeAttribute(node.id)}">${icon("preview")} Preview</button>` : ""}${node.language === "html" ? `<button class="nx-site-node__link-action ${selectedSource ? "is-active" : ""}" type="button" data-site-output="${escapeAttribute(node.id)}">${icon("network")} ${selectedSource ? "Cancel" : "Asset"}</button>` : ""}${canReceive && unlinked && quickSourceId ? `<button class="nx-site-node__link-action" type="button" data-site-action="quick-connect" data-source-file-id="${escapeAttribute(quickSourceId)}" data-target-file-id="${escapeAttribute(node.id)}">${icon("plus")} Connect</button>` : ""}</footer>
      ${node.language === "html" ? `<button class="nx-site-port nx-site-port--out" type="button" data-site-output="${escapeAttribute(node.id)}" aria-label="Connect ${escapeAttribute(node.path)} to CSS or JavaScript. Then select a stylesheet or script port to link them."><i></i></button>` : ""}
      ${canReceive && hasValidSource ? `<button class="nx-site-port nx-site-port--in" type="button" data-site-input="${escapeAttribute(node.id)}" aria-label="Use ${escapeAttribute(node.path)} from an HTML page. Select an HTML port first, then this port."><i></i></button>` : ""}
    </article>`;
}

function renderProjectBlockNode(node, { definition, block, connections }) {
  const label = definition?.displayName || shortDefinition(node.definitionId);
  const category = definition?.category || "block";
  const values = Object.entries(block?.inputs ?? {}).filter(([, input]) => !input?.blockId && input?.value !== "" && input?.value !== false && input?.value != null).slice(0, 2);
  const summary = values.length ? values.map(([key, input]) => `<span><b>${escapeHtml(key)}</b> ${escapeHtml(String(input.value).slice(0, 38))}</span>`).join("") : `<span class="is-muted">No inline values</span>`;
  return `<article class="nx-site-node nx-site-project-block ${node.disabled ? "is-disabled" : ""}" data-site-project-block="${escapeAttribute(node.id)}" data-site-node-id="${escapeAttribute(node.id)}" data-file-id="${escapeAttribute(node.fileId)}" data-block-id="${escapeAttribute(node.blockId)}" style="--site-x:${node.x}px;--site-y:${node.y}px" data-language="${escapeAttribute(node.language)}" tabindex="0">
    <header class="nx-site-node__header" data-site-drag="${escapeAttribute(node.id)}" data-site-drag-kind="project-block" data-file-id="${escapeAttribute(node.fileId)}" data-block-id="${escapeAttribute(node.blockId)}"><span class="nx-site-node__drag">${icon("drag")}</span><span class="nx-site-node__icon">${icon(definition?.icon || node.language)}</span><span class="nx-site-node__identity"><strong>${escapeHtml(label)}</strong><small>${escapeHtml(node.filePath)} · ${escapeHtml(category)}</small></span></header>
    <div class="nx-site-project-block__body">${summary}<small>${connections} graph connection${connections === 1 ? "" : "s"}</small></div>
    <footer class="nx-site-node__footer"><button type="button" data-site-action="open-block" data-file-id="${escapeAttribute(node.fileId)}" data-block-id="${escapeAttribute(node.blockId)}">${icon("blocks")} Open on canvas</button></footer>
  </article>`;
}

function renderMissingNode(node) {
  return `<article class="nx-site-node nx-site-node--virtual ${node.status === "external" ? "is-external" : "is-missing"}" data-site-virtual="${escapeAttribute(node.id)}" style="--site-x:${node.x}px;--site-y:${node.y}px" data-language="${escapeAttribute(node.language)}"><header class="nx-site-node__header"><span class="nx-site-node__drag">${icon("warning")}</span><span class="nx-site-node__icon">${icon(node.status === "external" ? "network" : node.language)}</span><span class="nx-site-node__identity"><strong>${escapeHtml(node.path)}</strong><small>${node.status === "external" ? "External resource" : "Referenced file not found"}</small></span></header><div class="nx-site-node__body nx-site-node__body--virtual"><span class="nx-site-node__status ${node.status === "external" ? "" : "is-warning"}">${node.status === "external" ? icon("network") : icon("warning")} ${node.status === "external" ? "Loaded from an external URL" : "Create/import this file or remove the broken reference."}</span></div></article>`;
}

function renderFileEdge(edge, positions) {
  const geometry = fileEdgeGeometry(edge, positions);
  return `<path class="nx-site-edge ${edge.status !== "linked" ? "is-broken" : ""}" data-site-edge-file="${escapeAttribute(edge.id)}" d="${geometry.path}" marker-end="url(#nx-site-arrow)"></path>`;
}

function renderFileEdgeLabel(edge, positions) {
  const geometry = fileEdgeGeometry(edge, positions);
  const syntax = edge.relation === "stylesheet" ? `<link rel="stylesheet" href="${edge.reference}">` : `<script src="${edge.reference}" defer></script>`;
  return `<div class="nx-site-edge-label ${edge.status !== "linked" ? "is-broken" : ""}" data-site-edge-label-file="${escapeAttribute(edge.id)}" style="left:${geometry.midX}px;top:${geometry.midY}px"><code class="nx-site-edge-label__code">${highlightInlineSource(syntax, "html")}</code><button type="button" data-site-action="disconnect-edge" data-block-id="${escapeAttribute(edge.blockId)}" data-source-file-id="${escapeAttribute(edge.sourceFileId)}" aria-label="Remove external file reference">${icon("close")}</button></div>`;
}

function renderGenericEdge(edge, positions, kind) {
  const geometry = genericEdgeGeometry(edge, positions);
  return `<path class="nx-site-edge nx-site-edge--${kind}" data-site-edge-generic="${escapeAttribute(edge.id)}" d="${geometry.path}" marker-end="url(#nx-site-arrow)"></path>`;
}

function renderKnowledgeLabel(edge, positions) {
  const geometry = genericEdgeGeometry(edge, positions);
  const confidence = edge.confidence ? ` · ${edge.confidence}` : "";
  const status = edge.status && edge.status !== "resolved" ? ` · ${edge.status}` : "";
  return `<div class="nx-site-relation-label" data-site-edge-label-knowledge="${escapeAttribute(edge.id)}" style="left:${geometry.midX}px;top:${geometry.midY}px"><span>${escapeHtml(edge.type)}${escapeHtml(confidence)}${escapeHtml(status)}</span></div>`;
}

function fileEdgeGeometry(edge, positions) {
  const source = positions.get(edge.sourceFileId) ?? { x: 80, y: 80, width: FILE_W, height: FILE_H };
  const target = edge.targetFileId ? positions.get(edge.targetFileId) : positions.get(`virtual:${edge.id}`);
  const end = target ?? { x: source.x + 560, y: source.y, width: FILE_W, height: FILE_H };
  return geometryBetween(source, end);
}

function genericEdgeGeometry(edge, positions) {
  const source = positions.get(edge.sourceId);
  const target = positions.get(edge.targetId);
  if (!source || !target) return { path: "", midX: 0, midY: 0 };
  return geometryBetween(source, target);
}

function geometryBetween(source, target) {
  const sourceWidth = source.width ?? FILE_W;
  const sourceHeight = source.height ?? FILE_H;
  const targetWidth = target.width ?? FILE_W;
  const targetHeight = target.height ?? FILE_H;
  const sourceCenter = { x: source.x + sourceWidth / 2, y: source.y + sourceHeight / 2 };
  const targetCenter = { x: target.x + targetWidth / 2, y: target.y + targetHeight / 2 };
  const dx = targetCenter.x - sourceCenter.x;
  const dy = targetCenter.y - sourceCenter.y;

  let x1; let y1; let x2; let y2; let path;
  if (Math.abs(dx) >= Math.abs(dy)) {
    const rightward = dx >= 0;
    x1 = rightward ? source.x + sourceWidth : source.x;
    y1 = sourceCenter.y;
    x2 = rightward ? target.x : target.x + targetWidth;
    y2 = targetCenter.y;
    path = horizontalCurvePath(x1, y1, x2, y2);
  } else {
    const downward = dy >= 0;
    x1 = sourceCenter.x;
    y1 = downward ? source.y + sourceHeight : source.y;
    x2 = targetCenter.x;
    y2 = downward ? target.y : target.y + targetHeight;
    path = verticalCurvePath(x1, y1, x2, y2);
  }
  return { path, midX: (x1 + x2) / 2, midY: (y1 + y2) / 2 };
}

function curvePath(x1, y1, x2, y2) {
  return Math.abs(x2 - x1) >= Math.abs(y2 - y1)
    ? horizontalCurvePath(x1, y1, x2, y2)
    : verticalCurvePath(x1, y1, x2, y2);
}

function horizontalCurvePath(x1, y1, x2, y2) {
  const direction = x2 >= x1 ? 1 : -1;
  const bend = Math.max(80, Math.abs(x2 - x1) * 0.42);
  return `M ${x1} ${y1} C ${x1 + bend * direction} ${y1}, ${x2 - bend * direction} ${y2}, ${x2} ${y2}`;
}

function verticalCurvePath(x1, y1, x2, y2) {
  const direction = y2 >= y1 ? 1 : -1;
  const bend = Math.max(80, Math.abs(y2 - y1) * 0.42);
  return `M ${x1} ${y1} C ${x1} ${y1 + bend * direction}, ${x2} ${y2 - bend * direction}, ${x2} ${y2}`;
}

function updateEdge(root, id, geometry, kind) {
  const pathSelector = kind === "file" ? `[data-site-edge-file="${cssEscape(id)}"]` : `[data-site-edge-generic="${cssEscape(id)}"]`;
  const labelSelector = kind === "file" ? `[data-site-edge-label-file="${cssEscape(id)}"]` : kind === "knowledge" ? `[data-site-edge-label-knowledge="${cssEscape(id)}"]` : null;
  const path = root.querySelector(pathSelector);
  if (path) path.setAttribute("d", geometry.path);
  if (labelSelector) {
    const label = root.querySelector(labelSelector);
    if (label instanceof HTMLElement) { label.style.left = `${geometry.midX}px`; label.style.top = `${geometry.midY}px`; }
  }
}

function shortDefinition(value) {
  return String(value ?? "block").replace(/^[^.]+\./, "").replaceAll("-", " ");
}
