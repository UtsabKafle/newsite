"use client";

import { useState } from "react";
import type { SettingsData, SpeedSetting } from "@/lib/types";
import { Icon } from "./Icons";

const SPEEDS: Array<{ value: SpeedSetting; label: string; emoji: string; ms: string }> = [
  { value: "slow", label: "Slow", emoji: "🐢", ms: "620ms" },
  { value: "normal", label: "Normal", emoji: "🚶", ms: "360ms" },
  { value: "fast", label: "Fast", emoji: "🏃", ms: "190ms" },
  { value: "turbo", label: "Turbo", emoji: "⚡", ms: "65ms" },
];

export function SettingsPanel({
  displayName,
  settings,
  theme,
  progressSummary,
  onThemeChange,
  onRename,
  onSettings,
  onReset,
  onExportCsv,
  onPrintCertificate,
}: {
  displayName: string;
  settings: SettingsData;
  theme: "dark" | "light";
  progressSummary: { completed: number; total: number; stars: number; maxStars: number };
  onThemeChange: (t: "dark" | "light") => void;
  onRename: (name: string) => Promise<void>;
  onSettings: (patch: Partial<SettingsData>) => void;
  onReset: () => Promise<void>;
  onExportCsv: () => void;
  onPrintCertificate: () => void;
}) {
  const [name, setName] = useState(displayName);
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-[var(--cq-bg-canvas)]">
      <div className="cq-pane-header">
        <span className="flex items-center gap-1.5">
          <Icon name="settings" size={14} /> Application Preferences
        </span>
        <span className="cq-mono text-[11px] text-[var(--cq-ink-muted)]">SAVED ON THIS DEVICE</span>
      </div>

      <div className="flex-1 overflow-y-auto p-5 cq-scroll">
        <div className="mx-auto grid max-w-4xl gap-4 lg:grid-cols-2">
          {/* Profile & Theme */}
          <section className="cq-subsurface flex flex-col gap-4 p-4">
            <div className="border-b border-[var(--cq-border)] pb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--cq-ink-secondary)]">
              Workspace &amp; Identity
            </div>

            <div>
              <div className="mb-1.5 text-xs font-bold text-[var(--cq-ink-secondary)]">Color Theme</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onThemeChange("dark")}
                  className={`cq-btn justify-start border ${
                    theme === "dark"
                      ? "border-emerald-500 bg-emerald-500/15 text-[var(--cq-ink)]"
                      : "border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] text-[var(--cq-ink-secondary)]"
                  }`}
                >
                  <Icon name="moon" size={15} /> Studio Dark
                </button>
                <button
                  type="button"
                  onClick={() => onThemeChange("light")}
                  className={`cq-btn justify-start border ${
                    theme === "light"
                      ? "border-emerald-600 bg-emerald-500/15 text-[var(--cq-ink)]"
                      : "border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] text-[var(--cq-ink-secondary)]"
                  }`}
                >
                  <Icon name="sun" size={15} /> Studio Light
                </button>
              </div>
            </div>

            <label className="flex flex-col gap-1.5 text-xs font-bold text-[var(--cq-ink-secondary)]">
              Explorer Callsign
              <div className="flex gap-2">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={24}
                  className="cq-input flex-1"
                />
                <button
                  type="button"
                  onClick={() => void onRename(name.trim() || "Explorer")}
                  className="cq-btn bg-emerald-600 text-white"
                >
                  Apply
                </button>
              </div>
            </label>

            <div>
              <div className="mb-1.5 text-xs font-bold text-[var(--cq-ink-secondary)]">Interpreter Clock Speed</div>
              <div className="grid grid-cols-2 gap-2">
                {SPEEDS.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    aria-pressed={settings.speed === s.value}
                    onClick={() => onSettings({ speed: s.value })}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-bold transition ${
                      settings.speed === s.value
                        ? "border-emerald-500 bg-emerald-500/15 text-[var(--cq-ink)]"
                        : "border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] text-[var(--cq-ink-secondary)]"
                    }`}
                  >
                    <span>
                      <span aria-hidden="true">{s.emoji}</span> {s.label}
                    </span>
                    <span className="cq-mono text-[10px] opacity-70">{s.ms}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Teacher tools: progress summary, CSV export, printable certificate */}
          <section className="cq-subsurface flex flex-col gap-3 p-4">
            <div className="border-b border-[var(--cq-border)] pb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--cq-ink-secondary)]">
              For Teachers &amp; Parents
            </div>
            <div className="grid grid-cols-3 gap-2 text-center cq-mono">
              <div className="rounded-lg border border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] px-2 py-2">
                <div className="text-[10px] font-bold uppercase text-[var(--cq-ink-muted)]">Quests</div>
                <div className="text-sm font-extrabold text-[var(--cq-ink)]">
                  {progressSummary.completed}/{progressSummary.total}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] px-2 py-2">
                <div className="text-[10px] font-bold uppercase text-[var(--cq-ink-muted)]">Stars</div>
                <div className="text-sm font-extrabold text-[var(--cq-accent-text)]">
                  {progressSummary.stars}/{progressSummary.maxStars}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] px-2 py-2">
                <div className="text-[10px] font-bold uppercase text-[var(--cq-ink-muted)]">Saved</div>
                <div className="text-sm font-extrabold text-[var(--cq-ink)]">Device</div>
              </div>
            </div>
            <p className="m-0 text-[11px] leading-relaxed text-[var(--cq-ink-secondary)]">
              Progress is stored in this browser only. Export the CSV to keep a record, or print a
              certificate when a student finishes a chapter.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onExportCsv}
                className="cq-btn justify-start border border-[var(--cq-border-strong)] bg-[var(--cq-bg-elevated)] text-[var(--cq-ink)]"
              >
                <Icon name="save" size={14} /> Export Progress (.csv)
              </button>
              <button
                type="button"
                onClick={onPrintCertificate}
                className="cq-btn justify-start border border-[var(--cq-border-strong)] bg-[var(--cq-bg-elevated)] text-[var(--cq-ink)]"
              >
                <Icon name="target" size={14} /> Open Printable Certificate
              </button>
            </div>
          </section>

          {/* Audio, Stage & Accessibility */}
          <section className="cq-subsurface flex flex-col gap-3 p-4">
            <div className="border-b border-[var(--cq-border)] pb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--cq-ink-secondary)]">
              Simulator &amp; Accessibility
            </div>

            {(
              [
                {
                  key: "muted",
                  label: "Mute WebAudio Synthesizer",
                  desc: "Silences step tones, loop ticks, and fanfare.",
                },
                {
                  key: "reducedMotion",
                  label: "Reduced Motion Mode",
                  desc: "Disables particle confetti, star pulse, and bounce transitions.",
                },
                {
                  key: "showCoordinates",
                  label: "Stage Coordinate Rulers (A–H / 1–8)",
                  desc: "Displays grid axis rulers around the 8×8 stage.",
                },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[var(--cq-border)] bg-[var(--cq-bg-canvas)] p-3"
              >
                <span>
                  <span className="block text-xs font-extrabold text-[var(--cq-ink)]">{item.label}</span>
                  <span className="block text-[11px] text-[var(--cq-ink-secondary)]">{item.desc}</span>
                </span>
                <input
                  type="checkbox"
                  checked={settings[item.key]}
                  onChange={(e) => onSettings({ [item.key]: e.target.checked })}
                  className="h-4 w-4 accent-emerald-500"
                />
              </label>
            ))}

            <div className="mt-auto rounded-lg border border-rose-500/30 bg-rose-500/10 p-3">
              <div className="text-xs font-extrabold text-rose-400">Reset Saved Data</div>
              <p className="m-0 mt-0.5 text-[11px] text-[var(--cq-ink-secondary)]">
                Clears all quest stars, saved scripts, and custom maps from this browser.
              </p>
              {confirmReset ? (
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      void onReset();
                    }}
                    className="cq-btn !min-h-[30px] bg-rose-600 !text-xs text-white"
                  >
                    Confirm Wipe
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="cq-btn !min-h-[30px] bg-[var(--cq-bg-elevated)] !text-xs text-[var(--cq-ink)]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="cq-btn mt-2.5 !min-h-[30px] border border-rose-500/40 bg-rose-500/15 !text-xs text-rose-300"
                >
                  <Icon name="trash" size={13} /> Wipe Player Data...
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
