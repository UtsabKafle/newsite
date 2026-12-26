import { DIRECTION_LABEL, type Block } from "./blocks.ts";

export interface CodeLine {
  lineNumber: number;
  indent: number;
  text: string;
  blockId?: string;
}

export function generatePython(program: Block[]): CodeLine[] {
  const lines: CodeLine[] = [
    { lineNumber: 1, indent: 0, text: "from codequest import robot" },
    { lineNumber: 2, indent: 0, text: "" },
  ];

  if (program.length === 0) {
    lines.push({ lineNumber: 3, indent: 0, text: "# Add blocks to build your robot script!" });
    return lines;
  }

  const push = (indent: number, text: string, blockId?: string) => {
    lines.push({ lineNumber: lines.length + 1, indent, text, blockId });
  };

  const walk = (blocks: Block[], indent: number) => {
    if (blocks.length === 0) {
      push(indent, "pass");
      return;
    }
    for (const block of blocks) {
      switch (block.type) {
        case "move":
          push(indent, `robot.move("${block.direction}")`, block.id);
          break;
        case "forward":
          push(indent, "robot.move_forward()", block.id);
          break;
        case "turn":
          push(indent, `robot.turn_${block.turn}()`, block.id);
          break;
        case "repeat":
          push(indent, `for step in range(${block.count}):`, block.id);
          walk(block.children, indent + 1);
          break;
        case "whileNotGoal":
          push(indent, "while not robot.at_star():", block.id);
          walk(block.children, indent + 1);
          break;
        case "ifClear":
          push(indent, `if robot.path_clear("${block.direction}"):`, block.id);
          walk(block.children, indent + 1);
          break;
        case "ifWallAhead":
          push(indent, "if robot.wall_ahead():", block.id);
          walk(block.children, indent + 1);
          break;
        case "ifElse":
          push(indent, `if robot.path_clear("${block.check}"):`, block.id);
          walk(block.children, indent + 1);
          push(indent, "else:");
          if (block.elseChildren.length === 0) {
            push(indent + 1, "pass");
          } else {
            walk(block.elseChildren, indent + 1);
          }
          break;
        case "untilWallAhead":
          push(indent, "while not robot.wall_ahead():", block.id);
          walk(block.children, indent + 1);
          break;
      }
    }
  };

  walk(program, 0);
  return lines;
}

export function generateJavaScript(program: Block[]): CodeLine[] {
  const lines: CodeLine[] = [
    { lineNumber: 1, indent: 0, text: "// Code Quest Robot Controller (JS)" },
  ];

  if (program.length === 0) {
    lines.push({ lineNumber: 2, indent: 0, text: "// Tap or drag blocks to generate code" });
    return lines;
  }

  const push = (indent: number, text: string, blockId?: string) => {
    lines.push({ lineNumber: lines.length + 1, indent, text, blockId });
  };

  const walk = (blocks: Block[], indent: number) => {
    for (const block of blocks) {
      switch (block.type) {
        case "move":
          push(indent, `await robot.move("${DIRECTION_LABEL[block.direction].toLowerCase()}");`, block.id);
          break;
        case "forward":
          push(indent, "await robot.forward();", block.id);
          break;
        case "turn":
          push(indent, `await robot.turn("${block.turn}");`, block.id);
          break;
        case "repeat":
          push(indent, `for (let i = 0; i < ${block.count}; i++) {`, block.id);
          walk(block.children, indent + 1);
          push(indent, "}");
          break;
        case "whileNotGoal":
          push(indent, "while (!robot.atStar()) {", block.id);
          walk(block.children, indent + 1);
          push(indent, "}");
          break;
        case "ifClear":
          push(indent, `if (robot.isClear("${block.direction}")) {`, block.id);
          walk(block.children, indent + 1);
          push(indent, "}");
          break;
        case "ifWallAhead":
          push(indent, "if (robot.wallAhead()) {", block.id);
          walk(block.children, indent + 1);
          push(indent, "}");
          break;
        case "ifElse":
          push(indent, `if (robot.isClear("${block.check}")) {`, block.id);
          walk(block.children, indent + 1);
          push(indent, "} else {");
          walk(block.elseChildren, indent + 1);
          push(indent, "}");
          break;
        case "untilWallAhead":
          push(indent, "while (!robot.wallAhead()) {", block.id);
          walk(block.children, indent + 1);
          push(indent, "}");
          break;
      }
    }
  };

  walk(program, 0);
  return lines;
}

export function formatCodeText(lines: CodeLine[]): string {
  return lines.map((l) => `${"  ".repeat(l.indent)}${l.text}`).join("\n");
}
