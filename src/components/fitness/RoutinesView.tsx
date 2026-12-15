import React, { useState } from "react";
import { WorkoutProgram, ProgramScheduleDay, ProgramExercise } from "../../types/workoutPrograms";
import { StartSessionSeedExercise } from "../../hooks/useActiveWorkoutSession";
import { Badge, Button, Card, Chip, EmptyState, Field, IconButton, Input, Modal, Select, useToast } from "../ui";

interface RoutinesViewProps {
  programs: WorkoutProgram[];
  selectedProgramId: string;
  setSelectedProgramId: (id: string) => void;
  selectedDayNumber: number;
  setSelectedDayNumber: (day: number) => void;
  currentProgram: WorkoutProgram;
  currentDay: ProgramScheduleDay;
  trainingDays: ProgramScheduleDay[];
  customExercises: ProgramExercise[];
  allAvailableExercises: string[];
  updateExerciseSets: (index: number, sets: number) => void;
  updateExerciseReps: (index: number, reps: string) => void;
  removeExercise: (index: number) => void;
  addExerciseToRoutine: (name: string, sets?: number, reps?: string, rest_sec?: number) => void;
  onStartRoutineSession: (routineName: string, exercises: StartSessionSeedExercise[]) => void;
}

export const RoutinesView: React.FC<RoutinesViewProps> = ({
  programs,
  selectedProgramId,
  setSelectedProgramId,
  selectedDayNumber,
  setSelectedDayNumber,
  currentProgram,
  currentDay,
  trainingDays,
  customExercises,
  allAvailableExercises,
  updateExerciseSets,
  updateExerciseReps,
  removeExercise,
  addExerciseToRoutine,
  onStartRoutineSession,
}) => {
  const toast = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [selectedDropdown, setSelectedDropdown] = useState("");
  const [customName, setCustomName] = useState("");
  const [newSets, setNewSets] = useState(3);
  const [newReps, setNewReps] = useState("8-12");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customName.trim() || selectedDropdown;
    if (!name) return;
    addExerciseToRoutine(name, newSets, newReps, 90);
    toast.success(`${name} added to routine.`);
    setCustomName("");
    setSelectedDropdown("");
    setShowAdd(false);
  };

  const handleLaunch = () => {
    const seeds: StartSessionSeedExercise[] = customExercises.map((ex) => {
      const parsedReps = parseInt(String(ex.reps).split("-")[0], 10);
      return {
        name: ex.name,
        targetSets: ex.sets || 3,
        targetReps: Number.isFinite(parsedReps) && parsedReps > 0 ? parsedReps : 10,
      };
    });
    onStartRoutineSession(`${currentProgram.name} · ${currentDay.focus}`, seeds);
  };

  return (
    <div className="gym-routines">
      <Card title="Program splits" as="aside">
        <div className="gym-program-list">
          {programs.map((prog) => {
            const isSelected = prog.id === selectedProgramId;
            return (
              <button
                key={prog.id}
                type="button"
                aria-pressed={isSelected}
                className={`gym-program ${isSelected ? "is-selected" : ""}`}
                onClick={() => {
                  setSelectedProgramId(prog.id);
                  const first = prog.schedule.find((d) => d.status === "training");
                  if (first) setSelectedDayNumber(first.day);
                }}
              >
                <strong>{prog.name}</strong>
                <span className="muted">
                  {prog.days_per_week} days/week · {prog.experience} · {prog.goal.replace(/_/g, " ")}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card
        pillar="train"
        title={currentDay.focus}
        actions={<Badge tone="train">{currentProgram.name}</Badge>}
      >
        <div className="stack">
          <div className="gym-day-chips" role="group" aria-label="Training day">
            {trainingDays.map((d) => (
              <Chip
                key={d.day}
                tone="train"
                selected={d.day === selectedDayNumber}
                onClick={() => setSelectedDayNumber(d.day)}
              >
                Day {d.day}: {d.focus}
              </Chip>
            ))}
          </div>

          <div className="gym-routine-list">
            {customExercises.length === 0 ? (
              <EmptyState compact icon="dumbbell" title="No exercises for this day" body="Add one to build the routine." />
            ) : (
              customExercises.map((ex, idx) => (
                <div key={`${ex.name}-${idx}`} className="gym-routine-item">
                  <span className="gym-routine-item__idx mono">{String(idx + 1).padStart(2, "0")}</span>
                  <div className="gym-routine-item__name">
                    <strong>{ex.name}</strong>
                  </div>
                  <label className="gym-routine-item__field">
                    <span>Sets</span>
                    <Input
                      type="number"
                      inputMode="numeric"
                      enterKeyHint="done"
                      min={1}
                      max={12}
                      className="mono"
                      value={ex.sets}
                      onChange={(e) => updateExerciseSets(idx, Math.max(1, Number(e.target.value) || 1))}
                    />
                  </label>
                  <label className="gym-routine-item__field">
                    <span>Reps</span>
                    <Input
                      className="mono"
                      value={ex.reps}
                      onChange={(e) => updateExerciseReps(idx, e.target.value)}
                    />
                  </label>
                  <IconButton label={`Remove ${ex.name}`} icon="trash" onClick={() => removeExercise(idx)} />
                </div>
              ))
            )}
          </div>

          <div className="gym-routines__actions">
            <Button icon="plus" onClick={() => setShowAdd(true)}>
              Add exercise
            </Button>
            <Button
              variant="primary"
              icon="play"
              onClick={handleLaunch}
              disabled={customExercises.length === 0}
            >
              Start this workout ({customExercises.length} lifts)
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Add exercise"
        description={`Adds to ${currentDay.focus}.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowAdd(false)}>
              Cancel
            </Button>
            <Button type="submit" form="gym-routine-add" variant="primary" icon="plus">
              Add
            </Button>
          </>
        }
      >
        <form id="gym-routine-add" onSubmit={handleAdd} className="stack">
          <Field label="Preset exercise">
            <Select data-autofocus value={selectedDropdown} onChange={(e) => setSelectedDropdown(e.target.value)}>
              <option value="">Choose a preset</option>
              {allAvailableExercises.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Or custom exercise">
            <Input placeholder="Exercise name" value={customName} onChange={(e) => setCustomName(e.target.value)} />
          </Field>
          <div className="gym-form-grid">
            <Field label="Target sets">
              <Input
                type="number"
                inputMode="numeric"
                enterKeyHint="done"
                min={1}
                value={newSets}
                onChange={(e) => setNewSets(Math.max(1, Number(e.target.value) || 1))}
              />
            </Field>
            <Field label="Target reps">
              <Input value={newReps} onChange={(e) => setNewReps(e.target.value)} />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
};
