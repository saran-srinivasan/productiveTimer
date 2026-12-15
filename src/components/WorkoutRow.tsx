import React from "react";
import { formatDistance, formatLoad } from "../utils/format";
import { WorkoutEntry } from "../types/ledger";
import { Badge, Icon, IconButton } from "./ui";

export interface WorkoutRowProps {
  workout: WorkoutEntry;
  onDelete: (id: string) => void;
  index?: number;
}

export function WorkoutRow({ workout, onDelete, index }: WorkoutRowProps) {
  const isCardio = workout.kind === "cardio";
  const formattedIndex = typeof index === "number" ? String(index + 1).padStart(2, "0") : null;

  const volume =
    workout.kind === "strength" ? (workout.sets || 0) * (workout.reps || 0) * (workout.weight || 0) : 0;

  return (
    <div className="gym-row">
      <span className={`gym-row__idx mono ${isCardio ? "is-cardio" : ""}`} aria-hidden="true">
        {formattedIndex ?? <Icon name={isCardio ? "flame" : "dumbbell"} size={14} />}
      </span>

      <div className="gym-row__main">
        <strong className="gym-row__title truncate">{workout.exercise}</strong>
        {workout.note ? (
          <span className="gym-row__note truncate" title={workout.note}>
            {workout.note}
          </span>
        ) : null}
      </div>

      <div className="gym-row__metrics">
        {!isCardio ? (
          <>
            {workout.sets != null && workout.reps != null ? (
              <span className="gym-row__metric mono">
                {workout.sets} × {workout.reps}
              </span>
            ) : null}
            <span className="gym-row__metric mono">
              {workout.weight != null ? `${workout.weight} kg` : "Bodyweight"}
            </span>
            {volume > 0 ? (
              <span
                className="gym-row__metric gym-row__metric--muted mono"
                title={`${workout.sets} sets × ${workout.reps} reps × ${workout.weight} kg`}
              >
                {formatLoad(volume)}
              </span>
            ) : null}
          </>
        ) : (
          <>
            {workout.durationMinutes != null ? (
              <span className="gym-row__metric mono">{workout.durationMinutes} min</span>
            ) : null}
            {workout.distance != null ? (
              <span className="gym-row__metric mono">{formatDistance(workout.distance)}</span>
            ) : null}
          </>
        )}
        {workout.intensity ? <Badge title="Intensity">{workout.intensity}</Badge> : null}
      </div>

      <IconButton
        label={`Delete ${workout.exercise}`}
        icon="trash"
        size="sm"
        onClick={() => onDelete(workout.id)}
      />
    </div>
  );
}
