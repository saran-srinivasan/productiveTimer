import React from "react";
import { WorkoutExerciseWithSetsDto, WorkoutSetDto } from "../../types/api";
import { SetRow } from "./SetRow";
import { formatLoad } from "../../utils/format";

interface ExerciseCardProps {
  exercise: WorkoutExerciseWithSetsDto;
  index: number;
  prevBenchmark?: string;
  onAddSet: () => void;
  onUpdateSet: (
    set: WorkoutSetDto,
    patch: Partial<Pick<WorkoutSetDto, "weight" | "reps" | "rpe" | "is_warmup" | "completed">>,
  ) => void;
  onDeleteSet: (setId: string) => void;
  onRemoveExercise: () => void;
  onOpenHistory?: (exerciseName: string) => void;
}

export const ExerciseCard: React.FC<ExerciseCardProps> = ({
  exercise,
  index,
  prevBenchmark,
  onAddSet,
  onUpdateSet,
  onDeleteSet,
  onRemoveExercise,
  onOpenHistory,
}) => {
  const completedSets = exercise.sets.filter((s) => s.completed).length;
  const workingVolume = exercise.sets.reduce((acc, s) => {
    if (!s.completed || s.is_warmup) return acc;
    return acc + (s.weight ?? 0) * (s.reps ?? 0);
  }, 0);

  return (
    <article className="gym-exercise-card">
      <div className="gym-exercise-header">
        <div className="gym-exercise-title-group">
          <span className="gym-exercise-idx">{String(index + 1).padStart(2, "0")}</span>
          <div>
            <h3 className="gym-exercise-name">{exercise.exercise_name}</h3>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "var(--ink-secondary)" }}>
              {completedSets}/{exercise.sets.length} sets done
              {workingVolume > 0 ? ` · ${formatLoad(workingVolume)} vol` : ""}
            </div>
          </div>
        </div>

        <div className="gym-exercise-actions">
          {onOpenHistory && (
            <button
              type="button"
              className="gym-btn gym-btn-sm"
              onClick={() => onOpenHistory(exercise.exercise_name)}
              title="View progression & 1RM trend"
            >
              📈 Trend
            </button>
          )}
          <button
            type="button"
            className="gym-btn gym-btn-danger gym-btn-sm"
            onClick={onRemoveExercise}
            title="Remove exercise from session"
          >
            Remove
          </button>
        </div>
      </div>

      <div className="gym-set-table-head">
        <span style={{ textAlign: "center" }}>Set</span>
        <span>Prev</span>
        <span style={{ textAlign: "center" }}>kg</span>
        <span style={{ textAlign: "center" }}>Reps</span>
        <span style={{ textAlign: "center" }}>RPE</span>
        <span style={{ textAlign: "center" }}>Type</span>
        <span style={{ textAlign: "center" }}>Done</span>
        <span />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {exercise.sets.map((s) => (
          <SetRow
            key={s.id}
            set={s}
            prevBenchmark={prevBenchmark}
            onUpdate={(patch) => onUpdateSet(s, patch)}
            onDelete={() => onDeleteSet(s.id)}
          />
        ))}
      </div>

      <div className="gym-exercise-footer">
        <button type="button" className="gym-btn gym-btn-sm" onClick={onAddSet}>
          + Add Set
        </button>
      </div>
    </article>
  );
};
