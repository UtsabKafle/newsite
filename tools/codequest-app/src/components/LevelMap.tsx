"use client";

import { useMemo, useState } from "react";
import type { Direction } from "@/lib/blocks";
import { computeStars, createInitialState, shortestPath } from "@/lib/engine";
import { gridFromCustom, LEVELS, QUEST_LEVELS } from "@/lib/levels";
import type { CustomLevelData, ProgressData } from "@/lib/types";
import { GameBoard } from "./GameBoard";
import { Icon } from "./Icons";

export function LevelMap({
  progress,
  customLevels = [],
  currentLevelId,
  onSelect,
  onSelectCustom,
}: {
  progress: ProgressData[];
  customLevels?: CustomLevelData[];
  currentLevelId: string;
  onSelect: (id: string) => void;
  onSelectCustom?: (custom: CustomLevelData) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(currentLevelId || "straight-line");
  const progressMap = useMemo(() => new Map(progress.map((p) => [p.levelId, p])), [progress]);
  const chapters = useMemo(() => Array.from(new Set(LEVELS.map((l) => l.chapter))), []);

  const inspectedCustom = selectedId.startsWith("custom:")
    ? customLevels.find((c) => `custom:${c.id}` === selectedId)
    : undefined;

  const inspected = useMemo(() => {
    if (inspectedCustom) {
      return {
        ...gridFromCustom({
          grid: inspectedCustom.grid,
          startFacing: (inspectedCustom.startFacing as Direction) || "right",
        }),
        id: `custom:${inspectedCustom.id}`,
        name: inspectedCustom.name,
        objective: inspectedCustom.description || "User-authored custom puzzle.",
      };
    }
    return LEVELS.find((l) => l.id === selectedId) ?? LEVELS[1];
  }, [inspectedCustom, selectedId]);

  const inspectedProgress = progressMap.get(inspected.id);
  const shortest = shortestPath(inspected.grid);
  const totalStars = progress.reduce((sum, p) => sum + p.stars, 0);

  return (
    <div className="flex h-full min-h-0 w-full flex-col md:flex-row">
      {/* Left Explorer Tree */}
      <aside className="cq-pane w-full shrink-0 border-b border-[var(--cq-border)] md:w-80 md:border-b-0">
        <div className="cq-pane-header">
          <span className="flex items-center gap-1.5">
            <Icon name="map" size={14} /> Quest Explorer
          </span>
          <span className="cq-mono rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-extrabold text-amber-400">
            ★ {totalStars}/{QUEST_LEVELS.length * 3}
          </span>
        </div>

        <div className="max-h-[38dvh] flex-1 overflow-y-auto p-2 cq-scroll md:max-h-none">
          {chapters.map((chapter) => (
            <div key={chapter} className="mb-3">
              <div className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[var(--cq-ink-muted)]">
                {chapter}
              </div>
              <div className="flex flex-col gap-0.5">
                {LEVELS.filter((l) => l.chapter === chapter).map((lvl) => {
                  const p = progressMap.get(lvl.id);
                  const active = inspected.id === lvl.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setSelectedId(lvl.id)}
                      onDoubleClick={() => onSelect(lvl.id)}
                      className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-bold transition ${
                        active
                          ? "bg-[var(--cq-bg-elevated)] text-[var(--cq-ink)] ring-1 ring-[var(--cq-accent)]"
                          : "text-[var(--cq-ink-secondary)] hover:bg-[var(--cq-bg-panel-alt)] hover:text-[var(--cq-ink)]"
                      }`}
                    >
                      <span className="text-base leading-none">{lvl.emoji}</span>
                      <span className="flex-1 truncate">{lvl.name}</span>
                      {lvl.isSandbox ? (
                        <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-400">SANDBOX</span>
                      ) : (
                        <span className="cq-mono text-[11px] tracking-tight">
                          {[1, 2, 3].map((n) => (
                            <span key={n} className={n <= (p?.stars ?? 0) ? "text-amber-400" : "opacity-25"}>
                              ★
                            </span>
                          ))}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {customLevels.length > 0 && (
            <div className="mb-2">
              <div className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[var(--cq-ink-muted)]">
                User Custom Quests ({customLevels.length})
              </div>
              <div className="flex flex-col gap-0.5">
                {customLevels.map((c) => {
                  const cid = `custom:${c.id}`;
                  const p = progressMap.get(cid);
                  const active = inspected.id === cid;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedId(cid)}
                      onDoubleClick={() => onSelectCustom?.(c)}
                      className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-bold transition ${
                        active
                          ? "bg-[var(--cq-bg-elevated)] text-[var(--cq-ink)] ring-1 ring-[var(--cq-accent)]"
                          : "text-[var(--cq-ink-secondary)] hover:bg-[var(--cq-bg-panel-alt)] hover:text-[var(--cq-ink)]"
                      }`}
                    >
                      <span>🛠️</span>
                      <span className="flex-1 truncate">{c.name}</span>
                      {p?.completed && <span className="text-emerald-400">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Right Detail Inspector */}
      <div className="flex flex-1 flex-col min-h-0 bg-[var(--cq-bg-canvas)]">
        <div className="cq-pane-header">
          <span>Mission Briefing &amp; Telemetry</span>
          <span className="cq-mono text-[11px] text-[var(--cq-ink-muted)]">ID: {inspected.id}</span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 cq-scroll">
          <div className="mx-auto grid max-w-4xl items-start gap-6 lg:grid-cols-[300px_1fr]">
            <div>
              <GameBoard
                level={inspected}
                state={createInitialState(inspected)}
                bump={false}
                showCoordinates={false}
                confettiTrigger={0}
                reducedMotion={true}
                compact
              />
              <button
                type="button"
                onClick={() => {
                  if (inspectedCustom && onSelectCustom) onSelectCustom(inspectedCustom);
                  else onSelect(inspected.id);
                }}
                className="cq-btn mt-3 w-full bg-emerald-600 py-2.5 text-sm text-white shadow-sm hover:bg-emerald-500"
              >
                <Icon name="play" size={16} /> Load Quest in Studio
              </button>
            </div>

            <div className="flex flex-col gap-4">
              <div className="cq-subsurface p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                      {inspected.chapter}
                    </span>
                    <h2 className="m-0 mt-0.5 text-xl font-black">
                      {inspected.emoji} {inspected.name}
                    </h2>
                  </div>
                  {currentLevelId === inspected.id && (
                    <span className="rounded-md bg-emerald-500/20 px-2.5 py-1 text-[11px] font-extrabold text-emerald-400">
                      ● ACTIVE IN STUDIO
                    </span>
                  )}
                </div>
                <p className="m-0 mt-2.5 text-sm leading-relaxed text-[var(--cq-ink-secondary)]">
                  {inspected.objective}
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                  <span className="rounded-md bg-[var(--cq-bg-canvas)] px-2.5 py-1 text-[var(--cq-ink-secondary)]">
                    🧠 {inspected.concept}
                  </span>
                  {inspected.lessonLink && (
                    <a
                      href={inspected.lessonLink.href}
                      target="_top"
                      className="rounded-md bg-indigo-500/15 px-2.5 py-1 text-indigo-300 no-underline hover:bg-indigo-500/25"
                    >
                      📚 {inspected.lessonLink.label} →
                    </a>
                  )}
                </div>
              </div>

              {!inspected.isSandbox && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="cq-subsurface p-3">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--cq-ink-muted)]">
                      Optimal Route
                    </div>
                    <div className="cq-mono mt-1 text-lg font-black text-[var(--cq-ink)]">
                      {shortest ?? inspected.parMoves} moves
                    </div>
                    <div className="text-[11px] text-[var(--cq-ink-muted)]">BFS verified shortest path</div>
                  </div>
                  <div className="cq-subsurface p-3">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--cq-ink-muted)]">
                      3-Star Budget
                    </div>
                    <div className="cq-mono mt-1 text-lg font-black text-amber-400">
                      ≤{inspected.parBlocks || "—"} blocks
                    </div>
                    <div className="text-[11px] text-[var(--cq-ink-muted)]">Use loops for efficiency</div>
                  </div>
                  <div className="cq-subsurface p-3">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--cq-ink-muted)]">
                      Personal Record
                    </div>
                    <div className="cq-mono mt-1 text-lg font-black text-emerald-400">
                      {inspectedProgress?.bestMoves != null ? `${inspectedProgress.bestMoves} moves` : "Unplayed"}
                    </div>
                    <div className="text-[11px] text-[var(--cq-ink-muted)]">
                      Attempts: {inspectedProgress?.attempts ?? 0}
                    </div>
                  </div>
                </div>
              )}

              <div className="cq-subsurface p-4">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--cq-ink-muted)]">
                  Academy Learning Progression
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs font-bold">
                  {[
                    "1. Code Quest Studio",
                    "2. Module 8 (Scratch)",
                    "3. Visual Programming",
                    "4. Python Simulator",
                  ].map((stage, idx) => (
                    <div key={stage} className="flex items-center gap-1.5">
                      {idx > 0 && <Icon name="chevronRight" size={14} className="text-[var(--cq-ink-muted)]" />}
                      <span
                        className={`rounded-md px-2.5 py-1 ${
                          idx === 0
                            ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                            : "bg-[var(--cq-bg-canvas)] text-[var(--cq-ink-secondary)]"
                        }`}
                      >
                        {stage}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function starPreview(levelBest: number, moves: number, blocks: number, parMoves: number, parBlocks: number) {
  void levelBest;
  return computeStars({ parMoves, parBlocks }, moves, blocks);
}
