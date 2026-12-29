# Single-origin deployment

The multi-stage Dockerfile builds the Vite app and serves it through Express. A single HTTPS host keeps cookies first-party. Local Compose runs only MongoDB and Redis. No external account or deployment is created by this repository.

## Free-only boundaries

Use new, project-specific accounts or workspaces with **no payment method**. Stop at any billing, card verification or paid-plan prompt. Service availability and anti-abuse checks vary by account. Recheck the linked pages before provisioning.

| Service | Published free constraints | Decision |
| --- | --- | --- |
| [Render Docker](https://render.com/hosting/docker) and [free usage](https://render.com/docs/free) | No card advertised. 750 instance hours per workspace per month. Idle after 15 minutes. Build and bandwidth limits apply. | One free service. Expect cold starts. Without billing, exceeding quotas can suspend service or builds. |
| [MongoDB Atlas M0](https://www.mongodb.com/pricing) | 512 MB including indexes and up to 100 operations/s | Select Free only. Reject any paid tier or card request. Use a dedicated database and user. |
| [Upstash Redis](https://upstash.com/docs/redis/overall/billing) | 250 MB, 500,000 commands and 10 GB bandwidth per month | Optional. Adding a payment method can convert free resources to paid. Omit REDIS_URL to skip. |
| [OpenRouter free router](https://openrouter.ai/openrouter/free) and [limits](https://openrouter.ai/docs/faq) | Free account allowance of 20 requests/minute and 50/day across free models | No credit purchase. Set no fallback to a paid model. Retries also use quota. |

### Shared capacity

Render allocates free compute hours per workspace. Two continuously awake services in a 31-day month would need 1,488 hours against 750. If SignalOps uses the same free workspace, exhausting the pool could interrupt both applications. Check current usage, build minutes and bandwidth before any launch. Leave SignalOps unchanged. Keep Recipe Genie local if separate eligible capacity is unavailable. No provider guarantees card-free account approval.

Image lookup needs outbound HTTPS to Commons, Wikimedia thumbnails and Openverse. It requires no additional credentials. Allow for Redis transfer and response bandwidth when caching JPEGs. Missing network access leaves local photos available.

## Configuration

| Key | Value |
| --- | --- |
| NODE_ENV | development, test or production |
| PORT | 5001 locally, hosted port supplied by Render |
| MONGO_URI | mongodb://127.0.0.1:27018/recipegenie_v2 locally. Dedicated Atlas SRV connection for hosting |
| REDIS_URL | redis://127.0.0.1:6380 locally. Hosted TLS URL beginning rediss:// or omit entirely |
| APP_ORIGIN | http://localhost:5173 locally. Exact public HTTPS origin in production |
| JWT_SECRET | 64 random hex characters. Keep separate per environment |
| OPENROUTER_API_KEY | Server-only. Omit to disable uncached inference |
| AI_MODEL | openrouter/free by default. Also accepts explicit model names ending in :free |
| CACHE_TTL | Seconds, 1–86400, default 300 |
| TRUST_PROXY_HOPS | Default 0. Blueprint assumes one trusted proxy. Confirm before public access |

## Deployment checklist

1. Publish the reviewed branch to your repository when ready. Connect Render to main once merged. Review [Blueprint configuration](https://render.com/docs/blueprint-spec) in render.yaml. Use the Free plan and keep automatic deploys off.
2. Create a new Atlas M0 cluster, database and dedicated readWrite database user. Restrict network access to the hosting region's outbound addresses. Avoid global allowlists. Store the encoded connection string only in the host secret manager.
3. Supply a new JWT secret and the final HTTPS APP_ORIGIN. If the generated host differs, update it before signing in. Never copy local environment files into the image. Confirm the proxy chain prevents clients spoofing the IP used for rate limits.
4. Add an optional dedicated Upstash TLS connection and an OpenRouter key from a free-only account through the service dashboard. Keep the public demo key disabled until abuse controls and quota monitoring are reviewed. Provider prompts include ingredients, preferences and recipe content for variations.
5. Deploy manually. Check /health and /health/ready. A degraded result is expected without Redis. Test signup, session renewal by login, saving and logout over HTTPS. Review logs for status and request ID only. No secrets belong in screenshots.
6. Keep one replica for in-memory rate limits and single-flight. Shared IPs can hit limits. Public signups can exhaust storage or inference quota. For a widely shared demo add signup gating, shared rate limits and account cleanup. Disable access or suspend the service when the demo ends.

For local verification run the build and smoke commands in the README. The smoke script creates a disposable container with a fresh signing secret on the recipegenie_default network and no provider key. It checks the non-root UID, SPA fallback and both dependencies and removes the container on exit.

## Preflight checklist for this branch

- [ ] Sign in to GitHub with access to Ishanx22/RecipeApp. Connect only this repository to a free Render workspace. No GitHub Actions secrets are required.
- [ ] Create a separate [Atlas Free account or project](https://www.mongodb.com/company/blog/product-release-announcements/free-your-genius-on-mongodb-atlas-free-tier). Select M0. Create a database user restricted to readWrite on recipegenie_v2 and put that database name in MONGO_URI. Allow only the Render service outbound ranges. Never reuse SignalOps resources.
- [ ] Review render.yaml and select main after the reviewed changes are merged in Render. Confirm Dockerfile.backend, free compute, no persistent disk, no paid add-ons and manual deployments. The service name may need to be unique. Supply APP_ORIGIN as the actual HTTPS origin without a path. If the service hostname or egress addresses are assigned after creation, update the origin and allowlist before retrying the first deploy.
- [ ] Generate JWT_SECRET with a password manager as 64 random hexadecimal characters. Store it and MONGO_URI only in Render's environment settings. Render supplies PORT. The blueprint supplies NODE_ENV, AI_MODEL and TRUST_PROXY_HOPS. CACHE_TTL can stay unset.
- [ ] For AI generation create a dedicated free OpenRouter account and key. Set OPENROUTER_API_KEY only after checking [free limits](https://openrouter.ai/docs/api_reference/limits). Keep purchases and automatic top-ups disabled. Leave the key absent for a demo without generation.
- [ ] Optional caching requires a separate card-free Upstash account and free Redis database. Use the rediss connection URL for REDIS_URL. Otherwise omit the variable.
- [ ] Check for any card prompt or billing change at each step and stop if encountered. Verify readiness, HTTPS session cookies, generation and logout. Record a public URL only after successful deployment.
