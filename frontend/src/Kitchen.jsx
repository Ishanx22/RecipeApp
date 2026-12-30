import { useState, useEffect, useRef } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import {
  Plus,
  X,
  ArrowRight,
  Heart,
  SlidersHorizontal,
  Search,
  Clock,
} from "lucide-react";
import { api, split } from "./api";
import Genie from "./Genie";
import Detail, { Modal } from "./Detail";
import { Preferences, Profile, Select } from "./Preferences";
import {
  defaults,
  parsePreferences,
  diets,
  cuisines,
  levels,
} from "./preferenceData";

function Ingredients({ list, change, value, type }) {
  function drop(e, item) {
    const remove = () => change((prev) => prev.filter((v) => v !== item));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return remove();
    const target = e.currentTarget;
    target.classList.add("leaving");
    setTimeout(remove, 150);
  }
  function add() {
    change((prev) => split([...prev, value].join(",")));
    type("");
  }
  return (
    <>
      <label htmlFor="ingredient">Available ingredients</label>
      <div className="ingredient-box">
        {list.map((item) => (
          <button
            key={item}
            type="button"
            className="chip"
            onClick={(e) => drop(e, item)}
            aria-label={"Remove " + item}
          >
            {item}
            <X />
          </button>
        ))}
        <input
          id="ingredient"
          maxLength={400}
          placeholder={
            list.length ? "Add more…" : "Type ingredients, separated by commas"
          }
          value={value}
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button
          type="button"
          aria-label="Add ingredients"
          disabled={!value.trim()}
          onClick={add}
        >
          <Plus />
        </button>
      </div>
      <div className="quick">
        <span>Quick add</span>
        {["Tomato", "Rice", "Garlic", "Potato", "Spinach", "Pasta"]
          .filter((x) => !list.includes(x.toLowerCase()))
          .map((x) => (
            <button
              className="plain"
              type="button"
              key={x}
              onClick={() => change((prev) => [...prev, x.toLowerCase()])}
            >
              <Plus />
              {x}
            </button>
          ))}
      </div>
    </>
  );
}
function Suggest({ ingredients, preferences, detail, version }) {
  const [matches, set] = useState();
  const body = JSON.stringify({ ingredients, overrides: preferences });
  useEffect(() => {
    const c = new AbortController();
    const timer = setTimeout(
      () =>
        api("recipes/recommendations", "POST", JSON.parse(body), c.signal)
          .then((r) => set({ body, rows: r.recommendations }))
          .catch(() => {}),
      550,
    );
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [body, version]);
  if (matches?.body !== body || !matches.rows.length) return null;
  return (
    <section className="matches">
      <h2>Already in your cookbook</h2>
      {matches.rows
        .slice(0, 3)
        .map(({ recipe, match, reasons, substitutions }) => (
          <div key={recipe._id}>
            <button className="plain" onClick={() => detail(recipe)}>
              {recipe.title}
              <ArrowRight />
            </button>
            <p>
              {Math.round(match.score * 100)}% match · {reasons.join(" · ")}
            </p>
            {!!match.missing.length && (
              <p>Missing {match.missing.join(", ")}</p>
            )}
            {substitutions.slice(0, 1).map((x) => (
              <p key={x}>{x}</p>
            ))}
          </div>
        ))}
    </section>
  );
}
function Cookbook({ version, detail, run, refresh }) {
  const [q, search] = useState(""),
    [page, go] = useState(1),
    [fav, filter] = useState(false),
    [options, update] = useState({}),
    [data, set] = useState(),
    [error, fail] = useState("");
  const params = new URLSearchParams({
    page,
    limit: 9,
    ...(q.trim() ? { q: q.trim() } : {}),
    ...(fav ? { favorite: true } : {}),
    ...Object.fromEntries(
      Object.entries(options).filter(([, v]) => v && v !== "Any"),
    ),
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
  }, [params, page, version]);
  function apply(k, v) {
    go(1);
    update({ ...options, [k]: v });
  }
  return (
    <>
      <div className="filters">
        <label className="search">
          <Search />
          <input
            type="search"
            aria-label="Search by title"
            placeholder="Search by title…"
            maxLength={80}
            value={q}
            onChange={(e) => {
              go(1);
              search(e.target.value);
            }}
          />
        </label>
        <button
          className="outline"
          aria-pressed={fav}
          onClick={() => {
            filter(!fav);
            go(1);
          }}
        >
          <Heart fill={fav ? "currentColor" : "none"} />
          Favourites
        </button>
        <label className="sort">
          Sort
          <select
            value={options.sort || "recent"}
            onChange={(e) => apply("sort", e.target.value)}
          >
            <option value="recent">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title">Title A–Z</option>
          </select>
        </label>
      </div>
      <details className="options">
        <summary>
          <SlidersHorizontal /> Filters
        </summary>
        <div className="fields">
          {[
            ["diet", diets],
            ["cuisine", cuisines],
            ["difficulty", levels],
          ].map(([k, values]) => (
            <Select
              key={k}
              title={k}
              values={values}
              value={options[k] || "Any"}
              onChange={(v) => apply(k, v)}
            />
          ))}
          <label>
            Ingredient
            <input
              maxLength={60}
              placeholder="Garlic"
              onChange={(e) => apply("ingredient", e.target.value.trim())}
            />
          </label>
          <label>
            Max time
            <select onChange={(e) => apply("minutes", e.target.value)}>
              <option value="">Any time</option>
              {[15, 30, 45, 60, 90].map((x) => (
                <option key={x} value={x}>
                  {x} min
                </option>
              ))}
            </select>
          </label>
        </div>
      </details>
      {error ? (
        <p role="alert">{error}</p>
      ) : data?.params !== params ? (
        <div className="skeleton" />
      ) : !data.total ? (
        <section className="empty">
          <img src="/tomato.svg" alt="" />
          <h2>
            {q || fav || Object.keys(options).length
              ? "Nothing matches yet"
              : "Your first page is waiting."}
          </h2>
          <p>Save a recipe you’d cook again and it’ll appear here.</p>
          <Link to="/app">Create Recipe →</Link>
        </section>
      ) : (
        <>
          <div className="shelf">
            {data.recipes.map((r) => (
              <article key={r._id}>
                <span className="folio">
                  {r.cuisine && r.cuisine !== "Any" ? r.cuisine + " · " : ""}
                  {r.ingredients.length}{" "}
                  {r.ingredients.length === 1 ? "ingredient" : "ingredients"}
                </span>
                <h2>
                  <button className="plain" onClick={() => detail(r)}>
                    {r.title}
                  </button>
                </h2>
                <p className="preview">
                  {r.ingredients.slice(0, 3).join(" · ")}
                  {r.ingredients.length > 3 ? " …" : ""}
                </p>
                <p className="card-meta">
                  {r.minutes && (
                    <>
                      <Clock /> <span>{r.minutes} min</span>
                    </>
                  )}
                  {r.diet && r.diet !== "Any" ? (
                    <span>{r.diet}</span>
                  ) : r.servings ? (
                    <span>{r.servings} servings</span>
                  ) : null}
                </p>
                <button
                  className="heart"
                  aria-label={"Favourite " + r.title}
                  aria-pressed={!!r.favorite}
                  onClick={() =>
                    run(async () => {
                      await api("recipes/" + r._id, "PATCH", {
                        favorite: !r.favorite,
                      });
                      refresh();
                    })
                  }
                >
                  <Heart fill={r.favorite ? "currentColor" : "none"} />
                </button>
              </article>
            ))}
          </div>
          {data.total > 9 && (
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
          )}
        </>
      )}
    </>
  );
}
export default function Kitchen(props) {
  const { user, notify, draft, setDraft } = props;
  const { pathname: path } = useLocation();
  const [values, set] = useState(() => defaults(user.settings)),
    [list, change] = useState(() => split(draft)),
    [value, type] = useState(""),
    [busy, wait] = useState(false),
    [stack, show] = useState([]),
    [deleting, remove] = useState(),
    [chat, ask] = useState(false),
    [version, bump] = useState(0),
    [generating, loading] = useState(false),
    [error, fail] = useState("");
  const controller = useRef();
  const item = stack.at(-1);
  const refresh = () => bump((v) => v + 1);
  const preferences = parsePreferences(values);
  const ingredients = split([...list, value].join(","));
  const invalid =
    ingredients.length > 20
      ? "Use up to 20 ingredients."
      : ingredients.some(
            (x) =>
              x.length > 100 ||
              x.split(/\s+/).length > 8 ||
              !/[\p{L}]/u.test(x) ||
              !/^[\p{L}\p{M}\d½¼¾./' -]+$/u.test(x),
          )
        ? "Use short ingredient names without special symbols."
        : "";
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (path === "/app") setDraft(list.join(", "));
  }, [list, path, setDraft]);
  useEffect(() => {
    window.scrollTo(0, 0);
    if (item) document.title = item.title + " · Recipe Genie";
    else if (path !== "/profile")
      document.title =
        (path === "/recipes" ? "Saved Recipes" : "Create Recipe") +
        " · Recipe Genie";
  }, [item, path]);
  async function run(fn) {
    if (busy) return;
    wait(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      const msg =
        e.name === "AbortError"
          ? "Recipe cancelled. You can try again."
          : e.message;
      fail(msg);
      notify(msg);
    } finally {
      wait(false);
    }
  }
  function generate(route, body) {
    run(async () => {
      const c = new AbortController();
      controller.current = c;
      loading(true);
      try {
        const result = await api(route, "POST", body, c.signal);
        show((prev) => [...prev, result.recipe]);
      } finally {
        loading(false);
      }
    });
  }
  function detail(row) {
    run(async () => {
      const { recipe } = await api("recipes/" + row._id);
      show([recipe]);
    });
  }
  function back() {
    fail("");
    show((prev) => prev.slice(0, -1));
  }
  function launch() {
    ask(true);
  }
  const shared = {
    ...props,
    busy,
    run,
    version,
    refresh,
    detail,
    generate,
    preferences,
    remove,
    back,
    open: (r) => show((prev) => [...prev.slice(0, -1), r]),
  };
  if (!["/app", "/recipes", "/profile"].includes(path))
    return <Navigate to="/app" replace />;
  return (
    <main>
      <div hidden={!!item}>
        {path === "/app" ? (
          <section className="studio">
            <div>
              <h1>What are we cooking?</h1>
              <p>Start with what you have. Even two ingredients are enough.</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!ingredients.length || invalid) return;
                  change(ingredients);
                  type("");
                  generate("generate", { ingredients, ...preferences });
                }}
              >
                <Ingredients {...{ list, change, value, type }} />
                {invalid && <p role="alert">{invalid}</p>}
                <Preferences data={values} set={set} />
                <button
                  className="primary"
                  disabled={busy || !ingredients.length || !!invalid}
                >
                  Generate Recipe <ArrowRight />
                </button>
              </form>
              {ingredients.length > 0 && !invalid && !item && (
                <Suggest {...{ ingredients, preferences, detail, version }} />
              )}
            </div>
            <aside>
              <img
                className="studio-photo"
                src="/bowl.webp"
                alt="Grain bowl with tomatoes and green beans"
              />
              <div>
                <img className="portrait" src="/genie.svg" alt="" />
                <h2>Stuck for ideas?</h2>
                <p>
                  Ask what goes together, how to use leftovers or what to swap.
                </p>
                <button onClick={launch}>
                  Ask Genie <ArrowRight />
                </button>
              </div>
            </aside>
          </section>
        ) : (
          <>
            <div className="section-title">
              <h1>{path === "/recipes" ? "Saved Recipes" : "My profile"}</h1>
              <button className="ask" onClick={launch}>
                <img src="/genie.svg" alt="" /> Ask Genie
              </button>
            </div>
            {path === "/recipes" ? (
              <Cookbook {...shared} />
            ) : (
              <Profile {...props} />
            )}
          </>
        )}
      </div>
      {item && (
        <Detail
          key={stack.length + ":" + (item._id || item.title)}
          {...shared}
          item={item}
        />
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {generating && (
        <div className="loader" role="status">
          <img src="/genie.svg" alt="" />
          Preparing your recipe…
          <button onClick={() => controller.current.abort()}>Cancel</button>
        </div>
      )}
      {chat && (
        <Modal close={() => ask(false)}>
          <Genie
            ingredients={ingredients}
            preferences={preferences}
            close={() => ask(false)}
          />
        </Modal>
      )}
      {deleting && (
        <Modal close={() => remove(null)}>
          <h2>Delete {deleting.title}?</h2>
          <p>This also turns off any shared link.</p>
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("recipes/" + deleting._id, "DELETE");
                remove(null);
                show([]);
                refresh();
                notify("Recipe deleted");
              })
            }
          >
            Confirm deletion
          </button>{" "}
          <button className="plain" onClick={() => remove(null)}>
            Cancel
          </button>
        </Modal>
      )}
    </main>
  );
}
