# StagePass — Event Ticket Booking System

A full-stack Event Ticket Booking System built using strict **Test-Driven Development (TDD)** (`RED → GREEN → REFACTOR`), clean layered architecture, and SOLID principles.

---

## Project Overview

StagePass allows users to browse and search upcoming events, book tickets safely under concurrency, and manage/cancel their bookings. Administrators have role-gated access to create, update, delete events, and expand seat inventory.

### Architecture & Key Design Decisions

- **Layered Backend Architecture (`routes → controllers → services → repositories`):**
  - **Routes** (`backend/src/routes/`): Bind authentication, role authorization, and Zod validation middlewares.
  - **Controllers** (`backend/src/controllers/`): Thin HTTP adapters translating validated requests into service calls.
  - **Services** (`backend/src/services/`): Pure business logic depending on repository **interfaces** (`IUserRepository`, `IEventRepository`, `IBookingRepository`) following the **Dependency Inversion Principle**, enabling fast in-memory unit tests alongside real PostgreSQL integration tests.
  - **Repositories** (`backend/src/repositories/`): Encapsulate Prisma ORM queries and PostgreSQL transactions.
- **Concurrency-Safe Booking & Cancellation:**
  - `bookTicketsAtomically` and `cancelBookingAtomically` execute inside `prisma.$transaction` with **conditional atomic updates** (`updateMany` checking `seatsAvailable >= tickets` on booking, and `status === 'CONFIRMED'` on cancellation). PostgreSQL row-level locking guarantees seats can never be oversold or double-returned under concurrent requests.
- **Immutable Booking Price Snapshot:**
  - `totalPrice` is calculated with `Prisma.Decimal` (`ticketPrice × tickets`) at booking time and persisted on the `Booking` record so future event price updates do not mutate historical bookings.
- **Consistent Validation & Error Contract:**
  - All inputs (`body` and `query`) are validated with **Zod** schemas, returning uniform `{ "error": "clear message" }` payloads with accurate HTTP status codes (`400`, `401`, `403`, `404`, `409`).

---

## Tech Stack

- **Backend:** Node.js, TypeScript, Express, PostgreSQL, Prisma ORM, JWT, bcrypt, Zod
- **Backend Testing:** Jest, Supertest (integration tests against a separate PostgreSQL test DB + service unit tests)
- **Frontend:** React, Vite, TypeScript, Tailwind CSS, React Router, Lucide Icons
- **Frontend Testing:** Vitest, React Testing Library, `@testing-library/user-event`
- **CI/CD:** GitHub Actions (`.github/workflows/ci.yml`)

### Monorepo Layout

```text
.
├── .github/workflows/ci.yml   # Automated backend + frontend CI pipeline
├── backend/                   # Express + TypeScript + Prisma API & tests
├── frontend/                  # React + Vite + Tailwind SPA & tests
├── docs/screenshots/          # Application screenshots
├── prompts/                   # Full unedited AI conversation transcripts
└── README.md
```

---

## Local Setup & Running Instructions

### Prerequisites
- Node.js `v20+` (developed on `v24.11.1`)
- PostgreSQL `16+` running locally (or via Docker) with **two databases**:
  - `event_booking_dev` (development)
  - `event_booking_test` (automated test suite)

```sql
CREATE DATABASE event_booking_dev;
CREATE DATABASE event_booking_test;
```

---

### 1. Backend Setup

```powershell
cd backend
npm install
```

Create `backend/.env` and `backend/.env.test` from the example files:

```powershell
Copy-Item .env.example .env
Copy-Item .env.test.example .env.test
```

Update `DATABASE_URL` in both `.env` and `.env.test` with your PostgreSQL credentials.

#### Environment Variables (`backend/.env`)

| Variable | Description | Example |
| :--- | :--- | :--- |
| `PORT` | HTTP server port | `5000` |
| `DATABASE_URL` | PostgreSQL connection string (dev DB) | `postgresql://postgres:postgres@localhost:5432/event_booking_dev?schema=public` |
| `JWT_SECRET` | Secret key used to sign/verify JWTs | `replace-with-a-strong-secret` |
| `JWT_EXPIRES_IN` | Token expiration window | `1d` |
| `ADMIN_NAME` | Seeded admin display name | `Admin User` |
| `ADMIN_EMAIL` | Seeded admin login email | `admin@example.com` |
| `ADMIN_PASSWORD` | Seeded admin login password | `ChangeMe123!` |

#### Migrations & Admin Seeding

Registration (`POST /api/auth/register`) **always** creates a standard `USER`. Admin accounts are provisioned via the idempotent seed script using `ADMIN_*` environment variables:

```powershell
# Generate Prisma client & migrate development database
npx prisma generate
npx prisma migrate dev --name init

# Seed the ADMIN user from backend/.env
npm run prisma:seed

# Apply migrations to the separate test database
$env:DATABASE_URL=(Get-Content .env.test | Where-Object { $_ -match '^DATABASE_URL=' }) -replace '^DATABASE_URL="?|"$',''
npx prisma migrate deploy
Remove-Item Env:DATABASE_URL
```

#### Start the Backend Server

```powershell
npm run dev
```

The API will run at `http://localhost:5000` (health check: `GET /api/health`).

---

### 2. Frontend Setup

```powershell
cd frontend
npm install
```

*(Optional)* Copy `frontend/.env.example` to `frontend/.env`. Leave `VITE_API_URL` empty in local development so Vite proxies `/api/*` directly to `http://localhost:5000`.

#### Start the Frontend Dev Server

```powershell
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## API Endpoints Summary

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server & PostgreSQL health check |
| `POST` | `/api/auth/register` | Public | Register a new `USER` |
| `POST` | `/api/auth/login` | Public | Authenticate & receive JWT |
| `GET` | `/api/events` | JWT | List upcoming events (`dateTime > now`) |
| `GET` | `/api/events/search` | JWT | Filter upcoming events (`name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice`) |
| `POST` | `/api/events` | `ADMIN` | Create a new event (unique `eventCode`) |
| `PUT` | `/api/events/:id` | `ADMIN` | Update an event (preserves uniqueness of `eventCode`) |
| `DELETE` | `/api/events/:id` | `ADMIN` | Delete an event |
| `POST` | `/api/events/:id/book` | JWT | Atomically book tickets in a DB transaction |
| `POST` | `/api/events/:id/add-seats` | `ADMIN` | Increment `seatsAvailable` (whole number ≥ 1) |
| `GET` | `/api/bookings` | `ADMIN` | List all customer bookings with safe user details |
| `GET` | `/api/bookings/me` | JWT | List logged-in user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Owner JWT | Atomically cancel booking before event start & restore seats |

---

## Screenshots

*(Add screenshots of your running local/deployed app to `docs/screenshots/` before final submission:)*

- **Login & Registration:** `docs/screenshots/auth.png`
- **Upcoming Events Dashboard & Search Filters:** `docs/screenshots/dashboard.png`
- **Ticket Booking Modal:** `docs/screenshots/booking-modal.png`
- **My Bookings & Cancellation:** `docs/screenshots/my-bookings.png`
- **Admin Event Management Panel:** `docs/screenshots/admin-panel.png`

---

## Test Report

### Backend (`cd backend && npm run test:coverage`)
- **Test Suites:** `14 passed, 14 total` (11 PostgreSQL integration suites + 3 service unit suites)
- **Tests:** `61 passed, 61 total`
- **Coverage Summary:**
  - **Statements:** `94.35%+`
  - **Functions:** `97.56%+`
  - **Lines:** `94.30%+`

### Frontend (`cd frontend && npm run test:coverage`)
- **Test Files:** `5 passed, 5 total`
- **Tests:** `12 passed, 12 total`
- **Coverage Summary:**
  - **Statements:** `90.04%`
  - **Branches:** `80.43%`
  - **Functions:** `80.20%`
  - **Lines:** `90.04%`

---

## My AI Usage

### Tools Used
- **AI Coding Assistant (ChatGPT / Antigravity):** Used interactively as a pair-programming partner throughout the project. Full unedited chat transcripts are archived in the `prompts/` directory, and every AI-assisted commit includes a `Co-authored-by:` trailer.

### How I Used AI
1. **Strict TDD Workflow Enforcement:** I drove development in small RED → GREEN → REFACTOR increments—asking the AI to write failing integration/unit tests first, running Jest/Vitest locally to confirm failures, committing `test:` changes, and only then implementing minimal `feat:` code to pass.
2. **Architecture & Edge-Case Design:** Used AI to design clean `routes → controllers → services → repositories` boundaries, Zod validation schemas (including strict non-coercing positive integer checks and date-only end-bound normalization), and PostgreSQL transactional `updateMany` seat locks to prevent concurrent overselling and double-cancellation.
3. **Frontend Scaffolding & Testing:** Used AI to scaffold the React + Tailwind UI components and Vitest + React Testing Library tests, then verified production builds (`tsc -b && vite build`) and responsive layouts.

### Reflection on Workflow Impact
- **What worked well:** Working in small RED → GREEN steps kept me in control of every file and forced me to verify each behaviour against a real PostgreSQL test database rather than trusting generated code blindly. Separating service logic behind repository interfaces made both unit tests and code reviews much clearer.
- **Challenges & Verification:** AI occasionally introduced minor TypeScript config issues (such as `ImportMeta.env` typing in Vite or Zod `.transform()` input/output type variance in Express middleware). Running `tsc`, Jest against real PostgreSQL, and Vitest after every step caught these immediately and reinforced why AI output must always be verified through tests and builds.
