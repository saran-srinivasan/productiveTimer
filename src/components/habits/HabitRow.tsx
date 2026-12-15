import React from "react";
import { HabitWithHistoryDto } from "../../types/api";
import { Icon, IconButton, cx } from "../ui";
import { parseDayKey, todayKey } from "../../utils/date";

interface HabitRowProps {
  habit: HabitWithHistoryDto;
  days: string[]; // 7 dates: ["2026-10-05", ..., "2026-10-11"]
  onToggleDate: (habitId: string, date: string) => Promise<void>;
  onEdit: (habit: HabitWithHistoryDto) => void;
  onDelete: (id: string) => void;
}

const dayLetter = (key: string) =>
  parseDayKey(key).toLocaleDateString("en-US", { weekday: "narrow" });

const scheduleLabel = (rule: string) => rule.charAt(0).toUpperCase() + rule.slice(1);

export const HabitRow: React.FC<HabitRowProps> = ({ habit, days, onToggleDate, onEdit, onDelete }) => {
  const completedSet = new Set(habit.recent_dates);
  const today = todayKey();
  const doneToday = completedSet.has(today);
  const hits = days.filter((d) => completedSet.has(d)).length;
  const pct = days.length > 0 ? Math.round((hits / days.length) * 100) : 0;

  return (
    <div
      className={cx("habit-row", doneToday && "is-done-today")}
      style={habit.color ? ({ "--habit-color": habit.color } as React.CSSProperties) : undefined}
    >
      <button
        type="button"
        className={cx("habit-row__check", doneToday && "is-checked")}
        aria-pressed={doneToday}
        aria-label={`${doneToday ? "Undo" : "Mark"} ${habit.name} for today`}
        onClick={() => onToggleDate(habit.id, today)}
      >
        <Icon name="check" size={26} />
      </button>

      <div className="habit-row__info">
        <span className="habit-row__name">{habit.name}</span>
        <span className="habit-row__meta">
          <span>{scheduleLabel(habit.schedule_rule)}</span>
          {habit.current_streak > 0 && (
            <span className="habit-row__streak" aria-label={`${habit.current_streak} day streak`}>
              <Icon name="flame" size={16} />
              <span className="habit-row__streak-num num">{habit.current_streak}</span>
            </span>
          )}
        </span>
      </div>

      <div className="habit-row__strip" role="group" aria-label={`${habit.name}, last ${days.length} days`}>
        {days.map((date) => {
          const isDone = completedSet.has(date);
          return (
            <button
              key={date}
              type="button"
              className={cx("habit-dot", isDone && "is-done", date === today && "is-today")}
              aria-pressed={isDone}
              onClick={() => onToggleDate(habit.id, date)}
              title={`${habit.name} on ${date}: ${isDone ? "Completed" : "Not completed"}`}
            >
              <span className="habit-dot__day" aria-hidden="true">{dayLetter(date)}</span>
              <span className="habit-dot__ring" aria-hidden="true">
                {isDone && <Icon name="check" size={14} />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="habit-row__stat">
        <span className="habit-row__hits num">{hits}/{days.length}</span>
        <span className="habit-row__pct">{pct}%</span>
      </div>

      <div className="habit-row__actions">
        <IconButton size="sm" icon="edit" label={`Edit ${habit.name}`} onClick={() => onEdit(habit)} />
        <IconButton size="sm" icon="trash" variant="danger" label={`Delete ${habit.name}`} onClick={() => onDelete(habit.id)} />
      </div>
    </div>
  );
};
