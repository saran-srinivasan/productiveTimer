import React, { useState } from "react";
import { formatDuration } from "../../utils/format";
import { AllocationSlice } from "../../hooks/useAnalytics";
import { Card, EmptyState, Tabs } from "../ui";

interface AllocationChartProps {
  byProject: AllocationSlice[];
  byLane: AllocationSlice[];
  byGoal: AllocationSlice[];
  byTimeOfDay: AllocationSlice[];
  totalSeconds: number;
}

type Dimension = "project" | "lane" | "goal" | "tod";

const DIMENSIONS: { value: Dimension; label: string }[] = [
  { value: "project", label: "Project" },
  { value: "lane", label: "Lane" },
  { value: "goal", label: "Goal" },
  { value: "tod", label: "Time-of-Day" },
];

const colorVar = (c: string) => ({ "--c": c }) as React.CSSProperties;

export const AllocationChart: React.FC<AllocationChartProps> = ({
  byProject,
  byLane,
  byGoal,
  byTimeOfDay,
  totalSeconds,
}) => {
  const [dimension, setDimension] = useState<Dimension>("project");

  const slices =
    dimension === "project" ? byProject : dimension === "lane" ? byLane : dimension === "goal" ? byGoal : byTimeOfDay;

  const summary = slices.map((s) => `${s.label} ${s.percentage}%`).join(", ");

  return (
    <Card
      className="insight-alloc"
      title="Where the time went"
      actions={<Tabs label="Group by" size="sm" items={DIMENSIONS} value={dimension} onChange={setDimension} />}
    >
      {slices.length > 0 && totalSeconds > 0 ? (
        <>
          <div className="insight-alloc__bar" role="img" aria-label={`Share of ${formatDuration(totalSeconds)} by ${dimension}: ${summary}`}>
            {slices.map((s) => (
              <span
                key={s.id}
                className="insight-alloc__seg"
                style={{ ...colorVar(s.color), flexGrow: Math.max(1, s.seconds) }}
                title={`${s.label}: ${s.percentage}% (${formatDuration(s.seconds)})`}
              />
            ))}
          </div>
          <ul className="insight-alloc__list">
            {slices.map((s) => {
              const pct = totalSeconds > 0 ? Math.min(100, (s.seconds / totalSeconds) * 100) : 0;
              return (
                <li key={s.id} className="insight-alloc__row" title={`${s.label}: ${s.percentage}% (${formatDuration(s.seconds)})`}>
                  <span className="insight-alloc__swatch" style={colorVar(s.color)} aria-hidden="true" />
                  <span className="insight-alloc__label truncate">{s.label}</span>
                  <span className="insight-alloc__track" aria-hidden="true">
                    <span className="insight-alloc__fill" style={{ ...colorVar(s.color), width: `${pct}%` }} />
                  </span>
                  <span className="insight-alloc__value mono">{formatDuration(s.seconds)}</span>
                  <span className="insight-alloc__pct mono muted">{s.percentage}%</span>
                </li>
              );
            })}
          </ul>
          <p className="insight-alloc__total muted">
            Total measured <strong className="mono">{formatDuration(totalSeconds)}</strong>
          </p>
        </>
      ) : (
        <EmptyState compact icon="chart" title="No time logged in this range" body="Run a focus session and it will show up here." />
      )}
    </Card>
  );
};
