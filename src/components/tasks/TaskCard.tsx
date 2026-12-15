import React from "react";
import { ActionTaskDto, ProjectDto } from "../../types/api";
import { FocusTask } from "../../types/ledger";
import { Badge, Button, IconButton, Icon, cx } from "../ui";
import { parseTimestamp } from "../../utils/date";

interface TaskCardProps {
  task: ActionTaskDto;
  projects?: ProjectDto[];
  focusLanes?: FocusTask[];
  onToggleComplete: (task: ActionTaskDto) => void;
  onEdit: (task: ActionTaskDto) => void;
  onDelete: (id: string) => void;
  onSelectForTimer?: (task: ActionTaskDto) => void;
}

const priorityTone = (p: ActionTaskDto["priority"]) =>
  p === "urgent" ? "danger" : p === "high" ? "train" : "neutral";

const startOfToday = () => new Date().setHours(0, 0, 0, 0);

/** Due chip text + tone: overdue = danger, today = plan, tomorrow = focus. */
const dueInfo = (iso: string, overdue: boolean): { label: string; tone: "danger" | "plan" | "focus" | "neutral" } => {
  const due = parseTimestamp(iso);
  const dayDiff = Math.round((new Date(due).setHours(0, 0, 0, 0) - startOfToday()) / 86400000);
  const date = due.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  if (overdue) return { label: `${date} overdue`, tone: "danger" };
  if (dayDiff === 0) return { label: "Today", tone: "plan" };
  if (dayDiff === 1) return { label: "Tomorrow", tone: "focus" };
  return { label: date, tone: "neutral" };
};

/** One task row: priority edge, check, title, colored meta chips, always-visible actions. */
export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  projects = [],
  focusLanes = [],
  onToggleComplete,
  onEdit,
  onDelete,
  onSelectForTimer,
}) => {
  const isCompleted = task.status === "completed";
  const project = projects.find((p) => p.id === task.project_id);
  const lane = focusLanes.find((l) => l.id === task.focus_task_id);
  const isOverdue = Boolean(task.due_at && !isCompleted && parseTimestamp(task.due_at).getTime() < startOfToday());
  const due = task.due_at ? dueInfo(task.due_at, isOverdue) : null;

  return (
    <article className={cx("task-row", `task-row--${task.priority}`, isCompleted && "is-done", isOverdue && "is-overdue")}>
      <button
        type="button"
        className={cx("check-btn", "task-row__check", isCompleted && "is-checked")}
        onClick={() => onToggleComplete(task)}
        title={isCompleted ? "Mark incomplete" : "Mark completed"}
        aria-label={isCompleted ? "Mark incomplete" : "Mark completed"}
        aria-pressed={isCompleted}
      >
        {isCompleted && <Icon name="check" size={16} />}
      </button>

      <div className="task-row__main">
        <button type="button" className="task-row__title" onClick={() => onEdit(task)} title="Edit task">
          {task.title}
        </button>
        {task.description ? <p className="task-row__desc truncate">{task.description}</p> : null}
        <div className="task-row__meta">
          {task.priority !== "medium" && <Badge tone={priorityTone(task.priority)}>{task.priority}</Badge>}
          {due && <Badge tone={due.tone}>{due.label}</Badge>}
          {task.estimate_minutes ? <Badge>{task.estimate_minutes}m</Badge> : null}
          {project && (
            <Badge dot className="task-badge--project" style={{ "--task-color": project.color || "var(--ink-3)" } as React.CSSProperties}>
              {project.name}
            </Badge>
          )}
          {lane && (
            <Badge tone="focus" dot>
              {lane.name}
            </Badge>
          )}
        </div>
      </div>

      <div className="task-row__actions">
        {!isCompleted && onSelectForTimer && (
          <Button size="sm" variant="primary" pillar="focus" icon="play" onClick={() => onSelectForTimer(task)}>
            Focus
          </Button>
        )}
        <IconButton label="Edit task" icon="edit" variant="secondary" onClick={() => onEdit(task)} />
        <IconButton label="Delete task" icon="trash" variant="danger" onClick={() => onDelete(task.id)} />
      </div>
    </article>
  );
};
