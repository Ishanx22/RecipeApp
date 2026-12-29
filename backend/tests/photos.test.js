import { test } from "node:test";
import assert from "node:assert/strict";
import {
  description,
  selectPhoto,
  photoService,
} from "../src/services/photos.js";
import { preferences } from "../src/schemas/recipe.js";
const recipe = {
  title: "A private note • chicken tikka rice",
  ingredients: ["1 cup rice"],
};
const url =
  "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Tikka.jpg/800px-Tikka.jpg?width=800";
const file = (title, license = "CC0", thumburl = url) => ({
  title: "File:" + title + ".jpg",
  imageinfo: [
    {
      thumburl,
      thumbwidth: 800,
      thumbheight: 500,
      extmetadata: { LicenseShortName: { value: license } },
    },
  ],
});
test("photo query uses only culinary terms and selects the closest licensed result", () => {
  const terms = description(recipe);
  assert.deepEqual(terms, ["chicken", "tikka", "rice"]);
  assert.equal(
    selectPhoto(terms, [file("chicken tikka"), file("chicken tikka rice")])
      .title,
    "chicken tikka rice",
  );
  assert.equal(
    selectPhoto(terms, [
      file("chicken tikka rice", "CC BY"),
      file("chicken tikka rice", "CC0", "https://invalid.test/img.jpg"),
      file("rice bowl"),
    ]),
    null,
  );
});
test("photo search shares pending requests, caches JPEG bytes and handles failures", async () => {
  const map = new Map();
  const cache = { get: (k) => map.get(k), set: (k, v) => map.set(k, v) };
  let calls = 0;
  const find = photoService(cache, async (target) => {
    calls++;
    return target === url
      ? new Response(Uint8Array.from([255, 216, 255, 217]), {
          headers: { "content-type": "image/jpeg" },
        })
      : Response.json({ query: { pages: [file("chicken tikka rice")] } });
  });
  const [one, two] = await Promise.all([find(recipe), find(recipe)]);
  assert.ok(one.src.startsWith("data:image/jpeg;"));
  assert.deepEqual(one, two);
  assert.deepEqual(await find(recipe), one);
  assert.equal(calls, 2);
  assert.equal(
    await photoService({}, async () => {
      throw Error();
    })(recipe),
    null,
  );
  assert.equal(
    await photoService(
      {},
      async () => new Response(null, { status: 429 }),
    )(recipe),
    null,
  );
});
test("profile compatibility hides discontinued fields and incompatible proteins", () => {
  assert.deepEqual(
    preferences({
      diet: "Vegan",
      proteins: ["Chicken", "Lentils", "Paneer"],
      plan: [{}],
      pantry: ["rice"],
    }),
    { diet: "Vegan", proteins: ["Lentils"] },
  );
  assert.deepEqual(
    preferences({ diet: "Pescatarian", proteins: ["Fish", "Mutton"] }).proteins,
    ["Fish"],
  );
});
