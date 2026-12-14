import crypto from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";
import argon2 from "argon2";
import type Database from "better-sqlite3";
import type { FastifyReply, FastifyRequest } from "fastify";

export const MIN_PASSWORD_LEN = 12;
export const MAX_PASSWORD_LEN = 128;

export function validatePasswordStrength(password: string): string | null {
  const trimmed = password.trim();
  if (trimmed.length < MIN_PASSWORD_LEN) {
    return "Password must be at least 12 characters long.";
  }
  if (trimmed.length > MAX_PASSWORD_LEN) {
    return "Password cannot exceed 128 characters.";
  }
  return null;
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

export async function verifyPassword(
  password: string,
  hashStr: string,
): Promise<boolean> {
  try {
    return await argon2.verify(hashStr, password);
  } catch {
    return false;
  }
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function defaultExpiryStr(): string {
  const expiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${expiry.getUTCFullYear()}-${pad(expiry.getUTCMonth() + 1)}-${pad(expiry.getUTCDate())} ` +
    `${pad(expiry.getUTCHours())}:${pad(expiry.getUTCMinutes())}:${pad(expiry.getUTCSeconds())}`
  );
}

export class LoginRateLimiter {
  private readonly attempts = new Map<string, number[]>();
  private readonly windowMs = 60_000;
  private readonly maxAttempts = 5;

  checkAllowed(clientId: string): { allowed: true } | { allowed: false; retryAfter: number } {
    const now = Date.now();
    const history = this.attempts.get(clientId);
    if (!history) {
      return { allowed: true };
    }

    const recent = history.filter((t) => now - t < this.windowMs);
    this.attempts.set(clientId, recent);

    if (recent.length >= this.maxAttempts) {
      const oldest = recent[0];
      const elapsed = now - oldest;
      const remainingMs = this.windowMs - elapsed;
      const retryAfter = Math.max(1, Math.floor(remainingMs / 1000));
      return { allowed: false, retryAfter };
    }

    return { allowed: true };
  }

  recordFailure(clientId: string): void {
    const now = Date.now();
    const existing = this.attempts.get(clientId) ?? [];
    const recent = existing.filter((t) => now - t < this.windowMs);
    recent.push(now);
    this.attempts.set(clientId, recent);
  }

  recordSuccess(clientId: string): void {
    this.attempts.delete(clientId);
  }
}

export function extractSessionToken(headers: IncomingHttpHeaders): string | null {
  const authHeader = headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length).trim();
    if (token) return token;
  }

  const cookieHeader = headers.cookie;
  if (typeof cookieHeader === "string") {
    for (const pair of cookieHeader.split(";")) {
      const trimmed = pair.trim();
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if ((key === "productive_session" || key === "session_token") && val) {
        return val;
      }
    }
  }

  return null;
}

export function cleanupExpiredSessions(db: Database.Database): void {
  try {
    db.prepare("DELETE FROM auth_sessions WHERE expires_at <= datetime('now')").run();
  } catch {
    // Ignore cleanup errors
  }
}

export function checkTokenValid(db: Database.Database, token: string): boolean {
  const hashed = hashSessionToken(token);
  const row = db
    .prepare(
      "SELECT token FROM auth_sessions WHERE token = ? AND expires_at > datetime('now')",
    )
    .get(hashed) as { token: string } | undefined;
  return Boolean(row);
}

export function makeRequireOwnerHook(db: Database.Database) {
  return async function requireOwner(
    req: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> {
    const token = extractSessionToken(req.headers);
    if (!token) {
      return reply
        .code(401)
        .type("text/plain")
        .send("Missing or invalid authorization credentials");
    }
    if (!checkTokenValid(db, token)) {
      return reply
        .code(401)
        .type("text/plain")
        .send("Unauthorized: Invalid or expired owner session");
    }
  };
}
