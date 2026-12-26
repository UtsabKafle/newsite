export type Direction = "up" | "right" | "down" | "left";
export type TurnDirection = "left" | "right";
export type IfCheck = Direction | "ahead";

export type Block =
  | { id: string; type: "move"; direction: Direction }
  | { id: string; type: "forward" }
  | { id: string; type: "turn"; turn: TurnDirection }
  | { id: string; type: "repeat"; count: number; children: Block[] }
  | { id: string; type: "whileNotGoal"; children: Block[] }
  | { id: string; type: "ifClear"; direction: IfCheck; children: Block[] }
  | { id: string; type: "ifWallAhead"; children: Block[] }
  | { id: string; type: "ifElse"; check: IfCheck; children: Block[]; elseChildren: Block[] }
  | { id: string; type: "untilWallAhead"; children: Block[] };

export type BlockType = Block["type"];
export type ToolboxKey =
  | "move-up"
  | "move-right"
  | "move-down"
  | "move-left"
  | "forward"
  | "turn-left"
  | "turn-right"
  | "repeat"
  | "whileNotGoal"
  | "ifClear"
  | "ifWallAhead"
  | "ifElse"
  | "untilWallAhead";

/** Parent id suffix that marks the else branch of an ifElse block. */
export const ELSE_BRANCH = "~else";

export interface BlockMeta {
  key: ToolboxKey;
  type: BlockType;
  group: "movement" | "loops" | "logic";
  label: string;
  short: string;
  emoji: string;
  color: string;
  shade: string;
  text: string;
  description: string;
  hasChildren?: boolean;
}

export const DIRECTIONS: Direction[] = ["up", "right", "down", "left"];
export const DIRECTION_LABEL: Record<Direction, string> = {
  up: "Up",
  right: "Right",
  down: "Down",
  left: "Left",
};
export const DIRECTION_ARROW: Record<Direction, string> = {
  up: "⬆",
  right: "➡",
  down: "⬇",
  left: "⬅",
};
export const OPPOSITE: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};
export const CLOCKWISE: Record<Direction, Direction> = {
  up: "right",
  right: "down",
  down: "left",
  left: "up",
};
export const COUNTERCLOCKWISE: Record<Direction, Direction> = {
  up: "left",
  right: "up",
  down: "right",
  left: "down",
};
export const DELTA: Record<Direction, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  right: { dx: 1, dy: 0 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
};

export const BLOCK_META: Record<ToolboxKey, BlockMeta> = {
  "move-up": {
    key: "move-up",
    type: "move",
    group: "movement",
    label: "Move Up",
    short: "Up",
    emoji: "⬆️",
    color: "#3b82f6",
    shade: "#1d4ed8",
    text: "#ffffff",
    description: "Move one square up.",
  },
  "move-right": {
    key: "move-right",
    type: "move",
    group: "movement",
    label: "Move Right",
    short: "Right",
    emoji: "➡️",
    color: "#10b981",
    shade: "#047857",
    text: "#ffffff",
    description: "Move one square right.",
  },
  "move-down": {
    key: "move-down",
    type: "move",
    group: "movement",
    label: "Move Down",
    short: "Down",
    emoji: "⬇️",
    color: "#0ea5e9",
    shade: "#0369a1",
    text: "#ffffff",
    description: "Move one square down.",
  },
  "move-left": {
    key: "move-left",
    type: "move",
    group: "movement",
    label: "Move Left",
    short: "Left",
    emoji: "⬅️",
    color: "#f97316",
    shade: "#c2410c",
    text: "#ffffff",
    description: "Move one square left.",
  },
  forward: {
    key: "forward",
    type: "forward",
    group: "movement",
    label: "Move Forward",
    short: "Forward",
    emoji: "🚀",
    color: "#14b8a6",
    shade: "#0f766e",
    text: "#ffffff",
    description: "Move one square the way the robot is facing.",
  },
  "turn-left": {
    key: "turn-left",
    type: "turn",
    group: "movement",
    label: "Turn Left",
    short: "Turn ↺",
    emoji: "↩️",
    color: "#8b5cf6",
    shade: "#6d28d9",
    text: "#ffffff",
    description: "Rotate the robot 90° left without moving.",
  },
  "turn-right": {
    key: "turn-right",
    type: "turn",
    group: "movement",
    label: "Turn Right",
    short: "Turn ↻",
    emoji: "↪️",
    color: "#a855f7",
    shade: "#7e22ce",
    text: "#ffffff",
    description: "Rotate the robot 90° right without moving.",
  },
  repeat: {
    key: "repeat",
    type: "repeat",
    group: "loops",
    label: "Repeat",
    short: "Repeat",
    emoji: "🔁",
    color: "#d97706",
    shade: "#92400e",
    text: "#ffffff",
    description: "Run the blocks inside X times. Great for patterns!",
    hasChildren: true,
  },
  whileNotGoal: {
    key: "whileNotGoal",
    type: "whileNotGoal",
    group: "loops",
    label: "Until at ⭐",
    short: "Until ⭐",
    emoji: "🔄",
    color: "#6366f1",
    shade: "#4338ca",
    text: "#ffffff",
    description: "Keep repeating until the robot reaches the star (max 60 loops).",
    hasChildren: true,
  },
  ifClear: {
    key: "ifClear",
    type: "ifClear",
    group: "logic",
    label: "If path clear",
    short: "If clear",
    emoji: "🔎",
    color: "#ec4899",
    shade: "#be185d",
    text: "#ffffff",
    description: "Run the blocks inside only if the next square in that direction is open.",
    hasChildren: true,
  },
  ifWallAhead: {
    key: "ifWallAhead",
    type: "ifWallAhead",
    group: "logic",
    label: "If wall ahead",
    short: "If wall",
    emoji: "🧱",
    color: "#e11d48",
    shade: "#9f1239",
    text: "#ffffff",
    description: "Run the blocks inside if a wall or the board edge is right in front.",
    hasChildren: true,
  },
  ifElse: {
    key: "ifElse",
    type: "ifElse",
    group: "logic",
    label: "If / Else",
    short: "If / Else",
    emoji: "🔀",
    color: "#db2777",
    shade: "#9d174d",
    text: "#ffffff",
    description: "If the path is clear, run the top blocks. If not, run the Else blocks.",
    hasChildren: true,
  },
  untilWallAhead: {
    key: "untilWallAhead",
    type: "untilWallAhead",
    group: "logic",
    label: "Until wall ahead",
    short: "Until wall",
    emoji: "🚧",
    color: "#0891b2",
    shade: "#155e75",
    text: "#ffffff",
    description: "Keep repeating the blocks inside until a wall is right in front (max 60 loops).",
    hasChildren: true,
  },
};

export const TOOLBOX_ORDER: ToolboxKey[] = [
  "move-up",
  "move-right",
  "move-down",
  "move-left",
  "forward",
  "turn-left",
  "turn-right",
  "repeat",
  "whileNotGoal",
  "ifClear",
  "ifWallAhead",
  "ifElse",
  "untilWallAhead",
];

export const GROUP_LABEL: Record<BlockMeta["group"], string> = {
  movement: "Movement",
  loops: "Loops",
  logic: "Conditions",
};

export const MAX_DEPTH = 8;
export const MAX_BLOCKS = 80;

export function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `b-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
}

/** Creates a fresh block with unique ids, preserving configured values (never outerHTML). */
export function createBlock(key: ToolboxKey, overrides?: Partial<Block>): Block {
  const meta = BLOCK_META[key];
  const id = makeId();
  switch (meta.type) {
    case "move":
      return { id, type: "move", direction: key.replace("move-", "") as Direction, ...(overrides ?? {}) } as Block;
    case "forward":
      return { id, type: "forward" };
    case "turn":
      return { id, type: "turn", turn: key === "turn-left" ? "left" : "right" };
    case "repeat":
      return { id, type: "repeat", count: 3, children: [], ...(overrides ?? {}) } as Block;
    case "whileNotGoal":
      return { id, type: "whileNotGoal", children: [], ...(overrides ?? {}) } as Block;
    case "ifClear":
      return { id, type: "ifClear", direction: "up", children: [], ...(overrides ?? {}) } as Block;
    case "ifWallAhead":
      return { id, type: "ifWallAhead", children: [], ...(overrides ?? {}) } as Block;
    case "ifElse":
      return { id, type: "ifElse", check: "ahead", children: [], elseChildren: [], ...(overrides ?? {}) } as Block;
    case "untilWallAhead":
      return { id, type: "untilWallAhead", children: [], ...(overrides ?? {}) } as Block;
  }
}

/** Clone a block tree with new ids while keeping every configured setting intact. */
export function cloneBlock<T extends Block>(block: T): T {
  const id = makeId();
  switch (block.type) {
    case "move":
      return { id, type: "move", direction: block.direction } as T;
    case "forward":
      return { id, type: "forward" } as T;
    case "turn":
      return { id, type: "turn", turn: block.turn } as T;
    case "repeat":
      return { id, type: "repeat", count: block.count, children: block.children.map(cloneBlock) } as T;
    case "whileNotGoal":
      return { id, type: "whileNotGoal", children: block.children.map(cloneBlock) } as T;
    case "ifClear":
      return { id, type: "ifClear", direction: block.direction, children: block.children.map(cloneBlock) } as T;
    case "ifWallAhead":
      return { id, type: "ifWallAhead", children: block.children.map(cloneBlock) } as T;
    case "ifElse":
      return {
        id,
        type: "ifElse",
        check: block.check,
        children: block.children.map(cloneBlock),
        elseChildren: block.elseChildren.map(cloneBlock),
      } as T;
    case "untilWallAhead":
      return { id, type: "untilWallAhead", children: block.children.map(cloneBlock) } as T;
  }
}

export function metaForBlock(block: Block): BlockMeta {
  switch (block.type) {
    case "move":
      return BLOCK_META[`move-${block.direction}` as ToolboxKey];
    case "forward":
      return BLOCK_META.forward;
    case "turn":
      return BLOCK_META[block.turn === "left" ? "turn-left" : "turn-right"];
    case "repeat":
      return BLOCK_META.repeat;
    case "whileNotGoal":
      return BLOCK_META.whileNotGoal;
    case "ifClear":
      return BLOCK_META.ifClear;
    case "ifWallAhead":
      return BLOCK_META.ifWallAhead;
    case "ifElse":
      return BLOCK_META.ifElse;
    case "untilWallAhead":
      return BLOCK_META.untilWallAhead;
  }
}

export function countBlocks(blocks: Block[]): number {
  return blocks.reduce((total, b) => {
    let nested = 0;
    if ("children" in b) nested += countBlocks(b.children);
    if (b.type === "ifElse") nested += countBlocks(b.elseChildren);
    return total + 1 + nested;
  }, 0);
}

export function getChildren(block: Block): Block[] {
  return "children" in block ? block.children : [];
}

/** Parse a drop-zone parent id into the block id and the branch it points at. */
export function splitParentId(parentId: string): { id: string; branch: "then" | "else" } {
  if (parentId.endsWith(ELSE_BRANCH)) {
    return { id: parentId.slice(0, -ELSE_BRANCH.length), branch: "else" };
  }
  return { id: parentId, branch: "then" };
}

/** Children of a drop-zone parent id, or of the root when parentId is null. */
export function getChildrenOfParent(blocks: Block[], parentId: string | null): Block[] {
  if (parentId === null) return blocks;
  const { id, branch } = splitParentId(parentId);
  const parent = findBlock(blocks, id);
  if (!parent) return [];
  if (branch === "else") return parent.type === "ifElse" ? parent.elseChildren : [];
  return getChildren(parent);
}

export function updateBlockInTree(blocks: Block[], id: string, updater: (b: Block) => Block): Block[] {
  return blocks.map((b) => {
    if (b.id === id) return updater(b);
    if (b.type === "ifElse") {
      return {
        ...b,
        children: updateBlockInTree(b.children, id, updater),
        elseChildren: updateBlockInTree(b.elseChildren, id, updater),
      };
    }
    if ("children" in b) return { ...b, children: updateBlockInTree(b.children, id, updater) };
    return b;
  });
}

export function removeBlockFromTree(blocks: Block[], id: string): Block[] {
  return blocks
    .filter((b) => b.id !== id)
    .map((b) => {
      if (b.type === "ifElse") {
        return {
          ...b,
          children: removeBlockFromTree(b.children, id),
          elseChildren: removeBlockFromTree(b.elseChildren, id),
        };
      }
      if ("children" in b) return { ...b, children: removeBlockFromTree(b.children, id) };
      return b;
    });
}

export function insertBlockInTree(
  blocks: Block[],
  parentId: string | null,
  index: number,
  block: Block,
): Block[] {
  if (parentId === null) {
    const copy = [...blocks];
    copy.splice(Math.max(0, Math.min(index, copy.length)), 0, block);
    return copy;
  }
  const { id, branch } = splitParentId(parentId);
  return blocks.map((b) => {
    if (b.id === id) {
      if (branch === "else" && b.type === "ifElse") {
        const elseChildren = [...b.elseChildren];
        elseChildren.splice(Math.max(0, Math.min(index, elseChildren.length)), 0, block);
        return { ...b, elseChildren };
      }
      if (branch === "then" && "children" in b) {
        const children = [...b.children];
        children.splice(Math.max(0, Math.min(index, children.length)), 0, block);
        return { ...b, children };
      }
      return b;
    }
    if (b.type === "ifElse") {
      return {
        ...b,
        children: insertBlockInTree(b.children, parentId, index, block),
        elseChildren: insertBlockInTree(b.elseChildren, parentId, index, block),
      };
    }
    if ("children" in b) {
      return { ...b, children: insertBlockInTree(b.children, parentId, index, block) };
    }
    return b;
  });
}

export function findBlock(blocks: Block[], id: string): Block | null {
  for (const b of blocks) {
    if (b.id === id) return b;
    if (b.type === "ifElse") {
      const inThen = findBlock(b.children, id);
      if (inThen) return inThen;
      const inElse = findBlock(b.elseChildren, id);
      if (inElse) return inElse;
      continue;
    }
    if ("children" in b) {
      const found = findBlock(b.children, id);
      if (found) return found;
    }
  }
  return null;
}

/** Find the drop-zone parent id and index of a block in the tree. */
export function findBlockLocation(
  blocks: Block[],
  targetId: string,
  parentId: string | null = null,
): { parentId: string | null; index: number } | null {
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.id === targetId) return { parentId, index: i };
    if (b.type === "ifElse") {
      const inThen = findBlockLocation(b.children, targetId, b.id);
      if (inThen) return inThen;
      const inElse = findBlockLocation(b.elseChildren, targetId, b.id + ELSE_BRANCH);
      if (inElse) return inElse;
      continue;
    }
    if ("children" in b) {
      const found = findBlockLocation(b.children, targetId, b.id);
      if (found) return found;
    }
  }
  return null;
}

export function maxTreeDepth(blocks: Block[], depth = 1): number {
  return blocks.reduce((m, b) => {
    const lists: Block[][] = [];
    if ("children" in b) lists.push(b.children);
    if (b.type === "ifElse") lists.push(b.elseChildren);
    let deepest = depth;
    for (const list of lists) {
      if (list.length) deepest = Math.max(deepest, maxTreeDepth(list, depth + 1));
    }
    return Math.max(m, deepest);
  }, depth);
}

/** Validate and normalize untrusted programs from API requests or shared links. */
export function sanitizeProgram(input: unknown, maxNodes = MAX_BLOCKS): Block[] {
  if (!Array.isArray(input)) return [];
  const result: Block[] = [];
  let used = 0;

  const walk = (items: unknown[], depth: number): Block[] => {
    if (depth > MAX_DEPTH) return [];
    const out: Block[] = [];
    for (const raw of items) {
      if (used >= maxNodes || !raw || typeof raw !== "object") break;
      const node = raw as Record<string, unknown>;
      const id = typeof node.id === "string" && node.id.length < 80 ? node.id : makeId();
      const children = Array.isArray(node.children) ? walk(node.children, depth + 1) : [];
      let block: Block | null = null;
      switch (node.type) {
        case "move":
          if (DIRECTIONS.includes(node.direction as Direction)) {
            block = { id, type: "move", direction: node.direction as Direction };
          }
          break;
        case "forward":
          block = { id, type: "forward" };
          break;
        case "turn":
          if (node.turn === "left" || node.turn === "right") {
            block = { id, type: "turn", turn: node.turn };
          }
          break;
        case "repeat": {
          const n = Number(node.count);
          block = {
            id,
            type: "repeat",
            count: Number.isFinite(n) ? Math.max(1, Math.min(20, Math.round(n))) : 3,
            children,
          };
          break;
        }
        case "whileNotGoal":
          block = { id, type: "whileNotGoal", children };
          break;
        case "ifClear": {
          const dir = node.direction;
          block = {
            id,
            type: "ifClear",
            direction: dir === "ahead" || DIRECTIONS.includes(dir as Direction) ? (dir as IfCheck) : "up",
            children,
          };
          break;
        }
        case "ifWallAhead":
          block = { id, type: "ifWallAhead", children };
          break;
        case "untilWallAhead":
          block = { id, type: "untilWallAhead", children };
          break;
        case "ifElse": {
          const dir = node.check;
          const elseChildren = Array.isArray(node.elseChildren) ? walk(node.elseChildren, depth + 1) : [];
          block = {
            id,
            type: "ifElse",
            check: dir === "ahead" || DIRECTIONS.includes(dir as Direction) ? (dir as IfCheck) : "ahead",
            children,
            elseChildren,
          };
          break;
        }
      }
      if (block) {
        used += 1;
        out.push(block);
      }
    }
    return out;
  };

  result.push(...walk(input, 1));
  return result;
}

export function blockSummary(block: Block): string {
  switch (block.type) {
    case "move":
      return `Move ${DIRECTION_LABEL[block.direction]}`;
    case "forward":
      return "Move Forward";
    case "turn":
      return `Turn ${block.turn === "left" ? "Left" : "Right"}`;
    case "repeat":
      return `Repeat ${block.count} times`;
    case "whileNotGoal":
      return "Repeat until at star";
    case "ifClear":
      return `If path clear (${block.direction === "ahead" ? "ahead" : DIRECTION_LABEL[block.direction]})`;
    case "ifWallAhead":
      return "If wall ahead";
    case "ifElse":
      return `If path clear (${block.check === "ahead" ? "ahead" : DIRECTION_LABEL[block.check]}), else`;
    case "untilWallAhead":
      return "Until wall ahead";
  }
}
