# Recipe Genie

Turn ingredients into a recipe, ask questions as you cook and keep your favourites. Built with React, Express, MongoDB, Redis and OpenRouter.

![Tomato penne with contextual cooking help](docs/screenshots/detail1440.png)

## Try a complete cooking session

1. Enter pasta, tomatoes, garlic and basil on the [landing page](docs/screenshots/landing1440.png). Create an account to continue.
2. In [Profile](docs/screenshots/profile1440.png), set your usual diet, protein sources, cuisine, exclusions and nutrition targets.
3. Choose **Create Recipe**. Adjust time and servings, or override preferences for this dish. Matching saves appear as you enter ingredients.
4. Generate a recipe. Check off ingredients, change portions and open **Start Cooking** for step-by-step instructions and a timer.
5. Ask **Genie** about a substitution or try a higher-protein variation. Confirming a change generates a separate draft. Save the version you like.
6. Search **Saved Recipes**, mark favourites or open a recipe to edit, print, copy, share or delete it. A public link shows future edits until revoked.

[Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Benchmarks](docs/BENCHMARKS.md) · [Interview guide](docs/INTERVIEW_PREP.md) · [Deployment checklist](docs/DEPLOYMENT.md)

## Screenshots

Playwright captures use synthetic accounts, a deterministic provider and local category photos. Run the browser tests for captures at 375, 768, 1440 and 1920 CSS pixels.

[Login](docs/screenshots/login1440.png) · [Registration](docs/screenshots/signup1440.png) · [Generator](docs/screenshots/studio1440.png) · [Mobile generator](docs/screenshots/studio375.png) · [Mobile Genie](docs/screenshots/chat375.png) · [Cooking](docs/screenshots/cook1440.png) · [Cookbook](docs/screenshots/library1440.png) · [Saved recipe](docs/screenshots/saved1440.png) · [Shared recipe](docs/screenshots/shared1440.png) · [About](docs/screenshots/about1440.png) · [Contact](docs/screenshots/contact1440.png)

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

Tests use local MongoDB on 27018 and Redis on 6380 with mock AI. Playwright needs ports 5019 and 5189. CI performs audits, integration and browser tests, lint, build and Docker smoke checks.

## Limits and privacy

Recipe and chat requests send relevant cooking data to an external model. Avoid personal details. Independently check allergens, quantities, nutritional estimates and cooking instructions. Serving adjustments scale supported leading quantities. Nutrition values are estimates. Image search sends a short list of culinary words to public catalogues. Related and category photos are illustrative.

A local benchmark reduced 20 simultaneous identical requests to one simulated provider call. Initial production JavaScript is 246.04 kB, down 55.5% from the 552.98 kB baseline. See the benchmark notes for regressions and scope.

## Credits

Built by [Ishan Singla](https://github.com/Ishanx22), B.Tech, Punjab Engineering College, Chandigarh, 2026. DM Sans, Fraunces and Lucide icons are bundled locally.

Local photographs under the [Unsplash License](https://unsplash.com/license) include [ingredients](https://images.unsplash.com/photo-1498837167922-ddd27525d352), [grain bowl](https://images.unsplash.com/photo-1547592180-85f173990554), [salad](https://images.unsplash.com/photo-1512621776951-a57141f2eefd), [table](https://images.unsplash.com/photo-1511795409834-ef04bbd61622), [spices](https://images.unsplash.com/photo-1596040033229-a9821ebd058d), [toast](https://images.unsplash.com/photo-1525351484163-7529414344d8), [eggs](https://images.unsplash.com/photo-1510693206972-df098062cb71), [curry](https://images.unsplash.com/photo-1603894584373-5ac82b2ae398), [rice](https://images.unsplash.com/photo-1512058564366-18510be2db19), [soup](https://images.unsplash.com/photo-1547592166-23ac45744acd), [pizza](https://images.unsplash.com/photo-1513104890138-7c749659a591), [noodles](https://images.unsplash.com/photo-1569718212165-3a8278d5f624), [sweet](https://images.unsplash.com/photo-1551024506-0bccd828d307), [fish](https://images.unsplash.com/photo-1467003909585-2f8a72700288), [pasta](https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9), [sandwich](https://images.unsplash.com/photo-1528735602780-2552fd46c7af), [meat](https://images.unsplash.com/photo-1544025162-d76694265947), [hero](https://images.unsplash.com/photo-1476224203421-9ac39bcb3327). Retrieved images link to the source listing and use [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
