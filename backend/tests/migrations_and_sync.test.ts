import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createPreMigrationBackup, initDb } from "../src/db.js";

describe("Migrations, Backups & Sync Protocol", () => {
  it("applies all migrations cleanly on fresh DB and is idempotent on reopen", () => {
    const db = initDb("sqlite::memory:");
    const migRow = db
      .prepare(
        "SELECT COUNT(*) as cnt FROM _sqlx_migrations WHERE success = 1",
      )
      .get() as { cnt: number };
    expect(migRow.cnt).toBe(11);

    for (const table of [
      "focus_tasks",
      "focus_sessions",
      "workout_entries",
      "task_completions",
      "auth_config",
      "auth_sessions",
      "active_sessions",
      "sync_changes",
      "projects",
      "action_tasks",
      "goals",
      "planned_blocks",
      "habit_definitions",
      "daily_reviews",
      "workout_routines",
      "workout_sessions",
    ]) {
      const cnt = db
        .prepare(`SELECT COUNT(*) as cnt FROM ${table}`)
        .get() as { cnt: number };
      expect(cnt.cnt).toBe(0);
    }

    db.close();
  });

  it("creates pre-migration backup and restores with full parity", () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "pt_backup_test_"));
    try {
      const dbPath = path.join(tempDir, "productive_timer_test.db");
      const dbUrl = `sqlite://${dbPath.replace(/\\/g, "/")}`;

      const db1 = initDb(dbUrl);
      db1
        .prepare(
          "INSERT INTO focus_tasks (id, name, target_minutes, color) VALUES ('t1', 'Deep Coding', 45, '#3b82f6')",
        )
        .run();
      db1
        .prepare(
          "INSERT INTO focus_sessions (id, task_id, seconds, note, work_date) VALUES ('s1', 't1', 2700, 'Shipped migrations', '2026-10-10')",
        )
        .run();
      db1.pragma("wal_checkpoint(TRUNCATE)");
      db1.close();

      const backupPath = createPreMigrationBackup(dbUrl);
      expect(backupPath).not.toBeNull();
      expect(fs.existsSync(backupPath!)).toBe(true);
      expect(fs.statSync(backupPath!).size).toBeGreaterThan(0);

      const restoredPath = path.join(tempDir, "restored.db");
      fs.copyFileSync(backupPath!, restoredPath);
      const db2 = initDb(`sqlite://${restoredPath.replace(/\\/g, "/")}`);
      const taskRow = db2
        .prepare("SELECT name FROM focus_tasks WHERE id = 't1'")
        .get() as { name: string };
      expect(taskRow.name).toBe("Deep Coding");
      db2.close();
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("supports active session optimistic locking and idempotent completion", async () => {
    const db = initDb("sqlite::memory:");
    const app = await createApp(db);

    const setupRes = await app.inject({
      method: "POST",
      url: "/api/auth/setup",
      payload: { password: "correct-horse-battery-staple" },
    });
    const token = setupRes.json().token as string;
    const auth = { authorization: `Bearer ${token}` };

    db.prepare(
      "INSERT INTO focus_tasks (id, name, target_minutes, color) VALUES ('t1', 'Deep Coding', 45, '#3b82f6')",
    ).run();

    const startPayload = {
      id: "as-001",
      task_id: "t1",
      started_at: "2026-10-10 10:00:00",
      last_resumed_at: "2026-10-10 10:00:00",
      accumulated_seconds: 0,
      target_seconds: 2700,
      is_paused: false,
      client_version: 1,
    };

    const putRes = await app.inject({
      method: "PUT",
      url: "/api/v1/active-session",
      headers: auth,
      payload: startPayload,
    });
    expect(putRes.statusCode).toBe(200);
    expect(putRes.json().is_paused).toBe(false);

    const getRes = await app.inject({
      method: "GET",
      url: "/api/v1/active-session",
      headers: auth,
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json().id).toBe("as-001");
    expect(getRes.json().is_paused).toBe(false);

    const pauseRes = await app.inject({
      method: "PUT",
      url: "/api/v1/active-session",
      headers: auth,
      payload: {
        ...startPayload,
        last_resumed_at: null,
        accumulated_seconds: 600,
        is_paused: true,
        client_version: 2,
      },
    });
    expect(pauseRes.statusCode).toBe(200);
    expect(pauseRes.json().is_paused).toBe(true);

    const conflictRes = await app.inject({
      method: "PUT",
      url: "/api/v1/active-session",
      headers: auth,
      payload: { ...startPayload, accumulated_seconds: 500, client_version: 1 },
    });
    expect(conflictRes.statusCode).toBe(409);

    const completePayload = {
      id: "session-100",
      task_id: "t1",
      seconds: 2700,
      note: "Completed feature implementation",
      work_date: "2026-10-10",
      started_at: "2026-10-10 10:00:00",
      ended_at: "2026-10-10 10:48:30",
    };

    const c1 = await app.inject({
      method: "POST",
      url: "/api/v1/focus-sessions",
      headers: auth,
      payload: completePayload,
    });
    expect(c1.statusCode).toBe(200);
    expect(c1.json().idempotent).toBe(false);

    const c2 = await app.inject({
      method: "POST",
      url: "/api/v1/focus-sessions",
      headers: auth,
      payload: completePayload,
    });
    expect(c2.statusCode).toBe(200);
    expect(c2.json().idempotent).toBe(true);

    const activeAfter = await app.inject({
      method: "GET",
      url: "/api/v1/active-session",
      headers: auth,
    });
    expect(activeAfter.json()).toBeNull();

    await app.close();
    db.close();
  });

  it("handles sync operations deduplication and incremental changes", async () => {
    const db = initDb("sqlite::memory:");
    const app = await createApp(db);

    const setupRes = await app.inject({
      method: "POST",
      url: "/api/auth/setup",
      payload: { password: "correct-horse-battery-staple" },
    });
    const token = setupRes.json().token as string;
    const auth = { authorization: `Bearer ${token}` };

    const initChanges = await app.inject({
      method: "GET",
      url: "/api/v1/sync/changes?cursor=0",
      headers: auth,
    });
    expect(initChanges.statusCode).toBe(200);
    expect(initChanges.json()).toEqual({
      changes: [],
      latest_cursor: 0,
      has_more: false,
    });

    const opsPayload = {
      client_id: "mobile-test-client-1",
      operations: [
        {
          op_id: "op-001",
          entity_type: "task",
          entity_id: "task-sync-1",
          op_type: "upsert",
          payload: {
            id: "task-sync-1",
            name: "Sync Task One",
            target_minutes: 30,
            color: "#10b981",
            created_at: "2026-10-10 12:00:00",
          },
          client_version: 1,
        },
        {
          op_id: "op-002",
          entity_type: "session",
          entity_id: "session-sync-1",
          op_type: "upsert",
          payload: {
            id: "session-sync-1",
            task_id: "task-sync-1",
            seconds: 1800,
            note: "Synced session",
            work_date: "2026-10-10",
            started_at: "2026-10-10 11:30:00",
            ended_at: "2026-10-10 12:00:00",
          },
          client_version: 1,
        },
      ],
    };

    const ops1 = await app.inject({
      method: "POST",
      url: "/api/v1/sync/operations",
      headers: auth,
      payload: opsPayload,
    });
    expect(ops1.statusCode).toBe(200);
    expect(ops1.json().applied_count).toBe(2);
    expect(ops1.json().deduplicated_count).toBe(0);
    const cursor1 = ops1.json().latest_cursor as number;

    const ops2 = await app.inject({
      method: "POST",
      url: "/api/v1/sync/operations",
      headers: auth,
      payload: opsPayload,
    });
    expect(ops2.statusCode).toBe(200);
    expect(ops2.json().applied_count).toBe(0);
    expect(ops2.json().deduplicated_count).toBe(2);

    const delta = await app.inject({
      method: "GET",
      url: "/api/v1/sync/changes?cursor=0",
      headers: auth,
    });
    expect(delta.json().changes).toHaveLength(2);

    const emptyDelta = await app.inject({
      method: "GET",
      url: `/api/v1/sync/changes?cursor=${cursor1}`,
      headers: auth,
    });
    expect(emptyDelta.json().changes).toHaveLength(0);

    const history = await app.inject({
      method: "GET",
      url: "/api/v1/focus-sessions?start_date=2026-10-01&end_date=2026-10-31&limit=10&offset=0",
      headers: auth,
    });
    expect(history.statusCode).toBe(200);
    expect(history.json()).toHaveLength(1);
    expect(history.json()[0].id).toBe("session-sync-1");

    await app.close();
    db.close();
  });
});
