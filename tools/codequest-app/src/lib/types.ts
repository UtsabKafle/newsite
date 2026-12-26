import type { Block } from "./blocks.ts";

export type SpeedSetting = "slow" | "normal" | "fast" | "turbo";

export interface SettingsData {
  muted: boolean;
  speed: SpeedSetting;
  reducedMotion: boolean;
  showCoordinates: boolean;
}

export interface ProgressData {
  levelId: string;
  completed: boolean;
  bestMoves: number | null;
  bestBlocks: number | null;
  stars: number;
  attempts: number;
}

export interface ProgramData {
  id: string;
  levelId: string;
  name: string;
  program: Block[];
  blockCount: number;
  updatedAt: string;
}

export interface CustomLevelData {
  id: string;
  name: string;
  description: string;
  grid: number[][];
  startFacing: string;
  updatedAt: string;
}

export interface AppState {
  player: { id: string; displayName: string };
  settings: SettingsData;
  progress: ProgressData[];
  programs: ProgramData[];
  customLevels: CustomLevelData[];
}
