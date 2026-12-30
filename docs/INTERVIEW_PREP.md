# Recipe Genie interview guide

## Thirty seconds

I built a recipe assistant where users can generate meals or find what they can already cook. The backend validates structured model output and coalesces concurrent requests. A separate matching algorithm ranks saved recipes and explains missing ingredients. I tested the full browser journey with a mocked provider and measured one provider call for 20 identical simultaneous requests on a single process.

## Two minutes

Recipe Genie starts with a practical question. What can I cook with what I have? The React client collects ingredients, dietary preferences, time and servings. Express validates these fields and derives ownership from an HttpOnly JWT. MongoDB stores each recipe as a document, so ingredients and instructions can be retrieved together. The production Docker container serves the browser and API on Render. MongoDB Atlas holds durable records and Render Key Value runs Valkey for Redis-compatible caching. Profile settings include dietary constraints, protein choices and cooking defaults.

There are two paths. For saved meals, the backend loads up to 100 recent recipes, normalizes quantities and aliases and compares ingredient sets. It filters incompatible labels and exclusions, then combines coverage, missing items, time, cuisine and favourites. The UI separates ingredient coverage from ranking reasons.

For a new meal, the server constructs a prompt and checks an account-specific Redis key. Concurrent identical calls share one promise. The provider has bounded retries and timeouts. A successful HTTP response still needs parsing, schema validation and constraint checks. I never treat model estimates as verified nutrition. If Redis fails the provider remains usable. If MongoDB fails readiness reports unavailable.

I measured performance with synthetic recipes and an injected 40 ms provider. The median warm cache path took 0.782 ms compared with 43.767 ms for misses locally. That isolates cache behaviour from model variability. I also checked query plans, ran a real-browser flow and tested the non-root container. For multiple replicas I would revisit process-local coordination and introduce shared limits before increasing traffic.

## Walkthrough

Start at frontend/src/App.jsx for session initialization, then Kitchen.jsx for generation and library state. Trace backend/src/app.js through routes/generation.routes.js, services/generation.js and services/provider.js. Compare the deterministic services/recommendation.service.js path. Finish with models/recipe.model.js, tests/advanced.test.js and scripts/benchmark.js.

### Trace one request

1. Registration hashes the password. Login checks it and issues a signed cookie. Middleware verifies the signature, issuer, audience and subject. Every private recipe query includes that subject.
2. Generation validates inputs, merges preferences and checks constraints. A versioned account key joins identical pending requests and checks Redis. A miss requests JSON from a free model. Every result goes through validation before caching.
3. A rejected first answer can trigger correction. Subscribers cancel independently. If Redis fails, generation still works. If MongoDB fails, readiness fails.
4. Saving inserts one document with ordered ingredient and instruction arrays. Owner-scoped indexes support favourites, stable pagination and prefix search.
5. When explaining a recommendation, show how coverage and missing items combine with time, cuisine and favourite bonuses. Describe the 100-recipe candidate bound before discussing scaling.

## Questions and answers

1. **Why MongoDB?** A recipe and its ordered ingredients and steps are commonly read together. A document allows one read and atomic content edits.
2. **When would SQL help?** Shared household memberships and ingredient-level nutrition joins would benefit from relational constraints.
3. **Why Redis?** TTL expiry and fast repeated reads reduce requests to a rate-limited provider. MongoDB remains the durable source for saved dishes.
4. **Why include the owner in cache keys?** Inputs and outputs can reveal private preferences. Per-account keys sacrifice some reuse for isolation.
5. **Why version the cache?** Prompt or schema changes can invalidate accepted results. A namespace bump lets the old keys expire.
6. **What gets canonicalized?** Ingredients and exclusions are lowercased, whitespace-normalized, deduplicated and sorted. Distinct quantities stay distinct.
7. **How does single-flight work?** The first caller stores a promise before yielding to other requests. Followers receive that promise. Finally removes it on either outcome.
8. **Can replicas duplicate work?** Yes. Consider a bounded Redis lease with ownership checks and rechecking the result cache, or accept occasional duplicates.
9. **How are credentials handled?** Bcrypt stores a salted hash at cost 12. A byte limit prevents silent truncation. Ordinary user queries omit the hash.
10. **How does authentication work?** Login signs a one-hour subject with issuer and audience. Middleware verifies HS256 and the expected claims before populating req.userId.
11. **Can logout revoke a stolen token?** Clearing the cookie only signs out that browser. Server-side session IDs or token versions could support revocation.
12. **How do you prevent cross-user reads?** Scope all queries by authenticated owner, including the original recipe used for modification. Missing and inaccessible IDs both yield 404.
13. **Why check Origin alongside CORS?** Browsers may send requests whose response is unreadable. The server rejects foreign origins on writes and uses Strict cookies.
14. **How do you mitigate prompt injection?** Accept constrained fields, separate the system message, disable tool use and validate outputs. Natural-language instructions can still influence generation.
15. **What happens on malformed JSON?** Reject the result before caching. A malformed first response can trigger a bounded correction. If that fails, keep the inputs and show an actionable message.
16. **Which errors retry?** Transient transport failures and selected HTTP statuses including 429 and 503. There are at most three attempts. A first timeout can retry within a 65-second deadline. A client cancellation stops that subscription.
17. **Why jitter?** Simultaneous failures can cause synchronized retries. Randomized delay spreads the next attempts.
18. **How is Retry-After handled?** Parse seconds or HTTP date. Use at least that delay within the short wait budget, otherwise surface the retry interval.
19. **What if Redis fails?** Reads and writes are best effort. Readiness indicates degradation and a miss can still reach the provider.
20. **What if MongoDB fails?** Readiness returns 503. The process liveness endpoint can still respond during an outage after startup.
21. **Why a database uniqueness constraint?** Concurrent read-before-insert checks race. A compound unique index serializes conflicting inserts at the database.
22. **Why include _id in sorting?** Save timestamps can tie. A unique secondary order makes pagination deterministic for an unchanged dataset.
23. **Why prefix search?** An escaped anchored expression over stored lowercase titles can use a compound index. Arbitrary substring search would cost more.
24. **How did you confirm index use?** executionStats reported 20 examined documents for 20 newest results and 11 for 11 prefix matches on a synthetic owner.
25. **How does matching avoid egg and eggplant confusion?** Compare normalized strings in a set. Explicit aliases handle supported plurals.
26. **What is ranking complexity?** Expected O(A + I + R log R) time and O(A + I + R) space for available items A, total ingredient entries I and recipes R with bounded strings.
27. **Why avoid embeddings?** Exact ingredient membership is explainable and inexpensive for a 100-recipe candidate window. Semantic similarity can introduce false matches.
28. **How would you reach 10,000 users?** First estimate active concurrency and requests per user. Profile pool saturation, bcrypt time, index size, provider quotas and cache hit ratio. Add shared limits, cursor pagination and replicas as measurements justify. Free inference limits constrain growth.
29. **What does the benchmark prove?** It measures local coordination and caching overhead under controlled inputs. It gives no guarantee about hosted throughput or real inference speed.
30. **How did you reduce JavaScript?** React lazy-loads authenticated screens. I report the Vite entry chunk separately from deferred JavaScript, fonts and images.
31. **How do you evaluate AI changes?** Run synthetic guard fixtures, then compare candidate prompts on a reviewed dataset for validity, ingredient coverage and dietary errors. Human review remains essential.
32. **What is the main consistency risk?** Two tabs updating the same recipe can lose changes. Add optimistic version checks before saving edits.
33. **What would you improve first?** Aggregate existing rejection codes without logging user input. Use that evidence to improve ingredient normalization and provider compatibility.

34. **How does Genie retrieve context?** It reads the authenticated user’s preferences and recent conversation, scopes the active recipe by owner and ranks recent saved recipes when relevant. The suggested saved-meals question bypasses the model.
35. **What prevents chat from mutating data?** The model returns validated text and an optional action from a fixed list. Confirmation generates a new draft. Saving it requires a separate authenticated request.
36. **How do you handle clear-versus-reply races?** A conditional write checks the conversation version. Clearing increments that version, so a delayed provider result cannot restore deleted turns.
37. **Why use two timeout limits?** Per-attempt timeouts let the free router choose a different provider. The overall deadline bounds retries. Shared requests use reference-counted cancellation.
38. **How are links revoked?** Remove the random token from the owned document. Future public lookups fail, but previously copied text remains outside the application’s control.
39. **How does the timer resume?** The browser stores an absolute deadline and a step index scoped to the account and recipe revision. Reopening derives remaining seconds from the current clock.

40. **Why can HTTP 200 still fail generation?** A successful response may contain malformed JSON or a recipe that misses the requested time, servings, diet or estimated nutrition. Validate before caching and give the user a specific adjustment when a correction fails.

## How to explain the evidence

- A local burst of 20 identical requests produced one simulated provider call. This demonstrates same-process deduplication for a shared key.
- The warm median measures local Redis and service overhead. The miss includes an injected 40 ms delay. Neither is a hosted model latency measurement.
- The 246.52 kB entry chunk compresses to 80.11 kB with gzip. Deferred routes and media add separate requests.
- The public readiness check confirms dependency connectivity at the time of the request. It does not establish availability over time.

[Reproduce the measurements](BENCHMARKS.md) · [Testing strategy](TESTING.md) · [Production deployment](DEPLOYMENT.md)
