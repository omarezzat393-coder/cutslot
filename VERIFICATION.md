# Milestone 1 traceability and verification

Source: `Milestone1_CutSlot_revised(3).docx`, pages 1–2. The supplied milestone describes a two-member team on its cover but assigns FR/NFR items to four members and justifies a four-person architecture. That administrative inconsistency belongs in the document, not the software, and should be corrected by the team/TA. This revision does not modify the source document or invent member assignments.

## Requirements checklist

| Requirement | Implementation | Acceptance evidence |
|---|---|---|
| FR1 — future free slots for active service, 404 if inactive | CatalogService, PgSlotRepository, serviceController, CustomerDashboard | Smoke check passed; Jest API cases supplied |
| FR2 — one booking, PENDING or CONFIRMED, duplicate 409 | BookingService, PgBookingRepository, partial unique index, EnvFeatureFlags | Smoke check passed in memory; real DB test supplied but not run |
| FR3 — assigned daily schedule, confirmation/completion, notification event | BookingService.listFor, bookingController range filter, StaffDashboard, transactional outbox and WebSocket worker | In-memory workflow smoke passed; API, PostgreSQL, WebSocket and Cypress tests supplied but not run |
| FR4 — owner cancels before start and releases slot | BookingService.cancel, bookingPolicy, CustomerDashboard | In-memory smoke passed; HTTP 403 and real DB release tests supplied |
| Admin manages services | AdminManagement, AdminService, adminController, PgAdminRepository | UI/API/DB tests supplied |
| Admin manages staff | Create/edit password/activate/deactivate, bcrypt hashing, active-account guard | UI/API/DB tests supplied |
| Admin manages slots | Create/edit/delete unused future slots, active flag, protected history | UI/API/DB tests supplied |
| NFR1 — bcrypt, JWT, 401/403 | AuthService, JwtTokenService, auth middleware, bookingPolicy, admin role guard, active-account verification | Jest security/admin tests supplied, not executed here |
| NFR2 — p95 below 500 ms, 50 concurrent users | Indexed PostgreSQL free-slot search; `tests/performance/slots.js` | k6 threshold configured; **actual timing not measured** |
| NFR3 — concurrent requests cannot double-book | Partial unique index, row lock, transaction | Integration test against 10 concurrent real PostgreSQL attempts supplied; **not executed here** |
| NFR4 — no SQL in controllers, 80% service-layer unit coverage, test-first history | Layered code; coverage collection and 80% threshold in Jest; additional unit tests | Source structure inspected; **actual coverage not measured; original Git/TDD history unavailable** |
| BR1 — one active booking per slot | Partial unique index; transaction and slot lock | In-memory smoke passed; DB concurrency test supplied |
| BR2 — active services only | Catalog and booking service, locked revalidation in repository | API/unit tests supplied |
| BR3 — valid state transitions | State-style policy and compare-and-update transaction | In-memory smoke passed; Jest/DB tests supplied |
| BR4 — customer ownership | bookingPolicy and service authorization | In-memory smoke passed; 403 API tests supplied |
| BR5 — assigned staff or admin only | bookingPolicy and role middleware | Unit/API tests supplied |
| BR6 — future-only booking and copied base price | BookingService and transaction recheck, independent booking price | In-memory smoke passed; real DB price test supplied |
| Layered single backend, React SPA, Repository/State/Observer | Controllers, services, repositories, PostgreSQL, TransitionState, InProcessEventBus | Source structure inspected |
| Five original REST endpoints | Existing routes preserved, consistent errors | Jest API tests supplied |
| Unique WebSocket event, duplicate receiver protection, logged retry | Persistent notification_deliveries, stable event IDs, per-user ACK, retry backoff, client reconnection and deduplication | Jest WebSocket + DB + Cypress retry cases supplied; **not executed here** |
| Jest, Cypress, k6 | Test commands, browser spec, performance script, CI workflow | Included; full execution requires local dependencies and services |

## What was actually verified while editing

- Global TypeScript compiler parsed/transpiled all 61 `.ts`/`.tsx` source/test/config files with zero syntax diagnostics. This is **syntax validation, not full type checking**.
- Node syntax checks passed for Cypress configuration, browser test, and k6 script.
- Frontend and backend dependency declarations match the existing `package-lock.json` dependencies and devDependencies.
- The dependency-free `backend/tests/smoke.ts` was executed using the available global TypeScript runtime. Output:

```text
PASS: booking workflow, slot release, duplicate rejection, ownership, price snapshot, daily filter, early completion rejection, status events and feature flag fallback (in-memory smoke check).
```

## What could not be verified and why

- The environment could not resolve `registry.npmjs.org`; the offline npm install also failed because required packages (e.g. zod) were not cached. Therefore a full TypeScript typecheck, Jest execution, React build and Cypress run were not possible.
- PostgreSQL/Docker and k6 were not available, so database integration tests and 50-user performance results could not be produced.
- The source ZIP contained no `.git` directory or original commit history. It is not possible to demonstrate genuine past test-first development from these files. Preserve the team's actual original Git history if available; do not create misleading historical commits.
- The app was not visually rendered in a browser here. Existing luxury styling has been retained, with matching new form styles; confirm rendering locally.

## Submission checklist (run, do not assume)

- [ ] `npm ci` in backend and frontend.
- [ ] Backend `npm run typecheck`, `npm run test:smoke`, `npm run test:coverage` (all pass, coverage >=80%).
- [ ] Backend `npm run test:integration` against the dedicated `cutslot_test` PostgreSQL database.
- [ ] Frontend `npm run build`.
- [ ] Start both servers, seed fresh demo data, run `npm run test:e2e` in frontend.
- [ ] Run k6 with 50 VUs and save the actual report showing p95 <500 ms, including test conditions.
- [ ] Demonstrate the three roles, offline notification retry, AUTO_CONFIRM flag, invalid authentication and booking ownership in the demo.
- [ ] Provide genuine original Git history if the TA requires historical TDD evidence.
- [ ] Correct the team-size/member assignment inconsistency in the milestone document with TA guidance.

The implementation is aligned with the stated functional scope. The final acceptance/quality targets remain unverified until the above checks pass. No coverage percentages, latency results, test pass counts or commit history have been fabricated.
