import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import type Database from "better-sqlite3";
import Fastify, { type FastifyInstance } from "fastify";
import { LoginRateLimiter, makeRequireOwnerHook } from "./auth.js";
import { registerAuthRoutes } from "./domains/auth.js";
import { registerFocusRoutes } from "./domains/focus.js";
import { registerGoalRoutes } from "./domains/goals.js";
import { registerHabitRoutes } from "./domains/habits.js";
import { registerInsightRoutes } from "./domains/insights.js";
import { registerPlannerRoutes } from "./domains/planner.js";
import { registerProjectRoutes } from "./domains/projects.js";
import { registerReviewRoutes } from "./domains/reviews.js";
import { registerSyncRoutes } from "./domains/sync.js";
import { registerActionTaskRoutes } from "./domains/tasks.js";
import { registerWorkoutRoutes } from "./domains/workouts.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_ALLOWED_ORIGINS =
  "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173,http://127.0.0.1:3000,http://localhost:4173,http://127.0.0.1:4173";

function resolveDefaultDistDir(): string {
  const cwdDist = path.resolve(process.cwd(), "dist");
  if (fs.existsSync(cwdDist)) {
    return cwdDist;
  }
  return path.resolve(__dirname, "..", "..", "dist");
}

export interface CreateAppOptions {
  logger?: boolean;
  distDir?: string;
}

export async function createApp(
  db: Database.Database,
  options: CreateAppOptions = {},
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? false,
    bodyLimit: 2 * 1024 * 1024,
  });

  const allowedOriginsRaw =
    process.env.ALLOWED_ORIGINS ?? DEFAULT_ALLOWED_ORIGINS;
  const allowedOrigins = new Set(
    allowedOriginsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) {
        cb(null, false);
        return;
      }
      cb(null, allowedOrigins.has(origin));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allowedHeaders: [
      "Authorization",
      "Content-Type",
      "Accept",
      "Cookie",
      "X-Forwarded-For",
      "X-Real-IP",
    ],
    credentials: true,
    optionsSuccessStatus: 200,
  });

  const rateLimiter = new LoginRateLimiter();
  const requireOwner = makeRequireOwnerHook(db);

  registerAuthRoutes(app, db, rateLimiter, requireOwner);
  registerFocusRoutes(app, db, requireOwner);
  registerSyncRoutes(app, db, requireOwner);
  registerProjectRoutes(app, db, requireOwner);
  registerActionTaskRoutes(app, db, requireOwner);
  registerGoalRoutes(app, db, requireOwner);
  registerPlannerRoutes(app, db, requireOwner);
  registerHabitRoutes(app, db, requireOwner);
  registerReviewRoutes(app, db, requireOwner);
  registerInsightRoutes(app, db, requireOwner);
  registerWorkoutRoutes(app, db, requireOwner);

  const distDir = options.distDir ?? resolveDefaultDistDir();
  if (fs.existsSync(distDir)) {
    await app.register(fastifyStatic, {
      root: distDir,
      prefix: "/",
      wildcard: false,
    });

    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith("/api/") || req.url === "/api") {
        return reply.code(404).send({ error: "Not Found" });
      }
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        return reply.sendFile("index.html");
      }
      return reply.code(404).send({ error: "Not Found" });
    });
  } else {
    app.setNotFoundHandler((_req, reply) => {
      return reply.code(404).send({ error: "Not Found" });
    });
  }

  return app;
}
