import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { utcNowSql } from "../db.js";
import { HttpError, handleRouteError } from "../http.js";
import type { ActiveSession, FocusSession } from "../models.js";

interface RawActiveSessionRow {
  id: string;
  task_id: string;
  started_at: string;
  last_resumed_at: string | null;
  accumulated_seconds: number;
  target_seconds: number | null;
  is_paused: number;
  client_version: number;
  updated_at: string;
}

function mapActiveSession(row: RawActiveSessionRow): ActiveSession {
  return {
    ...row,
    is_paused: Boolean(row.is_paused),
  };
}

export function registerFocusRoutes(
  app: FastifyInstance,
  db: Database.Database,
  requireOwner: (req: any, reply: any) => Promise<void>,
): void {
  app.get<{
    Querystring: {
      start_date?: string;
      end_date?: string;
      limit?: string | number;
      offset?: string | number;
    };
  }>(
    "/api/v1/focus-sessions",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const rawLimit = Number(req.query.limit ?? 100);
        const limit = Number.isFinite(rawLimit) ? Math.min(rawLimit, 500) : 100;
        const rawOffset = Number(req.query.offset ?? 0);
        const offset = Number.isFinite(rawOffset) ? rawOffset : 0;
        const start = req.query.start_date || "1970-01-01";
        const end = req.query.end_date || "9999-12-31";

        const sessions = db
          .prepare(
            `SELECT id, task_id, seconds, note, work_date, ended_at, action_task_id, started_at, created_at
             FROM focus_sessions
             WHERE work_date >= ? AND work_date <= ?
             ORDER BY ended_at DESC
             LIMIT ? OFFSET ?`,
          )
          .all(start, end, limit, offset) as FocusSession[];

        return sessions;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.delete<{ Params: { id: string } }>(
    "/api/tasks/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        db.prepare("DELETE FROM focus_tasks WHERE id = ?").run(id);
        try {
          db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('task', ?, 'delete', NULL, 1, datetime('now'))",
          ).run(id);
        } catch {
          // ignore sync log error
        }
        return { status: "deleted", id };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.delete<{ Params: { id: string } }>(
    "/api/sessions/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        db.prepare("DELETE FROM focus_sessions WHERE id = ?").run(id);
        try {
          db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('session', ?, 'delete', NULL, 1, datetime('now'))",
          ).run(id);
        } catch {
          // ignore
        }
        return { status: "deleted", id };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.get(
    "/api/v1/active-session",
    { preHandler: requireOwner },
    async (_req, reply) => {
      try {
        const row = db
          .prepare(
            "SELECT id, task_id, started_at, last_resumed_at, accumulated_seconds, target_seconds, is_paused, client_version, updated_at FROM active_sessions ORDER BY updated_at DESC LIMIT 1",
          )
          .get() as RawActiveSessionRow | undefined;

        return row ? mapActiveSession(row) : null;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.put<{
    Body: {
      id: string;
      task_id: string;
      started_at: string;
      last_resumed_at?: string | null;
      accumulated_seconds: number;
      target_seconds?: number | null;
      is_paused: boolean;
      client_version: number;
    };
  }>(
    "/api/v1/active-session",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const payload = req.body;
        const existing = db
          .prepare(
            "SELECT id, task_id, started_at, last_resumed_at, accumulated_seconds, target_seconds, is_paused, client_version, updated_at FROM active_sessions WHERE id = ?",
          )
          .get(payload.id) as RawActiveSessionRow | undefined;

        if (existing && payload.client_version < existing.client_version) {
          throw new HttpError(
            409,
            "Client version is older than existing active session version.",
          );
        }

        const nowStr = utcNowSql();

        db.prepare(
          `INSERT INTO active_sessions (id, task_id, started_at, last_resumed_at, accumulated_seconds, target_seconds, is_paused, client_version, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             task_id = excluded.task_id,
             started_at = excluded.started_at,
             last_resumed_at = excluded.last_resumed_at,
             accumulated_seconds = excluded.accumulated_seconds,
             target_seconds = excluded.target_seconds,
             is_paused = excluded.is_paused,
             client_version = excluded.client_version,
             updated_at = excluded.updated_at`,
        ).run(
          payload.id,
          payload.task_id,
          payload.started_at,
          payload.last_resumed_at ?? null,
          payload.accumulated_seconds,
          payload.target_seconds ?? null,
          payload.is_paused ? 1 : 0,
          payload.client_version,
          nowStr,
        );

        const saved = db
          .prepare(
            "SELECT id, task_id, started_at, last_resumed_at, accumulated_seconds, target_seconds, is_paused, client_version, updated_at FROM active_sessions WHERE id = ?",
          )
          .get(payload.id) as RawActiveSessionRow;

        return mapActiveSession(saved);
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.delete(
    "/api/v1/active-session",
    { preHandler: requireOwner },
    async (_req, reply) => {
      try {
        db.prepare("DELETE FROM active_sessions").run();
        return { status: "active_session_cleared" };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.post<{
    Body: {
      id: string;
      task_id: string;
      seconds: number;
      note?: string | null;
      work_date: string;
      action_task_id?: string | null;
      started_at?: string | null;
      ended_at?: string | null;
    };
  }>(
    "/api/v1/focus-sessions",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const payload = req.body;
        const result = db.transaction(() => {
          const existing = db
            .prepare("SELECT id FROM focus_sessions WHERE id = ?")
            .get(payload.id) as { id: string } | undefined;

          if (existing) {
            db.prepare(
              "DELETE FROM active_sessions WHERE id = ? OR task_id = ?",
            ).run(payload.id, payload.task_id);
            return { status: "completed", id: payload.id, idempotent: true };
          }

          const noteStr = payload.note ?? "";
          const endedAtStr = payload.ended_at ?? utcNowSql();

          db.prepare(
            "INSERT INTO focus_sessions (id, task_id, seconds, note, work_date, started_at, ended_at, action_task_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          ).run(
            payload.id,
            payload.task_id,
            payload.seconds,
            noteStr,
            payload.work_date,
            payload.started_at ?? null,
            endedAtStr,
            payload.action_task_id ?? null,
          );

          const sessionObj = {
            id: payload.id,
            task_id: payload.task_id,
            seconds: payload.seconds,
            note: noteStr,
            work_date: payload.work_date,
            action_task_id: payload.action_task_id ?? null,
            started_at: payload.started_at ?? null,
            ended_at: endedAtStr,
          };

          db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('session', ?, 'upsert', ?, 1, datetime('now'))",
          ).run(payload.id, JSON.stringify(sessionObj));

          db.prepare(
            "DELETE FROM active_sessions WHERE id = ? OR task_id = ?",
          ).run(payload.id, payload.task_id);

          return { status: "completed", id: payload.id, idempotent: false };
        })();

        return result;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );
}
