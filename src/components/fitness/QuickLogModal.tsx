import React, { FormEvent } from "react";
import { intensityOptions, workoutPresets } from "../../constants";
import { WorkoutKind } from "../../types/ledger";
import { Button, Field, Input, Modal, Select, Tabs } from "../ui";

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
  const isStrength = workoutForm.workoutKind === "strength";
  const presets = workoutPresets[workoutForm.workoutKind];

  const handleSubmit = (e: FormEvent) => {
    addWorkout(e);
    onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Quick log"
      description="Add a workout without starting a live session."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="gym-quick-log" variant="primary" icon="check">
            Log entry
          </Button>
        </>
      }
    >
      <form id="gym-quick-log" className="stack" onSubmit={handleSubmit}>
        <Tabs<WorkoutKind>
          label="Workout type"
          value={workoutForm.workoutKind}
          onChange={workoutForm.setWorkoutKind}
          items={[
            { value: "strength", label: "Strength" },
            { value: "cardio", label: "Cardio" },
          ]}
        />

        <div className="gym-form-grid">
          <Field label="Date">
            <Input type="date" value={workoutForm.workoutDate} onChange={(e) => workoutForm.setWorkoutDate(e.target.value)} />
          </Field>
          <Field label="Intensity">
            <Select value={workoutForm.workoutIntensity} onChange={(e) => workoutForm.setWorkoutIntensity(e.target.value)}>
              {intensityOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Exercise or activity">
          <Select value={workoutForm.workoutExercise} onChange={(e) => workoutForm.setWorkoutExercise(e.target.value)}>
            {presets.map((ex) => (
              <option key={ex} value={ex}>
                {ex}
              </option>
            ))}
            <option value="Custom">Custom...</option>
          </Select>
        </Field>

        {workoutForm.workoutExercise === "Custom" && (
          <Field label="Custom name">
            <Input
              placeholder="Exercise name"
              value={workoutForm.customWorkoutExercise}
              onChange={(e) => workoutForm.setCustomWorkoutExercise(e.target.value)}
              required
            />
          </Field>
        )}

        {isStrength ? (
          <div className="gym-form-grid gym-form-grid--3">
            <Field label="Sets">
              <Input
                type="number"
                inputMode="numeric"
                enterKeyHint="done"
                min={1}
                className="mono"
                value={workoutForm.workoutSets}
                onChange={(e) => workoutForm.setWorkoutSets(e.target.value)}
              />
            </Field>
            <Field label="Reps">
              <Input
                type="number"
                inputMode="numeric"
                enterKeyHint="done"
                min={1}
                className="mono"
                value={workoutForm.workoutReps}
                onChange={(e) => workoutForm.setWorkoutReps(e.target.value)}
              />
            </Field>
            <Field label="Weight (kg)">
              <Input
                type="number"
                inputMode="decimal"
                enterKeyHint="done"
                step="0.5"
                min={0}
                className="mono"
                value={workoutForm.workoutWeight}
                onChange={(e) => workoutForm.setWorkoutWeight(e.target.value)}
              />
            </Field>
          </div>
        ) : (
          <div className="gym-form-grid">
            <Field label="Duration (min)">
              <Input
                type="number"
                inputMode="numeric"
                enterKeyHint="done"
                min={1}
                className="mono"
                value={workoutForm.cardioMinutes}
                onChange={(e) => workoutForm.setCardioMinutes(e.target.value)}
              />
            </Field>
            <Field label="Distance (km)">
              <Input
                type="number"
                inputMode="decimal"
                enterKeyHint="done"
                step="0.1"
                min={0}
                className="mono"
                value={workoutForm.cardioDistance}
                onChange={(e) => workoutForm.setCardioDistance(e.target.value)}
              />
            </Field>
          </div>
        )}

        <Field label="Note (optional)">
          <Input
            placeholder="Pace, feeling or cues"
            value={workoutForm.workoutNote}
            onChange={(e) => workoutForm.setWorkoutNote(e.target.value)}
          />
        </Field>
      </form>
    </Modal>
  );
};
