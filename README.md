# JobTrack

JobTrack is a personal job-application tracker. Keep company and role details together, follow each application through its current status, and find records with search, date filters, sorting, and pagination.

## Project layout







A full-stack personal job application tracker built with React, Express, MongoDB, and Neon PostgreSQL. Keep company and role details organized, monitor your pipeline across interview stages, and find any application quickly with search, date-range filters, sorting, and pagination.

## Screenshots

### Application Tracker Dashboard



* **Pipeline Sidebar**: Live breakdown of total tracked applications across `Applied`, `Interviewing`, `Offer`, and `Rejected`, plus active in-play and offer counts.
* **Search, Sort & Date Filters**: Filter records by keyword, date range, or sort order (`Newest first`, company, role, or status) with pagination (`10` records per page by default).
* **Quick Actions**: Press `N` anywhere outside form inputs to add a new application, or use inline edit and delete controls with confirmation dialogs.

## Features

* **Pipeline Overview & Tracking**: Track applications across four stages (`Applied`, `Interviewed`, `Offer`, and `Rejected`) with a live pipeline summary and status badges.
* **Search, Filter & Sort**: Filter by keyword (case-insensitive across company and job title), status, or application date range (`from` / `to`), sort ascending or descending, and paginate results.
* **Secure Authentication & Hardening**: Sign up and sign in with `bcrypt` (12 rounds), `httpOnly` / `sameSite: 'lax'` JWT cookies (`secure` in production), startup `JWT_SECRET` length enforcement (minimum 32 characters), and rate-limited auth routes (`express-rate-limit`).
* **Hybrid Database Architecture**: Stores user accounts in PostgreSQL (Neon) and user-scoped job applications in MongoDB (Mongoose).
* **Accessible UX & Shortcuts**: Keyboard shortcut `N` to log a new application, skip-to-content navigation, toast feedback, and delete confirmation modals.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 6, Context API, ESLint |
| **Backend** | Node.js, Express 5, `jsonwebtoken`, `bcrypt`, `cookie-parser`, `express-rate-limit` |
| **Databases** | MongoDB (Mongoose ODM) for applications, Neon PostgreSQL (`pg`) for users |
| **Testing** | Jest & Supertest (backend), Node test runner (`node:test`) (frontend utils) |

## Project Structure

```text
uhunn/
├── client/   # React 19 + Vite frontend
└── server/   # Express 5 API + MongoDB/Mongoose
Job-Track/
├── client/                     # React 19 + Vite frontend
│   ├── public/
│   └── src/
│       ├── components/         # ApplicationList, ApplicationForm, PipelineSummary, StatusBadge, Toast, ConfirmDialog, Layout
│       ├── contexts/           # AuthContext, ApplicationContext
│       ├── pages/              # AuthPage
│       ├── services/           # API client wrapper
│       └── utils/              # Date formatting, filtering, validation + unit tests
├── server/                     # Express 5 API
│   ├── config/                 # MongoDB (db.js) & PostgreSQL (pg.js) setup
│   ├── controllers/            # Auth & application handlers
│   ├── middleware/             # JWT auth guard & centralized error handler
│   ├── models/                 # Mongoose Application schema
│   ├── routes/                 # /api/auth and /api/applications routes
│   ├── tests/                  # Jest + Supertest suites (auth.test.js, error-handling.test.js)
│   └── utils/                  # JWT helpers & custom ApplicationError
└── client-dist-1440.png        # Dashboard preview screenshot
```

The frontend runs on Vite at `http://localhost:5173` and proxies `/api` requests to the API at `http://localhost:3000`.
## QA & Security Test Cases

## Requirements
All core authentication, authorization, input validation, and query-filtering behaviors are verified through automated Jest + Supertest integration tests (`2` suites, `49` passing tests in `server/tests/`) and end-to-end browser/API checks.

- Node.js and npm
- MongoDB, local or hosted (for job applications)
- Neon PostgreSQL database (for user accounts and authentication)
### Authentication & Session Security

## Run locally
| Test Case | Action / Input | Expected Result | Status |
| --- | --- | --- | --- |
| Unauthenticated route access | `GET /api/auth/me` or `/api/applications` without cookie | Returns `401` Unauthorized | Passed |
| Duplicate account registration | `POST /api/auth/signup` with an existing email | Returns `409` with duplicate-email message | Passed |
| Credential enumeration check | Sign in with wrong password vs. unknown email | Both return `401` with generic `"Invalid email or password."` | Passed |
| Session invalidation on signout | `POST /api/auth/signout`, then call protected routes | Returns `200`; subsequent protected requests return `401` | Passed |
| Brute-force rate limiting | 21 rapid `POST /api/auth/signin` requests | First 20 return `401`; 21st returns `429` (`error: 'rate_limited'`) | Passed |
| Tampered or expired JWT | Send modified or expired JWT cookie to `GET /api/auth/me` | Rejected with `401` | Passed |
| Fail-fast secret validation | Start server without `JWT_SECRET` or with `< 32` chars | Logs fatal error and exits with code `1` before listening | Passed |

### 1. Configure the API
### Authorization & Tenant Isolation (IDOR)

Create `server/.env` with your MongoDB URI, Neon PostgreSQL connection string, and JWT secret:
| Test Case | Action / Input | Expected Result | Status |
| --- | --- | --- | --- |
| Ownership spoofing on create | `POST /api/applications` with spoofed `userId` / `owner` in body | Server ignores body ownership fields and binds record to authenticated user | Passed |
| Cross-user read, update & delete | Account B calls `GET`, `PATCH`, or `DELETE` on Account A's record | Access denied; records are strictly isolated per authenticated `userId` | Passed |

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/jobtrack
DATABASE_URL=postgresql://<user>:<password>@<host>/<db>?sslmode=require
JWT_SECRET=your-secret-key
```
### Input Validation, XSS & Boundary Checks

`server/config/db.js` reads `MONGO_URI`. The server currently sets its port to `3000` in `server/index.js`.
| Test Case | Action / Input | Expected Result | Status |
| --- | --- | --- | --- |
| Invalid enum or date values | Create with invalid `status`/`dateApplied`, or update with invalid `status` | Returns `400` Bad Request | Passed |
| Malformed ID & pagination bounds | Malformed `:id`, `page=0`, negative `limit`, or `limit=100000` | Returns `400` Bad Request without crashing or leaking stack traces | Passed |
| Pagination defaults & max cap | Default `GET /api/applications` vs. `limit=100` | Defaults to `limit=10`; honors `limit=100` | Passed |
| Stored XSS resistance | Save a `<script>`-like string as `company` name and render in React | Rendered as escaped text; no `<script>` element executed or created | Passed |

### 2. Install and start the API
### Query Filtering, NoSQL Injection & Sorting

```bash
cd server
npm install
npm start
```
| Test Case | Action / Input | Expected Result | Status |
| --- | --- | --- | --- |
| NoSQL operator injection | `GET /api/applications?status[$ne]=Applied` | Operator is safely ignored; returns user's records instead of executing `$ne` | Passed |
| Case-insensitive search | `GET /api/applications?search=acme` | Regex-escaped, case-insensitive `$or` match across `company` and `jobTitle` (returns both `Acme Corp` and `acme studio`) | Passed |
| Date range & reversed bounds | `from=2025-02-01&to=2025-03-31` vs. reversed `from > to` | Returns matching records within range; reversed range returns empty list | Passed |
| Sort direction | `GET /api/applications?sort=-dateApplied` | Returns records ordered descending by `dateApplied` | Passed |

The API health response is available at `http://localhost:3000/`.
## Available Scripts

### 3. Install and start the frontend
### Backend (`server/`)

In another terminal:
| Command | Description |
| --- | --- |
| `npm start` | Start the Express API server (`node index.js`) |
| `npm test -- --verbose` | Run Jest + Supertest suites (`49` tests across `auth.test.js` and `error-handling.test.js`) |

```bash
cd client
npm install
npm run dev
```
### Frontend (`client/`)

Open `http://localhost:5173`.
| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server (`http://localhost:5173`, proxying `/api` to `http://localhost:3000`) |
| `npm run build` | Build production assets into `client/dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint across the client codebase |
| `node --test src/utils/*.test.js` | Run unit tests for client utilities |

## Frontend commands

Run these from `client/`:

```bash
npm run dev      # Start Vite development server
npm run build    # Create the production bundle in client/dist/
npm run preview  # Preview the production bundle
npm run lint     # Run ESLint
```

## API
## API Reference

### Authentication (`/api/auth`)

| Method | Path | Description |
|---|---|---|
`POST /api/auth/signup` and `POST /api/auth/signin` are rate-limited to 20 requests per 15-minute window per IP.

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/auth/signup` | Register a new user and set an `httpOnly` JWT cookie |
| `POST` | `/api/auth/signin` | Sign in an existing user and set an `httpOnly` JWT cookie |
| `POST` | `/api/auth/signout` | Clear the authentication cookie |
### Applications (`/api/applications`)

Base URL: `http://localhost:3000/api/applications` (requires authentication)
All `/api/applications` routes require a valid JWT cookie and are scoped to the authenticated user.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/applications` | List applications; supports `search`, `status`, `from`, `to`, `page`, `limit`, and `sort` query parameters |
| `GET` | `/api/applications/:id` | Fetch one application |
| `POST` | `/api/applications` | Create an application |
| `PATCH` | `/api/applications/:id` | Update an application |
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/applications` | List applications with optional `search`, `status`, `from`, `to`, `page`, `limit` (1–100, default 10), and `sort` |
| `GET` | `/api/applications/:id` | Fetch a single application by ID |
| `POST` | `/api/applications` | Create a new application |
| `PATCH` | `/api/applications/:id` | Update an existing application |
| `DELETE` | `/api/applications/:id` | Delete an application |

Application fields:
**Application payload:**

```json
{
```

Allowed statuses are `Applied`, `Interviewed`, `Offer`, and `Rejected`. The list endpoint defaults to 10 records per page and accepts limits from 1 through 100. Sort fields supported by the API are `company`, `jobTitle`, `status`, and `dateApplied`; prefix a field with `-` for descending order.
* **Allowed `status` values**: `Applied`, `Interviewed`, `Offer`, `Rejected`
* **Supported `sort` fields**: `company`, `jobTitle`, `status`, `dateApplied` (prefix with `-` for descending order, e.g. `sort=-dateApplied`)

Example:
## License

```http
GET /api/applications?status=Interviewed&page=1&limit=10&sort=-dateApplied
```

## Data and security notes

Authentication is handled via `httpOnly` JWT cookies backed by Neon PostgreSQL (`users` table), and all `/api/applications` routes are scoped to the authenticated user. Keep `server/.env` (including `DATABASE_URL` and `JWT_SECRET`) out of version control.

## Backend test command

The server package defines a Jest test script:

```bash
cd server
npm test
```
ISC — Created by [Kuldeep Maurya](https://github.com/Blad-of-despair).
