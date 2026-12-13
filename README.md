# Encore: Event Ticket Booking System

Encore is a full-stack event ticket booking app built test-first for the Incubyte
TDD kata. People sign up, browse and search upcoming events, book tickets and
cancel their own bookings. Admins create, edit and delete events and add seats.

- **Backend:** an Express 5 + PostgreSQL REST API ([backend/README.md](backend/README.md))
- **Frontend:** a React single-page app ([frontend/README.md](frontend/README.md))
- **API contract:** [docs/api-contract.md](docs/api-contract.md) is the single source of truth that both sides follow.

## Features

- **Accounts:** register and log in with JWT, or Continue with Google. Sign-ups (Google ones included) are always regular users; the admin comes from a seed script.
- **Events:** upcoming events only, soonest first, with search by name, venue, category, date range and price range.
- **Booking:** book any number of tickets up to the seats left. Booking is blocked once an event has started or sold out. Seats are taken in one transaction with a conditional update, so concurrent buyers cannot oversell.
- **My bookings:** see every booking with its status. Only the owner can cancel, and only before the event starts; cancelling returns the seats.
- **Admin:** create, edit (full replace) and delete events, and add seats. An event with confirmed bookings cannot be deleted.
- **Money** is stored and sent as integer cents and shown in dollars.

## Tech stack

| Part     | Choice                                                                 |
| -------- | ---------------------------------------------------------------------- |
| Backend  | Node.js, TypeScript, Express 5, Zod, `pg` with plain SQL (no ORM)      |
| Auth     | JWT (`jsonwebtoken`), `bcryptjs`, Google ID tokens verified with `google-auth-library` |
| Database | PostgreSQL: `booking_dev` for the app, `booking_test` for tests        |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS v4, React Router              |
| Tests    | Jest + Supertest against a real Postgres DB; Vitest + React Testing Library + MSW |

## Project layout

```
backend/    Express API (src/), SQL migrations (db/migrations/), tests (test/)
frontend/   React SPA (src/), tests next to the code
docs/       API contract, test reports, screenshots
scripts/    Test report generator shared by both apps
prompts/    AI chat history for this assessment
```

## Running locally

Prerequisites: Node.js 22 or newer and PostgreSQL 14 or newer.

### 1. Create the databases (once)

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
cp .env.example .env      # set JWT_SECRET and ADMIN_PASSWORD (8+ characters)
npm install
npm run migrate           # creates the tables in booking_dev
npm run seed              # creates the admin account from ADMIN_* in .env
npm run dev               # http://localhost:4000
```

### 3. Frontend (in a second terminal)

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173, proxies /api to the backend
```

Open http://localhost:5173. Register a user, or log in with `ADMIN_EMAIL` and
`ADMIN_PASSWORD` from `backend/.env` to reach the Admin screens.

### 4. Sign in with Google (optional)

The login and register pages show **Continue with Google** once a Google OAuth
client ID is configured. Without one the button is hidden and the server answers
`503 GOOGLE_SIGN_IN_DISABLED`; everything else works as before.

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

```bash
# backend/.env
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
# frontend/.env.local (copy frontend/.env.example)
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

Run `npm run migrate` in `backend` after pulling this change: migration
`002_google_sign_in.sql` makes the password optional and adds the Google id column.
The browser gets an ID token from Google and the backend verifies it (signature,
expiry, and that it was issued for your client ID) before issuing the app's own JWT.
A new Google user is always a regular user; signing in with the email of an existing
account links Google to it and keeps its role.

### Running the tests

```bash
cd backend && npm test    # needs Postgres; uses booking_test and migrates it itself
cd frontend && npm test   # no backend needed; the API is mocked with MSW
```

## Deploying to Render

`render.yaml` is a Render Blueprint. It creates a free Postgres database and one web
service that runs the API and serves the built website from the same address.

1. In the Render dashboard choose **New > Blueprint** and pick this repository and branch.
2. Enter an `ADMIN_PASSWORD` (8+ characters) when asked, then apply.
3. On each start the service applies migrations, creates the admin account
   (`admin@example.com`) and adds the sample events (`npm run seed:demo`, skips existing ones).

To turn on Sign in with Google, add `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` to the
service and add the site's address as an authorised JavaScript origin in Google Cloud.
Render's free database expires after 30 days, and a free service sleeps when idle, so
the first visit after a while takes about a minute.

## Tests

| Suite    | Tests | Statements | Branches | Functions | Lines | Report |
| -------- | ----: | ---------: | -------: | --------: | ----: | ------ |
| Backend (Jest + Supertest, real Postgres) | 204 | 100% | 100% | 100% | 100% | [backend-test-report.md](docs/test-report/backend-test-report.md) |
| Frontend (Vitest + RTL + MSW) | 107 | 99.2% | 96.9% | 98.6% | 99.8% | [frontend-test-report.md](docs/frontend-test-report.md) |

All 311 tests pass, and both suites fail if any coverage metric drops below 95%.
Regenerate the reports with `cd backend && npm run test:report` and
`cd frontend && npm run test:report`.

On top of the automated suites, every user and admin flow was checked end to end
by a Playwright script driving a real browser against the running backend and
`booking_dev` (26 checks, all passing): registering,
logging in (including a wrong password), search filters, booking, selling an
event out, cancelling, the Admins only page for regular users, and admin
create, edit, add seats and delete (including delete being blocked by bookings).

## Screenshots

The screenshots below are from the real backend running on `booking_dev` with the
frontend dev server, taken during that end-to-end check
(desktop at 1280px, mobile as an iPhone 13).

### Desktop

| | |
| - | - |
| ![Upcoming events](docs/screenshots/desktop-events.png) Upcoming events, with a sold out event | ![Search](docs/screenshots/desktop-search.png) Search: concerts up to $40 |
| ![Booking modal](docs/screenshots/desktop-booking-modal.png) Booking modal with live total | ![Booking confirmed](docs/screenshots/desktop-booking-confirmed.png) Booking confirmed |
| ![My bookings](docs/screenshots/desktop-my-bookings.png) My bookings | ![Cancel confirmation](docs/screenshots/desktop-cancel-confirm.png) Cancel asks to confirm |
| ![Booking cancelled](docs/screenshots/desktop-my-bookings-cancelled.png) Cancelled booking, no Cancel button | ![Login error](docs/screenshots/desktop-login-error.png) Wrong password |
| ![Register](docs/screenshots/desktop-register.png) Register | ![Admin](docs/screenshots/desktop-admin.png) Admin: manage events |
| ![New event](docs/screenshots/desktop-admin-new-event.png) Admin: new event, duplicate code refused | ![Delete blocked](docs/screenshots/desktop-admin-delete-blocked.png) Admin: delete blocked by bookings |

### Mobile

| | | |
| - | - | - |
| ![Login](docs/screenshots/mobile-login.png) Login | ![Events](docs/screenshots/mobile-events.png) Events and search | ![Booking](docs/screenshots/mobile-booking-modal.png) Booking sheet |
| ![My bookings](docs/screenshots/mobile-my-bookings.png) My bookings | ![Admin](docs/screenshots/mobile-admin.png) Admin | ![Edit event](docs/screenshots/mobile-admin-edit.png) Edit event |

## Development approach

The code was written Red-Green-Refactor, and the commit history shows it: a
`test:` commit with failing tests, then a `feat:` (or `fix:`) commit that makes
them pass, then an optional `refactor:` commit. The API contract was agreed
first, so the backend and frontend could be built in parallel against it.

## My AI Usage

### Tools

- **Claude (Anthropic), through Claude Code**

### How I used them

- **Planning & API contract:** Before writing code, I used Claude to break the
  kata brief into a checklist and turn our decisions into
  [docs/api-contract.md](docs/api-contract.md) (storing money in cents,
  full-replace event updates, owner-only cancellations, and blocking deletes on
  events with bookings).
- **Tests first:** We followed Red-Green-Refactor across the project, writing
  and committing failing tests first (Jest + Supertest for the backend, Vitest +
  React Testing Library + MSW for the frontend), then implementation, then
  refactors.
- **Implementation:** Claude generated the backend (routes, services, SQL
  repositories, transactions) and frontend screens against the contract, and I
  reviewed each step against the expected behavior.
- **Verification & docs:** We verified user and admin flows end to end with
  Playwright against `booking_dev` (which produced the screenshots above), added
  the 95% coverage threshold and report scripts, and drafted the docs.

Every commit where AI assisted carries a `Co-authored-by` trailer, and the raw,
unedited chat history is in [prompts/](prompts/).

### Reflection

Working with AI mostly shifted my effort from typing out boilerplate to
reviewing behavior, edge cases, and structure. Writing the API contract first
made the biggest difference. Because `docs/api-contract.md` was already agreed
on before implementation started, the backend and frontend sessions stayed
aligned without drifting into mismatched payloads or status codes.

Sticking to small Red-Green-Refactor commits also kept things manageable. Seeing
a failing test commit first made it easy to verify what each feature was
supposed to do before reviewing the implementation commit. That approach helped
catch real edge cases too, like concurrent seat booking inside a single
transaction, rejecting oversized numbers above Postgres integer limits with a
400 instead of letting them fail with a 500, and blocking deletes on events
with active bookings.

The main limitation is that AI output still needs careful checking. Even when
tests pass, I had to review the contract details, error responses, and UI flows
myself to be sure nothing was skipped or subtly wrong. Used this way, Claude
saved a lot of time on setup, test coverage, and repetitive wiring, while I
handled the design decisions, direction, and verification.
