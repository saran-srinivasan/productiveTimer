import React from "react";
import { cx } from "./cx";

export interface TabItem<T extends string = string> {
  value: T;
  label: React.ReactNode;
  /** Optional count shown after the label. */
  count?: number;
}

export interface TabsProps<T extends string = string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  /** aria-label for the tablist. */
  label?: string;
  size?: "sm" | "md";
  className?: string;
}

/** Segmented control for switching in-page sub-views. Arrow keys move selection. */
export function Tabs<T extends string = string>({ items, value, onChange, label = "Views", size = "md", className }: TabsProps<T>) {
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const idx = items.findIndex((i) => i.value === value);
    const next = items[(idx + (e.key === "ArrowRight" ? 1 : items.length - 1)) % items.length];
    onChange(next.value);
  };
  return (
    <div className={cx("tabs", `tabs--${size}`, className)} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            className={cx("tabs__tab", selected && "is-selected")}
            onClick={() => onChange(item.value)}
          >
            {item.label}
            {item.count !== undefined && <span className="tabs__count mono">{item.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
