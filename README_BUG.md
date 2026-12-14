# TaskFlow Bug Index and Modular Triage Guide

This index is for developers and AI agents. Work through the modules in frontend-first debugging order. The detailed evidence and submission fields are in [ISSUES.md](./ISSUES.md), and implementation tracking is in [RESOLVE_LOG.md](./RESOLVE_LOG.md).

## Module Summary

| Order | Module | Target Files | Issue IDs |
|---:|---|---|---|
| 1 | Frontend UI & Session Persistence (+ minimal `GET /api/auth/me`) | `client/src/api.js`, `client/src/App.jsx`, `server/src/routes/authRoutes.js`, `server/src/controllers/authController.js` | TF-012, TF-018, TF-011 |
| 2 | Server Core, Configuration & Seed Safety | `server/src/server.js`, `server/.env.example`, `server/src/seed.js` | TF-010, TF-019, TF-015, TF-008 |
| 3 | Backend Authentication & Session Security | `server/src/routes/authRoutes.js`, `server/src/controllers/authController.js`, `server/src/middleware/auth.js` | TF-013, TF-017, TF-011 |
| 4 | Projects & Tasks Controllers (Access Control & Data Integrity) | `server/src/controllers/projectController.js`, `server/src/controllers/taskController.js` | TF-016, TF-001, TF-005, TF-002, TF-003, TF-004, TF-009, TF-007 |
| 5 | Dashboard Analytics & Documentation | `server/src/controllers/dashboardController.js`, `README.md` | TF-006, TF-014 |

## Module 1: Frontend UI & Session Persistence

### TF-012 — Hard-coded API base URL
- **Severity & Category:** Medium / Bug
- **Affected File(s) & Verified Line(s):** `client/src/api.js:3`
- **Summary:** The Axios client is tied to `http://localhost:5001/api`, preventing deployment or environment-specific API configuration. Replace it with a Vite environment variable and a safe local fallback.
- **Details:** [TF-012 in ISSUES.md](./ISSUES.md#issue-tf-012)

### TF-018 — Browser session is lost on refresh
- **Severity & Category:** High / Bug
- **Affected File(s) & Verified Line(s):** `client/src/App.jsx:89-96`; `client/src/api.js:4-7`
- **Summary:** The React `user` state starts as `null` and is never restored from the stored token, while the login UI only establishes state after a login call. Add a startup session check against `GET /api/auth/me` and derive loading/authenticated state from that result.
- **Details:** [TF-018 in ISSUES.md](./ISSUES.md#issue-tf-018)

### TF-011 — Missing authenticated-session route and frontend restore
- **Severity & Category:** High / Missing Feature
- **Affected File(s) & Verified Line(s):** `server/src/routes/authRoutes.js:5-6`; `server/src/controllers/authController.js:23-34`; `client/src/App.jsx:89-96`; `client/src/api.js:4-7`
- **Summary:** The app has login and logout but no route that validates the current bearer token and returns the user. Implement `GET /api/auth/me` and call it at application startup before rendering protected UI.
- **Details:** [TF-011 in ISSUES.md](./ISSUES.md#issue-tf-011)

## Module 2: Server Core, Configuration & Seed Safety

### TF-010 — README documents the wrong backend port
- **Severity & Category:** Medium / Bug
- **Affected File(s) & Verified Line(s):** `README.md:35`; `server/src/server.js:29-31`; `server/.env.example:1`
- **Summary:** Documentation says the API uses port `5000`, but the server and environment example default to `5001`. Align the README and setup instructions with the actual configured port.
- **Details:** [TF-010 in ISSUES.md](./ISSUES.md#issue-tf-010)

### TF-019 — CORS policy is not safely origin-scoped
- **Severity & Category:** High / Security
- **Affected File(s) & Verified Line(s):** `server/src/server.js:12-14`
- **Summary:** The CORS setup accepts an environment-derived origin value and credentials, but is not a verified allowlist callback and can be unsafe or fail in production; do not combine credentialed requests with `origin: true` or unrestricted wildcards. In this workspace, line 14 also differs from the historical `origin: true` description.
- **Details:** [TF-019 in ISSUES.md](./ISSUES.md#issue-tf-019)

### TF-015 — Request body parsing and size limit are misconfigured
- **Severity & Category:** Medium / Bug
- **Affected File(s) & Verified Line(s):** `server/src/server.js:15-18`
- **Summary:** Two JSON parsers are registered in succession, with the earlier parser not applying the intended `10kb` limit. Register a single `express.json({ limit: "10kb" })` parser before routes.
- **Details:** [TF-015 in ISSUES.md](./ISSUES.md#issue-tf-015)

### TF-008 — Seed script unconditionally destroys all application data
- **Severity & Category:** Critical / Bug
- **Affected File(s) & Verified Line(s):** `server/src/seed.js:9-12`
- **Summary:** Running the seed script immediately deletes users, projects, tasks, and comments without an environment or confirmation guard. Restrict seeding to explicitly approved disposable environments and require the seed action to opt in.
- **Details:** [TF-008 in ISSUES.md](./ISSUES.md#issue-tf-008)

## Module 3: Backend Authentication & Session Security

### TF-013 — JWT signing configuration is weak or can be missing
- **Severity & Category:** High / Security
- **Affected File(s) & Verified Line(s):** `server/src/controllers/authController.js:5-6`; `server/.env.example:3`; `server/src/middleware/auth.js:9`
- **Summary:** Tokens are signed with an example fallback secret when `JWT_SECRET` is not overridden and expire after seven days. Require a strong secret at startup and use a shorter, explicit session policy.
- **Details:** [TF-013 in ISSUES.md](./ISSUES.md#issue-tf-013)

### TF-017 — Bearer tokens are stored in localStorage
- **Severity & Category:** High / Security
- **Affected File(s) & Verified Line(s):** `client/src/App.jsx:12-14`; `client/src/api.js:4-7`
- **Summary:** The JWT is written to `localStorage`, making it directly readable by injected scripts. Prefer an HTTP-only, Secure, SameSite cookie or other appropriately hardened session mechanism.
- **Details:** [TF-017 in ISSUES.md](./ISSUES.md#issue-tf-017)

### TF-011 — No server-side current-user session check
- **Severity & Category:** High / Missing Feature
- **Affected File(s) & Verified Line(s):** `server/src/routes/authRoutes.js:5-6`; `server/src/controllers/authController.js:23-34`; `server/src/middleware/auth.js:4-17`
- **Summary:** Protected routes verify bearer tokens, but authentication routes provide no `GET /api/auth/me` endpoint to validate and restore a session. Add the route behind `protect` and return only the public user fields.
- **Details:** [TF-011 in ISSUES.md](./ISSUES.md#issue-tf-011)

## Module 4: Projects & Tasks Controllers

### TF-016 — Project mutations lack owner or member authorization
- **Severity & Category:** Critical / Security
- **Affected File(s) & Verified Line(s):** `server/src/controllers/projectController.js:17-26`; `server/src/routes/projectRoutes.js:4-8`
- **Summary:** Any authenticated user can update or delete a project by ID because mutations do not query against the caller's ownership or membership. Restrict mutations with an access-controlled lookup.
- **Details:** [TF-016 in ISSUES.md](./ISSUES.md#issue-tf-016)

### TF-001 — Project update and delete endpoints permit cross-project writes
- **Severity & Category:** Critical / Security
- **Affected File(s) & Verified Line(s):** `server/src/controllers/projectController.js:17-26`
- **Summary:** `findByIdAndUpdate` and `findByIdAndDelete` are executed without filtering for `owner` or `members`. Resolve the project with both its ID and the caller's access constraints before mutating it.
- **Details:** [TF-001 in ISSUES.md](./ISSUES.md#issue-tf-001)

### TF-005 — Project request bodies allow sensitive-field mass assignment
- **Severity & Category:** High / Security
- **Affected File(s) & Verified Line(s):** `server/src/controllers/projectController.js:18`
- **Summary:** The entire project request body is passed to `findByIdAndUpdate`, allowing callers to overwrite protected fields such as owner or members. Explicitly whitelist editable fields.
- **Details:** [TF-005 in ISSUES.md](./ISSUES.md#issue-tf-005)

### TF-002 — Task listing can escape the accessible-project filter
- **Severity & Category:** Critical / Security
- **Affected File(s) & Verified Line(s):** `server/src/controllers/taskController.js:5-16`
- **Summary:** The task filter has no project-access `$in` constraint, and a caller-supplied `project` can override or replace the expected access policy. Add `accessibleIds` and ensure `req.query.project` is intersected/checked against it before constructing the `$in` filter.
- **Details:** [TF-002 in ISSUES.md](./ISSUES.md#issue-tf-002)

### TF-003 — Task creation does not verify project membership
- **Severity & Category:** High / Security
- **Affected File(s) & Verified Line(s):** `server/src/controllers/taskController.js:19-23`
- **Summary:** An authenticated caller can submit any project ID and create a task there without checking owner/member access. Resolve the project and verify membership before creating the task.
- **Details:** [TF-003 in ISSUES.md](./ISSUES.md#issue-tf-003)

### TF-004 — Task mutations and comments lack object-level authorization
- **Severity & Category:** Critical / Security
- **Affected File(s) & Verified Line(s):** `server/src/controllers/taskController.js:26-50`
- **Summary:** Update, delete, and comment operations are not scoped to the caller's accessible projects or ownership. Use access-controlled task/project lookups before any mutation or comment read/write.
- **Details:** [TF-004 in ISSUES.md](./ISSUES.md#issue-tf-004)

### TF-009 — Task updates permit protected-field mass assignment
- **Severity & Category:** High / Security
- **Affected File(s) & Verified Line(s):** `server/src/controllers/taskController.js:26-29`
- **Summary:** The full request body is passed to `findByIdAndUpdate`, so callers may change fields such as `createdBy`, project, or assignee unless authorization and field whitelisting are added.
- **Details:** [TF-009 in ISSUES.md](./ISSUES.md#issue-tf-009)

### TF-007 — Delete operations have inconsistent not-found behavior
- **Severity & Category:** Medium / Bug
- **Affected File(s) & Verified Line(s):** `server/src/controllers/projectController.js:23-26`; `server/src/controllers/taskController.js:32-36`
- **Summary:** Delete handlers return 404 after mutations but do not verify cascading cleanup or authorization consistently. Use access-controlled find-and-delete behavior and ensure related comments are removed only after a confirmed task deletion.
- **Details:** [TF-007 in ISSUES.md](./ISSUES.md#issue-tf-007)

## Module 5: Dashboard Analytics & Documentation

### TF-006 — Dashboard metrics are creator-scoped instead of workspace-scoped
- **Severity & Category:** Medium / Bug
- **Affected File(s) & Verified Line(s):** `server/src/controllers/dashboardController.js:3-15`
- **Summary:** Dashboard totals include only tasks created by the logged-in user, which misses assigned tasks and likely differs from the user's visible workspace. Aggregate tasks from accessible projects or assignments consistently with task listing.
- **Details:** [TF-006 in ISSUES.md](./ISSUES.md#issue-tf-006)

### TF-014 — README setup instructions do not match runtime configuration
- **Severity & Category:** Low / Bug
- **Affected File(s) & Verified Line(s):** `README.md:26-45`; `server/.env.example:1-4`; `server/src/server.js:29-31`
- **Summary:** The README uses a stale port and omits configuration details such as the API environment used by the frontend. Update setup steps and include verified ports and required environment variables.
- **Details:** [TF-014 in ISSUES.md](./ISSUES.md#issue-tf-014)
