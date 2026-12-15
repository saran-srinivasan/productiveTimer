import React from "react";
import { PlannedBlockWithTaskDto } from "../../types/api";
import { Badge, IconButton, Icon, cx } from "../ui";

interface TimeBlockItemProps {
  block: PlannedBlockWithTaskDto;
  hasConflict?: boolean;
  /** Minutes from midnight of the block start (drives `--start`). */
  startMinutes?: number;
  /** Duration in minutes (drives `--span`). */
  spanMinutes?: number;
  /** Side-by-side lane for overlapping blocks. */
  column?: number;
  columns?: number;
  onToggleStatus: (block: PlannedBlockWithTaskDto) => void;
  onEdit: (block: PlannedBlockWithTaskDto) => void;
  onDelete: (id: string) => void;
}

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

const STATUS_LABEL: Record<string, string> = {
  planned: "Planned",
  completed: "Done",
  skipped: "Skipped",
  rescheduled: "Rescheduled",
};

export const TimeBlockItem: React.FC<TimeBlockItemProps> = ({
  block,
  hasConflict = false,
  startMinutes,
  spanMinutes,
  column = 0,
  columns = 1,
  onToggleStatus,
  onEdit,
  onDelete,
}) => {
  const isDone = block.status === "completed";
  const isSkipped = block.status === "skipped";
  const start = startMinutes ?? toMinutes(block.start_at);
  const end = toMinutes(block.end_at);
  const span = spanMinutes ?? Math.max(15, end > start ? end - start : 60);
  const compact = span <= 45;

  const style = {
    "--start": start,
    "--span": span,
    "--col": column,
    "--cols": columns,
    ...(block.project_color ? { "--c": block.project_color } : {}),
  } as React.CSSProperties;

  return (
    <div
      className={cx(
        "plan-block",
        compact && "plan-block--compact",
        isDone && "is-done",
        isSkipped && "is-skipped",
        block.status === "rescheduled" && "is-rescheduled",
        hasConflict && "has-conflict",
      )}
      style={style}
    >
      <button
        type="button"
        className={cx("check-btn plan-block__check", isDone && "is-checked")}
        onClick={() => onToggleStatus(block)}
        aria-pressed={isDone}
        aria-label={isDone ? "Mark as planned" : "Mark as done"}
      >
        {isDone && <Icon name="check" size={13} />}
      </button>

      <button type="button" className="plan-block__main" onClick={() => onEdit(block)} aria-label={`Edit block ${block.task_title || "Focus block"}`}>
        <span className="plan-block__time mono">
          {block.start_at} - {block.end_at}
        </span>
        <span className="plan-block__title">{block.task_title || "Focus block"}</span>
        {!compact && (block.project_name || block.task_priority || block.notes) && (
          <span className="plan-block__meta">
            {block.project_name && <span className="plan-block__project">{block.project_name}</span>}
            {block.task_priority && <span className="plan-block__prio">{block.task_priority}</span>}
            {block.notes && <span className="plan-block__notes">{block.notes}</span>}
          </span>
        )}
      </button>

      <div className="plan-block__aside">
        {hasConflict && (
          <Badge tone="danger" dot>
            Overlaps
          </Badge>
        )}
        {block.status !== "planned" && <Badge tone={isDone ? "habit" : "neutral"}>{STATUS_LABEL[block.status] ?? block.status}</Badge>}
        {!compact && <IconButton label="Delete block" icon="trash" variant="ghost" size="sm" className="plan-block__delete" onClick={() => onDelete(block.id)} />}
      </div>
    </div>
  );
};
