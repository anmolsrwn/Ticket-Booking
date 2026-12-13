# Encore backend

REST API for the Encore event ticket booking app: Node.js, TypeScript, Express 5,
Zod validation and PostgreSQL through `pg` with plain SQL (no ORM).

Every route, request body, response shape and error code is specified in
[docs/api-contract.md](../docs/api-contract.md).

## Setup

Prerequisites: Node.js 22 or newer and PostgreSQL 14 or newer.

1. Create the role and the two databases (once):

   ```bash
   psql -U postgres <<'SQL'
   CREATE ROLE booking WITH LOGIN PASSWORD 'booking' CREATEDB;
   CREATE DATABASE booking_dev OWNER booking;
   CREATE DATABASE booking_test OWNER booking;
   SQL
   ```

2. Configure, install, migrate and create the admin account:

   ```bash
   cd backend
   cp .env.example .env      # set JWT_SECRET and ADMIN_PASSWORD at least
   npm install
   npm run migrate           # applies db/migrations/*.sql to booking_dev
   npm run seed              # creates the admin from ADMIN_* in .env
   npm run dev               # http://localhost:4000 (restarts on change)
   ```

New sign-ups are always regular users. The only way to get an admin is
`npm run seed`, which creates or updates the account in `ADMIN_EMAIL`.

## Sign in with Google

`POST /api/auth/google` takes the ID token from Google's button, verifies it with
`google-auth-library` against `GOOGLE_CLIENT_ID` (signature, expiry, issuer,
audience), requires a verified email, and answers like login with the app's own
JWT. The user is found by Google id, else an account with the same email is linked
(keeping its role), else a new regular user with no password is created. Password
login for a Google-only account fails with `INVALID_CREDENTIALS`.

To turn it on, create a Google OAuth client ID:

1. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials),
   create or pick a project and set up the OAuth consent screen (External, app name,
   your email as support contact; add yourself as a test user while it is in Testing).
2. Under **Credentials > Create credentials > OAuth client ID**, choose
   **Web application**.
3. Under **Authorized JavaScript origins** add `http://localhost:5173` (and
   `http://localhost` too, which Google needs for local development). No
   redirect URI is needed, because the button returns the token to the page.
4. Copy the client ID (it ends in `.apps.googleusercontent.com`) into
   `GOOGLE_CLIENT_ID` in `backend/.env` and `VITE_GOOGLE_CLIENT_ID` in
   `frontend/.env.local`, then restart both dev servers.

Leave `GOOGLE_CLIENT_ID` empty to switch it off (the route answers `503
GOOGLE_SIGN_IN_DISABLED`). Tests never call Google: the token check is mocked.

## Environment variables

`backend/.env` is loaded automatically (except under tests). See
[`.env.example`](.env.example).

| Variable            | Default                                                  | Purpose                                 |
| ------------------- | -------------------------------------------------------- | --------------------------------------- |
| `PORT`              | `4000`                                                   | HTTP port                               |
| `DATABASE_URL`      | required                                                 | Postgres for the app (`booking_dev`)    |
| `TEST_DATABASE_URL` | `postgres://booking:booking@localhost:5432/booking_test` | Postgres used by `npm test`             |
| `JWT_SECRET`        | required                                                 | Signs login tokens                      |
| `JWT_EXPIRES_IN`    | `24h`                                                    | Token lifetime                          |
| `BCRYPT_ROUNDS`     | `10`                                                     | Password hashing cost (tests use 4)     |
| `ADMIN_NAME`        | `Admin`                                                  | Used by `npm run seed`                  |
| `ADMIN_EMAIL`       | none                                                     | Used by `npm run seed`                  |
| `ADMIN_PASSWORD`    | none                                                     | Used by `npm run seed`, 8+ characters   |
| `GOOGLE_CLIENT_ID`  | none (Google sign-in off)                                | OAuth client ID for Sign in with Google |

## Scripts

| Command                 | What it does                                                                 |
| ----------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`           | Start the API with reload (`tsx watch`)                                      |
| `npm run build` / `start` | Compile to `dist/` and run it                                              |
| `npm run migrate`       | Apply pending SQL migrations                                                 |
| `npm run seed`          | Create or update the admin account                                           |
| `npm test`              | Jest + Supertest against the real `booking_test` database                    |
| `npm run test:coverage` | Same, with coverage                                                          |
| `npm run test:report`   | Write [docs/test-report/backend-test-report.md](../docs/test-report/backend-test-report.md) |
| `npm run typecheck`     | TypeScript check                                                             |

## Tests

**204 tests in 18 suites, all passing, with 100% statement, branch, function and
line coverage** (see the [backend test report](../docs/test-report/backend-test-report.md)).
The suite fails if any coverage metric drops below 95%.

Tests hit a real PostgreSQL database rather than mocks (they apply migrations to `booking_test` themselves), so SQL, constraints and
transactions are exercised. Each test starts from clean tables. Highlights:

- Booking takes seats with one conditional `UPDATE` inside a transaction, and a
  test fires concurrent requests at the last seats to prove nothing oversells.
- Invalid input (fractions, numeric strings, negatives, numbers beyond the
  Postgres integer range, malformed ids) is rejected with `400` and leaves seats
  unchanged.
- Only the owner can cancel a booking (admins included), and never after the
  event starts.

## Layout

```
src/
  app.ts, server.ts      Express app and entry point
  config.ts              Environment settings
  auth/                  Register, login, JWT, password hashing, admin seed
  events/                Event CRUD, search and add seats (routes, service, repository)
  bookings/              Booking, my bookings and cancellation
  http/                  Auth middleware, error handling, validation, id checks
  db/                    Pool, transactions, migrations, seed
db/migrations/           Plain SQL schema
test/                    Jest + Supertest suites by feature, plus helpers
```

## Business rules

- Money is integer cents everywhere, including search query parameters.
- Only upcoming events are listed or searchable, soonest first.
- Events cannot be deleted while they have confirmed bookings. Their cancelled
  bookings are removed with them.
- The booking price is copied at booking time, so later price changes do not
  alter existing bookings.
