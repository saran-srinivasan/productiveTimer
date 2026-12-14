import React, { useState } from "react";
import { WorkoutSessionDetailDto } from "../../types/api";
import { formatLoad } from "../../utils/format";

interface FinishSessionModalProps {
  session: WorkoutSessionDetailDto;
  onCancel: () => void;
  onConfirm: (notes: string, energyRating: number) => Promise<void> | void;
}

export const FinishSessionModal: React.FC<FinishSessionModalProps> = ({
  session,
  onCancel,
  onConfirm,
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
    <div className="gym-modal-backdrop" role="dialog" aria-modal="true" aria-label="Complete Workout">
      <form className="gym-modal-card" onSubmit={handleSubmit}>
        <div className="gym-modal-head">
          <div>
            <p className="eyebrow">SESSION DEBRIEF</p>
            <h3>Complete Workout</h3>
          </div>
          <button
            type="button"
            className="gym-icon-btn"
            onClick={onCancel}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <div className="gym-modal-body">
          <div className="gym-scoreboard" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <div className="gym-stat-pill">
              <span>Exercises</span>
              <strong>{session.exercises.length}</strong>
            </div>
            <div className="gym-stat-pill is-accent">
              <span>Sets Done</span>
              <strong>{session.total_completed_sets}</strong>
            </div>
            <div className="gym-stat-pill is-orange">
              <span>Tonnage</span>
              <strong>{formatLoad(session.total_volume)}</strong>
            </div>
          </div>

          <div className="gym-field-label">
            <span>Energy / Readiness Rating</span>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "6px" }}>
              {[1, 2, 3, 4, 5].map((rating) => (
                <button
                  key={rating}
                  type="button"
                  onClick={() => setEnergyRating(rating)}
                  className={`gym-btn ${energyRating === rating ? "gym-btn-primary" : ""}`}
                  style={{ padding: "0 4px" }}
                >
                  {rating} ★
                </button>
              ))}
            </div>
          </div>

          <label className="gym-field-label">
            <span>Session Notes (optional)</span>
            <textarea
              className="gym-textarea"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="How did the lifts feel? Any PRs, pain points, or next-session targets?"
            />
          </label>
        </div>

        <div className="gym-modal-foot">
          <button type="button" className="gym-btn" onClick={onCancel} disabled={submitting}>
            Keep Lifting
          </button>
          <button type="submit" className="gym-btn gym-btn-green" disabled={submitting}>
            {submitting ? "Saving..." : "✓ Log & Finish"}
          </button>
        </div>
      </form>
    </div>
  );
};
