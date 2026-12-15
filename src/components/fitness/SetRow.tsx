import React, { useEffect, useRef, useState } from "react";
import { WorkoutSetDto } from "../../types/api";
import { Icon, IconButton } from "../ui";

type SetPatch = Partial<Pick<WorkoutSetDto, "weight" | "reps" | "rpe" | "is_warmup" | "completed">>;

interface SetRowProps {
  set: WorkoutSetDto;
  prevBenchmark?: string;
  /** True when this completed set beats the stored record for the exercise. */
  isPr?: boolean;
  onUpdate: (patch: SetPatch) => void;
  onDelete: () => void;
}

const WEIGHT_STEP = 2.5;
const REPS_STEP = 1;
const RPE_OPTIONS = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];

const round2 = (n: number) => Math.round(n * 100) / 100;
const selectAll = (e: React.FocusEvent<HTMLInputElement>) => {
  const el = e.currentTarget;
  // Safari needs the select deferred until after focus settles.
  window.setTimeout(() => el.select(), 0);
};

interface StepperProps {
  label: string;
  ariaLabel: string;
  value: number | null | undefined;
  step: number;
  decimal: boolean;
  onCommit: (next: number) => void;
}

const Stepper: React.FC<StepperProps> = ({ label, ariaLabel, value, step, decimal, onCommit }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const current = value ?? 0;

  const bump = (delta: number) => {
    setDraft(null);
    onCommit(Math.max(0, round2(current + delta)));
  };

  return (
    <div className="gym-step">
      <span className="gym-set__label">{label}</span>
      <input
        type="text"
        inputMode={decimal ? "decimal" : "numeric"}
        enterKeyHint="done"
        autoComplete="off"
        pattern={decimal ? "[0-9]*[.,]?[0-9]*" : "[0-9]*"}
        aria-label={ariaLabel}
        className="gym-step__input num"
        value={draft ?? (value == null ? "" : String(value))}
        placeholder="0"
        onFocus={selectAll}
        onChange={(e) => {
          const raw = e.target.value.replace(",", ".");
          if (raw !== "" && !(decimal ? /^\d*\.?\d*$/ : /^\d*$/).test(raw)) return;
          setDraft(raw);
          const parsed = raw === "" || raw === "." ? 0 : Number(raw);
          if (Number.isFinite(parsed)) onCommit(decimal ? parsed : Math.round(parsed));
        }}
        onBlur={() => setDraft(null)}
      />
      <div className="gym-step__btns">
        <button type="button" className="gym-step__btn" aria-label={`${ariaLabel}: minus ${step}`} onClick={() => bump(-step)}>
          <span aria-hidden="true">&minus;</span>
        </button>
        <button type="button" className="gym-step__btn" aria-label={`${ariaLabel}: plus ${step}`} onClick={() => bump(step)}>
          <span aria-hidden="true">+</span>
        </button>
      </div>
    </div>
  );
};

export const SetRow: React.FC<SetRowProps> = ({ set, prevBenchmark, isPr, onUpdate, onDelete }) => {
  const [showMore, setShowMore] = useState(false);
  const [pop, setPop] = useState(false);
  const wasCompleted = useRef(set.completed);

  // Pop the check only on a real incomplete -> complete transition, not on remount.
  useEffect(() => {
    if (!wasCompleted.current && set.completed) {
      setPop(true);
      const t = window.setTimeout(() => setPop(false), 480);
      wasCompleted.current = set.completed;
      return () => window.clearTimeout(t);
    }
    wasCompleted.current = set.completed;
    return undefined;
  }, [set.completed]);

  const cls = ["gym-set", set.completed && "is-completed", set.is_warmup && "is-warmup", isPr && set.completed && "is-pr"]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={cls}>
      <div className="gym-set__head">
        <span className="gym-set__num num" aria-hidden="true">
          {set.is_warmup ? "W" : set.set_number}
        </span>
        <span className="gym-set__prev" title={prevBenchmark || "No previous result"}>
          {prevBenchmark ? `Last: ${prevBenchmark}` : "No history yet"}
        </span>
        {isPr && set.completed && (
          <span className="gym-set__pr">
            <Icon name="flame" size={12} /> PR
          </span>
        )}
        <button
          type="button"
          className={`gym-set__more ${showMore ? "is-open" : ""}`}
          aria-expanded={showMore}
          aria-label={`Set ${set.set_number} options`}
          onClick={() => setShowMore((v) => !v)}
        >
          <Icon name="more" size={18} />
        </button>
      </div>

      <Stepper
        label="kg"
        ariaLabel={`Set ${set.set_number} weight in kg`}
        value={set.weight}
        step={WEIGHT_STEP}
        decimal
        onCommit={(v) => onUpdate({ weight: v })}
      />
      <Stepper
        label="Reps"
        ariaLabel={`Set ${set.set_number} reps`}
        value={set.reps}
        step={REPS_STEP}
        decimal={false}
        onCommit={(v) => onUpdate({ reps: v })}
      />

      <button
        type="button"
        className={`gym-set__done ${set.completed ? "is-checked" : ""} ${pop ? "is-pop" : ""}`}
        aria-pressed={set.completed}
        aria-label={set.completed ? `Mark set ${set.set_number} incomplete` : `Complete set ${set.set_number}`}
        onClick={() => onUpdate({ completed: !set.completed })}
      >
        <Icon name="check" size={30} />
        <span className="gym-set__done-text">{set.completed ? "Done" : "Log"}</span>
      </button>

      {showMore && (
        <div className="gym-set__meta">
          <label className="gym-set__rpe">
            <span>RPE</span>
            <select
              aria-label={`Set ${set.set_number} RPE`}
              className="num"
              value={set.rpe == null ? "" : String(set.rpe)}
              onChange={(e) => onUpdate({ rpe: e.target.value === "" ? null : Number(e.target.value) })}
            >
              <option value="">-</option>
              {RPE_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={`gym-set__warmup ${set.is_warmup ? "is-active" : ""}`}
            aria-pressed={set.is_warmup}
            title="Warm-up sets are excluded from working volume"
            onClick={() => onUpdate({ is_warmup: !set.is_warmup })}
          >
            Warm-up
          </button>
          <IconButton label={`Delete set ${set.set_number}`} icon="trash" onClick={onDelete} />
        </div>
      )}
    </div>
  );
};
