import React, { useEffect, useState, useMemo, FormEvent } from "react";
import { formatDuration, formatLoad } from "../utils/format";
import { parseTimestamp } from "../utils/date";
import { FocusSession, FocusTask, WorkoutEntry } from "../types/ledger";
import { Badge, Button, Chip, Field, Icon, IconButton, Input, Modal, ProgressBar, StatTile, useToast } from "./ui";

export interface DayActivityDialogProps {
  date: string | null;
  task?: FocusTask;
  tasks: FocusTask[];
  onSelectTask: (taskId: string) => void;
  sessions: FocusSession[];
  workouts?: WorkoutEntry[];
  hasAutoCompletion: boolean;
  hasManualCompletion: boolean;
  onClose: () => void;
  onMarkCompletion: (payload: { taskId: string; date: string }) => void;
  onRemoveCompletion: (payload: { taskId: string; date: string }) => void;
  onDeleteSession?: (sessionId: string) => void;
  onDeleteWorkout?: (workoutId: string) => void;
  onAddDirectSession?: (
    taskId: string,
    date: string,
    minutes: number,
    note?: string,
  ) => void;
}

const formatHeaderDate = (dateStr: string): string => {
  try {
    const [year, month, day] = dateStr.split("-").map(Number);
    const d = new Date(year, month - 1, day);
    return d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
};

const formatSessionTime = (isoString?: string): string => {
  if (!isoString) return "";
  try {
    const d = parseTimestamp(isoString);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
};

export function DayActivityDialog({
  date,
  task,
  tasks,
  onSelectTask,
  sessions,
  workouts,
  hasAutoCompletion,
  hasManualCompletion,
  onClose,
  onMarkCompletion,
  onRemoveCompletion,
  onDeleteSession,
  onDeleteWorkout,
  onAddDirectSession,
}: DayActivityDialogProps) {
  const toast = useToast();
  const [quickMinutes, setQuickMinutes] = useState<number | string>(
    task?.targetMinutes || 25,
  );
  const [quickNote, setQuickNote] = useState("");
  const [isQuickLogOpen, setIsQuickLogOpen] = useState(false);

  useEffect(() => {
    if (task?.targetMinutes) {
      setQuickMinutes(task.targetMinutes);
    }
  }, [task?.id, task?.targetMinutes]);

  // All sessions recorded on this exact date
  const dateSessions = useMemo(() => {
    if (!date) return [];
    return sessions.filter((s) => s.date === date);
  }, [sessions, date]);

  // Sessions for the currently selected audit lane on this date
  const laneSessions = useMemo(() => {
    if (!task) return [];
    return dateSessions.filter((s) => s.taskId === task.id);
  }, [dateSessions, task]);

  // Total seconds spent in the selected audit lane on this date
  const laneSeconds = useMemo(() => {
    return laneSessions.reduce((acc, s) => acc + s.seconds, 0);
  }, [laneSessions]);

  // Target and progress calculations
  const targetSeconds = (task?.targetMinutes ?? 0) * 60;
  const progressPercent =
    targetSeconds > 0
      ? Math.round((laneSeconds / targetSeconds) * 100)
      : 0;
  const isTargetMet = targetSeconds > 0 && laneSeconds >= targetSeconds;

  // Other tasks that have focus sessions on this date
  const otherLaneTotals = useMemo(() => {
    if (!date || !task) return [];
    const map = new Map<string, number>();
    for (const s of dateSessions) {
      if (s.taskId !== task.id) {
        map.set(s.taskId, (map.get(s.taskId) || 0) + s.seconds);
      }
    }
    return Array.from(map.entries())
      .map(([taskId, seconds]) => ({
        task: tasks.find((t) => t.id === taskId),
        seconds,
      }))
      .filter((item): item is { task: FocusTask; seconds: number } =>
        Boolean(item.task),
      );
  }, [dateSessions, date, task, tasks]);

  const gymTask = useMemo(() => {
    return tasks.find(
      (t) =>
        /\b(gym|workout|lift|fitness|iron|strength|exercise|weights)\b/i.test(
          t.name,
        ) ||
        t.id === "task-gym",
    );
  }, [tasks]);

  const ironStats = useMemo(() => {
    if (!workouts || !workouts.length) return null;
    let totalVolume = 0;
    let totalSets = 0;
    let totalReps = 0;
    let totalCardioMinutes = 0;
    for (const w of workouts) {
      if (w.kind === "strength") {
        const s = w.sets || 0;
        const r = w.reps || 0;
        const wt = w.weight || 0;
        totalSets += s;
        totalReps += s * r;
        totalVolume += s * r * wt;
      } else {
        totalCardioMinutes += w.durationMinutes || 0;
      }
    }
    return {
      count: workouts.length,
      totalVolume,
      totalSets,
      totalReps,
      totalCardioMinutes,
    };
  }, [workouts]);

  if (!date || !task) return null;

  const isGymSelected = Boolean(
    task &&
      (/\b(gym|workout|lift|fitness|iron|strength|exercise|weights)\b/i.test(
        task.name,
      ) ||
        task.id === "task-gym"),
  );

  const handleStampToggle = () => {
    if (hasManualCompletion) {
      onRemoveCompletion({ taskId: task.id, date });
    } else {
      onMarkCompletion({ taskId: task.id, date });
    }
  };

  const handleQuickLogSubmit = (e: FormEvent) => {
    e.preventDefault();
    const mins = Number(quickMinutes);
    if (!mins || mins < 1) return;
    if (onAddDirectSession) {
      onAddDirectSession(task.id, date, mins, quickNote);
      toast.success(`Added ${mins} min to ${task.name}`);
    }
    setQuickNote("");
    setIsQuickLogOpen(false);
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={formatHeaderDate(date)}
      description={date}
      footer={<Button variant="secondary" onClick={onClose}>Close</Button>}
    >
      <div className="cal-dialog">
        <div className="cal-dialog__lanes" role="group" aria-label="Task">
          {tasks.map((t) => {
            const taskSecs = dateSessions
              .filter((s) => s.taskId === t.id)
              .reduce((sum, s) => sum + s.seconds, 0);
            return (
              <Chip
                key={t.id}
                selected={t.id === task.id}
                onClick={() => onSelectTask(t.id)}
                style={{ "--dot": t.color } as React.CSSProperties}
              >
                <span className="cal-dot" />
                {t.name}
                {taskSecs > 0 ? <span className="mono muted">{formatDuration(taskSecs)}</span> : null}
              </Chip>
            );
          })}
        </div>

        <div className="cal-dialog__stats">
          <StatTile label="Focus time" value={formatDuration(laneSeconds)} pillar="focus" />
          <StatTile label="Sessions" value={laneSessions.length} pillar="focus" />
          <StatTile label="Daily target" value={task.targetMinutes ? `${task.targetMinutes}m` : "None"} pillar="focus" />
        </div>

        {task.targetMinutes ? (
          <div className="cal-dialog__target">
            <div className="row row--between">
              <span>Target progress ({progressPercent}%)</span>
              <span className="mono">
                {formatDuration(laneSeconds)} / {task.targetMinutes}m
                {isTargetMet ? " - met" : ""}
              </span>
            </div>
            <ProgressBar value={Math.min(progressPercent, 100)} pillar="focus" label="Daily target progress" />
          </div>
        ) : null}

        <section className="cal-dialog__section">
          <h3 className="cal-dialog__h">Sessions for {task.name}</h3>
          {laneSessions.length > 0 ? (
            laneSessions.map((session) => (
              <div key={session.id} className="cal-row">
                <span className="cal-dot" style={{ "--dot": task.color } as React.CSSProperties} />
                <span className="cal-row__name">
                  <span className="truncate">{session.note || "Focus session"}</span>
                  {session.endedAt ? (
                    <span className="cal-row__note">Ended {formatSessionTime(session.endedAt)}</span>
                  ) : null}
                </span>
                <strong className="mono">{formatDuration(session.seconds)}</strong>
                {onDeleteSession ? (
                  <IconButton
                    size="sm"
                    variant="danger"
                    icon="trash"
                    label="Remove this session"
                    onClick={() => onDeleteSession(session.id)}
                  />
                ) : null}
              </div>
            ))
          ) : (
            <p className="muted">No focus time recorded for {task.name} on this day.</p>
          )}
        </section>

        {isGymSelected ? (
          <section className="cal-dialog__section">
            <div className="row row--between row--wrap">
              <h3 className="cal-dialog__h">Workouts ({workouts?.length ?? 0})</h3>
              {ironStats ? (
                <div className="row row--wrap">
                  {ironStats.totalSets > 0 ? <Badge tone="train">{ironStats.totalSets} sets</Badge> : null}
                  {ironStats.totalVolume > 0 ? <Badge tone="train">{formatLoad(ironStats.totalVolume)}</Badge> : null}
                  {ironStats.totalCardioMinutes > 0 ? <Badge tone="train">{ironStats.totalCardioMinutes} min cardio</Badge> : null}
                </div>
              ) : null}
            </div>
            {workouts && workouts.length > 0 ? (
              workouts.map((workout) => (
                <div key={workout.id} className="cal-row">
                  <span className="cal-dot cal-dot--workout" />
                  <span className="cal-row__name">
                    <span className="truncate">{workout.exercise}</span>
                    <span className="cal-row__note truncate">
                      {workout.kind === "strength"
                        ? [
                            workout.sets != null && workout.reps != null ? `${workout.sets} x ${workout.reps}` : "",
                            workout.weight != null ? `${workout.weight} kg` : "bodyweight",
                          ]
                            .filter(Boolean)
                            .join(" / ")
                        : [
                            workout.durationMinutes != null ? `${workout.durationMinutes} min` : "",
                            workout.distance != null ? `${workout.distance} km` : "",
                          ]
                            .filter(Boolean)
                            .join(" / ")}
                    </span>
                  </span>
                  {onDeleteWorkout ? (
                    <IconButton
                      size="sm"
                      variant="danger"
                      icon="trash"
                      label={`Delete ${workout.exercise}`}
                      onClick={() => onDeleteWorkout(workout.id)}
                    />
                  ) : null}
                </div>
              ))
            ) : (
              <p className="muted">No workouts recorded on this day.</p>
            )}
          </section>
        ) : null}

        <section className="cal-dialog__section">
          <div className="row row--between row--wrap">
            <h3 className="cal-dialog__h">Completion</h3>
            <div className="row row--wrap">
              {hasAutoCompletion ? <Badge tone="focus" dot>Auto from focus time</Badge> : null}
              {hasManualCompletion ? <Badge tone="habit" dot>Checked manually</Badge> : <Badge>Not checked</Badge>}
            </div>
          </div>
          <div className="row row--between row--wrap">
            <p className="muted cal-dialog__desc">
              {hasManualCompletion
                ? `${task.name} is checked off for this day.`
                : hasAutoCompletion
                  ? "Your focus time already counts for this day."
                  : `Mark ${task.name} as done if you completed it away from the timer.`}
            </p>
            <Button
              variant={hasManualCompletion ? "danger" : "primary"}
              icon={hasManualCompletion ? "x" : "check"}
              onClick={handleStampToggle}
            >
              {hasManualCompletion ? "Remove check" : "Mark as done"}
            </Button>
          </div>
        </section>

        {onAddDirectSession ? (
          <section className="cal-dialog__section">
            {!isQuickLogOpen ? (
              <Button icon="plus" onClick={() => setIsQuickLogOpen(true)}>
                Add focus time manually
              </Button>
            ) : (
              <form className="cal-dialog__quick" onSubmit={handleQuickLogSubmit}>
                <h3 className="cal-dialog__h">Add time to {task.name}</h3>
                <div className="cal-dialog__quick-row">
                  <Field label="Minutes">
                    <Input
                      data-autofocus
                      min="1"
                      inputMode="numeric"
                      enterKeyHint="next"
                      onChange={(e) => setQuickMinutes(e.target.value)}
                      step="5"
                      type="number"
                      value={quickMinutes}
                    />
                  </Field>
                  <Field label="Note">
                    <Input
                      enterKeyHint="done"
                      onChange={(e) => setQuickNote(e.target.value)}
                      placeholder="What did you complete?"
                      type="text"
                      value={quickNote}
                    />
                  </Field>
                </div>
                <div className="row">
                  <Button variant="primary" type="submit">Add time</Button>
                  <Button variant="ghost" onClick={() => setIsQuickLogOpen(false)}>Cancel</Button>
                </div>
              </form>
            )}
          </section>
        ) : null}

        {otherLaneTotals.length > 0 || (workouts && workouts.length > 0) ? (
          <section className="cal-dialog__section">
            <h3 className="cal-dialog__h">Other activity this day</h3>
            <div className="cal-dialog__lanes">
              {otherLaneTotals.map(({ task: otherTask, seconds }) => (
                <Chip
                  key={otherTask.id}
                  onClick={() => onSelectTask(otherTask.id)}
                  title={`Switch to ${otherTask.name}`}
                  style={{ "--dot": otherTask.color } as React.CSSProperties}
                >
                  <span className="cal-dot" />
                  {otherTask.name}
                  <span className="mono muted">{formatDuration(seconds)}</span>
                </Chip>
              ))}
              {workouts && workouts.length > 0 ? (
                gymTask ? (
                  <Chip tone="train" onClick={() => onSelectTask(gymTask.id)} title={`Switch to ${gymTask.name}`}>
                    <Icon name="dumbbell" size={14} />
                    {gymTask.name}
                    <span className="mono">{workouts.length}</span>
                  </Chip>
                ) : (
                  <Badge tone="train">{workouts.length} workout{workouts.length > 1 ? "s" : ""}</Badge>
                )
              ) : null}
            </div>
          </section>
        ) : null}
      </div>
    </Modal>
  );
}
