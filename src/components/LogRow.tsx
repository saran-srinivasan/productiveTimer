import React from "react";
import { formatDuration } from "../utils/format";
import { FocusSession, FocusTask } from "../types/ledger";

interface LogRowProps {
  session: FocusSession;
  task?: FocusTask;
}

export function LogRow({ session, task }: LogRowProps) {
  return (
    <div className="focus-log" style={task?.color ? ({ "--focus-color": task.color } as React.CSSProperties) : undefined}>
      <span className="focus-log__bar" aria-hidden="true" />
      <div className="focus-log__body">
        <strong className="truncate">{task?.name ?? "Archived lane"}</strong>
        <p className="focus-log__note truncate">{session.note || "Focus session"}</p>
      </div>
      <time className="focus-log__time num">{formatDuration(session.seconds)}</time>
    </div>
  );
}
