import { useEffect, useRef, useState } from "react";
import { useLocation, Link, Navigate } from "react-router-dom";
import {
  Heart,
  Trash2,
  Printer,
  Copy,
  X,
  Plus,
  Sparkles,
  Clock,
  ShoppingBasket,
  CalendarPlus,
} from "lucide-react";
import { api, scale, split } from "./api";
import { Dates, Reminders, Plan, Cook, Sharing, Dashboard } from "./Tools";
import Genie from "./Genie";
import { combine } from "./shopping";
const diets = [
  "Any",
  "Vegetarian",
  "Omnivore",
  "Vegan",
  "Eggetarian",
  "Pescatarian",
  "Jain",
];
const label = (v) =>
  v === "Any"
    ? "No preference"
    : v === "Omnivore"
      ? "Non-vegetarian / Omnivore"
      : v;

const options = {
  diet: diets,
  goal: [
    "Any",
    "High protein",
    "Low carbohydrate",
    "High fibre",
    "Balanced",
    "Low fat",
  ],
  cuisine: [
    "Any",
    "Indian",
    "Italian",
    "Mexican",
    "Thai",
    "Chinese",
    "Mediterranean",
    "Japanese",
    "American",
  ],
  difficulty: ["Any", "Easy", "Intermediate", "Advanced"],
};
const numbers = {
  minutes: ["Time limit (min)", 720, 30],
  servings: ["Servings", 24, 2],
  calories: ["Max kcal / person", 5000],
  protein: ["Min protein (g) / person", 500],
};
function Preferences({ settings: s }) {
  const [choices, choose] = useState(s);
  return (
    <div className="fields">
      {Object.entries(options).map(([key, values]) => (
        <label key={key}>
          {key === "goal" ? "Nutrition goal" : key}
          <select
            name={key}
            value={choices[key] || "Any"}
            onChange={(e) => choose({ ...choices, [key]: e.target.value })}
          >
            {values.map((v) => (
              <option value={v} key={v}>
                {label(v)}
              </option>
            ))}
          </select>
        </label>
      ))}
      {Object.entries(numbers).map(([key, [name, max, d]]) => (
        <label key={key}>
          {name}
          <input
            type="number"
            min="1"
            max={max}
            name={key}
            required={!!d}
            defaultValue={s[key] || d}
            placeholder="Optional"
          />
        </label>
      ))}
      <label>
        Exclude
        <input
          name="exclude"
          defaultValue={s.exclude?.join(", ")}
          placeholder="Peanuts, milk"
        />
      </label>
      <label>
        Allergies
        <input
          name="allergies"
          defaultValue={s.allergies?.join(", ")}
          placeholder="Sesame, shellfish"
        />
      </label>
      <fieldset className="proteins">
        <legend>Preferred proteins · optional</legend>
        {["Chicken", "Eggs", "Fish", "Seafood", "Mutton", "Other meats"].map(
          (x) => (
            <label key={x}>
              <input
                type="checkbox"
                name="proteins"
                value={x}
                defaultChecked={s.proteins?.includes(x)}
              />
              {x}
            </label>
          ),
        )}
      </fieldset>
    </div>
  );
}
function preferences(form) {
  const data = Object.fromEntries(new FormData(form));
  for (const key in numbers)
    if (data[key]) data[key] = Number(data[key]);
    else delete data[key];
  data.allergies = split(data.allergies);
  data.proteins = new FormData(form).getAll("proteins");
  data.exclude = split(data.exclude);
  return data;
}
function Create({ draft, setDraft, s, run, save, open, busy, ...props }) {
  const [items, set] = useState(() => (draft ? split(draft) : s.pantry || [])),
    [input, type] = useState(""),
    [snapshot, match] = useState();
  const [expiry, setExpiry] = useState(s.expiry || []);
  const matches =
    snapshot?.version === props.version ? snapshot?.rows : undefined;
  const current = split([...items, input].join(","));
  function change(next) {
    set(next);
    type("");
    setDraft(next.join(", "));
    match(undefined);
  }
  function submit(e) {
    e.preventDefault();
    const data = preferences(e.currentTarget);
    change(current);
    props.generate(async (signal) =>
      open(
        (
          await api(
            "generate",
            "POST",
            { ...data, ingredients: current },
            signal,
          )
        ).recipe,
      ),
    );
  }
  return (
    <>
      <small>Recipe studio</small>
      <h2>What’s on hand?</h2>
      <div className="workspace">
        <form className="panel" onSubmit={submit}>
          <label>
            Ingredients · up to 20
            <input
              value={input}
              maxLength={300}
              onChange={(e) => {
                type(e.target.value);
                match(undefined);
              }}
              onKeyDown={(e) => {
                if (["Enter", ","].includes(e.key)) {
                  e.preventDefault();
                  change(current);
                }
              }}
              placeholder="Type an ingredient and press Enter"
            />
          </label>
          <div className="row">
            <button
              className="soft"
              disabled={!input.trim()}
              type="button"
              onClick={() => change(current)}
            >
              <Plus />
              Add
            </button>
            {items.map((v) => (
              <button
                type="button"
                className="chip"
                key={v}
                onClick={(e) => {
                  const button = e.currentTarget;
                  button.classList.add("leaving");
                  setTimeout(() => {
                    set((prev) => prev.filter((x) => x !== v));
                    setDraft(items.filter((x) => x !== v).join(", "));
                    match(undefined);
                  }, 140);
                }}
              >
                {v}
                <X />
              </button>
            ))}
          </div>
          <div className="row">
            <button
              type="button"
              className="link"
              onClick={() => {
                change(current);
                run(() =>
                  save({
                    pantry: current,
                    expiry: expiry.filter((x) => current.includes(x.item)),
                  }),
                );
              }}
            >
              Save pantry
            </button>
            <button
              type="button"
              className="link"
              onClick={() => change(s.pantry || [])}
            >
              Load pantry
            </button>
            <button type="button" className="link" onClick={() => change([])}>
              Clear
            </button>
          </div>
          <Dates items={current} expiry={expiry} setExpiry={setExpiry} />
          <hr />
          <Preferences settings={s} />
          <p>
            AI can make mistakes. Check ingredients, allergens and cooking
            instructions before use.
          </p>
          <button disabled={!current.length || current.length > 20}>
            <Sparkles />
            {busy ? "Working…" : "Generate recipe"}
          </button>
        </form>
        <aside>
          <img src="/kitchen.webp" alt="Prepared vegetables and herbs" />
          <Reminders s={s} />
          <h3>From your library</h3>
          <p>
            Rank your latest 100 recipes by pantry coverage, time and
            preferences saved in your profile.
          </p>
          <button
            className="soft"
            disabled={!current.length || current.length > 20}
            onClick={() =>
              run(async () => {
                change(current);
                match({
                  version: props.version,
                  rows: (
                    await api("recipes/recommendations", "POST", {
                      ingredients: current,
                    })
                  ).recommendations,
                });
              })
            }
          >
            Find matches
          </button>
          {matches?.length === 0 && (
            <p>No matches yet. Save a recipe or try different ingredients.</p>
          )}
          {matches?.map((m) => (
            <Card
              key={m.recipe._id}
              {...props}
              run={run}
              item={m.recipe}
              result={m}
            />
          ))}
        </aside>
      </div>
    </>
  );
}
function Card({ item: r, result, detail, remove, favorite, shopping }) {
  const m = result?.match;
  return (
    <article className="panel card">
      <div className="row">
        <small>
          {m
            ? Math.round(m.score * 100) + "% match"
            : r.cuisine && r.cuisine !== "Any"
              ? r.cuisine
              : "Saved recipe"}
        </small>
        <button
          className="link"
          aria-label="Favourite"
          aria-pressed={!!r.favorite}
          onClick={() => favorite(r)}
        >
          <Heart fill={r.favorite ? "currentColor" : "none"} />
        </button>
        <button className="link" aria-label="Delete" onClick={() => remove(r)}>
          <Trash2 />
        </button>
      </div>
      <h3>
        <button className="title" onClick={() => detail(r)}>
          {r.title}
        </button>
      </h3>
      {r.minutes && (
        <span>
          <Clock /> {r.minutes} min ·{" "}
        </span>
      )}
      {r.ingredients.length} ingredients
      {m ? (
        <>
          <p>{result.reasons.join(" · ")}</p>Available · {m.matched.join(", ")}
          {!!m.missing.length && (
            <>
              <p>Missing · {m.missing.join(", ")}</p>
              {result.substitutions.map((v) => (
                <p key={v}>{v}</p>
              ))}
              <button className="soft" onClick={() => shopping(m.missing)}>
                Add missing items
              </button>
            </>
          )}
        </>
      ) : (
        <p>{r.ingredients.slice(0, 3).join(" · ")}</p>
      )}
    </article>
  );
}
function Library(props) {
  const [q, search] = useState(""),
    [filters, setFilters] = useState({}),
    [sort, order] = useState("recent"),
    [fav, filter] = useState(false),
    [diet, choose] = useState("Any"),
    [page, go] = useState(1),
    [data, set] = useState(),
    [error, fail] = useState("");
  const params = new URLSearchParams({
    page,
    sort,
    limit: 9,
    ...Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v && v !== "Any"),
    ),
    diet,
    ...(q.trim() ? { q: q.trim() } : {}),
    ...(fav ? { favorite: true } : {}),
  }).toString();
  useEffect(() => {
    const c = new AbortController();
    const timer = setTimeout(
      () =>
        api("recipes?" + params, "GET", undefined, c.signal)
          .then((r) => {
            if (!r.recipes.length && page > 1) go(page - 1);
            set({ ...r, params });
            fail("");
          })
          .catch((e) => {
            if (!c.signal.aborted) fail(e.message);
          }),
      250,
    );
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [params, props.version, page]);
  const reset = (fn) => (e) => {
    go(1);
    fn(e.target.value);
  };
  return (
    <>
      <section className="library-head">
        <div>
          <small>My cookbook</small>
          <h2>Saved recipes</h2>
        </div>
        <img src="/spices.webp" alt="" />
      </section>
      <div className="fields">
        <label>
          Search by title
          <input
            type="search"
            placeholder="Starts with…"
            maxLength={80}
            value={q}
            onChange={reset(search)}
          />
        </label>
        <label>
          Sort
          <select onChange={reset(order)}>
            <option value="recent">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title">Title A–Z</option>
          </select>
        </label>
        <label>
          Diet
          <select onChange={reset(choose)}>
            {diets.map((x) => (
              <option value={x} key={x}>
                {label(x)}
              </option>
            ))}
          </select>
        </label>
        {["cuisine", "difficulty"].map((k) => (
          <label key={k}>
            {k}
            <select onChange={reset((v) => setFilters({ ...filters, [k]: v }))}>
              {options[k].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        ))}
        <label>
          Ingredient
          <input
            maxLength={60}
            placeholder="Tomato"
            onChange={reset((v) =>
              setFilters({ ...filters, ingredient: v.trim() }),
            )}
          />
        </label>
        <label>
          Max time
          <select
            onChange={reset((v) => setFilters({ ...filters, minutes: v }))}
          >
            <option value="">Any time</option>
            {[15, 30, 45, 60, 90].map((n) => (
              <option key={n} value={n}>
                {n} min
              </option>
            ))}
          </select>
        </label>
        <button
          className="soft"
          aria-pressed={fav}
          onClick={() => {
            filter(!fav);
            go(1);
          }}
        >
          <Heart fill={fav ? "currentColor" : "none"} />
          Favourites
        </button>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : data?.params !== params ? (
        <div className="skeleton" />
      ) : !data.total ? (
        <p>
          No recipes here yet. Adjust the filters or{" "}
          <Link to="/app">create a recipe</Link>.
        </p>
      ) : (
        <>
          <div className="grid">
            {data.recipes.map((r) => (
              <Card key={r._id} item={r} {...props} />
            ))}
          </div>
          <div className="row">
            <button disabled={page === 1} onClick={() => go(page - 1)}>
              Previous
            </button>
            {page} / {Math.ceil(data.total / 9)}
            <button
              disabled={page * 9 >= data.total}
              onClick={() => go(page + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}
    </>
  );
}
function Modal({ children, close }) {
  const ref = useRef();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-label="Recipe" onCancel={close}>
      <button className="soft close" aria-label="Close" onClick={close}>
        <X />
      </button>
      {children}
    </dialog>
  );
}
function Detail({
  item: r,
  run,
  open,
  notify,
  shopping,
  save,
  s,
  refresh,
  user,
  draft,
  generate,
}) {
  const [cooking, cook] = useState(false);
  const [editing, edit] = useState(false),
    [count, set] = useState(r.servings || 1);
  const ingredients = r.ingredients.map((x) =>
    scale(x, count / (r.servings || 1)),
  );
  async function persist(body) {
    const { recipe } = await api(
      r._id ? "recipes/" + r._id : "recipes",
      r._id ? "PATCH" : "POST",
      body,
    );
    open(recipe);
    edit(false);
    refresh();
    notify("Saved to library");
  }
  if (cooking)
    return (
      <Cook user={user} item={{ ...r, ingredients }} back={() => cook(false)}>
        <Genie item={r} shopping={shopping} draft={draft} />
      </Cook>
    );
  if (editing)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.target);
          const body = Object.fromEntries(
            ["minutes", "servings", "cuisine", "difficulty"]
              .filter((x) => r[x])
              .map((x) => [x, r[x]]),
          );
          body.title = data.get("title");
          for (const k of ["ingredients", "instructions"])
            body[k] = data
              .get(k)
              .split("\n")
              .map((v) => v.trim())
              .filter(Boolean);
          // Preserve estimates and dietary labels only for unchanged ingredients.
          if (
            JSON.stringify(body.ingredients) === JSON.stringify(r.ingredients)
          ) {
            for (const key of ["diet", "calories", "protein"]) {
              if (r[key] !== undefined) body[key] = r[key];
            }
          }
          if (r._id) run(() => persist(body));
          else {
            open(body);
            edit(false);
          }
        }}
      >
        <h3>Edit recipe</h3>
        <label>
          Title
          <input name="title" required maxLength={200} defaultValue={r.title} />
        </label>
        {["ingredients", "instructions"].map((k) => (
          <label key={k}>
            {k} · one per line
            <textarea
              name={k}
              rows="6"
              required
              defaultValue={r[k].join("\n")}
            />
          </label>
        ))}
        <button>Save changes</button>{" "}
        <button className="soft" type="button" onClick={() => edit(false)}>
          Cancel
        </button>
      </form>
    );
  return (
    <>
      <small>
        {r.minutes ? r.minutes + " minutes" : "Recipe"} ·{" "}
        {r.difficulty || "Home cooking"}
      </small>
      <h2>{r.title}</h2>
      <div className="row tools">
        <button onClick={() => cook(true)}>Start cooking</button>
        <Genie item={r} shopping={shopping} draft={draft} />
        {!r._id && (
          <button onClick={() => run(() => persist(r))}>Save recipe</button>
        )}
        <button className="soft" onClick={() => edit(true)}>
          Edit
        </button>
        <button
          className="soft"
          onClick={() =>
            run(async () => {
              await navigator.clipboard.writeText(
                [r.title, ...ingredients, ...r.instructions].join("\n"),
              );
              notify("Recipe copied");
            })
          }
        >
          <Copy />
          Copy
        </button>
        <button className="soft" onClick={() => window.print()}>
          <Printer />
          Print
        </button>
      </div>
      {r._id && <Sharing item={r} run={run} notify={notify} />}
      {(r.calories || r.protein) && (
        <p>
          AI estimate per serving · {r.calories && r.calories + " kcal "}{" "}
          {r.protein && r.protein + " g protein"}
        </p>
      )}
      <p>Verify allergens and cooking instructions independently.</p>
      {r.servings && (
        <label>
          Servings · scales leading quantities only
          <select value={count} onChange={(e) => set(+e.target.value)}>
            {Array.from({ length: 24 }, (_, i) => (
              <option key={i}>{i + 1}</option>
            ))}
          </select>
        </label>
      )}
      <h3>Ingredients</h3>
      <ul>
        {ingredients.map((v, i) => (
          <li key={i}>{v}</li>
        ))}
      </ul>
      <button className="soft" onClick={() => shopping(ingredients)}>
        <ShoppingBasket />
        Add to shopping list
      </button>
      <h3>Method</h3>
      <ol>
        {r.instructions.map((v, i) => (
          <li key={i}>{v}</li>
        ))}
      </ol>
      {r._id && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const action = e.target.elements.action.value;
              generate(async (signal) =>
                open(
                  (
                    await api(
                      "generate/" + r._id,
                      "POST",
                      {
                        action,
                        ...(action === "Resize" ? { servings: count } : {}),
                      },
                      signal,
                    )
                  ).recipe,
                ),
              );
            }}
          >
            <label>
              Adapt with AI
              <select name="action">
                {[
                  "Higher protein",
                  "Vegetarian",
                  "Vegan",
                  "Quicker",
                  "Budget friendly",
                  ...(r.servings ? ["Resize"] : []),
                ].map((v) => (
                  <option value={v} key={v}>
                    {label(v)}
                  </option>
                ))}
              </select>
            </label>
            <button>
              <Sparkles />
              Create variation
            </button>
          </form>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const day = e.target.elements.day.value;
              run(() =>
                save({ plan: [...(s.plan || []), { day, title: r.title }] }),
              );
            }}
          >
            <label>
              Meal date
              <input type="date" name="day" required />
            </label>
            <button>
              <CalendarPlus />
              Add to plan
            </button>
          </form>
        </>
      )}
    </>
  );
}
export default function Kitchen(props) {
  const { user, setUser, notify } = props,
    s = user.settings || {};
  const { pathname } = useLocation();
  const [busy, set] = useState(false),
    [item, open] = useState(),
    [deleting, remove] = useState(),
    [version, bump] = useState(0);
  const controller = useRef();
  const [generating, loading] = useState(false);
  const historyKey = "recent:" + user.id;
  const [recent, viewed] = useState(() =>
    JSON.parse(localStorage.getItem(historyKey) || "[]"),
  );
  useEffect(() => () => controller.current?.abort(), []);
  function generate(fn) {
    run(async () => {
      const c = new AbortController();
      controller.current = c;
      loading(true);
      try {
        await fn(c.signal);
      } finally {
        loading(false);
      }
    });
  }
  const loader = generating ? (
    <div className="generating" role="status">
      <Sparkles />
      <span>
        Genie is preparing your recipe… Free models may take a minute.
      </span>
      <button className="soft" onClick={() => controller.current?.abort()}>
        Cancel generation
      </button>
    </div>
  ) : null;
  const refresh = () => bump((n) => n + 1);
  async function run(fn) {
    if (busy) return;
    set(true);
    try {
      await fn();
      return true;
    } catch (e) {
      notify(e.name === "AbortError" ? "Generation cancelled" : e.message);
      return false;
    } finally {
      set(false);
    }
  }
  async function save(body) {
    setUser((await api("auth/me", "PATCH", body)).user);
    notify("Changes saved");
  }
  const shared = {
    ...props,
    generate,
    recent,
    s,
    busy,
    run,
    save,
    open,
    version,
    remove,
    refresh,
    shopping: (items) =>
      run(() => {
        const shopping = combine(s.shopping || [], items, s.pantry || []);
        return save({
          shopping,
          checked: (s.checked || []).filter((x) => shopping.includes(x)),
        });
      }),
    detail: (r) =>
      run(async () => {
        const { recipe } = await api("recipes/" + r._id);
        open(recipe);
        const rows = [
          { title: recipe.title, _id: recipe._id },
          ...recent.filter((x) => x._id !== recipe._id),
        ].slice(0, 5);
        viewed(rows);
        localStorage.setItem(historyKey, JSON.stringify(rows));
      }),
    favorite: (r) =>
      run(async () => {
        await api("recipes/" + r._id, "PATCH", { favorite: !r.favorite });
        refresh();
        notify("Favourites updated");
      }),
  };
  return (
    <main>
      <fieldset disabled={busy}>
        {pathname === "/kitchen" ? (
          <Dashboard {...shared} />
        ) : pathname === "/app" ? (
          <Create {...shared} />
        ) : pathname === "/recipes" ? (
          <Library {...shared} />
        ) : pathname === "/plan" ? (
          <Plan {...shared} />
        ) : pathname === "/profile" ? (
          <div className="profile">
            <form
              className="panel"
              onSubmit={(e) => {
                e.preventDefault();
                const data = preferences(e.target);
                data.calories ??= null;
                data.protein ??= null;
                run(() => save(data));
              }}
            >
              <small>{user.username}</small>
              <h2>Cooking preferences</h2>
              <Preferences settings={s} />
              <p>
                Dietary rules take precedence over preferred proteins. AI cannot
                guarantee allergen safety.
              </p>
              <button>Save preferences</button>
            </form>
            <img src="/spices.webp" alt="Spices and fresh herbs" />
          </div>
        ) : (
          <Navigate to="/app" replace />
        )}
      </fieldset>
      {!item && (
        <>
          {loader}
          <Genie {...shared} />
        </>
      )}
      {item && (
        <Modal
          close={() => {
            controller.current?.abort();
            open(null);
          }}
        >
          <fieldset disabled={busy}>
            <Detail key={item._id || "draft"} item={item} {...shared} />
          </fieldset>
          {loader}
          {props.toast && (
            <div role="status" className="toast">
              {props.toast}
            </div>
          )}
        </Modal>
      )}
      {deleting && (
        <Modal close={() => remove(null)}>
          <h3>Delete {deleting.title}?</h3>
          <p>This removes it from your library permanently.</p>
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("recipes/" + deleting._id, "DELETE");
                const remaining = recent.filter((x) => x._id !== deleting._id);
                viewed(remaining);
                localStorage.setItem(historyKey, JSON.stringify(remaining));
                remove(null);
                refresh();
                notify("Recipe deleted");
              })
            }
          >
            Confirm deletion
          </button>{" "}
          <button className="soft" onClick={() => remove(null)}>
            Cancel
          </button>
          {props.toast && (
            <div role="status" className="toast">
              {props.toast}
            </div>
          )}
        </Modal>
      )}
    </main>
  );
}
