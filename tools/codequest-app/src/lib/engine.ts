import {
  BLOCK_META,
  CLOCKWISE,
  COUNTERCLOCKWISE,
  DELTA,
  DIRECTIONS,
  OPPOSITE,
  type Block,
  type Direction,
  type ToolboxKey,
} from "./blocks.ts";

export const GRID_SIZE = 8;
export const MAX_EXECUTION_STEPS = 400;
export const MAX_WHILE_ITERATIONS = 60;

export interface LessonCard {
  title: string;
  body: string;
  /** Optional predict-then-run question shown on the card. */
  check?: { question: string; options: string[]; answer: number };
}

export interface Level {
  id: string;
  name: string;
  chapter: string;
  emoji: string;
  grid: number[][];
  startFacing: Direction;
  objective: string;
  /** Three hints: a nudge, a stronger nudge, then a step-by-step plan. */
  hints: string[];
  lesson?: LessonCard;
  concept: string;
  parMoves: number;
  parBlocks: number;
  lessonLink?: { label: string; href: string };
  sampleSolution?: Block[];
  isSandbox?: boolean;
}

export interface Position {
  x: number;
  y: number;
}

export interface ExecutionState {
  x: number;
  y: number;
  facing: Direction;
  moves: number;
  steps: number;
}

export type ErrorCode =
  | "wall"
  | "bounds"
  | "step_limit"
  | "empty_loop"
  | "no_goal"
  | "depth_limit";

export type ExecutionEvent =
  | { kind: "enter"; blockId: string; depth: number; iteration?: number; isControl: boolean }
  | { kind: "move"; from: Position; to: Position; direction: Direction; facing: Direction; moves: number }
  | { kind: "turn"; facing: Direction; moves: number }
  | { kind: "error"; code: ErrorCode; message: string; blockId?: string }
  | { kind: "win"; moves: number; steps: number }
  | { kind: "finish"; moves: number; steps: number };

export function cellAt(grid: number[][], x: number, y: number): number {
  if (y < 0 || y >= GRID_SIZE || x < 0 || x >= GRID_SIZE) return -1;
  return grid[y]?.[x] ?? 0;
}

export function findCell(grid: number[][], value: number): Position | null {
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (grid[y]?.[x] === value) return { x, y };
    }
  }
  return null;
}

export function isWalkable(grid: number[][], x: number, y: number): boolean {
  const cell = cellAt(grid, x, y);
  return cell !== -1 && cell !== 1;
}

export function createInitialState(level: Pick<Level, "grid" | "startFacing">): ExecutionState {
  const start = findCell(level.grid, 3) ?? { x: 0, y: 0 };
  return { x: start.x, y: start.y, facing: level.startFacing, moves: 0, steps: 0 };
}

/** Breadth-first shortest number of moves from start to goal (ignores facing). */
export function shortestPath(grid: number[][]): number | null {
  const start = findCell(grid, 3);
  const goal = findCell(grid, 2);
  if (!start || !goal) return null;
  const seen = new Set<string>([`${start.x},${start.y}`]);
  const queue: Array<{ x: number; y: number; d: number }> = [{ ...start, d: 0 }];
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur.x === goal.x && cur.y === goal.y) return cur.d;
    for (const dir of DIRECTIONS) {
      const nx = cur.x + DELTA[dir].dx;
      const ny = cur.y + DELTA[dir].dy;
      const key = `${nx},${ny}`;
      if (!isWalkable(grid, nx, ny) || seen.has(key)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny, d: cur.d + 1 });
    }
  }
  return null;
}

/**
 * Pure, synchronous step generator for a block program.
 * The React runner drives this generator with timers/pause/stop,
 * so gameplay logic and automated verification share one implementation.
 */
export function* executeProgram(
  program: Block[],
  level: Pick<Level, "grid" | "startFacing">,
  maxSteps = MAX_EXECUTION_STEPS,
): Generator<ExecutionEvent, void, void> {
  const state = createInitialState(level);
  const goal = findCell(level.grid, 2);
  let halted = false;

  const errorBox: { current: { code: ErrorCode; message: string; blockId?: string } | null } = { current: null };

  const atGoal = () => !!goal && state.x === goal.x && state.y === goal.y;

  function* moveOne(direction: Direction, blockId: string): Generator<ExecutionEvent, void, void> {
    state.steps += 1;
    if (state.steps > maxSteps) {
      errorBox.current = {
        code: "step_limit",
        message: "That program ran for too long! Try a shorter loop or add a Stop condition.",
        blockId,
      };
      halted = true;
      return;
    }
    const nx = state.x + DELTA[direction].dx;
    const ny = state.y + DELTA[direction].dy;
    const cell = cellAt(level.grid, nx, ny);
    if (cell === -1) {
      errorBox.current = { code: "bounds", message: "Oops! The robot walked off the edge of the board.", blockId };
      halted = true;
      return;
    }
    if (cell === 1) {
      errorBox.current = { code: "wall", message: "Bonk! A brick wall is blocking the way.", blockId };
      halted = true;
      return;
    }
    const from = { x: state.x, y: state.y };
    state.x = nx;
    state.y = ny;
    state.facing = direction;
    state.moves += 1;
    yield {
      kind: "move",
      from,
      to: { x: nx, y: ny },
      direction,
      facing: direction,
      moves: state.moves,
    };
  }

  function* execSequence(blocks: Block[], depth: number): Generator<ExecutionEvent, void, void> {
    if (depth > 10) {
      errorBox.current = { code: "depth_limit", message: "Blocks are nested too deeply. Try flattening your program." };
      halted = true;
      return;
    }
    for (const block of blocks) {
      if (halted || errorBox.current) return;
      const isControl = "children" in block;
      yield { kind: "enter", blockId: block.id, depth, isControl };

      switch (block.type) {
        case "move":
          yield* moveOne(block.direction, block.id);
          break;
        case "forward":
          yield* moveOne(state.facing, block.id);
          break;
        case "turn":
          state.steps += 1;
          if (state.steps > maxSteps) {
            errorBox.current = {
              code: "step_limit",
              message: "That program ran for too long! Try a shorter loop.",
              blockId: block.id,
            };
            halted = true;
            return;
          }
          state.facing =
            block.turn === "left" ? COUNTERCLOCKWISE[state.facing] : CLOCKWISE[state.facing];
          yield { kind: "turn", facing: state.facing, moves: state.moves };
          break;
        case "repeat": {
          const count = Math.max(1, Math.min(20, Math.round(block.count || 1)));
          for (let i = 0; i < count; i++) {
            if (halted) return;
            yield { kind: "enter", blockId: block.id, depth, iteration: i + 1, isControl: true };
            yield* execSequence(block.children, depth + 1);
          }
          break;
        }
        case "whileNotGoal": {
          if (!goal) {
            errorBox.current = {
              code: "no_goal",
              message: "Free World has no ⭐ to stop at! Use Repeat instead of Until at ⭐ here.",
              blockId: block.id,
            };
            halted = true;
            return;
          }
          if (block.children.length === 0) {
            errorBox.current = {
              code: "empty_loop",
              message: "This loop is empty! Put at least one block inside it.",
              blockId: block.id,
            };
            halted = true;
            return;
          }
          let iterations = 0;
          while (!atGoal() && iterations < MAX_WHILE_ITERATIONS) {
            iterations += 1;
            if (halted) return;
            yield { kind: "enter", blockId: block.id, depth, iteration: iterations, isControl: true };
            yield* execSequence(block.children, depth + 1);
          }
          if (!atGoal() && !halted) {
            errorBox.current = {
              code: "step_limit",
              message: "The loop kept going but never reached the ⭐. Check the direction or path!",
              blockId: block.id,
            };
            halted = true;
            return;
          }
          break;
        }
        case "ifClear": {
          const dir = block.direction === "ahead" ? state.facing : block.direction;
          if (isWalkable(level.grid, state.x + DELTA[dir].dx, state.y + DELTA[dir].dy)) {
            yield* execSequence(block.children, depth + 1);
          }
          break;
        }
        case "ifWallAhead": {
          if (!isWalkable(level.grid, state.x + DELTA[state.facing].dx, state.y + DELTA[state.facing].dy)) {
            yield* execSequence(block.children, depth + 1);
          }
          break;
        }
        case "ifElse": {
          const dir = block.check === "ahead" ? state.facing : block.check;
          const clear = isWalkable(level.grid, state.x + DELTA[dir].dx, state.y + DELTA[dir].dy);
          yield* execSequence(clear ? block.children : block.elseChildren, depth + 1);
          break;
        }
        case "untilWallAhead": {
          if (block.children.length === 0) {
            errorBox.current = {
              code: "empty_loop",
              message: "This loop is empty! Put at least one block inside it.",
              blockId: block.id,
            };
            halted = true;
            return;
          }
          let iterations = 0;
          const wallAhead = () =>
            !isWalkable(
              level.grid,
              state.x + DELTA[state.facing].dx,
              state.y + DELTA[state.facing].dy,
            );
          while (!wallAhead() && iterations < MAX_WHILE_ITERATIONS) {
            iterations += 1;
            if (halted) return;
            yield { kind: "enter", blockId: block.id, depth, iteration: iterations, isControl: true };
            yield* execSequence(block.children, depth + 1);
          }
          if (!wallAhead() && !halted) {
            errorBox.current = {
              code: "step_limit",
              message: "The robot kept going but never reached a wall. Check the direction or path!",
              blockId: block.id,
            };
            halted = true;
            return;
          }
          break;
        }
      }

      if (atGoal() && !halted) {
        yield { kind: "win", moves: state.moves, steps: state.steps };
        halted = true;
        return;
      }
      if (errorBox.current) return;
    }
  }

  yield* execSequence(program, 1);

  if (errorBox.current) {
    yield { kind: "error", ...errorBox.current };
    return;
  }
  if (atGoal()) {
    yield { kind: "win", moves: state.moves, steps: state.steps };
  } else {
    yield { kind: "finish", moves: state.moves, steps: state.steps };
  }

}

export interface SimulationResult {
  outcome: "win" | ErrorCode | "finish";
  moves: number;
  steps: number;
  finalState: ExecutionState;
  message?: string;
}

/** Convenience wrapper for tests and server-side validation. */
export function simulateProgram(program: Block[], level: Pick<Level, "grid" | "startFacing">): SimulationResult {
  const state = createInitialState(level);
  for (const event of executeProgram(program, level)) {
    switch (event.kind) {
      case "move":
        state.x = event.to.x;
        state.y = event.to.y;
        state.facing = event.facing;
        state.moves = event.moves;
        break;
      case "turn":
        state.facing = event.facing;
        break;
      case "win":
        return { outcome: "win", moves: event.moves, steps: event.steps, finalState: { ...state } };
      case "error":
        return { outcome: event.code, moves: state.moves, steps: state.steps, finalState: { ...state }, message: event.message };
      case "finish":
        return { outcome: "finish", moves: event.moves, steps: event.steps, finalState: { ...state } };
    }
  }
  return { outcome: "finish", moves: state.moves, steps: state.steps, finalState: { ...state } };
}

export function computeStars(
  level: Pick<Level, "parMoves" | "parBlocks">,
  moves: number,
  blocks: number,
  hintsUsed = 0,
): number {
  let stars = 1;
  if (moves <= level.parMoves && blocks <= level.parBlocks) stars = 3;
  else if (moves <= level.parMoves + 4) stars = 2;
  if (hintsUsed > 0) stars = Math.min(stars, 2);
  return stars;
}

export function blockMetaForType(type: Block["type"]): string {
  const key = type === "move" ? "move-up" : (type as ToolboxKey);
  return BLOCK_META[key].label;
}

export function isOpposite(a: Direction, b: Direction): boolean {
  return OPPOSITE[a] === b;
}
