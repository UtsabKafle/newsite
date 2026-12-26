"use client";

import { type ExecutionState, type Level, type Position } from "@/lib/engine";
import { Confetti } from "./Confetti";
import type { Direction } from "@/lib/blocks";

const FACING_ROTATION: Record<Direction, number> = { up: 0, right: 90, down: 180, left: 270 };

export function GameBoard({
  level,
  state,
  bump,
  showCoordinates,
  trailCells,
  confettiTrigger,
  reducedMotion,
  compact = false,
}: {
  level: Pick<Level, "grid" | "startFacing">;
  state: Pick<ExecutionState, "x" | "y" | "facing">;
  bump: boolean;
  showCoordinates: boolean;
  trailCells?: Set<string>;
  confettiTrigger: number;
  reducedMotion: boolean;
  compact?: boolean;
}) {
  return (
    <div className="relative mx-auto w-full max-w-[390px]">
      <div className="cq-stage-bezel">
        {showCoordinates && !compact && (
          <div className="mb-1 grid grid-cols-8 pl-4 pr-1 text-center text-[10px] font-bold text-[var(--cq-ink-muted)] cq-mono">
            {Array.from({ length: 8 }, (_, x) => (
              <span key={x}>{String.fromCharCode(65 + x)}</span>
            ))}
          </div>
        )}
        <div className="flex items-stretch gap-1">
          {showCoordinates && !compact && (
            <div className="grid grid-rows-8 py-1 text-right text-[10px] font-bold text-[var(--cq-ink-muted)] cq-mono">
              {Array.from({ length: 8 }, (_, y) => (
                <span key={y} className="flex items-center justify-end pr-0.5">
                  {y + 1}
                </span>
              ))}
            </div>
          )}
          <div
            className="cq-board flex-1"
            role="img"
            aria-label={`8 by 8 simulator stage. Robot at column ${String.fromCharCode(65 + state.x)}, row ${state.y + 1}, facing ${state.facing}.`}
          >
            {level.grid.map((row, y) =>
              row.map((cell, x) => {
                const isGoal = cell === 2;
                const isStart = cell === 3;
                const isWall = cell === 1;
                const hasTrail = trailCells?.has(`${x},${y}`) && !isWall && !(state.x === x && state.y === y);
                return (
                  <div
                    key={`${x}-${y}`}
                    className="cq-cell"
                    data-alt={(x + y) % 2 === 1 ? "true" : undefined}
                    data-wall={isWall ? "true" : undefined}
                    data-goal={isGoal ? "true" : undefined}
                    data-start={isStart ? "true" : undefined}
                    data-trail={hasTrail ? "true" : undefined}
                  >
                    {isWall && "🧱"}
                    {isGoal && (
                      <span className="cq-goal-star" aria-hidden="true">
                        ⭐
                      </span>
                    )}
                    {isStart && (
                      <span className="opacity-80" aria-hidden="true">
                        🏁
                      </span>
                    )}
                  </div>
                );
              }),
            )}
            <div className="cq-robot-layer" aria-hidden="true">
              <div
                className="cq-robot-token"
                style={{
                  transform: `translate(calc(${state.x} * (100% + 3px)), calc(${state.y} * (100% + 3px)))`,
                }}
              >
                <div className="cq-robot-inner" data-bump={bump ? "true" : undefined}>
                  <span>🤖</span>
                  <span
                    className="cq-facing-arrow"
                    style={{ transform: `rotate(${FACING_ROTATION[state.facing]}deg)` }}
                  >
                    ▲
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Confetti trigger={confettiTrigger} disabled={reducedMotion} />
    </div>
  );
}

export function boardPosition(state: Position): string {
  return `${String.fromCharCode(65 + state.x)}${state.y + 1}`;
}
