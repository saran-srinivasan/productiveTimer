import React from "react";
import { useLedgerContext } from "../../context/LedgerContext";
import { AnalyticsData } from "../../hooks/useAnalytics";
import { formatDuration } from "../../utils/format";
import { SectionHeader, Skeleton, StatTile } from "../ui";
import { AllocationChart } from "./AllocationChart";

interface AnalyticsOverviewSectionProps {
  analytics: AnalyticsData;
  loading?: boolean;
}

const RANGE_LABEL = { "7d": "Last 7 days", "30d": "Last 30 days", all: "All time" } as const;

/** Headline stat tiles plus the time allocation chart. */
export const AnalyticsOverviewSection: React.FC<AnalyticsOverviewSectionProps> = ({ analytics, loading }) => {
  const { stats } = useLedgerContext();
  const { estimation, slippage } = analytics;

  return (
    <>
      <section className="insight-section">
        <SectionHeader title="Overview" />
        <div className="insight-tiles stagger">
          <StatTile
            label={`Focus time, ${RANGE_LABEL[analytics.timeRange].toLowerCase()}`}
            value={formatDuration(analytics.totalSeconds)}
            pillar="focus"
          />
          <StatTile label="Today" value={formatDuration(stats.todaySeconds)} pillar="focus" />
          <StatTile label="Past 7 days" value={formatDuration(stats.weekSeconds)} pillar="focus" />
          <StatTile
            label="Current streak"
            value={`${stats.currentStreak} ${stats.currentStreak === 1 ? "day" : "days"}`}
            pillar="habit"
          />
          {loading ? (
            <Skeleton height={84} />
          ) : (
            <StatTile
              label="Planning bias"
              value={estimation.totalTasksCalibrated > 0 ? `${estimation.planningBiasFactor.toFixed(2)}x` : "-"}
              hint={`${estimation.totalTasksCalibrated} tasks with estimates`}
              pillar="plan"
            />
          )}
          {loading ? (
            <Skeleton height={84} />
          ) : (
            <StatTile
              label="Slippage rate"
              value={`${slippage.slippageRatePercentage}%`}
              hint={`${slippage.overdueTasksCount} overdue`}
              pillar="plan"
            />
          )}
        </div>
      </section>

      <section className="insight-section">
        <SectionHeader title="Time allocation" />
        <AllocationChart
          byProject={analytics.byProject}
          byLane={analytics.byLane}
          byGoal={analytics.byGoal}
          byTimeOfDay={analytics.byTimeOfDay}
          totalSeconds={analytics.totalSeconds}
        />
      </section>
    </>
  );
};
