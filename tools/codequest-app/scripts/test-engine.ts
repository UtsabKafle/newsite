import test from "node:test";
import assert from "node:assert/strict";
import {
  countBlocks,
  createBlock,
  findBlock,
  findBlockLocation,
  getChildrenOfParent,
  insertBlockInTree,
  sanitizeProgram,
  type Block,
} from "../src/lib/blocks.ts";
import { formatCodeText, generateJavaScript, generatePython } from "../src/lib/codegen.ts";
import { computeStars, simulateProgram, type Level } from "../src/lib/engine.ts";

const S = 8;
const blankGrid = (): number[][] => Array.from({ length: S }, () => Array(S).fill(0));

function levelWith(grid: number[][], facing: Level["startFacing"] = "right"): Pick<Level, "grid" | "startFacing"> {
  return { grid, startFacing: facing };
}

let n = 0;
const id = () => `t-${++n}`;
const fwd = (): Block => ({ id: id(), type: "forward" });
const turn = (t: "left" | "right"): Block => ({ id: id(), type: "turn", turn: t });
const ifElse = (check: "ahead", then: Block[], otherwise: Block[]): Block => ({
  id: id(),
  type: "ifElse",
  check,
  children: then,
  elseChildren: otherwise,
});
const untilWall = (children: Block[]): Block => ({ id: id(), type: "untilWallAhead", children });

test("ifElse runs the Then branch when the path is clear", () => {
  const grid = blankGrid();
  grid[3][3] = 3;
  const program = [ifElse("ahead", [fwd()], [turn("right")])];
  const result = simulateProgram(program, levelWith(grid));
  assert.equal(result.outcome, "finish");
  assert.deepEqual([result.finalState.x, result.finalState.y], [4, 3]);
  assert.equal(result.finalState.facing, "right");
});

test("ifElse runs the Else branch when a wall is ahead", () => {
  const grid = blankGrid();
  grid[3][3] = 3;
  grid[3][4] = 1;
  const program = [ifElse("ahead", [fwd()], [turn("right")])];
  const result = simulateProgram(program, levelWith(grid));
  assert.equal(result.outcome, "finish");
  assert.equal(result.moves, 0);
  assert.equal(result.finalState.facing, "down");
});

test("untilWallAhead stops when a wall is in front", () => {
  const grid = blankGrid();
  grid[3][1] = 3;
  grid[3][5] = 1;
  const result = simulateProgram([untilWall([fwd()])], levelWith(grid));
  assert.equal(result.outcome, "finish");
  assert.deepEqual([result.finalState.x, result.finalState.y], [4, 3]);
  assert.equal(result.moves, 3);
});

test("untilWallAhead rejects an empty loop", () => {
  const grid = blankGrid();
  grid[3][1] = 3;
  const result = simulateProgram([untilWall([])], levelWith(grid));
  assert.equal(result.outcome, "empty_loop");
});

test("untilWallAhead stops with an error when it never meets a wall", () => {
  const grid = blankGrid();
  grid[3][3] = 3;
  const result = simulateProgram([untilWall([turn("right")])], levelWith(grid));
  assert.equal(result.outcome, "step_limit");
});

test("untilWallAhead wins when the star is reached mid-loop", () => {
  const grid = blankGrid();
  grid[3][1] = 3;
  grid[3][4] = 2;
  grid[3][5] = 1;
  const result = simulateProgram([untilWall([fwd()])], levelWith(grid));
  assert.equal(result.outcome, "win");
  assert.equal(result.moves, 3);
});

test("hints cap stars at two", () => {
  const level = { parMoves: 5, parBlocks: 2 };
  assert.equal(computeStars(level, 5, 2), 3);
  assert.equal(computeStars(level, 5, 2, 1), 2);
  assert.equal(computeStars(level, 9, 4, 1), 2);
  assert.equal(computeStars(level, 20, 4), 1);
});

test("ifElse blocks can hold children in their Else branch", () => {
  const root = createBlock("ifElse");
  assert.equal(root.type, "ifElse");
  if (root.type !== "ifElse") return;
  const child = fwd();
  const withElse = insertBlockInTree([root], `${root.id}~else`, 0, child);
  const stored = findBlock(withElse, root.id);
  assert.ok(stored && stored.type === "ifElse");
  assert.equal(stored.children.length, 0);
  assert.equal(stored.elseChildren.length, 1);
  assert.equal(countBlocks(withElse), 2);
  assert.deepEqual(getChildrenOfParent(withElse, `${root.id}~else`).length, 1);
  assert.deepEqual(findBlockLocation(withElse, child.id), {
    parentId: `${root.id}~else`,
    index: 0,
  });
});

test("sanitizeProgram keeps ifElse branches and drops junk", () => {
  const cleaned = sanitizeProgram([
    {
      id: "a",
      type: "ifElse",
      check: "ahead",
      children: [{ id: "b", type: "forward" }],
      elseChildren: [{ id: "c", type: "turn", turn: "left" }, { id: "d", type: "bogus" }],
    },
    { id: "e", type: "untilWallAhead", children: [{ id: "f", type: "forward" }] },
  ]);
  assert.equal(cleaned.length, 2);
  const first = cleaned[0];
  assert.ok(first.type === "ifElse");
  assert.equal(first.children.length, 1);
  assert.equal(first.elseChildren.length, 1);
  assert.ok(cleaned[1].type === "untilWallAhead");
  assert.equal(countBlocks(cleaned), 5);
});

test("codegen prints If / Else and Until wall ahead in Python and JavaScript", () => {
  const program = [untilWall([ifElse("ahead", [fwd()], [turn("right")])])];
  const python = formatCodeText(generatePython(program));
  assert.match(python, /while not robot\.wall_ahead\(\):/);
  assert.match(python, /if robot\.path_clear\("ahead"\):/);
  assert.match(python, /else:\n\s+robot\.turn_right\(\)/);
  const js = formatCodeText(generateJavaScript(program));
  assert.match(js, /while \(!robot\.wallAhead\(\)\) \{/);
  assert.match(js, /if \(robot\.isClear\("ahead"\)\) \{/);
  assert.match(js, /\} else \{/);
});
