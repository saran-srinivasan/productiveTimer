import React, { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import {
  fetchPlannedBlocksApi,
  updatePlannedBlockApi,
  fetchActionTasksApi,
  updateActionTaskApi,
  fetchGoalsApi,
  fetchHabitsApi,
  fetchDailyReviewApi,
} from "../../apiClient";
import {
  PlannedBlockWithTaskDto,
  ActionTaskDto,
  GoalWithMilestonesDto,
  HabitWithHistoryDto,
  DailyReviewDto,
} from "../../types/api";
import { useLedgerContext } from "../../context/LedgerContext";
import { formatDuration } from "../../utils/format";
import { addDaysKey, parseTimestamp, todayKey } from "../../utils/date";
import { Badge, Button, Card, Icon, ProgressBar, Skeleton, StatTile, useToast } from "../ui";
import { AdaptivePlanModal } from "../planner/AdaptivePlanModal";

interface TriPillarDashboardProps {
  onOpenQuickCapture?: () => void;
}

export const TriPillarDashboard: React.FC<TriPillarDashboardProps> = ({
  onOpenQuickCapture,
}) => {
  const { stats, taskActions, data } = useLedgerContext();
  const toast = useToast();
  const today = todayKey();

  // State
  const [plannedBlocks, setPlannedBlocks] = useState<PlannedBlockWithTaskDto[]>([]);
  const [tasks, setTasks] = useState<ActionTaskDto[]>([]);
  const [goals, setGoals] = useState<GoalWithMilestonesDto[]>([]);
  const [habits, setHabits] = useState<HabitWithHistoryDto[]>([]);
  const [dailyReview, setDailyReview] = useState<DailyReviewDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [adaptiveModalOpen, setAdaptiveModalOpen] = useState<boolean>(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [blocksRes, tasksRes, goalsRes, habitsRes, reviewRes] = await Promise.all([
        fetchPlannedBlocksApi({ date: today }).catch(() => []),
        fetchActionTasksApi().catch(() => []),
        fetchGoalsApi().catch(() => []),
        fetchHabitsApi().catch(() => []),
        fetchDailyReviewApi(today).catch(() => null),
      ]);
      setPlannedBlocks(blocksRes);
      setTasks(tasksRes);
      setGoals(goalsRes);
      setHabits(habitsRes);
      setDailyReview(reviewRes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [today]);

  // Pillar 1 Calculations: today's plan
  const todayTasks = tasks.filter((t) => {
    if (t.status === "completed" || t.status === "archived") return false;
    return t.due_at === today || t.priority === "urgent" || t.priority === "high";
  });

  const handleToggleTask = async (taskId: string) => {
    try {
      await updateActionTaskApi(taskId, {
        status: "completed",
        completed_at: new Date().toISOString(),
      });
      toast.success("Task completed");
      await loadData();
    } catch (err: any) {
      toast.error("Failed to complete task: " + err.message);
    }
  };

  const handleToggleBlock = async (block: PlannedBlockWithTaskDto) => {
    try {
      const nextStatus = block.status === "completed" ? "planned" : "completed";
      await updatePlannedBlockApi(block.id, { status: nextStatus });
      await loadData();
    } catch (err: any) {
      toast.error("Failed to update block: " + err.message);
    }
  };

  // Pillar 2 Calculations: progress
  const plannedSecondsToday = plannedBlocks.reduce((acc, b) => {
    const [sh, sm] = b.start_at.split(":").map(Number);
    const [eh, em] = b.end_at.split(":").map(Number);
    const durationMin = Math.max(0, eh * 60 + em - (sh * 60 + sm));
    return acc + durationMin * 60;
  }, 0);

  const actualSecondsToday = stats.todaySeconds;
  const plannedVsActualPct =
    plannedSecondsToday > 0
      ? Math.round((actualSecondsToday / plannedSecondsToday) * 100)
      : 100;

  const completedHabitsToday = habits.filter((h) =>
    h.recent_dates?.includes(today),
  ).length;
  const activeHabitsTotal = habits.filter((h) => h.active).length;

  const completedTasksTodayCount = tasks.filter(
    (t) => t.status === "completed" && t.completed_at?.startsWith(today),
  ).length;

  const activeGoals = goals.filter((g) => g.status === "in_progress").slice(0, 3);

  // Pillar 3 Calculations: attention
  const overdueTasks = tasks.filter((t) => {
    if (t.status === "completed" || t.status === "archived") return false;
    return Boolean(t.due_at && t.due_at < today);
  });

  const slippingGoals = goals.filter((g) => {
    if (g.status !== "in_progress") return false;
    if (!g.target_date) return false;
    const daysLeft = Math.ceil(
      (parseTimestamp(g.target_date).getTime() - parseTimestamp(today).getTime()) /
        (1000 * 60 * 60 * 24),
    );
    const pct = g.target_value > 0 ? (g.current_value / g.target_value) * 100 : 0;
    return daysLeft >= 0 && daysLeft <= 7 && pct < 70;
  });

  const sevenDaysAgo = addDaysKey(today, -6);
  const workoutsThisWeek = data.workouts.filter((w) => w.date >= sevenDaysAgo).length;
  const alertCount = overdueTasks.length + slippingGoals.length;

  const handleRescheduleOverdue = async (taskId: string) => {
    try {
      await updateActionTaskApi(taskId, { due_at: today });
      toast.success("Moved to today");
      await loadData();
    } catch (err: any) {
      toast.error("Failed to reschedule task: " + err.message);
    }
  };

  const priorityTone = (p: string) => (p === "urgent" ? "danger" : p === "high" ? "habit" : "neutral");

  return (
    <div className="insight-balance">
      <div className="insight-balance__actions">
        <Button id="open-adaptive-plan-modal-btn" icon="sparkle" variant="primary" pillar="plan" onClick={() => setAdaptiveModalOpen(true)}>
          Auto-plan day
        </Button>
        <Button icon="sync" variant="ghost" loading={loading} onClick={loadData}>
          Refresh
        </Button>
      </div>

      <div className="insight-tiles insight-tiles--3 stagger">
        <StatTile label="Focus, past 7 days" value={formatDuration(stats.weekSeconds)} pillar="focus" hint={`${formatDuration(stats.todaySeconds)} today`} />
        <StatTile label="Workouts, past 7 days" value={workoutsThisWeek} pillar="train" />
        {loading ? (
          <Skeleton height={84} />
        ) : (
          <StatTile label="Habits done today" value={`${completedHabitsToday} / ${activeHabitsTotal}`} pillar="habit" />
        )}
      </div>

      {loading ? (
        <div className="insight-grid-3">
          <Skeleton height={220} />
          <Skeleton height={220} />
          <Skeleton height={220} />
        </div>
      ) : (
        <div className="insight-grid-3">
          <Card
            title="Today's plan"
            pillar="focus"
            actions={<Link to="/planner" className="link-more">Day planner <Icon name="arrow-right" size={14} /></Link>}
          >
            <div className="stack">
              <div>
                <h4 className="insight-subhead">Scheduled blocks ({plannedBlocks.length})</h4>
                {plannedBlocks.length > 0 ? (
                  <ul className="insight-plain-list">
                    {plannedBlocks.map((b) => (
                      <li key={b.id} className="list-row">
                        <button
                          type="button"
                          className={b.status === "completed" ? "check-btn is-checked" : "check-btn"}
                          aria-label={b.status === "completed" ? "Mark block not done" : "Mark block done"}
                          aria-pressed={b.status === "completed"}
                          onClick={() => handleToggleBlock(b)}
                        >
                          {b.status === "completed" && <Icon name="check" size={14} />}
                        </button>
                        <span className={b.status === "completed" ? "truncate muted insight-done" : "truncate"}>
                          {b.task_title || "Free block"}
                        </span>
                        <span className="spacer" />
                        <span className="mono muted">{b.start_at} - {b.end_at}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted insight-note">
                    No time blocks today.{" "}
                    <button type="button" className="insight-linkbtn" onClick={() => setAdaptiveModalOpen(true)}>
                      Auto-plan the day
                    </button>
                  </p>
                )}
              </div>

              <div>
                <h4 className="insight-subhead">High priority and due today ({todayTasks.length})</h4>
                {todayTasks.length > 0 ? (
                  <ul className="insight-plain-list">
                    {todayTasks.map((t) => (
                      <li key={t.id} className="list-row">
                        <button
                          type="button"
                          className={t.status === "completed" ? "check-btn is-checked" : "check-btn"}
                          aria-label={`Mark "${t.title}" complete`}
                          onClick={() => handleToggleTask(t.id)}
                        >
                          {t.status === "completed" && <Icon name="check" size={14} />}
                        </button>
                        <Badge tone={priorityTone(t.priority)}>{t.priority}</Badge>
                        <span className="truncate" title={t.title}>{t.title}</span>
                        <span className="spacer" />
                        {t.estimate_minutes ? <span className="mono muted">{t.estimate_minutes}m</span> : null}
                        <Button
                          size="sm"
                          icon="play"
                          aria-label={`Start focus on ${t.title}`}
                          onClick={() => {
                            const laneId = t.focus_task_id || data?.tasks?.[0]?.id;
                            if (laneId) taskActions.startTask(laneId);
                          }}
                        >
                          Focus
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted insight-note">No critical deadlines today.</p>
                )}
              </div>
            </div>
          </Card>

          <Card
            title="Progress"
            pillar="habit"
            actions={<Link to="/goals" className="link-more">Goals <Icon name="arrow-right" size={14} /></Link>}
          >
            <div className="stack">
              <div>
                <div className="insight-row-head">
                  <span className="muted">Planned vs actual focus today</span>
                  <strong className="mono">{formatDuration(actualSecondsToday)} / {formatDuration(plannedSecondsToday)}</strong>
                </div>
                <ProgressBar value={Math.min(100, plannedVsActualPct)} pillar="focus" label="Planned versus actual focus today" />
                <p className="muted insight-note">Delivery {plannedVsActualPct}% - {completedTasksTodayCount} tasks done today</p>
              </div>

              <div>
                <h4 className="insight-subhead">Active goals</h4>
                {activeGoals.length > 0 ? (
                  <ul className="insight-plain-list">
                    {activeGoals.map((g) => {
                      const pct = g.target_value > 0 ? Math.round((g.current_value / g.target_value) * 100) : 0;
                      return (
                        <li key={g.id} className="insight-goal">
                          <div className="insight-row-head">
                            <span className="truncate">{g.title}</span>
                            <span className="mono muted">{g.current_value} / {g.target_value} {g.unit} ({pct}%)</span>
                          </div>
                          <ProgressBar value={pct} pillar="plan" size="sm" label={`${g.title} progress`} />
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="muted insight-note">No active goals yet.</p>
                )}
              </div>
            </div>
          </Card>

          <Card
            title="Needs attention"
            actions={
              <Badge tone={alertCount > 0 ? "danger" : "train"} dot>
                {alertCount > 0 ? `${alertCount} to review` : "All clear"}
              </Badge>
            }
          >
            <div className="stack">
              <div>
                <h4 className="insight-subhead">Overdue tasks ({overdueTasks.length})</h4>
                {overdueTasks.length > 0 ? (
                  <ul className="insight-plain-list">
                    {overdueTasks.slice(0, 3).map((t) => (
                      <li key={t.id} className="list-row">
                        <div className="insight-attn__text">
                          <strong className="truncate">{t.title}</strong>
                          <span className="muted mono">Due {t.due_at}</span>
                        </div>
                        <span className="spacer" />
                        <Button size="sm" onClick={() => handleRescheduleOverdue(t.id)}>Move to today</Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted insight-note">No overdue tasks.</p>
                )}
              </div>

              <div>
                <h4 className="insight-subhead">Slipping goals ({slippingGoals.length})</h4>
                {slippingGoals.length > 0 ? (
                  <ul className="insight-plain-list">
                    {slippingGoals.map((g) => (
                      <li key={g.id} className="list-row">
                        <div className="insight-attn__text">
                          <strong className="truncate">{g.title}</strong>
                          <span className="muted mono">
                            Due {g.target_date}, {Math.round((g.current_value / g.target_value) * 100)}% done
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted insight-note">All active goals are on schedule.</p>
                )}
              </div>

              <div className="insight-row-head">
                <span className="muted">Daily review</span>
                <Badge tone={dailyReview ? "train" : "habit"}>{dailyReview ? "Done" : "Pending"}</Badge>
              </div>
              {!dailyReview && (
                <p className="muted insight-note">Reflect on your day to record energy and focus ratings.</p>
              )}
            </div>
          </Card>
        </div>
      )}

      <AdaptivePlanModal
        isOpen={adaptiveModalOpen}
        onClose={() => setAdaptiveModalOpen(false)}
        date={today}
        tasks={tasks}
        existingBlocks={plannedBlocks}
        onPlanApplied={loadData}
      />
    </div>
  );
};
