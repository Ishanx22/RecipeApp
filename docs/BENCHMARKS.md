# Reproducing the measurements

Darwin arm64, Node 22.20.0, Docker Desktop with MongoDB 7 and Redis 7, local loopback. Run Compose and install backend dependencies as in the README. Run `node backend/scripts/benchmark.js`. The benchmark creates synthetic recipes under a fresh owner and removes them and its cache keys in finally. Each row below had zero observed errors. Results vary with load and CPU scheduling.

| Operation | Samples | Concurrency | Median ms | P95 ms |
| --- | ---: | ---: | ---: | ---: |
| Rank 100 recipes | 30 | 1 | 0.586 | 0.817 |
| Rank 1,000 | 30 | 1 | 4.409 | 5.016 |
| Rank 10,000 | 30 | 1 | 47.007 | 54.536 |
| Redis miss, simulated 40 ms provider | 30 | 1 | 44.668 | 47.188 |
| Redis hit | 30 | 1 | 0.566 | 1.294 |
| Same cold key, one burst | 20 | 20 | 44.864 | 45.061 |
| Supertest HTTP liveness | 100 | 5 | 2.260 | 7.828 |

Nearest-rank percentiles use performance.now around each operation. Ranking uses six ingredient strings per recipe, three available items and one warm-up per size. It excludes database access. The API bounds candidate retrieval to 100. The cache test runs the generation service with real local Redis and an injected timer. Thirty distinct misses made 30 calls, warm repeats made zero and the concurrent burst made one. No inference latency or public throughput is implied. HTTP timings include Supertest overhead and exclude authentication and database work.

## MongoDB executionStats

For 1,000 synthetic rows under one owner, the recent-first query returned 20, examining 20 keys and 20 documents via owner_1_createdAt_-1__id_-1. The anchored prefix toast 99 sorted by search returned 11, examining 11 keys and 11 documents via owner_1_search_1__id_1. Both queries limited results to 20. Other sort and filter combinations can have different plans.

## Frontend

Run npm ci and npm run build inside frontend at checkpoint ecb5bfc and the current branch in separate checkouts. Vite 7.3.8 reported 552.98 kB initial minified JS (185.59 gzip) before and 248.13 kB (80.73 gzip) after, a 55.1% reduction before compression. Kitchen loads separately at 31.35 kB (10.64 gzip), plus a shared 0.35 kB printer icon chunk. Images, fonts and CSS are excluded. Against the previous merged release (246.29 kB), this adds 1.84 kB of initial JS. The previous 100-recipe median was 0.294 ms. The additional dietary checks increase CPU work. No improvement in ranking speed is claimed.

## Offline checks

Run `node backend/scripts/evaluate.js`. Of six hand-written cases, five were schema-valid, four valid cases had an exact normalized pantry match and one passed all checks. Negative examples include milk labelled vegan, excluded peanuts, wrong diet, unrelated ingredients and an empty object. This measures guard behaviour on constructed examples. It cannot estimate live model quality.


The first two manual free-router responses returned HTTP 200 but failed application validation. After changing output constraints and requesting reasoning off, a synthetic chicken recipe and a standalone cooking question both returned valid JSON on their first attempt. The latter used a simplified answer schema. End-to-end chat tests use mocks. Four calls cannot establish a success rate.
