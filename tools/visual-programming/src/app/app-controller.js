import { copyBlocks, pasteBlocks } from "../core/clipboard.js";
import {
  deleteBlock,
  disconnectToRoot,
  findPlacement,
  getActiveFile,
  moveRoots,
  reorderRootsByPosition,
  WORKSPACE_GRID
} from "../core/connection-engine.js";
import { createId } from "../core/ids.js";
import { ProjectStore } from "../core/project-store.js";
import { deserializeProject } from "../core/serializer.js";
import {
  buildSiteGraph,
  connectProjectFiles,
  ensureSiteGraphWorkspace,
} from "../core/site-graph.js";
import { validateFile } from "../core/validator.js";
import { applySiteGraphPhysicsLayout } from "../core/site-graph-layout.js";
import {
  pruneWebsiteBuilderState
} from "../core/website-builder.js";
import { isValidIdentifier, renameProjectSymbol, symbolTargetForBlock } from "../core/symbol-table.js";
import { SourceGenerator } from "../generators/source-generator.js";
import { createDefaultRegistry } from "../languages/index.js";
import {
  createBlankProject,
  createProjectFromTemplate,
  listTemplates
} from "../project/templates.js";
import {
  downloadSourceFile,
  exportProjectJson,
  exportSourceZip,
  readTextFile
} from "../project/exporter.js";
import { migrateProject } from "../project/migrations.js";
import { DEFAULT_PYTHON_RUNTIME_URL, PythonRuntime, trustedPythonRuntimeUrl } from "../runtime/python-runtime.js";
import { buildPreviewShell, buildWebDocument, WebRuntime } from "../runtime/web-runtime.js";
import { SOURCE_IMPORT_ACCEPT } from "../source-import/import-session.js";
import { finalizeStagedSourceImport, prepareSourceImportPipeline } from "../source-import/import-coordinator.js";
import { BottomPanelView } from "../ui/bottom-panel.js";
import { debounce, escapeAttribute, escapeHtml, formatRelativeTime } from "../ui/dom.js";
import { icon } from "../ui/icons.js";
import { InspectorView } from "../ui/inspector.js";
import { LibraryView } from "../ui/library.js";
import { ModalManager } from "../ui/modal.js";
import { ShellView } from "../ui/shell.js";
import { SiteGraphView } from "../ui/site-graph.js";
import { StatusbarView } from "../ui/statusbar.js";
import { ToastManager } from "../ui/toast.js";
import { ToolbarView } from "../ui/toolbar.js";
import { WorkspaceView } from "../ui/workspace.js";
import { NexoraBridge } from "./adapters/nexora-bridge.js";

const ONBOARDING_KEY = "nexora-vbp:onboarding-seen";
const INTERNAL_CLIPBOARD_TYPE = "application/x-nexora-block-fragment+json";

/**
 * Standalone application orchestrator. The block engine and UI remain host-neutral;
 * NEXORA-specific services enter only through NexoraBridge.
 */
export class AppController {
  constructor(root, { bridge = new NexoraBridge(), registry = createDefaultRegistry() } = {}) {
    if (!(root instanceof HTMLElement)) throw new TypeError("AppController requires a root element.");
    this.root = root;
    this.bridge = bridge;
    this.registry = registry;
    this.generator = new SourceGenerator(registry);
    this.modal = new ModalManager();
    this.toast = new ToastManager();
    this.logs = [];
    this.executionTrace = [];
    this.problems = [];
    this.runtimeStatus = "idle";
    this.saveState = "saved";
    this.offline = !navigator.onLine;
    this.blockClipboard = null;
    this.sourceImportSession = null;
    this.previewBlobUrl = null;
    this.lastHistory = { canUndo: false, canRedo: false, undoLabel: "", redoLabel: "" };
    this.lastSourceChanged = false;
    this.generationFingerprints = new Map();
    this.generationDiagnostics = new Map();
    this.problemFingerprint = "";
    this.problemCache = [];
    this.renderFingerprints = new Map();
    this.destroyed = false;

    this.shell = new ShellView(root, {
      onResize: (type, value) => this.#resizePanel(type, value)
    });

    this.runtimeHost = document.createElement("div");
    this.runtimeHost.hidden = true;
    this.runtimeHost.setAttribute("aria-hidden", "true");
    document.body.append(this.runtimeHost);
    // Hidden bridge iframe for web runs: Console and Trace keep streaming
    // through it while the visible preview lives in a separate browser tab.
    this.webBridgeFrame = document.createElement("iframe");
    this.webBridgeFrame.className = "nx-runtime-frame--hidden";
    this.webBridgeFrame.setAttribute("data-preview-frame", "");
    this.webBridgeFrame.setAttribute("sandbox", "allow-scripts allow-forms");
    this.webBridgeFrame.setAttribute("referrerpolicy", "no-referrer");
    this.webBridgeFrame.setAttribute("title", "Web runtime bridge");
    this.webBridgeFrame.setAttribute("aria-hidden", "true");
    this.runtimeHost.append(this.webBridgeFrame);
    this.webRuntime = new WebRuntime();
    this.pythonRuntime = new PythonRuntime(this.runtimeHost);

    this.scheduleSave = debounce(() => this.saveProject({ quiet: true }), 650);
    this.schedulePreview = debounce(() => this.#runWebPreview({ quiet: true }), 220);
    this.scheduleTraceRender = debounce(() => this.#renderAll(), 80);
    this.scheduleSiteRender = debounce(() => this.#flushSiteRender(), 100);
    this.pendingSiteRender = false;
    this.fitSiteAfterRender = false;

    this.boundKeydown = (event) => this.#handleGlobalShortcut(event);
    this.boundOnline = () => this.#setOffline(false);
    this.boundOffline = () => this.#setOffline(true);
    this.boundAiProposal = (event) => this.#handleAiProposal(event?.detail?.proposal ?? event?.detail);
    this.mobileLayout = matchMedia("(max-width: 680px)").matches;
    this.boundResize = debounce(() => this.#handleResponsiveTransition(), 120);
    this.boundBeforeUnload = (event) => {
      if (this.saveState === "saved") return;
      event.preventDefault();
      event.returnValue = "";
    };
  }

  async init() {
    let project = null;
    try {
      const stored = await this.bridge.persistence.loadLastProject?.();
      if (stored) project = this.#normalizeProject(deserializeProject(stored, { migrate: migrateProject }));
    } catch (error) {
      console.warn("Unable to load the last visual programming project.", error);
    }

    if (!project) project = createProjectFromTemplate("interactive-profile-card", this.registry);
    if (this.mobileLayout) {
      project.panels.libraryOpen = false;
      project.panels.inspectorOpen = false;
      project.panels.bottomOpen = false;
    }
    this.#hydrateGeneratedSource(project);
    this.store = new ProjectStore(project);
    this.unsubscribeStore = this.store.subscribe((event) => this.#handleStoreChange(event));
    this.#mountViews();
    this.#applyProjectPreferences(project);
    this.problems = this.#collectProblems(project);
    this.#renderAll();

    document.addEventListener("keydown", this.boundKeydown);
    globalThis.addEventListener("online", this.boundOnline);
    globalThis.addEventListener("offline", this.boundOffline);
    globalThis.addEventListener("nexora:visual-programming:ai-proposal", this.boundAiProposal);
    globalThis.addEventListener("beforeunload", this.boundBeforeUnload);
    globalThis.addEventListener("resize", this.boundResize);

    await this.saveProject({ quiet: true });
    this.#registerServiceWorker();
    this.#showOnboardingIfNeeded();
    this.bridge.track("visual_programming_opened", {
      projectId: project.id,
      kind: project.kind,
      hosted: this.bridge.isHosted
    });
    return this;
  }

  getProject() {
    return this.store?.getState() ?? null;
  }

  async saveProject({ quiet = false } = {}) {
    if (!this.store || this.destroyed) return false;
    this.scheduleSave.cancel();
    this.saveState = "saving";
    this.#renderToolbar();
    try {
      await this.bridge.persistence.saveProject(this.store.getState());
      this.saveState = "saved";
      this.#renderToolbar();
      if (!quiet) this.toast.show({ title: "Project saved", message: "Your block project is available locally.", tone: "success" });
      return true;
    } catch (error) {
      this.saveState = error?.code === "storage-full" ? "storage-full" : "dirty";
      this.#renderToolbar();
      this.toast.show({
        title: error?.code === "storage-full" ? "Storage full — project not saved" : "Save failed",
        message: error.message,
        tone: "danger",
        duration: 7000
      });
      return false;
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scheduleSave.cancel();
    this.schedulePreview.cancel();
    this.scheduleTraceRender.cancel();
    this.scheduleSiteRender.cancel();
    this.unsubscribeStore?.();
    this.workspace?.destroy();
    this.siteGraph?.destroy();
    this.webRuntime.destroy();
    this.pythonRuntime.destroy();
    this.modal.destroy();
    this.toast.destroy();
    this.runtimeHost.remove();
    if (this.previewBlobUrl) {
      URL.revokeObjectURL(this.previewBlobUrl);
      this.previewBlobUrl = null;
    }
    document.removeEventListener("keydown", this.boundKeydown);
    globalThis.removeEventListener("online", this.boundOnline);
    globalThis.removeEventListener("offline", this.boundOffline);
    globalThis.removeEventListener("nexora:visual-programming:ai-proposal", this.boundAiProposal);
    globalThis.removeEventListener("beforeunload", this.boundBeforeUnload);
    globalThis.removeEventListener("resize", this.boundResize);
    this.boundResize.cancel();
  }

  #mountViews() {
    this.toolbar = new ToolbarView(this.shell.toolbar, {
      onAction: (action, data) => this.#handleToolbarAction(action, data)
    });
    this.library = new LibraryView(this.shell.library, this.registry, {
      onAddBlock: (definitionId) => this.workspace.addBlockFromLibrary(definitionId),
      onAddReusable: (payload, item) => this.#insertReusable(payload, item),
      onSelectBlock: (blockId, options) => this.#selectBlockFromOutput(blockId, options),
      requestConfirm: (options) => this.modal.confirm(options),
      onNotify: (payload) => this.toast.show(payload),
      onClose: () => this.#setPanelOpen("library", false)
    });
    this.bottom = new BottomPanelView(this.shell.bottom, {
      onAction: (action, data) => this.#handleBottomAction(action, data)
    });
    this.inspector = new InspectorView(this.shell.inspector, this.registry, {
      onInput: (blockId, inputKey, value, options) => this.#updateBlockInput(blockId, inputKey, value, options),
      onAction: (action, data) => this.#handleBlockAction(action, data),
      onClose: () => this.#setPanelOpen("inspector", false)
    });
    this.statusbar = new StatusbarView(this.shell.statusbar, {
      onAction: (action, data) => this.#handleStatusAction(action, data)
    });
    this.workspace = new WorkspaceView(this.shell.workspace, this.store, this.registry, {
      onAction: (action, data) => this.#handleWorkspaceAction(action, data),
      onBlockAdded: (definitionId) => this.library.markUsed(definitionId),
      onInput: (blockId, inputKey, value, options) => this.#updateBlockInput(blockId, inputKey, value, options),
      onNotify: (payload) => this.toast.show(payload),
      onTrack: (type, payload) => this.#track(type, payload)
    });
    this.siteGraph = new SiteGraphView(this.shell.siteGraph, {
      registry: this.registry,
      onAction: (action, data) => this.#handleSiteGraphAction(action, data)
    });
  }

  #handleStoreChange(event) {
    if (this.destroyed) return;
    this.lastHistory = event.history;

    const contentMutation = event.recorded || event.reason.startsWith("Undo:") || event.reason.startsWith("Redo:");
    if (contentMutation) {
      this.saveState = "dirty";
      const project = event.state;
      if (project.settings?.autosave) this.scheduleSave();
    }

    if (!event.derived && !event.transient && this.#syncGeneratedSource()) return;

    const project = this.store.getState();
    this.#applyProjectPreferences(project);
    this.problems = this.#collectProblems(project);
    this.#renderAll();

    const inertSourceImport = event.reason === "Import HTML source" || event.reason === "Import CSS source" || event.reason === "Import HTML and CSS source" || event.reason === "Import JavaScript source" || event.reason === "Import HTML and JavaScript source" || event.reason === "Import CSS and JavaScript source" || event.reason === "Import HTML, CSS and JavaScript source";
    // Run-gated preview: block edits never open a preview tab by default.
    // Even with the Live Preview opt-in, only an actual change in generated
    // source refreshes the tab — pure canvas moves change no output.
    const sourceChanged = this.lastSourceChanged;
    this.lastSourceChanged = false;
    if (!inertSourceImport && project.kind === "web" && project.settings?.livePreview && sourceChanged) {
      this.schedulePreview();
    }
  }

  #syncGeneratedSource() {
    const state = this.store.getState();
    const generated = [];
    for (const file of state.files) {
      const fingerprint = generationFingerprint(file);
      if (this.generationFingerprints.get(file.id) === fingerprint && file.generatedSourceMap) continue;
      const result = this.generator.generateFile(file);
      generated.push({ fileId: file.id, fingerprint, ...result });
    }
    if (!generated.length) {
      this.lastSourceChanged = false;
      return false;
    }
    const changed = generated.some((result) => {
      const file = state.files.find((candidate) => candidate.id === result.fileId);
      const nextMap = sourceMapToObject(result.sourceMap);
      return file?.generatedSource !== result.source || JSON.stringify(file?.generatedSourceMap ?? {}) !== JSON.stringify(nextMap);
    });
    for (const result of generated) {
      this.generationFingerprints.set(result.fileId, result.fingerprint);
      this.generationDiagnostics.set(result.fileId, result.diagnostics ?? []);
    }
    // Pure canvas moves regenerate identical text: report no source change so
    // Live Preview stays quiet for output-neutral edits.
    this.lastSourceChanged = changed;
    if (!changed) return false;
    this.store.mutateDerived("source-generated", (project) => {
      for (const result of generated) {
        const file = project.files.find((candidate) => candidate.id === result.fileId);
        if (file) {
          file.generatedSource = result.source;
          file.generatedSourceMap = sourceMapToObject(result.sourceMap);
        }
      }
    });
    return true;
  }

  #hydrateGeneratedSource(project) {
    this.generationFingerprints.clear();
    this.generationDiagnostics.clear();
    this.lastSourceChanged = false;
    this.problemFingerprint = "";
    this.problemCache = [];
    this.renderFingerprints.clear();
    for (const file of project.files) {
      const result = this.generator.generateFile(file);
      file.generatedSource = result.source;
      file.generatedSourceMap = sourceMapToObject(result.sourceMap);
      this.generationFingerprints.set(file.id, generationFingerprint(file));
      this.generationDiagnostics.set(file.id, result.diagnostics ?? []);
    }
  }

  #collectProblems(project) {
    const fingerprint = validationFingerprint(project);
    if (fingerprint === this.problemFingerprint) return this.problemCache;
    const output = [];
    for (const file of project.files) {
      const validation = validateFile(file, this.registry, { project }).map((item) => ({
        ...item,
        id: `${file.id}:${item.id}`,
        fileId: file.id,
        path: file.path
      }));
      const diagnostics = this.generationDiagnostics.get(file.id) ?? this.generator.generateFile(file).diagnostics;
      const generation = diagnostics.map((item, index) => ({
        id: `${file.id}:generation:${index}:${item.blockId ?? "project"}`,
        severity: item.severity ?? "error",
        code: "generation",
        message: item.message,
        suggestion: "Review this block and its connected values.",
        blockId: item.blockId ?? null,
        fileId: file.id,
        path: file.path
      }));
      output.push(...validation, ...generation);
    }
    this.problemFingerprint = fingerprint;
    this.problemCache = output;
    return output;
  }

  #renderAll() {
    const focusState = captureEditorFocus();
    const project = this.store.getState();
    const siteMode = project.kind === "web" && project.workspace?.surface === "website";
    const activeFile = getActiveFile(project);
    const activeProblems = this.problems.filter((problem) => problem.fileId === project.activeFileId);
    const selectedId = project.workspace.selectedIds.find((id) => activeFile?.blockState.nodes[id]);
    const fragment = selectedId && activeFile ? this.generator.generateBlockFragment(activeFile, selectedId) : "";
    const view = project.workspace.files[project.activeFileId] ?? { zoom: 1, panX: 0, panY: 0 };
    const siteSnapshot = siteMode ? buildSiteGraph(project) : null;
    const statusZoom = siteMode ? (project.workspace.siteGraph?.zoom ?? 1) : (view.zoom ?? 1);

    this.shell.applyLayout(project);
    this.#renderToolbar();

    const fileFingerprint = activeFile ? generationFingerprint(activeFile) : "no-file";
    const activeProblemFingerprint = compactProblemFingerprint(activeProblems);
    const libraryKey = JSON.stringify({
      projectId: project.id,
      activeFileId: project.activeFileId,
      fileFingerprint,
      selectedIds: project.workspace.selectedIds,
      files: project.files.map((file) => [file.id, file.path, file.language])
    });
    if (this.renderFingerprints.get("library") !== libraryKey) {
      this.library.render(project);
      this.renderFingerprints.set("library", libraryKey);
    }

    if (!siteMode) {
      const workspaceKey = JSON.stringify({
        projectId: project.id,
        activeFileId: project.activeFileId,
        fileFingerprint,
        selectedIds: project.workspace.selectedIds,
        view,
        grid: project.workspace.grid,
        minimap: project.workspace.minimap,
        groups: (project.workspace.groups ?? []).filter((group) => group.fileId === project.activeFileId),
        notes: (project.workspace.notes ?? []).filter((note) => note.fileId === project.activeFileId),
        problems: activeProblemFingerprint
      });
      if (this.renderFingerprints.get("workspace") !== workspaceKey) {
        this.workspace.render(project, activeProblems);
        this.renderFingerprints.set("workspace", workspaceKey);
      }
    } else {
      // Website canvas re-renders are debounced: typing into blocks would
      // otherwise rebuild hundreds of graph nodes on every keystroke. The
      // pending key marks the newest state; the scheduled pass renders it.
      const siteKey = JSON.stringify({
        projectId: project.id,
        files: project.files.map((file) => [file.id, file.path, file.language, generationFingerprint(file)]),
        siteGraph: project.workspace.siteGraph ?? {},
        activeFileId: project.activeFileId
      });
      const graphMounted = Boolean(this.shell.siteGraph?.querySelector?.("[data-site-viewport]"));
      if (this.renderFingerprints.get("site-graph") !== siteKey || !graphMounted) {
        this.renderFingerprints.set("site-graph", siteKey);
        this.pendingSiteRender = true;
        this.scheduleSiteRender();
      }
    }

    const inspectorKey = JSON.stringify({
      projectId: project.id,
      activeFileId: project.activeFileId,
      fileFingerprint,
      selectedIds: project.workspace.selectedIds,
      problems: activeProblemFingerprint,
      fragment
    });
    if (this.renderFingerprints.get("inspector") !== inspectorKey) {
      this.inspector.render({ project, problems: activeProblems, fragment });
      this.renderFingerprints.set("inspector", inspectorKey);
    }

    const bottomKey = JSON.stringify({
      projectId: project.id,
      activeFileId: project.activeFileId,
      tab: project.panels.bottomTab,
      source: activeFile?.generatedSource ?? "",
      sourceMap: activeFile?.generatedSourceMap ?? {},
      selectedIds: project.workspace.selectedIds,
      problems: compactProblemFingerprint(this.problems),
      logs: this.logs,
      executionTrace: this.executionTrace,
      runtimeStatus: this.runtimeStatus
    });
    if (this.renderFingerprints.get("bottom") !== bottomKey) {
      this.bottom.render({ project, problems: this.problems, logs: this.logs, executionTrace: this.executionTrace, runtimeStatus: this.runtimeStatus });
      this.renderFingerprints.set("bottom", bottomKey);
    }

    this.statusbar.render({
      file: activeFile,
      blockCount: activeFile ? Object.keys(activeFile.blockState.nodes).length : 0,
      selectedCount: project.workspace.selectedIds.length,
      problemCount: this.problems.length,
      errorCount: this.problems.filter((problem) => problem.severity === "error").length,
      zoom: statusZoom,
      runtimeStatus: this.runtimeStatus,
      offline: this.offline,
      surface: siteMode ? "website" : "file",
      siteFileCount: siteSnapshot?.nodes.length ?? 0,
      siteConnectionCount: siteSnapshot ? siteSnapshot.edges.length + siteSnapshot.blockEdges.length + (siteSnapshot.knowledgeEdges?.length ?? 0) : 0,
      siteMissingCount: siteSnapshot?.missing.length ?? 0
    });
    const executingBlockId = this.executionTrace.at(-1)?.blockId ?? null;
    if (!siteMode) this.workspace.highlightExecution(executingBlockId);
    restoreEditorFocus(focusState, this.root);
  }

  #flushSiteRender() {
    if (this.destroyed || !this.pendingSiteRender || !this.store) return;
    this.pendingSiteRender = false;
    const project = this.store.getState();
    if (project.kind !== "web" || project.workspace?.surface !== "website") return;
    this.siteGraph.render(project);
    if (this.fitSiteAfterRender) {
      this.fitSiteAfterRender = false;
      queueMicrotask(() => this.siteGraph.fitContent());
    }
  }

  #renderToolbar() {
    if (!this.toolbar || !this.store) return;
    this.toolbar.render({
      project: this.store.getState(),
      history: this.lastHistory,
      theme: this.bridge.getTheme(),
      saveState: this.saveState,
      runtimeStatus: this.runtimeStatus
    });
  }

  #handleToolbarAction(action, data) {
    const actions = {
      "project-manager": () => this.#openProjectManager(),
      "project-graph": () => this.#showWebsiteGraph(),
      "activate-file": () => this.#activateFile(data.fileId),
      undo: () => this.store.undo(),
      redo: () => this.store.redo(),
      "site-auto-layout": () => this.#autoLayoutSiteGraph(),
      "toggle-library": () => this.#togglePanel("library"),
      "toggle-inspector": () => this.#togglePanel("inspector"),
      "show-preview": () => {
        if (this.store.getState().kind === "python") this.#setBottomTab("console");
        else this.#openQuickPeek();
      },
      run: () => this.#runProject(),
      ai: () => this.#requestAi("open"),
      theme: () => {
        this.bridge.toggleTheme();
        this.#renderAll();
      },
      settings: () => this.#openSettings()
    };
    actions[action]?.();
  }

  #handleStatusAction(action) {
    if (action === "show-problems") this.#setBottomTab("problems");
  }

  #handleBottomAction(action, data) {
    if (action === "tab") this.#setBottomTab(data.tab);
    else if (action === "close") this.#setPanelOpen("bottom", false);
    else if (action === "copy-source") this.#copySource();
    else if (action === "download-source") {
      const file = getActiveFile(this.store.getState());
      if (file) downloadSourceFile(file);
    } else if (action === "clear-console") {
      this.logs = [];
      this.#renderAll();
    } else if (action === "clear-trace") {
      this.executionTrace = [];
      this.workspace.highlightExecution(null);
      this.#renderAll();
    } else if (action === "select-problem") this.#selectProblem(data.blockId);
    else if (action === "run-project") this.#runProject();
    else if (action === "select-source-block" || action === "select-console-block") this.#selectBlockFromOutput(data.blockId);
  }

  #handleWorkspaceAction(action, data) {
    if (["duplicate", "delete", "toggle-collapse", "toggle-disabled", "toggle-locked", "disconnect"].includes(action)) {
      this.#handleBlockAction(action, data);
      return;
    }
    if (action === "delete-selection") this.#deleteSelection(data.ids);
    else if (action === "duplicate-selection") this.#duplicateSelection(data.ids);
    else if (action === "nudge-selection") this.#nudgeSelection(data.ids, Number(data.deltaX), Number(data.deltaY));
    else if (action === "focus-library") {
      this.#setPanelOpen("library", true);
      queueMicrotask(() => this.library.focusSearch());
    } else if (action === "toggle-inspector") this.#togglePanel("inspector");
    else if (action === "delete-group") this.#deleteWorkspaceGroup(data.groupId);
    else if (action === "create-note") this.#createWorkspaceNote(data);
    else if (action === "update-note") this.#updateWorkspaceNote(data);
    else if (action === "delete-note") this.#deleteWorkspaceNote(data.noteId);
    else if (action === "templates") this.#openTemplateChooser();
  }

  #handleBlockAction(action, data) {
    const blockId = data.blockId;
    if (action === "duplicate") this.#duplicateSelection([blockId]);
    else if (action === "duplicate-selection") this.#duplicateSelection();
    else if (action === "delete") this.#deleteSelection([blockId]);
    else if (action === "delete-selection") this.#deleteSelection();
    else if (action === "disconnect") this.#disconnectBlock(blockId);
    else if (action === "disconnect-input") this.#disconnectInput(blockId, data.inputKey);
    else if (action === "toggle-collapse") this.#toggleBlockCollapse(blockId);
    else if (action === "toggle-disabled") this.#toggleBlockDisabled(blockId);
    else if (action === "toggle-locked") this.#toggleBlockLocked(blockId);
    else if (action === "align-left" || action === "align-top" || action === "distribute-vertical") this.#arrangeSelection(action);
    else if (action === "fit-selection") this.workspace.fitSelection(this.store.getState().workspace.selectedIds);
    else if (action === "create-group") this.#createGroupFromSelection();
    else if (action === "center-block") this.workspace.focusBlock(blockId, { center: true });
    else if (action === "save-my-block") this.#saveSelectionAsReusable(blockId ? [blockId] : null);
    else if (action === "rename-symbol") this.#openRenameSymbol(blockId);
    else if (action === "select-block" && blockId) this.#selectBlockFromOutput(blockId);
    else if (action === "deselect-block" && blockId) this.#deselectBlock(blockId);
    else if (action === "show-problems") this.#setBottomTab("problems");
    else if (action === "reveal-source") this.#setBottomTab("source");
    else if (action === "focus-library") {
      this.#setPanelOpen("library", true);
      queueMicrotask(() => this.library.focusSearch());
    } else if (action === "add-block" && data.definitionId) this.workspace.addBlockFromLibrary(data.definitionId);
  }

  #activateFile(fileId) {
    const project = this.store.getState();
    if (!project.files.some((file) => file.id === fileId)) return;
    if (project.activeFileId === fileId && project.workspace?.surface !== "website") return;
    this.store.mutateDerived("activate-file", (draft) => {
      draft.activeFileId = fileId;
      draft.workspace.surface = "file";
      draft.workspace.selectedIds = [];
    });
  }

  #showWebsiteGraph() {
    const project = this.store.getState();
    if (project.kind !== "web") return;
    if (project.workspace?.surface !== "website") {
      this.store.mutateDerived("show-website-graph", (draft) => {
        ensureSiteGraphWorkspace(draft);
        draft.workspace.surface = "website";
        draft.workspace.selectedIds = [];
      });
      this.#track("website_graph_opened", { projectId: project.id });
    }
    // Website pan/zoom is persisted as part of the graph workspace, so moving
    // between files and Website returns to the same visual location.
  }

  #handleSiteGraphAction(action, data = {}) {
    if (action === "open-file") this.#activateFile(data.fileId);
    else if (action === "open-block") this.#openSiteBlock(data.fileId, data.blockId);
    else if (action === "open-source") this.#openSiteFileOutput(data.fileId, "source");
    else if (action === "preview-file") this.#openSiteFileOutput(data.fileId, "preview");
    else if (action === "move-node") this.#moveSiteGraphNode(data);
    else if (action === "set-view") this.#setSiteGraphView(data);
    else if (action === "set-filter") this.#setSiteGraphFilter(data.filter);
    else if (action === "collapse-file") this.#toggleFileCollapse(data.fileId);
    else if (action === "connect-files") this.#connectProjectFiles(data.sourceFileId, data.targetFileId);
    else if (action === "disconnect-edge") this.#disconnectProjectFileReference(data.sourceFileId, data.blockId);
  }

  #openSiteFileOutput(fileId, tab) {
    const project = this.store.getState();
    const file = project.files.find((candidate) => candidate.id === fileId);
    if (!file) return;
    this.store.mutateDerived("website-output-file", (draft) => {
      draft.activeFileId = file.id;
      draft.workspace.selectedIds = [];
    });
    if (tab === "preview" && file.language === "html") {
      // Website graph preview opens the rendered page in a new browser tab.
      queueMicrotask(() => this.#runWebPreview({ quiet: true }));
    } else {
      this.#setBottomTab("source");
    }
  }

  #setSiteGraphView({ zoom, panX, panY } = {}) {
    if (![zoom, panX, panY].every(Number.isFinite)) return;
    this.store.mutateDerived("website-graph-view", (project) => {
      const graph = ensureSiteGraphWorkspace(project);
      graph.zoom = Math.max(0.25, Math.min(2, zoom));
      graph.panX = panX;
      graph.panY = panY;
    });
  }

  #openSiteBlock(fileId, blockId) {
    const project = this.store.getState();
    const file = project.files.find((candidate) => candidate.id === fileId);
    if (!file?.blockState?.nodes?.[blockId]) return;
    this.store.mutateDerived("open-website-block", (draft) => {
      draft.activeFileId = fileId;
      draft.workspace.surface = "file";
      draft.workspace.selectedIds = [blockId];
    });
    queueMicrotask(() => this.workspace.focusBlock(blockId, { center: true }));
  }

  #setSiteGraphFilter(filter) {
    if (!["all", "website", "code", "dependencies"].includes(filter)) return;
    this.store.mutateDerived("website-graph-filter", (project) => {
      ensureSiteGraphWorkspace(project).filter = filter;
    });
  }

  #toggleFileCollapse(fileId) {
    if (!fileId || !this.store.getState().files.some((file) => file.id === fileId)) return;
    this.store.mutateDerived("website-file-collapse", (project) => {
      const graph = ensureSiteGraphWorkspace(project);
      const collapsed = new Set(graph.collapsedFiles ?? []);
      if (collapsed.has(fileId)) collapsed.delete(fileId);
      else collapsed.add(fileId);
      graph.collapsedFiles = [...collapsed];
    });
  }

  #moveSiteGraphNode({ nodeType, fileId, blockId, x, y } = {}) {
    x = Number(x);
    y = Number(y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    this.store.mutateDerived("move-website-node", (project) => {
      const graph = ensureSiteGraphWorkspace(project);
      if (nodeType === "file") {
        if (!project.files.some((file) => file.id === fileId)) return;
        graph.positions[fileId] = { x, y };
      } else if (nodeType === "project-block") {
        if (!project.files.some((file) => file.id === fileId && file.blockState?.nodes?.[blockId])) return;
        graph.blockPositions[blockId] = { x, y };
      }
    });
  }

  // Website arrangement is explicit only: structural edits never move existing
  // nodes, so hand-arranged canvases stay put until Arrange is pressed.
  #autoLayoutSiteGraph() {
    let result = null;
    this.store.mutateDerived("layout-website-graph", (project) => {
      result = applySiteGraphPhysicsLayout(project, { mode: "full" });
    });
    if (result?.nodeCount) {
      // The canvas re-renders on a debounce; fit once it has the new layout.
      this.fitSiteAfterRender = true;
      this.pendingSiteRender = true;
      this.scheduleSiteRender();
      this.toast.show({
        title: "Website graph arranged",
        message: `Physics arranged ${result.nodeCount} nodes into parent, child, and sub-child branches without stacking them in columns. Manual positions otherwise never move on their own.`
      });
    }
  }

  #connectProjectFiles(sourceFileId, targetFileId) {
    const project = this.store.getState();
    const sourceFile = project.files.find((file) => file.id === sourceFileId);
    const targetFile = project.files.find((file) => file.id === targetFileId);
    if (!sourceFile || !targetFile || sourceFile.language !== "html" || !["css", "javascript"].includes(targetFile.language)) {
      this.toast.show({ title: "Files cannot connect", message: "Website connections start from an HTML file and target a CSS or JavaScript file.", tone: "warning" });
      return;
    }
    let result = null;
    this.store.execute(`Link ${targetFile.path}`, (draft) => {
      result = connectProjectFiles(draft, this.registry, sourceFileId, targetFileId);
    });
    if (result?.reason === "duplicate") {
      this.toast.show({ title: "Already connected", message: `${targetFile.path} is already referenced by ${sourceFile.path}.` });
      return;
    }
    if (result?.created) {
      this.toast.show({
        title: "External file connected",
        message: result.relationship.relation === "stylesheet"
          ? `Added <link href="${result.reference}"> to ${sourceFile.path}.`
          : `Added <script src="${result.reference}" defer> to ${sourceFile.path}.`,
        tone: "success"
      });
      this.#track("website_files_connected", { sourceFileId, targetFileId, relation: result.relationship.relation });
    }
  }

  #disconnectProjectFileReference(sourceFileId, blockId) {
    const project = this.store.getState();
    const sourceFile = project.files.find((file) => file.id === sourceFileId && file.language === "html");
    const block = sourceFile?.blockState.nodes[blockId];
    if (!block || !["html.stylesheet-link", "html.script-link"].includes(block.definitionId)) return;
    const label = block.definitionId === "html.stylesheet-link" ? "stylesheet" : "script";
    this.store.execute(`Remove ${label} reference`, (draft) => {
      const htmlFile = draft.files.find((file) => file.id === sourceFileId);
      if (!htmlFile?.blockState.nodes[blockId]) return;
      deleteBlock(htmlFile.blockState, blockId);
      pruneWebsiteBuilderState(draft);
    });
    this.toast.show({ title: "External reference removed", message: `The ${label} block was removed from ${sourceFile.path}.` });
  }

  #updateBlockInput(blockId, inputKey, value, { source = "inspector" } = {}) {
    const active = getActiveFile(this.store.getState());
    const block = active?.blockState.nodes[blockId];
    const definition = block ? this.registry.getBlock(block.definitionId) : null;
    const inputDefinition = definition?.inputs.find((item) => item.key === inputKey);
    if (!block || !inputDefinition) return;
    this.store.execute(`Change ${inputDefinition.label}`, (project) => {
      const file = getActiveFile(project);
      const target = file?.blockState.nodes[blockId];
      if (!target?.inputs[inputKey]) return;
      target.inputs[inputKey].value = value;
    }, { coalesceKey: `input:${blockId}:${inputKey}`, coalesceWindow: source === "workspace" ? 1200 : 900 });
    this.#track("block_value_changed", { blockId, inputKey, language: active.language });
  }

  #duplicateSelection(ids = null) {
    const project = this.store.getState();
    const file = getActiveFile(project);
    const selected = (ids?.length ? ids : project.workspace.selectedIds).filter((id) => file?.blockState.nodes[id]);
    if (!file || !selected.length) return;
    const payload = copyBlocks(file.blockState, selected, { language: file.language });
    let pastedRoots = [];
    this.store.execute(selected.length === 1 ? "Duplicate block" : "Duplicate blocks", (draft) => {
      const active = getActiveFile(draft);
      pastedRoots = pasteBlocks(active.blockState, payload, { offsetX: 36, offsetY: 36, targetLanguage: active.language });
      draft.workspace.selectedIds = pastedRoots;
    });
    if (pastedRoots.length) {
      this.#track("block_duplicated", { count: pastedRoots.length, language: file.language });
      queueMicrotask(() => this.workspace.focusBlock(pastedRoots[0], { center: false }));
    }
  }

  #deleteSelection(ids = null) {
    const project = this.store.getState();
    const file = getActiveFile(project);
    const selected = [...new Set(ids?.length ? ids : project.workspace.selectedIds)].filter((id) => file?.blockState.nodes[id]);
    if (!file || !selected.length) return;
    let removedCount = 0;
    this.store.execute(selected.length === 1 ? "Delete block" : "Delete blocks", (draft) => {
      const active = getActiveFile(draft);
      for (const id of selected) {
        if (!active.blockState.nodes[id]) continue;
        removedCount += deleteBlock(active.blockState, id).length;
      }
      const remaining = new Set(Object.keys(active.blockState.nodes));
      draft.workspace.groups = (draft.workspace.groups ?? [])
        .map((group) => ({ ...group, blockIds: group.blockIds.filter((id) => remaining.has(id)) }))
        .filter((group) => group.blockIds.length >= 2);
      pruneWebsiteBuilderState(draft);
      draft.workspace.selectedIds = [];
    });
    if (removedCount) this.#track("block_deleted", { count: removedCount, language: file.language });
  }

  #disconnectBlock(blockId) {
    const file = getActiveFile(this.store.getState());
    const block = file?.blockState.nodes[blockId];
    const placement = block ? findPlacement(file.blockState, blockId) : null;
    if (!block || !placement || placement.type === "root") {
      this.toast.show({ title: "Already detached", message: "This block is already a workspace root." });
      return;
    }
    this.store.execute("Disconnect block", (project) => {
      const active = getActiveFile(project);
      const target = active.blockState.nodes[blockId];
      disconnectToRoot(active.blockState, blockId, { x: Math.max(0, target.x + 44), y: Math.max(0, target.y + 44) });
      project.workspace.selectedIds = [blockId];
    });
    this.#track("block_disconnected", { blockId, language: file.language });
  }

  #disconnectInput(blockId, inputKey) {
    const file = getActiveFile(this.store.getState());
    const parent = file?.blockState.nodes[blockId];
    const sourceId = parent?.inputs?.[inputKey]?.blockId;
    if (!file || !parent || !sourceId || !file.blockState.nodes[sourceId]) return;
    this.store.execute("Disconnect value block", (project) => {
      const active = getActiveFile(project);
      const target = active.blockState.nodes[blockId];
      const source = active.blockState.nodes[sourceId];
      disconnectToRoot(active.blockState, sourceId, { x: Math.max(0, target.x + 320), y: Math.max(0, target.y + 32) });
      source.x = Math.max(0, target.x + 320);
      source.y = Math.max(0, target.y + 32);
      project.workspace.selectedIds = [sourceId];
    });
    this.#track("block_disconnected", { blockId: sourceId, targetId: blockId, mode: "input", language: file.language });
  }

  #toggleBlockCollapse(blockId) {
    const file = getActiveFile(this.store.getState());
    const block = file?.blockState.nodes[blockId];
    if (!block) return;
    this.store.execute(block.collapsed ? "Expand block" : "Collapse block", (project) => {
      const target = getActiveFile(project)?.blockState.nodes[blockId];
      if (target) target.collapsed = !target.collapsed;
    });
  }

  #toggleBlockDisabled(blockId) {
    const file = getActiveFile(this.store.getState());
    const block = file?.blockState.nodes[blockId];
    if (!block) return;
    this.store.execute(block.disabled ? "Enable block" : "Disable block", (project) => {
      const target = getActiveFile(project)?.blockState.nodes[blockId];
      if (target) target.disabled = !target.disabled;
    });
  }

  #createWorkspaceNote({ x = 0, y = 0 } = {}) {
    const file = getActiveFile(this.store.getState());
    if (!file) return;
    const noteId = createId("note");
    this.store.execute("Add canvas note", (project) => {
      project.workspace.notes ??= [];
      project.workspace.notes.push({ id: noteId, fileId: file.id, text: "New note", x: Math.round(x), y: Math.round(y) });
    });
    queueMicrotask(() => this.workspace.focusNote?.(noteId));
  }

  #updateWorkspaceNote({ noteId, text } = {}) {
    if (!noteId) return;
    this.store.execute("Edit canvas note", (project) => {
      const note = (project.workspace.notes ?? []).find((item) => item.id === noteId);
      if (note) note.text = String(text ?? "").slice(0, 100000);
    }, { coalesceKey: `note:${noteId}`, coalesceWindow: 1200 });
  }

  #deleteWorkspaceNote(noteId) {
    if (!noteId) return;
    this.store.execute("Delete canvas note", (project) => {
      project.workspace.notes = (project.workspace.notes ?? []).filter((item) => item.id !== noteId);
    });
  }

  #createGroupFromSelection() {
    const project = this.store.getState();
    const file = getActiveFile(project);
    const ids = project.workspace.selectedIds.filter((id) => file?.blockState.nodes[id] && findPlacement(file.blockState, id)?.type === "root");
    if (!file || ids.length < 2) {
      this.toast.show({ title: "Select root stacks", message: "Choose at least two root stacks before creating a frame." });
      return;
    }
    const layer = this.modal.open({
      title: "Create group frame",
      subtitle: "Frames organize related root stacks without changing generated source.",
      body: `<label class="nx-field"><span class="nx-field__label"><span>Frame name</span></span><input class="nx-input" type="text" maxlength="80" value="Group" data-group-name></label>`,
      footer: `<button class="nx-btn nx-btn--ghost" type="button" data-modal-close>Cancel</button><button class="nx-btn nx-btn--primary" type="button" data-group-create>Create frame</button>`,
      size: "small"
    });
    const input = layer.querySelector("[data-group-name]");
    const submit = () => {
      const name = String(input?.value ?? "").trim();
      if (!name) { input?.focus(); return; }
      this.store.execute("Create group frame", (draft) => {
        draft.workspace.groups ??= [];
        draft.workspace.groups.push({
          id: createId("group"),
          fileId: file.id,
          name,
          blockIds: [...new Set(ids)],
          createdAt: new Date().toISOString()
        });
      });
      this.modal.close();
      this.toast.show({ title: "Frame created", message: `${name} groups ${ids.length} root stacks.`, tone: "success" });
    };
    layer.querySelector("[data-group-create]")?.addEventListener("click", submit);
    input?.addEventListener("keydown", (event) => { if (event.key === "Enter") submit(); });
    queueMicrotask(() => input?.select());
  }

  #deleteWorkspaceGroup(groupId) {
    if (!groupId) return;
    const group = (this.store.getState().workspace.groups ?? []).find((item) => item.id === groupId);
    if (!group) return;
    this.store.execute("Remove group frame", (project) => {
      project.workspace.groups = (project.workspace.groups ?? []).filter((item) => item.id !== groupId);
    });
    this.toast.show({ title: "Frame removed", message: `${group.name} was removed. Blocks were not deleted.` });
  }

  #saveSelectionAsReusable(ids = null) {
    const project = this.store.getState();
    const file = getActiveFile(project);
    const selected = (ids?.length ? ids : project.workspace.selectedIds).filter((id) => file?.blockState.nodes[id]);
    if (!file || !selected.length) {
      this.toast.show({ title: "Nothing selected", message: "Select one or more blocks before saving a reusable flow." });
      return;
    }
    let payload;
    try {
      payload = copyBlocks(file.blockState, selected, { language: file.language });
    } catch (error) {
      this.toast.show({ title: "Could not save selection", message: error.message, tone: "danger" });
      return;
    }
    const rootNodes = payload.roots.map((id) => payload.nodes[id]).filter(Boolean);
    const minX = rootNodes.length ? Math.min(...rootNodes.map((node) => Number(node.x) || 0)) : 0;
    const minY = rootNodes.length ? Math.min(...rootNodes.map((node) => Number(node.y) || 0)) : 0;
    for (const node of Object.values(payload.nodes)) {
      node.x = (Number(node.x) || 0) - minX;
      node.y = (Number(node.y) || 0) - minY;
    }
    const defaultName = selected.length === 1
      ? `${this.registry.getBlock(file.blockState.nodes[selected[0]].definitionId)?.displayName ?? "Block"} flow`
      : `Reusable flow (${selected.length} roots)`;
    const layer = this.modal.open({
      title: "Save to My Blocks",
      subtitle: "Reuse this selection in other files of the same language.",
      body: `<label class="nx-field"><span class="nx-field__label"><span>Name</span><span class="nx-field__hint">${escapeHtml(file.language)}</span></span><input class="nx-input" type="text" maxlength="80" value="${escapeAttribute(defaultName)}" data-reusable-name></label>`,
      footer: `<button class="nx-btn nx-btn--ghost" type="button" data-modal-close>Cancel</button><button class="nx-btn nx-btn--primary" type="button" data-reusable-save>${icon("package")} Save</button>`,
      size: "small"
    });
    const input = layer.querySelector("[data-reusable-name]");
    const submit = () => {
      const name = String(input?.value ?? "").trim();
      if (!name) { input?.focus(); return; }
      const item = this.library.saveReusable({ name, language: file.language, payload });
      this.modal.close();
      this.toast.show({ title: "Saved to My Blocks", message: `${item.name} can now be inserted from the Block Library.`, tone: "success" });
      this.#setPanelOpen("library", true);
      queueMicrotask(() => this.library.showMyBlocks());
    };
    layer.querySelector("[data-reusable-save]")?.addEventListener("click", submit);
    input?.addEventListener("keydown", (event) => { if (event.key === "Enter") submit(); });
  }

  #insertReusable(payload, item) {
    const project = this.store.getState();
    const file = getActiveFile(project);
    if (!file) return;
    if (item?.language && item.language !== file.language) {
      this.toast.show({ title: "Incompatible My Block", message: `This reusable flow is ${item.language.toUpperCase()} and cannot be inserted into ${file.language.toUpperCase()}.`, tone: "danger" });
      return;
    }
    const center = this.workspace.getCanvasCenter();
    let roots = [];
    try {
      this.store.execute("Insert My Block", (draft) => {
        const active = getActiveFile(draft);
        roots = pasteBlocks(active.blockState, payload, {
          offsetX: Math.round(center.x - 130),
          offsetY: Math.round(center.y - 40),
          targetLanguage: active.language
        });
        draft.workspace.selectedIds = roots;
      });
    } catch (error) {
      this.toast.show({ title: "Could not insert My Block", message: error.message, tone: "danger" });
      return;
    }
    if (roots.length) {
      queueMicrotask(() => this.workspace.fitSelection(roots));
      this.toast.show({ title: "My Block inserted", message: `${item?.name ?? "Reusable flow"} added as ${roots.length} root${roots.length === 1 ? "" : "s"}.`, tone: "success" });
    }
  }

  #openRenameSymbol(blockId) {
    const project = this.store.getState();
    const file = getActiveFile(project);
    const block = file?.blockState.nodes[blockId];
    const target = symbolTargetForBlock(block);
    if (!file || !target) {
      this.toast.show({ title: "No symbol to rename", message: "This block does not expose a renameable variable or function reference." });
      return;
    }
    const layer = this.modal.open({
      title: `Rename ${target.kind}`,
      subtitle: `Update matching declarations and references in ${file.language.toUpperCase()} files.`,
      body: `<div class="nx-form-stack"><div class="nx-doc-item"><div class="nx-doc-item__label">Current name</div><div class="nx-doc-item__value nx-mono">${escapeHtml(target.name)}</div></div><label class="nx-field"><span class="nx-field__label"><span>New name</span></span><input class="nx-input nx-mono" type="text" maxlength="80" value="${escapeAttribute(target.name)}" data-symbol-name></label><p class="nx-micro">Only structurally-known symbol references are changed; raw code expressions are left untouched.</p></div>`,
      footer: `<button class="nx-btn nx-btn--ghost" type="button" data-modal-close>Cancel</button><button class="nx-btn nx-btn--primary" type="button" data-symbol-rename>Rename references</button>`,
      size: "small"
    });
    const input = layer.querySelector("[data-symbol-name]");
    const submit = () => {
      const name = String(input?.value ?? "").trim();
      if (!isValidIdentifier(name, file.language)) {
        this.toast.show({ title: "Invalid identifier", message: `“${name}” is not a valid ${file.language} name.`, tone: "danger" });
        input?.focus();
        return;
      }
      if (name === target.name) { this.modal.close(); return; }
      let changed = 0;
      this.store.execute(`Rename ${target.kind}`, (draft) => {
        changed = renameProjectSymbol(draft, file.id, { kind: target.kind, oldName: target.name, newName: name });
      });
      this.modal.close();
      this.toast.show({ title: "Symbol renamed", message: `Updated ${changed} structured reference${changed === 1 ? "" : "s"}.`, tone: "success" });
    };
    layer.querySelector("[data-symbol-rename]")?.addEventListener("click", submit);
    input?.addEventListener("keydown", (event) => { if (event.key === "Enter") submit(); });
    queueMicrotask(() => { input?.select(); });
  }

  #toggleBlockLocked(blockId) {
    const file = getActiveFile(this.store.getState());
    const block = file?.blockState.nodes[blockId];
    if (!block) return;
    this.store.execute(block.locked ? "Unlock block position" : "Lock block position", (project) => {
      const target = getActiveFile(project)?.blockState.nodes[blockId];
      if (target) target.locked = !target.locked;
    });
  }

  #arrangeSelection(action) {
    const state = this.store.getState();
    const file = getActiveFile(state);
    if (!file) return;
    const ids = state.workspace.selectedIds.filter((id) => {
      const node = file.blockState.nodes[id];
      return node && !node.locked && findPlacement(file.blockState, id)?.type === "root";
    });
    if (ids.length < 2) {
      this.toast.show({ title: "Select movable roots", message: "Choose at least two unlocked root stacks to arrange." });
      return;
    }
    this.store.execute(action === "align-left" ? "Align blocks left" : action === "align-top" ? "Align blocks top" : "Distribute blocks vertically", (project) => {
      const active = getActiveFile(project);
      const nodes = ids.map((id) => active.blockState.nodes[id]).filter(Boolean);
      if (action === "align-left") {
        const x = Math.min(...nodes.map((node) => node.x));
        for (const node of nodes) node.x = x;
      } else if (action === "align-top") {
        const y = Math.min(...nodes.map((node) => node.y));
        for (const node of nodes) node.y = y;
      } else {
        const ordered = [...nodes].sort((a, b) => a.y - b.y || a.x - b.x);
        const first = ordered[0].y;
        const last = ordered.at(-1).y;
        const step = ordered.length > 1 ? (last - first) / (ordered.length - 1) : 0;
        ordered.forEach((node, index) => { node.y = Math.round(first + step * index); });
      }
      reorderRootsByPosition(active.blockState);
    });
  }

  #nudgeSelection(ids, deltaX, deltaY) {
    const file = getActiveFile(this.store.getState());
    const selected = (ids?.length ? ids : this.store.getState().workspace.selectedIds).filter((id) => file?.blockState.nodes[id]);
    if (!file || !selected.length || (!deltaX && !deltaY)) return;
    this.store.execute("Move selected blocks", (project) => {
      const active = getActiveFile(project);
      moveRoots(active.blockState, selected.filter((id) => !active.blockState.nodes[id]?.locked), deltaX, deltaY, { snap: project.workspace.snap, gridSize: WORKSPACE_GRID });
    });
  }

  #copySelection() {
    const project = this.store.getState();
    const file = getActiveFile(project);
    const selected = project.workspace.selectedIds.filter((id) => file?.blockState.nodes[id]);
    if (!file || !selected.length) return false;
    this.blockClipboard = copyBlocks(file.blockState, selected, { language: file.language });
    const text = JSON.stringify({ type: INTERNAL_CLIPBOARD_TYPE, payload: this.blockClipboard });
    navigator.clipboard?.writeText(text).catch(() => {});
    this.toast.show({ title: "Blocks copied", message: `${selected.length} selected block${selected.length === 1 ? "" : "s"} copied.` });
    return true;
  }

  async #pasteSelection() {
    let payload = this.blockClipboard;
    if (!payload && navigator.clipboard?.readText) {
      try {
        const raw = await navigator.clipboard.readText();
        const parsed = JSON.parse(raw);
        if (parsed?.type === INTERNAL_CLIPBOARD_TYPE) payload = parsed.payload;
      } catch {
        // System clipboard access can be blocked; internal clipboard remains the fallback.
      }
    }
    if (!payload) {
      this.toast.show({ title: "Nothing to paste", message: "Copy one or more blocks first." });
      return;
    }
    let roots = [];
    try {
      this.store.execute("Paste blocks", (project) => {
        const file = getActiveFile(project);
        roots = pasteBlocks(file.blockState, payload, { offsetX: 48, offsetY: 48, targetLanguage: file.language });
        project.workspace.selectedIds = roots;
      });
      if (roots.length) {
        this.#track("block_pasted", { count: roots.length, language: getActiveFile(this.store.getState())?.language });
        queueMicrotask(() => this.workspace.focusBlock(roots[0], { center: false }));
      }
    } catch (error) {
      this.toast.show({ title: "Paste failed", message: error.message, tone: "danger" });
    }
  }

  #setPanelOpen(panel, open) {
    const key = panel === "library" ? "libraryOpen" : panel === "inspector" ? "inspectorOpen" : "bottomOpen";
    this.store.mutateDerived(`panel-${panel}`, (project) => {
      if (this.mobileLayout && open) {
        project.panels.libraryOpen = false;
        project.panels.inspectorOpen = false;
        project.panels.bottomOpen = false;
      }
      project.panels[key] = Boolean(open);
    });
  }

  #togglePanel(panel) {
    const project = this.store.getState();
    const key = panel === "library" ? "libraryOpen" : panel === "inspector" ? "inspectorOpen" : "bottomOpen";
    this.#setPanelOpen(panel, !project.panels[key]);
  }

  #setBottomTab(tab) {
    const allowed = new Set(["source", "console", "trace", "problems"]);
    const nextTab = allowed.has(tab) ? tab : "source";
    this.store.mutateDerived("bottom-tab", (draft) => {
      if (this.mobileLayout) {
        draft.panels.libraryOpen = false;
        draft.panels.inspectorOpen = false;
      }
      draft.panels.bottomOpen = true;
      draft.panels.bottomTab = nextTab;
    });
  }

  #resizePanel(type, value) {
    const key = type === "library" ? "libraryWidth" : type === "inspector" ? "inspectorWidth" : "bottomHeight";
    this.store.mutateDerived(`resize-${type}`, (project) => {
      project.panels[key] = Math.round(value);
    });
  }

  async #runProject() {
    const project = this.store.getState();
    const errors = this.problems.filter((problem) => problem.severity === "error");
    if (errors.length) {
      this.#setBottomTab("problems");
      this.toast.show({ title: "Resolve validation errors", message: `${errors.length} error${errors.length === 1 ? "" : "s"} must be fixed before running.`, tone: "danger" });
      return;
    }
    this.logs = [];
    this.executionTrace = [];
    this.workspace.highlightExecution(null);
    this.#track("project_run", { projectId: project.id, kind: project.kind });
    if (project.kind === "python") {
      this.#setBottomTab("console");
      queueMicrotask(() => this.#runPython());
    } else {
      queueMicrotask(() => this.#runWebPreview());
    }
  }

  #runWebPreview({ quiet = false } = {}) {
    const project = this.store.getState();
    if (project.kind !== "web") return;
    this.pythonRuntime.stop();
    this.runtimeStatus = "running";
    this.#appendLog("info", "Starting isolated web preview…");
    // Hidden bridge iframe keeps Console and Trace streaming; the visible
    // preview opens in a separate browser tab on every Run.
    if (this.webBridgeFrame instanceof HTMLIFrameElement) {
      this.webRuntime.run(project, this.webBridgeFrame, (message) => this.#handleWebRuntimeMessage(message), { trace: !quiet });
    }
    this.#renderPreviewTab(project, { focus: !quiet });
    this.#renderAll();
    if (!quiet) this.toast.show({ title: "Preview updated", message: "Preview opened in a new browser tab.", tone: "success" });
  }

  #renderPreviewTab(project, { focus = true } = {}) {
    let shell;
    try {
      shell = buildPreviewShell({
        title: `Preview · ${project.metadata?.name ?? "Untitled Project"}`,
        documentSource: buildWebDocument(project, { bridge: false })
      });
    } catch (error) {
      console.warn("Unable to build the standalone preview document.", error);
      return;
    }
    // Blob navigation (not document.write): the popup gets a real Document,
    // so nested frames load reliably. One live blob URL at a time — the
    // previous tab has already navigated away when it is revoked.
    const previousUrl = this.previewBlobUrl;
    let nextUrl = null;
    let popup = null;
    try {
      nextUrl = URL.createObjectURL(new Blob([shell], { type: "text/html;charset=utf-8" }));
      popup = globalThis.open(nextUrl, "nexora-preview");
    } catch {
      popup = null;
    }
    if (!popup) {
      if (nextUrl) URL.revokeObjectURL(nextUrl);
      this.toast.show({ title: "Preview blocked", message: "Allow pop-ups for this page to open the standalone preview tab.", tone: "warning" });
      return;
    }
    this.previewBlobUrl = nextUrl;
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    try {
      if (focus) popup.focus?.();
    } catch (error) {
      console.warn("Unable to focus the standalone preview tab.", error);
    }
  }

  #runPython() {
    const project = this.store.getState();
    if (project.kind !== "python") return;
    const file = project.files.find((candidate) => candidate.language === "python") ?? getActiveFile(project);
    if (!file) return;
    this.webRuntime.stop();
    this.runtimeStatus = "loading";
    this.#appendLog("info", "Loading the isolated browser Python runtime…");
    this.pythonRuntime.run(file.generatedSource, {
      runtimeUrl: project.settings.pythonRuntimeUrl,
      sourceMap: file.generatedSourceMap,
      trace: true,
      onMessage: (message) => this.#handlePythonRuntimeMessage(message)
    });
    this.#renderAll();
  }

  #handleWebRuntimeMessage(message) {
    if (message.type === "trace") {
      this.#recordExecutionTrace(message.blockId);
      return;
    }
    if (message.type === "console") {
      this.#appendLog(message.level ?? "log", (message.args ?? []).join(" "));
    } else if (message.type === "error") {
      this.runtimeStatus = "error";
      const project = this.store.getState();
      const jsFile = message.projectFile
        ? project.files.find((file) => file.language === "javascript" && file.path === message.projectFile)
        : project.files.find((file) => file.language === "javascript");
      const blockId = findMappedBlock(jsFile, Number(message.sourceLine), Number(message.column));
      this.#appendLog("error", message.message ?? "Unknown web runtime error.", { blockId });
      this.#track("runtime_error", { kind: "web", message: String(message.message ?? "").slice(0, 180), blockId });
    } else if (message.type === "ready") {
      this.runtimeStatus = "ready";
      this.#appendLog("info", `Preview ready${message.title ? ` · ${message.title}` : ""}.`);
    } else if (message.type === "boot") {
      this.runtimeStatus = "running";
    }
    this.#renderAll();
  }

  #handlePythonRuntimeMessage(message) {
    if (message.type === "trace") {
      this.#recordExecutionTrace(message.blockId);
      return;
    }
    if (message.type === "loading") this.runtimeStatus = "loading";
    else if (message.type === "ready") {
      this.runtimeStatus = "running";
      this.#appendLog("info", "Python runtime ready.");
    } else if (message.type === "stdout") this.#appendLog("log", message.text ?? "");
    else if (message.type === "stdin") this.#appendLog("info", message.message ?? "Python is waiting for input.");
    else if (message.type === "stderr") this.#appendLog("warn", message.text ?? "");
    else if (message.type === "complete") {
      this.runtimeStatus = "ready";
      if (message.result) this.#appendLog("log", message.result);
      this.#appendLog("info", `Execution completed${Number.isFinite(message.durationMs) ? ` in ${message.durationMs} ms` : ""}.`);
    } else if (message.type === "error") {
      this.runtimeStatus = "error";
      const project = this.store.getState();
      const file = project.files.find((candidate) => candidate.language === "python") ?? getActiveFile(project);
      const line = extractPythonRuntimeLine(message.message);
      const blockId = findMappedBlock(file, line, 0);
      this.#appendLog("error", message.message ?? "Unknown Python runtime error.", { blockId });
      this.#track("runtime_error", { kind: "python", message: String(message.message ?? "").slice(0, 180), blockId });
    }
    this.#renderAll();
  }

  #recordExecutionTrace(blockId) {
    if (!blockId) return;
    const project = this.store.getState();
    const file = project.files.find((candidate) => candidate.blockState.nodes[blockId]);
    const block = file?.blockState.nodes[blockId];
    const label = block ? this.registry.getBlock(block.definitionId)?.displayName ?? block.definitionId : blockId;
    const last = this.executionTrace.at(-1);
    if (last?.blockId === blockId) {
      last.count += 1;
    } else {
      this.executionTrace.push({ blockId, fileId: file?.id ?? null, label, count: 1, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) });
      if (this.executionTrace.length > 500) this.executionTrace.splice(0, this.executionTrace.length - 500);
    }
    if (file?.id === project.activeFileId) this.workspace.highlightExecution(blockId);
    this.scheduleTraceRender();
  }

  #stopRuntime() {
    this.webRuntime.stop();
    this.pythonRuntime.stop();
    this.schedulePreview.cancel();
    this.runtimeStatus = "stopped";
    this.#appendLog("info", "Execution stopped.");
    this.#renderAll();
  }

  #appendLog(level, message, { blockId = null } = {}) {
    const normalized = String(message ?? "").trim();
    if (!normalized) return;
    this.logs.push({
      level,
      message: normalized,
      blockId,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    });
    if (this.logs.length > 300) this.logs.splice(0, this.logs.length - 300);
  }

  async #copySource() {
    const file = getActiveFile(this.store.getState());
    if (!file) return;
    try {
      await navigator.clipboard.writeText(file.generatedSource ?? "");
      this.toast.show({ title: "Source copied", message: `${file.path} copied to the clipboard.`, tone: "success" });
    } catch {
      this.toast.show({ title: "Clipboard unavailable", message: "Use the download action instead.", tone: "warning" });
    }
  }

  #openQuickPeek() {
    // Eye button: instant in-app snapshot of the current generated output.
    // Unlike Run, this never validates, never clears logs/trace, and never
    // touches runtime status — it is a glance, not an execution.
    const project = this.store.getState();
    if (project.kind !== "web") return;
    let documentSource;
    try {
      documentSource = buildWebDocument(project, { bridge: false });
    } catch (error) {
      this.toast.show({ title: "Preview unavailable", message: error.message, tone: "danger" });
      return;
    }
    const layer = this.modal.open({
      title: "Quick peek",
      subtitle: "Snapshot of the current blocks — press Run to execute with console and trace.",
      body: `<iframe class="nx-peek-frame" title="Quick preview snapshot" sandbox="allow-scripts allow-forms" referrerpolicy="no-referrer"></iframe>`,
      footer: `<button class="nx-btn nx-btn--ghost" type="button" data-modal-close>Close</button><button class="nx-btn nx-btn--primary" type="button" data-peek-run>Run this project</button>`,
      size: "wide"
    });
    const frame = layer.querySelector(".nx-peek-frame");
    if (frame instanceof HTMLIFrameElement) frame.srcdoc = documentSource;
    layer.querySelector("[data-peek-run]")?.addEventListener("click", () => {
      this.modal.close();
      this.#runProject();
    });
  }

  #selectBlockFromOutput(blockId, { reveal = false } = {}) {
    if (!blockId) return;
    const project = this.store.getState();
    const file = project.files.find((candidate) => candidate.blockState.nodes[blockId]);
    if (!file) return;
    this.store.mutateDerived("select-source-block", (draft) => {
      draft.activeFileId = file.id;
      draft.workspace.selectedIds = [blockId];
      if (this.mobileLayout) { draft.panels.libraryOpen = false; draft.panels.bottomOpen = false; }
      draft.panels.inspectorOpen = true;
    });
    // Outline clicks should also pan the canvas to the block, not just select it.
    queueMicrotask(() => this.workspace.focusBlock(blockId, { center: reveal }));
  }

  #selectProblem(blockId) {
    const problem = this.problems.find((item) => item.blockId === blockId) ?? this.problems[0];
    if (!problem) return;
    this.store.mutateDerived("select-problem", (project) => {
      if (problem.fileId) project.activeFileId = problem.fileId;
      project.workspace.selectedIds = problem.blockId ? [problem.blockId] : [];
      if (this.mobileLayout) { project.panels.libraryOpen = false; project.panels.bottomOpen = false; }
      project.panels.inspectorOpen = true;
    });
    if (problem.blockId) queueMicrotask(() => this.workspace.focusBlock(problem.blockId));
  }

  #deselectBlock(blockId) {
    if (!blockId) return;
    this.store.mutateDerived("deselect-block", (project) => {
      project.workspace.selectedIds = project.workspace.selectedIds.filter((id) => id !== blockId);
    });
  }

  #handleAiProposal(rawProposal) {
    const proposal = normalizeAiProposal(rawProposal, this.store?.getState());
    if (!proposal) return;
    const preview = proposal.changes.map((change) => {
      const file = this.store.getState().files.find((candidate) => candidate.id === change.fileId);
      const block = file?.blockState.nodes[change.blockId];
      const definition = block ? this.registry.getBlock(block.definitionId) : null;
      const label = definition?.displayName ?? change.blockId;
      if (change.type === "set-input") return `${label}: ${change.inputKey} → ${String(change.value).slice(0, 80)}`;
      if (change.type === "set-position") return `${label}: move to ${Math.round(change.x)}, ${Math.round(change.y)}`;
      if (change.type === "set-disabled") return `${label}: ${change.value ? "disable" : "enable"}`;
      if (change.type === "set-locked") return `${label}: ${change.value ? "lock" : "unlock"}`;
      return `${label}: ${change.type}`;
    });
    const layer = this.modal.open({
      title: proposal.title,
      subtitle: "AI changes are previews until you explicitly apply them.",
      body: `<div class="nx-form-stack">${proposal.summary ? `<p class="nx-dialog-message">${escapeHtml(proposal.summary)}</p>` : ""}<div class="nx-ai-proposal-list">${preview.map((text) => `<div class="nx-ai-proposal-change">${icon("sparkle")}<span>${escapeHtml(text)}</span></div>`).join("")}</div><p class="nx-micro">Applying this proposal creates one undoable history step. Raw expressions outside these structured changes are not modified.</p></div>`,
      footer: `<button class="nx-btn nx-btn--ghost" type="button" data-modal-close>Reject</button><button class="nx-btn nx-btn--primary" type="button" data-ai-proposal-apply>Apply ${proposal.changes.length} change${proposal.changes.length === 1 ? "" : "s"}</button>`,
      size: "small"
    });
    layer.querySelector("[data-ai-proposal-apply]")?.addEventListener("click", () => {
      let applied = 0;
      this.store.execute(`AI proposal: ${proposal.title}`, (project) => {
        for (const change of proposal.changes) {
          const file = project.files.find((candidate) => candidate.id === change.fileId);
          const block = file?.blockState.nodes[change.blockId];
          if (!file || !block) continue;
          if (change.type === "set-input") {
            if (!block.inputs?.[change.inputKey]) continue;
            block.inputs[change.inputKey].value = change.value;
          } else if (change.type === "set-position") {
            if (block.locked) continue;
            block.x = change.x;
            block.y = change.y;
            reorderRootsByPosition(file.blockState);
          } else if (change.type === "set-disabled") block.disabled = Boolean(change.value);
          else if (change.type === "set-locked") block.locked = Boolean(change.value);
          else continue;
          applied += 1;
        }
      });
      this.modal.close();
      this.toast.show({ title: "AI proposal applied", message: `${applied} structured change${applied === 1 ? "" : "s"} applied. Undo restores the previous state.`, tone: "success" });
      this.#track("ai_proposal_applied", { count: applied, title: proposal.title });
    });
  }

  #requestAi(action, blockId = null) {
    const project = this.store.getState();
    const file = getActiveFile(project);
    const selectedId = blockId ?? project.workspace.selectedIds[0] ?? null;
    const selectedBlock = selectedId ? file?.blockState.nodes[selectedId] : null;
    const definition = selectedBlock ? this.registry.getBlock(selectedBlock.definitionId) : null;
    const context = {
      project: {
        id: project.id,
        name: project.metadata.name,
        kind: project.kind,
        language: file?.language,
        activeFile: file?.path
      },
      selectedBlock: selectedBlock ? {
        id: selectedBlock.id,
        definitionId: selectedBlock.definitionId,
        displayName: definition?.displayName,
        values: Object.fromEntries(Object.entries(selectedBlock.inputs ?? {}).map(([key, input]) => [key, input.value]))
      } : null,
      generatedCode: file?.generatedSource ?? "",
      errors: this.problems.filter((problem) => problem.fileId === file?.id).map(({ severity, code, message, blockId: issueBlockId }) => ({ severity, code, message, blockId: issueBlockId })),
      workspace: {
        selectedIds: project.workspace.selectedIds,
        blockCount: file ? Object.keys(file.blockState.nodes).length : 0
      }
    };
    const result = this.bridge.requestAi(context, action);
    this.#track("ai_help_requested", { action, language: file?.language, blockDefinitionId: definition?.id ?? null });
    if (!result.handled) {
      this.modal.open({
        title: "NEXORA AI handoff ready",
        subtitle: "No host AI Dock is connected in standalone mode.",
        body: `<div class="nx-form-stack">
          <p class="nx-dialog-message">The app dispatched <span class="nx-mono">nexora:visual-programming:ai</span> with the current project, selected block, generated code, validation errors, and workspace context. Connect this event to the existing NEXORA AI Dock during integration. The Dock can return a safe, reviewable proposal with <span class="nx-mono">nexora:visual-programming:ai-proposal</span>.</p>
          <pre class="nx-code-fragment">${escapeHtml(JSON.stringify({ action, project: context.project, selectedBlock: context.selectedBlock, errorCount: context.errors.length }, null, 2))}</pre>
        </div>`,
        footer: `<button class="nx-btn nx-btn--primary" type="button" data-modal-close>Done</button>`,
        size: "small"
      });
    }
  }

  async #openProjectManager() {
    const project = this.store.getState();
    let saved = [];
    try {
      saved = await this.bridge.persistence.listProjects?.() ?? [];
    } catch {
      saved = [];
    }
    const body = `<div class="nx-project-manager-grid">
      <div class="nx-project-actions">
        <div class="nx-project-manager-label">Create & tools</div>
        <button class="nx-btn nx-btn--primary nx-btn--sm nx-btn--block" type="button" data-project-action="new-web">${icon("plus")} New web project</button>
        <button class="nx-btn nx-btn--sm nx-btn--block" type="button" data-project-action="new-python">${icon("python")} New Python project</button>
        <button class="nx-btn nx-btn--sm nx-btn--block" type="button" data-project-action="templates">${icon("layout")} Choose template</button>
        <button class="nx-btn nx-btn--sm nx-btn--block" type="button" data-project-action="duplicate-project">${icon("duplicate")} Duplicate current</button>
        <button class="nx-btn nx-btn--sm nx-btn--block" type="button" data-project-action="import">${icon("import")} Import NEXORA project</button>
        <button class="nx-btn nx-btn--sm nx-btn--block" type="button" data-project-action="import-source">${icon("file-code")} Import source files</button>
        <button class="nx-btn nx-btn--sm nx-btn--block" type="button" data-project-action="export-project">${icon("export")} Export block JSON</button>
        <button class="nx-btn nx-btn--sm nx-btn--block" type="button" data-project-action="export-source">${icon("download")} Export source ZIP</button>
      </div>
      <section class="nx-project-saved-section">
        <div class="nx-library-section-label"><span>Saved projects</span><span>${saved.length}</span></div>
        <div class="nx-saved-projects">
          ${saved.length ? saved.map((item) => savedProjectCard(item, project.id)).join("") : `<p class="nx-dialog-message">No saved projects yet. This project will appear here after autosave.</p>`}
        </div>
      </section>
    </div>`;
    const layer = this.modal.open({
      title: "Visual Programming Projects",
      subtitle: "Open, rename, delete, import, or export projects.",
      body,
      footer: `<button class="nx-btn nx-btn--primary nx-btn--sm" type="button" data-project-action="save">${icon("save")} Save now</button>`
    });
    layer.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const cardAction = target?.closest("[data-project-card-action]");
      if (cardAction instanceof HTMLElement) {
        const projectId = cardAction.dataset.projectId;
        if (cardAction.dataset.projectCardAction === "rename") this.#renameSavedProject(projectId);
        else if (cardAction.dataset.projectCardAction === "delete") this.#deleteSavedProject(projectId);
        return;
      }
      const open = target?.closest("[data-open-project]");
      if (open instanceof HTMLElement) {
        this.#openSavedProject(open.dataset.openProject);
        return;
      }
      const action = target?.closest("[data-project-action]");
      if (!(action instanceof HTMLElement)) return;
      const value = action.dataset.projectAction;
      if (value === "new-web") this.#replaceWithProject(createBlankProject("web"), { saveCurrent: true });
      else if (value === "new-python") this.#replaceWithProject(createBlankProject("python"), { saveCurrent: true });
      else if (value === "templates") this.#openTemplateChooser();
      else if (value === "duplicate-project") this.#duplicateProject();
      else if (value === "import") this.#chooseImportFile();
      else if (value === "import-source") this.#chooseSourceImportFiles();
      else if (value === "export-project") exportProjectJson(this.store.getState());
      else if (value === "export-source") exportSourceZip(this.store.getState());
      else if (value === "save") {
        this.saveProject();
        this.modal.close();
      }
    });
  }

  #openTemplateChooser() {
    const templates = listTemplates();
    const layer = this.modal.open({
      title: "Choose a starter project",
      subtitle: "Templates demonstrate concepts progressively while keeping generated source readable.",
      body: `<div class="nx-template-grid">${templates.map((template) => `<button class="nx-template-card ${template.featured ? "is-featured" : ""}" type="button" data-template-id="${escapeAttribute(template.id)}">
        <span class="nx-template-card__top"><span class="nx-template-card__icon">${icon(template.kind === "python" ? "python" : "blocks")}</span>${template.featured ? `<span class="nx-badge nx-badge--accent">Featured</span>` : ""}</span>
        <h3>${escapeHtml(template.name)}</h3>
        <p>${escapeHtml(template.description)}</p>
        <span class="nx-template-card__meta"><span class="nx-badge">${escapeHtml(template.difficulty)}</span>${template.languages.map((language) => `<span class="nx-badge">${escapeHtml(language)}</span>`).join("")}</span>
      </button>`).join("")}</div>`,
      footer: `<button class="nx-btn nx-btn--ghost" type="button" data-modal-close>Cancel</button>`,
      size: "wide"
    });
    layer.addEventListener("click", (event) => {
      const control = event.target instanceof Element ? event.target.closest("[data-template-id]") : null;
      if (!(control instanceof HTMLElement)) return;
      const project = createProjectFromTemplate(control.dataset.templateId, this.registry);
      this.#replaceWithProject(project, { saveCurrent: true });
    });
  }

  async #renameSavedProject(projectId) {
    if (!projectId) return;
    const current = this.store.getState();
    let source;
    try {
      source = projectId === current.id
        ? current
        : await this.bridge.persistence.loadProject(projectId);
    } catch (error) {
      this.toast.show({ title: "Unable to rename project", message: error.message, tone: "danger" });
      return;
    }
    if (!source) {
      this.toast.show({ title: "Unable to rename project", message: "The selected project could not be found.", tone: "danger" });
      return;
    }

    const currentName = source.metadata?.name ?? "Untitled Project";
    const layer = this.modal.open({
      title: "Rename project",
      subtitle: currentName,
      body: `<label class="nx-field"><span class="nx-field__label"><span>Project name</span></span><input class="nx-input" type="text" maxlength="80" value="${escapeAttribute(currentName)}" data-project-name></label>`,
      footer: `<button class="nx-btn nx-btn--ghost nx-btn--sm" type="button" data-modal-close>Cancel</button><button class="nx-btn nx-btn--primary nx-btn--sm" type="button" data-rename-save>Rename</button>`,
      size: "small"
    });
    const input = layer.querySelector("[data-project-name]");
    const submit = async () => {
      const name = String(input?.value ?? "").trim();
      if (!name) {
        input?.focus();
        return;
      }
      try {
        if (projectId === this.store.getState().id) {
          this.store.execute("Rename project", (draft) => {
            draft.metadata.name = name;
          });
          await this.saveProject({ quiet: true });
        } else {
          const project = this.#normalizeProject(deserializeProject(source, { migrate: migrateProject }));
          project.metadata.name = name;
          project.metadata.updatedAt = new Date().toISOString();
          await this.bridge.persistence.saveProject(project);
        }
        this.toast.show({ title: "Project renamed", message: name, tone: "success" });
        await this.#openProjectManager();
      } catch (error) {
        this.toast.show({ title: "Rename failed", message: error.message, tone: "danger" });
      }
    };
    layer.querySelector("[data-rename-save]")?.addEventListener("click", submit);
    input?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") submit();
    });
    queueMicrotask(() => {
      if (input instanceof HTMLInputElement) {
        input.focus();
        input.select();
      }
    });
  }

  async #deleteSavedProject(projectId) {
    if (!projectId) return;
    const current = this.store.getState();
    let metadata = null;
    try {
      metadata = (await this.bridge.persistence.listProjects?.() ?? []).find((item) => item.id === projectId) ?? null;
    } catch {
      metadata = null;
    }
    const name = metadata?.name ?? (projectId === current.id ? current.metadata.name : "this project");
    const confirmed = await this.modal.confirm({
      title: "Delete project?",
      message: `Delete “${name}” from project storage? This cannot be undone unless you exported a backup.`,
      confirmLabel: "Delete project",
      danger: true
    });
    if (!confirmed) {
      await this.#openProjectManager();
      return;
    }
    if (typeof this.bridge.persistence.deleteProject !== "function") {
      this.toast.show({ title: "Delete unavailable", message: "The connected project storage does not support deletion.", tone: "warning" });
      await this.#openProjectManager();
      return;
    }
    try {
      await this.bridge.persistence.deleteProject(projectId);
      if (projectId === this.store.getState().id) {
        this.#replaceWithProject(createBlankProject(current.kind), { saveCurrent: false });
        await this.saveProject({ quiet: true });
      }
      this.toast.show({ title: "Project deleted", message: name, tone: "success" });
      await this.#openProjectManager();
    } catch (error) {
      this.toast.show({ title: "Delete failed", message: error.message, tone: "danger" });
      await this.#openProjectManager();
    }
  }

  #duplicateProject() {
    const source = structuredClone(this.store.getState());
    const now = new Date().toISOString();
    source.id = createId("project");
    source.metadata.name = `${source.metadata.name} Copy`;
    source.metadata.createdAt = now;
    source.metadata.updatedAt = now;
    this.#replaceWithProject(source, { saveCurrent: true });
  }

  async #openSavedProject(projectId) {
    try {
      await this.saveProject({ quiet: true });
      const loaded = await this.bridge.persistence.loadProject(projectId);
      if (!loaded) throw new Error("The selected project could not be found.");
      const project = this.#normalizeProject(deserializeProject(loaded, { migrate: migrateProject }));
      this.#replaceWithProject(project, { saveCurrent: false, alreadySaved: true });
    } catch (error) {
      this.toast.show({ title: "Unable to open project", message: error.message, tone: "danger" });
    }
  }

  #chooseImportFile() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,.nexora-blocks.json,application/json";
    input.hidden = true;
    input.addEventListener("change", async () => {
      try {
        const text = await readTextFile(input.files?.[0]);
        const imported = this.#normalizeProject(deserializeProject(text, { migrate: migrateProject }));
        const now = new Date().toISOString();
        imported.id = createId("project");
        imported.metadata.name = `${imported.metadata.name} (Imported)`;
        imported.metadata.createdAt = now;
        imported.metadata.updatedAt = now;
        // Runtime capabilities are local trust decisions. An imported project
        // cannot grant itself permission to contact external networks.
        imported.settings = { ...(imported.settings ?? {}), allowNetworkAccess: false };
        this.#replaceWithProject(imported, { saveCurrent: true });
        this.toast.show({ title: "Project imported", message: "The project was validated and external network access was disabled until you explicitly enable it.", tone: "success" });
      } catch (error) {
        this.toast.show({ title: "Import rejected", message: error.message, tone: "danger", duration: 6000 });
      } finally {
        input.remove();
      }
    }, { once: true });
    document.body.append(input);
    input.click();
  }

  #chooseSourceImportFiles() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = SOURCE_IMPORT_ACCEPT;
    input.multiple = true;
    input.hidden = true;
    input.addEventListener("change", async () => {
      const progressToast = this.toast.show({
        title: "Analyzing source",
        message: "Reading selected files…",
        tone: "default",
        duration: 0
      });
      try {
        const currentProject = this.store.getState();
        const previousRelationshipResolution = this.sourceImportSession?.targetProjectId === currentProject.id
          ? this.sourceImportSession.relationshipResolution ?? null
          : null;
        const prepared = await prepareSourceImportPipeline({
          files: input.files,
          project: currentProject,
          registry: this.registry,
          previousRelationshipResolution,
          onProgress: (progress) => updateSourceImportProgressToast(progressToast, progress)
        });
        const { session, stage } = prepared;
        if (!session.ready) {
          this.#openSourceImportPreview(session, null);
          return;
        }
        this.#openSourceImportPreview(session, stage);
      } catch (error) {
        this.toast.show({ title: "Source import unavailable", message: sourceImportSafeErrorMessage(error), tone: "danger", duration: 6000 });
      } finally {
        progressToast.remove();
        input.remove();
      }
    }, { once: true });
    document.body.append(input);
    input.click();
  }

  #openSourceImportPreview(session, stage = null) {
    const report = stage?.report ?? null;
    const readyCount = session.files.length;
    const issueCount = session.errors.length;
    const rootLabel = session.projectRoot || "Selected files";
    const htmlCount = session.files.filter((file) => file.language === "html").length;
    const cssCount = session.files.filter((file) => file.language === "css").length;
    const javascriptCount = session.files.filter((file) => file.language === "javascript").length;
    const importableCount = htmlCount + cssCount + javascriptCount;

    const fileRows = report
      ? report.files.map((file) => sourceImportFileResultRow(file)).join("")
      : session.files.map((file) => `
        <div class="nx-source-import-file">
          <span class="nx-source-import-file__status" data-tone="success">${icon("check")}</span>
          <span class="nx-source-import-file__copy">
            <strong>${escapeHtml(file.path)}</strong>
            <span>${escapeHtml(sourceImportLanguageLabel(file.language))} · ${escapeHtml(formatSourceImportBytes(file.size))}</span>
          </span>
        </div>`).join("");
    const errorRows = report ? "" : session.errors.map((problem) => `
      <div class="nx-source-import-file">
        <span class="nx-source-import-file__status" data-tone="danger">${icon("error")}</span>
        <span class="nx-source-import-file__copy">
          <strong>${escapeHtml(problem.path || problem.name || "Source file")}</strong>
          <span>${escapeHtml(problem.message)}</span>
        </span>
      </div>`).join("");

    const summary = report
      ? sourceImportReportSummary(report, stage?.canCommit)
      : session.ready
        ? `${readyCount} file${readyCount === 1 ? "" : "s"} ready to analyze`
        : `${readyCount} valid file${readyCount === 1 ? "" : "s"}; ${issueCount} issue${issueCount === 1 ? "" : "s"} must be resolved`;
    const reportMetrics = report ? sourceImportReportMetrics(report) : "";
    const reportNotes = report ? sourceImportReportDiagnostics(report) : session.warnings.map((warning) => `
      <div class="nx-source-import-note" data-tone="warning">${icon("warning")}<span>${escapeHtml(warning.message)}</span></div>`).join("");
    const explanation = report
      ? sourceImportPreviewExplanation(report, stage)
      : "Source is read as inert text. HTML, CSS, and JavaScript are parsed only after file selection; imported source is never executed.";

    let footer;
    if (!session.ready) {
      footer = `<button class="nx-btn nx-btn--ghost" type="button" data-modal-close>Cancel</button><button class="nx-btn nx-btn--primary" type="button" data-source-import-reselect>Choose files again</button>`;
    } else if (stage?.canCommit) {
      footer = `<button class="nx-btn nx-btn--ghost" type="button" data-source-import-reselect>Choose files again</button><button class="nx-btn nx-btn--primary" type="button" data-source-import-commit>${icon("import")} Commit import</button>`;
    } else if (!importableCount && report) {
      footer = `<button class="nx-btn nx-btn--ghost" type="button" data-source-import-reselect>Choose files again</button><button class="nx-btn nx-btn--primary" type="button" data-source-import-keep>Keep staged source</button>`;
    } else {
      footer = `<button class="nx-btn nx-btn--ghost" type="button" data-modal-close>Close</button><button class="nx-btn nx-btn--primary" type="button" data-source-import-reselect>Choose files again</button>`;
    }

    const layer = this.modal.open({
      title: report ? "Source Import Preview" : "Import Source Files",
      subtitle: report
        ? "Parsed blocks, cross-file relationships, and validation are staged off-project. Nothing changes until you commit."
        : "Source files are treated as untrusted text. NEXORA reads and analyzes them without executing code.",
      body: `<div class="nx-form-stack">
        <div class="nx-source-import-summary">
          <span><strong>${escapeHtml(summary)}</strong><small>Project root: ${escapeHtml(rootLabel)}</small></span>
          <span class="nx-badge">${session.detectedLanguages.length} language${session.detectedLanguages.length === 1 ? "" : "s"}</span>
        </div>
        ${reportMetrics}
        <div class="nx-source-import-list">
          ${fileRows || `<p class="nx-dialog-message">No supported source files are ready.</p>`}
          ${errorRows}
        </div>
        ${reportNotes}
        <p class="nx-dialog-message">${escapeHtml(explanation)}</p>
        <p class="nx-micro">Supported conversion: HTML (.html, .htm), CSS (.css), JavaScript (.js, .mjs, .cjs). Python (.py) is retained only as inert source in this importer.</p>
      </div>`,
      footer,
      size: "wide"
    });
    layer.querySelector("[data-source-import-reselect]")?.addEventListener("click", () => this.#chooseSourceImportFiles());
    layer.querySelector("[data-source-import-keep]")?.addEventListener("click", () => {
      this.sourceImportSession = structuredClone(stage.session);
      this.modal.close();
      this.toast.show({
        title: "Source files staged",
        message: "Python source was retained in the current import session as inert text. No blocks or project files were changed.",
        tone: "success",
        duration: 5600
      });
    });
    layer.querySelector("[data-source-import-commit]")?.addEventListener("click", async () => {
      await this.#commitSourceBlockImport(stage);
    });
  }

  async #commitSourceBlockImport(stage) {
    try {
      if (!stage?.canCommit) throw new Error("This Source Import is blocked by validation and cannot be committed.");
      this.schedulePreview.cancel();
      this.#stopRuntimeSilently();
      const committed = finalizeStagedSourceImport(stage, { currentProject: this.store.getState() });
      const report = committed.report;
      const htmlCount = report.languagesDetected?.html ?? 0;
      const cssCount = report.languagesDetected?.css ?? 0;
      const javascriptCount = report.languagesDetected?.javascript ?? 0;
      const reason = sourceImportStoreReason({ htmlCount, cssCount, javascriptCount });

      // Atomic commit: the live project is mutated once, only after the staged
      // graph, relationships, source mappings, and validation report pass.
      this.store.execute(reason, (draft) => {
        draft.files = structuredClone(committed.project.files);
        draft.activeFileId = committed.project.activeFileId;
        draft.workspace = structuredClone(committed.project.workspace);
        draft.metadata = structuredClone(committed.project.metadata);
      });
      this.sourceImportSession = structuredClone(committed.session);
      this.modal.close();

      this.#track("source_import_committed", {
        files: report.filesImported,
        failedFiles: report.filesFailed,
        blocks: report.blocksCreated,
        supported: report.supportedConstructs,
        partial: report.partialConstructs,
        unsupported: report.unsupportedConstructs,
        resolvedRelationships: report.resolvedRelationships,
        unresolvedRelationships: report.unresolvedRelationships,
        warnings: report.warningCount,
        errors: report.errorCount
      });
      this.toast.show({
        title: report.warningCount || report.filesFailed ? "Source import complete with warnings" : "Source import complete",
        message: `${report.filesImported} file${report.filesImported === 1 ? "" : "s"} imported · ${report.blocksCreated} blocks · ${report.resolvedRelationships} relationships resolved${report.filesFailed ? ` · ${report.filesFailed} file${report.filesFailed === 1 ? "" : "s"} failed` : ""}.`,
        tone: report.warningCount || report.filesFailed ? "warning" : "success",
        duration: 7600
      });
      this.#openSourceImportReport(committed.session);
    } catch (error) {
      this.toast.show({ title: "Source import rejected", message: sourceImportSafeErrorMessage(error), tone: "danger", duration: 7000 });
    }
  }

  #openSourceImportReport(session) {
    const report = session?.report;
    if (!report) return;
    this.modal.open({
      title: report.status === "Failed" ? "Import Failed" : "Import Complete",
      subtitle: report.status === "Failed"
        ? "The staged changes were discarded and the existing project remains intact."
        : "The validated staged project was committed atomically. Imported source was analyzed as data and never executed.",
      body: `<div class="nx-form-stack">
        <div class="nx-source-import-summary">
          <span><strong>${escapeHtml(sourceImportReportSummary(report, true))}</strong><small>${escapeHtml(report.committedAt ? `Committed ${formatRelativeTime(report.committedAt)}` : "Import session")}</small></span>
          <span class="nx-badge">${escapeHtml(report.status)}</span>
        </div>
        ${sourceImportReportMetrics(report)}
        <div class="nx-source-import-list">${report.files.map((file) => sourceImportFileResultRow(file)).join("")}</div>
        ${sourceImportReportDiagnostics(report)}
      </div>`,
      footer: `<button class="nx-btn nx-btn--primary" type="button" data-modal-close>Done</button>`,
      size: "wide"
    });
  }

  #replaceWithProject(project, { saveCurrent = false, alreadySaved = false } = {}) {
    if (saveCurrent) this.saveProject({ quiet: true });
    this.modal.close();
    this.sourceImportSession = null;
    this.#stopRuntimeSilently();
    const normalized = this.#normalizeProject(project);
    this.#hydrateGeneratedSource(normalized);
    this.store.replaceState(normalized, { clearHistory: true, reason: "open-project" });
    this.lastHistory = { canUndo: false, canRedo: false, undoLabel: "", redoLabel: "" };
    this.saveState = alreadySaved ? "saved" : "dirty";
    this.logs = [];
    this.executionTrace = [];
    this.lastSourceChanged = false;
    if (!alreadySaved) this.scheduleSave();
    this.#track("project_opened", { projectId: normalized.id, templateId: normalized.metadata.templateId, kind: normalized.kind });
  }

  #openSettings() {
    const project = this.store.getState();
    const section = (label) => `<div class="nx-settings-section"><span>${escapeHtml(label)}</span></div>`;
    const layer = this.modal.open({
      title: "Visual Programming Settings",
      subtitle: "Stored with this project. Changes apply when you save.",
      body: `<form class="nx-form-stack" data-settings-form aria-label="Project settings">
        ${section("Project")}
        ${settingToggle("Autosave project", "Save meaningful project mutations automatically. Turn off to save manually instead.", "autosave", project.settings.autosave)}
        ${section("Web preview")}
        ${settingToggle("Live web preview", "Auto-refresh the preview tab after block changes. Off by default — press Run to update.", "livePreview", project.settings.livePreview, project.kind !== "web")}
        ${settingToggle("Allow project network access", "Permit HTTPS fetches and remote learner assets inside the isolated web preview. Leave this off for projects you do not trust.", "allowNetworkAccess", project.settings.allowNetworkAccess === true, project.kind !== "web")}
        ${project.kind !== "web" ? `<p class="nx-micro">Web preview options apply to web projects only.</p>` : ""}
        ${section("Canvas")}
        ${settingToggle("Show grid", "Display the workspace grid dots.", "grid", project.workspace.grid)}
        ${settingToggle("Snap to grid", "Align root blocks to the workspace grid.", "snap", project.workspace.snap)}
        ${settingToggle("Show minimap", "Display a subtle overview for larger programs.", "minimap", project.workspace.minimap)}
        ${section("Accessibility")}
        ${settingToggle("Reduced motion", "Disable tactile translations while preserving state feedback.", "reducedMotion", project.settings.reducedMotion)}
        ${project.kind === "python" ? `<div class="nx-field"><span class="nx-field__label"><span>Browser Python runtime</span><span class="nx-field__hint">pinned</span></span><div class="nx-input nx-mono" aria-readonly="true">Pyodide 0.27.7 · trusted runtime policy</div></div>` : ""}
      </form>`,
      footer: `<button class="nx-btn nx-btn--ghost nx-btn--sm" type="button" data-settings-reset>Reset to defaults</button><span class="nx-settings-spacer"></span><button class="nx-btn nx-btn--ghost" type="button" data-modal-close>Cancel</button><button class="nx-btn nx-btn--primary" type="button" data-settings-save>Save settings</button>`,
      size: "small"
    });
    const controls = [...layer.querySelectorAll("[data-setting]")];
    const readValues = () => Object.fromEntries(controls.map((control) => {
      const value = control instanceof HTMLInputElement && control.type === "checkbox" ? control.checked : control.value;
      return [control.dataset.setting, value];
    }));
    const initial = JSON.stringify(readValues());
    const saveButton = layer.querySelector("[data-settings-save]");
    const syncDirty = () => {
      const dirty = JSON.stringify(readValues()) !== initial;
      if (saveButton instanceof HTMLButtonElement) {
        saveButton.disabled = !dirty;
        saveButton.title = dirty ? "" : "No changes to save yet";
      }
    };
    layer.querySelector("[data-settings-form]")?.addEventListener("input", syncDirty);
    layer.querySelector("[data-settings-form]")?.addEventListener("change", syncDirty);
    syncDirty();
    layer.querySelector("[data-settings-reset]")?.addEventListener("click", () => {
      const defaults = { autosave: true, livePreview: false, allowNetworkAccess: false, reducedMotion: false, grid: true, snap: true, minimap: true };
      for (const control of controls) {
        if (!(control instanceof HTMLInputElement) || control.type !== "checkbox" || control.disabled) continue;
        control.checked = Boolean(defaults[control.dataset.setting] ?? false);
      }
      syncDirty();
    });
    layer.querySelector("[data-settings-save]")?.addEventListener("click", () => {
      const values = readValues();
      this.store.execute("Update project settings", (draft) => {
        draft.settings.autosave = Boolean(values.autosave);
        draft.settings.livePreview = Boolean(values.livePreview);
        draft.settings.allowNetworkAccess = Boolean(values.allowNetworkAccess);
        draft.settings.reducedMotion = Boolean(values.reducedMotion);
        draft.workspace.grid = Boolean(values.grid);
        draft.workspace.snap = Boolean(values.snap);
        draft.workspace.minimap = Boolean(values.minimap);
      });
      this.modal.close();
      this.toast.show({ title: "Settings saved", message: "Preferences were stored with this project.", tone: "success" });
    });
  }

  #showOnboardingIfNeeded(force = false) {
    if (!force && localStorage.getItem(ONBOARDING_KEY) === "1") return;
    const steps = [
      ["Block library", "Search, browse categories, or drag blocks into the canvas."],
      ["Workspace", "Pan, zoom, select, move, nest, and connect typed blocks."],
      ["Connections", "Insertion indicators accept only valid statement, slot, or value types."],
      ["Inspector", "Edit values, review validation, and read learning guidance."],
      ["Generated code", "Inspect real, read-only source produced from the block graph."],
      ["Run and preview", "Execute learner code only inside isolated browser runtimes."]
    ];
    const layer = this.modal.open({
      title: "Welcome to Visual Programming",
      subtitle: "Build with blocks. See real code. Learn how software works.",
      body: `<div class="nx-onboarding-steps">${steps.map(([title, description], index) => `<section class="nx-onboarding-step"><span class="nx-onboarding-step__number">${index + 1}</span><h3>${escapeHtml(title)}</h3><p>${escapeHtml(description)}</p></section>`).join("")}</div>`,
      footer: `<button class="nx-btn nx-btn--ghost" type="button" data-onboarding-skip>Skip</button><button class="nx-btn nx-btn--primary" type="button" data-onboarding-done>Start building</button>`,
      size: "small"
    });
    const finish = () => {
      localStorage.setItem(ONBOARDING_KEY, "1");
      this.modal.close();
    };
    layer.querySelector("[data-onboarding-skip]")?.addEventListener("click", finish);
    layer.querySelector("[data-onboarding-done]")?.addEventListener("click", finish);
  }

  #normalizeProject(project) {
    const base = createBlankProject(project?.kind === "python" ? "python" : "web");
    const normalized = structuredClone(project);
    normalized.id ||= createId("project");
    normalized.kind = normalized.kind === "python" ? "python" : "web";
    normalized.metadata = { ...base.metadata, ...(normalized.metadata ?? {}) };
    normalized.workspace = {
      ...base.workspace,
      ...(normalized.workspace ?? {}),
      files: { ...base.workspace.files, ...(normalized.workspace?.files ?? {}) },
      selectedIds: Array.isArray(normalized.workspace?.selectedIds) ? normalized.workspace.selectedIds : [],
      groups: Array.isArray(normalized.workspace?.groups) ? normalized.workspace.groups : [],
      notes: Array.isArray(normalized.workspace?.notes) ? normalized.workspace.notes : []
    };
    ensureSiteGraphWorkspace(normalized);
    // Drop legacy website-section components and custom graph relations:
    // their blocks stay untouched, only the overlay entries go away.
    if (normalized.workspace.siteGraph) {
      delete normalized.workspace.siteGraph.components;
      delete normalized.workspace.siteGraph.relations;
    }
    normalized.workspace.surface = normalized.kind === "web" && normalized.workspace.surface === "website" ? "website" : "file";
    normalized.panels = { ...base.panels, ...(normalized.panels ?? {}) };
    // Migrate legacy projects: the old bottom-tab preview no longer exists,
    // and preview output is Run-gated (never auto-runs on load).
    if (normalized.panels.bottomTab === "preview") normalized.panels.bottomTab = "source";
    normalized.settings = { ...base.settings, ...(normalized.settings ?? {}) };
    try { normalized.settings.pythonRuntimeUrl = trustedPythonRuntimeUrl(normalized.settings.pythonRuntimeUrl ?? DEFAULT_PYTHON_RUNTIME_URL); }
    catch { normalized.settings.pythonRuntimeUrl = DEFAULT_PYTHON_RUNTIME_URL; }
    for (const file of normalized.files) {
      normalized.workspace.files[file.id] = {
        zoom: 1,
        panX: 0,
        panY: 0,
        ...(normalized.workspace.files[file.id] ?? {})
      };
      file.generatedSource ??= "";
      file.generatedSourceMap ??= {};
      for (const node of Object.values(file.blockState?.nodes ?? {})) {
        node.disabled ??= false;
        node.locked ??= false;
        node.collapsed ??= false;
      }
      file.settings = { indentUnit: file.language === "python" ? "    " : "  ", ...(file.settings ?? {}) };
    }
    pruneWebsiteBuilderState(normalized);
    if (!normalized.files.some((file) => file.id === normalized.activeFileId)) normalized.activeFileId = normalized.files[0].id;
    normalized.workspace.selectedIds = normalized.workspace.selectedIds.filter((id) => getActiveFile(normalized)?.blockState.nodes[id]);
    return normalized;
  }

  #applyProjectPreferences(project) {
    document.documentElement.classList.toggle("nx-reduced-motion", Boolean(project.settings?.reducedMotion));
  }


  #handleResponsiveTransition() {
    const isMobile = matchMedia("(max-width: 680px)").matches;
    if (isMobile && !this.mobileLayout && this.store) {
      this.store.mutateDerived("mobile-layout", (project) => {
        project.panels.libraryOpen = false;
        project.panels.inspectorOpen = false;
        project.panels.bottomOpen = false;
      });
    }
    this.mobileLayout = isMobile;
  }

  #setOffline(value) {
    this.offline = Boolean(value);
    this.#renderAll();
    this.toast.show({
      title: this.offline ? "Working offline" : "Connection restored",
      message: this.offline ? "Editing, generation, local preview, and project storage remain available." : "Network-dependent runtimes are available again.",
      tone: this.offline ? "warning" : "success"
    });
  }

  #track(type, payload = {}) {
    const project = this.store?.getState();
    this.bridge.track(type, {
      projectId: project?.id,
      ...payload
    });
  }

  #stopRuntimeSilently() {
    this.webRuntime.stop();
    this.pythonRuntime.stop();
    this.schedulePreview.cancel();
    this.runtimeStatus = "idle";
  }

  #handleGlobalShortcut(event) {
    if (this.modal.active && event.key !== "Escape") return;
    const target = event.target;
    const editing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target?.isContentEditable;
    const modifier = event.metaKey || event.ctrlKey;

    if (modifier && event.key.toLowerCase() === "k") {
      event.preventDefault();
      this.#setPanelOpen("library", true);
      queueMicrotask(() => this.library.focusSearch());
      return;
    }
    if (editing) return;
    if (modifier && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) this.store.redo();
      else this.store.undo();
    } else if (modifier && event.key.toLowerCase() === "y") {
      event.preventDefault();
      this.store.redo();
    } else if (modifier && event.key.toLowerCase() === "s") {
      event.preventDefault();
      this.saveProject();
    } else if (modifier && event.key.toLowerCase() === "c") {
      if (this.store.getState().workspace.selectedIds.length) {
        event.preventDefault();
        this.#copySelection();
      }
    } else if (modifier && event.key.toLowerCase() === "v") {
      event.preventDefault();
      this.#pasteSelection();
    } else if (modifier && event.key.toLowerCase() === "d") {
      if (this.store.getState().workspace.selectedIds.length) {
        event.preventDefault();
        this.#duplicateSelection();
      }
    } else if ((modifier && event.key === "Enter") || event.key === "F5") {
      event.preventDefault();
      this.#runProject();
    } else if (event.key === "?") {
      event.preventDefault();
      this.#showOnboardingIfNeeded(true);
    }
  }

  #registerServiceWorker() {
    if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch((error) => {
      console.info("Offline service worker was not registered.", error);
    });
  }
}

function captureEditorFocus() {
  const element = document.activeElement;
  if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement)) return null;
  const start = typeof element.selectionStart === "number" ? element.selectionStart : null;
  const end = typeof element.selectionEnd === "number" ? element.selectionEnd : null;
  if (element.hasAttribute("data-workspace-note-text")) {
    return { kind: "note", noteId: element.dataset.workspaceNoteText, start, end };
  }
  const blockId = element.dataset.blockId;
  const inputKey = element.dataset.inputKey;
  const kind = element.hasAttribute("data-inline-input") ? "inline" : element.hasAttribute("data-inspector-input") ? "inspector" : null;
  if (!blockId || !inputKey || !kind) return null;
  return { kind, blockId, inputKey, start, end };
}

function restoreEditorFocus(state, root) {
  if (!state) return;
  const selector = state.kind === "note"
    ? `[data-workspace-note-text="${cssEscapeValue(state.noteId)}"]`
    : `[${state.kind === "inline" ? "data-inline-input" : "data-inspector-input"}][data-block-id="${cssEscapeValue(state.blockId)}"][data-input-key="${cssEscapeValue(state.inputKey)}"]`;
  const control = root.querySelector(selector);
  if (!(control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement)) return;
  control.focus({ preventScroll: true });
  if (state.start !== null && "setSelectionRange" in control) {
    try { control.setSelectionRange(state.start, state.end ?? state.start); } catch { /* number/select inputs may not support ranges */ }
  }
}

function cssEscapeValue(value) {
  return globalThis.CSS?.escape ? CSS.escape(value) : String(value).replace(/["\\]/g, "\\$&");
}

function validationFingerprint(project) {
  return JSON.stringify({
    kind: project?.kind,
    files: (project?.files ?? []).map((file) => ({
      id: file.id,
      path: file.path,
      language: file.language,
      blockState: file.blockState,
      settings: file.settings ?? null
    }))
  });
}

function compactProblemFingerprint(problems) {
  return (problems ?? []).map((problem) => [problem.id, problem.severity, problem.code, problem.message, problem.blockId, problem.fileId]);
}

function generationFingerprint(file) {
  return JSON.stringify({ language: file?.language, blockState: file?.blockState, settings: file?.settings ?? null });
}

function sourceMapToObject(sourceMap) {
  if (!(sourceMap instanceof Map)) return sourceMap && typeof sourceMap === "object" ? sourceMap : {};
  return Object.fromEntries(sourceMap.entries());
}

function findMappedBlock(file, line, column = 0) {
  if (!file || !Number.isFinite(line) || line < 1) return null;
  const entries = Object.values(file.generatedSourceMap ?? {})
    .filter((entry) => entry && Number.isFinite(entry.startLine) && Number.isFinite(entry.endLine) && line >= entry.startLine && line <= entry.endLine)
    .sort((a, b) => (a.source?.length ?? Infinity) - (b.source?.length ?? Infinity));
  if (!entries.length) return null;
  const exact = entries.find((entry) => {
    if (line === entry.startLine && Number.isFinite(entry.startColumn) && column && column < entry.startColumn) return false;
    if (line === entry.endLine && Number.isFinite(entry.endColumn) && column && column > entry.endColumn) return false;
    return true;
  });
  return (exact ?? entries[0])?.blockId ?? null;
}

function extractPythonRuntimeLine(message) {
  const text = String(message ?? "");
  const matches = [...text.matchAll(/File ["'](?:<exec>|<string>|[^"']+)["'], line (\d+)/g)];
  if (matches.length) return Number(matches.at(-1)[1]);
  const fallback = text.match(/line (\d+)/i);
  return fallback ? Number(fallback[1]) : NaN;
}

function normalizeAiProposal(raw, project) {
  if (!raw || typeof raw !== "object" || !project) return null;
  const input = Array.isArray(raw.changes) ? raw.changes.slice(0, 50) : [];
  const changes = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const fileId = String(item.fileId ?? project.activeFileId ?? "");
    const blockId = String(item.blockId ?? "");
    const file = project.files.find((candidate) => candidate.id === fileId);
    const block = file?.blockState.nodes[blockId];
    if (!file || !block) continue;
    if (item.type === "set-input") {
      const inputKey = String(item.inputKey ?? "");
      if (!block.inputs?.[inputKey]) continue;
      const value = typeof item.value === "boolean" || typeof item.value === "number" ? item.value : String(item.value ?? "").slice(0, 10000);
      changes.push({ type: item.type, fileId, blockId, inputKey, value });
    } else if (item.type === "set-position") {
      const x = Number(item.x); const y = Number(item.y);
      if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 1_000_000 || Math.abs(y) > 1_000_000) continue;
      changes.push({ type: item.type, fileId, blockId, x, y });
    } else if (item.type === "set-disabled" || item.type === "set-locked") {
      changes.push({ type: item.type, fileId, blockId, value: Boolean(item.value) });
    }
  }
  if (!changes.length) return null;
  return {
    title: String(raw.title ?? "AI block proposal").trim().slice(0, 100) || "AI block proposal",
    summary: String(raw.summary ?? "").trim().slice(0, 1000),
    changes
  };
}

function savedProjectCard(item, currentProjectId) {
  const isCurrent = item.id === currentProjectId;
  const kind = item.kind === "python" ? "python" : "web";
  const kindLabel = kind === "python" ? "Python" : "Web";
  const name = String(item.name ?? "Untitled Project");
  const updated = formatRelativeTime(item.updatedAt);
  return `<article class="nx-saved-project ${isCurrent ? "is-active" : ""}">
    <button class="nx-saved-project__open" type="button" data-open-project="${escapeAttribute(item.id)}" aria-label="Open ${escapeAttribute(name)}">
      <span class="nx-saved-project__icon">${icon(kind === "python" ? "python" : "blocks")}</span>
      <span class="nx-saved-project__copy">
        <strong>${escapeHtml(name)}</strong>
        <span>${escapeHtml(kindLabel)} · Updated ${escapeHtml(updated)}</span>
      </span>
      ${isCurrent ? `<span class="nx-badge nx-badge--accent">Current</span>` : ""}
    </button>
    <div class="nx-saved-project__actions" aria-label="Project actions">
      <button class="nx-project-card-action" type="button" data-project-card-action="rename" data-project-id="${escapeAttribute(item.id)}" aria-label="Rename ${escapeAttribute(name)}" title="Rename project">${icon("type")}<span>Rename</span></button>
      <button class="nx-project-card-action nx-project-card-action--danger" type="button" data-project-card-action="delete" data-project-id="${escapeAttribute(item.id)}" aria-label="Delete ${escapeAttribute(name)}" title="Delete project">${icon("trash")}<span>Delete</span></button>
    </div>
  </article>`;
}

function joinImportLabels(labels) {
  if (!labels.length) return "";
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")}, and ${labels.at(-1)}`;
}

function sourceImportButtonLabel({ htmlCount, cssCount, javascriptCount, importableCount }) {
  if (!importableCount) return "Stage source files";
  const labels = [];
  if (htmlCount) labels.push("HTML");
  if (cssCount) labels.push("CSS");
  if (javascriptCount) labels.push("JavaScript");
  return `Import ${labels.join(" + ")} blocks`;
}

function sourceImportStoreReason({ htmlCount, cssCount, javascriptCount }) {
  const labels = [];
  if (htmlCount) labels.push("HTML");
  if (cssCount) labels.push("CSS");
  if (javascriptCount) labels.push("JavaScript");
  if (labels.length === 1) return `Import ${labels[0]} source`;
  if (labels.length === 2) return `Import ${labels[0]} and ${labels[1]} source`;
  return "Import HTML, CSS and JavaScript source";
}

function sourceImportCompletionTitle({ htmlResult, cssResult, javascriptResult }) {
  const count = [htmlResult, cssResult, javascriptResult].filter(Boolean).length;
  if (count > 1) return "Source import complete";
  if (htmlResult) return "HTML import complete";
  if (cssResult) return "CSS import complete";
  if (javascriptResult) return "JavaScript import complete";
  return "Source import complete";
}

function sourceImportLanguageLabel(language) {
  if (language === "html") return "HTML";
  if (language === "css") return "CSS";
  if (language === "javascript") return "JavaScript";
  if (language === "python") return "Python";
  return String(language || "Source");
}

function formatSourceImportBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "Unknown size";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
  if (bytes >= 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${bytes} B`;
}


function sourceImportFileResultRow(file) {
  const tone = file.status === "Failed" ? "danger" : file.status === "Imported" ? "success" : "warning";
  const statusIcon = file.status === "Failed" ? "error" : file.status === "Imported" ? "check" : "warning";
  const detailParts = [sourceImportLanguageLabel(file.language), file.status];
  if (file.blocksCreated) detailParts.push(`${file.blocksCreated} block${file.blocksCreated === 1 ? "" : "s"}`);
  if (file.partialCount) detailParts.push(`${file.partialCount} partial`);
  if (file.unsupportedCount) detailParts.push(`${file.unsupportedCount} unsupported`);
  if (file.relationships?.total) detailParts.push(`${file.relationships.resolved}/${file.relationships.total} relationships resolved`);
  const firstError = file.errors?.[0]?.message;
  if (firstError) detailParts.push(firstError);
  return `<div class="nx-source-import-file">
    <span class="nx-source-import-file__status" data-tone="${tone}">${icon(statusIcon)}</span>
    <span class="nx-source-import-file__copy">
      <strong>${escapeHtml(file.path || file.filename || "Source file")}</strong>
      <span>${escapeHtml(detailParts.join(" · "))}</span>
    </span>
  </div>`;
}

function sourceImportReportSummary(report, canCommit = true) {
  if (report.committed) {
    return `${report.filesImported} file${report.filesImported === 1 ? "" : "s"} imported${report.filesFailed ? `; ${report.filesFailed} failed` : ""}`;
  }
  if (report.filesDeferred && !report.filesImported && !report.filesFailed) {
    return `${report.filesDeferred} source file${report.filesDeferred === 1 ? "" : "s"} retained without block conversion`;
  }
  if (!canCommit || report.validation?.passed === false) return "Validation blocked this import; the existing project will remain unchanged";
  if (report.filesFailed) return `${report.filesImported} file${report.filesImported === 1 ? "" : "s"} ready; ${report.filesFailed} failed file${report.filesFailed === 1 ? " will" : "s will"} be skipped`;
  return `${report.filesImported} file${report.filesImported === 1 ? "" : "s"} validated and ready to commit`;
}

function sourceImportReportMetrics(report) {
  const relationshipTotal = report.relationships?.total ?? 0;
  return `<div class="nx-source-import-metrics" aria-label="Import summary">
    <div><span>Files</span><strong>${report.filesImported}</strong><small>${report.filesFailed} failed${report.filesDeferred ? ` · ${report.filesDeferred} deferred` : ""}</small></div>
    <div><span>Blocks</span><strong>${report.blocksCreated}</strong><small>${report.supportedConstructs} supported · ${report.partialConstructs} partial · ${report.unsupportedConstructs} unsupported</small></div>
    <div><span>Relationships</span><strong>${report.resolvedRelationships}</strong><small>${report.unresolvedRelationships} unresolved · ${relationshipTotal} total</small></div>
    <div><span>Diagnostics</span><strong>${report.warningCount}</strong><small>${report.errorCount} errors · ${report.recoveredSyntax} recovered syntax</small></div>
  </div>`;
}

function sourceImportReportDiagnostics(report) {
  const diagnostics = [...(report.errors ?? []), ...(report.warnings ?? [])];
  if (!diagnostics.length) return `<div class="nx-source-import-note" data-tone="success">${icon("check")}<span>No import warnings or validation errors.</span></div>`;
  const rows = diagnostics.slice(0, 40).map((item) => {
    const tone = item.severity === "error" ? "danger" : "warning";
    const location = item.filePath ? `${item.filePath}${item.line ? `:${item.line}${item.column ? `:${item.column}` : ""}` : ""}` : "Import";
    return `<div class="nx-source-import-note" data-tone="${tone}">${icon(item.severity === "error" ? "error" : "warning")}<span><strong>${escapeHtml(item.category)}</strong> · ${escapeHtml(location)}<br>${escapeHtml(item.message)}${item.suggestion ? `<small>${escapeHtml(item.suggestion)}</small>` : ""}</span></div>`;
  }).join("");
  const hidden = Math.max(0, diagnostics.length - 40);
  return `<details class="nx-source-import-details"><summary>${report.errorCount} error${report.errorCount === 1 ? "" : "s"} · ${report.warningCount} warning${report.warningCount === 1 ? "" : "s"} · Advanced details</summary><div class="nx-source-import-notes">${rows}${hidden ? `<p class="nx-dialog-message">${hidden} additional diagnostic${hidden === 1 ? "" : "s"} omitted from this compact view.</p>` : ""}</div></details>`;
}

function sourceImportPreviewExplanation(report, stage) {
  if (report.validation?.passed === false) return "Validation found a fatal block-graph issue. Commit is disabled and the current project remains unchanged.";
  if (report.filesFailed) return "Failed files are isolated. Valid staged files can be committed because the remaining block graph passed validation.";
  if (report.filesDeferred && !stage?.canCommit) return "Python parsing is not implemented in this import stage. The selected source remains inert and no project blocks will be changed.";
  if (report.warningCount) return "The staged project is safe to commit. Warnings identify partial conversions, preserved source, or unresolved relationships for review.";
  return "The staged block graph and Knowledge Graph passed validation. Commit will replace the affected project files in one atomic project update.";
}

function updateSourceImportProgressToast(toast, progress) {
  if (!(toast instanceof HTMLElement) || !progress) return;
  const copy = toast.querySelector(".nx-toast__text");
  if (!(copy instanceof HTMLElement)) return;
  const completed = Math.max(0, Number(progress.completed) || 0);
  const total = Math.max(0, Number(progress.total) || 0);
  const count = total ? ` ${Math.min(completed, total)}/${total}` : "";
  const message = progress.phase === "reading"
    ? `Reading files${count}${progress.path ? ` · ${progress.path}` : ""}`
    : progress.phase === "converting"
      ? `Parsing and building blocks${count}${progress.path ? ` · ${progress.path}` : ""}`
      : progress.phase === "relationships"
        ? "Resolving cross-file relationships…"
        : progress.phase === "validation"
          ? "Validating staged project…"
          : "Analyzing selected source…";
  copy.innerHTML = `<strong>Analyzing source</strong>${escapeHtml(message)}`;
}

function sourceImportSafeErrorMessage(error) {
  const message = String(error?.message ?? "Source Import could not complete safely.").trim();
  if (!message || /\n\s*at\s/.test(message)) return "Source Import could not complete safely. The existing project was not changed.";
  return message.split("\n")[0].slice(0, 500);
}

function settingToggle(title, description, key, checked, disabled = false) {
  return `<label class="nx-checkbox-row"><span><strong>${escapeHtml(title)}</strong><br><span class="nx-muted">${escapeHtml(description)}</span></span><input class="nx-checkbox" type="checkbox" data-setting="${escapeAttribute(key)}" ${checked ? "checked" : ""} ${disabled ? "disabled" : ""}></label>`;
}
