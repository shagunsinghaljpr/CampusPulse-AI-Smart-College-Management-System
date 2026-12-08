# Remaining Issues and Verification Tasks

Updated: 2026-12-08.

## Initial audit snapshot (historical; superseded by latest status below)

The following notes describe the initial audit checkpoint. Later implementation and verification batches below supersede these items where they report completion.

## High priority at initial audit

- Run a browser walkthrough for student, approved faculty, pending faculty, and admin. Verify both UI behavior and direct API role denials.
- Configure a separate local/test MongoDB and verify CRUD/persistence across an API restart. Current in-memory demo mode is temporary.
- Verify every admin module and representative faculty/student workflows in the actual browser; source inspection alone is not proof of functionality.
- Check the deployed frontend/API and production account configuration only when production access is available; no hosted configuration was changed.

## Other follow-up

- Confirm Gemini availability and quota with a server-side key; without it, `/api/chat` uses campus knowledge lookup, which is not live Gemini.
- Verify map tile/directions provider connectivity and campus location data.
- Review missing rate limiting and security headers in the API setup before public exposure.
- Consider splitting the approximately 901 KB campus hero chunk and reviewing the dependency `eval` warning from `lottie-web`.
- The README setup command references `server/.env.example`, but that file was absent from the inspected checkout. Correct the README or add a safe example file in a later focused change.
- Run `npm run test:electron` and a responsive/keyboard accessibility walkthrough; neither was run in this audit.

## Known limitations

- With no `MONGO_URI`, data is in-memory and resets on server restart.
- Live AI and map provider functionality depend on external configuration/network availability.
- Demo fee and food payments are simulations only.
- Production deployment and environment verification remain pending; nothing was deployed or changed remotely.

## Batch 1 evidence update (2026-12-08)

The isolated MongoDB and authentication batch passed. The API used a new local test database and confirmed CRUD persistence across server restart; 22 login/JWT/role checks passed. Remaining portal/browser/provider verification below is still outstanding.

## Admin verification update

24 admin API checks passed in the isolated test DB. The notice expiry route's invalid-date 500 was fixed and rechecked as 400. Browser rendering/button tests remain blocked because the CUA environment reported no available browser (`iab` and `chrome` unavailable). The ER visualization therefore remains source-inspected only.

## Faculty/student and environment update

Faculty API checks passed 27/27 and student API scenarios passed 31/31 after correcting test input. Payment success/failure and Food Hub order success/failure are simulation-only and returned dummy transaction references. Gemini is unconfigured; only the explicitly identified campus knowledge fallback was verified. Map records include coordinate and route data, but browser interactions remain unverified. Vite/entry HTTP and local API CORS passed; no browser is available in the execution environment.

## Additional student module finding

Recorded lectures are preview-only in the current source: hardcoded lecture entries feed a simulated player and metadata-generated notes. There is no lecture persistence or real media source. Do not present this as real playback. Completing it requires actual approved lecture records/media and a backend integration.

Vercel/Render configuration has only been source-reviewed; hosted values/runtime remain unverified and unchanged.

## Current verification totals

Authentication/role 24 passed; admin 26 passed; faculty 27 passed; student 34 passed after correcting invalid test inputs. Backend tests passed 24/24 and the production frontend build passed. DELETE persistence was verified after approval: one synthetic test course was removed from the isolated test DB and was absent from the API and MongoDB. Other test records and the database remain intact. The course DELETE route does not cascade, so related synthetic test rows remain in this test-only database.

- No AI Trainer or Prompt Assistant module/API was found by source search. The existing `/api/chat` assistant is separate and was tested only in campus knowledge fallback mode. These features need a concrete definition before building.

## Consolidated status and remaining work (2026-12-08)

Earlier interim sections above are historical snapshots. The latest test result is 36/36 backend tests, 3/3 Electron tests, and a successful frontend build. Part 1 implementation and API/database evidence are complete to the limits stated in `IMPLEMENTATION_REPORT.md` and `TESTING_REPORT.md`.

### Implemented in the continued development pass

- Role-based AI Trainer page uses the existing chat API and reports whether the provider is Gemini or campus knowledge. It does not present the fallback as Gemini.
- Prompt Assistant provides role-specific templates stored in browser local storage; this is deterministic template assistance, not a generative model integration.
- Student/Faculty task and reminder planner persists private task records to MongoDB through `/api/productivity`.
- Faculty attendance page can set present/absent for students enrolled in a course and save to the faculty member's own attendance session. Backend enforces faculty approval, course assignment, enrollment, and input validity.
- Recorded lecture viewer no longer fabricates video playback, view progress, or personalized learning from sample records. Real playback needs approved media URLs/data.

### Still pending or externally blocked

- Browser-based Student, Faculty, and Admin walkthrough, responsive checks, role-switch/logout UI checks, and click-by-click validation. No browser was available in this environment.
- Live Gemini request/quota verification. `GEMINI_API_KEY` is not configured in the test environment; only truthful campus-knowledge fallback behavior is available.
- Real recorded lecture catalog/media and storage.
- Hosted map tiles/directions connectivity and any provider-specific credentials; the existing location/map APIs and data are present, but visual map use was not walked in a browser.
- Production Vercel/Render/Atlas runtime and environment review. Only repository configuration was source-reviewed; no hosted settings were accessed or changed.
- Production hardening review, especially rate limiting and security headers, before public exposure.
- Responsive/accessibility review and final live demonstration in a browser.
- Existing Lottie `eval` dependency warning and large campus hero bundle warning remain.

### Safety and final test status

The isolated database used for live tests was `campuspulse_codex_test_20261208_3ef0c454`. Only synthetic test records were created; the newly created task used for restart verification was deleted after checking. Synthetic department/semester/course fixtures remain isolated and intact. No production data, credentials, hosted settings, deployment, or Git remote was changed. The original campus background video remains in place.

Latest final checks: backend **44/44 pass**, Electron **3/3 pass**, frontend build **pass**, `git diff --check` **pass**. All 18 report endpoints returned 200 against isolated MongoDB; a non-Admin request returned 403. Offline npm audits found zero vulnerabilities in root/server/client lockfiles, subject to the advisory-cache limitation.

## Master prompt requirement checklist (latest batch)

| Area | Status | Evidence / remaining limit |
|---|---|---|
| Admin MongoDB dashboard, department/semester CRUD, links and conflicts | Implemented and tested | Isolated test DB metrics and CRUD/date conflict checks are documented above; synthetic fixture IDs are retained only in that test DB. |
| Admin workflows and authorization | Implemented; API-tested | Earlier Admin API batches cover all 11 module workflows. All are page sections under the existing `/admin` route; browser navigation and post-click refresh remain unverified. Courses are the existing subject records; no duplicate Subject model was introduced. |
| Service Desk assignment | Implemented and API-tested | Admin can assign/unassign to active, approved Faculty; assignment is stored with the existing complaint. Browser interaction remains unverified. |
| Reports: department, student, faculty, enrollment, attendance, academics, Service Desk, campus activity | Implemented and tested | Campus Activity CSV/PDF now reads event records; pending approvals remains as an additional report. All formats are admin-only. |
| Role-separated workspaces and backend RBAC | Implemented; build/API-tested | Dedicated sidebars and protected routes exist; prior auth/API tests passed. Logout switching and actual browser navigation are pending. |
| Faculty attendance and productivity | Implemented and API-tested | Bulk roster validates own session and assigned course; private task planner CRUD is persisted. Full UI walkthrough pending. |
| Student library bookmarks | Implemented and API-tested | Student-only private bookmarks persist in the new collection; browser interaction remains unverified. |
| Faculty assignments, evaluation, timetable, notices, support | Existing workflows; API-tested | Prior faculty API suite: 27/27; visual walkthrough pending. |
| Student academic, service, library, event, food and payment flows | Existing workflows; API-tested | Prior Student scenarios: 34/34; simulated payments only. Visual workflow pending. |
| Genuine Gemini and role assistant | Implemented with explicit fallback; not live-tested | Backend-only key, request timeout, retry once for transient errors, quota/service fallback. No Gemini key configured; local tests exercise helper branches, not the external service. |
| AI Trainer and Prompt Assistant | Implemented; build-tested | Trainer uses the existing role-scoped chat API; prompt templates are local/deterministic, not generative. Browser behavior unverified. |
| Campus map | Existing location/map APIs and UI; API/source-tested | Map uses configured location route data and OSM tiles; no visual browser or provider availability test. It does not invent route coordinates. |
| PWA and Three.js fallback | Implemented in source; build-tested | Service worker excludes API requests from cache; 3D hero has a context-loss fallback path. Install/offline/WebGL behavior not browser-tested. |
| Electron | Implemented; tests passed | Electron static server tests 3/3; no Windows installer build was run in this batch. |
| API headers/rate limits | Implemented and unit-tested | Local in-memory limits protect login/register/chat. A shared rate-limit store is needed before multi-instance scaling. |
| Vercel/Render/Atlas | Source-prepared; hosted access blocked | Config reviewed in source/docs only. No credentials, production environment, hosted services, deployment, or database were accessed. |
| Browser / responsive / accessibility | Blocked by unavailable browser tools | CUA reported no apps or browsers. Exact manual walkthrough steps are in `LOCAL_SETUP_GUIDE.md`. |

### Final regression and remaining blockers

- Frontend production build passes with existing Lottie `eval` and campus hero bundle size warnings.
- The isolated test DB was the only database used for live tests. Synthetic task used for restart testing was deleted; department/semester/course fixtures are retained. No production data was changed.
- The exact manual browser walk is in `LOCAL_SETUP_GUIDE.md` because browser automation is unavailable in this environment.
- Gemini needs `GEMINI_API_KEY` on the backend host for a real provider request. `GEMINI_MODEL` defaults to `gemini-2.5-flash`. Never set the API key as a `VITE_*` variable.
- OpenStreetMap tiles and saved campus routes are used where available; external connectivity and map rendering were not browser-verified.
- Production hosting, Atlas network/DB roles, CORS origins and deployment health require authorized hosted access. No deploy or push was performed.
- Process-local rate limits are not shared across multiple API instances; production scale-out should use a shared limiter store.


## Historical Part 1 progress note (2026-12-08; superseded below)

At that checkpoint, the monitoring/audit UI, department/semester flows, exports, and dashboard metrics were still listed as gaps. They were completed in the subsequent Part 1 implementation and are recorded in the final requirements update below. This paragraph is retained as a dated progress snapshot, not the current status.

## Part 1 final requirements update (2026-12-08)

Completed through code and API/database verification: database-backed dashboard metrics; department CRUD/status/search and department details; semester CRUD/status, overlap validation and optional academic relationships; CSV/PDF reports for all eight requested datasets; authenticated Admin Page controls. No production data was accessed or changed. Test fixtures are retained only in the isolated local DB.

Remaining verification limitation: the CUA environment has no browser apps or tabs, so the Admin portal could not receive a visual, keyboard, and click-by-click walkthrough of all 11 modules. Existing API evidence covers those backend workflows, and the final frontend build passes. No Part 1 implementation gap is currently identified; browser-level confirmation is still pending.
