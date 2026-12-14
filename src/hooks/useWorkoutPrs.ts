import { useState, useEffect, useCallback, useMemo } from "react";
import { PersonalRecordItemDto } from "../types/api";
import { fetchAllPrsApi } from "../apiClient";
import { WorkoutEntry } from "../types/ledger";
import { getGuestWorkoutSessions } from "./useActiveWorkoutSession";

function calcBrzycki1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  const clampedReps = Math.min(reps, 36);
  return weight * (36 / (37 - clampedReps));
}

export function useWorkoutPrs(isAuthenticated: boolean, recentWorkouts: WorkoutEntry[]) {
  const [remotePrs, setRemotePrs] = useState<PersonalRecordItemDto[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshPrs = useCallback(async () => {
    if (!isAuthenticated) {
      setRemotePrs([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchAllPrsApi();
      setRemotePrs(res);
    } catch {
      // Fallback to local calculation
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshPrs();
  }, [refreshPrs]);

  // Compute fallback/merged PRs from local WorkoutEntry + guest structured sessions
  const prs = useMemo<PersonalRecordItemDto[]>(() => {
    if (isAuthenticated && remotePrs.length > 0) {
      return remotePrs;
    }

    const map = new Map<
      string,
      {
        exercise_name: string;
        heaviest_weight: number;
        max_reps: number;
        estimated_1rm: number;
        max_volume_set: number;
      }
    >();

    const recordSet = (name: string, weight: number, reps: number) => {
      const key = name.trim().toLowerCase();
      if (!key) return;
      const e1rm = calcBrzycki1RM(weight, reps);
      const vol = weight * reps;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          exercise_name: name.trim(),
          heaviest_weight: weight,
          max_reps: reps,
          estimated_1rm: e1rm,
          max_volume_set: vol,
        });
      } else {
        existing.heaviest_weight = Math.max(existing.heaviest_weight, weight);
        existing.max_reps = Math.max(existing.max_reps, reps);
        existing.estimated_1rm = Math.max(existing.estimated_1rm, e1rm);
        existing.max_volume_set = Math.max(existing.max_volume_set, vol);
      }
    };

    for (const w of recentWorkouts) {
      if (w.kind === "strength" && w.weight != null && w.reps != null) {
        recordSet(w.exercise, Number(w.weight), Number(w.reps));
      }
    }

    for (const session of getGuestWorkoutSessions()) {
      for (const ex of session.exercises) {
        for (const s of ex.sets) {
          if (s.completed && !s.is_warmup && s.weight != null && s.reps != null) {
            recordSet(ex.exercise_name, Number(s.weight), Number(s.reps));
          }
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => b.estimated_1rm - a.estimated_1rm);
  }, [isAuthenticated, remotePrs, recentWorkouts]);

  return { prs, loading, refreshPrs };
}
