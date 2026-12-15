import React, { useState } from "react";
import { WorkoutExerciseWithSetsDto, WorkoutSetDto } from "../../types/api";
import { SetRow } from "./SetRow";
import { formatLoad } from "../../utils/format";
import { Button, Icon, IconButton, useConfirm } from "../ui";

interface ExerciseCardProps {
  exercise: WorkoutExerciseWithSetsDto;
  index: number;
  prevBenchmark?: string;
  /** Heaviest stored weight for this exercise; completed sets above it are flagged as PRs. */
  prWeight?: number;
  /** The exercise the lifter is working on right now. */
  isCurrent?: boolean;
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
  prWeight,
  isCurrent,
  onAddSet,
  onUpdateSet,
  onDeleteSet,
  onRemoveExercise,
  onOpenHistory,
}) => {
  const confirm = useConfirm();
  const completedSets = exercise.sets.filter((s) => s.completed).length;
  const allDone = exercise.sets.length > 0 && completedSets === exercise.sets.length;
  // Finished exercises start collapsed so the next lift sits at the top of the screen.
  const [expanded, setExpanded] = useState(!allDone);
  const workingVolume = exercise.sets.reduce((acc, s) => {
    if (!s.completed || s.is_warmup) return acc;
    return acc + (s.weight ?? 0) * (s.reps ?? 0);
  }, 0);
  const showSets = expanded || !allDone;

  const handleRemove = async () => {
    if (completedSets > 0) {
      const ok = await confirm({
        title: `Remove ${exercise.exercise_name}?`,
        body: "Its logged sets will be lost.",
        confirmLabel: "Remove",
        tone: "danger",
      });
      if (!ok) return;
    }
    onRemoveExercise();
  };

  return (
    <article className={`gym-exercise ${allDone ? "is-done" : ""} ${isCurrent ? "is-current" : ""}`}>
      <header className="gym-exercise__head">
        <h3 className="gym-exercise__h">
        <button
          type="button"
          className="gym-exercise__toggle"
          aria-expanded={showSets}
          disabled={!allDone}
          onClick={() => setExpanded((v) => !v)}
        >
          <span className="gym-exercise__idx num">{allDone ? <Icon name="check" size={16} /> : index + 1}</span>
          <span className="gym-exercise__title">
            <span className="gym-exercise__name">{exercise.exercise_name}</span>
            <span className="gym-exercise__sub">
              <span className="num">
                {completedSets}/{exercise.sets.length}
              </span>{" "}
              sets
              {workingVolume > 0 ? ` · ${formatLoad(workingVolume)}` : ""}
            </span>
          </span>
        </button>
        </h3>
        <div className="gym-exercise__actions">
          {onOpenHistory && (
            <IconButton
              label={`Trend for ${exercise.exercise_name}`}
              icon="chart"
              title="View progression and 1RM trend"
              onClick={() => onOpenHistory(exercise.exercise_name)}
            />
          )}
          <IconButton
            label={`Remove ${exercise.exercise_name}`}
            icon="trash"
            title="Remove exercise from session"
            onClick={handleRemove}
          />
        </div>
      </header>

      {showSets && (
        <>
          <div className="gym-exercise__sets">
            {exercise.sets.map((s) => (
              <SetRow
                key={s.id}
                set={s}
                prevBenchmark={prevBenchmark}
                isPr={
                  !s.is_warmup && prWeight != null && prWeight > 0 && (s.weight ?? 0) > prWeight
                }
                onUpdate={(patch) => onUpdateSet(s, patch)}
                onDelete={() => onDeleteSet(s.id)}
              />
            ))}
          </div>

          <Button block variant="secondary" icon="plus" size="lg" onClick={onAddSet}>
            Add set
          </Button>
        </>
      )}
    </article>
  );
};
