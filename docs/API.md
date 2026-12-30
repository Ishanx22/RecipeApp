# Recipe Genie API

[OpenAPI 3.1 specification](openapi.json) · [Architecture](ARCHITECTURE.md)

The [live application](https://recipegenie-uet4.onrender.com/) serves the API on the same HTTPS origin. Send JSON request bodies. Use the session cookie returned by registration or login. Errors have an error string and may include a field. Every request has an X-Request-Id response header. Global API allowance is 180 requests per minute per IP. Login and register share 20 attempts per 15 minutes. Generation and modifications share another 20 per 15 minutes.

| Method and path | Input and result |
| --- | --- |
| GET /health | Public process liveness |
| GET /health/ready | MongoDB unavailable returns 503. Render Key Value unavailable returns 200 degraded |
| POST /api/auth/register | username and password, returns 201 user and cookie |
| POST /api/auth/login | Same fields, returns 200 user and cookie |
| POST /api/auth/logout | Clears cookie |
| GET /api/auth/me | Current user with settings. With ?optional=1 and no session cookie, returns user null |
| PATCH /api/auth/me | Partial settings. Returns updated user |
| POST /api/generate | Ingredient array and optional constraints. Returns recipe and cached |
| POST /api/generate/draft | Strict draft recipe, action, optional preferences and servings. Returns a separate draft |
| POST /api/generate/:id | Owned source, action, optional preferences and servings. Returns unsaved variation |
| POST /api/recipes | Recipe object. Returns 201 with recipe including _id |
| GET /api/recipes | page 1–1000, limit 1–50, q title prefix, favorite=true, diet, ingredient, minutes, difficulty, cuisine, sort recent/oldest/title. Returns recipes, total, page, limit |
| GET /api/recipes/:id | Full owned recipe |
| PATCH /api/recipes/:id | Full recipe content or only favorite boolean |
| DELETE /api/recipes/:id | 204 on success |
| POST /api/recipes/recommendations | ingredients array and optional overrides. Returns up to four recommendations with recipe, match, reasons, points and substitutions |
| GET /api/assistant | Current account’s last 24 question and answer pairs |
| POST /api/assistant | question (1–600 characters), optional recipeId or draft, pantry (current ingredients), servings and preferences. Returns a turn with context, answer, optional revision and optional suggested action. 15 requests per account per 15 minutes |
| DELETE /api/assistant | Clear the conversation and invalidate in-flight writes, 204 |
| POST /api/share/:id | Owner only. Send enabled true to issue a new link or false to revoke. Returns share token or null |
| GET /api/share/:token | Public read-only projection. Unknown or revoked links return 404 |

Except for public share reads, all kitchen endpoints and profile writes require authentication. The optional session probe accepts an absent cookie and returns a null user. Usernames contain 3–32 letters, digits or underscores. Registration needs at least ten password characters and at most 72 UTF-8 bytes.

## Generation example

```json
{"ingredients":["rice","tomato"],"diet":"Vegan","cuisine":"Indian","minutes":30,"servings":2,"difficulty":"Easy","exclude":["peanuts"],"calories":600,"protein":15}
```

Send the example to `POST /api/generate` after signing in. A successful response includes a recipe draft and a `cached` boolean. Saving requires a separate `POST /api/recipes` with the recipe content.

Use 1–20 ingredients. Modification actions are Higher protein, Vegetarian, Vegan, Quicker, Budget friendly and Resize. Resize requires servings. Settings accept the optional generation constraints including goal, allergies and proteins. Send null for optional profile nutrition targets to clear them.

Recipe input requires title, ingredients and instructions. Both arrays contain 1–50 strings. Optional fields are minutes, servings, difficulty, diet, cuisine, calories and protein. See [schemas](../backend/src/schemas/recipe.js) for enums and ranges.

Common statuses include 400 validation, 401 expired or absent session, 403 origin failure, 404 missing or inaccessible record, 409 duplicate, 413 size limit, 422 constraint conflict or missed target, 429 throttled, 502 provider or output failure, 503 missing configuration and 504 timeout.

Regenerate the request specification with `node backend/scripts/openapi.js`. Runtime refinements such as the bcrypt byte limit still apply.

Generation errors can include a code. An immediate 422 with nutrition_conflict or ingredient_conflict needs a change to the request. After a generation attempt, diet, ingredients, time, servings, protein and calories identify the failed check. A missed target does not prove a recipe is impossible. A 502 with invalid_output means the response could not be verified. A 504 means the time limit expired.

## Preferences

Any means no preference. Diet accepts Any, Omnivore, Vegetarian, Vegan, Eggetarian, Pescatarian or Jain. Protein choices include Tofu, Lentils, Chickpeas, Paneer, Chicken, Eggs, Fish, Seafood, Mutton and Other meats. The server drops incompatible choices. Use allergies and exclude arrays for foods to avoid. A profile PATCH updates only supplied fields. Generation overrides never change the profile.

Public URLs use /share/:token in the SPA. Keep tokens private until intentionally shared. A recipe edit changes the public view. A suggested action requires a separate generation request and a subsequent save to persist.
