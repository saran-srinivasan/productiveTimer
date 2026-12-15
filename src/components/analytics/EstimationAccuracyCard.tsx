import React from "react";
import { EstimationAccuracyData } from "../../hooks/useAnalytics";
import { Badge, Card, EmptyState, StatTile, Tone } from "../ui";

interface EstimationAccuracyCardProps {
  data: EstimationAccuracyData;
}

const STATUS_TONE: Record<string, Tone> = { underestimated: "danger", overestimated: "focus", accurate: "train" };

export const EstimationAccuracyCard: React.FC<EstimationAccuracyCardProps> = ({ data }) => {
  const {
    totalTasksCalibrated,
    totalEstimatedMinutes,
    totalActualMinutes,
    planningBiasFactor,
    underestimatedCount,
    accurateCount,
    overestimatedCount,
    tasks,
  } = data;

  const biasTone: Tone = planningBiasFactor > 1.25 ? "danger" : planningBiasFactor < 0.85 ? "focus" : "train";
  const biasLabel =
    planningBiasFactor > 1.25
      ? `Underestimating (+${Math.round((planningBiasFactor - 1) * 100)}% extra time needed)`
      : planningBiasFactor < 0.85
      ? `Overestimating (${Math.round((1 - planningBiasFactor) * 100)}% buffer)`
      : "Well calibrated (within 15%)";

  const dist = [
    { key: "underestimated", label: "Underestimated", count: underestimatedCount },
    { key: "accurate", label: "Accurate", count: accurateCount },
    { key: "overestimated", label: "Overestimated", count: overestimatedCount },
  ];
  const distTotal = underestimatedCount + accurateCount + overestimatedCount;

  return (
    <Card title="Estimation accuracy" className="insight-card-block">
      {totalTasksCalibrated === 0 ? (
        <EmptyState compact icon="clock" title="Nothing to compare yet" body="Complete tasks that have estimates to see how your guesses hold up." />
      ) : (
        <div className="stack">
          <div className="insight-tiles insight-tiles--3">
            <StatTile label="Bias factor" value={`${planningBiasFactor.toFixed(2)}x`} pillar="plan" />
            <StatTile label="Calibrated tasks" value={totalTasksCalibrated} pillar="focus" />
            <StatTile label="Estimated vs actual" value={`${totalEstimatedMinutes}m / ${totalActualMinutes}m`} pillar="train" />
          </div>

          <p className="insight-verdict">
            <Badge tone={biasTone} dot>{biasLabel}</Badge>
          </p>

          <div>
            <div
              className="insight-split"
              role="img"
              aria-label={`${underestimatedCount} underestimated, ${accurateCount} accurate, ${overestimatedCount} overestimated`}
            >
              {dist.map((d) =>
                d.count > 0 ? (
                  <span
                    key={d.key}
                    className={`insight-split__seg insight-split__seg--${d.key}`}
                    style={{ flexGrow: d.count }}
                    title={`${d.label}: ${d.count}`}
                  />
                ) : null,
              )}
            </div>
            <ul className="insight-legend">
              {dist.map((d) => (
                <li key={d.key}>
                  <span className={`insight-legend__dot insight-legend__dot--${d.key}`} aria-hidden="true" />
                  {d.label} <strong className="mono">{d.count}</strong>
                  {distTotal > 0 && <span className="muted mono"> {Math.round((d.count / distTotal) * 100)}%</span>}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="insight-subhead">Recent samples</h4>
            <ul className="insight-samples">
              {tasks.slice(0, 4).map((t) => (
                <li key={t.taskId} className="list-row">
                  <span className="truncate" title={t.taskTitle}>{t.taskTitle}</span>
                  <span className="spacer" />
                  <span className="muted mono">{t.estimatedMinutes}m est / {t.actualMinutes}m actual</span>
                  <Badge tone={STATUS_TONE[t.status]}>{t.ratio}x</Badge>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Card>
  );
};
