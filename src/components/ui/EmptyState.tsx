import React from "react";
import { Icon, IconName } from "./Icon";
import { cx } from "./cx";

export interface EmptyStateProps {
  icon?: IconName;
  title: React.ReactNode;
  body?: React.ReactNode;
  /** Usually a Button or Link. */
  action?: React.ReactNode;
  /** Compact variant for inside cards. */
  compact?: boolean;
}

/** Friendly placeholder when a list/section has no data. */
export function EmptyState({ icon = "sparkle", title, body, action, compact }: EmptyStateProps) {
  return (
    <div className={cx("empty-state", compact && "empty-state--compact")}>
      <span className="empty-state__icon"><Icon name={icon} size={20} /></span>
      <p className="empty-state__title">{title}</p>
      {body && <p className="empty-state__body">{body}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}
