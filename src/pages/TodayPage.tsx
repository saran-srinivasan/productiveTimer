import React, { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ActivityRings,
  Badge,
  Button,
  Card,
  EmptyState,
  Icon,
  PageHeader,
  Skeleton,
  StatTile,
  Select,
  useToast,
} from "../components/ui";
import { useLedgerContext } from "../context/LedgerContext";
import { useActiveTimer } from "../context/ActiveTimerContext";
import { useNow } from "../hooks/useNow";
import {
  fetchActionTasksApi,
  fetchHabitsApi,
  fetchPlannedBlocksApi,
  fetchWorkoutRoutinesApi,
  toggleHabitApi,
  updateActionTaskApi,
} from "../apiClient";
import { ActionTaskDto, HabitWithHistoryDto } from "../types/api";
import { formatClock, formatDuration, formatLoad } from "../utils/format";
import { formatYearMonthDay, todayKey, todayKeyOffset } from "../utils/date";
import { useDailyGoals } from "../hooks/useDailyGoals";
import { useLiveWorkout } from "../hooks/useLiveWorkout";

// Planner + habits sections key their data by the local calendar day; match them.
const utcDay = (offset = 0) => todayKeyOffset(offset);

const greeting = (): string => {
  const h = new Date().getHours();
  return h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

const fresh = { staleTime: 0, refetchOnMount: "always" as const, retry: false };

function LoadingRows({ rows = 3 }: { rows?: number }) {
  return (
    <div className="stack stack--sm" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={18} />
      ))}
    </div>
  );
}

function MoreLink({ to, children }: { to: "/planner" | "/tasks" | "/calendar" | "/gym" | "/focus" | "/insights"; children: React.ReactNode }) {
  return (
    <Link to={to} className="link-more">
      {children} <Icon name="arrow-up-right" size={14} />
    </Link>
  );
}

function ErrorNote({ what, to }: { what: string; to: "/planner" | "/tasks" | "/calendar" | "/gym" }) {
  return (
    <EmptyState
      compact
      icon="cloud-off"
      title={`${what} unavailable`}
      body="Sign in or reconnect to load this section."
      action={<Link to={to} className="link-more">Open page <Icon name="arrow-up-right" size={14} /></Link>}
    />
  );
}

/* ---------- Focus CTA (subscribes to live timer) ---------- */
function FocusCta() {
  const { data, taskActions } = useLedgerContext();
  const { activeTask, activeElapsed, activeIsPaused } = useActiveTimer();
  const [taskId, setTaskId] = useState("");
  const selected = taskId || data.tasks[0]?.id || "";

  if (activeTask) {
    return (
      <Card className="today-cta-card" title="Focus" pillar="focus" hero as="div">
        <div className="today-focus__body">
          <div className="today-focus__task">
            <Badge tone="focus" dot>{activeIsPaused ? "Paused" : "Focusing"}</Badge>
            <span className="today-focus__name truncate">{activeTask.name}</span>
          </div>
          <div className={activeIsPaused ? "today-focus__clock num is-paused" : "today-focus__clock num"}>
            {formatClock(activeElapsed)}
          </div>
          <div className="row row--wrap">
            {activeIsPaused ? (
              <Button variant="primary" pillar="focus" icon="play" onClick={taskActions.resumeTimer}>Resume</Button>
            ) : (
              <Button variant="secondary" icon="pause" onClick={taskActions.pauseTimer}>Pause</Button>
            )}
            <Button variant="secondary" icon="check" onClick={() => taskActions.logSession()}>Log session</Button>
            <Link to="/focus" className="link-more">Open focus <Icon name="arrow-up-right" size={14} /></Link>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="today-cta-card" title="Focus" pillar="focus" as="div">
      {data.tasks.length === 0 ? (
        <EmptyState
          compact
          icon="timer"
          title="No focus lanes yet"
          body="Create a lane on the Focus page to start tracking time."
          action={<Link to="/focus" className="btn btn--primary btn--md btn--pillar-focus">Set up focus</Link>}
        />
      ) : (
        <div className="today-focus__body">
          <Select aria-label="Focus lane" value={selected} onChange={(e) => setTaskId(e.target.value)} className="today-focus__select">
            {data.tasks.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </Select>
          <Button variant="primary" pillar="focus" size="lg" icon="play" block onClick={() => selected && taskActions.startTask(selected)}>
            Start focus
          </Button>
        </div>
      )}
    </Card>
  );
}

/* ---------- Workout CTA ---------- */
function WorkoutCta() {
  const { live } = useLiveWorkout();
  const routines = useQuery({ queryKey: ["today", "routines"], queryFn: () => fetchWorkoutRoutinesApi(), ...fresh });
  const next = routines.data?.[0];
  return (
    <Link to="/gym" className="today-cta today-cta--train glow-train">
      <span className="today-cta__icon"><Icon name={live ? "play" : "dumbbell"} size={28} /></span>
      <span className="today-cta__text">
        <span className="today-cta__title">{live ? "Resume workout" : "Start workout"}</span>
        <span className="today-cta__sub">
          {live ? "Your session is still live" : next ? `Next up: ${next.name}` : "Log sets, track PRs"}
        </span>
      </span>
      <Icon name="arrow-right" size={22} />
    </Link>
  );
}

/* ---------- Activity rings ---------- */
function RingLegend({ pillar, label, value, hint }: { pillar: "focus" | "train" | "habit"; label: string; value: React.ReactNode; hint: React.ReactNode }) {
  return (
    <li className={`ring-legend ring-legend--${pillar}`}>
      <span className="ring-legend__dot" aria-hidden="true" />
      <span className="ring-legend__text">
        <span className="ring-legend__label">{label}</span>
        <span className="ring-legend__hint">{hint}</span>
      </span>
      <span className="ring-legend__value num">{value}</span>
    </li>
  );
}

/* ---------- Plan card ---------- */
function PlanCard() {
  const today = utcDay();
  const query = useQuery({ queryKey: ["today", "planned-blocks", today], queryFn: () => fetchPlannedBlocksApi({ date: today }), ...fresh });
  const now = useNow(60_000);
  const nowHm = useMemo(() => {
    const d = new Date(now);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }, [now]);

  const blocks = useMemo(() => [...(query.data ?? [])].sort((a, b) => a.start_at.localeCompare(b.start_at)), [query.data]);
  const nowIndex = blocks.findIndex((b) => b.start_at > nowHm);
  const insertAt = nowIndex === -1 ? blocks.length : nowIndex;

  return (
    <Card pillar="plan" title="Today’s plan" actions={<MoreLink to="/planner">Planner</MoreLink>}>
      {query.isLoading ? (
        <LoadingRows />
      ) : query.isError ? (
        <ErrorNote what="Plan" to="/planner" />
      ) : blocks.length === 0 ? (
        <EmptyState
          compact
          icon="calendar"
          title="Nothing scheduled"
          body="Time-block your day to protect space for what matters."
          action={<Link to="/planner" className="btn btn--secondary btn--md">Plan your day</Link>}
        />
      ) : (
        <ol className="today-plan">
          {blocks.map((b, i) => (
            <React.Fragment key={b.id}>
              {i === insertAt && <NowLine time={nowHm} />}
              <li className={b.status === "completed" ? "today-plan__block is-done" : b.end_at <= nowHm ? "today-plan__block is-past" : "today-plan__block"}>
                <span className="today-plan__time mono">{b.start_at}</span>
                <span className="today-plan__bar" style={b.project_color ? ({ "--bar": b.project_color } as React.CSSProperties) : undefined} />
                <span className="today-plan__title truncate">{b.task_title || b.notes || "Focus block"}</span>
                {b.status === "completed" && <Icon name="check" size={14} />}
              </li>
            </React.Fragment>
          ))}
          {insertAt === blocks.length && <NowLine time={nowHm} />}
        </ol>
      )}
    </Card>
  );
}

function NowLine({ time }: { time: string }) {
  return (
    <li className="today-plan__now" aria-label={`Now, ${time}`}>
      <span className="today-plan__time mono">{time}</span>
      <span className="today-plan__nowline" />
    </li>
  );
}

/* ---------- Task helpers ---------- */
const dueDay = (t: ActionTaskDto) => (t.due_at ? t.due_at.slice(0, 10) : null);

function TasksCard({ tasks, loading, error }: { tasks: ActionTaskDto[]; loading: boolean; error: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const today = todayKey();
  const open = tasks
    .filter((t) => t.status !== "completed" && t.status !== "archived" && dueDay(t) && dueDay(t)! <= today)
    .sort((a, b) => (dueDay(a)! < dueDay(b)! ? -1 : 1));

  const complete = useMutation({
    mutationFn: (t: ActionTaskDto) => updateActionTaskApi(t.id, { status: "completed", completed_at: new Date().toISOString() }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["today", "action-tasks"] });
      toast.success("Task completed");
    },
    onError: () => toast.error("Could not update task"),
  });

  return (
    <Card title="Due today" actions={<MoreLink to="/tasks">Tasks</MoreLink>}>
      {loading ? (
        <LoadingRows />
      ) : error ? (
        <ErrorNote what="Tasks" to="/tasks" />
      ) : open.length === 0 ? (
        <EmptyState
          compact
          icon="check"
          title="All clear"
          body="Nothing due today or overdue."
          action={<Link to="/tasks" className="btn btn--secondary btn--md">Open tasks</Link>}
        />
      ) : (
        <ul>
          {open.slice(0, 6).map((t) => (
            <li className="list-row" key={t.id}>
              <button
                type="button"
                className="check-btn"
                aria-label={`Complete ${t.title}`}
                disabled={complete.isPending}
                onClick={() => complete.mutate(t)}
              />
              <span className="today-task__title truncate">{t.title}</span>
              {dueDay(t)! < today && <Badge tone="danger">Overdue</Badge>}
              {(t.priority === "urgent" || t.priority === "high") && <Badge tone="accent">{t.priority}</Badge>}
            </li>
          ))}
          {open.length > 6 && <li className="muted today-more">+{open.length - 6} more</li>}
        </ul>
      )}
    </Card>
  );
}

/* ---------- Habits ---------- */
function HabitsCard({ habits, loading, error, today }: { habits: HabitWithHistoryDto[]; loading: boolean; error: boolean; today: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const toggle = useMutation({
    mutationFn: (h: HabitWithHistoryDto) => toggleHabitApi(h.id, { date: today }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["today", "habits"] }),
    onError: () => toast.error("Could not update habit"),
  });
  const active = habits.filter((h) => h.active);

  return (
    <Card pillar="habit" title="Habits" actions={<MoreLink to="/calendar">All habits</MoreLink>}>
      {loading ? (
        <LoadingRows />
      ) : error ? (
        <ErrorNote what="Habits" to="/calendar" />
      ) : active.length === 0 ? (
        <EmptyState
          compact
          icon="flame"
          title="No habits yet"
          body="Add a daily habit to build a streak."
          action={<Link to="/calendar" className="btn btn--secondary btn--md">Add a habit</Link>}
        />
      ) : (
        <ul>
          {active.map((h) => {
            const done = h.recent_dates.includes(today);
            return (
              <li className="list-row" key={h.id}>
                <button
                  type="button"
                  className={done ? "check-btn is-checked" : "check-btn"}
                  aria-pressed={done}
                  aria-label={`${h.name}: ${done ? "done" : "not done"} today`}
                  disabled={toggle.isPending}
                  onClick={() => toggle.mutate(h)}
                >
                  {done && <Icon name="check" size={12} />}
                </button>
                <span className="truncate">{h.name}</span>
                <span className="spacer" />
                {h.current_streak > 0 && (
                  <Badge tone="habit"><Icon name="flame" size={12} /> {h.current_streak}d</Badge>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* ---------- Training ---------- */
function TrainingCard() {
  const { data, workoutStats } = useLedgerContext();
  const routines = useQuery({ queryKey: ["today", "routines"], queryFn: () => fetchWorkoutRoutinesApi(), ...fresh });
  const last = data.workouts[0];
  const nextRoutine = routines.data?.[0];

  return (
    <Card pillar="train" title="Training" actions={<MoreLink to="/gym">Training</MoreLink>}>
      {!last && !nextRoutine ? (
        <EmptyState
          compact
          icon="dumbbell"
          title="No workouts logged"
          body="Log a session or build a routine to see it here."
          action={<Link to="/gym" className="btn btn--secondary btn--md">Open training</Link>}
        />
      ) : (
        <dl className="today-train">
          {nextRoutine && (
            <div>
              <dt>Next routine</dt>
              <dd>{nextRoutine.name}<span className="muted"> · {nextRoutine.exercises.length} exercises</span></dd>
            </div>
          )}
          {last && (
            <div>
              <dt>Last workout</dt>
              <dd>
                {last.exercise}
                <span className="muted"> · {last.date}
                  {last.kind === "strength" && workoutStats.byDate.get(last.date)
                    ? ` · ${formatLoad(workoutStats.byDate.get(last.date)!.strengthVolume)}`
                    : last.durationMinutes
                      ? ` · ${last.durationMinutes} min`
                      : ""}
                </span>
              </dd>
            </div>
          )}
        </dl>
      )}
    </Card>
  );
}

export function TodayPage() {
  const { stats, workoutStats } = useLedgerContext();
  const { goals } = useDailyGoals();
  const today = utcDay();

  const tasksQ = useQuery({ queryKey: ["today", "action-tasks"], queryFn: () => fetchActionTasksApi(), ...fresh });
  const habitsQ = useQuery({ queryKey: ["today", "habits"], queryFn: () => fetchHabitsApi(), ...fresh });

  const tasks = tasksQ.data ?? [];
  const habits = habitsQ.data ?? [];
  const activeHabits = habits.filter((h) => h.active);

  const localToday = todayKey();
  const dueToday = tasks.filter((t) => dueDay(t) === localToday || (dueDay(t) && dueDay(t)! < localToday && t.status !== "completed" && t.status !== "archived"));
  const doneToday = dueToday.filter((t) => t.status === "completed").length;
  const habitsDone = activeHabits.filter((h) => h.recent_dates.includes(today)).length;
  const habitsLeft = activeHabits.length - habitsDone;

  const last7 = useMemo(() => Array.from({ length: 7 }, (_, i) => utcDay(-i)), []);
  const habitRate = activeHabits.length
    ? Math.round(
        (activeHabits.reduce((sum, h) => sum + h.recent_dates.filter((d) => last7.includes(d)).length, 0) /
          (activeHabits.length * 7)) *
          100,
      )
    : null;

  // Training: distinct workout days in the last 7 local days vs the weekly goal.
  const trainedToday = workoutStats.byDate.has(localToday);
  const trainDays = useMemo(() => {
    let n = 0;
    for (let i = 0; i < 7; i += 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      if (workoutStats.byDate.has(formatYearMonthDay(d))) n += 1;
    }
    return n;
  }, [workoutStats.byDate]);

  const focusMinutes = Math.floor(stats.todaySeconds / 60);
  const closed =
    (focusMinutes >= goals.focusMinutes ? 1 : 0) +
    (trainDays >= goals.workoutDays ? 1 : 0) +
    (activeHabits.length > 0 && habitsDone >= activeHabits.length ? 1 : 0);

  const summary = [
    tasksQ.data ? `${doneToday} of ${dueToday.length} tasks done` : null,
    habitsQ.data ? `${habitsLeft} ${habitsLeft === 1 ? "habit" : "habits"} left` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="today">
      <PageHeader
        title={<>{greeting()}</>}
        subtitle={<>{dateLabel}{summary && <span className="today__summary"> · {summary}</span>}</>}
        actions={
          stats.currentStreak > 0 ? (
            <Badge tone="train"><Icon name="flame" size={12} /> {stats.currentStreak} day streak</Badge>
          ) : undefined
        }
      />

      <section className="today-top" aria-label="Today at a glance">
        <Card hero className="today-rings" as="div">
          <ActivityRings
            size={176}
            stroke={16}
            rings={[
              { value: focusMinutes, max: goals.focusMinutes, pillar: "focus", label: `Focus: ${focusMinutes} of ${goals.focusMinutes} minutes` },
              { value: trainDays, max: goals.workoutDays, pillar: "train", label: `Training: ${trainDays} of ${goals.workoutDays} days this week` },
              { value: habitsDone, max: activeHabits.length, pillar: "habit", label: `Habits: ${habitsDone} of ${activeHabits.length} done today` },
            ]}
          >
            <span className="today-rings__count num">{closed}<span className="today-rings__of">/3</span></span>
            <span className="today-rings__caption">goals hit</span>
          </ActivityRings>
          <ul className="today-rings__legend">
            <RingLegend
              pillar="focus"
              label="Focus"
              value={formatDuration(stats.todaySeconds)}
              hint={`goal ${goals.focusMinutes} min`}
            />
            <RingLegend
              pillar="train"
              label="Training"
              value={`${trainDays}/${goals.workoutDays}`}
              hint={trainedToday ? "days this week · trained today" : "days this week"}
            />
            <RingLegend
              pillar="habit"
              label="Habits"
              value={habitsQ.data ? `${habitsDone}/${activeHabits.length}` : "–"}
              hint="done today"
            />
          </ul>
        </Card>
        <div className="today-ctas">
          <WorkoutCta />
          <FocusCta />
        </div>
      </section>

      <div className="today-grid stagger">
        <PlanCard />
        <TasksCard tasks={tasks} loading={tasksQ.isLoading} error={tasksQ.isError} />
        <HabitsCard habits={habits} loading={habitsQ.isLoading} error={habitsQ.isError} today={today} />
        <TrainingCard />
      </div>

      <section aria-label="This week" className="today-week">
        <h2 className="section-header__title today-week__title">This week</h2>
        <div className="today-week__grid">
          <StatTile pillar="focus" label="Focus time" value={formatDuration(stats.weekSeconds)} hint="last 7 days" />
          <StatTile pillar="train" label="Workouts" value={workoutStats.weekEntries} hint="entries logged" />
          <StatTile label="Streak" value={`${stats.currentStreak}d`} hint={stats.currentStreak > 0 ? "keep it going" : "start today"} />
          <StatTile pillar="habit" label="Habit completion" value={habitRate === null ? "—" : `${habitRate}%`} hint={habitRate === null ? "no habits yet" : "last 7 days"} />
        </div>
        <MoreLink to="/insights">See all insights</MoreLink>
      </section>
    </div>
  );
}
