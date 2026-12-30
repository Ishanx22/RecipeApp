# Recipe Genie deployment

Use a single HTTPS origin for the React build and Express API. The [Dockerfile](../Dockerfile.backend) compiles Vite, installs production dependencies and runs Node as a non-root user. The [Render blueprint](../render.yaml) selects the free instance, main branch, manual deploys and readiness endpoint.

## Hosting decision

Use an **isolated, card-free Render Hobby workspace** only when one is available. The [free tier](https://render.com/docs/free) pools 750 compute hours per workspace per calendar month. Two always-awake services would use 1,488 hours in a 31-day month. Exhausting the pool suspends all free web services there. Build minutes and outbound traffic are also shared. A free service can sleep after 15 idle minutes. Expect cold starts and avoid artificial keep-alives.

Do not attach the service to a workspace supporting another application. [Workspace creation](https://render.com/docs/team-members) can involve payment details. Stop if the flow requires a payment method, paid subscription, paid add-on or trial.

| Option | Assessment |
| --- | --- |
| [Vercel Hobby](https://vercel.com/docs/plans/hobby) | Potential personal demo fallback if account signup is card-free. [Express hosting](https://vercel.com/docs/frameworks/backend/express) needs a different static build and function deployment. Review database egress, connection reuse and process-local limits before switching. This repository targets Docker. |
| [Koyeb](https://www.koyeb.com/docs/faqs/pricing) | Card verification conflicts with a card-free launch. |
| [Atlas Free](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) | Create a dedicated project, M0 cluster, database and restricted user. Storage is limited to 0.5 GB. |
| [Upstash Redis Free](https://upstash.com/docs/redis/overall/billing) | Optional. Use only a dedicated account without payment details. Adding a payment method can move free resources to paid plans. Monitor the 500,000 monthly command allowance. |
| [OpenRouter](https://openrouter.ai/collections/free-models/) | Dedicated free-only key. Free models can have a 20 requests/minute and 50 requests/day allowance shared across users. Retries count. Never enable paid fallback or auto top-ups. |

## Configuration

| Variable | Production setting |
| --- | --- |
| NODE_ENV | production, set by blueprint |
| PORT | Supplied by host. Use 5001 locally |
| APP_ORIGIN | Exact HTTPS origin without a path or trailing slash |
| JWT_SECRET | Fresh 32 random bytes encoded as 64 hex characters. Generate in a password manager |
| MONGO_URI | Dedicated Atlas SRV URI including the recipegenie database and encoded credentials |
| OPENROUTER_API_KEY | Dedicated key supplied privately to the host. Required for uncached inference |
| AI_MODEL | openrouter/free, set by blueprint |
| REDIS_URL | Optional dedicated rediss URL. Omit the variable entirely to run without Redis |
| CACHE_TTL | Optional, defaults to 300 seconds |
| TRUST_PROXY_HOPS | Blueprint assumes one trusted hop. Confirm the actual proxy chain before opening access |

## Launch from main

1. Verify main CI and the approved GitHub repository. Confirm that the isolated workspace has no billing method, paid services or automatic upgrades. Connect only [Ishanx22/RecipeGenie](https://github.com/Ishanx22/RecipeGenie).
2. Create the Atlas Free database and a user with readWrite on recipegenie only. Allowlist only [the selected service's outbound addresses](https://render.com/docs/outbound-ip-addresses). If these are available only after service creation, keep the database closed and retry the initial deployment after configuring the allowlist.
3. Review the [blueprint](https://render.com/docs/blueprint-spec). Confirm Free compute, no disk, no paid datastores and no automatic deployment. Set the actual assigned HTTPS origin and the private values through the hosting dashboard. Keep secrets out of logs, Git, screenshots and browser bundles.
4. Add optional Redis via the service environment. Verify network access and TLS. Deploy the reviewed main commit manually. A changed hostname requires updating APP_ORIGIN before signing in.
5. Check /health and /health/ready over HTTPS. Readiness reports 503 for missing MongoDB and 200 degraded for unavailable Redis. Verify non-sensitive request logs. Keep one replica because coordination and rate limits are process-local.

## Public acceptance checks

Use two disposable accounts and avoid personal data. Verify registration, login, refresh, logout, cookie flags and private access boundaries. Save preferences and generate vegetarian and omnivore recipes within the free quota. Reopen a save, search, filter and favourite it. Check that an unrelated account cannot read or modify it. Ask Genie a follow-up, confirm a variation, use cooking mode and inspect mobile and desktop layouts and console errors.

Repeat an identical request within the TTL and inspect the cached response flag. Exercise Redis failure on an isolated test instance. Avoid disrupting a running public database. Revoke test shares, delete synthetic saves and remove only the recorded test accounts using authorized database access. Publish the verified URL in GitHub and README only after these checks pass.
