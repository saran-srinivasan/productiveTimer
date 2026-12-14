import crypto from "node:crypto";
import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { utcNowSql } from "../db.js";
import { HttpError, handleRouteError } from "../http.js";
import type { Goal, GoalMilestone, GoalWithMilestones } from "../models.js";

export function registerGoalRoutes(
  app: FastifyInstance,
  db: Database.Database,
  requireOwner: (req: any, reply: any) => Promise<void>,
): void {
  app.get("/api/v1/goals", { preHandler: requireOwner }, async (_req, reply) => {
    try {
      const goals = db
        .prepare(
          `SELECT id, project_id, title, goal_type, target_value, current_value, unit,
                  start_date, target_date, status, created_at
           FROM goals
           ORDER BY created_at DESC`,
        )
        .all() as Goal[];

      const milestonesStmt = db.prepare(
        `SELECT id, goal_id, title, target_date, status, completed_at
         FROM goal_milestones
         WHERE goal_id = ?
         ORDER BY target_date ASC, id ASC`,
      );

      const result: GoalWithMilestones[] = goals.map((g) => {
        const milestones = milestonesStmt.all(g.id) as GoalMilestone[];
        let computedCurrent = g.current_value;

        switch (g.goal_type) {
          case "time": {
            let totalSec = 0;
            if (g.project_id) {
              const row = db
                .prepare(
                  `SELECT COALESCE(SUM(fs.seconds), 0) as total
                   FROM focus_sessions fs
                   LEFT JOIN action_tasks at ON fs.action_task_id = at.id
                   WHERE at.project_id = ?
                     AND fs.work_date >= ? AND fs.work_date <= ?`,
                )
                .get(g.project_id, g.start_date, g.target_date) as {
                total: number;
              };
              totalSec = row.total;
            } else {
              const row = db
                .prepare(
                  `SELECT COALESCE(SUM(seconds), 0) as total
                   FROM focus_sessions
                   WHERE work_date >= ? AND work_date <= ?`,
                )
                .get(g.start_date, g.target_date) as { total: number };
              totalSec = row.total;
            }

            const unitLower = g.unit.toLowerCase();
            if (unitLower.includes("hour") || unitLower === "h") {
              computedCurrent = totalSec / 3600;
            } else {
              computedCurrent = totalSec;
            }
            break;
          }
          case "consistency": {
            const row = db
              .prepare(
                `SELECT COUNT(DISTINCT d) as cnt FROM (
                   SELECT work_date as d FROM focus_sessions WHERE work_date >= ? AND work_date <= ?
                   UNION
                   SELECT work_date as d FROM workout_entries WHERE work_date >= ? AND work_date <= ?
                   UNION
                   SELECT work_date as d FROM workout_sessions WHERE work_date >= ? AND work_date <= ?
                 )`,
              )
              .get(
                g.start_date,
                g.target_date,
                g.start_date,
                g.target_date,
                g.start_date,
                g.target_date,
              ) as { cnt: number };
            computedCurrent = row.cnt;
            break;
          }
          case "training": {
            const unitLower = g.unit.toLowerCase();
            if (
              unitLower.includes("kg") ||
              unitLower.includes("lb") ||
              unitLower.includes("vol")
            ) {
              const row = db
                .prepare(
                  `SELECT SUM(ws.weight * ws.reps) as vol
                   FROM workout_sets ws
                   JOIN workout_exercises we ON ws.workout_exercise_id = we.id
                   JOIN workout_sessions s ON we.session_id = s.id
                   WHERE s.work_date >= ? AND s.work_date <= ? AND ws.completed = 1 AND ws.is_warmup = 0`,
                )
                .get(g.start_date, g.target_date) as { vol: number | null };
              computedCurrent = row.vol ?? 0;
            } else {
              const row = db
                .prepare(
                  `SELECT COUNT(DISTINCT id) as cnt FROM (
                     SELECT id FROM workout_sessions WHERE work_date >= ? AND work_date <= ?
                     UNION
                     SELECT id FROM workout_entries WHERE work_date >= ? AND work_date <= ?
                   )`,
                )
                .get(
                  g.start_date,
                  g.target_date,
                  g.start_date,
                  g.target_date,
                ) as { cnt: number };
              computedCurrent = row.cnt;
            }
            break;
          }
          case "outcome": {
            if (milestones.length > 0) {
              computedCurrent = milestones.filter(
                (m) => m.status === "completed",
              ).length;
            }
            break;
          }
          default:
            break;
        }

        const progress_percentage =
          g.target_value > 0
            ? Math.min(100, Math.max(0, (computedCurrent / g.target_value) * 100))
            : 0;

        return {
          ...g,
          current_value: computedCurrent,
          milestones,
          progress_percentage,
        };
      });

      return result;
    } catch (err) {
      return handleRouteError(reply, err);
    }
  });

  app.post<{
    Body: {
      id?: string;
      project_id?: string | null;
      title: string;
      goal_type: string;
      target_value: number;
      current_value?: number;
      unit: string;
      start_date: string;
      target_date: string;
      status?: string;
    };
  }>("/api/v1/goals", { preHandler: requireOwner }, async (req, reply) => {
    try {
      const payload = req.body;
      const id =
        payload.id && payload.id.trim() !== ""
          ? payload.id
          : crypto.randomUUID();
      const current_value = payload.current_value ?? 0;
      const status = payload.status ?? "in_progress";

      const goal = db.transaction(() => {
        db.prepare(
          `INSERT INTO goals (id, project_id, title, goal_type, target_value, current_value, unit, start_date, target_date, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
        ).run(
          id,
          payload.project_id ?? null,
          payload.title,
          payload.goal_type,
          payload.target_value,
          current_value,
          payload.unit,
          payload.start_date,
          payload.target_date,
          status,
        );

        const created = db
          .prepare(
            `SELECT id, project_id, title, goal_type, target_value, current_value, unit, start_date, target_date, status, created_at
             FROM goals WHERE id = ?`,
          )
          .get(id) as Goal;

        db.prepare(
          "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('goal', ?, 'upsert', ?, 1, datetime('now'))",
        ).run(id, JSON.stringify(created));

        return created;
      })();

      return goal;
    } catch (err) {
      return handleRouteError(reply, err);
    }
  });

  app.patch<{
    Params: { id: string };
    Body: {
      project_id?: string | null;
      title?: string;
      target_value?: number;
      current_value?: number;
      unit?: string;
      start_date?: string;
      target_date?: string;
      status?: string;
    };
  }>("/api/v1/goals/:id", { preHandler: requireOwner }, async (req, reply) => {
    try {
      const { id } = req.params;
      const payload = req.body ?? {};

      const updated = db.transaction(() => {
        const existing = db
          .prepare(
            `SELECT id, project_id, title, goal_type, target_value, current_value, unit, start_date, target_date, status, created_at
             FROM goals WHERE id = ?`,
          )
          .get(id) as Goal | undefined;

        if (!existing) {
          throw new HttpError(404, "Goal not found");
        }

        const title = payload.title ?? existing.title;
        const target_value = payload.target_value ?? existing.target_value;
        const current_value = payload.current_value ?? existing.current_value;
        const unit = payload.unit ?? existing.unit;
        const start_date = payload.start_date ?? existing.start_date;
        const target_date = payload.target_date ?? existing.target_date;
        const status = payload.status ?? existing.status;
        const project_id =
          payload.project_id !== undefined
            ? payload.project_id
            : existing.project_id;

        db.prepare(
          `UPDATE goals
           SET title = ?, target_value = ?, current_value = ?, unit = ?,
               start_date = ?, target_date = ?, status = ?, project_id = ?
           WHERE id = ?`,
        ).run(
          title,
          target_value,
          current_value,
          unit,
          start_date,
          target_date,
          status,
          project_id,
          id,
        );

        const saved = db
          .prepare(
            `SELECT id, project_id, title, goal_type, target_value, current_value, unit, start_date, target_date, status, created_at
             FROM goals WHERE id = ?`,
          )
          .get(id) as Goal;

        db.prepare(
          "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('goal', ?, 'upsert', ?, 1, datetime('now'))",
        ).run(id, JSON.stringify(saved));

        return saved;
      })();

      return updated;
    } catch (err) {
      return handleRouteError(reply, err);
    }
  });

  app.delete<{ Params: { id: string } }>(
    "/api/v1/goals/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        db.transaction(() => {
          const info = db.prepare("DELETE FROM goals WHERE id = ?").run(id);
          if (info.changes === 0) {
            throw new HttpError(404, "Goal not found");
          }
          db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('goal', ?, 'delete', ?, 1, datetime('now'))",
          ).run(id, JSON.stringify({ id }));
        })();

        return { status: "deleted", id };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.post<{
    Params: { id: string };
    Body: { id?: string; title: string; target_date?: string | null };
  }>(
    "/api/v1/goals/:id/milestones",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const goalId = req.params.id;
        const payload = req.body;
        const id =
          payload.id && payload.id.trim() !== ""
            ? payload.id
            : crypto.randomUUID();

        const milestone = db.transaction(() => {
          db.prepare(
            `INSERT INTO goal_milestones (id, goal_id, title, target_date, status, completed_at)
             VALUES (?, ?, ?, ?, 'pending', NULL)`,
          ).run(id, goalId, payload.title, payload.target_date ?? null);

          const created = db
            .prepare(
              "SELECT id, goal_id, title, target_date, status, completed_at FROM goal_milestones WHERE id = ?",
            )
            .get(id) as GoalMilestone;

          db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('milestone', ?, 'upsert', ?, 1, datetime('now'))",
          ).run(id, JSON.stringify(created));

          return created;
        })();

        return milestone;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.patch<{
    Params: { goal_id: string; milestone_id: string };
    Body: {
      title?: string;
      target_date?: string | null;
      status?: string;
      completed_at?: string | null;
    };
  }>(
    "/api/v1/goals/:goal_id/milestones/:milestone_id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { milestone_id } = req.params;
        const payload = req.body ?? {};

        const updated = db.transaction(() => {
          const existing = db
            .prepare(
              "SELECT id, goal_id, title, target_date, status, completed_at FROM goal_milestones WHERE id = ?",
            )
            .get(milestone_id) as GoalMilestone | undefined;

          if (!existing) {
            throw new HttpError(404, "Milestone not found");
          }

          const title = payload.title ?? existing.title;
          const target_date =
            payload.target_date !== undefined
              ? payload.target_date
              : existing.target_date;
          const status = payload.status ?? existing.status;

          let completed_at: string | null;
          if (status === "completed" && existing.completed_at === null) {
            completed_at = utcNowSql();
          } else if (status !== "completed") {
            completed_at = null;
          } else {
            completed_at =
              payload.completed_at !== undefined
                ? payload.completed_at
                : existing.completed_at;
          }

          db.prepare(
            `UPDATE goal_milestones
             SET title = ?, target_date = ?, status = ?, completed_at = ?
             WHERE id = ?`,
          ).run(title, target_date, status, completed_at, milestone_id);

          const saved = db
            .prepare(
              "SELECT id, goal_id, title, target_date, status, completed_at FROM goal_milestones WHERE id = ?",
            )
            .get(milestone_id) as GoalMilestone;

          db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('milestone', ?, 'upsert', ?, 1, datetime('now'))",
          ).run(milestone_id, JSON.stringify(saved));

          return saved;
        })();

        return updated;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.delete<{ Params: { goal_id: string; milestone_id: string } }>(
    "/api/v1/goals/:goal_id/milestones/:milestone_id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { milestone_id } = req.params;
        db.transaction(() => {
          const info = db
            .prepare("DELETE FROM goal_milestones WHERE id = ?")
            .run(milestone_id);
          if (info.changes === 0) {
            throw new HttpError(404, "Milestone not found");
          }
          db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('milestone', ?, 'delete', ?, 1, datetime('now'))",
          ).run(milestone_id, JSON.stringify({ id: milestone_id }));
        })();

        return { status: "deleted", id: milestone_id };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );
}
