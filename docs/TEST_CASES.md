# Regression cases

| ID | Action and fixture | Expected result | Evidence |
|---|---|---|---|
| P1–P5 | Compare 999, 1000, 1001, 1100 and 1101 against a 1000 cap | Green, green, amber, amber, red | checks/pricing.test.js |
| P6–P7 | Compare three zones and a different capacity | Preserve individual badges, choose worst, ignore unrelated cap | checks/pricing.test.js |
| R1–R4 | Simulate ping success, disconnect, exception and negative reply | 200 only on success, otherwise 503 without driver details | checks/readiness.test.js |
| S1 | Run the smoke script against a fixture, then simulate 503 and a mismatched origin | Five checks pass initially and both faults fail the run | checks/smoke.test.js |
| A1 | Read one notice twice, then mark all read | Unread count decreases once, then reaches zero. Supplier inbox stays unchanged | server/tests/api.test.js |
| A2 | Try delivery before accepting a request | 400 and order stays REQUESTED | Booking flow in api.test.js |
| A3 | Resubmit a complaint for the same completed order | 409 and one document | Booking flow in api.test.js |
| A4 | Request readiness after database setup | 200 and ready | server/tests/api.test.js |
| B1–B4 | Sign in as each seeded role | Correct URL and dashboard heading for each role | e2e/neerlink.spec.js |
| B5 | Register at 375 by 812 pixels | No horizontal overflow, reachable submit button, citizen greeting | e2e/neerlink.spec.js |
| B6 | Find Cauvery, book, advance supplier status via API, reload and report issue | Same order code, requested then completed, open complaint | e2e/neerlink.spec.js |
| D1 | Run the release smoke script with actual origins | Page, process, database, preflight and zone query succeed | DEPLOYMENT_VERIFICATION.md |

The existing API suite also covers authentication, supplier verification, price locking, expiry, reviews and complaint resolution. A2 and A3 extend the existing booking test.
