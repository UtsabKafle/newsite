import rawLevels from "@/data/levels.json";
import { findCell, GRID_SIZE, type Level } from "./engine.ts";

export const LEVELS: Level[] = rawLevels as Level[];
export const QUEST_LEVELS = LEVELS.filter((l) => !l.isSandbox);
export const SANDBOX_LEVEL = LEVELS.find((l) => l.isSandbox) ?? LEVELS[0];

export function getLevel(id: string): Level | undefined {
  return LEVELS.find((l) => l.id === id);
}

export function isValidGrid(grid: unknown): grid is number[][] {
  if (!Array.isArray(grid) || grid.length !== GRID_SIZE) return false;
  let starts = 0;
  let goals = 0;
  for (const row of grid) {
    if (!Array.isArray(row) || row.length !== GRID_SIZE) return false;
    for (const cell of row) {
      if (!Number.isInteger(cell) || cell < 0 || cell > 3) return false;
      if (cell === 3) starts++;
      if (cell === 2) goals++;
    }
  }
  return starts === 1 && goals <= 1;
}

export function gridFromCustom(level: Pick<Level, "grid" | "startFacing">): Level {
  return {
    id: "custom",
    name: "Custom Quest",
    chapter: "Creator",
    emoji: "🛠️",
    grid: level.grid,
    startFacing: level.startFacing,
    objective: "Your own hand-crafted puzzle! Reach the ⭐.",
    hints: [],
    concept: "Custom challenge",
    parMoves: 0,
    parBlocks: 0,
    isSandbox: !findCell(level.grid, 2),
  };
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  emoji: string;
  check: (ctx: {
    completed: number;
    totalStars: number;
    threeStars: number;
    savedPrograms: number;
    customLevels: number;
    allQuestIds: string[];
    completedIds: Set<string>;
    usedLoops: boolean;
    usedConditions: boolean;
  }) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: "first-steps",
    title: "First Steps",
    description: "Complete your first quest.",
    emoji: "🥾",
    check: (c) => c.completed >= 1,
  },
  {
    id: "loop-master",
    title: "Loop Master",
    description: "Finish 3 quests with 3 stars each.",
    emoji: "🔁",
    check: (c) => c.threeStars >= 3,
  },
  {
    id: "star-collector",
    title: "Star Collector",
    description: "Earn 15 stars across all quests.",
    emoji: "⭐",
    check: (c) => c.totalStars >= 15,
  },
  {
    id: "code-archivist",
    title: "Code Archivist",
    description: "Save 3 programs to your library.",
    emoji: "📚",
    check: (c) => c.savedPrograms >= 3,
  },
  {
    id: "world-builder",
    title: "World Builder",
    description: "Create your own custom quest.",
    emoji: "🧱",
    check: (c) => c.customLevels >= 1,
  },
  {
    id: "maze-conqueror",
    title: "Maze Conqueror",
    description: "Solve The Maze (31 moves).",
    emoji: "🌀",
    check: (c) => c.completedIds.has("the-maze"),
  },
  {
    id: "grand-champion",
    title: "Grand Champion",
    description: "Complete every quest in the Academy.",
    emoji: "🏆",
    check: (c) => c.allQuestIds.every((id) => c.completedIds.has(id)),
  },
];
