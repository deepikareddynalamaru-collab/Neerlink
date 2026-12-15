# Deploying NeerLink

1. Review the PR and green CI results. Record the previous working frontend and API deployment IDs for rollback.
2. On Render use the server directory, Node, npm install and npm start as specified in render.yaml. Set NODE_ENV to production and USE_IN_MEMORY_DB to false. Store MONGO_URI and the two distinct JWT secrets in the service settings. Keep existing secrets during normal releases.
3. Set CLIENT_URL to the exact Vercel origin including HTTPS. Confirm Atlas permits the service connection. Verify database mode in the service logs without copying credentials. Never seed the production database.
4. Deploy the API first. Check /api/v1/health for process liveness and /api/v1/ready for database readiness. For a manually managed service set the health path to /api/v1/ready after that endpoint is available. Verify that a blueprint-managed service picked up the change.
5. In Vercel use client as the root, Vite as the framework and dist as the output. Set VITE_API_URL to the canonical Render origin followed by /api/v1. Rebuild after changing the URL.
6. Follow [deployment verification](DEPLOYMENT_VERIFICATION.md). For a failed rollout preserve the logs, restore the previous compatible pair of deployments and their health paths, and repeat verification. Avoid rolling back database contents.

Keep environment files, cookies, tokens and database URLs out of commits and screenshots.
