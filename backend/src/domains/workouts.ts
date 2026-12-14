import crypto from "node:crypto";
import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { HttpError, handleRouteError } from "../http.js";
import type {
  ExerciseHistoryPoint,
  ExerciseProgressionData,
  PersonalRecordItem,
  RoutineExercise,
  WorkoutExerciseWithSets,
  WorkoutRoutineWithExercises,
  WorkoutSessionDetail,
  WorkoutSetRow,
} from "../models.js";

function simpleUuid(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

function calculate1rm(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  if (reps < 37) {
    return weight * (36 / (37 - reps));
  }
  return weight * (1 + reps / 30);
}

interface RawWorkoutSetRow {
  id: string;
  workout_exercise_id: string;
  set_number: number;
  weight: number | null;
  reps: number | null;
  rpe: number | null;
  is_warmup: number;
  completed: number;
}

function mapWorkoutSet(row: RawWorkoutSetRow): WorkoutSetRow {
  return {
    ...row,
    is_warmup: Boolean(row.is_warmup),
    completed: Boolean(row.completed),
  };
}

interface RawWorkoutSessionRow {
  id: string;
  routine_id: string | null;
  work_date: string;
  started_at: string;
  ended_at: string | null;
  notes: string;
  energy_rating: number | null;
  created_at: string;
}

function buildSessionDetail(
  db: Database.Database,
  session: RawWorkoutSessionRow,
): WorkoutSessionDetail {
  let routine_name: string | null = null;
  if (session.routine_id) {
    const r = db
      .prepare("SELECT name FROM workout_routines WHERE id = ?")
      .get(session.routine_id) as { name: string } | undefined;
    routine_name = r?.name ?? null;
  }

  const exercises = db
    .prepare(
      "SELECT id, session_id, exercise_name, order_index FROM workout_exercises WHERE session_id = ? ORDER BY order_index ASC",
    )
    .all(session.id) as {
    id: string;
    session_id: string;
    exercise_name: string;
    order_index: number;
  }[];

  const setsStmt = db.prepare(
    "SELECT id, workout_exercise_id, set_number, weight, reps, rpe, is_warmup, completed FROM workout_sets WHERE workout_exercise_id = ? ORDER BY set_number ASC",
  );

  let total_volume = 0;
  let total_completed_sets = 0;
  const exerciseDetails: WorkoutExerciseWithSets[] = exercises.map((ex) => {
    const sets = (setsStmt.all(ex.id) as RawWorkoutSetRow[]).map(mapWorkoutSet);
    for (const s of sets) {
      if (s.completed && !s.is_warmup) {
        total_volume += (s.weight ?? 0) * (s.reps ?? 0);
        total_completed_sets += 1;
      }
    }
    return {
      ...ex,
      sets,
    };
  });

  return {
    id: session.id,
    routine_id: session.routine_id,
    routine_name,
    work_date: session.work_date,
    started_at: session.started_at,
    ended_at: session.ended_at,
    notes: session.notes,
    energy_rating: session.energy_rating,
    created_at: session.created_at,
    exercises: exerciseDetails,
    total_volume,
    total_completed_sets,
  };
}

function calculateExerciseRecords(
  db: Database.Database,
  exerciseName: string,
  excludeSessionId?: string,
): PersonalRecordItem {
  let sql = `
    SELECT s.work_date, ws.set_number, ws.weight, ws.reps
    FROM workout_sets ws
    JOIN workout_exercises we ON ws.workout_exercise_id = we.id
    JOIN workout_sessions s ON we.session_id = s.id
    WHERE LOWER(we.exercise_name) = LOWER(?) AND ws.completed = 1 AND ws.is_warmup = 0
  `;
  const params: string[] = [exerciseName];
  if (excludeSessionId) {
    sql += " AND s.id != ? ";
    params.push(excludeSessionId);
  }
  sql += " ORDER BY s.work_date ASC, ws.set_number ASC ";

  const rows = db.prepare(sql).all(...params) as {
    work_date: string;
    set_number: number;
    weight: number | null;
    reps: number | null;
  }[];

  let heaviest_weight: number | null = null;
  let max_reps: number | null = null;
  let estimated_1rm: number | null = null;
  let max_volume_set: number | null = null;

  for (const row of rows) {
    if (row.weight !== null && row.reps !== null) {
      if (row.weight > (heaviest_weight ?? 0)) {
        heaviest_weight = row.weight;
      }
      if (row.reps > (max_reps ?? 0)) {
        max_reps = row.reps;
      }
      const oneRm = calculate1rm(row.weight, row.reps);
      if (oneRm > (estimated_1rm ?? 0)) {
        estimated_1rm = oneRm;
      }
      const vol = row.weight * row.reps;
      if (vol > (max_volume_set ?? 0)) {
        max_volume_set = vol;
      }
    }
  }

  return {
    exercise_name: exerciseName,
    heaviest_weight,
    max_reps,
    estimated_1rm,
    max_volume_set,
  };
}

export function registerWorkoutRoutes(
  app: FastifyInstance,
  db: Database.Database,
  requireOwner: (req: any, reply: any) => Promise<void>,
): void {
  // Routines CRUD
  app.get(
    "/api/v1/workouts/routines",
    { preHandler: requireOwner },
    async (_req, reply) => {
      try {
        const routines = db
          .prepare(
            "SELECT id, name, description, created_at FROM workout_routines ORDER BY name ASC",
          )
          .all() as {
          id: string;
          name: string;
          description: string;
          created_at: string;
        }[];

        const exStmt = db.prepare(
          "SELECT id, routine_id, exercise_name, target_sets, target_reps, target_rpe, rest_seconds, order_index FROM routine_exercises WHERE routine_id = ? ORDER BY order_index ASC",
        );

        const result: WorkoutRoutineWithExercises[] = routines.map((r) => ({
          ...r,
          exercises: exStmt.all(r.id) as RoutineExercise[],
        }));

        return result;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.get<{ Params: { id: string } }>(
    "/api/v1/workouts/routines/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const routine = db
          .prepare(
            "SELECT id, name, description, created_at FROM workout_routines WHERE id = ?",
          )
          .get(req.params.id) as
          | { id: string; name: string; description: string; created_at: string }
          | undefined;

        if (!routine) {
          throw new HttpError(404, "Routine not found");
        }

        const exercises = db
          .prepare(
            "SELECT id, routine_id, exercise_name, target_sets, target_reps, target_rpe, rest_seconds, order_index FROM routine_exercises WHERE routine_id = ? ORDER BY order_index ASC",
          )
          .all(routine.id) as RoutineExercise[];

        return { ...routine, exercises } satisfies WorkoutRoutineWithExercises;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.post<{
    Body: {
      name: string;
      description?: string;
      exercises: {
        exercise_name: string;
        target_sets: number;
        target_reps: number;
        target_rpe?: number | null;
        rest_seconds?: number | null;
        order_index?: number | null;
      }[];
    };
  }>(
    "/api/v1/workouts/routines",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const payload = req.body;
        const routine_id = `routine_${simpleUuid()}`;
        const now = new Date().toISOString();
        const description = payload.description ?? "";

        const exercises = db.transaction(() => {
          db.prepare(
            "INSERT INTO workout_routines (id, name, description, created_at) VALUES (?, ?, ?, ?)",
          ).run(routine_id, payload.name, description, now);

          const insertEx = db.prepare(
            `INSERT INTO routine_exercises
             (id, routine_id, exercise_name, target_sets, target_reps, target_rpe, rest_seconds, order_index)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          );

          const createdExercises: RoutineExercise[] = [];
          for (let idx = 0; idx < (payload.exercises ?? []).length; idx++) {
            const ex = payload.exercises[idx];
            const ex_id = `re_${simpleUuid()}`;
            const order_index = ex.order_index ?? idx + 1;
            const rest_seconds = ex.rest_seconds ?? 90;

            insertEx.run(
              ex_id,
              routine_id,
              ex.exercise_name,
              ex.target_sets,
              ex.target_reps,
              ex.target_rpe ?? null,
              rest_seconds,
              order_index,
            );

            createdExercises.push({
              id: ex_id,
              routine_id,
              exercise_name: ex.exercise_name,
              target_sets: ex.target_sets,
              target_reps: ex.target_reps,
              target_rpe: ex.target_rpe ?? null,
              rest_seconds,
              order_index,
            });
          }

          return createdExercises;
        })();

        return {
          id: routine_id,
          name: payload.name,
          description,
          created_at: now,
          exercises,
        } satisfies WorkoutRoutineWithExercises;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.put<{
    Params: { id: string };
    Body: {
      name?: string;
      description?: string;
      exercises?: {
        exercise_name: string;
        target_sets: number;
        target_reps: number;
        target_rpe?: number | null;
        rest_seconds?: number | null;
        order_index?: number | null;
      }[];
    };
  }>(
    "/api/v1/workouts/routines/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        const payload = req.body ?? {};

        const updated = db.transaction(() => {
          const existing = db
            .prepare(
              "SELECT id, name, description, created_at FROM workout_routines WHERE id = ?",
            )
            .get(id) as
            | { id: string; name: string; description: string; created_at: string }
            | undefined;

          if (!existing) {
            throw new HttpError(404, "Routine not found");
          }

          const name = payload.name ?? existing.name;
          const description = payload.description ?? existing.description;

          db.prepare(
            "UPDATE workout_routines SET name = ?, description = ? WHERE id = ?",
          ).run(name, description, id);

          if (payload.exercises !== undefined) {
            db.prepare(
              "DELETE FROM routine_exercises WHERE routine_id = ?",
            ).run(id);

            const insertEx = db.prepare(
              `INSERT INTO routine_exercises
               (id, routine_id, exercise_name, target_sets, target_reps, target_rpe, rest_seconds, order_index)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            );

            for (let idx = 0; idx < payload.exercises.length; idx++) {
              const ex = payload.exercises[idx];
              const ex_id = `re_${simpleUuid()}`;
              const order_index = ex.order_index ?? idx + 1;
              const rest_seconds = ex.rest_seconds ?? 90;

              insertEx.run(
                ex_id,
                id,
                ex.exercise_name,
                ex.target_sets,
                ex.target_reps,
                ex.target_rpe ?? null,
                rest_seconds,
                order_index,
              );
            }
          }

          const exercises = db
            .prepare(
              "SELECT id, routine_id, exercise_name, target_sets, target_reps, target_rpe, rest_seconds, order_index FROM routine_exercises WHERE routine_id = ? ORDER BY order_index ASC",
            )
            .all(id) as RoutineExercise[];

          return {
            id,
            name,
            description,
            created_at: existing.created_at,
            exercises,
          } satisfies WorkoutRoutineWithExercises;
        })();

        return updated;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.delete<{ Params: { id: string } }>(
    "/api/v1/workouts/routines/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        db.prepare("DELETE FROM workout_routines WHERE id = ?").run(id);
        return { status: "deleted", id };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  // Sessions Lifecycle
  app.post<{
    Body: {
      routine_id?: string | null;
      work_date?: string | null;
      started_at?: string | null;
      exercises?: string[] | null;
    };
  }>(
    "/api/v1/workouts/sessions/start",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const payload = req.body ?? {};
        const now = new Date();
        const session_id = `wsess_${simpleUuid()}`;
        const work_date = payload.work_date ?? now.toISOString().slice(0, 10);
        const started_at = payload.started_at ?? now.toISOString();
        const created_at = now.toISOString();

        const detail = db.transaction(() => {
          db.prepare(
            `INSERT INTO workout_sessions
             (id, routine_id, work_date, started_at, ended_at, notes, energy_rating, created_at)
             VALUES (?, ?, ?, ?, NULL, '', NULL, ?)`,
          ).run(
            session_id,
            payload.routine_id ?? null,
            work_date,
            started_at,
            created_at,
          );

          if (payload.routine_id) {
            const routineExercises = db
              .prepare(
                "SELECT id, routine_id, exercise_name, target_sets, target_reps, target_rpe, rest_seconds, order_index FROM routine_exercises WHERE routine_id = ? ORDER BY order_index ASC",
              )
              .all(payload.routine_id) as RoutineExercise[];

            const insertWe = db.prepare(
              "INSERT INTO workout_exercises (id, session_id, exercise_name, order_index) VALUES (?, ?, ?, ?)",
            );
            const insertWs = db.prepare(
              `INSERT INTO workout_sets
               (id, workout_exercise_id, set_number, weight, reps, rpe, is_warmup, completed)
               VALUES (?, ?, ?, NULL, ?, ?, 0, 0)`,
            );

            for (const re of routineExercises) {
              const we_id = `we_${simpleUuid()}`;
              insertWe.run(we_id, session_id, re.exercise_name, re.order_index);

              for (let sNum = 1; sNum <= re.target_sets; sNum++) {
                const ws_id = `ws_${simpleUuid()}`;
                insertWs.run(
                  ws_id,
                  we_id,
                  sNum,
                  re.target_reps,
                  re.target_rpe ?? null,
                );
              }
            }
          } else if (payload.exercises) {
            const insertWe = db.prepare(
              "INSERT INTO workout_exercises (id, session_id, exercise_name, order_index) VALUES (?, ?, ?, ?)",
            );
            payload.exercises.forEach((exName, idx) => {
              const we_id = `we_${simpleUuid()}`;
              insertWe.run(we_id, session_id, exName, idx + 1);
            });
          }

          const sessionRow = db
            .prepare(
              "SELECT id, routine_id, work_date, started_at, ended_at, notes, energy_rating, created_at FROM workout_sessions WHERE id = ?",
            )
            .get(session_id) as RawWorkoutSessionRow;

          return buildSessionDetail(db, sessionRow);
        })();

        return detail;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.get(
    "/api/v1/workouts/sessions/active",
    { preHandler: requireOwner },
    async (_req, reply) => {
      try {
        const sessionRow = db
          .prepare(
            "SELECT id, routine_id, work_date, started_at, ended_at, notes, energy_rating, created_at FROM workout_sessions WHERE ended_at IS NULL ORDER BY started_at DESC LIMIT 1",
          )
          .get() as RawWorkoutSessionRow | undefined;

        return sessionRow ? buildSessionDetail(db, sessionRow) : null;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.get<{
    Querystring: {
      start_date?: string;
      end_date?: string;
      limit?: string | number;
    };
  }>(
    "/api/v1/workouts/sessions",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const rawLimit = Number(req.query.limit ?? 50);
        const limit = Number.isFinite(rawLimit)
          ? Math.max(1, Math.min(rawLimit, 200))
          : 50;

        const rows =
          req.query.start_date && req.query.end_date
            ? (db
                .prepare(
                  "SELECT id, routine_id, work_date, started_at, ended_at, notes, energy_rating, created_at FROM workout_sessions WHERE work_date >= ? AND work_date <= ? ORDER BY work_date DESC, started_at DESC LIMIT ?",
                )
                .all(
                  req.query.start_date,
                  req.query.end_date,
                  limit,
                ) as RawWorkoutSessionRow[])
            : (db
                .prepare(
                  "SELECT id, routine_id, work_date, started_at, ended_at, notes, energy_rating, created_at FROM workout_sessions ORDER BY work_date DESC, started_at DESC LIMIT ?",
                )
                .all(limit) as RawWorkoutSessionRow[]);

        return rows.map((r) => buildSessionDetail(db, r));
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.get<{ Params: { id: string } }>(
    "/api/v1/workouts/sessions/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const row = db
          .prepare(
            "SELECT id, routine_id, work_date, started_at, ended_at, notes, energy_rating, created_at FROM workout_sessions WHERE id = ?",
          )
          .get(req.params.id) as RawWorkoutSessionRow | undefined;

        if (!row) {
          throw new HttpError(404, "Workout session not found");
        }

        return buildSessionDetail(db, row);
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.post<{
    Params: { id: string };
    Body: {
      ended_at?: string | null;
      notes?: string | null;
      energy_rating?: number | null;
    };
  }>(
    "/api/v1/workouts/sessions/:id/complete",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        const payload = req.body ?? {};

        const existing = db
          .prepare(
            "SELECT id, routine_id, work_date, started_at, ended_at, notes, energy_rating, created_at FROM workout_sessions WHERE id = ?",
          )
          .get(id) as RawWorkoutSessionRow | undefined;

        if (!existing) {
          throw new HttpError(404, "Workout session not found");
        }

        const ended_at = payload.ended_at ?? new Date().toISOString();
        const notes = payload.notes ?? existing.notes;
        const energy_rating =
          payload.energy_rating !== undefined
            ? payload.energy_rating
            : existing.energy_rating;

        const currentDetail = buildSessionDetail(db, existing);
        const new_prs: PersonalRecordItem[] = [];

        for (const ex of currentDetail.exercises) {
          const prior = calculateExerciseRecords(db, ex.exercise_name, id);
          const post = calculateExerciseRecords(db, ex.exercise_name);

          let isNewPr = false;
          if (
            post.heaviest_weight !== null &&
            post.heaviest_weight > (prior.heaviest_weight ?? 0)
          ) {
            isNewPr = true;
          }
          if (
            post.estimated_1rm !== null &&
            post.estimated_1rm > (prior.estimated_1rm ?? 0)
          ) {
            isNewPr = true;
          }
          if (
            post.max_volume_set !== null &&
            post.max_volume_set > (prior.max_volume_set ?? 0)
          ) {
            isNewPr = true;
          }

          if (isNewPr) {
            new_prs.push(post);
          }
        }

        db.prepare(
          "UPDATE workout_sessions SET ended_at = ?, notes = ?, energy_rating = ? WHERE id = ?",
        ).run(ended_at, notes, energy_rating ?? null, id);

        const updatedRow = db
          .prepare(
            "SELECT id, routine_id, work_date, started_at, ended_at, notes, energy_rating, created_at FROM workout_sessions WHERE id = ?",
          )
          .get(id) as RawWorkoutSessionRow;

        return {
          session: buildSessionDetail(db, updatedRow),
          new_prs,
        };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.delete<{ Params: { id: string } }>(
    "/api/v1/workouts/sessions/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        db.prepare("DELETE FROM workout_sessions WHERE id = ?").run(id);
        return { status: "deleted", id };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  // Exercises & Sets Real-Time Logging
  app.post<{
    Body: {
      session_id: string;
      exercise_name: string;
      order_index?: number | null;
    };
  }>(
    "/api/v1/workouts/exercises",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const payload = req.body;
        const ex_id = `we_${simpleUuid()}`;
        let order_index = payload.order_index;
        if (order_index === undefined || order_index === null) {
          const row = db
            .prepare(
              "SELECT COALESCE(MAX(order_index), 0) as max_idx FROM workout_exercises WHERE session_id = ?",
            )
            .get(payload.session_id) as { max_idx: number };
          order_index = row.max_idx + 1;
        }

        db.prepare(
          "INSERT INTO workout_exercises (id, session_id, exercise_name, order_index) VALUES (?, ?, ?, ?)",
        ).run(ex_id, payload.session_id, payload.exercise_name, order_index);

        return {
          id: ex_id,
          session_id: payload.session_id,
          exercise_name: payload.exercise_name,
          order_index,
          sets: [],
        } satisfies WorkoutExerciseWithSets;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.delete<{ Params: { id: string } }>(
    "/api/v1/workouts/exercises/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        db.prepare("DELETE FROM workout_exercises WHERE id = ?").run(id);
        return { status: "deleted", id };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.post<{
    Body: {
      id?: string | null;
      workout_exercise_id: string;
      set_number: number;
      weight?: number | null;
      reps?: number | null;
      rpe?: number | null;
      is_warmup?: boolean | null;
      completed?: boolean | null;
    };
  }>(
    "/api/v1/workouts/sets",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const payload = req.body;
        const set_id = payload.id ?? `ws_${simpleUuid()}`;
        const is_warmup = payload.is_warmup ?? false;
        const completed = payload.completed ?? true;

        db.prepare(
          `INSERT INTO workout_sets
           (id, workout_exercise_id, set_number, weight, reps, rpe, is_warmup, completed)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             workout_exercise_id = excluded.workout_exercise_id,
             set_number = excluded.set_number,
             weight = excluded.weight,
             reps = excluded.reps,
             rpe = excluded.rpe,
             is_warmup = excluded.is_warmup,
             completed = excluded.completed`,
        ).run(
          set_id,
          payload.workout_exercise_id,
          payload.set_number,
          payload.weight ?? null,
          payload.reps ?? null,
          payload.rpe ?? null,
          is_warmup ? 1 : 0,
          completed ? 1 : 0,
        );

        const row = db
          .prepare(
            "SELECT id, workout_exercise_id, set_number, weight, reps, rpe, is_warmup, completed FROM workout_sets WHERE id = ?",
          )
          .get(set_id) as RawWorkoutSetRow;

        return mapWorkoutSet(row);
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.patch<{
    Params: { id: string };
    Body: {
      weight?: number | null;
      reps?: number | null;
      rpe?: number | null;
      is_warmup?: boolean | null;
      completed?: boolean | null;
    };
  }>(
    "/api/v1/workouts/sets/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        const payload = req.body ?? {};

        const existingRaw = db
          .prepare(
            "SELECT id, workout_exercise_id, set_number, weight, reps, rpe, is_warmup, completed FROM workout_sets WHERE id = ?",
          )
          .get(id) as RawWorkoutSetRow | undefined;

        if (!existingRaw) {
          throw new HttpError(404, "Set not found");
        }

        const existing = mapWorkoutSet(existingRaw);
        const weight =
          payload.weight !== undefined ? payload.weight : existing.weight;
        const reps = payload.reps !== undefined ? payload.reps : existing.reps;
        const rpe = payload.rpe !== undefined ? payload.rpe : existing.rpe;
        const is_warmup = payload.is_warmup ?? existing.is_warmup;
        const completed = payload.completed ?? existing.completed;

        db.prepare(
          "UPDATE workout_sets SET weight = ?, reps = ?, rpe = ?, is_warmup = ?, completed = ? WHERE id = ?",
        ).run(
          weight ?? null,
          reps ?? null,
          rpe ?? null,
          is_warmup ? 1 : 0,
          completed ? 1 : 0,
          id,
        );

        const saved = db
          .prepare(
            "SELECT id, workout_exercise_id, set_number, weight, reps, rpe, is_warmup, completed FROM workout_sets WHERE id = ?",
          )
          .get(id) as RawWorkoutSetRow;

        return mapWorkoutSet(saved);
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.delete<{ Params: { id: string } }>(
    "/api/v1/workouts/sets/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        db.prepare("DELETE FROM workout_sets WHERE id = ?").run(id);
        return { status: "deleted", id };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  // Progressive Overload & PR Engine
  app.get(
    "/api/v1/workouts/prs",
    { preHandler: requireOwner },
    async (_req, reply) => {
      try {
        const exercises = db
          .prepare(
            "SELECT DISTINCT exercise_name FROM workout_exercises ORDER BY exercise_name ASC",
          )
          .all() as { exercise_name: string }[];

        return exercises.map((ex) =>
          calculateExerciseRecords(db, ex.exercise_name),
        );
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.get<{ Params: { exercise_name: string } }>(
    "/api/v1/workouts/exercises/:exercise_name/progression",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const exercise_name = req.params.exercise_name;
        const records = calculateExerciseRecords(db, exercise_name);

        const rows = db
          .prepare(
            `SELECT s.work_date, ws.set_number, ws.weight, ws.reps
             FROM workout_sets ws
             JOIN workout_exercises we ON ws.workout_exercise_id = we.id
             JOIN workout_sessions s ON we.session_id = s.id
             WHERE LOWER(we.exercise_name) = LOWER(?) AND ws.completed = 1 AND ws.is_warmup = 0
             ORDER BY s.work_date ASC, ws.set_number ASC`,
          )
          .all(exercise_name) as {
          work_date: string;
          set_number: number;
          weight: number | null;
          reps: number | null;
        }[];

        const history: ExerciseHistoryPoint[] = [];
        for (const row of rows) {
          if (row.weight !== null && row.reps !== null) {
            history.push({
              work_date: row.work_date,
              set_number: row.set_number,
              weight: row.weight,
              reps: row.reps,
              estimated_1rm: calculate1rm(row.weight, row.reps),
              volume: row.weight * row.reps,
            });
          }
        }

        return {
          exercise_name,
          records,
          history,
        } satisfies ExerciseProgressionData;
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  // Legacy Delete Endpoint
  app.delete<{ Params: { id: string } }>(
    "/api/workouts/:id",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const { id } = req.params;
        db.prepare("DELETE FROM workout_entries WHERE id = ?").run(id);
        try {
          db.prepare(
            "INSERT INTO sync_changes (entity_type, entity_id, op_type, payload, version, created_at) VALUES ('workout', ?, 'delete', NULL, 1, datetime('now'))",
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
}
