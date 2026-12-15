import React from "react";
import { Button, Icon } from "../ui";

interface RestTimerProps {
  secondsLeft: number | null;
  totalSeconds: number;
  onStop: () => void;
  onAdjust?: (deltaSeconds: number) => void;
  onStartPreset?: (seconds: number) => void;
  /** Rest just hit zero: show the "go" flash until dismissed. */
  finished?: boolean;
}

const mmss = (seconds: number): string => {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

export const RestTimer: React.FC<RestTimerProps> = ({
  secondsLeft,
  totalSeconds,
  onStop,
  onAdjust,
  onStartPreset,
  finished = false,
}) => {
  const isRunning = secondsLeft !== null && secondsLeft > 0;

  if (!isRunning && !finished && !onStartPreset) {
    return null;
  }

  const progressPercent = isRunning
    ? Math.min(100, Math.max(0, ((totalSeconds - secondsLeft) / Math.max(1, totalSeconds)) * 100))
    : finished
      ? 100
      : 0;

  if (!isRunning && finished) {
    return (
      <div role="status" aria-label="Rest timer" className="gym-rest is-finished">
        <span className="gym-rest__over">
          <Icon name="flame" size={20} /> Rest over. Next set.
        </span>
        <Button variant="secondary" onClick={onStop}>
          Dismiss
        </Button>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Rest timer"
      className={`gym-rest ${isRunning ? "is-running" : ""}`}
      style={{ "--pct": `${progressPercent}%` } as React.CSSProperties}
    >
      {isRunning ? (
        <>
          <div className="gym-rest__track" aria-hidden="true">
            <div className="gym-rest__fill" />
          </div>
          <div className="gym-rest__row">
            <div className="gym-rest__time">
              <span className="gym-rest__label">
                <Icon name="timer" size={14} /> Rest
              </span>
              <div className="gym-rest__clock num" aria-live="off">
                {mmss(secondsLeft)}
                <span className="gym-rest__total">/ {mmss(totalSeconds)}</span>
              </div>
            </div>
            <div className="gym-rest__adjust">
              {onAdjust && (
                <>
                  <Button onClick={() => onAdjust(-15)} title="Minus 15 seconds">
                    -15s
                  </Button>
                  <Button onClick={() => onAdjust(15)} title="Add 15 seconds">
                    +15s
                  </Button>
                </>
              )}
              <Button onClick={onStop}>
                Skip Rest
              </Button>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="gym-rest__head">
            <span className="gym-rest__title">
              <Icon name="timer" size={16} /> Rest
            </span>
          </div>
          <p className="gym-rest__idle muted">Starts when you complete a set.</p>
        </>
      )}

      {!isRunning && onStartPreset && (
        <div className="gym-rest__presets" role="group" aria-label="Start a rest timer">
          {[60, 90, 120, 180].map((sec) => (
            <Button key={sec} size="sm" variant="ghost" onClick={() => onStartPreset(sec)}>
              {sec / 60}m
            </Button>
          ))}
        </div>
      )}
    </div>
  );
};
