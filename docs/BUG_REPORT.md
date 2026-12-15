# Defect log

## QA-01 · Render can report healthy while database access is unavailable

**Impact** A running Express process can receive traffic while database-backed operations fail.

**Evidence** At baseline ced2baf, render.yaml selects /api/v1/health. The handler in server/src/app.js returns success without querying MongoDB. This finding comes from code review. No production incident was observed.

**Reproduction** In a disposable environment, start the application with a working local database, then stop that database. Compare GET /api/v1/health with a zone lookup. The original health handler continues to return 200 regardless of connection state.

**Expected** Deployment routing uses a database-aware check. Process liveness remains independently observable.

**Fix** Commit cef795e adds GET /api/v1/ready and changes the Render blueprint. The command has a two-second timeout. Failure returns a generic 503.

**Status** Four simulated cases and the connected in-memory MongoDB integration test passed on e8f31d2. Deployed verification remains pending. Verify recovery after restoring the isolated database. Do not interrupt Atlas for this test.

For new findings record the build, environment, reproduction steps, expected and observed results, impact, owner, fix SHA and retest evidence.
