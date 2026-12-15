import React, { useEffect, useState } from "react";
import { fetchInsightsApi } from "../../apiClient";
import { InsightsResponseDto } from "../../types/api";
import { Button, Card, EmptyState, ProgressBar, Skeleton } from "../ui";
import { InsightCard } from "./InsightCard";

export const InsightsPanel: React.FC = () => {
  const [data, setData] = useState<InsightsResponseDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadInsights = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchInsightsApi();
      setData(res);
    } catch (err: any) {
      setError(err.message || "Failed to load insights");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInsights();
  }, []);

  const daysLogged = data?.days_logged || 0;
  const hasSufficientData = data?.has_sufficient_data ?? false;
  const insights = data?.insights || [];

  let body: React.ReactNode;
  if (loading && !data) {
    body = (
      <div className="stack">
        <Skeleton height={72} />
        <Skeleton height={72} />
      </div>
    );
  } else if (error) {
    body = (
      <EmptyState
        compact
        icon="alert"
        title="Insights are unavailable"
        body={error}
        action={<Button size="sm" onClick={loadInsights}>Try again</Button>}
      />
    );
  } else if (!hasSufficientData) {
    body = (
      <div className="insight-baseline">
        <p>
          Insights need at least 7 days of focus logs to spot reliable patterns in pace, planning bias and capacity.
        </p>
        <ProgressBar value={daysLogged} max={7} pillar="focus" label="Days logged" />
        <span className="mono muted">{daysLogged} of 7 days logged</span>
      </div>
    );
  } else if (insights.length > 0) {
    body = (
      <div className="insight-list">
        {insights.map((i) => (
          <InsightCard key={i.id} insight={i} />
        ))}
      </div>
    );
  } else {
    body = (
      <EmptyState compact icon="check" title="Nothing to flag" body="No anomalies across projects, goals or schedule delivery." />
    );
  }

  return (
    <Card
      title="Generated insights"
      actions={
        <Button size="sm" variant="ghost" icon="sync" loading={loading && !!data} onClick={loadInsights}>
          Refresh
        </Button>
      }
    >
      {body}
    </Card>
  );
};
