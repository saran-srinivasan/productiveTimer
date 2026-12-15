import {
  createRootRoute,
  createRoute,
  createRouter,
  redirect,
} from "@tanstack/react-router";
import { AppShell } from "./components/shell/AppShell";
import { TodayPage } from "./pages/TodayPage";
import { FocusPage } from "./pages/FocusPage";
import { TasksPage } from "./pages/TasksPage";
import { PlannerPage } from "./pages/PlannerPage";
import { GoalsPage } from "./pages/GoalsPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { GymPage } from "./pages/GymPage";
import { CalendarPage } from "./pages/CalendarPage";
import { InsightsPage } from "./pages/InsightsPage";
import { ReviewsPage } from "./pages/ReviewsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { NotFoundPage } from "./pages/NotFoundPage";

const rootRoute = createRootRoute({
  component: AppShell,
  notFoundComponent: NotFoundPage,
});

const page = (path: string, component: () => import("react").JSX.Element) =>
  createRoute({ getParentRoute: () => rootRoute, path, component });

const routeTree = rootRoute.addChildren([
  page("/", TodayPage),
  page("/focus", FocusPage),
  page("/tasks", TasksPage),
  page("/planner", PlannerPage),
  page("/goals", GoalsPage),
  page("/projects", ProjectsPage),
  page("/gym", GymPage),
  page("/calendar", CalendarPage),
  page("/insights", InsightsPage),
  page("/reviews", ReviewsPage),
  page("/settings", SettingsPage),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "/telemetry",
    beforeLoad: () => {
      throw redirect({ to: "/insights" });
    },
  }),
]);

export const router = createRouter({
  routeTree,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
