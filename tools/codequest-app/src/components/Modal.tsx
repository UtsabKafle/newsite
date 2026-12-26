"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./Icons";

interface ModalProps {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  tone?: "success" | "error" | "neutral";
  footer?: ReactNode;
  closeLabel?: string;
  maxWidthClass?: string;
}

export function Modal({
  open,
  title,
  children,
  onClose,
  tone = "neutral",
  footer,
  closeLabel = "Close",
  maxWidthClass = "max-w-md",
}: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const accentBorder =
    tone === "success"
      ? "border-t-emerald-500"
      : tone === "error"
        ? "border-t-rose-500"
        : "border-t-amber-500";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cq-modal-title"
        className={`w-full ${maxWidthClass} overflow-hidden rounded-xl border border-[var(--cq-border-strong)] border-t-4 ${accentBorder} bg-[var(--cq-bg-panel)] text-[var(--cq-ink)] shadow-2xl`}
      >
        <div className="flex h-11 items-center justify-between border-b border-[var(--cq-border)] bg-[var(--cq-bg-panel-alt)] px-4">
          <h2 id="cq-modal-title" className="m-0 text-sm font-extrabold tracking-wide">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="grid h-7 w-7 place-items-center rounded-md text-[var(--cq-ink-secondary)] hover:bg-[var(--cq-bg-elevated)] hover:text-[var(--cq-ink)]"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className="max-h-[72dvh] overflow-y-auto px-5 py-4 text-sm leading-relaxed cq-scroll">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--cq-border)] bg-[var(--cq-bg-panel-alt)] px-4 py-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
