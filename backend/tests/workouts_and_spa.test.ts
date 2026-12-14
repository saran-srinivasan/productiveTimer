import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { initDb } from "../src/db.js";

describe("Structured Workouts & Static SPA Serving", () => {
  it("runs structured workout lifecycle, PR engine, progression, and weekly/goal rollups", async () => {
    const db = initDb("sqlite::memory:");
    const app = await createApp(db);

    const setupRes = await app.inject({
      method: "POST",
      url: "/api/auth/setup",
      payload: { password: "correct-horse-battery-staple" },
    });
    const auth = { authorization: `Bearer ${setupRes.json().token}` };

    const routineRes = await app.inject({
      method: "POST",
      url: "/api/v1/workouts/routines",
      headers: auth,
      payload: {
        name: "Push Strength Day",
        description: "Chest, Shoulders, Triceps",
        exercises: [
          {
            exercise_name: "Bench Press",
            target_sets: 3,
            target_reps: 8,
            target_rpe: 8.0,
            rest_seconds: 120,
          },
          {
            exercise_name: "Overhead Press",
            target_sets: 3,
            target_reps: 8,
            target_rpe: 7.5,
            rest_seconds: 90,
          },
        ],
      },
    });
    expect(routineRes.statusCode).toBe(200);
    const routineId = routineRes.json().id as string;

    const startRes = await app.inject({
      method: "POST",
      url: "/api/v1/workouts/sessions/start",
      headers: auth,
      payload: { routine_id: routineId, work_date: "2026-10-11" },
    });
    expect(startRes.statusCode).toBe(200);
    const session = startRes.json();
    const sessionId = session.id as string;
    const bpExId = session.exercises[0].id as string;
    const bpSets = session.exercises[0].sets as Array<{
      id: string;
      is_warmup: boolean;
      completed: boolean;
    }>;
    expect(bpSets).toHaveLength(3);
    expect(bpSets[0].is_warmup).toBe(false);
    expect(bpSets[0].completed).toBe(false);

    const activeRes = await app.inject({
      method: "GET",
      url: "/api/v1/workouts/sessions/active",
      headers: auth,
    });
    expect(activeRes.json().id).toBe(sessionId);

    const setsToLog = [
      { id: bpSets[0].id, set_number: 1, weight: 80, reps: 8, rpe: 7.5 },
      { id: bpSets[1].id, set_number: 2, weight: 90, reps: 8, rpe: 8.5 },
      { id: bpSets[2].id, set_number: 3, weight: 100, reps: 5, rpe: 9.0 },
    ];
    for (const s of setsToLog) {
      const logRes = await app.inject({
        method: "POST",
        url: "/api/v1/workouts/sets",
        headers: auth,
        payload: {
          ...s,
          workout_exercise_id: bpExId,
          is_warmup: false,
          completed: true,
        },
      });
      expect(logRes.statusCode).toBe(200);
      expect(logRes.json().completed).toBe(true);
    }

    const completeRes = await app.inject({
      method: "POST",
      url: `/api/v1/workouts/sessions/${sessionId}/complete`,
      headers: auth,
      payload: { notes: "Solid heavy push day", energy_rating: 5 },
    });
    expect(completeRes.statusCode).toBe(200);
    const comp = completeRes.json();
    expect(comp.session.energy_rating).toBe(5);
    expect(comp.session.total_volume).toBe(1860);
    expect(comp.session.total_completed_sets).toBe(3);

    const bpPr = comp.new_prs.find(
      (p: { exercise_name: string }) => p.exercise_name === "Bench Press",
    );
    expect(bpPr.heaviest_weight).toBe(100);
    expect(bpPr.max_reps).toBe(8);
    expect(Math.abs(bpPr.estimated_1rm - 112.5)).toBeLessThan(0.1);

    const progRes = await app.inject({
      method: "GET",
      url: "/api/v1/workouts/exercises/Bench%20Press/progression",
      headers: auth,
    });
    expect(progRes.statusCode).toBe(200);
    expect(progRes.json().history).toHaveLength(3);

    const goalRes = await app.inject({
      method: "POST",
      url: "/api/v1/goals",
      headers: auth,
      payload: {
        title: "Weekly Push Sessions",
        goal_type: "training",
        target_value: 1,
        unit: "workouts",
        start_date: "2026-10-10",
        target_date: "2026-10-17",
      },
    });
    const goalId = goalRes.json().id as string;

    const goalsRes = await app.inject({
      method: "GET",
      url: "/api/v1/goals",
      headers: auth,
    });
    const matched = goalsRes.json().find((g: { id: string }) => g.id === goalId);
    expect(matched.current_value).toBe(1);
    expect(matched.progress_percentage).toBe(100);

    const weeklyRes = await app.inject({
      method: "GET",
      url: "/api/v1/weekly-reviews/2026-10-10",
      headers: auth,
    });
    expect(weeklyRes.json().workout_count).toBe(1);
    expect(weeklyRes.json().total_workout_volume).toBe(1860);

    await app.close();
    db.close();
  });

  it("serves static SPA fallback for non-API routes and 404 for unknown /api routes", async () => {
    const tempDist = fs.mkdtempSync(path.join(os.tmpdir(), "pt_dist_test_"));
    try {
      fs.writeFileSync(
        path.join(tempDist, "index.html"),
        "<html><body>SPA_OK</body></html>",
      );

      const db = initDb("sqlite::memory:");
      const app = await createApp(db, { distDir: tempDist });

      const spaRes = await app.inject({ method: "GET", url: "/planner" });
      expect(spaRes.statusCode).toBe(200);
      expect(spaRes.body).toContain("SPA_OK");

      const apiNotFound = await app.inject({
        method: "GET",
        url: "/api/does-not-exist",
      });
      expect(apiNotFound.statusCode).toBe(404);

      await app.close();
      db.close();
    } finally {
      fs.rmSync(tempDist, { recursive: true, force: true });
    }
  });
});
