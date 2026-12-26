"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  BLOCK_META,
  createBlock,
  DIRECTION_LABEL,
  DIRECTIONS,
  ELSE_BRANCH,
  GROUP_LABEL,
  metaForBlock,
  TOOLBOX_ORDER,
  type Block,
  type BlockMeta,
  type Direction,
  type IfCheck,
  type ToolboxKey,
} from "@/lib/blocks";
import { Icon } from "./Icons";

export interface DropTarget {
  parentId: string | null;
  index: number;
}

export interface BlockListProps {
  blocks: Block[];
  parentId: string | null;
  disabled?: boolean;
  runningIds?: Set<string>;
  errorId?: string | null;
  tapTargetParentId?: string | null;
  dropTarget?: DropTarget | null;
  onChange?: (id: string, updater: (b: Block) => Block) => void;
  onDuplicate?: (id: string) => void;
  onRemove?: (id: string) => void;
  onReorder?: (id: string, delta: -1 | 1) => void;
  onGripPointerDown?: (e: PointerEvent<HTMLElement>, block: Block) => void;
  onZoneActivate?: (parentId: string | null) => void;
  emptyLabel?: string;
}

export function BlockHeader({
  block,
  indexLabel,
  disabled,
  isNestTarget,
  onChange,
  onDuplicate,
  onGripPointerDown,
  onGripKeyDown,
  onToggleNestTarget,
  onRemove,
}: {
  block: Block;
  indexLabel?: number;
  disabled?: boolean;
  isNestTarget?: boolean;
  onChange?: (id: string, updater: (b: Block) => Block) => void;
  onDuplicate?: (id: string) => void;
  onGripPointerDown?: (e: PointerEvent<HTMLElement>, block: Block) => void;
  onGripKeyDown?: (e: KeyboardEvent<HTMLButtonElement>, block: Block) => void;
  onToggleNestTarget?: () => void;
  onRemove?: (id: string) => void;
}) {
  const meta = metaForBlock(block);
  const hasChildren = "children" in block;

  return (
    <div className="flex min-h-[38px] flex-wrap items-center gap-1.5 px-2 py-1">
      <button
        type="button"
        aria-label={`Move or reorder ${meta.label} block`}
        title="Drag to move · Arrow keys to reorder · Delete to remove"
        disabled={disabled}
        onPointerDown={(e) => onGripPointerDown?.(e, block)}
        onKeyDown={(e) => onGripKeyDown?.(e, block)}
        className="grid h-7 w-6 shrink-0 cursor-grab touch-none place-items-center rounded text-white/80 hover:bg-white/20 active:cursor-grabbing"
      >
        <Icon name="grip" size={14} />
      </button>

      {indexLabel !== undefined && (
        <span className="cq-mono rounded bg-black/25 px-1.5 py-0.5 text-[10px] font-bold text-white/85">
          {String(indexLabel).padStart(2, "0")}
        </span>
      )}

      <span aria-hidden="true" className="text-base leading-none">
        {meta.emoji}
      </span>
      <span className="text-[13px] font-extrabold tracking-tight">
        {block.type === "move" ? `Move ${DIRECTION_LABEL[block.direction]}` : meta.label}
      </span>

      {block.type === "repeat" && (
        <span className="ml-0.5 inline-flex items-center gap-1 text-xs font-bold">
          <span className="opacity-90">×</span>
          <input
            type="number"
            min={1}
            max={20}
            aria-label="Repeat count"
            disabled={disabled}
            value={block.count}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => {
              const n = Math.max(1, Math.min(20, Math.round(Number(e.target.value) || 1)));
              onChange?.(block.id, (b) => (b.type === "repeat" ? { ...b, count: n } : b));
            }}
            className="cq-block-input cq-mono"
          />
        </span>
      )}

      {block.type === "ifClear" && (
        <select
          aria-label="Direction to check"
          disabled={disabled}
          value={block.direction}
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) => {
            const dir = e.target.value as IfCheck;
            onChange?.(block.id, (b) => (b.type === "ifClear" ? { ...b, direction: dir } : b));
          }}
          className="cq-block-select"
        >
          {DIRECTIONS.map((d: Direction) => (
            <option key={d} value={d}>
              {DIRECTION_LABEL[d]}
            </option>
          ))}
          <option value="ahead">Ahead (facing)</option>
        </select>
      )}

      {block.type === "ifElse" && (
        <select
          aria-label="Condition to check"
          disabled={disabled}
          value={block.check}
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) => {
            const check = e.target.value as IfCheck;
            onChange?.(block.id, (b) => (b.type === "ifElse" ? { ...b, check } : b));
          }}
          className="cq-block-select"
        >
          <option value="ahead">Ahead (facing)</option>
          {DIRECTIONS.map((d: Direction) => (
            <option key={d} value={d}>
              {DIRECTION_LABEL[d]}
            </option>
          ))}
        </select>
      )}

      {block.type === "whileNotGoal" && <span aria-hidden="true" className="text-sm">⭐</span>}
      {block.type === "ifWallAhead" && <span aria-hidden="true" className="text-sm">🧱</span>}
      {block.type === "untilWallAhead" && <span aria-hidden="true" className="text-sm">🚧</span>}
      {block.type === "turn" && <span aria-hidden="true" className="text-xs opacity-90">{block.turn === "left" ? "↺ 90°" : "↻ 90°"}</span>}

      <div className="ml-auto flex items-center gap-0.5">
        {hasChildren && onToggleNestTarget && (
          <button
            type="button"
            disabled={disabled}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onToggleNestTarget();
            }}
            title={isNestTarget ? "Stop inserting inside this block" : "Insert tapped blocks inside this block"}
            className={`mr-1 rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide transition ${
              isNestTarget
                ? "bg-yellow-300 text-slate-950 shadow-sm"
                : "bg-black/25 text-white/90 hover:bg-black/40"
            }`}
          >
            {isNestTarget ? "● Target" : "+ Inside"}
          </button>
        )}

        {onDuplicate && (
          <button
            type="button"
            aria-label={`Duplicate ${meta.label} block`}
            title="Duplicate block"
            disabled={disabled}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onDuplicate(block.id);
            }}
            className="grid h-7 w-7 shrink-0 place-items-center rounded text-white/80 hover:bg-black/25 hover:text-white"
          >
            <Icon name="copy" size={13} />
          </button>
        )}

        {onRemove && (
          <button
            type="button"
            aria-label={`Remove ${meta.label} block`}
            title="Remove block"
            disabled={disabled}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onRemove(block.id);
            }}
            className="grid h-7 w-7 shrink-0 place-items-center rounded text-white/85 hover:bg-black/25 hover:text-white"
          >
            <Icon name="close" size={14} />
          </button>
        )}
      </div>
    </div>
  );
}

export function BlockChip({ block }: { block: Block }) {
  const meta = metaForBlock(block);
  return (
    <div
      className="cq-block flex items-center gap-2 px-3 py-1.5 text-xs"
      style={{ backgroundColor: meta.color, borderBottomColor: meta.shade, color: meta.text }}
    >
      <span aria-hidden="true">{meta.emoji}</span>
      <span>{block.type === "move" ? `Move ${DIRECTION_LABEL[block.direction]}` : meta.label}</span>
      {block.type === "repeat" && <span className="rounded bg-white/25 px-1.5 text-[11px]">×{block.count}</span>}
      {block.type === "ifClear" && <span className="rounded bg-white/25 px-1.5 text-[11px]">{block.direction}</span>}
      {block.type === "ifElse" && <span className="rounded bg-white/25 px-1.5 text-[11px]">{block.check === "ahead" ? "ahead" : block.check}</span>}
    </div>
  );
}

export function BlockList({
  blocks,
  parentId,
  disabled,
  runningIds,
  errorId,
  tapTargetParentId,
  dropTarget,
  onChange,
  onDuplicate,
  onRemove,
  onReorder,
  onGripPointerDown,
  onZoneActivate,
  emptyLabel,
}: BlockListProps) {
  return (
    <div
      data-drop-parent={parentId ?? ""}
      className={parentId === null ? "flex min-h-full flex-col gap-1.5 pb-12" : "cq-drop-zone flex flex-col gap-1.5"}
      data-target={tapTargetParentId === parentId && parentId !== null ? "true" : undefined}
      onClick={(e) => {
        if (e.target === e.currentTarget) onZoneActivate?.(parentId);
      }}
    >
      {blocks.length === 0 && (
        <div
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onZoneActivate?.(parentId);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onZoneActivate?.(parentId);
            }
          }}
          className={
            parentId === null
              ? "flex min-h-[200px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--cq-border-strong)] bg-[var(--cq-bg-panel)]/55 px-4 py-8 text-center text-xs font-semibold text-[var(--cq-ink-secondary)] hover:border-[var(--cq-accent)]"
              : "cursor-pointer py-1.5 text-center text-[11px] font-bold text-white/85 hover:text-yellow-200"
          }
        >
          <span aria-hidden="true" className={parentId === null ? "text-2xl" : "text-sm"}>
            {parentId === null ? "🧩" : "➕"}
          </span>
          <span>
            {emptyLabel ??
              (parentId === null
                ? "Empty script — click or drag blocks from the Palette to begin"
                : "Click here or '+ Inside', then tap blocks to nest")}
          </span>
        </div>
      )}

      {blocks.map((block, index) => {
        const meta = metaForBlock(block);
        const hasChildren = "children" in block;
        const showLine = dropTarget && dropTarget.parentId === parentId && dropTarget.index === index;
        const showEndLine =
          dropTarget && index === blocks.length - 1 && dropTarget.parentId === parentId && dropTarget.index >= blocks.length;

        return (
          <div key={block.id} className="flex flex-col">
            {showLine && <div className="cq-insert-line" aria-hidden="true" />}
            <div
              data-block-id={block.id}
              className="cq-block overflow-visible"
              data-running={runningIds?.has(block.id) ? "true" : undefined}
              data-error={errorId === block.id ? "true" : undefined}
              style={{ backgroundColor: meta.color, borderBottomColor: meta.shade, color: meta.text }}
            >
              <BlockHeader
                block={block}
                indexLabel={parentId === null ? index + 1 : undefined}
                disabled={disabled}
                isNestTarget={tapTargetParentId === block.id}
                onChange={onChange}
                onDuplicate={onDuplicate}
                onGripPointerDown={onGripPointerDown}
                onGripKeyDown={(e, b) => {
                  if (e.key === "ArrowUp") {
                    e.preventDefault();
                    onReorder?.(b.id, -1);
                  } else if (e.key === "ArrowDown") {
                    e.preventDefault();
                    onReorder?.(b.id, 1);
                  } else if (e.key === "Delete" || e.key === "Backspace") {
                    e.preventDefault();
                    onRemove?.(b.id);
                  } else if (e.key === "Enter" && "children" in b) {
                    e.preventDefault();
                    onZoneActivate?.(tapTargetParentId === b.id ? null : b.id);
                  }
                }}
                onToggleNestTarget={
                  hasChildren
                    ? () => onZoneActivate?.(tapTargetParentId === block.id ? null : block.id)
                    : undefined
                }
                onRemove={onRemove}
              />
              {hasChildren && (
                <BlockList
                  blocks={block.children}
                  parentId={block.id}
                  disabled={disabled}
                  runningIds={runningIds}
                  errorId={errorId}
                  tapTargetParentId={tapTargetParentId}
                  dropTarget={dropTarget}
                  onChange={onChange}
                  onDuplicate={onDuplicate}
                  onRemove={onRemove}
                  onReorder={onReorder}
                  onGripPointerDown={onGripPointerDown}
                  onZoneActivate={onZoneActivate}
                  emptyLabel={
                    block.type === "ifElse"
                      ? "Then: blocks to run when the path is clear"
                      : "Click here, then tap blocks to nest inside"
                  }
                />
              )}
              {block.type === "ifElse" && (
                <div className="border-t border-black/15 bg-black/15 px-2 pb-1 pt-1.5">
                  <p className="m-0 mb-1 px-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/85">
                    Else
                  </p>
                  <BlockList
                    blocks={block.elseChildren}
                    parentId={block.id + ELSE_BRANCH}
                    disabled={disabled}
                    runningIds={runningIds}
                    errorId={errorId}
                    tapTargetParentId={tapTargetParentId}
                    dropTarget={dropTarget}
                    onChange={onChange}
                    onDuplicate={onDuplicate}
                    onRemove={onRemove}
                    onReorder={onReorder}
                    onGripPointerDown={onGripPointerDown}
                    onZoneActivate={onZoneActivate}
                    emptyLabel="Else: blocks to run when the path is blocked"
                  />
                </div>
              )}
            </div>
            {showEndLine && <div className="cq-insert-line" aria-hidden="true" />}
          </div>
        );
      })}
    </div>
  );
}

export function ToolboxPanel({
  disabled,
  onAdd,
  onGripPointerDown,
}: {
  disabled?: boolean;
  onAdd: (key: ToolboxKey) => void;
  onGripPointerDown: (e: PointerEvent<HTMLElement>, key: ToolboxKey) => void;
}) {
  const [filterGroup, setFilterGroup] = useState<"all" | BlockMeta["group"]>("all");
  const [query, setQuery] = useState("");
  const groups: Array<BlockMeta["group"]> = ["movement", "loops", "logic"];
  const cleanQuery = query.trim().toLowerCase();

  return (
    <div className="flex h-full flex-col min-h-0">
      {/* Category tabs + Filter */}
      <div className="flex flex-col gap-1.5 border-b border-[var(--cq-border)] p-2">
        <div className="grid grid-cols-4 gap-1 rounded-lg bg-[var(--cq-bg-canvas)] p-0.5">
          {(
            [
              { id: "all", label: "All" },
              { id: "movement", label: "Move" },
              { id: "loops", label: "Loops" },
              { id: "logic", label: "Logic" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterGroup(tab.id)}
              className={`rounded-md py-1 text-[11px] font-bold transition ${
                filterGroup === tab.id
                  ? "bg-[var(--cq-bg-elevated)] text-[var(--cq-ink)] shadow-sm"
                  : "text-[var(--cq-ink-muted)] hover:text-[var(--cq-ink)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative flex items-center">
          <Icon name="search" size={13} className="pointer-events-none absolute left-2.5 text-[var(--cq-ink-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter blocks..."
            aria-label="Filter blocks"
            className="h-7 w-full rounded-md border border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] pl-7 pr-2 text-xs font-medium text-[var(--cq-ink)] placeholder:text-[var(--cq-ink-muted)]"
          />
        </div>
      </div>

      {/* Scrollable Block List */}
      <div className="flex-1 overflow-y-auto p-2.5 cq-scroll">
        <div className="flex flex-col gap-3">
          {groups
            .filter((g) => filterGroup === "all" || filterGroup === g)
            .map((group) => {
              const items = TOOLBOX_ORDER.filter((key) => {
                const meta = BLOCK_META[key];
                if (meta.group !== group) return false;
                if (!cleanQuery) return true;
                return (
                  meta.label.toLowerCase().includes(cleanQuery) ||
                  meta.description.toLowerCase().includes(cleanQuery)
                );
              });
              if (items.length === 0) return null;
              return (
                <div key={group}>
                  <p className="m-0 mb-1.5 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-[0.12em] text-[var(--cq-ink-muted)]">
                    <span>{GROUP_LABEL[group]}</span>
                    <span className="cq-mono opacity-70">{items.length}</span>
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {items.map((key) => {
                      const meta = BLOCK_META[key];
                      return (
                        <div
                          key={key}
                          className="cq-block flex items-center"
                          style={{ backgroundColor: meta.color, borderBottomColor: meta.shade, color: meta.text }}
                        >
                          <button
                            type="button"
                            disabled={disabled}
                            aria-label={`Add ${meta.label} block`}
                            title={meta.description}
                            onClick={() => onAdd(key)}
                            className="flex min-h-[36px] flex-1 items-center gap-2 px-2.5 py-1 text-left text-[12.5px] font-extrabold"
                          >
                            <span aria-hidden="true" className="text-sm leading-none">
                              {meta.emoji}
                            </span>
                            <span className="truncate">{meta.label}</span>
                            {meta.type === "repeat" && (
                              <span className="ml-auto rounded bg-black/25 px-1.5 py-0.5 text-[10px] cq-mono">×3</span>
                            )}
                            {meta.type === "ifClear" && (
                              <span className="ml-auto rounded bg-black/25 px-1.5 py-0.5 text-[10px]">Up</span>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={disabled}
                            aria-label={`Drag ${meta.label} block`}
                            title="Drag into script canvas"
                            onPointerDown={(e) => onGripPointerDown(e, key)}
                            className="grid h-9 w-7 shrink-0 cursor-grab touch-none place-items-center rounded-r-[6px] border-l border-black/15 text-white/80 hover:bg-white/15 active:cursor-grabbing"
                          >
                            <Icon name="grip" size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}

export function createToolboxBlock(key: ToolboxKey): Block {
  return createBlock(key);
}
