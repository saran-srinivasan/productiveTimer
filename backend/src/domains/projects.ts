import crypto from "node:crypto";
import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { HttpError, handleRouteError } from "../http.js";
import type { Project, ProjectSummary } from "../models.js";

function computeProjectRollups(
  db: Database.Database,
  projectId: string,
): { task_count: number; total_focus_seconds: number } {
  const hasActionTasks =
    (
      db
        .prepare(
          "SELECT count(*) as cnt FROM sqlite_master WHERE type='table' AND name='action_tasks'",
        )
        .get() as { cnt: number }
    ).cnt > 0;

  if (!hasActionTasks) {
    return { task_count: 0, total_focus_seconds: 0 };
  }

  const taskRow = db
    .prepare("SELECT count(*) as cnt FROM action_tasks WHERE project_id = ?")
    .get(projectId) as { cnt: number };

  const hasLinkedSessions =
    (
      db
        .prepare(
          "SELECT count(*) as cnt FROM pragma_table_info('focus_sessions') WHERE name='action_task_id'",
        )
        .get() as { cnt: number }
    ).cnt > 0;

  let total_focus_seconds = 0;
  if (hasLinkedSessions) {
    const secRow = db
      .prepare(
        `SELECT COALESCE(SUM(fs.seconds), 0) as total
         FROM focus_sessions fs
         JOIN action_tasks at ON fs.action_task_id = at.id
         WHERE at.project_id = ?`,
      )
      .get(projectId) as { total: number };
    total_focus_seconds = secRow.total;
  }

  return {
    task_count: taskRow.cnt,
    total_focus_seconds,
  };
}

export function registerProjectRoutes(
  app: FastifyInstance,
  db: Database.Database,
  requireOwner: (req: any, reply: any) => Promise<void>,
): void {
  app.get<{ Querystring: { status?: string } }>(
    "/api/v1/projects",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const statusFilter = req.query.status;
        const projects = statusFilter
          ? (db
              .prepare(
                "SELECT id, name, description, color, status, start_date, target_date, created_at, updated_at FROM projects WHERE status = ? ORDER BY created_at DESC",
              )
              .all(statusFilter) as Project[])
          : (db
              .prepare(
                "SELECT id, name, description, color, status, start_date, target_date, created_at, updated_at FROM projects ORDER BY created_at DESC",
              )
              .all() as Project[]);

        const summaries: ProjectSummary[] = projects.map((p) => ({
          ...p,
          ...computeProjectRollups(db, p.id),
        }));

        return summaries;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.get<{ Params: { id: string } }>(
    "/api/v1/projects/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const project = db
          .prepare(
            "SELECT id, name, description, color, status, start_date, target_date, created_at, updated_at FROM projects WHERE id = ?",
          )
          .get(req.params.id) as Project | undefined;

        if (!project) {
          throw new HttpError(404, "Project not found");
        }

        return {
          ...project,
          ...computeProjectRollups(db, project.id),
        } satisfies ProjectSummary;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.post<{
    Body: {
      id?: string;
      name: string;
      description?: string;
      color?: string;
      status?: string;
      start_date?: string | null;
      target_date?: string | null;
    };
  }>(
    "/api/v1/projects",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const payload = req.body;
        const id =
          payload.id && payload.id.trim() !== ""
            ? payload.id
            : crypto.randomUUID();
        const description = payload.description ?? "";
        const color = payload.color ?? "#3b82f6";
        const status = payload.status ?? "active";

        const project = db.transaction(() => {
          db.prepare(
            `INSERT INTO projects (id, name, description, color, status, start_date, target_date, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
          ).run(
            id,
            payload.name,
            description,
            color,
            status,
            payload.start_date ?? null,
            payload.target_date ?? null,
          );

          const created = db
            .prepare(
              "SELECT id, name, description, color, status, start_date, target_date, created_at, updated_at FROM projects WHERE id = ?",
            )
            .get(id) as Project;

          db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('project', ?, 'upsert', ?, 1, datetime('now'))",
          ).run(id, JSON.stringify(created));

          return created;
        })();

        return project;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.patch<{
    Params: { id: string };
    Body: {
      name?: string;
      description?: string;
      color?: string;
      status?: string;
      start_date?: string | null;
      target_date?: string | null;
    };
  }>(
    "/api/v1/projects/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        const payload = req.body ?? {};

        const updated = db.transaction(() => {
          const existing = db
            .prepare(
              "SELECT id, name, description, color, status, start_date, target_date, created_at, updated_at FROM projects WHERE id = ?",
            )
            .get(id) as Project | undefined;

          if (!existing) {
            throw new HttpError(404, "Project not found");
          }

          const name = payload.name ?? existing.name;
          const description = payload.description ?? existing.description;
          const color = payload.color ?? existing.color;
          const status = payload.status ?? existing.status;
          const start_date =
            payload.start_date !== undefined
              ? payload.start_date
              : existing.start_date;
          const target_date =
            payload.target_date !== undefined
              ? payload.target_date
              : existing.target_date;

          db.prepare(
            `UPDATE projects
             SET name = ?, description = ?, color = ?, status = ?, start_date = ?, target_date = ?, updated_at = datetime('now')
             WHERE id = ?`,
          ).run(name, description, color, status, start_date, target_date, id);

          const saved = db
            .prepare(
              "SELECT id, name, description, color, status, start_date, target_date, created_at, updated_at FROM projects WHERE id = ?",
            )
            .get(id) as Project;

          db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('project', ?, 'upsert', ?, 1, datetime('now'))",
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
    "/api/v1/projects/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        db.transaction(() => {
          const info = db
            .prepare(
              "UPDATE projects SET status = 'archived', updated_at = datetime('now') WHERE id = ?",
            )
            .run(id);

          if (info.changes === 0) {
            throw new HttpError(404, "Project not found");
          }

          db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('project', ?, 'delete', ?, 1, datetime('now'))",
          ).run(id, JSON.stringify({ id, status: "archived" }));
        })();

        return { status: "archived", id };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );
}
