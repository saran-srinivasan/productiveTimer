import crypto from "node:crypto";
import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import {
  HttpError,
  addDaysToIsoDate,
  handleRouteError,
  isValidIsoDate,
} from "../http.js";
import type { DailyReview, WeeklyReviewSummary } from "../models.js";

export function registerReviewRoutes(
  app: FastifyInstance,
  db: Database.Database,
  requireOwner: (req: any, reply: any) => Promise<void>,
): void {
  app.get<{ Params: { date: string } }>(
    "/api/v1/daily-reviews/:date",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const review = db
          .prepare(
            `SELECT id, review_date, accomplishments, blockers, reflection, energy_rating, focus_rating, created_at, updated_at
             FROM daily_reviews
             WHERE review_date = ?`,
          )
          .get(req.params.date) as DailyReview | undefined;

        return review ?? null;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.put<{
    Params: { date: string };
    Body: {
      accomplishments?: string;
      blockers?: string;
      reflection?: string;
      energy_rating?: number | null;
      focus_rating?: number | null;
    };
  }>(
    "/api/v1/daily-reviews/:date",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { date } = req.params;
        const payload = req.body ?? {};

        const review = db.transaction(() => {
          const existing = db
            .prepare(
              `SELECT id, review_date, accomplishments, blockers, reflection, energy_rating, focus_rating, created_at, updated_at
               FROM daily_reviews
               WHERE review_date = ?`,
            )
            .get(date) as DailyReview | undefined;

          const accomplishments = payload.accomplishments ?? "";
          const blockers = payload.blockers ?? "";
          const reflection = payload.reflection ?? "";
          const id = existing ? existing.id : crypto.randomUUID();

          if (existing) {
            db.prepare(
              `UPDATE daily_reviews
               SET accomplishments = ?, blockers = ?, reflection = ?, energy_rating = ?, focus_rating = ?, updated_at = datetime('now')
               WHERE id = ?`,
            ).run(
              accomplishments,
              blockers,
              reflection,
              payload.energy_rating ?? null,
              payload.focus_rating ?? null,
              id,
            );
          } else {
            db.prepare(
              `INSERT INTO daily_reviews (id, review_date, accomplishments, blockers, reflection, energy_rating, focus_rating, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
            ).run(
              id,
              date,
              accomplishments,
              blockers,
              reflection,
              payload.energy_rating ?? null,
              payload.focus_rating ?? null,
            );
          }

          const saved = db
            .prepare(
              `SELECT id, review_date, accomplishments, blockers, reflection, energy_rating, focus_rating, created_at, updated_at
               FROM daily_reviews
               WHERE id = ?`,
            )
            .get(id) as DailyReview;

          db.prepare(
            `INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at)
             VALUES ('daily_review', ?, 'upsert', ?, 1, datetime('now'))`,
          ).run(
            id,
            JSON.stringify({
              id: saved.id,
              review_date: saved.review_date,
              accomplishments: saved.accomplishments,
              blockers: saved.blockers,
              reflection: saved.reflection,
              energy_rating: saved.energy_rating,
              focus_rating: saved.focus_rating,
            }),
          );

          return saved;
        })();

        return review;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.get<{ Params: { start_date: string } }>(
    "/api/v1/weekly-reviews/:start_date",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const start_date = req.params.start_date;
        if (!isValidIsoDate(start_date)) {
          throw new HttpError(
            400,
            "Invalid start_date format, expected YYYY-MM-DD",
          );
        }
        const end_date = addDaysToIsoDate(start_date, 6);

        const focusRow = db
          .prepare(
            `SELECT COALESCE(SUM(seconds), 0) as total
             FROM focus_sessions
             WHERE work_date >= ? AND work_date <= ?`,
          )
          .get(start_date, end_date) as { total: number };

        const tasksRow = db
          .prepare(
            `SELECT COUNT(*) as cnt
             FROM action_tasks
             WHERE status = 'completed'
               AND (
                 (completed_at >= ? AND completed_at <= ? || 'T23:59:59')
                 OR (updated_at >= ? AND updated_at <= ? || 'T23:59:59')
               )`,
          )
          .get(start_date, end_date, start_date, end_date) as { cnt: number };

        const workoutCountRow = db
          .prepare(
            `SELECT COUNT(DISTINCT id) as cnt FROM (
               SELECT id FROM workout_sessions WHERE work_date >= ? AND work_date <= ?
               UNION
               SELECT id FROM workout_entries WHERE work_date >= ? AND work_date <= ?
             )`,
          )
          .get(start_date, end_date, start_date, end_date) as { cnt: number };

        const workoutVolRow = db
          .prepare(
            `SELECT SUM(ws.weight * ws.reps) as vol
             FROM workout_sets ws
             JOIN workout_exercises we ON ws.workout_exercise_id = we.id
             JOIN workout_sessions s ON we.session_id = s.id
             WHERE s.work_date >= ? AND s.work_date <= ? AND ws.completed = 1 AND ws.is_warmup = 0`,
          )
          .get(start_date, end_date) as { vol: number | null };

        const activeHabitsRow = db
          .prepare(
            "SELECT COUNT(*) as cnt FROM habit_definitions WHERE active = 1",
          )
          .get() as { cnt: number };

        const habitCompletionsRow = db
          .prepare(
            `SELECT COUNT(*) as cnt
             FROM habit_entries
             WHERE completion_date >= ? AND completion_date <= ?`,
          )
          .get(start_date, end_date) as { cnt: number };

        const habit_completion_rate =
          activeHabitsRow.cnt > 0
            ? Math.min(1.0, habitCompletionsRow.cnt / (activeHabitsRow.cnt * 7))
            : 1.0;

        const daily_reviews = db
          .prepare(
            `SELECT id, review_date, accomplishments, blockers, reflection, energy_rating, focus_rating, created_at, updated_at
             FROM daily_reviews
             WHERE review_date >= ? AND review_date <= ?
             ORDER BY review_date ASC`,
          )
          .all(start_date, end_date) as DailyReview[];

        return {
          start_date,
          end_date,
          total_focus_seconds: focusRow.total,
          completed_tasks_count: tasksRow.cnt,
          workout_count: workoutCountRow.cnt,
          total_workout_volume: workoutVolRow.vol ?? 0.0,
          habit_completion_rate,
          daily_reviews,
        } satisfies WeeklyReviewSummary;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );
}
