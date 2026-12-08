# Local Setup Guide

These commands follow the scripts in the root, `client`, and `server` package files. Local development uses Vite on port 4173 and the API on port 5001; Vite proxies `/api` to the API.

## 1. Open the project

Open the existing `CampusPulse AI — Smart College Management System` folder in VS Code. Keep the current files and Git changes intact.

## 2. Install dependencies (if needed)

From the project root PowerShell terminal:

```powershell
npm install
npm install --prefix server
npm install --prefix client
```

## 3. Configure local backend

The server reads `server/.env` through dotenv. Keep its values private. Before starting the root `npm run dev` script, confirm locally that `MONGO_URI` points to a local/test database; do not assume its target. A safe `server/.env.example` is included with placeholders and a local-only URI. Do not copy production secrets into a shared file.

If `MONGO_URI` is unset, the server deliberately runs with temporary in-memory demo data. Records will not persist across server restarts. To verify MongoDB persistence, use a local/test database you control and configure `MONGO_URI` in `server/.env`; do not point experiments at production data.

## 4. Start the application

From the root, run:

```powershell
npm run dev
```

This runs the backend and frontend concurrently. Open `http://localhost:4173`; the backend API is `http://localhost:5001`.

Alternatively, start terminals separately:

```powershell
npm run dev --prefix server
npm run dev --prefix client
```

## 5. Check backend/database

Open `http://localhost:5001/api/health`. `mode` is `mongodb` when connected and `demo` when using in-memory data. `aiConfigured` indicates whether the server has a Gemini key; it does not display the key.

## 6. Sign in

For local development accounts, use the existing **Development demo accounts** section in `README.md`. Do not change those accounts. Production account behavior depends on the configured production database; production does not seed the local demo accounts.

## 7. Build and tests

```powershell
npm test --prefix server
npm run build
```

The backend tests and frontend build passed during this audit. See `TESTING_REPORT.md` for warnings and unverified checks.


## Test environment used for verification

An earlier verification API run used `http://localhost:5101` against the isolated MongoDB database `campuspulse_codex_test_20261208_3ef0c454`. The final API verification used port `5102`; both used that isolated database. The Vite frontend ran on `http://localhost:4173` with an explicit API URL during the earlier run. The database was retained and not reset or dropped. The synthetic records are test-only and should not be presented as production campus data.

## Final verification commands

From the project root, the configured scripts are:

```powershell
npm run dev
npm test --prefix server
npm run build
npm run test:electron
```

The default development API port is `5001` and Vite is `4173`; if Vite reports that the port is occupied, it may select the next port. Confirm the actual terminal output and API URL before opening the app. Check `/api/health` and confirm `mode: mongodb` before relying on persistence. The final API verification used a separate isolated test database on port `5102`; stop only that explicitly started process when finished.

The latest consolidated results are in `TESTING_REPORT.md`: backend 44/44, Electron 3/3, frontend build passed. Offline npm advisory audits reported zero vulnerabilities using the local cache. A visual browser walkthrough is still pending because browser automation was unavailable in the verification environment.

## Manual browser verification checklist

1. Start `npm run dev`, open the exact Vite URL printed by the client terminal, and open `http://localhost:5001/api/health`. Confirm the frontend loads, `mode` reports the intended database mode, and the page has the original campus video with its user playback control.
2. Sign in as each existing local demo role from `README.md`, signing out between roles. Confirm the landing redirect is Admin `/admin`, Faculty `/faculty`, or Student `/home`, and that the sidebar changes after each login.
3. For Admin, visit every grouped sidebar link. The Admin tools are sections on the `/admin` page: inspect each anchor, search/filter, submit a valid and invalid form against synthetic test data, check that the section refreshes, and download each CSV/PDF report. Do not use production data.
4. For Faculty, visit Dashboard, My Courses, My Students, Attendance, Assignments/Evaluation, Timetable, Performance, Class Notices, Academic Support, Assistant/Trainer/Prompt Assistant, Tasks, Service Requests, Map, Food, Events, Payments, and Profile. Confirm other users' courses/students are not listed. Create one test attendance session and save the roster only against a synthetic course.
5. For Student, visit Dashboard, Attendance, Courses, Assignments, Academics, Resources, Library (search, bookmark/remove bookmark, and reserve), Recorded Lectures, Timetable, Notices, Events, Food Hub, Complaints, Map, Assistant/Trainer/Prompt Assistant, Tasks, Games, Lost & Found, Demo Payments, Certificates, Admissions, Placements, and Profile. Confirm all academic/personal data belongs to the signed-in student. Treat recorded media as preview-only unless real media is configured.
6. In browser DevTools Console, verify API role denials using the current token: `fetch('/api/dashboard/admin',{headers:{Authorization:'Bearer '+localStorage.getItem('campuspulse-token')}}).then(async r=>console.log(r.status,await r.text()))`. A Student or Faculty token should receive 403. For an Admin token, the same request should return 200; a Student-only endpoint such as `/api/academics/mine` should return 403.
7. Repeat role switching with a full logout each time. At mobile widths (e.g. 390×844 and 768×1024), open/close the sidebar, visit representative pages and confirm content remains usable. Use keyboard Tab/Enter/Escape on navigation, forms, dialogs and logout.
8. Test expected limitations honestly: no Gemini key means campus-knowledge mode; payment results are simulations; map routes exist only where route data is configured; real lecture playback needs media.

Use a separate test database before submitting any mutation. Never test deletes or account activation against a production database.
