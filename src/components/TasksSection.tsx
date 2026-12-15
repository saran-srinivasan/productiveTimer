import React, { FormEvent } from "react";
import { formatDuration } from "../utils/format";
import { ActiveTimer, FocusStats, FocusTask } from "../types/ledger";
import { Button, Card, EmptyState, IconButton, Input, ProgressRing, useConfirm, useToast } from "./ui";

interface TasksSectionProps {
  active: ActiveTimer | null;
  onCreateTask: (e: FormEvent) => void;
  onDeleteTask: (id: string) => void;
  onStartTask: (id: string, targetMinutes?: number | null) => void;
  stats: FocusStats;
  taskForm: {
    taskName: string;
    taskTarget: number;
    taskColor: string;
    setTaskName: (val: string) => void;
    setTaskTarget: (val: number) => void;
    setTaskColor: (val: string) => void;
  };
  tasks: FocusTask[];
}

export function TasksSection({
  active,
  onCreateTask,
  onDeleteTask,
  onStartTask,
  stats,
  taskForm,
  tasks,
}: TasksSectionProps) {
  const confirm = useConfirm();
  const toast = useToast();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const name = taskForm.taskName.trim();
    if (!name) return;
    onCreateTask(e);
    toast.success(`Lane "${name}" added`);
  };

  const remove = async (task: FocusTask) => {
    const ok = await confirm({
      title: `Delete "${task.name}"?`,
      body: "This also removes the sessions logged to this lane.",
      confirmLabel: "Delete lane",
      tone: "danger",
    });
    if (!ok) return;
    onDeleteTask(task.id);
    toast.success("Lane deleted");
  };

  return (
    <Card title="Focus lanes" pillar="focus" className="focus-lanes">
      {tasks.length === 0 ? (
        <EmptyState compact icon="timer" title="No focus lanes yet" body="A lane is a kind of work you track time against, like Deep work or Reading." />
      ) : (
        <ul className="focus-lane-list">
          {tasks.map((task) => {
            const todaySeconds = stats.todayByTask.get(task.id) ?? 0;
            const totalSeconds = stats.totalsByTask.get(task.id) ?? 0;
            const targetSeconds = (task.targetMinutes || 30) * 60;
            const isThisActive = active?.taskId === task.id;
            return (
              <li
                key={task.id}
                className={`focus-lane${isThisActive ? " is-active" : ""}`}
                style={{ "--focus-color": task.color } as React.CSSProperties}
              >
                <ProgressRing
                  value={todaySeconds}
                  max={targetSeconds}
                  size={64}
                  stroke={7}
                  label={`${task.name} progress today`}
                >
                  <span className="focus-lane__pct num">{Math.min(100, Math.round((todaySeconds / targetSeconds) * 100))}<small className="focus-lane__pct-unit">%</small></span>
                </ProgressRing>
                <div className="focus-lane__body">
                  <div className="focus-lane__name truncate" title={task.name}>{task.name}</div>
                  <div className="focus-lane__meta">
                    <span><b className="num">{formatDuration(todaySeconds)}</b> of {task.targetMinutes}m today</span>
                    <span>{formatDuration(totalSeconds)} all time</span>
                  </div>
                </div>
                <Button
                  variant={isThisActive ? "secondary" : "primary"}
                  pillar="focus"
                  icon="play"
                  onClick={() => onStartTask(task.id)}
                  disabled={Boolean(active)}
                  title={isThisActive ? "This lane is running" : active ? "Another lane is running" : `Start ${task.name}`}
                >
                  {isThisActive ? "Running" : "Start"}
                </Button>
                <IconButton label={`Delete ${task.name}`} icon="trash" onClick={() => remove(task)} />
              </li>
            );
          })}
        </ul>
      )}

      <form className="focus-lane-form" onSubmit={submit}>
        <Input
          value={taskForm.taskName}
          onChange={(event) => taskForm.setTaskName(event.target.value)}
          placeholder="New lane name"
          aria-label="New lane name"
          enterKeyHint="done"
          required
        />
        <Input
          type="number"
          inputMode="numeric"
          enterKeyHint="done"
          min="5"
          step="5"
          value={taskForm.taskTarget}
          onChange={(event) => taskForm.setTaskTarget(Number(event.target.value))}
          aria-label="Daily target in minutes"
          title="Daily target in minutes"
          className="focus-lane-form__target"
        />
        <input
          type="color"
          className="focus-lane-form__color"
          value={taskForm.taskColor}
          onChange={(event) => taskForm.setTaskColor(event.target.value)}
          aria-label="Lane color"
          title="Lane color"
        />
        <Button type="submit" variant="primary" pillar="focus" icon="plus" disabled={!taskForm.taskName.trim()}>
          Add lane
        </Button>
      </form>
    </Card>
  );
}
