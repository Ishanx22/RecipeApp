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
    <main>
      <section className="story">
        <div>
          <small>{contact ? "Contact" : "About Recipe Genie"}</small>
          <h1>
            {contact ? "Let’s talk food." : "The ingredients come first."}
          </h1>
          {contact ? (
            <>
              <p>
                Share feedback with Ishan through GitHub Issues. Reports are
                public, so leave out account details and personal information.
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
            </>
          ) : (
            <>
              <p>
                Dinner often starts with a half-used bunch of herbs and a short
                evening. Recipe Genie helps you turn the food you already have
                into a meal you have time to cook.
              </p>
              <Link to="/" className="btn">
                Explore Recipe Genie
              </Link>
            </>
          )}
        </div>
        <img src={contact ? "/table.webp" : "/kitchen.webp"} alt="" />
      </section>
      {!contact && (
        <section className="features reveal">
          {[
            [
              "01",
              "Start with your pantry",
              "Save quantities and dates. Your library ranks recipes by ingredient overlap, time and preferences, giving a little extra weight to food due soon.",
            ],
            [
              "02",
              "Ask Genie",
              "Generate a recipe, explore swaps or ask about a step. Genie uses relevant kitchen context. Always double-check allergens and cooking advice.",
            ],
            [
              "03",
              "Behind the scenes",
              "Express validates model responses and shares simultaneous requests. MongoDB stores your cookbook and Redis reuses recent results for your account.",
            ],
          ].map(([n, title, copy]) => (
            <article key={n}>
              <small>{n}</small>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </section>
      )}
      <Developer />
    </main>
  );
}
