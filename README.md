# Recipe Genie

A pantry-first recipe assistant built with React 19, Express 5 and MongoDB. Ask for a recipe with time, dietary and serving constraints, or find a close match in your saved recipes without spending an AI request.

![Recipe Genie landing page](docs/screenshots/landing1440.png)

## Cooking workflow

1. Create an account and save your pantry and cooking preferences.
2. Generate a dish or rank the latest 100 saved recipes by ingredient coverage and preferences.
3. Inspect quantities, instructions and estimated nutrition. Save, edit, favourite, copy or print. Ask for a variation without overwriting the original.
4. Schedule a meal, add ingredients to a shopping list or see substitutions for supported missing ingredients.

![Recipe studio](docs/screenshots/studio1440.png)

[Mobile view](docs/screenshots/studio375.png) · [API reference](docs/API.md) · [Architecture](docs/ARCHITECTURE.md) · [Benchmarks](docs/BENCHMARKS.md) · [Deployment](docs/DEPLOYMENT.md) · [Interview guide](docs/INTERVIEW_PREP.md)

## Architecture

```mermaid
flowchart LR
  Browser[React + Router] -->|same origin cookie| API[Express]
  API --> Auth[JWT verification + limits]
  Auth --> Routes[Validated routes]
  Routes --> DB[(MongoDB)]
  Routes --> Ranking[Ingredient matcher]
  Routes --> Flight[In-process single-flight]
  Flight --> Cache[(Optional Redis)]
  Flight -->|miss| AI[OpenRouter free]
  AI --> Guard[Zod and constraint checks]
  Guard --> Cache
```

The browser sends structured fields. The server supplies the prompt, caps output, handles transient errors and validates both generated and cached recipes. The cache key includes the account, model, version and canonical input. Redis loss leaves generation available. MongoDB loss makes readiness fail. Recipe queries include the JWT subject as owner. Production uses Secure HttpOnly SameSite=Strict cookies.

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

Open http://localhost:5173. Vite proxies /api to port 5001. Use the exact configured origin. For existing v2 saves, back up MongoDB and run `cd backend && node scripts/backfill.js` once to populate title search and duplicate keys. Existing duplicates are retained. Stop local infrastructure with `docker compose -p recipegenie down` to preserve the named data volume.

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

Tests use local MongoDB on 27018 and Redis on 6380 with mock AI. Playwright needs ports 5019 and 5189. CI performs audits, integration and browser tests, lint, build and Docker smoke checks. Initial JS fell from 552.98 to 246.29 kB. A local 20-request burst shared one simulated provider invocation. [Methodology and limitations](docs/BENCHMARKS.md).

## Limits

AI nutrition is estimated. Check ingredient lists, allergens, substitutions and cooking instructions independently. Matching uses a limited English vocabulary. Scaling changes supported leading quantities only. Meal plans store title snapshots. Deep offset pagination, per-process rate limits and last-write-wins list updates favour a small deployment. Next improvements include cursor pagination, revision checks for concurrent edits and measured evaluation against reviewed recipes.

Photography from [Unsplash](https://images.unsplash.com/photo-1473093295043-cdd812d0e601) under the [Unsplash License](https://unsplash.com/license). Fonts and Lucide icons are bundled locally.
