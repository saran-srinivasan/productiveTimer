import React from "react";
import { Link } from "@tanstack/react-router";
import { IconButton, cx } from "../ui";
import { useActiveTimer } from "../../context/ActiveTimerContext";
import { useLedgerContext } from "../../context/LedgerContext";
import { formatClock } from "../../utils/format";

interface TimerMiniCardProps {
  /** "card" (sidebar), "rail" (collapsed sidebar), "bar" (mobile dock). */
  variant?: "card" | "rail" | "bar";
}

/** Running-timer widget: task, live time, pause/resume + stop. Renders nothing when idle. */
export function TimerMiniCard({ variant = "card" }: TimerMiniCardProps) {
  const { activeTask, activeElapsed, activeIsPaused } = useActiveTimer();
  const { taskActions } = useLedgerContext();
  if (!activeTask) return null;

  const style = { "--task-color": activeTask.color } as React.CSSProperties;
  const toggle = activeIsPaused ? taskActions.resumeTimer : taskActions.pauseTimer;
  const controls = (
    <div className="timer-mini__controls">
      <IconButton
        label={activeIsPaused ? "Resume timer" : "Pause timer"}
        icon={activeIsPaused ? "play" : "pause"}
        size="sm"
        onClick={toggle}
      />
      <IconButton label="Log session" icon="check" size="sm" onClick={() => taskActions.logSession()} />
      <IconButton label="Discard session" icon="x" size="sm" variant="danger" onClick={taskActions.cancelTimer} />
    </div>
  );

  if (variant === "rail") {
    return (
      <Link to="/focus" className={cx("timer-mini", "timer-mini--rail", activeIsPaused ? "is-paused" : "is-running")} style={style} aria-label={`Timer: ${activeTask.name}`}>
        <span className="timer-mini__dot" />
      </Link>
    );
  }

  return (
    <div className={cx("timer-mini", variant === "bar" && "timer-mini--bar", activeIsPaused ? "is-paused" : "is-running")} style={style}>
      <div className="timer-mini__meta timer-mini__top">
        <span className="timer-mini__dot" />
        <Link to="/focus" className="timer-mini__name truncate">{activeTask.name}</Link>
        {variant === "bar" && <span className="timer-mini__time mono">{formatClock(activeElapsed)}</span>}
      </div>
      {variant === "bar" ? (
        controls
      ) : (
        <div className="timer-mini__row">
          <span className="timer-mini__time mono" aria-live="off">{formatClock(activeElapsed)}</span>
          {controls}
        </div>
      )}
    </div>
  );
}
