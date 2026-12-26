"use client";

import { ACHIEVEMENTS, QUEST_LEVELS } from "@/lib/levels";
import type { AppState } from "@/lib/types";
import { Icon } from "./Icons";

export function Achievements({ state }: { state: AppState }) {
  const completedIds = new Set(state.progress.filter((p) => p.completed).map((p) => p.levelId));
  const totalStars = state.progress.reduce((s, p) => s + p.stars, 0);
  const maxStars = QUEST_LEVELS.length * 3;
  const threeStars = state.progress.filter((p) => p.stars === 3).length;
  const totalAttempts = state.progress.reduce((s, p) => s + p.attempts, 0);

  const ctx = {
    completed: completedIds.size,
    totalStars,
    threeStars,
    savedPrograms: state.programs.length,
    customLevels: state.customLevels.length,
    allQuestIds: QUEST_LEVELS.map((l) => l.id),
    completedIds,
    usedLoops: false,
    usedConditions: false,
  };
  const unlocked = ACHIEVEMENTS.filter((a) => a.check(ctx));
  const pct = maxStars ? Math.round((totalStars / maxStars) * 100) : 0;

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-[var(--cq-bg-canvas)]">
      <div className="cq-pane-header">
        <span className="flex items-center gap-1.5">
          <Icon name="trophy" size={14} /> Explorer Telemetry &amp; Badges
        </span>
        <span className="cq-mono text-[11px] text-amber-400">
          {unlocked.length}/{ACHIEVEMENTS.length} UNLOCKED
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-5 cq-scroll">
        <div className="mx-auto flex max-w-5xl flex-col gap-5">
          {/* Telemetry KPI Strip */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: "Explorer Profile", value: state.player.displayName, sub: "Active Session" },
              { label: "Quests Solved", value: `${completedIds.size}/${QUEST_LEVELS.length}`, sub: `${threeStars} Perfect ★★★` },
              { label: "Stars Earned", value: `${totalStars}/${maxStars}`, sub: `${pct}% Mastery` },
              { label: "Saved Scripts", value: String(state.programs.length), sub: `${state.customLevels.length} Custom Maps` },
              { label: "Total Runs", value: String(totalAttempts), sub: "Saved on this device" },
            ].map((stat) => (
              <div key={stat.label} className="cq-subsurface p-3.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--cq-ink-muted)]">
                  {stat.label}
                </div>
                <div className="cq-mono mt-1 truncate text-lg font-black text-[var(--cq-ink)]">{stat.value}</div>
                <div className="mt-0.5 text-[11px] text-[var(--cq-ink-secondary)]">{stat.sub}</div>
              </div>
            ))}
          </div>

          {/* Mastery Progress Bar */}
          <div className="cq-subsurface p-4">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Curriculum Mastery Progress</span>
              <span className="cq-mono text-emerald-400">{pct}%</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--cq-bg-canvas)]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Achievement Grid */}
          <div>
            <h2 className="m-0 mb-3 text-xs font-extrabold uppercase tracking-[0.12em] text-[var(--cq-ink-secondary)]">
              Achievement Registry
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ACHIEVEMENTS.map((a) => {
                const done = a.check(ctx);
                return (
                  <div
                    key={a.id}
                    className={`cq-subsurface flex items-center gap-3 p-3.5 transition ${
                      done ? "border-amber-500/50 bg-amber-500/10" : "opacity-65"
                    }`}
                  >
                    <span className={`text-2xl ${done ? "" : "grayscale"}`} aria-hidden="true">
                      {a.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="m-0 truncate text-sm font-extrabold text-[var(--cq-ink)]">{a.title}</p>
                        <span
                          className={`cq-mono shrink-0 rounded px-1.5 py-0.5 text-[10px] font-extrabold ${
                            done ? "bg-emerald-500/20 text-emerald-400" : "bg-black/20 text-[var(--cq-ink-muted)]"
                          }`}
                        >
                          {done ? "UNLOCKED" : "LOCKED"}
                        </span>
                      </div>
                      <p className="m-0 mt-0.5 text-xs text-[var(--cq-ink-secondary)]">{a.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
