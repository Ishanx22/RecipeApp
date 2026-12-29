import { redis } from "../config/redis.js";
import { z } from "zod";
import { normalize } from "./recommendation.service.js";

// Only these culinary terms can leave our server. Never forward raw titles or ingredients.
const vocabulary = new Set(
  "aloo gobi apple avocado bacon banana basil bean beef biryani bread broccoli brownie burger butter cake carrot cauliflower cheese chicken chickpea chilli chocolate coconut cookie corn cream curry dal dosa dumpling egg eggs fish fried garlic ginger grilled honey ice idli keema lamb lemon lentil masala mushroom mutton naan noodle noodles oats omelette omelet onion pancake paneer pasta peas pepper pilaf pizza potato prawn pulao ramen rice risotto roti salad salmon sandwich seafood shrimp soup spaghetti spinach steak stew taco tikka toast tofu tomato tuna vegetable waffle wrap yogurt ziti macaroni pesto mozzarella cinnamon porridge biryani turmeric mango smoothie cheesecake chocolate tart palak chana matar paratha rajma khichdi curry sushi".split(
    " ",
  ),
);
const words = (s) => s.toLowerCase().match(/[a-z]+/g) ?? [];
export function description({ title, ingredients }) {
  const main = words(title).filter((w) => vocabulary.has(w));
  const extras = ingredients
    .slice(0, 5)
    .flatMap((v) => words(normalize(v)))
    .filter((w) => vocabulary.has(w));
  return [...new Set([...main, ...extras])].slice(
    0,
    Math.max(2, Math.min(4, main.length)),
  );
}
const validThumb = (url) =>
  /^https:\/\/(?:thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/thumb\/[^?#]+\.jpe?g(?:\?.*)?$/i.test(
    url,
  );
export function selectPhoto(terms, pages) {
  let best = null,
    score = 0;
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    const license =
      page.license === "cc0"
        ? "CC0"
        : info?.extmetadata?.LicenseShortName?.value;
    const open = page.license === "cc0" && /^[0-9a-f-]{36}$/.test(page.id);
    if (!page.title) continue;
    if (
      open
        ? page.width < 360 || page.height < 230
        : !validThumb(info?.thumburl) ||
          !/^CC0(?: 1.0)?$/.test(license) ||
          info.thumbwidth < 360 ||
          info.thumbheight < 230
    )
      continue;
    const name = page.title.replace(/^File:/, "").replace(/\.jpe?g$/i, "");
    const tokens = new Set(words(name));
    if (
      /logo|drawing|menu|packaging|advertisement|signboard|ingredients|recipe book|poster/i.test(
        name,
      )
    )
      continue;
    if (
      [
        "chicken",
        "pork",
        "beef",
        "ham",
        "fish",
        "bacon",
        "lamb",
        "mutton",
        "salmon",
        "shrimp",
      ].some((t) => tokens.has(t) && !terms.includes(t))
    )
      continue;
    const matches = terms.filter((t) => tokens.has(t)).length;
    if (matches < Math.min(2, terms.length)) continue;
    const rank =
      matches * 10 +
      Math.min(
        2,
        open
          ? (page.width || 1) / (page.height || 1)
          : info.thumbwidth / info.thumbheight,
      ) -
      tokens.size * 0.1;
    if (rank > score) {
      score = rank;
      best = open
        ? {
            title: name.slice(0, 150),
            license,
            source: "https://openverse.org/image/" + page.id,
            url: "https://api.openverse.org/v1/images/" + page.id + "/thumb/",
          }
        : {
            title: name.slice(0, 150),
            source:
              "https://commons.wikimedia.org/wiki/" +
              encodeURIComponent(page.title),
            license,
            url: info.thumburl,
          };
    }
  }
  return best;
}
async function fetchPhoto(terms, send) {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: terms.join(" ") + " filetype:bitmap",
    gsrnamespace: "6",
    gsrlimit: "8",
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: "800",
    iiextmetadatafilter: "LicenseShortName|Artist|LicenseUrl",
  });
  const opts = {
    signal: AbortSignal.timeout(8000),
    redirect: "error",
    headers: {
      "User-Agent": "RecipeGenie/2.1 (https://github.com/Ishanx22/RecipeApp)",
    },
  };
  const result = await send(
    "https://commons.wikimedia.org/w/api.php?" + params,
    opts,
  );
  if (!result.ok) return null;
  let pick = selectPhoto(
    terms,
    Object.values((await result.json()).query?.pages ?? {}),
  );
  if (!pick) {
    const params = new URLSearchParams({
      q: terms.join(" "),
      license: "cc0",
      page_size: "10",
    });
    const backup = await send(
      "https://api.openverse.org/v1/images/?" + params,
      opts,
    );
    if (!backup.ok) return null;
    pick = selectPhoto(terms, (await backup.json()).results ?? []);
  }
  if (!pick) return null;
  const { url, ...credit } = pick;
  const img = await send(url, opts);
  if (
    !img.ok ||
    img.headers.get("content-type")?.split(";")[0] !== "image/jpeg"
  )
    return null;
  let size = 0;
  const chunks = [];
  for await (const chunk of img.body) {
    size += chunk.length;
    if (size > 320000) return null;
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  if (bytes[0] !== 255 || bytes[1] !== 216) return null;
  return {
    ...credit,
    src: "data:image/jpeg;base64," + bytes.toString("base64"),
  };
}
const cached = z
  .object({
    src: z.string().startsWith("data:image/jpeg;base64,").max(430000),
    license: z.string().startsWith("CC0"),
    title: z.string().max(150),
    source: z.union([
      z.string().startsWith("https://commons.wikimedia.org/wiki/"),
      z.string().startsWith("https://openverse.org/image/"),
    ]),
  })
  .nullable();
export function photoService(cache = redis, send = fetch) {
  const pending = new Map();
  async function lookup(key, terms) {
    try {
      const hit = await cache.get(key);
      if (hit) return cached.parse(JSON.parse(hit));
    } catch {
      /* optional cache */
    }
    const photo = await fetchPhoto(terms, send).catch(() => null);
    try {
      await cache.set(key, JSON.stringify(photo), "EX", photo ? 86400 : 900);
    } catch {
      /* a photo can still be displayed */
    }
    return photo;
  }
  return function find(input) {
    const terms = description(input);
    if (!terms.length) return Promise.resolve(null);
    const key = "rg:commons:v1:" + terms.join("-");
    if (!pending.has(key))
      pending.set(
        key,
        lookup(key, terms).finally(() => pending.delete(key)),
      );
    return pending.get(key);
  };
}
export const findPhoto = photoService();
