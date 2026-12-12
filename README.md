# CutSlot — Barbershop Booking Platform

Milestone-aligned edition of the existing luxury redesign. Team E7na · Software Construction & Testing · Winter 2026.

The app has three roles (customer, barber and administrator), a React front end, Express/TypeScript REST API, PostgreSQL and WebSocket notifications. The original black-and-gold design is preserved. No payment, reviews, loyalty points or multi-branch features are included (outside Milestone 1 scope).

## 1. Run on Windows or macOS/Linux

Requirements: Node.js 20+ (22 recommended), Docker Desktop running, and internet access on the first dependency installation. PostgreSQL 16 may be used instead of Docker if you create `cutslot` and `cutslot_test` databases and set the connection strings.

Extract the ZIP, open the `cutslot` folder in VS Code, and open a terminal there.

```powershell
docker compose up -d
cd backend
npm ci
Copy-Item .env.example .env
npm run db:seed
npm run dev
```

On macOS/Linux use `cp .env.example .env` instead of `Copy-Item`. In Windows Command Prompt use `copy .env.example .env`. If `.env` already exists, preserve it and check the variables instead of overwriting it. The seed command is **destructive to local demo data**. To keep existing data, use `npm run db:migrate` instead; migration adds the new columns and outbox without wiping the existing bookings. Make a database backup first.

In a second terminal, from the `cutslot` folder:

```sh
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. Backend runs on http://localhost:3000. The Vite proxy handles REST `/api` and WebSocket `/ws`. This is a local development/demo configuration, not a production deployment. Change the sample JWT secret and database password for real deployments; use HTTPS/WSS and protected database access.

### Demo accounts

All demo accounts have password `Password123!` (not for production).

| Role | Email |
|---|---|
| Customer | omar@cutslot.test |
| Customer | sara@cutslot.test |
| Barber | karim@cutslot.test |
| Barber | youssef@cutslot.test |
| Admin | admin@cutslot.test |

## 2. Demo walkthrough

1. Sign in as Omar, choose Haircut and a future slot. It becomes PENDING and is no longer available to other customers. If `FEATURE_AUTO_CONFIRM=true`, it starts as CONFIRMED instead. Missing, invalid or unreadable flag defaults to OFF.
2. In a separate incognito window, sign in as the assigned barber, choose the appointment date or **Show all dates**, and confirm. Omar receives a live notification and the booking table updates. Sign Omar out before confirmation to demonstrate queued delivery upon his next login.
3. For completion, Karim has one historical CONFIRMED booking for Sara in the seed. Select **Show all dates** and complete it. A future appointment cannot be completed before it starts; the barber marks completion after the visit. The seed fixture is not a public API bypass.
4. Omar may cancel his own future PENDING or CONFIRMED appointment; the slot is released. Completed/cancelled or already-started bookings cannot be cancelled. Another customer's booking returns 403.
5. Sign in as admin: create/edit a service, create/edit a barber and password, add an availability slot assigned to that barber. Sign in as the new barber using the credentials you created. Deactivate services or staff and observe that their slots are no longer bookable. Do not deactivate a barber with unresolved active bookings.
6. Admins may edit or delete unused slots. A slot with booking history cannot be rescheduled or deleted (preserves history). Services and staff are deactivated instead of physically deleted.

All protected operations require a valid Bearer JWT. Missing/invalid token returns 401, a forbidden role/ownership returns 403. All application errors use `{ "status":"error", "error":"CONFLICT", "message":"..." }` with the appropriate code.

## 3. Testing and acceptance evidence

**The code, test suites and acceptance gates are included. Actual runtime acceptance is not claimed until the following commands pass on your machine or in CI.** The editing environment had no npm registry access and no running PostgreSQL/Docker/k6/Cypress installation. See `VERIFICATION.md` for the precise evidence status.

### Jest (backend)

```sh
cd backend
npm run typecheck
npm run test:smoke
npm test -- --runInBand
npm run test:coverage
npm run test:integration
```

The coverage command measures all source files under `src/services/`, including untested files, and fails if statements, branches, functions or lines fall below 80%. Open `backend/coverage/lcov-report/index.html`. The integration tests use `TEST_DATABASE_URL` and **wipe the test database**; do not point it at your real/demo database. Use the separate `cutslot_test` database. `docker compose` creates it on first startup; if an older database volume does not have it, run `docker compose exec db psql -U cutslot -d cutslot -c "CREATE DATABASE cutslot_test;"` from the project root.

| Test | Coverage |
|---|---|
| `bookingService.test.ts` | Booking workflow, roles, statuses, price and ownership |
| `bookingStatus.test.ts` | State transition policy |
| `featureFlags.test.ts` | AUTO_CONFIRM and safe fallback |
| `adminService.test.ts` | Service/staff/slot administration and password hashing |
| `serviceCoverage.test.ts` | Edge cases, daily schedule, token errors, racing status changes |
| `security.test.ts`, `bookingFlow.test.ts`, `admin.test.ts` | HTTP endpoints, errors, permissions and core flow |
| `doubleBooking.test.ts` | Real PostgreSQL concurrency, slot release, durable outbox and admin operations |
| `notificationDelivery.test.ts` | WebSocket retry and acknowledgement behavior |

### Cypress browser tests

Start the backend and front end as described above, with `FEATURE_AUTO_CONFIRM=false` and fresh demo data. The browser test creates records and completes the historical fixture; reseed the **demo** database before each full run. Then in a third terminal:

```sh
cd frontend
npm run test:e2e
```

`npm run test:e2e:open` opens the interactive Cypress runner. The scripts fetch pinned Cypress 14.5.0 through npx on first use; the frontend dependency lockfile remains unchanged. On Linux, install Cypress's required OS libraries if prompted. Tests use actual UI and API interactions, including admin creation, customer booking/cancellation, barber confirmation/completion, and offline notification delivery.

### k6 performance (NFR2)

Install Grafana k6 separately (Windows: `winget install k6 --source winget`; or use its official installation instructions). Keep PostgreSQL and the backend running with fresh demo data; run from the project root:

```sh
k6 run --summary-export=k6-summary.json tests/performance/slots.js
```

The default workload is 50 constant virtual users for 60 seconds, each searching free future slots with a 200 ms pause between iterations. It uses an authenticated demo customer and an active service. The slot-search-specific threshold is `p(95)<500` milliseconds; it also checks HTTP failures and response shape. It returns non-zero on threshold failure. Configure `BASE_URL`, `TEST_EMAIL`, `TEST_PASSWORD`, or `SERVICE_ID` via environment variables if needed. Save the actual summary, hardware/OS, database size and test conditions for submission. Do not claim a passing result before running it.

### CI and TDD

`.github/workflows/verify.yml` runs type checking, coverage, real PostgreSQL integration tests, the frontend build, Cypress and k6 on pushes/PRs. The workflow uploads verification evidence. This ZIP was provided without a `.git` directory or commit history; no genuine historical TDD sequence can be reconstructed from it. Keep the team's original repository and its historical test-first commits if available. For subsequent work, commit a failing test, then commit the implementation, then refactor with the test passing. See `VERIFICATION.md` for the exact remaining evidence obligations. Do not fabricate old commits or reports.

## 4. Architecture

```text
React SPA (customer / staff / admin)
        | REST/JSON + Bearer JWT
Express controllers + authentication + validation
        | service calls
BookingService / CatalogService / AuthService / AdminService
        | repository interfaces (dependency inversion)
PostgreSQL repositories -> PostgreSQL
        | booking transaction + notification outbox
Observer event bus -> WebSocket retry worker -> React notification hook
```

A single backend deployable; the SPA is separate development tooling, not a microservice. Controllers have no SQL, services hold business policy, repositories handle persistence/transactions. `src/domain/bookingStatus.ts` supplies a State-style transition policy (`TransitionState`), selected by current booking status. `InProcessEventBus` is Observer; repositories implement Repository and constructor injection supports dependency inversion. Imperative code sequences the transaction and workflow; SQL, validation schemas and React UI use declarative style.

### API routes

The five originally specified routes are retained with their request/response semantics. Admin management and schedule filtering are additive.

| Method and path | Role | Purpose |
|---|---|---|
| POST `/auth/login` | Public | Authenticate |
| GET `/services` | Authenticated | Active menu (admin sees all) |
| GET `/services/:id/slots` | Authenticated | Free future slots; inactive/missing service returns 404 |
| POST `/bookings` | Customer | Reserve slot, PENDING or CONFIRMED |
| GET `/bookings` | Authenticated | Role-scoped bookings; optional `from`/`to` ISO date-time range for one local day |
| GET `/bookings/:id` | Owner, assigned barber, admin | Booking details |
| PATCH `/bookings/:id/cancel` | Owner | Cancel and return `slotReleased:true` |
| PATCH `/bookings/:id/confirm` | Assigned barber, admin | Confirm |
| PATCH `/bookings/:id/complete` | Assigned barber, admin | Complete after appointment starts |
| PATCH `/services/:id` | Admin | Toggle `active` |
| POST `/admin/services` | Admin | Create service |
| PUT `/admin/services/:id` | Admin | Edit service name/duration/price/active |
| GET `/admin/staff` | Admin | List staff (no hashes) |
| POST `/admin/staff` | Admin | Create bcrypt-hashed barber login |
| PUT `/admin/staff/:id` | Admin | Edit staff, optional new password, activation |
| GET `/admin/slots` | Admin | List availability, including history flag |
| POST `/admin/slots` | Admin | Create future slot |
| PUT `/admin/slots/:id` | Admin | Edit unused future slot |
| DELETE `/admin/slots/:id` | Admin | Delete unused slot |

Service input: `{name,durationMinutes,basePrice,active}`. Staff input: `{name,email,password,active}` (password required only for creation). Slot input: `{serviceId,assignedStaffId,startsAt,active}` with ISO timestamp. Passwords are never returned by API routes.

## 5. Business rules and notifications

- BR1: Partial unique index + slot row lock + transaction prevent simultaneous active bookings. Cancellation releases the slot. Staff/slot availability and current service price are checked again inside the transaction, protecting against concurrent administrative changes.
- BR2: Only active services with active slots and active barbers are offered/bookable.
- BR3: `PENDING -> CONFIRMED -> COMPLETED`, or PENDING/CONFIRMED -> CANCELLED. Final statuses cannot transition. Atomic compare-and-update protects concurrent state changes.
- BR4: Customer owns and may cancel only their own future booking.
- BR5: Assigned staff or admin confirms/completes. Staff schedule has a daily filter.
- BR6: Past slots cannot be booked. Original booking price is stored independently of subsequent service edits.

Every status change inserts one unique `booking.status_changed` event into a transactional PostgreSQL outbox with separate customer and barber deliveries. After commit, Observer wakes the WebSocket worker. The worker polls every second, retries unacknowledged deliveries with exponential backoff capped at 60 seconds, logs offline and failed deliveries, and persists the queue across backend restarts. On reconnection it makes queued events due immediately. The client deduplicates unique IDs during the session (including tab refreshes when sessionStorage is available), acknowledges all valid events (including repeated IDs), and refreshes the database-derived view. The server verifies JWT and active account before delivering or acknowledging; another user cannot acknowledge a recipient's event. Delivery failure never rolls back a committed booking. This is at-least-once delivery with per-user acknowledgement, not a guarantee of exactly-once network delivery or a permanent notification inbox.

## 6. Attribution

Original project generated with assistance from Claude (Anthropic), as recorded in the supplied project README. This revision was produced with assistance from ChatGPT (OpenAI), using the supplied Milestone 1 requirements and original source. Review, run and understand the code before submission. Follow your course's AI attribution policy.
