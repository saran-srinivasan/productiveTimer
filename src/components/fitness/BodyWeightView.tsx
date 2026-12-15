import React, { useState, useMemo } from "react";
import { BodyWeightEntry } from "../../hooks/useBodyWeight";
import { formatYearMonthDay, todayKey } from "../../utils/date";
import { Button, Card, EmptyState, Field, IconButton, Input, StatTile, Tabs, useConfirm, useToast } from "../ui";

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
  const toast = useToast();
  const confirm = useConfirm();

  const handleDelete = async (entry: BodyWeightEntry) => {
    const ok = await confirm({
      title: "Delete weigh-in?",
      body: `Remove the entry for ${entry.date}.`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    deleteWeight(entry.id);
    toast.success("Weigh-in deleted.");
  };

  const handleLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(weightInput);
    if (!Number.isFinite(val) || val <= 0) return;
    logWeight(val, dateInput, noteInput);
    toast.success("Weigh-in saved.");
    setNoteInput("");
  };

  const handleSaveTarget = () => {
    const val = Number(targetInput);
    if (!targetInput.trim() || !Number.isFinite(val) || val <= 0) {
      setTargetWeight(null);
      setTargetInput("");
      toast.info("Goal cleared.");
    } else {
      setTargetWeight(Math.round(val * 10) / 10);
      toast.success("Goal saved.");
    }
  };

  const filteredAsc = useMemo(() => {
    if (range === "all" || entriesAsc.length === 0) return entriesAsc;
    const days = range === "14d" ? 14 : range === "30d" ? 30 : 90;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffKey = formatYearMonthDay(cutoff);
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

  const delta = stats.deltaPrev;
  return (
    <div className="stack stack--lg">
      <div className="gym-stats">
        <StatTile pillar="train" label="Current" value={stats.latest ? `${stats.latest.weight} ${unit}` : "-"} />
        <StatTile pillar="train" label="7-day average" value={stats.avg7d !== null ? `${stats.avg7d} ${unit}` : "-"} />
        <StatTile
          pillar="train"
          label="Since last weigh-in"
          value={delta !== null ? `${delta > 0 ? "+" : ""}${delta} ${unit}` : "-"}
          trend={delta === null ? undefined : { direction: delta > 0 ? "up" : delta < 0 ? "down" : "flat", label: delta === 0 ? "No change" : delta > 0 ? "Up" : "Down" }}
        />
        <StatTile
          pillar="train"
          label="Range"
          value={stats.minWeight !== null && stats.maxWeight !== null ? `${stats.minWeight}-${stats.maxWeight}` : "-"}
        />
      </div>

      <div className="gym-launcher">
        <Card pillar="train" title="Log weigh-in" actions={
          <Tabs<"kg" | "lbs"> size="sm" label="Unit" value={unit} onChange={setUnit} items={[{ value: "kg", label: "kg" }, { value: "lbs", label: "lbs" }]} />
        }>
          <form onSubmit={handleLogSubmit} className="stack">
            <div className="gym-form-grid">
              <Field label="Date">
                <Input type="date" value={dateInput} onChange={(e) => setDateInput(e.target.value)} required />
              </Field>
              <Field label={`Weight (${unit})`}>
                <Input
                  type="number"
                  inputMode="decimal"
                  enterKeyHint="done"
                  step="0.1"
                  min="20"
                  max="500"
                  className="mono"
                  placeholder="74.5"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  required
                />
              </Field>
            </div>
            <Field label="Note (optional)">
              <Input placeholder="Morning, fasted" value={noteInput} onChange={(e) => setNoteInput(e.target.value)} />
            </Field>
            <Button type="submit" variant="primary" icon="check">
              Save weigh-in
            </Button>
          </form>
        </Card>

        <Card title="Goal">
          <div className="stack">
            <div className="gym-inline-form">
              <Field label={`Target weight (${unit})`} className="gym-inline-form__grow">
                <Input
                  type="number"
                  inputMode="decimal"
                  enterKeyHint="done"
                  step="0.1"
                  min="20"
                  className="mono"
                  placeholder="Optional"
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                />
              </Field>
              <Button onClick={handleSaveTarget}>Set goal</Button>
            </div>
            {stats.deltaTarget !== null && (
              <p className="muted">
                To goal: <strong className="mono">{stats.deltaTarget > 0 ? `+${stats.deltaTarget}` : stats.deltaTarget} {unit}</strong>
              </p>
            )}
          </div>
        </Card>
      </div>

      <Card
        title="Trend"
        actions={
          <Tabs<"14d" | "30d" | "90d" | "all">
            size="sm"
            label="Chart range"
            value={range}
            onChange={(r) => {
              setRange(r);
              setSelectedIdx(null);
            }}
            items={[
              { value: "14d", label: "14d" },
              { value: "30d", label: "30d" },
              { value: "90d", label: "90d" },
              { value: "all", label: "All" },
            ]}
          />
        }
      >
        {chartData.length === 0 ? (
          <EmptyState compact icon="chart" title="No data in this range" body="Log a weigh-in above to see your trend." />
        ) : (
          <div className="gym-chart">
            <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="gym-chart__svg" role="img" aria-label="Body weight progress chart">
              <text className="gym-chart__label" x={8} y={padY + 4}>
                {maxVal.toFixed(0)}
              </text>
              <text className="gym-chart__label" x={8} y={chartHeight - padY + 4}>
                {minVal.toFixed(0)}
              </text>
              <line className="gym-chart__axis" x1={padX} y1={chartHeight - padY} x2={chartWidth - padX} y2={chartHeight - padY} />
              {targetY !== null && (
                <line className="gym-chart__goal" x1={padX} y1={targetY} x2={chartWidth - padX} y2={targetY} />
              )}
              {points.length > 1 && <polyline className="gym-chart__avg" fill="none" points={maPolyline} />}
              {points.length > 1 && <polyline className="gym-chart__line" fill="none" points={weightPolyline} />}
              {points.map((p, idx) => (
                <circle
                  key={p.d.id}
                  className={`gym-chart__dot ${activePoint === p ? "is-active" : ""}`}
                  cx={p.x}
                  cy={p.y}
                  r={activePoint === p ? 6.5 : 4.5}
                  onClick={() => setSelectedIdx(idx)}
                />
              ))}
            </svg>

            <div className="gym-chart__legend">
              <span className="gym-chart__key gym-chart__key--line">Weight</span>
              <span className="gym-chart__key gym-chart__key--avg">7-day average</span>
              {targetWeight !== null && (
                <span className="gym-chart__key gym-chart__key--goal">
                  Goal ({targetWeight} {unit})
                </span>
              )}
            </div>
            {activePoint && (
              <div className="gym-chart__readout mono">
                <strong>{activePoint.d.date}</strong>
                <span>
                  {activePoint.d.weight} {unit} (avg {activePoint.d.ma7.toFixed(1)} {unit})
                  {activePoint.d.note ? ` · ${activePoint.d.note}` : ""}
                </span>
              </div>
            )}
          </div>
        )}
      </Card>

      <Card title={`Entries (${entriesDesc.length})`}>
        {entriesDesc.length === 0 ? (
          <EmptyState compact icon="note" title="No weigh-ins yet" />
        ) : (
          <table className="gym-table">
            <thead>
              <tr>
                <th>Date</th>
                <th className="gym-table__num">Weight</th>
                <th className="gym-table__num">Change</th>
                <th>Note</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {entriesDesc.map((entry, idx) => {
                const prev = entriesDesc[idx + 1];
                const d = prev ? Math.round((entry.weight - prev.weight) * 10) / 10 : null;
                return (
                  <tr key={entry.id}>
                    <td className="mono">{entry.date}</td>
                    <td className="gym-table__num mono">
                      <strong>
                        {entry.weight} {unit}
                      </strong>
                    </td>
                    <td className="gym-table__num mono">{d !== null ? `${d > 0 ? "+" : ""}${d}` : "-"}</td>
                    <td className="muted">{entry.note}</td>
                    <td className="gym-table__act">
                      <IconButton
                        label={`Delete weigh-in for ${entry.date}`}
                        icon="trash"
                        size="sm"
                        onClick={() => handleDelete(entry)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
};
