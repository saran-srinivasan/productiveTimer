import React from "react";
import { cx, Pillar } from "./cx";
import { Icon, IconName } from "./Icon";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual style. Default "secondary". */
  variant?: "primary" | "secondary" | "ghost" | "danger";
  /** Default "md". */
  size?: "sm" | "md" | "lg";
  /** Leading icon. */
  icon?: IconName;
  /** Shows a spinner and disables the button. */
  loading?: boolean;
  /** Stretch to container width. */
  block?: boolean;
  /** Gradient used by the primary variant. Default "train". */
  pillar?: Pillar;
}

/** Standard text button. Defaults to type="button". */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", icon, loading, block, pillar, className, children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx("btn", `btn--${variant}`, `btn--${size}`, block && "btn--block", pillar && `btn--pillar-${pillar}`, loading && "is-loading", className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className="btn__spinner" aria-hidden="true" /> : icon ? <Icon name={icon} size={size === "lg" ? 18 : 16} /> : null}
      {children != null && <span className="btn__label">{children}</span>}
    </button>
  );
});

export interface IconButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Required accessible name; also used as tooltip. */
  label: string;
  icon: IconName;
  variant?: "ghost" | "secondary" | "danger";
  size?: "sm" | "md";
  /** Pressed/active state (toggle buttons). */
  active?: boolean;
}

/** Square icon-only button. `label` is mandatory (aria-label + title). */
export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, variant = "ghost", size = "md", active, className, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cx("icon-btn", `icon-btn--${variant}`, `icon-btn--${size}`, active && "is-active", className)}
      {...rest}
    >
      <Icon name={icon} size={size === "sm" ? 16 : 18} />
    </button>
  );
});
