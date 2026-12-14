import crypto from "node:crypto";
import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { HttpError, handleRouteError } from "../http.js";
import type { PlannedBlockWithTask } from "../models.js";

const SELECT_PLANNED_BLOCK_JOINED = `
  SELECT pb.id, pb.action_task_id, pb.plan_date, pb.start_at, pb.end_at, pb.status, pb.notes, pb.created_at,
         at.title AS task_title, at.priority AS task_priority,
         p.name AS project_name, p.color AS project_color
  FROM planned_blocks pb
  LEFT JOIN action_tasks at ON pb.action_task_id = at.id
  LEFT JOIN projects p ON at.project_id = p.id
`;

export function registerPlannerRoutes(
  app: FastifyInstance,
  db: Database.Database,
  requireOwner: (req: any, reply: any) => Promise<void>,
): void {
  app.get<{
    Querystring: { date?: string; start_date?: string; end_date?: string };
  }>(
    "/api/v1/planned-blocks",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { date, start_date, end_date } = req.query;
        let rows: PlannedBlockWithTask[];
        if (date) {
          rows = db
            .prepare(
              `${SELECT_PLANNED_BLOCK_JOINED}
               WHERE pb.plan_date = ?
               ORDER BY pb.start_at ASC, pb.id ASC`,
            )
            .all(date) as PlannedBlockWithTask[];
        } else if (start_date && end_date) {
          rows = db
            .prepare(
              `${SELECT_PLANNED_BLOCK_JOINED}
               WHERE pb.plan_date >= ? AND pb.plan_date <= ?
               ORDER BY pb.plan_date ASC, pb.start_at ASC, pb.id ASC`,
            )
            .all(start_date, end_date) as PlannedBlockWithTask[];
        } else {
          rows = db
            .prepare(
              `${SELECT_PLANNED_BLOCK_JOINED}
               ORDER BY pb.plan_date ASC, pb.start_at ASC, pb.id ASC`,
            )
            .all() as PlannedBlockWithTask[];
        }
        return rows;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.post<{
    Body: {
      id?: string;
      action_task_id?: string | null;
      plan_date: string;
      start_at: string;
      end_at: string;
      status?: string;
      notes?: string;
    };
  }>(
    "/api/v1/planned-blocks",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const payload = req.body;
        const id =
          payload.id && payload.id.trim() !== ""
            ? payload.id
            : crypto.randomUUID();
        const status = payload.status ?? "planned";
        const notes = payload.notes ?? "";

        const block = db.transaction(() => {
          db.prepare(
            `INSERT INTO planned_blocks (id, action_task_id, plan_date, start_at, end_at, status, notes, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
          ).run(
            id,
            payload.action_task_id ?? null,
            payload.plan_date,
            payload.start_at,
            payload.end_at,
            status,
            notes,
          );

          const created = db
            .prepare(`${SELECT_PLANNED_BLOCK_JOINED} WHERE pb.id = ?`)
            .get(id) as PlannedBlockWithTask;

          db.prepare(
            `INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at)
             VALUES ('planned_block', ?, 'upsert', ?, 1, datetime('now'))`,
          ).run(
            id,
            JSON.stringify({
              id: created.id,
              action_task_id: created.action_task_id,
              plan_date: created.plan_date,
              start_at: created.start_at,
              end_at: created.end_at,
              status: created.status,
              notes: created.notes,
            }),
          );

          return created;
        })();

        return block;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.patch<{
    Params: { id: string };
    Body: {
      action_task_id?: string | null;
      plan_date?: string;
      start_at?: string;
      end_at?: string;
      status?: string;
      notes?: string;
    };
  }>(
    "/api/v1/planned-blocks/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        const payload = req.body ?? {};

        const updated = db.transaction(() => {
          const existing = db
            .prepare(
              "SELECT id, action_task_id, plan_date, start_at, end_at, status, notes, created_at FROM planned_blocks WHERE id = ?",
            )
            .get(id) as
            | {
                id: string;
                action_task_id: string | null;
                plan_date: string;
                start_at: string;
                end_at: string;
                status: string;
                notes: string;
                created_at: string | null;
              }
            | undefined;

          if (!existing) {
            throw new HttpError(404, "Planned block not found");
          }

          const action_task_id =
            payload.action_task_id !== undefined
              ? payload.action_task_id
              : existing.action_task_id;
          const plan_date = payload.plan_date ?? existing.plan_date;
          const start_at = payload.start_at ?? existing.start_at;
          const end_at = payload.end_at ?? existing.end_at;
          const status = payload.status ?? existing.status;
          const notes = payload.notes ?? existing.notes;

          db.prepare(
            `UPDATE planned_blocks
             SET action_task_id = ?, plan_date = ?, start_at = ?, end_at = ?, status = ?, notes = ?
             WHERE id = ?`,
          ).run(
            action_task_id,
            plan_date,
            start_at,
            end_at,
            status,
            notes,
            id,
          );

          const saved = db
            .prepare(`${SELECT_PLANNED_BLOCK_JOINED} WHERE pb.id = ?`)
            .get(id) as PlannedBlockWithTask;

          db.prepare(
            `INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at)
             VALUES ('planned_block', ?, 'upsert', ?, 1, datetime('now'))`,
          ).run(
            id,
            JSON.stringify({
              id: saved.id,
              action_task_id: saved.action_task_id,
              plan_date: saved.plan_date,
              start_at: saved.start_at,
              end_at: saved.end_at,
              status: saved.status,
              notes: saved.notes,
            }),
          );

          return saved;
        })();

        return updated;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.delete<{ Params: { id: string } }>(
    "/api/v1/planned-blocks/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        db.transaction(() => {
          const info = db
            .prepare("DELETE FROM planned_blocks WHERE id = ?")
            .run(id);
          if (info.changes === 0) {
            throw new HttpError(404, "Planned block not found");
          }
          db.prepare(
            `INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at)
             VALUES ('planned_block', ?, 'delete', NULL, 1, datetime('now'))`,
          ).run(id);
        })();

        return reply.code(204).send();
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );
}
