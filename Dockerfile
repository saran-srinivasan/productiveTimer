# syntax=docker/dockerfile:1

# Stage 1: Build Frontend
FROM node:22-bookworm-slim AS frontend-builder
WORKDIR /app
COPY package*.json tsconfig*.json vite.config.js ./
RUN npm ci
COPY src/ ./src/
COPY index.html ./
RUN npm run build

# Stage 2: Build Fastify Backend
FROM node:22-bookworm-slim AS backend-builder
WORKDIR /app/backend
COPY backend/package*.json backend/tsconfig.json ./
RUN npm ci
COPY backend/src/ ./src/
RUN npm run build && npm prune --omit=dev

# Stage 3: Runtime
FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && rm -rf /var/lib/apt/lists/*
COPY --from=frontend-builder /app/dist /app/dist
COPY --from=backend-builder /app/backend/package*.json /app/backend/
COPY --from=backend-builder /app/backend/node_modules /app/backend/node_modules
COPY --from=backend-builder /app/backend/dist /app/backend/dist
COPY backend/migrations/ /app/backend/migrations/
RUN mkdir -p /app/data
ENV NODE_ENV=production
ENV PORT=3001
ENV DATABASE_URL=sqlite:///app/data/productive_timer.db
EXPOSE 3001
CMD ["node", "/app/backend/dist/main.js"]
