import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { createApp } from "./app.js";
import { initDb } from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from current working directory or project root
dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), "..", ".env") });
dotenv.config({ path: path.resolve(__dirname, "..", "..", ".env") });

async function main() {
  const databaseUrl =
    process.env.DATABASE_URL || "sqlite://data/productive_timer.db";

  console.info(`Initializing SQLite database at: ${databaseUrl}`);
  const db = initDb(databaseUrl);
  console.info("Database initialized and migrations applied successfully.");

  const app = await createApp(db, {
    logger: process.env.NODE_ENV !== "test",
  });

  const port = Number(process.env.PORT || 3001);
  const host = process.env.HOST || "0.0.0.0";

  const shutdown = async (signal: string) => {
    console.info(`Received ${signal}, shutting down gracefully...`);
    try {
      await app.close();
      db.close();
      process.exit(0);
    } catch (err) {
      console.error("Error during shutdown:", err);
      process.exit(1);
    }
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  await app.listen({ port, host });
  console.info(`ProductiveTimer Fastify backend running at http://${host}:${port}`);
}

main().catch((err) => {
  console.error("Failed to start ProductiveTimer backend:", err);
  process.exit(1);
});
