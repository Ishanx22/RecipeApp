# Reproducing the measurements

Darwin arm64, Node 22.20.0, Docker Desktop with MongoDB 7 and Redis 7, local loopback. Run Compose and install backend dependencies as in the README. Run `node backend/scripts/benchmark.js`. The benchmark creates synthetic recipes under a fresh owner and removes them and its cache keys in finally. Each row below had zero observed errors. Results vary with load and CPU scheduling.

| Operation | Samples | Concurrency | Median ms | P95 ms |
| --- | ---: | ---: | ---: | ---: |
| Rank 100 recipes | 30 | 1 | 0.294 | 0.404 |
| Rank 1,000 | 30 | 1 | 1.865 | 2.504 |
| Rank 10,000 | 30 | 1 | 22.734 | 29.172 |
| Redis miss, simulated 40 ms provider | 30 | 1 | 44.081 | 45.045 |
| Redis hit | 30 | 1 | 0.476 | 1.111 |
| Same cold key, one burst | 20 | 20 | 42.737 | 42.887 |
| Supertest HTTP liveness | 100 | 5 | 2.145 | 7.869 |

Nearest-rank percentiles use performance.now around each operation. Ranking uses six ingredient strings per recipe, three available items and one warm-up per size. It excludes database access. The API bounds candidate retrieval to 100. The cache test runs the generation service with real local Redis and an injected timer. Thirty distinct misses made 30 calls, warm repeats made zero and the concurrent burst made one. No inference latency or public throughput is implied. HTTP timings include Supertest overhead and exclude authentication and database work.

## MongoDB executionStats

For 1,000 synthetic rows under one owner, the recent-first query returned 20, examining 20 keys and 20 documents via owner_1_createdAt_-1__id_-1. The anchored prefix toast 99 sorted by search returned 11, examining 11 keys and 11 documents via owner_1_search_1__id_1. Both queries limited results to 20. Other sort and filter combinations can have different plans.

## Frontend

Run npm ci and npm run build inside frontend at checkpoint ecb5bfc and the current branch in separate checkouts. Vite 7.3.8 reported 552.98 kB initial minified JS (185.59 gzip) before and 246.29 kB (80.12 gzip) after, a 55.5% reduction before compression. Kitchen loads separately at 15.12 kB (5.44 gzip). Images, fonts and CSS are excluded.

## Offline checks

Run `node backend/scripts/evaluate.js`. Of six hand-written cases, five were schema-valid, four valid cases had an exact normalized pantry match and one passed all checks. Negative examples include milk labelled vegan, excluded peanuts, wrong diet, unrelated ingredients and an empty object. This measures guard behaviour on constructed examples. It cannot estimate live model quality.


A separate manual smoke request to openrouter/free with rice, tomato and onion passed recipe validation. This single response is excluded from the benchmark and provides no reliability estimate.
