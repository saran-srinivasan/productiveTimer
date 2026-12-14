import React from "react";
import { PersonalRecordItemDto } from "../../types/api";

interface ExerciseProgressionCardProps {
  pr: PersonalRecordItemDto;
  onOpenHistory?: (exerciseName: string) => void;
}

export const ExerciseProgressionCard: React.FC<ExerciseProgressionCardProps> = ({
  pr,
  onOpenHistory,
}) => {
  return (
    <div
      role="article"
      aria-label={`PR card for ${pr.exercise_name}`}
      className="gym-pr-card"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
          <span style={{ fontSize: "1.1rem" }}>🏆</span>
          <h4
            style={{
              fontSize: "0.9rem",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {pr.exercise_name}
          </h4>
        </div>
        {onOpenHistory && (
          <button
            type="button"
            onClick={() => onOpenHistory(pr.exercise_name)}
            className="gym-btn gym-btn-sm"
          >
            Trend 📈
          </button>
        )}
      </div>

      <div className="gym-pr-metrics">
        <div className="gym-pr-metric-box">
          <span>Heaviest Load</span>
          <strong style={{ color: "var(--signal-green)" }}>
            {pr.heaviest_weight !== undefined && pr.heaviest_weight !== null
              ? `${pr.heaviest_weight} kg`
              : "—"}
          </strong>
        </div>

        <div className="gym-pr-metric-box">
          <span>Est. 1RM (Brzycki)</span>
          <strong style={{ color: "var(--phosphor-amber)" }}>
            {pr.estimated_1rm !== undefined && pr.estimated_1rm !== null
              ? `${pr.estimated_1rm.toFixed(1)} kg`
              : "—"}
          </strong>
        </div>

        <div className="gym-pr-metric-box">
          <span>Max Reps Set</span>
          <strong>
            {pr.max_reps !== undefined && pr.max_reps !== null ? `${pr.max_reps} reps` : "—"}
          </strong>
        </div>

        <div className="gym-pr-metric-box">
          <span>Max Set Volume</span>
          <strong style={{ color: "var(--chrono-cyan)" }}>
            {pr.max_volume_set !== undefined && pr.max_volume_set !== null
              ? `${pr.max_volume_set.toLocaleString()} kg`
              : "—"}
          </strong>
        </div>
      </div>
    </div>
  );
};
