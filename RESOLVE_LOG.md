# TaskFlow Modular Resolution and Verification Log

No application source code has been modified for this static audit. Each module below starts with `Pending` status.

## Module 1: Frontend UI & Session Persistence

**Assigned Issue IDs:** TF-012, TF-018, TF-011  
**Target Files:** `client/src/api.js`, `client/src/App.jsx`, `server/src/routes/authRoutes.js`, `server/src/controllers/authController.js`

### Status
Completed

### Issues Resolved
- TF-012, TF-018, plus frontend preparation for TF-011

### Files Modified
- `client/src/api.js`
- `client/src/App.jsx`
- `server/src/routes/authRoutes.js`
- `server/src/controllers/authController.js`
- `ISSUES.md`
- `RESOLVE_LOG.md`

### Root Cause & Implementation Summary
- `TF-012`: replaced the hard-coded Axios URL with `VITE_API_URL` environment configuration, normalizing an optional `/api` suffix and retaining the existing `http://localhost:5001/api` development fallback.
- `TF-018` / `TF-011 frontend prep`: added a mount-time `/api/auth/me` session check. The app briefly shows a loading message, restores `user` for a valid token, and removes invalid or expired tokens before displaying login.
- Added registration mode to the authentication UI, including name, email, and password fields and `POST /auth/register` login-state handling.
- Added expandable task comment panels that load `GET /tasks/:id/comments`, display author/time/body, and refresh after `POST /tasks/:id/comments`.
- Added the backend `GET /api/auth/me` handler behind the existing `protect` middleware.

### Browser / API Verification & Test Evidence
- 1. Start the server and client, then open the TaskFlow site.
- 2. Click **Sign Up**, create an account, and verify that the dashboard appears and the user name/role is shown.
- 3. Refresh the browser and verify the dashboard remains open instead of flashing back to login.
- 4. Open an account's task, click the task row, add a comment, and verify it appears immediately with author and timestamp.
- 5. Click **Sign out**, then verify login is restored and the stored token is removed.
- 6. For invalid-token prep: set `taskflow_token` to a malformed value, refresh, and verify the app clears it and displays login.

---

## Module 2: Server Core, Configuration & Seed Safety

**Assigned Issue IDs:** TF-010, TF-019, TF-015, TF-008  
**Target Files:** `server/src/server.js`, `server/.env.example`, `server/src/seed.js`

### Status
Completed

### Issues Resolved
- TF-010, TF-019, TF-015, TF-008

### Files Modified
- `server/src/server.js`
- `server/.env.example`
- `server/src/seed.js`
- `server/.env` (local-only configuration; do not submit or commit)
- `ISSUES.md`
- `RESOLVE_LOG.md`

### Root Cause & Implementation Summary
- `TF-010`: Added an early startup guard that exits with status 1 when `JWT_SECRET` is missing, shorter than 32 characters, or equals either the training or documented example placeholder. Added generation guidance to `.env.example` and set a local-only random 64-character hexadecimal secret in `.env`. The issue register's existing title describes a README port mismatch, but this task's TF-010 specification is the JWT secret startup guard; `README.md` remains outside this module's allowed edit scope.
- `TF-019`: Trimmed and filtered comma-separated `CLIENT_URL` origins and used an exact-match CORS callback with credentials enabled. Requests without an `Origin` remain usable; unlisted origins receive no CORS allow-origin header.
- `TF-015`: Replaced both JSON parsers with one `express.json({ limit: "10kb" })` middleware. Oversized JSON is reported as HTTP 413 rather than falling through to the generic 500 handler.
- `TF-008`: The seed script throws in production and exits successfully with a usage message unless `--reset` is present. Database connection and destructive collection clears occur only after both guards pass.

### Browser / API Verification & Test Evidence
- `node --check src/server.js && node --check src/seed.js` — passed.
- `npm test` — passed; the repository currently defines zero tests.
- `JWT_SECRET=short-secret MONGO_URI=not-a-mongodb-uri node src/server.js` — exited 1 with `JWT_SECRET must be set to a strong secret of at least 32 characters.` and did not attempt MongoDB.
- `JWT_SECRET='<generate-a-strong-random-32+-char-secret>' MONGO_URI=not-a-mongodb-uri node src/server.js` — exited 1 with the same validation message; copying the documented placeholder cannot enable startup.
- `JWT_SECRET=01234567890123456789012345678901 MONGO_URI=not-a-mongodb-uri node src/server.js` — passed secret validation and reached MongoDB, then exited 1 with the expected invalid-URI connection error.
- `npm run seed` — exited 0, printed `Seed skipped. To reset and recreate training data, run "npm run seed -- --reset".`, and did not connect.
- `NODE_ENV=production npm run seed` — exited 1 with `Refusing to run destructive seed script in production`.
- `MONGO_URI=not-a-mongodb-uri npm run seed -- --reset` — passed both guards and failed at the deliberately invalid MongoDB URI before any collection operation. The real local database was not reset.
- Live server on port 5501 with `CLIENT_URL='http://localhost:5173, https://trusted.example'`: `/api/health` returned `{"status":"ok"}`; both configured origins returned matching `Access-Control-Allow-Origin` and `Access-Control-Allow-Credentials: true`; `https://untrusted.example` returned no allow-origin header.
- A JSON request larger than 10 KB returned HTTP 413 with `{"message":"Request body exceeds the 10 KB limit."}`.

---

## Module 3: Backend Authentication & Session Security

**Assigned Issue IDs:** TF-013, TF-017, TF-011  
**Target Files:** `server/src/routes/authRoutes.js`, `server/src/controllers/authController.js`, `server/src/middleware/auth.js`

### Status
Completed

### Issues Resolved
- TF-013, TF-017, TF-011

### Files Modified
- `server/package.json`
- `server/package-lock.json`
- `server/src/server.js`
- `server/src/routes/authRoutes.js`
- `server/src/controllers/authController.js`
- `server/src/middleware/auth.js`
- `client/src/api.js`
- `client/src/App.jsx`
- `ISSUES.md`
- `RESOLVE_LOG.md`

### Root Cause & Implementation Summary
- `TF-013`: Added a shared 15-minute authentication limiter with a maximum of 10 requests to both registration and login, plus server-side validation requiring registration passwords to be strings of at least 12 characters. The startup guard for strong JWT secrets is already documented under Module 2; token lifetime remains aligned with the seven-day cookie lifetime.
- `TF-017`: Added `cookie-parser`; login and registration now issue the JWT only in an `HttpOnly`, `SameSite=Lax` cookie with `Secure` enabled in production and a seven-day lifetime. The JWT is no longer included in the JSON response or stored/read by frontend JavaScript. Axios sends cookies with credentialed requests.
- `TF-011`: Preserved the protected `GET /api/auth/me` route and made it resolve the current user from the cookie first, with Bearer authorization as a compatibility fallback. The response exposes only public user fields. Added `POST /api/auth/logout` to clear the session cookie; the frontend checks `/auth/me` on mount and calls logout on sign-out.

### Browser / API Verification & Test Evidence
- `docs/SUBMISSION_CHECKLIST.md` contains no requirement for `Authorization: Bearer` headers; the middleware fallback is retained regardless.
- `cd server && for file in src/server.js src/routes/authRoutes.js src/controllers/authController.js src/middleware/auth.js; do node --check "$file" || exit 1; done && npm test` — exit 0; syntax checks passed and `node --test` reported 0 tests, 0 failures.
- `cd client && npm run build` — exit 0; Vite transformed 89 modules and completed the production build.
- `cd server && npm ls --depth=0` — exit 0; `cookie-parser@1.4.7` and `express-rate-limit@8.7.6` are installed.
- Isolated HTTP smoke checks (Express app with `User` model methods mocked; no MongoDB required) exited 0. Output: `PASS: password validation=400; login/register cookies=HttpOnly, SameSite=Lax, Max-Age=604800; Secure only in production; no token in JSON; /me cookie and Bearer; logout clears cookie; auth errors sanitized; both auth routes rate-limited with standard headers at request 11.` The test also confirmed both catch paths log the simulated internal error while returning only `{"message":"Authentication request failed"}`.
- `localStorage` auth-token access was absent from the changed frontend files after the migration.

---

## Module 4: Projects & Tasks Controllers

**Assigned Issue IDs:** TF-016, TF-001, TF-005, TF-002, TF-003, TF-004, TF-009, TF-007  
**Target Files:** `server/src/controllers/projectController.js`, `server/src/controllers/taskController.js`

### Status
Completed

### Issues Resolved
- TF-016, TF-001, TF-005, TF-002, TF-003, TF-004, TF-009, TF-007

### Files Modified
- `server/src/controllers/projectController.js`
- `server/src/controllers/taskController.js`
- `ISSUES.md`
- `RESOLVE_LOG.md`

### Root Cause & Implementation Summary
- `TF-016`: Added Mongoose ObjectId guards at the start of all six project/task `:id` handlers. Project update/delete now fetch first and permit only the project owner or an admin.
- `TF-001` / `TF-004`: Task update/delete and comment read/create now resolve the task and parent project, then permit only admins, project owners, and project members. Missing tasks/projects return 404; unauthorized callers receive 403.
- `TF-005` / `TF-009`: Project updates use `$set` with only `name` and `description`; task updates use `$set` with only `title`, `description`, `status`, `priority`, `assignee`, and `dueDate`. Task assignees are validated against the parent project's owner/member list, while `owner`, `members`, `project`, and `createdBy` cannot be mass-assigned.
- `TF-002`: Standard task lists are constrained to projects owned by or listing the caller as a member. A requested project ID must be valid and accessible; admins retain global task visibility. Search input must be a string of at most 100 characters and regex metacharacters are escaped before search.
- `TF-003`: Task creation validates the project ID, requires the caller to own or belong to that project, checks any supplied assignee against project membership, and always sets `createdBy` from the authenticated user.
- `TF-007`: Task deletion removes comments before the task. Project deletion removes comments for all contained tasks, then the tasks, then the project. These are ordered sequential operations, not a MongoDB transaction.

### Browser / API Verification & Test Evidence
- `cd server && node --check src/controllers/projectController.js && node --check src/controllers/taskController.js && npm test` — exit 0. Both syntax checks passed; `node --test` reported 0 tests, 0 failures.
- Ran an isolated `node --input-type=module` controller harness with the Mongoose models stubbed — exit 0. Output:
  - `PASS: six :id handlers reject malformed IDs with 400`
  - `PASS: project/task cross-user writes and comment access return 403`
  - `PASS: task listing is project-scoped; admins have global visibility`
  - `PASS: regex metacharacters are escaped; non-string and >100-character searches return 400`
  - `PASS: project/task allowlists preserve owner, members, project, and createdBy`
  - `PASS: task creation enforces project membership and assignee membership`
  - `PASS: task and project deletion clean comments/tasks in the required order`
- This is controller-level verification with mocked persistence; no live MongoDB-backed HTTP test was run.
- Manual API checklist (replace placeholders with actual IDs and use valid authenticated cookie jars for each role):
  1. `curl -i -b owner.cookies -X PUT http://localhost:5001/api/projects/<PROJECT_ID> -H 'Content-Type: application/json' -d '{"name":"Updated","owner":"<OTHER_USER_ID>","members":["<OTHER_USER_ID>"]}'`; expect 200, changed name, and unchanged owner/members. Repeat with a non-owner/non-admin cookie; expect 403.
  2. `curl -i -b outsider.cookies 'http://localhost:5001/api/tasks?project=<FOREIGN_PROJECT_ID>'`; expect 403. As a project owner/member, omit `project` and confirm only accessible-project tasks are returned. Use `?project=bad-id` and expect 400.
  3. `curl -i -b member.cookies 'http://localhost:5001/api/tasks?search=a%2Bb%5B1%5D.%2A'`; verify results match the literal characters rather than regex wildcards. A search longer than 100 characters or a repeated `search` query parameter should return 400.
  4. `curl -i -b member.cookies -X POST http://localhost:5001/api/tasks -H 'Content-Type: application/json' -d '{"title":"Task","project":"<PROJECT_ID>","assignee":"<NON_MEMBER_ID>"}'`; expect 400. Retry with a project member assignee; expect 201 and `createdBy` equal to the authenticated user.
  5. Try task update with `project` and `createdBy` alongside `title`; expect 200 with only `title` changed. A non-member's update, delete, comment read, and comment create against the same task should each return 403.
  6. Delete an owned project containing tasks/comments; expect 200, then verify its tasks and comments are absent in the database. Delete an owned task with comments and verify the comments are removed first.

---

## Module 5: Dashboard Analytics & Documentation

**Assigned Issue IDs:** TF-006, TF-014  
**Target Files:** `server/src/controllers/dashboardController.js`, `README.md`

### Status
Completed

### Issues Resolved
- TF-006, TF-014

### Files Modified
- `server/src/controllers/dashboardController.js`
- `README.md`
- `ISSUES.md`
- `RESOLVE_LOG.md`

### Root Cause & Implementation Summary
- `TF-006`: Replaced creator-only task lookup with an `$or` query that includes tasks created by or assigned to the authenticated user. Status counts now derive independently from exact `"done"`, `"in-progress"`, and `"todo"` values; `pending` no longer uses `total - completed`, and the completion rate is calculated only against the task count.
- `TF-014`: Updated setup documentation to configure `server/.env`, use `npm run seed -- --reset`, and document the actual default backend URL and health endpoint at `http://localhost:5001`. README backend and setup command references now match runtime configuration.

### Browser / API Verification & Test Evidence
- `node --check src/controllers/dashboardController.js` — passed under `cd server`.
- Controller-level output for a mixed set of created and assigned tasks — pending count equals `"todo"` tasks, in-progress count equals `"in-progress"` tasks, completed count equals `"done"` tasks, and the completion rate equals `Math.round(completed / total * 100)`.
- README verification — no stale `http://localhost:5000` or bare backend port `5000` reference remains in `README.md`; setup references `server/.env` and `npm run seed -- --reset`.
- Manual API verification: authenticate as a user who has both created and assigned tasks, call `GET /api/dashboard`, and compare the returned metrics with database/task-list counts. Also compare with an account that has no tasks and verify zero counts and `completionRate: 0`.

---

## Final Project Summary

All 19 issues, **TF-001 through TF-019**, across Modules 1–5 are resolved. The implementation and verification records cover frontend session behavior, backend configuration and seed safety, authentication and authorization, project/task access controls, dashboard analytics, and synchronized setup/documentation guidance.
