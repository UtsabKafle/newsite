// Builds src/data/levels.json and verifies every quest:
// the grid is 8x8, the par equals the shortest path, the sample solution wins
// inside par with 3 stars, there are 3 hints, and lesson links exist.
import { existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CLOCKWISE,
  COUNTERCLOCKWISE,
  countBlocks,
  type Block,
  type Direction,
} from "../src/lib/blocks.ts";
import { computeStars, shortestPath, simulateProgram, type Level } from "../src/lib/engine.ts";

const S = 8;
type Grid = number[][];
const blank = (): Grid => Array.from({ length: S }, () => Array(S).fill(0));
const allWalls = (): Grid => Array.from({ length: S }, () => Array(S).fill(1));
const set = (g: Grid, x: number, y: number, v: number) => {
  g[y][x] = v;
};

let seq = 0;
const id = () => `sol-${++seq}`;
const mv = (direction: Direction): Block => ({ id: id(), type: "move", direction });
const fwd = (): Block => ({ id: id(), type: "forward" });
const turn = (t: "left" | "right"): Block => ({ id: id(), type: "turn", turn: t });
const rep = (count: number, children: Block[]): Block => ({ id: id(), type: "repeat", count, children });
const untilGoal = (children: Block[]): Block => ({ id: id(), type: "whileNotGoal", children });
const untilWall = (children: Block[]): Block => ({ id: id(), type: "untilWallAhead", children });
const ifClear = (direction: Direction | "ahead", children: Block[]): Block => ({
  id: id(),
  type: "ifClear",
  direction,
  children,
});
const ifWall = (children: Block[]): Block => ({ id: id(), type: "ifWallAhead", children });
const ifElse = (check: Direction | "ahead", children: Block[], elseChildren: Block[]): Block => ({
  id: id(),
  type: "ifElse",
  check,
  children,
  elseChildren,
});

type Point = [number, number];
type Step = { dir: Direction; count: number };

function pathSteps(points: Point[]): Step[] {
  const steps: Step[] = [];
  for (let i = 1; i < points.length; i++) {
    const [px, py] = points[i - 1];
    const [x, y] = points[i];
    const dx = x - px;
    const dy = y - py;
    if (Math.abs(dx) + Math.abs(dy) !== 1) throw new Error(`Path jumps at step ${i}`);
    const dir: Direction = dx === 1 ? "right" : dx === -1 ? "left" : dy === 1 ? "down" : "up";
    const last = steps[steps.length - 1];
    if (last && last.dir === dir) last.count += 1;
    else steps.push({ dir, count: 1 });
  }
  if (!steps.length) throw new Error("Empty path");
  return steps;
}

function turnBetween(from: Direction, to: Direction): "left" | "right" {
  if (CLOCKWISE[from] === to) return "right";
  if (COUNTERCLOCKWISE[from] === to) return "left";
  throw new Error(`Path makes a U-turn: ${from} to ${to}`);
}

function corridor(points: Point[]): Grid {
  const g = allWalls();
  const seen = new Set<string>();
  for (const [x, y] of points) {
    const key = `${x},${y}`;
    if (seen.has(key)) throw new Error(`Path visits ${key} twice`);
    seen.add(key);
    if (x < 0 || x >= S || y < 0 || y >= S) throw new Error(`Path leaves the board at ${key}`);
    set(g, x, y, 0);
  }
  set(g, points[0][0], points[0][1], 3);
  set(g, points[points.length - 1][0], points[points.length - 1][1], 2);
  return g;
}

function relativeSolution(points: Point[]): Block[] {
  const steps = pathSteps(points);
  const out: Block[] = [];
  steps.forEach((step, i) => {
    if (i > 0) out.push(turn(turnBetween(steps[i - 1].dir, step.dir)));
    out.push(step.count === 1 ? fwd() : rep(step.count, [fwd()]));
  });
  return out;
}

function straightPath(a: Point, b: Point): Point[] {
  const out: Point[] = [];
  const dx = Math.sign(b[0] - a[0]);
  const dy = Math.sign(b[1] - a[1]);
  let [x, y] = a;
  out.push([x, y]);
  while (x !== b[0] || y !== b[1]) {
    x += dx;
    y += dy;
    out.push([x, y]);
  }
  return out;
}

/** Join straight runs into one continuous path. */
function join(...runs: Array<[Point, Point]>): Point[] {
  const out: Point[] = [];
  for (const [a, b] of runs) {
    const part = straightPath(a, b);
    if (out.length) part.shift();
    out.push(...part);
  }
  return out;
}

const lessonPaths = {
  motion: {
    label: "Module 8 · Motion blocks",
    href: "../../products/courses/lessons/module8/chapter-4-motion-blocks.html",
  },
  loops: {
    label: "Module 8 · Loops",
    href: "../../products/courses/lessons/module8/chapter-8-loops.html",
  },
  conditions: {
    label: "Module 8 · Conditions",
    href: "../../products/courses/lessons/module8/chapter-9-conditions.html",
  },
  variables: {
    label: "Module 8 · Variables",
    href: "../../products/courses/lessons/module8/chapter-10-variables.html",
  },
  gameLogic: {
    label: "Module 8 · Simple game logic",
    href: "../../products/courses/lessons/module8/chapter-12-simple-game-logic.html",
  },
  robotDecisions: {
    label: "Module 7 · Robot decision making",
    href: "../../products/courses/lessons/module7/chapter-12-robot-decision-making.html",
  },
};

const rightHandRule = () => untilGoal([ifElse("ahead", [fwd()], [turn("right")])]);
const leftHandRule = () => untilGoal([ifElse("ahead", [fwd()], [turn("left")])]);

const lessons = {
  repeat: {
    title: "Repeat saves typing",
    body: "A Repeat block runs the blocks inside it many times. Move Right 7 times needs 7 blocks. Repeat 7 with Move Right inside needs only 2 blocks.",
    check: {
      question: "You put Move Right inside Repeat 4. How many moves does the robot make?",
      options: ["4", "1", "5"],
      answer: 0,
    },
  },
  turnForward: {
    title: "Turn, then move forward",
    body: "Move Forward walks one square the way the robot faces. Turn Left and Turn Right change the way it faces but do not move it. Turn first, then walk.",
    check: {
      question: "The robot faces right. You run Turn Left once. Which way does it face now?",
      options: ["Up", "Down", "Right"],
      answer: 0,
    },
  },
  untilStar: {
    title: "Repeat until you reach the star",
    body: "Until at ⭐ runs the blocks inside it again and again. It stops when the robot stands on the star. Put the path inside and the loop stops by itself.",
    check: {
      question: "What stops the Until at ⭐ loop?",
      options: ["The robot reaches the star", "The robot turns once", "The blocks run out"],
      answer: 0,
    },
  },
  ifClear: {
    title: "Let the robot test the path",
    body: "If path clear runs its blocks only when the next square is open. If wall ahead runs its blocks only when a wall blocks the front. The robot decides while it moves.",
    check: {
      question: "The robot faces right and a wall is ahead. Does the block inside If path clear (Right) run?",
      options: ["No", "Yes", "Only on the star"],
      answer: 0,
    },
  },
  untilWall: {
    title: "Repeat until a wall is ahead",
    body: "Until wall ahead repeats its blocks while the square in front is open. When the robot faces a wall, the loop stops by itself.",
    check: {
      question: "The robot faces a wall. Does Until wall ahead run its blocks once?",
      options: ["No, it stops at once", "Yes, once", "Yes, forever"],
      answer: 0,
    },
  },
  ifElse: {
    title: "If and Else: two paths, one choice",
    body: "If / Else checks one thing. If the path is clear, the Then blocks run. If not, the Else blocks run. Only one side runs each time.",
    check: {
      question: "If path clear (Ahead) is true, which blocks run: Then or Else?",
      options: ["Then", "Else", "Both"],
      answer: 0,
    },
  },
  nested: {
    title: "Loops inside loops",
    body: "A Repeat can hold another Repeat. The inner loop finishes all its rounds for each one round of the outer loop. Small parts make a big pattern.",
    check: {
      question: "Outer Repeat 2 holds Inner Repeat 3. How many times does the block inside the inner loop run?",
      options: ["6", "5", "2"],
      answer: 0,
    },
  },
  rule: {
    title: "One rule can solve a maze",
    body: "A rule that always works is called an algorithm. Here the robot uses one rule again and again: if the way ahead is clear, go forward. If not, turn right. Small code, big result.",
    check: {
      question: "The robot faces down and the path ahead is blocked. It turns right. Which way does it face now?",
      options: ["Left", "Right", "Up"],
      answer: 0,
    },
  },
};

// ---------------------------------------------------------------------------
// Quest maps
// ---------------------------------------------------------------------------

// 0: Free World (sandbox)
const freeWorld = blank();
set(freeWorld, 3, 3, 3);

// 1: Straight Line
const straight = blank();
for (let x = 0; x <= 6; x++) set(straight, x, 1, 1);
for (let x = 0; x <= 4; x++) set(straight, x, 3, 1);
for (let x = 2; x <= 7; x++) set(straight, x, 5, 1);
set(straight, 0, 0, 3);
set(straight, 7, 0, 2);

// 2: Stairs
const stairs = blank();
for (let y = 0; y <= 4; y++) for (let x = y + 2; x < S; x++) set(stairs, x, y, 1);
for (let x = 0; x <= 4; x++) set(stairs, x, 6, 1);
set(stairs, 0, 0, 3);
set(stairs, 7, 5, 2);

// 3: Corner Turn (new)
const cornerPath = join([[1, 6], [6, 6]], [[6, 6], [6, 1]]);

// 4: Zigzag Loop
const zigzag = blank();
for (let y = 0; y <= 1; y++) for (let x = 3; x < S; x++) set(zigzag, x, y, 1);
for (let y = 2; y <= 3; y++) for (let x = 5; x < S; x++) set(zigzag, x, y, 1);
for (let y = 4; y <= 5; y++) set(zigzag, 7, y, 1);
for (let x = 0; x <= 6; x++) set(zigzag, x, 7, 1);
set(zigzag, 0, 0, 3);
set(zigzag, 7, 7, 2);

// 5: Turn & Go
const turnGo = allWalls();
for (let x = 1; x <= 6; x++) set(turnGo, x, 6, 0);
for (let y = 1; y <= 6; y++) set(turnGo, 6, y, 0);
set(turnGo, 1, 6, 3);
set(turnGo, 6, 1, 2);

// 6: The Maze
const maze = allWalls();
for (let y = 0; y < S; y++) {
  for (const x of [0, 2, 5, 7]) set(maze, x, y, 0);
}
for (const x of [3, 4]) set(maze, x, 0, 0);
set(maze, 1, 6, 0);
set(maze, 6, 6, 0);
for (const x of [3, 4]) set(maze, x, 6, 1);
set(maze, 0, 0, 3);
set(maze, 7, 0, 2);

// 7: Snake Run (new)
const snakePath = join(
  [[1, 0], [5, 0]],
  [[5, 0], [5, 2]],
  [[5, 2], [1, 2]],
  [[1, 2], [1, 4]],
  [[1, 4], [5, 4]],
);

// 8: Spire (new)
const spirePath = join(
  [[0, 1], [6, 1]],
  [[6, 1], [6, 6]],
  [[6, 6], [1, 6]],
  [[1, 6], [1, 3]],
  [[1, 3], [4, 3]],
);

// 9: Double Back (new)
const doubleBackPath = join(
  [[0, 0], [5, 0]],
  [[5, 0], [5, 2]],
  [[5, 2], [0, 2]],
  [[0, 2], [0, 4]],
  [[0, 4], [5, 4]],
  [[5, 4], [5, 6]],
  [[5, 6], [0, 6]],
);

// 10: Smart Detour
const detour = allWalls();
for (let x = 0; x <= 4; x++) set(detour, x, 6, 0);
for (let y = 2; y <= 6; y++) set(detour, 4, y, 0);
for (let x = 4; x <= 7; x++) set(detour, x, 2, 0);
set(detour, 0, 6, 3);
set(detour, 7, 2, 2);

// 11: Wall Runner (new)
const wallRunnerPath = join([[1, 4], [6, 4]]);

// 12: Branch Choice (new, clockwise spiral solved with a rule)
const branchPath = spirePath;

// 13: Fork in the Road (new, counter-clockwise spiral)
const forkPath = join(
  [[1, 6], [6, 6]],
  [[6, 6], [6, 1]],
  [[6, 1], [1, 1]],
  [[1, 1], [1, 4]],
  [[1, 4], [4, 4]],
);

// 14: Twin Turns (new)
const twinPath = join(
  [[1, 1], [5, 1]],
  [[5, 1], [5, 5]],
  [[5, 5], [2, 5]],
);

// 15: Tower of Loops
const tower = allWalls();
for (const y of [0, 2, 4, 6]) for (let x = 0; x <= 4; x++) set(tower, x, y, 0);
set(tower, 4, 1, 0);
set(tower, 0, 3, 0);
set(tower, 4, 5, 0);
set(tower, 0, 0, 3);
set(tower, 0, 6, 2);

// 16: Watchtower (new, long right-turn corridor)
const watchPath = join(
  [[0, 0], [7, 0]],
  [[7, 0], [7, 4]],
  [[7, 4], [2, 4]],
  [[2, 4], [2, 2]],
  [[2, 2], [5, 2]],
);

// 17: Cross Stitch (new, diagonal staircase)
const crossPoints: Point[] = [[0, 0]];
{
  let x = 0;
  let y = 0;
  while (x < 7) {
    x += 1;
    crossPoints.push([x, y]);
    if (y < 6) {
      y += 1;
      crossPoints.push([x, y]);
    }
  }
}

// 18: The Gauntlet
const gauntlet = allWalls();
const finalPath: Point[] = [];
for (let x = 0; x <= 5; x++) finalPath.push([x, 7]);
for (let y = 6; y >= 3; y--) finalPath.push([5, y]);
for (let x = 4; x >= 2; x--) finalPath.push([x, 3]);
for (let y = 2; y >= 0; y--) finalPath.push([2, y]);
for (let x = 3; x <= 7; x++) finalPath.push([x, 0]);
for (const [x, y] of finalPath) set(gauntlet, x, y, 0);
set(gauntlet, 0, 7, 3);
set(gauntlet, 7, 0, 2);

// 19: The Comb (new)
const combPath = join(
  [[1, 1], [6, 1]],
  [[6, 1], [6, 3]],
  [[6, 3], [1, 3]],
  [[1, 3], [1, 5]],
  [[1, 5], [6, 5]],
);

// 20: Grand Labyrinth (new, right-hand spiral with inner bend)
const labyrinthPath = join(
  [[1, 0], [6, 0]],
  [[6, 0], [6, 5]],
  [[6, 5], [1, 5]],
  [[1, 5], [1, 2]],
  [[1, 2], [4, 2]],
  [[4, 2], [4, 3]],
);

// 21: Zigzag River (new, 2x2 steps)
const riverPath = join(
  [[0, 0], [2, 0]],
  [[2, 0], [2, 2]],
  [[2, 2], [4, 2]],
  [[4, 2], [4, 4]],
  [[4, 4], [6, 4]],
  [[6, 4], [6, 6]],
);

// 22: Pinwheel (new)
const pinwheelPath = join(
  [[1, 0], [5, 0]],
  [[5, 0], [5, 2]],
  [[5, 2], [2, 2]],
  [[2, 2], [2, 4]],
  [[2, 4], [4, 4]],
  [[4, 4], [4, 6]],
  [[4, 6], [6, 6]],
);

// 23: Final Run (new, right-hand corridor)
const finalRunPath = join(
  [[1, 1], [4, 1]],
  [[4, 1], [4, 6]],
  [[4, 6], [1, 6]],
  [[1, 6], [1, 3]],
  [[1, 3], [2, 3]],
);

// 24: Final Hook (new)
const finalHookPath = join(
  [[0, 0], [7, 0]],
  [[7, 0], [7, 3]],
  [[7, 3], [4, 3]],
  [[4, 3], [4, 6]],
  [[4, 6], [7, 6]],
);

function corridorLevel(points: Point[], solution?: Block[]) {
  return {
    grid: corridor(points),
    startFacing: pathSteps(points)[0].dir,
    sampleSolution: solution ?? relativeSolution(points),
  };
}

// ---------------------------------------------------------------------------
// Quests
// ---------------------------------------------------------------------------

type QuestInput = Omit<Level, "parMoves" | "parBlocks"> & {
  sampleSolution: Block[];
  parMoves?: number;
  parBlocks?: number;
};

const rawLevels: QuestInput[] = [
  {
    id: "free-world",
    name: "Free World",
    chapter: "Sandbox",
    emoji: "🌐",
    grid: freeWorld,
    startFacing: "right",
    objective: "No goal, no rules! Experiment with blocks and watch your robot explore.",
    hints: [
      "No goal, no rules. Try the blocks and watch what the robot does.",
      "Until at ⭐ needs a star. In Free World, use Repeat instead.",
      "Try Repeat 4 with Move Right inside, then Repeat 4 with Move Down.",
    ],
    concept: "Open play & experimentation",
    parMoves: 0,
    parBlocks: 0,
    isSandbox: true,
    sampleSolution: [rep(4, [mv("right")]), rep(4, [mv("down")])],
  },
  {
    id: "straight-line",
    name: "Straight Line",
    chapter: "Chapter 1 · First Steps",
    emoji: "➡️",
    grid: straight,
    startFacing: "right",
    objective: "Help the robot zoom across the top row to the ⭐. Can you do it with just 2 blocks?",
    hints: [
      "Count the squares between the robot and the star.",
      "Move Right walks one square. One block can repeat that move for you.",
      "Use Repeat with count 7 and put Move Right inside it.",
    ],
    lesson: lessons.repeat,
    concept: "Sequencing & Repeat loops",
    lessonLink: lessonPaths.loops,
    sampleSolution: [rep(7, [mv("right")])],
  },
  {
    id: "stairs",
    name: "Stairs",
    chapter: "Chapter 1 · First Steps",
    emoji: "🪜",
    grid: stairs,
    startFacing: "right",
    objective: "Climb the brick staircase to the ⭐. Look for a tiny pattern that repeats!",
    hints: [
      "Watch the shape of the path: one step right, one step down, again and again.",
      "Find the small piece that repeats. Put that piece inside a Repeat.",
      "Repeat 5 times: Move Right, Move Down. Then add Move Right twice.",
    ],
    concept: "Patterns & repeated sequences",
    lessonLink: lessonPaths.loops,
    sampleSolution: [rep(5, [mv("right"), mv("down")]), mv("right"), mv("right")],
  },
  {
    id: "corner-turn",
    name: "Corner Turn",
    chapter: "Chapter 1 · First Steps",
    emoji: "↩️",
    ...corridorLevel(cornerPath),
    objective: "Meet Turn Left and Move Forward! Walk to the corner, turn, then reach the ⭐.",
    hints: [
      "Look where the path turns. The robot must face a new way at the corner.",
      "Walk to the corner first. Then turn to face the star side.",
      "Repeat 5 times Move Forward. Turn Left. Repeat 5 times Move Forward.",
    ],
    lesson: lessons.turnForward,
    concept: "Facing direction & turns",
    lessonLink: lessonPaths.motion,
  },
  {
    id: "zigzag-loop",
    name: "Zigzag Loop",
    chapter: "Chapter 1 · First Steps",
    emoji: "⚡",
    grid: zigzag,
    startFacing: "right",
    objective: "Hop down the diagonal in big 2 by 2 steps. Put a pattern inside a repeat!",
    hints: [
      "Look at the 2 by 2 step pattern.",
      "Inside Repeat 3, put Right, Right, Down, Down.",
      "Repeat 3 times: Move Right, Move Right, Move Down, Move Down. Then add Move Right and Move Down.",
    ],
    concept: "Nested patterns with Repeat",
    lessonLink: lessonPaths.loops,
    sampleSolution: [rep(3, [mv("right"), mv("right"), mv("down"), mv("down")]), mv("right"), mv("down")],
  },
  {
    id: "turn-and-go",
    name: "Turn & Go",
    chapter: "Chapter 2 · Loops",
    emoji: "↪️",
    grid: turnGo,
    startFacing: "right",
    objective: "The robot walks only the way it faces. Steer around the corner to the ⭐.",
    hints: [
      "The robot can walk forward only the way it faces.",
      "Reach the corner, turn left, then walk forward again.",
      "Repeat 5 times Move Right. Turn Left. Repeat 5 times Move Forward.",
    ],
    concept: "Facing direction & turns",
    lessonLink: lessonPaths.motion,
    sampleSolution: [rep(5, [mv("right")]), turn("left"), rep(5, [fwd()])],
  },
  {
    id: "the-maze",
    name: "The Maze",
    chapter: "Chapter 2 · Loops",
    emoji: "🌀",
    grid: maze,
    startFacing: "right",
    objective: "Wind through all four corridors to reach the ⭐ at the top right.",
    hints: [
      "The path is a long snake. Count the steps in each straight run.",
      "Wrap the whole path in Until at ⭐ so the loop stops on the star.",
      "Until at ⭐: Move Down ×6, Move Right ×2, Move Up ×6, Move Right ×3, Move Down ×6, Move Right ×2, Move Up ×6.",
    ],
    lesson: lessons.untilStar,
    concept: "While loops & decomposition",
    lessonLink: lessonPaths.loops,
    sampleSolution: [
      untilGoal([
        rep(6, [mv("down")]),
        rep(2, [mv("right")]),
        rep(6, [mv("up")]),
        rep(3, [mv("right")]),
        rep(6, [mv("down")]),
        rep(2, [mv("right")]),
        rep(6, [mv("up")]),
      ]),
    ],
  },
  {
    id: "snake-run",
    name: "Snake Run",
    chapter: "Chapter 2 · Loops",
    emoji: "🐍",
    ...corridorLevel(snakePath),
    objective: "Slither down three rows. Turn the robot to face each new row and repeat the long runs.",
    hints: [
      "Walk along each row and watch for the small connector between rows.",
      "Turn the robot to face each new row, then use a Repeat for the straight run.",
      "Repeat 4 Forward. Turn Right. Repeat 2 Forward. Turn Right. Repeat 4 Forward. Turn Left. Repeat 2 Forward. Turn Left. Repeat 4 Forward.",
    ],
    concept: "Repeat with turns",
    lessonLink: lessonPaths.loops,
  },
  {
    id: "spire",
    name: "Spire",
    chapter: "Chapter 2 · Loops",
    emoji: "🌀",
    ...corridorLevel(spirePath),
    objective: "Circle inward along the spiral. Short repeats keep your script tidy.",
    hints: [
      "Follow the spiral. Each straight run gets shorter.",
      "Turn the robot to face each new side, then repeat the forward moves.",
      "Repeat 6 Forward. Turn Right. Repeat 5 Forward. Turn Right. Repeat 5 Forward. Turn Right. Repeat 3 Forward. Turn Right. Repeat 3 Forward.",
    ],
    concept: "Loops with right turns",
    lessonLink: lessonPaths.loops,
  },
  {
    id: "double-back",
    name: "Double Back",
    chapter: "Chapter 2 · Loops",
    emoji: "↔️",
    ...corridorLevel(doubleBackPath),
    objective: "Four rows, three turns, one long snake. Keep every row in its own Repeat.",
    hints: [
      "The path goes right, left, right, left. Watch the robot face each new row.",
      "Use Repeat for each long straight run, and Turn Left or Turn Right between them.",
      "Repeat 5 Forward. Turn Right. Repeat 2 Forward. Turn Right. Repeat 5 Forward. Turn Left. Repeat 2 Forward. Turn Left. Repeat 5 Forward. Turn Right. Repeat 2 Forward. Turn Right. Repeat 5 Forward.",
    ],
    concept: "Longer loops & turns",
    lessonLink: lessonPaths.loops,
  },
  {
    id: "smart-detour",
    name: "Smart Detour",
    chapter: "Chapter 3 · Decisions",
    emoji: "🧭",
    grid: detour,
    startFacing: "right",
    objective: "Let the robot think! Use conditions so it turns only when the path calls for it.",
    hints: [
      "The robot should only turn when the path needs it.",
      "Test the way ahead and the way to the right before each move.",
      "Until at ⭐: If path clear (Right) → Turn Right; If wall ahead → Turn Left; then Move Forward.",
    ],
    lesson: lessons.ifClear,
    concept: "Conditions & wall detection",
    lessonLink: lessonPaths.robotDecisions,
    sampleSolution: [
      untilGoal([ifClear("right", [turn("right")]), ifWall([turn("left")]), fwd()]),
    ],
  },
  {
    id: "wall-runner",
    name: "Wall Runner",
    chapter: "Chapter 3 · Decisions",
    emoji: "🚧",
    ...corridorLevel(wallRunnerPath, [untilWall([fwd()])]),
    objective: "Walk straight and stop by yourself. No counting needed with the right loop.",
    hints: [
      "The robot walks straight until a wall blocks it.",
      "The loop should repeat Move Forward, and stop on its own.",
      "Use Until wall ahead with one Move Forward inside.",
    ],
    lesson: lessons.untilWall,
    concept: "Until wall ahead loop",
    lessonLink: lessonPaths.conditions,
  },
  {
    id: "branch-choice",
    name: "Branch Choice",
    chapter: "Chapter 3 · Decisions",
    emoji: "🔀",
    ...corridorLevel(branchPath, [rightHandRule()]),
    objective: "You can turn a long spiral into 4 blocks. Use one If / Else test in a loop.",
    hints: [
      "You solved a spiral like this with many blocks. Now use one rule.",
      "Test the space ahead. If it is open, go forward. If not, turn right.",
      "Until at ⭐: If / Else (Ahead). Then: Move Forward. Else: Turn Right.",
    ],
    lesson: lessons.ifElse,
    concept: "If / Else decisions",
    lessonLink: lessonPaths.conditions,
  },
  {
    id: "fork-in-the-road",
    name: "Fork in the Road",
    chapter: "Chapter 3 · Decisions",
    emoji: "🔃",
    ...corridorLevel(forkPath, [leftHandRule()]),
    objective: "This spiral turns the other way. Which turn should the Else branch make?",
    hints: [
      "This spiral turns the other way.",
      "Test the space ahead. If it is open, go forward. If not, turn left.",
      "Until at ⭐: If / Else (Ahead). Then: Move Forward. Else: Turn Left.",
    ],
    concept: "If / Else with left turns",
    lessonLink: lessonPaths.conditions,
  },
  {
    id: "twin-turns",
    name: "Twin Turns",
    chapter: "Chapter 3 · Decisions",
    emoji: "🚦",
    ...corridorLevel(twinPath, [
      rep(2, [untilWall([fwd()]), turn("right")]),
      rep(3, [fwd()]),
    ]),
    objective: "Two straight runs both end at a wall. Repeat the loop and the turn twice.",
    hints: [
      "The path has two straight runs that both end at a wall.",
      "Make one straight run with Until wall ahead, then turn right. Do that twice.",
      "Repeat 2 times: Until wall ahead (Move Forward), Turn Right. Then Repeat 3 times Move Forward.",
    ],
    concept: "Loops with sensors",
    lessonLink: lessonPaths.conditions,
  },
  {
    id: "tower-of-loops",
    name: "Tower of Loops",
    chapter: "Chapter 4 · Mastery",
    emoji: "🏗️",
    grid: tower,
    startFacing: "right",
    objective: "Two identical snake bends! Build a Repeat inside a Repeat to keep your code short.",
    hints: [
      "Two bends look the same. Find one bend.",
      "One bend is: Right ×4, Down ×2, Left ×4, Down ×2.",
      "Repeat 2 times: Right ×4, Down ×2, Left ×4, Down ×2. Then add Right ×4.",
    ],
    lesson: lessons.nested,
    concept: "Nested loops & abstraction",
    lessonLink: lessonPaths.loops,
    sampleSolution: [
      rep(2, [
        rep(4, [mv("right")]),
        rep(2, [mv("down")]),
        rep(4, [mv("left")]),
        rep(2, [mv("down")]),
      ]),
      rep(4, [mv("right")]),
    ],
  },
  {
    id: "watchtower",
    name: "Watchtower",
    chapter: "Chapter 4 · Mastery",
    emoji: "🗼",
    ...corridorLevel(watchPath, [rightHandRule()]),
    objective: "Every turn on this path goes right. Find one rule that drives the robot to the star.",
    hints: [
      "Follow the path. Every turn is to the right.",
      "Use one rule inside Until at ⭐: if the path ahead is clear, go forward. Else turn right.",
      "Until at ⭐: If / Else (Ahead). Then: Move Forward. Else: Turn Right.",
    ],
    lesson: lessons.rule,
    concept: "Algorithms & rules",
    lessonLink: lessonPaths.conditions,
  },
  {
    id: "cross-stitch",
    name: "Cross Stitch",
    chapter: "Chapter 4 · Mastery",
    emoji: "🪡",
    ...corridorLevel(crossPoints, [rep(6, [mv("right"), mv("down")]), mv("right")]),
    objective: "A diagonal staircase of threads. Put the small step inside a Repeat.",
    hints: [
      "Look at the staircase: each step goes right, then down.",
      "Put Move Right and Move Down inside a Repeat.",
      "Repeat 6 times: Move Right, Move Down. Then add one Move Right.",
    ],
    concept: "Repeated step patterns",
    lessonLink: lessonPaths.loops,
  },
  {
    id: "the-gauntlet",
    name: "The Gauntlet",
    chapter: "Chapter 4 · Mastery",
    emoji: "🏆",
    grid: gauntlet,
    startFacing: "right",
    objective: "Everything you learned: turns, forward motion, loops, and a long winding maze!",
    hints: [
      "Turn the robot once and let Move Forward do the walking.",
      "Each straight stretch ends at a turn. Count each stretch.",
      "Forward ×5, Turn Left, Forward ×4, Turn Left, Forward ×3, Turn Right, Forward ×3, Turn Right, Forward ×5.",
    ],
    concept: "Full curriculum synthesis",
    lessonLink: lessonPaths.gameLogic,
    sampleSolution: [
      rep(5, [fwd()]),
      turn("left"),
      rep(4, [fwd()]),
      turn("left"),
      rep(3, [fwd()]),
      turn("right"),
      rep(3, [fwd()]),
      turn("right"),
      rep(5, [fwd()]),
    ],
  },
  {
    id: "the-comb",
    name: "The Comb",
    chapter: "Chapter 4 · Mastery",
    emoji: "🪮",
    ...corridorLevel(combPath),
    objective: "Three long teeth and two short gaps. Steer through with clean loops and turns.",
    hints: [
      "The path goes right, left, right. Watch the robot turn at each gap.",
      "Repeat each long straight run, and turn the robot at each connector.",
      "Repeat 5 Forward. Turn Right. Repeat 2 Forward. Turn Right. Repeat 5 Forward. Turn Left. Repeat 2 Forward. Turn Left. Repeat 5 Forward.",
    ],
    concept: "Loops & turns in a longer maze",
    lessonLink: lessonPaths.loops,
  },
  {
    id: "grand-labyrinth",
    name: "Grand Labyrinth",
    chapter: "Chapter 5 · Grand Finale",
    emoji: "🧩",
    ...corridorLevel(labyrinthPath, [rightHandRule()]),
    objective: "A long winding spiral. One smart loop beats a long list of blocks.",
    hints: [
      "Follow the path and look at each turn. They all go the same way.",
      "One rule inside Until at ⭐ can drive the whole path.",
      "Until at ⭐: If / Else (Ahead). Then: Move Forward. Else: Turn Right.",
    ],
    concept: "Rules in a long maze",
    lessonLink: lessonPaths.conditions,
  },
  {
    id: "zigzag-river",
    name: "Zigzag River",
    chapter: "Chapter 5 · Grand Finale",
    emoji: "🌊",
    ...corridorLevel(riverPath, [
      rep(3, [mv("right"), mv("right"), mv("down"), mv("down")]),
    ]),
    objective: "Three big 2 by 2 steps down the river. Find the piece that repeats.",
    hints: [
      "Look for a 2 by 2 step that repeats.",
      "Put Right, Right, Down, Down inside a Repeat.",
      "Repeat 3 times: Move Right, Move Right, Move Down, Move Down.",
    ],
    concept: "Repeated patterns",
    lessonLink: lessonPaths.loops,
  },
  {
    id: "pinwheel",
    name: "Pinwheel",
    chapter: "Chapter 5 · Grand Finale",
    emoji: "🎡",
    ...corridorLevel(pinwheelPath),
    objective: "Blades turn left and right. Keep your turns and repeats in the right order.",
    hints: [
      "Follow the blades of the pinwheel. Some turns go left, some go right.",
      "The long runs are forward moves. Turn the robot at each corner.",
      "Repeat 4 Forward. Turn Right. Repeat 2 Forward. Turn Right. Repeat 3 Forward. Turn Left. Repeat 2 Forward. Turn Left. Repeat 2 Forward. Turn Right. Repeat 2 Forward. Turn Left. Repeat 2 Forward.",
    ],
    concept: "Mixed turns in a pattern",
    lessonLink: lessonPaths.motion,
  },
  {
    id: "final-run",
    name: "Final Run",
    chapter: "Chapter 5 · Grand Finale",
    emoji: "🏁",
    ...corridorLevel(finalRunPath, [rightHandRule()]),
    objective: "A square loop with a short finish. One rule can still do it all.",
    hints: [
      "Follow the path. Each turn goes to the right.",
      "Use one test and one turn inside Until at ⭐.",
      "Until at ⭐: If / Else (Ahead). Then: Move Forward. Else: Turn Right.",
    ],
    concept: "One rule, many turns",
    lessonLink: lessonPaths.conditions,
  },
  {
    id: "final-hook",
    name: "Final Hook",
    chapter: "Chapter 5 · Grand Finale",
    emoji: "🪝",
    ...corridorLevel(finalHookPath),
    objective: "The last test: long runs, short runs, and turns in both directions. Good luck!",
    hints: [
      "Plan the whole path before you start. Count each straight run.",
      "First go long to the right. Then turn right twice, then turn left twice.",
      "Repeat 7 Forward. Turn Right. Repeat 3 Forward. Turn Right. Repeat 3 Forward. Turn Left. Repeat 3 Forward. Turn Left. Repeat 3 Forward.",
    ],
    concept: "Full Code Quest mastery",
    lessonLink: lessonPaths.gameLogic,
  },
];

const levels: Level[] = rawLevels.map((q) => {
  const parMoves = q.parMoves ?? shortestPath(q.grid) ?? 0;
  const parBlocks = q.parBlocks ?? countBlocks(q.sampleSolution);
  return { ...q, parMoves, parBlocks };
});

// ---------------------------------------------------------------------------
// Verification
// ---------------------------------------------------------------------------

let failures = 0;
const fail = (levelId: string, message: string) => {
  failures++;
  console.error(`FAIL ${levelId}: ${message}`);
};

for (const level of levels) {
  if (level.grid.length !== S || level.grid.some((r) => r.length !== S)) {
    fail(level.id, "grid is not 8x8");
    continue;
  }
  const flat = level.grid.flat();
  if (flat.filter((c) => c === 3).length !== 1) fail(level.id, "needs exactly one start cell");
  if (flat.filter((c) => c === 2).length !== (level.isSandbox ? 0 : 1)) {
    fail(level.id, "needs exactly one goal cell");
  }
  if (level.hints.length !== 3) fail(level.id, "needs exactly 3 hints");
  if (level.lesson?.check) {
    const { options, answer } = level.lesson.check;
    if (answer < 0 || answer >= options.length) fail(level.id, "lesson answer is out of range");
  }
  if (level.lessonLink) {
    // Links are relative to tools/codequest/index.html (two folders deep).
    const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));
    const target = resolve(repoRoot, level.lessonLink.href.replace(/^(\.\.\/)+/, ""));
    if (!existsSync(target)) {
      fail(level.id, `lesson link does not exist: ${level.lessonLink.href}`);
    }
  }

  const bfs = shortestPath(level.grid);
  const sim = simulateProgram(level.sampleSolution ?? [], level);
  const blocks = countBlocks(level.sampleSolution ?? []);
  const stars = level.isSandbox ? 0 : computeStars(level, sim.moves, blocks);

  if (level.isSandbox) {
    if (sim.outcome !== "finish" || sim.moves <= 0) fail(level.id, "sandbox sample must run");
  } else {
    if (bfs !== level.parMoves) fail(level.id, `parMoves ${level.parMoves} != shortest path ${bfs}`);
    if (sim.outcome !== "win") fail(level.id, `sample solution result: ${sim.outcome} ${sim.message ?? ""}`);
    if (sim.moves !== level.parMoves) fail(level.id, `sample moves ${sim.moves} != parMoves ${level.parMoves}`);
    if (blocks > level.parBlocks) fail(level.id, `sample blocks ${blocks} > parBlocks ${level.parBlocks}`);
    if (stars !== 3) fail(level.id, `sample stars ${stars} != 3`);
  }

  console.log(
    `PASS ${level.id.padEnd(16)} bfs=${bfs ?? "none"} par=${level.parMoves} ` +
      `sample=${sim.outcome} moves=${sim.moves} blocks=${blocks} parBlocks=${level.parBlocks} stars=${stars}`,
  );
}

const ids = levels.map((l) => l.id);
const dupes = ids.filter((x, i) => ids.indexOf(x) !== i);
if (dupes.length) fail("levels", `duplicate ids: ${dupes.join(", ")}`);

const quests = levels.filter((l) => !l.isSandbox).length;
console.log(`\n${levels.length} levels (${quests} quests + 1 sandbox)`);
if (quests < 24) fail("levels", `expected at least 24 quests, found ${quests}`);

if (failures) {
  console.error(`\n${failures} problem(s) found. levels.json was not written.`);
  process.exit(1);
}

writeFileSync(
  new URL("../src/data/levels.json", import.meta.url),
  JSON.stringify(levels, null, 2) + "\n",
);
console.log(`Wrote ${levels.length} verified levels to src/data/levels.json`);
