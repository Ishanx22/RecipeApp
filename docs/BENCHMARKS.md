# Reproducing the measurements

Darwin arm64, Node 22.20.0, Docker Desktop with MongoDB 7 and Redis 7, local loopback. Run Compose and install backend dependencies as in the README. Run `node backend/scripts/benchmark.js`. The benchmark creates synthetic recipes under a fresh owner and removes them and its cache keys in finally. Each row below had zero observed errors. Results vary with load and CPU scheduling.

| Operation | Samples | Concurrency | Median ms | P95 ms |
| --- | ---: | ---: | ---: | ---: |
| Rank 100 recipes | 30 | 1 | 0.563 | 0.749 |
| Rank 1,000 | 30 | 1 | 4.252 | 5.021 |
| Rank 10,000 | 30 | 1 | 46.495 | 51.614 |
| Redis miss, simulated 40 ms provider | 30 | 1 | 43.471 | 45.033 |
| Redis hit | 30 | 1 | 0.907 | 1.223 |
| Same cold key, one burst | 20 | 20 | 43.003 | 43.284 |
| Supertest HTTP liveness | 100 | 5 | 2.197 | 7.240 |

Nearest-rank percentiles use performance.now around each operation. Ranking uses six ingredient strings per recipe, three available items and one warm-up per size. It excludes database access. The API bounds candidate retrieval to 100. The cache test runs the generation service with real local Redis and an injected timer. Thirty distinct misses made 30 calls, warm repeats made zero and the concurrent burst made one. No inference latency or public throughput is implied. HTTP timings include Supertest overhead and exclude authentication and database work.

## MongoDB executionStats

For 1,000 synthetic rows under one owner, the recent-first query returned 20, examining 20 keys and 20 documents via owner_1_createdAt_-1__id_-1. The anchored prefix toast 99 sorted by search returned 11, examining 11 keys and 11 documents via owner_1_search_1__id_1. Both queries limited results to 20. Other sort and filter combinations can have different plans.

## Frontend

Run npm ci and npm run build inside frontend at checkpoint ecb5bfc and the current branch in separate checkouts. Vite 7.3.8 reported 552.98 kB initial minified JS (185.59 gzip) before and 246.04 kB (79.96 gzip) after, a 55.5% reduction before compression. Vite also emitted the lazy Kitchen chunk at 31.42 kB (10.96 gzip) and a shared Photo chunk at 2.17 kB (1.29 gzip). Images, fonts and CSS are excluded. Compared with e71c2b1, initial JS decreased by 2.09 kB. Kitchen alone grew from 31.35 kB to 31.42 kB. The authenticated route also loads Photo.

The prior run at e71c2b1 measured 0.566 ms for median cache hits and 0.586 ms for ranking 100 recipes. Warm hits were slower in this run at 0.907 ms. These small samples cannot establish a cause. The earlier merged release ranked 100 recipes in 0.294 ms before the expanded preference checks.

Two separate live free-router requests succeeded during development. The server recorded 7.864 seconds for generation and 3.877 seconds for a contextual follow-up. Each used one provider attempt. These are individual observations with synthetic inputs, excluded from the tables.

## Offline checks

Run `node backend/scripts/evaluate.js`. Of six hand-written cases, five were schema-valid, four valid cases had an exact normalized pantry match and one passed all checks. Negative examples include milk labelled vegan, excluded peanuts, wrong diet, unrelated ingredients and an empty object. This measures guard behaviour on constructed examples. It cannot estimate live model quality.


The first two manual free-router responses returned HTTP 200 but failed application validation. After changing output constraints and requesting reasoning off, a synthetic chicken recipe and a standalone cooking question both returned valid JSON on their first attempt. The latter used a simplified answer schema. End-to-end chat tests use mocks. Four calls cannot establish a success rate.
