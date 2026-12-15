import React, { useState } from "react";
import { WorkoutSessionDetailDto } from "../../types/api";
import { formatLoad } from "../../utils/format";
import { Button, Field, Icon, Modal, Textarea } from "../ui";

interface FinishSessionModalProps {
  session: WorkoutSessionDetailDto;
  onCancel: () => void;
  onConfirm: (notes: string, energyRating: number) => Promise<void> | void;
  /** Elapsed workout time in seconds. */
  durationSec?: number;
  /** Sets in this session that beat a stored record. */
  prCount?: number;
}

const formatDuration = (sec: number): string => {
  const total = Math.max(0, Math.floor(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  return `${m}m`;
};

const RATING_LABELS = ["Drained", "Low", "Okay", "Good", "Great"];

export const FinishSessionModal: React.FC<FinishSessionModalProps> = ({
  session,
  onCancel,
  onConfirm,
  durationSec = 0,
  prCount = 0,
}) => {
  const [notes, setNotes] = useState(session.notes || "");
  const [energyRating, setEnergyRating] = useState<number>(4);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onConfirm(notes, energyRating);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={onCancel}
      title="Finish workout"
      description="Save this session and check for new personal records."
      disableOverlayClose={submitting}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel} disabled={submitting}>
            Keep lifting
          </Button>
          <Button type="submit" form="gym-finish-form" variant="primary" size="lg" icon="check" loading={submitting}>
            Save workout
          </Button>
        </>
      }
    >
      <form id="gym-finish-form" className="stack" onSubmit={handleSubmit}>
        <div className="gym-celebrate">
          <span className="gym-celebrate__badge" aria-hidden="true">
            <Icon name={prCount > 0 ? "flame" : "check"} size={28} />
          </span>
          <p className="gym-celebrate__line">
            {prCount > 0
              ? `${prCount} new personal record${prCount > 1 ? "s" : ""}. Strong session.`
              : "Session in the books. Nice work."}
          </p>
        </div>
        <dl className="gym-summary">
          <div>
            <dt>Time</dt>
            <dd className="num">{formatDuration(durationSec)}</dd>
          </div>
          <div>
            <dt>Volume</dt>
            <dd className="num">{formatLoad(session.total_volume)}</dd>
          </div>
          <div>
            <dt>Sets</dt>
            <dd className="num">{session.total_completed_sets}</dd>
          </div>
          <div>
            <dt>PRs</dt>
            <dd className={`num ${prCount > 0 ? "text-grad-train" : ""}`}>{prCount}</dd>
          </div>
        </dl>

        <fieldset className="gym-rating">
          <legend>How did you feel?</legend>
          <div className="gym-rating__options">
            {[1, 2, 3, 4, 5].map((rating) => (
              <button
                key={rating}
                type="button"
                aria-pressed={energyRating === rating}
                className={`gym-rating__btn ${energyRating === rating ? "is-selected" : ""}`}
                onClick={() => setEnergyRating(rating)}
              >
                <strong className="num">{rating}</strong>
                <span>{RATING_LABELS[rating - 1]}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <Field label="Session notes (optional)">
          <Textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="How did the lifts feel? Targets for next time?"
          />
        </Field>
      </form>
    </Modal>
  );
};
