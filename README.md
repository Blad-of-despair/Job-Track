# JobTrack

JobTrack is a personal job-application tracker. Keep company and role details together, follow each application through its current status, and find records with search, date filters, sorting, and pagination.

## Project layout

```text
uhunn/
├── client/   # React 19 + Vite frontend
└── server/   # Express 5 API + MongoDB/Mongoose
```

The frontend runs on Vite at `http://localhost:5173` and proxies `/api` requests to the API at `http://localhost:3000`.

## Requirements

- Node.js and npm
- MongoDB, local or hosted (for job applications)
- Neon PostgreSQL database (for user accounts and authentication)

## Run locally

### 1. Configure the API

Create `server/.env` with your MongoDB URI, Neon PostgreSQL connection string, and JWT secret:

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/jobtrack
DATABASE_URL=postgresql://<user>:<password>@<host>/<db>?sslmode=require
JWT_SECRET=your-secret-key
```

`server/config/db.js` reads `MONGO_URI`. The server currently sets its port to `3000` in `server/index.js`.

### 2. Install and start the API

```bash
cd server
npm install
npm start
```

The API health response is available at `http://localhost:3000/`.

### 3. Install and start the frontend

In another terminal:

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`.

## Frontend commands

Run these from `client/`:

```bash
npm run dev      # Start Vite development server
npm run build    # Create the production bundle in client/dist/
npm run preview  # Preview the production bundle
npm run lint     # Run ESLint
```

## API

### Authentication (`/api/auth`)

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/auth/signup` | Register a new user and set an `httpOnly` JWT cookie |
| `POST` | `/api/auth/signin` | Sign in an existing user and set an `httpOnly` JWT cookie |
| `POST` | `/api/auth/signout` | Clear the authentication cookie |
| `GET` | `/api/auth/me` | Return the currently authenticated user |

### Applications (`/api/applications`)

Base URL: `http://localhost:3000/api/applications` (requires authentication)

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/applications` | List applications; supports `search`, `status`, `from`, `to`, `page`, `limit`, and `sort` query parameters |
| `GET` | `/api/applications/:id` | Fetch one application |
| `POST` | `/api/applications` | Create an application |
| `PATCH` | `/api/applications/:id` | Update an application |
| `DELETE` | `/api/applications/:id` | Delete an application |

Application fields:

```json
{
  "company": "Example Co",
  "jobTitle": "Frontend Engineer",
  "status": "Applied",
  "dateApplied": "2026-09-27"
}
```

Allowed statuses are `Applied`, `Interviewed`, `Offer`, and `Rejected`. The list endpoint defaults to 10 records per page and accepts limits from 1 through 100. Sort fields supported by the API are `company`, `jobTitle`, `status`, and `dateApplied`; prefix a field with `-` for descending order.

Example:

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
