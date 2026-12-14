import crypto from "node:crypto";
import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { utcNowSql } from "../db.js";
import { HttpError, handleRouteError } from "../http.js";
import type { ActionTask } from "../models.js";

export function registerActionTaskRoutes(
  app: FastifyInstance,
  db: Database.Database,
  requireOwner: (req: any, reply: any) => Promise<void>,
): void {
  app.get<{
    Querystring: {
      project_id?: string;
      status?: string;
      priority?: string;
      due_date?: string;
    };
  }>(
    "/api/v1/tasks",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const conditions: string[] = [];
        const params: string[] = [];

        if (req.query.project_id) {
          conditions.push("project_id = ?");
          params.push(req.query.project_id);
        }
        if (req.query.status) {
          conditions.push("status = ?");
          params.push(req.query.status);
        }
        if (req.query.priority) {
          conditions.push("priority = ?");
          params.push(req.query.priority);
        }
        if (req.query.due_date) {
          conditions.push("date(due_at) = date(?)");
          params.push(req.query.due_date);
        }

        const whereClause =
          conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
        const sql = `
          SELECT id, project_id, goal_id, focus_task_id, title, description, status, priority,
                 estimate_minutes, due_at, completed_at, completion_notes, created_at, updated_at
          FROM action_tasks
          ${whereClause}
          ORDER BY CASE priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END, created_at DESC
        `;

        const tasks = db.prepare(sql).all(...params) as ActionTask[];
        return tasks;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.get<{ Params: { id: string } }>(
    "/api/v1/tasks/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const task = db
          .prepare(
            `SELECT id, project_id, goal_id, focus_task_id, title, description, status, priority,
                    estimate_minutes, due_at, completed_at, completion_notes, created_at, updated_at
             FROM action_tasks
             WHERE id = ?`,
          )
          .get(req.params.id) as ActionTask | undefined;

        if (!task) {
          throw new HttpError(404, "Task not found");
        }
        return task;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.post<{
    Body: {
      id?: string;
      project_id?: string | null;
      goal_id?: string | null;
      focus_task_id?: string | null;
      title: string;
      description?: string;
      status?: string;
      priority?: string;
      estimate_minutes?: number | null;
      due_at?: string | null;
    };
  }>("/api/v1/tasks", { preHandler: requireOwner }, async (req, reply) => {
    try {
      const payload = req.body;
      const id =
        payload.id && payload.id.trim() !== ""
          ? payload.id
          : crypto.randomUUID();
      const description = payload.description ?? "";
      const status = payload.status ?? "inbox";
      const priority = payload.priority ?? "medium";

      const task = db.transaction(() => {
        db.prepare(
          `INSERT INTO action_tasks (
             id, project_id, goal_id, focus_task_id, title, description, status, priority,
             estimate_minutes, due_at, completed_at, completion_notes, created_at, updated_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, '', datetime('now'), datetime('now'))`,
        ).run(
          id,
          payload.project_id ?? null,
          payload.goal_id ?? null,
          payload.focus_task_id ?? null,
          payload.title,
          description,
          status,
          priority,
          payload.estimate_minutes ?? null,
          payload.due_at ?? null,
        );

        const created = db
          .prepare(
            `SELECT id, project_id, goal_id, focus_task_id, title, description, status, priority,
                    estimate_minutes, due_at, completed_at, completion_notes, created_at, updated_at
             FROM action_tasks WHERE id = ?`,
          )
          .get(id) as ActionTask;

        db.prepare(
          "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('action_task', ?, 'upsert', ?, 1, datetime('now'))",
        ).run(id, JSON.stringify(created));

        return created;
      })();

      return task;
    } catch (err) {
      return handleRouteError(reply, err);
    }
  });

  app.patch<{
    Params: { id: string };
    Body: {
      project_id?: string | null;
      goal_id?: string | null;
      focus_task_id?: string | null;
      title?: string;
      description?: string;
      status?: string;
      priority?: string;
      estimate_minutes?: number | null;
      due_at?: string | null;
      completed_at?: string | null;
      completion_notes?: string;
    };
  }>(
    "/api/v1/tasks/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        const payload = req.body ?? {};

        const updated = db.transaction(() => {
          const existing = db
            .prepare(
              `SELECT id, project_id, goal_id, focus_task_id, title, description, status, priority,
                      estimate_minutes, due_at, completed_at, completion_notes, created_at, updated_at
               FROM action_tasks WHERE id = ?`,
            )
            .get(id) as ActionTask | undefined;

          if (!existing) {
            throw new HttpError(404, "Task not found");
          }

          const title = payload.title ?? existing.title;
          const description = payload.description ?? existing.description;
          const status = payload.status ?? existing.status;
          const priority = payload.priority ?? existing.priority;
          const project_id =
            payload.project_id !== undefined
              ? payload.project_id
              : existing.project_id;
          const goal_id =
            payload.goal_id !== undefined ? payload.goal_id : existing.goal_id;
          const focus_task_id =
            payload.focus_task_id !== undefined
              ? payload.focus_task_id
              : existing.focus_task_id;
          const estimate_minutes =
            payload.estimate_minutes !== undefined
              ? payload.estimate_minutes
              : existing.estimate_minutes;
          const due_at =
            payload.due_at !== undefined ? payload.due_at : existing.due_at;
          const completion_notes =
            payload.completion_notes ?? existing.completion_notes;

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
            `UPDATE action_tasks
             SET title = ?, description = ?, status = ?, priority = ?, project_id = ?,
                 goal_id = ?, focus_task_id = ?, estimate_minutes = ?, due_at = ?,
                 completed_at = ?, completion_notes = ?, updated_at = datetime('now')
             WHERE id = ?`,
          ).run(
            title,
            description,
            status,
            priority,
            project_id,
            goal_id,
            focus_task_id,
            estimate_minutes,
            due_at,
            completed_at,
            completion_notes,
            id,
          );

          const saved = db
            .prepare(
              `SELECT id, project_id, goal_id, focus_task_id, title, description, status, priority,
                      estimate_minutes, due_at, completed_at, completion_notes, created_at, updated_at
               FROM action_tasks WHERE id = ?`,
            )
            .get(id) as ActionTask;

          db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('action_task', ?, 'upsert', ?, 1, datetime('now'))",
          ).run(id, JSON.stringify(saved));

          return saved;
        })();

        return updated;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.delete<{ Params: { id: string } }>(
    "/api/v1/tasks/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        db.transaction(() => {
          const info = db
            .prepare("DELETE FROM action_tasks WHERE id = ?")
            .run(id);
          if (info.changes === 0) {
            throw new HttpError(404, "Task not found");
          }
          db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('action_task', ?, 'delete', ?, 1, datetime('now'))",
          ).run(id, JSON.stringify({ id }));
        })();

        return { status: "deleted", id };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );
}
