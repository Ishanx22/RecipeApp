import { writeFileSync } from "node:fs";
import { z } from "zod";
import { registerSchema, loginSchema } from "../src/schemas/auth.schema.js";
import {
  settings,
  assistantInput,
  recipe,
  generateInput,
  modification,
  query,
} from "../src/schemas/recipe.js";

const paths = {};
const schema = (type) => {
  const result = z.toJSONSchema(type, { io: "input" });
  delete result.$schema;
  return result;
};
function route(method, path, summary, body, status = 200, publicRoute = false) {
  const parameters = [];
  if (path.includes("{token}"))
    parameters.push({
      in: "path",
      name: "token",
      required: true,
      schema: { type: "string", pattern: "^[a-f0-9]{48}$" },
    });
  if (path.includes("{id}"))
    parameters.push({
      in: "path",
      name: "id",
      required: true,
      schema: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
    });
  if (path === "/api/recipes" && method === "get")
    for (const [name, field] of Object.entries(schema(query).properties))
      parameters.push({ name, in: "query", schema: field });
  const optionalSession = path === "/api/auth/me" && method === "get";
  if (optionalSession)
    parameters.push({
      name: "optional",
      in: "query",
      schema: { type: "string", enum: ["1"] },
      description: "Allow an absent cookie and return a null user.",
    });
  paths[path] ??= {};
  paths[path][method] = {
    summary,
    parameters,
    security: publicRoute
      ? []
      : optionalSession
        ? [{ session: [] }, {}]
        : [{ session: [] }],
    responses: {
      [status]: { description: summary },
      ...(path.startsWith("/api/generate")
        ? {
            422: {
              description:
                "The request conflicts or a generated recipe missed a constraint.",
            },
            429: { description: "Request limit reached." },
            502: {
              description:
                "Generation failed or the result could not be validated.",
            },
            504: { description: "Generation deadline expired." },
          }
        : {}),
      default: { description: "Error envelope described in API.md" },
    },
    ...(body
      ? {
          requestBody: {
            required: true,
            content: { "application/json": { schema: schema(body) } },
          },
        }
      : {}),
  };
}
route("get", "/health", "Liveness", null, 200, true);
route("get", "/health/ready", "Dependency readiness", null, 200, true);
route(
  "post",
  "/api/auth/register",
  "Create account and session",
  registerSchema,
  201,
  true,
);
route("post", "/api/auth/login", "Start session", loginSchema, 200, true);
route("post", "/api/auth/logout", "Clear cookie", null, 200, true);
route("get", "/api/auth/me", "Current user");
route("patch", "/api/auth/me", "Update kitchen settings", settings);
route("post", "/api/generate", "Generate a recipe", generateInput);
route(
  "post",
  "/api/generate/draft",
  "Generate a variation of an unsaved recipe",
  modification.safeExtend({ draft: recipe }),
);
route("post", "/api/generate/{id}", "Generate a variation", modification);
route("post", "/api/recipes", "Save recipe", recipe, 201);
route("get", "/api/recipes", "List owned recipes");
route("get", "/api/recipes/{id}", "Read recipe");
route(
  "patch",
  "/api/recipes/{id}",
  "Edit recipe or toggle favourite",
  z.union([recipe, z.strictObject({ favorite: z.boolean() })]),
);
route("delete", "/api/recipes/{id}", "Delete recipe", null, 204);
route(
  "post",
  "/api/recipes/recommendations",
  "Rank saved recipes",
  z.strictObject({
    overrides: settings.optional(),
    ingredients: z.array(z.string().min(1).max(300)).min(1).max(20),
  }),
);
route("get", "/api/assistant", "Load conversation");
route("post", "/api/assistant", "Ask Genie", assistantInput);
route("delete", "/api/assistant", "Clear conversation", null, 204);
route(
  "post",
  "/api/share/{id}",
  "Create or revoke a link",
  z.strictObject({ enabled: z.boolean() }),
);
route("get", "/api/share/{token}", "Public read-only recipe", null, 200, true);
const spec = {
  openapi: "3.1.0",
  info: {
    title: "Recipe Genie",
    version: "1.0.0",
    description:
      "Cookie-authenticated cooking API. Use the same origin for browser requests.",
  },
  components: {
    securitySchemes: {
      session: { type: "apiKey", in: "cookie", name: "rg_session" },
    },
  },
  paths,
};
writeFileSync(
  new URL("../../docs/openapi.json", import.meta.url),
  JSON.stringify(spec, null, 2) + "\n",
);
