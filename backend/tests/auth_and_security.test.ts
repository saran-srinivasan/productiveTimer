import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { hashSessionToken, validatePasswordStrength } from "../src/auth.js";
import { initDb } from "../src/db.js";

describe("Auth & Security Integration", () => {
  it("enforces password strength policy", () => {
    expect(validatePasswordStrength("short")).not.toBeNull();
    expect(validatePasswordStrength("12345678901")).not.toBeNull();
    expect(validatePasswordStrength("   12345678901   ")).not.toBeNull();
    expect(validatePasswordStrength("123456789012")).toBeNull();
    expect(validatePasswordStrength("correct-horse-battery-staple")).toBeNull();
    expect(validatePasswordStrength("a".repeat(128))).toBeNull();
    expect(validatePasswordStrength("a".repeat(129))).not.toBeNull();
  });

  it("filters CORS origins strictly", async () => {
    const db = initDb("sqlite::memory:");
    const app = await createApp(db);

    const okRes = await app.inject({
      method: "OPTIONS",
      url: "/api/health",
      headers: {
        origin: "http://localhost:5173",
        "access-control-request-method": "GET",
      },
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173",
    );

    const badRes = await app.inject({
      method: "OPTIONS",
      url: "/api/health",
      headers: {
        origin: "http://evil-attacker.com",
        "access-control-request-method": "GET",
      },
    });
    expect(badRes.headers["access-control-allow-origin"]).toBeUndefined();

    await app.close();
    db.close();
  });

  it("supports cookie authentication and logout", async () => {
    const db = initDb("sqlite::memory:");
    const app = await createApp(db);

    const setupRes = await app.inject({
      method: "POST",
      url: "/api/auth/setup",
      payload: { password: "correct-horse-battery-staple" },
    });
    expect(setupRes.statusCode).toBe(200);
    const setCookie = setupRes.headers["set-cookie"] as string;
    expect(setCookie).toContain("productive_session=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");

    const cookiePair = setCookie.split(";")[0].trim();

    const ledgerRes = await app.inject({
      method: "GET",
      url: "/api/ledger",
      headers: { cookie: cookiePair },
    });
    expect(ledgerRes.statusCode).toBe(200);

    const statusRes = await app.inject({
      method: "GET",
      url: "/api/auth/status",
      headers: { cookie: cookiePair },
    });
    expect(statusRes.statusCode).toBe(200);
    expect(statusRes.json()).toEqual({
      is_setup: true,
      authenticated: true,
      role: "owner",
    });

    const logoutRes = await app.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: { cookie: cookiePair },
    });
    expect(logoutRes.statusCode).toBe(200);
    expect(logoutRes.headers["set-cookie"]).toContain("Max-Age=0");

    await app.close();
    db.close();
  });

  it("stores SHA-256 hashed session tokens and revokes all on logout-all", async () => {
    const db = initDb("sqlite::memory:");
    const app = await createApp(db);

    const setupRes = await app.inject({
      method: "POST",
      url: "/api/auth/setup",
      payload: { password: "correct-horse-battery-staple" },
    });
    expect(setupRes.statusCode).toBe(200);
    const token1 = setupRes.json().token as string;

    const loginRes = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      headers: { "x-forwarded-for": "127.0.0.1" },
      payload: { password: "correct-horse-battery-staple" },
    });
    expect(loginRes.statusCode).toBe(200);
    const token2 = loginRes.json().token as string;
    expect(token1).not.toBe(token2);

    const rows = db.prepare("SELECT token FROM auth_sessions").all() as {
      token: string;
    }[];
    expect(rows).toHaveLength(2);
    for (const r of rows) {
      expect(r.token).toHaveLength(64);
      expect(r.token).not.toBe(token1);
      expect(r.token).not.toBe(token2);
    }
    const storedSet = new Set(rows.map((r) => r.token));
    expect(storedSet.has(hashSessionToken(token1))).toBe(true);
    expect(storedSet.has(hashSessionToken(token2))).toBe(true);

    const logoutAllRes = await app.inject({
      method: "POST",
      url: "/api/auth/logout-all",
      headers: { authorization: `Bearer ${token1}` },
    });
    expect(logoutAllRes.statusCode).toBe(200);

    for (const token of [token1, token2]) {
      const ledgerRes = await app.inject({
        method: "GET",
        url: "/api/ledger",
        headers: { authorization: `Bearer ${token}` },
      });
      expect(ledgerRes.statusCode).toBe(401);
    }

    const countRow = db
      .prepare("SELECT COUNT(*) as cnt FROM auth_sessions")
      .get() as { cnt: number };
    expect(countRow.cnt).toBe(0);

    await app.close();
    db.close();
  });

  it("rate-limits 6 rapid bad logins per client IP", async () => {
    const db = initDb("sqlite::memory:");
    const app = await createApp(db);

    await app.inject({
      method: "POST",
      url: "/api/auth/setup",
      payload: { password: "correct-horse-battery-staple" },
    });

    for (let i = 1; i <= 5; i++) {
      const res = await app.inject({
        method: "POST",
        url: "/api/auth/login",
        headers: { "x-forwarded-for": "192.168.1.50" },
        payload: { password: "wrong-password-123" },
      });
      expect(res.statusCode).toBe(401);
    }

    const res6 = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      headers: { "x-forwarded-for": "192.168.1.50" },
      payload: { password: "wrong-password-123" },
    });
    expect(res6.statusCode).toBe(429);

    const resOtherIp = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      headers: { "x-forwarded-for": "192.168.1.51" },
      payload: { password: "wrong-password-123" },
    });
    expect(resOtherIp.statusCode).toBe(401);

    await app.close();
    db.close();
  });

  it("handles concurrent setup requests atomically", async () => {
    const db = initDb("sqlite::memory:");
    const app = await createApp(db);

    const responses = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        app.inject({
          method: "POST",
          url: "/api/auth/setup",
          payload: {
            password: `passphrase-candidate-${String(i).padStart(4, "0")}`,
          },
        }),
      ),
    );

    const okCount = responses.filter((r) => r.statusCode === 200).length;
    const badCount = responses.filter((r) => r.statusCode === 400).length;
    expect(okCount).toBe(1);
    expect(badCount).toBe(9);

    const cfgCount = db
      .prepare("SELECT COUNT(*) as cnt FROM auth_config")
      .get() as { cnt: number };
    expect(cfgCount.cnt).toBe(1);

    await app.close();
    db.close();
  });

  it("rejects payloads over 2MB and safely stores SQL/XSS strings", async () => {
    const db = initDb("sqlite::memory:");
    const app = await createApp(db);

    const setupRes = await app.inject({
      method: "POST",
      url: "/api/auth/setup",
      payload: { password: "correct-horse-battery-staple-1234" },
    });
    const token = setupRes.json().token as string;

    const hugePayload = {
      tasks: [
        {
          id: "t-huge",
          name: "a".repeat(2_200_000),
          target_minutes: 30,
          color: "#fff",
        },
      ],
      sessions: [],
      workouts: [],
      completions: [],
    };
    const hugeRes = await app.inject({
      method: "POST",
      url: "/api/sync",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      payload: JSON.stringify(hugePayload),
    });
    expect(hugeRes.statusCode).toBe(413);

    const maliciousName =
      "Task'; DROP TABLE focus_tasks; -- <script>alert('xss')</script>";
    const syncRes = await app.inject({
      method: "POST",
      url: "/api/sync",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        tasks: [
          {
            id: "task-sec-1",
            name: maliciousName,
            target_minutes: 45,
            color: "#ccff00",
          },
        ],
        sessions: [],
        workouts: [],
        completions: [],
      },
    });
    expect(syncRes.statusCode).toBe(200);

    const ledgerRes = await app.inject({
      method: "GET",
      url: "/api/ledger",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(ledgerRes.statusCode).toBe(200);
    expect(ledgerRes.json().tasks[0].name).toBe(maliciousName);

    await app.close();
    db.close();
  });

  it("allows owner password change and authenticates with new password", async () => {
    const db = initDb("sqlite::memory:");
    const app = await createApp(db);

    const setupRes = await app.inject({
      method: "POST",
      url: "/api/auth/setup",
      payload: { password: "initial-master-password-1" },
    });
    const token = setupRes.json().token as string;

    const badChange = await app.inject({
      method: "POST",
      url: "/api/auth/change-password",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        current_password: "wrong-password-123",
        new_password: "updated-master-password-2",
      },
    });
    expect(badChange.statusCode).toBe(401);

    const okChange = await app.inject({
      method: "POST",
      url: "/api/auth/change-password",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        current_password: "initial-master-password-1",
        new_password: "updated-master-password-2",
      },
    });
    expect(okChange.statusCode).toBe(200);

    const loginNew = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { password: "updated-master-password-2" },
    });
    expect(loginNew.statusCode).toBe(200);

    await app.close();
    db.close();
  });
});
