import React, { useState } from "react";
import { WorkoutProgram, ProgramScheduleDay, ProgramExercise } from "../../types/workoutPrograms";
import { StartSessionSeedExercise } from "../../hooks/useActiveWorkoutSession";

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
  const [selectedDropdown, setSelectedDropdown] = useState("");
  const [customName, setCustomName] = useState("");
  const [newSets, setNewSets] = useState(3);
  const [newReps, setNewReps] = useState("8-12");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customName.trim() || selectedDropdown;
    if (!name) return;
    addExerciseToRoutine(name, newSets, newReps, 90);
    setCustomName("");
    setSelectedDropdown("");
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
    <div className="gym-routines-layout">
      {/* Left Rail: Program Splits */}
      <aside className="gym-panel" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div>
          <p className="eyebrow">TRAINING ARCHITECT</p>
          <h3 style={{ marginTop: "4px" }}>Program Splits</h3>
        </div>

        <div className="gym-program-list">
          {programs.map((prog) => {
            const isSelected = prog.id === selectedProgramId;
            return (
              <button
                key={prog.id}
                type="button"
                className={`gym-program-item ${isSelected ? "is-selected" : ""}`}
                onClick={() => {
                  setSelectedProgramId(prog.id);
                  const first = prog.schedule.find((d) => d.status === "training");
                  if (first) setSelectedDayNumber(first.day);
                }}
              >
                <strong style={{ fontSize: "0.88rem" }}>{prog.name}</strong>
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.7rem",
                    color: isSelected ? "var(--volt-lime)" : "var(--ink-secondary)",
                  }}
                >
                  {prog.days_per_week}D/WK · {prog.experience.toUpperCase()} · {prog.goal.replace(/_/g, " ").toUpperCase()}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Pane: Day Editor */}
      <div className="gym-panel" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
          <div>
            <p className="eyebrow">{currentProgram.name}</p>
            <h3 style={{ marginTop: "4px" }}>{currentDay.focus}</h3>
          </div>
          <button
            type="button"
            className="gym-btn gym-btn-primary"
            onClick={handleLaunch}
            disabled={customExercises.length === 0}
          >
            🚀 Start This Workout ({customExercises.length} lifts)
          </button>
        </div>

        {/* Day Pills */}
        <div className="gym-day-pills">
          {trainingDays.map((d) => (
            <button
              key={d.day}
              type="button"
              className={`gym-day-pill ${d.day === selectedDayNumber ? "is-selected" : ""}`}
              onClick={() => setSelectedDayNumber(d.day)}
            >
              Day {d.day}: {d.focus}
            </button>
          ))}
        </div>

        {/* Editable Exercise List */}
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {customExercises.map((ex, idx) => (
            <div
              key={`${ex.name}-${idx}`}
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px",
                padding: "10px 12px",
                background: "var(--panel-recessed)",
                border: "1px solid var(--milled-border)",
                borderRadius: "var(--radius-sm)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: "180px", flex: 1 }}>
                <span className="gym-exercise-idx">{String(idx + 1).padStart(2, "0")}</span>
                <strong style={{ fontSize: "0.9rem" }}>{ex.name}</strong>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", fontFamily: "var(--font-mono)", color: "var(--ink-secondary)" }}>
                  Sets
                  <input
                    type="number"
                    min={1}
                    max={12}
                    className="gym-set-input"
                    style={{ width: "60px" }}
                    value={ex.sets}
                    onChange={(e) => updateExerciseSets(idx, Math.max(1, Number(e.target.value) || 1))}
                  />
                </label>

                <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", fontFamily: "var(--font-mono)", color: "var(--ink-secondary)" }}>
                  Reps
                  <input
                    type="text"
                    className="gym-set-input"
                    style={{ width: "74px" }}
                    value={ex.reps}
                    onChange={(e) => updateExerciseReps(idx, e.target.value)}
                  />
                </label>

                <button
                  type="button"
                  className="gym-icon-btn"
                  aria-label={`Remove ${ex.name}`}
                  onClick={() => removeExercise(idx)}
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Add Exercise to Day */}
        <form onSubmit={handleAdd} className="gym-routine-add-form">
          <select
            className="gym-select"
            value={selectedDropdown}
            onChange={(e) => setSelectedDropdown(e.target.value)}
          >
            <option value="">Pick preset exercise...</option>
            {allAvailableExercises.map((ex) => (
              <option key={ex} value={ex}>
                {ex}
              </option>
            ))}
          </select>

          <input
            type="text"
            className="gym-input"
            placeholder="Or custom exercise..."
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
          />

          <input
            type="number"
            min={1}
            className="gym-input"
            value={newSets}
            onChange={(e) => setNewSets(Math.max(1, Number(e.target.value) || 1))}
            title="Target sets"
          />

          <input
            type="text"
            className="gym-input"
            value={newReps}
            onChange={(e) => setNewReps(e.target.value)}
            title="Target reps"
          />

          <button type="submit" className="gym-btn gym-btn-orange">
            + Add
          </button>
        </form>
      </div>
    </div>
  );
};
