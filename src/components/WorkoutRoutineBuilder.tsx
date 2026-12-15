import React, { useState } from "react";
import { WorkoutProgram, ProgramScheduleDay, ProgramExercise } from "../types/workoutPrograms";
import { Badge, Button, Card, EmptyState, Field, IconButton, Input, Select, Tabs } from "./ui";

interface WorkoutRoutineBuilderProps {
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
  onEngageRoutine: () => void;
  hasActiveRoutine: boolean;
}

export function WorkoutRoutineBuilder({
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
  onEngageRoutine,
  hasActiveRoutine,
}: WorkoutRoutineBuilderProps) {
  const [addMode, setAddMode] = useState<"dropdown" | "custom">("dropdown");
  const [selectedDropdownExercise, setSelectedDropdownExercise] = useState("");
  const [newExerciseName, setNewExerciseName] = useState("");
  const [newExerciseSets, setNewExerciseSets] = useState(3);
  const [newExerciseReps, setNewExerciseReps] = useState("8-12");
  const [newExerciseRest, setNewExerciseRest] = useState(90);

  const handleAddExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = addMode === "dropdown" ? selectedDropdownExercise : newExerciseName.trim();
    if (!finalName) return;
    addExerciseToRoutine(finalName, newExerciseSets, newExerciseReps, newExerciseRest);
    setNewExerciseName("");
    setSelectedDropdownExercise("");
  };

  return (
    <Card
      pillar="train"
      title="Routine builder"
      actions={<Badge tone="train">{currentProgram.goal.replace(/_/g, " ")}</Badge>}
    >
      <div className="gym-form-grid">
        <Field label="Program split">
          <Select
            value={selectedProgramId}
            onChange={(e) => {
              setSelectedProgramId(e.target.value);
              const p = programs.find((prog) => prog.id === e.target.value);
              const firstTraining = p?.schedule.find((d) => d.status === "training");
              if (firstTraining) setSelectedDayNumber(firstTraining.day);
            }}
          >
            {programs.map((prog) => (
              <option key={prog.id} value={prog.id}>
                {prog.name} ({prog.days_per_week} days/week, {prog.experience})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Day and focus">
          <Select value={selectedDayNumber} onChange={(e) => setSelectedDayNumber(Number(e.target.value))}>
            {trainingDays.map((d) => (
              <option key={d.day} value={d.day}>
                Day {d.day}: {d.name} {Array.isArray(d.focus) ? `(${d.focus.join(", ")})` : ""}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="gym-routine-list">
        {customExercises.length ? (
          customExercises.map((exercise, idx) => (
            <div key={`${exercise.name}-${idx}`} className="gym-routine-item">
              <span className="gym-routine-item__idx mono">{String(idx + 1).padStart(2, "0")}</span>
              <div className="gym-routine-item__name">
                <strong>{exercise.name}</strong>
                {exercise.rest_sec ? <span className="muted">Rest {exercise.rest_sec}s</span> : null}
              </div>
              <div className="gym-stepper" role="group" aria-label={`Sets for ${exercise.name}`}>
                <IconButton label="Fewer sets" icon="chevron-down" size="sm" onClick={() => updateExerciseSets(idx, exercise.sets - 1)} />
                <span className="gym-stepper__value mono">{exercise.sets}</span>
                <IconButton label="More sets" icon="chevron-up" size="sm" onClick={() => updateExerciseSets(idx, exercise.sets + 1)} />
              </div>
              <Input
                className="gym-routine-item__reps mono"
                aria-label={`Reps for ${exercise.name}`}
                value={exercise.reps}
                onChange={(e) => updateExerciseReps(idx, e.target.value)}
              />
              <IconButton label={`Remove ${exercise.name}`} icon="trash" size="sm" onClick={() => removeExercise(idx)} />
            </div>
          ))
        ) : (
          <EmptyState compact icon="dumbbell" title="No exercises yet" body="Add one below or pick another day." />
        )}
      </div>

      <form onSubmit={handleAddExercise} className="gym-add-form">
        <Tabs<"dropdown" | "custom">
          size="sm"
          label="Exercise source"
          value={addMode}
          onChange={setAddMode}
          items={[
            { value: "dropdown", label: "From list" },
            { value: "custom", label: "Custom name" },
          ]}
        />
        <div className="gym-add-form__fields">
          {addMode === "dropdown" ? (
            <Select
              aria-label="Exercise"
              value={selectedDropdownExercise}
              onChange={(e) => setSelectedDropdownExercise(e.target.value)}
              required
            >
              <option value="">Choose an exercise</option>
              {allAvailableExercises.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </Select>
          ) : (
            <Input
              aria-label="Custom exercise name"
              placeholder="Exercise name"
              value={newExerciseName}
              onChange={(e) => setNewExerciseName(e.target.value)}
              required
            />
          )}
          <Input
            type="number"
            min="1"
            aria-label="Target sets"
            title="Target sets"
            value={newExerciseSets}
            onChange={(e) => setNewExerciseSets(Number(e.target.value))}
          />
          <Input
            aria-label="Target reps"
            title="Target reps, for example 8-12"
            value={newExerciseReps}
            onChange={(e) => setNewExerciseReps(e.target.value)}
          />
          <Input
            type="number"
            min="30"
            step="15"
            aria-label="Rest seconds"
            title="Rest seconds"
            value={newExerciseRest}
            onChange={(e) => setNewExerciseRest(Number(e.target.value))}
          />
          <Button type="submit" icon="plus">
            Add
          </Button>
        </div>
      </form>

      <div className="gym-builder-foot">
        <span className="muted">
          {hasActiveRoutine ? "A session is already running." : "Ready to train? Load this day into the live tracker."}
        </span>
        <Button variant="primary" icon="play" onClick={onEngageRoutine}>
          Start {currentDay.name}
        </Button>
      </div>
    </Card>
  );
}
