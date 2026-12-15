import { useState, useEffect, useCallback } from "react";
import {
  WorkoutSessionDetailDto,
  WorkoutExerciseWithSetsDto,
  WorkoutSetDto,
  PersonalRecordItemDto,
  CompleteWorkoutResponseDto,
} from "../types/api";
import {
  fetchActiveWorkoutSessionApi,
  startWorkoutSessionApi,
  completeWorkoutSessionApi,
  deleteWorkoutSessionApi,
  addWorkoutExerciseApi,
  deleteWorkoutExerciseApi,
  logWorkoutSetApi,
  deleteWorkoutSetApi,
} from "../apiClient";
import { safeId } from "../utils/ledger";
import { todayKey } from "../utils/date";
import { playTacticalSound } from "../utils/sound";
import { WorkoutEntry } from "../types/ledger";

const GUEST_ACTIVE_SESSION_KEY = "focus-ledger-guest-active-session";
const GUEST_SESSIONS_HISTORY_KEY = "focus-ledger-guest-workout-sessions";

export interface StartSessionSeedExercise {
  name: string;
  targetSets?: number;
  targetReps?: number;
  defaultWeight?: number;
}

function recomputeSessionTotals(session: WorkoutSessionDetailDto): WorkoutSessionDetailDto {
  let totalVolume = 0;
  let totalCompletedSets = 0;

  for (const ex of session.exercises) {
    for (const s of ex.sets) {
      if (s.completed) {
        totalCompletedSets += 1;
        if (!s.is_warmup) {
          totalVolume += (s.weight ?? 0) * (s.reps ?? 0);
        }
      }
    }
  }

  return {
    ...session,
    total_volume: Math.round(totalVolume),
    total_completed_sets: totalCompletedSets,
  };
}

export function getGuestWorkoutSessions(): WorkoutSessionDetailDto[] {
  try {
    const raw = localStorage.getItem(GUEST_SESSIONS_HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function useActiveWorkoutSession({
  isAuthenticated,
  soundEnabled = true,
  recentWorkouts = [],
  onSessionCompleted,
}: {
  isAuthenticated: boolean;
  soundEnabled?: boolean;
  recentWorkouts?: WorkoutEntry[];
  onSessionCompleted?: (session: WorkoutSessionDetailDto, prs: PersonalRecordItemDto[]) => void;
}) {
  const [activeSession, setActiveSession] = useState<WorkoutSessionDetailDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [celebrationPrs, setCelebrationPrs] = useState<PersonalRecordItemDto[] | null>(null);

  const getLastWeightForExercise = useCallback(
    (exerciseName: string): number => {
      const normalized = exerciseName.trim().toLowerCase();
      const match = recentWorkouts.find(
        (w) =>
          w.kind === "strength" &&
          w.exercise.trim().toLowerCase() === normalized &&
          w.weight != null &&
          w.weight > 0,
      );
      return match?.weight ? Number(match.weight) : 0;
    },
    [recentWorkouts],
  );

  // Persist guest session locally
  const persistLocal = useCallback((session: WorkoutSessionDetailDto | null) => {
    try {
      if (session) {
        localStorage.setItem(GUEST_ACTIVE_SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(GUEST_ACTIVE_SESSION_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const refreshActiveSession = useCallback(async () => {
    setLoading(true);
    try {
      if (isAuthenticated) {
        const session = await fetchActiveWorkoutSessionApi();
        setActiveSession(session);
        if (!session) persistLocal(null);
      } else {
        const raw = localStorage.getItem(GUEST_ACTIVE_SESSION_KEY);
        setActiveSession(raw ? JSON.parse(raw) : null);
      }
    } catch {
      // Fallback to local if backend unreachable
      try {
        const raw = localStorage.getItem(GUEST_ACTIVE_SESSION_KEY);
        setActiveSession(raw ? JSON.parse(raw) : null);
      } catch {
        setActiveSession(null);
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, persistLocal]);

  useEffect(() => {
    refreshActiveSession();
  }, [refreshActiveSession]);

  const startSession = useCallback(
    async (options?: {
      routineId?: string | null;
      routineName?: string | null;
      exercises?: StartSessionSeedExercise[];
    }) => {
      playTacticalSound("start", soundEnabled);
      const workDate = todayKey();
      const seedExercises = options?.exercises ?? [];

      if (isAuthenticated) {
        try {
          const created = await startWorkoutSessionApi({
            routine_id: options?.routineId ?? undefined,
            work_date: workDate,
            exercises: seedExercises.length > 0 ? seedExercises.map((e) => e.name) : undefined,
          });

          // Ensure each seeded exercise has its target number of starter sets
          const hydratedExercises: WorkoutExerciseWithSetsDto[] = await Promise.all(
            created.exercises.map(async (ex, idx) => {
              if (ex.sets.length > 0) return ex;
              const seed = seedExercises[idx];
              const targetCount = seed?.targetSets ?? 3;
              const defaultWeight = seed?.defaultWeight ?? getLastWeightForExercise(ex.exercise_name);
              const defaultReps = seed?.targetReps ?? 10;
              const createdSets: WorkoutSetDto[] = [];
              for (let s = 1; s <= targetCount; s++) {
                try {
                  const logged = await logWorkoutSetApi({
                    workout_exercise_id: ex.id,
                    set_number: s,
                    weight: defaultWeight,
                    reps: defaultReps,
                    rpe: 8,
                    is_warmup: false,
                    completed: false,
                  });
                  createdSets.push(logged);
                } catch {
                  createdSets.push({
                    id: safeId(),
                    workout_exercise_id: ex.id,
                    set_number: s,
                    weight: defaultWeight,
                    reps: defaultReps,
                    rpe: 8,
                    is_warmup: false,
                    completed: false,
                  });
                }
              }
              return { ...ex, sets: createdSets };
            }),
          );

          const finalSession = recomputeSessionTotals({
            ...created,
            routine_name: created.routine_name || options?.routineName || null,
            exercises: hydratedExercises,
          });
          setActiveSession(finalSession);
          // Mirror locally so a Safari reload or flaky network never loses the session.
          persistLocal(finalSession);
          setCelebrationPrs(null);
          return finalSession;
        } catch (err) {
          console.warn("Backend startSession failed, using local session:", err);
        }
      }

      // Local / Guest session creation
      const sessionId = safeId();
      const exercises: WorkoutExerciseWithSetsDto[] = seedExercises.map((seed, idx) => {
        const exId = safeId();
        const count = seed.targetSets ?? 3;
        const defaultWeight = seed.defaultWeight ?? getLastWeightForExercise(seed.name);
        const defaultReps = seed.targetReps ?? 10;
        const sets: WorkoutSetDto[] = Array.from({ length: count }, (_, i) => ({
          id: safeId(),
          workout_exercise_id: exId,
          set_number: i + 1,
          weight: defaultWeight,
          reps: defaultReps,
          rpe: 8,
          is_warmup: false,
          completed: false,
        }));
        return {
          id: exId,
          session_id: sessionId,
          exercise_name: seed.name,
          order_index: idx,
          sets,
        };
      });

      const localSession: WorkoutSessionDetailDto = {
        id: sessionId,
        routine_id: options?.routineId ?? null,
        routine_name: options?.routineName ?? null,
        work_date: workDate,
        started_at: new Date().toISOString(),
        ended_at: null,
        notes: "",
        energy_rating: null,
        created_at: new Date().toISOString(),
        exercises,
        total_volume: 0,
        total_completed_sets: 0,
      };
      setActiveSession(localSession);
      persistLocal(localSession);
      setCelebrationPrs(null);
      return localSession;
    },
    [isAuthenticated, soundEnabled, getLastWeightForExercise, persistLocal],
  );

  const addExercise = useCallback(
    async (exerciseName: string, targetSets = 3, targetReps = 10) => {
      if (!activeSession || !exerciseName.trim()) return;
      const cleanName = exerciseName.trim();
      const defaultWeight = getLastWeightForExercise(cleanName);

      if (isAuthenticated) {
        try {
          const added = await addWorkoutExerciseApi({
            session_id: activeSession.id,
            exercise_name: cleanName,
            order_index: activeSession.exercises.length,
          });
          const sets: WorkoutSetDto[] = [];
          for (let s = 1; s <= targetSets; s++) {
            const logged = await logWorkoutSetApi({
              workout_exercise_id: added.id,
              set_number: s,
              weight: defaultWeight,
              reps: targetReps,
              rpe: 8,
              is_warmup: false,
              completed: false,
            });
            sets.push(logged);
          }
          setActiveSession((prev) => {
            if (!prev) return null;
            const next = recomputeSessionTotals({
              ...prev,
              exercises: [...prev.exercises, { ...added, sets }],
            });
            persistLocal(next);
            return next;
          });
          return;
        } catch (err) {
          console.warn("Backend addExercise failed, falling back to local:", err);
        }
      }

      const exId = safeId();
      const newEx: WorkoutExerciseWithSetsDto = {
        id: exId,
        session_id: activeSession.id,
        exercise_name: cleanName,
        order_index: activeSession.exercises.length,
        sets: Array.from({ length: targetSets }, (_, i) => ({
          id: safeId(),
          workout_exercise_id: exId,
          set_number: i + 1,
          weight: defaultWeight,
          reps: targetReps,
          rpe: 8,
          is_warmup: false,
          completed: false,
        })),
      };
      setActiveSession((prev) => {
        if (!prev) return null;
        const next = recomputeSessionTotals({
          ...prev,
          exercises: [...prev.exercises, newEx],
        });
        persistLocal(next);
        return next;
      });
    },
    [activeSession, isAuthenticated, getLastWeightForExercise, persistLocal],
  );

  const removeExercise = useCallback(
    async (exerciseId: string) => {
      if (!activeSession) return;
      if (isAuthenticated) {
        try {
          await deleteWorkoutExerciseApi(exerciseId);
        } catch {
          // continue optimistic removal
        }
      }
      setActiveSession((prev) => {
        if (!prev) return null;
        const next = recomputeSessionTotals({
          ...prev,
          exercises: prev.exercises.filter((e) => e.id !== exerciseId),
        });
        persistLocal(next);
        return next;
      });
    },
    [activeSession, isAuthenticated, persistLocal],
  );

  const addSet = useCallback(
    async (exerciseId: string) => {
      if (!activeSession) return;
      const ex = activeSession.exercises.find((e) => e.id === exerciseId);
      if (!ex) return;
      const lastSet = ex.sets[ex.sets.length - 1];
      const nextNum = ex.sets.length + 1;
      const weight = lastSet?.weight ?? getLastWeightForExercise(ex.exercise_name);
      const reps = lastSet?.reps ?? 10;

      if (isAuthenticated) {
        try {
          const created = await logWorkoutSetApi({
            workout_exercise_id: exerciseId,
            set_number: nextNum,
            weight,
            reps,
            rpe: lastSet?.rpe ?? 8,
            is_warmup: false,
            completed: false,
          });
          setActiveSession((prev) => {
            if (!prev) return null;
            const next = recomputeSessionTotals({
              ...prev,
              exercises: prev.exercises.map((e) =>
                e.id === exerciseId ? { ...e, sets: [...e.sets, created] } : e,
              ),
            });
            persistLocal(next);
            return next;
          });
          return;
        } catch {
          // fallback local
        }
      }

      const newSet: WorkoutSetDto = {
        id: safeId(),
        workout_exercise_id: exerciseId,
        set_number: nextNum,
        weight,
        reps,
        rpe: lastSet?.rpe ?? 8,
        is_warmup: false,
        completed: false,
      };
      setActiveSession((prev) => {
        if (!prev) return null;
        const next = recomputeSessionTotals({
          ...prev,
          exercises: prev.exercises.map((e) =>
            e.id === exerciseId ? { ...e, sets: [...e.sets, newSet] } : e,
          ),
        });
        persistLocal(next);
        return next;
      });
    },
    [activeSession, isAuthenticated, getLastWeightForExercise, persistLocal],
  );

  const updateSet = useCallback(
    async (
      exerciseId: string,
      set: WorkoutSetDto,
      patch: Partial<Pick<WorkoutSetDto, "weight" | "reps" | "rpe" | "is_warmup" | "completed">>,
    ) => {
      const updatedLocal: WorkoutSetDto = { ...set, ...patch };
      if (patch.completed !== undefined) {
        playTacticalSound(patch.completed ? "complete" : "click", soundEnabled);
      }

      // Optimistic update
      setActiveSession((prev) => {
        if (!prev) return null;
        const next = recomputeSessionTotals({
          ...prev,
          exercises: prev.exercises.map((e) =>
            e.id === exerciseId
              ? {
                  ...e,
                  sets: e.sets.map((s) => (s.id === set.id ? updatedLocal : s)),
                }
              : e,
          ),
        });
        persistLocal(next);
        return next;
      });

      if (isAuthenticated) {
        try {
          await logWorkoutSetApi({
            id: set.id,
            workout_exercise_id: exerciseId,
            set_number: set.set_number,
            weight: updatedLocal.weight ?? 0,
            reps: updatedLocal.reps ?? 0,
            rpe: updatedLocal.rpe ?? 8,
            is_warmup: updatedLocal.is_warmup,
            completed: updatedLocal.completed,
          });
        } catch (err) {
          console.warn("Failed to sync set update:", err);
        }
      }
    },
    [isAuthenticated, soundEnabled, persistLocal],
  );

  const removeSet = useCallback(
    async (exerciseId: string, setId: string) => {
      if (isAuthenticated) {
        try {
          await deleteWorkoutSetApi(setId);
        } catch {
          // ignore
        }
      }
      setActiveSession((prev) => {
        if (!prev) return null;
        const next = recomputeSessionTotals({
          ...prev,
          exercises: prev.exercises.map((e) =>
            e.id === exerciseId
              ? {
                  ...e,
                  sets: e.sets
                    .filter((s) => s.id !== setId)
                    .map((s, idx) => ({ ...s, set_number: idx + 1 })),
                }
              : e,
          ),
        });
        persistLocal(next);
        return next;
      });
    },
    [isAuthenticated, persistLocal],
  );

  const completeSession = useCallback(
    async (notes: string, energyRating: number) => {
      if (!activeSession) return;
      playTacticalSound("complete", soundEnabled);

      let newPrs: PersonalRecordItemDto[] = [];
      let completedDetail: WorkoutSessionDetailDto = {
        ...activeSession,
        ended_at: new Date().toISOString(),
        notes,
        energy_rating: energyRating,
      };

      if (isAuthenticated) {
        try {
          const res: CompleteWorkoutResponseDto = await completeWorkoutSessionApi(
            activeSession.id,
            {
              ended_at: completedDetail.ended_at,
              notes,
              energy_rating: energyRating,
            },
          );
          completedDetail = res.session;
          newPrs = res.new_prs ?? [];
        } catch (err) {
          console.warn("Backend completeSession failed, saving locally:", err);
        }
      } else {
        try {
          const existing = getGuestWorkoutSessions();
          localStorage.setItem(
            GUEST_SESSIONS_HISTORY_KEY,
            JSON.stringify([completedDetail, ...existing]),
          );
        } catch {
          // ignore
        }
      }

      persistLocal(null);
      setActiveSession(null);
      if (newPrs.length > 0) {
        setCelebrationPrs(newPrs);
      }
      onSessionCompleted?.(completedDetail, newPrs);
    },
    [activeSession, isAuthenticated, soundEnabled, persistLocal, onSessionCompleted],
  );

  const discardSession = useCallback(async () => {
    if (!activeSession) return;
    if (isAuthenticated) {
      try {
        await deleteWorkoutSessionApi(activeSession.id);
      } catch {
        // ignore
      }
    }
    persistLocal(null);
    setActiveSession(null);
  }, [activeSession, isAuthenticated, persistLocal]);

  return {
    activeSession,
    loading,
    celebrationPrs,
    dismissCelebrationPrs: () => setCelebrationPrs(null),
    refreshActiveSession,
    startSession,
    addExercise,
    removeExercise,
    addSet,
    updateSet,
    removeSet,
    completeSession,
    discardSession,
  };
}
