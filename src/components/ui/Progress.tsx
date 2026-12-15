import React, { useId } from "react";
import { cx, Pillar } from "./cx";

const clampPct = (v: number, max: number) => (max > 0 ? Math.max(0, Math.min(100, (v / max) * 100)) : 0);

export interface ProgressBarProps {
  value: number;
  /** Default 100. */
  max?: number;
  /** Fill color family (default accent). */
  pillar?: Pillar;
  /** Accessible name. */
  label?: string;
  size?: "sm" | "md";
  className?: string;
}

/** Horizontal meter. */
export function ProgressBar({ value, max = 100, pillar, label, size = "md", className }: ProgressBarProps) {
  const pct = clampPct(value, max);
  return (
    <div
      className={cx("progress", `progress--${size}`, pillar && `progress--${pillar}`, className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      aria-label={label}
    >
      <div className="progress__fill" style={{ "--pct": `${pct}%` } as React.CSSProperties} />
    </div>
  );
}

export interface ProgressRingProps {
  value: number;
  max?: number;
  /** Pixel diameter. Default 56. */
  size?: number;
  pillar?: Pillar;
  /** Content inside the ring (e.g. a percentage). */
  children?: React.ReactNode;
  label?: string;
  /** Stroke width in px. Default 5. */
  stroke?: number;
}

/** Circular meter with optional center content. */
export function ProgressRing({ value, max = 100, size = 56, pillar, children, label, stroke = 5 }: ProgressRingProps) {
  const pct = clampPct(value, max);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div
      className={cx("progress-ring", pillar && `progress-ring--${pillar}`)}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      aria-label={label}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="progress-ring__track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} />
        <circle
          className="progress-ring__fill"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {children !== undefined && <span className="progress-ring__label">{children}</span>}
    </div>
  );
}

const RING_STOPS: Record<Pillar, [string, string]> = {
  train: ["#ff8a3d", "#ff2e63"],
  focus: ["#5ab0ff", "#4d5bff"],
  habit: ["#2ee6a6", "#14b8d9"],
  plan: ["#ffd54a", "#ff9f1c"],
};

export interface ActivityRing {
  value: number;
  /** Goal. Values above max cap at a full ring. */
  max: number;
  pillar: Pillar;
  /** Accessible name, e.g. "Focus: 45 of 120 minutes". */
  label: string;
}

export interface ActivityRingsProps {
  /** Outermost first. */
  rings: ActivityRing[];
  /** Pixel diameter. Default 200. */
  size?: number;
  /** Ring thickness in px. Default 16. */
  stroke?: number;
  /** Gap between rings in px. Default 4. */
  gap?: number;
  /** Content in the middle. */
  children?: React.ReactNode;
  className?: string;
}

/** Apple-Activity-style concentric gradient rings. Outermost ring first. */
export function ActivityRings({ rings, size = 200, stroke = 16, gap = 4, children, className }: ActivityRingsProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const complete = rings.length > 0 && rings.every((r) => r.max > 0 && r.value >= r.max);
  return (
    <div className={cx("activity-rings", complete && "is-complete", className)} style={{ width: size, height: size }} role="group" aria-label="Today's activity">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          {rings.map((r, i) => (
            <linearGradient key={i} id={`${uid}-g${i}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={RING_STOPS[r.pillar][0]} />
              <stop offset="1" stopColor={RING_STOPS[r.pillar][1]} />
            </linearGradient>
          ))}
        </defs>
        {rings.map((r, i) => {
          const radius = (size - stroke) / 2 - i * (stroke + gap);
          if (radius <= 0) return null;
          const c = 2 * Math.PI * radius;
          const pct = clampPct(r.value, r.max);
          const mid = size / 2;
          return (
            <g key={i} role="progressbar" aria-label={r.label} aria-valuemin={0} aria-valuemax={r.max} aria-valuenow={Math.round(r.value)}>
              <circle className="activity-rings__track" cx={mid} cy={mid} r={radius} fill="none" strokeWidth={stroke} />
              {pct > 0 && (
                <circle
                  className="activity-rings__fill"
                  cx={mid}
                  cy={mid}
                  r={radius}
                  fill="none"
                  stroke={`url(#${uid}-g${i})`}
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  strokeDasharray={c}
                  strokeDashoffset={c * (1 - pct / 100)}
                  transform={`rotate(-90 ${mid} ${mid})`}
                />
              )}
            </g>
          );
        })}
      </svg>
      {children !== undefined && <div className="activity-rings__center">{children}</div>}
    </div>
  );
}
