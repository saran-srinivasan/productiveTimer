# ProductiveTimer: Detailed implementation roadmap

Repository reviewed: [saran-srinivasan/productiveTimer](https://github.com/saran-srinivasan/productiveTimer) · Branch: `main` · Snapshot reviewed through October 6, 2026

## Executive recommendation

ProductiveTimer should evolve into a personal operating system that connects your intentions, time, work, learning, fitness and personal growth.

The differentiator should not be that it has more dashboards than other productivity apps. It should be that it connects the things people usually track separately and helps them make better decisions.

For example, the system should eventually answer:

- What did I plan to accomplish this week, and what did I actually accomplish?
- How much focused time did I invest in my long-term goals?
- Where did my time go, and what important areas of life am I neglecting?
- What tangible progress did I make on my software projects?
- Am I consistently following my workout plan, and how is my performance changing?
- Given my deadlines, available time and recent patterns, what is a realistic plan for tomorrow?

The architecture already has useful foundations: a React and TypeScript web application, a Rust/Axum API, a SQLite database, and an Expo React Native mobile application. The most important gap is connecting these pieces into one dependable product before adding more features.

## Product vision

Plan

Goals, projects, tasks and time blocks

Execute

Focus sessions, daily actions and workouts

Understand

Time allocation, completion and progress

Improve

Reviews, adaptive plans and personal insights

The design principle: capture once, use the data everywhere, and keep the user in control.

I have not modified the repository. This roadmap is based on source-code inspection; I have not run the application or verified every feature against your live deployment.

## 1. Existing capabilities versus gaps

The distinction here matters: some features already exist in a basic form, so the roadmap should extend them rather than duplicate them.

### Web application

Relevant source files: [router.tsx](https://github.com/saran-srinivasan/productiveTimer/blob/main/src/router.tsx), [TimerStage.tsx](https://github.com/saran-srinivasan/productiveTimer/blob/main/src/components/TimerStage.tsx), [LedgerContext.tsx](https://github.com/saran-srinivasan/productiveTimer/blob/main/src/context/LedgerContext.tsx) and [useStats.ts](https://github.com/saran-srinivasan/productiveTimer/blob/main/src/hooks/useStats.ts).

| Area        | Already implemented                                                                      | Main gap                                                                              |
| ----------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Focus timer | Start, pause, resume, open-ended timing, countdown presets and session notes             | Reliable recovery across devices, persisted timer state and planned breaks            |
| Focus tasks | Named focus lanes, daily minute targets, colours and progress                            | Actual actionable tasks with priorities, deadlines, status and project links          |
| History     | Focus sessions, notes, recent activity, search and telemetry                             | Editable historical records, project attribution, advanced filters and change history |
| Calendar    | Monthly navigation, daily activity and completion records                                | Time-block planning, a complete weekly schedule and planned-versus-actual analysis    |
| Statistics  | Daily and weekly focus totals, per-task breakdowns and streak data                       | Goal progress, estimates, outcome metrics and cross-domain insights                   |
| Fitness     | Strength/cardio logs, workout statistics, routine builder, exercise queue and rest timer | Individual set records, longitudinal exercise progress and structured workout history |

### Rust backend and storage

Relevant files: [backend/src/main.rs](https://github.com/saran-srinivasan/productiveTimer/blob/main/backend/src/main.rs), [handlers.rs](https://github.com/saran-srinivasan/productiveTimer/blob/main/backend/src/handlers.rs), [models.rs](https://github.com/saran-srinivasan/productiveTimer/blob/main/backend/src/models.rs) and [db.rs](https://github.com/saran-srinivasan/productiveTimer/blob/main/backend/src/db.rs).

The backend already supports owner authentication, ledger retrieval, bulk synchronization, deletion of records, initial database creation and legacy Supabase migration.

The current HTTP API is deliberately small: `/api/ledger` returns the ledger, while `/api/sync` accepts batches of records and upserts them. Separate delete endpoints handle tasks, sessions, workouts and completions.

The main gaps are:

- No first-class domain APIs for creating, reading, updating and archiving projects, goals, actionable tasks and schedules.
- No incremental synchronization protocol or explicit conflict resolution between clients.
- No server-persisted active timer.
- No dedicated, versioned schema migration system apparent in `db.rs`; database initialization relies on `CREATE TABLE IF NOT EXISTS`.
- No consistent model yet for planned work, actual work, outcomes and long-term goals.

### Mobile application

Relevant files: [mobile/src/app](https://github.com/saran-srinivasan/productiveTimer/tree/main/mobile/src/app) and [mobile/src/hooks/useLedgerData.js](https://github.com/saran-srinivasan/productiveTimer/blob/main/mobile/src/hooks/useLedgerData.js).

The Expo app already has focus, workspace, calendar and workout screens. It persists local data with AsyncStorage and contains cloud-sync logic using Supabase.

The biggest architectural issue is the split storage model. The web application uses the Rust/SQLite API, while the mobile data hook still uses Supabase directly. This creates a risk of divergent records, inconsistent authentication and conflicting implementations.

Before adding ambitious cross-device features, both clients should have one source of truth.

### Testing and development setup

The project has build and check commands in the [Makefile](https://github.com/saran-srinivasan/productiveTimer/blob/main/Makefile), including frontend builds and Rust checks. It also has a Rust test command.

I did not find test files in the repository tree during this review, or a frontend test script in the root `package.json`. This means the roadmap should establish systematic frontend, backend and end-to-end coverage before the data model expands.

## 2. Prioritized roadmap

I recommend six phases. Each phase should leave the application in a usable state rather than accumulating partially implemented features.

### Phase 0 — Reliability and security

Critical

Foundation · Small–medium scope

Secure the application, make timer state recoverable, establish database migrations, introduce tests and ensure backups can actually be restored.

Exit gate: existing records are safe, authenticated operations are protected, and core flows have regression tests.

### Phase 1 — Unified web/mobile platform

Platform · Medium scope

Move mobile onto the Rust API, formalize the API contracts, improve synchronization and establish shared domain types across clients.

Exit gate: a change made on one device reliably appears on the other without duplicates or silent overwrites.

### Phase 2 — Personal OS core

Core product · Large scope

Add projects, actionable tasks, goals, milestones, time blocking, habits and daily reviews.

Exit gate: a user can define a goal, break it into work, schedule that work, track execution and review progress.

### Phase 3 — Insights and adaptive planning

Intelligence · Medium–large scope

Turn recorded activity into meaningful comparisons, estimation feedback, weekly reviews and realistic next-day plans.

Exit gate: insights are traceable to real records and plans account for capacity and existing commitments.

### Phase 4 — Connected fitness and personal routines

Domain expansion · Medium–large scope

Integrate workout sessions with routines, per-set records, progression, habit goals and whole-life weekly reviews.

Exit gate: fitness remains a first-class workflow while contributing to the same overarching goal and review system.

### Phase 5 — Integrations and personal AI coach

Differentiation · Large scope

Add GitHub activity, natural-language analytics, AI-assisted planning and user-controlled automation.

Exit gate: recommendations use verified personal data, explain their reasoning and never silently alter commitments.

The phases are ordered by dependency, not novelty. The AI coach is deliberately last because its quality depends on everything underneath it.

## 3. Phase 0 — Reliability, security and a trustworthy data layer

This phase should be the first implementation milestone, even though it contains fewer visible product features.

### 0.1 Strengthen authentication and API security

Review the current implementation in [`backend/src/auth.rs`](https://github.com/saran-srinivasan/productiveTimer/blob/main/backend/src/auth.rs) and [`backend/src/main.rs`](https://github.com/saran-srinivasan/productiveTimer/blob/main/backend/src/main.rs).

Required work:

- Increase the master-password minimum from the current four-character check to a substantially stronger policy, with appropriate length limits.
- Add login rate limiting and increasing delays after repeated failed attempts.
- Review first-run setup so it cannot be abused by racing requests or accidentally reset after deployment.
- Add session revocation, expired-session cleanup and an explicit logout-all-devices operation.
- Store session-token hashes in SQLite rather than reusable raw tokens, with a migration strategy for existing sessions.
- Restrict CORS to explicitly trusted origins and configure HTTPS at the deployment boundary.
- Add request-body size limits, input validation, consistent error responses and security-focused logging without logging tokens or private notes.
- Review the web token's use of `localStorage`. Prefer a Secure, HttpOnly, SameSite cookie for a same-origin web deployment, with CSRF protection; use secure device storage for native mobile tokens.

Do not introduce public user registration yet. This is a personal, self-hosted app; a well-secured owner account is enough for the first version.

### 0.2 Introduce versioned SQLite migrations

Create a dedicated migrations directory, for example:

```
backend/
  migrations/
    0001_initial_schema.sql
    0002_add_projects_and_tasks.sql
    0003_add_goals_and_planning.sql
    0004_add_journal_and_habits.sql
```

Use SQLx migrations, or an equivalent versioned migration mechanism, rather than growing the startup schema string indefinitely.

Each migration must be applied transactionally where supported, tested against both a fresh database and an existing database, and designed to preserve user records. Back up the database before production migrations.

### 0.3 Make focus sessions recoverable

Currently, active timer state is part of the frontend ledger and is persisted in local storage, while the backend ledger response does not contain an active timer. A refresh or another device therefore cannot reliably recover the same active session from the server.

Implement a persisted active-session lifecycle:

`Start → Pause/Resume → Complete or Cancel`

Store the server-side state for the active session, including the task association, start time, accumulated focused seconds, pause state and update version. Make session completion idempotent so an accidental double submission cannot create duplicate records.

Also distinguish actual wall-clock start and end times from focused duration. Those are different measurements, especially when users pause sessions.

### 0.4 Add the first real automated test suite

Recommended setup:

| Layer        | Tooling                                                         | Initial coverage                                                |
| ------------ | --------------------------------------------------------------- | --------------------------------------------------------------- |
| Frontend     | Vitest + React Testing Library                                  | Timer transitions, forms, calendar calculations, statistics     |
| Rust backend | `cargo test`, Axum request tests and temporary SQLite databases | Authentication, CRUD, validation, migrations and sync           |
| End-to-end   | Playwright                                                      | Login, start/pause/complete, reload recovery and record editing |
| Mobile       | Jest or a compatible React Native testing setup                 | API state, offline queue and mobile-to-web synchronization      |
| CI           | GitHub Actions                                                  | Type checking, builds, tests and formatting checks              |

The existing `make test` Rust command is a useful starting point. Add explicit frontend and integration test targets instead of treating a successful compilation as proof that the product works.

### Acceptance criteria

- A database created from scratch and an existing database both migrate successfully.
- Invalid, expired and revoked credentials cannot access protected routes.
- Repeated login failures are throttled.
- An active focus session survives a browser refresh without resetting elapsed time.
- Completing a session twice does not create two sessions.
- Backup restoration has been demonstrated against a separate test database.
- Automated tests cover the core workflows before feature development continues.

## 4. Phase 1 — One platform across web and mobile

This phase addresses the architecture problem that will otherwise become more expensive with each additional feature.

### 4.1 Establish a single source of truth

The target architecture should be:

\#chatgpt-mermaid-\_r_g5\_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_g5\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_g5\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_g5\_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_g5\_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_g5\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_g5\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_g5\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_g5\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_g5\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_g5\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_g5\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_g5\_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_g5\_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-\_r_g5\_ p{margin:0;}#chatgpt-mermaid-\_r_g5\_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_g5\_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_g5\_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_g5\_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-\_r_g5\_ .label text,#chatgpt-mermaid-\_r_g5\_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_g5\_ .node rect,#chatgpt-mermaid-\_r_g5\_ .node circle,#chatgpt-mermaid-\_r_g5\_ .node ellipse,#chatgpt-mermaid-\_r_g5\_ .node polygon,#chatgpt-mermaid-\_r_g5\_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-\_r_g5\_ .rough-node .label text,#chatgpt-mermaid-\_r_g5\_ .node .label text,#chatgpt-mermaid-\_r_g5\_ .image-shape .label,#chatgpt-mermaid-\_r_g5\_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-\_r_g5\_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-\_r_g5\_ .rough-node .label,#chatgpt-mermaid-\_r_g5\_ .node .label,#chatgpt-mermaid-\_r_g5\_ .image-shape .label,#chatgpt-mermaid-\_r_g5\_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-\_r_g5\_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-\_r_g5\_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_g5\_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_g5\_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-\_r_g5\_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-\_r_g5\_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-\_r_g5\_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_g5\_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_g5\_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-\_r_g5\_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-\_r_g5\_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_g5\_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_g5\_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-\_r_g5\_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_g5\_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-\_r_g5\_ .icon-shape,#chatgpt-mermaid-\_r_g5\_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-\_r_g5\_ .icon-shape p,#chatgpt-mermaid-\_r_g5\_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-\_r_g5\_ .icon-shape .label rect,#chatgpt-mermaid-\_r_g5\_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_g5\_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-\_r_g5\_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-\_r_g5\_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-\_r_g5\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_g5\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_g5\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_g5\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_g5\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_g5\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_g5\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_g5\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_g5\_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-\_r_g5\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_g5\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_g5\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_g5\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_g5\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_g5\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_g5\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_g5\_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_g5\_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_g5\_ .node tspan[font-weight="normal"],#chatgpt-mermaid-\_r_g5\_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-\_r_g5\_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-\_r_g5\_ .node rect,#chatgpt-mermaid-\_r_g5\_ .node circle,#chatgpt-mermaid-\_r_g5\_ .node ellipse,#chatgpt-mermaid-\_r_g5\_ .node polygon,#chatgpt-mermaid-\_r_g5\_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-\_r_g5\_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-\_r_g5\_ .node.mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-\_r_g5\_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-\_r_g5\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_g5\_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}React + TypeScript WebRust / Axum APIExpo React NativeAuthentication & ValidationDomain ServicesSQLite DatabaseSync Change LogScheduled Backups

The Rust backend owns business rules, persistence, authentication and record versions. The web and mobile applications become clients of the same API.

### 4.2 Migrate the mobile client away from direct Supabase access

Inspect and refactor:

- [`mobile/src/hooks/useLedgerData.js`](https://github.com/saran-srinivasan/productiveTimer/blob/main/mobile/src/hooks/useLedgerData.js)
- [`mobile/src/supabaseClient.js`](https://github.com/saran-srinivasan/productiveTimer/blob/main/mobile/src/supabaseClient.js)
- [`src/apiClient.ts`](https://github.com/saran-srinivasan/productiveTimer/blob/main/src/apiClient.ts)

Recommended migration sequence:

1. Introduce an API client in mobile that communicates with the Rust backend.
2. Port authentication and data-loading behavior.
3. Export and back up existing Supabase data.
4. Import records into SQLite and verify counts, IDs, references and totals.
5. Switch mobile reads and writes to the Rust API.
6. Remove obsolete Supabase dependencies and credentials after verification.

Avoid dual-writing to Supabase and SQLite as a permanent architecture. Temporary migration tooling is acceptable; two production sources of truth are not.

### 4.3 Replace whole-ledger synchronization with reliable change synchronization

The current frontend debounces synchronization and sends batches of records. This is sufficient for a small local app, but concurrent changes from web and mobile can become harder to reconcile as more data types appear.

Introduce:

- Server-issued record versions.
- Stable operation IDs for retry-safe writes.
- A durable local pending-change queue.
- Incremental changes since a known sync cursor.
- Explicit conflict responses rather than silently overwriting newer records.
- Visible sync status with last successful sync, pending changes and retry controls.
- Pagination or date-based filtering for increasingly large history records.

Use a simple version-based conflict model initially. CRDTs and sophisticated multi-master replication are unnecessary for a single-owner application.

### API foundation

Keep the existing routes working during migration, but establish a versioned contract for new functionality.

| Endpoint                              | Purpose                                                |
| ------------------------------------- | ------------------------------------------------------ |
| `GET /api/v1/sync/changes?cursor=...` | Retrieve changes since the previous cursor             |
| `POST /api/v1/sync/operations`        | Submit retry-safe operations                           |
| `GET /api/v1/focus-sessions`          | Query session history using date and filter parameters |
| `POST /api/v1/focus-sessions`         | Create a session                                       |
| `PATCH /api/v1/focus-sessions/:id`    | Correct an existing session                            |
| `GET /api/v1/active-session`          | Retrieve the current active timer                      |
| `PUT /api/v1/active-session`          | Start or update timer state                            |
| `DELETE /api/v1/active-session`       | Cancel active timer state                              |

Define request and response DTOs in Rust with consistent validation, and publish an OpenAPI specification or another generated API contract so the TypeScript clients do not gradually diverge.

### Acceptance criteria

- Web and mobile share the same records and authentication model.
- Changes made on one client appear on the other after synchronization.
- Retrying the same operation does not duplicate a record.
- Conflicts are detected and handled without silent data loss.
- Offline-created records sync after connectivity returns.
- Legacy Supabase records remain intact through the migration.

## 5. Phase 2 — Build the core personal operating system

This is the largest product phase and the one that creates the basic structure for everything that follows.

The key modeling decision is to separate a focus category from an actionable task.

Today, records in `focus_tasks` behave like persistent focus lanes such as coding or learning Rust. They have a daily duration target and a colour. They do not represent individual tasks with their own deadlines and completion states.

Preserve that concept. Introduce actual tasks separately rather than overloading `focus_tasks`.

### 5.1 Projects

A project groups related tasks, goals, sessions and outcomes.

Examples:

- Learn Rust
- Build a personal database
- Improve ProductiveTimer
- Maintain fitness consistency

Project requirements:

- Name, description, colour and lifecycle status.
- Optional start and target dates.
- Linked tasks and goals.
- Cumulative focus time and task progress.
- Project-specific history and reviews.
- Archive and restore rather than destructive deletion.

### 5.2 Actionable tasks

Add a proper task-management workflow distinct from focus tracking.

Required fields include:

- Title and description.
- Project and optional goal.
- Priority.
- Status: inbox, ready, in progress, blocked, completed or archived.
- Estimated duration.
- Due date.
- Optional planned time blocks.
- Creation and update timestamps.
- Completion timestamp and, where useful, completion notes.

Users should be able to capture a task quickly, assign it to a project, schedule it, start a focus session against it and mark it complete.

One active focus session must not imply that the task itself is complete.

### 5.3 Goals and milestones

Support multiple types of measurable goals without designing a universal formula that becomes difficult to interpret.

Start with:

- Outcome goals: complete a project or milestone.
- Time goals: log a target amount of focused time.
- Consistency goals: practice or train a certain number of days.
- Habit goals: complete a recurring action.
- Training goals: meet a structured workout objective.

A goal should have a target, a measurement method, start and target dates, status and linked milestones.

Examples:

- Invest 40 hours in learning Rust over eight weeks.
- Finish three milestones in a database project.
- Complete four workouts per week.
- Maintain a daily learning habit.

The app must show evidence behind progress. A focus session should count toward a time goal only when its associations and qualifying conditions are correct.

### 5.4 Daily planning and time blocking

Add a day planner that combines tasks and planned time blocks.

Users should be able to:

- Select tasks for today.
- Assign time blocks with start and end times.
- View conflicts and unscheduled tasks.
- Rearrange blocks.
- Mark planned work as completed, skipped or rescheduled.
- Compare planned time against actual focus sessions.
- See when the schedule exceeds realistic available capacity.

Keep planned blocks distinct from actual sessions. A planned hour of coding is not an hour of coding that has already happened.

### 5.5 Habits and daily reviews

Introduce recurring habit definitions and dated habit entries instead of trying to use the existing daily focus-task completion table for every kind of habit.

Examples include reading, learning, journaling or exercising. Each habit can have a schedule, target frequency and completion history.

The daily review should collect:

- What was accomplished.
- What was delayed and why.
- Important wins or blockers.
- Optional energy or focus rating.
- What needs attention tomorrow.

A weekly review should aggregate that information across projects, goals, work and fitness.

### Proposed data model

Use the following as the starting design, subject to actual migration and query tests.

| Table               | Purpose                     | Important fields                                                                                           |
| ------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `projects`          | Group work and goals        | `id`, `name`, `status`, `start_date`, `target_date`, `created_at`, `updated_at`                            |
| `action_tasks`      | Individual actionable tasks | `id`, `project_id`, `goal_id`, `title`, `status`, `priority`, `estimate_minutes`, `due_at`, `completed_at` |
| `goals`             | Measurable objectives       | `id`, `title`, `goal_type`, `target_value`, `unit`, `start_date`, `target_date`, `status`                  |
| `goal_milestones`   | Intermediate checkpoints    | `id`, `goal_id`, `title`, `target_date`, `status`, `completed_at`                                          |
| `planned_blocks`    | Intended work schedule      | `id`, `action_task_id`, `start_at`, `end_at`, `status`, `created_at`                                       |
| `habit_definitions` | Recurring personal habits   | `id`, `name`, `schedule_rule`, `target_frequency`, `active`                                                |
| `habit_entries`     | Actual habit completion     | `id`, `habit_id`, `completion_date`, `completed_at`, `note`                                                |
| `daily_reviews`     | Structured daily reflection | `id`, `review_date`, `accomplishments`, `blockers`, `reflection`, `energy_rating`                          |

Extend the existing `focus_sessions` table with actual start/end timestamps, focused duration, optional actionable-task/project/goal references, source and update version.

Keep the existing focus-lane concept as a separate entity for categorizing sessions. A session can then be associated with a focus lane, an actionable task and a project without confusing those concepts.

Use foreign keys, sensible constraints and indexes. Store timestamps in UTC, preserve the user's IANA time zone in profile settings, and derive calendar dates consistently using that zone.

### Acceptance criteria

- A user can create a project, add tasks and set a measurable goal.
- A task can be scheduled, tracked through a focus session and marked complete.
- Planned blocks and actual sessions remain separate records.
- Goal progress can be calculated from associated records rather than manually duplicated counters.
- Habits support recurring schedules, completion history and streak calculations.
- Daily and weekly reviews can be revisited and edited.
- Web and mobile can create and update these records through the same API.
- Existing focus, completion and workout history remains available after migration.

## 6. Phase 3 — Personal productivity intelligence

With the foundational data model in place, introduce insight that goes beyond totals and streaks.

### 6.1 A new overview dashboard

The landing page should answer three questions immediately:

1. What matters today? Priority tasks, upcoming deadlines, today's planned blocks and available time.
2. How am I doing? Planned-versus-actual time, completed tasks, goal progress and outstanding commitments.
3. What needs attention? Overdue tasks, slipping milestones, neglected goals and unexpected time overruns.

Keep the existing focus timer readily accessible; the dashboard must not become a reporting screen that makes starting a session harder.

### 6.2 Progress and allocation analytics

Add a dedicated insights section with:

- Focus time by project, goal and category.
- Planned-versus-actual duration.
- Task-estimation accuracy.
- Completion rate for planned tasks.
- Goal progress over time.
- Habit consistency.
- Focus distribution by time of day.
- Weekly allocation across career, learning, personal projects and fitness.
- Work carried forward from previous days.

Use neutral language. A day with less focus time is not necessarily a bad day if it was intended for recovery or other important activities.

### 6.3 Explainable insights

Initially, all insight generation should be deterministic.

Example:

> You planned six hours for your Rust project and logged four. Two tasks remain unfinished, and both were carried forward from earlier this week.

Every observation should be explainable using a date range, a set of records and an explicit calculation. When data is insufficient, say so.

### 6.4 Realistic planning

Build a planning recommendation engine that uses:

- Available time.
- Estimated task duration.
- Task priority and deadlines.
- Existing scheduled commitments.
- Recent completion and estimation history.
- Explicit recovery or unavailable periods.

The first version should offer a suggested schedule for approval, rather than automatically changing the user's commitments.

### Acceptance criteria

- The dashboard distinguishes planned time, actual time and completed outcomes.
- Every insight has a clear calculation or traceable supporting records.
- Empty or incomplete history does not produce misleading recommendations.
- Scheduling respects deadlines, conflicts and user-defined availability.
- Recommendations can be dismissed or adjusted.

## 7. Phase 4 — Turn fitness into a first-class domain

The current workout tracker is a good starting point. Its main limitation is that strength exercises are logged as one entry containing sets, reps and weight, rather than separate actual set records.

That makes basic volume statistics possible but limits detailed progression analysis.

### Recommended changes

Introduce a structured workout model:

| Table               | Purpose                                                             |
| ------------------- | ------------------------------------------------------------------- |
| `workout_routines`  | Saved reusable routines and programs                                |
| `routine_exercises` | Planned exercise sequence, set/rep targets and rest periods         |
| `workout_sessions`  | Actual workout instances with start/end times and completion status |
| `workout_exercises` | Exercises completed in a specific session                           |
| `workout_sets`      | Actual repetitions, load and optional effort rating for each set    |

Migrate historical `workout_entries` into the new representation while retaining the original data or a reliable rollback path.

Features to build:

- Reusable routines persisted on the server.
- Actual sets, repetitions and weights.
- Progressive-overload and personal-record tracking.
- Exercise history and performance trends.
- Rest timers that survive mobile navigation.
- Exercise substitutions and incomplete workout recovery.
- Weekly routine adherence.
- Optional fitness goals linked to the goal system.

Do not introduce automatic training prescriptions until the app has enough reliable history and the user can inspect or override suggestions.

### Acceptance criteria

- Existing workout history remains readable after migration.
- New workouts preserve actual per-set performance.
- Personal records are derived from saved records and can be recalculated.
- Saved routines are available on web and mobile.
- An interrupted workout can be resumed without losing completed sets.
- Fitness goals can appear in the same weekly review as focus and project goals.

## 8. Phase 5 — Differentiating integrations and the AI coach

This phase is where ProductiveTimer can start feeling different from a traditional time tracker.

### 8.1 Developer work journal and GitHub integration

Add an optional GitHub connection for software development projects.

Potential functionality:

- Associate repositories with projects.
- Link issues and pull requests to actionable tasks.
- Attach commits or PR links to focus sessions.
- Generate a daily development summary from recorded sessions and verified GitHub activity.
- Build weekly accomplishment reports showing outcomes rather than only logged time.

Start with explicit links and manually associated activity. Add automated import only after users can review, correct and disconnect it.

The integration should not equate commits with productivity. A small but important fix can be more valuable than a large amount of code.

### 8.2 Natural-language analytics

Allow queries such as:

- “How much time did I spend learning Rust this month?”
- “Which tasks took longer than expected?”
- “What progress did I make on my personal projects last week?”
- “Am I following my workout plan?”
- “Plan tomorrow around my unfinished priorities.”

Architecture:

1. Interpret the request.
2. Retrieve the appropriate records through approved domain queries.
3. Calculate or validate the result using deterministic logic.
4. Use a language model to summarize the evidence where needed.
5. Return the answer with the relevant date range and supporting records.

The model should not invent missing activity, silently update tasks or assume an incomplete session never happened.

### 8.3 A weekly personal review

Combine focus time, goals, tasks, learning, habits, workouts and optional GitHub activity into a single review.

It should communicate:

- What was planned versus completed.
- What progressed materially.
- Which goals are on track or slipping.
- Where time was allocated differently than intended.
- A short set of proposed priorities for next week.

### 8.4 User-controlled automation

Later, introduce rules such as:

- Remind me if a high-priority deadline is approaching.
- Suggest a review when a goal has not received attention for a while.
- Generate a weekly summary every Sunday.
- Offer a next-day plan after the daily review.

Every rule needs an enable/disable control, clear scheduling and a record of what it did.

### Acceptance criteria

- GitHub integration uses explicit authorization and minimum required scopes.
- Users can disconnect integrations and review imported activity.
- AI answers are grounded in authorized data and report uncertainty.
- AI-generated plans require approval before changing tasks or schedules.
- Notifications respect user preferences and time-zone settings.
- External model calls are opt-in when private journal, work or health-related data is involved.

## 9. Cross-cutting backend design

Before implementing the new domain tables, make several design decisions that apply to the whole system.

### 9.1 Migrations and compatibility

Use versioned SQL migrations for every schema change. Each migration needs an explicit up path and a documented recovery strategy. For data transformations such as workout-set migration, retain a backup and verify record counts and integrity.

### 9.2 Record ownership and isolation

The current application has a single owner, so public multi-user registration is not necessary. However, establish a clear record-ownership boundary before adding integrations or more clients.

If multi-profile support is a future goal, define the profile/owner relationship early so the database can be extended without redesigning every foreign key.

### 9.3 API and domain boundaries

Organize Rust code by domain rather than allowing all business logic to accumulate in `handlers.rs`.

For example:

```
backend/src/
  auth/
  api/
  domains/
    projects/
    tasks/
    goals/
    focus/
    habits/
    reviews/
    workouts/
    integrations/
  sync/
  db/
```

This is an illustrative structure, not a requirement to create all these modules immediately. The goal is to keep routing, validation, business logic and persistence independently testable.

### 9.4 Consistent client contracts

Avoid maintaining different TypeScript record types for the same entity in web and mobile.

Publish a contract generated from Rust DTOs through OpenAPI or another suitable mechanism, then use generated TypeScript types or a shared package. The backend remains authoritative for validation.

### 9.5 Observability and recovery

Add structured logging, sync-failure metrics, API health reporting, backup monitoring and a database restore drill. For a private personal OS, losing months of focus, workout and journal history is a serious product failure.

## 10. Feature-to-API implementation map

The following is a proposed API surface. These are new routes or contracts to implement, not claims about existing endpoints.

| Domain       | Proposed endpoints                                                           | Dependencies                                        |
| ------------ | ---------------------------------------------------------------------------- | --------------------------------------------------- |
| Projects     | `GET/POST /api/v1/projects`, `GET/PATCH/DELETE /api/v1/projects/:id`         | Phase 1, project schema                             |
| Tasks        | `GET/POST /api/v1/tasks`, `GET/PATCH/DELETE /api/v1/tasks/:id`               | Phase 2 schema and task lifecycle                   |
| Goals        | `GET/POST /api/v1/goals`, `GET/PATCH /api/v1/goals/:id`, milestone routes    | Projects, metrics and milestone model               |
| Planning     | `GET/POST /api/v1/planned-blocks`, `PATCH/DELETE /api/v1/planned-blocks/:id` | Task API, time-zone policy                          |
| Focus        | Session CRUD, active-session lifecycle and filtered history routes           | Phase 0 timer persistence                           |
| Habits       | Habit definition and dated-entry routes                                      | Recurrence semantics and date policy                |
| Reviews      | `GET/PUT /api/v1/daily-reviews/:date`, weekly-review query                   | Goal, task and session reporting                    |
| Workouts     | Routine, workout-session, exercise and set routes                            | Phase 4 relational model                            |
| Analytics    | `GET /api/v1/insights/summary`, project/goal analytics and review data       | Reliable domain data                                |
| Integrations | Connection, callback, synchronization and disconnect routes                  | Auth, permission and external-data policy           |
| AI           | A query endpoint and a draft-plan endpoint                                   | Verified read APIs, consent and traceable analytics |

Use pagination and filtering where collections can grow. Validate all inputs and enforce authorization at the backend rather than trusting client-side access controls.

## 11. Acceptance and regression test plan

Every phase must include automated tests for its new behavior and regression tests for the previous functionality.

| Test category      | Required scenarios                                                                        | Release condition                                                     |
| ------------------ | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Authentication     | Invalid passwords, expired/revoked tokens, login throttling, unauthorized access          | Protected data cannot be read or modified without valid authorization |
| Database           | Fresh install, every migration from prior schema, foreign keys, backup and restoration    | No lost or orphaned records                                           |
| Timer              | Start, pause, resume, reload, cancellation, duplicate completion and cross-device changes | Exactly one accurate completed session                                |
| Sync               | Retry, duplicate operation, offline changes, concurrent updates, stale-version conflict   | No silent data loss or duplicate records                              |
| Projects and tasks | Create, edit, archive, completion, deadlines and project associations                     | Correct status transitions and preserved history                      |
| Goals              | Time-based goals, habit goals, task-based milestones and date boundaries                  | Progress matches the underlying records                               |
| Planning           | Scheduling conflicts, delayed work, rescheduling and planned-versus-actual comparisons    | No double-counting or invalid schedule state                          |
| Fitness            | Routine changes, incomplete workouts, per-set records and personal records                | Historical logs remain stable and calculations are reproducible       |
| Mobile             | Authentication, storage, reconnect, app restart and client parity                         | The same account shows consistent records on web and mobile           |
| AI/integrations    | Authorization, rejected tool actions, missing evidence and disconnect                     | No unauthorized data exposure or unapproved mutations                 |

For CI, make the release pipeline run:

1. Frontend type checking, linting and production build.
2. Rust formatting, checks, Clippy and backend tests.
3. Database migration and API integration tests.
4. Web end-to-end tests.
5. Mobile linting and build verification where appropriate.

A release should not be considered complete merely because the frontend compiles.

## 12. Recommended delivery order and definition of done

I would break the roadmap into independently releasable milestones rather than work on all six phases simultaneously.

## 1

Secure and stabilize

Authentication review, timer recovery, versioned migrations, core tests and backups. Do not expand the schema until existing records are safe.

## 2

Unify mobile and web

Migrate mobile to the Rust API, establish shared contracts, and add dependable cross-device synchronization.

## 3

Ship the first personal OS

Projects, actionable tasks, goals, time blocking and a daily review. This is the first major product release.

## 4

Make the data valuable

Cross-domain dashboard, weekly insights, estimation feedback and realistic planning.

## 5

Add differentiators

Structured workout history, GitHub integration, AI-assisted reviews and user-controlled automation.

A feature is done when its database changes are migrated safely, its API is validated and authorized, web and mobile behave consistently, errors are recoverable, tests pass and the user-facing workflow is documented.

## Final recommendation

The most valuable new feature is not the AI assistant by itself. It is the connected goal-to-outcome workflow:

Goal → Project → Task → Planned block → Focus session → Recorded outcome → Review → Next plan.

With the shared backend and reliable historical records in place, fitness, habits, developer activity and AI insights can all participate in that same workflow. That is what will make ProductiveTimer feel like one personal operating system rather than several tracking tools assembled into one interface.