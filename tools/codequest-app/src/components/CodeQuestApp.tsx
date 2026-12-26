"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  blockSummary,
  cloneBlock,
  countBlocks,
  createBlock,
  DELTA,
  DIRECTION_LABEL,
  DIRECTIONS,
  findBlock,
  findBlockLocation,
  getChildrenOfParent,
  insertBlockInTree,
  splitParentId,
  MAX_BLOCKS,
  MAX_DEPTH,
  maxTreeDepth,
  removeBlockFromTree,
  sanitizeProgram,
  updateBlockInTree,
  type Block,
  type Direction,
  type ToolboxKey,
} from "@/lib/blocks";
import {
  cellAt,
  computeStars,
  createInitialState,
  executeProgram,
  findCell,
  type ExecutionEvent,
  type ExecutionState,
  type Level,
} from "@/lib/engine";
import { getLevel, gridFromCustom, LEVELS, QUEST_LEVELS } from "@/lib/levels";
import { decodeShare } from "@/lib/share";
import { sound } from "@/lib/sound";
import type {
  AppState,
  CustomLevelData,
  ProgramData,
  SettingsData,
} from "@/lib/types";
import {
  createCustomLevel,
  createProgram,
  removeCustomLevel,
  removeProgram,
  renamePlayer as renamePlayerStore,
  resetPlayer,
  saveProgress,
  saveSettings,
} from "@/lib/client-store";
import { Achievements } from "./Achievements";
import { BlockChip, BlockList, ToolboxPanel, type DropTarget } from "./Blocks";
import { CodePreview } from "./CodePreview";
import { boardPosition, GameBoard } from "./GameBoard";
import { Icon, type IconName } from "./Icons";
import { LevelCreator } from "./LevelCreator";
import { LevelMap } from "./LevelMap";
import { Modal } from "./Modal";
import { ProgramLibrary } from "./ProgramLibrary";
import { SettingsPanel } from "./SettingsPanel";

type View = "play" | "quests" | "create" | "programs" | "badges" | "settings";
type EditorLayout = "blocks" | "split" | "code";
type InspectorTab = "mission" | "console" | "sensors";
type MobilePane = "stage" | "editor" | "palette" | "inspector";
type RunStatus = "idle" | "running" | "paused" | "won" | "error" | "finished";
type DragPayload = { source: "toolbox"; key: ToolboxKey } | { source: "workspace"; id: string };
type MenuId = "file" | "edit" | "run" | "view" | "help" | null;

interface ConsoleEntry {
  id: number;
  time: string;
  tone: "info" | "step" | "win" | "error";
  text: string;
}

interface Feedback {
  tone: "success" | "error" | "neutral";
  title: string;
  message: string;
  stars?: number;
  moves?: number;
  blocks?: number;
  canContinue?: boolean;
  nextLevelId?: string;
}

interface Runner {
  abort: boolean;
  paused: boolean;
  stepOnce: boolean;
  wake: (() => void) | null;
  timer: ReturnType<typeof setTimeout> | null;
}

const SPEED_DELAY: Record<SettingsData["speed"], { action: number; control: number }> = {
  slow: { action: 620, control: 340 },
  normal: { action: 360, control: 190 },
  fast: { action: 190, control: 95 },
  turbo: { action: 65, control: 30 },
};

const NAV: Array<{ id: View; label: string; icon: IconName; shortcut: string }> = [
  { id: "play", label: "Studio", icon: "play", shortcut: "Alt+1" },
  { id: "quests", label: "Quests", icon: "map", shortcut: "Alt+2" },
  { id: "create", label: "Designer", icon: "hammer", shortcut: "Alt+3" },
  { id: "programs", label: "Scripts", icon: "folder", shortcut: "Alt+4" },
  { id: "badges", label: "Telemetry", icon: "trophy", shortcut: "Alt+5" },
  { id: "settings", label: "Settings", icon: "settings", shortcut: "Alt+6" },
];

function nowStamp(): string {
  const d = new Date();
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

export function CodeQuestApp({ initialState }: { initialState: AppState }) {
  const [state, setState] = useState<AppState>(initialState);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [view, setView] = useState<View>("play");
  const [editorLayout, setEditorLayout] = useState<EditorLayout>("blocks");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("mission");
  const [mobilePane, setMobilePane] = useState<MobilePane>("editor");
  const [openMenu, setOpenMenu] = useState<MenuId>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [syncState, setSyncState] = useState<"synced" | "saving" | "offline">("synced");

  // Resizable studio panes
  const [leftWidth, setLeftWidth] = useState(246);
  const [rightWidth, setRightWidth] = useState(404);
  const [showTrail, setShowTrail] = useState(true);

  const [currentLevelId, setCurrentLevelId] = useState<string>(() => {
    const firstIncomplete = QUEST_LEVELS.find(
      (l) => !initialState.progress.find((p) => p.levelId === l.id && p.completed),
    );
    return firstIncomplete?.id ?? "straight-line";
  });
  const [overrideLevel, setOverrideLevel] = useState<Level | null>(null);

  const [program, setProgram] = useState<Block[]>([]);
  const [history, setHistory] = useState<Block[][]>([]);
  const [future, setFuture] = useState<Block[][]>([]);
  const [robot, setRobot] = useState<ExecutionState>(() => createInitialState(LEVELS[1]));
  const [trailCells, setTrailCells] = useState<Set<string>>(new Set());
  const [consoleLogs, setConsoleLogs] = useState<ConsoleEntry[]>([]);
  const [runStatus, setRunStatus] = useState<RunStatus>("idle");
  const [runningIds, setRunningIds] = useState<Set<string>>(new Set());
  const [errorId, setErrorId] = useState<string | null>(null);
  const [bump, setBump] = useState(false);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [lessonChoice, setLessonChoice] = useState<number | null>(null);
  const [certificateOpen, setCertificateOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [tapTargetParentId, setTapTargetParentId] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ payload: DragPayload; x: number; y: number } | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);

  const runnerRef = useRef<Runner | null>(null);
  const pointerRef = useRef<{ payload: DragPayload; startX: number; startY: number; active: boolean } | null>(null);
  const speedRef = useRef(initialState.settings.speed);
  const reducedMotionRef = useRef(initialState.settings.reducedMotion);
  const hydratedRef = useRef(false);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logSeqRef = useRef(0);
  const importFileRef = useRef<HTMLInputElement>(null);
  const consoleEndRef = useRef<HTMLDivElement>(null);

  speedRef.current = state.settings.speed;
  reducedMotionRef.current = state.settings.reducedMotion;

  const currentLevel = useMemo<Level>(() => {
    if (overrideLevel) return overrideLevel;
    if (currentLevelId.startsWith("custom:")) {
      const id = currentLevelId.slice(7);
      const custom = state.customLevels.find((c) => c.id === id);
      if (custom) {
        return {
          ...gridFromCustom({
            grid: custom.grid,
            startFacing: (custom.startFacing as Level["startFacing"]) || "right",
          }),
          id: currentLevelId,
          name: custom.name,
          objective: custom.description || "Reach the ⭐ in your custom quest!",
        };
      }
    }
    return getLevel(currentLevelId) ?? LEVELS[1];
  }, [currentLevelId, overrideLevel, state.customLevels]);

  const progressMap = useMemo(() => new Map(state.progress.map((p) => [p.levelId, p])), [state.progress]);
  const totalStars = useMemo(() => state.progress.reduce((sum, p) => sum + p.stars, 0), [state.progress]);
  const blockCount = useMemo(() => countBlocks(program), [program]);
  const isRunning = runStatus === "running" || runStatus === "paused";

  const pushLog = useCallback((tone: ConsoleEntry["tone"], text: string) => {
    setConsoleLogs((prev) => [
      ...prev.slice(-79),
      { id: ++logSeqRef.current, time: nowStamp(), tone, text },
    ]);
  }, []);

  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ block: "nearest" });
  }, [consoleLogs]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast((t) => (t === message ? null : t)), 2800);
  }, []);

  const changeTheme = useCallback((next: "dark" | "light") => {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("consica-theme", next);
      localStorage.setItem("cq-theme", next);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("consica-theme") || localStorage.getItem("cq-theme");
      const next =
        stored === "light" || stored === "dark"
          ? stored
          : window.matchMedia("(prefers-color-scheme: light)").matches
            ? "light"
            : "dark";
      setTheme(next);
      document.documentElement.dataset.theme = next;
    } catch {
      // ignore
    }
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    const onStorage = (e: StorageEvent) => {
      if (e.key === "consica-theme" && (e.newValue === "light" || e.newValue === "dark")) {
        setTheme(e.newValue);
        document.documentElement.dataset.theme = e.newValue;
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const patchSettings = useCallback(
    (patch: Partial<SettingsData>) => {
      setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
      if (typeof patch.muted === "boolean") sound.muted = patch.muted;
      setSyncState("saving");
      void saveSettings(patch)
        .then(() => setSyncState("synced"))
        .catch(() => {
          setSyncState("offline");
          showToast("Settings not saved on this device.");
        });
    },
    [showToast],
  );

  useEffect(() => {
    sound.muted = initialState.settings.muted;
    document.body.dataset.reducedMotion = String(initialState.settings.reducedMotion);
  }, [initialState.settings.muted, initialState.settings.reducedMotion]);

  useEffect(() => {
    document.body.dataset.reducedMotion = String(state.settings.reducedMotion);
  }, [state.settings.reducedMotion]);

  // Close top menu when clicking outside
  useEffect(() => {
    if (!openMenu) return;
    const close = () => setOpenMenu(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [openMenu]);

  const stopRunner = useCallback(() => {
    const runner = runnerRef.current;
    if (runner) {
      runner.abort = true;
      if (runner.timer) clearTimeout(runner.timer);
      runner.timer = null;
      runner.wake?.();
      runner.wake = null;
      runnerRef.current = null;
    }
    setRunningIds(new Set());
    setErrorId(null);
    setBump(false);
  }, []);

  const loadDraft = useCallback(
    (id: string, levelForReset: Level) => {
      stopRunner();
      setRunStatus("idle");
      setFeedback(null);
      setHintsUsed(0);
      setLessonChoice(null);
      setTapTargetParentId(null);
      const init = createInitialState(levelForReset);
      setRobot(init);
      setTrailCells(new Set([`${init.x},${init.y}`]));
      setConsoleLogs([
        {
          id: ++logSeqRef.current,
          time: nowStamp(),
          tone: "info",
          text: `Loaded quest "${levelForReset.name}" — Robot ready at ${boardPosition(init)}.`,
        },
      ]);
      try {
        const raw = localStorage.getItem(`cq-draft:${id}`);
        setProgram(raw ? sanitizeProgram(JSON.parse(raw)) : []);
      } catch {
        setProgram([]);
      }
      setHistory([]);
      setFuture([]);
    },
    [stopRunner],
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const share = params.get("share");
    if (share) {
      const decoded = decodeShare(share);
      if (decoded) {
        const level = { ...gridFromCustom(decoded), name: decoded.name };
        setOverrideLevel(level);
        setCurrentLevelId("share");
        loadDraft("share", level);
        hydratedRef.current = true;
        showToast(`Loaded shared quest: ${decoded.name}`);
        return;
      }
    }
    const requested = params.get("level");
    if (requested && getLevel(requested)) {
      const lvl = getLevel(requested)!;
      setCurrentLevelId(lvl.id);
      loadDraft(lvl.id, lvl);
    } else {
      loadDraft(currentLevelId, currentLevel);
    }
    hydratedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(`cq-draft:${currentLevelId}`, JSON.stringify(program));
      } catch {
        // ignore
      }
    }, 220);
    return () => {
      if (draftTimer.current) clearTimeout(draftTimer.current);
    };
  }, [program, currentLevelId]);

  const commit = useCallback(
    (next: Block[]) => {
      setHistory((h) => [...h.slice(-29), program]);
      setFuture([]);
      setProgram(next);
    },
    [program],
  );

  const undo = useCallback(() => {
    if (!history.length || isRunning) return;
    const previous = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [program, ...f]);
    setProgram(previous);
    sound.play("click");
  }, [history, isRunning, program]);

  const redo = useCallback(() => {
    if (!future.length || isRunning) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, program]);
    setProgram(next);
    sound.play("click");
  }, [future, isRunning, program]);

  const canFit = useCallback(
    (candidate: Block[]) => countBlocks(candidate) <= MAX_BLOCKS && maxTreeDepth(candidate) <= MAX_DEPTH,
    [],
  );

  const addFromToolbox = useCallback(
    (key: ToolboxKey, parentId: string | null = tapTargetParentId) => {
      if (isRunning) return;
      const fresh = createBlock(key);
      const parentOk = (() => {
        if (!parentId) return false;
        const { id, branch } = splitParentId(parentId);
        const p = findBlock(program, id);
        if (!p) return false;
        return branch === "else" ? p.type === "ifElse" : "children" in p;
      })();
      const targetParent = parentOk ? parentId : null;
      const siblingCount = getChildrenOfParent(program, targetParent).length;
      const next = insertBlockInTree(program, targetParent, siblingCount, fresh);
      if (!canFit(next)) {
        showToast(`Workspace limit: max ${MAX_BLOCKS} blocks & ${MAX_DEPTH} depth.`);
        return;
      }
      commit(next);
      sound.play("drop");
    },
    [canFit, commit, isRunning, program, showToast, tapTargetParentId],
  );

  const handleChange = useCallback(
    (id: string, updater: (b: Block) => Block) => {
      commit(updateBlockInTree(program, id, updater));
    },
    [commit, program],
  );

  const handleDuplicate = useCallback(
    (id: string) => {
      if (isRunning) return;
      const target = findBlock(program, id);
      if (!target) return;
      const loc = findBlockLocation(program, id);
      if (!loc) return;
      const copy = cloneBlock(target);
      const next = insertBlockInTree(program, loc.parentId, loc.index + 1, copy);
      if (!canFit(next)) {
        showToast(`Workspace limit: max ${MAX_BLOCKS} blocks.`);
        return;
      }
      commit(next);
      sound.play("drop");
    },
    [canFit, commit, isRunning, program, showToast],
  );

  const handleRemove = useCallback(
    (id: string) => {
      if (isRunning) return;
      if (tapTargetParentId === id) setTapTargetParentId(null);
      commit(removeBlockFromTree(program, id));
      sound.play("remove");
    },
    [commit, isRunning, program, tapTargetParentId],
  );

  const handleReorder = useCallback(
    (id: string, delta: -1 | 1) => {
      if (isRunning) return;
      const loc = findBlockLocation(program, id);
      if (!loc) return;
      const siblings = getChildrenOfParent(program, loc.parentId);
      const nextIndex = loc.index + delta;
      if (nextIndex < 0 || nextIndex >= siblings.length) return;
      const without = removeBlockFromTree(program, id);
      const block = findBlock(program, id)!;
      commit(insertBlockInTree(without, loc.parentId, nextIndex, block));
      sound.play("click");
    },
    [commit, isRunning, program],
  );

  const performDrop = useCallback(
    (payload: DragPayload, target: DropTarget) => {
      if (isRunning) return;
      let newBlock: Block;
      let base: Block[];
      let index = target.index;

      if (payload.source === "toolbox") {
        newBlock = createBlock(payload.key);
        base = program;
      } else {
        const existing = findBlock(program, payload.id);
        if (!existing) return;
        const targetOwnerId = target.parentId ? splitParentId(target.parentId).id : null;
        if (targetOwnerId && findBlock([existing], targetOwnerId)) {
          showToast("Cannot nest a block inside itself.");
          return;
        }
        newBlock = cloneBlock(existing);
        base = removeBlockFromTree(program, payload.id);
        const loc = findBlockLocation(program, payload.id);
        if (loc && loc.parentId === target.parentId && loc.index < index) index -= 1;
      }

      const next = insertBlockInTree(base, target.parentId, index, newBlock);
      if (!canFit(next)) {
        showToast(`Workspace limit: max ${MAX_BLOCKS} blocks & ${MAX_DEPTH} depth.`);
        return;
      }
      commit(next);
      setTapTargetParentId(target.parentId);
      sound.play("drop");
    },
    [canFit, commit, isRunning, program, showToast],
  );

  const computeDropTarget = useCallback((x: number, y: number): DropTarget | null => {
    const elements = document.elementsFromPoint(x, y);
    const zone = elements.find(
      (el) => el instanceof HTMLElement && el.hasAttribute("data-drop-parent"),
    ) as HTMLElement | undefined;
    if (!zone) return null;
    const parentId = zone.getAttribute("data-drop-parent") || null;
    const children = Array.from(zone.children).filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el.hasAttribute("data-block-id"),
    );
    let index = children.length;
    for (let i = 0; i < children.length; i++) {
      const rect = children[i].getBoundingClientRect();
      if (y < rect.top + rect.height / 2) {
        index = i;
        break;
      }
    }
    return { parentId, index };
  }, []);

  const startPointerDrag = useCallback(
    (e: ReactPointerEvent<HTMLElement>, payload: DragPayload) => {
      if (isRunning) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      pointerRef.current = { payload, startX, startY, active: false };

      const onMove = (ev: PointerEvent) => {
        const pending = pointerRef.current;
        if (!pending) return;
        const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
        if (!pending.active && dist > 7) pending.active = true;
        if (pending.active) {
          setDrag({ payload: pending.payload, x: ev.clientX, y: ev.clientY });
          setDropTarget(computeDropTarget(ev.clientX, ev.clientY));
        }
      };
      const onUp = (ev: PointerEvent) => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        const pending = pointerRef.current;
        pointerRef.current = null;
        if (!pending) return;
        if (pending.active) {
          const target = computeDropTarget(ev.clientX, ev.clientY);
          if (target) performDrop(pending.payload, target);
        } else if (pending.payload.source === "toolbox") {
          addFromToolbox(pending.payload.key);
        }
        setDrag(null);
        setDropTarget(null);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    },
    [addFromToolbox, computeDropTarget, isRunning, performDrop],
  );

  // Splitter resize handler
  const startResize = useCallback(
    (which: "left" | "right", e: ReactPointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      const startX = e.clientX;
      const startW = which === "left" ? leftWidth : rightWidth;
      const el = e.currentTarget;
      el.dataset.dragging = "true";

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        if (which === "left") {
          setLeftWidth(Math.max(195, Math.min(340, startW + dx)));
        } else {
          setRightWidth(Math.max(320, Math.min(540, startW - dx)));
        }
      };
      const onUp = () => {
        el.dataset.dragging = "false";
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [leftWidth, rightWidth],
  );

  const recordAttempt = useCallback(
    async (completed: boolean, moves: number, blocks: number, hints: number) => {
      const id = currentLevel.id;
      const trackable =
        getLevel(id) || (id.startsWith("custom:") && /^[0-9a-f-]{36}$/i.test(id.slice(7)));
      if (!trackable) return;
      setSyncState("saving");
      try {
        const { progress } = await saveProgress({
          levelId: id,
          completed,
          moves,
          blocks,
          hintsUsed: hints,
        });
        setState((prev) => ({
          ...prev,
          progress: [...prev.progress.filter((p) => p.levelId !== progress.levelId), progress],
        }));
        setSyncState("synced");
      } catch {
        setSyncState("offline");
      }
    },
    [currentLevel.id],
  );

  const applyEvent = useCallback(
    (event: ExecutionEvent, activeLevel: Level, lastPosRef: { x: number; y: number }) => {
      switch (event.kind) {
        case "enter": {
          setRunningIds((prev) => {
            const next = new Set(prev);
            if (!event.isControl) {
              // Keep active control parents lit while highlighting current action
              for (const id of prev) {
                const b = findBlock(program, id);
                if (b && !("children" in b)) next.delete(id);
              }
            }
            next.add(event.blockId);
            return next;
          });
          if (event.isControl && event.iteration) {
            sound.play("loop");
            const b = findBlock(program, event.blockId);
            if (b) pushLog("info", `↻ ${blockSummary(b)} — cycle #${event.iteration}`);
          }
          break;
        }
        case "move": {
          lastPosRef.x = event.to.x;
          lastPosRef.y = event.to.y;
          setRobot((prev) => ({
            x: event.to.x,
            y: event.to.y,
            facing: event.facing,
            moves: event.moves,
            steps: prev.steps + 1,
          }));
          setTrailCells((prev) => {
            const next = new Set(prev);
            next.add(`${event.to.x},${event.to.y}`);
            return next;
          });
          pushLog("step", `→ Move ${DIRECTION_LABEL[event.direction]} to ${boardPosition(event.to)} (move #${event.moves})`);
          sound.play("move");
          break;
        }
        case "turn": {
          setRobot((prev) => ({ ...prev, facing: event.facing, steps: prev.steps + 1 }));
          pushLog("step", `↻ Heading ${DIRECTION_LABEL[event.facing].toUpperCase()}`);
          sound.play("turn");
          break;
        }
        case "win": {
          stopRunner();
          setRunStatus("won");
          sound.play("win");
          setConfettiTrigger((t) => t + 1);
          const totalBlocks = countBlocks(program);
          const stars = activeLevel.isSandbox ? 0 : computeStars(activeLevel, event.moves, totalBlocks, hintsUsed);
          pushLog(
            "win",
            `★ Target reached in ${event.moves} moves (${totalBlocks} blocks)${stars ? ` · ${"★".repeat(stars)}` : ""}`,
          );
          const nextIdx = QUEST_LEVELS.findIndex((l) => l.id === activeLevel.id);
          const nextLevelId =
            nextIdx >= 0 && nextIdx < QUEST_LEVELS.length - 1 ? QUEST_LEVELS[nextIdx + 1].id : undefined;
          setFeedback({
            tone: "success",
            title: activeLevel.isSandbox ? "Simulation Complete" : "Quest Accomplished!",
            message: activeLevel.isSandbox
              ? `Robot completed ${event.moves} moves in Free World.`
              : `Reached ⭐ in ${event.moves} moves using ${totalBlocks} blocks.`,
            stars,
            moves: event.moves,
            blocks: totalBlocks,
            canContinue: Boolean(nextLevelId),
            nextLevelId,
          });
          void recordAttempt(!activeLevel.isSandbox, event.moves, totalBlocks, hintsUsed);
          break;
        }
        case "error": {
          stopRunner();
          setRunStatus("error");
          if (event.blockId) setErrorId(event.blockId);
          if (event.code === "wall" || event.code === "bounds") {
            setBump(true);
            setTimeout(() => setBump(false), 450);
          }
          const failedBlock = event.blockId ? findBlock(program, event.blockId) : null;
          const guide = failedBlock ? ` Stopped at: ${blockSummary(failedBlock)}.` : "";
          pushLog("error", `✕ Runtime Halt [${event.code}]: ${event.message}${guide}`);
          sound.play("error");
          setFeedback({
            tone: "error",
            title: event.code === "wall" ? "Collision Detected 🧱" : event.code === "bounds" ? "Out of Bounds ⛔" : "Runtime Exception",
            message: `${event.message}${guide}`,
          });
          void recordAttempt(false, 0, countBlocks(program), hintsUsed);
          break;
        }
        case "finish": {
          stopRunner();
          setRunStatus("finished");
          const goalPos = findCell(activeLevel.grid, 2);
          if (goalPos) {
            sound.play("error");
            pushLog(
              "error",
              `⚠ Halted at ${boardPosition(lastPosRef)} — Star is at ${boardPosition(goalPos)}.`,
            );
            setFeedback({
              tone: "error",
              title: "Program Finished Off-Target 🎯",
              message: `Robot stopped at ${boardPosition(lastPosRef)}, while ⭐ is at ${boardPosition(goalPos)}. Adjust your blocks and re-run!`,
            });
            void recordAttempt(false, event.moves, countBlocks(program), hintsUsed);
          } else {
            sound.play("win");
            pushLog("info", `✓ Sandbox run completed (${event.moves} moves).`);
          }
          break;
        }
      }
    },
    [hintsUsed, program, pushLog, recordAttempt, stopRunner],
  );

  const startRun = useCallback(
    async (opts?: { startPaused?: boolean }) => {
      if (!program.length) {
        showToast("Script is empty — add blocks from the Palette first.");
        return;
      }
      stopRunner();
      setMobilePane("stage");
      const start = createInitialState(currentLevel);
      const lastPosRef = { x: start.x, y: start.y };
      setRobot(start);
      setTrailCells(new Set([`${start.x},${start.y}`]));
      setFeedback(null);
      setErrorId(null);
      const beginPaused = Boolean(opts?.startPaused);
      setRunStatus(beginPaused ? "paused" : "running");
      pushLog("info", beginPaused ? "⏭ Step Debugger attached (step 1)..." : "▶ Executing script...");

      const runner: Runner = {
        abort: false,
        paused: beginPaused,
        stepOnce: beginPaused,
        wake: null,
        timer: null,
      };
      runnerRef.current = runner;

      const gate = async (event: ExecutionEvent) => {
        if (runner.abort) throw new Error("aborted");
        if (event.kind === "enter" && !event.isControl) return;
        while (runner.paused && !runner.stepOnce && !runner.abort) {
          await new Promise<void>((resolve) => {
            runner.wake = resolve;
          });
          runner.wake = null;
        }
        if (runner.abort) throw new Error("aborted");

        const wasStepping = runner.stepOnce;
        runner.stepOnce = false;

        if (!wasStepping) {
          const delays = SPEED_DELAY[speedRef.current];
          const base = event.kind === "enter" ? delays.control : delays.action;
          const ms = reducedMotionRef.current ? Math.min(base, 90) : base;
          if (ms > 0) {
            await new Promise<void>((resolve) => {
              runner.timer = setTimeout(resolve, ms);
            });
            runner.timer = null;
          }
        }
        if (runner.abort) throw new Error("aborted");
      };

      try {
        for (const event of executeProgram(program, currentLevel)) {
          await gate(event);
          applyEvent(event, currentLevel, lastPosRef);
          if (event.kind === "win" || event.kind === "error" || event.kind === "finish") break;
        }
      } catch {
        // Aborted by Stop
      } finally {
        if (runnerRef.current === runner) runnerRef.current = null;
      }
    },
    [applyEvent, currentLevel, program, pushLog, showToast, stopRunner],
  );

  const handleStop = useCallback(() => {
    stopRunner();
    setRunStatus("idle");
    pushLog("info", "■ Execution stopped by user.");
    sound.play("click");
  }, [pushLog, stopRunner]);

  const handleResetRobot = useCallback(() => {
    stopRunner();
    setRunStatus("idle");
    const init = createInitialState(currentLevel);
    setRobot(init);
    setTrailCells(new Set([`${init.x},${init.y}`]));
    pushLog("info", `↺ Robot reset to ${boardPosition(init)}.`);
    sound.play("click");
  }, [currentLevel, pushLog, stopRunner]);

  const handlePause = useCallback(() => {
    const runner = runnerRef.current;
    if (!runner) return;
    runner.paused = !runner.paused;
    setRunStatus(runner.paused ? "paused" : "running");
    if (!runner.paused) runner.wake?.();
    pushLog("info", runner.paused ? "⏸ Execution paused." : "▶ Execution resumed.");
    sound.play("click");
  }, [pushLog]);

  const handleStep = useCallback(() => {
    const runner = runnerRef.current;
    if (!runner) {
      void startRun({ startPaused: true });
      sound.play("click");
      return;
    }
    runner.paused = true;
    runner.stepOnce = true;
    setRunStatus("paused");
    runner.wake?.();
    sound.play("click");
  }, [startRun]);

  const selectLevel = useCallback(
    (id: string) => {
      const level = getLevel(id);
      if (!level) return;
      setOverrideLevel(null);
      setCurrentLevelId(id);
      setView("play");
      loadDraft(id, level);
      window.history.replaceState(null, "", `?level=${encodeURIComponent(id)}`);
      sound.play("click");
    },
    [loadDraft],
  );

  const openCustom = useCallback(
    (custom: CustomLevelData) => {
      const level = {
        ...gridFromCustom({
          grid: custom.grid,
          startFacing: (custom.startFacing as Level["startFacing"]) || "right",
        }),
        id: `custom:${custom.id}`,
        name: custom.name,
        objective: custom.description || "Reach the ⭐ in your custom quest!",
      };
      setOverrideLevel(null);
      setCurrentLevelId(level.id);
      setView("play");
      loadDraft(level.id, level);
      sound.play("click");
    },
    [loadDraft],
  );

  const playtestLevel = useCallback(
    (payload: { name: string; grid: number[][]; startFacing: Level["startFacing"] }) => {
      const level = {
        ...gridFromCustom(payload),
        name: payload.name,
      };
      setOverrideLevel(level);
      setCurrentLevelId("preview");
      setView("play");
      loadDraft("preview", level);
      sound.play("click");
    },
    [loadDraft],
  );

  const saveProgram = useCallback(
    async (name: string) => {
      if (!program.length) {
        showToast("Cannot save an empty script.");
        return;
      }
      setSyncState("saving");
      try {
        const { program: saved } = await createProgram({
          name,
          levelId: currentLevel.id,
          program,
        });
        setState((prev) => ({ ...prev, programs: [saved, ...prev.programs] }));
        setSyncState("synced");
        sound.play("drop");
        showToast(`Saved snapshot "${saved.name}"`);
      } catch {
        setSyncState("offline");
        showToast("Could not save on this device.");
      }
    },
    [currentLevel.id, program, showToast],
  );

  const exportCurrentJson = useCallback(() => {
    if (!program.length) {
      showToast("Script is empty.");
      return;
    }
    const slug = currentLevel.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "script";
    const blob = new Blob(
      [JSON.stringify({ name: `${currentLevel.name} Script`, levelId: currentLevel.id, program }, null, 2)],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}.cq.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${slug}.cq.json`);
  }, [currentLevel.id, currentLevel.name, program, showToast]);

  const deleteProgram = useCallback(
    async (id: string) => {
      await removeProgram(id);
      setState((prev) => ({ ...prev, programs: prev.programs.filter((p) => p.id !== id) }));
      showToast("Script deleted.");
    },
    [showToast],
  );

  const loadProgram = useCallback(
    (p: ProgramData) => {
      stopRunner();
      setProgram(sanitizeProgram(p.program));
      setHistory([]);
      setFuture([]);
      const init = createInitialState(currentLevel);
      setRobot(init);
      setTrailCells(new Set([`${init.x},${init.y}`]));
      setRunStatus("idle");
      setFeedback(null);
      setView("play");
      sound.play("drop");
      showToast(`Loaded "${p.name}"`);
    },
    [currentLevel, showToast, stopRunner],
  );

  const importJsonBlocks = useCallback(
    (blocks: Block[], label?: string) => {
      stopRunner();
      commit(blocks);
      setView("play");
      sound.play("drop");
      showToast(`Imported ${label ?? "script"} (${countBlocks(blocks)} blocks)`);
    },
    [commit, showToast, stopRunner],
  );

  const saveCustomLevel = useCallback(
    async (payload: {
      name: string;
      description: string;
      grid: number[][];
      startFacing: Level["startFacing"];
    }) => {
      setSyncState("saving");
      const { customLevel } = await createCustomLevel(payload);
      setState((prev) => ({ ...prev, customLevels: [customLevel, ...prev.customLevels] }));
      setSyncState("synced");
    },
    [],
  );

  const deleteCustomLevel = useCallback(async (id: string) => {
    await removeCustomLevel(id);
    setState((prev) => ({ ...prev, customLevels: prev.customLevels.filter((c) => c.id !== id) }));
  }, []);

  const renamePlayer = useCallback(
    async (displayName: string) => {
      const res = await renamePlayerStore(displayName);
      setState((prev) => ({ ...prev, player: { ...prev.player, displayName: res.displayName } }));
      showToast("Callsign updated!");
    },
    [showToast],
  );

  const resetAll = useCallback(async () => {
    await resetPlayer();
    setState((prev) => ({ ...prev, progress: [], programs: [], customLevels: [] }));
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith("cq-draft:"))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore
    }
    selectLevel("straight-line");
    showToast("Workspace reset complete.");
  }, [selectLevel, showToast]);

  const loadExample = useCallback(() => {
    if (!currentLevel.sampleSolution || isRunning) return;
    stopRunner();
    const cloned = currentLevel.sampleSolution.map(cloneBlock);
    commit(cloned);
    const init = createInitialState(currentLevel);
    setRobot(init);
    setTrailCells(new Set([`${init.x},${init.y}`]));
    setRunStatus("idle");
    setFeedback(null);
    sound.play("drop");
    showToast("Reference solution loaded into editor.");
  }, [commit, currentLevel, isRunning, showToast, stopRunner]);

  const exportProgressCsv = useCallback(() => {
    const esc = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const rows: string[][] = [
      ["Quest", "Chapter", "Concept", "Completed", "Stars", "Best Moves", "Best Blocks", "Attempts"],
    ];
    const addRow = (name: string, chapter: string, concept: string, levelId: string) => {
      const p = state.progress.find((x) => x.levelId === levelId);
      rows.push([
        name,
        chapter,
        concept,
        p?.completed ? "yes" : "no",
        String(p?.stars ?? 0),
        p?.bestMoves != null ? String(p.bestMoves) : "",
        p?.bestBlocks != null ? String(p.bestBlocks) : "",
        String(p?.attempts ?? 0),
      ]);
    };
    for (const l of QUEST_LEVELS) addRow(l.name, l.chapter, l.concept, l.id);
    for (const c of state.customLevels) addRow(c.name, "Custom", "Custom quest", `custom:${c.id}`);
    const csv = rows.map((r) => r.map(esc).join(",")).join("\r\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = state.player.displayName.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "explorer";
    a.href = url;
    a.download = `codequest-progress-${slug}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Progress exported as a CSV file.");
  }, [showToast, state.customLevels, state.player.displayName, state.progress]);

  const openCertificate = useCallback(() => {
    setCertificateOpen(true);
  }, []);

  const certificateDate = useMemo(
    () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
    // Keep the date stable while the dialog is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [certificateOpen],
  );

  // Global IDE Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isEditingField = tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        setPaletteQuery("");
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveProgram(`${currentLevel.name} Snapshot`);
        return;
      }
      if (!isEditingField && e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if (e.key === "F5" && !e.shiftKey) {
        e.preventDefault();
        if (runStatus === "paused") handlePause();
        else if (!isRunning) void startRun();
        return;
      }
      if ((e.key === "F5" && e.shiftKey) || (e.key === "Escape" && isRunning)) {
        e.preventDefault();
        handleStop();
        return;
      }
      if (e.key === "F6" && isRunning) {
        e.preventDefault();
        handlePause();
        return;
      }
      if (e.key === "F10") {
        e.preventDefault();
        handleStep();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !isRunning) {
        e.preventDefault();
        void startRun();
        return;
      }
      if (isEditingField) return;

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))
      ) {
        e.preventDefault();
        redo();
      } else if (e.altKey && ["1", "2", "3", "4", "5", "6"].includes(e.key)) {
        e.preventDefault();
        const item = NAV[Number(e.key) - 1];
        if (item) setView(item.id);
      } else if (e.key === "Escape" && tapTargetParentId) {
        setTapTargetParentId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    currentLevel.name,
    handlePause,
    handleStep,
    handleStop,
    isRunning,
    redo,
    runStatus,
    saveProgram,
    startRun,
    tapTargetParentId,
    undo,
  ]);

  // Sensor Watch data for current robot cell
  const sensorReadings = useMemo(() => {
    const describe = (dir: Direction) => {
      const c = cellAt(currentLevel.grid, robot.x + DELTA[dir].dx, robot.y + DELTA[dir].dy);
      if (c === -1) return { status: "EDGE", tone: "text-rose-400 bg-rose-500/15" };
      if (c === 1) return { status: "WALL 🧱", tone: "text-amber-300 bg-amber-500/15" };
      if (c === 2) return { status: "STAR ⭐", tone: "text-emerald-300 bg-emerald-500/20" };
      return { status: "CLEAR", tone: "text-emerald-400 bg-emerald-500/15" };
    };
    return {
      ahead: describe(robot.facing),
      up: describe("up"),
      right: describe("right"),
      down: describe("down"),
      left: describe("left"),
      onGoal: cellAt(currentLevel.grid, robot.x, robot.y) === 2,
    };
  }, [currentLevel.grid, robot.facing, robot.x, robot.y]);

  const builtInIndex = LEVELS.findIndex((l) => l.id === currentLevel.id);
  const prevQuest = builtInIndex > 0 ? LEVELS[builtInIndex - 1] : null;
  const nextQuest = builtInIndex >= 0 && builtInIndex < LEVELS.length - 1 ? LEVELS[builtInIndex + 1] : null;
  const nextModalLevel = feedback?.nextLevelId ? getLevel(feedback.nextLevelId) : undefined;
  const currentProgress = progressMap.get(currentLevel.id);
  const nestTargetInfo = tapTargetParentId ? splitParentId(tapTargetParentId) : null;
  const nestTargetBlock = nestTargetInfo ? findBlock(program, nestTargetInfo.id) : null;
  const nestTargetLabel = nestTargetBlock
    ? nestTargetInfo?.branch === "else"
      ? `${blockSummary(nestTargetBlock)} → Else`
      : blockSummary(nestTargetBlock)
    : "Root Script";
  const ghostBlock = drag
    ? drag.payload.source === "toolbox"
      ? createBlock(drag.payload.key)
      : findBlock(program, drag.payload.id)
    : null;

  const filteredPaletteLevels = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    return LEVELS.filter(
      (l) => !q || l.name.toLowerCase().includes(q) || l.chapter.toLowerCase().includes(q) || l.concept.toLowerCase().includes(q),
    );
  }, [paletteQuery]);

  return (
    <div className="cq-shell">
      {/* Hidden file input for File -> Import */}
      <input
        ref={importFileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            const parsed = JSON.parse(await file.text()) as { name?: string; program?: unknown };
            const blocks = sanitizeProgram(Array.isArray(parsed) ? parsed : parsed.program);
            if (!blocks.length) {
              showToast("Invalid or empty .cq.json file.");
              return;
            }
            importJsonBlocks(blocks, typeof parsed.name === "string" ? parsed.name : file.name);
          } catch {
            showToast("Could not read JSON file.");
          }
        }}
      />

      {/* TOP APPLICATION TITLEBAR & TRANSPORT BAR */}
      <header className="cq-titlebar">
        {/* App Brand */}
        <button
          type="button"
          onClick={() => setView("play")}
          className="flex items-center gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-white/5"
          title="Code Quest Studio"
        >
          <span className="cq-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 150 150" width="22" height="22" fill="currentColor"><path d="m83.4 148.9c-5.8 0.4-9.3 0.1-9.4 0.1-39.8-1.1-71.2-33-71.2-73.5 0-39.7 33-74.6 74.2-74.3 2 0 3.9 0.1 5.9 0.3l0.5 0.1v31.8c-2.1-0.3-4.3-0.5-6.8-0.5-21.6 0-42.4 16.9-42.4 42.6 0 21.2 16.7 42.2 42.2 42.2h71v31.3h-64v-0.1z"/><path d="m90 1.6v59.9c0 19.6 15.2 43.1 43.7 43.1h13.6v-29.4h-13.2c-8.2 0-14-6-14-13.3v-60.3h-30.1z"/><path d="m83.4 54.5c-1.8-0.6-3.7-1.1-6.8-1.1-10.7 0-21.3 8.6-21.3 21.8 0 9.2 7.1 21 21.3 21 8.1 0 12.6-3.5 15.9-6.6-4.8-6.7-9.1-15.5-9.1-27.2v-7.9z"/></svg>
          </span>
          <span className="hidden sm:inline-flex items-baseline gap-1.5">
            <span className="text-sm font-black tracking-tight text-white">Code Quest</span>
            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-widest text-emerald-300">
              Studio
            </span>
          </span>
        </button>

        {/* Native Application Menus (Desktop/Tablet) */}
        <nav aria-label="Application menu" className="hidden lg:flex items-center gap-0.5 text-xs">
          {(
            [
              {
                id: "file" as const,
                label: "File",
                items: [
                  {
                    label: "New Empty Script",
                    shortcut: "Clear",
                    disabled: !program.length || isRunning,
                    action: () => {
                      commit([]);
                      setTapTargetParentId(null);
                    },
                  },
                  {
                    label: "Save Snapshot",
                    shortcut: "Ctrl+S",
                    disabled: !program.length,
                    action: () => void saveProgram(`${currentLevel.name} Snapshot`),
                  },
                  {
                    label: "Open Script Manager...",
                    shortcut: "Alt+4",
                    action: () => setView("programs"),
                  },
                  {
                    label: "Import Script (.cq.json)...",
                    action: () => importFileRef.current?.click(),
                  },
                  {
                    label: "Export Script (.cq.json)",
                    disabled: !program.length,
                    action: exportCurrentJson,
                  },
                ],
              },
              {
                id: "edit" as const,
                label: "Edit",
                items: [
                  { label: "Undo", shortcut: "Ctrl+Z", disabled: !history.length || isRunning, action: undo },
                  { label: "Redo", shortcut: "Ctrl+Y", disabled: !future.length || isRunning, action: redo },
                  {
                    label: "Load Reference Solution",
                    disabled: !currentLevel.sampleSolution || isRunning,
                    action: loadExample,
                  },
                  {
                    label: "Reset Insert Target to Root",
                    shortcut: "Esc",
                    disabled: !tapTargetParentId,
                    action: () => setTapTargetParentId(null),
                  },
                ],
              },
              {
                id: "run" as const,
                label: "Run",
                items: [
                  { label: "Run Script", shortcut: "F5", disabled: isRunning || !program.length, action: () => void startRun() },
                  { label: "Step Instruction", shortcut: "F10", disabled: !program.length, action: handleStep },
                  { label: runStatus === "paused" ? "Resume" : "Pause", shortcut: "F6", disabled: !isRunning, action: handlePause },
                  { label: "Stop Execution", shortcut: "Shift+F5", disabled: !isRunning, action: handleStop },
                  { label: "Reset Robot Position", action: handleResetRobot },
                ],
              },
              {
                id: "view" as const,
                label: "View",
                items: [
                  { label: "Blocks Canvas Only", action: () => { setView("play"); setEditorLayout("blocks"); } },
                  { label: "Split Blocks + Live Python", action: () => { setView("play"); setEditorLayout("split"); } },
                  { label: "Code Inspector Only", action: () => { setView("play"); setEditorLayout("code"); } },
                  {
                    label: `${state.settings.showCoordinates ? "✓ " : ""}Coordinate Rulers`,
                    action: () => patchSettings({ showCoordinates: !state.settings.showCoordinates }),
                  },
                  {
                    label: `${showTrail ? "✓ " : ""}Robot Path Breadcrumbs`,
                    action: () => setShowTrail((v) => !v),
                  },
                  {
                    label: `Switch to ${theme === "dark" ? "Studio Light" : "Studio Dark"}`,
                    action: () => changeTheme(theme === "dark" ? "light" : "dark"),
                  },
                  { label: "Toggle Fullscreen", shortcut: "F11", action: toggleFullscreen },
                ],
              },
              {
                id: "help" as const,
                label: "Help",
                items: [
                  { label: "Quest Command Palette...", shortcut: "Ctrl+K", action: () => setPaletteOpen(true) },
                  { label: "Keyboard Shortcuts...", shortcut: "?", action: () => setShortcutsOpen(true) },
                  {
                    label: "Reveal Mission Hint",
                    action: () => {
                      setView("play");
                      setInspectorTab("mission");
                      setHintsUsed((n) => Math.max(n, 1));
                    },
                  },
                ],
              },
            ] as const
          ).map((menu) => (
            <div key={menu.id} className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === menu.id ? null : menu.id))}
                className={`rounded-md px-2 py-1 font-semibold transition ${
                  openMenu === menu.id ? "bg-white/15 text-white" : "text-emerald-100/80 hover:bg-white/10 hover:text-white"
                }`}
              >
                {menu.label}
              </button>
              {openMenu === menu.id && (
                <div className="cq-menu-popover" role="menu">
                  {menu.items.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      role="menuitem"
                      disabled={"disabled" in item ? item.disabled : false}
                      onClick={() => {
                        setOpenMenu(null);
                        item.action();
                      }}
                      className="flex w-full items-center justify-between gap-4 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-emerald-50 hover:bg-emerald-500/20 disabled:opacity-35"
                    >
                      <span>{item.label}</span>
                      {"shortcut" in item && item.shortcut && (
                        <span className="cq-mono text-[10px] text-emerald-300/70">{item.shortcut}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>

        {/* Center Quick Quest Switcher */}
        <div className="mx-auto flex items-center gap-1">
          <button
            type="button"
            disabled={!prevQuest}
            onClick={() => prevQuest && selectLevel(prevQuest.id)}
            aria-label="Previous quest"
            title={prevQuest ? `Previous: ${prevQuest.name}` : "First quest"}
            className="cq-quest-arrow grid h-7 w-7 place-items-center rounded-md bg-white/5 text-emerald-100 hover:bg-white/15 disabled:opacity-30"
          >
            <Icon name="chevronLeft" size={15} />
          </button>
          <button
            type="button"
            onClick={() => {
              setPaletteOpen(true);
              setPaletteQuery("");
            }}
            title="Switch Quest (Ctrl+K)"
            className="cq-quest-switch flex h-7 max-w-[220px] sm:max-w-[280px] items-center gap-2 rounded-md border border-white/10 bg-white/5 px-2.5 text-xs font-bold text-white hover:bg-white/10"
          >
            <span aria-hidden="true">{currentLevel.emoji}</span>
            <span className="truncate">{currentLevel.name}</span>
            {currentProgress?.stars ? (
              <span className="text-[11px] text-amber-400">{"★".repeat(currentProgress.stars)}</span>
            ) : null}
            <Icon name="chevronDown" size={13} className="opacity-65 shrink-0" />
          </button>
          <button
            type="button"
            disabled={!nextQuest}
            onClick={() => nextQuest && selectLevel(nextQuest.id)}
            aria-label="Next quest"
            title={nextQuest ? `Next: ${nextQuest.name}` : "Last quest"}
            className="cq-quest-arrow grid h-7 w-7 place-items-center rounded-md bg-white/5 text-emerald-100 hover:bg-white/15 disabled:opacity-30"
          >
            <Icon name="chevronRight" size={15} />
          </button>
        </div>

        {/* Transport Bar */}
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/30 p-0.5">
          {runStatus === "paused" ? (
            <button
              type="button"
              onClick={handlePause}
              title="Resume (F5 / F6)"
                              className="flex h-7 items-center gap-1 rounded-full bg-emerald-500 px-3 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
            >
              <Icon name="play" size={14} /> <span className="hidden sm:inline">Resume</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isRunning || !program.length}
              onClick={() => void startRun()}
              title="Run Script (F5)"
              className="flex h-7 items-center gap-1 rounded-full bg-emerald-500 px-3 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-35"
            >
              <Icon name="play" size={14} /> <span className="hidden sm:inline">Run</span>
            </button>
          )}

          {runStatus === "running" && (
            <button
              type="button"
              onClick={handlePause}
              title="Pause (F6)"
              className="grid h-7 w-7 place-items-center rounded-md bg-amber-400 text-slate-950 hover:bg-amber-300"
              aria-label="Pause"
            >
              <Icon name="pause" size={14} />
            </button>
          )}

          <button
            type="button"
            disabled={!program.length}
            onClick={handleStep}
            title="Step Instruction (F10)"
            aria-label="Step instruction"
            className="flex h-7 items-center gap-1 rounded-md px-2 text-xs font-bold text-emerald-100 hover:bg-white/10 disabled:opacity-35"
          >
            <Icon name="step" size={14} /> <span className="hidden xl:inline">Step</span>
          </button>

          {isRunning ? (
            <button
              type="button"
              onClick={handleStop}
              title="Stop (Shift+F5 / Esc)"
              aria-label="Stop execution"
              className="flex h-7 items-center gap-1 rounded-md bg-rose-500 px-2 text-xs font-extrabold text-white hover:bg-rose-400"
            >
              <Icon name="stop" size={13} /> <span className="hidden sm:inline">Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleResetRobot}
              title="Reset Robot"
              aria-label="Reset robot"
              className="grid h-7 w-7 place-items-center rounded-md text-emerald-100/80 hover:bg-white/10 hover:text-white"
            >
              <Icon name="reset" size={14} />
            </button>
          )}

          <div className="hidden md:flex items-center border-l border-white/10 pl-1">
            {(
              [
                { v: "slow", e: "🐢", t: "Slow" },
                { v: "normal", e: "🚶", t: "Normal" },
                { v: "fast", e: "🏃", t: "Fast" },
                { v: "turbo", e: "⚡", t: "Turbo" },
              ] as const
            ).map((sp) => (
              <button
                key={sp.v}
                type="button"
                title={`Speed: ${sp.t}`}
                onClick={() => patchSettings({ speed: sp.v })}
                className={`h-6 w-6 rounded text-xs transition ${
                  state.settings.speed === sp.v ? "bg-white/20" : "opacity-50 hover:opacity-90"
                }`}
              >
                {sp.e}
              </button>
            ))}
          </div>
        </div>

        {/* Right Window Controls */}
        <div className="flex items-center gap-1">
          <span
            title="Total Quest Stars"
            className="hidden sm:inline-flex items-center gap-1 rounded-md bg-amber-400/15 px-2 py-1 text-xs font-extrabold text-amber-300 cq-mono"
          >
            ★ {totalStars}
          </span>
          <button
            type="button"
            aria-label={state.settings.muted ? "Unmute audio" : "Mute audio"}
            title={state.settings.muted ? "Unmute audio" : "Mute audio"}
            onClick={() => patchSettings({ muted: !state.settings.muted })}
            className="grid h-7 w-7 place-items-center rounded-md text-emerald-100/80 hover:bg-white/10 hover:text-white"
          >
            <Icon name={state.settings.muted ? "mute" : "volume"} size={15} />
          </button>
          <button
            type="button"
            aria-label="Toggle Dark or Light Studio theme"
            title={`Switch to ${theme === "dark" ? "Studio Light" : "Studio Dark"}`}
            onClick={() => changeTheme(theme === "dark" ? "light" : "dark")}
            className="grid h-7 w-7 place-items-center rounded-md text-emerald-100/80 hover:bg-white/10 hover:text-white"
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} size={15} />
          </button>
          <button
            type="button"
            aria-label="Toggle Fullscreen"
            title="Toggle Fullscreen"
            onClick={toggleFullscreen}
            className="hidden sm:grid h-7 w-7 place-items-center rounded-md text-emerald-100/80 hover:bg-white/10 hover:text-white"
          >
            <Icon name={isFullscreen ? "minimize" : "maximize"} size={14} />
          </button>
        </div>
      </header>

      {/* BODY: ACTIVITY RAIL + WORKSPACE AREA */}
      <div className="flex flex-1 min-h-0 min-w-0 overflow-hidden">
        {/* Left Activity Rail (Desktop/Tablet) */}
        <aside aria-label="Workspace switcher" className="cq-rail hidden md:flex">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              data-active={view === item.id ? "true" : undefined}
              onClick={() => {
                setView(item.id);
                sound.play("click");
              }}
              aria-label={item.label}
              title={`${item.label} (${item.shortcut})`}
              className="cq-rail-btn"
            >
              <Icon name={item.icon} size={20} />
            </button>
          ))}

          <div className="mt-auto flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              aria-label="Keyboard shortcuts"
              title="Keyboard Shortcuts (?)"
              className="cq-rail-btn"
            >
              <Icon name="keyboard" size={18} />
            </button>
          </div>
        </aside>

        {/* Active Application Workspace */}
        <main className="flex flex-1 min-h-0 min-w-0 overflow-hidden">
          {view === "play" && (
            <div className="flex h-full w-full flex-col lg:flex-row min-h-0 min-w-0">
              {/* Mobile/Portrait Pane Tabs (<lg) */}
              <div className="flex shrink-0 border-b border-[var(--cq-border)] bg-[var(--cq-bg-panel-alt)] px-2 py-1 gap-1 lg:hidden">
                {(
                  [
                    { id: "stage", label: "🕹️ Stage" },
                    { id: "editor", label: `🧩 Script (${blockCount})` },
                    { id: "palette", label: "🧰 Blocks" },
                    { id: "inspector", label: "📟 Console" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMobilePane(t.id)}
                    className={`flex-1 rounded-md py-1.5 text-xs font-extrabold transition ${
                      mobilePane === t.id
                        ? "bg-emerald-600 text-white"
                        : "text-[var(--cq-ink-secondary)] hover:bg-[var(--cq-bg-elevated)]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* PANE 1: BLOCK PALETTE DOCK */}
              <section
                aria-label="Block Palette"
                className={`cq-pane shrink-0 ${
                  mobilePane === "palette" ? "flex flex-1" : "hidden"
                } lg:flex lg:!flex-none`}
              >
                <div
                  style={{ "--left-w": `${leftWidth}px` } as CSSProperties}
                  className="cq-left-dock flex h-full flex-col min-h-0"
                >
                  <div className="cq-pane-header">
                    <span className="flex items-center gap-1.5">
                      <Icon name="layers" size={13} /> Block Palette
                    </span>
                    <span className="text-[10px] text-[var(--cq-ink-muted)]">Click or Drag</span>
                  </div>
                  <div className="flex-1 min-h-0">
                    <ToolboxPanel
                      disabled={isRunning}
                      onAdd={(key) => {
                        addFromToolbox(key);
                        if (window.innerWidth < 1024) setMobilePane("editor");
                      }}
                      onGripPointerDown={(e, key) => startPointerDrag(e, { source: "toolbox", key })}
                    />
                  </div>
                  {/* Active Nesting Target Indicator */}
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--cq-border)] bg-[var(--cq-bg-panel-alt)] px-2.5 py-1.5 text-[11px]">
                    <span className="truncate font-bold text-[var(--cq-ink-secondary)]">
                      Target:{" "}
                      <strong className={nestTargetBlock ? "text-amber-400" : "text-[var(--cq-ink)]"}>
                        {nestTargetLabel}
                      </strong>
                    </span>
                    {nestTargetBlock && (
                      <button
                        type="button"
                        onClick={() => setTapTargetParentId(null)}
                        className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300 hover:bg-amber-500/30"
                      >
                        Root
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* Left Splitter */}
              <div
                role="separator"
                aria-orientation="vertical"
                onPointerDown={(e) => startResize("left", e)}
                className="cq-splitter hidden lg:block"
              />

              {/* PANE 2: SCRIPT EDITOR CANVAS (+ LIVE CODE SPLIT) */}
              <section
                aria-label="Script Editor"
                className={`cq-pane flex-1 min-w-0 ${
                  mobilePane === "editor" ? "flex" : "hidden"
                } lg:flex`}
              >
                <div className="cq-pane-header">
                  {/* Editor View Mode Tabs */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-active={editorLayout === "blocks" ? "true" : undefined}
                      onClick={() => setEditorLayout("blocks")}
                      className="cq-toolbtn !h-6 !px-2 !text-[11px]"
                    >
                      🧩 Blocks
                    </button>
                    <button
                      type="button"
                      data-active={editorLayout === "split" ? "true" : undefined}
                      onClick={() => setEditorLayout("split")}
                      className="cq-toolbtn hidden sm:inline-flex !h-6 !px-2 !text-[11px]"
                    >
                      <Icon name="split" size={12} /> Split
                    </button>
                    <button
                      type="button"
                      data-active={editorLayout === "code" ? "true" : undefined}
                      onClick={() => setEditorLayout("code")}
                      className="cq-toolbtn !h-6 !px-2 !text-[11px]"
                    >
                      <Icon name="code" size={12} /> Code
                    </button>
                  </div>

                  {/* Script Action Toolbar */}
                  <div className="flex items-center gap-1">
                    {!currentLevel.isSandbox && currentLevel.parBlocks > 0 && (
                      <span
                        title={`Use ≤${currentLevel.parBlocks} blocks and ≤${currentLevel.parMoves} moves for ★★★`}
                        className={`cq-par-chip cq-mono mr-1 rounded px-2 py-0.5 text-[10px] font-extrabold ${
                          blockCount === 0
                            ? "bg-black/20 text-[var(--cq-ink-muted)]"
                            : blockCount <= currentLevel.parBlocks
                              ? "bg-emerald-500/20 text-emerald-400"
                              : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {blockCount}/{currentLevel.parBlocks} PAR
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label="Undo"
                      title="Undo (Ctrl+Z)"
                      disabled={!history.length || isRunning}
                      onClick={undo}
                      className="cq-toolbtn !px-1.5"
                    >
                      <Icon name="undo" size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label="Redo"
                      title="Redo (Ctrl+Y)"
                      disabled={!future.length || isRunning}
                      onClick={redo}
                      className="cq-toolbtn !px-1.5"
                    >
                      <Icon name="redo" size={14} />
                    </button>
                    {currentLevel.sampleSolution && (
                      <button
                        type="button"
                        title="Load Reference Solution"
                        disabled={isRunning}
                        onClick={loadExample}
                        className="cq-toolbtn cq-toolbar-extra !px-2 !text-[11px]"
                      >
                        <Icon name="sparkles" size={13} className="text-amber-400" />{" "}
                        <span className="cq-btn-label">Example</span>
                      </button>
                    )}
                    <button
                      type="button"
                      title="Save Snapshot (Ctrl+S)"
                      disabled={!program.length}
                      onClick={() => void saveProgram(`${currentLevel.name} Snapshot`)}
                      className="cq-toolbtn cq-toolbar-extra !px-2 !text-[11px]"
                    >
                      <Icon name="save" size={13} /> <span className="cq-btn-label">Save</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Clear script"
                      title="Clear Script"
                      disabled={!program.length || isRunning}
                      onClick={() => {
                        commit([]);
                        setTapTargetParentId(null);
                        sound.play("remove");
                      }}
                      className="cq-toolbtn !px-1.5 hover:!text-rose-400"
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>

                {/* Split or Single Editor Body */}
                <div className="flex flex-1 min-h-0 min-w-0 overflow-hidden">
                  {editorLayout !== "code" && (
                    <div
                      className={`cq-canvas-well flex-1 overflow-y-auto p-3 cq-scroll ${
                        editorLayout === "split" ? "border-r border-[var(--cq-border)]" : ""
                      }`}
                      onClick={(e) => {
                        if (e.target === e.currentTarget && tapTargetParentId) {
                          setTapTargetParentId(null);
                        }
                      }}
                    >
                      <div className="mx-auto max-w-[540px] h-full">
                        <BlockList
                          blocks={program}
                          parentId={null}
                          disabled={isRunning}
                          runningIds={runningIds}
                          errorId={errorId}
                          tapTargetParentId={tapTargetParentId}
                          dropTarget={dropTarget}
                          onChange={handleChange}
                          onDuplicate={handleDuplicate}
                          onRemove={handleRemove}
                          onReorder={handleReorder}
                          onGripPointerDown={(e, block) =>
                            startPointerDrag(e, { source: "workspace", id: block.id })
                          }
                          onZoneActivate={(parentId) => {
                            setTapTargetParentId(parentId);
                            sound.play("click");
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {editorLayout !== "blocks" && (
                    <div className={editorLayout === "split" ? "w-[44%] min-w-[230px]" : "flex-1"}>
                      <CodePreview
                        program={program}
                        runningIds={runningIds}
                        levelName={currentLevel.name}
                        onNotify={showToast}
                      />
                    </div>
                  )}
                </div>
              </section>

              {/* Right Splitter */}
              <div
                role="separator"
                aria-orientation="vertical"
                onPointerDown={(e) => startResize("right", e)}
                className="cq-splitter hidden lg:block"
              />

              {/* PANE 3: SIMULATOR STAGE + DOCKED INSPECTOR/CONSOLE */}
              <aside
                aria-label="Simulator Stage and Inspector"
                className={`cq-pane !border-r-0 shrink-0 ${
                  mobilePane === "stage" || mobilePane === "inspector" ? "flex flex-1" : "hidden"
                } lg:flex lg:!flex-none`}
              >
                <div
                  style={{ "--right-w": `${rightWidth}px` } as CSSProperties}
                  className="cq-right-dock flex h-full flex-col min-h-0"
                >
                  {/* Stage Viewport Section */}
                  <div
                    className={`flex flex-col border-b border-[var(--cq-border)] ${
                      mobilePane === "inspector" ? "hidden lg:flex" : "flex"
                    }`}
                  >
                    <div className="cq-pane-header">
                      <span className="flex items-center gap-1.5">
                        <Icon name="target" size={13} className="text-emerald-400" /> Stage Simulator
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          data-active={showTrail ? "true" : undefined}
                          onClick={() => setShowTrail((v) => !v)}
                          title="Toggle Path Trail"
                          className="cq-toolbtn !h-6 !px-2 !text-[10px]"
                        >
                          Trail
                        </button>
                        <button
                          type="button"
                          data-active={state.settings.showCoordinates ? "true" : undefined}
                          onClick={() => patchSettings({ showCoordinates: !state.settings.showCoordinates })}
                          title="Toggle Coordinate Rulers"
                          className="cq-toolbtn !h-6 !px-2 !text-[10px] cq-mono"
                        >
                          A1
                        </button>
                      </div>
                    </div>

                    <div className="p-3">
                      <GameBoard
                        level={currentLevel}
                        state={robot}
                        bump={bump}
                        showCoordinates={state.settings.showCoordinates}
                        trailCells={showTrail ? trailCells : undefined}
                        confettiTrigger={confettiTrigger}
                        reducedMotion={state.settings.reducedMotion}
                      />

                      {/* Live Telemetry Readout Bar */}
                      <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-center cq-mono">
                        <div className="rounded-md border border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] px-2 py-1">
                          <div className="text-[9px] font-bold uppercase text-[var(--cq-ink-muted)]">CELL</div>
                          <div className="text-xs font-extrabold text-[var(--cq-ink)]">{boardPosition(robot)}</div>
                        </div>
                        <div className="rounded-md border border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] px-2 py-1">
                          <div className="text-[9px] font-bold uppercase text-[var(--cq-ink-muted)]">HEADING</div>
                          <div className="text-xs font-extrabold text-sky-400 uppercase">{robot.facing}</div>
                        </div>
                        <div className="rounded-md border border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] px-2 py-1">
                          <div className="text-[9px] font-bold uppercase text-[var(--cq-ink-muted)]">MOVES</div>
                          <div className="text-xs font-extrabold text-emerald-400">
                            {robot.moves}
                            {!currentLevel.isSandbox ? `/${currentLevel.parMoves}` : ""}
                          </div>
                        </div>
                        <div className="rounded-md border border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] px-2 py-1">
                          <div className="text-[9px] font-bold uppercase text-[var(--cq-ink-muted)]">STEPS</div>
                          <div className="text-xs font-extrabold text-[var(--cq-ink)]">{robot.steps}</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Docked Inspector / Execution Console / Sensor Watch */}
                  <div
                    className={`flex flex-1 flex-col min-h-0 ${
                      mobilePane === "stage" ? "hidden lg:flex" : "flex"
                    }`}
                  >
                    <div className="cq-pane-header !justify-start !gap-1">
                      {(
                        [
                          { id: "mission", label: "Mission", icon: "hint" as const },
                          { id: "console", label: `Console (${consoleLogs.length})`, icon: "terminal" as const },
                          { id: "sensors", label: "Sensors", icon: "compass" as const },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          data-active={inspectorTab === t.id ? "true" : undefined}
                          onClick={() => setInspectorTab(t.id)}
                          className="cq-toolbtn !h-6 !px-2 !text-[11px] normal-case tracking-normal"
                        >
                          <Icon name={t.icon} size={12} /> {t.label}
                        </button>
                      ))}
                      {inspectorTab === "console" && (
                        <button
                          type="button"
                          onClick={() => setConsoleLogs([])}
                          className="cq-toolbtn ml-auto !h-6 !px-2 !text-[10px]"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    <div className="flex-1 overflow-y-auto p-3 text-xs cq-scroll">
                      {inspectorTab === "mission" && (
                        <div className="flex flex-col gap-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                              {currentLevel.chapter}
                            </span>
                            <span className="text-[11px] font-bold text-[var(--cq-ink-muted)]">
                              {currentLevel.concept}
                            </span>
                          </div>
                          {currentLevel.lesson && (
                            <div className="rounded-lg border border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] p-2.5">
                              <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--cq-accent-text)]">
                                <Icon name="sparkles" size={12} /> Learn this first
                              </div>
                              <p className="m-0 mt-1 text-xs font-extrabold text-[var(--cq-ink)]">
                                {currentLevel.lesson.title}
                              </p>
                              <p className="m-0 mt-1 text-[11.5px] leading-relaxed text-[var(--cq-ink-secondary)]">
                                {currentLevel.lesson.body}
                              </p>
                              {currentLevel.lesson.check && (
                                <div className="mt-2">
                                  <p className="m-0 text-[11.5px] font-bold text-[var(--cq-ink)]">
                                    {currentLevel.lesson.check.question}
                                  </p>
                                  <div className="mt-1.5 flex flex-col gap-1">
                                    {currentLevel.lesson.check.options.map((opt, i) => {
                                      const answered = lessonChoice !== null;
                                      const isAnswer = i === currentLevel.lesson!.check!.answer;
                                      const picked = lessonChoice === i;
                                      return (
                                        <button
                                          key={opt}
                                          type="button"
                                          onClick={() => {
                                            setLessonChoice(i);
                                            sound.play(isAnswer ? "win" : "error");
                                          }}
                                          className={`rounded-md border px-2 py-1.5 text-left text-[11.5px] font-semibold transition ${
                                            answered && isAnswer
                                              ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                                              : picked
                                                ? "border-rose-500/60 bg-rose-500/15 text-rose-300"
                                                : "border-[var(--cq-border)] bg-[var(--cq-bg-panel)] text-[var(--cq-ink)] hover:border-[var(--cq-accent-border)]"
                                          }`}
                                        >
                                          {opt}
                                        </button>
                                      );
                                    })}
                                  </div>
                                  {lessonChoice !== null && (
                                    <p className="m-0 mt-1.5 text-[11px] font-semibold text-[var(--cq-ink-secondary)]">
                                      {lessonChoice === currentLevel.lesson.check.answer
                                        ? "Correct! Now build it in the editor."
                                        : "Not yet. Read the block order again and try another answer."}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                          <p className="m-0 leading-relaxed font-medium text-[var(--cq-ink)]">
                            🎯 {currentLevel.objective}
                          </p>
                          {(currentLevel.hints?.length ?? 0) > 0 && (
                            <div className="flex flex-col gap-1.5">
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  disabled={hintsUsed >= currentLevel.hints.length}
                                  onClick={() => {
                                    setHintsUsed((n) => Math.min(n + 1, currentLevel.hints.length));
                                    sound.play("click");
                                  }}
                                  className="cq-btn !min-h-[28px] border border-amber-500/40 bg-amber-500/15 !px-2.5 !py-1 !text-xs text-amber-300"
                                >
                                  <Icon name="hint" size={13} />{" "}
                                  {hintsUsed >= currentLevel.hints.length
                                    ? "All hints shown"
                                    : `Show hint ${hintsUsed + 1} of ${currentLevel.hints.length}`}
                                </button>
                                {currentLevel.sampleSolution && (
                                  <button
                                    type="button"
                                    disabled={isRunning}
                                    onClick={loadExample}
                                    className="cq-btn !min-h-[28px] border border-[var(--cq-border-strong)] bg-[var(--cq-bg-elevated)] !px-2.5 !py-1 !text-xs text-[var(--cq-ink)]"
                                  >
                                    <Icon name="sparkles" size={13} className="text-amber-400" /> Load Solution
                                  </button>
                                )}
                              </div>
                              {hintsUsed === 0 && (
                                <p className="m-0 text-[10.5px] font-semibold text-[var(--cq-ink-muted)]">
                                  Try it first. Each hint makes the puzzle easier. Opening a hint keeps the quest at 2 stars or less.
                                </p>
                              )}
                              {currentLevel.hints.slice(0, hintsUsed).map((hint, i) => (
                                <div
                                  key={hint}
                                  className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5 text-xs font-semibold text-amber-200"
                                >
                                  💡 <span className="opacity-80">Hint {i + 1}:</span> {hint}
                                </div>
                              ))}
                            </div>
                          )}
                          {currentLevel.lessonLink && (
                            <a
                              href={currentLevel.lessonLink.href}
                              target="_top"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] px-2.5 py-2 text-[11px] font-semibold text-[var(--cq-accent-text)] no-underline hover:border-[var(--cq-accent-border)]"
                            >
                              📚 Read the lesson: {currentLevel.lessonLink.label} →
                            </a>
                          )}
                        </div>
                      )}

                      {inspectorTab === "console" && (
                        <div className="flex flex-col gap-1 cq-mono text-[11px]">
                          {consoleLogs.length === 0 ? (
                            <div className="py-6 text-center text-[var(--cq-ink-muted)]">
                              Console clear. Press Run (F5) or Step (F10) to trace execution.
                            </div>
                          ) : (
                            consoleLogs.map((entry) => (
                              <div key={entry.id} className="flex items-baseline gap-2 leading-4">
                                <span className="shrink-0 text-[10px] text-[var(--cq-ink-muted)]">
                                  [{entry.time}]
                                </span>
                                <span
                                  className={
                                    entry.tone === "win"
                                      ? "font-bold text-emerald-400"
                                      : entry.tone === "error"
                                        ? "font-bold text-rose-400"
                                        : entry.tone === "step"
                                          ? "text-[var(--cq-ink)]"
                                          : "text-[var(--cq-ink-secondary)]"
                                  }
                                >
                                  {entry.text}
                                </span>
                              </div>
                            ))
                          )}
                          <div ref={consoleEndRef} />
                        </div>
                      )}

                      {inspectorTab === "sensors" && (
                        <div className="grid grid-cols-2 gap-1.5 cq-mono text-[11px]">
                          {(
                            [
                              { label: `Ahead (${DIRECTION_LABEL[robot.facing]})`, data: sensorReadings.ahead },
                              {
                                label: "Beneath Robot",
                                data: sensorReadings.onGoal
                                  ? { status: "ON STAR ⭐", tone: "text-amber-300 bg-amber-500/20" }
                                  : { status: "FLOOR", tone: "text-[var(--cq-ink-secondary)] bg-black/20" },
                              },
                              { label: "Up (North)", data: sensorReadings.up },
                              { label: "Right (East)", data: sensorReadings.right },
                              { label: "Down (South)", data: sensorReadings.down },
                              { label: "Left (West)", data: sensorReadings.left },
                            ] as const
                          ).map((s) => (
                            <div
                              key={s.label}
                              className="flex items-center justify-between rounded-md border border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] px-2.5 py-1.5"
                            >
                              <span className="truncate font-sans text-[11px] font-semibold text-[var(--cq-ink-secondary)]">
                                {s.label}
                              </span>
                              <span className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold ${s.data.tone}`}>
                                {s.data.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          )}

          {view === "quests" && (
            <LevelMap
              progress={state.progress}
              customLevels={state.customLevels}
              currentLevelId={currentLevel.id}
              onSelect={selectLevel}
              onSelectCustom={openCustom}
            />
          )}

          {view === "programs" && (
            <ProgramLibrary
              programs={state.programs}
              currentLevelId={currentLevel.id}
              currentProgram={program}
              onSave={saveProgram}
              onLoad={loadProgram}
              onImportJson={importJsonBlocks}
              onDelete={deleteProgram}
              onNotify={showToast}
            />
          )}

          {view === "create" && (
            <LevelCreator
              customLevels={state.customLevels}
              onSave={saveCustomLevel}
              onDelete={deleteCustomLevel}
              onPlaytest={playtestLevel}
              onOpenSavedCustom={openCustom}
              onNotify={showToast}
            />
          )}

          {view === "badges" && <Achievements state={state} />}

          {view === "settings" && (
            <SettingsPanel
              displayName={state.player.displayName}
              settings={state.settings}
              theme={theme}
              progressSummary={{
                completed: QUEST_LEVELS.filter((l) => progressMap.get(l.id)?.completed).length,
                total: QUEST_LEVELS.length,
                stars: totalStars,
                maxStars: QUEST_LEVELS.length * 3,
              }}
              onThemeChange={changeTheme}
              onRename={renamePlayer}
              onSettings={patchSettings}
              onReset={resetAll}
              onExportCsv={exportProgressCsv}
              onPrintCertificate={openCertificate}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Activity Bar (<md) */}
      <nav
        aria-label="Mobile workspace bar"
        className="cq-mobilebar flex h-12 shrink-0 items-center justify-around border-t border-white/10 bg-[var(--cq-bg-rail)] px-1 md:hidden"
      >
        {NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setView(item.id);
              sound.play("click");
            }}
            className={`flex flex-col items-center gap-0.5 rounded-md px-2 py-1 text-[10px] font-bold ${
              view === item.id ? "text-emerald-400" : "text-slate-400"
            }`}
          >
            <Icon name={item.icon} size={17} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {/* BOTTOM SOFTWARE STATUS BAR */}
      <footer className="cq-statusbar hidden sm:flex">
        <div className="flex items-center gap-3 overflow-hidden">
          <span className="inline-flex items-center gap-1.5 font-extrabold">
            <span
              className={`h-2 w-2 rounded-full ${
                runStatus === "running"
                  ? "animate-pulse bg-emerald-400"
                  : runStatus === "paused"
                    ? "bg-amber-400"
                    : runStatus === "error"
                      ? "bg-rose-500"
                      : runStatus === "won"
                        ? "bg-emerald-400"
                        : "bg-slate-400"
              }`}
            />
            <span className="cq-mono uppercase text-white">{runStatus}</span>
          </span>
          <span className="truncate text-emerald-200/75">
            {currentLevel.emoji} {currentLevel.name} · {currentLevel.chapter}
          </span>
          {nestTargetBlock && (
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
              Nesting: {nestTargetLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0 cq-mono">
          <span>
            Blocks: {blockCount}/{MAX_BLOCKS}
          </span>
          <span>Pos: {boardPosition(robot)}</span>
          <span
            className={
              syncState === "synced"
                ? "text-emerald-400"
                : syncState === "saving"
                  ? "text-amber-300"
                  : "text-rose-400"
            }
          >
            ● {syncState === "synced" ? "Saved on this device" : syncState === "saving" ? "Saving..." : "Not saved"}
          </span>
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            className="rounded px-1.5 py-0.5 hover:bg-white/10 text-emerald-200/80"
          >
            ? Shortcuts
          </button>
        </div>
      </footer>

      {/* Pointer Drag Ghost */}
      {drag && ghostBlock && (
        <div className="cq-ghost" style={{ left: drag.x, top: drag.y }}>
          <BlockChip block={ghostBlock} />
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-9 right-4 z-50 flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-[var(--cq-bg-elevated)] px-3.5 py-2 text-xs font-bold text-emerald-100"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          {toast}
        </div>
      )}

      {/* Quick Quest Command Palette (Ctrl+K) */}
      <Modal
        open={paletteOpen}
        title="Quick Quest Switcher (Ctrl+K)"
        onClose={() => setPaletteOpen(false)}
      >
        <div className="flex flex-col gap-2.5">
          <div className="relative flex items-center">
            <Icon name="search" size={14} className="pointer-events-none absolute left-3 text-[var(--cq-ink-muted)]" />
            <input
              type="search"
              autoFocus
              value={paletteQuery}
              onChange={(e) => setPaletteQuery(e.target.value)}
              placeholder="Jump to any quest or concept..."
              className="cq-input w-full !pl-8"
            />
          </div>
          <div className="flex max-h-72 flex-col gap-1 overflow-y-auto cq-scroll">
            {filteredPaletteLevels.map((lvl) => {
              const p = progressMap.get(lvl.id);
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => {
                    setPaletteOpen(false);
                    selectLevel(lvl.id);
                  }}
                  className={`flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-bold transition ${
                    currentLevel.id === lvl.id
                      ? "bg-emerald-500/20 text-[var(--cq-ink)] ring-1 ring-emerald-500/40"
                      : "hover:bg-[var(--cq-bg-elevated)] text-[var(--cq-ink-secondary)]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="text-base">{lvl.emoji}</span>
                    <span>
                      <span className="block text-[var(--cq-ink)]">{lvl.name}</span>
                      <span className="block text-[10px] text-[var(--cq-ink-muted)]">
                        {lvl.chapter} · {lvl.concept}
                      </span>
                    </span>
                  </span>
                  <span className="cq-mono text-amber-400">
                    {lvl.isSandbox ? "FREE" : "★".repeat(p?.stars ?? 0) || "—"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* Keyboard Shortcuts Reference Modal */}
      <Modal
        open={shortcutsOpen}
        title="Studio Keyboard Shortcuts"
        onClose={() => setShortcutsOpen(false)}
      >
        <div className="grid gap-1.5 text-xs">
          {[
            ["Run / Resume Script", "F5 or Ctrl+Enter"],
            ["Step One Instruction", "F10"],
            ["Pause / Resume", "F6"],
            ["Stop Execution", "Shift+F5 or Esc"],
            ["Save Snapshot", "Ctrl+S"],
            ["Undo / Redo Edit", "Ctrl+Z / Ctrl+Y"],
            ["Quick Quest Switcher", "Ctrl+K"],
            ["Reorder Focused Block", "↑ / ↓ Arrows"],
            ["Delete Focused Block", "Delete / Backspace"],
            ["Switch Workspaces", "Alt+1 … Alt+6"],
          ].map(([action, keys]) => (
            <div
              key={action}
              className="flex items-center justify-between rounded-md border border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] px-3 py-1.5"
            >
              <span className="font-semibold text-[var(--cq-ink-secondary)]">{action}</span>
              <kbd className="cq-mono rounded bg-[var(--cq-bg-elevated)] px-2 py-0.5 text-[11px] font-bold text-[var(--cq-ink)]">
                {keys}
              </kbd>
            </div>
          ))}
        </div>
      </Modal>

      {/* Execution Result Dialog */}
      <Modal
        open={Boolean(feedback)}
        title={feedback?.title ?? ""}
        tone={feedback?.tone ?? "neutral"}
        onClose={() => setFeedback(null)}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                handleResetRobot();
              }}
              className="cq-btn border border-[var(--cq-border-strong)] bg-[var(--cq-bg-elevated)] text-[var(--cq-ink)]"
            >
              <Icon name="reset" size={15} /> Reset Stage
            </button>
            {nextModalLevel && feedback?.canContinue && (
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  selectLevel(nextModalLevel.id);
                }}
                className="cq-btn bg-emerald-600 text-white"
              >
                Next Quest: {nextModalLevel.name} <Icon name="chevronRight" size={15} />
              </button>
            )}
          </>
        }
      >
        {feedback && (
          <div className="flex flex-col items-center gap-3 text-center">
            {feedback.stars !== undefined && feedback.stars > 0 && (
              <div className="text-3xl tracking-widest" aria-label={`${feedback.stars} of 3 stars`}>
                {[1, 2, 3].map((n) => (
                  <span key={n} className={n <= feedback.stars! ? "text-amber-400" : "opacity-20"}>
                    ★
                  </span>
                ))}
              </div>
            )}
            <p className="m-0 text-[var(--cq-ink)]">{feedback.message}</p>
            {feedback.stars === 3 && (
              <p className="m-0 rounded-md bg-emerald-500/15 px-3 py-1 text-xs font-extrabold text-emerald-400">
                Optimal Efficiency Achieved! Matched Par Moves &amp; Block Budget 🏆
              </p>
            )}
            {feedback.stars !== undefined && feedback.stars > 0 && feedback.stars < 3 && !currentLevel.isSandbox && (
              <p className="m-0 text-xs text-[var(--cq-ink-secondary)]">
                Target for ★★★: ≤{currentLevel.parMoves} moves using ≤{currentLevel.parBlocks} blocks.
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Printable certificate: stays on the page, so pop-up blockers cannot stop it. */}
      {certificateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Code Quest certificate"
          className="cq-certificate fixed inset-0 z-[90] overflow-y-auto bg-black/70 p-4 sm:p-8"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCertificateOpen(false);
          }}
        >
          <div className="cq-certificate-sheet mx-auto my-4 max-w-[760px] rounded-2xl border border-[#d9d2c3] bg-white p-6 text-[#12100d] sm:p-10">
            <h2 className="m-0 text-2xl font-extrabold tracking-tight">Code Quest Certificate</h2>
            <p className="m-0 mt-1 text-xs font-medium text-[#6b6457]">
              Consica Academy · Learning to code with blocks
            </p>
            <p className="m-0 mt-5 text-xl font-semibold">{state.player.displayName || "Explorer"}</p>
            <p className="m-0 mt-1 text-sm leading-relaxed">
              completed <strong>{QUEST_LEVELS.filter((l) => progressMap.get(l.id)?.completed).length} of {QUEST_LEVELS.length}</strong>{" "}
              Code Quest quests and earned <strong>{totalStars}</strong> stars.
            </p>
            <ul className="m-0 mt-4 mb-5 list-none border-t border-[#e6e0d3] p-0">
              {QUEST_LEVELS.map((l) => {
                const p = progressMap.get(l.id);
                return (
                  <li
                    key={l.id}
                    className="flex items-center justify-between gap-4 border-b border-[#e6e0d3] py-1.5 text-[13px]"
                  >
                    <span>
                      {l.emoji} {l.name}
                    </span>
                    <span className={p?.completed ? "text-[#3d2f0a]" : "text-[#8a8375]"}>
                      {p?.completed ? "★".repeat(p.stars) + "☆".repeat(3 - p.stars) : "not finished"}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="flex justify-between gap-4 text-xs text-[#6b6457]">
              <span>Date: {certificateDate}</span>
              <span>Consica Academy</span>
            </div>
            <div className="cq-certificate-actions mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setCertificateOpen(false)}
                className="cq-btn border border-[#d9d2c3] bg-white text-[#12100d]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="cq-btn bg-[#12100d] text-white"
              >
                Print certificate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
