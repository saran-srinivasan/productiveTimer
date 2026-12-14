import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import {
  cleanupExpiredSessions,
  defaultExpiryStr,
  extractSessionToken,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  LoginRateLimiter,
  checkTokenValid,
  validatePasswordStrength,
  verifyPassword,
} from "../auth.js";
import { HttpError, handleRouteError } from "../http.js";

function isCookieSecure(): boolean {
  const val = process.env.COOKIE_SECURE;
  return val === "true" || val === "1";
}

export function makeSessionCookie(token: string): string {
  const secureFlag = isCookieSecure() ? "; Secure" : "";
  return `productive_session=${token}; HttpOnly${secureFlag}; SameSite=Lax; Path=/; Max-Age=2592000`;
}

export function makeClearCookie(): string {
  const secureFlag = isCookieSecure() ? "; Secure" : "";
  return `productive_session=; HttpOnly${secureFlag}; SameSite=Lax; Path=/; Max-Age=0`;
}

function resolveClientId(headers: Record<string, string | string[] | undefined>): string {
  const fwd = headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) return fwd;
  if (Array.isArray(fwd) && fwd.length > 0) return fwd[0];
  const realIp = headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.length > 0) return realIp;
  if (Array.isArray(realIp) && realIp.length > 0) return realIp[0];
  return "client_default";
}

export function registerAuthRoutes(
  app: FastifyInstance,
  db: Database.Database,
  rateLimiter: LoginRateLimiter,
  requireOwner: (req: any, reply: any) => Promise<void>,
): void {
  app.get("/api/health", async () => {
    return { status: "ok" };
  });

  app.get("/api/auth/status", async (req, reply) => {
    try {
      cleanupExpiredSessions(db);
      const row = db
        .prepare("SELECT COUNT(*) as count FROM auth_config")
        .get() as { count: number };
      const is_setup = row.count > 0;

      const token = extractSessionToken(req.headers);
      const authenticated = token ? checkTokenValid(db, token) : false;

      return {
        is_setup,
        authenticated,
        role: authenticated ? "owner" : "guest",
      };
    } catch (err) {
      return handleRouteError(reply, err);
    }
  });

  app.post<{ Body: { password?: string } }>(
    "/api/auth/setup",
    async (req, reply) => {
      try {
        const rawPassword = req.body?.password ?? "";
        const trimmed = rawPassword.trim();
        const strengthErr = validatePasswordStrength(trimmed);
        if (strengthErr) {
          throw new HttpError(400, strengthErr);
        }

        const passwordHash = await hashPassword(trimmed);
        const token = generateSessionToken();
        const tokenHash = hashSessionToken(token);
        const expiresAt = defaultExpiryStr();

        const runSetup = db.transaction(() => {
          const row = db
            .prepare("SELECT COUNT(*) as count FROM auth_config")
            .get() as { count: number };
          if (row.count > 0) {
            throw new HttpError(400, "Master password is already established.");
          }

          db.prepare(
            "INSERT INTO auth_config (id, password_hash) VALUES ('primary', ?)",
          ).run(passwordHash);

          db.prepare(
            "INSERT INTO auth_sessions (token, role, expires_at) VALUES (?, 'owner', ?)",
          ).run(tokenHash, expiresAt);
        });

        runSetup.immediate();

        reply.header("Set-Cookie", makeSessionCookie(token));
        return { token, role: "owner" };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.post<{ Body: { password?: string } }>(
    "/api/auth/login",
    async (req, reply) => {
      try {
        const clientId = resolveClientId(req.headers);
        const allowed = rateLimiter.checkAllowed(clientId);
        if (!allowed.allowed) {
          throw new HttpError(
            429,
            `Too many failed login attempts. Please wait ${allowed.retryAfter} seconds.`,
          );
        }

        const row = db
          .prepare("SELECT password_hash FROM auth_config WHERE id = 'primary'")
          .get() as { password_hash: string } | undefined;

        if (!row) {
          throw new HttpError(
            400,
            "No master password configured yet. Complete setup first.",
          );
        }

        const password = req.body?.password ?? "";
        const valid = await verifyPassword(password, row.password_hash);
        if (!valid) {
          rateLimiter.recordFailure(clientId);
          throw new HttpError(401, "Invalid master password.");
        }

        rateLimiter.recordSuccess(clientId);

        const token = generateSessionToken();
        const tokenHash = hashSessionToken(token);
        const expiresAt = defaultExpiryStr();

        db.prepare(
          "INSERT INTO auth_sessions (token, role, expires_at) VALUES (?, 'owner', ?)",
        ).run(tokenHash, expiresAt);

        reply.header("Set-Cookie", makeSessionCookie(token));
        return { token, role: "owner" };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.post("/api/auth/logout", async (req, reply) => {
    const token = extractSessionToken(req.headers);
    if (token) {
      const tokenHash = hashSessionToken(token);
      try {
        db.prepare("DELETE FROM auth_sessions WHERE token = ?").run(tokenHash);
      } catch {
        // ignore
      }
    }
    reply.header("Set-Cookie", makeClearCookie());
    return { status: "logged_out" };
  });

  app.post(
    "/api/auth/logout-all",
    { preHandler: requireOwner },
    async (_req, reply) => {
      try {
        db.prepare("DELETE FROM auth_sessions").run();
        reply.header("Set-Cookie", makeClearCookie());
        return { status: "all_sessions_revoked" };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );

  app.post<{ Body: { current_password?: string; new_password?: string } }>(
    "/api/auth/change-password",
    { preHandler: requireOwner },
    async (req, reply) => {
      try {
        const row = db
          .prepare("SELECT password_hash FROM auth_config WHERE id = 'primary'")
          .get() as { password_hash: string } | undefined;

        if (!row) {
          throw new HttpError(
            400,
            "No master password configured yet. Complete setup first.",
          );
        }

        const currentPassword = req.body?.current_password ?? "";
        const valid = await verifyPassword(currentPassword, row.password_hash);
        if (!valid) {
          throw new HttpError(401, "Current master password is incorrect.");
        }

        const trimmed = (req.body?.new_password ?? "").trim();
        const strengthErr = validatePasswordStrength(trimmed);
        if (strengthErr) {
          throw new HttpError(400, strengthErr);
        }

        const newHash = await hashPassword(trimmed);
        db.prepare(
          "UPDATE auth_config SET password_hash = ? WHERE id = 'primary'",
        ).run(newHash);

        return { status: "password_updated" };
      } catch (err) {
        return handleRouteError(reply, err);
      }
    },
  );
}
