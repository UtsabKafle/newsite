"use client";

import { useMemo, useRef, useState } from "react";
import { countBlocks, sanitizeProgram, type Block } from "@/lib/blocks";
import { formatCodeText, generatePython } from "@/lib/codegen";
import { getLevel } from "@/lib/levels";
import type { ProgramData } from "@/lib/types";
import { Icon } from "./Icons";

export function ProgramLibrary({
  programs,
  currentLevelId,
  currentProgram,
  onSave,
  onLoad,
  onImportJson,
  onDelete,
  onNotify,
}: {
  programs: ProgramData[];
  currentLevelId: string;
  currentProgram: Block[];
  onSave: (name: string) => Promise<void>;
  onLoad: (p: ProgramData) => void;
  onImportJson?: (blocks: Block[], name?: string) => void;
  onDelete: (id: string) => Promise<void>;
  onNotify?: (msg: string) => void;
}) {
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(programs[0]?.id ?? null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return programs;
    return programs.filter((p) => p.name.toLowerCase().includes(q) || p.levelId.toLowerCase().includes(q));
  }, [programs, query]);

  const active = useMemo(
    () => filtered.find((p) => p.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId],
  );

  const submit = async () => {
    const clean = name.trim() || `${getLevel(currentLevelId)?.name ?? "Custom"} Script`;
    setBusy(true);
    try {
      await onSave(clean);
      setName("");
    } finally {
      setBusy(false);
    }
  };

  const exportJson = (p: ProgramData) => {
    const payload = JSON.stringify({ name: p.name, levelId: p.levelId, program: p.program }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "program"}.cq.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(`Exported "${p.name}.cq.json"`);
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col md:flex-row">
      {/* Left Project List */}
      <aside className="cq-pane w-full shrink-0 border-b border-[var(--cq-border)] md:w-80 md:border-b-0">
        <div className="cq-pane-header">
          <span className="flex items-center gap-1.5">
            <Icon name="folder" size={14} /> Saved Scripts
          </span>
          <span className="cq-mono text-[11px]">{programs.length}</span>
        </div>

        <div className="flex flex-col gap-2 border-b border-[var(--cq-border)] p-2.5">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={48}
              placeholder="Snapshot name..."
              aria-label="Program name"
              className="cq-input flex-1 !h-8 !text-xs"
            />
            <button
              type="button"
              disabled={busy || countBlocks(currentProgram) === 0}
              onClick={() => void submit()}
              className="cq-btn !min-h-[32px] bg-emerald-600 !px-2.5 !py-1 !text-xs text-white"
            >
              <Icon name="save" size={14} /> Save ({countBlocks(currentProgram)})
            </button>
          </div>
          <div className="flex gap-1.5">
            <div className="relative flex flex-1 items-center">
              <Icon name="search" size={13} className="pointer-events-none absolute left-2.5 text-[var(--cq-ink-muted)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter saved scripts..."
                className="cq-input w-full !h-7 !pl-7 !text-xs"
              />
            </div>
            {onImportJson && (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    try {
                      const parsed = JSON.parse(await file.text()) as { name?: string; program?: unknown };
                      const blocks = sanitizeProgram(Array.isArray(parsed) ? parsed : parsed.program);
                      if (!blocks.length) {
                        onNotify?.("Invalid or empty .cq.json file.");
                        return;
                      }
                      onImportJson(blocks, typeof parsed.name === "string" ? parsed.name : file.name);
                    } catch {
                      onNotify?.("Could not parse JSON file.");
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  title="Import .cq.json script"
                  className="cq-toolbtn !h-7 border border-[var(--cq-border)]"
                >
                  <Icon name="upload" size={13} /> Import
                </button>
              </>
            )}
          </div>
        </div>

        <div className="max-h-[35dvh] flex-1 overflow-y-auto p-2 cq-scroll md:max-h-none">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--cq-ink-muted)]">
              No saved scripts yet. Save your active Studio script above!
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {filtered.map((p) => {
                const lvl = getLevel(p.levelId);
                const isSelected = active?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    onDoubleClick={() => onLoad(p)}
                    className={`flex flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left transition ${
                      isSelected
                        ? "bg-[var(--cq-bg-elevated)] text-[var(--cq-ink)] ring-1 ring-[var(--cq-accent)]"
                        : "text-[var(--cq-ink-secondary)] hover:bg-[var(--cq-bg-panel-alt)]"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="truncate text-xs font-extrabold text-[var(--cq-ink)]">{p.name}</span>
                      <span className="cq-mono rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                        {p.blockCount} blk
                      </span>
                    </div>
                    <div className="flex w-full items-center justify-between text-[11px] text-[var(--cq-ink-muted)]">
                      <span className="truncate">{lvl ? `${lvl.emoji} ${lvl.name}` : "🛠️ Custom Quest"}</span>
                      <span className="cq-mono">{new Date(p.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Right Script Inspector */}
      <div className="flex flex-1 flex-col min-h-0 bg-[var(--cq-bg-canvas)]">
        <div className="cq-pane-header">
          <span>Script Inspector</span>
          {active && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => exportJson(active)}
                className="cq-toolbtn !h-6 !px-2 !text-[11px]"
              >
                <Icon name="download" size={12} /> Export .cq.json
              </button>
              <button
                type="button"
                onClick={() => void onDelete(active.id)}
                className="cq-toolbtn !h-6 !px-2 !text-[11px] !text-rose-400 hover:!bg-rose-500/15"
              >
                <Icon name="trash" size={12} /> Delete
              </button>
              <button
                type="button"
                onClick={() => onLoad(active)}
                className="cq-btn !min-h-[26px] bg-emerald-600 !px-2.5 !py-0.5 !text-[11px] text-white"
              >
                <Icon name="play" size={12} /> Open in Studio
              </button>
            </div>
          )}
        </div>

        {!active ? (
          <div className="grid flex-1 place-items-center p-8 text-center text-sm text-[var(--cq-ink-muted)]">
            <div>
              <p className="m-0 text-3xl">📂</p>
              <p className="m-0 mt-2 font-bold text-[var(--cq-ink-secondary)]">Select or save a script to inspect</p>
              <p className="m-0 mt-1 text-xs">Every script is stored in this browser and can be exported as JSON or Python.</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col min-h-0 p-4 gap-3">
            <div className="cq-subsurface flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div>
                <h2 className="m-0 text-base font-black">{active.name}</h2>
                <p className="m-0 mt-0.5 text-xs text-[var(--cq-ink-secondary)]">
                  Target: {getLevel(active.levelId)?.name ?? "Custom Quest"} · {active.blockCount} blocks · Saved{" "}
                  {new Date(active.updatedAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onLoad(active)}
                className="cq-btn bg-emerald-600 text-white"
              >
                <Icon name="play" size={15} /> Load into Editor
              </button>
            </div>

            <div className="cq-subsurface flex flex-1 flex-col min-h-0 overflow-hidden">
              <div className="border-b border-[var(--cq-border)] bg-[var(--cq-bg-panel-alt)] px-3 py-1.5 text-[11px] font-bold text-[var(--cq-ink-secondary)] cq-mono">
                🐍 Generated Python Preview
              </div>
              <pre className="m-0 flex-1 overflow-auto p-3.5 text-xs leading-5 text-[var(--cq-ink)] cq-mono cq-scroll select-text">
                {formatCodeText(generatePython(active.program))}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
