# Verification guide

Run from the repository root after [local setup](../README.md#run-locally). The tests use local MongoDB on port 27018 and Redis on port 6380. Keep production credentials out of the test environment.

| Layer | What it verifies |
| --- | --- |
| [Backend suite](../backend/tests) | Authentication, CSRF checks, owner isolation, recipe CRUD, search, recommendations, restrictions, assistant context, sharing, caching, cancellation and failure paths |
| [Playwright suite](../frontend/e2e) | One quantity-scaling check and two browser flows. The flows exercise a cookbook journey and recovery from a generation failure. |
| [Production smoke test](../scripts/smoke.sh) | Non-root runtime, SPA fallback and a successful dependency readiness check on the local Compose network |
| [GitHub Actions](../.github/workflows/ci.yml) | Locked dependency installation, tests, high-severity audit gates, lint, production builds and container smoke test |

## Reproduce the checks

```sh
docker compose -p recipegenie up -d --wait
npm --prefix backend test
npm --prefix frontend run lint
npm --prefix frontend run build
(cd frontend && npx playwright install chromium --only-shell && npm test)
npm --prefix backend audit
npm --prefix frontend audit
docker build -f Dockerfile.backend -t recipegenie:local .
sh scripts/smoke.sh recipegenie recipegenie:local
node backend/scripts/openapi.js
git diff --exit-code -- docs/openapi.json
```

The backend test runner loads [test configuration](../backend/tests/setup.js) before application modules. Browser tests start a dedicated API on port 5019 and Vite on 5189. The [browser server](../backend/tests/browser-server.js) uses an isolated database and deterministic model responses. These tests can validate the UI and API contract without spending inference quota.

The main browser flow checks for console errors and horizontal overflow, creating captures at 375, 768, 1440 and 1920 CSS pixels in `frontend/test-results`. Publish only reviewed examples with synthetic data. See the [gallery](screenshots/README.md).

## Evidence boundaries

- [Benchmarks](BENCHMARKS.md) measure local service paths with synthetic data. The 40 ms provider delay is simulated.
- Public smoke checks cover page rendering and health endpoints. They do not measure uptime, sustained traffic or authenticated model quality.
- Credential scans are separate release checks. Scan the tracked snapshot and Git history with Gitleaks in fully redacted mode. Check ignore rules and review staged paths before publication. A clean scan cannot establish that every secret is absent.
