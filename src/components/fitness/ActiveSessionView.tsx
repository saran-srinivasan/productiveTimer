import React, { useState, useMemo, useEffect } from "react";
import {
  WorkoutSessionDetailDto,
  WorkoutSetDto,
  PersonalRecordItemDto,
} from "../../types/api";
import { WorkoutEntry } from "../../types/ledger";
import { ExerciseCard } from "./ExerciseCard";
import { RestTimer } from "./RestTimer";
import { FinishSessionModal } from "./FinishSessionModal";
import { StartSessionSeedExercise } from "../../hooks/useActiveWorkoutSession";
import { workoutProgramsData } from "../../data/workoutPrograms";
import { getAllAvailableExercises } from "../../hooks/useWorkoutRoutine";
import { formatClock, formatLoad } from "../../utils/format";

interface ActiveSessionViewProps {
  activeSession: WorkoutSessionDetailDto | null;
  loading: boolean;
  celebrationPrs: PersonalRecordItemDto[] | null;
  onDismissCelebrationPrs: () => void;
  recentWorkouts: WorkoutEntry[];
  restSecondsLeft: number | null;
  restDurationTotal: number;
  onStartRest: (seconds: number) => void;
  onStopRest: () => void;
  onAdjustRest: (delta: number) => void;
  onStartSession: (options?: {
    routineName?: string | null;
    exercises?: StartSessionSeedExercise[];
  }) => Promise<unknown>;
  onAddExercise: (name: string, targetSets?: number, targetReps?: number) => Promise<void>;
  onRemoveExercise: (exerciseId: string) => Promise<void>;
  onAddSet: (exerciseId: string) => Promise<void>;
  onUpdateSet: (
    exerciseId: string,
    set: WorkoutSetDto,
    patch: Partial<Pick<WorkoutSetDto, "weight" | "reps" | "rpe" | "is_warmup" | "completed">>,
  ) => Promise<void>;
  onDeleteSet: (exerciseId: string, setId: string) => Promise<void>;
  onCompleteSession: (notes: string, energyRating: number) => Promise<void>;
  onDiscardSession: () => Promise<void>;
  onOpenHistory: (exerciseName: string) => void;
  onOpenQuickLog: () => void;
  onGoToRoutines: () => void;
}

export const ActiveSessionView: React.FC<ActiveSessionViewProps> = ({
  activeSession,
  loading,
  celebrationPrs,
  onDismissCelebrationPrs,
  recentWorkouts,
  restSecondsLeft,
  restDurationTotal,
  onStartRest,
  onStopRest,
  onAdjustRest,
  onStartSession,
  onAddExercise,
  onRemoveExercise,
  onAddSet,
  onUpdateSet,
  onDeleteSet,
  onCompleteSession,
  onDiscardSession,
  onOpenHistory,
  onOpenQuickLog,
  onGoToRoutines,
}) => {
  const [selectedProgramId, setSelectedProgramId] = useState(workoutProgramsData[0]?.id || "ppl_6_day");
  const [selectedDayNum, setSelectedDayNum] = useState(1);

  const [exerciseSearch, setExerciseSearch] = useState("");
  const [customExerciseInput, setCustomExerciseInput] = useState("");
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const allExercises = useMemo(() => getAllAvailableExercises(), []);

  const currentProgram = useMemo(
    () => workoutProgramsData.find((p) => p.id === selectedProgramId) || workoutProgramsData[0],
    [selectedProgramId],
  );

  const trainingDays = useMemo(
    () => currentProgram.schedule.filter((d) => d.status === "training"),
    [currentProgram],
  );

  const currentDay = useMemo(
    () => trainingDays.find((d) => d.day === selectedDayNum) || trainingDays[0],
    [trainingDays, selectedDayNum],
  );

  // Live session elapsed timer
  useEffect(() => {
    if (!activeSession?.started_at) {
      setElapsedSec(0);
      return;
    }
    const startMs = new Date(activeSession.started_at).getTime();
    const tick = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeSession?.started_at]);

  // Lookup last benchmark for each exercise from recentWorkouts
  const getPrevBenchmark = (exerciseName: string): string | undefined => {
    const norm = exerciseName.trim().toLowerCase();
    const match = recentWorkouts.find(
      (w) => w.kind === "strength" && w.exercise.trim().toLowerCase() === norm,
    );
    if (!match) return undefined;
    const wPart = match.weight != null ? `${match.weight}kg` : "BW";
    const rPart = match.reps != null ? `×${match.reps}` : "";
    return `${wPart} ${rPart}`.trim();
  };

  const filteredExercises = useMemo(() => {
    const q = exerciseSearch.trim().toLowerCase();
    if (!q) return allExercises.slice(0, 12);
    return allExercises.filter((ex) => ex.toLowerCase().includes(q)).slice(0, 16);
  }, [allExercises, exerciseSearch]);

  if (loading) {
    return (
      <div className="gym-panel" style={{ textAlign: "center", padding: "40px 20px" }}>
        <p className="eyebrow">SYNCHRONIZING</p>
        <p style={{ marginTop: "8px", color: "var(--ink-secondary)" }}>
          Loading active training floor...
        </p>
      </div>
    );
  }

  // IDLE / LAUNCHER STATE
  if (!activeSession) {
    const dayExercises = currentDay?.exercises ?? [];

    const handleStartProgramDay = () => {
      const seeds: StartSessionSeedExercise[] = dayExercises.map((ex) => {
        const parsedReps = parseInt(String(ex.reps).split("-")[0], 10);
        return {
          name: ex.name,
          targetSets: ex.sets || 3,
          targetReps: Number.isFinite(parsedReps) && parsedReps > 0 ? parsedReps : 10,
        };
      });
      onStartSession({
        routineName: `${currentProgram.name} · ${currentDay?.focus || "Training Day"}`,
        exercises: seeds,
      });
    };

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
        {celebrationPrs && celebrationPrs.length > 0 && (
          <div className="gym-celebration-banner">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
              <div>
                <p className="eyebrow" style={{ color: "var(--phosphor-amber)" }}>
                  NEW PERSONAL RECORDS REGISTERED
                </p>
                <h3>🏆 {celebrationPrs.length} New PR{celebrationPrs.length > 1 ? "s" : ""} Achieved!</h3>
              </div>
              <button
                type="button"
                className="gym-btn gym-btn-sm"
                onClick={onDismissCelebrationPrs}
              >
                Dismiss
              </button>
            </div>
            <div className="gym-pr-grid">
              {celebrationPrs.map((pr) => (
                <div key={pr.exercise_name} className="gym-pr-metric-box">
                  <span>{pr.exercise_name}</span>
                  <strong style={{ color: "var(--signal-green)" }}>
                    {pr.heaviest_weight != null ? `${pr.heaviest_weight} kg` : "—"}
                    {pr.estimated_1rm != null ? ` · ~${pr.estimated_1rm.toFixed(1)} 1RM` : ""}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="gym-launcher-grid">
          <div className="gym-panel gym-launcher-hero">
            <div>
              <p className="eyebrow">TRAINING FLOOR // READY</p>
              <h3 style={{ marginTop: "4px", fontSize: "1.25rem" }}>
                Start a Structured Workout
              </h3>
              <p style={{ marginTop: "6px", fontSize: "0.86rem", color: "var(--ink-secondary)" }}>
                Launch directly from a program split day or start an empty floor session. Set
                check-offs auto-trigger your rest timer and compute real-time tonnage.
              </p>
            </div>

            <div className="gym-split-picker">
              <label className="gym-field-label">
                <span>Program Split</span>
                <select
                  className="gym-select"
                  value={selectedProgramId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedProgramId(nextId);
                    const p = workoutProgramsData.find((prog) => prog.id === nextId);
                    const firstDay = p?.schedule.find((d) => d.status === "training");
                    if (firstDay) setSelectedDayNum(firstDay.day);
                  }}
                >
                  {workoutProgramsData.map((prog) => (
                    <option key={prog.id} value={prog.id}>
                      {prog.name} ({prog.days_per_week}D/wk)
                    </option>
                  ))}
                </select>
              </label>

              <label className="gym-field-label">
                <span>Target Day</span>
                <select
                  className="gym-select"
                  value={currentDay?.day ?? 1}
                  onChange={(e) => setSelectedDayNum(Number(e.target.value))}
                >
                  {trainingDays.map((d) => (
                    <option key={d.day} value={d.day}>
                      Day {d.day}: {d.focus}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {dayExercises.length > 0 && (
              <div className="gym-preview-list">
                {dayExercises.map((ex, i) => (
                  <div key={`${ex.name}-${i}`} className="gym-preview-item">
                    <strong>
                      {String(i + 1).padStart(2, "0")}. {ex.name}
                    </strong>
                    <span>
                      {ex.sets} × {ex.reps} · {ex.rest_sec ?? 90}s rest
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="gym-launcher-actions">
              <button
                type="button"
                className="gym-btn gym-btn-primary"
                onClick={handleStartProgramDay}
              >
                🚀 Start Program Day ({dayExercises.length} lifts)
              </button>
              <button
                type="button"
                className="gym-btn"
                onClick={() => onStartSession({ routineName: "Ad-Hoc Training Session" })}
              >
                ⚡ Start Empty Session
              </button>
            </div>
          </div>

          <div className="gym-panel" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div>
              <p className="eyebrow">QUICK ACTIONS</p>
              <h3 style={{ marginTop: "4px" }}>Cardio &amp; Retroactive Log</h3>
              <p style={{ marginTop: "6px", fontSize: "0.84rem", color: "var(--ink-secondary)" }}>
                Logging a run, cycling session, or yesterday&apos;s lift? Use Quick Log without
                starting a live floor timer.
              </p>
            </div>
            <button type="button" className="gym-btn gym-btn-orange" onClick={onOpenQuickLog}>
              + Quick Log Cardio / Strength
            </button>
            <button type="button" className="gym-btn" onClick={onGoToRoutines}>
              📐 Customize Routines &amp; Splits
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ACTIVE SESSION FLOOR
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div className="gym-session-banner">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span className="gym-live-dot" />
            <p className="eyebrow" style={{ color: "var(--signal-green)" }}>
              LIVE WORKOUT SESSION
            </p>
          </div>
          <h3 style={{ marginTop: "4px", fontSize: "1.2rem" }}>
            {activeSession.routine_name || "Ad-Hoc Training Session"}
          </h3>
          <div className="gym-session-meta">
            <span>
              Elapsed: <strong>{formatClock(elapsedSec)}</strong>
            </span>
            <span>
              Sets Done: <strong style={{ color: "var(--signal-green)" }}>{activeSession.total_completed_sets}</strong>
            </span>
            <span>
              Tonnage: <strong style={{ color: "var(--volt-lime)" }}>{formatLoad(activeSession.total_volume)}</strong>
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          <button
            type="button"
            className="gym-btn gym-btn-green"
            onClick={() => setShowFinishModal(true)}
          >
            ✓ Complete Workout
          </button>
        </div>
      </div>

      <div className="gym-active-layout">
        {/* Main Exercise List */}
        <div className="gym-active-main">
          {activeSession.exercises.length === 0 ? (
            <div className="gym-panel" style={{ textAlign: "center", padding: "36px 20px" }}>
              <p className="eyebrow">EMPTY FLOOR</p>
              <p style={{ marginTop: "8px", color: "var(--ink-secondary)" }}>
                Add your first exercise from the Quick Picker to start logging sets.
              </p>
            </div>
          ) : (
            activeSession.exercises.map((exercise, idx) => (
              <ExerciseCard
                key={exercise.id}
                exercise={exercise}
                index={idx}
                prevBenchmark={getPrevBenchmark(exercise.exercise_name)}
                onAddSet={() => onAddSet(exercise.id)}
                onUpdateSet={(s, patch) => {
                  onUpdateSet(exercise.id, s, patch);
                  if (patch.completed === true) {
                    onStartRest(90);
                  }
                }}
                onDeleteSet={(setId) => onDeleteSet(exercise.id, setId)}
                onRemoveExercise={() => onRemoveExercise(exercise.id)}
                onOpenHistory={onOpenHistory}
              />
            ))
          )}
        </div>

        {/* Sticky Right Rail (or Top Dock on Mobile) */}
        <aside className="gym-active-rail">
          <RestTimer
            secondsLeft={restSecondsLeft}
            totalSeconds={restDurationTotal}
            onStop={onStopRest}
            onAdjust={onAdjustRest}
            onStartPreset={onStartRest}
          />

          <div className="gym-panel" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <p className="eyebrow">ADD EXERCISE</p>
            <input
              type="search"
              className="gym-input"
              placeholder="Search exercises..."
              value={exerciseSearch}
              onChange={(e) => setExerciseSearch(e.target.value)}
            />
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", maxHeight: "180px", overflowY: "auto" }}>
              {filteredExercises.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  className="gym-btn gym-btn-sm"
                  onClick={() => onAddExercise(ex, 3, 10)}
                >
                  + {ex}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!customExerciseInput.trim()) return;
                onAddExercise(customExerciseInput.trim(), 3, 10);
                setCustomExerciseInput("");
              }}
              style={{ display: "flex", gap: "6px", marginTop: "4px" }}
            >
              <input
                type="text"
                className="gym-input"
                placeholder="Custom exercise..."
                value={customExerciseInput}
                onChange={(e) => setCustomExerciseInput(e.target.value)}
              />
              <button type="submit" className="gym-btn gym-btn-primary gym-btn-sm">
                Add
              </button>
            </form>
          </div>

          <button
            type="button"
            className="gym-btn gym-btn-danger gym-btn-sm"
            onClick={() => {
              if (window.confirm("Discard this active workout session?")) {
                onDiscardSession();
              }
            }}
          >
            Discard Session
          </button>
        </aside>
      </div>

      {showFinishModal && (
        <FinishSessionModal
          session={activeSession}
          onCancel={() => setShowFinishModal(false)}
          onConfirm={async (notes, rating) => {
            await onCompleteSession(notes, rating);
            setShowFinishModal(false);
          }}
        />
      )}
    </div>
  );
};
