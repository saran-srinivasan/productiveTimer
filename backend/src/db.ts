import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function resolveSqlitePath(databaseUrl: string): string {
  let clean = databaseUrl;
  if (clean.startsWith("sqlite:")) {
    clean = clean.slice("sqlite:".length);
    if (clean.startsWith("//")) {
      clean = clean.slice(2);
    }
  }
  clean = clean.split("?")[0] ?? "";
  if (clean === ":memory:" || clean === "") {
    return ":memory:";
  }
  return clean;
}

export function formatUtcTimestampForFilename(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}_` +
    `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`
  );
}

export function createPreMigrationBackup(databaseUrl: string): string | null {
  const cleanPath = resolveSqlitePath(databaseUrl);
  if (cleanPath === ":memory:") {
    return null;
  }

  if (!fs.existsSync(cleanPath)) {
    return null;
  }

  const parentDir = path.dirname(cleanPath);
  const backupDir = path.join(parentDir === "." ? "data" : parentDir, "backups");
  fs.mkdirSync(backupDir, { recursive: true });

  const timestamp = formatUtcTimestampForFilename();
  const ext = path.extname(cleanPath);
  const stem = path.basename(cleanPath, ext) || "db";
  const backupPath = path.join(backupDir, `${stem}_backup_${timestamp}.db`);

  fs.copyFileSync(cleanPath, backupPath);
  return backupPath;
}

function resolveDefaultMigrationsDir(): string {
  const candidate = path.resolve(__dirname, "..", "migrations");
  if (fs.existsSync(candidate)) {
    return candidate;
  }
  return path.resolve(process.cwd(), "backend", "migrations");
}

export function runMigrations(
  db: Database.Database,
  migrationsDir = resolveDefaultMigrationsDir(),
): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS _sqlx_migrations (
      version BIGINT PRIMARY KEY,
      description TEXT NOT NULL,
      installed_on TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      success BOOLEAN NOT NULL,
      checksum BLOB NOT NULL,
      execution_time BIGINT NOT NULL
    )
  `);

  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`Migrations directory not found: ${migrationsDir}`);
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((name) => name.endsWith(".sql"))
    .sort();

  const checkStmt = db.prepare(
    "SELECT 1 FROM _sqlx_migrations WHERE version = ? AND success = 1",
  );
  const insertStmt = db.prepare(`
    INSERT OR REPLACE INTO _sqlx_migrations (version, description, success, checksum, execution_time)
    VALUES (?, ?, 1, ?, ?)
  `);

  for (const file of files) {
    const match = /^(\d+)_(.+)\.sql$/.exec(file);
    if (!match) continue;

    const version = Number(match[1]);
    const description = match[2].replace(/_/g, " ");

    const alreadyApplied = checkStmt.get(version);
    if (alreadyApplied) {
      continue;
    }

    const fullPath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(fullPath, "utf8");
    const checksum = crypto.createHash("sha384").update(sql).digest();

    const startNs = process.hrtime.bigint();
    const apply = db.transaction(() => {
      db.exec(sql);
      const elapsedNs = Number(process.hrtime.bigint() - startNs);
      insertStmt.run(version, description, checksum, elapsedNs);
    });
    apply();
  }
}

export function initDb(
  databaseUrl: string,
  migrationsDir?: string,
): Database.Database {
  const cleanPath = resolveSqlitePath(databaseUrl);

  if (cleanPath !== ":memory:") {
    const parent = path.dirname(cleanPath);
    if (parent && parent !== ".") {
      fs.mkdirSync(parent, { recursive: true });
    }
    try {
      const backupPath = createPreMigrationBackup(databaseUrl);
      if (backupPath) {
        console.info(`Pre-migration database backup created at: ${backupPath}`);
      }
    } catch (err) {
      console.warn("Pre-migration backup warning:", err);
    }
  }

  const db = new Database(cleanPath);
  if (cleanPath !== ":memory:") {
    db.pragma("journal_mode = WAL");
  }
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");

  runMigrations(db, migrationsDir);
  return db;
}

export function utcNowSql(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())} ` +
    `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}`
  );
}
