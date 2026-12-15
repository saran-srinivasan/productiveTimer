import React, { FormEvent, useState } from "react";
import { formatLoad } from "../utils/format";
import { StatTile, Tabs, useConfirm, useToast } from "./ui";
import { WorkoutEntry, WorkoutKind, WorkoutStats } from "../types/ledger";
import { useWorkoutRoutine } from "../hooks/useWorkoutRoutine";
import { useLedgerContext } from "../context/LedgerContext";
import { useAuth } from "../context/AuthContext";
import { BatchWorkoutEntryInput } from "../hooks/useWorkoutForm";
import { useActiveWorkoutSession } from "../hooks/useActiveWorkoutSession";
import { useWorkoutPrs } from "../hooks/useWorkoutPrs";
import { ActiveSessionView } from "./fitness/ActiveSessionView";
import { RoutinesView } from "./fitness/RoutinesView";
import { HistoryAndPrsView } from "./fitness/HistoryAndPrsView";
import { BodyWeightView } from "./fitness/BodyWeightView";
import { ExerciseHistoryModal } from "./fitness/ExerciseHistoryModal";
import { QuickLogModal } from "./fitness/QuickLogModal";
import { useBodyWeight } from "../hooks/useBodyWeight";

type TrainingTab = "active" | "routines" | "history" | "weight";

export interface SetDetail {
  id: string;
  setNumber: number;
  weight: number;
  reps: number;
  completed: boolean;
}

interface WorkoutSectionProps {
  addWorkout: (e: FormEvent) => void;
  addWorkoutEntries?: (
    entries: BatchWorkoutEntryInput[],
    date?: string,
  ) => void;
  deleteWorkout: (id: string) => void;
  recentWorkouts: WorkoutEntry[];
  workoutForm: {
    workoutKind: WorkoutKind;
    workoutDate: string;
    workoutExercise: string;
    customWorkoutExercise: string;
    workoutSets: number | string;
    workoutReps: number | string;
    workoutWeight: number | string;
    cardioMinutes: number | string;
    cardioDistance: number | string;
    workoutIntensity: string;
    workoutNote: string;
    setWorkoutKind: (k: WorkoutKind) => void;
    setWorkoutDate: (d: string) => void;
    setWorkoutExercise: (e: string) => void;
    setCustomWorkoutExercise: (e: string) => void;
    setWorkoutSets: (s: number | string) => void;
    setWorkoutReps: (r: number | string) => void;
    setWorkoutWeight: (w: number | string) => void;
    setCardioMinutes: (m: number | string) => void;
    setCardioDistance: (d: number | string) => void;
    setWorkoutIntensity: (i: string) => void;
    setWorkoutNote: (n: string) => void;
    adjustWeight: (d: number) => void;
    adjustSets: (d: number) => void;
    adjustReps: (d: number) => void;
    adjustCardioMinutes: (d: number) => void;
  };
  workoutStats: WorkoutStats;
}

export function WorkoutSection({
  addWorkout,
  addWorkoutEntries,
  deleteWorkout,
  recentWorkouts,
  workoutForm,
  workoutStats,
}: WorkoutSectionProps) {
  const { soundEnabled } = useLedgerContext();
  const { isAuthenticated } = useAuth();
  const routine = useWorkoutRoutine(soundEnabled);
  const toast = useToast();
  const confirm = useConfirm();

  const [activeTab, setActiveTab] = useState<TrainingTab>("active");
  const [activeHistoryExercise, setActiveHistoryExercise] = useState<string | null>(null);
  const [showQuickLog, setShowQuickLog] = useState(false);

  const prsHook = useWorkoutPrs(isAuthenticated, recentWorkouts);
  const bodyWeight = useBodyWeight(soundEnabled);

  const sessionHook = useActiveWorkoutSession({
    isAuthenticated,
    soundEnabled,
    recentWorkouts,
    onSessionCompleted: (completedSession) => {
      prsHook.refreshPrs();
      toast.success("Workout saved.");
      if (addWorkoutEntries && completedSession.exercises.length > 0) {
        const batch: BatchWorkoutEntryInput[] = [];
        for (const ex of completedSession.exercises) {
          const workingSets = ex.sets.filter((s) => s.completed && !s.is_warmup);
          if (workingSets.length === 0) continue;
          const maxWeight = Math.max(...workingSets.map((s) => Number(s.weight ?? 0)));
          const avgReps = Math.max(
            1,
            Math.round(
              workingSets.reduce((sum, s) => sum + Number(s.reps ?? 0), 0) / workingSets.length,
            ),
          );
          batch.push({
            kind: "strength",
            exercise: ex.exercise_name,
            sets: workingSets.length,
            reps: avgReps,
            weight: maxWeight,
            intensity: "hard",
            note: completedSession.routine_name || completedSession.notes || "",
          });
        }
        if (batch.length > 0) {
          addWorkoutEntries(batch, completedSession.work_date);
        }
      }
    },
  });

  const handleDeleteWorkout = async (id: string) => {
    const ok = await confirm({
      title: "Delete this entry?",
      body: "It will be removed from your training history.",
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    deleteWorkout(id);
    toast.success("Entry deleted.");
  };

  const handleAddWorkout = (e: FormEvent) => {
    addWorkout(e);
    toast.success("Workout logged.");
  };

  const handleTabChange = (next: TrainingTab) => {
    setActiveTab(next);
    if (next === "history") prsHook.refreshPrs();
  };

  return (
    <div className="gym-shell">
      {activeTab === "history" && (
        <div className="gym-stats">
          <StatTile pillar="train" label="Volume today" value={formatLoad(workoutStats.todayStrengthVolume)} />
          <StatTile
            pillar="train"
            label="Top load today"
            value={workoutStats.todayMaxWeight ? `${workoutStats.todayMaxWeight} kg` : "0 kg"}
          />
          <StatTile pillar="train" label="Cardio today" value={`${workoutStats.todayCardioMinutes} min`} />
          <StatTile pillar="train" label="Entries this week" value={workoutStats.weekEntries} />
        </div>
      )}

      <div className="gym-nav">
        <Tabs<TrainingTab>
          label="Training views"
          value={activeTab}
          onChange={handleTabChange}
          items={[
            { value: "active", label: sessionHook.activeSession ? "Live" : "Log" },
            { value: "routines", label: "Routines" },
            { value: "history", label: "History & PRs" },
            { value: "weight", label: "Body weight" },
          ]}
        />
      </div>

      {activeTab === "active" && (
        <ActiveSessionView
          activeSession={sessionHook.activeSession}
          loading={sessionHook.loading}
          celebrationPrs={sessionHook.celebrationPrs}
          onDismissCelebrationPrs={sessionHook.dismissCelebrationPrs}
          recentWorkouts={recentWorkouts}
          restSecondsLeft={routine.restSecondsLeft}
          restDurationTotal={routine.restDurationTotal}
          onStartRest={routine.startRestTimer}
          onStopRest={routine.stopRestTimer}
          onAdjustRest={routine.adjustRestTimer}
          onStartSession={sessionHook.startSession}
          onAddExercise={sessionHook.addExercise}
          onRemoveExercise={sessionHook.removeExercise}
          onAddSet={sessionHook.addSet}
          onUpdateSet={sessionHook.updateSet}
          onDeleteSet={sessionHook.removeSet}
          onCompleteSession={sessionHook.completeSession}
          onDiscardSession={sessionHook.discardSession}
          onOpenHistory={(ex) => setActiveHistoryExercise(ex)}
          onOpenQuickLog={() => setShowQuickLog(true)}
          onGoToRoutines={() => setActiveTab("routines")}
          onGoToHistory={() => handleTabChange("history")}
          prs={prsHook.prs}
        />
      )}

      {activeTab === "routines" && (
        <RoutinesView
          programs={routine.programs}
          selectedProgramId={routine.selectedProgramId}
          setSelectedProgramId={routine.setSelectedProgramId}
          selectedDayNumber={routine.selectedDayNumber}
          setSelectedDayNumber={routine.setSelectedDayNumber}
          currentProgram={routine.currentProgram}
          currentDay={routine.currentDay}
          trainingDays={routine.trainingDays}
          customExercises={routine.customExercises}
          allAvailableExercises={routine.allAvailableExercises}
          updateExerciseSets={routine.updateExerciseSets}
          updateExerciseReps={routine.updateExerciseReps}
          removeExercise={routine.removeExercise}
          addExerciseToRoutine={routine.addExerciseToRoutine}
          onStartRoutineSession={async (routineName, exercises) => {
            await sessionHook.startSession({ routineName, exercises });
            setActiveTab("active");
          }}
        />
      )}

      {activeTab === "history" && (
        <HistoryAndPrsView
          prs={prsHook.prs}
          prsLoading={prsHook.loading}
          onRefreshPrs={prsHook.refreshPrs}
          recentWorkouts={recentWorkouts}
          onDeleteWorkout={handleDeleteWorkout}
          onOpenHistory={(ex) => setActiveHistoryExercise(ex)}
          onOpenQuickLog={() => setShowQuickLog(true)}
        />
      )}

      {activeTab === "weight" && (
        <BodyWeightView
          entriesAsc={bodyWeight.entriesAsc}
          entriesDesc={bodyWeight.entriesDesc}
          stats={bodyWeight.stats}
          targetWeight={bodyWeight.targetWeight}
          setTargetWeight={bodyWeight.setTargetWeight}
          unit={bodyWeight.unit}
          setUnit={bodyWeight.setUnit}
          logWeight={bodyWeight.logWeight}
          deleteWeight={bodyWeight.deleteWeight}
        />
      )}

      {activeHistoryExercise && (
        <ExerciseHistoryModal
          exerciseName={activeHistoryExercise}
          recentWorkouts={recentWorkouts}
          onClose={() => setActiveHistoryExercise(null)}
        />
      )}

      <QuickLogModal
        isOpen={showQuickLog}
        onClose={() => setShowQuickLog(false)}
        addWorkout={handleAddWorkout}
        workoutForm={workoutForm}
      />
    </div>
  );
}
