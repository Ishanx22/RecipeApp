import { api } from "./api";
import { useState } from "react";
import {
  defaults,
  parsePreferences,
  diets,
  cuisines,
  levels,
  nameOf,
  permitted,
  goals,
} from "./preferenceData";
export function Select({ title, values, value, onChange }) {
  return (
    <label>
      {title}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {values.map((v) => (
          <option key={v} value={v}>
            {nameOf(v)}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Preferences({ data, set, profile = false }) {
  function change(key, value) {
    set((prev) => ({
      ...prev,
      [key]: value,
      ...(key === "diet"
        ? {
            proteins: prev.proteins.filter((x) => permitted(value).includes(x)),
          }
        : {}),
    }));
  }
  const field = (title, key, max) => (
    <label>
      {title}
      <input
        type={max ? "number" : "text"}
        value={data[key]}
        required={["minutes", "servings"].includes(key)}
        min={max ? 1 : undefined}
        max={max}
        maxLength={250}
        placeholder={max ? "Optional" : "Separate with commas"}
        onChange={(e) => change(key, e.target.value)}
      />
    </label>
  );
  const select = (title, key, values) => (
    <Select
      title={title}
      values={values}
      value={data[key]}
      onChange={(v) => change(key, v)}
    />
  );
  const compatible = permitted(data.diet);
  const extras = (
    <div className="extras">
      <div className="fields">
        {select("Diet", "diet", diets)}
        {select("Difficulty", "difficulty", levels)}
        {select("Nutrition goal", "goal", goals)}
      </div>
      {!!compatible.length && (
        <fieldset className="proteins">
          <legend>Preferred proteins</legend>
          {compatible.map((x) => (
            <label key={x}>
              <input
                type="checkbox"
                checked={data.proteins.includes(x)}
                onChange={(e) =>
                  change(
                    "proteins",
                    e.target.checked
                      ? [...data.proteins, x]
                      : data.proteins.filter((v) => v !== x),
                  )
                }
              />
              {x}
            </label>
          ))}
        </fieldset>
      )}
      <div className="fields pairs">
        {field("Allergies", "allergies")}
        {field("Ingredients to avoid", "exclude")}
        {field("Max kcal per serving", "calories", 5000)}
        {field("Min protein per serving (g)", "protein", 500)}
      </div>
      <p className="note">
        Always check ingredients and labels. AI suggestions can miss allergens.
      </p>
    </div>
  );
  const applied = [
    data.diet,
    data.goal,
    data.difficulty,
    ...data.proteins,
    data.exclude && "Exclusions",
    data.allergies && "Allergies",
    data.calories && "Calorie limit",
    data.protein && "Protein target",
  ].filter((x) => x && x !== "Any");
  return (
    <>
      <div className="fields">
        {select("Cuisine", "cuisine", cuisines)}
        {field("Time (min)", "minutes", 720)}
        {field("Servings", "servings", 24)}
      </div>
      {profile ? (
        extras
      ) : (
        <details className="options">
          <summary>
            Recipe preferences{" "}
            <span>{applied.map(nameOf).join(" · ") || "No restrictions"}</span>
          </summary>
          <p className="note">Changes here apply to this recipe only.</p>
          {extras}
        </details>
      )}
    </>
  );
}
export function Profile({ user, setUser, notify }) {
  const [data, set] = useState(() => defaults(user.settings)),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  async function submit(e) {
    e.preventDefault();
    wait(true);
    fail("");
    try {
      setUser((await api("auth/me", "PATCH", parsePreferences(data))).user);
      notify("Preferences saved");
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="profile">
      <div>
        <p>
          Signed in as <b>{user.username}</b>
        </p>
        <p>
          Start each recipe with your usual choices. You can change them for a
          single meal anytime.
        </p>
        <img src="/spices.webp" alt="Garlic and spices" />
      </div>
      <form onSubmit={submit}>
        <h2>Cooking preferences</h2>
        <Preferences profile data={data} set={set} />
        <p role="alert">{error}</p>
        <button disabled={busy}>{busy ? "Saving…" : "Save preferences"}</button>
      </form>
    </section>
  );
}
