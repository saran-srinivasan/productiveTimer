import { IconName, Pillar } from "../ui";

export type AppPath =
  | "/" | "/planner" | "/tasks" | "/goals" | "/projects" | "/focus" | "/gym"
  | "/calendar" | "/insights" | "/reviews" | "/settings";

export interface NavItem {
  to: AppPath;
  label: string;
  icon: IconName;
  /** `g` then this key navigates here. */
  key?: string;
  /** Color family for the active indicator. */
  pillar?: Pillar;
}
export interface NavGroup {
  label?: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  { items: [{ to: "/", label: "Today", icon: "home", key: "h", pillar: "train" }] },
  {
    label: "Plan",
    items: [
      { to: "/planner", label: "Planner", icon: "calendar", key: "p", pillar: "plan" },
      { to: "/tasks", label: "Tasks", icon: "check", key: "t", pillar: "plan" },
      { to: "/goals", label: "Goals", icon: "target", key: "o", pillar: "plan" },
      { to: "/projects", label: "Projects", icon: "folder", key: "r", pillar: "plan" },
    ],
  },
  {
    label: "Do",
    items: [
      { to: "/focus", label: "Focus", icon: "timer", key: "f", pillar: "focus" },
      { to: "/gym", label: "Training", icon: "dumbbell", key: "g", pillar: "train" },
    ],
  },
  {
    label: "Reflect",
    items: [
      { to: "/calendar", label: "Habits & calendar", icon: "flame", key: "c", pillar: "habit" },
      { to: "/insights", label: "Insights", icon: "chart", key: "i", pillar: "habit" },
      { to: "/reviews", label: "Reviews", icon: "book", key: "v", pillar: "habit" },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = { to: "/settings", label: "Settings", icon: "settings", key: "s" };

export const ALL_NAV: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items), SETTINGS_ITEM];

export function pageTitle(pathname: string): string {
  const hit = ALL_NAV.find((n) => (n.to === "/" ? pathname === "/" : pathname.startsWith(n.to)));
  return hit?.label ?? "Focus Ledger";
}
