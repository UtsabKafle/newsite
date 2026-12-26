// Browser storage for CodeQuest. Replaces the old PostgreSQL API routes:
// the whole player state lives in localStorage on this device.
import { countBlocks, DIRECTIONS, sanitizeProgram, type Block, type Direction } from "./blocks.ts";
import { computeStars } from "./engine.ts";
import { getLevel, isValidGrid } from "./levels.ts";
import type {
  AppState,
  CustomLevelData,
  ProgramData,
  ProgressData,
  SettingsData,
  SpeedSetting,
} from "./types.ts";

const STORAGE_KEY = "cq-state-v1";
const SPEEDS: SpeedSetting[] = ["slow", "normal", "fast", "turbo"];

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function defaultState(): AppState {
  return {
    player: { id: newId(), displayName: "Explorer" },
    settings: { muted: false, speed: "normal", reducedMotion: false, showCoordinates: false },
    progress: [],
    programs: [],
    customLevels: [],
  };
}

function read(): AppState {
  const base = defaultState();
  if (typeof window === "undefined") return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      write(base);
      return base;
    }
    const parsed = JSON.parse(raw) as Partial<AppState> | null;
    if (!parsed || typeof parsed !== "object") return base;
    const player = parsed.player ?? base.player;
    const settings = parsed.settings ?? base.settings;
    return {
      player: {
        id: typeof player.id === "string" ? player.id : base.player.id,
        displayName: typeof player.displayName === "string" ? player.displayName : "Explorer",
      },
      settings: {
        muted: Boolean(settings.muted),
        speed: SPEEDS.includes(settings.speed as SpeedSetting) ? (settings.speed as SpeedSetting) : "normal",
        reducedMotion: Boolean(settings.reducedMotion),
        showCoordinates: Boolean(settings.showCoordinates),
      },
      progress: Array.isArray(parsed.progress) ? parsed.progress : [],
      programs: Array.isArray(parsed.programs) ? parsed.programs : [],
      customLevels: Array.isArray(parsed.customLevels) ? parsed.customLevels : [],
    };
  } catch {
    return base;
  }
}

function write(state: AppState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage full or blocked
  }
}

export function loadAppState(): AppState {
  return read();
}

export async function saveSettings(patch: Partial<SettingsData>): Promise<SettingsData> {
  const state = read();
  const next = { ...state.settings };
  if (typeof patch.muted === "boolean") next.muted = patch.muted;
  if (typeof patch.reducedMotion === "boolean") next.reducedMotion = patch.reducedMotion;
  if (typeof patch.showCoordinates === "boolean") next.showCoordinates = patch.showCoordinates;
  if (typeof patch.speed === "string" && SPEEDS.includes(patch.speed)) next.speed = patch.speed;
  state.settings = next;
  write(state);
  return next;
}

export async function saveProgress(params: {
  levelId: string;
  completed: boolean;
  moves: number;
  blocks: number;
  hintsUsed?: number;
}): Promise<{ progress: ProgressData }> {
  const state = read();
  const levelId = String(params.levelId).slice(0, 80);
  const { completed, moves, blocks } = params;
  const hintsUsed = Math.max(0, Math.round(Number(params.hintsUsed) || 0));
  if (!levelId || !Number.isInteger(moves) || moves < 0 || moves > 500 || !Number.isInteger(blocks)) {
    throw new Error("Invalid progress payload");
  }

  const builtIn = getLevel(levelId);
  const customUuid = levelId.startsWith("custom:") ? levelId.slice(7) : levelId;
  const custom = state.customLevels.find((c) => c.id === customUuid);
  if (!builtIn && !custom) throw new Error("Unknown level");

  const stars = completed
    ? builtIn && !builtIn.isSandbox
      ? computeStars(builtIn, moves, blocks, hintsUsed)
      : 1
    : 0;

  const current = state.progress.find((p) => p.levelId === levelId);
  const bestMoves =
    completed && (current?.bestMoves == null || moves < current.bestMoves)
      ? moves
      : (current?.bestMoves ?? null);
  const bestBlocks =
    completed && (current?.bestBlocks == null || blocks < current.bestBlocks)
      ? blocks
      : (current?.bestBlocks ?? null);
  const progress: ProgressData = {
    levelId,
    completed: Boolean(current?.completed || completed),
    bestMoves,
    bestBlocks,
    stars: Math.max(current?.stars ?? 0, stars),
    attempts: (current?.attempts ?? 0) + 1,
  };
  state.progress = [...state.progress.filter((p) => p.levelId !== levelId), progress];
  write(state);
  return { progress };
}

export async function createProgram(params: {
  name: string;
  levelId: string;
  program: Block[];
}): Promise<{ program: ProgramData }> {
  const state = read();
  const name = typeof params.name === "string" ? params.name.trim().slice(0, 48) : "";
  const levelId = typeof params.levelId === "string" ? params.levelId.slice(0, 80) : "";
  if (!name || !levelId) throw new Error("Name and level are required");
  const program = sanitizeProgram(params.program);
  if (!program.length) throw new Error("Program is empty");

  const saved: ProgramData = {
    id: newId(),
    levelId,
    name,
    program,
    blockCount: countBlocks(program),
    updatedAt: new Date().toISOString(),
  };
  state.programs = [saved, ...state.programs];
  write(state);
  return { program: saved };
}

export async function removeProgram(id: string): Promise<void> {
  const state = read();
  state.programs = state.programs.filter((p) => p.id !== id);
  write(state);
}

export async function createCustomLevel(payload: {
  name: string;
  description: string;
  grid: number[][];
  startFacing: Direction;
}): Promise<{ customLevel: CustomLevelData }> {
  const state = read();
  const name = typeof payload.name === "string" ? payload.name.trim().slice(0, 48) : "";
  const description = typeof payload.description === "string" ? payload.description.trim().slice(0, 160) : "";
  const startFacing: Direction = DIRECTIONS.includes(payload.startFacing) ? payload.startFacing : "right";
  if (!name || !isValidGrid(payload.grid)) {
    throw new Error("Give your quest a name, a start 🏁, and at most one ⭐");
  }
  const customLevel: CustomLevelData = {
    id: newId(),
    name,
    description,
    grid: payload.grid,
    startFacing,
    updatedAt: new Date().toISOString(),
  };
  state.customLevels = [customLevel, ...state.customLevels];
  write(state);
  return { customLevel };
}

export async function removeCustomLevel(id: string): Promise<void> {
  const state = read();
  state.customLevels = state.customLevels.filter((c) => c.id !== id);
  write(state);
}

export async function renamePlayer(displayName: string): Promise<{ displayName: string }> {
  const state = read();
  const name = typeof displayName === "string" ? displayName.trim().slice(0, 24) : "";
  if (!name) throw new Error("Name must not be empty");
  state.player = { ...state.player, displayName: name };
  write(state);
  return { displayName: name };
}

export async function resetPlayer(): Promise<void> {
  const state = read();
  state.progress = [];
  state.programs = [];
  state.customLevels = [];
  write(state);
}
