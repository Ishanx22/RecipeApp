import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Check,
  Clock,
  Ellipsis,
  Printer,
  Copy,
  Share2,
  Trash2,
  Pencil,
  ChefHat,
  Users,
} from "lucide-react";
import { api, scale } from "./api";
import Genie from "./Genie";
import Photo from "./Photo";
import { Cook, Sharing } from "./Tools";
export function Modal({ children, close }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-label="Recipe actions">
      {children}
    </dialog>
  );
}
function Edit({ item, close, commit, busy }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.target);
        const body = Object.fromEntries(
          ["servings", "minutes", "difficulty", "cuisine"]
            .filter((k) => item[k])
            .map((k) => [k, item[k]]),
        );
        body.title = form.get("title").trim();
        for (const field of ["ingredients", "instructions"])
          body[field] = form
            .get(field)
            .split("\n")
            .map((v) => v.trim())
            .filter(Boolean);
        if (
          !body.title ||
          !body.ingredients.length ||
          !body.instructions.length
        )
          return;
        if (
          JSON.stringify(body.ingredients) === JSON.stringify(item.ingredients)
        )
          for (const k of ["diet", "calories", "protein"])
            if (item[k]) body[k] = item[k];
        commit(body);
      }}
    >
      <h2>Edit recipe</h2>
      <label>
        Recipe name
        <input
          name="title"
          required
          maxLength={200}
          defaultValue={item.title}
        />
      </label>
      {["ingredients", "instructions"].map((field) => (
        <label key={field}>
          {field === "ingredients" ? "Ingredients" : "Method"} · one per line
          <textarea
            required
            rows="5"
            name={field}
            defaultValue={item[field].join("\n")}
          />
        </label>
      ))}
      <button disabled={busy}>Save changes</button>{" "}
      <button type="button" className="plain" onClick={close}>
        Cancel
      </button>
    </form>
  );
}
export default function Detail({
  item: r,
  user,
  run,
  open,
  back,
  refresh,
  notify,
  busy,
  remove,
  generate,
  preferences,
  toast,
}) {
  const [servings, count] = useState(r.servings || 1),
    [dialog, show] = useState(""),
    [checked, tick] = useState([]),
    [link, shared] = useState(r.share);
  const menu = useRef();
  const ingredients = r.ingredients.map((x) =>
    scale(x, servings / (r.servings || 1)),
  );
  const close = () => show("");
  function choose(name) {
    menu.current.open = false;
    show(name);
  }
  function persist(body) {
    run(async () => {
      const { recipe } = await api(
        r._id ? "recipes/" + r._id : "recipes",
        r._id ? "PATCH" : "POST",
        body,
      );
      open({ ...recipe, share: link });
      refresh();
      notify("Saved to your cookbook");
      close();
    });
  }
  function variation(action) {
    generate("generate/" + (r._id || "draft"), {
      action,
      preferences,
      ...(!r._id ? { draft: r } : {}),
      ...(action === "Resize" ? { servings } : {}),
    });
  }
  function ask() {
    document.getElementById("genie").scrollIntoView({ block: "nearest" });
    document.querySelector("#genie input")?.focus({ preventScroll: true });
  }
  return (
    <article className="recipe">
      <div className="row top">
        <button className="plain" onClick={back}>
          <ArrowLeft /> Back
        </button>
        <details className="more" ref={menu}>
          <summary aria-label="More recipe actions">
            <Ellipsis /> More
          </summary>
          <div>
            <button onClick={() => choose("edit")}>
              <Pencil />
              Edit
            </button>
            <button
              onClick={() => {
                choose("");
                run(async () => {
                  await navigator.clipboard.writeText(
                    [r.title, ...ingredients, ...r.instructions].join("\n"),
                  );
                  notify("Recipe copied");
                });
              }}
            >
              <Copy />
              Copy
            </button>
            <button
              onClick={() => {
                choose("");
                window.print();
              }}
            >
              <Printer />
              Print
            </button>
            {r._id && (
              <>
                <button onClick={() => choose("share")}>
                  <Share2 />
                  Share
                </button>
                <button
                  onClick={() => {
                    choose("");
                    remove(r);
                  }}
                >
                  <Trash2 />
                  Delete
                </button>
              </>
            )}
          </div>
        </details>
      </div>
      <div className="recipe-layout">
        <div>
          <section className="recipe-lead">
            <Photo item={r} />
            <div>
              <h1>{r.title}</h1>
              <div className="meta">
                <span>
                  <Clock />
                  {r.minutes ? r.minutes + " min" : "Time unspecified"}
                </span>
                <span>
                  <ChefHat />
                  {r.difficulty && r.difficulty !== "Any"
                    ? r.difficulty
                    : "Home cooking"}
                </span>
                {r.diet && r.diet !== "Any" && <span>{r.diet}</span>}
              </div>
              {r.servings ? (
                <label className="servings">
                  <Users />
                  Servings
                  <select
                    aria-label="Servings"
                    value={servings}
                    onChange={(e) => count(+e.target.value)}
                  >
                    {Array.from({ length: 24 }, (_, i) => (
                      <option key={i}>{i + 1}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <p>Servings unspecified</p>
              )}
              {(r.calories || r.protein) && (
                <p className="nutrition">
                  AI estimate per serving
                  <br />
                  <b>
                    {[
                      r.calories && r.calories + " kcal",
                      r.protein && r.protein + " g protein",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </b>
                </p>
              )}
              <div className="row actions">
                <button onClick={() => show("cook")}>Start Cooking</button>
                {r._id ? (
                  <span className="saved">
                    <Check /> Saved
                  </span>
                ) : (
                  <button
                    className="outline"
                    disabled={busy}
                    onClick={() => persist(r)}
                  >
                    <Bookmark /> Save Recipe
                  </button>
                )}
                <button className="plain" onClick={ask}>
                  Ask Genie ↓
                </button>
              </div>
            </div>
          </section>
          <div className="directions">
            <section>
              <h2>Ingredients</h2>
              {ingredients.map((v, i) => (
                <label className="check" key={i}>
                  <input
                    type="checkbox"
                    checked={checked.includes(i)}
                    onChange={() =>
                      tick(
                        checked.includes(i)
                          ? checked.filter((x) => x !== i)
                          : [...checked, i],
                      )
                    }
                  />
                  {v}
                </label>
              ))}
              {servings !== r.servings && r.servings && (
                <p className="note">
                  Only leading quantities are scaled. Check amounts in the
                  method.
                </p>
              )}
            </section>
            <section>
              <h2>Method</h2>
              <ol>
                {r.instructions.map((v, i) => (
                  <li key={i}>{v}</li>
                ))}
              </ol>
              <p className="note">
                Check allergens and cooking instructions before you start.
              </p>
            </section>
          </div>
        </div>
        <Genie
          key={r._id || r.title}
          item={r}
          preferences={preferences}
          servings={servings}
          variation={variation}
          busy={busy}
        />
      </div>
      {dialog && (
        <Modal close={close}>
          {dialog === "cook" ? (
            <Cook item={{ ...r, ingredients }} user={user} back={close} />
          ) : dialog === "edit" ? (
            <Edit
              item={r}
              close={close}
              busy={busy}
              commit={(body) => {
                if (r._id) persist(body);
                else {
                  open(body);
                  close();
                }
              }}
            />
          ) : (
            <>
              <h2>Sharing</h2>
              <Sharing
                item={{ ...r, share: link }}
                onChange={shared}
                notify={notify}
                run={run}
              />
              <button className="plain" onClick={close}>
                Done
              </button>
            </>
          )}
          {toast && <p role="status">{toast}</p>}
        </Modal>
      )}
    </article>
  );
}
