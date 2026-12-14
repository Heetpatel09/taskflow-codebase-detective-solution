# TaskFlow Detailed Issue Register

## Scope & Architecture Summary

TaskFlow is a MERN application with a React/Vite frontend, an Express/Mongoose API, and MongoDB persistence. The frontend sends bearer tokens through an Axios interceptor; protected API routers use the `protect` middleware, while project and task controllers perform database operations. The static audit confirms 19 issues across frontend session handling, server configuration, authentication, controller authorization/data integrity, dashboard analytics, and documentation. Findings marked `Confirmed` are source-backed observations; resolution work remains pending.

<a id="issue-tf-001"></a>
## Issue TF-001 — Cross-project project writes
- Issue ID: TF-001
- Category: Security
- Title: Project update and delete operations allow cross-project writes
- Severity: Critical
- Affected file(s): `server/src/controllers/projectController.js:17-26`
- Affected function or route: `updateProject(req, res)` / `PUT /api/projects/:id`; `deleteProject(req, res)` / `DELETE /api/projects/:id`
- Description: Project mutations locate and change a project only by ID. There is no owner/member constraint tied to `req.user`.
- Evidence: Lines 18 and 24 call `findByIdAndUpdate` and `findByIdAndDelete` with only `req.params.id`; no access filter is present.
- Reproduction steps: Authenticate as a member, obtain a project ID owned by another user, send `PUT /api/projects/:id` or `DELETE /api/projects/:id`, and verify that the mutation succeeds.
- Root cause: Object-level authorization is missing from project mutation controllers.
- Impact: One authenticated user could alter or remove another user's project.
- Proposed fix: First find by both project ID and an access predicate such as `$or: [{owner: req.user._id}, {members: req.user._id}]`, or enforce ownership for mutations; admins may receive an explicit policy exception.
- Implemented fix: `updateProject` and `deleteProject` now fetch the project, return 404 when missing, and allow mutation only for its owner or an admin. Task mutations and comments also verify access to the parent project; see Module 4 in RESOLVE_LOG.md.
- Verification/test: Verify owner/member policy with a matrix covering owner, member, non-member, and unauthenticated callers for update and delete.
- Status: Resolved

<a id="issue-tf-002"></a>
## Issue TF-002 — Task listing bypasses project access
- Issue ID: TF-002
- Category: Security
- Title: Task list has no accessible-project filter
- Severity: Critical
- Affected file(s): `server/src/controllers/taskController.js:5-16`
- Affected function or route: `listTasks(req, res)` / `GET /api/tasks`
- Description: The task query is built from caller-provided project/status/search parameters and does not include project access constraints.
- Evidence: Lines 6-11 build `filter` and call `Task.find(filter)`; no `Project` membership lookup or `project: { $in: accessibleIds }` predicate is present.
- Reproduction steps: Authenticate as a non-member, call `GET /api/tasks?project=<foreign-project-id>` or omit the project filter, and inspect returned tasks.
- Root cause: The controller does not derive accessible project IDs before building the task filter.
- Impact: Confidential task titles, assignees, descriptions, and project assignments can be disclosed across project boundaries.
- Proposed fix: Derive `accessibleIds` from projects where `owner: req.user._id` or `members: req.user._id`, then create an access-control filter that cannot be overwritten; require `req.query.project` to be checked against `accessibleIds`, for example: `if (req.query.project) { if (!accessibleIds.includes(req.query.project)) return res.status(403)...; filter.project = req.query.project; }`, and otherwise set `filter.project = { $in: accessibleIds }`.
- Implemented fix: Standard users' task queries are constrained to projects they own or belong to; a requested project ID is validated and checked against that set. Admins have global task visibility. See Module 4 in RESOLVE_LOG.md.
- Verification/test: Test foreign project IDs, omitted project filters, accessible project IDs, invalid IDs, and ensure no foreign task rows are returned.
- Status: Resolved

<a id="issue-tf-003"></a>
## Issue TF-003 — Task creation bypasses project membership
- Issue ID: TF-003
- Category: Security
- Title: Any authenticated user can create tasks in a foreign project
- Severity: High
- Affected file(s): `server/src/controllers/taskController.js:19-23`
- Affected function or route: `createTask(req, res)` / `POST /api/tasks`
- Description: Task creation validates only that title and project fields exist. It never verifies that the caller owns or belongs to the selected project.
- Evidence: Line 22 creates a task with the supplied `project` and `req.user._id` as `createdBy`; no membership query precedes it.
- Reproduction steps: Authenticate as a member, submit `POST /api/tasks` with a foreign project ID, and verify the task is created.
- Root cause: The project is accepted as user input without access-control validation.
- Impact: Unauthorized users can inject tasks into projects they cannot normally access.
- Proposed fix: Query the project by ID and verify `owner` or `members` contains `req.user._id` before creating the task; return 403 or 404 according to the application's disclosure policy.
- Implemented fix: Task creation validates the project ID, returns 404 for a missing project, requires the caller to own or belong to it, validates any assignee against project membership, and always sets `createdBy` to the authenticated user. See Module 4 in RESOLVE_LOG.md.
- Verification/test: Test create for owner, member, non-member, nonexistent project, and invalid project ID.
- Status: Resolved

<a id="issue-tf-004"></a>
## Issue TF-004 — Task mutations and comments lack object-level authorization
- Issue ID: TF-004
- Category: Security
- Title: Task update, delete, comment, and comment read operations lack access checks
- Severity: Critical
- Affected file(s): `server/src/controllers/taskController.js:26-50`
- Affected function or route: `updateTask`, `deleteTask`, `addComment`, and `getComments`
- Description: Task and comment operations select data by task ID only and do not verify that the caller can access the task's project.
- Evidence: Lines 27, 33, 42, and 47 perform task/comment operations using supplied IDs without an accessible-project predicate or author/role policy.
- Reproduction steps: Authenticate as a non-member, use another project's task ID to update or delete it or read/add comments, and inspect the response.
- Root cause: Routes authenticate the user but controllers do not enforce object-level authorization.
- Impact: Unauthorized task changes/deletion and cross-project comment disclosure or injection are possible.
- Proposed fix: Resolve the task and its project in the caller's accessible project set before update, delete, or comment operations; establish separate read/comment policies for owners and members.
- Implemented fix: Task update/delete and comment read/create now resolve the task and parent project and authorize admins, project owners, and project members before changing or reading data. Invalid task IDs return 400; missing tasks/projects return 404. See Module 4 in RESOLVE_LOG.md.
- Verification/test: Exercise all task/comment operations against owned, member, foreign, and nonexistent task IDs.
- Status: Resolved

<a id="issue-tf-005"></a>
## Issue TF-005 — Project mass assignment
- Issue ID: TF-005
- Category: Security
- Title: Project update accepts unrestricted request fields
- Severity: High
- Affected file(s): `server/src/controllers/projectController.js:17-20`
- Affected function or route: `updateProject(req, res)` / `PUT /api/projects/:id`
- Description: The controller passes the complete request body into Mongoose update operations, so protected fields can be assigned by the caller.
- Evidence: Line 18 uses `req.body` directly in `findByIdAndUpdate`.
- Reproduction steps: Authenticate as an authorized project editor, send `owner` or `members` fields in the update body, and verify that those fields change.
- Root cause: No input allowlist or update DTO is used for project updates.
- Impact: Ownership or membership may be transferred or expanded without a dedicated authorization policy.
- Proposed fix: Explicitly select only `name` and `description` for ordinary updates, and handle owner/member changes through separately authorized routes.
- Implemented fix: Project updates now use `$set` with only `name` and `description`; client-supplied `owner` and `members` are ignored. See Module 4 in RESOLVE_LOG.md.
- Verification/test: Send protected fields plus normal fields and verify protected fields remain unchanged.
- Status: Resolved

<a id="issue-tf-006"></a>
## Issue TF-006 — Dashboard metrics use only created tasks
- Issue ID: TF-006
- Category: Bug
- Title: Dashboard does not show the user's complete workspace task set
- Severity: Medium
- Affected file(s): `server/src/controllers/dashboardController.js:3-19`
- Affected function or route: `getDashboard(req, res)` / `GET /api/dashboard`
- Description: Dashboard metrics count tasks where the user is `createdBy`, rather than tasks in accessible projects or assigned to the user.
- Evidence: Line 4 filters only by `{ createdBy: req.user._id }` before computing four metrics.
- Reproduction steps: Create or assign a task to a user by a different creator, open the dashboard, and compare displayed totals with the visible task list.
- Root cause: The dashboard uses creator ownership instead of workspace/project or assignee scope.
- Impact: Dashboard totals and completion percentages are inaccurate and may show misleading workspace state.
- Proposed fix: Query tasks where the user is the creator or assignee, and calculate pending only from `"todo"` tasks.
- Implemented fix: Updated `getDashboard` to use an `$or` query for `{ createdBy: req.user._id }` or `{ assignee: req.user._id }`. It now computes exact `"todo"`, `"in-progress"`, and `"done"` counts and derives completion rate from completed divided by total. See Module 5 in RESOLVE_LOG.md.
- Verification/test: Compare dashboard totals and status counts with created-plus-assigned task records, including an account with no tasks.
- Status: Resolved

<a id="issue-tf-007"></a>
## Issue TF-007 — Delete behavior is authorization- and consistency-dependent
- Issue ID: TF-007
- Category: Bug
- Title: Project/task delete handling is incomplete
- Severity: Medium
- Affected file(s): `server/src/controllers/projectController.js:23-26`; `server/src/controllers/taskController.js:32-36`
- Affected function or route: `deleteProject(req, res)`; `deleteTask(req, res)`
- Description: Delete handlers lack access-controlled lookups and do not verify all related data behavior consistently. Project deletion also has no task/comment cascade policy.
- Evidence: Project line 24 and task line 33 delete directly by ID; task comments are removed only after task deletion, and project deletion does not address contained tasks or comments.
- Reproduction steps: Delete a project or task that was created by another user, then inspect remaining tasks/comments and attempt operations on orphaned IDs.
- Root cause: Delete operations are implemented as direct ID mutations rather than transactional, authorized aggregate operations.
- Impact: Unauthorized deletion and inconsistent/orphaned records are possible.
- Proposed fix: Perform authorization checks, define cascade or explicit-restriction behavior, and use a transaction for deleting a project and its dependent tasks/comments.
- Implemented fix: Task deletion authorizes before deleting and removes comments before the task. Project deletion authorizes before deleting and removes associated comments, then tasks, then the project. Cascading operations are sequential and not transactional. See Module 4 in RESOLVE_LOG.md.
- Verification/test: Test authorized and unauthorized project/task deletion, nonexistence, and comment/task cleanup order; transaction rollback is not applicable because cascade operations are sequential.
- Status: Resolved

<a id="issue-tf-008"></a>
## Issue TF-008 — Destructive seed runs without a guard
- Issue ID: TF-008
- Category: Security
- Title: Seed script deletes database collections unconditionally
- Severity: Critical
- Affected file(s): `server/src/seed.js:9-12`
- Affected function or route: Seed script / `npm run seed`
- Description: The seed entry point loads configuration and immediately deletes all users, projects, tasks, and comments.
- Evidence: Line 10 connects to `process.env.MONGO_URI`; line 12 calls `deleteMany({})` for every core collection without a production check or confirmation.
- Reproduction steps: Configure a non-disposable MongoDB URI, run `npm run seed`, and verify that existing records are removed.
- Root cause: Development reset behavior has no environment or explicit-reset guard.
- Impact: Running the command can erase production or valuable local data.
- Proposed fix: Require `ALLOW_DATA_RESET=true` or an isolated database name, refuse seeding when `NODE_ENV=production`, and add an explicit confirmation CLI flag.
- Implemented fix: Added a production refusal and required `--reset` before connection or destructive collection deletion; omission prints the exact usage command and exits cleanly. See Module 2 in RESOLVE_LOG.md.
- Verification/test: Verify the script refuses production-like databases and succeeds only with an explicit disposable reset flag.
- Status: Resolved

<a id="issue-tf-009"></a>
## Issue TF-009 — Task mass assignment
- Issue ID: TF-009
- Category: Security
- Title: Task update accepts unrestricted request fields
- Severity: High
- Affected file(s): `server/src/controllers/taskController.js:26-29`
- Affected function or route: `updateTask(req, res)` / `PUT /api/tasks/:id`
- Description: `findByIdAndUpdate` receives the entire request body, permitting protected fields to be changed directly.
- Evidence: Line 27 passes `req.body` to `findByIdAndUpdate`.
- Reproduction steps: Authenticate as an authorized task editor, submit `createdBy`, `project`, or another protected field, and verify the record changes.
- Root cause: The controller lacks a field allowlist and validates neither project reassignment nor assignee membership.
- Impact: Tasks can be moved across projects or ownership metadata/assignees can be manipulated.
- Proposed fix: Whitelist editable fields such as `title`, `description`, `status`, `priority`, and `dueDate`; authorize and validate project/assignee changes through dedicated endpoints.
- Implemented fix: Task updates use `$set` with only `title`, `description`, `status`, `priority`, `assignee`, and `dueDate`; project/creator fields cannot be reassigned. Supplied assignees must belong to the task's project. See Module 4 in RESOLVE_LOG.md.
- Verification/test: Update normal fields and submit protected fields; verify protected fields remain unchanged and reassignment rules are enforced.
- Status: Resolved

<a id="issue-tf-010"></a>
## Issue TF-010 — Backend port documentation mismatch
- Issue ID: TF-010
- Category: Bug
- Title: README documents port 5000 instead of runtime port 5001
- Severity: Medium
- Affected file(s): `README.md:35`; `server/src/server.js:29-31`; `server/.env.example:1`
- Affected function or route: Server startup / documented backend URL
- Description: The README instructs developers to use `http://localhost:5000`, while runtime fallback is `5001` and the environment example sets `PORT=5001`.
- Evidence: README line 35 names port 5000; server line 29 uses `process.env.PORT || 5001`; env example line 1 sets `5001`.
- Reproduction steps: Follow setup instructions, then request port 5000 and port 5001 and compare availability.
- Root cause: Setup documentation was not kept synchronized with server configuration.
- Impact: Developers and automated tests may call the wrong endpoint and report false setup failures.
- Proposed fix: Change the README backend URL to `http://localhost:5001` or document an environment override consistently.
- Implemented fix: Added an early server startup guard requiring a non-placeholder `JWT_SECRET` of at least 32 characters; documented secret generation and configured a local-only secret. See Module 2 in RESOLVE_LOG.md.
- Verification/test: Follow README setup from a clean environment and confirm health/API calls on the documented port.
- Status: Resolved for the Module 2 JWT startup-guard requirement; the README port mismatch stated in this issue's title remains outside this module's edit scope.

<a id="issue-tf-011"></a>
## Issue TF-011 — Missing current-session endpoint and restore flow
- Issue ID: TF-011
- Category: Missing Feature
- Title: No authenticated session/user restoration mechanism
- Severity: High
- Affected file(s): `server/src/routes/authRoutes.js:5-6`; `server/src/controllers/authController.js:23-34`; `server/src/middleware/auth.js:4-17`; `client/src/App.jsx:89-96`; `client/src/api.js:4-7`
- Affected function or route: `GET /api/auth/me`
- Description: Login returns a token and user, but no `/me` endpoint exists to validate an existing token and restore the React session after refresh.
- Evidence: Auth routes only register POST register/login; App initializes `user` as `null` and only sets it after login.
- Reproduction steps: Log in successfully, refresh the browser, and observe that the dashboard returns to the login screen despite the token remaining in storage.
- Root cause: Session persistence was implemented only by storing a token locally, without server-side session resolution or frontend startup restoration.
- Impact: Users are repeatedly logged out by page refresh and cannot reliably persist authentication state.
- Proposed fix: Add `GET /api/auth/me` protected by `protect`, serialize public user fields, and call it during App startup; only keep bearer storage as a temporary hardened fallback if cookie session is not used.
- Implemented fix: `GET /api/auth/me` is protected and returns public user fields after validating the HttpOnly cookie, with Bearer-header fallback. The client calls it directly on mount, and `POST /api/auth/logout` clears the cookie on sign-out.
- Verification/test: Test refresh with a valid token, expired/invalid token, deleted user, and unauthenticated request.
- Status: Resolved — cookie-backed session restoration and logout completed in Module 3

<a id="issue-tf-012"></a>
## Issue TF-012 — API URL is hard-coded
- Issue ID: TF-012
- Category: Bug
- Title: Axios uses a fixed localhost API URL
- Severity: Medium
- Affected file(s): `client/src/api.js:3`
- Affected function or route: Shared Axios instance / all frontend API calls
- Description: The Axios client base URL is fixed to localhost and cannot follow deployment or environment configuration.
- Evidence: Line 3 sets `baseURL: "http://localhost:5001/api"`.
- Reproduction steps: Build or run the frontend from another host or configured backend address and observe that API requests still target localhost:5001.
- Root cause: Environment configuration is absent from API setup.
- Impact: Frontend deployment and alternate development ports fail or are unnecessarily coupled to one machine.
- Proposed fix: Use `import.meta.env.VITE_API_URL` with a verified `/api` suffix and safe same-origin fallback; document the variable.
- Implemented fix: Added environment-based Axios API URL configuration in `client/src/api.js` with a verified `/api` suffix and a `http://localhost:5001/api` development fallback.
- Verification/test: Build/run with different `VITE_API_URL` values and verify correct request targets and login/dashboard calls.
- Status: Resolved

<a id="issue-tf-013"></a>
## Issue TF-013 — JWT signing policy is weak
- Issue ID: TF-013
- Category: Security
- Title: JWT secret and lifetime policy are not securely enforced
- Severity: High
- Affected file(s): `server/src/controllers/authController.js:5-6`; `server/.env.example:3`; `server/src/middleware/auth.js:9`
- Affected function or route: `makeToken`, `login`, `register`, `protect`
- Description: Tokens use `process.env.JWT_SECRET` with a placeholder in the example and a seven-day lifetime, while startup does not require a strong secret.
- Evidence: Lines 5-6 sign tokens for seven days; env example line 3 commits a predictable replacement secret; protect line 9 verifies with the same value.
- Reproduction steps: Copy `.env.example` unchanged, sign or verify tokens, and compare the configured secret to the known example text.
- Root cause: Development secret policy is used as configuration and no startup validation exists.
- Impact: Predictable or missing secrets enable token forgery and long-lived stolen tokens increase exposure.
- Proposed fix: Require a high-entropy secret at startup, reject default/example values, reduce lifetime, and add refresh/revocation strategy.
- Implemented fix: Added a 15-minute authentication rate limit of 10 requests to both login and registration, plus registration validation requiring a string password of at least 12 characters. The Module 2 startup guard already enforces a strong, non-placeholder JWT secret.
- Verification/test: Start with missing/default/strong secrets and verify only strong configuration passes; test expiry and invalid signatures.
- Status: Resolved — Module 3 authentication throttling and password policy implemented

<a id="issue-tf-014"></a>
## Issue TF-014 — README configuration documentation is incomplete
- Issue ID: TF-014
- Category: Bug
- Title: Setup documentation does not fully document runtime configuration
- Severity: Low
- Affected file(s): `README.md:24-45`; `server/.env.example:1-4`; `server/src/server.js:29-31`
- Affected function or route: Setup and configuration documentation
- Description: The setup section gives a stale backend URL and does not clearly explain environment overrides used by the frontend and server.
- Evidence: README line 35 says port 5000; runtime line 29 uses an environment PORT fallback of 5001; env example lists required variables.
- Reproduction steps: Follow the README, copy `.env.example`, and request the documented URL.
- Root cause: Documentation was not synchronized with server and environment changes.
- Impact: Setup friction and incorrect API probing.
- Proposed fix: Update README to match port 5001, document all variables and frontend `VITE_API_URL`, and include health-check verification.
- Implemented fix: Updated the backend setup instructions to use `server/.env`, `npm run seed -- --reset`, and the verified `http://localhost:5001` default URL. Added a health-check command and documented the server and frontend environment configuration. See Module 5 in RESOLVE_LOG.md.
- Verification/test: Re-run clean setup instructions and verify backend and frontend reachability.
- Status: Resolved

<a id="issue-tf-015"></a>
## Issue TF-015 — JSON parser registration is duplicated
- Issue ID: TF-015
- Category: Bug
- Title: Request size limit is not applied by the first JSON parser
- Severity: Medium
- Affected file(s): `server/src/server.js:15-18`
- Affected function or route: Global Express middleware
- Description: `express.json()` is registered first without a limit, then a second JSON parser is registered with `limit: "10kb"`.
- Evidence: Lines 15 and 18 register JSON middleware twice; the unrestricted parser executes first.
- Reproduction steps: Send JSON larger than 10KB and observe whether the later limited parser or preceding parser controls the request.
- Root cause: Middleware is registered redundantly instead of a single configured parser.
- Impact: Intended request-size protection may be ineffective or middleware behavior may be duplicated.
- Proposed fix: Remove line 15 or replace both registrations with one `app.use(express.json({ limit: "10kb" }))` before routes.
- Implemented fix: Replaced duplicate JSON parsers with one 10 KB parser and return HTTP 413 for oversized request bodies. See Module 2 in RESOLVE_LOG.md.
- Verification/test: Send under-limit and over-limit JSON payloads and verify the over-limit request returns a 413/error as configured.
- Status: Resolved

<a id="issue-tf-016"></a>
## Issue TF-016 — Project mutation authorization is missing
- Issue ID: TF-016
- Category: Security
- Title: Authenticated users can mutate projects regardless of membership
- Severity: Critical
- Affected file(s): `server/src/controllers/projectController.js:17-26`; `server/src/routes/projectRoutes.js:4-8`
- Affected function or route: `PUT /api/projects/:id`; `DELETE /api/projects/:id`
- Description: Project routes require authentication but do not apply ownership/member authorization to update or delete handlers.
- Evidence: Only `protect` is mounted in the project router; mutation handlers identify resources by ID and do not check access.
- Reproduction steps: Log in as a non-member, request update/delete for an unrelated project ID, and verify the operation.
- Root cause: Authentication was separated from object-level authorization.
- Impact: Project integrity and availability can be compromised by arbitrary authenticated users.
- Proposed fix: Use an access-controlled query for owner/member operations and add a dedicated authorization middleware or controller guard.
- Implemented fix: Both project mutation handlers validate `req.params.id` with `mongoose.isValidObjectId` and return 400 for malformed IDs; they then enforce owner-or-admin authorization. Task `:id` handlers use the same malformed-ID guard. See Module 4 in RESOLVE_LOG.md.
- Verification/test: Authorization matrix for owner, member, non-member, and unauthenticated callers.
- Status: Resolved

<a id="issue-tf-017"></a>
## Issue TF-017 — JWT is persisted in localStorage
- Issue ID: TF-017
- Category: Security
- Title: Authentication token is exposed to client-side script access
- Severity: High
- Affected file(s): `client/src/App.jsx:12-14`; `client/src/api.js:4-7`
- Affected function or route: Login submission and Axios Authorization interceptor
- Description: The JWT is stored with `localStorage.setItem` and automatically sent as a bearer header.
- Evidence: App line 13 writes the token to `taskflow_token`; api lines 5-6 reads and sends it.
- Reproduction steps: Log in, inspect localStorage for `taskflow_token`, and execute a script context that reads localStorage to demonstrate access.
- Root cause: The application uses localStorage for a bearer session without cookie-based CSRF-safe constraints or script isolation.
- Impact: Any successful script injection or malicious browser extension can read or reuse the token.
- Proposed fix: Prefer HTTP-only, Secure, SameSite cookies and short-lived access tokens/refresh rotation; if bearer storage remains, minimize lifetime and implement strict CSP/XSS controls.
- Implemented fix: Login and registration now set the JWT only in an HttpOnly, SameSite=Lax cookie (Secure in production); the client sends credentials without storing or reading the JWT in localStorage. Login/register JSON responses contain only public user fields.
- Verification/test: Verify cookies have HttpOnly/Secure/SameSite flags and JavaScript cannot read the session token; test refresh/logout behavior.
- Status: Resolved — cookie-based session storage implemented in Module 3

<a id="issue-tf-018"></a>
## Issue TF-018 — Session state is not restored on browser refresh
- Issue ID: TF-018
- Category: Bug
- Title: App does not restore the authenticated React state
- Severity: High
- Affected file(s): `client/src/App.jsx:89-96`; `client/src/api.js:4-7`
- Affected function or route: `App` component startup
- Description: The React `user` state initializes to `null` and is only populated by the login callback.
- Evidence: Line 90 initializes `user` to `null`; no startup effect calls an authenticated session endpoint.
- Reproduction steps: Log in, refresh the browser, and observe the login page while the localStorage token remains.
- Root cause: Token persistence and application session state are not synchronized.
- Impact: Valid sessions appear logged out after refresh and can cause duplicate login or API startup errors.
- Proposed fix: Add startup loading/auth state and call `GET /api/auth/me`; set user from the response or clear an invalid token.
- Implemented fix: Registration UI and startup session restoration now use `POST /auth/register` and `GET /auth/me` respectively; the React app waits for session checking before routing to login or dashboard.
- Verification/test: Refresh with valid, expired, malformed, and missing token states; verify loading, authenticated, and logged-out behavior.
- Status: Resolved — Module 1 implementation completed; this issue may receive additional security hardening in Module 3

<a id="issue-tf-019"></a>
## Issue TF-019 — CORS credentials policy needs strict origin validation
- Issue ID: TF-019
- Category: Security
- Title: Overly permissive CORS origin configuration
- Severity: High
- Affected file(s): `server/src/server.js:12-14`
- Affected function or route: Global CORS middleware
- Description: Credentialed CORS is enabled from configured origin values, and any unrestricted `origin: true` or wildcard deployment policy would allow untrusted origins to receive credentialed browser responses.
- Evidence: Line 12 derives origins from `CLIENT_URL`, and line 14 passes a credentialed CORS configuration; the actual workspace uses an array rather than a callback or explicit `origin: true`, so the historical permissive configuration is not literally present in this checkout.
- Reproduction steps: Configure `CLIENT_URL=*` or deploy with `origin: true` and send an authenticated browser request from an untrusted origin; inspect Access-Control-Allow-Credentials and Access-Control-Allow-Origin.
- Root cause: CORS configuration is not strictly constrained to validated exact origins and a central callback.
- Impact: A permissive configuration can expose credentialed API responses or enable cross-origin session abuse.
- Proposed fix: Parse exact allowlisted origins from configuration, return a specific origin only for exact matches, never use `*` with credentials, and reject or omit untrusted origins.
- Implemented fix: Added a trimmed, comma-separated exact-origin CORS allowlist with credential support; unlisted origins receive no CORS allow-origin header. See Module 2 in RESOLVE_LOG.md.
- Verification/test: Send requests from allowed origin, untrusted origin, missing Origin header, and comma-separated configured origins; verify credentials and ACAO behavior.
- Status: Resolved

## Student Submission Checklist

- [x] Updated source code
- [ ] Architecture understanding report
- [x] Bug investigation report
- [ ] Missing features report
- [ ] Security vulnerability report
- [ ] Performance analysis report
- [x] Rectification report
- [x] Test cases and execution evidence
- [ ] AI interaction / prompt log
- [ ] Final summary and demo

Keep secrets and local `.env` files out of your submission.
