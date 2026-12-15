import React, { useEffect, useState } from "react";
import { PageHeader, SectionHeader, Tabs } from "../components/ui";
import { useLedgerContext } from "../context/LedgerContext";
import { useAnalytics, AnalyticsTimeRange } from "../hooks/useAnalytics";
import {
  fetchActionTasksApi,
  fetchProjectsApi,
  fetchGoalsApi,
  fetchPlannedBlocksApi,
} from "../apiClient";
import {
  ActionTaskDto,
  ProjectSummaryDto,
  GoalWithMilestonesDto,
  PlannedBlockWithTaskDto,
} from "../types/api";
import { AnalyticsOverviewSection } from "../components/analytics/AnalyticsOverviewSection";
import { EstimationAccuracyCard } from "../components/analytics/EstimationAccuracyCard";
import { TaskSlippageCard } from "../components/analytics/TaskSlippageCard";
import { InsightsPanel } from "../components/analytics/InsightsPanel";
import { TriPillarDashboard } from "../components/dashboard/TriPillarDashboard";
import { FocusHistoryView } from "../components/FocusHistoryView";

const RANGE_ITEMS: { value: AnalyticsTimeRange; label: string }[] = [
  { value: "7d", label: "Week" },
  { value: "30d", label: "Month" },
  { value: "all", label: "All time" },
];

export function InsightsPage() {
  const { data } = useLedgerContext();
  const [timeRange, setTimeRange] = useState<AnalyticsTimeRange>("7d");
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<ActionTaskDto[]>([]);
  const [projects, setProjects] = useState<ProjectSummaryDto[]>([]);
  const [goals, setGoals] = useState<GoalWithMilestonesDto[]>([]);
  const [plannedBlocks, setPlannedBlocks] = useState<PlannedBlockWithTaskDto[]>([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchActionTasksApi().catch(() => []),
      fetchProjectsApi().catch(() => []),
      fetchGoalsApi().catch(() => []),
      fetchPlannedBlocksApi().catch(() => []),
    ]).then(([t, p, g, pb]) => {
      if (cancelled) return;
      setTasks(t);
      setProjects(p);
      setGoals(g);
      setPlannedBlocks(pb);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const analytics = useAnalytics({
    sessions: data.sessions,
    lanes: data.tasks,
    tasks,
    projects,
    goals,
    plannedBlocks,
    timeRange,
  });

  return (
    <>
      <PageHeader
        title="Insights"
        subtitle="Patterns across focus, training and habits."
        actions={
          <Tabs
            label="Time range"
            size="sm"
            items={RANGE_ITEMS}
            value={timeRange}
            onChange={setTimeRange}
          />
        }
      />
      <div className="insight-page stagger">
        <AnalyticsOverviewSection analytics={analytics} loading={loading} />

        <section className="insight-section">
          <SectionHeader title="Pillar balance" />
          <TriPillarDashboard />
        </section>

        <section className="insight-section">
          <SectionHeader title="Estimates and follow-through" />
          <div className="insight-grid-2">
            <EstimationAccuracyCard data={analytics.estimation} />
            <TaskSlippageCard data={analytics.slippage} />
          </div>
        </section>

        <section className="insight-section">
          <InsightsPanel />
        </section>

        <section className="insight-section">
          <FocusHistoryView />
        </section>
      </div>
    </>
  );
}
