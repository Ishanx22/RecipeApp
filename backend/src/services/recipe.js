import { createHash } from "node:crypto";
import { recipe } from "../schemas/recipe.js";
export function fields(body) {
  const data = recipe.parse(body);
  const search = data.title.toLowerCase();
  const fingerprint = createHash("sha256")
    .update(
      JSON.stringify([
        search,
        data.ingredients,
        data.instructions,
      ]).toLowerCase(),
    )
    .digest("hex");
  return { ...data, search, fingerprint };
}
