import React from "react";
import { PersonalRecordItemDto } from "../../types/api";
import { Badge, Button } from "../ui";

interface ExerciseProgressionCardProps {
  pr: PersonalRecordItemDto;
  onOpenHistory?: (exerciseName: string) => void;
}

const has = (v: number | null | undefined): v is number => v !== undefined && v !== null;

export const ExerciseProgressionCard: React.FC<ExerciseProgressionCardProps> = ({ pr, onOpenHistory }) => {
  return (
    <div role="article" aria-label={`PR card for ${pr.exercise_name}`} className="gym-pr-card">
      <div className="gym-pr-card__head">
        <h4 className="gym-pr-card__name truncate">{pr.exercise_name}</h4>
        <Badge tone="train">PR</Badge>
      </div>

      <dl className="gym-pr-card__metrics">
        <div>
          <dt>Heaviest</dt>
          <dd className="mono">{has(pr.heaviest_weight) ? `${pr.heaviest_weight} kg` : "-"}</dd>
        </div>
        <div>
          <dt>Est. 1RM</dt>
          <dd className="mono">{has(pr.estimated_1rm) ? `${pr.estimated_1rm.toFixed(1)} kg` : "-"}</dd>
        </div>
        <div>
          <dt>Most reps</dt>
          <dd className="mono">{has(pr.max_reps) ? `${pr.max_reps} reps` : "-"}</dd>
        </div>
        <div>
          <dt>Best set volume</dt>
          <dd className="mono">{has(pr.max_volume_set) ? `${pr.max_volume_set.toLocaleString()} kg` : "-"}</dd>
        </div>
      </dl>

      {onOpenHistory && (
        <Button size="sm" variant="secondary" icon="chart" onClick={() => onOpenHistory(pr.exercise_name)}>
          Trend
        </Button>
      )}
    </div>
  );
};
