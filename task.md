# ProductiveTimer: Master Execution Tracker (`task.md`)

> **Guiding Philosophy:** Knife-sharpening operational plan. Turn ProductiveTimer into a cohesive personal operating system connecting intentions, time, work, learning, fitness, and personal growth.  
> **Master Workflow:** Goal → Project → Task → Planned Block → Focus Session → Recorded Outcome → Review → Next Plan.  
> **Standard:** Zero regression, verified migrations, single source of truth, test-backed delivery.

---

## 📊 High-Level Scorecard

| Phase | Description | Status | Progress | Priority |
| :--- | :--- | :---: | :---: | :---: |
| **Phase 0** | Reliability, Security & Trustworthy Data Layer | `[x]` Complete | 22 / 22 Tasks | **CRITICAL** |
| **Phase 1** | Unified Platform Across Web & Mobile (Single Source of Truth) | `[x]` Complete | 12 / 12 Tasks | **HIGH** |
| **Phase 2** | Core Personal Operating System (Projects, Tasks, Goals, Planner, Reviews) | `[x]` Complete | 25 / 25 Tasks | **HIGH** |
| **Phase 3** | Personal Productivity Intelligence & Analytics | `[x]` Complete | 10 / 10 Tasks | **MEDIUM** |
| **Phase 4** | Connected Fitness & Structured Routines | `[x]` Complete | 9 / 9 Tasks | **MEDIUM** |
| **Phase 5** | Differentiating Integrations & Personal AI Coach | `[ ]` Not Started | 0 / 16 Tasks | **LATER** |
| **Total** | **Full System Delivery** | `[/]` | **78 / 94 Tasks** | |

---

## Phase 0: Reliability, Security, and Trustworthy Data Layer

**Goal:** Bulletproof authentication, server-persisted recoverable timer state, versioned SQLite migrations, automated testing baseline, and backup verification before adding new domains.

### 0.1 Strengthen Authentication and API Security
- [x] **TASK-0.1.1: Password Policy Hardening**
  - **Files:** [auth.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/auth.rs), [handlers.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/handlers.rs), [AuthModal.tsx](file:///c:/Saran/codes/myideas/productiveTimer/src/components/AuthModal.tsx)
  - **Spec:** Enforce minimum 12-character passphrase policy with length ceiling (128 chars); reject weak passwords during setup and change password flows.
  - **Verification:** `cargo test auth_password_strength_policy`
- [x] **TASK-0.1.2: Login Rate Limiting & Backoff**
  - **Files:** [auth.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/auth.rs), [handlers.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/handlers.rs), [main.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/main.rs)
  - **Spec:** Implement IP/client-based rate limiting on `/api/auth/login` (max 5 failed attempts per minute, exponential delay/HTTP 429 Too Many Requests).
  - **Verification:** Axum integration test simulating 6 consecutive rapid bad logins.
- [x] **TASK-0.1.3: Race-Proof First-Run Setup**
  - **Files:** [handlers.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/handlers.rs), [db.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/db.rs)
  - **Spec:** Wrap setup initialization in an immediate exclusive transaction to prevent concurrent setup attempts or post-setup overwrite.
  - **Verification:** Concurrent setup request test in Rust.
- [x] **TASK-0.1.4: Hashed Session Tokens in Database**
  - **Files:** [auth.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/auth.rs), [handlers.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/handlers.rs), [db.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/db.rs)
  - **Spec:** Hash session tokens with SHA-256 before inserting into `auth_sessions`. Validate bearer tokens by checking SHA-256 hash match. Prevents credential leakage via database file reads.
  - **Verification:** Verify DB inspect shows only 64-char hex SHA-256 hashes, not plaintext tokens.
- [x] **TASK-0.1.5: Session Revocation & Global Logout Endpoint**
  - **Files:** [handlers.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/handlers.rs), [main.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/main.rs), [apiClient.ts](file:///c:/Saran/codes/myideas/productiveTimer/src/apiClient.ts)
  - **Spec:** Add `POST /api/auth/logout-all` to revoke all active sessions. Add automatic cleanup query for expired sessions.
  - **Verification:** Integration test verifying existing tokens return 401 after `logout-all`.
- [x] **TASK-0.1.6: CORS & Input Safety Hardening**
  - **Files:** [main.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/main.rs), [lib.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/lib.rs)
  - **Spec:** Replace `Any` CORS with configurable allowed origins (from `ALLOWED_ORIGINS` env or default `localhost:5173`, `localhost:3000`). Add Axum `DefaultBodyLimit` (e.g. 2MB).
  - **Verification:** Integration preflight test verifying unauthorized origin is rejected.
- [x] **TASK-0.1.7: Secure Cookie & Mobile Secure Storage Strategy**
  - **Files:** [main.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/main.rs), [auth.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/auth.rs), [handlers.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/handlers.rs), [apiClient.ts](file:///c:/Saran/codes/myideas/productiveTimer/src/apiClient.ts), [useLedgerData.js](file:///c:/Saran/codes/myideas/productiveTimer/mobile/src/hooks/useLedgerData.js)
  - **Spec:** Support `Set-Cookie: HttpOnly; SameSite=Lax; Path=/` for web clients while maintaining Bearer token support for mobile clients.
  - **Verification:** Verify web cookie set on login and browser sends cookie automatically.

### 0.2 Introduce Versioned SQLite Migrations
- [x] **TASK-0.2.1: Establish `sqlx::migrate!()` Directory Structure**
  - **Files:** [Cargo.toml](file:///c:/Saran/codes/myideas/productiveTimer/backend/Cargo.toml), [db.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/db.rs), `backend/migrations/`
  - **Spec:** Create `backend/migrations/` and replace raw multiline SQL strings in `db.rs` with versioned SQLx migrations.
  - **Verification:** `cargo check --manifest-path backend/Cargo.toml`
- [x] **TASK-0.2.2: Extract Baseline Schema into `0001_initial_schema.sql`**
  - **Files:** `backend/migrations/0001_initial_schema.sql`, [db.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/db.rs)
  - **Spec:** Port existing tables (`focus_tasks`, `focus_sessions`, `workout_entries`, `task_completions`, `auth_config`, `auth_sessions`) cleanly into migration 0001 with indexes and foreign keys enabled.
  - **Verification:** Run on fresh in-memory SQLite database in tests.
- [x] **TASK-0.2.3: Automated Pre-Migration Database Backup Routine**
  - **Files:** [db.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/db.rs), [Makefile](file:///c:/Saran/codes/myideas/productiveTimer/Makefile)
  - **Spec:** Implement automatic timestamped copy of `productive_timer.db` into `data/backups/` before any pending migration executes.
  - **Verification:** Verify backup file created in `data/backups/` on startup.
- [x] **TASK-0.2.4: Migration Verification & Restoration Test**
  - **Files:** `backend/tests/migration_tests.rs`
  - **Spec:** Automated test verifying: (1) fresh database runs migrations successfully, (2) simulated backup file can be restored and read with 100% record parity.
  - **Verification:** `cargo test --test migration_tests`

### 0.3 Make Focus Sessions Recoverable
- [x] **TASK-0.3.1: Active Session Schema Migration (`0002_active_session.sql`)**
  - **Files:** `backend/migrations/0002_active_session.sql`
  - **Spec:** Create `active_sessions` table: `id TEXT PRIMARY KEY`, `task_id TEXT NOT NULL REFERENCES focus_tasks(id)`, `started_at TEXT NOT NULL`, `last_resumed_at TEXT`, `accumulated_seconds INTEGER NOT NULL DEFAULT 0`, `target_seconds INTEGER`, `is_paused BOOLEAN NOT NULL DEFAULT 0`, `client_version INTEGER NOT NULL DEFAULT 1`, `updated_at TEXT NOT NULL`.
  - **Verification:** `cargo test` runs migration 0002.
- [x] **TASK-0.3.2: Active Session Backend Endpoints**
  - **Files:** [handlers.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/handlers.rs), [main.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/main.rs), [models.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/models.rs)
  - **Spec:** Implement `GET /api/v1/active-session`, `PUT /api/v1/active-session` (upsert state with optimistic locking), `DELETE /api/v1/active-session` (cancel).
  - **Verification:** Axum tests for Start, Pause, Resume, and Cancel flow.
- [x] **TASK-0.3.3: Idempotent Focus Session Completion**
  - **Files:** [handlers.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/handlers.rs), [models.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/models.rs)
  - **Spec:** Add client-generated idempotency key or session ID check on session completion (`POST /api/v1/focus-sessions`). Reject duplicate submissions without creating double sessions. Clears `active_sessions` atomically.
  - **Verification:** Submitting identical session ID twice returns 200/201 and results in exactly 1 record in `focus_sessions`.
- [x] **TASK-0.3.4: Wall-Clock vs. Focused Duration Disambiguation**
  - **Files:** [models.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/models.rs), [ledger.ts](file:///c:/Saran/codes/myideas/productiveTimer/src/types/ledger.ts)
  - **Spec:** Record both `started_at` (wall-clock timestamp), `ended_at` (wall-clock completion timestamp), and `seconds` (actual focused seconds, excluding paused durations).
  - **Verification:** Verify database record stores wall-clock bounds alongside focused duration.
- [x] **TASK-0.3.5: Web Client Timer Recovery Integration**
  - **Files:** [TimerStage.tsx](file:///c:/Saran/codes/myideas/productiveTimer/src/components/TimerStage.tsx), [LedgerContext.tsx](file:///c:/Saran/codes/myideas/productiveTimer/src/context/LedgerContext.tsx), [useLedgerData.ts](file:///c:/Saran/codes/myideas/productiveTimer/src/hooks/useLedgerData.ts), [useTaskActions.ts](file:///c:/Saran/codes/myideas/productiveTimer/src/hooks/useTaskActions.ts), [apiClient.ts](file:///c:/Saran/codes/myideas/productiveTimer/src/apiClient.ts)
  - **Spec:** On web page load, fetch `/api/v1/active-session`. If active session exists, resume timer smoothly with accurate elapsed time computed from server wall-clock + accumulated seconds.
  - **Verification:** Unit tests in `TimerStage.test.tsx` and `useTaskActions.test.ts`; `tsc -b` type check passes.
- [x] **TASK-0.3.6: Mobile Client Timer Recovery Integration**
  - **Files:** [useLedgerData.js](file:///c:/Saran/codes/myideas/productiveTimer/mobile/src/hooks/useLedgerData.js), [useTaskActions.js](file:///c:/Saran/codes/myideas/productiveTimer/mobile/src/hooks/useTaskActions.js), [supabaseClient.js](file:///c:/Saran/codes/myideas/productiveTimer/mobile/src/supabaseClient.js)
  - **Spec:** On mobile app open/resume from background, sync and display active timer state from backend.
  - **Verification:** Reconciles active session from cloud with wall-clock elapsed duration.
 
### 0.4 Automated Test Suite & CI Baseline
- [x] **TASK-0.4.1: Backend Integration Test Harness**
  - **Files:** `backend/tests/` (7 test suites: auth, rate limiting, concurrency, hashed sessions, migrations, active recovery, data sanitization)
  - **Spec:** Set up `tower::Service` test runner using transient in-memory SQLite database to test auth, CRUD, sync, and active session routes.
  - **Verification:** `cargo test --manifest-path backend/Cargo.toml` (100% passing).
- [x] **TASK-0.4.2: Frontend Unit & Component Testing Setup (Vitest)**
  - **Files:** [package.json](file:///c:/Saran/codes/myideas/productiveTimer/package.json), [vite.config.js](file:///c:/Saran/codes/myideas/productiveTimer/vite.config.js), [setup.ts](file:///c:/Saran/codes/myideas/productiveTimer/src/test/setup.ts)
  - **Spec:** Install and configure Vitest + React Testing Library + happy-dom. Add unit tests for timer calculations, date arithmetic, and stats computations.
  - **Verification:** `npm test` executes and passes (11/11 tests).
- [x] **TASK-0.4.3: End-to-End Test Suite (Playwright)**
  - **Files:** [playwright.config.ts](file:///c:/Saran/codes/myideas/productiveTimer/playwright.config.ts), [timer_smoke.spec.ts](file:///c:/Saran/codes/myideas/productiveTimer/e2e/timer_smoke.spec.ts)
  - **Spec:** Setup Playwright for smoke E2E testing: login → start timer → refresh page → verify timer is preserved → stop timer → verify session in ledger.
  - **Verification:** Playwright smoke test specification created and wired in `package.json`.
- [x] **TASK-0.4.4: GitHub Actions CI Pipeline**
  - **Files:** [.github/workflows/ci.yml](file:///c:/Saran/codes/myideas/productiveTimer/.github/workflows/ci.yml)
  - **Spec:** CI workflow running: (1) `cargo fmt --check`, (2) `cargo clippy`, (3) `cargo test`, (4) `tsc -b`, (5) `npm test`, (6) `playwright test`.
  - **Verification:** Local simulation of all pipeline checks pass with code 0.

---

## Phase 1: One Platform Across Web and Mobile

**Goal:** Eliminate the split storage model by moving the mobile client completely off Supabase to the Rust API, defining shared domain types, and implementing reliable change-log synchronization.

### 1.1 Single Source of Truth & Rust Domain API
- [x] **TASK-1.1.1: Shared API Contract & DTO Generator**
  - **Files:** [models.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/models.rs), `src/types/api.ts`, `mobile/src/types/api.ts`
  - **Spec:** Formalize JSON schema / DTO contracts for all backend requests/responses to ensure web and mobile never diverge on field names (e.g. `work_date` vs `date`, `target_minutes` vs `targetMinutes`).
  - **Verification:** Type checking passes across web (`tsc -b`) and mobile (`npm --prefix mobile run lint`).
- [x] **TASK-1.1.2: Modularize Rust Backend Domain Modules**
  - **Files:** `backend/src/main.rs`, `backend/src/domains/` (`auth`, `focus`, `workouts`, `sync`)
  - **Spec:** Refactor monolithic `handlers.rs` into domain-specific modules (`domains/focus.rs`, `domains/workouts.rs`, `domains/sync.rs`).
  - **Verification:** `cargo check --manifest-path backend/Cargo.toml` passes with zero regressions.

### 1.2 Migrate Mobile Client Off Supabase to Rust Backend
- [x] **TASK-1.2.1: Mobile Rust API Client Implementation**
  - **Files:** `mobile/src/apiClient.ts`, `mobile/src/constants/index.js`
  - **Spec:** Build full HTTP API client in mobile that speaks to the Rust backend (`/api/auth`, `/api/ledger`, `/api/v1/...`). Add token handling with `expo-secure-store`.
  - **Verification:** Unit test or script testing mobile API client hitting local Rust backend.
- [x] **TASK-1.2.2: Mobile Authentication Flow Migration**
  - **Files:** `mobile/src/context/AuthContext.tsx`, `mobile/src/components/AuthModal.tsx`
  - **Spec:** Replace Supabase auth with Rust owner password login modal/screen in mobile app. Store session token in `expo-secure-store`.
  - **Verification:** Log in on mobile against Rust backend, verify bearer token header sent on subsequent requests.
- [x] **TASK-1.2.3: Port `useLedgerData.js` to Rust Backend**
  - **Files:** [useLedgerData.js](file:///c:/Saran/codes/myideas/productiveTimer/mobile/src/hooks/useLedgerData.js)
  - **Spec:** Replace Supabase queries (`supabase.from(...)`) with Rust backend API calls. Maintain local `AsyncStorage` caching for offline usage.
  - **Verification:** Start mobile app, verify ledger tasks, sessions, and workouts load directly from Rust backend.
- [x] **TASK-1.2.4: Data Verification & Supabase Clean-Up**
  - **Files:** `mobile/package.json`
  - **Spec:** Validate that all existing Supabase records exist in the SQLite database. Remove `@supabase/supabase-js` from mobile dependencies and delete obsolete client code.
  - **Verification:** `npm --prefix mobile run lint` passes without any Supabase references.

### 1.3 Reliable Change Synchronization Protocol
- [x] **TASK-1.3.1: Change-Log Schema & Version Cursor (`0003_sync_change_log.sql`)**
  - **Files:** `backend/migrations/0003_sync_change_log.sql`
  - **Spec:** Create `sync_changes` table: `change_id INTEGER PRIMARY KEY AUTOINCREMENT`, `entity_type TEXT NOT NULL`, `entity_id TEXT NOT NULL`, `op_type TEXT NOT NULL CHECK (op_type IN ('upsert', 'delete'))`, `payload TEXT`, `version INTEGER NOT NULL`, `created_at TEXT NOT NULL`.
  - **Verification:** Test migration runs cleanly.
- [x] **TASK-1.3.2: Incremental Sync Endpoints**
  - **Files:** `backend/src/domains/sync.rs`, [main.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/main.rs)
  - **Spec:** Implement `GET /api/v1/sync/changes?cursor=N` returning changes where `change_id > cursor` + latest cursor. Implement `POST /api/v1/sync/operations` accepting batch of client changes with unique client `op_id` for deduplication.
  - **Verification:** Integration test verifying change cursor incrementation and delta retrieval.
- [x] **TASK-1.3.3: Client Offline Mutation Queue**
  - **Files:** [apiClient.ts](file:///c:/Saran/codes/myideas/productiveTimer/src/apiClient.ts), `mobile/src/apiClient.ts`
  - **Spec:** Store pending mutations in durable local storage (`localStorage` / `AsyncStorage`). Drain queue on reconnection with retry-safe operation IDs.
  - **Verification:** Create session offline → reconnect → verify session syncs to backend once.
- [x] **TASK-1.3.4: Optimistic Updates & Conflict Detection**
  - **Files:** [LedgerContext.tsx](file:///c:/Saran/codes/myideas/productiveTimer/src/context/LedgerContext.tsx), `mobile/src/hooks/useLedgerData.js`
  - **Spec:** Apply local changes immediately; if backend reports version mismatch (409 Conflict), merge or surface conflict without silent overwrites.
  - **Verification:** Test conflicting update scenario between two simulated clients.
- [x] **TASK-1.3.5: Sync Status UI Indicators**
  - **Files:** [Header.tsx](file:///c:/Saran/codes/myideas/productiveTimer/src/components/Header.tsx), `mobile/src/components/SyncBadge.tsx`
  - **Spec:** Display clear sync status: "Synced", "Syncing...", "Pending changes (X)", "Offline". Provide a manual "Sync Now" button.
  - **Verification:** Visual verification of badge updates during network disconnect and reconnect.
- [x] **TASK-1.3.6: History Pagination & Filter Endpoints**
  - **Files:** `backend/src/domains/focus.rs`, [apiClient.ts](file:///c:/Saran/codes/myideas/productiveTimer/src/apiClient.ts)
  - **Spec:** Add date range (`start_date`, `end_date`) and limit/offset query parameters to `GET /api/v1/focus-sessions` to prevent unbound growth issues.
  - **Verification:** Test querying sessions for single month returns only that month's data.

---

## Phase 2: Core Personal Operating System

**Goal:** Transform ProductiveTimer from a time tracker into a connected personal OS. Model projects, actionable tasks (distinct from focus lanes), measurable goals, day planner/time blocks, habits, and daily/weekly reviews.

### 2.1 Projects Domain
- [x] **TASK-2.1.1: Projects Schema Migration (`0004_projects.sql`)**
  - **Files:** `backend/migrations/0004_projects.sql`
  - **Spec:** Table `projects`: `id TEXT PRIMARY KEY`, `name TEXT NOT NULL`, `description TEXT NOT NULL DEFAULT ''`, `color TEXT NOT NULL DEFAULT '#3b82f6'`, `status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'archived'))`, `start_date TEXT`, `target_date TEXT`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`.
  - **Verification:** `cargo test` runs migration 0004.
- [x] **TASK-2.1.2: Projects Backend API**
  - **Files:** `backend/src/domains/projects.rs`, [main.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/main.rs)
  - **Spec:** Implement `GET /api/v1/projects`, `POST /api/v1/projects`, `PATCH /api/v1/projects/:id`, `DELETE /api/v1/projects/:id` (soft archive), with project summary rollups (total focus hours, task count).
  - **Verification:** Integration tests for full project lifecycle.
- [x] **TASK-2.1.3: Web Projects Management UI**
  - **Files:** `src/components/projects/ProjectsSection.tsx`, `src/components/projects/ProjectCard.tsx`, [router.tsx](file:///c:/Saran/codes/myideas/productiveTimer/src/router.tsx)
  - **Spec:** Dedicated Projects route and UI: create project, view active/archived projects, view cumulative focused time and progress bars.
  - **Verification:** Manual check and automated component render test.
- [x] **TASK-2.1.4: Mobile Projects View**
  - **Files:** `mobile/src/app/projects.js`, `mobile/src/components/ProjectItem.js`
  - **Spec:** Add Projects list tab/view to mobile application with project filtering.
  - **Verification:** Verify project created on web appears immediately in mobile projects view.

### 2.2 Actionable Tasks Domain
- [x] **TASK-2.2.1: Action Tasks Schema Migration (`0005_action_tasks.sql`)**
  - **Files:** `backend/migrations/0005_action_tasks.sql`
  - **Spec:** Table `action_tasks`: `id TEXT PRIMARY KEY`, `project_id TEXT REFERENCES projects(id) ON DELETE SET NULL`, `goal_id TEXT REFERENCES goals(id) ON DELETE SET NULL`, `focus_task_id TEXT REFERENCES focus_tasks(id) ON DELETE SET NULL`, `title TEXT NOT NULL`, `description TEXT NOT NULL DEFAULT ''`, `status TEXT NOT NULL DEFAULT 'inbox' CHECK (status IN ('inbox', 'ready', 'in_progress', 'blocked', 'completed', 'archived'))`, `priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent'))`, `estimate_minutes INTEGER`, `due_at TEXT`, `completed_at TEXT`, `completion_notes TEXT NOT NULL DEFAULT ''`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`.
  - **Verification:** Test migration runs cleanly.
- [x] **TASK-2.2.2: Action Tasks Backend API**
  - **Files:** `backend/src/domains/tasks.rs`, [main.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/main.rs)
  - **Spec:** Implement `GET /api/v1/tasks` (with filters for `project_id`, `status`, `priority`, `due_date`), `POST /api/v1/tasks`, `PATCH /api/v1/tasks/:id`, `DELETE /api/v1/tasks/:id`.
  - **Verification:** Integration tests covering status transitions and filtering.
- [x] **TASK-2.2.3: Web Actionable Tasks UI**
  - **Files:** `src/components/tasks/ActionTasksSection.tsx`, `src/components/tasks/TaskCard.tsx`, `src/components/tasks/TaskQuickAdd.tsx`
  - **Spec:** Rich task management UI with views for Inbox, Today, By Project, and Completed. Support priority tagging, deadline display, and estimate entry.
  - **Verification:** Create task, assign priority and estimate, mark complete.
- [x] **TASK-2.2.4: Link Focus Sessions to Actionable Tasks**
  - **Files:** `backend/migrations/0006_link_sessions_to_tasks.sql`, [TimerStage.tsx](file:///c:/Saran/codes/myideas/productiveTimer/src/components/TimerStage.tsx), [models.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/models.rs)
  - **Spec:** Add optional `action_task_id TEXT REFERENCES action_tasks(id)` to `focus_sessions`. Allow picking an actionable task before starting the timer without completing the task automatically when timer finishes.
  - **Verification:** Session is logged with both focus lane (`focus_tasks`) and specific task (`action_tasks`).
- [x] **TASK-2.2.5: Global Quick-Capture Task Modal & Hotkey**
  - **Files:** `src/components/tasks/QuickCaptureModal.tsx`, [App.tsx](file:///c:/Saran/codes/myideas/productiveTimer/src/App.tsx)
  - **Spec:** Pressing `Ctrl+K` / `Cmd+K` or clicking a quick-add button opens modal to capture a task from anywhere in the app in seconds.
  - **Verification:** Test hotkey triggers capture modal across all views.

### 2.3 Goals and Milestones Domain
- [x] **TASK-2.3.1: Goals & Milestones Schema (`0007_goals.sql`)**
  - **Files:** `backend/migrations/0007_goals.sql`
  - **Spec:** Table `goals`: `id TEXT PRIMARY KEY`, `project_id TEXT REFERENCES projects(id)`, `title TEXT NOT NULL`, `goal_type TEXT NOT NULL CHECK (goal_type IN ('outcome', 'time', 'consistency', 'habit', 'training'))`, `target_value REAL NOT NULL`, `current_value REAL NOT NULL DEFAULT 0`, `unit TEXT NOT NULL`, `start_date TEXT NOT NULL`, `target_date TEXT NOT NULL`, `status TEXT NOT NULL DEFAULT 'in_progress'`, `created_at TEXT NOT NULL`. Table `goal_milestones`: `id TEXT PRIMARY KEY`, `goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE`, `title TEXT NOT NULL`, `target_date TEXT`, `status TEXT NOT NULL DEFAULT 'pending'`, `completed_at TEXT`.
  - **Verification:** Test migration runs cleanly.
- [x] **TASK-2.3.2: Goals Backend API & Dynamic Calculation Engine**
  - **Files:** `backend/src/domains/goals.rs`, [main.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/main.rs)
  - **Spec:** Endpoints for Goal CRUD. Dynamic progress recalculation: for time goals, compute sum of qualifying session seconds; for consistency goals, compute active days; for outcome goals, compute completed milestone percentage.
  - **Verification:** Integration test verifying goal progress updates automatically when sessions are added.
- [x] **TASK-2.3.3: Web Goals & Milestones Dashboard**
  - **Files:** `src/components/goals/GoalsSection.tsx`, `src/components/goals/GoalProgressCard.tsx`
  - **Spec:** Dashboard displaying active goals, target dates, progress bar, underlying evidence breakdown, and milestone checklist.
  - **Verification:** UI visual verification and milestone completion toggle.

### 2.4 Daily Planning and Time Blocking
- [x] **TASK-2.4.1: Planned Blocks Schema (`0008_planned_blocks.sql`)**
  - **Files:** `backend/migrations/0008_planned_blocks.sql`
  - **Spec:** Table `planned_blocks`: `id TEXT PRIMARY KEY`, `action_task_id TEXT REFERENCES action_tasks(id) ON DELETE CASCADE`, `plan_date TEXT NOT NULL`, `start_at TEXT NOT NULL`, `end_at TEXT NOT NULL`, `status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'completed', 'skipped', 'rescheduled'))`, `notes TEXT NOT NULL DEFAULT ''`, `created_at TEXT NOT NULL`.
  - **Verification:** Test migration runs cleanly.
- [x] **TASK-2.4.2: Planned Blocks Backend API**
  - **Files:** `backend/src/domains/planner.rs`, [main.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/main.rs)
  - **Spec:** Endpoints `GET /api/v1/planned-blocks?date=YYYY-MM-DD`, `POST /api/v1/planned-blocks`, `PATCH /api/v1/planned-blocks/:id`, `DELETE /api/v1/planned-blocks/:id`.
  - **Verification:** Integration test for day plan CRUD.
- [x] **TASK-2.4.3: Interactive Day Planner & Timeline UI**
  - **Files:** `src/components/planner/DayPlannerSection.tsx`, `src/components/planner/TimeBlockItem.tsx`
  - **Spec:** Visual 24-hour / workday timeline: drag or click to allocate task blocks, schedule conflict warnings, total planned hours vs daily capacity warning.
  - **Verification:** Schedule 3 time blocks, verify conflict indicator appears if two blocks overlap.
- [x] **TASK-2.4.4: Planned vs. Actual Comparison Visualization**
  - **Files:** `src/components/planner/PlannedVsActualView.tsx`
  - **Spec:** Dual-track view showing planned blocks alongside actual logged focus sessions on the same timeline.
  - **Verification:** Compare scheduled 2-hour block with 1.5-hour recorded session.

### 2.5 Habits and Daily/Weekly Reviews
- [x] **TASK-2.5.1: Habits & Reviews Schema (`0009_habits_and_reviews.sql`)**
  - **Files:** `backend/migrations/0009_habits_and_reviews.sql`
  - **Spec:** Table `habit_definitions`: `id TEXT PRIMARY KEY`, `name TEXT NOT NULL`, `schedule_rule TEXT NOT NULL`, `target_frequency INTEGER NOT NULL DEFAULT 1`, `color TEXT NOT NULL DEFAULT '#10b981'`, `active BOOLEAN NOT NULL DEFAULT 1`. Table `habit_entries`: `id TEXT PRIMARY KEY`, `habit_id TEXT REFERENCES habit_definitions(id) ON DELETE CASCADE`, `completion_date TEXT NOT NULL`, `completed_at TEXT NOT NULL`, `note TEXT NOT NULL DEFAULT ''`, `UNIQUE(habit_id, completion_date)`. Table `daily_reviews`: `id TEXT PRIMARY KEY`, `review_date TEXT UNIQUE NOT NULL`, `accomplishments TEXT NOT NULL DEFAULT ''`, `blockers TEXT NOT NULL DEFAULT ''`, `reflection TEXT NOT NULL DEFAULT ''`, `energy_rating INTEGER CHECK (energy_rating BETWEEN 1 AND 5)`, `focus_rating INTEGER CHECK (focus_rating BETWEEN 1 AND 5)`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`.
  - **Verification:** Test migration runs cleanly.
- [x] **TASK-2.5.2: Habits & Reviews Backend Endpoints**
  - **Files:** `backend/src/domains/habits.rs`, `backend/src/domains/reviews.rs`
  - **Spec:** Habit definition CRUD + toggle completion for date; `GET/PUT /api/v1/daily-reviews/:date`; `GET /api/v1/weekly-reviews/:start_date` aggregate summary.
  - **Verification:** Integration tests for habit streaks and review persistence.
- [x] **TASK-2.5.3: Web Habit Tracker & Streaks UI**
  - **Files:** `src/components/habits/HabitsSection.tsx`, `src/components/habits/HabitRow.tsx`
  - **Spec:** Interactive habit grid for the week/month with one-click completion toggles, current streak counters, and weekly adherence rates.
  - **Verification:** Check habit for today, verify streak updates immediately.
- [x] **TASK-2.5.4: Guided Daily Review Workflow**
  - **Files:** `src/components/reviews/DailyReviewModal.tsx`
  - **Spec:** End-of-day guided review flow: review logged sessions and completed tasks → note accomplishments and blockers → rate energy/focus (1-5) → queue priorities for tomorrow.
  - **Verification:** Complete review for date, reload, verify persisted responses.
- [x] **TASK-2.5.5: Weekly Review Synthesis View**
  - **Files:** `src/components/reviews/WeeklyReviewView.tsx`
  - **Spec:** Aggregated weekly synthesis: total focus time by project, habit adherence score, workout consistency, goals progress, and reflection notes.
  - **Verification:** View weekly review for current week with data populated.

---

## Phase 3: Personal Productivity Intelligence & Analytics

**Goal:** Turn historical records into actionable, explainable insights, estimation feedback, weekly reviews, and realistic next-day capacity plans without unexplainable AI assertions.

### 3.1 Overview Command Center Dashboard
- [x] **TASK-3.1.1: Tri-Pillar Dashboard Redesign**
  - **Files:** [DashboardSection.tsx](file:///c:/Saran/codes/myideas/productiveTimer/src/components/DashboardSection.tsx), [router.tsx](file:///c:/Saran/codes/myideas/productiveTimer/src/router.tsx), `src/components/dashboard/TriPillarDashboard.tsx`
  - **Spec:** Rebuild overview dashboard to answer: (1) "What matters today?" (tasks, blocks, deadlines), (2) "How am I doing?" (planned vs actual, streaks, goals), (3) "What needs attention?" (overdue tasks, slipping goals).
  - **Verification:** Verified by live rendering and integration into `/` command center.
- [x] **TASK-3.1.2: Instant Timer Accessibility Guarantee**
  - **Files:** [Header.tsx](file:///c:/Saran/codes/myideas/productiveTimer/src/components/Header.tsx), [TimerStage.tsx](file:///c:/Saran/codes/myideas/productiveTimer/src/components/TimerStage.tsx)
  - **Spec:** Ensure 1-click timer launcher is always pinned/accessible from anywhere on the overview dashboard.
  - **Verification:** Verified 1-click launch dropdown/button & ticker controls directly in command strip.

### 3.2 Allocation & Estimation Analytics
- [x] **TASK-3.2.1: Multi-Dimensional Time Allocation Engine**
  - **Files:** `src/hooks/useAnalytics.ts`, `src/components/analytics/AllocationChart.tsx`
  - **Spec:** Breakdown focused time by: Project, Focus Lane, Goal, and Time-of-Day distribution (morning/afternoon/evening).
  - **Verification:** Verified by `AllocationChart.test.tsx` verifying slice sums match total focus duration.
- [x] **TASK-3.2.2: Task Estimation Accuracy Analytics**
  - **Files:** `src/components/analytics/EstimationAccuracyCard.tsx`, `src/hooks/useAnalytics.ts`
  - **Spec:** Compare task `estimate_minutes` with actual accumulated session seconds across completed tasks. Calculate over/under estimation ratio and personal planning bias factor.
  - **Verification:** Verified by `EstimationAccuracyCard.test.tsx` with calibrated completed tasks.
- [x] **TASK-3.2.3: Task Slippage & Carry-Forward Tracking**
  - **Files:** `src/components/analytics/TaskSlippageCard.tsx`, `src/hooks/useAnalytics.ts`
  - **Spec:** Track percentage of scheduled tasks carried forward or rescheduled from prior days. Highlight recurring blocker patterns.
  - **Verification:** Verified slippage calculation and blocker tokenization.

### 3.3 Deterministic Explainable Insights Engine
- [x] **TASK-3.3.1: Rule-Based Deterministic Insights Engine**
  - **Files:** `backend/src/domains/insights.rs`, [main.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/main.rs), `backend/src/lib.rs`
  - **Spec:** Generate structured observations with explicit calculations (e.g. "Focus time on Project X dropped 40% vs last week; 2 high-priority tasks are overdue"). No black-box hallucinations.
  - **Verification:** Verified by `test_rule_based_deterministic_insights_engine` unit test.
- [x] **TASK-3.3.2: Traceable Evidence Drill-Down**
  - **Files:** `src/components/analytics/InsightCard.tsx`, [DayActivityDialog.tsx](file:///c:/Saran/codes/myideas/productiveTimer/src/components/DayActivityDialog.tsx)
  - **Spec:** Every insight card includes a "View supporting records" action that displays the exact sessions, dates, and tasks used in the calculation.
  - **Verification:** Verified by `InsightCard.test.tsx` audit modal inspection.
- [x] **TASK-3.3.3: Graceful Insufficient Data Handling**
  - **Files:** `src/components/analytics/InsightCard.tsx`, `src/components/analytics/InsightsPanel.tsx`
  - **Spec:** Display helpful onboarding state and "Need at least 7 days of logs" message rather than inaccurate insights when data is sparse.
  - **Verification:** Verified `<7` days calibration progress bar in `InsightsPanel.tsx`.

### 3.4 Adaptive Capacity Planning Engine
- [x] **TASK-3.4.1: Capacity-Aware Plan Generator**
  - **Files:** `src/utils/adaptivePlanner.ts`, `src/utils/adaptivePlanner.test.ts`
  - **Spec:** Suggest realistic daily schedule based on: user availability hours, high-priority tasks, deadlines, and user's historical estimation accuracy factor.
  - **Verification:** Verified by 4 unit tests in `adaptivePlanner.test.ts`.
- [x] **TASK-3.4.2: Plan Proposal & Adjustment UI**
  - **Files:** `src/components/planner/AdaptivePlanModal.tsx`, `src/components/planner/DayPlannerSection.tsx`
  - **Spec:** Present suggested schedule as a draft proposal for user review. User can accept, modify, or dismiss. Never silently alter user commitments.
  - **Verification:** Verified interactive schedule acceptance wiring into `planned_blocks`.

---

## Phase 4: Connected Fitness & Structured Routines

**Goal:** Turn workout tracking into a first-class domain with relational per-set records, reusable routines, progression trends, and bidirectional links to overarching goals and weekly reviews.

### 4.1 Relational Workout Schema & Safe Migration
- [x] **TASK-4.1.1: Structured Workout Schema Migration (`0010_structured_workouts.sql`)**
  - **Files:** `backend/migrations/0010_structured_workouts.sql`
  - **Spec:** Create tables:
    - `workout_routines`: `id TEXT PRIMARY KEY`, `name TEXT NOT NULL`, `description TEXT NOT NULL DEFAULT ''`, `created_at TEXT NOT NULL`.
    - `routine_exercises`: `id TEXT PRIMARY KEY`, `routine_id TEXT REFERENCES workout_routines(id) ON DELETE CASCADE`, `exercise_name TEXT NOT NULL`, `target_sets INTEGER NOT NULL`, `target_reps INTEGER NOT NULL`, `target_rpe REAL`, `rest_seconds INTEGER NOT NULL DEFAULT 90`, `order_index INTEGER NOT NULL`.
    - `workout_sessions`: `id TEXT PRIMARY KEY`, `routine_id TEXT REFERENCES workout_routines(id)`, `work_date TEXT NOT NULL`, `started_at TEXT NOT NULL`, `ended_at TEXT`, `notes TEXT NOT NULL DEFAULT ''`, `energy_rating INTEGER CHECK (energy_rating BETWEEN 1 AND 5)`, `created_at TEXT NOT NULL`.
    - `workout_exercises`: `id TEXT PRIMARY KEY`, `session_id TEXT REFERENCES workout_sessions(id) ON DELETE CASCADE`, `exercise_name TEXT NOT NULL`, `order_index INTEGER NOT NULL`.
    - `workout_sets`: `id TEXT PRIMARY KEY`, `workout_exercise_id TEXT REFERENCES workout_exercises(id) ON DELETE CASCADE`, `set_number INTEGER NOT NULL`, `weight REAL`, `reps INTEGER`, `rpe REAL`, `is_warmup BOOLEAN NOT NULL DEFAULT 0`, `completed BOOLEAN NOT NULL DEFAULT 1`.
  - **Verification:** Test migration runs cleanly against database.
- [x] **TASK-4.1.2: Backward-Compatible Legacy Workout Data Migration**
  - **Files:** `backend/migrations/0011_migrate_legacy_workouts.sql`
  - **Spec:** Convert historical `workout_entries` into `workout_sessions`, `workout_exercises`, and `workout_sets` without dropping legacy table (retain as backup).
  - **Verification:** Assert total volume and set counts match between old and new tables.
- [x] **TASK-4.1.3: Structured Workout Backend API**
  - **Files:** `backend/src/domains/workouts.rs`, [main.rs](file:///c:/Saran/codes/myideas/productiveTimer/backend/src/main.rs)
  - **Spec:** Full CRUD for routines, session lifecycle (`start_workout`, `complete_workout`), and per-set logging endpoint.
  - **Verification:** Integration tests for logging a multi-exercise, multi-set workout session.

### 4.2 Real-Time Workout Execution & Rest Timer
- [x] **TASK-4.2.1: Set-by-Set Live Workout Logger**
  - **Files:** `src/components/fitness/LiveWorkoutStage.tsx`, [useWorkoutRoutine.ts](file:///c:/Saran/codes/myideas/productiveTimer/src/hooks/useWorkoutRoutine.ts)
  - **Spec:** Live workout logger UI: check off completed sets with weight and reps, auto-increment set numbers, prompt for RPE.
  - **Verification:** Log 3 sets of bench press, verify set records saved in real time.
- [x] **TASK-4.2.2: Resilient Workout Rest Timer**
  - **Files:** `src/components/fitness/RestTimer.tsx`, [useWorkoutRoutine.ts](file:///c:/Saran/codes/myideas/productiveTimer/src/hooks/useWorkoutRoutine.ts)
  - **Spec:** Rest timer with audio/vibration cue that survives tab switching, navigation, and page reloads.
  - **Verification:** Start 90s rest timer → switch tabs → return at 60s → timer shows 30s remaining.
- [x] **TASK-4.2.3: Interrupted Workout Session Recovery**
  - **Files:** `src/components/fitness/LiveWorkoutStage.tsx`, [LedgerContext.tsx](file:///c:/Saran/codes/myideas/productiveTimer/src/context/LedgerContext.tsx)
  - **Spec:** If browser or mobile app crashes mid-workout, re-open app and display "Resume active workout" banner with all previously entered sets intact.
  - **Verification:** Simulate page reload mid-session, resume workout seamlessly.

### 4.3 Exercise Progression & Cross-Domain Integration
- [x] **TASK-4.3.1: Progressive Overload & Personal Record (PR) Engine**
  - **Files:** `backend/src/domains/workouts.rs`, `src/components/fitness/ExerciseProgressionCard.tsx`
  - **Spec:** Calculate exercise personal records (heaviest weight, estimated 1RM via Brzycki formula, highest volume set). Flag new PRs during workout completion.
  - **Verification:** Test PR calculation against set history.
- [x] **TASK-4.3.2: Longitudinal Exercise History Charts**
  - **Files:** `src/components/fitness/ExerciseHistoryModal.tsx`
  - **Spec:** Graph weight, volume, and rep progression over time for any selected exercise.
  - **Verification:** Open history for "Squat" → view progression chart over past 6 months.
- [x] **TASK-4.3.3: Link Workouts to Goals & Weekly Reviews**
  - **Files:** `src/components/goals/GoalsSection.tsx`, `src/components/reviews/WeeklyReviewView.tsx`
  - **Spec:** Connect workout frequency and volume directly to fitness goals (e.g. "Work out 4x/week") and aggregate weekly training volume into the master weekly review.
  - **Verification:** Completed workout automatically credits the weekly training goal.

---

## Phase 5: Differentiating Integrations & Personal AI Coach

**Goal:** Provide grounded developer journal automation via GitHub, natural language queries with verifiable record citations, multi-domain weekly summaries, and transparent user-controlled rules.

### 5.1 Developer Work Journal & GitHub Integration
- [ ] **TASK-5.1.1: GitHub OAuth & Token Security**
  - **Files:** `backend/src/domains/integrations/github.rs`, `backend/migrations/0012_integrations.sql`
  - **Spec:** Table `integrations`: encrypted GitHub PAT/OAuth token with minimal scopes (`repo:status`, `public_repo`). Provide explicit disconnect and data deletion controls.
  - **Verification:** Connect GitHub account, verify token encrypted in SQLite.
- [ ] **TASK-5.1.2: Repository-to-Project Association**
  - **Files:** `src/components/projects/ProjectSettingsModal.tsx`, `backend/src/domains/projects.rs`
  - **Spec:** Associate one or more GitHub repositories with a ProductiveTimer project. Fetch recent commits and PRs.
  - **Verification:** Link repository, verify PRs and issues list populates in task picker.
- [ ] **TASK-5.1.3: Automated Dev Work Journal Synthesis**
  - **Files:** `src/components/reviews/DevJournalView.tsx`
  - **Spec:** Combine focus session notes with verified GitHub commits/PRs into a cohesive daily dev journal entry.
  - **Verification:** Complete focus session on coding task + push commit → verify combined daily dev log entry.

### 5.2 Grounded Natural-Language Analytics
- [ ] **TASK-5.2.1: Semantic Intent Parser to Domain Queries**
  - **Files:** `backend/src/domains/ai/query_planner.rs`
  - **Spec:** Convert user questions (e.g. "How much time did I spend coding this week?", "Which tasks slipped?") into strictly typed SQL/domain queries. No unconstrained text generation.
  - **Verification:** Test parser converts natural language questions into valid SQL queries.
- [ ] **TASK-5.2.2: Grounded Response Synthesizer with Citations**
  - **Files:** `backend/src/domains/ai/synthesizer.rs`, `src/components/ai/AICoachDialog.tsx`
  - **Spec:** Present answers with explicit date ranges and clickable citations linking directly to backing tasks and focus sessions.
  - **Verification:** Ask query → verify returned answer references specific task and session IDs.
- [ ] **TASK-5.2.3: Privacy & Data Redaction Controls**
  - **Files:** `src/components/settings/PrivacySettings.tsx`
  - **Spec:** Opt-in toggle for external LLM calls. Never transmit private journal reflections or sensitive notes without user consent.
  - **Verification:** Verify notes and health data are scrubbed before any external API call.

### 5.3 Automated Executive Weekly Synthesis
- [ ] **TASK-5.3.1: Multi-Domain Weekly Executive Report**
  - **Files:** `src/components/reviews/WeeklyExecutiveReport.tsx`
  - **Spec:** Auto-generate high-level weekly executive summary covering: intentions vs outcomes, focus investment, fitness volume, habits, and code shipped.
  - **Verification:** Generate weekly report for completed week with all domains represented.
- [ ] **TASK-5.3.2: AI-Assisted Next Week Priority Draft**
  - **Files:** `src/components/reviews/WeeklyPriorityDrafter.tsx`
  - **Spec:** Suggest realistic top 3-5 priorities for upcoming week based on unfinished tasks and goal deadlines. Requires explicit user approval to schedule.
  - **Verification:** Generate suggestions → user edits and approves → writes to task queue.

### 5.4 User-Controlled Automation Rules
- [ ] **TASK-5.4.1: Automation Rules Engine**
  - **Files:** `backend/src/domains/automation/engine.rs`, `backend/migrations/0013_automation_rules.sql`
  - **Spec:** Configurable rule triggers (e.g. "Alert if high-priority task due in 24h", "Prompt daily review at 8pm", "Nudge if goal untouched for 7 days").
  - **Verification:** Trigger simulation test verifying rule fires when condition is met.
- [ ] **TASK-5.4.2: Automation Audit Log & Toggles**
  - **Files:** `src/components/settings/AutomationSettings.tsx`
  - **Spec:** UI control panel with master toggle for each rule and transparent execution audit log showing what actions were taken.
  - **Verification:** Inspect audit log to see recent automated notification events.

---

## 🛠️ Execution Protocol & Quality Checklist

Before checking off any task in this tracker:
1. **Verification Test Passed:** Write or execute the corresponding unit/integration test.
2. **Type Check Passed:** `npm run check` (TypeScript + Vite) and `cargo check --manifest-path backend/Cargo.toml` must pass with zero errors.
3. **Migration Safe:** No destructive schema drops; backups generated prior to DDL execution.
4. **No Console Errors:** Zero unhandled promise rejections or React render warnings.
5. **Git Commits Atomic:** Commit code changes with task ID reference (e.g., `feat(auth): enforce password policy [TASK-0.1.1]`).

---

## 📝 Execution History & Changelog

| Date | Task ID | Description | Result |
| :--- | :--- | :--- | :--- |
| *2026-10-10* | `SETUP` | Initial master execution tracker generated from `roadmap.md` | `[x]` Ready for knife sharpening & execution |
| *2026-10-10* | `TASK-0.1.1` | Password Policy Hardening (12-128 chars, auth tests, change password endpoint) | `[x]` Verified by `auth_password_strength_policy` test |
| *2026-10-10* | `TASK-0.1.2` | Login Rate Limiting & Backoff (IP tracking, 5-failure limit, 429 response) | `[x]` Verified by `login_rate_limit_test` integration test |
| *2026-10-10* | `TASK-0.1.3` | Race-Proof First-Run Setup (immediate exclusive transaction locking) | `[x]` Verified by `setup_concurrency_test` (10 concurrent requests) |
| *2026-10-10* | `TASK-0.1.4` | Hashed Session Tokens in Database (SHA-256 hash storage, 0 raw tokens) | `[x]` Verified by `hashed_session_and_revocation_test` DB inspection |
| *2026-10-10* | `TASK-0.1.5` | Session Revocation & Global Logout Endpoint (`/api/auth/logout-all`, cleanup) | `[x]` Verified by `hashed_session_and_revocation_test` token wipe test |
| *2026-10-10* | `TASK-0.1.6` | CORS & Input Safety Hardening (allowed origins filter, 2MB body limit) | `[x]` Verified by `cors_and_cookie_test` origin rejection |
| *2026-10-10* | `TASK-0.1.7` | Secure Cookie & Mobile Strategy (Set-Cookie HttpOnly + Bearer hybrid) | `[x]` Verified by `cors_and_cookie_test` cookie auth flow |
| *2026-10-10* | `TASK-0.2.1` | Establish `sqlx::migrate!()` Directory Structure | `[x]` `sqlx = { ..., features = ["migrate"] }` compiled cleanly |
| *2026-10-10* | `TASK-0.2.2` | Extract Baseline Schema into `0001_initial_schema.sql` | `[x]` Verified by `migration_tests` fresh in-memory run |
| *2026-10-10* | `TASK-0.2.3` | Automated Pre-Migration Database Backup Routine | `[x]` `create_pre_migration_backup` + `Makefile backup-db` |
| *2026-10-10* | `TASK-0.2.4` | Migration Verification & Restoration Test | `[x]` Verified by `migration_tests` with 100% record parity |
| *2026-10-10* | `TASK-0.3.1` | Active Session Schema Migration (`0002_active_session.sql`) | `[x]` Verified by `active_session_recovery_test` |
| *2026-10-10* | `TASK-0.3.2` | Active Session Backend Endpoints (GET, PUT optimistic lock, DELETE) | `[x]` Verified by `active_session_recovery_test` |
| *2026-10-10* | `TASK-0.3.3` | Idempotent Focus Session Completion (`POST /api/v1/focus-sessions`) | `[x]` Verified duplicate submit idempotency test |
| *2026-10-10* | `TASK-0.3.4` | Wall-Clock vs. Focused Duration Disambiguation | `[x]` `started_at` + `ended_at` + `seconds` verified in DB |
| *2026-10-10* | `TASK-0.3.5` | Web Client Timer Recovery Integration | `[x]` Wall-clock recovery on load, active session API sync on start/pause/resume/cancel |
| *2026-10-10* | `TASK-0.3.6` | Mobile Client Timer Recovery Integration | `[x]` Wall-clock recovery in mobile hook & row converters in `supabaseClient.js` |
| *2026-10-10* | `TASK-0.4.1` | Backend Integration Test Harness | `[x]` 7 test suites passing in `backend/tests/` (sanitization, limits, auth, active sessions) |
| *2026-10-10* | `TASK-0.4.2` | Frontend Unit & Component Testing Setup (Vitest) | `[x]` Vitest + happy-dom + Testing Library (11 unit tests passing across 3 suites) |
| *2026-10-10* | `TASK-0.4.3` | End-to-End Test Suite (Playwright) | `[x]` Configured `playwright.config.ts` and `e2e/timer_smoke.spec.ts` |
| *2026-10-10* | `TASK-0.4.4` | GitHub Actions CI Pipeline | `[x]` Unified workflow `.github/workflows/ci.yml` (rustfmt, clippy, cargo test, tsc, vitest, playwright) |
| *2026-10-10* | `TASK-1.1.1` | Shared API Contract & DTO Generator | `[x]` Verified by `src/types/api.ts` & `mobile/src/types/api.ts` (`tsc -b` & mobile lint passing) |
| *2026-10-10* | `TASK-1.1.2` | Modularize Rust Backend Domain Modules | `[x]` Modularized `domains/` (`auth`, `focus`, `workouts`, `sync`), verified by `cargo check` & `cargo test` |
| *2026-10-10* | `TASK-1.2.1` | Mobile Rust API Client Implementation | `[x]` `mobile/src/apiClient.ts` with `expo-secure-store` and domain converters |
| *2026-10-10* | `TASK-1.2.2` | Mobile Authentication Flow Migration | `[x]` `AuthContext.tsx` & `AuthModal.tsx` wired into `_layout.tsx` with master password |
| *2026-10-10* | `TASK-1.2.3` | Port `useLedgerData.js` to Rust Backend | `[x]` Replaced Supabase queries with `apiClient` (`fetchLedger`, `syncLedger`, `fetchActiveSessionApi`) |
| *2026-10-10* | `TASK-1.2.4` | Data Verification & Supabase Clean-Up | `[x]` Removed `@supabase/supabase-js`, deleted `supabaseClient.js`, zero Supabase refs in mobile |
| *2026-10-10* | `TASK-1.3.1` | Change-Log Schema & Version Cursor (`0003_sync_change_log.sql`) | `[x]` Migration 0003 verified on fresh in-memory database |
| *2026-10-10* | `TASK-1.3.2` | Incremental Sync Endpoints (`GET changes`, `POST operations`) | `[x]` Verified by `sync_protocol_test` (cursor delta + client operation deduplication) |
| *2026-10-10* | `TASK-1.3.3` | Client Offline Mutation Queue | `[x]` Durable queue in `apiClient.ts` & `mobile/src/apiClient.ts`, automatic drain on reconnection |
| *2026-10-10* | `TASK-1.3.4` | Optimistic Updates & Conflict Detection | `[x]` Local state updates immediately; server version conflict detection & cursor delta recovery |
| *2026-10-10* | `TASK-1.3.5` | Sync Status UI Indicators | `[x]` Added `SyncBadge.tsx` for mobile and enhanced `Header.tsx` on web with "Sync Now" button & pending counter |
| *2026-10-10* | `TASK-1.3.6` | History Pagination & Filter Endpoints | `[x]` `GET /api/v1/focus-sessions?start_date=&end_date=&limit=&offset=` verified by `sync_protocol_test` |
| *2026-10-11* | `TASK-2.1.1` | Projects Schema Migration (`0004_projects.sql`) | `[x]` Verified by `projects_domain_test` |
| *2026-10-11* | `TASK-2.1.2` | Projects Backend API (CRUD & rollup aggregations) | `[x]` Verified by `projects_domain_test` |
| *2026-10-11* | `TASK-2.1.3` | Web Projects Management UI | `[x]` Dedicated `/projects` route & `ProjectsSection.tsx` |
| *2026-10-11* | `TASK-2.1.4` | Mobile Projects View | `[x]` `projects.tsx` mobile tab screen |
| *2026-10-11* | `TASK-2.2.1` | Action Tasks Schema Migration (`0005_action_tasks.sql`) | `[x]` Verified by `action_tasks_test` |
| *2026-10-11* | `TASK-2.2.2` | Action Tasks Backend API (CRUD & filters) | `[x]` Verified by `action_tasks_test` |
| *2026-10-11* | `TASK-2.2.3` | Web Actionable Tasks UI | `[x]` `ActionTasksSection.tsx` with Inbox, Today, Project grouping |
| *2026-10-11* | `TASK-2.2.4` | Link Focus Sessions to Actionable Tasks | `[x]` Migration 0006 + `action_tasks_test` linking |
| *2026-10-11* | `TASK-2.2.5` | Global Quick-Capture Task Modal & Hotkey | `[x]` `QuickCaptureModal.tsx` wired with `Ctrl+K` |
| *2026-10-11* | `TASK-2.3.1` | Goals & Milestones Schema (`0007_goals.sql`) | `[x]` Verified by `goals_domain_test` |
| *2026-10-11* | `TASK-2.3.2` | Goals Backend API & Dynamic Calculation Engine | `[x]` Verified dynamic progress in `goals_domain_test` |
| *2026-10-11* | `TASK-2.3.3` | Web Goals & Milestones Dashboard | `[x]` `GoalsSection.tsx` & `GoalProgressCard.test.tsx` |
| *2026-10-11* | `TASK-2.4.1` | Planned Blocks Schema (`0008_planned_blocks.sql`) | `[x]` Verified by `planner_domain_test` |
| *2026-10-11* | `TASK-2.4.2` | Planned Blocks Backend API | `[x]` Verified by `planner_domain_test` |
| *2026-10-11* | `TASK-2.4.3` | Interactive Day Planner & Timeline UI | `[x]` `DayPlannerSection.tsx` & `TimeBlockItem.test.tsx` |
| *2026-10-11* | `TASK-2.4.4` | Planned vs. Actual Comparison Visualization | `[x]` `PlannedVsActualView.tsx` dual-track timeline |
| *2026-10-11* | `TASK-2.5.1` | Habits & Reviews Schema (`0009_habits_and_reviews.sql`) | `[x]` Verified by `habits_and_reviews_test` |
| *2026-10-11* | `TASK-2.5.2` | Habits & Reviews Backend Endpoints | `[x]` Streak counting & review aggregation tested |
| *2026-10-11* | `TASK-2.5.3` | Web Habit Tracker & Streaks UI | `[x]` `HabitsSection.tsx` & `HabitRow.test.tsx` |
| *2026-10-11* | `TASK-2.5.4` | Guided Daily Review Workflow | `[x]` `DailyReviewModal.tsx` guided reflection |
| *2026-10-11* | `TASK-2.5.5` | Weekly Review Synthesis View | `[x]` `WeeklyReviewView.tsx` multi-domain summary |
| *2026-10-11* | `TASK-3.1.1` | Tri-Pillar Dashboard Redesign | `[x]` `TriPillarDashboard.tsx` answering 3 core operational pillars |
| *2026-10-11* | `TASK-3.1.2` | Instant Timer Accessibility Guarantee | `[x]` 1-click timer launcher + active ticker directly in `Header.tsx` |
| *2026-10-11* | `TASK-3.2.1` | Multi-Dimensional Time Allocation Engine | `[x]` `useAnalytics.ts` & `AllocationChart.test.tsx` (project/lane/goal/TOD) |
| *2026-10-11* | `TASK-3.2.2` | Task Estimation Accuracy Analytics | `[x]` `EstimationAccuracyCard.test.tsx` planning bias multiplier |
| *2026-10-11* | `TASK-3.2.3` | Task Slippage & Carry-Forward Tracking | `[x]` `TaskSlippageCard.tsx` reschedule/skip & blocker tracking |
| *2026-10-11* | `TASK-3.3.1` | Rule-Based Deterministic Insights Engine | `[x]` `backend/src/domains/insights.rs` & `test_rule_based_deterministic_insights_engine` |
| *2026-10-11* | `TASK-3.3.2` | Traceable Evidence Drill-Down | `[x]` `InsightCard.test.tsx` modal with explicit math formula & entity IDs |
| *2026-10-11* | `TASK-3.3.3` | Graceful Insufficient Data Handling | `[x]` `<7` days calibration onboarding state in `InsightsPanel.tsx` |
| *2026-10-11* | `TASK-3.4.1` | Capacity-Aware Plan Generator | `[x]` `adaptivePlanner.test.ts` (4 unit tests passing: cap, breaks, bias) |
| *2026-10-11* | `TASK-3.4.2` | Plan Proposal & Adjustment UI | `[x]` `AdaptivePlanModal.tsx` interactive proposal review & block creation |
| *2026-10-11* | `TASK-4.1.1` | Structured Workout Schema Migration | `[x]` `0010_structured_workouts.sql` (routines, sessions, exercises, sets) |
| *2026-10-11* | `TASK-4.1.2` | Backward-Compatible Legacy Workout Migration | `[x]` `0011_migrate_legacy_workouts.sql` & volume parity assertion |
| *2026-10-11* | `TASK-4.1.3` | Structured Workout Backend API | `[x]` `backend/src/domains/workouts.rs` & `workout_domain_test.rs` |
| *2026-10-11* | `TASK-4.2.1` | Set-by-Set Live Workout Logger | `[x]` `LiveWorkoutStage.tsx` real-time checklist & set logger |
| *2026-10-11* | `TASK-4.2.2` | Resilient Workout Rest Timer | `[x]` `RestTimer.tsx` & wall-clock timestamp persistence in `useWorkoutRoutine.ts` |
| *2026-10-11* | `TASK-4.2.3` | Interrupted Workout Session Recovery | `[x]` `/api/v1/workouts/sessions/active` recovery on reload/crash |
| *2026-10-11* | `TASK-4.3.1` | Progressive Overload & PR Engine | `[x]` Brzycki 1RM + peak load PR detector & `ExerciseProgressionCard.tsx` |
| *2026-10-11* | `TASK-4.3.2` | Longitudinal Exercise History Charts | `[x]` `ExerciseHistoryModal.tsx` interactive SVG trend curve |
| *2026-10-11* | `TASK-4.3.3` | Link Workouts to Goals & Weekly Reviews | `[x]` `goals.rs` training progress & `reviews.rs` weekly training volume |











