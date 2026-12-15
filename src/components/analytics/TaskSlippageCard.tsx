import React from "react";
import { SlippageAnalyticsData } from "../../hooks/useAnalytics";
import { Badge, Card, StatTile, Tone } from "../ui";

interface TaskSlippageCardProps {
  data: SlippageAnalyticsData;
}

export const TaskSlippageCard: React.FC<TaskSlippageCardProps> = ({ data }) => {
  const {
    totalPlannedBlocks,
    completedBlocksCount,
    rescheduledCount,
    skippedCount,
    slippageRatePercentage,
    overdueTasksCount,
    frequentBlockers,
  } = data;

  const rateTone: Tone = slippageRatePercentage > 30 ? "danger" : slippageRatePercentage > 15 ? "habit" : "train";

  return (
    <Card title="Slippage and carry-forward" className="insight-card-block">
      <div className="stack">
        <div className="insight-tiles insight-tiles--3">
          <StatTile label="Slippage rate" value={`${slippageRatePercentage}%`} pillar="plan" />
          <StatTile label="Rescheduled / skipped" value={`${rescheduledCount} / ${skippedCount}`} pillar="habit" />
          <StatTile label="Overdue tasks" value={overdueTasksCount} pillar="train" />
        </div>

        <p className="insight-verdict">
          <Badge tone={rateTone} dot>
            {rateTone === "train" ? "On track" : rateTone === "habit" ? "Some slippage" : "High slippage"}
          </Badge>
        </p>

        <div>
          <div className="insight-row-head">
            <span className="muted">Planned blocks delivered</span>
            <span className="mono">{completedBlocksCount} of {totalPlannedBlocks}</span>
          </div>
          {totalPlannedBlocks > 0 ? (
            <div
              className="insight-split"
              role="img"
              aria-label={`${completedBlocksCount} completed, ${rescheduledCount} rescheduled, ${skippedCount} skipped of ${totalPlannedBlocks} planned blocks`}
            >
              <span className="insight-split__seg insight-split__seg--accurate" style={{ flexGrow: completedBlocksCount }} title={`Completed: ${completedBlocksCount}`} />
              <span className="insight-split__seg insight-split__seg--rescheduled" style={{ flexGrow: rescheduledCount }} title={`Rescheduled: ${rescheduledCount}`} />
              <span className="insight-split__seg insight-split__seg--underestimated" style={{ flexGrow: skippedCount }} title={`Skipped: ${skippedCount}`} />
            </div>
          ) : (
            <p className="muted insight-note">No planned blocks in the planner yet.</p>
          )}
        </div>

        <div>
          <h4 className="insight-subhead">Recurring blockers</h4>
          {frequentBlockers.length > 0 ? (
            <div className="row row--wrap">
              {frequentBlockers.map((b) => (
                <Badge key={b.word} tone="habit">#{b.word} ({b.count})</Badge>
              ))}
            </div>
          ) : (
            <p className="muted insight-note">No recurring themes found in your notes.</p>
          )}
        </div>
      </div>
    </Card>
  );
};
