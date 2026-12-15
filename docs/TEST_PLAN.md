# NeerLink release test plan

Darshit N · Tester and Deployer · CIA3

Start from a clean checkout with Node 22 and npm. Run these commands from the repository root. The browser suite starts Vite on port 5179 and Express on 5019. Leave both ports free. MongoDB Memory Server downloads its binary on first use. Use a clean checkout without production environment files.

```sh
npm ci
npm ci --prefix server
npm ci --prefix client
npx playwright install chromium
npm run test:checks
npm run test:server
npm run test:e2e
npm run build:client
```

The API and browser suites use separate disposable databases. Never seed a shared database. The smoke script makes only GET and OPTIONS requests.

## Release decision

1. Match the build SHA to the PR and review [the cases](TEST_CASES.md).
2. Require the backend, client and browser jobs to pass. Investigate failures before rerunning. Keep the initial failure evidence.
3. Record expected and observed behavior in [the bug log](BUG_REPORT.md). Route UI issues to Nanditha and API issues to Shashank. Retest the failed case and its adjacent workflow after each fix.
4. Record the [test run](TEST_EXECUTION_REPORT.md) and [deployed checks](DEPLOYMENT_VERIFICATION.md). Share blocked or failed checks with Deepika before sign-off.

For the demonstration, show a price boundary, a browser booking and the difference between health and readiness. Use local fixtures and redact session data from recordings.
