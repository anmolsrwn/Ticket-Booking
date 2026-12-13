# Event Ticket Booking System

A full-stack event ticket booking app built test-first: an Express + PostgreSQL
REST API and a React single-page app.

The API is specified in [docs/api-contract.md](docs/api-contract.md). Backend and
frontend both follow it.

## Tech stack

| Part     | Choice                                                                 |
| -------- | ---------------------------------------------------------------------- |
| Backend  | Node.js, TypeScript, Express 5, Zod, `pg` with plain SQL (no ORM)      |
| Auth     | JWT (`jsonwebtoken`) and `bcryptjs`                                    |
| Database | PostgreSQL: `booking_dev` for the app, `booking_test` for tests        |
| Frontend | React, Vite, TypeScript, Tailwind CSS, React Router                    |
| Tests    | Jest + Supertest against a real Postgres DB; Vitest + Testing Library  |

## Project layout

```
backend/    Express API (src/), SQL migrations (db/migrations/), tests (test/)
frontend/   React SPA (src/)
docs/       API contract
prompts/    AI chat history for this assessment
```

## Running locally

### Prerequisites

- Node.js 22 or newer
- PostgreSQL 14 or newer, running locally

### 1. Create the databases

```bash
psql -U postgres <<'SQL'
CREATE ROLE booking WITH LOGIN PASSWORD 'booking' CREATEDB;
CREATE DATABASE booking_dev OWNER booking;
CREATE DATABASE booking_test OWNER booking;
SQL
```

### 2. Backend

```bash
cd backend
cp .env.example .env      # adjust DATABASE_URL / JWT_SECRET if needed
npm install
npm run migrate           # applies db/migrations to booking_dev
npm run dev               # http://localhost:4000
```

Tests run against `booking_test` (override with `TEST_DATABASE_URL`):

```bash
npm test                  # Jest + Supertest
npm run test:coverage
npm run typecheck
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173, proxies /api to the backend
npm test                  # Vitest + Testing Library
```

## Development approach

Backend work follows Red-Green-Refactor, visible in the commit history: a
`test:` commit with failing tests, then a `feat:` commit that makes them pass,
then an optional `refactor:` commit.

## Still to come

Screenshots, the test report and the **My AI Usage** section will be added as
the project is built.
