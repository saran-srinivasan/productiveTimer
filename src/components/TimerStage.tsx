import React, { useState } from "react";
import { formatClock } from "../utils/format";
import { FocusTask } from "../types/ledger";
import { ActionTaskDto } from "../types/api";
import { ActivityRings, Button, Chip, Field, Select, Textarea, cx } from "./ui";

interface TimerStageProps {
  activeElapsed?: number;
  activeIsPaused?: boolean;
  activeTask?: FocusTask;
  /** Target length (seconds) of the running session; null/undefined = open-ended. Survives reloads. */
  targetSeconds?: number | null;
  note?: string;
  onLogSession: () => void;
  onPause: () => void;
  onResume: () => void;
  onCancel?: () => void;
  setNote: (val: string) => void;
  /** Idle-state lane picker + start. When omitted the stage only shows the running controls. */
  lanes?: FocusTask[];
  onStart?: (taskId: string, targetMinutes?: number | null) => void;
  actionTaskId?: string | null;
  setActionTaskId?: (id: string | null) => void;
  actionTasks?: ActionTaskDto[];
}

const PRESETS = [
  { id: "countup", label: "Open" },
  { id: "25", label: "25m" },
  { id: "45", label: "45m" },
  { id: "60", label: "60m" },
  { id: "90", label: "90m" },
];

export function TimerStage({
  activeElapsed = 0,
  activeIsPaused = false,
  activeTask,
  targetSeconds: activeTargetSeconds,
  note = "",
  onLogSession,
  onPause,
  onResume,
  onCancel,
  setNote,
  lanes = [],
  onStart,
  actionTaskId,
  setActionTaskId,
  actionTasks,
}: TimerStageProps) {
  const [timerMode, setTimerMode] = useState<string>("countup");
  const [laneId, setLaneId] = useState("");
  const hasActiveTask = Boolean(activeTask);
  const isRunning = hasActiveTask && !activeIsPaused;

  // While a session runs, its stored target wins; before start, the chosen preset drives the preview.
  const presetMinutes = timerMode === "countup" ? null : Number(timerMode);
  const targetSeconds = hasActiveTask ? activeTargetSeconds || null : presetMinutes ? presetMinutes * 60 : null;
  const targetMinutes = targetSeconds ? Math.round(targetSeconds / 60) : null;
  const displayTime =
    targetSeconds && activeElapsed <= targetSeconds
      ? formatClock(targetSeconds - activeElapsed)
      : targetSeconds && !hasActiveTask
        ? formatClock(targetSeconds)
        : formatClock(activeElapsed);
  const idleCountdown = !hasActiveTask && targetSeconds ? formatClock(targetSeconds) : null;
  const shownTime = idleCountdown ?? displayTime;
  const isCountdownOver = Boolean(hasActiveTask && targetSeconds && activeElapsed >= targetSeconds);

  const selectedLane = lanes.find((l) => l.id === laneId) ?? lanes[0];
  const color = activeTask?.color ?? selectedLane?.color;
  const status = hasActiveTask ? (activeIsPaused ? "Paused" : "Running") : "Ready";

  const ringValue = targetSeconds ? (hasActiveTask ? Math.min(activeElapsed, targetSeconds) : 0) : 1;
  const ringMax = targetSeconds ?? 1;

  const subtitle = hasActiveTask
    ? targetSeconds
      ? isCountdownOver
        ? "Target reached. Overtime is running."
        : `${targetMinutes} minute target`
      : "Open session, no time limit"
    : lanes.length > 0
      ? targetMinutes
        ? `${targetMinutes} minute session. Pick a lane and go.`
        : "Open session. Pick a lane and go."
      : "Add a focus lane below to get started.";

  return (
    <section
      className={cx(
        "focus-stage",
        isRunning && "is-running",
        activeIsPaused && hasActiveTask && "is-paused",
        !hasActiveTask && "is-idle",
        !targetSeconds && "is-open",
        isCountdownOver && "is-over",
      )}
      aria-label="Focus timer"
      style={color ? ({ "--focus-color": color } as React.CSSProperties) : undefined}
    >
      <div className="focus-stage__clock">
        <p className="focus-stage__lane">
          <span className="focus-stage__dot" aria-hidden="true" />
          <span className="focus-stage__lane-name truncate">{activeTask ? activeTask.name : "No lane selected"}</span>
          <span className="focus-stage__status" role="status">{status}</span>
        </p>
        <div className="focus-ring" aria-hidden="true">
          <ActivityRings
            size={320}
            stroke={16}
            rings={[{ value: ringValue, max: ringMax, pillar: "focus", label: "Session progress" }]}
          />
        </div>
        <div className="focus-stage__readout">
          <div
            role="timer"
            className={cx("focus-stage__time num", isCountdownOver && "is-over", !hasActiveTask && "is-idle")}
            aria-label="Elapsed time"
          >
            {shownTime}
          </div>
          <p className="focus-stage__hint">{subtitle}</p>
        </div>
      </div>

      <div className="focus-stage__controls">
        {!hasActiveTask && (
          <div className="focus-stage__presets" role="group" aria-label="Session length">
            {PRESETS.map((mode) => (
              <Chip key={mode.id} selected={timerMode === mode.id} className="focus-preset" onClick={() => setTimerMode(mode.id)}>
                {mode.label}
              </Chip>
            ))}
          </div>
        )}

        {!hasActiveTask && onStart && lanes.length > 0 && (
          <div className="focus-stage__lanes" role="group" aria-label="Focus lane">
            {lanes.map((l) => (
              <Chip
                key={l.id}
                selected={selectedLane?.id === l.id}
                className="focus-lane-chip"
                style={{ "--lane-color": l.color } as React.CSSProperties}
                onClick={() => setLaneId(l.id)}
              >
                <span className="focus-lane-chip__dot" aria-hidden="true" />
                {l.name}
              </Chip>
            ))}
          </div>
        )}

        {actionTasks && actionTasks.length > 0 && setActionTaskId && (
          <Field label="Linked task" htmlFor="timer-action-task">
            <Select
              id="timer-action-task"
              value={actionTaskId || ""}
              onChange={(e) => setActionTaskId(e.target.value ? e.target.value : null)}
            >
              <option value="">No linked task</option>
              {actionTasks
                .filter((t) => t.status !== "completed")
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
            </Select>
          </Field>
        )}

        <Field label="Session note" htmlFor="timer-session-note">
          <Textarea
            id="timer-session-note"
            rows={2}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={hasActiveTask ? "What are you working on? Links, commits, results..." : "Start a session to add a note"}
            disabled={!hasActiveTask}
          />
        </Field>

        <div className="focus-stage__actions">
          {hasActiveTask ? (
            activeIsPaused ? (
              <Button variant="primary" pillar="focus" size="lg" icon="play" className="focus-stage__main" onClick={onResume} title="Resume paused timer">
                Resume
              </Button>
            ) : (
              <Button variant="primary" pillar="focus" size="lg" icon="pause" className="focus-stage__main" onClick={onPause} title="Pause active timer">
                Pause
              </Button>
            )
          ) : (
            <Button
              variant="primary"
              pillar="focus"
              size="lg"
              icon="play"
              className="focus-stage__main"
              onClick={() => selectedLane && onStart?.(selectedLane.id, presetMinutes)}
              disabled={!onStart || !selectedLane}
              title="Start a focus session"
            >
              Start
            </Button>
          )}
          <Button
            variant="secondary"
            size="lg"
            icon="check"
            onClick={() => onLogSession()}
            disabled={!hasActiveTask}
            title="Complete and log this focus session"
          >
            Log session
          </Button>
          {onCancel && (
            <Button
              variant="ghost"
              size="lg"
              icon="x"
              onClick={onCancel}
              disabled={!hasActiveTask}
              title="Discard active timer"
            >
              Discard
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
