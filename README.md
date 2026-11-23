# CampusPulse AI

CampusPulse AI is a MERN campus portal for students, faculty, and administrators. It includes authenticated role-specific dashboards, MongoDB-backed records, an optional Gemini campus assistant, timetable/class management, attendance, notices, events, complaints, and lost-and-found.

## Run locally

Requirements: Node.js 20+ and npm. MongoDB is optional for the in-memory demo; configure it for persistent records.

```powershell
npm install
Copy-Item server\.env.example server\.env
npm install --prefix server
npm install --prefix client
npm run dev
```

The frontend runs at `http://localhost:4173` and the API at `http://localhost:5001`. Vite proxies `/api` requests to the local API, so the browser uses the same API path locally and in production.

## Public deployment with Docker Compose

The Compose setup is intended for a Docker host such as a VPS. It starts MongoDB 7 with persistent storage, the API, and the web app. The web server proxies `/api` to the private API container, and MongoDB/API ports are not exposed publicly.

```powershell
Copy-Item .env.example .env
```

Edit the root `.env` file. Generate both passwords/secrets with Node and copy each output into its corresponding value:

- `MONGO_ROOT_USERNAME`: MongoDB container admin username.
- `MONGO_ROOT_PASSWORD`: generate with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. Base64url avoids URI-reserved characters.
- `JWT_SECRET`: generate a unique secret with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
- `CLIENT_URL`: the exact public site origin, such as `https://campus.example.edu` (no trailing slash).
- `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`, and optionally `INITIAL_ADMIN_NAME`: credentials for the first administrator. The password must be at least 12 characters. These variables are used only if the database has no administrator.

Then start the application:

```powershell
docker compose up --build -d
docker compose logs -f api
```

Open `http://localhost:4173` for a local check, or point your domain and HTTPS reverse proxy at port `4173`. Configure TLS at the reverse proxy/hosting platform before sharing the site publicly. Do not expose MongoDB port `27017` or API port `5001` directly. MongoDB data is stored in the `campuspulse_mongo_data` Docker volume; back it up regularly and do not run `docker compose down -v` unless you intend to delete the database. `GEMINI_API_KEY` and SMTP credentials are optional and should be configured as server-side environment variables, never as `VITE_*` variables.

## Configure database and AI

- For local development, set `MONGO_URI` in `server/.env` to a local MongoDB URI or leave it unset to use temporary demo data. Docker Compose builds the production `MONGO_URI` for its private MongoDB service. For production, MongoDB and a `JWT_SECRET` of at least 32 characters are required; production startup fails rather than silently using temporary data.
- Production starts without demo users or demo campus records. It creates the initial administrator from the `INITIAL_ADMIN_*` environment variables when the database has no admin. If it detects built-in demo accounts from an older database, startup stops instead of exposing those accounts. Starter departments are provided; use the admin workspace to create courses, assign faculty, enroll students, and publish notices.
- MongoDB uses one database (`campuspulse`) with collections rather than one database per table. The app creates these 16 collections on startup:

  | Collection | Purpose |
  | --- | --- |
  | `users` | Student, faculty, and admin accounts |
  | `departments` | Academic departments |
  | `courses` | Course catalog and faculty assignment |
  | `timetable` | Course meeting schedule |
  | `attendanceSessions` | Time-limited faculty check-in sessions |
  | `attendanceRecords` | Student attendance results |
  | `assignments` | Course assignments and deadlines |
  | `announcements` | Role-targeted campus notices |
  | `events` | Campus event details and registrations |
  | `complaints` | Student service requests and status |
  | `notifications` | User-facing alerts |
  | `libraryItems` | Library catalog and availability |
  | `admissions` | Admission cycles |
  | `placements` | Placement drives |
  | `lostFound` | Lost-and-found reports |
  | `resources` | Academic and support links |
- Public student registrations begin with no course enrollments. An administrator assigns course access from the student directory.
- Use a fresh production database. Do not point a public deployment at a database containing development/demo accounts or personal test data.
- Set `GEMINI_API_KEY` to a Google AI Studio API key to enable Gemini answers. `GEMINI_MODEL` defaults to `gemini-2.5-flash`. The key stays on the server and is never sent to the browser. The assistant grounds answers in the signed-in user's permitted timetable, courses, attendance, notices, assignments, and public events. Without the key it uses the included campus knowledge/data lookup mode.
- SMTP credentials are optional. Without them, notification attempts are logged as queued for local development.

Do not commit `.env` files or expose provider keys in `VITE_*` variables.

## Development demo accounts

These accounts are available only in development mode. Production builds omit the preset login controls and production databases are not seeded with these users:

| Role | Email | Password |
| --- | --- | --- |
| Student (Shagun Singhal) | `shagunsinghal.pr@gmail.com` | `Student@123` |
| Faculty | `faculty@campuspulse.edu` | `Faculty@123` |
| Administrator | `admin@campuspulse.edu` | `Admin@123` |

Public registration accepts student or faculty roles only; administrator access cannot be self-assigned.

## Modules

- Role-specific overview dashboards with 30-second refresh
- Student profile, enrolled courses, weekly timetable, class locations, and faculty
- Attendance history, expiring faculty QR/code sessions, and duplicate/enrollment checks
- College notices with role-based audiences and administrator/faculty publishing
- Events and registration
- Complaint tracking and lost-and-found listings
- Campus FAQ assistant with Gemini integration and campus data grounding
- Administrator workspace with live department enrollment charts, summary tables, an ER relationship diagram, student directory, course enrollment management, notices, and conflict-checked timetable scheduling

The local demo uses an in-memory store if `MONGO_URI` is unset; its data resets when the server restarts. Configure MongoDB to retain changes across restarts. Production requires MongoDB.
