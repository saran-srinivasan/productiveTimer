import crypto from "node:crypto";
import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { HttpError, handleRouteError, isValidIsoDate } from "../http.js";
import type { HabitDefinition, HabitWithHistory } from "../models.js";

interface RawHabitRow {
  id: string;
  name: string;
  schedule_rule: string;
  target_frequency: number;
  color: string;
  active: number;
  created_at: string | null;
}

function mapHabit(row: RawHabitRow): HabitDefinition {
  return {
    ...row,
    active: Boolean(row.active),
  };
}

function parseIsoDateMs(dateStr: string): number | null {
  if (!isValidIsoDate(dateStr)) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function calculateStreak(datesDesc: string[]): number {
  if (datesDesc.length === 0) return 0;

  const uniqueDates: string[] = [];
  for (const d of datesDesc) {
    if (uniqueDates.length === 0 || uniqueDates[uniqueDates.length - 1] !== d) {
      uniqueDates.push(d);
    }
  }

  let streak = 0;
  for (let i = 0; i < uniqueDates.length; i++) {
    if (i === 0) {
      streak += 1;
      continue;
    }
    const curr = parseIsoDateMs(uniqueDates[i]);
    const prev = parseIsoDateMs(uniqueDates[i - 1]);
    if (curr !== null && prev !== null && prev - curr === 86_400_000) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

export function registerHabitRoutes(
  app: FastifyInstance,
  db: Database.Database,
  requireOwner: (req: any, reply: any) => Promise<void>,
): void {
  app.get("/api/v1/habits", { preHandler: requireOwner }, async (_req, reply) => {
    try {
      const definitions = (
        db
          .prepare(
            `SELECT id, name, schedule_rule, target_frequency, color, active, created_at
             FROM habit_definitions
             ORDER BY created_at ASC, id ASC`,
          )
          .all() as RawHabitRow[]
      ).map(mapHabit);

      const datesStmt = db.prepare(
        `SELECT completion_date
         FROM habit_entries
         WHERE habit_id = ?
         ORDER BY completion_date DESC`,
      );

      const result: HabitWithHistory[] = definitions.map((h) => {
        const rows = datesStmt.all(h.id) as { completion_date: string }[];
        const dates = rows.map((r) => r.completion_date);
        return {
          ...h,
          current_streak: calculateStreak(dates),
          recent_dates: dates,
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
      name: string;
      schedule_rule?: string;
      target_frequency?: number;
      color?: string;
    };
  }>("/api/v1/habits", { preHandler: requireOwner }, async (req, reply) => {
    try {
      const payload = req.body;
      const id =
        payload.id && payload.id.trim() !== ""
          ? payload.id
          : crypto.randomUUID();
      const schedule_rule = payload.schedule_rule ?? "daily";
      const target_frequency = payload.target_frequency ?? 1;
      const color = payload.color ?? "#10b981";

      const habit = db.transaction(() => {
        db.prepare(
          `INSERT INTO habit_definitions (id, name, schedule_rule, target_frequency, color, active, created_at)
           VALUES (?, ?, ?, ?, ?, 1, datetime('now'))`,
        ).run(id, payload.name, schedule_rule, target_frequency, color);

        const row = db
          .prepare(
            `SELECT id, name, schedule_rule, target_frequency, color, active, created_at
             FROM habit_definitions WHERE id = ?`,
          )
          .get(id) as RawHabitRow;
        const created = mapHabit(row);

        db.prepare(
          `INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at)
           VALUES ('habit_definition', ?, 'upsert', ?, 1, datetime('now'))`,
        ).run(
          id,
          JSON.stringify({
            id: created.id,
            name: created.name,
            schedule_rule: created.schedule_rule,
            target_frequency: created.target_frequency,
            color: created.color,
            active: created.active,
          }),
        );

        return created;
      })();

      return habit;
    } catch (err) {
      return handleRouteError(reply, err);
    }
  });

  app.patch<{
    Params: { id: string };
    Body: {
      name?: string;
      schedule_rule?: string;
      target_frequency?: number;
      color?: string;
      active?: boolean;
    };
  }>(
    "/api/v1/habits/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        const payload = req.body ?? {};

        const updated = db.transaction(() => {
          const existingRaw = db
            .prepare(
              `SELECT id, name, schedule_rule, target_frequency, color, active, created_at
               FROM habit_definitions WHERE id = ?`,
            )
            .get(id) as RawHabitRow | undefined;

          if (!existingRaw) {
            throw new HttpError(404, "Habit not found");
          }

          const existing = mapHabit(existingRaw);
          const name = payload.name ?? existing.name;
          const schedule_rule = payload.schedule_rule ?? existing.schedule_rule;
          const target_frequency =
            payload.target_frequency ?? existing.target_frequency;
          const color = payload.color ?? existing.color;
          const active =
            payload.active !== undefined ? payload.active : existing.active;

          db.prepare(
            `UPDATE habit_definitions
             SET name = ?, schedule_rule = ?, target_frequency = ?, color = ?, active = ?
             WHERE id = ?`,
          ).run(name, schedule_rule, target_frequency, color, active ? 1 : 0, id);

          const savedRaw = db
            .prepare(
              `SELECT id, name, schedule_rule, target_frequency, color, active, created_at
               FROM habit_definitions WHERE id = ?`,
            )
            .get(id) as RawHabitRow;
          const saved = mapHabit(savedRaw);

          db.prepare(
            `INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at)
             VALUES ('habit_definition', ?, 'upsert', ?, 1, datetime('now'))`,
          ).run(
            id,
            JSON.stringify({
              id: saved.id,
              name: saved.name,
              schedule_rule: saved.schedule_rule,
              target_frequency: saved.target_frequency,
              color: saved.color,
              active: saved.active,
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
    "/api/v1/habits/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        db.transaction(() => {
          const info = db
            .prepare("DELETE FROM habit_definitions WHERE id = ?")
            .run(id);
          if (info.changes === 0) {
            throw new HttpError(404, "Habit not found");
          }
          db.prepare(
            `INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at)
             VALUES ('habit_definition', ?, 'delete', NULL, 1, datetime('now'))`,
          ).run(id);
        })();

        return reply.code(204).send();
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.post<{
    Params: { id: string };
    Body: { date: string; note?: string };
  }>(
    "/api/v1/habits/:id/toggle",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        const payload = req.body;

        const result = db.transaction(() => {
          const existing = db
            .prepare(
              "SELECT id FROM habit_entries WHERE habit_id = ? AND completion_date = ?",
            )
            .get(id, payload.date) as { id: string } | undefined;

          if (existing) {
            db.prepare("DELETE FROM habit_entries WHERE id = ?").run(
              existing.id,
            );
            db.prepare(
              `INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at)
               VALUES ('habit_entry', ?, 'delete', NULL, 1, datetime('now'))`,
            ).run(existing.id);

            return { completed: false, date: payload.date };
          } else {
            const entry_id = crypto.randomUUID();
            const note = payload.note ?? "";

            db.prepare(
              `INSERT INTO habit_entries (id, habit_id, completion_date, completed_at, note)
               VALUES (?, ?, ?, datetime('now'), ?)`,
            ).run(entry_id, id, payload.date, note);

            db.prepare(
              `INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at)
               VALUES ('habit_entry', ?, 'upsert', ?, 1, datetime('now'))`,
            ).run(
              entry_id,
              JSON.stringify({
                id: entry_id,
                habit_id: id,
                completion_date: payload.date,
                note,
              }),
            );

            return { completed: true, date: payload.date, entry_id };
          }
        })();

        return result;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );
}
