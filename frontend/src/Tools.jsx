import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Timer, Share2, Trash2, Check, ArrowRight } from "lucide-react";
import { api } from "./api";
import { category } from "./shopping";
export function Dates({ items, expiry, setExpiry }) {
  return (
    <details className="drawer">
      <summary>Quantities & expiry dates</summary>
      <p>
        Enter quantities in your ingredient chips, such as 500g rice or 2
        tomatoes. Save your pantry to keep dates.
      </p>
      {items.map((item) => (
        <label key={item}>
          {item}
          <input
            type="date"
            value={expiry.find((e) => e.item === item)?.day || ""}
            onChange={(e) =>
              setExpiry([
                ...expiry.filter((x) => x.item !== item),
                ...(e.target.value ? [{ item, day: e.target.value }] : []),
              ])
            }
          />
        </label>
      ))}
    </details>
  );
}
function reminders(s) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return (s.expiry || [])
    .filter((x) => s.pantry?.includes(x.item))
    .map((x) => ({
      ...x,
      days: Math.round((new Date(x.day + "T00:00:00") - today) / 86400000),
    }))
    .filter((x) => x.days <= 3);
}
export function Reminders({ s }) {
  const due = reminders(s);
  return due.length ? (
    <section className="notice">
      <small>Pantry reminders</small>
      {due.map((x) => (
        <p key={x.item}>
          {x.item} ·{" "}
          {x.days < 0
            ? "Past date — check before using"
            : x.days === 0
              ? "Due today"
              : x.days === 1
                ? "Due tomorrow"
                : "Due in " + x.days + " days"}
        </p>
      ))}
    </section>
  ) : null;
}
export function Plan({ s, run, save }) {
  const [pending, optimistic] = useState(null);
  const items = s.shopping || [],
    checked = pending ?? s.checked ?? [],
    plan = s.plan || [];
  function toggle(v) {
    const next = checked.includes(v)
      ? checked.filter((x) => x !== v)
      : [...checked, v];
    optimistic(next);
    run(() => save({ checked: next })).finally(() => optimistic(null));
  }
  function update(next) {
    return save({
      shopping: next,
      checked: checked.filter((x) => next.includes(x)),
    });
  }
  return (
    <>
      <small>Kitchen organiser</small>
      <h2>Plan & shop</h2>
      <div className="columns">
        <section>
          <img className="strip" src="/pantry.webp" alt="" />
          <h3>Meal plan</h3>
          {!plan.length && (
            <p>
              Schedule a meal from a <Link to="/recipes">saved recipe</Link>.
            </p>
          )}
          {plan
            .map((x, i) => ({ ...x, i }))
            .sort((a, b) => a.day.localeCompare(b.day))
            .map(({ title, day, i }) => (
              <div className="check" key={i}>
                <span>
                  {day} · {title}
                </span>
                <button
                  className="soft"
                  aria-label={"Complete " + title}
                  onClick={() =>
                    run(() => save({ plan: plan.filter((_, j) => i !== j) }))
                  }
                >
                  <Check />
                </button>
              </div>
            ))}
          <Reminders s={s} />
        </section>
        <section className="panel">
          <h3>Shopping list</h3>
          <p>
            Recipe items with matching units combine. Items covered by the saved
            pantry are skipped.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.target,
                v = f.elements.item.value.trim();
              if (v)
                run(async () => {
                  await update([...new Set([...items, v])]);
                  f.reset();
                });
            }}
          >
            <label>
              Add an item
              <input
                name="item"
                required
                maxLength={300}
                placeholder="e.g. 250g pasta"
              />
            </label>
            <button>Add</button>
          </form>
          {[...new Set(items.map(category))].map((group) => (
            <section key={group}>
              <h3>{group}</h3>
              {items
                .filter((x) => category(x) === group)
                .map((v, i) => (
                  <div className="check" key={i}>
                    <label className={checked.includes(v) ? "done" : ""}>
                      <input
                        type="checkbox"
                        checked={checked.includes(v)}
                        onChange={() => toggle(v)}
                      />{" "}
                      {v}
                    </label>
                    <button
                      className="link"
                      aria-label={"Remove " + v}
                      onClick={() =>
                        run(() => update(items.filter((x) => x !== v)))
                      }
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
            </section>
          ))}
        </section>
      </div>
    </>
  );
}
export function Cook({ item, user, back, children }) {
  const revision = JSON.stringify([
    item.title,
    item.ingredients,
    item.instructions,
  ])
    .split("")
    .reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, 0);
  const key = "cook:" + user.id + ":" + (item._id || "draft") + ":" + revision;
  const [state, set] = useState(
    () =>
      JSON.parse(localStorage.getItem(key) || "null") || {
        step: 0,
        checked: [],
      },
  );
  const [now, tick] = useState(Date.now);
  const { step, checked, end } = state;
  const seconds = Math.max(0, Math.ceil((end - now) / 1000));
  useEffect(() => {
    if (!end) return;
    const timer = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(timer);
  }, [end]);
  function update(data) {
    const next = { ...state, ...data };
    localStorage.setItem(key, JSON.stringify(next));
    set(next);
  }
  return (
    <>
      <button className="link" onClick={back}>
        ← Recipe
      </button>
      <h3>{item.title}</h3>
      <progress max={item.instructions.length} value={step + 1} />
      <small>
        Step {step + 1} of {item.instructions.length}
      </small>
      <h3>{item.instructions[step]}</h3>
      <div className="row">
        <button
          className="soft"
          disabled={!step}
          onClick={() => update({ step: step - 1 })}
        >
          Previous step
        </button>
        {step + 1 < item.instructions.length ? (
          <button onClick={() => update({ step: step + 1 })}>Next step</button>
        ) : (
          <button
            onClick={() => {
              localStorage.removeItem(key);
              back();
            }}
          >
            Finish cooking
          </button>
        )}
      </div>
      {end ? (
        <div className="row">
          <Timer />
          {seconds ? (
            Math.floor(seconds / 60) +
            ":" +
            String(seconds % 60).padStart(2, "0")
          ) : (
            <strong role="status">Time’s up!</strong>
          )}
          <button className="soft" onClick={() => update({ end: null })}>
            Reset timer
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            tick(Date.now());
            update({
              end:
                Date.now() +
                Number(e.currentTarget.elements.minutes.value) * 60000,
            });
          }}
        >
          <label>
            Minutes
            <input
              required
              name="minutes"
              type="number"
              defaultValue="5"
              min="0.1"
              step="0.1"
              max="720"
            />
          </label>
          <button>
            <Timer />
            Start timer
          </button>
        </form>
      )}
      {children}
      <h3>Ingredient checklist</h3>
      {item.ingredients.map((v, i) => (
        <label className="check" key={i}>
          <input
            type="checkbox"
            checked={checked.includes(i)}
            onChange={() =>
              update({
                checked: checked.includes(i)
                  ? checked.filter((n) => n !== i)
                  : [...checked, i],
              })
            }
          />
          {v}
        </label>
      ))}
      <p>
        Progress resumes on this device. Keep this window open to see timer
        alerts.
      </p>
    </>
  );
}
export function Sharing({ item, run, notify }) {
  const [token, set] = useState(item.share),
    [confirm, ask] = useState(false);
  const url = location.origin + "/share/" + token;
  function toggle(enabled) {
    run(async () => {
      const result = await api("share/" + item._id, "POST", { enabled });
      set(result.share);
      ask(false);
      notify(enabled ? "Link created" : "Link revoked");
    });
  }
  return (
    <section className="share">
      {token ? (
        <>
          <label>
            Public read-only link
            <input readOnly value={url} onFocus={(e) => e.target.select()} />
          </label>
          <button
            onClick={() =>
              run(async () => {
                await navigator.clipboard.writeText(url);
                notify("Link copied");
              })
            }
          >
            Copy link
          </button>{" "}
          <button className="soft" onClick={() => toggle(false)}>
            Revoke link
          </button>
        </>
      ) : confirm ? (
        <>
          <p>
            Anyone with the link can read this recipe and future edits. Check
            the content for personal information.
          </p>
          <button onClick={() => toggle(true)}>Create public link</button>{" "}
          <button className="soft" onClick={() => ask(false)}>
            Cancel
          </button>
        </>
      ) : (
        <button className="link" onClick={() => ask(true)}>
          <Share2 />
          Share recipe
        </button>
      )}
    </section>
  );
}
export function Dashboard({ user, s, detail, open, version, recent }) {
  const [data, set] = useState(),
    [matches, setMatches] = useState([]),
    [error, fail] = useState("");
  useEffect(() => {
    const c = new AbortController();
    const get = async () => {
      set(await api("recipes/dashboard", "GET", undefined, c.signal));
      if (s.pantry?.length)
        setMatches(
          (
            await api(
              "recipes/recommendations",
              "POST",
              { ingredients: s.pantry },
              c.signal,
            )
          ).recommendations,
        );
    };
    get().catch((e) => {
      if (!c.signal.aborted) fail(e.message);
    });
    return () => c.abort();
  }, [version, s.pantry]);
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <div className="skeleton" />;
  return (
    <>
      <section className="welcome">
        <div>
          <small>My kitchen</small>
          <h2>Welcome, {user.username}</h2>
          <p>
            {data.total} saved · {s.pantry?.length || 0} pantry items ·{" "}
            {s.plan?.length || 0} planned meals
          </p>
          <Link className="btn" to="/app">
            Create a recipe <ArrowRight />
          </Link>
        </div>
        <img src="/salad.webp" alt="" />
      </section>
      <Reminders s={s} />
      <div className="grid">
        {[
          [
            "Pantry matches",
            matches.map((m) => ({ ...m.recipe, note: m.reasons.join(" · ") })),
          ],
          ["Recent generations", [...data.generated].reverse()],
          ["Favourites", data.favorites],
          ["Recently viewed", recent],
        ].map(([title, items]) => (
          <section key={title} className="panel">
            <h3>{title}</h3>
            {!items.length && (
              <p>
                Nothing here yet. <Link to="/app">Start cooking</Link>
              </p>
            )}
            {items.map((r, i) => (
              <button
                key={i}
                className="entry"
                onClick={() => (r._id ? detail(r) : open(r))}
              >
                {r.title}
                {r.note && <span>{r.note}</span>}
              </button>
            ))}
          </section>
        ))}
        <section className="panel">
          <h3>Planned meals</h3>
          {s.plan?.map((p, i) => (
            <p key={i}>
              {p.day} · {p.title}
            </p>
          ))}
          <Link to="/plan">View planner</Link>
        </section>
      </div>
    </>
  );
}
