import { useEffect, useState, useRef } from "react";
import { api } from "./api";
const photos = [
  [/tikka.*rice|rice.*tikka/, "rice"],
  [/omelet|frittata|shakshuka|\beggs?\b/, "eggs"],
  [/cheese toast|sandwich|panini|grilled cheese/, "sandwich"],
  [/biryani|tikka|masala|paneer|curry|korma|dal\b/, "curry"],
  [/pasta|penne|spaghetti|macaroni|linguine|fusilli/, "pasta"],
  [/pizza|flatbread/, "pizza"],
  [/noodle|ramen|\bpho\b/, "noodles"],
  [/rice|pilaf|pulao|risotto/, "rice"],
  [/soup|stew|broth/, "soup"],
  [/fish|salmon|tuna|shrimp/, "fish"],
  [/chocolate|dessert|waffle|brownie|cake|cookie|sweet|ice cream/, "sweet"],
  [/beef|steak|lamb|pork/, "meat"],
  [/chicken|turkey|roast/, "hero"],
  [/salad|greens|veggie/, "salad"],
  [/toast|breakfast|avocado/, "toast"],
];
function category(item) {
  for (const text of [item.title, item.ingredients.join(" ")])
    for (const [pattern, file] of photos)
      if (pattern.test(text.toLowerCase()))
        return file === "salad" ? "/salad.webp" : "/dishes/" + file + ".webp";
  return "/bowl.webp";
}
export default function Photo({ item, local = false, compact = false }) {
  const ref = useRef();
  const [result, set] = useState();
  const payload = JSON.stringify({
    title: item.title,
    ingredients: item.ingredients,
  });
  useEffect(() => {
    if (local) return;
    const c = new AbortController();
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        api("photos", "POST", JSON.parse(payload), c.signal)
          .then(({ photo }) => {
            if (!c.signal.aborted && photo?.src) set({ photo, payload });
          })
          .catch(() => {});
      },
      { rootMargin: "100px" },
    );
    observer.observe(ref.current);
    return () => {
      c.abort();
      observer.disconnect();
    };
  }, [payload, local]);
  const photo = result?.payload === payload ? result.photo : null;
  return (
    <figure className="dish" ref={ref}>
      <img
        src={photo?.src || category(item)}
        alt={"Illustrative photograph for " + item.title}
        loading={compact ? "lazy" : "eager"}
        decoding="async"
        onError={(e) => {
          if (photo) set(null);
          else if (!e.currentTarget.src.endsWith("/bowl.webp"))
            e.currentTarget.src = "/bowl.webp";
        }}
      />
      <figcaption>
        {photo ? (
          <a
            href={photo.source}
            target="_blank"
            rel="noreferrer"
            title={photo.title}
          >
            Related photo · {photo.license} ↗
          </a>
        ) : (
          "Category photo"
        )}
      </figcaption>
    </figure>
  );
}
