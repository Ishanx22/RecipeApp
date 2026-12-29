# Architecture and failure modes

## Data ownership

Users contain a normalized unique username, a bcrypt hash excluded from ordinary reads and a settings document validated at the route boundary. Only submitted settings fields are updated. Pantry, shopping and plan arrays are bounded at 20, 150 and 60 respectively. Two writes to the same list can overwrite each other.

Recipes contain owner, title, quantities as strings, ordered instructions, timestamps, favourite state and optional structured labels, time, servings and nutrition estimates. A partial unique compound index enforces owner plus a fingerprint of lowercased title, ingredients and steps. Ordering matters. The backfill leaves older identical copies without a fingerprint when the index reports a collision. Review invalid counts before retiring legacy data.

Owner plus createdAt and _id supports stable ordering. A second index adds favourite equality. Owner plus lowercased search and _id supports prefix lookup in title order. Recent-first search may need additional filtering or a sort. Lists omit instructions, internal keys and owner. Offsets can shift between requests if writes occur.

## Security boundaries

Registration uses bcrypt cost 12 and caps input at 72 bytes. Login compares a dummy hash for unknown users. HS256 verification pins issuer, audience and algorithm and checks the subject format. The one-hour cookie is HttpOnly and Strict, with Secure in production. Logout clears the browser cookie. A copied valid token lasts until expiry. Credentialed CORS permits the configured origin. Write requests reject foreign Origin values and cross-site fetch metadata. Non-browser clients can omit these headers and still require a valid session on private routes.

Helmet, a 32 KiB JSON limit, Zod allowlists and per-IP limits protect the API. Logs contain server-generated request IDs, method, status and duration. Request bodies, cookies, query strings and model content stay out of access logs. SIGTERM and SIGINT stop HTTP acceptance and disconnect Redis and Mongoose with a 20-second shutdown deadline.

## Generation

The route accepts structured preferences or retrieves an owned recipe and a fixed modification action. Only recipe data and relevant preferences go to the provider. Do not enter private information. The server embeds a JSON schema in the system message and requests JSON mode. Instructions in ingredient text remain untrusted. There are no model tools or executable output.

A process-local map shares a promise across identical in-flight requests, including cache lookup. Keys use the v5 namespace, owner and SHA-256 of model plus canonical data. Ingredient and exclusion lists are trimmed, lowercased, deduplicated and sorted. Quantities remain meaningful. The map entry is removed in finally. Counters track hits, misses, joins and errors. Cache writes use a 300-second default TTL.

The provider allows at most three attempts, 15 seconds per attempt and 1,800 output tokens. Selected HTTP errors and transport failures retry with jitter. Long Retry-After values are returned to the client. Aborts and invalid output fail immediately. Malformed, truncated and schema-invalid responses cannot be cached. Requested servings, time, explicit exclusions, some obvious dietary conflicts and pantry overlap for requests specifying servings are checked. Calories, protein, affordability and cuisine remain model judgements. Cached results undergo the same checks.

## Ranking

Build the available set once. Normalize case, whitespace, common units, quantities, descriptors and aliases. Deduplicate recipe requirements. Exact comparisons keep egg distinct from eggplant. Ignore zero matches and incompatible dietary labels or exclusions. Use the latest 100 owned saves and return five.

Coverage is matched unique items divided by required unique items. Points equal 100 times coverage minus up to ten missing items, plus four for favourites, five for preferred cuisine and six within the time budget. Ties use title then ID. The UI shows coverage and reasons separately. A curated lookup suggests substitutions without a model call.

With bounded string lengths, A available items, R recipes and I total required items, expected time is O(A + I + R log R) and space O(A + I + R) including explanations. The measured 100-item case makes a heap unnecessary today. A much larger candidate pool could justify an inverted index and top-k heap after profiling.
