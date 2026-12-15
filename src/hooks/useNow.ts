import { useEffect, useState } from "react";

/** Current timestamp (ms) refreshed every `intervalMs`. Pass `enabled=false` to stop ticking. */
export const useNow = (intervalMs = 1000, enabled = true): number => {
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!enabled) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    // Safari throttles/suspends intervals in background tabs; refresh immediately on return.
    const onVisible = () => {
      if (document.visibilityState === "visible") setNow(Date.now());
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [intervalMs, enabled]);

  return now;
};
