import React from "react";
import { WorkoutSetDto } from "../../types/api";

interface SetRowProps {
  set: WorkoutSetDto;
  prevBenchmark?: string;
  onUpdate: (
    patch: Partial<Pick<WorkoutSetDto, "weight" | "reps" | "rpe" | "is_warmup" | "completed">>,
  ) => void;
  onDelete: () => void;
}

export const SetRow: React.FC<SetRowProps> = ({
  set,
  prevBenchmark,
  onUpdate,
  onDelete,
}) => {
  return (
    <div
      className={`gym-set-row ${set.completed ? "is-completed" : ""} ${set.is_warmup ? "is-warmup" : ""}`}
    >
      <div className="gym-set-num">
        {set.is_warmup ? "W" : `#${set.set_number}`}
      </div>

      <div className="gym-set-prev" title={prevBenchmark || "No prior benchmark"}>
        {prevBenchmark || "—"}
      </div>

      <div className="gym-set-weight-cell">
        <span className="gym-mobile-label">kg</span>
        <input
          type="number"
          inputMode="decimal"
          step="0.5"
          min="0"
          aria-label={`Set ${set.set_number} weight in kg`}
          className="gym-set-input"
          value={set.weight ?? ""}
          placeholder="kg"
          onChange={(e) => {
            const val = e.target.value === "" ? 0 : Math.max(0, Number(e.target.value));
            onUpdate({ weight: val });
          }}
        />
      </div>

      <div className="gym-set-reps-cell">
        <span className="gym-mobile-label">Reps</span>
        <input
          type="number"
          inputMode="numeric"
          step="1"
          min="0"
          aria-label={`Set ${set.set_number} reps`}
          className="gym-set-input"
          value={set.reps ?? ""}
          placeholder="reps"
          onChange={(e) => {
            const val = e.target.value === "" ? 0 : Math.max(0, Math.round(Number(e.target.value)));
            onUpdate({ reps: val });
          }}
        />
      </div>

      <div className="gym-set-rpe-cell">
        <span className="gym-mobile-label">RPE</span>
        <input
          type="number"
          inputMode="decimal"
          step="0.5"
          min="1"
          max="10"
          aria-label={`Set ${set.set_number} RPE`}
          className="gym-set-input"
          value={set.rpe ?? ""}
          placeholder="RPE"
          onChange={(e) => {
            const raw = e.target.value === "" ? null : Math.min(10, Math.max(1, Number(e.target.value)));
            onUpdate({ rpe: raw });
          }}
        />
      </div>

      <div className="gym-set-row-subactions">
        <button
          type="button"
          className={`gym-warmup-btn ${set.is_warmup ? "is-active" : ""}`}
          title="Toggle warmup set (excluded from working tonnage)"
          onClick={() => onUpdate({ is_warmup: !set.is_warmup })}
        >
          {set.is_warmup ? "WRM" : "WRK"}
        </button>

        <button
          type="button"
          className={`gym-check-btn ${set.completed ? "is-checked" : ""}`}
          aria-label={set.completed ? `Mark set ${set.set_number} incomplete` : `Complete set ${set.set_number}`}
          onClick={() => onUpdate({ completed: !set.completed })}
        >
          ✓
        </button>

        <button
          type="button"
          className="gym-icon-btn"
          aria-label={`Delete set ${set.set_number}`}
          title="Delete set"
          onClick={onDelete}
        >
          ✕
        </button>
      </div>
    </div>
  );
};
