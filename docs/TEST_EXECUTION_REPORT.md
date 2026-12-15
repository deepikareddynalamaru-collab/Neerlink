# Test execution report

**34 tests passed, 0 failed** on Windows at commit `e8f31d2`. The run started on 15 December 2026 at 11:31 IST. The tested branch was `darshit/testing-and-deployment`, based on `ced2baf`.

| Check | Result | Coverage |
|---|---|---|
| Node standalone tests | 12/12 passed | Seven pricing cases, four database readiness cases and one smoke runner test against a local HTTP fixture |
| Jest and Supertest | 16/16 passed | Seeded in-memory MongoDB, API workflows, role permissions, notification isolation, order transitions, duplicate complaints and connected readiness |
| Chromium via Playwright | 6/6 passed in 37.4 seconds | Four role dashboards, mobile registration and search through booking, tracking and complaint submission |
| Server and client lint | Passed | No errors. Two client Fast Refresh warnings |
| Vite production build | Passed in 7.55 seconds | 2,536 modules transformed. Some minified chunks exceeded 500 kB |

The 34 cases include the team's existing tests. The invalid transition and duplicate complaint assertions extend an existing workflow. They are not counted as separate tests.

## Evidence and remaining work

A clean npm install succeeded in the root, server and client. The completed run supersedes the earlier offline attempt. Follow [the test plan](TEST_PLAN.md) to reproduce it. The local browser report is available at `playwright-report/index.html` after execution.

The run log `NeerLink-Results.txt` has SHA-256 `f0a8a0e93db66e7f116cdc9b97b104c0991bda240631c5c4d255b1c1a57cde70`.

The install reported deprecated dependencies, including Multer 1.x. Schedule a dependency review. Jest used the existing force-exit setting, so this run does not establish clean shutdown.

**Decision** Local regression checks passed. GitHub Actions and [hosted verification](DEPLOYMENT_VERIFICATION.md) remain pending. The local database and HTTP fixtures did not exercise the deployed Vercel, Render or Atlas services.
