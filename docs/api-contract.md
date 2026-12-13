# API Contract

The single source of truth for the Event Ticket Booking API. Backend and frontend
must both follow this document. Change it first, then change the code.

## Conventions

- All requests and responses are JSON (`Content-Type: application/json`).
- Times are ISO 8601 strings in UTC, e.g. `2027-03-01T18:30:00.000Z`.
- **Money is always an integer number of cents** (`4999` means 49.99), in bodies,
  responses and query strings alike. The frontend formats it for display.
- Ids are UUIDs. A malformed id in the URL is treated as not found (404).
- Protected routes need `Authorization: Bearer <jwt>`.
  - Token payload: `{ "sub": "<userId>", "role": "user" | "admin" }`.
  - Expiry is configured with `JWT_EXPIRES_IN` (default `24h`).
- Lists are not paginated.

## Error format

Every error response has this shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Tickets must be a whole number of at least 1",
    "details": [{ "field": "tickets", "message": "Expected integer >= 1" }]
  }
}
```

`details` is only present on `VALIDATION_ERROR`.

| HTTP | `code`                      | When                                                      |
| ---- | --------------------------- | --------------------------------------------------------- |
| 400  | `VALIDATION_ERROR`          | Invalid body, query string or malformed JSON              |
| 401  | `UNAUTHENTICATED`           | Missing, invalid or expired token                         |
| 401  | `INVALID_CREDENTIALS`       | Login with wrong email or password                        |
| 401  | `INVALID_GOOGLE_TOKEN`      | Google ID token is invalid, or its email is not verified  |
| 403  | `FORBIDDEN`                 | Non-admin calling an admin route                          |
| 403  | `NOT_BOOKING_OWNER`         | Cancelling someone else's booking (admins included)       |
| 404  | `EVENT_NOT_FOUND`           | Unknown event id                                          |
| 404  | `BOOKING_NOT_FOUND`         | Unknown booking id                                        |
| 404  | `ROUTE_NOT_FOUND`           | No such route                                             |
| 409  | `EMAIL_TAKEN`               | Register with an email that already exists, or Google sign-in with an email linked to another Google account |
| 409  | `EVENT_CODE_TAKEN`          | Create or update with an event code already in use        |
| 409  | `EVENT_ALREADY_STARTED`     | Book, cancel or add seats at or after the event start     |
| 409  | `INSUFFICIENT_SEATS`        | Tickets requested exceed seats available (incl. sold out) |
| 409  | `BOOKING_ALREADY_CANCELLED` | Cancelling a booking that is already cancelled            |
| 409  | `EVENT_HAS_BOOKINGS`        | Deleting an event that has confirmed bookings             |
| 500  | `INTERNAL_ERROR`            | Unexpected server error (no internals leaked)             |
| 503  | `GOOGLE_SIGN_IN_DISABLED`   | Google sign-in called but `GOOGLE_CLIENT_ID` is not set   |

## Shared shapes

```ts
type Role = "user" | "admin";
type Category = "concert" | "conference" | "sports" | "theatre";
type BookingStatus = "confirmed" | "cancelled";

interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

interface Event {
  id: string;
  code: string; // stored and returned uppercase
  name: string;
  venue: string;
  category: Category;
  startsAt: string; // ISO 8601 UTC
  ticketPriceCents: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

interface Booking {
  id: string;
  tickets: number;
  unitPriceCents: number; // ticket price at the time of booking
  totalPriceCents: number; // unitPriceCents * tickets
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  canCancel: boolean; // status is confirmed and the event has not started
  attendee: { name: string; email: string; phone: string } | null; // null for bookings made without details
  event: Pick<Event, "id" | "code" | "name" | "venue" | "category" | "startsAt">;
}
```

## Routes

### Auth

#### `POST /api/auth/register` (public)

Body:

```json
{ "name": "Asha", "email": "asha@example.com", "password": "at-least-8-chars" }
```

- `name`: non-empty string. `email`: valid email, trimmed and lowercased.
  `password`: at least 8 characters.
- New users always get role `user`. Any `role` field in the body is ignored.
  Admins are created by the seed script.

`201`: `{ "user": User, "token": string }`

Errors: `400 VALIDATION_ERROR`, `409 EMAIL_TAKEN`

#### `POST /api/auth/login` (public)

Body: `{ "email": string, "password": string }`

`200`: `{ "user": User, "token": string }`

Errors: `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS` (same error whether the
email or the password is wrong, and also for an account that only signs in with Google)

#### `POST /api/auth/google` (public)

Body: `{ "credential": string }`, the ID token (a JWT) that Google's
"Sign in with Google" button returns to the browser.

- The server verifies the token with Google (signature, expiry, issuer, and that its
  audience is `GOOGLE_CLIENT_ID`) and requires a verified email.
- The user is found by their Google account id (`sub`). Failing that, an existing
  account with the same email (ignoring case) is linked to Google and keeps its role.
  Otherwise a new account is created with role `user` and no password. Google
  sign-in never creates an admin.
- The response is the same as login: the app's own JWT, not Google's token.

`200`: `{ "user": User, "token": string }`

Errors: `400 VALIDATION_ERROR` (missing `credential`), `401 INVALID_GOOGLE_TOKEN`,
`409 EMAIL_TAKEN` (the email is linked to a different Google account),
`503 GOOGLE_SIGN_IN_DISABLED`

### Events

#### `GET /api/events` (logged in)

`200`: `{ "events": Event[] }`. Only events whose `startsAt` is in the future,
soonest first.

Errors: `401 UNAUTHENTICATED`

#### `GET /api/events/search` (logged in)

Query parameters, all optional:

| Param      | Meaning                                         |
| ---------- | ----------------------------------------------- |
| `q`        | Free text matched (partial, case-insensitive) against the name, venue or category; also matches a category named inside the text, e.g. `rock concerts` |
| `name`     | Partial, case-insensitive match                 |
| `venue`    | Partial, case-insensitive match                 |
| `category` | One of the `Category` values                    |
| `from`     | ISO date or datetime, inclusive lower bound. A date alone means the start of that day (UTC) |
| `to`       | ISO date or datetime, inclusive upper bound. A date alone covers that whole day (UTC)      |
| `minPrice` | Integer **cents**, inclusive lower bound        |
| `maxPrice` | Integer **cents**, inclusive upper bound        |

Example: `/api/events/search?category=concert&minPrice=1000&maxPrice=5000`

`200`: `{ "events": Event[] }`. Upcoming events only, soonest first. With no
parameters it returns the same as `GET /api/events`.

Errors: `400 VALIDATION_ERROR` (unknown category, bad date, non-integer or negative
price, `from` after `to`, `minPrice` above `maxPrice`), `401 UNAUTHENTICATED`

Implementation note: register this route before any `/:id` route.

#### `GET /api/events/:id` (logged in)

`200`: `{ "event": Event }`. Any event, including one that has already started,
so its page can say so.

Errors: `401 UNAUTHENTICATED`, `404 EVENT_NOT_FOUND` (also for a malformed id)

#### `POST /api/events` (admin)

Body:

```json
{
  "code": "ROCK-2027",
  "name": "Rock Night",
  "venue": "City Arena",
  "category": "concert",
  "startsAt": "2027-03-01T18:30:00.000Z",
  "ticketPriceCents": 4999,
  "seatsAvailable": 200
}
```

- `code`: 1 to 20 characters of letters, digits and `-`. Stored uppercase and
  unique ignoring case.
- `name`, `venue`: non-empty strings.
- `startsAt`: must be in the future.
- `ticketPriceCents`, `seatsAvailable`: integers, 0 or more.

`201`: `{ "event": Event }`

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`,
`409 EVENT_CODE_TAKEN`

#### `PUT /api/events/:id` (admin)

Body: same as create, every field required (full replace). Keeping the event's
own code is allowed.

`200`: `{ "event": Event }`

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`,
`404 EVENT_NOT_FOUND`, `409 EVENT_CODE_TAKEN`

#### `DELETE /api/events/:id` (admin)

`204`: no body. Cancelled bookings of the event are deleted with it.

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 EVENT_NOT_FOUND`,
`409 EVENT_HAS_BOOKINGS` (any confirmed booking exists)

#### `POST /api/events/:id/add-seats` (admin)

Body: `{ "seats": 50 }`, an integer from 1 to 100000.

`200`: `{ "event": Event }`

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`,
`404 EVENT_NOT_FOUND`, `409 EVENT_ALREADY_STARTED`

### Bookings

#### `POST /api/events/:id/book` (logged in, admins included)

Body: `{ "tickets": 2, "attendee": { "name": "Asha Rao", "email": "asha@example.com", "phone": "+91 98765 43210" } }`.

- `tickets`: must be a JSON integer of at least 1. `"2"`, `2.5`, `0`,
  negatives and a missing value are all `400`.
- `attendee` (optional for API clients; the web app always sends it): who the
  tickets are for. `name` 1 to 100 characters after trimming; `email` a valid
  email, stored trimmed and lowercase; `phone` digits with optional leading `+`,
  spaces, `-` and brackets, 7 to 15 digits. If `attendee` is sent, all three
  fields are required. Errors name the field, e.g. `attendee.phone`.

`201`: `{ "booking": Booking }`. Seats available drop by `tickets`.

Checks, in order: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`,
`404 EVENT_NOT_FOUND`, `409 EVENT_ALREADY_STARTED`, `409 INSUFFICIENT_SEATS`.
On any error, seats available do not change.

Concurrency: the seat decrement is a single conditional `UPDATE` inside a
transaction, so concurrent requests cannot oversell.

#### `GET /api/bookings/me` (logged in)

`200`: `{ "bookings": Booking[] }`. Only the caller's bookings, newest first,
cancelled ones included.

Errors: `401 UNAUTHENTICATED`

#### `POST /api/bookings/:id/cancel` (logged in, owner only)

No body.

`200`: `{ "booking": Booking }` with `status: "cancelled"`. The booking's tickets
are returned to the event's seats available.

Checks, in order: `401 UNAUTHENTICATED`, `404 BOOKING_NOT_FOUND`,
`403 NOT_BOOKING_OWNER`, `409 BOOKING_ALREADY_CANCELLED`,
`409 EVENT_ALREADY_STARTED`
