# Recipe Genie

[![GitHub Actions](https://github.com/Ishanx22/RecipeGenie/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Ishanx22/RecipeGenie/actions/workflows/ci.yml)

An AI-powered cooking platform with personalized recipes, context-aware cooking assistance and explainable recommendations. Recipe Genie turns ingredients into a meal, then keeps the recipe in view while you ask questions and cook.

[Run locally](#run-locally) · [Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Benchmarks](docs/BENCHMARKS.md) · [Deployment](docs/DEPLOYMENT.md)

![Recipe instructions and contextual Genie assistant](docs/screenshots/detail1440.png)

## From ingredients to dinner

- **Create Recipe** combines ingredients with saved dietary preferences, time and serving constraints. Adjust any of them for a single dish.
- **Ask Genie** about a step, a substitution or a variation. Confirm a proposed change to generate a separate draft.
- **Saved Recipes** supports title search, filters, favourites, editing, printing and revocable sharing. Cooking mode tracks steps and a timer on the current device.
- **Profile** remembers cuisine, diet, preferred proteins, allergies, exclusions and nutrition targets.

| Recipe creation | Personal cookbook |
| --- | --- |
| ![Ingredient chips and cooking preferences](docs/screenshots/studio1440.png) | ![Saved recipes and filters](docs/screenshots/library1440.png) |

[Landing](docs/screenshots/landing1440.png) · [Mobile assistant](docs/screenshots/chat375.png) · [Cooking mode](docs/screenshots/cook1440.png) · [Profile](docs/screenshots/profile1440.png) · [Gallery](docs/screenshots)

Screenshots use synthetic accounts and deterministic model responses from the Playwright suite.

## System architecture

```mermaid
flowchart LR
    UI[React 19 · Vite] -->|Same-origin HTTPS| API[Express 5 · Node.js]
    API -->|Mongoose| DB[(MongoDB)]
    API --> Rank[Ingredient matching]
    API --> AI[Generation service]
    AI -->|Account-scoped keys| Cache[(Redis)]
    AI -->|Cache miss| Model[OpenRouter free models]
    API --> Chat[Genie context builder]
    Chat -->|Bounded recipe and history| Model
```

The Docker image runs a single non-root Node process. Express serves the Vite build, the REST API and health checks. React loads authenticated screens on demand.

### Generation and assistance

1. Zod validates the request. The server combines profile defaults and overrides, checks obvious conflicts and builds a structured prompt.
2. A process-local map shares one pending operation among identical requests. The Redis key includes the account, schema namespace, model and normalized input. Valid results expire after five minutes by default.
3. On a miss, the provider requests structured JSON. The server checks the recipe, ingredient overlap, diet, exclusions, time, servings and requested nutrition estimates before caching. Cached responses pass the same checks.
4. A rejected first response can trigger a corrective free-model attempt. Transport retries share a 65-second deadline. The final subscriber leaving cancels the upstream request.

Genie retrieves the owned recipe or accepts a draft. It includes up to four relevant exchanges from the account’s 24-turn history. Model output cannot perform writes. A separate authenticated action saves a draft.

### Recommendations and storage

The ranker normalizes ingredient names, quantities and aliases. It screens up to 100 recent saves for dietary conflicts, ranks ingredient coverage and missing items, then adds bonuses for favourites, cuisine and cooking time. The UI explains why a recipe matched.

MongoDB stores account preferences and recipe documents. Compound indexes support owner-scoped pagination, favourites and title-prefix search. A unique owner and content fingerprint index prevents duplicate saves. Offset pagination keeps the API simple but becomes more expensive on deep pages.

### Security and resilience

Passwords use bcrypt. The API verifies one-hour JWT sessions in HttpOnly, SameSite Strict cookies with Secure enabled in production. Write requests check Origin and fetch metadata. Ownership comes from the verified session. Public sharing uses a revocable bearer link.

Rate limits, request size limits and centralized errors bound failures. Structured logs omit request bodies and cookies. Redis outages allow uncached generation. MongoDB outages fail readiness. Shutdown drains requests before closing connections.

## Local measurements

| Operation | Median | P95 |
| --- | ---: | ---: |
| Rank 100 recipes | 0.612 ms | 0.718 ms |
| Redis hit | 0.512 ms | 1.234 ms |
| Redis miss with simulated 40 ms provider | 43.423 ms | 45.106 ms |
| 20 concurrent requests for one cold key | 43.362 ms | 43.550 ms |

The burst made **one provider call**. Vite emitted **246.52 kB** of initial JavaScript (80.11 kB gzip). These are local measurements. [Reproduction steps, datasets and limits](docs/BENCHMARKS.md).

## Run locally

Use Node 22.20 or compatible Node 22, npm and Docker Compose v2. From the repository root run

```sh
docker compose -p recipegenie up -d --wait
npm --prefix backend ci
npm --prefix frontend ci
test -f backend/.env || cp backend/.env.example backend/.env
```

For a new environment set JWT_SECRET to 32 random bytes encoded as 64 hex characters. Store it in the ignored backend/.env. Use a dedicated free OpenRouter key to enable generation. See [environment settings](docs/DEPLOYMENT.md). Start the API and UI in separate terminals.

```sh
npm --prefix backend run dev
npm --prefix frontend run dev
```

Open http://localhost:5173. Vite proxies /api to port 5001. Use the exact configured origin. Stop local infrastructure with `docker compose -p recipegenie down` to preserve the named data volume.

## Verify

```sh
npm --prefix backend test
npm --prefix frontend run lint
npm --prefix frontend run build
(cd frontend && npx playwright install chromium --only-shell && npm test)
node backend/scripts/evaluate.js
node backend/scripts/benchmark.js
docker build -f Dockerfile.backend -t recipegenie:local .
sh scripts/smoke.sh
```

Tests use local MongoDB on 27018 and Redis on 6380 with mock AI. Playwright needs ports 5019 and 5189. CI performs audits, integration and browser tests, lint, build and Docker smoke checks.

The suite includes 28 backend tests and three Playwright tests. GitHub Actions audits dependencies and verifies the production image. The [OpenAPI specification](docs/openapi.json) describes request schemas. The [deployment guide](docs/DEPLOYMENT.md) covers HTTPS, dedicated storage and optional caching.

## Trade-offs and limits

Single-flight coordination and rate limits are local to each process. Free inference can be unavailable or slow. Food matching uses English heuristics. Independently verify allergens, cooking instructions and nutrition estimates. The model receives relevant cooking data, so omit private details. Anyone with a public share link can read the latest saved content until revocation.

## Credits

Built by [Ishan Singla](https://github.com/Ishanx22), B.Tech, Punjab Engineering College, Chandigarh, 2026. DM Sans, Fraunces and Lucide icons are bundled locally.

Local photographs under the [Unsplash License](https://unsplash.com/license) include [ingredients](https://images.unsplash.com/photo-1498837167922-ddd27525d352), [grain bowl](https://images.unsplash.com/photo-1547592180-85f173990554), [salad](https://images.unsplash.com/photo-1512621776951-a57141f2eefd), [table](https://images.unsplash.com/photo-1511795409834-ef04bbd61622), [spices](https://images.unsplash.com/photo-1596040033229-a9821ebd058d), [eggs](https://images.unsplash.com/photo-1510693206972-df098062cb71), [hero](https://images.unsplash.com/photo-1476224203421-9ac39bcb3327).
