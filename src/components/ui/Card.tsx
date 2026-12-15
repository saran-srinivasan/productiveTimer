import React from "react";
import { cx, Pillar } from "./cx";
import { Icon } from "./Icon";

export interface CardProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  /** Optional heading rendered in the card header (SectionHeader style). */
  title?: React.ReactNode;
  /** Right-aligned header content (buttons, links). */
  actions?: React.ReactNode;
  /** Tints the card with the pillar's gradient wash + title tab. */
  pillar?: Pillar;
  /** Hero treatment: gradient hairline border (uses `pillar`, default train). */
  hero?: boolean;
  /** Remove body padding (for lists/tables that go edge to edge). */
  flush?: boolean;
  /** Render element. Default "section". */
  as?: "section" | "div" | "article" | "aside";
}

/** Hairline-bordered surface (pillar wash / hero gradient border optional). Use `title`/`actions` for a standard header. */
export function Card({ title, actions, pillar, hero, flush, as: Tag = "section", className, children, ...rest }: CardProps) {
  return (
    <Tag className={cx("card", pillar && `card--${pillar}`, hero && "card--hero", flush && "card--flush", className)} {...rest}>
      {(title || actions) && (
        <header className="card__header">
          {title && <h3 className="card__title">{title}</h3>}
          {actions && <div className="card__actions">{actions}</div>}
        </header>
      )}
      <div className="card__body">{children}</div>
    </Tag>
  );
}

export interface PageHeaderProps {
  /** Page title (display face). */
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Right-aligned buttons. */
  actions?: React.ReactNode;
}

/** Top-of-page header: display H1, muted subtitle, actions on the right. Every page uses one. */
export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="page-header">
      <div className="page-header__text">
        <h1 className="page-header__title">{title}</h1>
        {subtitle && <p className="page-header__subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  );
}

export interface SectionHeaderProps {
  title: React.ReactNode;
  /** Small count shown next to the title. */
  count?: number;
  /** Right-aligned action (button/link). */
  action?: React.ReactNode;
  /** Heading level to render. Default 2. */
  level?: 2 | 3 | 4;
}

/** Small sentence-case section heading with optional count + action. */
export function SectionHeader({ title, count, action, level = 2 }: SectionHeaderProps) {
  const H = `h${level}` as "h2" | "h3" | "h4";
  return (
    <div className="section-header">
      <H className="section-header__title">
        {title}
        {count !== undefined && <span className="section-header__count mono">{count}</span>}
      </H>
      {action && <div className="section-header__action">{action}</div>}
    </div>
  );
}

export interface StatTileProps {
  label: string;
  /** Main figure (rendered in mono). */
  value: React.ReactNode;
  /** Small secondary line under the value. */
  hint?: React.ReactNode;
  pillar?: Pillar;
  /** Trend vs. previous period; shown as arrow + text. */
  trend?: { direction: "up" | "down" | "flat"; label: string };
}

/** Number-first tile for key stats. */
export function StatTile({ label, value, hint, pillar, trend }: StatTileProps) {
  return (
    <div className={cx("stat-tile", pillar && `stat-tile--${pillar}`)}>
      <div className="stat-tile__label">{label}</div>
      <div className="stat-tile__value mono">{value}</div>
      {(hint || trend) && (
        <div className="stat-tile__foot">
          {trend && (
            <span className={cx("stat-tile__trend", `stat-tile__trend--${trend.direction}`)}>
              {trend.direction !== "flat" && <Icon name={trend.direction === "up" ? "arrow-up-right" : "chevron-down"} size={12} />}
              {trend.label}
            </span>
          )}
          {hint && <span className="stat-tile__hint">{hint}</span>}
        </div>
      )}
    </div>
  );
}
