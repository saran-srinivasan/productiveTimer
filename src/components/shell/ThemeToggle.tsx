import React from "react";
import { IconButton } from "../ui";
import { useTheme } from "../../hooks/useTheme";

/** Cycles dark -> light -> system. */
export function ThemeToggle() {
  const { preference, resolved, setPreference } = useTheme();
  const next = preference === "dark" ? "light" : preference === "light" ? "system" : "dark";
  const icon = preference === "system" ? "monitor" : resolved === "dark" ? "moon" : "sun";
  return (
    <IconButton
      label={`Theme: ${preference}. Switch to ${next}`}
      icon={icon}
      onClick={() => setPreference(next)}
    />
  );
}
