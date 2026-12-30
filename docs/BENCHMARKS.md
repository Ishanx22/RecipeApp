# Recipe Genie benchmarks

These measurements cover local paths. Production uses MongoDB Atlas and Render Key Value. Public probes verify connectivity only.

## Local environment

Darwin arm64, Node 22.20.0, Docker Desktop with MongoDB 7 and Redis 7, local loopback. Run Compose and install backend dependencies as in the README. Run [the benchmark](../backend/scripts/benchmark.js) with `node backend/scripts/benchmark.js`. The harness uses the local test database and cache configured by `backend/tests/setup.js`. It creates synthetic recipes under a fresh owner and removes them and its cache keys in finally. Each row below had zero observed errors (0%). Results vary with load and CPU scheduling.

| Operation | Samples | Concurrency | Median ms | P95 ms |
| --- | ---: | ---: | ---: | ---: |
| Rank 100 recipes | 30 | 1 | 0.587 | 0.743 |
| Rank 1,000 | 30 | 1 | 4.252 | 4.875 |
| Rank 10,000 | 30 | 1 | 46.327 | 51.874 |
| Redis miss, simulated 40 ms provider | 30 | 1 | 43.767 | 45.824 |
| Redis hit | 30 | 1 | 0.782 | 1.456 |
| Same cold key, one burst | 20 | 20 | 44.314 | 44.623 |
| Supertest HTTP liveness | 100 | 5 | 2.223 | 7.282 |

Nearest-rank percentiles use performance.now around each operation. Ranking uses six ingredient strings per recipe, three available items and one warm-up per size. It excludes database access. The API bounds candidate retrieval to 100. The cache test runs the generation service with real local Redis and an injected timer. Thirty distinct misses made 30 calls, warm repeats made zero and the concurrent burst made one. No inference latency or public throughput is implied. HTTP timings include Supertest overhead and exclude authentication and database work.

### Cache experiment

Thirty requests use distinct keys under one synthetic owner. The next 30 repeat those keys. The final burst issues 20 requests together for a fresh key. The harness counts provider invocations directly. It uses real Redis, an injected timer and one Node process. The timed interval starts before the generation service call and ends after it resolves. Authentication, HTTP transport and a real model are outside that interval.

| Recorded run | Median hit | Median miss | Calls for 20 overlapping requests |
| --- | ---: | ---: | ---: |
| A | 0.512 ms | 43.423 ms | 1 |
| B, detailed above | 0.782 ms | 43.767 ms | 1 |

Both recorded runs used the same benchmark code. The 0.512 ms figure is a single observation. The README uses run B. Host scheduling, Docker and loopback traffic can change sub-millisecond results.

## MongoDB executionStats

For 1,000 synthetic rows under one owner, the recent-first query returned 20, examining 20 keys and 20 documents via owner_1_createdAt_-1__id_-1. The anchored prefix toast 99 sorted by search returned 11, examining 11 keys and 11 documents via owner_1_search_1__id_1. Both queries limited results to 20. Other sort and filter combinations can have different plans.

## Frontend

Run `npm ci` and `npm run build` in frontend. Vite 7.3.8 reported a 246.52 kB minified entry chunk (80.11 kB gzip). Kitchen loads separately at 31.74 kB (11.03 kB gzip). Entry size excludes CSS, images, fonts and lazy chunks. It does not measure render time.

## Local API with real free inference

With a temporary account on the local API, chicken, rice, garlic and tomato, a 30-minute limit and a 30 g minimum protein target, the free router returned Chicken Rice with an estimated 32 g per serving. The recipe saved and reopened. A question about its first step returned an answer in the correct context. Provider timings were 2.694 s for generation and 0.578 s for chat. Each took one request. The sample is too small for a success rate and does not verify nutritional accuracy.

## Public deployment checks

The release check loaded the public landing, About, Contact, login and signup pages at 375 and 1440 CSS pixels. Both health endpoints returned HTTP 200. Readiness reported MongoDB and the Redis-compatible cache connected. No production load test or authenticated inference benchmark was run.

## Offline checks

Run `node backend/scripts/evaluate.js`. Of six hand-written cases, five were schema-valid, four valid cases had an exact normalized pantry match and one passed all checks. Negative examples include milk labelled vegan, excluded peanuts, wrong diet, unrelated ingredients and an empty object. This measures guard behaviour on constructed examples. It cannot estimate live model quality.
