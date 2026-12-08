# CampusPulse AI

CampusPulse AI is a MERN campus application for students, faculty, and administrators. It includes an installable workspace, authenticated role-specific dashboards, MongoDB-backed records, an optional Gemini campus assistant, timetable/class management, attendance, notices, events, complaints, lost-and-found, and a live newsroom.

## Run locally

Requirements: Node.js 20+ and npm for web development. Windows installer builds require Node.js 22+ and Windows. MongoDB is optional for the in-memory demo; configure it for persistent records.

```powershell
npm install
if (-not (Test-Path server\.env)) { Copy-Item server\.env.example server\.env }
npm install --prefix server
npm install --prefix client
npm run dev
```

The frontend runs at `http://localhost:4173` and the API at `http://localhost:5001`. Vite proxies `/api` requests to the local API, so the browser uses the same API path locally and in production.

On Windows, double-click `Open CampusPulse.bat` to start whichever local services are not already running and open `http://127.0.0.1:4173`. Keep the API and web terminal windows open while using the app. A Desktop shortcut can point to this file for one-click access after restarts.

## Technology stack

- **Frontend:** React 18, React Router 7, Vite 6, Framer Motion, GSAP, Three.js with React Three Fiber/Drei, Recharts, and Lucide icons.
- **Backend:** Node.js (ES modules), Express 4, Mongoose 8, MongoDB, Socket.IO, JWT authentication, bcrypt password hashing, Multer uploads, Nodemailer, and QRCode generation.
- **Supporting tools and integrations:** npm, Docker Compose, Vite API proxy, and optional Gemini AI.
- **Languages:** JavaScript (JSX) and CSS.

## Public deployment with Docker Compose

The Compose setup is intended for a Docker host such as a VPS. It starts MongoDB 7 with persistent storage, the API, and the web app. The web server proxies API, image-upload, and live-match traffic to the private API container, and MongoDB/API ports are not exposed publicly.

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

Open `http://localhost:4173` for a local check, or point your domain and HTTPS reverse proxy at port `4173`. Configure TLS at the reverse proxy/hosting platform before sharing the site publicly. Do not expose MongoDB port `27017` or API port `5001` directly. MongoDB data is stored in the `campuspulse_mongo_data` Docker volume and uploaded item photos in `campuspulse_uploads`; back them up regularly and do not run `docker compose down -v` unless you intend to delete persistent data. `GEMINI_API_KEY` and SMTP credentials are optional and should be configured as server-side environment variables, never as `VITE_*` variables.

## Configure database and AI

- For local development, set `MONGO_URI` in `server/.env` to a local MongoDB URI or leave it unset to use temporary demo data. Docker Compose builds the production `MONGO_URI` for its private MongoDB service. For production, MongoDB and a `JWT_SECRET` of at least 32 characters are required; production startup fails rather than silently using temporary data.
- Production starts without demo users or demo campus records by default. It creates the initial administrator from the `INITIAL_ADMIN_*` environment variables when the database has no admin. For a controlled demo deployment only, setting `ENABLE_PRODUCTION_DEMO_ACCOUNTS=true` inserts missing built-in demo users with bcrypt-hashed passwords; it never updates an existing user or password. It skips the demo Admin when `INITIAL_ADMIN_EMAIL` is configured so those initial-admin credentials take precedence. If demo accounts are found in production while this opt-in is disabled, startup stops instead of exposing them. Starter departments are provided; use the admin workspace to create courses, assign faculty, enroll students, and publish notices.
- MongoDB uses one database (`campuspulse`) with collections rather than one database per table. The app creates these 42 collections on startup:

  | Collection | Purpose |
  | --- | --- |
  | `users` | Student, faculty, and admin accounts |
  | `departments` | Academic departments |
  | `semesters` | Academic year and semester date ranges |
  | `courses` | Course catalog and faculty assignment |
  | `timetable` | Course meeting schedule |
  | `attendanceSessions` | Time-limited faculty check-in sessions |
  | `attendanceRecords` | Student attendance results |
  | `attendanceCorrections` | Student attendance correction requests and review state |
  | `assignments` | Course assignments and deadlines |
  | `assignmentSubmissions` | Student written responses, submission timestamps, and faculty reviews |
  | `announcements` | Role-targeted campus notices |
  | `events` | Campus event details and registrations |
  | `academicRecords` | Course marks, grades, semester and publication status |
  | `academicObservations` | Faculty student support observations |
  | `productivityTasks` | Private Student/Faculty tasks and reminders |
  | `complaints` | Student service requests and status |
  | `supportAppointments` | Student support appointment requests |
  | `notifications` | User-facing alerts |
  | `libraryItems` | Library catalog and availability |
  | `libraryBookmarks` | Private student bookmarks for library catalog items |
  | `libraryReservations` | Per-student book reservation state |
  | `admissions` | Admission cycles |
  | `placements` | Placement drives |
  | `placementApplications` | Per-student placement applications |
  | `certificates` | Student certificate records |
  | `lostFound` | Lost-and-found reports |
  | `lostFoundClaims` | Claims against lost-and-found records |
  | `campusLocations` | Campus map locations, route metadata, and facilities |
  | `courseProposals` | Faculty course proposals awaiting review |
  | `timetableRequests` | Faculty timetable change requests |
  | `locationRequests` | Faculty campus location correction requests |
  | `adminAuditLogs` | Sanitized administrator mutation audit events |
  | `resources` | Academic and support links |
  | `foodCategories` | Food Hub category catalogue |
  | `foodRestaurants` | Campus restaurant hours, delivery, and availability |
  | `foodItems` | Menu, INR prices, dietary labels, and availability |
  | `foodCarts` | Per-user persisted cart contents and coupon selection |
  | `foodAddresses` | Per-user delivery addresses |
  | `foodCoupons` | Administrator-managed discounts |
  | `foodOrders` | Server-priced order snapshots and status history |
  | `foodPayments` | Demo-only Food Hub payment methods, transaction references, amounts, and simulated statuses |
  | `demoPayments` | Fictional student/faculty fee simulations, statuses, and dummy transaction IDs; never real payment credentials |

Faculty bulk attendance writes to the existing `attendanceRecords` collection through the faculty-only `/api/attendance/sessions/:sessionId/records` endpoint. Student and faculty private tasks use the `/api/productivity/tasks` endpoints. Admin CSV/PDF exports are available from `/api/admin/reports/:report.:format`, including department, student, faculty, enrollment, attendance, academic performance, Service Desk, campus activity, and pending approvals reports.

Student library bookmarks use the student-only `/api/library/bookmarks` endpoints and are stored in `libraryBookmarks`.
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
These preset accounts are for local development only. On the deployed Vercel frontend, register a student/faculty account against the production API; use the administrator email and password configured in the API host's `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` settings. Production does not seed these demo accounts.

## Modules

- Role-specific overview dashboards with 30-second refresh
- Installable PWA workspace for phones, tablets, laptops, and desktops, with a dark navy-and-violet design system, touch-friendly navigation, safe-area spacing, a muted, user-controllable campus-video backdrop, attendance and coursework charts, and assignment tables
- World and India headlines from The Hindu RSS feed, with publisher attribution, images, refresh, and original-story links
- Student profile, enrolled courses, weekly timetable, class locations, and faculty
- Student library bookmarks and private student/faculty task reminders persist in MongoDB (`libraryBookmarks` and `productivityTasks`)
- Attendance history, expiring faculty QR/code sessions, and duplicate/enrollment checks
- College notices with role-based audiences and administrator/faculty publishing
- Events and registration
- Complaint tracking and lost-and-found listings with validated local image uploads
- Student assignment submission and revision plus faculty-only assignment creation, course-scoped submission review, marks, and feedback. Marks are entered by faculty, never auto-published by AI.
- Authenticated live multiplayer quiz rooms with shared questions, timers, and scores
- Twenty campus and learning games
- Campus Food Hub with 39 food categories, an INR-priced development sample menu, restaurant and availability controls, authenticated server-persisted carts and addresses, server-calculated order totals, order history/tracking, coupons, administrator management, and demo-only payments
- Student/faculty demo fee checkout and Food Hub checkout use simulated UPI, card, and net banking outcomes. They never collect payment credentials or move money.
- Campus FAQ assistant with Gemini integration and campus data grounding
- Administrator workspace with live department enrollment charts, summary tables, an ER relationship diagram, student directory, course enrollment management, notices, and conflict-checked timetable scheduling

The local demo uses an in-memory store if `MONGO_URI` is unset; its data resets when the server restarts. Configure MongoDB to retain changes across restarts. Production requires MongoDB.

The app attempts muted background-video autoplay. Browsers and mobile operating systems may block autoplay entirely; the on-screen play control can resume it, and audio is enabled only after a user action so browser autoplay policies are respected. A local launcher cannot override browser media permissions.

The newsroom fetches The Hindu's World and India RSS feeds through the authenticated API, checks for new headlines every 10 minutes while the page is visible, and provides a manual refresh button. News updates require a server connection; stories open on The Hindu.

## Demo fee payments

The authenticated `/payments` workspace is shared by students, faculty, and administrators. Student and faculty accounts receive separate fictional fee examples from the server; amounts are fixed per role and fee, and a successful demo fee cannot be charged again. The checkout accepts only `demo_upi`, `demo_card`, or `demo_netbanking` plus a requested simulated success/failure result. No card numbers, UPI IDs, bank details, payment credentials, or real-gateway calls are collected. Transactions are always marked as demo-only and never represent a real balance or payment.

Student/faculty transaction history is scoped to the signed-in user. Administrators can use `/payments` to view read-only student/faculty analytics and filter by role/status; there is no endpoint for converting a demo transaction into a real payment. The `/api/demo-payments` API exposes the role-scoped fee/history view and simulated checkout, while `/api/demo-payments/admin` is administrator-only. MongoDB stores these records in the separate `demoPayments` collection. As with other local demo records, they are temporary if `MONGO_URI` is unset; configure MongoDB for persistence, including in production.

## Campus Food Hub setup

The sample restaurants and menu are seeded only in development mode and are clearly labelled as sample data; they are not connected to live campus vendors. Production starts with the category taxonomy but no restaurant/menu records. An administrator must add real vendor details, menu items, and prices before accepting production orders.

The browser sends only item IDs, quantities, a demo payment method, and a requested simulated outcome. The API reloads item prices, availability, restaurant fees, coupon rules, tax, and totals before creating the order and demo transaction. The server validates the method and outcome, records a `DEMO-FOOD-…` transaction reference, prevents duplicate in-flight checkouts, and clears the cart only on simulated success. Failed and cancelled attempts remain visible in order history. No card numbers, UPI IDs, bank details, payment credentials, or real transfers are used. The order and payment history remain in MongoDB when `MONGO_URI` is configured; without MongoDB, development data is temporary. Existing order and payment records are retained.

Food Hub checkout is demo-only in local and deployed environments. Select Demo UPI, Demo Card, or Demo Net Banking, then choose a simulated successful, failed, or cancelled result. This setting is only a simulation control and does not represent a bank response or real payment.

## Tests and deployment notes

Run the backend configuration, Food Hub, and demo-payment tests with:

```powershell
npm test --prefix server
npm run build
```

### Render API and Vercel frontend

The API requires MongoDB and validates its production secrets, database URI, frontend origin, and optional initial-admin credentials before it starts. Render must provide its own `PORT`; do not hardcode one.

**Render Web Service**

- Root Directory: `server`
- Runtime: Node
- Build Command: `npm ci`
- Start Command: `npm start`
- Health Check Path: `/api/health`
- Optional, controlled demo-only setting: `ENABLE_PRODUCTION_DEMO_ACCOUNTS=true` seeds only missing built-in demo accounts, including a demo Admin if its email is missing and no `INITIAL_ADMIN_EMAIL` is configured. This can add another administrator. Keep it unset on public deployments; existing accounts and passwords are never overwritten.
- Set `NODE_ENV=production`.
- Set `JWT_SECRET` to a unique random value of at least 32 characters.
- Set `MONGO_URI` to the production MongoDB connection URI, including the `campuspulse` database name and TLS (`mongodb+srv://` or `mongodb://.../?tls=true`).
- Set `CLIENT_URL` to the Vercel production origin `https://campus-pulse-ai-smart-college-manag.vercel.app` (HTTPS origin only).
- Optionally set both `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` when the database has no administrator. The initial password must be 12–128 characters.
- No payment-provider credentials are required. Food Hub and fee checkout stay in demo mode and never perform bank verification.

**Vercel frontend**

- Root Directory: `client`
- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`
- Set the Vercel Production environment variable `VITE_API_URL` to `https://campuspulse-ai-smart-college-management.onrender.com/api`.
- The Vercel rewrite in `client/vercel.json` sends deep links such as `/payments` to the SPA entry point.

The local Vite and Docker/nginx configurations also serve the SPA entry point for direct routes. Set Render's `CLIENT_URL` and Vercel's `VITE_API_URL` to the production values above, then redeploy the affected service so the settings take effect. Admin-uploaded Food Hub images require persistent storage on Render; that does not affect demo payment receipts or records.

## Installable PWA

The production frontend includes a standalone manifest, size-specific CampusPulse icons, an offline navigation page, and a service worker that caches only the application shell and fetched build assets. It does not cache API responses, uploads, authentication tokens, or private user data. Campus data, sign-in, and payments still require a network connection; no sensitive work is queued offline.

For a local production-mode PWA check, build and preview the client:

```powershell
npm run build --prefix client
npm run preview --prefix client -- --host 127.0.0.1
```

Open the preview URL in Chrome or Edge and use the in-app **Install App** button or browser install control. On Android, open the HTTPS deployment in Chrome and choose **Install app** or **Add to Home screen**. On iPhone/iPad, use Safari's **Share → Add to Home Screen** flow. Installation requires HTTPS except on localhost. Each production build versions the service-worker URL and static cache. When a new build is available, the app shows an update prompt; choose **Update now** to activate it and reload the app.

## Windows desktop application

The Electron shell packages the existing Vite build; it does not duplicate the React application or bundle backend credentials. Its local asset server binds only to loopback, supports byte-range video requests, and uses an isolated/sandboxed renderer. The production frontend API URL is a public endpoint, not a secret, and must point to the deployed HTTPS Render API.

The supplied `campus pulse ai logo.jpeg` is copied to `client/public/campuspulse-logo.jpeg` and is the source for the browser brand mark, PWA icons, and Windows icon. The icon generator also works from the public copy in a clone. Regenerate those outputs after replacing the source logo:

```powershell
npm install
npm install --prefix client
npm install --prefix server
npm run electron:icons
```

Run the app in development by starting `npm run dev` in one terminal and then `npm run electron:dev` in another. To generate a Windows x64 NSIS installer, set the Render API URL in the current PowerShell session and run:

```powershell
$env:VITE_API_URL = "https://<your-render-service>.onrender.com/api"
npm run electron:build
```

The installer is written to `release/CampusPulse-AI-Setup.exe`. Run it, select an installation folder, and optionally keep the desktop shortcut. The installer is unsigned in this repository; Windows SmartScreen may show a publisher warning until the application is code-signed. To update the desktop app, build and run the new installer; this project does not configure an automatic Electron updater. Uninstall through **Windows Settings → Apps → Installed apps**; application user data is not intentionally deleted by the installer.
