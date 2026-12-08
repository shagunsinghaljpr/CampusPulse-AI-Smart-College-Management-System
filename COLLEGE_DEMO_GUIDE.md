# College Demonstration Guide

## Before the presentation

1. Open the existing project folder in VS Code.
2. Start the app using `npm run dev` from the root (see `LOCAL_SETUP_GUIDE.md`). Keep the terminal open.
3. Open `http://localhost:4173` and check `http://localhost:5001/api/health`.
4. Confirm `mode` says `mongodb` if you need persistent records. `demo` means data is temporary and resets when the API restarts.
5. Sign in using the existing local development accounts documented in `README.md`. Do not rely on local accounts on the hosted production site.
6. Check the AI status from `aiConfigured`; if false, explain that the assistant is in campus knowledge lookup mode, not live Gemini mode.

## Suggested walkthrough

- **Student:** dashboard/profile, enrolled courses, timetable, attendance, assignment submission, notices, service request, campus map, and demo fee payment.
- **Faculty:** assigned course/student view, attendance session, assignment creation/review, class notice, advising observation, and timetable/location request workflows.
- **Admin:** department/enrollment summaries, ER overview, early-warning observations, notice/course/timetable management, student enrollment, faculty approval, service desk, and campus locations.
- Show demo payments only as a simulation. The system does not transfer money or charge a real account.

Only demonstrate pages that load successfully in the configured environment. Avoid using personal or production records in a classroom walkthrough.

## Architecture explanation

CampusPulse uses React in the browser for pages and interaction. Vite serves the frontend during development and builds static assets for hosting. The browser sends HTTP requests to the Express API. The API verifies JWTs and role permissions, runs business rules, and reads/writes MongoDB through Mongoose when `MONGO_URI` is configured. Local demo mode stores data in server memory instead, so it is temporary.

A simple flow to describe is: **Browser (React) → Express API (authentication and rules) → MongoDB (persistent records)**. For login, the API checks the password hash, returns a signed JWT, and the frontend sends that token on protected requests. Backend role checks are required even when the UI hides a page.

## Role-specific walkthrough order

Sign out between roles so each session demonstrates the correct workspace and permissions. Existing local demo accounts are documented in `README.md`; do not create replacements or use production accounts for a classroom demonstration.

- **Student workspace:** dashboard, courses and timetable, attendance, assignment work, study/library material, notices/events, support and service requests, Campus Map, AI assistant/AI Trainer, task planner, dining and demo payment.
- **Faculty workspace:** dashboard, assigned courses and students, attendance session plus enrolled-student roster, assignments and reviews, timetable, class notices, academic support, Teaching Assistant, task planner, service requests, Campus Map.
- **Admin workspace:** overview/analytics, student and faculty management, departments, semesters, courses and enrollments, timetable, attendance/academic monitoring, early warning, notices, service desk assignment/status/comments, campus locations, reports, system monitoring and audit logs.

Explain limits accurately: demo payments are simulated; AI uses live Gemini only when server configuration reports it available and otherwise uses campus knowledge; Prompt Assistant provides local templates; recorded lectures are previews unless a real media URL is configured.

## Common issues

- **Page/API unavailable:** confirm both terminals are running; use the ports listed in `LOCAL_SETUP_GUIDE.md`.
- **Login rejected:** confirm the local API is running and use the matching account from README. Local demo accounts are not production accounts.
- **Data disappeared after restart:** health says `mode: demo`; configure a local/test MongoDB URI for persistence.
- **Faculty access denied:** faculty accounts may require admin approval and course assignment.
- **Live AI unavailable:** check `aiConfigured`; no key means the local knowledge fallback is active. A quota/network issue may also prevent Gemini responses.
- **Map directions missing:** campus location records or the map tile/network provider may be unavailable.
- **Payment screen:** choose a demo method and explain that the result is simulated. No real money is moved.

## Evidence boundary

Latest backend tests (44/44), Electron tests (3/3), and frontend build passed. The visual browser walkthrough, responsive/accessibility check, and production service check have not been performed; do not claim those have passed.
