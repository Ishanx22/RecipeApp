import { useState, useEffect } from "react";
import { Timer, Share2 } from "lucide-react";
import { api } from "./api";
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
export function Sharing({ item, run, notify, onChange }) {
  const [token, set] = useState(item.share),
    [confirm, ask] = useState(false);
  const url = location.origin + "/share/" + token;
  function toggle(enabled) {
    run(async () => {
      const result = await api("share/" + item._id, "POST", { enabled });
      set(result.share);
      onChange(result.share);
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
