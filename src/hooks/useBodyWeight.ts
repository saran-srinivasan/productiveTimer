import { useState, useEffect, useCallback, useMemo } from "react";
import { safeId } from "../utils/ledger";
import { todayKey } from "../utils/date";
import { playTacticalSound } from "../utils/sound";

export interface BodyWeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weight: number;
  note?: string;
  createdAt: string;
}

const BODYWEIGHT_STORAGE_KEY = "focus-ledger-bodyweight-log";
const BODYWEIGHT_TARGET_KEY = "focus-ledger-bodyweight-target";
const BODYWEIGHT_UNIT_KEY = "focus-ledger-bodyweight-unit";

export function useBodyWeight(soundEnabled = true) {
  const [entries, setEntries] = useState<BodyWeightEntry[]>(() => {
    try {
      const raw = localStorage.getItem(BODYWEIGHT_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [targetWeight, setTargetWeightState] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem(BODYWEIGHT_TARGET_KEY);
      if (!raw) return null;
      const num = Number(raw);
      return Number.isFinite(num) && num > 0 ? num : null;
    } catch {
      return null;
    }
  });

  const [unit, setUnitState] = useState<"kg" | "lbs">(() => {
    try {
      const raw = localStorage.getItem(BODYWEIGHT_UNIT_KEY);
      return raw === "lbs" ? "lbs" : "kg";
    } catch {
      return "kg";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(BODYWEIGHT_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // ignore
    }
  }, [entries]);

  const setTargetWeight = useCallback((val: number | null) => {
    setTargetWeightState(val);
    try {
      if (val !== null && val > 0) {
        localStorage.setItem(BODYWEIGHT_TARGET_KEY, String(val));
      } else {
        localStorage.removeItem(BODYWEIGHT_TARGET_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const setUnit = useCallback((nextUnit: "kg" | "lbs") => {
    setUnitState(nextUnit);
    try {
      localStorage.setItem(BODYWEIGHT_UNIT_KEY, nextUnit);
    } catch {
      // ignore
    }
  }, []);

  const logWeight = useCallback(
    (weight: number, date = todayKey(), note = "") => {
      if (!Number.isFinite(weight) || weight <= 0 || !date) return;
      playTacticalSound("complete", soundEnabled);
      const rounded = Math.round(weight * 10) / 10;

      setEntries((prev) => {
        const existingIdx = prev.findIndex((e) => e.date === date);
        if (existingIdx >= 0) {
          const updated = [...prev];
          updated[existingIdx] = {
            ...updated[existingIdx],
            weight: rounded,
            note: note.trim(),
          };
          return updated;
        }
        return [
          {
            id: safeId(),
            date,
            weight: rounded,
            note: note.trim(),
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ];
      });
    },
    [soundEnabled],
  );

  const deleteWeight = useCallback(
    (id: string) => {
      playTacticalSound("click", soundEnabled);
      setEntries((prev) => prev.filter((e) => e.id !== id));
    },
    [soundEnabled],
  );

  const sortedAsc = useMemo(
    () => [...entries].sort((a, b) => a.date.localeCompare(b.date)),
    [entries],
  );

  const sortedDesc = useMemo(
    () => [...entries].sort((a, b) => b.date.localeCompare(a.date)),
    [entries],
  );

  const stats = useMemo(() => {
    if (sortedAsc.length === 0) {
      return {
        latest: null as BodyWeightEntry | null,
        deltaPrev: null as number | null,
        avg7d: null as number | null,
        minWeight: null as number | null,
        maxWeight: null as number | null,
        deltaTarget: null as number | null,
      };
    }

    const latest = sortedAsc[sortedAsc.length - 1];
    const prev = sortedAsc.length >= 2 ? sortedAsc[sortedAsc.length - 2] : null;
    const deltaPrev = prev ? Math.round((latest.weight - prev.weight) * 10) / 10 : null;

    const last7 = sortedAsc.slice(-7);
    const avg7d =
      Math.round((last7.reduce((s, e) => s + e.weight, 0) / last7.length) * 10) / 10;

    const weights = sortedAsc.map((e) => e.weight);
    const minWeight = Math.min(...weights);
    const maxWeight = Math.max(...weights);

    const deltaTarget =
      targetWeight !== null ? Math.round((latest.weight - targetWeight) * 10) / 10 : null;

    return {
      latest,
      deltaPrev,
      avg7d,
      minWeight,
      maxWeight,
      deltaTarget,
    };
  }, [sortedAsc, targetWeight]);

  return {
    entriesAsc: sortedAsc,
    entriesDesc: sortedDesc,
    stats,
    targetWeight,
    setTargetWeight,
    unit,
    setUnit,
    logWeight,
    deleteWeight,
  };
}
