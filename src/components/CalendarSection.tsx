import React, { FormEvent } from "react";
import { weekDays } from "../constants";
import { formatDuration, formatLoad } from "../utils/format";
import { monthTitle } from "../utils/date";
import { DayActivityDialog } from "./DayActivityDialog";
import { Button, Card, EmptyState, Field, Icon, IconButton, Input, Select, StatTile, cx } from "./ui";
import {
  CalendarMonthData,
  FocusSession,
  FocusStats,
  FocusTask,
  WorkoutEntry,
  WorkoutStats,
} from "../types/ledger";

interface CalendarSectionProps {
  addManualSession: (e: FormEvent) => void;
  calendar: CalendarMonthData;
  calendarTask?: FocusTask;
  calendarTaskId: string;
  changeMonth: (offset: number) => void;
  completionDialogDate: string | null;
  deleteWorkout: (id: string) => void;
  manualSession: {
    manualTaskId: string;
    manualMinutes: number | string;
    manualNote: string;
    setManualTaskId: (val: string) => void;
    setManualMinutes: (val: number | string) => void;
    setManualNote: (val: string) => void;
  };
  markCompletion: (payload: { taskId: string; date: string }) => void;
  monthDate: Date;
  onOpenCompletionDialog: (date: string) => void;
  removeCompletion: (payload: { taskId: string; date: string }) => void;
  selectedDate: string;
  selectedSessions: FocusSession[];
  selectedTaskTotals: { task: FocusTask; seconds: number }[];
  selectedWorkouts: WorkoutEntry[];
  setCalendarTaskId: (id: string) => void;
  setCompletionDialogDate: (d: string | null) => void;
  setMonthDate: React.Dispatch<React.SetStateAction<Date>>;
  setSelectedDate: (d: string) => void;
  stats: FocusStats;
  tasks: FocusTask[];
  workoutStats: WorkoutStats;
  sessions?: FocusSession[];
  deleteSession?: (sessionId: string) => void;
  addDirectSession?: (
    taskId: string,
    date: string,
    minutes: number,
    note?: string,
  ) => void;
}

export function CalendarSection({
  addDirectSession,
  addManualSession,
  calendar,
  calendarTask,
  calendarTaskId,
  changeMonth,
  completionDialogDate,
  deleteSession,
  deleteWorkout,
  manualSession,
  markCompletion,
  monthDate,
  onOpenCompletionDialog,
  removeCompletion,
  selectedDate,
  selectedSessions,
  selectedTaskTotals,
  selectedWorkouts,
  sessions,
  setCalendarTaskId,
  setCompletionDialogDate,
  setMonthDate,
  setSelectedDate,
  stats,
  tasks,
  workoutStats,
}: CalendarSectionProps) {
  const dialogManual = completionDialogDate
    ? calendar.manualCompletionDates.has(completionDialogDate)
    : false;
  const dialogAuto = completionDialogDate
    ? calendar.autoCompletionDates.has(completionDialogDate)
    : false;

  const openCompletionDialog = (date: string) => {
    setSelectedDate(date);
    onOpenCompletionDialog(date);
  };

  // Heat is relative to the busiest day of the visible month.
  const maxDaySeconds = calendar.monthDays.reduce((max, day) => {
    if (!day) return max;
    return Math.max(max, stats.byDate.get(day.dateKey)?.seconds ?? 0);
  }, 0);

  return (
    <section className="cal" aria-label="Calendar">
      <div className="cal-toolbar">
        <div className="cal-toolbar__month">
          <IconButton icon="chevron-left" label="Previous month" onClick={() => changeMonth(-1)} />
          <h2 className="cal-toolbar__title display">{monthTitle(monthDate)}</h2>
          <IconButton icon="chevron-right" label="Next month" onClick={() => changeMonth(1)} />
          <Button size="sm" onClick={() => setMonthDate(new Date())}>Today</Button>
        </div>
        <label className="cal-toolbar__lane">
          <span className="muted">Track task</span>
          <Select
            aria-label="Task to track in calendar"
            onChange={(event) => setCalendarTaskId(event.target.value)}
            value={calendarTaskId}
          >
            {tasks.map((task) => (
              <option key={task.id} value={task.id}>
                {task.name}
              </option>
            ))}
          </Select>
        </label>
      </div>

      <div className="cal-summary">
        <StatTile
          label={calendarTask ? `${calendarTask.name} days` : "Completion days"}
          value={calendar.completionDays}
          pillar="habit"
        />
        <StatTile label="Checked manually" value={calendar.manualCompletionDays} pillar="habit" />
        <StatTile label="From focus time" value={calendar.focusCompletionDays} pillar="focus" />
        <StatTile label="Focus this month" value={formatDuration(calendar.monthSeconds)} pillar="focus" />
      </div>

      <div className="cal-layout">
        <Card className="cal-card" flush>
          <div className="cal-grid" role="group" aria-label="Monthly task completion calendar">
            {weekDays.map((day) => (
              <span className="cal-weekday" key={day} aria-hidden="true">
                {day}
              </span>
            ))}

            {calendar.monthDays.map((day, index) => {
              if (!day) {
                return <span className="cal-empty" key={`empty-${index}`} aria-hidden="true" />;
              }

              const dayStats = stats.byDate.get(day.dateKey);
              const workoutDayStats = workoutStats.byDate.get(day.dateKey);
              const hasWorkout = Boolean(workoutDayStats && workoutDayStats.entries.length > 0);
              const seconds = dayStats?.seconds ?? 0;
              const heat = maxDaySeconds > 0 ? seconds / maxDaySeconds : 0;

              const taskDots = tasks
                .map((task) => ({ id: task.id, name: task.name, color: task.color, seconds: dayStats?.byTask.get(task.id) ?? 0 }))
                .filter((task) => task.seconds > 0)
                .sort((a, b) => b.seconds - a.seconds)
                .slice(0, 3);

              const manual = calendar.manualCompletionDates.has(day.dateKey);
              const auto = calendar.autoCompletionDates.has(day.dateKey);
              const completionState = manual && auto ? "both" : manual ? "manual" : auto ? "auto" : "";

              const label = [
                day.dateKey,
                completionState ? `${completionState} completion` : "no completion",
                seconds > 0 ? `${formatDuration(seconds)} focus` : "",
                hasWorkout ? "workout logged" : "",
              ]
                .filter(Boolean)
                .join(", ");

              return (
                <button
                  aria-label={label}
                  aria-pressed={selectedDate === day.dateKey}
                  className={cx(
                    "cal-day",
                    day.isToday && "is-today",
                    selectedDate === day.dateKey && "is-selected",
                    heat > 0 && "has-heat",
                    completionState && `is-done is-done--${completionState}`,
                  )}
                  style={{ "--heat": heat.toFixed(2) } as React.CSSProperties}
                  key={day.dateKey}
                  onClick={() => openCompletionDialog(day.dateKey)}
                  type="button"
                >
                  <span className="cal-day__num mono">{day.day}</span>
                  {completionState ? <Icon name="check" size={14} className="cal-day__check" /> : null}
                  <span className="cal-day__time mono">{seconds > 0 ? formatDuration(seconds) : ""}</span>
                  <span className="cal-day__dots" aria-hidden="true">
                    {taskDots.map((task) => (
                      <span
                        key={task.id}
                        className="cal-dot"
                        title={task.name}
                        style={{ "--dot": task.color } as React.CSSProperties}
                      />
                    ))}
                    {hasWorkout ? <span className="cal-dot cal-dot--workout" title="Workout logged" /> : null}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="cal-legend">
            <span className="cal-legend__item"><Icon name="check" size={14} /> Completed</span>
            <span className="cal-legend__item"><span className="cal-dot cal-dot--workout" /> Workout</span>
            <span className="cal-legend__item"><span className="cal-legend__heat" /> More focus time</span>
          </div>
        </Card>

        <Card
          className="cal-detail"
          as="aside"
          title={formatSelected(selectedDate)}
          actions={
            <Button size="sm" variant="ghost" onClick={() => openCompletionDialog(selectedDate)}>
              Open day
            </Button>
          }
        >
          <form className="cal-detail__form" onSubmit={addManualSession}>
            <h3 className="cal-detail__sub">Add a session</h3>
            <Field label="Task">
              <Select
                value={manualSession.manualTaskId}
                onChange={(event) => manualSession.setManualTaskId(event.target.value)}
              >
                {tasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="cal-detail__pair">
              <Field label="Minutes">
                <Input
                  type="number"
                  min="1"
                  step="5"
                  inputMode="numeric"
                  enterKeyHint="next"
                  value={manualSession.manualMinutes}
                  onChange={(event) => manualSession.setManualMinutes(event.target.value)}
                />
              </Field>
              <Field label="Note">
                <Input
                  value={manualSession.manualNote}
                  enterKeyHint="done"
                  onChange={(event) => manualSession.setManualNote(event.target.value)}
                  placeholder="What did you work on?"
                />
              </Field>
            </div>
            <Button type="submit" variant="primary" icon="plus" block>Add session</Button>
          </form>

          <div className="cal-detail__block">
            <h3 className="cal-detail__sub">Time by task</h3>
            {selectedTaskTotals.length ? (
              selectedTaskTotals.map(({ task, seconds }) => (
                <div className="cal-row" key={task.id}>
                  <span className="cal-dot" style={{ "--dot": task.color } as React.CSSProperties} />
                  <span className="cal-row__name truncate">{task.name}</span>
                  <time className="mono">{formatDuration(seconds)}</time>
                </div>
              ))
            ) : (
              <EmptyState compact title="No focus logged" body="Nothing recorded for this day." />
            )}
          </div>

          <div className="cal-detail__block">
            <h3 className="cal-detail__sub">Sessions</h3>
            {selectedSessions.length ? (
              selectedSessions.map((session) => {
                const task = tasks.find((item) => item.id === session.taskId);
                return (
                  <div className="cal-row" key={session.id}>
                    <span className="cal-dot" style={{ "--dot": task?.color } as React.CSSProperties} />
                    <span className="cal-row__name">
                      <span className="truncate">{task?.name ?? "Archived task"}</span>
                      {session.note ? <span className="cal-row__note truncate">{session.note}</span> : null}
                    </span>
                    <time className="mono">{formatDuration(session.seconds)}</time>
                  </div>
                );
              })
            ) : (
              <p className="muted">No sessions recorded.</p>
            )}
          </div>

          <div className="cal-detail__block">
            <h3 className="cal-detail__sub">Workouts</h3>
            {selectedWorkouts.length ? (
              selectedWorkouts.map((workout) => (
                <div className="cal-row" key={workout.id}>
                  <span className="cal-dot cal-dot--workout" />
                  <span className="cal-row__name">
                    <span className="truncate">{workout.exercise}</span>
                    <span className="cal-row__note truncate">{workoutSummary(workout)}</span>
                  </span>
                  <IconButton
                    size="sm"
                    variant="danger"
                    icon="trash"
                    label={`Delete ${workout.exercise}`}
                    onClick={() => deleteWorkout(workout.id)}
                  />
                </div>
              ))
            ) : (
              <p className="muted">No workouts on this day.</p>
            )}
          </div>
        </Card>
      </div>

      <DayActivityDialog
        date={completionDialogDate}
        hasAutoCompletion={dialogAuto}
        hasManualCompletion={dialogManual}
        onAddDirectSession={addDirectSession}
        onClose={() => setCompletionDialogDate(null)}
        onDeleteSession={deleteSession}
        onDeleteWorkout={deleteWorkout}
        onMarkCompletion={markCompletion}
        onRemoveCompletion={removeCompletion}
        onSelectTask={setCalendarTaskId}
        sessions={sessions ?? selectedSessions}
        task={calendarTask || tasks[0]}
        tasks={tasks}
        workouts={
          completionDialogDate
            ? workoutStats.byDate.get(completionDialogDate)?.entries ?? []
            : []
        }
      />
    </section>
  );
}

function formatSelected(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}

function workoutSummary(w: WorkoutEntry): string {
  if (w.kind === "strength") {
    const vol = (w.sets || 0) * (w.reps || 0) * (w.weight || 0);
    const parts = [w.sets != null && w.reps != null ? `${w.sets} x ${w.reps}` : "", w.weight != null ? `${w.weight} kg` : "", vol > 0 ? formatLoad(vol) : ""];
    return parts.filter(Boolean).join(" / ");
  }
  return [w.durationMinutes != null ? `${w.durationMinutes} min` : ""].filter(Boolean).join(" / ");
}
