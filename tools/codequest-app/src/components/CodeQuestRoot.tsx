"use client";

import { useEffect, useState } from "react";
import { CodeQuestApp } from "./CodeQuestApp";
import { loadAppState } from "@/lib/client-store";
import type { AppState } from "@/lib/types";

// Loads saved state from the browser after mount, so the exported page stays static.
export function CodeQuestRoot() {
  const [initialState, setInitialState] = useState<AppState | null>(null);

  useEffect(() => {
    setInitialState(loadAppState());
  }, []);

  if (!initialState) {
    return (
      <div className="cq-boot" role="status" aria-live="polite">
        <span>Loading Code Quest Studio…</span>
      </div>
    );
  }

  return <CodeQuestApp initialState={initialState} />;
}
