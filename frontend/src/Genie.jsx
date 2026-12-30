import { useState, useRef, useEffect } from "react";
import { Copy, Send, Trash2, X } from "lucide-react";
import { api } from "./api";
async function revision(item) {
  if (!item) return;
  if (!crypto.subtle) return null;
  const data = JSON.stringify([
    item.title.toLowerCase(),
    item.ingredients,
    item.instructions,
  ]).toLowerCase();
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(data),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
function questions(item) {
  if (!item)
    return [
      "What can I cook with these ingredients?",
      "Suggest meals from my saved recipes",
      "How can I use up leftovers?",
    ];
  const ingredient =
    item.ingredients.find((x) => !/(salt|water|pepper)/i.test(x)) ||
    item.ingredients[0];
  const method = item.instructions.join(" ");
  return [
    "What can I use instead of " + ingredient.slice(0, 50) + "?",
    "Can I increase the protein?",
    /oven|bake/i.test(method)
      ? "Can I make this without an oven?"
      : /chilli|chili|pepper/i.test(method)
        ? "How can I make this less spicy?"
        : "Explain step " + Math.min(2, item.instructions.length) + ".",
  ];
}
export default function Genie({
  item,
  ingredients,
  servings,
  preferences,
  variation,
  close,
  busy,
}) {
  const [history, set] = useState([]),
    [reading, read] = useState(true),
    [text, type] = useState(""),
    [pending, ask] = useState(""),
    [error, fail] = useState(""),
    [confirm, clear] = useState(false),
    [proposal, propose] = useState(""),
    [copied, say] = useState("");
  const box = useRef(),
    request = useRef(),
    field = useRef();
  const context = item?.title || "General cooking";
  const turns = history.filter(
    (t) => (t.context || "General cooking") === context,
  );
  const locked = !!pending || reading || busy;
  useEffect(() => {
    const c = new AbortController();
    Promise.all([api("assistant", "GET", undefined, c.signal), revision(item)])
      .then(([r, key]) => {
        if (!c.signal.aborted) set(r.turns.filter((t) => t.revision === key));
      })
      .catch((e) => {
        if (!c.signal.aborted) fail(e.message);
      })
      .finally(() => {
        if (!c.signal.aborted) read(false);
      });
    return () => {
      c.abort();
      request.current?.abort();
    };
  }, [item]);
  useEffect(() => {
    box.current.scrollTop = box.current.scrollHeight;
  }, [history, pending, error]);
  async function send(q) {
    if (!q.trim() || locked) return;
    const c = new AbortController();
    request.current = c;
    ask(q);
    fail("");
    type("");
    say("");
    propose("");
    try {
      const body = {
        question: q,
        preferences,
        servings,
        pantry: ingredients?.slice(0, 20),
        ...(item ? (item._id ? { recipeId: item._id } : { draft: item }) : {}),
      };
      const { turn } = await api("assistant", "POST", body, c.signal);
      set((prev) => [...prev, turn].slice(-24));
      if (turn.suggestion) propose(turn.suggestion);
    } catch (e) {
      type(q);
      fail(e.name === "AbortError" ? "Question cancelled." : e.message);
    } finally {
      ask("");
    }
  }
  async function erase() {
    try {
      await api("assistant", "DELETE");
      set([]);
      clear(false);
      fail("");
      say("");
      propose("");
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <section className="genie" id="genie" aria-label="Ask Genie">
      <div className="chat-head">
        <img src="/genie.svg" alt="" />
        <h2>Ask Genie</h2>
        <button
          disabled={locked}
          className="plain"
          aria-label="Clear conversation"
          onClick={() => clear(true)}
        >
          <Trash2 />
        </button>
        {close && (
          <button className="plain" aria-label="Close Genie" onClick={close}>
            <X />
          </button>
        )}
      </div>
      <div className="context">
        {item ? "Cooking · " + context : "Cooking questions"}
      </div>
      {confirm ? (
        <div className="erase">
          Clear all Genie conversations?
          <div className="row">
            <button onClick={erase}>Clear all</button>
            <button className="plain" onClick={() => clear(false)}>
              Keep
            </button>
          </div>
        </div>
      ) : null}
      <div className="messages" aria-live="polite" ref={box}>
        {reading ? (
          <p>Opening your conversation…</p>
        ) : (
          !turns.length && (
            <p>
              {item
                ? "Need help with this recipe? Ask about a swap, a technique or a change."
                : "Tell me what you have or where you’re stuck. I can help with ingredients, timings and substitutions."}
            </p>
          )
        )}
        {turns.map((t, i) => (
          <div key={i} className="turn">
            <div>{t.question}</div>
            <p>{t.answer}</p>
            <button
              className="plain"
              aria-label="Copy response"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(t.answer);
                  say("Copied");
                } catch {
                  say("Select the answer to copy it.");
                }
              }}
            >
              <Copy />
            </button>
          </div>
        ))}
        {pending && (
          <div className="turn">
            <div>{pending}</div>
            <p className="working">Genie is working on your question…</p>
            <button className="plain" onClick={() => request.current?.abort()}>
              Stop
            </button>
          </div>
        )}
        {error && (
          <div role="alert">
            {error}{" "}
            {text && (
              <button className="plain" onClick={() => send(text)}>
                Retry
              </button>
            )}
          </div>
        )}
      </div>
      {copied && <span role="status">{copied}</span>}
      <div className="prompts">
        {questions(item).map((q) => (
          <button key={q} disabled={locked} onClick={() => send(q)}>
            {q}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <input
          aria-label="Ask a cooking question"
          ref={field}
          value={text}
          maxLength={600}
          onChange={(e) => type(e.target.value)}
          placeholder="Ask a cooking question…"
          disabled={locked}
        />
        <button aria-label="Send" disabled={locked || !text.trim()}>
          <Send />
        </button>
      </form>
      {item && (
        <div className="adapt">
          <label>
            Adapt this recipe
            <select
              value={proposal}
              onChange={(e) => propose(e.target.value)}
              disabled={locked}
            >
              <option value="">Choose a change…</option>
              {[
                "Higher protein",
                "Vegetarian",
                "Vegan",
                "Quicker",
                "Budget friendly",
                "Resize",
              ].map((x) => (
                <option value={x} key={x}>
                  {x === "Resize" ? "Adjust to " + servings + " servings" : x}
                </option>
              ))}
            </select>
          </label>
          {proposal && (
            <>
              <p>Make a new version? Your original will stay unchanged.</p>
              <button disabled={locked} onClick={() => variation(proposal)}>
                Confirm change
              </button>{" "}
              <button className="plain" onClick={() => propose("")}>
                Cancel
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
