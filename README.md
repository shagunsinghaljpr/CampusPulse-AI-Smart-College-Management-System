# CampusPulse AI

CampusPulse AI is a MERN campus application for students, faculty, and administrators. It includes an installable workspace, authenticated role-specific dashboards, MongoDB-backed records, an optional Gemini campus assistant, timetable/class management, attendance, notices, events, complaints, lost-and-found, and a live newsroom.

## Run locally

Requirements: Node.js 20+ and npm. MongoDB is optional for the in-memory demo; configure it for persistent records.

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
- **Supporting tools and integrations:** npm, Docker Compose, Vite API proxy, optional Gemini AI, and optional Razorpay Checkout.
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
- Production starts without demo users or demo campus records. It creates the initial administrator from the `INITIAL_ADMIN_*` environment variables when the database has no admin. If it detects built-in demo accounts from an older database, startup stops instead of exposing those accounts. Starter departments are provided; use the admin workspace to create courses, assign faculty, enroll students, and publish notices.
- MongoDB uses one database (`campuspulse`) with collections rather than one database per table. The app creates these 26 collections on startup:

  | Collection | Purpose |
  | --- | --- |
  | `users` | Student, faculty, and admin accounts |
  | `departments` | Academic departments |
  | `courses` | Course catalog and faculty assignment |
  | `timetable` | Course meeting schedule |
  | `attendanceSessions` | Time-limited faculty check-in sessions |
  | `attendanceRecords` | Student attendance results |
  | `assignments` | Course assignments and deadlines |
  | `assignmentSubmissions` | Student written responses and submission timestamps |
  | `announcements` | Role-targeted campus notices |
  | `events` | Campus event details and registrations |
  | `complaints` | Student service requests and status |
  | `notifications` | User-facing alerts |
  | `libraryItems` | Library catalog and availability |
  | `admissions` | Admission cycles |
  | `placements` | Placement drives |
  | `lostFound` | Lost-and-found reports |
  | `resources` | Academic and support links |
  | `foodCategories` | Food Hub category catalogue |
  | `foodRestaurants` | Campus restaurant hours, delivery, and availability |
  | `foodItems` | Menu, INR prices, dietary labels, and availability |
  | `foodCarts` | Per-user persisted cart contents and coupon selection |
  | `foodAddresses` | Per-user delivery addresses |
  | `foodCoupons` | Administrator-managed discounts |
  | `foodOrders` | Server-priced order snapshots and status history |
  | `foodPayments` | Payment-provider IDs, amounts, and verified payment states |
  | `demoPayments` | Fictional student/faculty fee simulations, statuses, and dummy transaction IDs; never real payment credentials |
- Public student registrations begin with no course enrollments. An administrator assigns course access from the student directory.
- Use a fresh production database. Do not point a public deployment at a database containing development/demo accounts or personal test data.
- Set `GEMINI_API_KEY` to a Google AI Studio API key to enable Gemini answers. `GEMINI_MODEL` defaults to `gemini-2.5-flash`. The key stays on the server and is never sent to the browser. The assistant grounds answers in the signed-in user's permitted timetable, courses, attendance, notices, assignments, and public events. Without the key it uses the included campus knowledge/data lookup mode.
- SMTP credentials are optional. Without them, notification attempts are logged as queued for local development.
- Food Hub online payments use Razorpay Checkout. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` only in `server/.env` for development or the server environment for deployment. Start with Razorpay test credentials. The key secret never goes to the client. If the keys are absent, online checkout is disabled; cash on delivery is disabled unless `FOOD_COD_ENABLED=true`.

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
- Installable PWA workspace for phones, tablets, laptops, and desktops, with a dark navy-and-violet design system, touch-friendly navigation, safe-area spacing, and an autoplaying campus-video backdrop with visible playback/sound controls, attendance and coursework charts, and assignment tables
- World and India headlines from The Hindu RSS feed, with publisher attribution, images, refresh, and original-story links
- Student profile, enrolled courses, weekly timetable, class locations, and faculty
- Attendance history, expiring faculty QR/code sessions, and duplicate/enrollment checks
- College notices with role-based audiences and administrator/faculty publishing
- Events and registration
- Complaint tracking and lost-and-found listings with validated local image uploads
- Assignment response submission and revision with MongoDB persistence
- Authenticated live multiplayer quiz rooms with shared questions, timers, and scores
- Twenty campus and learning games
- Campus Food Hub with 39 food categories, an INR-priced development sample menu, restaurant and availability controls, authenticated server-persisted carts and addresses, server-calculated order totals, order history/tracking, coupons, administrator management, and optional Razorpay/COD checkout
- Student/faculty demo fee checkout with fixed fictional server-priced fees, simulated success/failure, private MongoDB-backed transaction history, downloadable text receipts, and admin read-only analytics; it never requests payment credentials and is separate from Food Hub payments
- Campus FAQ assistant with Gemini integration and campus data grounding
- Administrator workspace with live department enrollment charts, summary tables, an ER relationship diagram, student directory, course enrollment management, notices, and conflict-checked timetable scheduling

The local demo uses an in-memory store if `MONGO_URI` is unset; its data resets when the server restarts. Configure MongoDB to retain changes across restarts. Production requires MongoDB.

The app tries to autoplay the background video with sound. Browsers and mobile operating systems can block audible autoplay until the visitor interacts with the site; in that case, the video starts muted and the on-screen sound button enables audio. A local launcher cannot override browser autoplay permissions.

The newsroom fetches The Hindu's World and India RSS feeds through the authenticated API, checks for new headlines every 10 minutes while the page is visible, and provides a manual refresh button. News updates require a server connection; stories open on The Hindu.

## Demo fee payments

The authenticated `/payments` workspace is shared by students, faculty, and administrators. Student and faculty accounts receive separate fictional fee examples from the server; amounts are fixed per role and fee, and a successful demo fee cannot be charged again. The checkout accepts only `demo_upi`, `demo_card`, or `demo_netbanking` plus a requested simulated success/failure result. No card numbers, UPI IDs, bank details, payment credentials, or real-gateway calls are collected. Transactions are always marked as demo-only and never represent a real balance or payment.

Student/faculty transaction history is scoped to the signed-in user. Administrators can use `/payments` to view read-only student/faculty analytics and filter by role/status; there is no endpoint for converting a demo transaction into a real payment. The `/api/demo-payments` API exposes the role-scoped fee/history view and simulated checkout, while `/api/demo-payments/admin` is administrator-only. MongoDB stores these records in the separate `demoPayments` collection. As with other local demo records, they are temporary if `MONGO_URI` is unset; configure MongoDB for persistence, including in production.

## Campus Food Hub setup

The sample restaurants and menu are seeded only in development mode and are clearly labelled as sample data; they are not connected to live campus vendors. Production starts with the category taxonomy but no restaurant/menu records. An administrator must add real vendor details, menu items, and prices before accepting production orders.

The browser sends only item IDs and quantities. The API reloads item prices, availability, restaurant fees, coupon rules, tax, and totals before creating an order. Carts, addresses, order snapshots, and payment state use MongoDB when `MONGO_URI` is configured; without MongoDB, they are temporary development data. Order payments remain pending until the Razorpay signature and provider payment details are verified. No test payment is reported as successful without that verification.

For local Razorpay testing:

1. If `server/.env` does not already exist, copy `server/.env.example` to it; otherwise add the variables below to the existing file without replacing its other settings.
2. Add Razorpay **test-mode** key ID and secret to `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
3. Configure a Razorpay test webhook for `payment.captured` and `payment.failed`, pointing to `http://localhost:5001/api/food/payments/webhook`; set its secret in `RAZORPAY_WEBHOOK_SECRET`.
4. Restart the backend. The Food Hub shows Razorpay only when both server keys are present.
5. Keep `FOOD_COD_ENABLED=false` unless cash collection is supported operationally.

The existing Docker Compose production path also passes these values from the root `.env` to the API container. Never put Razorpay secrets in client environment variables or commit `.env` files.

## Tests and deployment notes

Run the focused Food Hub pricing and signature tests with:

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
- Set `NODE_ENV=production`.
- Set `JWT_SECRET` to a unique random value of at least 32 characters.
- Set `MONGO_URI` to the production MongoDB connection URI, including the `campuspulse` database name and TLS (`mongodb+srv://` or `mongodb://.../?tls=true`).
- Set `CLIENT_URL` to the Vercel production origin, for example `https://campuspulse.vercel.app` (HTTPS origin only).
- Optionally set both `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` when the database has no administrator. The initial password must be 12–128 characters.
- Keep `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` unset, and set `FOOD_COD_ENABLED=false` so deployed checkout remains demo-only. Demo fee payments do not use these variables or perform bank verification.

**Vercel frontend**

- Root Directory: `client`
- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`
- Set `VITE_API_URL` to the Render API HTTPS URL ending in `/api`, for example `https://campuspulse-api.onrender.com/api`.
- The Vercel rewrite in `client/vercel.json` sends deep links such as `/payments` to the SPA entry point.

The local Vite and Docker/nginx configurations also serve the SPA entry point for direct routes. The Vercel/Render split has not been deployed publicly; configure the MongoDB provider network allowlist and verify the deployed `/api/health` endpoint before directing users to it. Admin-uploaded Food Hub images require persistent storage on Render; that does not affect demo payment receipts or records.
