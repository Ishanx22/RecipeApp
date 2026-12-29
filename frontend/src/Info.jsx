import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowUpRight,
  GraduationCap,
  Code2,
  Bug,
  Lightbulb,
  MessageCircle,
  Printer,
} from "lucide-react";
import Photo from "./Photo";
import { api } from "./api";
const github = "https://github.com/Ishanx22",
  repo = github + "/RecipeApp";
function Developer() {
  return (
    <section className="maker">
      <div>
        <small>Meet the developer</small>
        <h3>Ishan Singla</h3>
        <p>
          <GraduationCap /> B.Tech, Punjab Engineering College, Chandigarh ·
          2026
        </p>
      </div>
      <div className="row">
        <a href={github}>
          GitHub profile <ArrowUpRight />
        </a>
        <a href={repo}>
          <Code2 /> Project repository
        </a>
      </div>
    </section>
  );
}
function Shared() {
  const { token } = useParams();
  const [data, set] = useState();
  useEffect(() => {
    const c = new AbortController();
    api("share/" + token, "GET", undefined, c.signal)
      .then(set)
      .catch((e) => {
        if (!c.signal.aborted) set({ error: e.message });
      });
    return () => c.abort();
  }, [token]);
  if (!data) return <main className="skeleton" />;
  if (data.error)
    return (
      <main>
        <h2>{data.error}</h2>
        <Link to="/">Go home</Link>
      </main>
    );
  const r = data.recipe;
  return (
    <main className="shared">
      <div className="recipe-lead">
        <Photo item={r} local />
        <div>
          <small>Shared recipe · Read only</small>
          <h1>{r.title}</h1>
          <p>
            {r.minutes && r.minutes + " min · "}
            {r.servings && r.servings + " servings"}
          </p>
          <button onClick={() => window.print()}>
            <Printer />
            Print
          </button>
        </div>
      </div>
      <div className="workspace">
        <section>
          <h3>Method</h3>
          <ol>
            {r.instructions.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ol>
        </section>
        <section className="panel">
          <h3>Ingredients</h3>
          <ul>
            {r.ingredients.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </section>
      </div>
      <p>
        Verify allergens, dietary suitability and cooking instructions
        independently.
      </p>
    </main>
  );
}
export default function Info({ page }) {
  if (page === "share") return <Shared />;
  const contact = page === "contact";
  return (
    <main className={contact ? "contact" : "about"}>
      {contact ? (
        <>
          <h1>Get in touch</h1>
          <div className="contact-body">
            <div>
              <p>
                Send Ishan a note through GitHub Issues. Posts are public, so
                leave out private details.
              </p>
              {[
                [
                  Bug,
                  "Report a bug",
                  "What happened?\n\nSteps to reproduce\n\nExpected result",
                ],
                [
                  Lightbulb,
                  "Request a feature",
                  "What would make cooking easier?",
                ],
                [
                  MessageCircle,
                  "Project feedback",
                  "What worked well? What could improve?",
                ],
              ].map(([Icon, name, body]) => (
                <a
                  className="issue"
                  key={name}
                  href={
                    repo +
                    "/issues/new?title=" +
                    encodeURIComponent(name + " — ") +
                    "&body=" +
                    encodeURIComponent(body)
                  }
                >
                  <Icon />
                  {name}
                  <ArrowUpRight />
                </a>
              ))}
            </div>
            <img src="/table.webp" alt="A table set for dinner" />
          </div>
        </>
      ) : (
        <>
          <section className="story">
            <img
              src="/kitchen.webp"
              alt="A counter filled with colourful chopped vegetables"
            />
            <div>
              <h1>About Recipe Genie</h1>
              <p>
                It’s easy to find a recipe and then discover you’re missing half
                the ingredients. Here, you start with what you already have.
              </p>
              <p>
                Choose a cuisine, a time limit and how many people you’re
                feeding. Genie suggests a recipe around your preferences and
                stays with you for questions as you cook.
              </p>
              <p>
                Your saved recipes come back into play, too. We compare
                ingredients and show what’s already on hand and what’s missing.
              </p>
              <Link to="/app" className="btn">
                Create a recipe
              </Link>
            </div>
          </section>
        </>
      )}
      <Developer />
    </main>
  );
}
