import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { initDb } from "../src/db.js";

async function setupAuthApp() {
  const db = initDb("sqlite::memory:");
  const app = await createApp(db);
  const setupRes = await app.inject({
    method: "POST",
    url: "/api/auth/setup",
    payload: { password: "correct-horse-battery-staple" },
  });
  const token = setupRes.json().token as string;
  return { db, app, auth: { authorization: `Bearer ${token}` } };
}

describe("Core Domains Integration", () => {
  it("supports projects lifecycle, rollups, and soft archive", async () => {
    const { db, app, auth } = await setupAuthApp();

    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/projects",
      headers: auth,
      payload: {
        name: "Fastify Engine Rewrite",
        description: "Port backend to Fastify + SQLite",
        color: "#6366f1",
        status: "active",
      },
    });
    expect(createRes.statusCode).toBe(200);
    const projectId = createRes.json().id as string;

    const listRes = await app.inject({
      method: "GET",
      url: "/api/v1/projects",
      headers: auth,
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json()).toHaveLength(1);
    expect(listRes.json()[0].task_count).toBe(0);

    const patchRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/projects/${projectId}`,
      headers: auth,
      payload: { description: "Updated description" },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().description).toBe("Updated description");

    const delRes = await app.inject({
      method: "DELETE",
      url: `/api/v1/projects/${projectId}`,
      headers: auth,
    });
    expect(delRes.statusCode).toBe(200);

    const getRes = await app.inject({
      method: "GET",
      url: `/api/v1/projects/${projectId}`,
      headers: auth,
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json().status).toBe("archived");

    await app.close();
    db.close();
  });

  it("supports action tasks filtering, completion, and project focus rollups", async () => {
    const { db, app, auth } = await setupAuthApp();

    await app.inject({
      method: "POST",
      url: "/api/sync",
      headers: auth,
      payload: {
        tasks: [
          {
            id: "lane-coding",
            name: "Deep Coding",
            target_minutes: 60,
            color: "#3b82f6",
          },
        ],
      },
    });

    const projRes = await app.inject({
      method: "POST",
      url: "/api/v1/projects",
      headers: auth,
      payload: { name: "Core Engine", color: "#10b981" },
    });
    const projectId = projRes.json().id as string;

    const taskRes = await app.inject({
      method: "POST",
      url: "/api/v1/tasks",
      headers: auth,
      payload: {
        title: "Implement SQLite pooling",
        project_id: projectId,
        focus_task_id: "lane-coding",
        status: "ready",
        priority: "high",
        estimate_minutes: 45,
      },
    });
    expect(taskRes.statusCode).toBe(200);
    const taskId = taskRes.json().id as string;

    const queryRes = await app.inject({
      method: "GET",
      url: "/api/v1/tasks?status=ready&priority=high",
      headers: auth,
    });
    expect(queryRes.json()).toHaveLength(1);

    await app.inject({
      method: "POST",
      url: "/api/v1/focus-sessions",
      headers: auth,
      payload: {
        id: "session-linked-1",
        task_id: "lane-coding",
        action_task_id: taskId,
        seconds: 2700,
        note: "Finished logic",
        work_date: "2026-10-11",
      },
    });

    const patchRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/tasks/${taskId}`,
      headers: auth,
      payload: { status: "completed", completion_notes: "Done" },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().status).toBe("completed");
    expect(typeof patchRes.json().completed_at).toBe("string");

    const projSummary = await app.inject({
      method: "GET",
      url: `/api/v1/projects/${projectId}`,
      headers: auth,
    });
    expect(projSummary.json().task_count).toBe(1);
    expect(projSummary.json().total_focus_seconds).toBe(2700);

    await app.close();
    db.close();
  });

  it("computes goals dynamic progress and milestones", async () => {
    const { db, app, auth } = await setupAuthApp();

    await app.inject({
      method: "POST",
      url: "/api/sync",
      headers: auth,
      payload: {
        tasks: [
          {
            id: "lane-arch",
            name: "Architecture",
            target_minutes: 60,
            color: "#6366f1",
          },
        ],
      },
    });

    const goalRes = await app.inject({
      method: "POST",
      url: "/api/v1/goals",
      headers: auth,
      payload: {
        title: "50 Deep Work Hours",
        goal_type: "time",
        target_value: 50,
        unit: "hours",
        start_date: "2026-10-01",
        target_date: "2026-10-31",
      },
    });
    const goalId = goalRes.json().id as string;

    await app.inject({
      method: "POST",
      url: "/api/v1/focus-sessions",
      headers: auth,
      payload: {
        id: "session-oct-1",
        task_id: "lane-arch",
        seconds: 7200,
        work_date: "2026-10-11",
      },
    });

    const goalsList = await app.inject({
      method: "GET",
      url: "/api/v1/goals",
      headers: auth,
    });
    expect(goalsList.json()[0].current_value).toBe(2);
    expect(goalsList.json()[0].progress_percentage).toBe(4);

    const msRes = await app.inject({
      method: "POST",
      url: `/api/v1/goals/${goalId}/milestones`,
      headers: auth,
      payload: { title: "Reach 25 hours", target_date: "2026-10-15" },
    });
    const msId = msRes.json().id as string;

    const msPatch = await app.inject({
      method: "PATCH",
      url: `/api/v1/goals/${goalId}/milestones/${msId}`,
      headers: auth,
      payload: { status: "completed" },
    });
    expect(msPatch.json().status).toBe("completed");
    expect(typeof msPatch.json().completed_at).toBe("string");

    await app.close();
    db.close();
  });

  it("supports planned blocks CRUD with joined task/project metadata", async () => {
    const { db, app, auth } = await setupAuthApp();

    await app.inject({
      method: "POST",
      url: "/api/v1/projects",
      headers: auth,
      payload: { id: "proj-dw", name: "Deep Work", color: "#3b82f6" },
    });
    await app.inject({
      method: "POST",
      url: "/api/v1/tasks",
      headers: auth,
      payload: {
        id: "task-dw",
        title: "Design Planner",
        project_id: "proj-dw",
        priority: "high",
      },
    });

    const blockRes = await app.inject({
      method: "POST",
      url: "/api/v1/planned-blocks",
      headers: auth,
      payload: {
        id: "block-1",
        action_task_id: "task-dw",
        plan_date: "2026-10-15",
        start_at: "09:00",
        end_at: "11:00",
        notes: "Focus",
      },
    });
    expect(blockRes.statusCode).toBe(200);
    expect(blockRes.json().task_title).toBe("Design Planner");
    expect(blockRes.json().project_name).toBe("Deep Work");

    const delRes = await app.inject({
      method: "DELETE",
      url: "/api/v1/planned-blocks/block-1",
      headers: auth,
    });
    expect(delRes.statusCode).toBe(204);

    const scCount = db
      .prepare(
        "SELECT COUNT(*) as cnt FROM sync_changes WHERE entity_type = 'planned_block' AND entity_id = 'block-1'",
      )
      .get() as { cnt: number };
    expect(scCount.cnt).toBe(2);

    await app.close();
    db.close();
  });

  it("tracks habits, streaks, daily reviews, and weekly review summary", async () => {
    const { db, app, auth } = await setupAuthApp();

    const habitRes = await app.inject({
      method: "POST",
      url: "/api/v1/habits",
      headers: auth,
      payload: {
        id: "habit-1",
        name: "Daily Deep Work",
        schedule_rule: "daily",
      },
    });
    expect(habitRes.statusCode).toBe(200);
    expect(habitRes.json().active).toBe(true);

    for (const date of ["2026-10-10", "2026-10-11"]) {
      const tRes = await app.inject({
        method: "POST",
        url: "/api/v1/habits/habit-1/toggle",
        headers: auth,
        payload: { date },
      });
      expect(tRes.json().completed).toBe(true);
    }

    const listHabits = await app.inject({
      method: "GET",
      url: "/api/v1/habits",
      headers: auth,
    });
    expect(listHabits.json()[0].current_streak).toBe(2);
    expect(listHabits.json()[0].active).toBe(true);

    await app.inject({
      method: "PUT",
      url: "/api/v1/daily-reviews/2026-10-11",
      headers: auth,
      payload: {
        accomplishments: "Migrated backend",
        energy_rating: 5,
        focus_rating: 5,
      },
    });

    const weeklyRes = await app.inject({
      method: "GET",
      url: "/api/v1/weekly-reviews/2026-10-05",
      headers: auth,
    });
    expect(weeklyRes.statusCode).toBe(200);
    expect(weeklyRes.json().end_date).toBe("2026-10-11");
    expect(weeklyRes.json().daily_reviews).toHaveLength(1);

    await app.close();
    db.close();
  });

  it("evaluates deterministic insights engine rules", async () => {
    const { db, app, auth } = await setupAuthApp();

    const emptyRes = await app.inject({
      method: "GET",
      url: "/api/v1/insights",
      headers: auth,
    });
    expect(emptyRes.statusCode).toBe(200);
    expect(emptyRes.json().has_sufficient_data).toBe(false);
    expect(emptyRes.json().insights).toHaveLength(0);

    db.prepare(
      `INSERT INTO action_tasks (id, title, status, priority, due_at, created_at, updated_at)
       VALUES ('task-overdue-1', 'Critical Fix', 'ready', 'urgent', date('now', '-2 days'), datetime('now'), datetime('now'))`,
    ).run();

    db.prepare(
      `INSERT INTO goals (id, title, goal_type, target_value, current_value, unit, start_date, target_date, status, created_at)
       VALUES ('goal-slip-1', 'Launch Beta', 'outcome', 100.0, 30.0, '%', date('now', '-20 days'), date('now', '+3 days'), 'in_progress', datetime('now'))`,
    ).run();

    db.prepare(
      "INSERT INTO focus_tasks (id, name, target_minutes, color) VALUES ('lane-eng', 'Engineering', 45, '#3b82f6')",
    ).run();
    db.prepare(
      `INSERT INTO action_tasks (id, title, status, priority, estimate_minutes, created_at, updated_at)
       VALUES ('task-cal-1', 'Build Auth', 'completed', 'high', 30, datetime('now'), datetime('now')),
              ('task-cal-2', 'Build DB', 'completed', 'medium', 20, datetime('now'), datetime('now'))`,
    ).run();
    db.prepare(
      `INSERT INTO focus_sessions (id, task_id, action_task_id, seconds, note, work_date, ended_at, created_at)
       VALUES ('sess-1', 'lane-eng', 'task-cal-1', 3600, 'Done auth', date('now'), datetime('now'), datetime('now')),
              ('sess-2', 'lane-eng', 'task-cal-2', 2400, 'Done db', date('now'), datetime('now'), datetime('now'))`,
    ).run();

    const res2 = await app.inject({
      method: "GET",
      url: "/api/v1/insights",
      headers: auth,
    });
    expect(res2.statusCode).toBe(200);
    const insights = res2.json().insights as Array<{
      rule_id: string;
      severity: string;
      message: string;
      supporting_record_ids: string[];
    }>;

    const overdue = insights.find((i) => i.rule_id === "overdue_high_priority");
    expect(overdue?.severity).toBe("alert");
    expect(overdue?.supporting_record_ids).toContain("task-overdue-1");

    const goal = insights.find((i) => i.rule_id === "goal_slipping");
    expect(goal?.severity).toBe("warning");

    const bias = insights.find((i) => i.rule_id === "estimation_bias_under");
    expect(bias?.message).toContain("2.00x");

    await app.close();
    db.close();
  });
});
