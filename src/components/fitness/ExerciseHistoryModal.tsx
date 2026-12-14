import React, { useEffect, useState } from "react";
import { ExerciseProgressionDataDto, ExerciseHistoryPointDto } from "../../types/api";
import { fetchExerciseProgressionApi } from "../../apiClient";
import { WorkoutEntry } from "../../types/ledger";

interface ExerciseHistoryModalProps {
  exerciseName: string;
  recentWorkouts?: WorkoutEntry[];
  onClose: () => void;
}

export const ExerciseHistoryModal: React.FC<ExerciseHistoryModalProps> = ({
  exerciseName,
  recentWorkouts = [],
  onClose,
}) => {
  const [data, setData] = useState<ExerciseProgressionDataDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeMetric, setActiveMetric] = useState<"weight" | "estimated_1rm" | "volume">("estimated_1rm");
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const res = await fetchExerciseProgressionApi(exerciseName);
        if (active) setData(res);
      } catch {
        // Build local fallback from recentWorkouts
        if (!active) return;
        const norm = exerciseName.trim().toLowerCase();
        const matching = recentWorkouts
          .filter((w) => w.kind === "strength" && w.exercise.trim().toLowerCase() === norm)
          .slice()
          .sort((a, b) => a.date.localeCompare(b.date));

        const history: ExerciseHistoryPointDto[] = matching.map((w) => {
          const weight = Number(w.weight || 0);
          const reps = Number(w.reps || 0);
          const e1rm = reps > 0 ? weight * (36 / (37 - Math.min(reps, 36))) : weight;
          return {
            work_date: w.date,
            set_number: 1,
            weight,
            reps,
            estimated_1rm: e1rm,
            volume: (Number(w.sets) || 1) * reps * weight,
          };
        });

        setData({
          exercise_name: exerciseName,
          records: {
            exercise_name: exerciseName,
            heaviest_weight: history.length ? Math.max(...history.map((h) => h.weight)) : null,
            max_reps: history.length ? Math.max(...history.map((h) => h.reps)) : null,
            estimated_1rm: history.length ? Math.max(...history.map((h) => h.estimated_1rm)) : null,
            max_volume_set: history.length ? Math.max(...history.map((h) => h.volume)) : null,
          },
          history,
        });
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [exerciseName, recentWorkouts]);

  const history = data?.history ?? [];
  const records = data?.records;

  const values = history.map((pt) => {
    if (activeMetric === "weight") return pt.weight;
    if (activeMetric === "estimated_1rm") return pt.estimated_1rm;
    return pt.volume;
  });

  const minVal = values.length > 0 ? Math.min(...values) * 0.9 : 0;
  const maxVal = values.length > 0 ? Math.max(...values) * 1.1 : 100;
  const range = maxVal - minVal || 1;

  const chartWidth = 560;
  const chartHeight = 180;
  const paddingX = 36;
  const paddingY = 24;

  const points = history.map((pt, idx) => {
    const x =
      history.length > 1
        ? paddingX + (idx / (history.length - 1)) * (chartWidth - paddingX * 2)
        : chartWidth / 2;
    const val =
      activeMetric === "weight"
        ? pt.weight
        : activeMetric === "estimated_1rm"
          ? pt.estimated_1rm
          : pt.volume;
    const y = chartHeight - paddingY - ((val - minVal) / range) * (chartHeight - paddingY * 2);
    return { x, y, val, pt };
  });

  const polylineStr = points.map((p) => `${p.x},${p.y}`).join(" ");
  const activePoint = selectedIdx !== null ? points[selectedIdx] : points[points.length - 1];

  return (
    <div className="gym-modal-backdrop" role="dialog" aria-modal="true" aria-label={`Progression for ${exerciseName}`}>
      <div className="gym-modal-card">
        <div className="gym-modal-head">
          <div>
            <p className="eyebrow" style={{ color: "var(--signal-green)" }}>
              LONGITUDINAL PROGRESSION
            </p>
            <h3>📈 {exerciseName}</h3>
          </div>
          <button type="button" className="gym-icon-btn" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        <div className="gym-modal-body">
          {loading ? (
            <div style={{ padding: "36px 0", textAlign: "center", color: "var(--ink-secondary)" }}>
              Loading progression telemetry...
            </div>
          ) : history.length === 0 ? (
            <div style={{ padding: "36px 0", textAlign: "center", color: "var(--ink-secondary)" }}>
              No historical sessions recorded for {exerciseName} yet.
            </div>
          ) : (
            <>
              {records && (
                <div className="gym-pr-metrics" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))" }}>
                  <div className="gym-pr-metric-box">
                    <span>Peak Load</span>
                    <strong style={{ color: "var(--signal-green)" }}>
                      {records.heaviest_weight != null ? `${records.heaviest_weight} kg` : "—"}
                    </strong>
                  </div>
                  <div className="gym-pr-metric-box">
                    <span>Est. 1RM</span>
                    <strong style={{ color: "var(--phosphor-amber)" }}>
                      {records.estimated_1rm != null ? `${records.estimated_1rm.toFixed(1)} kg` : "—"}
                    </strong>
                  </div>
                  <div className="gym-pr-metric-box">
                    <span>Max Reps</span>
                    <strong>{records.max_reps != null ? `${records.max_reps}` : "—"}</strong>
                  </div>
                </div>
              )}

              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {(
                  [
                    { id: "estimated_1rm", label: "Est. 1RM" },
                    { id: "weight", label: "Weight (kg)" },
                    { id: "volume", label: "Volume (kg)" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`gym-btn gym-btn-sm ${activeMetric === m.id ? "gym-btn-primary" : ""}`}
                    onClick={() => setActiveMetric(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div
                style={{
                  background: "var(--panel-recessed)",
                  border: "1px solid var(--milled-border)",
                  borderRadius: "var(--radius-sm)",
                  padding: "12px",
                }}
              >
                <svg
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  style={{ width: "100%", height: "auto", display: "block" }}
                >
                  <line
                    x1={paddingX}
                    y1={chartHeight - paddingY}
                    x2={chartWidth - paddingX}
                    y2={chartHeight - paddingY}
                    stroke="var(--milled-border)"
                    strokeWidth="1"
                  />
                  {points.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="var(--volt-lime)"
                      strokeWidth="2.5"
                      points={polylineStr}
                    />
                  )}
                  {points.map((p, idx) => (
                    <circle
                      key={`${p.pt.work_date}-${idx}`}
                      cx={p.x}
                      cy={p.y}
                      r={activePoint === p ? 6 : 4}
                      fill={activePoint === p ? "var(--hazard-orange)" : "var(--volt-lime)"}
                      style={{ cursor: "pointer" }}
                      onClick={() => setSelectedIdx(idx)}
                    />
                  ))}
                </svg>

                {activePoint && (
                  <div
                    style={{
                      marginTop: "8px",
                      display: "flex",
                      justifyContent: "space-between",
                      fontFamily: "var(--font-mono)",
                      fontSize: "0.75rem",
                      color: "var(--ink-secondary)",
                    }}
                  >
                    <span>Date: <strong style={{ color: "var(--ink-pure)" }}>{activePoint.pt.work_date}</strong></span>
                    <span>
                      {activePoint.pt.weight}kg × {activePoint.pt.reps} · 1RM ~{activePoint.pt.estimated_1rm.toFixed(1)}kg
                    </span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="gym-modal-foot">
          <button type="button" className="gym-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
