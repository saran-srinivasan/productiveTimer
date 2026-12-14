import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { handleRouteError } from "../http.js";
import type { InsightItem, InsightsResponse } from "../models.js";

export function registerInsightRoutes(
  app: FastifyInstance,
  db: Database.Database,
  requireOwner: (req: any, reply: any) => Promise<void>,
): void {
  app.get(
    "/api/v1/insights",
    { preHandler: requireOwner },
    async (_req, reply) => {
      try {
        const nowStr = new Date().toISOString();

        const statsRow = db
          .prepare(
            `SELECT COUNT(DISTINCT work_date) as days_logged,
                    COALESCE(SUM(seconds), 0) as total_seconds
             FROM focus_sessions`,
          )
          .get() as { days_logged: number; total_seconds: number };

        const days_logged = statsRow.days_logged;
        const total_focus_seconds = statsRow.total_seconds;
        const has_sufficient_data = days_logged >= 7;
        const insights: InsightItem[] = [];

        // Rule: Overdue High/Urgent Tasks
        const overdueTasks = db
          .prepare(
            `SELECT id, title, priority, due_at
             FROM action_tasks
             WHERE status NOT IN ('completed', 'archived')
               AND priority IN ('high', 'urgent')
               AND due_at IS NOT NULL
               AND due_at < date('now')
             ORDER BY due_at ASC`,
          )
          .all() as {
          id: string;
          title: string;
          priority: string;
          due_at: string | null;
        }[];

        if (overdueTasks.length > 0) {
          const count = overdueTasks.length;
          const firstTitle = overdueTasks[0].title;
          insights.push({
            id: `overdue-tasks-${count}`,
            rule_id: "overdue_high_priority",
            title: `${count} High-Priority Task(s) Overdue`,
            message: `${count} critical task(s) past deadline (e.g. '${firstTitle}'). Immediate rescheduling or completion recommended.`,
            severity: "alert",
            category: "tasks",
            metric_name: "overdue_urgent_count",
            formula:
              "COUNT(action_tasks WHERE status != 'completed' AND priority IN ('high', 'urgent') AND due_at < now)",
            data_points: {
              count,
              task_titles: overdueTasks.map((t) => t.title),
            },
            supporting_record_ids: overdueTasks.map((t) => t.id),
            created_at: nowStr,
          });
        }

        // Rule: Slipping Goals
        const slippingGoals = db
          .prepare(
            `SELECT id, title, target_value, current_value, unit, target_date
             FROM goals
             WHERE status = 'in_progress'
               AND target_date IS NOT NULL
               AND target_date >= date('now')
               AND target_date <= date('now', '+7 days')
               AND target_value > 0
               AND (current_value / target_value) < 0.70`,
          )
          .all() as {
          id: string;
          title: string;
          target_value: number;
          current_value: number;
          unit: string;
          target_date: string;
        }[];

        for (const g of slippingGoals) {
          const completionPct = (g.current_value / g.target_value) * 100;
          insights.push({
            id: `goal-slipping-${g.id}`,
            rule_id: "goal_slipping",
            title: `Goal Pace Slipping: ${g.title}`,
            message: `Goal is at ${completionPct.toFixed(1)}% (${g.current_value}/${g.target_value} ${g.unit}) with target deadline ${g.target_date} approaching within 7 days.`,
            severity: "warning",
            category: "goals",
            metric_name: "goal_completion_pct",
            formula: "(current_value / target_value) * 100",
            data_points: {
              current_value: g.current_value,
              target_value: g.target_value,
              unit: g.unit,
              completion_pct: completionPct,
              target_date: g.target_date,
            },
            supporting_record_ids: [g.id],
            created_at: nowStr,
          });
        }

        // Rule: Project Focus Drop
        const projectFocusDrops = db
          .prepare(
            `WITH this_week AS (
               SELECT t.project_id, COALESCE(SUM(s.seconds), 0) as secs
               FROM focus_sessions s
               JOIN action_tasks t ON s.action_task_id = t.id
               WHERE s.work_date >= date('now', '-7 days')
                 AND t.project_id IS NOT NULL
               GROUP BY t.project_id
             ),
             prev_week AS (
               SELECT t.project_id, COALESCE(SUM(s.seconds), 0) as secs
               FROM focus_sessions s
               JOIN action_tasks t ON s.action_task_id = t.id
               WHERE s.work_date >= date('now', '-14 days')
                 AND s.work_date < date('now', '-7 days')
                 AND t.project_id IS NOT NULL
               GROUP BY t.project_id
             )
             SELECT p.id, p.name, COALESCE(tw.secs, 0) as curr_secs, COALESCE(pw.secs, 0) as prev_secs
             FROM projects p
             JOIN prev_week pw ON p.id = pw.project_id
             LEFT JOIN this_week tw ON p.id = tw.project_id
             WHERE pw.secs >= 1800
               AND COALESCE(tw.secs, 0) < pw.secs * 0.70`,
          )
          .all() as {
          id: string;
          name: string;
          curr_secs: number;
          prev_secs: number;
        }[];

        for (const p of projectFocusDrops) {
          const dropPct = ((p.prev_secs - p.curr_secs) / p.prev_secs) * 100;
          insights.push({
            id: `project-focus-drop-${p.id}`,
            rule_id: "project_focus_drop",
            title: `Focus Velocity Drop: ${p.name}`,
            message: `Focus time dropped ${dropPct.toFixed(0)}% this week (${(p.curr_secs / 3600).toFixed(1)}h vs ${(p.prev_secs / 3600).toFixed(1)}h previous week). Check if project is blocked.`,
            severity: "warning",
            category: "focus",
            metric_name: "weekly_drop_pct",
            formula:
              "((prev_week_seconds - this_week_seconds) / prev_week_seconds) * 100",
            data_points: {
              current_week_hours: p.curr_secs / 3600,
              prev_week_hours: p.prev_secs / 3600,
              drop_percentage: dropPct,
            },
            supporting_record_ids: [p.id],
            created_at: nowStr,
          });
        }

        // Rule: Estimation Bias
        const estimationRows = db
          .prepare(
            `SELECT t.id, t.estimate_minutes, COALESCE(SUM(s.seconds), 0) / 60 as actual_minutes
             FROM action_tasks t
             JOIN focus_sessions s ON s.action_task_id = t.id
             WHERE t.status = 'completed'
               AND t.estimate_minutes IS NOT NULL
               AND t.estimate_minutes > 0
             GROUP BY t.id`,
          )
          .all() as {
          id: string;
          estimate_minutes: number;
          actual_minutes: number;
        }[];

        if (estimationRows.length >= 2) {
          const totalEst = estimationRows.reduce(
            (sum, r) => sum + r.estimate_minutes,
            0,
          );
          const totalAct = estimationRows.reduce(
            (sum, r) => sum + Math.trunc(r.actual_minutes),
            0,
          );
          const supportingIds = estimationRows.map((r) => r.id);

          if (totalEst > 0) {
            const biasFactor = totalAct / totalEst;
            if (biasFactor >= 1.25) {
              insights.push({
                id: "estimation-bias-under",
                rule_id: "estimation_bias_under",
                title: "Underestimation Bias Pattern",
                message: `Completed tasks required ${((biasFactor - 1) * 100).toFixed(0)}% more time than planned across ${estimationRows.length} calibrated tasks (Bias factor: ${biasFactor.toFixed(2)}x). Consider applying a 1.${((biasFactor - 1) * 10).toFixed(0)}x multiplier to estimates.`,
                severity: "info",
                category: "estimation",
                metric_name: "planning_bias_factor",
                formula: "total_actual_minutes / total_estimated_minutes",
                data_points: {
                  total_estimated_minutes: totalEst,
                  total_actual_minutes: totalAct,
                  bias_factor: biasFactor,
                  calibrated_tasks_count: estimationRows.length,
                },
                supporting_record_ids: supportingIds,
                created_at: nowStr,
              });
            } else if (biasFactor <= 0.8) {
              insights.push({
                id: "estimation-bias-over",
                rule_id: "estimation_bias_over",
                title: "Buffer Overhead in Estimates",
                message: `Completed tasks finished faster than estimated (${(biasFactor * 100).toFixed(0)}% of planned duration, Bias factor: ${biasFactor.toFixed(2)}x). Estimates can be tightened.`,
                severity: "info",
                category: "estimation",
                metric_name: "planning_bias_factor",
                formula: "total_actual_minutes / total_estimated_minutes",
                data_points: {
                  total_estimated_minutes: totalEst,
                  total_actual_minutes: totalAct,
                  bias_factor: biasFactor,
                  calibrated_tasks_count: estimationRows.length,
                },
                supporting_record_ids: supportingIds,
                created_at: nowStr,
              });
            }
          }
        }

        // Rule: Habit Consistency Momentum
        const habitMomentum = db
          .prepare(
            `SELECT COUNT(DISTINCT e.habit_id) as active_habits_completed,
                    (SELECT COUNT(*) FROM habit_definitions WHERE active = 1) as total_habits
             FROM habit_entries e
             WHERE e.completion_date >= date('now', '-7 days')`,
          )
          .get() as
          | { active_habits_completed: number; total_habits: number }
          | undefined;

        if (
          habitMomentum &&
          habitMomentum.total_habits > 0 &&
          habitMomentum.active_habits_completed >= habitMomentum.total_habits
        ) {
          insights.push({
            id: "habit-momentum-high",
            rule_id: "habit_momentum",
            title: "All Target Habits Active",
            message: `Every one of your ${habitMomentum.total_habits} defined habits recorded completions in the past 7 days.`,
            severity: "success",
            category: "habits",
            metric_name: "active_habit_adherence",
            formula: "completed_active_habits / total_active_habits",
            data_points: {
              completed_habits: habitMomentum.active_habits_completed,
              total_habits: habitMomentum.total_habits,
            },
            supporting_record_ids: [],
            created_at: nowStr,
          });
        }

        return {
          insights,
          days_logged,
          total_focus_seconds,
          has_sufficient_data,
        } satisfies InsightsResponse;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );
}
