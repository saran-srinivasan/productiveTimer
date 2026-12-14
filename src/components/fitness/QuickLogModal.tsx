import React, { FormEvent } from "react";
import { intensityOptions, workoutPresets } from "../../constants";
import { WorkoutKind } from "../../types/ledger";

interface QuickLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  addWorkout: (e: FormEvent) => void;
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
  };
}

export const QuickLogModal: React.FC<QuickLogModalProps> = ({
  isOpen,
  onClose,
  addWorkout,
  workoutForm,
}) => {
  if (!isOpen) return null;

  const isStrength = workoutForm.workoutKind === "strength";
  const presets = workoutPresets[workoutForm.workoutKind];

  const handleSubmit = (e: FormEvent) => {
    addWorkout(e);
    onClose();
  };

  return (
    <div className="gym-modal-backdrop" role="dialog" aria-modal="true" aria-label="Quick Log Workout">
      <form className="gym-modal-card" onSubmit={handleSubmit}>
        <div className="gym-modal-head">
          <div>
            <p className="eyebrow">FAST ENTRY</p>
            <h3>+ Quick Log Workout</h3>
          </div>
          <button type="button" className="gym-icon-btn" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        <div className="gym-modal-body">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <button
              type="button"
              className={`gym-btn ${isStrength ? "gym-btn-primary" : ""}`}
              onClick={() => workoutForm.setWorkoutKind("strength")}
            >
              🏋️ Strength
            </button>
            <button
              type="button"
              className={`gym-btn ${!isStrength ? "gym-btn-orange" : ""}`}
              onClick={() => workoutForm.setWorkoutKind("cardio")}
            >
              ⚡ Cardio
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <label className="gym-field-label">
              <span>Date</span>
              <input
                type="date"
                className="gym-input"
                value={workoutForm.workoutDate}
                onChange={(e) => workoutForm.setWorkoutDate(e.target.value)}
              />
            </label>

            <label className="gym-field-label">
              <span>Intensity</span>
              <select
                className="gym-select"
                value={workoutForm.workoutIntensity}
                onChange={(e) => workoutForm.setWorkoutIntensity(e.target.value)}
              >
                {intensityOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="gym-field-label">
            <span>Exercise / Activity</span>
            <select
              className="gym-select"
              value={workoutForm.workoutExercise}
              onChange={(e) => workoutForm.setWorkoutExercise(e.target.value)}
            >
              {presets.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
              <option value="Custom">Custom...</option>
            </select>
          </label>

          {workoutForm.workoutExercise === "Custom" && (
            <label className="gym-field-label">
              <span>Custom Name</span>
              <input
                type="text"
                className="gym-input"
                placeholder="Enter exercise name..."
                value={workoutForm.customWorkoutExercise}
                onChange={(e) => workoutForm.setCustomWorkoutExercise(e.target.value)}
                required
              />
            </label>
          )}

          {isStrength ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px" }}>
              <label className="gym-field-label">
                <span>Sets</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  className="gym-input"
                  value={workoutForm.workoutSets}
                  onChange={(e) => workoutForm.setWorkoutSets(e.target.value)}
                />
              </label>
              <label className="gym-field-label">
                <span>Reps</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  className="gym-input"
                  value={workoutForm.workoutReps}
                  onChange={(e) => workoutForm.setWorkoutReps(e.target.value)}
                />
              </label>
              <label className="gym-field-label">
                <span>Weight (kg)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min={0}
                  className="gym-input"
                  value={workoutForm.workoutWeight}
                  onChange={(e) => workoutForm.setWorkoutWeight(e.target.value)}
                />
              </label>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <label className="gym-field-label">
                <span>Duration (min)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  className="gym-input"
                  value={workoutForm.cardioMinutes}
                  onChange={(e) => workoutForm.setCardioMinutes(e.target.value)}
                />
              </label>
              <label className="gym-field-label">
                <span>Distance (km)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={0}
                  className="gym-input"
                  value={workoutForm.cardioDistance}
                  onChange={(e) => workoutForm.setCardioDistance(e.target.value)}
                />
              </label>
            </div>
          )}

          <label className="gym-field-label">
            <span>Note (optional)</span>
            <input
              type="text"
              className="gym-input"
              placeholder="Pace, feeling, or cues..."
              value={workoutForm.workoutNote}
              onChange={(e) => workoutForm.setWorkoutNote(e.target.value)}
            />
          </label>
        </div>

        <div className="gym-modal-foot">
          <button type="button" className="gym-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="gym-btn gym-btn-primary">
            ✓ Log Entry
          </button>
        </div>
      </form>
    </div>
  );
};
