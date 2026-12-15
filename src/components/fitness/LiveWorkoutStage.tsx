import React, { useState, useEffect, useCallback } from "react";
import {
  WorkoutSessionDetailDto,
  WorkoutExerciseWithSetsDto,
  WorkoutSetDto,
  PersonalRecordItemDto,
  CompleteWorkoutResponseDto,
} from "../../types/api";
import {
  fetchActiveWorkoutSessionApi,
  startWorkoutSessionApi,
  completeWorkoutSessionApi,
  addWorkoutExerciseApi,
  logWorkoutSetApi,
  deleteWorkoutSetApi,
  deleteWorkoutExerciseApi,
} from "../../apiClient";
import { RestTimer } from "./RestTimer";
import { useWorkoutRoutine, getAllAvailableExercises } from "../../hooks/useWorkoutRoutine";
import { useLedgerContext } from "../../context/LedgerContext";
import { playTacticalSound } from "../../utils/sound";
import { todayKey } from "../../utils/date";
import { Badge, Button, Card, EmptyState, Field, Icon, IconButton, Input, Modal, Skeleton, Textarea, useConfirm, useToast } from "../ui";

interface LiveWorkoutStageProps {
  onWorkoutCompleted?: (res: CompleteWorkoutResponseDto) => void;
  onOpenHistory?: (exerciseName: string) => void;
}

export const LiveWorkoutStage: React.FC<LiveWorkoutStageProps> = ({
  onWorkoutCompleted,
  onOpenHistory,
}) => {
  const { soundEnabled } = useLedgerContext();
  const routine = useWorkoutRoutine(soundEnabled);
  const toast = useToast();
  const confirm = useConfirm();

  const [activeSession, setActiveSession] = useState<WorkoutSessionDetailDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [interruptedFound, setInterruptedFound] = useState<WorkoutSessionDetailDto | null>(null);

  // Form states for completing workout
  const [showFinishModal, setShowFinishModal] = useState<boolean>(false);
  const [sessionNotes, setSessionNotes] = useState<string>("");
  const [energyRating, setEnergyRating] = useState<number>(4);
  const [celebrationPrs, setCelebrationPrs] = useState<PersonalRecordItemDto[] | null>(null);

  // Add exercise modal
  const [showAddExercise, setShowAddExercise] = useState<boolean>(false);
  const [newExerciseName, setNewExerciseName] = useState<string>("");
  const allExercises = getAllAvailableExercises();

  // Load active session from server on mount for crash/reload recovery (TASK-4.2.3)
  const refreshActiveSession = useCallback(async () => {
    try {
      setLoading(true);
      const session = await fetchActiveWorkoutSessionApi();
      if (session) {
        setActiveSession(session);
        setInterruptedFound(null);
      } else {
        setActiveSession(null);
      }
    } catch {
      // Backend unavailable or offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshActiveSession();
  }, [refreshActiveSession]);

  // Start workout from routine or ad-hoc
  const handleStartWorkout = async (routineId?: string) => {
    playTacticalSound("start", soundEnabled);
    try {
      const res = await startWorkoutSessionApi({
        routine_id: routineId || undefined,
        work_date: todayKey(),
      });
      setActiveSession(res);
      setInterruptedFound(null);
    } catch (err) {
      toast.error("Could not start session.");
    }
  };

  // Log / Check off a set (TASK-4.2.1)
  const handleToggleSetComplete = async (
    exercise: WorkoutExerciseWithSetsDto,
    set: WorkoutSetDto,
    newWeight?: number,
    newReps?: number,
    newRpe?: number,
    isWarmup?: boolean,
  ) => {
    const isNowCompleted = !set.completed;
    playTacticalSound(isNowCompleted ? "complete" : "click", soundEnabled);

    const weightVal = newWeight !== undefined ? newWeight : (set.weight ?? 0);
    const repsVal = newReps !== undefined ? newReps : (set.reps ?? 10);
    const rpeVal = newRpe !== undefined ? newRpe : (set.rpe ?? 8.0);
    const warmupVal = isWarmup !== undefined ? isWarmup : set.is_warmup;

    try {
      const updatedSet = await logWorkoutSetApi({
        id: set.id,
        workout_exercise_id: exercise.id,
        set_number: set.set_number,
        weight: weightVal,
        reps: repsVal,
        rpe: rpeVal,
        is_warmup: warmupVal,
        completed: isNowCompleted,
      });

      // Update state locally
      setActiveSession((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: prev.exercises.map((ex) =>
            ex.id === exercise.id
              ? {
                  ...ex,
                  sets: ex.sets.map((s) => (s.id === set.id ? updatedSet : s)),
                }
              : ex,
          ),
        };
      });

      // If completing set, trigger resilient rest timer (TASK-4.2.2)
      if (isNowCompleted && !warmupVal) {
        routine.startRestTimer(90);
      }
    } catch (err) {
      toast.error("Could not update set.");
    }
  };

  // Add new set to exercise
  const handleAddSet = async (exercise: WorkoutExerciseWithSetsDto) => {
    playTacticalSound("click", soundEnabled);
    const nextSetNumber = exercise.sets.length + 1;
    const lastSet = exercise.sets[exercise.sets.length - 1];
    const defaultWeight = lastSet?.weight ?? 40;
    const defaultReps = lastSet?.reps ?? 10;
    const defaultRpe = lastSet?.rpe ?? 8.0;

    try {
      const newSet = await logWorkoutSetApi({
        workout_exercise_id: exercise.id,
        set_number: nextSetNumber,
        weight: defaultWeight,
        reps: defaultReps,
        rpe: defaultRpe,
        is_warmup: false,
        completed: false,
      });

      setActiveSession((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: prev.exercises.map((ex) =>
            ex.id === exercise.id
              ? {
                  ...ex,
                  sets: [...ex.sets, newSet],
                }
              : ex,
          ),
        };
      });
    } catch (err) {
      toast.error("Could not add set.");
    }
  };

  // Delete a set
  const handleDeleteSet = async (exerciseId: string, setId: string) => {
    playTacticalSound("click", soundEnabled);
    try {
      await deleteWorkoutSetApi(setId);
      setActiveSession((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: prev.exercises.map((ex) =>
            ex.id === exerciseId
              ? {
                  ...ex,
                  sets: ex.sets.filter((s) => s.id !== setId),
                }
              : ex,
          ),
        };
      });
    } catch (err) {
      toast.error("Could not delete set.");
    }
  };

  // Add exercise to active session
  const handleAddExerciseToSession = async () => {
    if (!activeSession || !newExerciseName.trim()) return;
    playTacticalSound("click", soundEnabled);
    try {
      const createdEx = await addWorkoutExerciseApi({
        session_id: activeSession.id,
        exercise_name: newExerciseName.trim(),
      });

      // Automatically add 3 initial planned sets
      const createdSets: WorkoutSetDto[] = [];
      for (let i = 1; i <= 3; i++) {
        const s = await logWorkoutSetApi({
          workout_exercise_id: createdEx.id,
          set_number: i,
          weight: 40,
          reps: 10,
          rpe: 8.0,
          is_warmup: false,
          completed: false,
        });
        createdSets.push(s);
      }
      createdEx.sets = createdSets;

      setActiveSession((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: [...prev.exercises, createdEx],
        };
      });

      setNewExerciseName("");
      setShowAddExercise(false);
    } catch (err) {
      toast.error("Could not add exercise.");
    }
  };

  // Complete entire workout session (TASK-4.3.1 PR detection)
  const handleFinishWorkout = async () => {
    if (!activeSession) return;
    playTacticalSound("complete", soundEnabled);
    try {
      const res = await completeWorkoutSessionApi(activeSession.id, {
        notes: sessionNotes,
        energy_rating: energyRating,
      });

      setShowFinishModal(false);
      setActiveSession(null);
      routine.stopRestTimer();

      if (res.new_prs && res.new_prs.length > 0) {
        setCelebrationPrs(res.new_prs);
      }

      if (onWorkoutCompleted) {
        onWorkoutCompleted(res);
      }
    } catch (err) {
      toast.error("Could not complete workout.");
    }
  };

  if (loading) {
    return (
      <div className="stack" aria-busy="true" aria-label="Loading workout">
        <Skeleton height={120} />
        <Skeleton height={200} />
      </div>
    );
  }

  // Not in a workout yet: show start launcher
  if (!activeSession) {
    return (
      <div className="stack">
        {celebrationPrs && (
          <Card
            pillar="train"
            title="New personal records"
            actions={
              <Button size="sm" variant="ghost" onClick={() => setCelebrationPrs(null)}>
                Dismiss
              </Button>
            }
          >
            <ul className="gym-pr-list">
              {celebrationPrs.map((pr) => (
                <li key={pr.exercise_name} className="gym-pr-list__item">
                  <span>
                    <Badge tone="train">PR</Badge> {pr.exercise_name}
                  </span>
                  <strong className="mono">
                    {pr.heaviest_weight} kg
                    {pr.estimated_1rm ? ` · 1RM ${pr.estimated_1rm.toFixed(1)} kg` : ""}
                  </strong>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card pillar="train">
          <EmptyState
            icon="dumbbell"
            title="Structured Real-Time Workout Logger"
            body="Track loads per set, see estimated 1RM progress and keep a rest timer running between sets."
            action={
              <div className="gym-launcher__actions">
                <Button size="lg" variant="primary" icon="play" onClick={() => handleStartWorkout()}>
                  Start Ad-Hoc Session
                </Button>
                <Button size="lg" icon="list" onClick={() => routine.engageRoutine()}>
                  Load program day ({routine.currentProgram.name})
                </Button>
              </div>
            }
          />
        </Card>
      </div>
    );
  }

  const updateLocalSet = (exerciseId: string, setId: string, patch: Partial<WorkoutSetDto>) => {
    setActiveSession((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        exercises: prev.exercises.map((ex) =>
          ex.id === exerciseId
            ? { ...ex, sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }
            : ex,
        ),
      };
    });
  };

  const handleRemoveExercise = async (exercise: WorkoutExerciseWithSetsDto) => {
    const ok = await confirm({
      title: `Remove ${exercise.exercise_name}?`,
      body: "Its sets will be deleted from this session.",
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deleteWorkoutExerciseApi(exercise.id);
      await refreshActiveSession();
    } catch {
      toast.error("Could not remove exercise.");
    }
  };

  // Active workout view
  return (
    <div className="stack">
      <RestTimer
        secondsLeft={routine.restSecondsLeft}
        totalSeconds={routine.restDurationTotal}
        onStop={routine.stopRestTimer}
        onAdjust={routine.adjustRestTimer}
      />

      <section className="gym-live-head" aria-label="Current workout">
        <div className="gym-live-head__title">
          <Badge tone="train" dot>
            Live
          </Badge>
          <h2>{activeSession.routine_name || "Ad-hoc session"}</h2>
        </div>
        <dl className="gym-live-head__stats">
          <div>
            <dt>Date</dt>
            <dd className="mono">{activeSession.work_date}</dd>
          </div>
          <div>
            <dt>Sets</dt>
            <dd className="mono">{activeSession.total_completed_sets}</dd>
          </div>
          <div>
            <dt>Volume</dt>
            <dd className="mono">{activeSession.total_volume.toLocaleString()} kg</dd>
          </div>
        </dl>
        <div className="gym-launcher__actions">
          <Button icon="plus" onClick={() => setShowAddExercise(true)}>
            Add exercise
          </Button>
          <Button variant="primary" icon="check" onClick={() => setShowFinishModal(true)}>
            Finish workout
          </Button>
        </div>
      </section>

      <div className="stack">
        {activeSession.exercises.map((exercise) => (
          <article key={exercise.id} className="gym-exercise">
            <header className="gym-exercise__head">
              <div className="gym-exercise__title">
                <h3 className="gym-exercise__name">{exercise.exercise_name}</h3>
              </div>
              <div className="gym-exercise__actions">
                {onOpenHistory && (
                  <IconButton
                    label={`History for ${exercise.exercise_name}`}
                    icon="chart"
                    onClick={() => onOpenHistory(exercise.exercise_name)}
                  />
                )}
                <IconButton
                  label={`Remove ${exercise.exercise_name}`}
                  icon="trash"
                  onClick={() => handleRemoveExercise(exercise)}
                />
              </div>
            </header>

            <div className="gym-exercise__sets">
              {exercise.sets.map((set) => (
                <div key={set.id} className={`gym-set ${set.completed ? "is-completed" : ""} ${set.is_warmup ? "is-warmup" : ""}`}>
                  <div className="gym-set__num mono">#{set.set_number}</div>

                  <label className="gym-set__field gym-set__field--weight">
                    <span className="gym-set__label">kg</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      aria-label={`Set ${set.set_number} weight in kg`}
                      className="gym-set__input mono"
                      value={set.weight ?? 0}
                      onChange={(e) => updateLocalSet(exercise.id, set.id, { weight: parseFloat(e.target.value) || 0 })}
                    />
                  </label>

                  <label className="gym-set__field gym-set__field--reps">
                    <span className="gym-set__label">Reps</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      aria-label={`Set ${set.set_number} reps`}
                      className="gym-set__input mono"
                      value={set.reps ?? 10}
                      onChange={(e) => updateLocalSet(exercise.id, set.id, { reps: parseInt(e.target.value, 10) || 0 })}
                    />
                  </label>

                  <button
                    type="button"
                    className={`gym-set__done ${set.completed ? "is-checked" : ""}`}
                    aria-pressed={set.completed}
                    onClick={() =>
                      handleToggleSetComplete(
                        exercise,
                        set,
                        set.weight ?? undefined,
                        set.reps ?? undefined,
                        set.rpe ?? undefined,
                      )
                    }
                  >
                    <Icon name="check" size={24} />
                    <span className="gym-set__done-text">{set.completed ? "Done" : "Mark Set"}</span>
                  </button>

                  <div className="gym-set__meta">
                    <label className="gym-set__rpe gym-set__rpe--select">
                      <span>RPE</span>
                      <select
                        aria-label={`Set ${set.set_number} RPE`}
                        value={set.rpe ?? 8.0}
                        onChange={(e) =>
                          handleToggleSetComplete(
                            exercise,
                            set,
                            set.weight ?? undefined,
                            set.reps ?? undefined,
                            parseFloat(e.target.value),
                          )
                        }
                      >
                        <option value="6.0">6 Light</option>
                        <option value="7.0">7 Three reps left</option>
                        <option value="7.5">7.5</option>
                        <option value="8.0">8 Two reps left</option>
                        <option value="8.5">8.5</option>
                        <option value="9.0">9 One rep left</option>
                        <option value="9.5">9.5</option>
                        <option value="10.0">10 Failure</option>
                      </select>
                    </label>
                    <label className="gym-set__warmup-check">
                      <input
                        type="checkbox"
                        checked={set.is_warmup}
                        onChange={(e) =>
                          handleToggleSetComplete(
                            exercise,
                            set,
                            set.weight ?? undefined,
                            set.reps ?? undefined,
                            set.rpe ?? undefined,
                            e.target.checked,
                          )
                        }
                      />
                      Warm-up
                    </label>
                    <IconButton
                      label={`Delete set ${set.set_number}`}
                      icon="trash"
                      size="sm"
                      onClick={() => handleDeleteSet(exercise.id, set.id)}
                    />
                  </div>
                </div>
              ))}
            </div>

            <Button block variant="secondary" icon="plus" onClick={() => handleAddSet(exercise)}>
              Add set
            </Button>
          </article>
        ))}
      </div>

      <Modal
        open={showAddExercise}
        onClose={() => setShowAddExercise(false)}
        title="Add exercise"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowAddExercise(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleAddExerciseToSession} disabled={!newExerciseName.trim()}>
              Add exercise
            </Button>
          </>
        }
      >
        <Field label="Choose a preset or enter a name">
          <Input
            list="exercises-list"
            data-autofocus
            value={newExerciseName}
            onChange={(e) => setNewExerciseName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddExerciseToSession();
              }
            }}
            placeholder="Barbell squat, Romanian deadlift"
          />
        </Field>
        <datalist id="exercises-list">
          {allExercises.map((e) => (
            <option key={e} value={e} />
          ))}
        </datalist>
      </Modal>

      <Modal
        open={showFinishModal}
        onClose={() => setShowFinishModal(false)}
        title="Finish workout"
        description="Save this session and check for new personal records."
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowFinishModal(false)}>
              Keep lifting
            </Button>
            <Button variant="primary" icon="check" onClick={handleFinishWorkout}>
              Save workout
            </Button>
          </>
        }
      >
        <div className="stack">
          <fieldset className="gym-rating">
            <legend>How did you feel?</legend>
            <div className="gym-rating__options">
              {[1, 2, 3, 4, 5].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  aria-pressed={energyRating === lvl}
                  className={`gym-rating__btn ${energyRating === lvl ? "is-selected" : ""}`}
                  onClick={() => setEnergyRating(lvl)}
                >
                  <strong className="mono">{lvl}</strong>
                </button>
              ))}
            </div>
          </fieldset>
          <Field label="Session notes (optional)">
            <Textarea
              rows={3}
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              placeholder="Fatigue, load progression, next targets"
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
};
