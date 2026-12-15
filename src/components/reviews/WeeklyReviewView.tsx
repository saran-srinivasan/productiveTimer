import React, { useState, useEffect } from "react";
import { fetchWeeklyReviewApi } from "../../apiClient";
import { DailyReviewDto, WeeklyReviewSummaryDto } from "../../types/api";
import { Button, Card, EmptyState, IconButton, Skeleton, StatTile } from "../ui";
import { formatYearMonthDay, parseTimestamp } from "../../utils/date";

interface WeeklyReviewViewProps {
  isOpen: boolean;
  /** Kept for API compatibility; the view is now rendered in-page. */
  onClose?: () => void;
  /** Open the daily review editor for a given YYYY-MM-DD day. */
  onEditDay?: (date: string) => void;
  /** Change to force a reload (e.g. after saving a daily review). */
  refreshKey?: number;
}

// Start of week (Monday) as a local day key.
const getStartOfWeek = (d: Date): string => {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setDate(diff);
  return formatYearMonthDay(date);
};

const longDate = (key: string): string => {
  const d = new Date(key + "T00:00:00Z");
  if (isNaN(d.getTime())) return key;
  return d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
};

const rangeLabel = (start: string, end: string): string => {
  const fmt = (k: string) => {
    const d = new Date(k + "T00:00:00Z");
    return isNaN(d.getTime()) ? k : d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  };
  return `${fmt(start)} to ${fmt(end)}`;
};

// ISO-8601 week number of a day key.
const isoWeek = (key: string): number => {
  const d = parseTimestamp(key);
  if (isNaN(d.getTime())) return 0;
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
};

const average = (items: DailyReviewDto[], pick: (r: DailyReviewDto) => number | null | undefined): string => {
  const vals = items.map(pick).filter((v): v is number => typeof v === "number" && v > 0);
  if (!vals.length) return "-";
  return (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1);
};

export const WeeklyReviewView: React.FC<WeeklyReviewViewProps> = ({ isOpen, onEditDay, refreshKey = 0 }) => {
  const [startDate, setStartDate] = useState<string>(() => getStartOfWeek(new Date()));
  const [summary, setSummary] = useState<WeeklyReviewSummaryDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState<number>(0);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const loadWeekly = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await fetchWeeklyReviewApi(startDate);
        if (!cancelled) setSummary(data);
      } catch (err: any) {
        if (!cancelled) setError(err.message || "Failed to load weekly review");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadWeekly();
    return () => {
      cancelled = true;
    };
  }, [isOpen, startDate, refreshKey, retry]);

  if (!isOpen) return null;

  const handleShiftWeek = (weeks: number) => {
    const d = parseTimestamp(startDate);
    d.setDate(d.getDate() + weeks * 7);
    setStartDate(formatYearMonthDay(d));
  };

  const totalFocusHours = summary ? Math.floor(summary.total_focus_seconds / 3600) : 0;
  const totalFocusMins = summary ? Math.floor((summary.total_focus_seconds % 3600) / 60) : 0;

  return (
    <article className="review-week">
      <header className="review-week__bar">
        <IconButton icon="chevron-left" label="Previous week" onClick={() => handleShiftWeek(-1)} />
        <div className="review-week__range">
          <span className="review-week__num num" aria-hidden="true">{isoWeek(startDate)}</span>
          <div className="review-week__text">
            <span className="review-week__kicker">Week {isoWeek(startDate)}</span>
            <h2 className="review-week__title display">{summary ? rangeLabel(summary.start_date, summary.end_date) : startDate}</h2>
          </div>
        </div>
        <IconButton icon="chevron-right" label="Next week" onClick={() => handleShiftWeek(1)} />
        <Button size="sm" variant="secondary" onClick={() => setStartDate(getStartOfWeek(new Date()))}>This week</Button>
      </header>

      {loading ? (
        <div className="stack" aria-busy="true" aria-label="Loading weekly review">
          <Skeleton height={84} />
          <Skeleton height={140} />
        </div>
      ) : error ? (
        <EmptyState
          icon="cloud-off"
          title="Weekly review unavailable"
          body={error}
          action={<Button onClick={() => setRetry((n) => n + 1)}>Try again</Button>}
        />
      ) : summary ? (
        <>
          <section className="review-section">
            <h3 className="review-section__title display">The week in numbers</h3>
            <div className="review-numbers">
              <StatTile label="Focus time" value={`${totalFocusHours}h ${totalFocusMins}m`} pillar="focus" />
              <StatTile label="Tasks closed" value={summary.completed_tasks_count} pillar="plan" />
              <StatTile label="Workouts" value={summary.workout_count} pillar="train" />
              <StatTile
                label="Training volume"
                value={`${(summary.total_workout_volume || 0).toLocaleString()} kg`}
                pillar="train"
              />
              <StatTile label="Habit adherence" value={`${Math.round(summary.habit_completion_rate * 100)}%`} pillar="habit" />
              <StatTile
                label="Reviews written"
                value={`${summary.daily_reviews.length}/7`}
                pillar="habit"
                hint={`Energy ${average(summary.daily_reviews, (r) => r.energy_rating)} / Focus ${average(summary.daily_reviews, (r) => r.focus_rating)}`}
              />
            </div>
          </section>

          <section className="review-section">
            <h3 className="review-section__title display">Daily reflections</h3>
            {summary.daily_reviews.length === 0 ? (
              <EmptyState
                compact
                icon="book"
                title="No reviews this week"
                body="Write a daily review and it will appear here as part of your weekly retrospective."
                action={
                  onEditDay ? (
                    <Button variant="primary" onClick={() => onEditDay(summary.end_date)}>Write a review</Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="review-entries">
                {summary.daily_reviews.map((rev) => (
                  <Card key={rev.id} className="review-entry" as="article">
                    <header className="review-entry__head">
                      <h4 className="review-entry__date display">{longDate(rev.review_date)}</h4>
                      <div className="review-entry__ratings">
                        {rev.energy_rating ? <span className="review-entry__pill review-entry__pill--energy">Energy <b className="num">{rev.energy_rating}</b>/5</span> : null}
                        {rev.focus_rating ? <span className="review-entry__pill review-entry__pill--focus">Focus <b className="num">{rev.focus_rating}</b>/5</span> : null}
                        {onEditDay ? (
                          <IconButton size="sm" icon="edit" label={`Edit review for ${rev.review_date}`} onClick={() => onEditDay(rev.review_date)} />
                        ) : null}
                      </div>
                    </header>
                    {rev.accomplishments && (
                      <div className="review-entry__block">
                        <h5 className="review-entry__label">Got done</h5>
                        <p>{rev.accomplishments}</p>
                      </div>
                    )}
                    {rev.blockers && (
                      <div className="review-entry__block">
                        <h5 className="review-entry__label">In the way</h5>
                        <p>{rev.blockers}</p>
                      </div>
                    )}
                    {rev.reflection && (
                      <div className="review-entry__block">
                        <h5 className="review-entry__label">Reflection</h5>
                        <p>{rev.reflection}</p>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </article>
  );
};
