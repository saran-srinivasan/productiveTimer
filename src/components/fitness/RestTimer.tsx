import React from "react";
import { formatClock } from "../../utils/format";

interface RestTimerProps {
  secondsLeft: number | null;
  totalSeconds: number;
  onStop: () => void;
  onAdjust?: (deltaSeconds: number) => void;
  onStartPreset?: (seconds: number) => void;
}

export const RestTimer: React.FC<RestTimerProps> = ({
  secondsLeft,
  totalSeconds,
  onStop,
  onAdjust,
  onStartPreset,
}) => {
  const isRunning = secondsLeft !== null && secondsLeft > 0;

  if (!isRunning && !onStartPreset) {
    return null;
  }

  const progressPercent = isRunning
    ? Math.min(100, Math.max(0, ((totalSeconds - secondsLeft) / Math.max(1, totalSeconds)) * 100))
    : 0;

  return (
    <div
      role="region"
      aria-label="Rest timer"
      className={`gym-rest-dock ${isRunning ? "is-running" : ""}`}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
        <div>
          <p className="eyebrow" style={{ color: isRunning ? "var(--phosphor-amber)" : undefined }}>
            REST INTERVAL
          </p>
          {isRunning ? (
            <div className="gym-rest-clock">
              {formatClock(secondsLeft)}
              <span
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 400,
                  color: "var(--ink-secondary)",
                  marginLeft: "8px",
                }}
              >
                / {formatClock(totalSeconds)}
              </span>
            </div>
          ) : (
            <div style={{ fontFamily: "var(--font-mono)", fontSize: "0.82rem", color: "var(--ink-secondary)", marginTop: "4px" }}>
              Auto-starts when you check off a set
            </div>
          )}
        </div>

        {isRunning && (
          <button
            type="button"
            onClick={onStop}
            className="gym-btn gym-btn-danger gym-btn-sm"
          >
            Skip Rest
          </button>
        )}
      </div>

      {isRunning && (
        <>
          <div className="gym-rest-progress-track">
            <div className="gym-rest-progress-fill" style={{ width: `${progressPercent}%` }} />
          </div>

          {onAdjust && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <button
                type="button"
                onClick={() => onAdjust(-15)}
                className="gym-btn gym-btn-sm"
                title="Minus 15 seconds"
              >
                -15s
              </button>
              <button
                type="button"
                onClick={() => onAdjust(15)}
                className="gym-btn gym-btn-sm"
                title="Add 15 seconds"
              >
                +15s
              </button>
            </div>
          )}
        </>
      )}

      {onStartPreset && (
        <div className="gym-rest-presets">
          {[60, 90, 120, 180].map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => onStartPreset(sec)}
              className="gym-btn gym-btn-sm"
              style={{ padding: "0 6px" }}
            >
              {sec >= 60 ? `${sec / 60}m` : `${sec}s`}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
