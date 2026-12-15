import React from "react";
import { cx } from "./cx";

export interface SkeletonProps {
  /** CSS width (default 100%). */
  width?: string | number;
  /** CSS height (default 1em). */
  height?: string | number;
  /** Circle shape. */
  circle?: boolean;
  className?: string;
}

/** Shimmering loading placeholder block. */
export function Skeleton({ width, height, circle, className }: SkeletonProps) {
  return (
    <span
      className={cx("skeleton", circle && "skeleton--circle", className)}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}
