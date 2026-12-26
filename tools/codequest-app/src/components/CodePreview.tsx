"use client";

import { useMemo, useState } from "react";
import type { Block } from "@/lib/blocks";
import { formatCodeText, generateJavaScript, generatePython } from "@/lib/codegen";
import { Icon } from "./Icons";

export function CodePreview({
  program,
  runningIds,
  levelName,
  onNotify,
}: {
  program: Block[];
  runningIds: Set<string>;
  levelName: string;
  onNotify: (msg: string) => void;
}) {
  const [lang, setLang] = useState<"python" | "javascript">("python");
  const lines = useMemo(
    () => (lang === "python" ? generatePython(program) : generateJavaScript(program)),
    [lang, program],
  );

  const copyCode = async () => {
    const text = formatCodeText(lines);
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`Copied ${lang === "python" ? "Python" : "JavaScript"} code to clipboard!`);
    } catch {
      onNotify("Clipboard unavailable in this browser.");
    }
  };

  const downloadCode = () => {
    const ext = lang === "python" ? "py" : "js";
    const slug = levelName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "quest";
    const blob = new Blob([formatCodeText(lines) + "\n"], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${slug}.${ext}`);
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--cq-bg-canvas)]">
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-[var(--cq-border)] bg-[var(--cq-bg-panel-alt)] px-2.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setLang("python")}
            data-active={lang === "python" ? "true" : undefined}
            className="cq-toolbtn !h-6 !px-2 !text-[11px]"
          >
            🐍 main.py
          </button>
          <button
            type="button"
            onClick={() => setLang("javascript")}
            data-active={lang === "javascript" ? "true" : undefined}
            className="cq-toolbtn !h-6 !px-2 !text-[11px]"
          >
            📜 main.js
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => void copyCode()} title="Copy source code" className="cq-toolbtn !h-6 !px-2 !text-[11px]">
            <Icon name="copy" size={12} /> Copy
          </button>
          <button type="button" onClick={downloadCode} title="Export source file" className="cq-toolbtn !h-6 !px-2 !text-[11px]">
            <Icon name="download" size={12} /> Export
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto py-2 text-xs cq-mono cq-scroll select-text">
        {lines.map((line) => {
          const isActive = Boolean(line.blockId && runningIds.has(line.blockId));
          const isComment = line.text.startsWith("#") || line.text.startsWith("//");
          return (
            <div
              key={line.lineNumber}
              className={`flex items-baseline px-2 py-0.5 leading-5 transition-colors ${
                isActive
                  ? "bg-amber-400/20 text-amber-200 border-l-2 border-amber-400"
                  : "border-l-2 border-transparent"
              }`}
            >
              <span className="mr-3 w-6 shrink-0 select-none text-right text-[11px] text-[var(--cq-ink-muted)]">
                {line.lineNumber}
              </span>
              <span
                className={`whitespace-pre ${
                  isComment ? "italic text-[var(--cq-ink-muted)]" : "text-[var(--cq-ink)]"
                }`}
              >
                {"  ".repeat(line.indent)}
                {highlightLine(line.text)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function highlightLine(text: string) {
  if (text.startsWith("#") || text.startsWith("//")) return text;
  const keywords = /\b(from|import|for|in|range|while|not|if|await|let|pass)\b/g;
  const parts = text.split(keywords);
  const kwSet = new Set(["from", "import", "for", "in", "range", "while", "not", "if", "await", "let", "pass"]);
  return parts.map((part, idx) =>
    kwSet.has(part) ? (
      <span key={idx} className="font-bold text-emerald-400">
        {part}
      </span>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}
