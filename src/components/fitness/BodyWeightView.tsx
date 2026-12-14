import React, { useState, useMemo } from "react";
import { BodyWeightEntry } from "../../hooks/useBodyWeight";
import { todayKey } from "../../utils/date";

interface BodyWeightViewProps {
  entriesAsc: BodyWeightEntry[];
  entriesDesc: BodyWeightEntry[];
  stats: {
    latest: BodyWeightEntry | null;
    deltaPrev: number | null;
    avg7d: number | null;
    minWeight: number | null;
    maxWeight: number | null;
    deltaTarget: number | null;
  };
  targetWeight: number | null;
  setTargetWeight: (val: number | null) => void;
  unit: "kg" | "lbs";
  setUnit: (u: "kg" | "lbs") => void;
  logWeight: (weight: number, date?: string, note?: string) => void;
  deleteWeight: (id: string) => void;
}

export const BodyWeightView: React.FC<BodyWeightViewProps> = ({
  entriesAsc,
  entriesDesc,
  stats,
  targetWeight,
  setTargetWeight,
  unit,
  setUnit,
  logWeight,
  deleteWeight,
}) => {
  const [dateInput, setDateInput] = useState(todayKey());
  const [weightInput, setWeightInput] = useState(() =>
    stats.latest ? String(stats.latest.weight) : "",
  );
  const [noteInput, setNoteInput] = useState("");
  const [targetInput, setTargetInput] = useState(() =>
    targetWeight !== null ? String(targetWeight) : "",
  );
  const [range, setRange] = useState<"14d" | "30d" | "90d" | "all">("30d");
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const handleLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(weightInput);
    if (!Number.isFinite(val) || val <= 0) return;
    logWeight(val, dateInput, noteInput);
    setNoteInput("");
  };

  const handleSaveTarget = () => {
    const val = Number(targetInput);
    if (!targetInput.trim() || !Number.isFinite(val) || val <= 0) {
      setTargetWeight(null);
      setTargetInput("");
    } else {
      setTargetWeight(Math.round(val * 10) / 10);
    }
  };

  const filteredAsc = useMemo(() => {
    if (range === "all" || entriesAsc.length === 0) return entriesAsc;
    const days = range === "14d" ? 14 : range === "30d" ? 30 : 90;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffKey = cutoff.toISOString().slice(0, 10);
    return entriesAsc.filter((e) => e.date >= cutoffKey);
  }, [entriesAsc, range]);

  // Compute 7-day rolling average for each point in filteredAsc
  const chartData = useMemo(() => {
    return filteredAsc.map((entry, idx) => {
      const windowSlice = filteredAsc.slice(Math.max(0, idx - 6), idx + 1);
      const ma7 = windowSlice.reduce((s, item) => s + item.weight, 0) / windowSlice.length;
      return { ...entry, ma7 };
    });
  }, [filteredAsc]);

  // SVG chart geometry
  const chartWidth = 640;
  const chartHeight = 220;
  const padX = 42;
  const padY = 26;

  const allValues = chartData.map((d) => d.weight);
  if (targetWeight !== null && chartData.length > 0) {
    allValues.push(targetWeight);
  }
  const minVal = allValues.length > 0 ? Math.min(...allValues) - 1.5 : 50;
  const maxVal = allValues.length > 0 ? Math.max(...allValues) + 1.5 : 100;
  const valRange = maxVal - minVal || 1;

  const toY = (v: number) =>
    chartHeight - padY - ((v - minVal) / valRange) * (chartHeight - padY * 2);

  const points = chartData.map((d, idx) => {
    const x =
      chartData.length > 1
        ? padX + (idx / (chartData.length - 1)) * (chartWidth - padX * 2)
        : chartWidth / 2;
    return {
      x,
      y: toY(d.weight),
      maY: toY(d.ma7),
      d,
    };
  });

  const weightPolyline = points.map((p) => `${p.x},${p.y}`).join(" ");
  const maPolyline = points.map((p) => `${p.x},${p.maY}`).join(" ");
  const targetY = targetWeight !== null ? toY(targetWeight) : null;
  const activePoint =
    selectedIdx !== null && points[selectedIdx]
      ? points[selectedIdx]
      : points[points.length - 1];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Top Grid: Weigh-In Form + Telemetry Summary */}
      <div className="gym-launcher-grid">
        <form
          onSubmit={handleLogSubmit}
          className="gym-panel"
          style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
            <div>
              <p className="eyebrow">BIOMETRIC CHECK-IN</p>
              <h3 style={{ marginTop: "4px" }}>Log Body Weight</h3>
            </div>
            <div style={{ display: "flex", gap: "6px" }}>
              {(["kg", "lbs"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  className={`gym-btn gym-btn-sm ${unit === u ? "gym-btn-primary" : ""}`}
                  onClick={() => setUnit(u)}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <label className="gym-field-label">
              <span>Date</span>
              <input
                type="date"
                className="gym-input"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                required
              />
            </label>

            <label className="gym-field-label">
              <span>Weight ({unit})</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min="20"
                max="500"
                className="gym-input"
                placeholder={`e.g. 74.5`}
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                required
              />
            </label>
          </div>

          <div style={{ display: "flex", gap: "10px", alignItems: "flex-end", flexWrap: "wrap" }}>
            <label className="gym-field-label" style={{ flex: 1, minWidth: "180px" }}>
              <span>Note (optional)</span>
              <input
                type="text"
                className="gym-input"
                placeholder="Morning fasted, post-workout..."
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
              />
            </label>
            <button type="submit" className="gym-btn gym-btn-primary">
              ✓ Save Weigh-In
            </button>
          </div>
        </form>

        {/* Summary Telemetry & Target */}
        <div className="gym-panel" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div>
            <p className="eyebrow">BODYWEIGHT TELEMETRY</p>
            <h3 style={{ marginTop: "4px" }}>Progress Snapshot</h3>
          </div>

          <div className="gym-pr-metrics">
            <div className="gym-pr-metric-box">
              <span>Current</span>
              <strong style={{ color: "var(--volt-lime)" }}>
                {stats.latest ? `${stats.latest.weight} ${unit}` : "—"}
              </strong>
            </div>
            <div className="gym-pr-metric-box">
              <span>7-Day Avg</span>
              <strong style={{ color: "var(--chrono-cyan)" }}>
                {stats.avg7d !== null ? `${stats.avg7d} ${unit}` : "—"}
              </strong>
            </div>
            <div className="gym-pr-metric-box">
              <span>Last Delta</span>
              <strong
                style={{
                  color:
                    stats.deltaPrev === null
                      ? "var(--ink-secondary)"
                      : stats.deltaPrev > 0
                        ? "var(--phosphor-amber)"
                        : "var(--signal-green)",
                }}
              >
                {stats.deltaPrev !== null
                  ? `${stats.deltaPrev > 0 ? "+" : ""}${stats.deltaPrev} ${unit}`
                  : "—"}
              </strong>
            </div>
            <div className="gym-pr-metric-box">
              <span>Min / Max</span>
              <strong>
                {stats.minWeight !== null && stats.maxWeight !== null
                  ? `${stats.minWeight}–${stats.maxWeight}`
                  : "—"}
              </strong>
            </div>
          </div>

          <div style={{ display: "flex", gap: "8px", alignItems: "flex-end" }}>
            <label className="gym-field-label" style={{ flex: 1 }}>
              <span>Target Weight ({unit})</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min="20"
                className="gym-input"
                placeholder="Optional goal..."
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
              />
            </label>
            <button type="button" className="gym-btn" onClick={handleSaveTarget}>
              Set Goal
            </button>
          </div>
          {stats.deltaTarget !== null && (
            <div style={{ fontFamily: "var(--font-mono)", fontSize: "0.75rem", color: "var(--ink-secondary)" }}>
              Delta to goal:{" "}
              <strong style={{ color: "var(--phosphor-amber)" }}>
                {stats.deltaTarget > 0 ? `+${stats.deltaTarget}` : stats.deltaTarget} {unit}
              </strong>
            </div>
          )}
        </div>
      </div>

      {/* Progress Graph */}
      <div className="gym-panel" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
          <div>
            <p className="eyebrow">TREND VISUALIZATION</p>
            <h3>Weight &amp; 7-Day Moving Average</h3>
          </div>

          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {(["14d", "30d", "90d", "all"] as const).map((r) => (
              <button
                key={r}
                type="button"
                className={`gym-btn gym-btn-sm ${range === r ? "gym-btn-primary" : ""}`}
                onClick={() => {
                  setRange(r);
                  setSelectedIdx(null);
                }}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {chartData.length === 0 ? (
          <div
            style={{
              padding: "36px 16px",
              textAlign: "center",
              background: "var(--panel-recessed)",
              border: "1px dashed var(--milled-border)",
              borderRadius: "var(--radius-sm)",
              color: "var(--ink-secondary)",
            }}
          >
            Log your first weigh-in above to render your bodyweight trend graph.
          </div>
        ) : (
          <div
            style={{
              background: "var(--panel-recessed)",
              border: "1px solid var(--milled-border)",
              borderRadius: "var(--radius-sm)",
              padding: "14px",
            }}
          >
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              style={{ width: "100%", height: "auto", display: "block" }}
              role="img"
              aria-label="Body weight progress chart"
            >
              {/* Y-axis min/max labels */}
              <text
                x={8}
                y={padY + 4}
                fill="var(--ink-muted)"
                fontSize="11"
                fontFamily="var(--font-mono)"
              >
                {maxVal.toFixed(0)}
              </text>
              <text
                x={8}
                y={chartHeight - padY + 4}
                fill="var(--ink-muted)"
                fontSize="11"
                fontFamily="var(--font-mono)"
              >
                {minVal.toFixed(0)}
              </text>

              {/* Baseline */}
              <line
                x1={padX}
                y1={chartHeight - padY}
                x2={chartWidth - padX}
                y2={chartHeight - padY}
                stroke="var(--milled-border)"
                strokeWidth="1"
              />

              {/* Target line */}
              {targetY !== null && (
                <line
                  x1={padX}
                  y1={targetY}
                  x2={chartWidth - padX}
                  y2={targetY}
                  stroke="var(--phosphor-amber)"
                  strokeWidth="1.5"
                  strokeDasharray="6 4"
                />
              )}

              {/* 7-day moving avg line */}
              {points.length > 1 && (
                <polyline
                  fill="none"
                  stroke="var(--chrono-cyan)"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  points={maPolyline}
                />
              )}

              {/* Raw weight line */}
              {points.length > 1 && (
                <polyline
                  fill="none"
                  stroke="var(--volt-lime)"
                  strokeWidth="2.5"
                  points={weightPolyline}
                />
              )}

              {/* Interactive points */}
              {points.map((p, idx) => (
                <circle
                  key={p.d.id}
                  cx={p.x}
                  cy={p.y}
                  r={activePoint === p ? 6.5 : 4.5}
                  fill={activePoint === p ? "var(--hazard-orange)" : "var(--volt-lime)"}
                  style={{ cursor: "pointer" }}
                  onClick={() => setSelectedIdx(idx)}
                />
              ))}
            </svg>

            {/* Legend & Selected Point Inspector */}
            <div
              style={{
                marginTop: "10px",
                paddingTop: "10px",
                borderTop: "1px dashed var(--milled-border)",
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                fontFamily: "var(--font-mono)",
                fontSize: "0.75rem",
              }}
            >
              <div style={{ display: "flex", gap: "14px", flexWrap: "wrap", color: "var(--ink-secondary)" }}>
                <span>
                  <span style={{ color: "var(--volt-lime)" }}>●</span> Weight
                </span>
                <span>
                  <span style={{ color: "var(--chrono-cyan)" }}>┄</span> 7d Avg
                </span>
                {targetWeight !== null && (
                  <span>
                    <span style={{ color: "var(--phosphor-amber)" }}>┄</span> Goal ({targetWeight} {unit})
                  </span>
                )}
              </div>

              {activePoint && (
                <div style={{ color: "var(--ink-primary)" }}>
                  <strong>{activePoint.d.date}</strong>: {activePoint.d.weight} {unit} (7d avg{" "}
                  {activePoint.d.ma7.toFixed(1)} {unit})
                  {activePoint.d.note ? ` · ${activePoint.d.note}` : ""}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Data Table / Weigh-In History */}
      <div className="gym-panel" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div>
          <p className="eyebrow">WEIGH-IN DATA LOG</p>
          <h3>Recorded Entries ({entriesDesc.length})</h3>
        </div>

        {entriesDesc.length === 0 ? (
          <p style={{ color: "var(--ink-secondary)", fontSize: "0.86rem" }}>
            No weigh-ins recorded yet.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {entriesDesc.map((entry, idx) => {
              const prev = entriesDesc[idx + 1];
              const delta = prev
                ? Math.round((entry.weight - prev.weight) * 10) / 10
                : null;

              return (
                <div
                  key={entry.id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                    padding: "10px 12px",
                    background: "var(--panel-recessed)",
                    border: "1px solid var(--milled-border)",
                    borderRadius: "var(--radius-sm)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.78rem", color: "var(--ink-secondary)" }}>
                      {entry.date}
                    </span>
                    <strong style={{ fontFamily: "var(--font-mono)", fontSize: "0.98rem", color: "var(--volt-lime)" }}>
                      {entry.weight} {unit}
                    </strong>
                    {delta !== null && (
                      <span
                        style={{
                          fontFamily: "var(--font-mono)",
                          fontSize: "0.74rem",
                          color: delta > 0 ? "var(--phosphor-amber)" : "var(--signal-green)",
                        }}
                      >
                        ({delta > 0 ? "+" : ""}{delta} {unit})
                      </span>
                    )}
                    {entry.note && (
                      <span style={{ fontSize: "0.8rem", color: "var(--ink-secondary)" }}>
                        {entry.note}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    className="gym-icon-btn"
                    aria-label={`Delete weigh-in for ${entry.date}`}
                    onClick={() => deleteWeight(entry.id)}
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
