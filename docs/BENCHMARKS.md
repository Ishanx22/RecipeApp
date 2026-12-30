# Reproducing the measurements

Darwin arm64, Node 22.20.0, Docker Desktop with MongoDB 7 and Redis 7, local loopback. Run Compose and install backend dependencies as in the README. Run `node backend/scripts/benchmark.js`. The benchmark creates synthetic recipes under a fresh owner and removes them and its cache keys in finally. Each row below had zero observed errors. Results vary with load and CPU scheduling.

| Operation | Samples | Concurrency | Median ms | P95 ms |
| --- | ---: | ---: | ---: | ---: |
| Rank 100 recipes | 30 | 1 | 0.647 | 0.961 |
| Rank 1,000 | 30 | 1 | 4.378 | 5.371 |
| Rank 10,000 | 30 | 1 | 47.067 | 52.870 |
| Redis miss, simulated 40 ms provider | 30 | 1 | 43.405 | 45.180 |
| Redis hit | 30 | 1 | 1.052 | 1.535 |
| Same cold key, one burst | 20 | 20 | 43.717 | 44.050 |
| Supertest HTTP liveness | 100 | 5 | 2.263 | 7.356 |

Nearest-rank percentiles use performance.now around each operation. Ranking uses six ingredient strings per recipe, three available items and one warm-up per size. It excludes database access. The API bounds candidate retrieval to 100. The cache test runs the generation service with real local Redis and an injected timer. Thirty distinct misses made 30 calls, warm repeats made zero and the concurrent burst made one. No inference latency or public throughput is implied. HTTP timings include Supertest overhead and exclude authentication and database work.

## MongoDB executionStats

For 1,000 synthetic rows under one owner, the recent-first query returned 20, examining 20 keys and 20 documents via owner_1_createdAt_-1__id_-1. The anchored prefix toast 99 sorted by search returned 11, examining 11 keys and 11 documents via owner_1_search_1__id_1. Both queries limited results to 20. Other sort and filter combinations can have different plans.

## Frontend

Run npm ci and npm run build inside frontend at checkpoint ecb5bfc and the current branch in separate checkouts. Vite 7.3.8 reported 552.98 kB initial minified JS (185.59 gzip) before and 246.52 kB (80.12 gzip) after, a 55.4% reduction before compression. The initial chunk grew by 0.48 kB compared with 2c1e5d4. The lazy Kitchen chunk is 31.74 kB (11.03 gzip) plus a 0.35 kB shared printer chunk. Images, fonts and CSS are excluded.

The previous local run at 2c1e5d4 recorded 0.907 ms for the median cache hit and 0.563 ms for ranking 100 recipes. Both medians were slower this time. The generation fixture now includes bread in each request to satisfy the ingredient check. These small samples cannot isolate the effect of any individual change.

## Free-model checks

A synthetic request for 30 g protein per serving reproduced a provider HTTP 200 followed by an application 502 before the fix. The old response did not identify which constraint failed. During development, the new diagnostics identified time, ingredient overlap and protein misses on separate attempts. One pasta run exhausted its correction, and malformed titles also prompted a stricter title check.

The final default-preference pasta request succeeded in 4.997 seconds of provider time. A chicken skillet returned an estimated 35 g in 7.420 seconds. A vegetarian lentil and paneer curry returned an estimated 30 g after a protein miss and one retry. All three saved and reopened. A contextual follow-up on the saved skillet succeeded. Each observation used synthetic data and free routing. These are individual checks during development and provide no estimate of success rate or nutritional accuracy.

## Offline checks

Run `node backend/scripts/evaluate.js`. Of six hand-written cases, five were schema-valid, four valid cases had an exact normalized pantry match and one passed all checks. Negative examples include milk labelled vegan, excluded peanuts, wrong diet, unrelated ingredients and an empty object. This measures guard behaviour on constructed examples. It cannot estimate live model quality.
