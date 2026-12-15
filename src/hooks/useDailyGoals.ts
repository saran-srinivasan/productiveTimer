import { useCallback, useSyncExternalStore } from "react";

export interface DailyGoals {
  /** Focus minutes per day (outer Today ring). */
  focusMinutes: number;
  /** Training days per week (middle Today ring). */
  workoutDays: number;
}

const KEY = "focus-ledger-goals";
const DEFAULTS: DailyGoals = { focusMinutes: 120, workoutDays: 3 };
const listeners = new Set<() => void>();
let cache: { raw: string | null; value: DailyGoals } | null = null;

const read = (): DailyGoals => {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    // ignore
  }
  if (cache && cache.raw === raw) return cache.value;
  let value = DEFAULTS;
  if (raw) {
    try {
      const p = JSON.parse(raw) as Partial<DailyGoals>;
      value = {
        focusMinutes: Number(p.focusMinutes) > 0 ? Number(p.focusMinutes) : DEFAULTS.focusMinutes,
        workoutDays: Number(p.workoutDays) > 0 ? Number(p.workoutDays) : DEFAULTS.workoutDays,
      };
    } catch {
      // ignore corrupt value
    }
  }
  cache = { raw, value };
  return value;
};

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

/** Activity-ring goals, persisted locally. */
export function useDailyGoals() {
  const goals = useSyncExternalStore(subscribe, read, () => DEFAULTS);
  const setGoals = useCallback((patch: Partial<DailyGoals>) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch }));
    } catch {
      // ignore
    }
    listeners.forEach((l) => l());
  }, []);
  return { goals, setGoals };
}
