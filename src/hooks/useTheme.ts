import { useCallback, useEffect, useSyncExternalStore } from "react";

export type ThemePreference = "light" | "dark" | "system";
const KEY = "focus-ledger-theme";
const listeners = new Set<() => void>();

const readPref = (): ThemePreference => {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" || v === "system" ? v : "dark";
  } catch {
    return "dark";
  }
};

const systemDark = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;

const apply = (pref: ThemePreference) => {
  const dark = pref === "dark" || (pref === "system" && systemDark());
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0A0A0F" : "#F5F5F8");
};

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

/** Theme preference (dark default | light | system), persisted and applied to <html data-theme>. Shared across all callers. */
export function useTheme() {
  const preference = useSyncExternalStore(subscribe, readPref, () => "dark" as ThemePreference);

  useEffect(() => {
    apply(preference);
    if (preference !== "system" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // ignore
    }
    apply(next);
    listeners.forEach((l) => l());
  }, []);

  const resolved: "light" | "dark" = preference === "dark" || (preference === "system" && systemDark()) ? "dark" : "light";
  return { preference, resolved, setPreference };
}
