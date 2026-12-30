# Recipe Genie architecture

The React client and Express API share one HTTPS origin in production. Express serves the Vite build and handles client routes after API and health routes. The API uses MongoDB for durable storage and uses a dedicated Render Key Value instance running Valkey as a disposable cache. The local stack uses Redis. Both use the same ioredis client. The Node process starts listening after database connection and model initialization.

## Data model and ownership

| Collection | Document contents | Relationships and constraints |
| --- | --- | --- |
| [Users](../backend/src/models/user.model.js) | Username, password hash, settings, conversation turns, chat version and timestamps | Unique normalized username. One user owns zero or more recipes. |
| [Recipes](../backend/src/models/recipe.model.js) | Owner ID, title, ordered ingredients and instructions, estimates, labels, favourite flag and timestamps | Each owner references a user ID. A sparse unique share token enables a public read-only projection. |

The application enforces the ownership relationship in queries. MongoDB does not enforce foreign keys. The API derives the owner from the verified session. An inaccessible recipe and a missing recipe both return 404 for a well-formed ID.


Users contain a normalized unique username, a bcrypt hash excluded from ordinary reads and a settings document validated at the route boundary. Only submitted settings fields are updated. Only current preference keys are returned or forwarded. Concurrent edits to one field use last-write-wins semantics.

Recipes contain owner, title, quantities as strings, ordered instructions, timestamps, favourite state and optional structured labels, time, servings and nutrition estimates. A partial unique compound index enforces owner plus a fingerprint of lowercased title, ingredients and steps. Ordering matters.

Owner plus createdAt and _id supports stable ordering. A second index adds favourite equality. Owner plus lowercased search and _id supports prefix lookup in title order. Recent-first search may need additional filtering or a sort. Lists omit instructions, internal keys and owner. Offsets can shift between requests if writes occur.

## Security boundaries

Registration uses bcrypt cost 12 and caps input at 72 bytes. Login compares a dummy hash for unknown users. HS256 verification pins issuer, audience and algorithm and checks the subject format. The one-hour cookie is HttpOnly and Strict, with Secure in production. Logout clears the browser cookie. A copied valid token lasts until expiry. Credentialed CORS permits the configured origin. Write requests reject foreign Origin values and cross-site fetch metadata. Non-browser clients can omit these headers and still require a valid session on private routes.

Helmet, a 32 KiB JSON limit, Zod allowlists and per-IP limits protect the API. Logs contain server-generated request IDs, method, status and duration. Request bodies, cookies, query strings and model content stay out of access logs. SIGTERM and SIGINT stop HTTP acceptance and disconnect Redis and Mongoose with a 20-second shutdown deadline.

## Generation and single-flight caching

The route accepts structured preferences or retrieves an owned recipe and a fixed modification action. Only recipe data and relevant preferences go to the provider. Do not enter private information. The server embeds a JSON schema in the system message and requests JSON mode. Instructions in ingredient text remain untrusted. There are no model tools or executable output.

The [generation service](../backend/src/services/generation.js) builds a cache key from a namespace, user ID and digest. A process-local map shares a promise across identical in-flight requests, including cache lookup. Keys use the v7 namespace, owner and SHA-256 of model plus canonical data. Ingredient and exclusion lists are trimmed, lowercased, deduplicated and sorted. Quantities remain meaningful. The map entry is removed in finally. Counters track hits, misses, joins and errors. Cache writes use a 300-second default TTL.

Cache read or validation failures fall through to inference. Write failures leave the result usable. The [subscriber helper](../backend/src/services/request.js) tracks active callers. Disconnecting one caller rejects its own subscription. The final departure aborts pending inference. This saves work within one process and does not coordinate across replicas.

## Provider reliability

The [provider adapter](../backend/src/services/provider.js) allows at most three attempts, 40 seconds per attempt with a 65-second total deadline and 1,800 recipe or 850 assistant output tokens. Selected HTTP errors and transport failures retry with jitter. Long Retry-After values are returned to the client. The first attempt requests JSON Schema output and optional reasoning off. A first timeout, malformed response or rejected recipe can trigger one corrective attempt through the free router in JSON mode. The retry retains the original constraints. Logs include a rejection code without the prompt or recipe contents.

Malformed, truncated and schema-invalid responses cannot be cached. Requested servings, time, explicit exclusions, some obvious dietary conflicts and ingredient overlap are checked. After normalization, whole ingredient words allow chicken to match chicken breast while keeping egg distinct from eggplant. Generated titles are limited to 100 characters and exclude parentheses to prevent repeated metadata. Saved records are unchanged. Cached results undergo the same checks.

## Ranking

Build the available set once. Normalize case, whitespace, common units, quantities, descriptors and aliases. Deduplicate recipe requirements. Exact comparisons keep egg distinct from eggplant. Ignore zero matches and incompatible dietary labels or exclusions. Use the latest 100 owned saves and return up to four, of which the generator shows three.

Coverage is matched unique items divided by required unique items. Points equal 100 times coverage minus up to ten missing items, plus four for favourites, five for preferred cuisine and six within the time budget. Ties use title then ID. The UI shows coverage and reasons separately. A curated lookup suggests substitutions without a model call.

With bounded string lengths, A available items, R recipes and I total required items, expected time is O(A + I + R log R) and space O(A + I + R) including explanations. The measured 100-item case makes a heap unnecessary today. A much larger candidate pool could justify an inverted index and top-k heap after profiling.

## Genie and retrieval

The API accepts a question and optional ingredient list, unsaved draft or owned recipe ID. It never accepts a user ID or arbitrary conversation history. For saved-meal and pantry questions it selects up to three relevant owner-scoped meals, falling back to compatible recent recipes. The exact suggested saved-meals question uses deterministic retrieval without inference.

Genie stores 24 exchanges on the user document, hidden from ordinary reads. It sends at most four truncated exchanges matching the current title and recipe fingerprint plus a preview of at most 20 ingredients and 15 steps and preferences. The provider rejects requests above 16,000 input bytes. A version check prevents a late response from restoring cleared history. Model text is rendered as text. A suggested variation needs confirmation and produces an unsaved draft. No model tool can write a recipe or settings.

## Sharing and local state

The browser stores cooking progress by account and recipe revision. Timers store an absolute deadline. Closing the page stops notifications. Deleting a saved recipe does not clear the account’s conversation history.

Share tokens are random 192-bit bearer links. Only an authenticated owner can issue, rotate or revoke one. The public response uses an explicit projection. Anyone holding the URL sees current recipe contents, including personal information a user types into those fields. Revocation cannot retract copies. Do not paste links into public bug reports.

## Nutrition and dietary limits

Diet and allergy checks use English token rules that can miss compound ingredients and regional names. Library filters use labels. Ranked matches additionally screen ingredient text. Always verify allergens independently.

The request check rejects a calorie cap below four times the grams of protein requested per serving, using the [USDA energy conversion](https://www.nal.usda.gov/programs/fnic). It also flags cases where every supplied ingredient conflicts with the current restrictions. These checks cannot establish nutritional feasibility in general. For example, 30 g of protein requires about 120 kcal from protein alone. Other ingredients may add more energy.

The server checks requested protein and calorie limits against the model's per-serving estimates. Missing required estimates, inconsistent values and out-of-range results cannot enter the cache. Meeting an estimated target does not verify nutrition or allergen safety. The app never adjusts the numbers to make a recipe pass.
