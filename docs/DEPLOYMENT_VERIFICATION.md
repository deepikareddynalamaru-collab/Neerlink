# Deployment verification

**Status** Pending. No live deployment was performed. Record the actual Vercel and Render links after confirming them in project settings.

Run from the root with Node 22. Replace both example hosts with canonical deployed addresses. The script expects at least one active zone.

```sh
npm run smoke -- https://frontend.example https://api.example/api/v1
```

| Check | Acceptance criterion | Result |
|---|---|---|
| Vercel /search | NeerLink title and application root on direct navigation | Pending |
| Render /health | 200 and ok | Pending |
| Render /ready | 200 and ready after MongoDB ping | Pending |
| Registration preflight | Correct origin, credentials, POST and Content-Type | Pending |
| Zone query | One named active zone and correct CORS headers | Pending |
| Browser integration | Open /search and confirm the browser calls the expected Render URL and displays returned data | Pending |
| Atlas | Confirm external Atlas configuration in Render and a successful database read | Pending |

Capture the release SHA, timestamp, two service URLs, HTTP timings, redacted evidence and reviewer. A successful ping alone cannot identify the database provider. The smoke script checks the supplied API independently of the frontend bundle. Confirm the browser request destination before signing off.
