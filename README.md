# CutSlot - Barbershop Booking Platform

Milestone 2 (working beta) for Software Construction & Testing, Winter 2026. Team E7na.

Customers book barbershop slots, barbers confirm and complete them, an admin manages services.
Layered architecture as chosen in Milestone 1: Node.js + Express + TypeScript, PostgreSQL, React.

## 1. Run it

You need **Node.js 20 or newer** and **Docker Desktop** (for the database).
If you already have PostgreSQL 16 installed, skip step 1 and create a user `cutslot`
(password `cutslot`) with two databases, `cutslot` and `cutslot_test`.

Open a terminal in the project folder and run these one by one:

```bash
# 1. Start the database
docker compose up -d

# 2. Backend
cd backend
npm install
cp .env.example .env        # Windows cmd: copy .env.example .env
npm run db:seed             # creates the tables and the demo data
npm run dev                 # API on http://localhost:3000
```

Open a **second** terminal:

```bash
# 3. Front end
cd frontend
npm install
npm run dev                 # opens on http://localhost:5173
```

Go to http://localhost:5173.

### Demo accounts

All use the password `Password123!` (local demo data only).

| Role     | Email                 |
|----------|-----------------------|
| Customer | omar@cutslot.test     |
| Customer | sara@cutslot.test     |
| Barber   | karim@cutslot.test    |
| Barber   | youssef@cutslot.test  |
| Admin    | admin@cutslot.test    |

`npm run db:seed` wipes and recreates the demo data, so run it again before a demo to start clean.

## 2. Demo script for the evaluation

Use two browser windows side by side (one normal, one private/incognito).

1. **Happy path.** Window A: sign in as `omar@cutslot.test`. Choose *Haircut*, click a slot. The booking appears under *My bookings* as PENDING and the slot disappears from the list.
2. **Notification.** Note which barber the slot was with. Window B: sign in as that barber. The booking is on their schedule. Click **Confirm**. Window A shows a *Live updates* entry and the status changes to CONFIRMED without a refresh.
3. **Second role.** In window B click **Complete**. Window A updates again.
4. **403, ownership rule.** In window A, cancel is offered only for your own bookings. To show the API itself refuses, run the security tests (section 3) or call `GET /bookings/<id>` with Sara's token: 403.
5. **401.** `curl http://localhost:3000/bookings` returns 401 with the standard error body.
6. **Feature flag.** Stop the backend, set `FEATURE_AUTO_CONFIRM=true` in `backend/.env`, start it again. A new booking is now CONFIRMED immediately. Remove the line entirely and it falls back to PENDING (safe default).
7. **Admin.** Sign in as `admin@cutslot.test`, deactivate a service. Customers no longer see it and cannot book it.

## 3. Tests

```bash
cd backend
npm test                    # 51 unit + API tests, no database needed
npm run test:integration    # 3 tests against real PostgreSQL (uses cutslot_test)
npm run typecheck
```

| Test file | What it proves | Traces to |
|---|---|---|
| `tests/unit/bookingStatus.test.ts` | Allowed and forbidden status changes | BR3 |
| `tests/unit/bookingService.test.ts` | Booking, cancelling, confirming, completing and their rules | FR2, FR3, FR4, BR1-BR6 |
| `tests/unit/featureFlags.test.ts` | ON, OFF, and safe default when missing or unreadable | Feature flag |
| `tests/api/security.test.ts` | Login, 401 without/with forged token, 403 for role and ownership | NFR1, BR4 |
| `tests/api/bookingFlow.test.ts` | Whole happy path over HTTP, 400/404/409 cases | FR1, FR2, FR3 |
| `tests/integration/doubleBooking.test.ts` | 10 simultaneous requests, exactly 1 booking; cancel releases the slot | NFR3, BR1 |

## 4. Architecture: where each layer lives

```
backend/src
├── controllers/     Presentation layer. HTTP in, HTTP out. No rules, no SQL.
├── middleware/      Authentication (401), roles (403), validation (400), error format.
├── services/        Business layer. Booking workflow and all business rules.
├── domain/          Types, status transition table, error classes.
├── repositories/    Data access layer. interfaces.ts + PostgreSQL implementations in pg/.
├── notifications/   Event bus and WebSocket notifier.
├── config/          Environment settings and the feature flag.
├── db/              Schema, migration and seed scripts.
├── app.ts           Builds the Express app from services.
└── server.ts        Composition root: wires the layers together and starts the server.
frontend/src         React single-page app (login, customer, barber and admin screens).
```

A request flows one way: **controller -> service -> repository -> PostgreSQL**. Controllers never
import a repository and never contain SQL (NFR4).

### API

| Method and path | Who | Purpose |
|---|---|---|
| `POST /auth/login` | anyone | Returns a JWT |
| `GET /services` | logged in | Active services (admin sees all) |
| `GET /services/:id/slots` | logged in | Free future slots of an active service |
| `PATCH /services/:id` | admin | `{ "active": false }` deactivates a service |
| `POST /bookings` | customer | Book a slot |
| `GET /bookings` | logged in | Customer: own. Barber: assigned. Admin: all |
| `GET /bookings/:id` | owner, assigned barber, admin | One booking |
| `PATCH /bookings/:id/cancel` | owning customer | Cancel and release the slot |
| `PATCH /bookings/:id/confirm` | assigned barber, admin | PENDING -> CONFIRMED |
| `PATCH /bookings/:id/complete` | assigned barber, admin | CONFIRMED -> COMPLETED |

Every error has the shape `{"status":"error","error":"CONFLICT","message":"..."}`.
The first five Milestone 1 endpoints are unchanged; the others were added to cover FR3 and FR4.

## 5. Milestone 2 checklist: where to point the evaluator

| Requirement | Where |
|---|---|
| Happy path end to end | Demo steps 1-3; `tests/api/bookingFlow.test.ts` |
| Login with two roles | Three roles. `services/authService.ts`, `services/tokenService.ts` |
| Secure password storage | bcrypt hashes only (`db/seed.ts`, `authService.ts`) |
| Protected endpoint, 401 and 403 | `middleware/auth.ts`, `services/bookingPolicy.ts`, `tests/api/security.test.ts` |
| Notification / async mechanism | `notifications/eventBus.ts`, `notifications/webSocketNotifier.ts`, front end `hooks/useNotifications.ts` |
| SOLID and separation of concerns | Section 6 |
| Imperative and declarative styles | Section 7 |
| Follows the Milestone 1 architecture | Section 4 |

## 6. SOLID, with one concrete example each

- **Single responsibility.** `bookingPolicy.ts` only answers "who may do this?"; `bookingStatus.ts` only answers "is this status change allowed?"; `BookingService` runs the workflow.
- **Open/closed.** A new notification channel (for example email) subscribes to the event bus; `BookingService` is not edited.
- **Liskov substitution.** The tests run the real services against `InMemoryBookingRepository` instead of `PgBookingRepository` and nothing else changes.
- **Interface segregation.** Four small repository interfaces in `repositories/interfaces.ts`; `AuthService` depends only on `UserRepository`.
- **Dependency inversion.** Services receive interfaces through their constructors. Only `server.ts` names the PostgreSQL classes.

Design patterns already present (to be justified fully in Milestone 3): **Repository**, **Observer** (event bus), dependency injection.

## 7. Programming paradigms

| Style | Example | File |
|---|---|---|
| Declarative | Status rules as a lookup table instead of if/else | `domain/bookingStatus.ts` |
| Declarative | Request shapes as zod schemas | `middleware/validation.ts` |
| Declarative | "Free slots" as one SQL query with `NOT EXISTS` | `repositories/pg/pgSlotRepository.ts` |
| Declarative | `filter` / `map` / `flatMap` pipelines; React components | `db/seed.ts`, `frontend/src/components` |
| Imperative | Transaction steps in order: BEGIN, lock, INSERT, COMMIT or ROLLBACK | `repositories/pg/pgBookingRepository.ts` |
| Imperative | Step-by-step checks before a booking is created | `services/bookingService.ts` (`create`) |

## 8. Notifications: duplicates and failures

Every status change publishes a `booking.status_changed` event with a unique `eventId`.

- **Delivered twice:** the browser remembers the `eventId`s it has seen and ignores a repeat (`useNotifications.ts`).
- **Delivery fails or the user is offline:** the failure is logged and the booking stays saved. Notifications run after the database commit, so they can never undo a booking. The user sees the correct status the next time the page loads, because the database is the source of truth.

## 9. Known gaps (planned for Milestone 3)

- Failed notifications are logged but not retried yet. Milestone 1 promised retry.
- Admin can activate/deactivate services. Creating staff accounts and slots is done by the seed script, not in the UI.
- No sign-up screen; accounts come from the seed.
- Performance target (NFR2, k6), Cypress end-to-end tests and the coverage report are not included yet.
- The front end does not reconnect the WebSocket if the backend restarts; refresh the page.

One clarification to Milestone 1: the data model said `slotId` is unique on bookings. It is unique
**among active bookings only** (a partial unique index), otherwise a cancelled booking could never
release its slot as FR4 requires.

## 10. Attribution

The course policy requires generated code to be cited. The initial version of this codebase was
generated with an AI assistant (Claude, Anthropic) from the team's Milestone 1 design, then reviewed,
run and tested by the team. Libraries used: Express, pg, bcryptjs, jsonwebtoken, zod, ws, React, Vite, Jest, supertest.

