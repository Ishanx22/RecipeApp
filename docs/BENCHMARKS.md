# Reproducing the measurements

Darwin arm64, Node 22.20.0, Docker Desktop with MongoDB 7 and Redis 7, local loopback. Run Compose and install backend dependencies as in the README. Run `node backend/scripts/benchmark.js`. The benchmark creates synthetic recipes under a fresh owner and removes them and its cache keys in finally. Each row below had zero observed errors (0%). Results vary with load and CPU scheduling.

| Operation | Samples | Concurrency | Median ms | P95 ms |
| --- | ---: | ---: | ---: | ---: |
| Rank 100 recipes | 30 | 1 | 0.612 | 0.718 |
| Rank 1,000 | 30 | 1 | 4.278 | 5.026 |
| Rank 10,000 | 30 | 1 | 46.820 | 51.637 |
| Redis miss, simulated 40 ms provider | 30 | 1 | 43.423 | 45.106 |
| Redis hit | 30 | 1 | 0.512 | 1.234 |
| Same cold key, one burst | 20 | 20 | 43.362 | 43.550 |
| Supertest HTTP liveness | 100 | 5 | 2.226 | 7.407 |

Nearest-rank percentiles use performance.now around each operation. Ranking uses six ingredient strings per recipe, three available items and one warm-up per size. It excludes database access. The API bounds candidate retrieval to 100. The cache test runs the generation service with real local Redis and an injected timer. Thirty distinct misses made 30 calls, warm repeats made zero and the concurrent burst made one. No inference latency or public throughput is implied. HTTP timings include Supertest overhead and exclude authentication and database work.

## MongoDB executionStats

For 1,000 synthetic rows under one owner, the recent-first query returned 20, examining 20 keys and 20 documents via owner_1_createdAt_-1__id_-1. The anchored prefix toast 99 sorted by search returned 11, examining 11 keys and 11 documents via owner_1_search_1__id_1. Both queries limited results to 20. Other sort and filter combinations can have different plans.

## Frontend

Run `npm ci` and `npm run build` in frontend. Vite 7.3.8 reported a 246.52 kB minified entry chunk (80.11 kB gzip). Kitchen loads separately at 31.74 kB (11.03 kB gzip). Entry size excludes CSS, images, fonts and lazy chunks. It does not measure render time.

For the bundle optimization calculation, the fixed reference is commit `ecb5bfc`. Extract its frontend using `git archive ecb5bfc frontend` into a temporary directory, then run `npm ci --ignore-scripts` and `npm run build` inside that frontend. The reference build produced 552.98 kB (185.59 kB gzip). The measured reduction in initial uncompressed JavaScript is 55.4%, calculated as 100 × (1 − 246.52 / 552.98).

## Free-model spot check

With a temporary account on the local API, chicken, rice, garlic and tomato, a 30-minute limit and a 30 g minimum protein target, the free router returned Chicken Rice with an estimated 32 g per serving. The recipe saved and reopened. A question about its first step returned an answer in the correct context. Provider timings were 2.694 s for generation and 0.578 s for chat. Each took one request. The sample is too small for a success rate and does not verify nutritional accuracy.

## Offline checks

Run `node backend/scripts/evaluate.js`. Of six hand-written cases, five were schema-valid, four valid cases had an exact normalized pantry match and one passed all checks. Negative examples include milk labelled vegan, excluded peanuts, wrong diet, unrelated ingredients and an empty object. This measures guard behaviour on constructed examples. It cannot estimate live model quality.
