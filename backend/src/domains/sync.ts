import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { HttpError, handleRouteError } from "../http.js";
import type {
  FocusSession,
  FocusTask,
  TaskCompletion,
  WorkoutEntry,
} from "../models.js";

interface SyncChangeRow {
  change_id: number;
  entity_type: string;
  entity_id: string;
  op_type: string;
  payload: string | null;
  version: number;
  created_at: string;
}

interface ClientOperation {
  op_id: string;
  entity_type: string;
  entity_id: string;
  op_type: string;
  payload?: any;
  client_version?: number;
}

export function registerSyncRoutes(
  app: FastifyInstance,
  db: Database.Database,
  requireOwner: (req: any, reply: any) => Promise<void>,
): void {
  app.get("/api/ledger", { preHandler: requireOwner }, async (_req, reply) => {
    try {
      const tasks = db
        .prepare(
          "SELECT id, name, target_minutes, color, created_at FROM focus_tasks ORDER BY created_at ASC",
        )
        .all() as FocusTask[];

      const sessions = db
        .prepare(
          "SELECT id, task_id, seconds, note, work_date, ended_at, action_task_id, started_at, created_at FROM focus_sessions ORDER BY ended_at DESC",
        )
        .all() as FocusSession[];

      const workouts = db
        .prepare(
          "SELECT id, work_date, kind, exercise, sets, reps, weight, duration_minutes, distance, intensity, note, created_at FROM workout_entries ORDER BY created_at DESC",
        )
        .all() as WorkoutEntry[];

      const completions = db
        .prepare(
          "SELECT id, task_id, completion_date, created_at FROM task_completions ORDER BY created_at DESC",
        )
        .all() as TaskCompletion[];

      return { tasks, sessions, workouts, completions };
    } catch (err) {
      return handleRouteError(reply, err);
    }
  });

  app.post<{
    Body: {
      tasks?: FocusTask[];
      sessions?: FocusSession[];
      workouts?: WorkoutEntry[];
      completions?: TaskCompletion[];
    };
  }>("/api/sync", { preHandler: requireOwner }, async (req, reply) => {
    try {
      const payload = req.body ?? {};
      const runSync = db.transaction(() => {
        const upsertTask = db.prepare(`
          INSERT INTO focus_tasks (id, name, target_minutes, color, created_at)
          VALUES (?, ?, ?, ?, COALESCE(?, datetime('now')))
          ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            target_minutes = excluded.target_minutes,
            color = excluded.color
        `);
        const upsertSession = db.prepare(`
          INSERT INTO focus_sessions (id, task_id, seconds, note, work_date, ended_at, started_at, action_task_id, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))
          ON CONFLICT(id) DO UPDATE SET
            task_id = excluded.task_id,
            seconds = excluded.seconds,
            note = excluded.note,
            work_date = excluded.work_date,
            ended_at = excluded.ended_at,
            started_at = excluded.started_at,
            action_task_id = excluded.action_task_id
        `);
        const upsertWorkout = db.prepare(`
          INSERT INTO workout_entries (
            id, work_date, kind, exercise, sets, reps, weight,
            duration_minutes, distance, intensity, note, created_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))
          ON CONFLICT(id) DO UPDATE SET
            work_date = excluded.work_date,
            kind = excluded.kind,
            exercise = excluded.exercise,
            sets = excluded.sets,
            reps = excluded.reps,
            weight = excluded.weight,
            duration_minutes = excluded.duration_minutes,
            distance = excluded.distance,
            intensity = excluded.intensity,
            note = excluded.note
        `);
        const upsertCompletion = db.prepare(`
          INSERT INTO task_completions (id, task_id, completion_date, created_at)
          VALUES (?, ?, ?, COALESCE(?, datetime('now')))
          ON CONFLICT(task_id, completion_date) DO UPDATE SET
            id = excluded.id
        `);
        const insertSyncChange = db.prepare(
          "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES (?, ?, 'upsert', ?, 1, datetime('now'))",
        );

        for (const task of payload.tasks ?? []) {
          upsertTask.run(
            task.id,
            task.name,
            task.target_minutes,
            task.color,
            task.created_at ?? null,
          );
          insertSyncChange.run("task", task.id, JSON.stringify(task));
        }

        for (const session of payload.sessions ?? []) {
          upsertSession.run(
            session.id,
            session.task_id,
            session.seconds,
            session.note,
            session.work_date,
            session.ended_at,
            session.started_at ?? null,
            session.action_task_id ?? null,
            session.created_at ?? null,
          );
          insertSyncChange.run("session", session.id, JSON.stringify(session));
        }

        for (const workout of payload.workouts ?? []) {
          upsertWorkout.run(
            workout.id,
            workout.work_date,
            workout.kind,
            workout.exercise,
            workout.sets ?? null,
            workout.reps ?? null,
            workout.weight ?? null,
            workout.duration_minutes ?? null,
            workout.distance ?? null,
            workout.intensity,
            workout.note,
            workout.created_at ?? null,
          );
          insertSyncChange.run("workout", workout.id, JSON.stringify(workout));
        }

        for (const completion of payload.completions ?? []) {
          upsertCompletion.run(
            completion.id,
            completion.task_id,
            completion.completion_date,
            completion.created_at ?? null,
          );
          insertSyncChange.run(
            "completion",
            completion.id,
            JSON.stringify(completion),
          );
        }
      });

      runSync();
      return { status: "synced" };
    } catch (err) {
      return handleRouteError(reply, err);
    }
  });

  app.delete<{ Querystring: { task_id: string; date: string } }>(
    "/api/completions",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { task_id, date } = req.query;
        db.prepare(
          "DELETE FROM task_completions WHERE task_id = ? AND completion_date = ?",
        ).run(task_id, date);
        try {
          db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('completion', ?, 'delete', NULL, 1, datetime('now'))",
          ).run(task_id);
        } catch {
          // ignore
        }
        return { status: "deleted", task_id, date };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.post<{ Body: { supabase_url?: string; supabase_anon_key?: string } }>(
    "/api/migrate-from-supabase",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const supabaseUrl = (
          req.body?.supabase_url ||
          process.env.VITE_SUPABASE_URL ||
          process.env.SUPABASE_URL ||
          "https://ngpoiiwvungwupxyhmas.supabase.co"
        ).replace(/\/+$/, "");

        const supabaseKey =
          req.body?.supabase_anon_key ||
          process.env.VITE_SUPABASE_ANON_KEY ||
          process.env.SUPABASE_ANON_KEY ||
          "";

        if (!supabaseKey) {
          throw new HttpError(
            400,
            "No Supabase anon key provided or found in environment.",
          );
        }

        const fetchTable = async (table: string): Promise<any[]> => {
          const url = `${supabaseUrl}/rest/v1/${table}?select=*&order=created_at.asc`;
          let res: Response;
          try {
            res = await fetch(url, {
              headers: {
                apikey: supabaseKey,
                Authorization: `Bearer ${supabaseKey}`,
              },
            });
          } catch (err) {
            throw new HttpError(
              502,
              `HTTP request to ${table} failed: ${err instanceof Error ? err.message : String(err)}`,
            );
          }

          if (!res.ok) {
            const text = await res.text().catch(() => "");
            throw new HttpError(
              502,
              `Supabase API error for ${table}: ${text}`,
            );
          }
          return (await res.json()) as any[];
        };

        const [tasks, sessions, workouts, completions] = await Promise.all([
          fetchTable("focus_tasks"),
          fetchTable("focus_sessions"),
          fetchTable("workout_entries"),
          fetchTable("task_completions"),
        ]);

        const counts = db.transaction(() => {
          let tasksCount = 0;
          const insertTask = db.prepare(`
            INSERT INTO focus_tasks (id, name, target_minutes, color, created_at)
            VALUES (?, ?, ?, ?, COALESCE(?, datetime('now')))
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              target_minutes = excluded.target_minutes,
              color = excluded.color
          `);
          for (const t of tasks) {
            if (typeof t?.id === "string" && typeof t?.name === "string") {
              insertTask.run(
                t.id,
                t.name,
                typeof t.target_minutes === "number" ? t.target_minutes : 30,
                typeof t.color === "string" ? t.color : "#287c6f",
                typeof t.created_at === "string" ? t.created_at : null,
              );
              tasksCount++;
            }
          }

          let sessionsCount = 0;
          const insertSession = db.prepare(`
            INSERT INTO focus_sessions (id, task_id, seconds, note, work_date, ended_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))
            ON CONFLICT(id) DO UPDATE SET
              task_id = excluded.task_id,
              seconds = excluded.seconds,
              note = excluded.note,
              work_date = excluded.work_date,
              ended_at = excluded.ended_at
          `);
          for (const s of sessions) {
            if (typeof s?.id === "string" && typeof s?.task_id === "string") {
              const seconds = typeof s.seconds === "number" ? s.seconds : 0;
              const workDate =
                typeof s.work_date === "string" ? s.work_date : "";
              if (seconds > 0 && workDate) {
                insertSession.run(
                  s.id,
                  s.task_id,
                  seconds,
                  typeof s.note === "string" ? s.note : "",
                  workDate,
                  typeof s.ended_at === "string" ? s.ended_at : "",
                  typeof s.created_at === "string" ? s.created_at : null,
                );
                sessionsCount++;
              }
            }
          }

          let workoutsCount = 0;
          const insertWorkout = db.prepare(`
            INSERT INTO workout_entries (
              id, work_date, kind, exercise, sets, reps, weight,
              duration_minutes, distance, intensity, note, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))
            ON CONFLICT(id) DO UPDATE SET
              work_date = excluded.work_date,
              kind = excluded.kind,
              exercise = excluded.exercise,
              sets = excluded.sets,
              reps = excluded.reps,
              weight = excluded.weight,
              duration_minutes = excluded.duration_minutes,
              distance = excluded.distance,
              intensity = excluded.intensity,
              note = excluded.note
          `);
          for (const w of workouts) {
            if (
              typeof w?.id === "string" &&
              typeof w?.work_date === "string" &&
              typeof w?.kind === "string" &&
              typeof w?.exercise === "string"
            ) {
              insertWorkout.run(
                w.id,
                w.work_date,
                w.kind,
                w.exercise,
                typeof w.sets === "number" ? w.sets : null,
                typeof w.reps === "number" ? w.reps : null,
                typeof w.weight === "number" ? w.weight : null,
                typeof w.duration_minutes === "number"
                  ? w.duration_minutes
                  : null,
                typeof w.distance === "number" ? w.distance : null,
                typeof w.intensity === "string" ? w.intensity : "moderate",
                typeof w.note === "string" ? w.note : "",
                typeof w.created_at === "string" ? w.created_at : null,
              );
              workoutsCount++;
            }
          }

          let completionsCount = 0;
          const insertCompletion = db.prepare(`
            INSERT INTO task_completions (id, task_id, completion_date, created_at)
            VALUES (?, ?, ?, COALESCE(?, datetime('now')))
            ON CONFLICT(task_id, completion_date) DO UPDATE SET
              id = excluded.id
          `);
          for (const c of completions) {
            if (
              typeof c?.id === "string" &&
              typeof c?.task_id === "string" &&
              typeof c?.completion_date === "string"
            ) {
              insertCompletion.run(
                c.id,
                c.task_id,
                c.completion_date,
                typeof c.created_at === "string" ? c.created_at : null,
              );
              completionsCount++;
            }
          }

          return {
            tasks: tasksCount,
            sessions: sessionsCount,
            workouts: workoutsCount,
            completions: completionsCount,
          };
        })();

        return { status: "success", migrated: counts };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.get<{ Querystring: { cursor?: string | number; limit?: string | number } }>(
    "/api/v1/sync/changes",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const rawCursor = Number(req.query.cursor ?? 0);
        const cursor = Number.isFinite(rawCursor) ? rawCursor : 0;
        const rawLimit = Number(req.query.limit ?? 100);
        const limit = Number.isFinite(rawLimit) ? Math.min(rawLimit, 500) : 100;

        const rows = db
          .prepare(
            `SELECT change_id, entity_type, entity_id, op_type, payload, version, created_at
             FROM sync_changes
             WHERE change_id > ?
             ORDER BY change_id ASC
             LIMIT ?`,
          )
          .all(cursor, limit + 1) as SyncChangeRow[];

        const has_more = rows.length > limit;
        const changes = rows.slice(0, limit);
        const latest_cursor =
          changes.length > 0 ? changes[changes.length - 1].change_id : cursor;

        return { changes, latest_cursor, has_more };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.post<{ Body: { client_id?: string; operations: ClientOperation[] } }>(
    "/api/v1/sync/operations",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const payload = req.body;
        const clientId = payload.client_id ?? "";

        const result = db.transaction(() => {
          let applied_count = 0;
          let deduplicated_count = 0;

          const checkOp = db.prepare(
            "SELECT op_id FROM sync_client_operations WHERE op_id = ?",
          );
          const recordChange = db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES (?, ?, ?, ?, ?, datetime('now'))",
          );
          const recordOp = db.prepare(
            "INSERT INTO sync_client_operations (op_id, client_id, applied_at) VALUES (?, ?, datetime('now'))",
          );

          for (const op of payload.operations ?? []) {
            if (checkOp.get(op.op_id)) {
              deduplicated_count++;
              continue;
            }

            const version = op.client_version ?? 1;
            const payloadStr =
              op.payload !== undefined && op.payload !== null
                ? JSON.stringify(op.payload)
                : null;

            const key = `${op.entity_type}:${op.op_type}`;
            switch (key) {
              case "task:upsert": {
                const t = op.payload as FocusTask | undefined;
                if (t && t.id && t.name) {
                  db.prepare(
                    `INSERT INTO focus_tasks (id, name, target_minutes, color, created_at)
                     VALUES (?, ?, ?, ?, COALESCE(?, datetime('now')))
                     ON CONFLICT(id) DO UPDATE SET
                       name = excluded.name,
                       target_minutes = excluded.target_minutes,
                       color = excluded.color`,
                  ).run(
                    t.id,
                    t.name,
                    t.target_minutes,
                    t.color,
                    t.created_at ?? null,
                  );
                }
                break;
              }
              case "task:delete":
                db.prepare("DELETE FROM focus_tasks WHERE id = ?").run(
                  op.entity_id,
                );
                break;
              case "session:upsert": {
                const s = op.payload as FocusSession | undefined;
                if (s && s.id && s.task_id) {
                  db.prepare(
                    `INSERT INTO focus_sessions (id, task_id, seconds, note, work_date, ended_at, started_at, created_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))
                     ON CONFLICT(id) DO UPDATE SET
                       task_id = excluded.task_id,
                       seconds = excluded.seconds,
                       note = excluded.note,
                       work_date = excluded.work_date,
                       ended_at = excluded.ended_at,
                       started_at = excluded.started_at`,
                  ).run(
                    s.id,
                    s.task_id,
                    s.seconds,
                    s.note ?? "",
                    s.work_date,
                    s.ended_at,
                    s.started_at ?? null,
                    s.created_at ?? null,
                  );
                }
                break;
              }
              case "session:delete":
                db.prepare("DELETE FROM focus_sessions WHERE id = ?").run(
                  op.entity_id,
                );
                break;
              case "workout:upsert": {
                const w = op.payload as WorkoutEntry | undefined;
                if (w && w.id && w.work_date) {
                  db.prepare(
                    `INSERT INTO workout_entries (
                       id, work_date, kind, exercise, sets, reps, weight,
                       duration_minutes, distance, intensity, note, created_at
                     )
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))
                     ON CONFLICT(id) DO UPDATE SET
                       work_date = excluded.work_date,
                       kind = excluded.kind,
                       exercise = excluded.exercise,
                       sets = excluded.sets,
                       reps = excluded.reps,
                       weight = excluded.weight,
                       duration_minutes = excluded.duration_minutes,
                       distance = excluded.distance,
                       intensity = excluded.intensity,
                       note = excluded.note`,
                  ).run(
                    w.id,
                    w.work_date,
                    w.kind,
                    w.exercise,
                    w.sets ?? null,
                    w.reps ?? null,
                    w.weight ?? null,
                    w.duration_minutes ?? null,
                    w.distance ?? null,
                    w.intensity,
                    w.note ?? "",
                    w.created_at ?? null,
                  );
                }
                break;
              }
              case "workout:delete":
                db.prepare("DELETE FROM workout_entries WHERE id = ?").run(
                  op.entity_id,
                );
                break;
              case "completion:upsert": {
                const c = op.payload as TaskCompletion | undefined;
                if (c && c.id && c.task_id) {
                  db.prepare(
                    `INSERT INTO task_completions (id, task_id, completion_date, created_at)
                     VALUES (?, ?, ?, COALESCE(?, datetime('now')))
                     ON CONFLICT(task_id, completion_date) DO UPDATE SET
                       id = excluded.id`,
                  ).run(
                    c.id,
                    c.task_id,
                    c.completion_date,
                    c.created_at ?? null,
                  );
                }
                break;
              }
              case "completion:delete":
                db.prepare(
                  "DELETE FROM task_completions WHERE id = ? OR task_id = ?",
                ).run(op.entity_id, op.entity_id);
                break;
              default:
                break;
            }

            recordChange.run(
              op.entity_type,
              op.entity_id,
              op.op_type,
              payloadStr,
              version,
            );
            recordOp.run(op.op_id, clientId);
            applied_count++;
          }

          const cursorRow = db
            .prepare(
              "SELECT COALESCE(MAX(change_id), 0) as latest_cursor FROM sync_changes",
            )
            .get() as { latest_cursor: number };

          return {
            applied_count,
            deduplicated_count,
            latest_cursor: cursorRow.latest_cursor,
          };
        })();

        return result;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );
}
