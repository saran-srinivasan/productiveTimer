import React from "react";
import { Card, cx } from "../ui";
import { parseTimestamp } from "../../utils/date";
import { PlannedBlockWithTaskDto } from "../../types/api";
import { FocusSession, FocusTask } from "../../types/ledger";

interface PlannedVsActualViewProps {
  date: string;
  plannedBlocks: PlannedBlockWithTaskDto[];
  actualSessions: FocusSession[];
  focusLanes?: FocusTask[];
}

export const PlannedVsActualView: React.FC<PlannedVsActualViewProps> = ({
  date,
  plannedBlocks,
  actualSessions,
  focusLanes = [],
}) => {
  // Helper to parse "HH:MM" into minutes from midnight
  const parseTimeToMinutes = (timeStr: string): number => {
    const parts = timeStr.split(":");
    if (parts.length >= 2) {
      const h = parseInt(parts[0], 10) || 0;
      const m = parseInt(parts[1], 10) || 0;
      return h * 60 + m;
    }
    return 0;
  };

  // Helper to parse ISO ended_at into minutes from midnight
  const parseIsoToMinutes = (isoStr: string): number => {
    try {
      const d = parseTimestamp(isoStr);
      return d.getHours() * 60 + d.getMinutes();
    } catch {
      return 0;
    }
  };

  // Calculate planned minutes
  const totalPlannedMinutes = plannedBlocks.reduce((acc, block) => {
    const startM = parseTimeToMinutes(block.start_at);
    const endM = parseTimeToMinutes(block.end_at);
    const diff = endM >= startM ? endM - startM : 1440 - startM + endM;
    return acc + diff;
  }, 0);

  // Calculate actual logged focus minutes for this date
  const totalActualMinutes = Math.round(
    actualSessions.reduce((acc, s) => acc + s.seconds, 0) / 60
  );

  const varianceMinutes = totalActualMinutes - totalPlannedMinutes;
  const adherenceRate =
    totalPlannedMinutes > 0
      ? Math.min(100, Math.round((totalActualMinutes / totalPlannedMinutes) * 100))
      : 0;

  // Workday timeline window: 07:00 (420m) to 22:00 (1320m) = 900 minutes total
  const TIMELINE_START = 7 * 60; // 07:00
  const TIMELINE_END = 22 * 60; // 22:00
  const TIMELINE_SPAN = TIMELINE_END - TIMELINE_START; // 900 mins

  const posVars = (startMin: number, durationMin: number, color?: string | null) => {
    const clampedStart = Math.max(TIMELINE_START, Math.min(TIMELINE_END, startMin));
    const leftPercent = ((clampedStart - TIMELINE_START) / TIMELINE_SPAN) * 100;
    const widthPercent = Math.max(1, (durationMin / TIMELINE_SPAN) * 100);
    return {
      "--left": `${leftPercent}%`,
      "--width": `${Math.min(100 - leftPercent, widthPercent)}%`,
      ...(color ? { "--c": color } : {}),
    } as React.CSSProperties;
  };

  // Generate hourly markers from 07:00 to 22:00
  const hourMarkers: number[] = [];
  for (let h = 7; h <= 22; h += 2) {
    hourMarkers.push(h);
  }

  const fmt = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
  const barMax = Math.max(totalPlannedMinutes, totalActualMinutes, 1);
  const barVars = (m: number) => ({ "--pct": `${(m / barMax) * 100}%` } as React.CSSProperties);

  return (
    <Card title="Planned vs actual" pillar="plan" className="plan-pva" aria-label={`Planned versus actual for ${date}`}>
      <div className="plan-pva__summary">
        <div className="plan-pva__bars">
          <div className="plan-pva__bar-row">
            <span className="plan-pva__label">Planned</span>
            <div className="plan-pva__bar"><span className="plan-pva__fill plan-pva__fill--planned" style={barVars(totalPlannedMinutes)} /></div>
            <span className="plan-pva__value mono">{fmt(totalPlannedMinutes)}</span>
          </div>
          <div className="plan-pva__bar-row">
            <span className="plan-pva__label">Actual</span>
            <div className="plan-pva__bar"><span className="plan-pva__fill plan-pva__fill--actual" style={barVars(totalActualMinutes)} /></div>
            <span className="plan-pva__value mono">{fmt(totalActualMinutes)}</span>
          </div>
        </div>
        <dl className="plan-pva__stats">
          <div>
            <dt>Variance</dt>
            <dd className={cx("mono", varianceMinutes < 0 && "is-neg")}>{varianceMinutes >= 0 ? `+${varianceMinutes}m` : `${varianceMinutes}m`}</dd>
          </div>
          <div>
            <dt>Adherence</dt>
            <dd className="mono">{adherenceRate}%</dd>
          </div>
        </dl>
      </div>

      <div className="plan-pva__strips">
        <div className="plan-pva__axis mono" aria-hidden="true">
          {hourMarkers.map((h) => (
            <span key={h}>{String(h).padStart(2, "0")}:00</span>
          ))}
        </div>

        <div className="plan-pva__strip-row">
          <span className="plan-pva__label">Planned</span>
          <div className="plan-pva__strip">
            {plannedBlocks.map((block) => {
              const startM = parseTimeToMinutes(block.start_at);
              const endM = parseTimeToMinutes(block.end_at);
              const durM = Math.max(15, endM >= startM ? endM - startM : 60);
              return (
                <span
                  key={block.id}
                  className={cx("plan-pva__seg plan-pva__seg--planned", block.status === "completed" && "is-done")}
                  style={posVars(startM, durM, block.project_color)}
                  title={`${block.start_at}-${block.end_at}: ${block.task_title || "Block"} (${block.status})`}
                />
              );
            })}
          </div>
        </div>

        <div className="plan-pva__strip-row">
          <span className="plan-pva__label">Actual</span>
          <div className="plan-pva__strip">
            {actualSessions.map((session) => {
              const durMin = Math.max(5, Math.round(session.seconds / 60));
              const endMin = parseIsoToMinutes(session.endedAt || (session as any).ended_at || "");
              const startMin = Math.max(0, endMin - durMin);
              const lane = focusLanes.find((l) => l.id === (session.taskId || (session as any).task_id));
              return (
                <span
                  key={session.id}
                  className="plan-pva__seg plan-pva__seg--actual"
                  style={posVars(startMin, durMin, lane?.color)}
                  title={`${lane?.name || "Session"}: ${durMin}m${session.note ? ` (${session.note})` : ""}`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );
};
