import React from "react";
import { cx, Tone } from "./cx";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Color family. Default "neutral". */
  tone?: Tone;
  /** Small colored dot before the text. */
  dot?: boolean;
}

/** Small pill label for status/metadata. */
export function Badge({ tone = "neutral", dot, className, children, ...rest }: BadgeProps) {
  return (
    <span className={cx("badge", `badge--${tone}`, className)} {...rest}>
      {dot && <span className="badge__dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

export interface ChipProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  tone?: Tone;
  /** Selected state (filter chips). Sets aria-pressed. */
  selected?: boolean;
}

/** Interactive pill (filter / toggle). Renders a button. */
export const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(function Chip(
  { tone = "neutral", selected, className, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={selected}
      className={cx("chip", `chip--${tone}`, selected && "is-selected", className)}
      {...rest}
    />
  );
});
