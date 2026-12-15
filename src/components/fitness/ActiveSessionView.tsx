import React, { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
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
import { formatYearMonthDay, parseTimestamp } from "../../utils/date";
import { useWakeLock } from "./useWakeLock";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Icon,
  Input,
  Modal,
  Select,
  Skeleton,
  StatTile,
  useConfirm,
  useToast,
} from "../ui";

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
  /** Stored personal records; used to flag PR sets during a live workout. */
  prs?: PersonalRecordItemDto[];
  onGoToHistory?: () => void;
}

const REST_PREF_KEY = "focus-ledger-rest-pref-sec";
const REST_CHOICES = [60, 90, 120, 180];

const readRestPref = (): number => {
  try {
    const n = Number(localStorage.getItem(REST_PREF_KEY));
    return REST_CHOICES.includes(n) ? n : 90;
  } catch {
    return 90;
  }
};

const formatDay = (key: string): string => {
  const [y, m, d] = key.split("-").map(Number);
  if (!y || !m || !d) return key;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
};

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
  prs = [],
  onGoToHistory,
}) => {
  const [selectedProgramId, setSelectedProgramId] = useState(workoutProgramsData[0]?.id || "ppl_6_day");
  const [selectedDayNum, setSelectedDayNum] = useState<number | null>(null);
  const [showPicker, setShowPicker] = useState(false);

  const [exerciseSearch, setExerciseSearch] = useState("");
  const [customExerciseInput, setCustomExerciseInput] = useState("");
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [starting, setStarting] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();
  const [elapsedSec, setElapsedSec] = useState(0);
  const [restPref, setRestPref] = useState<number>(readRestPref);
  const [restFlash, setRestFlash] = useState(false);
  const prevRest = useRef<number | null>(null);
  const restSkipped = useRef(false);

  const allExercises = useMemo(() => getAllAvailableExercises(), []);

  // Keep the screen awake for the whole live workout (no-op where unsupported).
  useWakeLock(Boolean(activeSession));

  const currentProgram = useMemo(
    () => workoutProgramsData.find((p) => p.id === selectedProgramId) || workoutProgramsData[0],
    [selectedProgramId],
  );

  const trainingDays = useMemo(
    () => currentProgram.schedule.filter((d) => d.status === "training"),
    [currentProgram],
  );

  const sessionDayCount = useMemo(() => {
    const dates = new Set<string>();
    for (const w of recentWorkouts) if (w.kind === "strength") dates.add(w.date);
    return dates.size;
  }, [recentWorkouts]);

  // Suggest today's routine (7-day programs follow the weekday), else rotate by sessions logged.
  const suggestedDay = useMemo(() => {
    if (trainingDays.length === 0) return undefined;
    if (currentProgram.schedule.length === 7) {
      const weekday = ((new Date().getDay() + 6) % 7) + 1;
      for (let i = 0; i < 7; i++) {
        const n = ((weekday - 1 + i) % 7) + 1;
        const d = currentProgram.schedule.find((x) => x.day === n);
        if (d?.status === "training") return d;
      }
    }
    return trainingDays[sessionDayCount % trainingDays.length];
  }, [currentProgram, trainingDays, sessionDayCount]);

  const currentDay = useMemo(
    () => (selectedDayNum != null ? trainingDays.find((d) => d.day === selectedDayNum) : undefined) ?? suggestedDay,
    [trainingDays, selectedDayNum, suggestedDay],
  );

  // Live session elapsed timer, computed from the start timestamp so it survives reloads and backgrounding.
  useEffect(() => {
    if (!activeSession?.started_at) {
      setElapsedSec(0);
      return;
    }
    const startMs = parseTimestamp(activeSession.started_at).getTime();
    const tick = () => {
      setElapsedSec(Number.isFinite(startMs) ? Math.max(0, Math.floor((Date.now() - startMs) / 1000)) : 0);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [activeSession?.started_at]);

  // Rest finished on its own (not skipped): flash the dock so it is noticed mid-set.
  useEffect(() => {
    const prev = prevRest.current;
    prevRest.current = restSecondsLeft;
    if (restSecondsLeft != null && restSecondsLeft > 0) {
      setRestFlash(false);
    } else if (prev != null && prev > 0 && restSecondsLeft == null) {
      if (restSkipped.current) restSkipped.current = false;
      else setRestFlash(true);
    }
  }, [restSecondsLeft]);

  useEffect(() => {
    if (!restFlash) return undefined;
    const t = window.setTimeout(() => setRestFlash(false), 6000);
    return () => window.clearTimeout(t);
  }, [restFlash]);

  const prWeightByName = useMemo(() => {
    const map = new Map<string, number>();
    for (const pr of prs) {
      if (pr.heaviest_weight != null) map.set(pr.exercise_name.trim().toLowerCase(), pr.heaviest_weight);
    }
    return map;
  }, [prs]);

  // Lookup last benchmark for each exercise from recentWorkouts
  const getPrevBenchmark = (exerciseName: string): string | undefined => {
    const norm = exerciseName.trim().toLowerCase();
    const match = recentWorkouts.find(
      (w) => w.kind === "strength" && w.exercise.trim().toLowerCase() === norm,
    );
    if (!match) return undefined;
    const wPart = match.weight != null ? `${match.weight}` : "BW";
    const rPart = match.reps != null ? ` × ${match.reps}` : "";
    return `${wPart}${rPart}`;
  };

  const filteredExercises = useMemo(() => {
    const q = exerciseSearch.trim().toLowerCase();
    if (!q) return allExercises.slice(0, 12);
    return allExercises.filter((ex) => ex.toLowerCase().includes(q)).slice(0, 16);
  }, [allExercises, exerciseSearch]);

  const weekStats = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 6);
    const cutoffKey = formatYearMonthDay(cutoff);
    const dates = new Set<string>();
    let volume = 0;
    for (const w of recentWorkouts) {
      if (w.date < cutoffKey) continue;
      dates.add(w.date);
      if (w.kind === "strength") volume += (w.sets || 0) * (w.reps || 0) * (w.weight || 0);
    }
    return { sessions: dates.size, volume };
  }, [recentWorkouts]);

  const recentDays = useMemo(() => {
    const groups = new Map<string, WorkoutEntry[]>();
    for (const w of recentWorkouts) {
      const list = groups.get(w.date) ?? [];
      list.push(w);
      groups.set(w.date, list);
    }
    return Array.from(groups.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 4);
  }, [recentWorkouts]);

  // Exercises in the live session that contain a set above the stored record.
  const sessionPrCount = useMemo(() => {
    if (!activeSession) return 0;
    let count = 0;
    for (const ex of activeSession.exercises) {
      const prW = prWeightByName.get(ex.exercise_name.trim().toLowerCase());
      if (!prW || prW <= 0) continue;
      if (ex.sets.some((s) => s.completed && !s.is_warmup && (s.weight ?? 0) > prW)) count += 1;
    }
    return count;
  }, [activeSession, prWeightByName]);

  const handleStopRest = () => {
    if (restSecondsLeft != null && restSecondsLeft > 0) restSkipped.current = true;
    setRestFlash(false);
    onStopRest();
  };

  const pickRest = (sec: number) => {
    setRestPref(sec);
    try {
      localStorage.setItem(REST_PREF_KEY, String(sec));
    } catch {
      // ignore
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

  const handleAddExercise = async (name: string) => {
    await onAddExercise(name, 3, 10);
    toast.success(`${name} added.`);
  };

  // IDLE / LAUNCHER STATE
  if (!activeSession) {
    const dayExercises = currentDay?.exercises ?? [];

    const launch = async (options: Parameters<typeof onStartSession>[0]) => {
      setStarting(true);
      try {
        await onStartSession(options);
        toast.success("Workout started.");
      } finally {
        setStarting(false);
      }
    };

    const handleStartProgramDay = () => {
      const seeds: StartSessionSeedExercise[] = dayExercises.map((ex) => {
        const parsedReps = parseInt(String(ex.reps).split("-")[0], 10);
        return {
          name: ex.name,
          targetSets: ex.sets || 3,
          targetReps: Number.isFinite(parsedReps) && parsedReps > 0 ? parsedReps : 10,
        };
      });
      launch({
        routineName: `${currentProgram.name} · ${currentDay?.name || "Training day"}`,
        exercises: seeds,
      });
    };

    return (
      <div className="stack gym-home">
        {celebrationPrs && celebrationPrs.length > 0 && (
          <Card
            pillar="train"
            title={`${celebrationPrs.length} new personal record${celebrationPrs.length > 1 ? "s" : ""}`}
            actions={
              <Button size="sm" variant="ghost" onClick={onDismissCelebrationPrs}>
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
                  <strong className="num gym-pr-list__val">
                    {pr.heaviest_weight != null ? `${pr.heaviest_weight} kg` : "-"}
                    {pr.estimated_1rm != null ? ` · ~${pr.estimated_1rm.toFixed(1)} 1RM` : ""}
                  </strong>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card hero pillar="train" className="gym-hero">
          <p className="gym-hero__eyebrow">Up next</p>
          <h2 className="gym-hero__title display">{currentDay?.name || "Free session"}</h2>
          <p className="gym-hero__sub">
            {currentProgram.name}
            {dayExercises.length > 0 ? ` · ${dayExercises.length} lifts` : ""}
          </p>
          {dayExercises.length > 0 && (
            <ul className="gym-hero__chips" aria-label="Lifts in this workout">
              {dayExercises.slice(0, 5).map((ex, i) => (
                <li key={`${ex.name}-${i}`} className="gym-hero__chip">
                  {ex.name}
                </li>
              ))}
              {dayExercises.length > 5 && <li className="gym-hero__chip gym-hero__chip--more">+{dayExercises.length - 5}</li>}
            </ul>
          )}
          <div className="gym-hero__actions">
            <Button
              size="lg"
              variant="primary"
              pillar="train"
              icon="play"
              block
              loading={starting}
              disabled={dayExercises.length === 0}
              onClick={handleStartProgramDay}
            >
              Start workout
            </Button>
            <div className="gym-hero__secondary">
              <Button size="lg" icon="plus" disabled={starting} onClick={() => launch({ routineName: "Empty workout" })}>
                Empty workout
              </Button>
              <Button size="lg" variant="ghost" icon="settings" aria-expanded={showPicker} onClick={() => setShowPicker((v) => !v)}>
                Change
              </Button>
            </div>
          </div>

          {showPicker && (
            <div className="gym-form-grid gym-hero__picker">
              <Field label="Program split">
                <Select
                  value={selectedProgramId}
                  onChange={(e) => {
                    setSelectedProgramId(e.target.value);
                    setSelectedDayNum(null);
                  }}
                >
                  {workoutProgramsData.map((prog) => (
                    <option key={prog.id} value={prog.id}>
                      {prog.name} ({prog.days_per_week} days/week)
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Day">
                <Select value={currentDay?.day ?? 1} onChange={(e) => setSelectedDayNum(Number(e.target.value))}>
                  {trainingDays.map((d) => (
                    <option key={d.day} value={d.day}>
                      Day {d.day}: {d.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          )}
        </Card>

        <div className="gym-week" aria-label="This week">
          <StatTile pillar="train" label="Sessions" value={<span className="num">{weekStats.sessions}</span>} hint="last 7 days" />
          <StatTile pillar="train" label="Volume" value={<span className="num">{formatLoad(weekStats.volume)}</span>} hint="last 7 days" />
          <StatTile pillar="train" label="PRs" value={<span className="num">{prs.length}</span>} hint="records held" />
        </div>

        <section className="stack stack--sm" aria-label="Recent workouts">
          <div className="gym-section-head">
            <h3 className="gym-section-head__title">Recent workouts</h3>
            {onGoToHistory && recentDays.length > 0 && (
              <Button size="sm" variant="ghost" onClick={onGoToHistory}>
                All history
              </Button>
            )}
          </div>
          {recentDays.length === 0 ? (
            <p className="muted">No workouts yet. Your first session will show up here.</p>
          ) : (
            <ul className="gym-recent">
              {recentDays.map(([dateKey, entries]) => {
                const vol = entries.reduce(
                  (sum, w) => (w.kind === "strength" ? sum + (w.sets || 0) * (w.reps || 0) * (w.weight || 0) : sum),
                  0,
                );
                return (
                  <li key={dateKey} className="gym-recent__item">
                    <div className="gym-recent__main">
                      <strong>{formatDay(dateKey)}</strong>
                      <span className="gym-recent__names truncate">
                        {entries
                          .slice(0, 3)
                          .map((e) => e.exercise)
                          .join(", ")}
                        {entries.length > 3 ? ` +${entries.length - 3}` : ""}
                      </span>
                    </div>
                    <span className="num gym-recent__vol">{vol > 0
                        ? formatLoad(vol)
                        : `${entries.reduce((sum, w) => sum + (Number(w.durationMinutes) || 0), 0)} min`}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="gym-quick">
          <Button block icon="plus" onClick={onOpenQuickLog}>
            Quick log
          </Button>
          <Button block variant="ghost" icon="edit" onClick={onGoToRoutines}>
            Edit routines
          </Button>
        </div>
      </div>
    );
  }

  const handleDiscard = async () => {
    const ok = await confirm({
      title: "Discard this workout?",
      body: "All sets logged in this session will be lost.",
      confirmLabel: "Discard",
      tone: "danger",
    });
    if (!ok) return;
    await onDiscardSession();
    toast.success("Workout discarded.");
  };

  const totalSets = activeSession.exercises.reduce((n, ex) => n + ex.sets.length, 0);
  const currentIdx = activeSession.exercises.findIndex((ex) => ex.sets.some((s) => !s.completed));
  const restRunning = restSecondsLeft != null && restSecondsLeft > 0;
  const setsPct = totalSets > 0 ? Math.round((activeSession.total_completed_sets / totalSets) * 100) : 0;

  // ACTIVE SESSION
  return (
    <div className="stack gym-live">
      <section className="gym-live-head" aria-label="Current workout" style={{ "--pct": `${setsPct}%` } as React.CSSProperties}>
        <div className="gym-live-head__title">
          <span className="gym-live-head__dot" aria-hidden="true" />
          <div className="gym-live-head__text">
            <h2>{activeSession.routine_name || "Workout"}</h2>
            <span className="gym-live-head__sub">
              <span className="num">{activeSession.total_completed_sets}</span>/<span className="num">{totalSets}</span> sets ·{" "}
              <span className="num">{formatLoad(activeSession.total_volume)}</span>
            </span>
          </div>
        </div>
        <div className="gym-live-head__time num" aria-label="Elapsed time">
          {formatClock(elapsedSec).replace(/^00:/, "")}
        </div>
        <Button variant="primary" pillar="train" icon="check" onClick={() => setShowFinishModal(true)}>
          Finish
        </Button>
        <div className="gym-live-head__bar" aria-hidden="true" />
      </section>

      <div className="gym-restpref" role="group" aria-label="Rest length after each set">
        <span className="gym-restpref__label">
          <Icon name="timer" size={14} /> Rest
        </span>
        {REST_CHOICES.map((sec) => (
          <button
            key={sec}
            type="button"
            className={`gym-restpref__chip ${restPref === sec ? "is-selected" : ""}`}
            aria-pressed={restPref === sec}
            onClick={() => pickRest(sec)}
          >
            <span className="num">{sec}</span>s
          </button>
        ))}
      </div>

      <div className="gym-active-main">
        {activeSession.exercises.length === 0 ? (
          <EmptyState
            icon="dumbbell"
            title="No exercises yet"
            body="Add your first exercise to start logging sets."
            action={
              <Button variant="primary" icon="plus" onClick={() => setShowAddExercise(true)}>
                Add exercise
              </Button>
            }
          />
        ) : (
          activeSession.exercises.map((exercise, idx) => (
            <ExerciseCard
              key={exercise.id}
              exercise={exercise}
              index={idx}
              isCurrent={idx === currentIdx}
              prevBenchmark={getPrevBenchmark(exercise.exercise_name)}
              prWeight={prWeightByName.get(exercise.exercise_name.trim().toLowerCase())}
              onAddSet={() => onAddSet(exercise.id)}
              onUpdateSet={(s, patch) => {
                onUpdateSet(exercise.id, s, patch);
                if (patch.completed === true) {
                  onStartRest(restPref);
                } else if (patch.completed === false) {
                  handleStopRest();
                }
              }}
              onDeleteSet={(setId) => onDeleteSet(exercise.id, setId)}
              onRemoveExercise={() => onRemoveExercise(exercise.id)}
              onOpenHistory={onOpenHistory}
            />
          ))
        )}
        {activeSession.exercises.length > 0 && (
          <Button block size="lg" icon="plus" onClick={() => setShowAddExercise(true)}>
            Add exercise
          </Button>
        )}
        <Button variant="ghost" icon="trash" className="gym-discard" onClick={handleDiscard}>
          Discard workout
        </Button>
      </div>

      {(restRunning || restFlash) &&
        typeof document !== "undefined" &&
        createPortal(
          <div className={`gym-restdock ${restFlash && !restRunning ? "is-flash" : ""}`}>
            <RestTimer
              secondsLeft={restSecondsLeft}
              totalSeconds={restDurationTotal}
              finished={restFlash}
              onStop={handleStopRest}
              onAdjust={onAdjustRest}
            />
          </div>,
          document.body,
        )}

      <Modal
        open={showAddExercise}
        onClose={() => setShowAddExercise(false)}
        title="Add exercise"
        size="md"
      >
        <div className="stack">
          <Field label="Search exercises">
            <Input
              type="search"
              data-autofocus
              placeholder="Search"
              value={exerciseSearch}
              onChange={(e) => setExerciseSearch(e.target.value)}
            />
          </Field>
          <div className="gym-picker">
            {filteredExercises.length === 0 ? (
              <p className="muted">No match. Add it as a custom exercise below.</p>
            ) : (
              filteredExercises.map((ex) => (
                <button key={ex} type="button" className="gym-picker__item" onClick={() => handleAddExercise(ex)}>
                  <Icon name="plus" size={14} /> {ex}
                </button>
              ))
            )}
          </div>
          <form
            className="gym-inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              const name = customExerciseInput.trim();
              if (!name) return;
              handleAddExercise(name);
              setCustomExerciseInput("");
            }}
          >
            <Input
              aria-label="Custom exercise name"
              placeholder="Custom exercise"
              enterKeyHint="done"
              value={customExerciseInput}
              onChange={(e) => setCustomExerciseInput(e.target.value)}
            />
            <Button type="submit" variant="primary" disabled={!customExerciseInput.trim()}>
              Add
            </Button>
          </form>
        </div>
      </Modal>

      {showFinishModal && (
        <FinishSessionModal
          session={activeSession}
          durationSec={elapsedSec}
          prCount={sessionPrCount}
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
