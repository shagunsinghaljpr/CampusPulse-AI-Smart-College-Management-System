# Testing Report

Run date: 2026-12-08.

## Executed checks

| Check | Result | Notes |
|---|---|---|
| `npm test --prefix server` | PASS | 24 tests passed; 0 failed. Coverage includes configuration validation, assignment helpers, dashboard calculations, food calculations, complaints, map permissions, and demo payments. |
| `npm run build --prefix client` | PASS | Vite transformed 3,274 modules and emitted the production bundle. |

## Build warnings

- `lottie-web` contains `eval`; Vite warns this can pose security/minification risks. It is a dependency warning, not a failed build.
- The campus hero canvas JavaScript chunk is about 901 KB minified; Vite reports chunks over 500 KB. Consider code splitting if load time is a concern.

## Not run / not verified

- Browser UI, mobile breakpoints, keyboard/accessibility walkthrough.
- API integration against a running server.
- Login/role behavior against seeded or production accounts.
- MongoDB CRUD and persistence across restart.
- Gemini provider request or quota.
- Vercel/Render health, CORS, or deployment behavior.
- Electron test suite (`npm run test:electron`).

The passing tests/build do not establish that the untested flows work. Do not present those as verified.

## Functional verification update — Batch 1 (2026-12-08)

| Check | Result | Evidence |
|---|---|---|
| MongoDB mode | PASS | Test API health reported `mongodb`; API was started with a loopback URI for isolated DB `campuspulse_codex_test_20261208_3ef0c454`. |
| MongoDB CRUD persistence | PASS | Admin created a uniquely coded test course. API read succeeded before restart and after restart; direct MongoDB read found the document. Test course ID: `a429f809-0905-44eb-bcd5-e3de9d027fa1`. |
| Login/JWT/protected routes/role checks | PASS | 22 checks passed across student, faculty, admin, missing token, invalid JWT, dashboards, academic endpoint, faculty attendance endpoint, and admin user listing. |
| Failures | None | No failures in this batch. |

Test database is separate and retained; it was not dropped or cleared. Existing demo credentials were read from the checked-in README for the login checks and were not modified or printed in the result.

## Admin API verification update — Batch 2 (2026-12-08)

- **24/24 admin API checks passed after the fix.** Covered department/dashboard/directory reads; observations; notices; course update; synthetic student enrollment; synthetic faculty approval; timetable create/update and invalid input; service desk status; map location create/update and invalid coordinates.
- Invalid notice expiry initially reproduced a 500. After updating the route validation, the same input returned 400 and a valid update returned 200. This is recorded as a reproduced-and-fixed defect, not a final test failure.
- No browser UI was available for visual confirmation of the static ER diagram or actual form/button interactions.

## Faculty/student/provider verification update — Batch 3 (2026-12-08)

- Faculty APIs: **27/27 passed**, including course/student restrictions, attendance, coursework and review, academic record publishing, requests, service desk, and role denial.
- Student API scenarios: **31/31 passed after correcting test inputs**. Initial exploratory attempts included one wrong attendance field (`sessionId` is the returned key) and a Food Hub subtotal below the configured restaurant minimum. Corrected requests passed; these were fixture/input errors, not application failures.
- Demo payment API: simulated fee failure and success returned generated `DEMO-` transaction IDs, demo-mode flags, and expected history/status. Food Hub failure and success returned `DEMO-FOOD-` references and simulated outcomes. No real money was involved.
- Campus map API: existing test data contains 7 locations, 6 coordinate pairs, and 6 configured route records across 5 locations. Actual map rendering/search/directions were not browser-tested.
- AI: live Gemini was **not configured** (`/api/health` `aiConfigured: false`). Student/faculty/admin chat returned `provider: campus-knowledge`, `liveAiConfigured: false`; this is the explicit fallback, not Gemini.
- HTTP frontend checks: Vite `/` and `/src/main.jsx` returned 200; API CORS allowed `http://localhost:4173`. No browser walkthrough was possible because no browser surface is available.
- Re-run quality checks: backend tests **24/24 passed**; frontend build succeeded with the existing Lottie `eval` and large-chunk warnings.

## Additional student/deployment review

- Event registration, placement application, and lost-and-found create/claim each passed against the isolated test database.
- Recorded lectures are **not verified as a real feature**: source has hardcoded sample metadata and a simulated viewer/progress/notes action; no backend lecture model/API or real media asset was found.
- Deployment files were statically reviewed. No production endpoints were contacted, and no settings were changed.

## Final current-pass totals

- Authentication and role APIs: 24 passed (22 base checks plus admin self-registration denial and pending faculty login denial).
- Admin APIs: 26 passed (24 workflow checks plus timetable and campus-location request approval).
- Faculty APIs: 27 passed.
- Student API scenarios: 34 passed after correcting three input/fixture mistakes.
- Additional AI role checks: admin, faculty, and student each returned an explicitly identified campus-knowledge fallback; live AI flag remained false.
- Read-only MongoDB counts confirmed persistence for synthetic accounts and workflow records. The test database is retained. DELETE persistence passed after the user approved removal of one synthetic test course: API and direct MongoDB reads both confirmed absence.

- Source search found no AI Trainer or Prompt Assistant module/API. No behavior is claimed for them.


## DELETE persistence result

User approved deletion of only test course ID `a429f809-0905-44eb-bcd5-e3de9d027fa1`. API DELETE succeeded; API listing omitted it; direct MongoDB query returned `documentCount: 0`. No other data was deleted. Other synthetic test rows referencing that course remain because the route does not cascade.

## Part 1 implementation batch — admin monitoring and access controls (2026-12-08)

- Added admin-only `GET /api/admin/system` with API uptime, live MongoDB/demo mode, Gemini configured flag, in-process sanitized error summaries, audit persistence status, and audit counts.
- Added admin-only `GET /api/admin/audit-logs` (bounded 1–100 page size) and MongoDB-backed `adminAuditLogs` records. Mutation records contain actor ID, HTTP action, resource, response status, and timestamp; request bodies and path identifiers are not retained.
- Added admin account activation status. New users default active; legacy records without the field remain active. Deactivated accounts are blocked at login and on existing JWTs. Admins cannot deactivate themselves or the last active administrator.
- Live verification used local test MongoDB `campuspulse_codex_test_20261208_3ef0c454`: status `mongodb`; new synthetic student was created, deactivated (login and existing-token requests returned 403), reactivated, and login succeeded. Admin audit entries persisted and surfaced through the API. An invalid notice request returned 400 and was captured without request data.
- Added focused backend tests for admin-only monitoring/audit access, limits, mutation persistence, and body exclusion. Backend suite now passes 27/27. Frontend production build is pending this batch.
- One audit entry from the first integration pass retains the coarse resource label `api`; resource extraction was corrected and subsequent user-status records are labeled `users`. This historical synthetic log entry is in the isolated test DB and was not edited or removed.
- Completed the existing Admin Page integration: current API/database/Gemini/error status and latest eight audit entries are visible in the workspace. `npm run build` completed successfully; existing `lottie-web` `eval` and large-chunk warnings remain.

## Part 1 final requirements — dashboard, departments, semesters, exports (2026-12-08)

### Dashboard and live MongoDB evidence

- Added Mongo aggregation based metrics through the existing `GET /api/dashboard/admin` endpoint. It fetches student/faculty/department/course totals, valid enrollment pairs (student + existing course), all department buckets (including zeros), attendance statuses/rate, published academic performance, pending faculty/course/timetable approvals, Service Desk counts by status, events/registrations, and new Service Desk requests over 30 days.
- Live test API health reported `mongodb`; dashboard `source` was `mongodb`. Snapshot at verification: 3 students, 3 faculty, 5 departments, 9 courses, 8 valid enrollments, 2 present attendance rows and 0 absent (100%), 2 published grade rows with 88% average, pending 1 faculty / 1 course proposal / 0 timetable requests, 4 Service Desk tickets, 2 events / 237 registrations, and 2 new tickets in 30 days. Values reflect the isolated test database and its synthetic fixtures, not production campus data.
- Department chart and summary now use the dashboard endpoint's database results. Empty state and aggregation behavior are covered by unit tests. The older unused in-memory dashboard builder was removed.

### Departments and semesters

- Admin department list supports search and returns department students, assigned faculty, courses, counts and enrollments. Create/edit/activate/deactivate APIs are Admin-only, validate duplicate name/code and persist through the existing `departments` collection. Existing department records were retained.
- Added one `Semester` collection/model because none existed; `semesterId` is optional on existing Course, TimetableEntry, and AcademicRecord records, preserving old records. Admin create/list/edit/activate APIs validate strict date-only values, duplicate code/name per academic year, and overlapping active date ranges. No semester delete endpoint was added.
- Live test DB created a synthetic department and semester, exercised duplicate checks (409), date-overlap check (409), invalid/inactive associations (400), activation/deactivation, search/detail responses, and a course linked to the semester. Direct read-only MongoDB checks confirmed the department, semester, and linked course persisted. Test records were left in the isolated DB; no records were deleted.

### CSV/PDF exports

- Added Admin-only CSV and PDF report downloads for student directory, faculty directory, department summary, course enrollments, attendance, academic performance, pending approvals, and Service Desk (8 reports × 2 formats).
- All 16 live download endpoints returned HTTP 200. The CSV student report contained an actual database student row and no password hash field. Every PDF returned `%PDF-1.4`; the live student PDF contained a student row, title, generation date, and column headings. Empty report behavior and CSV formula-injection escaping are covered by tests.
- Admin Page now exposes CSV/PDF download buttons using authenticated blob downloads.

### Admin modules and checks

- Existing Batch 2 API evidence remains: 24 admin checks covered enrollment/department views, early-warning observations, notice publishing/update/expiry validation, course CRUD/assignment, student enrollment, timetable create/update/validation, faculty approval, Service Desk workflow, and campus location CRUD/validation. Later checks covered timetable and location approval paths. The ER relationship diagram is present in the Admin Page source.
- This environment reports no browser apps or browser tabs. Therefore, the 11 modules' visual page loading, keyboard behavior, and click-by-click browser walkthrough are not claimed as completed. Frontend production build passed.
- Final backend suite: **34/34 passed**. Frontend `npm run build`: passed; existing Lottie `eval` and large-chunk warnings remain. No production DB, deployment, or Git push was accessed.

Synthetic fixtures for this batch remain in `campuspulse_codex_test_20261208_3ef0c454`; the database was not cleared or reset.

### Admin module verification crosswalk

| Module | Backend/API evidence | Browser interaction |
|---|---|---|
| Course Enrollments by Department | Mongo aggregate supplies per-department valid enrollment counts; live dashboard returned five buckets. | Not run; no browser available. |
| Department Summary | Live dashboard plus admin department list/details returned course, student, faculty and enrollment counts. | Not run. |
| Campus Data Model / ER | Diagram is present in the existing Admin Page source; unchanged. | Not visually verified. |
| Academic Support / Early Warning | Prior isolated API batch covered observation create/read and student support aggregates. | Not run. |
| Official Notices | Prior isolated API batch covered publish/update/delete and invalid expiry handling. | Not run. |
| Academic Courses | Prior isolated API batch covered create/update/assignment and validation; this batch verified a Mongo-persisted course-semester link. | Not run. |
| Timetable | Prior isolated API batch covered schedule/update/conflict validation and request approval; optional semester link is inherited from the course. | Not run. |
| Student Directory / Enrollment | Prior isolated API checks covered directory and enrollment; admin status control was separately tested in the prior batch. | Not run. |
| Faculty Approval | Prior isolated API batch covered pending queue and approval workflow. | Not run. |
| Service Desk | Prior isolated API batch covered queue and status workflow; report CSV/PDF downloads also returned actual rows. | Not run. |
| Campus Map / Locations | Prior isolated API batch covered location create/update/read/validation and approval requests. | Not run. |

A full browser check of page rendering, form controls, buttons and post-action refresh remains outstanding. This limitation is due to the computer-use inventory returning no available browsers/apps, not a failed application test.

The final test run passed 34/34. Earlier in development, new test fixtures first exposed a missing mocked `.find()` and a malformed aggregation projection; both were corrected before the passing final run.

The existing dashboard response compatibility was checked after expansion: legacy fields remain present alongside Mongo metrics; the original Dashboard page can continue reading its prior shape.

## Consolidated final verification (2026-12-08)

This is the latest result set and supersedes earlier interim counts above where they differ.

| Check | Result | Evidence / limits |
|---|---|---|
| Backend suite | PASS — 44/44 | `npm test --prefix server`; includes dashboard/export helpers, Admin management/system, service desk assignment/scoping, map, payments, productivity ownership, library bookmarks, faculty bulk attendance, rate limiting/security headers, and Gemini retry/fallback. |
| Electron suite | PASS — 3/3 | `npm run test:electron`; SPA history, byte ranges, and missing assets. |
| Frontend production build | PASS | `npm run build --prefix client`; existing Lottie `eval` warning and 901 KB campus hero chunk warning remain. |
| Git whitespace check | PASS | `git diff --check`; only CRLF normalization notices. |
| Isolated MongoDB API | PASS | Live server port 5102 reported `mongodb`; Admin dashboard source was `mongodb`. Database: `campuspulse_codex_test_20261208_3ef0c454`. |
| Productivity CRUD persistence | PASS | Synthetic student task created, survived API restart, was fetched after restart, then deleted. Admin POST returned 403. No other data was deleted. |
| Department/semester/course-semester | PASS | Synthetic fixture links tested; duplicate and invalid references rejected; CRUD/date conflicts validated; persisted relationship survived restart. Existing fixtures were active and left unchanged. |
| Admin exports | PASS — 18 endpoints | All nine report types (eight master-prompt types plus the retained Pending Approvals report) in CSV and PDF returned 200 from the isolated MongoDB API. Campus Activity contained 2 actual event rows. Headers, generated date, content, PDF structure and authorization were checked. Empty-state behavior used empty model/helper inputs, not a cleared live database. |
| Admin dashboard metrics | PASS | Mongo metrics reconciled to direct isolated DB reads: students 3, faculty 3, departments 6, courses 10, valid enrollments 8; attendance 2 present/0 absent; published academic rows 2 at 88%; pending faculty 1/course 1/timetable 0; service desk 4; events 2. |
| Browser walkthrough | NOT RUN | CUA browser inventory was empty. No visual UI, mobile, keyboard, or click-through claims are made. |
| Gemini / hosted deployments | NOT LIVE-TESTED | Gemini is not configured; fallback is explicit. Vercel/Render were source-reviewed only and unchanged. |

## New portal feature test coverage

- Faculty attendance roster API test confirms unauthenticated and wrong-role denial; own-session and assigned-course constraints; enrolled-student checks; duplicate/invalid status validation; create/update persistence.
- Productivity API test confirms task validation, ownership privacy, role denial, create/update/delete persistence.
- Library bookmark API test confirms student-only access, private ownership, duplicate/missing item validation, and persistence callbacks. A live isolated MongoDB bookmark survived API restart; Faculty got 403 and the synthetic bookmark was deleted afterward.
- Service Desk assignment test confirms only Admin can assign/unassign, only active approved faculty are accepted, assignee metadata is returned, and the existing complaint document is persisted. UI changes are included in the production build, but browser interaction is unverified.
- Live test DB run confirmed task persistence after API restart. The synthetic verification task was removed after the check.

## Security and AI resilience checks

- API security-header middleware emits `nosniff`, frame denial, a restrictive API CSP, referrer policy, and permissions policy. HTTPS production mode adds HSTS.
- In-memory rate limits now protect login (120 per IP and 10 per IP/account identifier per 15 minutes), registration (10 per IP per hour), and chat (30 per IP per minute); forwarded IP handling trusts one proxy in production. This limiter is process-local and should be replaced with a shared store before horizontal scaling.
- Gemini helper tests verify one retry on transient 5xx/network errors and explicit campus-knowledge fallback on quota/service failure. No real Gemini request was possible because no authorized key is configured.
- `.gitignore` now excludes `.env.*` while allowing safe `.env.example` templates. Added `server/.env.example` contains placeholders and local-only MongoDB configuration, no secrets.

## Dependency audit

Offline `npm audit` checks returned **0 vulnerabilities** for the root, server, and client lockfiles. The audit ran with npm's local advisory cache because network access was unavailable; repeat online before a public release to include current advisories.

## Final completion status

- Latest backend regression: **44/44 passed**.
- Electron: **3/3 passed**; frontend production build passed; `git diff --check` passed.
- The isolated MongoDB API returned `mode: mongodb`; dashboard source was MongoDB; all 18 report downloads succeeded; non-Admin Campus Activity export was denied with 403.
- CUA browser inventory remains empty, so no visual portal walkthrough is claimed. No hosted deployment, production DB, Atlas or provider credential was accessed.

No production database, accounts, hosted configuration, or remote repository was touched. The original campus background video and existing demo credentials were left intact.
