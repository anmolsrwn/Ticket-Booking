# Encore frontend

React single-page app for Encore: React 19, Vite, TypeScript, Tailwind CSS v4 and
React Router. It talks only to the API in [docs/api-contract.md](../docs/api-contract.md).

## Setup

Start the [backend](../backend/README.md) first (it listens on port 4000), then:

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

The Vite dev server proxies `/api` to `http://localhost:4000`, so no extra
configuration is needed. Log in with the admin account from `npm run seed` to
see the admin screens, or register a regular user.

### Sign in with Google (optional)

```bash
cp .env.example .env.local   # then set VITE_GOOGLE_CLIENT_ID
```

`VITE_GOOGLE_CLIENT_ID` must be the same OAuth client ID as `GOOGLE_CLIENT_ID` in
`backend/.env` (see the [backend README](../backend/README.md#sign-in-with-google)
for creating one; add `http://localhost:5173` as an authorized JavaScript origin).
When it is set, the login and register pages load Google Identity Services and show
**Continue with Google** below the form. The ID token Google returns is posted to
`/api/auth/google`, and the session is stored like a normal login. When it is not
set, the button is hidden.

## Scripts

| Command                 | What it does                                   |
| ----------------------- | ---------------------------------------------- |
| `npm run dev`           | Dev server with hot reload                     |
| `npm run build`         | Typecheck and build to `dist/`                 |
| `npm run preview`       | Serve the production build                     |
| `npm test`              | Vitest + React Testing Library                 |
| `npm run test:coverage` | Same, with coverage                            |
| `npm run typecheck`     | TypeScript check                               |
| `npm run test:report`   | Write [docs/frontend-test-report.md](../docs/frontend-test-report.md) |

## Screens

| Route       | Who          | What                                                                   |
| ----------- | ------------ | ---------------------------------------------------------------------- |
| `/login`    | Visitors     | Log in with email and password, or Continue with Google                |
| `/register` | Visitors     | Create an account (always a regular user) or use Google, and log in    |
| `/`         | Logged in    | Upcoming events with search; Book opens the booking modal              |
| `/bookings` | Logged in    | My bookings; Cancel shows only when the server says it is allowed      |
| `/admin`    | Admins       | Create, edit and delete events, and add seats                          |

Rules the UI enforces before calling the API (the server checks them again):

- **Book** is disabled when an event has started or is sold out. The ticket
  count must be a whole number from 1 to the seats left.
- **Cancel booking** appears only when the booking's `canCancel` is true
  (confirmed and the event has not started).
- Prices are typed in dollars and sent as integer cents. Start times are typed
  in the browser's local time and sent as UTC.
- Event codes are up to 20 letters, digits or dashes. Seats to add are 1 to 100,000.

The session (user and token) is kept in `localStorage`. If the API answers
`UNAUTHENTICATED`, the app logs out and returns to the login page. The layout is
responsive: the nav wraps on phones and dialogs open as bottom sheets.

## Tests

**107 tests in 10 files, all passing.** Coverage is 99.2% statements, 96.9% branches,
98.6% functions and 99.8% lines (see the [frontend test report](../docs/frontend-test-report.md)).
The suite fails if any coverage metric drops below 95%.

Tests render the whole app with React Testing Library and drive it like a user
(roles, labels, typing, clicking). The API is mocked at the HTTP layer with
[MSW](https://mswjs.io/), so the real fetch client, headers and error handling
are exercised; any request a test did not mock fails it. Tests run with
`TZ=UTC` so date inputs are predictable.

| File                                   | Covers                                                    |
| -------------------------------------- | --------------------------------------------------------- |
| `src/auth/auth.test.tsx`               | Login, register, session, logout, rejected tokens         |
| `src/pages/EventsPage.test.tsx`        | Event list states and search                              |
| `src/components/BookingModal.test.tsx` | Book button rules, ticket checks, booking, server errors  |
| `src/pages/MyBookingsPage.test.tsx`    | My bookings and cancellation                              |
| `src/pages/AdminEventsPage.test.tsx`   | Admin access, create, edit, delete, add seats             |
| `src/App.test.tsx`                     | Header, not found page and app entry                      |
| `src/api/client.test.ts`               | Fetch client: query strings, errors, network failures     |
| `src/auth/session.test.ts`             | Stored session parsing                                    |
| `src/components/formParsing.test.ts`   | Search and event form parsing                             |

## Layout

```
src/
  api/          Fetch client (ApiError), contract types, endpoint helpers
  auth/         AuthProvider (session, authed requests), route guards
  pages/        Login, Register, Events, My bookings, Admin, Not found
  components/   Event card, search form, booking/event/add-seats dialogs, form fields
  lib/          Formatting (cents, dates) and booking rules
  test/         MSW server, fixtures, render helpers
```
