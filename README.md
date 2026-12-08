# Student Management System

A full-stack Student Management System built with a hardened Node.js/Express REST API, MongoDB Atlas persistence via Mongoose, JWT authentication, and a responsive React + Vite administrative frontend.

![Node.js](https://img.shields.io/badge/Node.js-24.x-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5.x-000000?logo=express&logoColor=white)
![MongoDB Atlas](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Mongoose](https://img.shields.io/badge/Mongoose-9.x-880000)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT%20%2B%20bcryptjs-000000?logo=jsonwebtokens&logoColor=white)
![Helmet](https://img.shields.io/badge/Security-Helmet%20%2B%20Rate%20Limit-4B32C3)

---

## Project Overview

This project was developed across milestones **B1–B7** for the **BASDLI507 AI-Assisted Software Development Lab**. It provides an end-to-end platform for registering/authenticating administrative users and managing student academic records securely.

### Problem Being Solved

Academic teams often rely on scattered spreadsheets or unauthenticated CRUD prototypes that lack input validation, server-side search/pagination, and transport/API hardening. This system centralizes student records in MongoDB Atlas behind an authenticated, rate-limited REST API and exposes an accessible React dashboard for day-to-day administration.

---

## Key Features

- **JWT Authentication & Password Security**: User registration and login (`POST /api/auth/register`, `POST /api/auth/login`) with `bcryptjs` password hashing (`10` salt rounds), excluded password hashes in API responses, and signed Bearer JWT verification on all student endpoints.
- **Full Student CRUD**: Create, read (list & single record by ID), full update (`PUT`), partial update / status toggle (`PATCH`), and delete (`DELETE`) for student records (`name`, `rollNumber`, `email`, `marks`, `enrolledAt`, `isActive`).
- **Server-Side Pagination, Filtering & Sorting**: Supports `page`, `limit` (max `100`), whitelisted `sortBy`, `order` (`asc`/`desc`), case-insensitive `search` across `name`/`rollNumber`/`email`, `isActive` filter, exact `rollNumber` match, and case-insensitive `email` match.
- **Defense-in-Depth Backend Security**: Helmet CSP and security headers (`X-Powered-By` disabled), origin-restricted CORS, general (`100` req / 15 min) and auth (`10` req / 15 min) rate limiters, `16kb` JSON/URL-encoded body size limits, Express 5-safe NoSQL operator injection rejection, and sanitized centralized error handling.
- **Responsive React Admin Dashboard**: Protected routes, persistent auth context, live total/active/inactive counts derived from backend pagination metadata, debounced search & filters, sortable table, dynamic subject-marks form, details modal, and delete confirmation dialog.

---

## Screenshots

> **Note:** No screenshot image files are currently stored in the repository. Add captures under `docs/screenshots/` once taken from a running local session (`http://localhost:5173`):

| View | Planned Path | What to Capture |
| --- | --- | --- |
| **Login Page** | `docs/screenshots/login.png` | Sign-in form with email, password visibility toggle, and validation feedback |
| **Registration Page** | `docs/screenshots/register.png` | Account creation form with name, email, and 8+ character password validation |
| **Dashboard** | `docs/screenshots/dashboard.png` | Total, Active, and Inactive student stat cards and Recently Created Students table |
| **Student Listing** | `docs/screenshots/students-list.png` | Search bar, status/roll/email filters, sortable table, and server-side pagination bar |
| **Student Form Modal** | `docs/screenshots/student-form.png` | Create/Edit modal with student fields and dynamic subject-marks rows |

---

## Architecture

### System Architecture

```mermaid
flowchart TD
    UI["React Frontend (Vite + React Router)"] --> API["Axios API Client (Bearer JWT & Error Normalization)"]
    API --> Express["Express REST API (server.js)"]
    Express --> Sec["Authentication & Security Middleware (Helmet, CORS, Rate Limit, NoSQL Guard, JWT)"]
    Sec --> Ctrl["Controllers (authController, studentController)"]
    Ctrl --> Models["Mongoose Models (User, Student)"]
    Models --> DB[("MongoDB Atlas")]
```

### JWT Authentication Flow

```mermaid
sequenceDiagram
    actor User
    participant FE as React Frontend
    participant API as Express API
    participant DB as MongoDB Atlas

    User->>FE: Submit Login / Register form
    FE->>API: POST /api/auth/login or /api/auth/register
    API->>DB: Verify / Create User (bcryptjs hash)
    DB-->>API: User document (password excluded)
    API-->>FE: 200/201 { status, token, user }
    FE->>FE: Persist JWT + safe user in localStorage
    FE->>API: GET /api/students (Authorization: Bearer <token>)
    API->>API: authenticateToken verifies JWT signature & expiry
    API->>DB: Query Student collection
    DB-->>API: Paginated student records
    API-->>FE: 200 { status, data, pagination }
```

---

## Project Structure

```text
Student-API/
├── config/
│   ├── db.js                  # Mongoose MongoDB Atlas connection & DNS setup
│   └── jwt.js                 # JWT_SECRET & JWT_EXPIRES_IN validation
├── controllers/
│   ├── authController.js      # Register & login handlers
│   └── studentController.js   # CRUD & paginated query handlers
├── docs/
│   └── API.md                 # Complete REST API reference
├── middleware/
│   ├── authenticateToken.js   # Bearer JWT verification middleware
│   ├── security.js            # Helmet, CORS, rate limiters, NoSQL guard, log sanitizer
│   ├── validateAuth.js        # Registration & login express-validator rules
│   └── validateStudent.js     # Student body, ObjectId & query validation
├── models/
│   ├── Student.js             # Student Mongoose schema
│   └── User.js                # User Mongoose schema with bcryptjs pre-save hook
├── routes/
│   ├── authRoutes.js          # /api/auth routes
│   └── studentRoutes.js       # /api/students protected routes
├── tests/
│   └── student.test.js        # Backend B1-B6 integration test suite (node:test)
├── frontend/
│   ├── src/
│   │   ├── api/               # Axios instance, authApi, studentApi
│   │   ├── components/        # Navbar, Sidebar, ProtectedRoute, StudentForm, StudentTable, etc.
│   │   ├── context/           # AuthContext
│   │   ├── pages/             # Login, Register, Dashboard, Students, NotFound
│   │   ├── routes/            # AppRoutes
│   │   ├── test/              # Vitest + React Testing Library suite
│   │   ├── utils/             # Form validation & date/score formatters
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .env.example
├── .gitignore
├── package.json
└── server.js                  # Express app factory & server bootstrap
```

---

## Installation

### Prerequisites

- **Node.js** (tested on v24.x; Node 18+ recommended for native `fetch` and `node:test`)
- **npm**
- **MongoDB Atlas** cluster (or local MongoDB instance)

### Install Dependencies

From the project root (`E:\Projects\Student-API`):

```cmd
npm install
npm install --prefix frontend
```

---

## Environment Configuration

Create local environment files from the provided templates before starting the servers. **Never commit `.env` files or real credentials.**

### Backend (`.env`)

Copy `.env.example` to `.env`:

```cmd
copy .env.example .env
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | No | `3001` | Port the Express server listens on |
| `MONGO_URI` | Yes | — | MongoDB Atlas (or local MongoDB) connection string |
| `JWT_SECRET` | Yes | — | Strong signing secret (minimum 16 chars; unsafe placeholders are rejected) |
| `JWT_EXPIRES_IN` | No | `1d` | JWT expiration duration passed to `jsonwebtoken` |
| `FRONTEND_ORIGIN` | No (dev) / Yes (prod) | `http://localhost:5173` (non-prod) | Comma-separated allowed CORS origin(s) |

### Frontend (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env`:

```cmd
copy frontend\.env.example frontend\.env
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | No | `http://localhost:3001/api` | Base URL used by the Axios client |

---

## Running the Application

### 1. Start the Backend Server

From the project root:

```cmd
npm run dev
```

For production mode without `nodemon`:

```cmd
npm start
```

The API server runs at `http://localhost:3001` (health endpoint: `http://localhost:3001/health`).

### 2. Start the Frontend Development Server

In a second terminal from the project root:

```cmd
npm run dev --prefix frontend
```

Open **`http://localhost:5173`** in your browser.

---

## API Overview

Full request/response contracts, query parameters, validation rules, and error payloads are documented in [docs/API.md](docs/API.md).

| Endpoint | Method | Auth Required | Purpose |
| --- | --- | --- | --- |
| `/health` | `GET` | No | Server health check |
| `/api/auth/register` | `POST` | No | Register a user and issue a JWT |
| `/api/auth/login` | `POST` | No | Authenticate a user and issue a JWT |
| `/api/students` | `GET` | Yes (Bearer JWT) | List students with pagination, sorting, and filtering |
| `/api/students` | `POST` | Yes (Bearer JWT) | Create a new student record |
| `/api/students/:id` | `GET` | Yes (Bearer JWT) | Get a single student by MongoDB `_id` |
| `/api/students/:id` | `PUT` | Yes (Bearer JWT) | Full update of a student record |
| `/api/students/:id` | `PATCH` | Yes (Bearer JWT) | Partial update of provided fields |
| `/api/students/:id` | `DELETE` | Yes (Bearer JWT) | Delete a student record by `_id` |

---

## Authentication

1. Users register (`POST /api/auth/register`) or sign in (`POST /api/auth/login`) with email and password.
2. `models/User.js` hashes passwords with `bcryptjs` (`10` salt rounds) in a `pre('save')` hook and strips `password` via `select: false` and a `toJSON` transform.
3. On valid credentials, the backend returns a signed JWT (`sub`, `email`, `name`) configured by `JWT_SECRET` and `JWT_EXPIRES_IN`.
4. Protected routes under `/api/students` run `authenticateToken`, requiring `Authorization: Bearer <token>`.
5. On the frontend, `AuthContext` stores the JWT and non-sensitive user profile in `localStorage`, the Axios request interceptor attaches `Bearer <token>`, and the response interceptor clears auth state on protected `401` responses to redirect back to `/login`.

---

## Testing

### Backend Integration Tests

Runs `node --test tests/student.test.js` against an isolated `student_management_test` database on MongoDB Atlas with automatic cleanup in `after` hooks:

```cmd
npm test
```

Verifies `/health`, student CRUD (`POST`, `GET`, `PUT`, `PATCH`, `DELETE`), validation and duplicate-key (`409`) handling, B4 pagination/filtering/sorting/regex escaping, B5 registration/login/JWT middleware, and B6 Helmet/CORS/body size limits (`413`)/NoSQL operator rejection/rate limiting (`429`).

- **Verified result**: **28 passed, 0 failed**.

### Frontend Unit & Component Tests

Runs Vitest + React Testing Library (`vitest run`):

```cmd
npm test --prefix frontend
```

Verifies Axios base URL, Bearer header injection, HTTP error normalization, `401` session clearing, protected/public route redirects, login/register validation & password toggle, Dashboard pagination-based counts, and Student creation/filtering/delete confirmation.

- **Verified result**: **10 passed, 0 failed**.

### Frontend Production Build

```cmd
npm run build --prefix frontend
```

- **Verified result**: **Passed** (`vite build` bundle generated cleanly in `frontend/dist/`).

### Additional Verification

- Manual browser integration testing between `http://localhost:5173` and `http://localhost:3001` completed successfully.

---

## Security Features

- **Helmet Headers**: Sets `Content-Security-Policy` (`default-src 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: cross-origin`, and disables `X-Powered-By`.
- **Rate Limiting**: `express-rate-limit` enforces `100` requests / 15 min on `/api` and `10` requests / 15 min independently on `/api/auth/login` and `/api/auth/register`, returning HTTP `429` with standard `RateLimit-*` headers while excluding `/health`.
- **Restricted CORS**: Allows only origins listed in `FRONTEND_ORIGIN` (defaulting to `http://localhost:5173` outside production), methods `GET, POST, PUT, PATCH, DELETE, OPTIONS`, and headers `Authorization, Content-Type`.
- **Payload Size Limits**: Caps JSON and URL-encoded bodies at `16kb`, returning HTTP `413` for oversized payloads and `400` for malformed JSON.
- **NoSQL Injection Protection**: `rejectMongoOperators` blocks `$`-prefixed keys, dotted paths, and `[$` query keys across `req.body`, `req.query`, and `req.params`, paired with `express-validator` type checks, payload allowlisting, and escaped search regexes.
- **Safe Error Responses**: Production errors never return stack traces, MongoDB connection strings, or JWT secrets; server-side logs redact URIs and Bearer tokens.

---

## Future Improvements

- Role-based access control (e.g., admin vs. read-only viewer roles).
- Refresh token rotation and server-side token revocation.
- Bulk CSV/Excel student import and export.
- CI pipeline (GitHub Actions) running backend and frontend test suites and builds on pull requests.

---

## Author

- **prajwal473** — BASDLI507 AI-Assisted Software Development Lab
