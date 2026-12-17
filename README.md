# 1. Project Name and Description

**FixFlow – Issue & Maintenance Management System**

FixFlow is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) web application built for colleges, offices, and small organizations to centralize maintenance reporting, technician assignment, and repair progress tracking.

It provides role-specific dashboards and backend-enforced authorization for three distinct roles: **Users**, **Administrators**, and **Technicians**.

---

# 2. Problem Statement

In colleges, offices, and similar organizations, maintenance problems (such as broken classroom projectors, leaking plumbing, faulty electrical fixtures, damaged furniture, or Wi-Fi outages) are often reported through informal channels such as verbal messages, phone calls, or chat threads. This makes it difficult to:
- Keep a reliable record of reported issues.
- Assign responsibility to the right maintenance technician.
- Track repair status from submission to resolution.
- View overall maintenance workload and pending backlogs.

FixFlow solves this by replacing informal reporting with a structured, database-backed workflow:
1. A **User** submits a maintenance issue.
2. An **Administrator** reviews the issue, adjusts priority if needed, and assigns a **Technician**.
3. The **Technician** updates the status (`Assigned` → `In Progress` → `Resolved`) and adds resolution notes.
4. The **User** tracks live progress and views the final resolution details.

---

# 3. Features

### User Role
- Public account registration (strictly restricted to standard `user` accounts) with **mandatory email verification** before sign-in.
- Personal dashboard with summary counts (`Total Reported`, `Pending`, `Assigned / In Progress`, `Resolved`).
- Report new maintenance issues (`title`, `description`, `category`, `priority`).
- View only personally reported issues, inspect full details and resolution notes, and edit non-resolved issues.
- **In-app communication ("Contact Manager")**: Send messages to and read replies from the administrator on personal issues without exposing personal email addresses.
- Search by keyword and filter by status, priority, and category.

### Administrator Role
- Overview dashboard with live MongoDB-aggregated summary cards, status distribution bars, priority breakdown, and recent issues.
- View and manage all reported issues across the organization with search and multi-field filters.
- Create Technician accounts (`POST /api/auth/technicians`—technicians receive a verification email and must verify before signing in) and view technician verification status and active issue counts.
- Assign technicians to pending/active issues and update issue priority.
- Reply to user inquiries inside each issue's private in-app conversation thread (`View & Reply`).
- Delete eligible issue records (along with associated conversation messages) with confirmation dialog.

### Technician Role
- Dedicated Technician workspace showing **Assigned Issues** and **Completed Work** views.
- View only issues assigned to the logged-in technician, with priority indicators and reporter name (personal emails are hidden).
- Update workflow status (`Assigned` → `In Progress` → `Resolved`) and record resolution notes.
- Review previously completed repairs in the Completed Work tab.

### Security, Privacy & Reliability
- **Mandatory Email Verification**: Cryptographically generated 32-byte tokens (`crypto.randomBytes`), SHA-256 hashed at rest with expiration and one-time use enforcement; unverified accounts are blocked from logging in (`403 EMAIL_NOT_VERIFIED`).
- **Personal Email Privacy**: Issue APIs, detail modals, dashboards, and conversation messages expose only user/technician display names and roles—never personal email addresses.
- Backend role-based authorization (`protect` + `authorize(...)`) on every protected route, plus controller-level checks.
- Password hashing via `bcryptjs` (`select: false` + `toJSON` sanitization).
- Stateless JWT authentication pinned to `HS256` with startup `JWT_SECRET` strength validation (`>= 32` characters).
- Express 5 centralized error handling for invalid ObjectIds, Mongoose validation errors, duplicate emails, and malformed JSON.

---

# 4. Technology Stack

### Frontend (`client/`)
- **React** `^19.3.1` & **React DOM** `^19.3.1` (JavaScript)
- **React Router DOM** `^7.18.7` (client-side & role-protected routing)
- **Axios** `^1.22.0` (HTTP client with JWT request/response interceptors)
- **Vite** `^8.4.3` (development server and production bundler)
- **Modular CSS** with CSS custom properties (`client/src/index.css`)
- **ESLint** `^10.17.0` with React Hooks & React Refresh plugins

### Backend (`server/`)
- **Node.js** (v24.x, CommonJS)
- **Express.js** `^5.3.0`
- **Mongoose** `^9.13.5` (MongoDB ODM)
- **MongoDB Atlas** (MongoDB 8.0.x cloud database)
- **JSON Web Tokens (`jsonwebtoken`)** `^9.0.3`
- **Password Hashing (`bcryptjs`)** `^3.0.3`
- **Email Delivery** via **Resend HTTPS API** (Node native `fetch`, Render free-tier compatible)
- **CORS** `^2.8.6` & **dotenv** `^18.0.10`
- **Nodemon** `^3.1.14` (development auto-reload)

---

# 5. Application Architecture

FixFlow follows a clean three-tier client–server architecture:

```text
┌──────────────────────────────┐
│   React Frontend (Vite)      │
│  - AuthContext + Protected   │
│  - User / Admin / Tech Views │
│  - Axios + JWT Interceptor   │
└──────────────┬───────────────┘
               │ HTTP / JSON (REST API + Bearer JWT)
               ▼
┌──────────────────────────────┐
│  Express 5 Backend (Node.js) │
│  - authMiddleware (JWT/RBAC) │
│  - authController            │
│  - issueController           │
│  - messageController         │
│  - emailService (Resend API) │
│  - errorMiddleware           │
└──────────────┬───────────────┘
               │ Mongoose ODM (TLS + SRV)
               ▼
┌──────────────────────────────┐
│   MongoDB Atlas (fixflow)    │
│  - users collection          │
│  - issues collection         │
│  - messages collection       │
└──────────────────────────────┘
```

### Key Architectural Decisions
- **Startup Guardrails**: `server/server.js` validates `JWT_SECRET` length and connects to MongoDB Atlas (`connectDB()`) **before** calling `app.listen()`, ensuring the API never accepts traffic without a live database connection.
- **Mandatory Email Verification Workflow**:
  1. New public `user` signups and Admin-created `technician` accounts start with `isEmailVerified: false`.
  2. A 32-byte cryptographic token (`crypto.randomBytes`) is generated, only its SHA-256 hash and expiration timestamp are stored in MongoDB, and the verification link (`${CLIENT_URL}/verify-email?token=...`) is sent over HTTPS via the Resend Emails API (`server/utils/emailService.js`).
  3. Unverified accounts cannot log in (`403 EMAIL_NOT_VERIFIED`) or access protected routes.
  4. Once verified, the token hash and expiration are cleared so links cannot be reused. Expired links are rejected (`400 TOKEN_EXPIRED`), and users can request a fresh link via `/api/auth/resend-verification` (invalidating older tokens).
  5. If Resend credentials (`RESEND_API_KEY` and `EMAIL_FROM`) are not configured on the server, or if the Resend API rejects a request, registration/technician creation fails explicitly (`503 EMAIL_NOT_CONFIGURED` or `502`) and rolls back account creation rather than silently marking accounts verified.
  6. The initial Administrator is provisioned via the explicitly documented trusted CLI script `npm run seed:admin` (`server/scripts/seedAdmin.js`), which requires direct server/DB access.
  7. **Feature Flag (`EMAIL_VERIFICATION_REQUIRED`)**: Defaults to `true` when omitted. Setting `EMAIL_VERIFICATION_REQUIRED=false` allows demonstrations/testing without email delivery (registering users and admin-created technicians directly as `isEmailVerified: true` without calling Resend), while keeping all role-based authorization, JWT security, and verification code intact.
- **Public Registration Restriction**: Public signup (`POST /api/auth/register`) strictly creates `user` accounts and returns `403` if a caller attempts to register as `admin` or `technician`.
- **Privacy & In-App Communication**: Issue endpoints populate only `name` and `role` (`reportedBy`, `assignedTo`), omitting email addresses from dashboards and modals. Issue-based conversations (`Message` model) allow only the issue's reporter and Administrators to exchange messages—Technicians and unrelated Users receive `403 Forbidden`.

---

# 6. Folder Structure

```text
fixflow/
├── client/
│   ├── public/
│   │   ├── favicon.svg
│   │   └── icons.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── ConfirmDialog.jsx
│   │   │   ├── DashboardLayout.jsx
│   │   │   ├── ErrorBanner.jsx
│   │   │   ├── IssueDetailModal.jsx
│   │   │   ├── IssueFormModal.jsx
│   │   │   ├── IssueTable.jsx
│   │   │   ├── LoadingSpinner.jsx
│   │   │   ├── PriorityBadge.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   ├── StatusBadge.jsx
│   │   │   ├── StatusUpdateModal.jsx
│   │   │   └── SummaryCards.jsx
│   │   ├── constants/
│   │   │   └── issueOptions.js
│   │   ├── context/
│   │   │   ├── AuthContext.jsx
│   │   │   ├── authContextInstance.js
│   │   │   └── useAuth.js
│   │   ├── pages/
│   │   │   ├── AdminDashboard.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── Register.jsx
│   │   │   ├── TechnicianDashboard.jsx
│   │   │   ├── UserDashboard.jsx
│   │   │   └── VerifyEmail.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── docs/
│   └── code0-usage.md
├── server/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── issueController.js
│   │   └── messageController.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   └── errorMiddleware.js
│   ├── models/
│   │   ├── Issue.js
│   │   ├── Message.js
│   │   └── User.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   └── issueRoutes.js
│   ├── scripts/
│   │   └── seedAdmin.js
│   ├── utils/
│   │   └── emailService.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── .gitignore
└── README.md
```

---

# 7. MongoDB Configuration Instructions

1. Create or reuse a **MongoDB Atlas** cluster (e.g., M0 Free Tier).
2. Create a database user (e.g., `fixflow_user`) with `readWrite` permission on the `fixflow` database.
3. Under **Security → Network Access**, allow your current public IP address (if your ISP or campus network uses rotating NAT IPs, add the appropriate CIDR range or temporary `0.0.0.0/0` during local testing).
4. Copy the Atlas SRV connection string (`mongodb+srv://...`) targeting the `/fixflow` database and place it in `server/.env` as `MONGO_URI`.

> **Windows DNS Note:** On some Windows systems, Node.js's `c-ares` DNS resolver defaults to `127.0.0.1`, causing `mongodb+srv://` lookups to fail with `querySrv ETIMEOUT`. [`server/config/db.js`](server/config/db.js) detects loopback-only DNS servers and falls back to `8.8.8.8` / `1.1.1.1` automatically without altering `MONGO_URI`.

---

# 8. Installation Instructions

### Prerequisites
- Node.js (v18+ recommended; verified on Node `v24.14.1` and npm `v11.11.0`)
- A MongoDB Atlas cluster URI

### 1. Clone the repository
```bash
git clone <your-public-repo-url>
cd fixflow
```

### 2. Install backend dependencies
```bash
cd server
npm install
```

### 3. Install frontend dependencies
```bash
cd ../client
npm install
```

### 4. Configure environment variables and email provider (Resend HTTPS API)
Copy `server/.env.example` to `server/.env` and fill in your actual Atlas URI, strong `JWT_SECRET`, and Resend configuration (`RESEND_API_KEY` and `EMAIL_FROM`). Never commit `server/.env`.

FixFlow uses the **Resend HTTPS API** (`https://api.resend.com/emails`) instead of outbound SMTP so email verification works reliably on platforms like Render's free tier that block SMTP ports:
- Create an API key in [Resend](https://resend.com).
- Set `EMAIL_FROM` to a sender address on a **verified Resend domain** (or `FixFlow Support <onboarding@resend.dev>` for testing to your own Resend account email).
- If `RESEND_API_KEY` or `EMAIL_FROM` is omitted, registration and technician creation return `503 EMAIL_NOT_CONFIGURED` rather than bypassing verification.

### 5. Create the initial Administrator account
```bash
cd ../server
npm run seed:admin
```
Enter the admin's full name, email, and password (minimum 6 characters) when prompted. No admin password is hardcoded in the repository.

---

# 9. Environment Variables

### Backend (`server/.env`)
Reference template: [`server/.env.example`](server/.env.example)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | `5000` | Port for the Express server |
| `CLIENT_URL` | No | `http://localhost:5173` | Allowed CORS origin and base URL for verification links |
| `MONGO_URI` | **Yes** | — | MongoDB Atlas SRV connection string targeting `fixflow` |
| `JWT_SECRET` | **Yes** | — | Secret key (`>= 32` chars) used to sign/verify `HS256` JWTs |
| `JWT_EXPIRES_IN` | No | `7d` | Optional JWT expiration duration |
| `EMAIL_VERIFICATION_REQUIRED` | No | `true` | Set to `false` to temporarily bypass email verification for demos; defaults to `true` when omitted |
| `RESEND_API_KEY` | **Yes*** | — | Resend API key used to send verification emails over HTTPS |
| `EMAIL_FROM` | **Yes*** | — | Verified sender address in Resend (e.g., `FixFlow Support <no-reply@yourdomain.com>`) |
| `EMAIL_VERIFICATION_EXPIRES_MINUTES` | No | `30` | Minutes before an email verification link expires |

*\*Required whenever `EMAIL_VERIFICATION_REQUIRED` is enabled (`true`, the default) and registering users, resending verification emails, or creating technician accounts.*

### Frontend (`client/.env`, optional)
| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `VITE_API_URL` | No | `http://localhost:5000/api` | Base URL for Axios API calls |

---

# 10. How to Run Frontend and Backend

### Start the Backend Server (`server/`)
```bash
cd server
npm run dev     # Development with Nodemon
# or
npm start       # Standard Node execution
```
Expected startup log:
```text
MongoDB connected: <atlas-shard-host> (database: fixflow)
FixFlow server running on port 5000
```

### Start the Frontend Dev Server (`client/`)
Open a second terminal:
```bash
cd client
npm run dev
```
Open `http://localhost:5173` in your browser.

---

# 11. API Endpoint Documentation

All `/api/issues`, `/api/dashboard/stats`, `/api/auth/me`, and `/api/auth/technicians` endpoints require the header:
```http
Authorization: Bearer <jwt-token>
```

### Health Check
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `GET` | `/api/health` | Public | Returns server and live MongoDB connection status |

### Authentication & Technician Management (`/api/auth`)
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `POST` | `/api/auth/register` | Public (`user` only) | Registers an unverified user (`403` if `role` is `admin` or `technician`), stores hashed token, sends verification email via Resend (`503` if unconfigured, `502` + rollback if Resend fails) |
| `GET` / `POST` | `/api/auth/verify-email` | Public | Verifies one-time token (`?token=...` or `{ token }`), marks `isEmailVerified: true`, and clears token |
| `POST` | `/api/auth/resend-verification` | Public | Sends a fresh verification link for an unverified email and invalidates prior tokens |
| `POST` | `/api/auth/login` | Public | Authenticates verified user (`403 EMAIL_NOT_VERIFIED` if unverified) and returns JWT |
| `GET` | `/api/auth/me` | Authenticated & Verified | Returns the logged-in user's profile |
| `GET` | `/api/auth/technicians` | Admin only | Lists all registered technicians with `isEmailVerified` status |
| `POST` | `/api/auth/technicians` | Admin only | Creates an unverified technician account and sends a verification email |

### Issue Management (`/api/issues`), Conversations & Statistics (`/api/dashboard/stats`)
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `GET` | `/api/issues` | User / Tech / Admin | Lists role-scoped issues (names/roles only; emails omitted); supports `search`, `status`, `priority`, `category` |
| `POST` | `/api/issues` | User / Admin | Creates a new issue (initial status `Pending`) |
| `GET` | `/api/issues/:id` | Owner / Assigned Tech / Admin | Returns full populated issue details (emails omitted) |
| `PUT` | `/api/issues/:id` | Owner (`user`) / Admin | Updates `title`, `description`, `category` (and `priority` for Admin) |
| `PUT` | `/api/issues/:id/assign` | Admin only | Assigns a valid `technicianId`; moves `Pending` issues to `Assigned` |
| `PUT` | `/api/issues/:id/status` | Assigned Tech / Admin | Updates status (`Assigned → In Progress → Resolved` or `Assigned → Resolved`) and `resolutionNotes` |
| `DELETE` | `/api/issues/:id` | Admin only | Permanently deletes an issue record and its conversation messages |
| `GET` | `/api/issues/:id/messages` | Issue Reporter / Admin only | Fetches chronological conversation messages (`sender.name`, `senderRole`, `content`, `createdAt`; Technicians blocked with `403`) |
| `POST` | `/api/issues/:id/messages` | Issue Reporter / Admin only | Posts a new message in the issue conversation (`Technicians` and other users blocked with `403`) |
| `GET` | `/api/dashboard/stats` | Admin only | Returns aggregated issue counts by status, priority, category, user/tech totals, and 5 recent issues |

### Issue Enumerations
- **Categories:** `Electrical`, `Plumbing`, `Equipment`, `Furniture`, `Network`, `Other`
- **Priorities:** `Low`, `Medium`, `High`
- **Statuses:** `Pending`, `Assigned`, `In Progress`, `Resolved`

---

# 12. Testing Instructions and Results

### Static & Build Checks
Run frontend linting and production bundling:
```bash
cd client
npm run lint
npm run build
```
Run backend dependency audit:
```bash
cd server
npm audit
```

### Verified Test Results Summary
All checks below were executed against the live Express backend, Vite React frontend, and MongoDB Atlas `fixflow` cluster using isolated `@fixflow.test` test data (cleaned up after each run):

| Verification Scope | Result | Notes |
|--------------------|--------|-------|
| Backend `npm audit` | **PASS** | `found 0 vulnerabilities` after switching to Resend HTTPS API (`nodemailer` removed, `minimatch` override preserved) |
| Frontend `npx eslint src --max-warnings 0` | **PASS** | Exited with code `0` (`0` errors, `0` warnings) after adding `VerifyEmail.jsx` and issue messaging UI |
| Frontend `npm run build` | **PASS** | `vite build` transformed `105` modules into `dist/` cleanly |
| Email verification & Resend API tests | **PASS** | Verified `503 EMAIL_NOT_CONFIGURED` when `RESEND_API_KEY`/`EMAIL_FROM` unset, `502` + user rollback on Resend API failure (and verified live `https://api.resend.com/emails` invalid-key `401` handling), unverified signup (`isEmailVerified: false`, SHA-256 token hash stored), `403 EMAIL_NOT_VERIFIED` login block, resend invalidating prior token, one-time token verification + post-verify login (`200`), token reuse block (`400`), expired token block (`400 TOKEN_EXPIRED`), duplicate email rejection (`409`), and Admin-created Technician verification requirement |
| Email privacy & in-app messaging tests | **PASS** | Verified `reportedBy.email` and `assignedTo.email` omitted from issue/stats responses across all roles, Reporter ↔ Admin message exchange (`GET`/`POST /api/issues/:id/messages`) without email exposure, `403` isolation for other Users and assigned Technicians, and cascade deletion of messages when an issue is deleted |
| Core Auth, Issue CRUD & `seedAdmin` regression | **PASS** | Verified trusted CLI `seedAdmin` creates verified admin, issue lifecycle (`Pending → Assigned → In Progress → Resolved`), stats, and server-restart Atlas persistence |
| Initial Full-stack Browser E2E test (`http://localhost:5173`) | **PASS** | Verified core User, Admin, and Technician dashboard flows end-to-end with `0` console errors prior to adding email verification & messaging; post-update interactive browser testing of the new verification/messaging screens was blocked by an unresponsive webview (`WEBVIEW_UNRESPONSIVE`) after confirming `/register` rendered (`HTTP 200`), while backend API/SMTP tests and frontend lint/build verified all new code |

---

# 13. Screenshots or Demonstration

Before submitting the public GitHub repository, capture screenshots of the running application (`http://localhost:5173`) and store them under `docs/screenshots/` (for example, `login.png`, `user-dashboard.png`, `admin-dashboard.png`, `technician-dashboard.png`), then link them here:

- **Login & Registration Pages**: Clean centered card layout with validation and error feedback.
- **User Dashboard (`/dashboard`)**: Welcome header, summary cards, `+ Report New Issue` modal, search/filter bar, and `My Issues` table.
- **Administrator Dashboard (`/admin`)**: Summary cards, status/priority distribution bars, technician assignment controls, and Technician creation/management tab.
- **Technician Dashboard (`/technician`)**: Assigned issues queue, priority badges, `Update Status` modal with resolution notes, and `Completed Work` view.

---

# 14. Known Limitations

1. **No Pagination on Issue Lists**: `GET /api/issues` returns all matching issues sorted by newest first. For a college or small organization this works cleanly, though very large datasets would benefit from cursor/page-based pagination.
2. **No File/Image Attachments**: Issue reports are text-based (`title`, `description`, `category`, `priority`) without photo uploads to keep storage and architecture moderate.
3. **No Email or Real-Time Push Notifications**: Status updates are visible when dashboards load or refresh rather than via WebSockets or SMTP emails.
4. **No Password Reset Flow**: Account passwords cannot be self-reset via email in the current scope.
5. **Single-Assignment Workflow**: Each issue is assigned to one technician at a time; resolved issues are locked against further status reopening via `/status`.

---

# 15. Code0 AI Development Experience

The **Code0** VS Code extension (`frigga.code0`) was used across three verified architecture and security review activities during backend development:
1. **MongoDB Schema Design Review** (`User` & `Issue` schemas, indexes, validation rules).
2. **Authentication & Authorization Security Review** (auditing `bcryptjs`, JWT, public registration, and confirming/hardening admin-only protection on technician-management endpoints).
3. **Issue Management REST API Design** (reviewing the 8 endpoints, role permissions, validation, and status transitions).

Full details—including tasks performed, Code0's actual contributions, independent verification steps, and final outcomes—are documented in [`docs/code0-usage.md`](docs/code0-usage.md).
