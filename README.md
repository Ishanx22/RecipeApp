# Recipe Genie

**[Open the live demo](https://recipegenie-uet4.onrender.com/)** · [Readiness](https://recipegenie-uet4.onrender.com/health/ready) · [Screenshots](docs/screenshots/README.md) · [API](docs/API.md)

[![Recipe Genie CI](https://github.com/Ishanx22/RecipeGenie/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Ishanx22/RecipeGenie/actions/workflows/ci.yml)

Recipe Genie turns the ingredients you have into a personalized recipe. Ask Genie to explain a step, suggest a substitute or propose a variation while you cook. The same ingredients also surface matching dishes from your cookbook, with reasons for each recommendation.

[![Recipe Genie showing tomato and basil penne, its ingredients and a high-protein suggestion awaiting confirmation](docs/screenshots/chat1440.png)](https://recipegenie-uet4.onrender.com/)

**Try it** — Create an account, enter pasta, tomatoes, garlic and basil, then ask “How can I add protein?” Confirm a variation to create a separate draft. Save the one you prefer. The free Render service may take a moment to wake up.

| Create a recipe | Browse saved recipes |
| --- | --- |
| ![Ingredient entry, time, servings and dietary preferences](docs/screenshots/studio1440.png) | ![Personal cookbook with favourites, prefix search and filters](docs/screenshots/library1440.png) |
| Set cooking defaults in [Profile](docs/screenshots/profile1440.png) and override them for one dish. | Adjust portions, follow [cooking mode](docs/screenshots/cook1440.png) or share a revocable read-only link. |

[Mobile generator](docs/screenshots/studio375.png) · [Mobile recipe](docs/screenshots/detail375.png) · [Mobile Genie](docs/screenshots/chat375.png). Screenshots use synthetic accounts and deterministic AI responses.

## System architecture

React 19 and Vite power the browser client. One non-root Docker container runs Node.js 22 and Express 5 on Render, serving the frontend and API over the same HTTPS origin.

```mermaid
flowchart LR
    UI["React + Vite"] -->|HTTPS| API["Express API on Render"]
    API -->|Mongoose| DB[("MongoDB Atlas")]
    API --> Rank["Ingredient ranking"]
    API --> Gen["Recipe generation"]
    Gen -->|ioredis| KV[("Render Key Value · Valkey")]
    Gen -->|Cache miss| AI["OpenRouter free models"]
    API --> Genie["Genie context builder"]
    Genie --> AI
```

### How a request works

1. **Validate.** Express authenticates the session and validates input with Zod. Per-recipe choices override profile defaults. Conflicting calorie and protein targets can be rejected before inference.
2. **Share work.** The server normalizes ingredients and derives an account-specific cache key from the model and inputs. Concurrent requests for one key share a pending promise, including the cache lookup. Redis-compatible Valkey stores validated results for five minutes by default.
3. **Generate.** The server builds a structured prompt. It checks JSON, ingredient overlap, dietary rules, time, servings and requested nutrition estimates. A rejected first response can trigger a corrective free-model attempt. Up to three attempts share a 65-second deadline.
4. **Assist.** Genie receives the active draft or owned recipe, preferences and up to four relevant exchanges. The model can suggest a change. The user decides whether to generate it and whether to save it.

Recommendations run without inference. The ranker screens up to 100 recent saves, scores ingredient coverage and missing items, then accounts for time, cuisine and favourites. [Ranking formula and concurrency design](docs/ARCHITECTURE.md)

### Data and security

MongoDB stores user preferences, bounded conversation history and owner-linked recipe documents. Compound indexes support chronological pagination, favourites and title-prefix search. A unique owner and content fingerprint index prevents duplicate saves.

Passwords use bcrypt. One-hour JWT sessions use HttpOnly, Secure, SameSite Strict cookies in production. The API checks request origins and fetch metadata, scopes private queries to the authenticated owner and rate-limits requests. Structured logs omit prompts, cookies and request bodies.

## Engineering evidence

| Local check | Result |
| --- | --- |
| 20 simultaneous requests for one cold key | **1 simulated provider call** |
| Warm Redis hit, 30 requests | **0.782 ms** median · 1.456 ms p95 |
| Redis miss with a simulated 40 ms provider, 30 requests | **43.767 ms** median · 45.824 ms p95 |
| Rank 100 recipes in memory, 30 runs | **0.587 ms** median · 0.743 ms p95 |
| Initial JavaScript from the Vite production build | **246.52 kB** minified · **80.11 kB** gzip |

The cache benchmark uses a local Redis instance. Production uses Render Key Value in Singapore. [Benchmark methodology and recorded runs](docs/BENCHMARKS.md) separate local measurements from public availability checks.

## Run locally

Use Node.js 22, npm and Docker Compose. From the repository root run

```sh
docker compose -p recipegenie up -d --wait
npm --prefix backend ci
npm --prefix frontend ci
test -f backend/.env || cp backend/.env.example backend/.env
```

Set `JWT_SECRET` to 64 random hexadecimal characters in the ignored `backend/.env`. Supply a dedicated `OPENROUTER_API_KEY` for live generation and chat. Keep `AI_MODEL=openrouter/free`. Start the API and frontend in separate terminals.

```sh
npm --prefix backend run dev
npm --prefix frontend run dev
```

Open `http://localhost:5173`. Vite proxies API requests to port 5001. Stop the local databases with `docker compose -p recipegenie down`.

## Testing and deployment

GitHub Actions runs **28 backend tests** and **three Playwright tests**, dependency audits, lint, a production build and a non-root Docker smoke test. Automated tests use controlled model responses. [Testing commands and coverage](docs/TESTING.md) · [OpenAPI](docs/openapi.json) · [Interview guide](docs/INTERVIEW_PREP.md)

Render can sleep between visits. Free inference is quota-limited, and the cache can lose entries on restart. The app continues without Redis. Rate limits and concurrent request sharing are process-local. [Production setup and operational limits](docs/DEPLOYMENT.md)

Review allergens, nutritional estimates and cooking instructions independently. Avoid private information in model requests. Anyone with a share link can read the current recipe until revocation.

## Developer

Built by [Ishan Singla](https://github.com/Ishanx22) · B.Tech, Punjab Engineering College, Chandigarh · 2026. [Photography and design credits](docs/screenshots/README.md#credits)
