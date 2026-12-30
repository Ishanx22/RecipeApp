# Production deployment

[Recipe Genie](https://recipegenie-uet4.onrender.com/) · [Liveness](https://recipegenie-uet4.onrender.com/health) · [Readiness](https://recipegenie-uet4.onrender.com/health/ready)

## Running infrastructure

| Component | Responsibility |
| --- | --- |
| Render web service | HTTPS entry point for the Docker image. Express serves the compiled React application and the API from one origin. |
| MongoDB Atlas | Durable accounts, preferences, conversation history and saved recipes. The deployment uses restricted Render egress ranges and previously authorized addresses. |
| Render Key Value in Singapore | Dedicated Valkey cache. The API uses the Redis protocol through ioredis, so configuration and health reporting use the name `redis`. |
| OpenRouter | Free-model routing for generation and conversational responses. Keys and prompts are handled by the API. |

The [Dockerfile](../Dockerfile.backend) builds the UI in a separate Node stage and installs production server dependencies in the runtime image. The container runs as the non-root Node user. The [Render blueprint](../render.yaml) describes the web service. Atlas and the dedicated cache are managed separately. Supply the cache URL in the service environment. Applying a new blueprint is unnecessary for an existing service.

## Configuration

Keep credentials in Render's environment settings. Never place them in the React bundle, repository, screenshots or logs.

| Variable | Purpose |
| --- | --- |
| NODE_ENV | Set to `production` to require HTTPS and Secure session cookies. |
| PORT | Supplied by Render. Local development uses 5001. |
| APP_ORIGIN | `https://recipegenie-uet4.onrender.com` for the public service. Must match the browser origin. |
| JWT_SECRET | Independent, randomly generated 32-byte value encoded as 64 hex characters. Rotation invalidates existing sessions. |
| MONGO_URI | Atlas connection string for the application database. Scope the database user to that database. |
| REDIS_URL | Connection URL for the dedicated Render Key Value instance. Prefer the internal endpoint when both services are in the same region and workspace. |
| OPENROUTER_API_KEY | Dedicated server-side key for model requests. |
| AI_MODEL | Use `openrouter/free`. Configuration also accepts explicit model IDs ending in `:free`. |
| CACHE_TTL | Generation cache lifetime in seconds. Default 300. |
| TRUST_PROXY_HOPS | The blueprint sets one hop. Confirm the actual proxy chain before changing this value because it affects IP limits. |

## Release checks

1. Verify the [main branch workflow](https://github.com/Ishanx22/RecipeGenie/actions/workflows/ci.yml). Confirm the intended revision and Dockerfile in Render before a code deployment. Documentation-only changes do not require a runtime rollout.
2. Keep Atlas network access limited to the service's [outbound ranges](https://render.com/docs/outbound-ip-addresses) and reviewed administrative addresses. Avoid global network access. Recheck after any region change.
3. Verify HTTPS and the health endpoints. Liveness indicates the Node process responds. Readiness returns HTTP 200 with `ready` when both dependencies respond, 200 with `degraded` if only the cache is unavailable, and 503 if MongoDB is unavailable. Neither probe calls OpenRouter.
4. For authenticated smoke tests, use disposable accounts with a cleanup path. Verify login persistence, owner isolation, save and reopen, preferences and a confirmed Genie variation. Remove test data and revoke test links. Simulate dependency failures locally to avoid disrupting the public service.
5. Review status, duration and request IDs in logs. For a regression, restore a known working deployment and repeat the checks. Rollbacks do not reverse database writes.

## Operating limits

- [Render Free](https://render.com/docs/free) can spin down an idle service after 15 minutes. The next visitor can see a cold start. Free compute hours, build minutes and bandwidth are shared within a workspace. Avoid artificial keep-alives.
- [Render Key Value](https://render.com/docs/key-value) has no disk persistence on the free plan. A restart loses cache entries. MongoDB retains saved recipes. Keep external cache access disabled when internal networking suffices.
- Free inference is subject to [provider quotas](https://openrouter.ai/collections/free-models/) and variable availability. Retries count against the quota. A healthy database and cache do not guarantee a model response.
- Rate limits and single-flight coordination are process-local. Adding replicas would require revisiting both. Atlas connection pool size is capped at 20 per process.
