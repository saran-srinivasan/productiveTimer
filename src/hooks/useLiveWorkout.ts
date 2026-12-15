import { useQuery } from "@tanstack/react-query";
import { fetchActiveWorkoutSessionApi } from "../apiClient";
import { useAuth } from "../context/AuthContext";

/** Mirrors useActiveWorkoutSession's guest key. */
const GUEST_ACTIVE_SESSION_KEY = "focus-ledger-guest-active-session";

const guestSessionActive = (): boolean => {
  try {
    return Boolean(localStorage.getItem(GUEST_ACTIVE_SESSION_KEY));
  } catch {
    return false;
  }
};

/** Lightweight check for a workout in progress (backend when signed in, localStorage as guest/fallback). */
export function useLiveWorkout(): { live: boolean; loading: boolean } {
  const { isAuthenticated } = useAuth();
  const q = useQuery({
    queryKey: ["today", "active-workout", isAuthenticated],
    queryFn: async () => {
      if (!isAuthenticated) return guestSessionActive();
      try {
        return Boolean(await fetchActiveWorkoutSessionApi());
      } catch {
        return guestSessionActive();
      }
    },
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    retry: false,
  });
  return { live: q.data === true, loading: q.isLoading };
}
