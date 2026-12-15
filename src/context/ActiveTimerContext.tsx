import React, { createContext, useContext, useMemo } from "react";
import { useLedgerContext } from "./LedgerContext";
import { useNow } from "../hooks/useNow";
import { FocusTask } from "../types/ledger";

interface ActiveTimerValue {
  activeTask?: FocusTask;
  /** Elapsed seconds of the running timer (0 when idle). Updates every second while running. */
  activeElapsed: number;
  activeIsPaused: boolean;
}

const ActiveTimerContext = createContext<ActiveTimerValue | null>(null);

/**
 * Owns the 1s tick so only components calling `useActiveTimer()` re-render each second.
 * Must sit inside LedgerProvider.
 */
export function ActiveTimerProvider({ children }: { children: React.ReactNode }) {
  const { data, activeTask, activeIsPaused } = useLedgerContext();
  const active = data.active;
  const running = Boolean(active && !active.paused);
  const now = useNow(1000, running);

  const activeElapsed = active
    ? active.elapsedSeconds + (active.paused ? 0 : Math.max(0, Math.floor((now - active.startedAt) / 1000)))
    : 0;

  const value = useMemo<ActiveTimerValue>(
    () => ({ activeTask, activeElapsed, activeIsPaused }),
    [activeTask, activeElapsed, activeIsPaused],
  );

  return <ActiveTimerContext.Provider value={value}>{children}</ActiveTimerContext.Provider>;
}

/** Live timer state. Subscribe only where a ticking clock is displayed. */
export function useActiveTimer(): ActiveTimerValue {
  const ctx = useContext(ActiveTimerContext);
  if (!ctx) throw new Error("useActiveTimer must be used within an ActiveTimerProvider");
  return ctx;
}
