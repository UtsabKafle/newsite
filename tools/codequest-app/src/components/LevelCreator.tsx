"use client";

import { useMemo, useRef, useState } from "react";
import { DIRECTION_LABEL, DIRECTIONS, type Direction } from "@/lib/blocks";
import { GRID_SIZE, shortestPath } from "@/lib/engine";
import { isValidGrid } from "@/lib/levels";
import { encodeShare } from "@/lib/share";
import type { CustomLevelData } from "@/lib/types";
import { Icon } from "./Icons";

type PaintTool = 1 | 3 | 2 | 0;

const TOOLS: Array<{ value: PaintTool; emoji: string; label: string; shortcut: string }> = [
  { value: 1, emoji: "🧱", label: "Brick Wall", shortcut: "1" },
  { value: 3, emoji: "🏁", label: "Robot Start", shortcut: "2" },
  { value: 2, emoji: "⭐", label: "Star Goal", shortcut: "3" },
  { value: 0, emoji: "🧽", label: "Eraser", shortcut: "4" },
];

const blankGrid = (): number[][] =>
  Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));

export function LevelCreator({
  customLevels,
  onSave,
  onDelete,
  onPlaytest,
  onOpenSavedCustom,
  onNotify,
}: {
  customLevels: CustomLevelData[];
  onSave: (payload: { name: string; description: string; grid: number[][]; startFacing: Direction }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onPlaytest: (payload: { name: string; grid: number[][]; startFacing: Direction }) => void;
  onOpenSavedCustom?: (custom: CustomLevelData) => void;
  onNotify: (message: string) => void;
}) {
  const [grid, setGrid] = useState<number[][]>(() => {
    const g = blankGrid();
    g[6][0] = 3;
    g[1][7] = 2;
    return g;
  });
  const [tool, setTool] = useState<PaintTool>(1);
  const [name, setName] = useState("My Custom Quest");
  const [description, setDescription] = useState("");
  const [startFacing, setStartFacing] = useState<Direction>("right");
  const [busy, setBusy] = useState(false);
  const painting = useRef(false);

  const valid = useMemo(() => isValidGrid(grid), [grid]);
  const path = useMemo(() => (valid ? shortestPath(grid) : null), [grid, valid]);

  const paint = (x: number, y: number) => {
    setGrid((prev) => {
      const next = prev.map((row) => [...row]);
      if (tool === 3 || tool === 2) {
        for (let r = 0; r < GRID_SIZE; r++)
          for (let c = 0; c < GRID_SIZE; c++) if (next[r][c] === tool) next[r][c] = 0;
      }
      next[y][x] = tool;
      return next;
    });
  };

  const applyPreset = (kind: "blank" | "border" | "pillars") => {
    const g = blankGrid();
    if (kind === "border") {
      for (let i = 0; i < GRID_SIZE; i++) {
        g[0][i] = 1;
        g[GRID_SIZE - 1][i] = 1;
        g[i][0] = 1;
        g[i][GRID_SIZE - 1] = 1;
      }
      g[6][1] = 3;
      g[1][6] = 2;
    } else if (kind === "pillars") {
      for (let y = 1; y < GRID_SIZE - 1; y += 2) {
        for (let x = 1; x < GRID_SIZE - 1; x += 2) g[y][x] = 1;
      }
      g[7][0] = 3;
      g[0][7] = 2;
    } else {
      g[6][0] = 3;
      g[1][7] = 2;
    }
    setGrid(g);
  };

  const save = async () => {
    if (!valid || !name.trim()) return;
    setBusy(true);
    try {
      await onSave({ name: name.trim(), description: description.trim(), grid, startFacing });
      onNotify("Custom quest saved to database!");
    } finally {
      setBusy(false);
    }
  };

  const share = async (payload: { name: string; description?: string; grid: number[][]; startFacing: string }) => {
    const url = `${window.location.origin}${window.location.pathname}?share=${encodeShare({
      name: payload.name,
      description: payload.description ?? "",
      grid: payload.grid,
      startFacing: payload.startFacing as Direction,
    })}`;
    try {
      await navigator.clipboard.writeText(url);
      onNotify("Share URL copied to clipboard!");
    } catch {
      window.prompt("Copy this share URL:", url);
    }
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col lg:flex-row">
      {/* Left Brush & Saved Levels Dock */}
      <aside className="cq-pane w-full shrink-0 border-b border-[var(--cq-border)] lg:w-64 lg:border-b-0">
        <div className="cq-pane-header">
          <span className="flex items-center gap-1.5">
            <Icon name="hammer" size={14} /> Tile Brushes
          </span>
        </div>

        <div className="flex flex-col gap-3 p-3 border-b border-[var(--cq-border)]">
          <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">
            {TOOLS.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTool(t.value)}
                aria-pressed={tool === t.value}
                className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-bold transition ${
                  tool === t.value
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "bg-[var(--cq-bg-canvas)] text-[var(--cq-ink-secondary)] hover:bg-[var(--cq-bg-elevated)] hover:text-[var(--cq-ink)]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span aria-hidden="true">{t.emoji}</span> {t.label}
                </span>
                <span className="cq-mono rounded bg-black/20 px-1.5 py-0.5 text-[10px] opacity-75">{t.shortcut}</span>
              </button>
            ))}
          </div>

          <div>
            <div className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--cq-ink-muted)]">
              Templates
            </div>
            <div className="grid grid-cols-3 gap-1">
              <button type="button" onClick={() => applyPreset("blank")} className="cq-toolbtn !h-7 border border-[var(--cq-border)] !text-[11px]">
                Clear
              </button>
              <button type="button" onClick={() => applyPreset("border")} className="cq-toolbtn !h-7 border border-[var(--cq-border)] !text-[11px]">
                Arena
              </button>
              <button type="button" onClick={() => applyPreset("pillars")} className="cq-toolbtn !h-7 border border-[var(--cq-border)] !text-[11px]">
                Pillars
              </button>
            </div>
          </div>
        </div>

        <div className="cq-pane-header !border-t-0">
          <span>Saved Custom Maps</span>
          <span className="cq-mono">{customLevels.length}</span>
        </div>
        <div className="max-h-[26dvh] flex-1 overflow-y-auto p-2 cq-scroll lg:max-h-none">
          {customLevels.length === 0 ? (
            <p className="p-3 text-center text-xs text-[var(--cq-ink-muted)]">
              Saved custom quests appear here.
            </p>
          ) : (
            <div className="flex flex-col gap-1">
              {customLevels.map((c) => {
                const p = shortestPath(c.grid);
                return (
                  <div
                    key={c.id}
                    className="flex flex-col gap-1.5 rounded-lg border border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] p-2"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setGrid(c.grid.map((r) => [...r]));
                          setName(c.name);
                          setDescription(c.description);
                          setStartFacing((c.startFacing as Direction) || "right");
                          onNotify(`Loaded "${c.name}" into designer`);
                        }}
                        className="truncate text-left text-xs font-extrabold text-[var(--cq-ink)] hover:text-emerald-400"
                      >
                        🛠️ {c.name}
                      </button>
                      <span className="cq-mono text-[10px] text-[var(--cq-ink-muted)]">
                        {p === null ? "free" : `${p}m`}
                      </span>
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenSavedCustom) onOpenSavedCustom(c);
                          else {
                            onPlaytest({
                              name: c.name,
                              grid: c.grid,
                              startFacing: (DIRECTIONS.includes(c.startFacing as Direction)
                                ? c.startFacing
                                : "right") as Direction,
                            });
                          }
                        }}
                        className="cq-toolbtn flex-1 !h-6 border border-[var(--cq-border)] !text-[11px] !text-emerald-400"
                      >
                        <Icon name="play" size={11} /> Play
                      </button>
                      <button
                        type="button"
                        aria-label={`Share ${c.name}`}
                        onClick={() => void share(c)}
                        className="cq-toolbtn !h-6 border border-[var(--cq-border)] !px-2"
                      >
                        <Icon name="share" size={11} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${c.name}`}
                        onClick={() => void onDelete(c.id)}
                        className="cq-toolbtn !h-6 border border-[var(--cq-border)] !px-2 !text-rose-400"
                      >
                        <Icon name="trash" size={11} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Center Tilemap Canvas */}
      <div className="flex flex-1 flex-col min-h-0 cq-canvas-well">
        <div className="cq-pane-header">
          <span>Tilemap Viewport (8×8)</span>
          <span
            className={`cq-mono rounded px-2 py-0.5 text-[11px] font-extrabold ${
              valid && path !== null
                ? "bg-emerald-500/20 text-emerald-400"
                : "bg-amber-500/20 text-amber-300"
            }`}
          >
            {!valid ? "NEEDS START & GOAL" : path === null ? "NO VALID PATH" : `BFS SOLVABLE · ${path} MOVES`}
          </span>
        </div>

        <div className="grid flex-1 place-items-center overflow-auto p-4 cq-scroll">
          <div className="w-full max-w-[400px] cq-stage-bezel">
            <div
              className="cq-board select-none"
              onPointerLeave={() => {
                painting.current = false;
              }}
              onPointerUp={() => {
                painting.current = false;
              }}
            >
              {grid.map((row, y) =>
                row.map((cell, x) => (
                  <button
                    key={`${x}-${y}`}
                    type="button"
                    aria-label={`Column ${String.fromCharCode(65 + x)} row ${y + 1}: ${
                      cell === 1 ? "wall" : cell === 2 ? "goal" : cell === 3 ? "start" : "empty"
                    }`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      painting.current = true;
                      paint(x, y);
                    }}
                    onPointerEnter={() => {
                      if (painting.current && (tool === 1 || tool === 0)) paint(x, y);
                    }}
                    className="cq-cell cursor-crosshair p-0 hover:ring-2 hover:ring-amber-400"
                    data-alt={(x + y) % 2 === 1 ? "true" : undefined}
                    data-wall={cell === 1 ? "true" : undefined}
                    data-goal={cell === 2 ? "true" : undefined}
                    data-start={cell === 3 ? "true" : undefined}
                  >
                    {cell === 1 && "🧱"}
                    {cell === 2 && "⭐"}
                    {cell === 3 && "🏁"}
                  </button>
                )),
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right Level Inspector */}
      <aside className="cq-pane w-full shrink-0 border-t border-l border-[var(--cq-border)] !border-r-0 lg:w-72 lg:border-t-0">
        <div className="cq-pane-header">
          <span>Map Properties</span>
        </div>
        <div className="flex flex-col gap-3 p-3.5">
          <label className="flex flex-col gap-1 text-xs font-bold text-[var(--cq-ink-secondary)]">
            Quest Title
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={48}
              className="cq-input"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold text-[var(--cq-ink-secondary)]">
            Mission Briefing
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={160}
              placeholder="Optional objective hint..."
              className="cq-input"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold text-[var(--cq-ink-secondary)]">
            Initial Robot Heading
            <select
              value={startFacing}
              onChange={(e) => setStartFacing(e.target.value as Direction)}
              className="cq-input"
            >
              {DIRECTIONS.map((d) => (
                <option key={d} value={d}>
                  {DIRECTION_LABEL[d]}
                </option>
              ))}
            </select>
          </label>

          <div className="cq-subsurface p-3 text-xs">
            <div className="font-extrabold text-[var(--cq-ink)]">Pathfinder Check</div>
            <p className="m-0 mt-1 text-[var(--cq-ink-secondary)]">
              {!valid
                ? "Place exactly one 🏁 Start tile and up to one ⭐ Goal tile."
                : path === null
                  ? "Goal is blocked by brick walls. Carve a clear corridor!"
                  : `Verified solvable in ${path} optimal moves.`}
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              disabled={!valid || path === null}
              onClick={() =>
                onPlaytest({
                  name: name.trim() || "Custom Quest",
                  grid,
                  startFacing,
                })
              }
              className="cq-btn w-full bg-amber-500 text-slate-950"
            >
              <Icon name="play" size={15} /> Playtest in Studio
            </button>
            <button
              type="button"
              disabled={!valid || path === null || busy}
              onClick={() => void save()}
              className="cq-btn w-full bg-emerald-600 text-white"
            >
              <Icon name="save" size={15} /> Save to Database
            </button>
            <button
              type="button"
              disabled={!valid}
              onClick={() => void share({ name: name.trim() || "Custom Quest", description, grid, startFacing })}
              className="cq-btn w-full border border-[var(--cq-border-strong)] bg-[var(--cq-bg-elevated)] text-[var(--cq-ink)]"
            >
              <Icon name="share" size={15} /> Copy Share URL
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
