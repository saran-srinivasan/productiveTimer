import React, { useEffect, useState } from "react";
import { ExerciseProgressionDataDto, ExerciseHistoryPointDto } from "../../types/api";
import { fetchExerciseProgressionApi } from "../../apiClient";
import { WorkoutEntry } from "../../types/ledger";
import { Button, EmptyState, Modal, Skeleton, Tabs } from "../ui";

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

  const fmt = (v: number | null | undefined, unit = "kg") => (v != null ? `${v} ${unit}` : "-");

  return (
    <Modal
      open
      onClose={onClose}
      title={exerciseName}
      description="Progression over time"
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      {loading ? (
        <div className="stack" aria-busy="true" aria-label="Loading progression">
          <Skeleton height={60} />
          <Skeleton height={180} />
        </div>
      ) : history.length === 0 ? (
        <EmptyState compact icon="chart" title="No history yet" body={`No sessions recorded for ${exerciseName}.`} />
      ) : (
        <div className="stack">
          {records && (
            <dl className="gym-summary">
              <div>
                <dt>Heaviest</dt>
                <dd className="mono">{fmt(records.heaviest_weight)}</dd>
              </div>
              <div>
                <dt>Est. 1RM</dt>
                <dd className="mono">{records.estimated_1rm != null ? `${records.estimated_1rm.toFixed(1)} kg` : "-"}</dd>
              </div>
              <div>
                <dt>Most reps</dt>
                <dd className="mono">{records.max_reps != null ? records.max_reps : "-"}</dd>
              </div>
            </dl>
          )}

          <Tabs<"estimated_1rm" | "weight" | "volume">
            size="sm"
            label="Chart metric"
            value={activeMetric}
            onChange={setActiveMetric}
            items={[
              { value: "estimated_1rm", label: "Est. 1RM" },
              { value: "weight", label: "Weight" },
              { value: "volume", label: "Volume" },
            ]}
          />

          <div className="gym-chart">
            <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="gym-chart__svg" role="img" aria-label={`${exerciseName} progression chart`}>
              <line
                className="gym-chart__axis"
                x1={paddingX}
                y1={chartHeight - paddingY}
                x2={chartWidth - paddingX}
                y2={chartHeight - paddingY}
              />
              {points.length > 1 && <polyline className="gym-chart__line" fill="none" points={polylineStr} />}
              {points.map((p, idx) => (
                <circle
                  key={`${p.pt.work_date}-${idx}`}
                  className={`gym-chart__dot ${activePoint === p ? "is-active" : ""}`}
                  cx={p.x}
                  cy={p.y}
                  r={activePoint === p ? 6 : 4}
                  onClick={() => setSelectedIdx(idx)}
                />
              ))}
            </svg>

            {activePoint && (
              <div className="gym-chart__readout mono">
                <span>{activePoint.pt.work_date}</span>
                <span>
                  {activePoint.pt.weight} kg × {activePoint.pt.reps} · 1RM ~{activePoint.pt.estimated_1rm.toFixed(1)} kg
                </span>
              </div>
            )}
          </div>

          <table className="gym-table">
            <thead>
              <tr>
                <th>Date</th>
                <th className="gym-table__num">Weight</th>
                <th className="gym-table__num">Reps</th>
                <th className="gym-table__num">Est. 1RM</th>
              </tr>
            </thead>
            <tbody>
              {history
                .slice()
                .reverse()
                .slice(0, 8)
                .map((pt, i) => (
                  <tr key={`${pt.work_date}-${i}`}>
                    <td className="mono">{pt.work_date}</td>
                    <td className="gym-table__num mono">{pt.weight} kg</td>
                    <td className="gym-table__num mono">{pt.reps}</td>
                    <td className="gym-table__num mono">{pt.estimated_1rm.toFixed(1)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
};
